"use client";

import { use, useEffect, useState } from "react";
import { AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/dashboard/empty-state";
import { FormSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { API } from "@/lib/api/handler";
import type { WebhookResponse } from "@/lib/interfaces/webhook.interface";
import { buildWebhookConfig, TRIGGER_TYPES, WebhookForm, type WebhookFormValues } from "../../_components/webhook-form";
import { invalidateCachedFetch } from "@/lib/use-cached-fetch";

type TriggerType = WebhookFormValues["triggerType"];

/** Maps a stored webhook (config `{ [type]: cfg }`) to form values. */
function toFormValues(webhook: WebhookResponse): Partial<WebhookFormValues> {
    const type = (TRIGGER_TYPES.some((t) => t.value === webhook.type) ? webhook.type : "api") as TriggerType;
    const raw = (webhook.config ?? {}) as Record<string, any>;
    // Stored shape is { [type]: cfg }; tolerate a flat cfg from older rows.
    const cfg = (raw[type] && typeof raw[type] === "object" ? raw[type] : raw) as Record<string, any>;
    return {
        name: webhook.name ?? "",
        description: webhook.description ?? "",
        eventTrigger: (webhook.triggers_on ?? []) as string[],
        triggerType: type,
        url: typeof cfg.url === "string" ? cfg.url : "",
        botToken: typeof cfg.botToken === "string" ? cfg.botToken : "",
        chatId: cfg.chatId != null ? String(cfg.chatId) : "",
        is_active: webhook.is_active !== false,
    };
}

export default function EditWebhookPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const router = useRouter();
    const { toast } = useToast();
    const [webhook, setWebhook] = useState<WebhookResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const { data } = await API.getWebhookById(id);
                if (cancelled) return;
                if (!data?.success || !data.result) throw new Error(data?.message || "Webhook not found");
                setWebhook(data.result as WebhookResponse);
            } catch (err: any) {
                if (!cancelled) setError(err?.response?.data?.message || err?.message || "Webhook not found");
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [id]);

    async function onSubmit(values: WebhookFormValues) {
        try {
            // PUT /webhook/:id accepts name, description, is_active, triggers_on (alias eventTrigger)
            // and config either as { [type]: cfg } or flat — send it keyed by type to be explicit.
            const { data } = await API.updateWebhook(id, {
                name: values.name,
                description: values.description ?? "",
                is_active: !!values.is_active,
                triggers_on: values.eventTrigger,
                config: { [values.triggerType]: buildWebhookConfig(values) },
            });
            if (!data.success) throw new Error(data.message || "Failed to update webhook");
            toast({ title: "Webhook updated", description: "Your changes have been saved." });
            invalidateCachedFetch(`webhook:${id}`);
            router.push(`/u/webhooks/${id}`);
            router.refresh();
        } catch (err: any) {
            toast({
                title: "Error updating webhook",
                description: err?.response?.data?.message || err?.message || "Something went wrong",
                variant: "destructive",
            });
        }
    }

    return (
        <div className="flex flex-col gap-6 animate-fade-up">
            <div className="space-y-4">
                <Link
                    href={webhook ? `/u/webhooks/${id}` : "/u/webhooks"}
                    className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="h-4 w-4" />
                    {webhook ? webhook.name : "Webhooks"}
                </Link>
                <PageHeader
                    eyebrow="Integrations"
                    title="Edit webhook"
                    description="Update the events, destination and status of this webhook."
                />
            </div>

            {loading ? (
                <FormSkeleton />
            ) : error || !webhook ? (
                <EmptyState
                    icon={AlertCircle}
                    title="Webhook not found"
                    description={error ?? "This webhook doesn't exist or couldn't be loaded."}
                    action={
                        <Button asChild variant="outline">
                            <Link href="/u/webhooks">Back to webhooks</Link>
                        </Button>
                    }
                />
            ) : (
                <WebhookForm mode="edit" defaultValues={toFormValues(webhook)} onSubmit={onSubmit} />
            )}
        </div>
    );
}
