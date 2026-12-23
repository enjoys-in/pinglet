"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { GitFork } from "lucide-react"
import type { DivergeData } from "./types"
import { NodeMeta, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const DivergeNode = memo(({ data, selected }: NodeProps<DivergeData>) => {
  const count = data.outputCount || 2
  const labels = data.outputLabels || []
  const positions = count === 2
    ? [30, 70]
    : count === 3
      ? [20, 50, 80]
      : Array.from({ length: count }, (_, i) => (100 / (count + 1)) * (i + 1))

  const hasLabels = labels.some(l => l && l.trim())

  return (
    <NodeShell
      category="logic"
      icon={GitFork}
      kind="Diverge"
      selected={selected}
      footer={
        hasLabels ? (
          <div className="flex w-full justify-around">
            {positions.map((_, i) => (
              <span key={i} className="max-w-[60px] truncate text-[10px] font-medium text-info">
                {labels[i] || ""}
              </span>
            ))}
          </div>
        ) : undefined
      }
    >
      <Handle type="target" position={Position.Top} className={handleClass("logic")} />
      <NodeTitle>{data.label || "Fork / Diverge"}</NodeTitle>
      <NodeMeta className="numeric">
        {count} parallel output{count !== 1 ? "s" : ""}
      </NodeMeta>
      {positions.map((left, i) => (
        <Handle
          key={`out-${i}`}
          type="source"
          id={`out-${i}`}
          position={Position.Bottom}
          style={{ left: `${left}%` }}
          className={handleClass("logic")}
        />
      ))}
    </NodeShell>
  )
})
DivergeNode.displayName = "DivergeNode"
