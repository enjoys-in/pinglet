"use client"

import { useTemplateStore } from "@/store/template.store"
import { TemplateCard } from "./templateCard"
import { CustomCodeRenderer } from "./customCodeRenderer"
import { TemplateCategoryResponse } from "@/lib/interfaces/template-category.interface"
import React, { useEffect, useState } from 'react';
import { db } from "@/lib/db"
import { TemplateResponse } from "@/lib/interfaces/templates.interface"
import { API } from "@/lib/api/handler"
import { toast } from "@/hooks/use-toast"
import { Folder, Palette, Code, Plus, type LucideIcon } from "lucide-react"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import Link from "next/link"
import { Button } from "@/components/ui/button"

interface TemplateTabsProps {
  templateGroups: TemplateCategoryResponse[]
}

export function TemplateTabs({ templateGroups }: TemplateTabsProps) {
  const { selectedCategoryId, activeTab, selectedTemplateId } = useTemplateStore()
  const [templates, setTemplates] = useState<Record<string, TemplateResponse[]>>({})
  const [isLoading, setIsLoading] = useState(false)
  const refreshTemplates = () => API.getTemplatesByCategory(String(selectedCategoryId))

  useEffect(() => {
    if (!selectedCategoryId) return

    const fetchTemplates = async (is_refetch = false) => {
      try {
        setIsLoading(true)
        const selectedId = String(selectedCategoryId);

        const stored = await db.getRawDb().templates
          .where("catgory_id")
          .equals(selectedId)
          .first() as unknown as {
            templates: TemplateResponse[];
            catgory_id: string;
          };

        const fromDb = stored?.templates || [];

        // Show from DB if available
        if (fromDb.length > 0) {
          setTemplates(prev => ({
            ...prev,
            [selectedId]: fromDb,
          }));
        }

        // Always fetch fresh templates from server
        const res = await refreshTemplates();

        if (!res.data.success) {
          toast({
            title: "Error",
            description: "Something went wrong",
            variant: "destructive",
          });
          return;
        }

        const fetchedTemplates = res.data.result.templates;

        const isFirstTime = fromDb.length === 0;

        // Compare templates only if it's not the first time
        const isChanged = !isFirstTime && (
          fromDb.length !== fetchedTemplates.length ||
          !fromDb.every((dbTpl, i) => {
            const apiTpl = fetchedTemplates[i];
            return dbTpl?.id === apiTpl?.id
          })
        );

        if (isFirstTime || isChanged) {
          await db.putItem("templates", {
            catgory_id: selectedId,
            templates: fetchedTemplates,
          } as any);

          setTemplates(prev => ({
            ...prev,
            [selectedId]: fetchedTemplates,
          }));
        }

      } catch (error) {
        console.error("Template fetch error:", error);
      } finally {
        setIsLoading(false)
      }
    };

    fetchTemplates()

  }, [selectedCategoryId])

  if (!selectedCategoryId) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <TemplatesEmpty
          icon={Folder}
          title="Select a category"
          message="Choose a template category from the sidebar to get started."
        />
      </div>
    )
  }

  const selectedCategory = templateGroups.find(group => group.id === selectedCategoryId)
  const selectedTemplate = templates[selectedCategoryId]?.find(t => t.id === Number(selectedTemplateId))

  if (!selectedCategory) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <TemplatesEmpty
          icon={Folder}
          title="Category not found"
          message="The selected category could not be loaded."
        />
      </div>
    )
  }

  const sectionHeading = (title: React.ReactNode, description?: React.ReactNode, count?: number) => (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div className="space-y-1">
        <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
        {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {typeof count === "number" && (
        <span className="numeric text-xs text-muted-foreground">
          {count} {count === 1 ? "template" : "templates"}
        </span>
      )}
    </div>
  )

  const renderTabContent = () => {
    switch (activeTab) {
      case "default":
        return (
          <div className="space-y-6 p-5 lg:p-6">
            {sectionHeading(selectedCategory.name, selectedCategory.description, templates[selectedCategoryId]?.length)}

            {isLoading && !(templates[selectedCategoryId]?.length > 0) ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="overflow-hidden rounded-xl border bg-card">
                    <Skeleton className="h-40 w-full rounded-none" />
                    <div className="space-y-2 p-4">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-4/5" />
                    </div>
                  </div>
                ))}
              </div>
            ) : templates[selectedCategoryId]?.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {templates[selectedCategoryId]?.map(template => (
                  <TemplateCard key={template.id} template={template} />
                ))}
              </div>
            ) : (
              <TemplatesEmpty
                icon={Palette}
                title={`No templates in ${selectedCategory.name}`}
                message="Check back later for new templates, or create your own."
              />
            )}
          </div>
        )

      case "variants":
        return selectedTemplate ? (
          <div className="space-y-6 p-5 lg:p-6">
            {sectionHeading(`${selectedTemplate.name} variants`, "Explore different variations of this template", selectedTemplate.variants.length)}

            {selectedTemplate.variants.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {selectedTemplate.variants.map(variant => (
                  <TemplateCard key={variant.id} template={variant as any} variant="compact" />
                ))}
              </div>
            ) : (
              <TemplatesEmpty
                icon={Palette}
                title={`No variants for ${selectedTemplate.name}`}
                message="This template doesn't have any variations yet."
              />
            )}
          </div>
        ) : (
          <div className="flex h-full items-center justify-center p-6">
            <TemplatesEmpty
              icon={Palette}
              title="Select a template"
              message="Choose a template from the gallery to view its variants."
            />
          </div>
        )

      case "custom":
        return selectedTemplate ? (
          <CustomCodeRenderer template={selectedTemplate} />
        ) : (
          <div className="flex h-full items-center justify-center p-6">
            <TemplatesEmpty
              icon={Code}
              title="Select a template"
              message="Choose a template from the gallery to view its custom code."
            />
          </div>
        )

      default:
        return <div>Invalid tab</div>
    }
  }

  return (
    <div className="h-full">
      {renderTabContent()}
    </div>
  )
}

function TemplatesEmpty({
  icon,
  title,
  message,
}: {
  icon: LucideIcon;
  title: string;
  message?: string;
}) {
  return (
    <EmptyState
      icon={icon}
      title={title}
      description={message}
      className="w-full max-w-lg bg-card"
      action={
        <Button size="sm" asChild>
          <Link href="/u/templates/create">
            <Plus className="mr-1.5 h-4 w-4" />
            Create template
          </Link>
        </Button>
      }
    />
  )
}
