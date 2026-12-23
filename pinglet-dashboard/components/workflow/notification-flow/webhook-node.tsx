"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Globe } from "lucide-react"
import type { WebhookData } from "./types"
import { NodeCode, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const WebhookNode = memo(({ data, selected }: NodeProps<WebhookData>) => (
  <NodeShell category="action" icon={Globe} kind="Webhook" selected={selected}>
    <Handle type="target" position={Position.Top} className={handleClass("action")} />
    <NodeTitle>{data.label || "Webhook"}</NodeTitle>
    {data.url && (
      <NodeCode>
        {data.method} {data.url}
      </NodeCode>
    )}
    <Handle type="source" position={Position.Bottom} className={handleClass("action")} />
  </NodeShell>
))
WebhookNode.displayName = "WebhookNode"
