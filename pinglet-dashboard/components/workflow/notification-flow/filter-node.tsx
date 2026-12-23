"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Filter } from "lucide-react"
import type { FilterData } from "./types"
import { NodeCode, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const FilterNode = memo(({ data, selected }: NodeProps<FilterData>) => (
  <NodeShell category="logic" icon={Filter} kind="Filter" selected={selected}>
    <Handle type="target" position={Position.Top} className={handleClass("logic")} />
    <NodeTitle>{data.label || "Filter / Segment"}</NodeTitle>
    {data.field && (
      <NodeCode>
        {data.field} {data.operator} {data.value}
      </NodeCode>
    )}
    <Handle type="source" position={Position.Bottom} className={handleClass("logic")} />
  </NodeShell>
))
FilterNode.displayName = "FilterNode"
