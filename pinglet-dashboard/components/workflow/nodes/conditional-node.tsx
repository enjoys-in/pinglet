"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { GitBranch } from "lucide-react"
import type { NodeData } from"@/lib/types/workflow"

export const ConditionalNode = memo(({ data, isConnectable }: NodeProps<NodeData>) => {
  return (
    <div className="min-w-[180px] rounded-xl border border-l-4 border-l-info bg-card px-3 py-2.5 text-card-foreground shadow-sm">
      <div className="flex items-center">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-info/10 text-info">
          <GitBranch className="h-4 w-4" />
        </div>
        <div className="ml-2">
          <div className="text-sm font-semibold">{data.label || "Conditional"}</div>
          <div className="text-xs text-muted-foreground">{data.description || "Conditional branching"}</div>
        </div>
      </div>

      {data.condition && <div className="mt-2 truncate rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">Condition: {data.condition}</div>}

      <div className="flex justify-between mt-2 text-xs">
        <div className="font-medium text-success">{data.trueLabel || "Yes"}</div>
        <div className="font-medium text-destructive">{data.falseLabel || "No"}</div>
      </div>

      <Handle type="target" position={Position.Top} isConnectable={isConnectable} className="!h-2.5 !w-2.5 !border-2 !border-card !bg-info" />
      <Handle
        type="source"
        position={Position.Bottom}
        id="true"
        style={{ left: "25%" }}
        isConnectable={isConnectable}
        className="!h-2.5 !w-2.5 !border-2 !border-card !bg-success"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="false"
        style={{ left: "75%" }}
        isConnectable={isConnectable}
        className="!h-2.5 !w-2.5 !border-2 !border-card !bg-destructive"
      />
    </div>
  )
})

ConditionalNode.displayName = "ConditionalNode"
