"use client"

import { useState, useCallback } from "react"
import { useFieldArray, useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Bell, Sparkles, SendHorizontal, RotateCcw, Plus, Trash2, Copy, Check,
  Monitor, Smartphone, Layers, Image, Video, Volume2, Code2,
  ChevronDown, ChevronUp, Zap, Eye, ExternalLink
} from "lucide-react"
import { API } from "@/lib/api/handler"
import { __config } from "@/constants/config"
import { DEFAULT_IMAGE } from "@/lib/utils"
import { showToast } from "@/components/brand-toaster/toastContainer"
import { PageHero } from "@/components/marketing/page-hero"
import { Container, SectionHeading } from "@/components/marketing/layout-primitives"
import { CodeBlock } from "@/components/marketing/code-block"

// ─── Notification Types ────────────────────────────────────────────────────────
const NOTIFICATION_TYPES = [
  {
    id: "-1",
    label: "Browser Push",
    icon: Smartphone,
    description: "Native OS push notification via service worker. Works even if the tab is closed.",
    badge: "OS Level",
  },
  {
    id: "0",
    label: "Glassmorphism",
    icon: Layers,
    description: "Frosted-glass card notification with rich media, stacking, tag dedup, and dark mode.",
    badge: "Live",
  },
  {
    id: "1",
    label: "Custom Template",
    icon: Code2,
    description: "Server-rendered HTML template with custom variables and branding.",
    badge: "Template",
  },
  {
    id: "2",
    label: "Compat Alias",
    icon: Monitor,
    description: "Backward compatible alias for Type 0. Both render identically in v0.0.3.",
    badge: "Compat",
  },
]

// ─── Form Schema ────────────────────────────────────────────────────────────────
const formSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().optional(),
  pushIcon: z.string().optional(),
  pushImage: z.string().optional(),
  pushUrl: z.string().optional(),
  requireInteraction: z.boolean().optional(),
  mediaType: z.string().optional(),
  mediaSrc: z.string().optional(),
  bodyIcon: z.string().optional(),
  bodyLogo: z.string().optional(),
  bodyUrl: z.string().optional(),
  templateId: z.string().optional(),
  variant: z.string().optional(),
  tag: z.string().optional(),
  buttons: z.array(
    z.object({
      text: z.string().min(1, "Required"),
      action: z.string().min(1, "Required"),
      src: z.string().optional(),
      event: z.string().optional(),
      eventData: z.string().optional(),
    })
  ).max(3),
})

type FormValues = z.infer<typeof formSchema>

const MEDIA_PRESETS: Record<string, string> = {
  image: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&q=80",
  video: "http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  audio: "http://commondatastorage.googleapis.com/codeskulptor-assets/Evillaugh.ogg",
  iframe: "https://www.youtube.com/embed/dQw4w9WgXcQ",
}

