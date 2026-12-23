import React from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CopyButton } from '@/components/dashboard/copy-field'
import { __config } from '@/constants/config'
import { ProjectDetailsResponse } from '@/lib/interfaces/project.interface'
const EditorTabs = ({ project, code, copiedItems, copyToClipboard, id }: {
    id: string,
    code: string,
    copiedItems: string[],
    copyToClipboard: (text: string, type: string) => void,

    project: ProjectDetailsResponse
}) => {
    const NEXTJS = `"use client"
import Script from 'next/script'
import React from 'react'

const PingletWidget = () => {
    return <Script
            type="module"
            crossOrigin="anonymous"
            src="${__config.CDN_URL}"
            data-endpoint="${__config.NOTIFICATIONS_API_URL}"
            data-configured-domain="${project.website.domain}"
            data-project-id="${project.unique_id}"
            data-pinglet-id="${project.website?.pinglet_id?.publicKey}"
            data-checksum="sha384-bt2+37hfBbS8dxEUfbyk7QYPqeaSU/22+ZdVPh3xC1lMUeTKGl1UPg6wjiW0EkkN"
            data-load-templates="true"
    />
}

export default PingletWidget`
    const OLD_VERSION = `<!-- Pinglet Default Notifications v0.0.2 -->
    <script
        type="module"
        crossorigin="anonymous"
        src="${__config.CDN_URL}"
        data-endpoint="${__config.NOTIFICATIONS_API_URL}"
        data-configured-domain="${project.website.domain}"
        data-project-id="${project.unique_id}"
        data-pinglet-id="${project.website?.pinglet_id?.publicKey}"
        data-checksum="sha384-Y7YXYX2j5YloeGIEAei75Q6PcXH+o/A93sGoo8u3SxeGjMUbmR+JqizhPOPKfiy3"
        data-load-templates="true"
    ></script>`
    const snippets = [
        { value: "editor", label: "HTML / React / Vite / PHP / WordPress", file: "index.html", code },
        { value: "preview", label: "Next.js", file: "PingletWidget.tsx", code: NEXTJS },
        { value: "pinglet", label: "Legacy", file: "index.html", code: OLD_VERSION },
    ]
    return (
        <Tabs defaultValue={"editor"} className="space-y-3">
            <TabsList className="h-auto flex-wrap justify-start">
                {snippets.map((s) => (
                    <TabsTrigger key={s.value} value={s.value}>{s.label}</TabsTrigger>
                ))}
            </TabsList>
            {snippets.map((s) => (
                <TabsContent key={s.value} value={s.value} className="mt-0">
                    <div className="overflow-hidden rounded-lg border bg-muted/40">
                        <div className="flex items-center justify-between border-b bg-muted/60 py-1.5 pl-3 pr-1.5">
                            <span className="font-mono text-xs text-muted-foreground">{s.file}</span>
                            <CopyButton
                                value={s.code}
                                label={`Copy ${s.label} snippet`}
                                onCopied={() => copyToClipboard(s.code, `template-${id}`)}
                            />
                        </div>
                        <pre className="max-h-[360px] overflow-auto p-4 text-xs leading-relaxed text-foreground">
                            <code className="font-mono">{s.code}</code>
                        </pre>
                    </div>
                </TabsContent>
            ))}
        </Tabs>
    )
}

export default EditorTabs