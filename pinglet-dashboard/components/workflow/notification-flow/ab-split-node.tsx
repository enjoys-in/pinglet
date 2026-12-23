"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Split } from "lucide-react"
import type { ABSplitData } from "./types"
import { HANDLE_BASE, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const ABSplitNode = memo(({ data, selected }: NodeProps<ABSplitData>) => (
  <NodeShell
    category="logic"
    icon={Split}
    kind="A/B Split"
    selected={selected}
    footer={
      <>
        <span className="text-[10px] font-medium text-chart-2">{data.splitALabel || "A"}</span>
        <span className="text-[10px] font-medium text-chart-4">{data.splitBLabel || "B"}</span>
      </>
    }
  >
    <Handle type="target" position={Position.Top} className={handleClass("logic")} />
    <NodeTitle>{data.label || "A/B Test"}</NodeTitle>
    <div className="numeric mt-1.5 flex gap-2 text-[11px]">
      <span className="rounded-md bg-chart-2/10 px-1.5 py-0.5 font-medium text-chart-2">{data.splitALabel || "A"}: {data.splitA}%</span>
      <span className="rounded-md bg-chart-4/10 px-1.5 py-0.5 font-medium text-chart-4">{data.splitBLabel || "B"}: {data.splitB}%</span>
    </div>
    <Handle type="source" id="a" position={Position.Bottom} style={{ left: "30%" }} className={`${HANDLE_BASE} !bg-chart-2`} />
    <Handle type="source" id="b" position={Position.Bottom} style={{ left: "70%" }} className={`${HANDLE_BASE} !bg-chart-4`} />
  </NodeShell>
))
ABSplitNode.displayName = "ABSplitNode"
