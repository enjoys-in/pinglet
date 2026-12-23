"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft } from "lucide-react"
import { PageHeader } from "@/components/dashboard/page-header"
import { API } from "@/lib/api/handler"
import { db } from "@/lib/db"
import { TemplateCategoryResponse } from "@/lib/interfaces/template-category.interface"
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
import { sanitizeHtml } from "../_components/lib"
import { TemplateForm } from "../_components/templateForm"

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

const defaultHtml = `<!DOCTYPE html>
<html>
  <head>
    <link rel="stylesheet" href="./style.css" />
    <script src="./index.js"></script>
  </head>
  <body>
    <div class="pinglet">
      <!-- Add your custom HTML here -->
      <h1>Hello Template!</h1>
      <p>Start building your template here.</p>
    </div>
  </body>
</html>`

const defaultCss = `.pinglet {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: #f5f7fa;
            padding: 2rem;
            line-height: 1.5;
        }
/* Add your custom CSS here, DO NOT REMOVE THE '.pinglet' CLASS */`

export default function CreateTemplatePage() {
    const router = useRouter()
    const { toast } = useToast()
    const [categories, setCategories] = useState<TemplateCategoryResponse[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const [formData, setFormData] = useState({
        name: "",
        description: "",
        category_id: "",
    })

    useEffect(() => {
        loadCategories()
    }, [])

    const loadCategories = async () => {
        setIsLoading(true)
        try {
            const cached = await db.getAllItems("template_categories")
            if (cached.length > 0) {
                setCategories(cached as TemplateCategoryResponse[])
            } else {
                const { data } = await API.getTemplateCategories()
                if (data.success) {
                    setCategories(data.result)
                    db.bulkPutItems("template_categories", data.result as any)
                }
            }
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to load categories",
                variant: "destructive",
            })
        } finally {
            setIsLoading(false)
        }
    }

    const handleSubmit = async (input: any) => {

        setIsSaving(true)
        try {

            const { data } = await API.createTemplate(input)
            if (!data.success) {
                toast({
                    title: "Error",
                    description: "Failed to create template",
                    variant: "destructive",
                })
                return
            }

            toast({
                title: "Success",
                description: "Template created successfully!",
            })

            // router.push("/u/templates")
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to create template",
                variant: "destructive",
            })
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <SandpackProvider
            template="vanilla"
            theme="dark"
            files={{
                "/index.html": {
                    code: defaultHtml,
                    active: true,
                },
                "/style.css": {
                    code: defaultCss,
                },
                "/index.js": { code: "// Do not edit this file" },
            }}
            customSetup={{
                entry: "/index.html",
            }}
        >
            <div className="flex flex-col gap-6">
                <PageHeader
                    eyebrow="Templates"
                    title="Create template"
                    description="Design and build a custom notification template in HTML and CSS."
                    actions={
                        <Button variant="outline" size="sm" onClick={() => router.push("/u/templates")}>
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Back to templates
                        </Button>
                    }
                />

                {/* Main Content - Split Layout */}
                <div className="panel flex min-h-[640px] flex-col overflow-hidden lg:flex-row">

                    {/* Left Side - Form */}
                    <TemplateForm
                        onSave={handleSubmit}
                        isSaving={isSaving}
                        hasChanges={true}
                        initialData={{}}
                        type="create"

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
