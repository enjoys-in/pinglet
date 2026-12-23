import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Save, Sparkles, Loader2 } from "lucide-react"
import { API } from "@/lib/api/handler"
import { db } from "@/lib/db"
import { TemplateCategoryResponse } from "@/lib/interfaces/template-category.interface"
import { useToast } from "@/hooks/use-toast"
import {

    useSandpack,
} from "@codesandbox/sandpack-react"

interface TemplateFormProps {
    onSave: (data: any) => void
    isSaving: boolean
    initialData: Record<string, any>
    hasChanges: boolean
    type: "create" | "update"
}
export function TemplateForm({ onSave, isSaving, initialData, hasChanges, type }: TemplateFormProps) {
    const { sandpack } = useSandpack()
    const [categories, setCategories] = useState<TemplateCategoryResponse[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const { toast } = useToast()

    const [formData, setFormData] = useState({
        name: initialData?.name || "",
        description: initialData?.description || "",
        category_id: initialData?.category_id || "",
    })

    useEffect(() => {
        loadCategories()
    }, [])

    useEffect(() => {
        if (initialData) {
            setFormData({
                name: initialData.name || "",
                description: initialData.description || "",
                category_id: String(initialData.category?.id || initialData.category_id || ""),
            })
        }
    }, [initialData])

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

    const handleSubmit = () => {
        if (!formData.name || !formData.category_id) {
            toast({
                title: "Validation Error",
                description: "Please fill in all required fields",
                variant: "destructive",
            })
            return
        }

        // Get code from Sandpack
        const htmlCode = sandpack.files["/index.html"]?.code || ""
        const cssCode = sandpack.files["/style.css"]?.code || ""
        const jsCode = sandpack.files["/index.js"]?.code || ""

        const templateData = {
            ...formData,
            raw_text: {
                html: htmlCode,
                css: cssCode,
                js: jsCode,
            },
        }

        onSave(templateData)
    }

    return (
        <div className="w-full shrink-0 overflow-y-auto border-b bg-card lg:w-80 lg:border-b-0 lg:border-r">
            <div className="space-y-6 p-5">
                <div className="space-y-1">
                    <h2 className="text-sm font-semibold">Details</h2>
                    <p className="text-[13px] text-muted-foreground">Name and categorize your template.</p>
                </div>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name" className="text-sm font-medium">
                            Template name <span className="text-destructive">*</span>
                        </Label>
                        <Input
                            id="name"
                            placeholder="Enter template name"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="description" className="text-sm font-medium">
                            Description
                        </Label>
                        <Textarea
                            id="description"
                            placeholder="Enter template description"
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            className="min-h-[100px]"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="category" className="text-sm font-medium">
                            Category <span className="text-destructive">*</span>
                        </Label>
                        {isLoading ? (
                            <div className="h-9 w-full animate-pulse rounded-lg bg-muted" aria-busy="true" />
                        ) : (
                            <Select
                                value={formData.category_id}
                                onValueChange={(value) => setFormData({ ...formData, category_id: value })}
                            >
                                <SelectTrigger id="category">
                                    <SelectValue placeholder="Select a category" />
                                </SelectTrigger>
                                <SelectContent>
                                    {categories.map((category) => (
                                        <SelectItem key={category.id} value={String(category.id)}>
                                            {category.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                    </div>
                </div>

                {/* Info Card */}
                <div className="rounded-lg border bg-muted/40 p-4">
                    <div className="flex items-start gap-3">
                        <div className="flex-1">
                            <h4 className="mb-1.5 text-[13px] font-semibold text-foreground">Template guidelines</h4>
                            <ul className="text-xs text-muted-foreground space-y-1 list-disc pl-4">
                                <li>
                                    Keep the <code className="rounded bg-background px-1 py-0.5 font-mono text-foreground">.pinglet</code> wrapper div
                                </li>
                                <li>Use semantic HTML elements</li>
                                <li>Test responsiveness across devices</li>
                                <li>Optimize for performance and accessibility</li>
                                <li>
                                    Use variables for data manipulation like{" "}
                                    <code className="rounded bg-background px-1 py-0.5 font-mono text-foreground">{"{{ var_name }}"}</code>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Update Button */}
                <Button
                    onClick={handleSubmit}
                    disabled={isSaving || !hasChanges}
                    className="w-full gap-2"
                >
                    {isSaving ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            {type === "create" ? "Creating..." : "Updating..."}
                        </>
                    ) : (
                        <>
                            <Save className="w-4 h-4" />
                            {type === "create" ? "Create template" : "Update template"}
                        </>
                    )}
                </Button>

                {hasChanges && (
                    <p className="text-xs text-center text-muted-foreground">
                        You have unsaved changes
                    </p>
                )}
            </div>
        </div>
    )
}