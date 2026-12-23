"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Settings } from "lucide-react"
import type { NodeData } from "@/lib/types/workflow"

export const ProcessNode = memo(({ data, isConnectable }: NodeProps<NodeData>) => {
  return (
    <div className="min-w-[180px] rounded-xl border border-l-4 border-l-info bg-card px-3 py-2.5 text-card-foreground shadow-sm">
      <div className="flex items-center">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-info/10 text-info">
          <Settings className="h-4 w-4" />
        </div>
        <div className="ml-2">
          <div className="text-sm font-semibold">{data.label || "Process"}</div>
          <div className="text-xs text-muted-foreground">{data.description || "Data processing node"}</div>
        </div>
      </div>

      {data.processType && <div className="mt-2 truncate rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">Process: {data.processType}</div>}

      <Handle type="target" position={Position.Top} isConnectable={isConnectable} className="!h-2.5 !w-2.5 !border-2 !border-card !bg-info" />
      <Handle
        type="source"
        position={Position.Bottom}
        isConnectable={isConnectable}
        className="!h-2.5 !w-2.5 !border-2 !border-card !bg-info"
      />
    </div>
  )
})

ProcessNode.displayName = "ProcessNode"
