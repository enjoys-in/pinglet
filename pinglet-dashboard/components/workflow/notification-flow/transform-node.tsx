"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Shuffle } from "lucide-react"
import type { TransformData } from "./types"
import { NodeCode, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const TransformNode = memo(({ data, selected }: NodeProps<TransformData>) => (
  <NodeShell category="utility" icon={Shuffle} kind="Transform" selected={selected}>
    <Handle type="target" position={Position.Top} className={handleClass("utility")} />
    <NodeTitle>{data.label || "Transform"}</NodeTitle>
    {data.mappings && (
      <NodeCode>
        {(() => { try { return Object.keys(JSON.parse(data.mappings)).length + " mappings" } catch { return "JSON mappings" } })()}
      </NodeCode>
    )}
    <Handle type="source" position={Position.Bottom} className={handleClass("utility")} />
  </NodeShell>
))
TransformNode.displayName = "TransformNode"
