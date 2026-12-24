import React from "react";

import { BookOpen, ChevronRight, Code, Folder, Globe, Tag } from "lucide-react";
import { ProjectDetailsResponse } from "@/lib/interfaces/project.interface";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { SectionCard } from "@/components/dashboard/section-card";
import { PropertyList } from "@/components/dashboard/property-list";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { CopyField } from "@/components/dashboard/copy-field";

/** Right-hand column of the project detail page: website, category and quick links. */
const ProjectWebsiteInfoCard = ({
    project,
    website,
    copyToClipboard,
    category
}: {
    project: ProjectDetailsResponse;
    website: ProjectDetailsResponse["website"];
    category: ProjectDetailsResponse["category"];
    copyToClipboard: (text: string, type: string) => void;
}) => {
    return (
        <div className="space-y-6">
            {/* Project properties */}
            <SectionCard title="Properties">
                <div className="space-y-4">
                    <CopyField
                        label="Project ID"
                        value={project.unique_id.toString()}
                        onCopied={() => copyToClipboard(project.unique_id.toString(), "project")}
                    />
                    <PropertyList
                        items={[
                            { label: "Status", value: <StatusBadge status={project.is_active ? "active" : "inactive"} /> },
                            { label: "Created", value: <span className="numeric">{formatDate(project.created_at)}</span> },
                            { label: "Updated", value: <span className="numeric">{formatDate(project.updated_at)}</span> },
                        ]}
                    />
                </div>
            </SectionCard>

            {/* Website Information */}
            <SectionCard
                title="Website"
                description="Domain and configuration"
                icon={Globe}
                actions={
                    <Link href={`/u/websites/${website.id}`} className="text-xs font-medium text-primary hover:underline">
                        View
                    </Link>
                }
            >
                <div className="space-y-4">
                    <PropertyList
                        items={[
                            { label: "Name", value: website.name },
                            { label: "Domain", value: website.domain, mono: true },
                            { label: "Status", value: <StatusBadge status={website.is_active ? "live" : "offline"} /> },
                            { label: "Created", value: <span className="numeric">{formatDate(website.created_at)}</span> },
                            { label: "Last updated", value: <span className="numeric">{formatDate(website.updated_at)}</span> },
                        ]}
                    />
                    <CopyField
                        label="Website ID"
                        value={website.id.toString()}
                        onCopied={() => copyToClipboard(website.id.toString(), "website")}
                    />
                    <div className="space-y-2">
                        <div className="text-xs font-medium text-muted-foreground">Tags</div>
                        {website.tags.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                                {website.tags.map((tag, index) => (
                                    <Badge key={index} variant="soft">
                                        <Tag className="h-3 w-3" />
                                        {tag}
                                    </Badge>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-muted-foreground">No tags assigned</p>
                        )}
                    </div>
                </div>
            </SectionCard>

            {/* Category Information */}
            <SectionCard title="Category" icon={Folder} actions={category ? <StatusBadge status={category.is_active ? "active" : "inactive"} /> : undefined}>
                {!category ? (
                    <p className="text-[13px] text-muted-foreground">No category assigned. Pick one in project settings.</p>
                ) : (
                <div className="space-y-3">
                    <PropertyList
                        items={[
                            { label: "Name", value: category.name },
                            { label: "Slug", value: category.slug, mono: true },
                        ]}
                    />
                    {category.description && (
                        <p className="text-[13px] leading-relaxed text-muted-foreground">{category.description}</p>
                    )}
                </div>
                )}
            </SectionCard>

            {/* Quick Actions */}
            <SectionCard title="Resources" flush>
                <div className="divide-y">
                    {[
                        { href: "/docs", icon: BookOpen, label: "SDK documentation", hint: "Integration guides and custom events" },
                        { href: "/docs", icon: Code, label: "API documentation", hint: "REST endpoints and payloads" },
                    ].map((item) => (
                        <Link
                            key={item.label}
                            href={item.href}
                            target="_blank"
                            className="group flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-muted/50"
                        >
                            <span className="flex min-w-0 items-center gap-3">
                                <item.icon className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                                <span className="min-w-0">
                                    <span className="block text-sm font-medium">{item.label}</span>
                                    <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>
                                </span>
                            </span>
                            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                        </Link>
                    ))}
                </div>
            </SectionCard>
        </div>
    );
};

export default ProjectWebsiteInfoCard;
