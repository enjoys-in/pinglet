"use client";

/**
 * Shared create/edit form for webhooks (used by /u/webhooks/create and /u/webhooks/[id]/edit).
 * The destination type can't change after creation (PUT /webhook/:id keeps `type`), so edit mode
 * shows it read-only and adds an active/paused switch.
 */

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";

import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ChevronDown, Globe, Info, Loader2, MessageSquare, Plus, Save, Send, Users, Webhook, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { SectionCard } from "@/components/dashboard/section-card";
import { PropertyList } from "@/components/dashboard/property-list";
import { FormSection, FormFooter } from "@/components/dashboard/form-section";

import { useRouter } from "next/navigation";
import { eventTriggers } from "../data";




// Backend (webhook.controller createNewWebhook) stores `config: { [triggerType]: body.config }`;
// the queue worker then reads config.api.url / config.slack.url / config.discord.url /
// config.teams.url, or config.telegram.{botToken, chatId}.
export const webhookFormSchema = z.object({
    name: z.string().min(2, { message: "Name must be at least 2 characters." }),
    description: z.string().optional(),
    eventTrigger: z.array(z.string()).min(1, { message: "Please select at least one event trigger." }),
    triggerType: z.enum(["api", "telegram", "slack", "discord", "teams"]),
    url: z.string().optional(),
    botToken: z.string().optional(),
    chatId: z.string().optional(),
    is_active: z.boolean().optional(),
}).superRefine((values, ctx) => {
    if (values.triggerType === "telegram") {
        if (!values.botToken?.trim()) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["botToken"], message: "Bot token is required." });
        }
        if (!values.chatId?.trim()) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["chatId"], message: "Chat ID is required." });
        }
        return;
    }
    const url = values.url?.trim() ?? "";
    if (!z.string().url().safeParse(url).success || !/^https?:\/\//i.test(url)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["url"], message: "Enter a valid http(s) URL." });
    }
})

export type WebhookFormValues = z.infer<typeof webhookFormSchema>;

/** Builds the `config` payload the API expects for a destination type (flat; the API wraps it as `{ [type]: cfg }`). */
export function buildWebhookConfig(values: WebhookFormValues) {
    return values.triggerType === "telegram"
        ? { botToken: values.botToken!.trim(), chatId: values.chatId!.trim() }
        : { url: values.url!.trim() };
}

const urlLabels: Record<string, { label: string; placeholder: string; description: string }> = {
    api: { label: "Webhook URL", placeholder: "https://example.com/webhook", description: "The URL where JSON POST requests will be sent" },
    slack: { label: "Slack Incoming Webhook URL", placeholder: "https://hooks.slack.com/services/...", description: "Create one under Slack → Apps → Incoming Webhooks" },
    discord: { label: "Discord Webhook URL", placeholder: "https://discord.com/api/webhooks/...", description: "Channel settings → Integrations → Webhooks" },
    teams: { label: "Teams Webhook URL", placeholder: "https://...webhook.office.com/...", description: "Channel → Connectors / Workflows → Incoming Webhook" },
}

export const TRIGGER_TYPES = [
    { value: "api", label: "REST URL", icon: Globe },
    { value: "telegram", label: "Telegram Bot", icon: Send },
    { value: "slack", label: "Slack Webhook", icon: Webhook },
    { value: "discord", label: "Discord Webhook", icon: MessageSquare },
    { value: "teams", label: "Microsoft Teams", icon: Users },
] as const;

interface WebhookFormProps {
    mode: "create" | "edit";
    defaultValues?: Partial<WebhookFormValues>;
    onSubmit: (values: WebhookFormValues) => Promise<void>;
}

