"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  ArrowLeft,
  Bell,
  Calendar,
  Copy,
  Globe,
  ImageIcon,
  Loader2,
  Lock,
  Monitor,
  Plus,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { PageHeader } from "@/components/dashboard/page-header";
import { SectionCard } from "@/components/dashboard/section-card";
import { FormSection, FormFooter } from "@/components/dashboard/form-section";
import { cn } from "@/lib/utils";
import { API } from "@/lib/api/handler";
import type { AllProjectsResponse } from "@/lib/interfaces/project.interface";
import { getCachedProjects, refreshProjectsCache } from "../../_lib/cache";

/**
 * Sends through API.sendProjectNotification (JWT-protected POST /api/v1/project/:id/send;
 * the public /notifications/send endpoint requires the project secret key). With
 * "Schedule for later" the same payload carries `scheduleAt` (ISO 8601) and the API
 * queues a delayed job instead of sending now. The payload follows the send schema
 * in pinglet-api/src/utils/validators/notfication-send.ts:
 *  - type "0"  → in-page notification: { projectId, type, variant, body: { title, description, icon, url, media, buttons }, overrides }
 *  - type "-1" → browser push:        { projectId, type, variant, data: { title, body, icon, image, data: { url }, actions, silent, requireInteraction } }
 * There is no upload endpoint, so icons/media are referenced by URL.
 */

const httpUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a valid http(s) URL");

const buttonSchema = z.object({
  text: z.string().trim().min(1, "Button text is required").max(30, "Keep it under 30 characters"),
  action: z.enum(["redirect", "link", "close", "reload"]),
  url: httpUrl.optional(),
});

const formSchema = z
  .object({
    website: z.string().optional(),
    project: z.string().min(1, "Please select a project"),
    type: z.enum(["0", "-1"]),
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(100, "Title must be less than 100 characters"),
    description: z.string().trim().max(300, "Description must be less than 300 characters").optional(),
    iconUrl: httpUrl.optional(),
    clickUrl: httpUrl.optional(),
    mediaType: z.enum(["none", "image", "video", "audio"]),
    mediaUrl: httpUrl.optional(),
    buttons: z.array(buttonSchema).max(3, "Maximum 3 buttons allowed"),
    utmSource: z.string().trim().optional(),
    utmMedium: z.string().trim().optional(),
    utmCampaign: z.string().trim().optional(),
    autoDismiss: z.boolean(),
    silent: z.boolean(),
    requireInteraction: z.boolean(),
    scheduleEnabled: z.boolean(),
    /** `datetime-local` value, in the browser's timezone */
    scheduleAt: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.scheduleEnabled) {
      const at = parseLocalDateTime(v.scheduleAt);
      if (!at) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["scheduleAt"], message: "Pick a date and time" });
      } else if (at.getTime() <= Date.now() + 60_000) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["scheduleAt"], message: "Pick a time at least a minute from now" });
      } else if (at.getTime() - Date.now() > MAX_SCHEDULE_AHEAD_MS) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["scheduleAt"], message: "You can schedule up to 30 days ahead" });
      }
    }
    if (v.mediaType !== "none" && !v.mediaUrl) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["mediaUrl"], message: "Media URL is required" });
    }
    if (v.type === "0") {
      v.buttons.forEach((b, i) => {
        if ((b.action === "redirect" || b.action === "link") && !b.url) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["buttons", i, "url"], message: "A URL is required for this action" });
        }
      });
    }
    if (v.type === "-1") {
      if (v.mediaType === "video" || v.mediaType === "audio") {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["mediaType"], message: "Browser push only supports images" });
      }
      if (v.buttons.length > 2) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["buttons"], message: "Browser push supports at most 2 actions" });
      }
      if (v.buttons.some((b) => b.action === "reload")) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["buttons"], message: "“Reload” isn't available for browser push" });
      }
    }
  });

type NotificationForm = z.infer<typeof formSchema>;

