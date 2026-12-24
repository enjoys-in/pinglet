"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "reactflow"
import { Eye } from "lucide-react"
import type { PresenceCheckData } from "./types"
import { HANDLE_BASE, NodeShell, NodeTitle, handleClass } from "./node-shell"

export const PresenceCheckNode = memo(({ data, selected }: NodeProps<PresenceCheckData>) => (
  <NodeShell
    category="logic"
    icon={Eye}
    kind="Presence Check"
    selected={selected}
    footer={
      <>
        <span className="text-[10px] font-medium text-success">Online</span>
        <span className="text-[10px] font-medium text-muted-foreground">Offline</span>
      </>
    }
  >
    <Handle type="target" position={Position.Top} className={handleClass("logic")} />
    <NodeTitle>{data.label || "Presence Check"}</NodeTitle>
    <div className="mt-1.5 flex items-center gap-1.5">
      <span className={`inline-block size-2 rounded-full ${data.checkType === "online" ? "bg-live" : "bg-muted-foreground/50"}`} />
      <span className="text-[11px] capitalize text-muted-foreground">{data.checkType || "online"}</span>
      {data.fallbackAction && <span className="text-[11px] text-muted-foreground">→ {data.fallbackAction}</span>}
    </div>
    {/* Ids must match the executor's nextHandles ("online" / "offline"). */}
    <Handle type="source" id="online" position={Position.Bottom} style={{ left: "30%" }} className={`${HANDLE_BASE} !bg-success`} />
    <Handle type="source" id="offline" position={Position.Bottom} style={{ left: "70%" }} className={`${HANDLE_BASE} !bg-muted-foreground`} />
  </NodeShell>
))
PresenceCheckNode.displayName = "PresenceCheckNode"
