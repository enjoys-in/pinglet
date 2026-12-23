import { CreatePKTableSchema, IDB } from '@enjoys/react-api/idb'
import { EntityTable } from 'dexie'
import { AllWebsitesResponse } from '../interfaces/website.interface'
import { TemplateResponse } from '../interfaces/templates.interface'
import { TemplateCategoryResponse } from '../interfaces/template-category.interface'
import { AllProjectsResponse } from '../interfaces/project.interface'
import { Widget } from '../interfaces/widget.interface'
import type { FlowExport } from '@/components/workflow/notification-flow/types'

type Tables = {
    websites: EntityTable<AllWebsitesResponse, "id">,
    // Holds the flat rows from GET /projects (see project.service getAllProjectWithSubsAndNotificationCount).
    projects: EntityTable<AllProjectsResponse, "id">
    templates: EntityTable<TemplateResponse & { catgory_id: string}, "id">
    template_categories: EntityTable<TemplateCategoryResponse, "id">
    widgets: EntityTable<Widget, "id">
    flows: EntityTable<FlowExport, "id">

}
const tables: CreatePKTableSchema<Tables> = {
    websites: "++id,domain",
    templates: "++id,catgory_id",
    template_categories: "++id,slug",
    projects: "++id,unique_id",
    widgets: "++id",
    // Dexie's CommaString type only models two keys; the 3-key index is valid at runtime.
    flows: "++id,projectId,status" as "++id,projectId",
}
export const db = new IDB<Tables>(tables, "pinglet", 3)
