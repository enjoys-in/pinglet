import React from 'react'
import { WidgetForm } from '../_components/WidgetForm'
import serverAxios from '@/lib/api/server.instance'
import { ApiResponse } from '@/lib/types'
import { Widget } from '@/lib/interfaces/widget.interface'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/dashboard/page-header'
import { EmptyState } from '@/components/dashboard/empty-state'
import { CopyButton } from '@/components/dashboard/copy-field'

const backButton = (
  <Button variant="outline" size="sm" asChild>
    <Link href="/u/widgets">
      <ArrowLeft className="mr-2 h-4 w-4" />
      Back to widgets
    </Link>
  </Button>
)

const page = async ({ params }: any) => {
  const { id } = await params
  try {
    const { data } = await serverAxios.get<ApiResponse<Widget>>('/api/v1/widget/' + id)
    if (!data.success) {
      throw new Error(data.message)
    }
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow="Widgets"
          title={data.result.data?.text || 'Edit widget'}
          description={
            <span className="inline-flex items-center gap-1">
              <span className="font-mono text-xs">{id}</span>
              <CopyButton value={String(id)} label="Copy widget id" />
            </span>
          }
          actions={backButton}
        />
        {/* Use the numeric id for PUT /widget/:id */}
        <WidgetForm data={data.result.data} widgetId={String(data.result.id)} />
      </div>
    )
  } catch (error) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Widgets" title="Edit widget" actions={backButton} />
        <EmptyState
          icon={AlertTriangle}
          title="Couldn't load this widget"
          description="Error loading widget data. It may have been deleted, or the server is unavailable."
        />
      </div>
    )
  }

}

export default page