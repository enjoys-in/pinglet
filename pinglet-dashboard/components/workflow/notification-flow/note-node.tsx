"use client"

import { memo } from "react"
import { type NodeProps } from "reactflow"
import { StickyNote } from "lucide-react"
import type { NoteData } from "./types"
import { NodeShell, NodeTitle } from "./node-shell"

export const NoteNode = memo(({ data, selected }: NodeProps<NoteData>) => (
  <NodeShell category="utility" icon={StickyNote} kind="Note" selected={selected} className="min-w-[160px] max-w-[240px] border-dashed bg-surface-2/60">
    <NodeTitle>{data.label || "Note"}</NodeTitle>
    {data.content && (
      <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[11px] text-muted-foreground">{data.content}</p>
    )}
  </NodeShell>
))
NoteNode.displayName = "NoteNode"
