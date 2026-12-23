"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Merge } from "lucide-react"
import type { MergeData } from "./types"
import { NodeMeta, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const MergeNode = memo(({ data, selected }: NodeProps<MergeData>) => (
  <NodeShell category="logic" icon={Merge} kind="Merge" selected={selected}>
    <Handle type="target" id="in-1" position={Position.Top} style={{ left: "30%" }} className={handleClass("logic")} />
    <Handle type="target" id="in-2" position={Position.Top} style={{ left: "70%" }} className={handleClass("logic")} />
    <NodeTitle>{data.label || "Merge"}</NodeTitle>
    <NodeMeta className="capitalize">Wait for {data.mergeMode || "all"} inputs</NodeMeta>
    <Handle type="source" position={Position.Bottom} className={handleClass("logic")} />
  </NodeShell>
))
MergeNode.displayName = "MergeNode"