const MAX_SCHEDULE_AHEAD_MS = 30 * 24 * 60 * 60 * 1000;

/** `YYYY-MM-DDTHH:mm` (datetime-local, interpreted in the browser's timezone) → Date. */
function parseLocalDateTime(value: string | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date → `YYYY-MM-DDTHH:mm` in local time, for datetime-local min/max/default. */
function toLocalInputValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const formatScheduled = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function withUtm(url: string | undefined, v: NotificationForm) {
  if (!url) return url;
  const params: Record<string, string | undefined> = {
    utm_source: v.utmSource,
    utm_medium: v.utmMedium,
    utm_campaign: v.utmCampaign,
  };
  if (!Object.values(params).some(Boolean)) return url;
  try {
    const u = new URL(url);
    for (const [k, val] of Object.entries(params)) if (val) u.searchParams.set(k, val);
    return u.toString();
  } catch {
    return url;
  }
}

function buildPayload(v: NotificationForm, project: AllProjectsResponse) {
  const clickUrl = withUtm(v.clickUrl || undefined, v);
  const icon = v.iconUrl || undefined;
  const description = v.description || undefined;

  if (v.type === "-1") {
    const data: Record<string, any> = {
      title: v.title,
      ...(description && { body: description }),
      ...(icon && { icon }),
      ...(v.mediaType === "image" && v.mediaUrl && { image: v.mediaUrl }),
      ...(clickUrl && { data: { url: clickUrl } }),
      ...(v.silent && { silent: true }),
      ...(v.requireInteraction && { requireInteraction: true }),
    };
    if (v.buttons.length > 0) {
      data.actions = v.buttons.map((b) => ({
        action: b.action === "close" ? "dismiss" : "view",
        title: b.text,
      }));
    }
    return { projectId: project.unique_id, type: "-1" as const, variant: "default", data };
  }

  const body: Record<string, any> = {
    title: v.title,
    ...(description && { description }),
    ...(icon && { icon }),
    ...(clickUrl && { url: clickUrl }),
  };
  if (v.mediaType !== "none" && v.mediaUrl) {
    body.media = { type: v.mediaType, src: v.mediaUrl };
  }
  if (v.buttons.length > 0) {
    body.buttons = v.buttons.map((b) =>
      b.action === "redirect" || b.action === "link"
        ? { text: b.text, action: b.action, src: withUtm(b.url, v) }
        : { text: b.text, action: b.action },
    );
  }
  return {
    projectId: project.unique_id,
    type: "0" as const,
    variant: "default",
    body,
    ...(v.autoDismiss ? { overrides: { auto_dismiss: true } } : {}),
  };
}

/** Turns a zod `error.format()` tree from the API into a short readable list. */
function flattenApiErrors(tree: any, path: string[] = [], out: string[] = []): string[] {
  if (!tree || typeof tree !== "object") return out;
  if (Array.isArray(tree._errors) && tree._errors.length) {
    out.push(`${path.length ? path.join(".") + ": " : ""}${tree._errors.join(", ")}`);
  }
  for (const [k, v] of Object.entries(tree)) if (k !== "_errors") flattenApiErrors(v, [...path, k], out);
  return out;
}

export default function CreateNotificationPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [projects, setProjects] = useState<AllProjectsResponse[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showPayload, setShowPayload] = useState(false);

  const form = useForm<NotificationForm>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      website: "",
      project: "",
      type: "0",
      title: "",
      description: "",
      iconUrl: "",
      clickUrl: "",
      mediaType: "none",
      mediaUrl: "",
      buttons: [],
      utmSource: "",
      utmMedium: "",
      utmCampaign: "",
      autoDismiss: false,
      silent: false,
      requireInteraction: false,
      scheduleEnabled: false,
      scheduleAt: "",
    },
  });
  const { fields: buttonFields, append, remove } = useFieldArray({ control: form.control, name: "buttons" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cached = await getCachedProjects();
      if (!cancelled && cached.length) {
        setProjects(cached);
        setProjectsLoading(false);
      }
      const fresh = await refreshProjectsCache();
      if (!cancelled) {
        if (fresh) setProjects(fresh);
        setProjectsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const values = form.watch();
  const isPush = values.type === "-1";
  const maxButtons = isPush ? 2 : 3;
  const isScheduled = values.scheduleEnabled;
  const timeZone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return "local time";
    }
  }, []);
  // Recomputed per render so the picker's bounds track the clock.
  const scheduleMin = toLocalInputValue(new Date(Date.now() + 2 * 60_000));
  const scheduleMax = toLocalInputValue(new Date(Date.now() + MAX_SCHEDULE_AHEAD_MS - 60_000));

  // Websites are derived from the project rows (website_id / website_name / website_domain).
  const websites = useMemo(() => {
    const map = new Map<string, { id: string; name: string; domain: string }>();
    for (const p of projects) {
      const id = p.website_id != null ? String(p.website_id) : p.website_domain;
      if (id && !map.has(id)) map.set(id, { id, name: p.website_name || p.website_domain, domain: p.website_domain });
    }
    return Array.from(map.values());
  }, [projects]);

  const availableProjects = useMemo(
    () =>
      values.website
        ? projects.filter((p) => (p.website_id != null ? String(p.website_id) : p.website_domain) === values.website)
        : projects,
    [projects, values.website],
  );
  const selectedProject = projects.find((p) => String(p.id) === values.project);

  const payloadPreview = useMemo(() => {
    if (!selectedProject) return null;
    try {
      return buildPayload(values, selectedProject);
    } catch {
      return null;
    }
  }, [values, selectedProject]);

  const onSubmit = async (v: NotificationForm) => {
    const project = projects.find((p) => String(p.id) === v.project);
    if (!project) {
      toast({ title: "Select a project", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      const scheduleDate = v.scheduleEnabled ? parseLocalDateTime(v.scheduleAt) : null;
      if (v.scheduleEnabled && !scheduleDate) throw new Error("Pick a date and time");
      const payload = buildPayload(v, project);
      const { data } = await API.sendProjectNotification(
        scheduleDate ? { ...payload, scheduleAt: scheduleDate.toISOString() } : payload,
      );
      if (!data?.success) throw Object.assign(new Error(data?.message || "Failed to send"), { details: data?.result });
      if (scheduleDate) {
        const at = typeof data.result?.scheduleAt === "string" ? data.result.scheduleAt : scheduleDate.toISOString();
        toast({
          title: `Scheduled for ${formatScheduled(at)}`,
          description: `${project.name} · ${isPush ? "browser push" : "in-page"}. You can cancel it from the Scheduled tab.`,
        });
        router.push("/u/notifications?tab=scheduled");
        return;
      }
      toast({
        title: "Notification sent",
        description: isPush
          ? `Queued for ${project.name}'s push subscribers.`
          : `Delivered to visitors currently on ${project.website_domain || project.name}.`,
      });
      router.push("/u/notifications");
    } catch (err: any) {
      const res = err?.response?.data ?? {};
      const details = flattenApiErrors(res.result ?? err?.details).slice(0, 4);
      toast({
        title: res.message || err?.message || "Failed to send notification",
        description: details.length ? details.join(" · ") : undefined,
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  const copyPayload = async () => {
    if (!payloadPreview) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(payloadPreview, null, 2));
      toast({ title: "Payload copied" });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  const iconSrc = values.iconUrl && /^https?:\/\//i.test(values.iconUrl) ? values.iconUrl : null;
  const imageSrc = values.mediaType === "image" && values.mediaUrl && /^https?:\/\//i.test(values.mediaUrl) ? values.mediaUrl : null;
  const previewDomain = selectedProject?.website_domain || "your-site.com";
  const previewTitle = values.title || "Notification title";
  const previewBody = values.description || "Notification description will appear here";

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div className="space-y-4">
        <Link href="/u/notifications" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Notifications
        </Link>
        <PageHeader
          eyebrow="Compose"
          title="Create notification"
          description="Send an in-page or browser push notification to a project."
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-8">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="min-w-0 space-y-8">
            {/* Target */}
            <FormSection title="Target" description="Choose where and how the notification is delivered.">
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="website"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Website</FormLabel>
                      <Select
                        value={field.value || "all"}
                        onValueChange={(v) => {
                          field.onChange(v === "all" ? "" : v);
                          form.setValue("project", "");
                        }}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="All websites" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="all">All websites</SelectItem>
                          {websites.map((w) => (
                            <SelectItem key={w.id} value={w.id}>
                              {w.name} <span className="text-muted-foreground">({w.domain})</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="project"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={projectsLoading ? "Loading projects..." : "Select project"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {availableProjects.length === 0 && (
                            <div className="px-2 py-3 text-center text-sm text-muted-foreground">
                              {projectsLoading ? "Loading..." : "No projects found"}
                            </div>
                          )}
                          {availableProjects.map((p) => (
                            <SelectItem key={p.id} value={String(p.id)} disabled={!p.is_active}>
                              {p.name}
                              {!p.is_active && " (inactive)"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {selectedProject && (
                        <FormDescription>
                          <span className="numeric">{(Number(selectedProject.subscriptions) || 0).toLocaleString()}</span> push subscribers
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Delivery</FormLabel>
                    <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Delivery type">
                      {[
                        { value: "0", title: "In-page notification", desc: "Shown to visitors currently on your site (via the Pinglet SDK)", icon: Monitor },
                        { value: "-1", title: "Browser push", desc: "Sent to subscribed browsers, even when the site is closed", icon: Bell },
                      ].map((opt) => {
                        const selected = field.value === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => field.onChange(opt.value)}
                            className={cn(
                              "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                              selected ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "hover:border-primary/40 hover:bg-muted/40",
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                                selected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                              )}
                            >
                              <opt.icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-medium">{opt.title}</p>
                              <p className="text-xs text-muted-foreground">{opt.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </FormSection>

            {/* Content */}
            <FormSection title="Content" description="What your users will see.">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel>Title</FormLabel>
                      <span className="numeric text-xs text-muted-foreground">{field.value.length}/100</span>
                    </div>
                    <FormControl>
                      <Input placeholder="Flash sale starts now" {...field} />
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
                    <div className="flex items-center justify-between">
                      <FormLabel>Description</FormLabel>
                      <span className="numeric text-xs text-muted-foreground">{(field.value ?? "").length}/300</span>
                    </div>
                    <FormControl>
                      <Textarea placeholder="Get 30% off everything for the next 2 hours." className="min-h-[90px]" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="iconUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Icon URL</FormLabel>
                      <FormControl>
                        <Input type="url" placeholder="https://example.com/icon.png" {...field} />
                      </FormControl>
                      <FormDescription>Square image, ideally 192×192</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="clickUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Click URL</FormLabel>
                      <FormControl>
                        <Input type="url" placeholder="https://example.com/sale" {...field} />
                      </FormControl>
                      <FormDescription>Opened when the notification is clicked</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </FormSection>

            {/* Media */}
            <FormSection
              title="Media"
              description={isPush ? "Browser push supports a large image." : "Attach an image, video or audio clip (video/audio need a Professional plan)."}
            >
              <div className="grid gap-4 md:grid-cols-3">
                <FormField
                  control={form.control}
                  name="mediaType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          <SelectItem value="image">Image</SelectItem>
                          <SelectItem value="video" disabled={isPush}>Video</SelectItem>
                          <SelectItem value="audio" disabled={isPush}>Audio</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {values.mediaType !== "none" && (
                  <FormField
                    control={form.control}
                    name="mediaUrl"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Media URL</FormLabel>
                        <FormControl>
                          <Input type="url" placeholder={`https://example.com/media.${values.mediaType === "image" ? "jpg" : values.mediaType === "video" ? "mp4" : "mp3"}`} {...field} />
                        </FormControl>
                        <FormDescription>Must be a publicly reachable http(s) URL</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
            </FormSection>

            {/* Buttons */}
            <FormSection title="Action buttons" description={`Up to ${maxButtons} buttons. Without buttons the whole notification uses the click URL.`}>
              {buttonFields.length === 0 && (
                <div className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                  No buttons yet.
                </div>
              )}
              {buttonFields.length > 0 && (
                <div className="space-y-3">
                  {buttonFields.map((bf, index) => {
                    const action = values.buttons?.[index]?.action;
                    return (
                      <div key={bf.id} className="grid items-start gap-3 rounded-lg border bg-muted/20 p-3 md:grid-cols-[1fr_160px_1.4fr_auto]">
                        <FormField
                          control={form.control}
                          name={`buttons.${index}.text`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="sr-only">Button {index + 1} text</FormLabel>
                              <FormControl>
                                <Input placeholder="Button text" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`buttons.${index}.action`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="sr-only">Button {index + 1} action</FormLabel>
                              <Select value={field.value} onValueChange={field.onChange}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="redirect">{isPush ? "Open URL" : "Redirect"}</SelectItem>
                                  {!isPush && <SelectItem value="link">Open in new tab</SelectItem>}
                                  <SelectItem value="close">{isPush ? "Dismiss" : "Close"}</SelectItem>
                                  {!isPush && <SelectItem value="reload">Reload page</SelectItem>}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        {(action === "redirect" || action === "link") && !isPush ? (
                          <FormField
                            control={form.control}
                            name={`buttons.${index}.url`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="sr-only">Button {index + 1} URL</FormLabel>
                                <FormControl>
                                  <Input type="url" placeholder="https://example.com" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        ) : (
                          <p className="pt-2.5 text-xs text-muted-foreground">
                            {isPush && action === "redirect" ? "Opens the click URL" : "No URL needed"}
                          </p>
                        )}
                        <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)} aria-label={`Remove button ${index + 1}`}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
              {form.formState.errors.buttons?.message && (
                <p className="text-sm font-medium text-destructive">{form.formState.errors.buttons.message}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {isPush
                    ? <>Push actions can&apos;t carry their own URL — &quot;Open URL&quot; uses the click URL above.</>
                    : <span className="numeric">{buttonFields.length}/{maxButtons} buttons</span>}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={buttonFields.length >= maxButtons}
                  onClick={() => append({ text: "", action: "redirect", url: "" })}
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add button
                </Button>
              </div>
            </FormSection>

            {/* Tracking & behaviour */}
            <FormSection title="Tracking & behaviour" description="UTM parameters are appended to the click URL and redirect buttons.">
              <div className="grid gap-4 md:grid-cols-3">
                {(["utmSource", "utmMedium", "utmCampaign"] as const).map((name) => (
                  <FormField
                    key={name}
                    control={form.control}
                    name={name}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{name === "utmSource" ? "UTM source" : name === "utmMedium" ? "UTM medium" : "UTM campaign"}</FormLabel>
                        <FormControl>
                          <Input className="font-mono text-xs" placeholder={name === "utmSource" ? "pinglet" : name === "utmMedium" ? "notification" : "summer_sale"} {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                ))}
              </div>
              {isPush ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="silent"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between gap-3 space-y-0 rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel>Silent</FormLabel>
                          <FormDescription>No sound or vibration</FormDescription>
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="requireInteraction"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between gap-3 space-y-0 rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel>Require interaction</FormLabel>
                          <FormDescription>Stays visible until clicked or dismissed</FormDescription>
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              ) : (
                <FormField
                  control={form.control}
                  name="autoDismiss"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-3 space-y-0 rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel>Auto dismiss</FormLabel>
                        <FormDescription>Hide automatically after the project&apos;s configured duration</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              )}
            </FormSection>

            {/* Scheduling */}
            <FormSection
              title="Scheduling"
              description={isScheduled ? `Sent at the chosen time (${timeZone}). Plan limits and quiet hours apply at send time.` : "Notifications are sent immediately."}
            >
              <FormField
                control={form.control}
                name="scheduleEnabled"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-3 space-y-0 rounded-lg border p-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                          field.value ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                        )}
                      >
                        <Calendar className="h-4 w-4" />
                      </span>
                      <div className="space-y-0.5">
                        <FormLabel>Schedule for later</FormLabel>
                        <FormDescription>Up to 30 days ahead</FormDescription>
                      </div>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={(checked) => {
                          field.onChange(checked);
                          if (checked && !form.getValues("scheduleAt")) {
                            // Default: next full hour at least 15 minutes out.
                            const d = new Date(Date.now() + 15 * 60_000);
                            d.setMinutes(0, 0, 0);
                            d.setHours(d.getHours() + 1);
                            form.setValue("scheduleAt", toLocalInputValue(d));
                          }
                          if (!checked) form.clearErrors("scheduleAt");
                        }}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              {isScheduled && (
                <FormField
                  control={form.control}
                  name="scheduleAt"
                  render={({ field }) => {
                    const at = parseLocalDateTime(field.value);
                    return (
                      <FormItem className="max-w-sm">
                        <FormLabel>Send at</FormLabel>
                        <FormControl>
                          <Input
                            type="datetime-local"
                            className="numeric"
                            min={scheduleMin}
                            max={scheduleMax}
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            name={field.name}
                            ref={field.ref}
                          />
                        </FormControl>
                        <FormDescription>
                          {at ? <>Sends {formatScheduled(at.toISOString())} ({timeZone})</> : <>Your timezone: {timeZone}</>}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
              )}
            </FormSection>

            <FormFooter
              hint={
                selectedProject ? (
                  <>
                    {isScheduled ? "Scheduling for " : "Sending to "}
                    <span className="font-medium text-foreground">{selectedProject.name}</span>
                    {isPush ? " push subscribers" : " live visitors"}
                  </>
                ) : (
                  "Select a project to send"
                )
              }
            >
              <Button type="button" variant="outline" asChild>
                <Link href="/u/notifications">Cancel</Link>
              </Button>
              <Button type="submit" disabled={sending || !selectedProject}>
                {sending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : isScheduled ? (
                  <Calendar className="mr-2 h-4 w-4" />
                ) : (
                  <Send className="mr-2 h-4 w-4" />
                )}
                {sending ? (isScheduled ? "Scheduling..." : "Sending...") : isScheduled ? "Schedule" : "Send now"}
              </Button>
            </FormFooter>
          </form>
        </Form>

        {/* Preview */}
        <aside className="min-w-0">
          <div className="space-y-4 xl:sticky xl:top-6">
            <SectionCard
              title="Live preview"
              description={isPush ? "Approximate browser push appearance" : "Approximate in-page appearance"}
              actions={<Badge variant="soft">{isPush ? "Push" : "In-page"}</Badge>}
              contentClassName="p-4"
            >
              {/* Faux browser window */}
              <div className="overflow-hidden rounded-lg border bg-surface shadow-xs" aria-hidden>
                <div className="flex items-center gap-2 border-b bg-surface-2 px-3 py-2">
                  <div className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-destructive/60" />
                    <span className="h-2.5 w-2.5 rounded-full bg-warning/60" />
                    <span className="h-2.5 w-2.5 rounded-full bg-success/60" />
                  </div>
                  <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md bg-card px-2 py-1 text-[11px] text-muted-foreground">
                    <Lock className="h-3 w-3 shrink-0" />
                    <span className="truncate font-mono">{previewDomain}</span>
                  </div>
                </div>

                <div className="relative min-h-[300px] p-4">
                  {/* page placeholder */}
                  <div className="space-y-2.5 opacity-60">
                    <div className="h-3 w-1/3 rounded bg-muted" />
                    <div className="h-2 w-5/6 rounded bg-muted" />
                    <div className="h-2 w-2/3 rounded bg-muted" />
                    <div className="mt-4 h-16 w-full rounded-md bg-muted" />
                    <div className="h-2 w-3/4 rounded bg-muted" />
                  </div>

                  {isPush ? (
                    /* OS-style push notification */
                    <div className="absolute inset-x-3 top-3 animate-scale-in overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg">
                      <div className="flex items-center gap-1.5 px-3 pt-2.5 text-[11px] text-muted-foreground">
                        <Globe className="h-3 w-3" />
                        <span className="truncate">{previewDomain}</span>
                        <span aria-hidden>·</span>
                        <span>now</span>
                        <X className="ml-auto h-3 w-3" />
                      </div>
                      <div className="flex gap-3 px-3 pb-3 pt-1.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold">{previewTitle}</p>
                          <p className="line-clamp-2 text-xs text-muted-foreground">{previewBody}</p>
                        </div>
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                          {iconSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={iconSrc} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <ImageIcon className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                      </div>
                      {imageSrc && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageSrc} alt="" className="max-h-36 w-full object-cover" />
                      )}
                      {(values.buttons?.length ?? 0) > 0 && (
                        <div className="grid border-t" style={{ gridTemplateColumns: `repeat(${values.buttons.length}, minmax(0, 1fr))` }}>
                          {values.buttons.map((b, i) => (
                            <span key={i} className={cn("truncate px-2 py-2 text-center text-xs font-medium", i > 0 && "border-l")}>
                              {b.text || `Action ${i + 1}`}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* In-page Pinglet toast */
                    <div className="absolute bottom-3 right-3 w-[min(280px,calc(100%-1.5rem))] animate-scale-in overflow-hidden rounded-xl border bg-card text-card-foreground shadow-lg">
                      {imageSrc && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageSrc} alt="" className="max-h-32 w-full object-cover" />
                      )}
                      <div className="flex gap-3 p-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10">
                          {iconSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={iconSrc} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <Bell className="h-4 w-4 text-primary" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start gap-2">
                            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold">{previewTitle}</p>
                            <X className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                          </div>
                          <p className="line-clamp-3 text-xs text-muted-foreground">{previewBody}</p>
                          {values.mediaType !== "none" && values.mediaType !== "image" && values.mediaUrl && (
                            <p className="mt-1 text-[11px] capitalize text-muted-foreground">{values.mediaType} attached</p>
                          )}
                        </div>
                      </div>
                      {(values.buttons?.length ?? 0) > 0 && (
                        <div className="flex gap-2 px-3 pb-3">
                          {values.buttons.map((b, i) => (
                            <span
                              key={i}
                              className={cn(
                                "flex-1 truncate rounded-md px-2 py-1.5 text-center text-xs font-medium",
                                i === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                              )}
                            >
                              {b.text || `Button ${i + 1}`}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">
                Rendering varies by browser, OS and your project&apos;s theme.
              </p>
            </SectionCard>

            <SectionCard
              title="API payload"
              description="POST /api/v1/notifications/send"
              contentClassName="p-0"
              actions={
                <div className="flex items-center gap-1">
                  {showPayload && payloadPreview && (
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={copyPayload} aria-label="Copy payload">
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowPayload((s) => !s)} aria-expanded={showPayload}>
                    {showPayload ? "Hide" : "Show"}
                  </Button>
                </div>
              }
            >
              {showPayload && (
                <pre className="max-h-80 overflow-auto bg-muted/40 p-4 font-mono text-[11px] leading-relaxed">
                  {payloadPreview ? JSON.stringify(payloadPreview, null, 2) : "Select a project to build the payload"}
                </pre>
              )}
            </SectionCard>
          </div>
        </aside>
      </div>
    </div>
  );
}
