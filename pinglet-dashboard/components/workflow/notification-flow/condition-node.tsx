"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { GitBranch } from "lucide-react"
import type { ConditionData } from "./types"
import { HANDLE_BASE, NodeCode, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const ConditionNode = memo(({ data, selected }: NodeProps<ConditionData>) => (
  <NodeShell
    category="logic"
    icon={GitBranch}
    kind="Condition"
    selected={selected}
    footer={
      <>
        <span className="text-[10px] font-medium text-success">{data.trueLabel || "Yes"}</span>
        <span className="text-[10px] font-medium text-destructive">{data.falseLabel || "No"}</span>
      </>
    }
  >
    <Handle type="target" position={Position.Top} className={handleClass("logic")} />
    <NodeTitle>{data.label || "If / Else"}</NodeTitle>
    {data.field && (
      <NodeCode>
        {data.field} {data.operator} {data.value}
      </NodeCode>
    )}
    <Handle type="source" id="true" position={Position.Bottom} style={{ left: "30%" }} className={`${HANDLE_BASE} !bg-success`} />
    <Handle type="source" id="false" position={Position.Bottom} style={{ left: "70%" }} className={`${HANDLE_BASE} !bg-destructive`} />
  </NodeShell>
))
ConditionNode.displayName = "ConditionNode"
