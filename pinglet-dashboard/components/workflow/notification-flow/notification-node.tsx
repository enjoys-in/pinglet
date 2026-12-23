"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Bell, Monitor, Code2, Layers, Smartphone } from "lucide-react"
import type { NotificationData } from "./types"
import { NodeMeta, NodeShell, NodeTitle, handleClass } from "./node-shell"

const TYPE_META: Record<string, { label: string; icon: typeof Bell }> = {
  "0":  { label: "Toast",          icon: Monitor },
  "1":  { label: "Template",       icon: Code2 },
  "2":  { label: "Glassmorphism",  icon: Layers },
  "-1": { label: "Browser Push",   icon: Smartphone },
}

export const NotificationNode = memo(({ data, selected }: NodeProps<NotificationData>) => {
  const meta = TYPE_META[data.notificationType] || TYPE_META["0"]

  return (
    <NodeShell category="action" icon={meta.icon} kind={`Send · ${meta.label}`} selected={selected}>
      <Handle type="target" position={Position.Top} className={handleClass("action")} />
      <NodeTitle>{data.title || data.label || "Notification"}</NodeTitle>
      {data.description && <NodeMeta className="text-xs">{data.description}</NodeMeta>}
    </NodeShell>
  )
})
NotificationNode.displayName = "NotificationNode"
