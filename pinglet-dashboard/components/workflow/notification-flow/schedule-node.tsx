"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { CalendarClock } from "lucide-react"
import type { ScheduleData } from "./types"
import { NodeCode, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const ScheduleNode = memo(({ data, selected }: NodeProps<ScheduleData>) => (
  <NodeShell category="trigger" icon={CalendarClock} kind="Schedule" selected={selected}>
    <Handle type="target" position={Position.Top} className={handleClass("trigger")} />
    <NodeTitle>{data.label || "Schedule"}</NodeTitle>
    {data.days && data.days.length > 0 && (
      <NodeCode>
        {data.days.join(", ")} · {data.startHour}:00–{data.endHour}:00
      </NodeCode>
    )}
    <Handle type="source" position={Position.Bottom} className={handleClass("trigger")} />
  </NodeShell>
))
ScheduleNode.displayName = "ScheduleNode"
