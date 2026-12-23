"use client"
import { TemplateTabs } from "./_components/templateTabs"
import { VerticalSidebar, SidebarTrigger } from "./_components/verticalSidebar"
import { db } from "@/lib/db"
import { useEffect, useState } from "react"
import { TemplateCategoryResponse } from "@/lib/interfaces/template-category.interface"
import { API } from "@/lib/api/handler"
import { TabHeader } from "./_components/tabHeader"
import { RefreshCw, Plus } from "lucide-react"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import Link from "next/link"

export default function TemplateManagementSystem() {
    const [templateGroup, setTemplateGroup] = useState<TemplateCategoryResponse[]>([])
    const [isRefreshing, setIsRefreshing] = useState(false)

    const refreshTemplateGroups = async () => {
        setIsRefreshing(true)
        try {
            const { data } = await API.getTemplateCategories()
            if (data.success) {
                setTemplateGroup(data.result)
                db.bulkPutItems("template_categories", data.result as any)
            }
        } finally {
            setIsRefreshing(false)
        }
    }

    const loadTemplateGroups = async () => {
        db.getAllItems("template_categories").then(async (r) => {
            if (r.length !== 0) {
                setTemplateGroup(r as TemplateCategoryResponse[])
                return
            }
            await refreshTemplateGroups()
        })
    }

    useEffect(() => {
        loadTemplateGroups()
    }, [])

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                eyebrow="Library"
                title="Templates"
                description="Browse and customize notification templates by category."
                actions={
                    <>
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={refreshTemplateGroups}
                            disabled={isRefreshing}
                            aria-label="Refresh categories"
                        >
                            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        </Button>
                        <Button asChild>
                            <Link href="/u/templates/create">
                                <Plus className="mr-2 h-4 w-4" />
                                Create template
                            </Link>
                        </Button>
                    </>
                }
            />

            <div className="panel flex h-[calc(100vh-13rem)] min-h-[560px] overflow-hidden">
                {/* Sidebar */}
                <VerticalSidebar templateGroups={templateGroup} />

                {/* Main content area */}
                <div className="relative flex min-w-0 flex-1 flex-col bg-surface/40">
                    {/* Mobile topbar */}
                    <div className="flex items-center gap-3 border-b bg-card px-4 py-3 lg:hidden">
                        <SidebarTrigger />
                        <span className="text-sm font-medium">Categories</span>
                    </div>

                    {/* Tab header (persistent on top) */}
                    <div className="sticky top-0 z-10 bg-card">
                        <TabHeader />
                    </div>

                    {/* Main tab content area */}
                    <div className="relative flex-1 overflow-y-auto">
                        <TemplateTabs templateGroups={templateGroup} />
                    </div>
                </div>
            </div>
        </div>
    )
}
