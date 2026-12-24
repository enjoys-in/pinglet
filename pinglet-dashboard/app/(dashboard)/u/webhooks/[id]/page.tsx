"use client"

import { AlertCircle, Webhook, Zap, CheckCircle, XCircle, ChevronLeft, ListChecks, Settings2, Clock, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCachedFetch } from '@/lib/use-cached-fetch';
import { DetailSkeleton } from '@/components/dashboard/skeletons';
import { fetchApiResult } from '../../_lib/page-data';
import { WebhookResponse } from '@/lib/interfaces/webhook.interface';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/dashboard/page-header';
import { StatCard } from '@/components/dashboard/stat-card';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SectionCard } from '@/components/dashboard/section-card';
import { StatusBadge } from '@/components/dashboard/status-badge';
import { PropertyList } from '@/components/dashboard/property-list';
import { CopyButton, CopyField } from '@/components/dashboard/copy-field';
import { eventTriggers } from '../data';

function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
}

/** Cache-first: instant on revisit, refreshed in the background (see useCachedFetch). */
export default function WebhookDetailsPage() {
    const { id } = useParams<{ id: string }>();
    const { data: webhook, error } = useCachedFetch(`webhook:${id}`, () =>
        fetchApiResult<WebhookResponse>('/api/v1/webhook/' + id),
    );

    if (!webhook && !error) return <DetailSkeleton />;
    if (error || !webhook) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <EmptyState
                    icon={AlertCircle}
                    title="Webhook not found"
                    description="This webhook doesn't exist or couldn't be loaded."
                    className="w-full max-w-md"
                    action={
                        <Button asChild variant="outline">
                            <Link href="/u/webhooks">Back to webhooks</Link>
                        </Button>
                    }
                />
            </div>
        );
    }

    const triggers = webhook.triggers_on ?? [];
    const config = webhook.config ?? {};
    const success = webhook.success_count ?? 0;
    const failure = webhook.failure_count ?? 0;
    const total = webhook.triggers ?? success + failure;
    const successRate = webhook.success_rate ?? (total > 0 ? (success / total) * 100 : null);
    const labelFor = (value: string) => eventTriggers.find((t) => t.value === value)?.label ?? value;

    return (
        <div className="flex flex-col gap-6 animate-fade-up">
            <div className="space-y-4">
                <Link href="/u/webhooks" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
                    <ChevronLeft className="h-4 w-4" />
                    Webhooks
                </Link>
                <PageHeader
                    eyebrow={<span className="capitalize">{webhook.type} webhook</span>}
                    title={
                        <span className="flex items-center gap-3">
                            <span className="truncate">{webhook.name}</span>
                            <StatusBadge status={webhook.is_active ? 'active' : 'paused'} className="font-sans" />
                        </span>
                    }
                    description={webhook.description || undefined}
                    actions={
                        <>
                            <Button asChild variant="outline">
                                <Link href="/u/webhooks">All webhooks</Link>
                            </Button>
                            <Button asChild>
                                <Link href={`/u/webhooks/${webhook.id}/edit`}>
                                    <Pencil className="mr-2 h-4 w-4" />
                                    Edit
                                </Link>
                            </Button>
                        </>
                    }
                />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Total triggers" value={total.toLocaleString()} icon={Zap} tone="primary" hint="All time deliveries" />
                <StatCard label="Successful" value={success.toLocaleString()} icon={CheckCircle} tone="success" />
                <StatCard label="Failed" value={failure.toLocaleString()} icon={XCircle} tone={failure > 0 ? 'destructive' : 'neutral'} />
                <StatCard
                    label="Success rate"
                    value={successRate === null ? '—' : `${Number(successRate).toFixed(1)}%`}
                    icon={Clock}
                    tone="info"
                    hint={webhook.last_triggered_at ? `Last ${formatDate(webhook.last_triggered_at)}` : 'Never triggered'}
                />
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="min-w-0 space-y-6">
                    <SectionCard
                        title="Event triggers"
                        description="Events that cause this webhook to fire"
                        icon={ListChecks}
                        actions={<Badge variant="muted" className="numeric">{triggers.length}</Badge>}
                    >
                        {triggers.length > 0 ? (
                            <ul className="grid gap-2 sm:grid-cols-2">
                                {triggers.map((trigger, i) => (
                                    <li key={i} className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-2">
                                        <span className="text-sm font-medium">{labelFor(trigger)}</span>
                                        <code className="truncate font-mono text-[11px] text-muted-foreground">{trigger}</code>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <EmptyState compact icon={ListChecks} title="No triggers configured" />
                        )}
                    </SectionCard>

                    <SectionCard title="Configuration" description="Destination settings stored for this webhook" icon={Settings2}>
                        {Object.keys(config).length > 0 ? (
                            <CopyField value={JSON.stringify(config, null, 2)} multiline />
                        ) : (
                            <EmptyState compact icon={Settings2} title="No configuration set" />
                        )}
                    </SectionCard>
                </div>

                <SectionCard title="Properties" icon={Webhook} className="h-fit">
                    <PropertyList
                        items={[
                            {
                                label: 'ID',
                                value: (
                                    <span className="inline-flex items-center gap-1">
                                        <span className="font-mono text-xs">{webhook.id}</span>
                                        <CopyButton value={String(webhook.id)} label="Copy webhook ID" className="h-6 w-6" />
                                    </span>
                                ),
                            },
                            { label: 'Type', value: <Badge variant="soft" className="capitalize">{webhook.type}</Badge> },
                            { label: 'Status', value: <StatusBadge status={webhook.is_active ? 'active' : 'paused'} /> },
                            { label: 'Last triggered', value: webhook.last_triggered_at ? formatDate(webhook.last_triggered_at) : 'Never' },
                            { label: 'Created', value: formatDate(webhook.created_at) },
                            { label: 'Updated', value: formatDate(webhook.updated_at) },
                        ]}
                    />
                </SectionCard>
            </div>
        </div>
    );
}
