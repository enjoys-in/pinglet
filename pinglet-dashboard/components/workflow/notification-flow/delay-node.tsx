"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Clock } from "lucide-react"
import type { DelayData } from "./types"
import { NodeMeta, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const DelayNode = memo(({ data, selected }: NodeProps<DelayData>) => (
  <NodeShell category="timing" icon={Clock} kind="Delay" selected={selected}>
    <Handle type="target" position={Position.Top} className={handleClass("timing")} />
    <NodeTitle>{data.label || "Wait"}</NodeTitle>
    {data.duration > 0 && (
      <NodeMeta className="numeric">
        Wait {data.duration} {data.unit}
      </NodeMeta>
    )}
    <Handle type="source" position={Position.Bottom} className={handleClass("timing")} />
  </NodeShell>
))
DelayNode.displayName = "DelayNode"