export function WebhookForm({ mode, defaultValues, onSubmit }: WebhookFormProps) {
    const router = useRouter();
    const isEdit = mode === "edit";
    const form = useForm<WebhookFormValues>({
        resolver: zodResolver(webhookFormSchema),
        defaultValues: {
            name: "",
            description: "",
            eventTrigger: [],
            triggerType: "api",
            url: "",
            botToken: "",
            chatId: "",
            is_active: true,
            ...defaultValues,
        },
    });

    const watchedTriggerType = form.watch("triggerType");
    const watchedActive = form.watch("is_active");

    const watchedEvents = form.watch("eventTrigger");
    const watchedName = form.watch("name");
    const selectedType = TRIGGER_TYPES.find((t) => t.value === watchedTriggerType) ?? TRIGGER_TYPES[0];

    return (
        <>
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-8">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="min-w-0 space-y-8">
                        <FormSection title="Details" description="A recognisable name helps when you have several destinations.">
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Name</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Enter webhook name" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="description"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Description</FormLabel>
                                        <FormControl>
                                            <Textarea placeholder="Describe what this webhook does" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </FormSection>

                        <FormSection title="Events" description="The webhook fires whenever one of these events happens in any of your projects.">
                            <FormField
                                control={form.control}
                                name="eventTrigger"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Event triggers</FormLabel>
                                        <Popover>
                                            <PopoverTrigger asChild>
                                                <FormControl>
                                                    <Button
                                                        variant="outline"
                                                        role="combobox"
                                                        className={cn(
                                                            "h-auto min-h-9 w-full justify-between bg-card font-normal",
                                                            !field.value.length && "text-muted-foreground"
                                                        )}
                                                    >
                                                        {field.value.length > 0
                                                            ? (
                                                                <div className="flex flex-wrap gap-1 py-1 pr-2">
                                                                    {field.value.map((triggerValue) => {
                                                                        const trigger = eventTriggers.find((t) => t.value === triggerValue);
                                                                        return (
                                                                            <Badge key={triggerValue} variant="soft" className="flex items-center gap-1">
                                                                                {trigger?.label}
                                                                                <X
                                                                                    className="h-3 w-3 cursor-pointer"
                                                                                    aria-label={`Remove ${trigger?.label ?? triggerValue}`}
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        field.onChange(field.value.filter((val) => val !== triggerValue));
                                                                                    }}
                                                                                />
                                                                            </Badge>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )
                                                            : "Select event triggers..."}
                                                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                    </Button>
                                                </FormControl>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
                                                <Command>
                                                    <CommandInput placeholder="Search event trigger..." />
                                                    <CommandList>
                                                        <CommandEmpty>No event trigger found.</CommandEmpty>
                                                        <CommandGroup>
                                                            {eventTriggers.map((trigger) => (
                                                                <CommandItem
                                                                    key={trigger.value}
                                                                    onSelect={() => {
                                                                        if (field.value.includes(trigger.value)) {
                                                                            field.onChange(field.value.filter((val) => val !== trigger.value));
                                                                        } else {
                                                                            field.onChange([...field.value, trigger.value]);
                                                                        }
                                                                    }}
                                                                >
                                                                    <Checkbox
                                                                        checked={field.value.includes(trigger.value)}
                                                                        onCheckedChange={() => {
                                                                            if (field.value.includes(trigger.value)) {
                                                                                field.onChange(field.value.filter((val) => val !== trigger.value));
                                                                            } else {
                                                                                field.onChange([...field.value, trigger.value]);
                                                                            }
                                                                        }}
                                                                        className="mr-2"
                                                                    />
                                                                    <span className="flex-1">{trigger.label}</span>
                                                                    <span className="font-mono text-[10px] text-muted-foreground">{trigger.value}</span>
                                                                </CommandItem>
                                                            ))}
                                                        </CommandGroup>
                                                    </CommandList>
                                                </Command>
                                            </PopoverContent>
                                        </Popover>
                                        <FormDescription>
                                            <span className="numeric">{field.value.length}</span> of {eventTriggers.length} events selected
                                        </FormDescription>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </FormSection>

                        <FormSection title="Destination" description="Where Pinglet delivers the event payload.">
                            <FormField
                                control={form.control}
                                name="triggerType"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Trigger type</FormLabel>
                                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Trigger type">
                                            {TRIGGER_TYPES.map((t) => {
                                                const selected = field.value === t.value;
                                                return (
                                                    <button
                                                        key={t.value}
                                                        type="button"
                                                        role="radio"
                                                        aria-checked={selected}
                                                        onClick={() => !isEdit && field.onChange(t.value)}
                                                        disabled={isEdit && !selected}
                                                        className={cn(
                                                            isEdit && !selected && "cursor-not-allowed opacity-50",
                                                            "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
                                                            selected ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "hover:border-primary/40 hover:bg-muted/40",
                                                        )}
                                                    >
                                                        <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md", selected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
                                                            <t.icon className="h-3.5 w-3.5" />
                                                        </span>
                                                        <span className="font-medium">{t.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {isEdit && <FormDescription>The destination type can&apos;t be changed after creation.</FormDescription>}
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            {watchedTriggerType !== "telegram" && (
                                <FormField
                                    control={form.control}
                                    name="url"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>{urlLabels[watchedTriggerType]?.label ?? "Webhook URL"}</FormLabel>
                                            <FormControl>
                                                <Input type="url" className="font-mono text-xs" placeholder={urlLabels[watchedTriggerType]?.placeholder} {...field} />
                                            </FormControl>
                                            <FormDescription>{urlLabels[watchedTriggerType]?.description}</FormDescription>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            )}

                            {watchedTriggerType === "telegram" && (
                                <div className="grid gap-4 md:grid-cols-2">
                                    <FormField
                                        control={form.control}
                                        name="botToken"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Bot token</FormLabel>
                                                <FormControl>
                                                    <Input type="password" autoComplete="off" className="font-mono text-xs" placeholder="123456:ABC-DEF..." {...field} />
                                                </FormControl>
                                                <FormDescription>Get it from @BotFather</FormDescription>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="chatId"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Chat ID</FormLabel>
                                                <FormControl>
                                                    <Input className="font-mono text-xs" placeholder="-1001234567890" {...field} />
                                                </FormControl>
                                                <FormDescription>The user, group or channel ID the bot should post to</FormDescription>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            )}
                        </FormSection>

                        {isEdit && (
                            <FormSection title="Status" description="Paused webhooks keep their configuration but receive no events.">
                                <FormField
                                    control={form.control}
                                    name="is_active"
                                    render={({ field }) => (
                                        <FormItem className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3">
                                            <div className="space-y-0.5">
                                                <FormLabel>Active</FormLabel>
                                                <FormDescription>Deliver events to this destination.</FormDescription>
                                            </div>
                                            <FormControl>
                                                <Switch checked={!!field.value} onCheckedChange={field.onChange} aria-label="Webhook active" />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />
                            </FormSection>
                        )}

                        <FormFooter hint={isEdit ? "Changes apply to the next delivered event." : "You can send a test event from the webhook list after creating it."}>
                            <Button type="button" variant="outline" onClick={() => router.back()}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.formState.isSubmitting}>
                                {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : isEdit ? <Save className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                                {form.formState.isSubmitting ? (isEdit ? "Saving..." : "Creating...") : isEdit ? "Save changes" : "Create webhook"}
                            </Button>
                        </FormFooter>
                    </form>
                </Form>

                <aside className="min-w-0">
                    <div className="space-y-4 xl:sticky xl:top-6">
                        <SectionCard title="Summary" icon={selectedType.icon}>
                            <PropertyList
                                items={[
                                    { label: "Name", value: watchedName || <span className="text-muted-foreground">Untitled</span> },
                                    { label: "Destination", value: selectedType.label },
                                    { label: "Events", value: <span className="numeric">{watchedEvents.length}</span> },
                                    ...(isEdit ? [{ label: "Status", value: <StatusBadge status={watchedActive ? "active" : "paused"} /> }] : []),
                                ]}
                            />
                            {watchedEvents.length > 0 && (
                                <div className="mt-4 flex flex-wrap gap-1.5 border-t pt-4">
                                    {watchedEvents.map((v) => (
                                        <Badge key={v} variant="muted" className="font-mono text-[10px]">{v}</Badge>
                                    ))}
                                </div>
                            )}
                        </SectionCard>
                        <SectionCard title="How delivery works" icon={Info}>
                            <ul className="space-y-2.5 text-[13px] text-muted-foreground">
                                <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />Events are queued and delivered in the background.</li>
                                <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />REST URLs receive a JSON <code className="font-mono text-xs text-foreground">POST</code> request.</li>
                                <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />Slack, Discord, Teams and Telegram receive a formatted message.</li>
                                <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />Success and failure counts show on the webhook&apos;s detail page.</li>
                            </ul>
                        </SectionCard>
                    </div>
                </aside>
            </div>
        </>
    );
}
