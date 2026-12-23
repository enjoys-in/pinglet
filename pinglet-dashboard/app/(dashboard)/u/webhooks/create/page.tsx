"use client";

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
import { cn } from "@/lib/utils"; // Assuming you have a cn utility for class merging
import { ArrowLeft, ChevronDown, Globe, Info, Loader2, MessageSquare, Plus, Send, Users, Webhook, X } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { SectionCard } from "@/components/dashboard/section-card";
import { PropertyList } from "@/components/dashboard/property-list";
import { FormSection, FormFooter } from "@/components/dashboard/form-section";

import { useRouter } from "next/navigation"; // Assuming Next.js for navigation
import { useToast } from "@/hooks/use-toast";
import { API } from "@/lib/api/handler";
import { eventTriggers } from "../data";

// Define your event triggers

// Define your form schema
// Backend (webhook.controller createNewWebhook) stores `config: { [triggerType]: body.config }`;
// the queue worker then reads config.api.url / config.slack.url / config.discord.url /
// config.teams.url, or config.telegram.{botToken, chatId}.
const formSchema = z.object({
    name: z.string().min(2, { message: "Name must be at least 2 characters." }),
    description: z.string().optional(),
    eventTrigger: z.array(z.string()).min(1, { message: "Please select at least one event trigger." }),
    triggerType: z.enum(["api", "telegram", "slack", "discord", "teams"]),
    url: z.string().optional(),
    botToken: z.string().optional(),
    chatId: z.string().optional(),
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

const urlLabels: Record<string, { label: string; placeholder: string; description: string }> = {
    api: { label: "Webhook URL", placeholder: "https://example.com/webhook", description: "The URL where JSON POST requests will be sent" },
    slack: { label: "Slack Incoming Webhook URL", placeholder: "https://hooks.slack.com/services/...", description: "Create one under Slack → Apps → Incoming Webhooks" },
    discord: { label: "Discord Webhook URL", placeholder: "https://discord.com/api/webhooks/...", description: "Channel settings → Integrations → Webhooks" },
    teams: { label: "Teams Webhook URL", placeholder: "https://...webhook.office.com/...", description: "Channel → Connectors / Workflows → Incoming Webhook" },
}

const TRIGGER_TYPES = [
    { value: "api", label: "REST URL", icon: Globe },
    { value: "telegram", label: "Telegram Bot", icon: Send },
    { value: "slack", label: "Slack Webhook", icon: Webhook },
    { value: "discord", label: "Discord Webhook", icon: MessageSquare },
    { value: "teams", label: "Microsoft Teams", icon: Users },
] as const;

export default function CreateWebhookPage() {
    const { toast } = useToast();
    const router = useRouter();
    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: "",
            description: "",
            eventTrigger: [],
            triggerType: "api",
            url: "",
            botToken: "",
            chatId: "",
        },
    });

    const watchedTriggerType = form.watch("triggerType");

    async function onSubmit(values: z.infer<typeof formSchema>) {
        try {
            const config = values.triggerType === "telegram"
                ? { botToken: values.botToken!.trim(), chatId: values.chatId!.trim() }
                : { url: values.url!.trim() };
            const { data } = await API.createWebhook({
                name: values.name,
                description: values.description,
                eventTrigger: values.eventTrigger,
                triggerType: values.triggerType,
                config,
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
                description: error.message || "Something went wrong",
                variant: "destructive",
            });
        }
    }
    const watchedEvents = form.watch("eventTrigger");
    const watchedName = form.watch("name");
    const selectedType = TRIGGER_TYPES.find((t) => t.value === watchedTriggerType) ?? TRIGGER_TYPES[0];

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
                                                        onClick={() => field.onChange(t.value)}
                                                        className={cn(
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

                        <FormFooter hint="You can send a test event from the webhook list after creating it.">
                            <Button type="button" variant="outline" onClick={() => router.back()}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.formState.isSubmitting}>
                                {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                                {form.formState.isSubmitting ? "Creating..." : "Create webhook"}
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
        </div>
    );
}
