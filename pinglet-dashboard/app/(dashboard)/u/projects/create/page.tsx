"use client"

import { useCallback, useLayoutEffect, useState } from "react"
import { ArrowLeft, ArrowRight, Check, LayoutGrid } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/dashboard/page-header"
import { SectionCard } from "@/components/dashboard/section-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Field, FormFooter } from "@/components/dashboard/form-section"
import { PropertyList } from "@/components/dashboard/property-list"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"
import { db } from "@/lib/db"
import { AllWebsitesResponse, sanitizeWebsite } from "@/lib/interfaces/website.interface"
import { API } from "@/lib/api/handler"
import { TemplateCategoryResponse } from "@/lib/interfaces/template-category.interface"
import { useRouter } from "next/navigation"
import { refreshProjectsCache, refreshWebsitesCache } from "../../_lib/cache"



export default function CreateProjectPage() {
    const [currentStep, setCurrentStep] = useState(1)
    const [templateGroup, setTemplateGroup] = useState<TemplateCategoryResponse[]>([])
    const [websites, setWebsites] = useState<AllWebsitesResponse[]>([])
    const [selectedGroup, setSelectedGroup] = useState<string | null>(null)

    const [projectName, setProjectName] = useState("")
    const [selectedWebsite, setSelectedWebsite] = useState("")
    const { toast } = useToast()
    const router = useRouter()

    const handleNext = () => {
        if (currentStep === 1 && !selectedGroup) {
            toast({
                title: "Please select a template group",
                variant: "destructive",
            })
            return
        }

        if (currentStep === 2 && (!projectName || !selectedWebsite)) {
            toast({
                title: "Please fill in all required fields",
                variant: "destructive",
            })
            return
        }

        if (currentStep < 3) {
            setCurrentStep(currentStep + 1)
        }
    }

    const handleBack = () => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1)
        }
    }

    const handleCreateProject = async () => {
        try {
            const selectedGroupData = templateGroup.find((g) => String(g.id) === selectedGroup)
            if (!selectedGroupData) {
                throw new Error("Template group not found")
            }


            const { data } = await API.createProject({
                name: projectName,
                website: {
                    id: +selectedWebsite
                },
                category: {
                    id: +selectedGroupData?.id
                }
            })
            if (!data.success) {
                throw new Error(data.message)
            }

            // The create response is only `{ id }` — refresh the cache with full rows from GET /projects
            // instead of writing a partial row (the projects list reads the cache first).
            await refreshProjectsCache()

            toast({
                title: "Project created successfully!",
                description: "Your project has been created and is ready to use.",
            })
            router.push(`/u/projects/${data.result.id}`)
        } catch (error: any) {
            toast({
                title: error.message,
                variant: "destructive",
            })
        }
    }

    const selectedGroupData = templateGroup.find((g) => String(g.id) === selectedGroup)

    const loadConfig = useCallback(() => {
        db.getAllItems("websites").then(async (response) => {
            const cached = (response as AllWebsitesResponse[]).filter((w) => w && typeof w.name === "string")
            if (cached.length > 0) {
                setWebsites(cached.map(sanitizeWebsite))
                return
            }
            try {
                const rows = await refreshWebsitesCache()
                if (rows) {
                    setWebsites(rows)
                }
            } catch {}
        })

        db.getAllItems("template_categories").then(async (r) => {
            if (r.length !== 0) {
                setTemplateGroup(r as TemplateCategoryResponse[])
                return
            }
            const { data } = await API.getTemplateCategories()
            if (data.success) {
                setTemplateGroup(data.result)
                db.bulkPutItems("template_categories", data.result as any)
            }
        })
    }, [])
    useLayoutEffect(() => {
        loadConfig()
    }, [])
    const steps = [
        { id: 1, title: "Category", description: "What will you send?" },
        { id: 2, title: "Details", description: "Name and website" },
        { id: 3, title: "Review", description: "Confirm and create" },
    ]
    const selectedWebsiteData = websites.find((w) => String(w.id) === selectedWebsite)

    return (
        <div className="flex flex-col gap-6 animate-fade-up">
            <div>
                <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
                    <Link href="/u/projects">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Projects
                    </Link>
                </Button>
            </div>
            <PageHeader
                eyebrow="New project"
                title="Create a project"
                description="Pick a category, connect a website, and Pinglet generates the SDK snippet for you."
            />

            {/* Progress Steps */}
            <ol className="panel grid grid-cols-3 divide-x overflow-hidden" aria-label="Progress">
                {steps.map((step) => {
                    const done = step.id < currentStep
                    const active = step.id === currentStep
                    return (
                        <li
                            key={step.id}
                            className={cn("flex items-center gap-3 px-4 py-3", active && "bg-primary-soft/60")}
                            aria-current={active ? "step" : undefined}
                        >
                            <span
                                className={cn(
                                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                                    done && "border-primary bg-primary text-primary-foreground",
                                    active && "border-primary text-primary",
                                    !done && !active && "text-muted-foreground",
                                )}
                            >
                                {done ? <Check className="h-3.5 w-3.5" /> : step.id}
                            </span>
                            <div className="hidden min-w-0 sm:block">
                                <div className={cn("text-sm font-medium", !active && !done && "text-muted-foreground")}>{step.title}</div>
                                <div className="truncate text-xs text-muted-foreground">{step.description}</div>
                            </div>
                        </li>
                    )
                })}
            </ol>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
                <div className="min-w-0">
                    {currentStep === 1 && (
                        <SectionCard
                            title="Choose a template category"
                            description="Select the category that best fits your notification needs."
                        >
                            {templateGroup.length === 0 ? (
                                <EmptyState compact icon={LayoutGrid} title="No categories available" description="Template categories are loading or unavailable." />
                            ) : (
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3" role="radiogroup" aria-label="Template category">
                                    {templateGroup.map((group) => {
                                        const selected = selectedGroup === group.id.toString()
                                        return (
                                            <button
                                                type="button"
                                                role="radio"
                                                aria-checked={selected}
                                                key={group.id}
                                                className={cn(
                                                    "panel-interactive relative flex flex-col items-start gap-3 p-4 text-left",
                                                    selected && "border-primary ring-2 ring-primary/30",
                                                )}
                                                onClick={() => setSelectedGroup(String(group.id))}
                                            >
                                                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-xl">
                                                    {Array.from(group.name)[0]}
                                                </span>
                                                <div className="space-y-1">
                                                    <h3 className="text-sm font-semibold">{group.name.slice(2)}</h3>
                                                    <p className="line-clamp-2 text-xs text-muted-foreground">{group.description}</p>
                                                </div>
                                                <Badge variant="muted" className="numeric">
                                                    {group.template_count} templates
                                                </Badge>
                                                {selected && (
                                                    <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                        <Check className="h-3 w-3" />
                                                    </span>
                                                )}
                                            </button>
                                        )
                                    })}
                                </div>
                            )}
                        </SectionCard>
                    )}

                    {/* Step 2: Project Details */}
                    {currentStep === 2 && (
                        <SectionCard title="Project details" description="Name your project and connect it to one of your websites.">
                            <div className="space-y-5">
                                <Field label="Project name" htmlFor="projectName" required description="Shown in your dashboard only.">
                                    <Input
                                        id="projectName"
                                        placeholder="e.g. Storefront alerts"
                                        value={projectName}
                                        onChange={(e) => setProjectName(e.target.value)}
                                    />
                                </Field>

                                <Field
                                    label="Website"
                                    htmlFor="website"
                                    required
                                    description={
                                        websites.length === 0 ? (
                                            <>
                                                No websites yet.{" "}
                                                <Link href="/u/websites" className="font-medium text-primary hover:underline">
                                                    Add a website
                                                </Link>{" "}
                                                first.
                                            </>
                                        ) : (
                                            "The domain where the Pinglet SDK will be installed."
                                        )
                                    }
                                >
                                    <Select value={selectedWebsite} onValueChange={setSelectedWebsite}>
                                        <SelectTrigger id="website">
                                            <SelectValue placeholder="Choose a website" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {websites.map((website) => (
                                                <SelectItem key={website.id} value={website.id.toString()}>
                                                    <div className="flex flex-col">
                                                        <span>{website.name}</span>
                                                        <span className="font-mono text-xs text-muted-foreground">{website.domain}</span>
                                                    </div>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                            </div>
                        </SectionCard>
                    )}

                    {/* Step 3: Review and Create */}
                    {currentStep === 3 && (
                        <SectionCard title="Review and create" description="Check your project configuration before creating it.">
                            <PropertyList
                                items={[
                                    { label: "Project name", value: projectName },
                                    { label: "Website", value: selectedWebsiteData?.domain, mono: true },
                                    { label: "Template category", value: selectedGroupData?.name },
                                ]}
                            />
                            {selectedGroupData?.description && (
                                <div className="mt-5 rounded-lg border bg-muted/40 p-4">
                                    <div className="eyebrow mb-1.5">Category description</div>
                                    <p className="text-sm text-muted-foreground">{selectedGroupData?.description}</p>
                                </div>
                            )}
                        </SectionCard>
                    )}
                </div>

                <aside className="hidden xl:block">
                    <div className="sticky top-4">
                        <SectionCard title="Summary" description="Updates as you go.">
                            <PropertyList
                                items={[
                                    { label: "Category", value: selectedGroupData?.name },
                                    { label: "Name", value: projectName || undefined },
                                    { label: "Website", value: selectedWebsiteData?.domain, mono: true },
                                ]}
                            />
                            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                                After creating, you&apos;ll get a project ID and an SDK snippet to paste into your site.
                            </p>
                        </SectionCard>
                    </div>
                </aside>
            </div>

            {/* Navigation Buttons */}
            <FormFooter hint={`Step ${currentStep} of 3`}>
                <Button variant="outline" onClick={handleBack} disabled={currentStep === 1}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back
                </Button>

                {currentStep < 3 ? (
                    <Button onClick={handleNext}>
                        Continue
                        <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                ) : (
                    <Button onClick={handleCreateProject}>
                        <Check className="mr-2 h-4 w-4" />
                        Create project
                    </Button>
                )}
            </FormFooter>
        </div>
    )
}
