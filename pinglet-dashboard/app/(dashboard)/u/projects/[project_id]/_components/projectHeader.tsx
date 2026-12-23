import { ProjectDetailsResponse } from '@/lib/interfaces/project.interface'
import { formatDate } from '@/lib/utils'
import { ArrowLeft, BookOpen, Layers, Pencil } from 'lucide-react'
import Link from 'next/link'
import React from 'react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/dashboard/status-badge'
import { CopyButton } from '@/components/dashboard/copy-field'

const ProjectHeader = ({ project, copyToClipboard }: { project: ProjectDetailsResponse, copyToClipboard: (text: string, type: string) => void }) => {
    return (
        <div className="flex flex-col gap-4">
            <div>
                <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
                    <Link href="/u/projects">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Projects
                    </Link>
                </Button>
            </div>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border bg-primary-soft text-primary">
                        <Layers className="h-6 w-6" />
                    </span>
                    <div className="min-w-0 space-y-1.5">
                        <div className="eyebrow">Project</div>
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="truncate font-display text-2xl font-semibold tracking-tight md:text-[28px]">
                                {project.name}
                            </h1>
                            <StatusBadge status={project.is_active ? 'active' : 'inactive'} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                                <code className="font-mono">{project.unique_id}</code>
                                <CopyButton
                                    value={project.unique_id.toString()}
                                    label="Copy project ID"
                                    className="h-6 w-6"
                                    onCopied={() => copyToClipboard(project.unique_id.toString(), 'project')}
                                />
                            </span>
                            <span className="numeric">Created {formatDate(project.created_at)}</span>
                            <span className="numeric">Updated {formatDate(project.updated_at)}</span>
                        </div>
                    </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button asChild variant="outline">
                        <Link href="/docs" target="_blank">
                            <BookOpen className="mr-2 h-4 w-4" />
                            SDK docs
                        </Link>
                    </Button>
                    <Button asChild>
                        <Link href={`/u/projects/${project.id}/update`}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit project
                        </Link>
                    </Button>
                </div>
            </div>
        </div>
    )
}

export default ProjectHeader
