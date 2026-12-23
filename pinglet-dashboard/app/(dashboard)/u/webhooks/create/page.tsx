"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/dashboard/page-header";
import { useToast } from "@/hooks/use-toast";
import { API } from "@/lib/api/handler";
import { buildWebhookConfig, WebhookForm, type WebhookFormValues } from "../_components/webhook-form";

// Backend (webhook.controller createNewWebhook) stores `config: { [triggerType]: body.config }`;
// the queue worker then reads config.api.url / config.slack.url / config.discord.url /
// config.teams.url, or config.telegram.{botToken, chatId}.
export default function CreateWebhookPage() {
    const { toast } = useToast();
    const router = useRouter();

    async function onSubmit(values: WebhookFormValues) {
        try {
            const { data } = await API.createWebhook({
                name: values.name,
                description: values.description,
                eventTrigger: values.eventTrigger,
                triggerType: values.triggerType,
                config: buildWebhookConfig(values),
            });
            if (data.success) {
                toast({
                    title: "Webhook created successfully",
                    description: "Your webhook has been created.",
                });
                router.push("/u/webhooks");
            } else {
                toast({
                    title: "Error creating webhook",
                    description: data.message,
                    variant: "destructive",
                });
            }
        } catch (error: any) {
            toast({
                title: "Error creating webhook",
                description: error?.response?.data?.message || error.message || "Something went wrong",
                variant: "destructive",
            });
        }
    }

    return (
        <div className="flex flex-col gap-6 animate-fade-up">
            <div className="space-y-4">
                <Link href="/u/webhooks" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
                    <ArrowLeft className="h-4 w-4" />
                    Webhooks
                </Link>
                <PageHeader
                    eyebrow="Integrations"
                    title="Add webhook"
                    description="Create a new webhook to integrate with external services."
                />
            </div>

            <WebhookForm mode="create" onSubmit={onSubmit} />
        </div>
    );
}
