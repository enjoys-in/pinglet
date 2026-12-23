"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Mail } from "lucide-react"
import type { EmailData } from "./types"
import { NodeCode, NodeMeta, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const EmailNode = memo(({ data, selected }: NodeProps<EmailData>) => (
  <NodeShell category="action" icon={Mail} kind="Email" selected={selected}>
    <Handle type="target" position={Position.Top} className={handleClass("action")} />
    <NodeTitle>{data.label || "Send Email"}</NodeTitle>
    {data.subject && <NodeCode>{data.subject}</NodeCode>}
    {data.to && <NodeMeta>To: {data.to}</NodeMeta>}
    <Handle type="source" position={Position.Bottom} className={handleClass("action")} />
  </NodeShell>
))
EmailNode.displayName = "EmailNode"
