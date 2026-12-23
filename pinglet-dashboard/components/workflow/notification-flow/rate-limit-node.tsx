"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Gauge } from "lucide-react"
import type { RateLimitData } from "./types"
import { NodeCode, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const RateLimitNode = memo(({ data, selected }: NodeProps<RateLimitData>) => (
  <NodeShell category="timing" icon={Gauge} kind="Rate Limit" selected={selected}>
    <Handle type="target" position={Position.Top} className={handleClass("timing")} />
    <NodeTitle>{data.label || "Rate Limit"}</NodeTitle>
    {data.maxCount > 0 && (
      <NodeCode>
        Max {data.maxCount} / {data.window} {data.windowUnit}
      </NodeCode>
    )}
    <Handle type="source" position={Position.Bottom} className={handleClass("timing")} />
  </NodeShell>
))
RateLimitNode.displayName = "RateLimitNode"
