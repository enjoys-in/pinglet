import { db } from "@/lib/db"
import type { TemplateResponse } from "@/lib/interfaces/templates.interface"

/**
 * Template cache (IndexedDB `templates` table, schema "++id,catgory_id").
 *
 * One row per template, keyed by the template's real id (`{...template, id: template.id}`),
 * tagged with the category it was listed under. Refreshing a category replaces all of
 * that category's rows in one transaction, so edits/deletes are reflected and there is
 * never more than one row per template.
 *
 * Older builds stored one auto-increment bundle row per refresh
 * (`{ catgory_id, templates: [...] }`) and read the oldest — those rows are purged here.
 */

type CachedTemplateRow = TemplateResponse & { catgory_id: string; cache_order?: number }

const isTemplateRow = (r: any): r is CachedTemplateRow =>
  !!r && typeof r === "object" && typeof r.id === "number" && typeof r.name === "string" && !Array.isArray(r.templates)

const table = () => db.getRawDb().templates

/** Cached templates of a category, in the order the API last returned them. */
export async function getCachedTemplates(categoryId: string | number): Promise<TemplateResponse[]> {
  try {
    const rows = await table().where("catgory_id").equals(String(categoryId)).toArray()
    return (rows as any[])
      .filter(isTemplateRow)
      .sort((a, b) => (a.cache_order ?? a.id) - (b.cache_order ?? b.id))
      .map(({ catgory_id: _c, cache_order: _o, ...t }) => t as TemplateResponse)
  } catch {
    return []
  }
}

/** Replaces the cached rows of a category with `templates` (as returned by the API). */
export async function putCachedTemplates(categoryId: string | number, templates: TemplateResponse[]): Promise<void> {
  const cat = String(categoryId)
  try {
    const t = table()
    await db.getRawDb().transaction("rw", t, async () => {
      // Drop this category's rows plus any legacy bundle rows (they have no real template id).
      const stale = (await t.where("catgory_id").equals(cat).primaryKeys()) as number[]
      const legacy = ((await t.toArray()) as any[]).filter((r) => !isTemplateRow(r)).map((r) => r?.id)
      const drop = [...new Set([...stale, ...legacy])].filter((k) => k !== undefined)
      if (drop.length) await t.bulkDelete(drop)
      const rows = templates
        .filter((tpl) => tpl && typeof tpl.id === "number")
        .map((tpl, i) => ({ ...tpl, id: tpl.id, catgory_id: cat, cache_order: i }))
      if (rows.length) await t.bulkPut(rows as any)
    })
  } catch {
    /* cache is best-effort */
  }
}

/** Removes a template from the cache (all categories). */
export async function removeCachedTemplate(templateId: number): Promise<void> {
  try {
    await table().delete(templateId)
  } catch {
    /* ignore */
  }
}

/* ---- change notifications (header refresh/delete -> gallery re-read) ---- */

type Listener = (categoryId: string) => void
const listeners = new Set<Listener>()

/** Subscribe to template cache changes; returns an unsubscribe fn. */
export function onTemplatesChanged(cb: Listener): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** Tell mounted template views that a category's cached templates changed. */
export function notifyTemplatesChanged(categoryId: string | number): void {
  for (const cb of listeners) cb(String(categoryId))
}
