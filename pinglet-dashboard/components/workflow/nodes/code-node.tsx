"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Code } from "lucide-react"
import type { NodeData } from "@/lib/types/workflow"

export const CodeNode = memo(({ data, isConnectable }: NodeProps<NodeData>) => {
  return (
    <div className="min-w-[180px] rounded-xl border border-l-4 border-l-muted-foreground bg-card px-3 py-2.5 text-card-foreground shadow-sm">
      <div className="flex items-center">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <Code className="h-4 w-4" />
        </div>
        <div className="ml-2">
          <div className="text-sm font-semibold">{data.label || "Code"}</div>
          <div className="text-xs text-muted-foreground">{data.description || "Custom code execution"}</div>
        </div>
      </div>

      {data.codeLanguage && <div className="mt-2 truncate rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">Language: {data.codeLanguage}</div>}

      <Handle type="target" position={Position.Top} isConnectable={isConnectable} className="!h-2.5 !w-2.5 !border-2 !border-card !bg-muted-foreground" />
      <Handle type="source" position={Position.Bottom} isConnectable={isConnectable} className="!h-2.5 !w-2.5 !border-2 !border-card !bg-muted-foreground" />
    </div>
  )
})

CodeNode.displayName = "CodeNode"
