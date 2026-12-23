"use client";
import { ProjectDetailsResponse } from "@/lib/interfaces/project.interface";
import React, { useEffect, useState } from "react";
import { Globe, Webhook, Users, UserCheck } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";

import { toast } from "@/hooks/use-toast";
import { API } from "@/lib/api/handler";
import { TemplateCard } from "./integrationCard";
import WebhookCard from "./webhookCard";
import ServerKeyCard from "./serverKeyCard";
import ProjectHeader from "./projectHeader";
import ProjectWebsiteInfoCard from "./projectWebsiteInfoCard";
import type { WebhookResponse } from "@/lib/interfaces/webhook.interface";
import { RecentNotificationsCard } from "../../../dashboard/_components/recent-notifications-card";
import { getCachedProjects, refreshProjectsCache } from "../../../_lib/cache";

const ProjectDetails = ({ project }: { project: ProjectDetailsResponse }) => {
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [onlineCount, setOnlineCount] = useState<number | null>(null);
    const [subscriberCount, setSubscriberCount] = useState<number | null>(null);
    const [webhooks, setWebhooks] = useState<WebhookResponse[]>([]);
    const [webhooksLoading, setWebhooksLoading] = useState(true);

    // Subscriber count comes from the GET /projects list row (`subscriptions`), cache-first.
    useEffect(() => {
        let cancelled = false;
        const pick = (rows: { id: number; subscriptions: number | string }[] | null) => {
            const row = rows?.find((r) => Number(r.id) === Number(project.id));
            if (!cancelled && row) setSubscriberCount(Number(row.subscriptions) || 0);
            return !!row;
        };
        getCachedProjects().then((rows) => {
            pick(rows);
            return refreshProjectsCache();
        }).then((fresh) => {
            if (fresh && !pick(fresh) && !cancelled) setSubscriberCount(0);
        });
        return () => { cancelled = true; };
    }, [project.id]);

    // Webhooks are account-level in the API (no project relation), so list the account's webhooks.
    useEffect(() => {
        let cancelled = false;
        API.getAllWebhooks()
            .then(({ data }) => {
                if (!cancelled && data?.success && Array.isArray(data.result)) setWebhooks(data.result);
            })
            .catch(() => {})
            .finally(() => { if (!cancelled) setWebhooksLoading(false); });
        return () => { cancelled = true; };
    }, []);

    useEffect(() => {
        const fetchPresence = async () => {
            try {
                const res = await API.getPresenceOnline(project.unique_id.toString());
                setOnlineCount(res.data?.result?.online ?? null);
            } catch { /* ignore */ }
        };
        fetchPresence();
        const interval = setInterval(fetchPresence, 30000);
        return () => clearInterval(interval);
    }, [project.unique_id]);

    const copyToClipboard = (text: string, type: string) => {
        navigator.clipboard.writeText(text);
        setCopiedId(type);
        setTimeout(() => setCopiedId(null), 2000);
        toast({
            title: "Copied to clipboard!",
            description: type === "project" ? "Project ID copied." : type === "website" ? "Website ID copied." : "Snippet copied.",
        });
    };

    return (
        <div className="flex flex-col gap-6 animate-fade-up">
            {/* Header Section */}
            <ProjectHeader project={project} copyToClipboard={copyToClipboard} />

            {/* Metrics Overview */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="panel flex flex-col gap-3 p-4">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-muted-foreground">Online now</span>
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-success/10 text-success">
                            <Users className="h-3.5 w-3.5" />
                        </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                        {onlineCount !== null && <span className="live-dot" aria-hidden />}
                        <span className="numeric font-display text-[28px] font-semibold leading-none tracking-tight">
                            {onlineCount === null ? "—" : onlineCount.toLocaleString()}
                        </span>
                    </div>
                    <div className="text-xs text-muted-foreground">Live visitors · refreshes every 30s</div>
                </div>
                <StatCard
                    icon={UserCheck}
                    label="Subscribers"
                    value={subscriberCount === null ? "—" : subscriberCount.toLocaleString()}
                    hint="Push subscribers for this project"
                />
                <StatCard
                    icon={Globe}
                    tone={project.website?.is_active ? "success" : "neutral"}
                    label="Website status"
                    value={project.website?.is_active ? "Live" : "Offline"}
                    hint={<span className="font-mono">{project.website?.domain}</span>}
                />
                <StatCard
                    icon={Webhook}
                    tone="info"
                    label="Account webhooks"
                    value={webhooksLoading ? "—" : webhooks.length}
                    hint={`${project.website?.tags?.length ?? 0} website tags`}
                />
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="min-w-0 space-y-6">
                    <TemplateCard project={project} />
                    <ServerKeyCard projectId={project.id} projectUniqueId={project.unique_id} />
                    <RecentNotificationsCard projectUniqueId={project.unique_id} hideProject />
                    <WebhookCard webhooks={webhooks} loading={webhooksLoading} />
                </div>
                <aside className="min-w-0">
                    <ProjectWebsiteInfoCard
                        project={project}
                        website={project.website}
                        copyToClipboard={copyToClipboard}
                        category={project.category}
                    />
                </aside>
            </div>
        </div>
    );
};

export default ProjectDetails;
