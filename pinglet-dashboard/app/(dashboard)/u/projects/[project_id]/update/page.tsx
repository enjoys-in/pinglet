"use client"

import { useParams } from 'next/navigation'
import { useCachedFetch } from '@/lib/use-cached-fetch'
import { projectDetailKey, fetchProjectDetail } from '../../../_lib/page-data'
 
import { UpdateProjectForm } from './_components/updateForm'
import { AlertCircle } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/dashboard/empty-state'
import Loading from './loading'

/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
const Page = () => {
  const { project_id } = useParams<{ project_id: string }>()
  const { data: project, error, version } = useCachedFetch(projectDetailKey(project_id), () => fetchProjectDetail(project_id))
  if (!project && !error) return <Loading />
  if (project) return <UpdateProjectForm key={version} project={project} />
  {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <EmptyState
          className="w-full max-w-md"
          icon={AlertCircle}
          title="Failed to load project"
          description="We couldn't fetch this project for editing. It may not exist or there was a network issue."
          action={
            <Button asChild variant="outline">
              <Link href="/u/projects">Back to projects</Link>
            </Button>
          }
        />
      </div>
    )
  }
}

export default Page