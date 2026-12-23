"use client"

import { useState } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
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
} from "@/components/ui/alert-dialog"
import { API } from "@/lib/api/handler"
import { notifyTemplatesChanged, removeCachedTemplate } from "../../_lib/templates-cache"

interface DeleteTemplateButtonProps {
  templateId: number
  templateName?: string
  /** Category the template is listed under (to refresh that gallery). */
  categoryId?: string | number | null
  onDeleted?: () => void
  size?: "sm" | "default"
}

/** Confirmed delete of a user template: DELETE /api/v1/template/:id, then drops it from the cache. */
export function DeleteTemplateButton({ templateId, templateName, categoryId, onDeleted, size = "sm" }: DeleteTemplateButtonProps) {
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault()
    setDeleting(true)
    try {
      const { data } = await API.deleteTemplate(templateId)
      if (!data?.success) throw new Error(data?.message || "Failed to delete template")
      await removeCachedTemplate(templateId)
      if (categoryId != null) notifyTemplatesChanged(categoryId)
      toast.success("Template deleted")
      setOpen(false)
      onDeleted?.()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to delete template")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(o) => !deleting && setOpen(o)}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size={size} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete template?</AlertDialogTitle>
          <AlertDialogDescription>
            {templateName ? <><span className="font-medium text-foreground">{templateName}</span> will be permanently deleted.</> : "This template will be permanently deleted."}{" "}
            This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
