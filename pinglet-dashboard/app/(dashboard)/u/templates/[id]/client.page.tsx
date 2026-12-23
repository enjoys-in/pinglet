"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

import { ArrowLeft } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { API } from "@/lib/api/handler"

import { useToast } from "@/hooks/use-toast"
import {
    SandpackProvider,
    SandpackLayout,
    SandpackCodeEditor,
    SandpackPreview,
    useSandpack,
} from "@codesandbox/sandpack-react"
import { html } from "@codemirror/lang-html"
import { css } from "@codemirror/lang-css"
import { javascript } from "@codemirror/lang-javascript"

import { autocompletion, closeBrackets } from "@codemirror/autocomplete"
import {
    keymap,
    highlightActiveLine,
    highlightSpecialChars,
    highlightActiveLineGutter,
    highlightTrailingWhitespace,
    gutters,
    lineNumbers,
    EditorView,
    tooltips,
    rectangularSelection,
} from "@codemirror/view"
import { indentWithTab, defaultKeymap } from "@codemirror/commands"
import { TemplateResponse } from "@/lib/interfaces/templates.interface"
import { TemplateForm } from "../_components/templateForm"
import FormatCode from "../_components/formatCode"
import { DeleteTemplateButton } from "../_components/deleteTemplateButton"
const customAutocompleteTheme = EditorView.theme({
    ".cm-tooltip-autocomplete": {
        backgroundColor: "#1e1e1e",
        color: "#fff",
        border: "1px solid #444",
    },
    ".cm-tooltip-autocomplete .cm-completionLabel": {
        color: "#fff",
    },
    ".cm-tooltip-autocomplete .cm-completionMatchedText": {
        color: "#6cf",
    },
})