// ─── Main Component ─────────────────────────────────────────────────────────────
export default function PlaygroundPage() {
  const [selectedType, setSelectedType] = useState("0")
  const [sending, setSending] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showPayload, setShowPayload] = useState(false)

  const PID = __config.APP.APP_ENV === "DEV"
    ? "0e5c2a5f527acdbe13791234"
    : "84d5cbb85cf887d76b55492f"

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      pushIcon: "",
      pushImage: "",
      pushUrl: "",
      requireInteraction: false,
      mediaType: "none",
      mediaSrc: "",
      bodyIcon: "",
      bodyLogo: "",
      bodyUrl: "",
      templateId: "",
      variant: "",
      tag: "",
      buttons: [],
    },
  })

  const { watch, handleSubmit, reset } = form
  const { fields: buttonFields, append, remove } = useFieldArray({ control: form.control, name: "buttons" })
  const watchedButtons = watch("buttons")

  const buildPayload = useCallback((data: FormValues) => {
    const payload: Record<string, any> = { projectId: PID }

    switch (selectedType) {
      case "-1": {
        payload.type = "-1"
        payload.variant = "default"
        payload.data = {
          title: data.title,
          ...(data.description && { description: data.description }),
          icon: data.pushIcon || DEFAULT_IMAGE,
          ...(data.pushImage && { image: data.pushImage }),
          ...(data.requireInteraction && { requireInteraction: true }),
          ...(data.pushUrl && { data: { url: data.pushUrl } }),
        }
        if (data.buttons.length > 0) {
          payload.data.actions = data.buttons.map((b: any) => ({
            text: b.text,
            action: b.action === "close" ? "dismiss" : b.action === "redirect" ? "view" : b.action,
            ...(b.src && { icon: b.src }),
          }))
        }
        break
      }
      case "0": {
        payload.type = "0"
        payload.variant = "default"
        payload.body = {
          title: data.title,
          ...(data.description && { description: data.description }),
          ...(data.bodyIcon && { icon: data.bodyIcon }),
          ...(data.bodyLogo && { logo: data.bodyLogo }),
          ...(data.bodyUrl && { url: data.bodyUrl }),
        }
        if (data.mediaType && data.mediaType !== "none") {
          payload.body.media = {
            type: data.mediaType,
            src: data.mediaSrc || MEDIA_PRESETS[data.mediaType] || DEFAULT_IMAGE,
          }
        }
        if (data.buttons.length > 0) {
          payload.body.buttons = data.buttons.map((b: any) => ({
            text: b.text, action: b.action, ...(b.src && { src: b.src }),
            ...(b.action === "event" && b.event && { event: b.event }),
            ...(b.action === "event" && b.eventData && { data: (() => { try { return JSON.parse(b.eventData) } catch { return b.eventData } })() }),
          }))
        }
        break
      }
      case "1": {
        payload.type = "1"
        payload.template_id = data.templateId || "template-abc"
        payload.variant = data.variant || "default"
        payload.data = { title: data.title, ...(data.description && { description: data.description }) }
        break
      }
      case "2": {
        payload.type = "2"
        if (data.tag) payload.tag = data.tag
        payload.body = {
          title: data.title,
          ...(data.description && { description: data.description }),
          ...(data.bodyIcon && { icon: data.bodyIcon }),
          ...(data.bodyLogo && { logo: data.bodyLogo }),
          ...(data.bodyUrl && { url: data.bodyUrl }),
        }
        if (data.mediaType && data.mediaType !== "none" && data.mediaType !== "icon" && data.mediaType !== "logo") {
          payload.body.media = {
            type: data.mediaType,
            src: data.mediaSrc || MEDIA_PRESETS[data.mediaType] || MEDIA_PRESETS.image,
          }
        }
        if (data.buttons.length > 0) {
          payload.body.buttons = data.buttons.map((b: any) => ({
            text: b.text, action: b.action, ...(b.src && { src: b.src }),
            ...(b.action === "event" && b.event && { event: b.event }),
            ...(b.action === "event" && b.eventData && { data: (() => { try { return JSON.parse(b.eventData) } catch { return b.eventData } })() }),
          }))
        }
        break
      }
    }

    return payload
  }, [selectedType, PID])

  const onSubmit = async (data: FormValues) => {
    setSending(true)
    try {
      // demo-send always targets the server's DEMO_PROJECT_ID; sending a different
      // projectId would be rejected with 403, so let the server fill it in.
      const { projectId: _projectId, ...payload } = buildPayload(data)
      const res = await API.publicDemoNotification(payload)
      showToast({ title: res.data.message || "Notification sent!", type: "success", duration: 4000 })
    } catch (err: any) {
      const status: number | undefined = err?.response?.status
      const fallback =
        status === 404
          ? "The demo project isn't configured on this server."
          : status === 429
            ? "Too many demo sends. Please wait a moment and try again."
            : "Failed to send"
      showToast({ title: err?.response?.data?.message || fallback, type: "error", duration: 5000 })
    } finally {
      setSending(false)
    }
  }

  const handleCopyPayload = async () => {
    const data = form.getValues()
    // Copy as a reusable example, not the internal demo project id.
    const payload = { ...buildPayload(data), projectId: "YOUR_PROJECT_ID" }
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      showToast({ title: "Couldn't copy — your browser blocked clipboard access", type: "error", duration: 4000 })
    }
  }

  const currentTypeInfo = NOTIFICATION_TYPES.find(t => t.id === selectedType)!
  const maxButtons = selectedType === "-1" ? 2 : 3

  return (
    <main id="main" className="flex-1">
      <PageHero
        eyebrow="Interactive playground"
        title="Notification Playground"
        description="Test all Pinglet notification types in real-time. Configure, preview the payload, and send."
        actions={
          <>
            <a
              href="/payload-creator"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              <Code2 className="h-3.5 w-3.5" />
              Payload Creator
            </a>
            {[
              { label: "Demo v1", path: "/api/v1/public/demo.html" },
              { label: "Demo v2", path: "/api/v1/public/v2-demo.html" },
              { label: "Demo v3", path: "/api/v1/public/v3-demo.html" },
            ].map((d) => (
              <button
                key={d.path}
                onClick={() => window.open(`${__config.APP.BASE_URL}${d.path}`, "_blank", "noopener")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:border-primary/30 hover:bg-muted"
              >
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                {d.label}
              </button>
            ))}
          </>
        }
      />

      <Container className="py-12 md:py-16">
        {/* Type Selector */}
        <div className="mb-10">
          <h2 className="eyebrow mb-4">Choose notification type</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {NOTIFICATION_TYPES.map((type) => {
              const Icon = type.icon
              const isActive = selectedType === type.id
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => setSelectedType(type.id)}
                  aria-pressed={isActive}
                  className={`group relative overflow-hidden rounded-xl border bg-card p-5 text-left shadow-sm transition-[border-color,box-shadow] duration-200 ${
                    isActive
                      ? "border-primary/60 ring-1 ring-primary/40 shadow-md"
                      : "hover:border-primary/30 hover:shadow-md"
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className={`rounded-lg p-2.5 transition-colors ${isActive ? "bg-primary text-primary-foreground" : "bg-primary-soft text-primary"}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <Badge variant={isActive ? "soft" : "muted"} className="font-mono text-[10px] px-2 py-0.5">
                      {type.badge}
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-foreground mb-1 text-sm">{type.label}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{type.description}</p>
                  {isActive && (
                    <div className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
              {/* ── Left: Form Fields (3/5) ── */}
              <div className="lg:col-span-3 space-y-6">
                {/* Content Card */}
                <Card className="shadow-sm">
                  <CardContent className="p-6 space-y-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Bell className="w-4 h-4 text-primary" />
                      Content
                    </div>
                    <FormField control={form.control} name="title" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Title <span className="text-destructive">*</span></FormLabel>
                        <FormControl><Input placeholder="Hello from Pinglet!" className="bg-surface" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="description" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl><Textarea placeholder="Notification body text..." rows={3} className="bg-surface resize-none" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </CardContent>
                </Card>

                {/* Type -1: Browser Push */}
                {selectedType === "-1" && (
                  <Card className="shadow-sm">
                    <CardContent className="p-6 space-y-5">
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Smartphone className="w-4 h-4 text-primary" />
                        Browser Push Options
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField control={form.control} name="pushIcon" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Icon URL</FormLabel>
                            <FormControl><Input placeholder="https://..." className="bg-surface" {...field} /></FormControl>
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="pushImage" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Image URL</FormLabel>
                            <FormControl><Input placeholder="https://..." className="bg-surface" {...field} /></FormControl>
                          </FormItem>
                        )} />
                      </div>
                      <FormField control={form.control} name="pushUrl" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Click URL</FormLabel>
                          <FormControl><Input placeholder="https://example.com" className="bg-surface" {...field} /></FormControl>
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="requireInteraction" render={({ field }) => (
                        <FormItem className="flex items-center justify-between rounded-lg border bg-surface p-4">
                          <div>
                            <FormLabel className="mb-0">Require Interaction</FormLabel>
                            <p className="text-xs text-muted-foreground">Won&apos;t auto-dismiss until user clicks</p>
                          </div>
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                        </FormItem>
                      )} />
                    </CardContent>
                  </Card>
                )}

                {/* Type 0 & 2: Glassmorphism */}
                {(selectedType === "0" || selectedType === "2") && (
                  <Card className="shadow-sm">
                    <CardContent className="p-6 space-y-5">
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        {selectedType === "2"
                          ? <Monitor className="w-4 h-4 text-primary" />
                          : <Layers className="w-4 h-4 text-primary" />}
                        Glassmorphism Options
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField control={form.control} name="bodyIcon" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Icon (URL, emoji, or text)</FormLabel>
                            <FormControl><Input placeholder="https://... or 🔥" className="bg-surface" {...field} /></FormControl>
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="bodyLogo" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Logo URL</FormLabel>
                            <FormControl><Input placeholder="https://..." className="bg-surface" {...field} /></FormControl>
                          </FormItem>
                        )} />
                      </div>
                      <FormField control={form.control} name="bodyUrl" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Click-Through URL</FormLabel>
                          <FormControl><Input placeholder="https://example.com" className="bg-surface" {...field} /></FormControl>
                        </FormItem>
                      )} />
                      {(selectedType === "0" || selectedType === "2") && (
                        <FormField control={form.control} name="tag" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Tag (dedup key)</FormLabel>
                            <FormControl><Input placeholder="promo-summer-2026" className="bg-surface" {...field} /></FormControl>
                            <p className="text-xs text-muted-foreground">Same tag replaces the active notification</p>
                          </FormItem>
                        )} />
                      )}

                      {/* Media Selector */}
                      <div className="space-y-3">
                        <FormLabel>Media Attachment</FormLabel>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {[
                            { id: "none", label: "None", icon: "✕" },
                            ...(selectedType === "0" ? [{ id: "icon", label: "Icon", icon: "😀" }] : []),
                            { id: "image", label: "Image", icon: "🖼" },
                            { id: "video", label: "Video", icon: "🎬" },
                            { id: "audio", label: "Audio", icon: "🔊" },
                            { id: "iframe", label: "Iframe", icon: "📄" },
                          ].map(opt => {
                            const isActive = watch("mediaType") === opt.id
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => form.setValue("mediaType", opt.id)}
                                aria-pressed={isActive}
                                className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-xs font-medium transition-colors ${
                                  isActive
                                    ? "border-primary/60 bg-primary-soft text-primary"
                                    : "bg-surface text-muted-foreground hover:border-primary/30 hover:text-foreground"
                                }`}
                              >
                                <span className="text-lg">{opt.icon}</span>
                                {opt.label}
                              </button>
                            )
                          })}
                        </div>
                        {watch("mediaType") !== "none" && watch("mediaType") !== "icon" && watch("mediaType") && (
                          <FormField control={form.control} name="mediaSrc" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs">Custom Media URL <span className="text-muted-foreground">(leave empty for preset)</span></FormLabel>
                              <FormControl><Input placeholder="https://..." className="bg-surface text-sm" {...field} /></FormControl>
                            </FormItem>
                          )} />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Type 1: Template */}
                {selectedType === "1" && (
                  <Card className="shadow-sm">
                    <CardContent className="p-6 space-y-5">
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Code2 className="w-4 h-4 text-primary" />
                        Template Options
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField control={form.control} name="templateId" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Template ID <span className="text-destructive">*</span></FormLabel>
                            <FormControl><Input placeholder="template-abc" className="bg-surface" {...field} /></FormControl>
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="variant" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Variant</FormLabel>
                            <FormControl><Input placeholder="default" className="bg-surface" {...field} /></FormControl>
                          </FormItem>
                        )} />
                      </div>
                      <p className="text-xs text-muted-foreground bg-surface rounded-lg p-3 border">
                        Template rendering uses server-defined HTML/CSS. Title and description are passed as template variables.
                      </p>
                    </CardContent>
                  </Card>
                )}

                {/* Action Buttons (all types except 1) */}
                {selectedType !== "1" && (
                  <Card className="shadow-sm">
                    <CardContent className="p-6 space-y-5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <Sparkles className="w-4 h-4 text-primary" />
                          Action Buttons
                          <span className="text-xs text-muted-foreground font-normal">({buttonFields.length}/{maxButtons})</span>
                        </div>
                        {buttonFields.length < maxButtons && (
                          <Button type="button" variant="outline" size="sm" onClick={() => append({ text: "", action: "close", src: "", event: "", eventData: "" })} className="h-8 text-xs gap-1.5">
                            <Plus className="w-3 h-3" /> Add
                          </Button>
                        )}
                      </div>
                      {buttonFields.length === 0 ? (
                        <div className="rounded-lg border border-dashed py-6 text-center text-muted-foreground">
                          <p className="text-sm">No action buttons added</p>
                          <p className="text-xs mt-1">Click &quot;Add&quot; to attach buttons to your notification</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {buttonFields.map((field, index) => (
                            <div key={field.id} className="relative p-4 rounded-lg border bg-surface space-y-3">
                              <button type="button" aria-label={`Remove button ${index + 1}`} onClick={() => remove(index)} className="absolute top-3 right-3 p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <div className="grid grid-cols-2 gap-3 pr-8">
                                <FormField control={form.control} name={`buttons.${index}.text`} render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-xs">Label</FormLabel>
                                    <FormControl><Input placeholder="Click me" className="bg-background h-9 text-sm" {...field} /></FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )} />
                                <FormField control={form.control} name={`buttons.${index}.action`} render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-xs">Action</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                      <FormControl>
                                        <SelectTrigger className="bg-background h-9 text-sm">
                                          <SelectValue placeholder="Action" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        {selectedType === "-1" ? (
                                          <>
                                            <SelectItem value="view">View</SelectItem>
                                            <SelectItem value="dismiss">Dismiss</SelectItem>
                                          </>
                                        ) : (
                                          <>
                                            <SelectItem value="redirect">Redirect</SelectItem>
                                            <SelectItem value="link">Link (new tab)</SelectItem>
                                            <SelectItem value="close">Close</SelectItem>
                                            <SelectItem value="alert">Alert</SelectItem>
                                            <SelectItem value="reload">Reload</SelectItem>
                                            <SelectItem value="event">Event</SelectItem>
                                          </>
                                        )}
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )} />
                              </div>
                              {watchedButtons[index] && ["redirect", "link", "alert", "view"].includes(watchedButtons[index].action) && (
                                <FormField control={form.control} name={`buttons.${index}.src`} render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-xs">
                                      {watchedButtons[index].action === "alert" ? "Alert Message" : "URL"}
                                    </FormLabel>
                                    <FormControl>
                                      <Input placeholder={watchedButtons[index].action === "alert" ? "Hello!" : "https://..."} className="bg-background h-9 text-sm" {...field} />
                                    </FormControl>
                                  </FormItem>
                                )} />
                              )}
                              {watchedButtons[index] && watchedButtons[index].action === "event" && (
                                <div className="space-y-3">
                                  <FormField control={form.control} name={`buttons.${index}.event`} render={({ field }) => (
                                    <FormItem>
                                      <FormLabel className="text-xs">Event Name <span className="text-destructive">*</span></FormLabel>
                                      <FormControl>
                                        <Input placeholder='pinglet:addToCart' className="bg-background h-9 text-sm font-mono" {...field} />
                                      </FormControl>
                                      <p className="text-[10px] text-muted-foreground">The CustomEvent name dispatched on window</p>
                                    </FormItem>
                                  )} />
                                  <FormField control={form.control} name={`buttons.${index}.eventData`} render={({ field }) => (
                                    <FormItem>
                                      <FormLabel className="text-xs">Event Data <span className="text-muted-foreground">(JSON, optional)</span></FormLabel>
                                      <FormControl>
                                        <Textarea
                                          placeholder='{"productId": "SKU-123", "quantity": 1}'
                                          rows={3}
                                          className="bg-background text-sm font-mono resize-none"
                                          {...field}
                                        />
                                      </FormControl>
                                      <p className="text-[10px] text-muted-foreground">Sent as event.detail to your listener</p>
                                    </FormItem>
                                  )} />
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* ── Right: Payload Preview + Actions (2/5) ── */}
              <div className="lg:col-span-2 space-y-6">
                <div className="lg:sticky lg:top-6 space-y-6">
                  {/* Send Card */}
                  <Card className="shadow-sm overflow-hidden">
                    <div className="h-0.5 bg-primary" />
                    <CardContent className="p-6 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary-soft text-primary">
                          <currentTypeInfo.icon className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold">{currentTypeInfo.label}</p>
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="live-dot" /> Ready to send</p>
                        </div>
                      </div>

                      <Button
                        type="submit"
                        className="w-full h-11 gap-2 shadow-sm"
                        disabled={sending}
                      >
                        {sending ? (
                          <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                        ) : (
                          <SendHorizontal className="w-4 h-4" />
                        )}
                        {sending ? "Sending..." : "Send Notification"}
                      </Button>

                      <div className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" className="flex-1 text-xs gap-1.5" onClick={() => reset()}>
                          <RotateCcw className="w-3 h-3" /> Reset
                        </Button>
                        <Button type="button" variant="outline" size="sm" className="flex-1 text-xs gap-1.5" onClick={handleCopyPayload}>
                          {copied ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                          {copied ? "Copied!" : "Copy JSON"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Payload Preview */}
                  <Card className="shadow-sm">
                    <CardContent className="p-0">
                      <button
                        type="button"
                        onClick={() => setShowPayload(!showPayload)}
                        aria-expanded={showPayload}
                        className="w-full flex items-center justify-between p-4 text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <Eye className="w-4 h-4 text-primary" />
                          Live Payload Preview
                        </div>
                        {showPayload ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                      {showPayload && (
                        <div className="border-t">
                          <pre className="numeric p-4 text-xs font-mono overflow-auto max-h-[50vh] bg-surface text-foreground/90 rounded-b-xl leading-relaxed">
                            {JSON.stringify(buildPayload(form.getValues()), null, 2)}
                          </pre>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Type Info */}
                  <div className="panel bg-surface p-4 space-y-3">
                    <p className="eyebrow">Endpoint</p>
                    <code className="block text-xs font-mono text-foreground bg-card px-3 py-2 rounded-lg border break-all">
                      POST /api/v1/notifications/demo-send
                    </code>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      This playground uses a public, rate-limited endpoint that only targets the demo project. In production your
                      server calls <code className="font-mono text-foreground">/notifications/send</code> with your project&apos;s{" "}
                      <code className="font-mono text-foreground">x-pinglet-secret</code> header.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Badge variant="outline" className="font-mono text-[10px] font-normal">Type: {selectedType}</Badge>
                      {selectedType === "-1" && <Badge variant="outline" className="font-mono text-[10px] font-normal">Service Worker</Badge>}
                      {selectedType === "2" && <Badge variant="outline" className="font-mono text-[10px] font-normal">Tag Dedup</Badge>}
                      {selectedType === "1" && <Badge variant="outline" className="font-mono text-[10px] font-normal">Server Rendered</Badge>}
                      <Badge variant="outline" className="font-mono text-[10px] font-normal">Max {maxButtons} Buttons</Badge>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </Form>

        {/* ── Custom Events Guide ── */}
        <section className="mt-24 border-t pt-24" aria-labelledby="custom-events-heading">
          <SectionHeading
            id="custom-events-heading"
            eyebrow="Custom events"
            title="Custom Event Button Action"
            description={<>Trigger real DOM CustomEvents on the user&apos;s browser when they click a notification button. Your frontend JS listens for the event and runs any logic — add to cart, open a modal, track conversions, and more.</>}
          />

          {/* Flow Diagram */}
          <Card className="shadow-sm mb-8">
            <CardContent className="p-6">
              <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2"><Zap className="w-4 h-4 text-primary" /> How It Works</h3>
              <div className="bg-surface rounded-lg p-4 border text-xs font-mono leading-relaxed text-muted-foreground">
                <span className="text-foreground block mb-2">Flow:</span>
                1. Backend sends notification with button → action: &quot;event&quot;<br />
                2. SDK renders notification (type 0, 1, or 2 — all supported)<br />
                3. User clicks the button<br />
                4. SDK fires: <code className="text-primary">window.dispatchEvent(new CustomEvent(&quot;name&quot;, {'{'} detail: payload {'}'}))</code><br />
                5. SDK auto-dismisses the notification + tracks the click<br />
                6. Your JS listener catches the event and runs YOUR logic
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left: Schema + Actions + Send Example */}
            <div className="space-y-6">
              {/* Event Button Schema */}
              <Card className="shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2"><Code2 className="w-4 h-4 text-primary" /> Event Button Schema</h3>
                  <div className="space-y-0 divide-y">
                    {[
                      { name: "text", type: "string", req: true, desc: "Button label shown to the user" },
                      { name: "action", type: "\"event\"", req: true, desc: "Must be exactly \"event\"" },
                      { name: "event", type: "string", req: true, desc: "Custom event name (e.g. \"pinglet:addToCart\")" },
                      { name: "data", type: "any", req: false, desc: "Payload sent as event.detail — object, array, string, number" },
                    ].map((f, i) => (
                      <div key={i} className="py-3 first:pt-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <code className="text-xs font-mono font-medium text-foreground">{f.name}</code>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-primary-soft text-primary font-medium">{f.type}</span>
                          {f.req && <span className="text-[10px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive font-medium">required</span>}
                        </div>
                        <p className="text-xs text-muted-foreground">{f.desc}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* All Button Actions */}
              <Card className="shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2"><Layers className="w-4 h-4 text-primary" /> All Button Actions</h3>
                  <div className="overflow-x-auto [contain:inline-size]">
                    <table className="w-full text-xs">
                      <thead><tr className="border-b text-left text-muted-foreground"><th className="pb-2 pr-3 font-medium">Action</th><th className="pb-2 pr-3 font-medium">Required</th><th className="pb-2 font-medium">Behavior</th></tr></thead>
                      <tbody className="divide-y">
                        {[["redirect","src (URL)","Opens URL in new tab"],["link","src (URL)","Opens URL in same tab"],["alert","src (string)","Shows browser alert"],["reload","—","Reloads the page"],["close","—","Dismisses notification"],["event","event (string)","Fires CustomEvent on window"]] .map(([a,r,b],i)=>(
                          <tr key={i}><td className="py-2 pr-3"><code className="text-xs font-mono px-1.5 py-0.5 rounded bg-primary-soft text-primary">{a}</code></td><td className="py-2 pr-3 text-muted-foreground">{r}</td><td className="py-2 text-foreground">{b}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              {/* Send Example: Add to Cart */}
              <Card className="shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2"><SendHorizontal className="w-4 h-4 text-primary" /> Example: Send with Event Button</h3>
                  <p className="mb-3 text-xs text-muted-foreground">
                    <code className="font-mono text-foreground">x-pinglet-secret</code> is a server-side key from your project page. Never ship it in browser code.
                  </p>
                  <CodeBlock title="curl" lang="bash" code={`curl -X POST https://your-api/api/v1/notifications/send \\
  -H "Content-Type: application/json" \\
  -H "x-pinglet-secret: YOUR_PROJECT_SECRET" \\
  -d '{
    "type": "2",
    "projectId": "your-project-id",
    "body": {
      "title": "Flash Sale!",
      "description": "50% off — limited time only",
      "icon": "https://example.com/sale-icon.png",
      "buttons": [
        {
          "text": "Add to Cart",
          "action": "event",
          "event": "pinglet:addToCart",
          "data": {
            "productId": "SKU-123",
            "quantity": 1,
            "discount": 50,
            "source": "flash-sale-notification"
          }
        },
        { "text": "Maybe Later", "action": "close" }
      ]
    }
  }'`} />
                </CardContent>
              </Card>
            </div>

            {/* Right: Listener + React + Examples + Notes */}
            <div className="space-y-6">
              {/* Frontend Listener */}
              <Card className="shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2"><Code2 className="w-4 h-4 text-primary" /> Step-by-Step Frontend Guide</h3>
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-foreground mb-2">1. Include Pinglet SDK (already done if notifications work)</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground mb-2">2. Add your event listener AFTER the SDK script</p>
                      <CodeBlock title="html" lang="html" code={`<script>
  window.addEventListener("pinglet:addToCart", function (e) {
    console.log("Payload received:", e.detail);
    addItemToCart(e.detail.productId, e.detail.quantity);
  });
</script>`} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground mb-2">3. Send notification with event button (API / curl / dashboard)</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground mb-2">4. User clicks → your listener fires with <code className="px-1 py-0.5 rounded bg-muted text-foreground">e.detail</code></p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* React / SPA */}
              <Card className="shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2"><Code2 className="w-4 h-4 text-primary" /> React / SPA Usage</h3>
                  <p className="text-xs text-muted-foreground mb-3">Register in a lifecycle hook and clean up on unmount.</p>
                  <CodeBlock title="tsx" lang="tsx" code={`useEffect(() => {
  const handler = (e: CustomEvent) => {
    console.log("Event data:", e.detail);
    // Your logic here
  };
  window.addEventListener("pinglet:addToCart", handler);
  return () => window.removeEventListener("pinglet:addToCart", handler);
}, []);`} />
                </CardContent>
              </Card>

              {/* Real-World Use Cases */}
              <Card className="shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2"><Sparkles className="w-4 h-4 text-primary" /> Real-World Examples</h3>
                  <div className="space-y-3 text-xs">
                    {[
                      { title: "Add to Cart", event: "shop:addToCart", data: "{ productId, variant, price }" },
                      { title: "Open Modal", event: "ui:openModal", data: "{ modalId, productSlug }" },
                      { title: "Track Conversion", event: "analytics:conversion", data: "{ campaign, value, currency }" },
                      { title: "SPA Navigation", event: "app:navigate", data: "{ path, tab }" },
                      { title: "Start Chat", event: "support:openChat", data: "{ department, priority }" },
                      { title: "Apply Coupon", event: "promo:applyCoupon", data: "{ code, discount, minOrder }" },
                      { title: "Theme Toggle", event: "theme:toggle", data: "{ theme: \"dark\" }" },
                    ].map((uc, i) => (
                      <div key={i} className="p-3 rounded-lg bg-surface border">
                        <p className="font-medium text-foreground mb-1">{uc.title}</p>
                        <code className="block font-mono text-muted-foreground">event: &quot;{uc.event}&quot;</code>
                        <code className="block font-mono text-muted-foreground">data: {uc.data}</code>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Important Notes */}
              <Card className="border-warning/30 bg-warning/5 shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                    <span className="text-warning" aria-hidden="true">&#9888;</span> Important Notes
                  </h3>
                  <ul className="space-y-2 text-xs text-muted-foreground">
                    <li className="flex gap-2"><span className="text-warning shrink-0" aria-hidden="true">•</span>You <strong>must</strong> register your listener — the SDK only fires the event</li>
                    <li className="flex gap-2"><span className="text-warning shrink-0" aria-hidden="true">•</span>Works with Type 0 (toast), Type 1 (template), and Type 2 (glassmorphism)</li>
                    <li className="flex gap-2"><span className="text-warning shrink-0" aria-hidden="true">•</span>Notification auto-dismisses after the event is dispatched</li>
                    <li className="flex gap-2"><span className="text-warning shrink-0" aria-hidden="true">•</span>Max 3 buttons per notification — any combo of actions allowed</li>
                    <li className="flex gap-2"><span className="text-warning shrink-0" aria-hidden="true">•</span>Don&apos;t put sensitive data (passwords, tokens) in payload</li>
                    <li className="flex gap-2"><span className="text-warning shrink-0" aria-hidden="true">•</span>Use namespaced names like &quot;app:action&quot; to avoid collisions</li>
                    <li className="flex gap-2"><span className="text-warning shrink-0" aria-hidden="true">•</span><code className="px-1 py-0.5 rounded bg-muted text-foreground">data</code> accepts any JSON type: object, array, string, number</li>
                    <li className="flex gap-2"><span className="text-warning shrink-0" aria-hidden="true">•</span>Backend validates: action = &quot;event&quot;, event = string, data = optional</li>
                    <li className="flex gap-2"><span className="text-warning shrink-0" aria-hidden="true">•</span>In DevTools Console, test manually: <code className="text-primary">window.dispatchEvent(new CustomEvent(&quot;your:event&quot;, {'{'} detail: {'{'} test: true {'}'} {'}'}))</code></li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Valid / Invalid Quick Ref */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
            <Card className="border-success/30 shadow-sm">
              <CardContent className="p-6">
                <h3 className="text-sm font-semibold text-foreground mb-3">&#10003; Valid Payloads</h3>
                <CodeBlock lang="json" code={`// Minimal — just event name
{ "text": "Click Me", "action": "event", "event": "app:clicked" }

// With object data
{ "text": "Buy", "action": "event", "event": "shop:buy", "data": { "id": 1 } }

// With array data
{ "text": "Select", "action": "event", "event": "bulk:select", "data": [1, 2, 3] }`} />
              </CardContent>
            </Card>
            <Card className="border-destructive/30 shadow-sm">
              <CardContent className="p-6">
                <h3 className="text-sm font-semibold text-foreground mb-3">&#10007; Invalid (Rejected by Backend)</h3>
                <CodeBlock lang="json" code={`// Missing "event" field
{ "text": "Click", "action": "event" }

// "event" is not a string
{ "text": "Click", "action": "event", "event": 123 }

// Wrong action type
{ "text": "Click", "action": "customEvent", "event": "x" }`} />
              </CardContent>
            </Card>
          </div>
        </section>
      </Container>
    </main>
  )
}
