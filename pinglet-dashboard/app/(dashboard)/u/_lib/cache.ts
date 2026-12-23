import { API } from "@/lib/api/handler"
import { db } from "@/lib/db"
import type { AllProjectsResponse } from "@/lib/interfaces/project.interface"
import { sanitizeWebsite, type AllWebsitesResponse } from "@/lib/interfaces/website.interface"
import type { Widget } from "@/lib/interfaces/widget.interface"

/**
 * IndexedDB cache helpers.
 *
 * Pages read these tables cache-first, so they must only ever hold complete rows
 * exactly as the list endpoints return them. Never `putItem` a partial row
 * (e.g. `{ id }` from a create response) — refresh from the API instead.
 */

const isProjectRow = (p: any): p is AllProjectsResponse =>
  !!p && typeof p === "object" && p.id != null && typeof p.name === "string" && typeof p.unique_id === "string"

/** Reads cached projects, dropping any malformed rows left by older builds. */
export async function getCachedProjects(): Promise<AllProjectsResponse[]> {
  try {
    const rows = await db.getAllItems("projects")
    return (rows ?? []).filter(isProjectRow)
  } catch {
    return []
  }
}

/** Replaces the projects cache with a fresh GET /projects. Returns the fresh rows (or null on failure). */
export async function refreshProjectsCache(): Promise<AllProjectsResponse[] | null> {
  try {
    const { data } = await API.getAllProjects()
    if (!data?.success || !Array.isArray(data.result)) return null
    const rows = data.result.filter(isProjectRow)
    const table = db.getRawDb().projects
    await table.clear()
    if (rows.length) await table.bulkPut(rows)
    return rows
  } catch {
    return null
  }
}

/** Replaces the websites cache with a fresh GET /websites (private keys stripped). */
export async function refreshWebsitesCache(): Promise<AllWebsitesResponse[] | null> {
  try {
    const { data } = await API.getWebsites()
    if (!data?.success || !Array.isArray(data.result)) return null
    const rows = data.result.map(sanitizeWebsite)
    const table = db.getRawDb().websites
    await table.clear()
    if (rows.length) await table.bulkPut(rows)
    return rows
  } catch {
    return null
  }
}

const isWidgetRow = (w: any): w is Widget =>
  !!w && typeof w === "object" && w.id != null && typeof w.widget_id === "string"

/** Replaces the widgets cache with a fresh GET /widgets. */
export async function refreshWidgetsCache(): Promise<Widget[] | null> {
  try {
    const { data } = await API.getWidgets()
    if (!data?.success || !Array.isArray(data.result)) return null
    const rows = (data.result as any[]).filter(isWidgetRow)
    const table = db.getRawDb().widgets
    await table.clear()
    if (rows.length) await table.bulkPut(rows)
    return rows
  } catch {
    return null
  }
}

/** Reads cached widgets, dropping malformed rows (numbers / UpdateResults written by older builds). */
export async function getCachedWidgets(): Promise<Widget[]> {
  try {
    const rows = await db.getAllItems("widgets")
    return (rows ?? []).filter(isWidgetRow)
  } catch {
    return []
  }
}

/**
 * Deletes malformed rows (e.g. `{ id }` stubs or numbers written by older builds) from the
 * projects/widgets/websites tables so cache-first pages never render partial rows.
 */
export async function purgeMalformedCacheRows(): Promise<void> {
  const raw = db.getRawDb()
  const purge = async (table: { toArray(): Promise<any[]>; bulkDelete(keys: any[]): Promise<void> }, isValid: (row: any) => boolean) => {
    try {
      const rows = await table.toArray()
      const bad = rows.filter((r) => !isValid(r)).map((r) => r?.id).filter((id) => id !== undefined)
      if (bad.length) await table.bulkDelete(bad)
    } catch {
      /* ignore — cache is best-effort */
    }
  }
  await Promise.all([
    purge(raw.projects, isProjectRow),
    purge(raw.widgets, isWidgetRow),
    purge(raw.websites, (w) => !!w && typeof w === "object" && w.id != null && typeof w.name === "string"),
  ])
  // Older builds cached the full website entity, including pinglet_id.privateKey — strip it.
  try {
    const leaked = (await raw.websites.toArray()).filter((w: any) => w?.pinglet_id?.privateKey)
    if (leaked.length) await raw.websites.bulkPut(leaked.map(sanitizeWebsite))
  } catch {
    /* ignore */
  }
}
