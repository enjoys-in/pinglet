import React, { useState } from 'react';
import { Code2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SectionCard } from '@/components/dashboard/section-card';
import { ProjectDetailsResponse } from '@/lib/interfaces/project.interface';
import { __config } from '@/constants/config';
import EditorTabs from './editorTabs';


export const TemplateCard = ({ project }: { project: ProjectDetailsResponse }) => {
    const [copiedItems, setCopiedItems] = useState<string[]>([]);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const copyToClipboard = (text: string, type: string) => {

        navigator.clipboard.writeText(text);
        if (type.includes('template')) {
            setCopiedItems(prev => [...prev.filter(item => item !== type), type]);
            setTimeout(() => setCopiedItems(prev => prev.filter(item => item !== type)), 2000);
        } else {
            setCopiedId(type);
            setTimeout(() => setCopiedId(null), 2000);
        }
    };
    const templates = [
        {
            id: 'project-v.0.0.2',
            title: 'Latest Version of Pinglet Default Notifications (Recommended)',
            description: 'All Features and Customization are supported',
            
            category: project.category?.name ?? "Uncategorized",
            code: `<!-- Pinglet Default Notifications v0.0.2 -->
    <script
      type="module"
      crossorigin="anonymous"
      src="${__config.CDN_URL}"      
      data-endpoint="${__config.NOTIFICATIONS_API_URL}"
      data-configured-domain="${project.website.domain}"
      data-project-id="${project.unique_id}"
      data-pinglet-id="${project.website?.pinglet_id?.publicKey}"
      data-checksum="sha384-bt2+37hfBbS8dxEUfbyk7QYPqeaSU/22+ZdVPh3xC1lMUeTKGl1UPg6wjiW0EkkN" 
      data-load-templates="true"
    ></script>
`},


    ]


    return (
        <>
            {templates.map((template) => (
                <SectionCard
                    key={template.id}
                    icon={Code2}
                    title="Install the SDK"
                    description="Paste this snippet before the closing </body> tag of your site. All features and customization are supported."
                    actions={<Badge variant="soft">{template.category}</Badge>}
                >
                    <EditorTabs
                        project={project}
                        id={template.id}
                        copyToClipboard={copyToClipboard} code={template.code} copiedItems={copiedItems} />
                </SectionCard>
            ))}
        </>
    )
}
