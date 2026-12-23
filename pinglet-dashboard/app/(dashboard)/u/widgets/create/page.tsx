import React from 'react'
import { WidgetForm } from '../_components/WidgetForm'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { PageHeader } from '@/components/dashboard/page-header'

const page = () => {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Widgets"
        title="Create widget"
        description="Design an on-site widget, then embed it with a single script tag."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/u/widgets">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to widgets
            </Link>
          </Button>
        }
      />
      <WidgetForm />
    </div>
  )
}

export default page