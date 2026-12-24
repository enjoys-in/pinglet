import { instance } from "@/lib/api/client.instance"
import type { AllProjectsResponse } from "@/lib/interfaces/project.interface"

/** Shared cache key for GET /projects, used by every page that only needs the list. */
export const PROJECTS_LIST_KEY = "projects:list"

/** GET /projects for the project pickers (empty list on failure, like the old server fetch). */
export async function fetchProjectsList(): Promise<AllProjectsResponse[]> {
  try {
    const { data } = await instance.get('/api/v1/projects')
    return Array.isArray(data?.result) ? data.result : []
  } catch {
    return []
  }
}

/** GET a single resource; throws the API's message when `success` is false. */
export async function fetchApiResult<T>(path: string): Promise<T> {
  const { data } = await instance.get(path)
  if (!data?.success || data.result == null) throw new Error(data?.message || "Failed to load")
  return data.result as T
}

/** Shared by the project detail and edit pages, so either one warms the other. */
export const projectDetailKey = (id: string) => `project:${id}`
export function fetchProjectDetail(id: string) {
  return fetchApiResult<import("@/lib/interfaces/project.interface").ProjectDetailsResponse>('/api/v1/project/' + id)
}
