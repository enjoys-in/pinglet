"use client"

import { Button } from "@/components/ui/button";
import { API } from "@/lib/api/handler";
import { notifyTemplatesChanged, putCachedTemplates } from "../../_lib/templates-cache";
import { DeleteTemplateButton } from "./deleteTemplateButton";
import { TabType } from "@/lib/interfaces/templates.interface";
import { cn } from "@/lib/utils"
import { useAuthStore } from "@/store/auth.store";
import { useTemplateStore } from "@/store/template.store";
import { Eye, Code2, Sparkles, RefreshCcw, Pencil } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

const tabs: { id: TabType; label: string; description: string; icon: any }[] = [
    { id: "default", label: "Gallery", description: "View template details", icon: Eye },
    { id: "variants", label: "Variants", description: "Explore variations", icon: Sparkles },
    { id: "custom", label: "Code", description: "View source code", icon: Code2 },
]

export function TabHeader() {
    const { user } = useAuthStore()
    const { activeTab, setTab, selectedCategoryId, selectedTemplateId, categoryTemplates, setSelectedTemplate } = useTemplateStore()

    if (!selectedCategoryId) {
        return null
    }

    const refreshTemplates = async () => {
        try {
            const { data: fetchedTemplates } = await API.getTemplatesByCategory(String(selectedCategoryId))
            if (!fetchedTemplates.success) {
                throw new Error("Failed to fetch templates")
            }
            // One cache row per template (keyed by real id); replaces the category's rows.
            await putCachedTemplates(String(selectedCategoryId), fetchedTemplates.result.templates ?? [])
            notifyTemplatesChanged(String(selectedCategoryId))
            toast.success("Templates refreshed")
        } catch (error) {
            toast.error("Failed to fetch templates")
        }

    }
    return (
        <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
            <div role="tablist" aria-label="Template views" className="flex items-center gap-1 overflow-x-auto rounded-lg bg-muted p-1">
                {tabs.map((tab) => {
                    const Icon = tab.icon
                    const isActive = activeTab === tab.id

                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setTab(tab.id)}
                            title={tab.description}
                            className={cn(
                                "inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-[13px] font-medium transition-colors",
                                isActive
                                    ? "bg-card text-foreground shadow-xs"
                                    : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            <Icon className={cn("h-3.5 w-3.5", isActive ? "text-primary" : "")} />
                            {tab.label}
                        </button>
                    )
                })}
            </div>
            <div className="flex shrink-0 items-center gap-2">
                {
                    categoryTemplates?.user?.id != null && categoryTemplates.user.id === user?.id && selectedTemplateId &&
                    String(categoryTemplates.id) === selectedTemplateId && (
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={`/u/templates/${selectedTemplateId}`}>
                                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                    Edit template
                                </Link>
                            </Button>
                            <DeleteTemplateButton
                                templateId={Number(selectedTemplateId)}
                                templateName={categoryTemplates.name}
                                categoryId={selectedCategoryId}
                                onDeleted={() => {
                                    setSelectedTemplate(null)
                                    setTab("default")
                                }}
                            />
                        </>
                    )
                }
                <Button
                    onClick={refreshTemplates}
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Refresh templates"
                >
                    <RefreshCcw className="h-4 w-4" />
                </Button>
            </div>
        </div>
    )
}
