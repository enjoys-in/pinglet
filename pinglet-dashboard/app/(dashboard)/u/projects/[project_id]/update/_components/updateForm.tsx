"use client";
import React, { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import Link from "next/link";
import {
    ArrowLeft,
    Save,
    Loader2,
    CheckCircle,
    AlertCircle,
    RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/dashboard/page-header";
import { Field, FormFooter, FormSection } from "@/components/dashboard/form-section";

import { ProjectDetailsResponse } from "@/lib/interfaces/project.interface";
import { TemplateCategoryResponse } from "@/lib/interfaces/template-category.interface";
import { AllWebsitesResponse } from "@/lib/interfaces/website.interface";
import { db } from "@/lib/db";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { API } from "@/lib/api/handler";

import { showToast } from "@/components/brand-toaster/toastContainer";
import { useRouter } from "next/navigation";
import { refreshProjectsCache, refreshWebsitesCache } from "../../../../_lib/cache";
import { invalidateCachedFetch } from "@/lib/use-cached-fetch";
import { PROJECTS_LIST_KEY, projectDetailKey } from "../../../../_lib/page-data";

export function UpdateProjectForm({
    project,
}: {
    project: ProjectDetailsResponse;
}) {
    const [submitting, setSubmitting] = useState(false);
    const [submitStatus, setSubmitStatus] = useState<
        "idle" | "success" | "error"
    >("idle");
    const [templateCategories, setTemplateCategories] = useState<
        TemplateCategoryResponse[]
    >([]);
    const router = useRouter()
    const [websites, setWebsites] = useState<AllWebsitesResponse[]>([]);

    const {
        register,
        handleSubmit,
        control,
        reset,
        watch,
        formState: { errors, isDirty },
    } = useForm<Partial<ProjectDetailsResponse>>({
        defaultValues: {
            name: "",
            description: null,
            logo: null,
            banner: null,
            website: { id: 0 },
            category: { id: 0 },
            is_active: true,
            quiet_hours: { enabled: false, start: "22:00", end: "08:00", timezone: "Asia/Kolkata" },
            rate_limit: { enabled: false, max_per_subscriber_per_hour: 10, max_per_subscriber_per_day: 50 },
            fallback_channels: { email: { enabled: false, from_name: "", template_id: "" } },
        },
    });

    const fetchLocalData = async () => {
        try {
            let categories = await db.getAllItems("template_categories");
            if (categories.length === 0) {
                const { data } = await API.getTemplateCategories();
                if (data.success) {
                    categories = data.result;
                    db.bulkPutItems("template_categories", data.result as any);
                }
            }
            setTemplateCategories((categories as TemplateCategoryResponse[]) || []);

            let sites = ((await db.getAllItems("websites")) as AllWebsitesResponse[]).filter((w) => w && typeof w.name === "string");
            if (sites.length === 0) {
                sites = (await refreshWebsitesCache()) ?? [];
            }
            setWebsites(sites);
        } catch (error) {
            console.error("Failed to fetch data", error);
        }
    };

    useEffect(() => {
        if (project) {
            reset({
                name: project.name,
                description: project.description,
                // Keep the stored values; resetting them to null erased them on every save.
                logo: project.logo ?? "",
                banner: project.banner ?? "",
                website: {
                    id: project?.website?.id,
                },
                category: {
                    id: project?.category?.id,
                },
                is_active: project.is_active,
                quiet_hours: project.quiet_hours ?? { enabled: false, start: "22:00", end: "08:00", timezone: "Asia/Kolkata" },
                rate_limit: project.rate_limit ?? { enabled: false, max_per_subscriber_per_hour: 10, max_per_subscriber_per_day: 50 },
                fallback_channels: project.fallback_channels ?? { email: { enabled: false, from_name: "", template_id: "" } },
            });
        }
        fetchLocalData();

    }, [project, reset]);

    const onSubmit = async (data: ProjectDetailsResponse & any) => {
        setSubmitting(true);
        setSubmitStatus("idle");

        try {
            const payload = {
                name: data.name,
                description: data.description,
                logo: data.logo?.trim() || null,
                banner: data.banner?.trim() || null,
                is_active: data.is_active,
                website: {
                    id: data?.website?.id,
                },
                category: {
                    id: data?.category?.id,
                },
                quiet_hours: data.quiet_hours,
                rate_limit: data.rate_limit,
                fallback_channels: data.fallback_channels,
            };
            const { data: response } = await API.updateProject(project.id, payload);

            if (!response.success) {
                throw new Error(response.message || "Failed to update project");
            }
            // The update response is only `{ id }` — refresh the cache with full rows instead of
            // writing a partial row (the projects list reads the cache first).
            await refreshProjectsCache();
            setSubmitStatus("success");
            invalidateCachedFetch(projectDetailKey(String(project.id)));
            invalidateCachedFetch(PROJECTS_LIST_KEY);
            router.push(`/u/projects/${project.id}`);
            router.refresh();

            showToast({
                title: "Project Updated",
                message: `Project ${project.name} has been successfully updated.`,
                type: "success",
            })


        } catch (err) {
            
            setSubmitStatus("error");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="flex flex-col gap-6 animate-fade-up">
            <div>
                <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
                    <Link href={`/u/projects/${project.id}`}>
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        {project.name}
                    </Link>
                </Button>
            </div>
            <PageHeader
                eyebrow="Project settings"
                title={`Edit ${project.name}`}
                description={project.description || "Update the project's details, delivery rules and fallback channels."}
            />

            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-8">
                {/* Basic Information */}
                <FormSection title="Basic information" description="How this project appears in your dashboard and which website it belongs to.">
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        <Field label="Project name" htmlFor="project-name" required error={errors.name?.message}>
                            <Input
                                id="project-name"
                                type="text"
                                {...register("name", {
                                    required: "Project name is required",
                                    minLength: {
                                        value: 3,
                                        message: "Name must be at least 3 characters",
                                    },
                                })}
                                placeholder="Enter project name"
                                aria-invalid={!!errors.name}
                            />
                        </Field>

                        <Field label="Website" htmlFor="project-website" error={errors.website?.id?.message}>
                            <Controller
                                name="website.id"
                                control={control}
                                render={({ field }) => (
                                    <Select
                                        onValueChange={(value) => field.onChange(+value)}
                                        value={field.value ? field.value.toString() : undefined}
                                    >
                                        <SelectTrigger id="project-website">
                                            <SelectValue placeholder="Select website" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {websites.map((website) => (
                                                <SelectItem key={website.id} value={website.id.toString()}>
                                                    {website.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                            />
                        </Field>
                    </div>

                    <Field label="Description" htmlFor="project-description" error={errors.description?.message}>
                        <Textarea
                            id="project-description"
                            {...register("description")}
                            rows={4}
                            placeholder="Describe your project..."
                        />
                    </Field>

                    <Field label="Template category" htmlFor="project-category" error={errors.category?.id?.message}>
                        <Controller
                            name="category.id"
                            control={control}
                            render={({ field }) => (
                                <Select
                                    onValueChange={(value) => field.onChange(+value)}
                                    value={field.value ? field.value.toString() : undefined}
                                >
                                    <SelectTrigger id="project-category">
                                        <SelectValue placeholder="Select category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {templateCategories.map((category) => (
                                            <SelectItem
                                                key={category.id}
                                                value={category.id.toString()}
                                            >
                                                {category.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        />
                    </Field>
                </FormSection>

                {/* Media Assets */}
                <FormSection title="Media assets" description="Image URLs for the logo and banner used in notification previews.">
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        {(["logo", "banner"] as const).map((name) => {
                            const value = watch(name)
                            return (
                                <div key={name} className="space-y-1.5">
                                    <Label htmlFor={`project-${name}`}>{name === "logo" ? "Logo URL" : "Banner URL"}</Label>
                                    <Input
                                        id={`project-${name}`}
                                        type="url"
                                        inputMode="url"
                                        placeholder="https://example.com/image.png"
                                        {...register(name, {
                                            maxLength: { value: 255, message: "Must be 255 characters or fewer" },
                                            validate: (v) => !v || /^https?:\/\/\S+$/i.test(String(v).trim()) || "Enter a full http(s) URL",
                                        })}
                                    />
                                    {errors[name]?.message && (
                                        <p className="text-xs font-medium text-destructive">{String(errors[name]?.message)}</p>
                                    )}
                                    {typeof value === "string" && /^https?:\/\//i.test(value) && (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={value} alt={`${name} preview`} className="mt-2 max-h-24 rounded-md border object-contain" />
                                    )}
                                </div>
                            )
                        })}
                    </div>
                </FormSection>

                {/* Settings */}
                <FormSection title="Status" description="Inactive projects stop accepting new notifications.">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <Label htmlFor="project-active" className="text-sm font-medium">Project active</Label>
                            <p className="mt-1 text-xs text-muted-foreground">Toggle to pause or resume this project.</p>
                        </div>
                        <Controller
                            control={control}
                            name="is_active"
                            render={({ field }) => (
                                <Switch
                                    id="project-active"
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                />
                            )}
                        />
                    </div>
                </FormSection>

                {/* Quiet Hours */}
                <FormSection title="Quiet hours" description="Suppress notifications during specified hours in a chosen timezone.">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <Label htmlFor="quiet-enabled" className="text-sm font-medium">Enable quiet hours</Label>
                            <p className="mt-1 text-xs text-muted-foreground">Suppress notifications during specified hours</p>
                        </div>
                        <Controller
                            control={control}
                            name="quiet_hours.enabled"
                            render={({ field }) => (
                                <Switch id="quiet-enabled" checked={field.value} onCheckedChange={field.onChange} />
                            )}
                        />
                    </div>

                    {watch("quiet_hours.enabled") && (
                        <div className="grid grid-cols-1 gap-5 border-t pt-5 md:grid-cols-3">
                            <Field label="Start time" htmlFor="quiet-start">
                                <Input id="quiet-start" type="time" {...register("quiet_hours.start")} />
                            </Field>
                            <Field label="End time" htmlFor="quiet-end">
                                <Input id="quiet-end" type="time" {...register("quiet_hours.end")} />
                            </Field>
                            <Field label="Timezone" htmlFor="quiet-tz">
                                <Controller
                                    control={control}
                                    name="quiet_hours.timezone"
                                    render={({ field }) => (
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <SelectTrigger id="quiet-tz">
                                                <SelectValue placeholder="Select timezone" />
                                            </SelectTrigger>
                                            <SelectContent className="max-h-60">
                                                {Intl.supportedValuesOf("timeZone").map((tz) => (
                                                    <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    )}
                                />
                            </Field>
                            <p className="col-span-full rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                                Notifications will be suppressed from{" "}
                                <span className="numeric font-medium text-foreground">{watch("quiet_hours.start") || "22:00"}</span> to{" "}
                                <span className="numeric font-medium text-foreground">{watch("quiet_hours.end") || "08:00"}</span>{" "}
                                {watch("quiet_hours.timezone") || ""}
                            </p>
                        </div>
                    )}
                </FormSection>

                {/* Rate Limiting */}
                <FormSection title="Rate limiting" description="Prevent notification fatigue by capping sends per subscriber.">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <Label htmlFor="rate-enabled" className="text-sm font-medium">Enable rate limiting</Label>
                            <p className="mt-1 text-xs text-muted-foreground">Caps sends per subscriber per hour and per day</p>
                        </div>
                        <Controller
                            control={control}
                            name="rate_limit.enabled"
                            render={({ field }) => (
                                <Switch id="rate-enabled" checked={field.value} onCheckedChange={field.onChange} />
                            )}
                        />
                    </div>

                    {watch("rate_limit.enabled") && (
                        <div className="grid grid-cols-1 gap-5 border-t pt-5 md:grid-cols-2">
                            <Field label="Max per subscriber / hour" htmlFor="rate-hour">
                                <Input
                                    id="rate-hour"
                                    type="number"
                                    min={1}
                                    className="numeric"
                                    {...register("rate_limit.max_per_subscriber_per_hour", { valueAsNumber: true })}
                                />
                            </Field>
                            <Field label="Max per subscriber / day" htmlFor="rate-day">
                                <Input
                                    id="rate-day"
                                    type="number"
                                    min={1}
                                    className="numeric"
                                    {...register("rate_limit.max_per_subscriber_per_day", { valueAsNumber: true })}
                                />
                            </Field>
                        </div>
                    )}
                </FormSection>

                {/* Fallback Channels */}
                <FormSection title="Fallback channels" description="Reach subscribers another way when push delivery fails.">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <Label htmlFor="fallback-email" className="text-sm font-medium">Email fallback</Label>
                            <p className="mt-1 text-xs text-muted-foreground">Send email when push notification delivery fails</p>
                        </div>
                        <Controller
                            control={control}
                            name="fallback_channels.email.enabled"
                            render={({ field }) => (
                                <Switch id="fallback-email" checked={field.value} onCheckedChange={field.onChange} />
                            )}
                        />
                    </div>

                    {watch("fallback_channels.email.enabled") && (
                        <div className="grid grid-cols-1 gap-5 border-t pt-5 md:grid-cols-2">
                            <Field label="From name" htmlFor="fallback-from">
                                <Input
                                    id="fallback-from"
                                    type="text"
                                    placeholder="Pinglet Notifications"
                                    {...register("fallback_channels.email.from_name")}
                                />
                            </Field>
                            <Field label="Template" htmlFor="fallback-template">
                                <Controller
                                    control={control}
                                    name="fallback_channels.email.template_id"
                                    render={({ field }) => (
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <SelectTrigger id="fallback-template">
                                                <SelectValue placeholder="Select template" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {templateCategories.flatMap(c => c.templates || []).map((t: any) => (
                                                    <SelectItem key={t.id} value={t.id.toString()}>{t.name || `Template ${t.id}`}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    )}
                                />
                            </Field>
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-4 border-t pt-5">
                        <div className="opacity-60">
                            <div className="flex items-center gap-2">
                                <Label htmlFor="fallback-sms" className="text-sm font-medium">SMS fallback</Label>
                                <Badge variant="muted">Coming soon</Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">Text subscribers when push delivery fails</p>
                        </div>
                        <Switch id="fallback-sms" disabled checked={false} />
                    </div>
                </FormSection>

                {/* Submit Button */}
                <FormFooter
                    hint={
                        submitStatus === "error" ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                                <AlertCircle className="h-3.5 w-3.5" />
                                Update failed. Check the fields and try again.
                            </span>
                        ) : submitStatus === "success" ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-success">
                                <CheckCircle className="h-3.5 w-3.5" />
                                Project updated
                            </span>
                        ) : isDirty ? (
                            "You have unsaved changes"
                        ) : (
                            "All changes saved"
                        )
                    }
                >
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => reset()}
                        disabled={submitting}
                    >
                        <RotateCcw className="mr-2 h-4 w-4" />
                        Reset
                    </Button>

                    <Button type="submit" disabled={submitting}>
                        {submitting ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Updating…
                            </>
                        ) : (
                            <>
                                <Save className="mr-2 h-4 w-4" />
                                Save changes
                            </>
                        )}
                    </Button>
                </FormFooter>
            </form>
        </div>
    );
}
