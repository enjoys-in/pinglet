"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Zap } from "lucide-react"
import type { EventTriggerData } from "./types"
import { NodeCode, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const EventTriggerNode = memo(({ data, selected }: NodeProps<EventTriggerData>) => (
  <NodeShell category="trigger" icon={Zap} kind="Event Trigger" selected={selected}>
    <NodeTitle>{data.label || "Untitled Event"}</NodeTitle>
    {data.eventName && <NodeCode>{data.eventName}</NodeCode>}
    <Handle type="source" position={Position.Bottom} className={handleClass("trigger")} />
  </NodeShell>
))
EventTriggerNode.displayName = "EventTriggerNode"
