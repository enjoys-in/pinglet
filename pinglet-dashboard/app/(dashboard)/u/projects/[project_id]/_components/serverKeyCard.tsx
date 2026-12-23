"use client";
import React, { useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, RotateCcw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { SectionCard } from "@/components/dashboard/section-card";
import { CopyButton, CopyField } from "@/components/dashboard/copy-field";
import { toast } from "@/hooks/use-toast";
import { API } from "@/lib/api/handler";

const maskKey = (key: string) => {
    const underscore = key.lastIndexOf("_");
    const prefix = underscore > 0 && underscore < 12 ? key.slice(0, underscore + 1) : key.slice(0, 4);
    return `${prefix}••••${key.slice(-4)}`;
};

const errorMessage = (error: any, fallback: string) =>
    error?.response?.data?.message || error?.message || fallback;

/**
 * Server-side secret key for POST /api/v1/notifications/send.
 * Fetched only on demand (Reveal / Rotate) and kept in component state only, never cached.
 */
export default function ServerKeyCard({ projectId, projectUniqueId }: { projectId: number; projectUniqueId: string }) {
    const [secret, setSecret] = useState<string | null>(null);
    const [visible, setVisible] = useState(false);
    const [loading, setLoading] = useState(false);
    const [rotating, setRotating] = useState(false);

    const reveal = async () => {
        if (secret) {
            setVisible((v) => !v);
            return;
        }
        setLoading(true);
        try {
            const { data } = await API.getProjectSecret(projectId);
            if (!data?.success || !data.result?.secret_key) throw new Error(data?.message || "Could not load the key");
            setSecret(data.result.secret_key);
            setVisible(true);
        } catch (error: any) {
            toast({ title: "Failed to load key", description: errorMessage(error, "Please try again."), variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    const rotate = async () => {
        setRotating(true);
        try {
            const { data } = await API.rotateProjectSecret(projectId);
            if (!data?.success || !data.result?.secret_key) throw new Error(data?.message || "Could not rotate the key");
            setSecret(data.result.secret_key);
            setVisible(true);
            toast({ title: "Key rotated", description: "The previous key no longer works. Update your servers." });
        } catch (error: any) {
            toast({ title: "Failed to rotate key", description: errorMessage(error, "Please try again."), variant: "destructive" });
        } finally {
            setRotating(false);
        }
    };

    const curl = [
        `curl -X POST "$PINGLET_API_URL/api/v1/notifications/send" \\`,
        `  -H "Content-Type: application/json" \\`,
        `  -H "x-pinglet-secret: <YOUR_SERVER_KEY>" \\`,
        `  -d '{"projectId":"${projectUniqueId}","type":"0","variant":"default","body":{"title":"Hello","description":"From my server"}}'`,
    ].join("\n");

    return (
        <SectionCard
            icon={KeyRound}
            title="Server API key"
            description="Authenticates server-side calls to the send endpoint."
            actions={
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button variant="outline" size="sm" disabled={rotating}>
                            {rotating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                            Rotate key
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Rotate the server key?</AlertDialogTitle>
                            <AlertDialogDescription>
                                A new key is generated and the current key stops working immediately. Any server still
                                using the old key will get 401 errors until you update it.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={rotate}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                                Rotate key
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            }
        >
            <div className="space-y-4">
                <div className="space-y-1.5">
                    <div className="text-xs font-medium text-muted-foreground">Secret key</div>
                    <div className="flex h-9 items-center gap-2 rounded-lg border bg-muted/40 pl-3 pr-1">
                        <code className="min-w-0 flex-1 truncate font-mono text-xs">
                            {secret ? (visible ? secret : maskKey(secret)) : "••••••••••••••••"}
                        </code>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={reveal}
                            disabled={loading}
                            aria-label={secret && visible ? "Hide secret key" : "Reveal secret key"}
                        >
                            {loading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : secret && visible ? (
                                <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                                <Eye className="h-3.5 w-3.5" />
                            )}
                            {secret && visible ? "Hide" : "Reveal"}
                        </Button>
                        {secret && <CopyButton value={secret} label="Copy secret key" />}
                    </div>
                </div>

                <div className="flex gap-2.5 rounded-lg border border-warning/30 bg-warning/10 p-3 text-[13px] leading-relaxed">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                    <p className="text-foreground/90">
                        Server-side calls to <code className="font-mono text-xs">POST /api/v1/notifications/send</code> must
                        send the header <code className="font-mono text-xs">x-pinglet-secret: &lt;key&gt;</code> (or{" "}
                        <code className="font-mono text-xs">Authorization: Bearer &lt;key&gt;</code>). Never put this key in
                        browser code.
                    </p>
                </div>

                <CopyField label="Example request" value={curl} multiline />
            </div>
        </SectionCard>
    );
}
