"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Filter } from "lucide-react"
import type { FilterData } from "./types"
import { HANDLE_BASE, NodeCode, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const FilterNode = memo(({ data, selected }: NodeProps<FilterData>) => (
  <NodeShell
    category="logic"
    icon={Filter}
    kind="Filter"
    selected={selected}
    footer={
      <>
        <span className="text-[10px] font-medium text-success">Match</span>
        <span className="text-[10px] font-medium text-destructive">No match</span>
      </>
    }
  >
    <Handle type="target" position={Position.Top} className={handleClass("logic")} />
    <NodeTitle>{data.label || "Filter / Segment"}</NodeTitle>
    {data.field && (
      <NodeCode>
        {data.field} {data.operator} {data.value}
      </NodeCode>
    )}
    {/* Ids must match the executor's nextHandles ("match" / "no_match"). */}
    <Handle type="source" id="match" position={Position.Bottom} style={{ left: "30%" }} className={`${HANDLE_BASE} !bg-success`} />
    <Handle type="source" id="no_match" position={Position.Bottom} style={{ left: "70%" }} className={`${HANDLE_BASE} !bg-destructive`} />
  </NodeShell>
))
FilterNode.displayName = "FilterNode"
