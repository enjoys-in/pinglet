"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Database } from "lucide-react"
import type { NodeData } from "@/lib/types/workflow"

export const InputNode = memo(({ data, isConnectable }: NodeProps<NodeData>) => {
  return (
    <div className="min-w-[180px] rounded-xl border border-l-4 border-l-primary bg-card px-3 py-2.5 text-card-foreground shadow-sm">
      <div className="flex items-center">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Database className="h-4 w-4" />
        </div>
        <div className="ml-2">
          <div className="text-sm font-semibold">{data.label || "Input"}</div>
          <div className="text-xs text-muted-foreground">{data.description || "Data input node"}</div>
        </div>
      </div>

      {data.dataSource && <div className="mt-2 truncate rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">Source: {data.dataSource}</div>}

      <Handle type="source" position={Position.Bottom} isConnectable={isConnectable} className="!h-2.5 !w-2.5 !border-2 !border-card !bg-primary" />
    </div>
  )
})

InputNode.displayName = "InputNode"
