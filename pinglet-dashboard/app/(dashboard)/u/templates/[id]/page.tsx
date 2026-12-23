import serverAxios from "@/lib/api/server.instance"
import { EditTemplatePage } from "./client.page"
import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"



interface EditTemplatePageProps {
    params: {
        id: string
    }
}
export default async function Page({ params }: EditTemplatePageProps) {
    try {
        const { id } = await params

        const { data } = await serverAxios.get(`/api/v1/template/${id}`)
        if (!data.success) {
            throw new Error(data.message)
        }

        return <EditTemplatePage data={data.result} />
    } catch (error: any) {

        return (
            <EmptyState
                icon={AlertTriangle}
                title="Couldn't load this template"
                description={error?.message || "The template may have been deleted, or the server is unavailable."}
                action={
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/u/templates">Back to templates</Link>
                    </Button>
                }
            />
        )
    }
}

