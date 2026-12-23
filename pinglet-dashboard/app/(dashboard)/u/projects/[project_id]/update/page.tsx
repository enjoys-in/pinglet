import React from 'react'
import { ApiResponse } from '@/lib/types'
import serverAxios from '@/lib/api/server.instance'
import { ProjectDetailsResponse } from '@/lib/interfaces/project.interface'
 
import { UpdateProjectForm } from './_components/updateForm'
import { AlertCircle } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/dashboard/empty-state'

const page = async ({ params }: any) => {
  try {
    const { project_id } = await params as { project_id: string }
    const { data } = await serverAxios.get<ApiResponse<ProjectDetailsResponse>>('/api/v1/project/' + project_id)

    if (!data.success || !data.result) {
      throw new Error(data.message || "Failed to fetch project details")
    }
    return <UpdateProjectForm project={data.result} />
  } catch (error) {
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

export default page