export function EditTemplatePage({ data }: { data: TemplateResponse }) {
    const router = useRouter()
    const { toast } = useToast()
    const [isSaving, setIsSaving] = useState(false)
    const [isLoading, setIsLoading] = useState(true)
    const [templateData, setTemplateData] = useState<TemplateResponse | null>(null)
    const [initialCode, setInitialCode] = useState({
        html: data.raw_text?.html || "",
        css: data.raw_text?.css || "",
        js: data.raw_text?.js || "",
    })
    const [hasChanges, setHasChanges] = useState(false)



    const loadTemplate = async () => {
        try {

            if (data) {
                setTemplateData(data)
                setInitialCode({ html: data.raw_text?.html || "", css: data.raw_text?.css || "", js: data.raw_text?.js || "" })
            } else {
                toast({
                    title: "Error",
                    description: "Failed to load template",
                    variant: "destructive",
                })
                router.push("/u/templates")
            }
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to load template",
                variant: "destructive",
            })
            router.push("/u/templates")
        } finally {
            setIsLoading(false)
        }
    }

    const handleUpdate = async (updatedData: any) => {
        setIsSaving(true)
        try {
            const { data } = await API.updateTemplate(+templateData!.id, updatedData)
            if (!data.success) {
                toast({
                    title: "Error",
                    description: "Failed to update template",
                    variant: "destructive",
                })
                return
            }

            toast({
                title: "Success",
                description: "Template updated successfully!",
            })

            setHasChanges(false)
            // router.push("/u/templates")
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to update template",
                variant: "destructive",
            })
        } finally {
            setIsSaving(false)
        }
    }
    useEffect(() => {
        loadTemplate()
    }, [])

    if (isLoading) {
        return (
            <div className="flex flex-col gap-6" aria-busy="true">
                <div className="space-y-2">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-7 w-56" />
                    <Skeleton className="h-4 w-72" />
                </div>
                <div className="panel flex min-h-[640px] overflow-hidden">
                    <div className="hidden w-80 space-y-4 border-r p-5 lg:block">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-9 w-full rounded-lg" />
                        <Skeleton className="h-24 w-full rounded-lg" />
                        <Skeleton className="h-9 w-full rounded-lg" />
                    </div>
                    <Skeleton className="m-5 flex-1 rounded-lg" />
                </div>
            </div>
        )
    }

    if (!templateData) {
        return null
    }

    return (
        <SandpackProvider
            template="vanilla"
            theme="dark"
            files={{
                "/index.html": {
                    code: initialCode.html,
                    active: true,
                },
                "/style.css": {
                    code: initialCode.css,
                },
                "/index.js": { code: initialCode.js },
            }}
            customSetup={{
                entry: "/index.html",
            }}
        >
            <ChangeDetector
                initialCode={initialCode}
                initialFormData={{
                    name: templateData.name,
                    description: templateData.description,
                    category_id: String(templateData.category?.id || ""),
                }}
                onChangeDetected={setHasChanges}
            />
            <div className="flex flex-col gap-6">
                <PageHeader
                    eyebrow="Templates"
                    title={templateData.name || "Edit template"}
                    description={
                        <span className="inline-flex flex-wrap items-center gap-2">
                            Update your template design and code
                            <span className="font-mono text-xs">#{templateData.id}</span>
                        </span>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" onClick={() => router.push("/u/templates")}>
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Back
                            </Button>
                            <DeleteTemplateButton
                                templateId={templateData.id}
                                templateName={templateData.name}
                                categoryId={templateData.category?.id ?? null}
                                onDeleted={() => router.push("/u/templates")}
                            />
                            <FormatCode />
                        </>
                    }
                />

                {/* Main Content - Split Layout */}
                <div className="panel flex min-h-[640px] flex-col overflow-hidden lg:flex-row">
                    {/* Left Side - Form */}
                    <TemplateForm
                        onSave={handleUpdate}
                        isSaving={isSaving}
                        initialData={templateData}
                        hasChanges={true}
                        type="update"
                    />

                    {/* Right Side - Code Renderer */}
                    <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="h-full">
                            <SandpackLayout>
                                <SandpackCodeEditor
                                    showTabs
                                    extensions={[
                                        highlightActiveLine(),
                                        highlightSpecialChars(),
                                        autocompletion(),
                                        closeBrackets(),
                                        keymap.of([indentWithTab]),
                                        keymap.of([...defaultKeymap]),
                                        html(),
                                        css(),
                                        javascript(),
                                        customAutocompleteTheme,
                                        highlightActiveLineGutter(),
                                        highlightTrailingWhitespace(),
                                        lineNumbers(),
                                        gutters(),
                                        tooltips(),
                                        rectangularSelection(),
                                    ]}
                                    showInlineErrors
                                    showLineNumbers
                                    wrapContent
                                    style={{ height: 600, flex: 1 }}
                                />
                                <SandpackPreview
                                    style={{ height: 600, flex: 1 }}
                                    showOpenInCodeSandbox={false}
                                    showRefreshButton={true}
                                />
                            </SandpackLayout>
                        </div>
                    </div>
                </div>
            </div>
        </SandpackProvider>
    )
}

// Component to detect changes in code and form
function ChangeDetector({
    initialCode,
    initialFormData,
    onChangeDetected
}: {
    initialCode: any
    initialFormData: any
    onChangeDetected: (hasChanges: boolean) => void
}) {
    const { sandpack } = useSandpack()
    const [formData, setFormData] = useState(initialFormData)

    useEffect(() => {
        const checkChanges = () => {
            const currentHtml = sandpack.files["/index.html"]?.code || ""
            const currentCss = sandpack.files["/style.css"]?.code || ""
            const currentJs = sandpack.files["/index.js"]?.code || ""

            const codeChanged =
                currentHtml !== initialCode.html ||
                currentCss !== initialCode.css ||
                currentJs !== initialCode.js

            const formChanged =
                formData.name !== initialFormData.name ||
                formData.description !== initialFormData.description ||
                formData.category_id !== initialFormData.category_id

            onChangeDetected(codeChanged || formChanged)
        }

        // Check for changes every second
        const interval = setInterval(checkChanges, 1000)

        return () => clearInterval(interval)
    }, [sandpack, initialCode, formData, initialFormData, onChangeDetected])

    return null
}
