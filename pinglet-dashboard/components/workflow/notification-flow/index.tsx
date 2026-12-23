"use client"

import type React from "react"
import { useState, useCallback, useRef, useMemo, useEffect } from "react"
import ReactFlow, {
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  addEdge,
  Panel,
  useNodesState,
  useEdgesState,
  ConnectionLineType,
  MarkerType,
  type Connection,
  type Edge,
  type NodeTypes,
  type Node,
  type DefaultEdgeOptions,
} from "reactflow"
// @ts-ignore - CSS import works at build time
import "reactflow/dist/style.css"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Save, Download, Trash2, Zap, GitBranch, Clock, Bell, GripVertical, Eye, ArrowLeft, Globe, Split, Filter, CalendarClock, Gauge, Shuffle, Mail, Merge, StickyNote, Copy, Scissors, ClipboardPaste, CopyPlus, MousePointerSquareDashed } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { EventTriggerNode } from "./event-trigger-node"
import { ConditionNode } from "./condition-node"
import { DelayNode } from "./delay-node"
import { NotificationNode } from "./notification-node"
import { WebhookNode } from "./webhook-node"
import { ABSplitNode } from "./ab-split-node"
import { FilterNode } from "./filter-node"
import { ScheduleNode } from "./schedule-node"
import { RateLimitNode } from "./rate-limit-node"
import { PresenceCheckNode } from "./presence-check-node"
import { TransformNode } from "./transform-node"
import { EmailNode } from "./email-node"
import { MergeNode } from "./merge-node"
import { NoteNode } from "./note-node"
import { DivergeNode } from "./diverge-node"
import FlowConfigPanel from "./flow-config-panel"
import { CATEGORY_THEME, categoryFor } from "./node-shell"
import { cn } from "@/lib/utils"
import { type FlowNode, type FlowExport, generateFlowId } from "./types"
import { API } from "@/lib/api/handler"
import JsonEditor from "./json-editor"
import { db } from "@/lib/db"
import { buildFlowEditorUrl, normalizeFlow } from "@/app/(dashboard)/u/_lib/flows"

// ─── Edge defaults ──────────────────────────────────────────────────────────────

const defaultEdgeOptions: DefaultEdgeOptions = {
  type: "smoothstep",
  animated: true,
  style: { stroke: "hsl(var(--primary))", strokeWidth: 2 },
  markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: "hsl(var(--primary))" },
}

// ─── Node Type Registry ─────────────────────────────────────────────────────────

const nodeTypes: NodeTypes = {
  event_trigger: EventTriggerNode,
  condition: ConditionNode,
  delay: DelayNode,
  notification: NotificationNode,
  webhook: WebhookNode,
  ab_split: ABSplitNode,
  filter: FilterNode,
  schedule: ScheduleNode,
  rate_limit: RateLimitNode,
  presence_check: PresenceCheckNode,
  transform: TransformNode,
  email: EmailNode,
  merge: MergeNode,
  diverge: DivergeNode,
  note: NoteNode,
}

// ─── Sidebar Node Palette ───────────────────────────────────────────────────────

const PALETTE = [
  // Triggers
  { type: "event_trigger", label: "Event Trigger", desc: "user:signup, user:cart …", icon: Zap, group: "Triggers" },
  { type: "schedule", label: "Schedule", desc: "Time-based delivery window", icon: CalendarClock, group: "Triggers" },
  // Logic
  { type: "condition", label: "Condition", desc: "If / Else branch", icon: GitBranch, group: "Logic" },
  { type: "ab_split", label: "A/B Split", desc: "Split traffic by %", icon: Split, group: "Logic" },
  { type: "filter", label: "Filter / Segment", desc: "Filter by user attribute", icon: Filter, group: "Logic" },
  { type: "delay", label: "Delay", desc: "Wait before next step", icon: Clock, group: "Logic" },
  { type: "rate_limit", label: "Rate Limit", desc: "Throttle notifications", icon: Gauge, group: "Logic" },
  { type: "presence_check", label: "Presence Check", desc: "Online / offline check", icon: Eye, group: "Logic" },
  { type: "merge", label: "Merge", desc: "Join multiple branches", icon: Merge, group: "Logic" },
  { type: "diverge", label: "Diverge", desc: "Fork into parallel paths", icon: GitBranch, group: "Logic" },
  // Actions
  { type: "notification", label: "Send Notification", desc: "Toast, Push, Template …", icon: Bell, group: "Actions" },
  { type: "email", label: "Send Email", desc: "Email with template", icon: Mail, group: "Actions" },
  { type: "webhook", label: "Webhook", desc: "HTTP request to URL", icon: Globe, group: "Actions" },
  // Utilities
  { type: "transform", label: "Transform", desc: "Map / reshape data", icon: Shuffle, group: "Utilities" },
  { type: "note", label: "Note", desc: "Annotation, no connection", icon: StickyNote, group: "Utilities" },
] as const

let _id = 0
const nextId = (type: string) => `${type}_${++_id}`
/** Keep the id counter ahead of ids already on the canvas (e.g. after loading a saved flow). */
const syncIdCounter = (ids: string[]) => {
  for (const id of ids) {
    const n = Number(String(id).split("_").pop())
    if (Number.isFinite(n) && n > _id) _id = n
  }
}
const cleanParam = (v?: string) => (v && v !== "undefined" && v !== "null" ? v : undefined)

const defaultData: Record<string, Record<string, unknown>> = {
  event_trigger: { label: "New Event", eventName: "", payload: "{}" },
  condition: { label: "Condition", field: "", operator: "==", value: "", trueLabel: "Yes", falseLabel: "No" },
  delay: { label: "Wait", duration: 5, unit: "minutes" },
  notification: { label: "Notify", notificationType: "0", title: "", description: "", buttons: [] },
  webhook: { label: "Webhook", url: "", method: "POST", headers: "{}", body: "{}", retryCount: 0 },
  ab_split: { label: "A/B Test", splitA: 50, splitB: 50, splitALabel: "A", splitBLabel: "B" },
  filter: { label: "Filter", field: "", operator: "==", value: "", attribute: "" },
  schedule: { label: "Schedule", days: ["mon", "tue", "wed", "thu", "fri"], startHour: 9, endHour: 17, timezone: "UTC" },
  rate_limit: { label: "Rate Limit", maxCount: 3, window: 1, windowUnit: "hours", key: "" },
  presence_check: { label: "Presence Check", checkType: "online", fallbackAction: "queue" },
  transform: { label: "Transform", mappings: "{}" },
  email: { label: "Send Email", to: "", subject: "", body: "", templateId: "", replyTo: "" },
  merge: { label: "Merge", mergeMode: "all" },
  diverge: { label: "Diverge", outputCount: 2, outputLabels: [] },
  note: { label: "Note", content: "" },
}

// ─── Main Component ─────────────────────────────────────────────────────────────

interface NotificationFlowBuilderProps {
  flowId?: string
  projectId?: string
}

export default function NotificationFlowBuilder({ flowId, projectId }: NotificationFlowBuilderProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [selectedNode, setSelectedNode] = useState<Node | null>(null)
  const [rfInstance, setRfInstance] = useState<any>(null)
  const [showPayload, setShowPayload] = useState(false)
  const [flowName, setFlowName] = useState("Untitled Flow")
  // Local id used only for JSON export of a never-saved flow.
  const [draftId] = useState(() => generateFlowId())
  // Server id of the persisted flow. Starts from the URL and is set after the first create,
  // so later saves update instead of creating duplicates.
  const [savedFlowId, setSavedFlowId] = useState<string | undefined>(() => cleanParam(flowId))
  const savedFlowIdRef = useRef<string | undefined>(cleanParam(flowId))
  const loadedOnceRef = useRef(false)
  const [flowProjectId, setFlowProjectId] = useState<string | undefined>(() => cleanParam(projectId))
  // Preserve the flow's real status on save (never silently reset an active flow to draft).
  const [flowStatus, setFlowStatus] = useState<FlowExport["status"]>("draft")
  const [saving, setSaving] = useState(false)
  const currentFlowId = savedFlowId || draftId
  const { toast } = useToast()
  const router = useRouter()

  useEffect(() => {
    const pid = cleanParam(projectId)
    if (pid) setFlowProjectId(pid)
  }, [projectId])

  // Load existing flow
  useEffect(() => {
    const id = cleanParam(flowId)
    if (!id) return
    // We just created this flow and replaced the URL ourselves — the canvas is already current.
    if (savedFlowIdRef.current === id && loadedOnceRef.current) return
    savedFlowIdRef.current = id
    setSavedFlowId(id)
    API.getFlowById(id).then(({ data }) => {
      if (data.success && data.result) {
        const existing = normalizeFlow(data.result)
        loadedOnceRef.current = true
        setFlowName(existing.name)
        setFlowStatus(existing.status)
        if (existing.projectId) setFlowProjectId(existing.projectId)
        syncIdCounter(existing.nodes.map((n) => n.id))
        setNodes(existing.nodes.map((n: any) => ({ ...n, data: n.data })) as Node[])
        setEdges(existing.edges.map((e: any) => ({ ...e, animated: true, style: { stroke: "hsl(var(--primary))", strokeWidth: 2 } })))
      }
    }).catch(() => {})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flowId])

  // Connect edges
  const onConnect = useCallback(
    (params: Edge | Connection) => setEdges(eds => addEdge({ ...params, type: "smoothstep", animated: true, style: { stroke: "hsl(var(--primary))", strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: "hsl(var(--primary))" } }, eds)),
    [setEdges],
  )

  // Drag over canvas
  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
  }, [])

  // Drop node onto canvas
  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const type = e.dataTransfer.getData("application/notification-flow")
      if (!type || !rfInstance || !wrapperRef.current) return

      const bounds = wrapperRef.current.getBoundingClientRect()
      const position = rfInstance.screenToFlowPosition({
        x: e.clientX - bounds.left,
        y: e.clientY - bounds.top,
      })

      const newNode: Node = {
        id: nextId(type),
        type,
        position,
        data: { ...defaultData[type] },
      }

      setNodes(nds => nds.concat(newNode))
    },
    [rfInstance, setNodes],
  )

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => setSelectedNode(node), [])
  const onPaneClick = useCallback(() => { setSelectedNode(null); setContextMenu(null) }, [])

  // ─── Context Menu ────────────────────────────────────────────────────────────
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId?: string } | null>(null)
  const [clipboard, setClipboard] = useState<Node | null>(null)

  const onNodeContextMenu = useCallback((e: React.MouseEvent, node: Node) => {
    e.preventDefault()
    setSelectedNode(node)
    setContextMenu({ x: e.clientX, y: e.clientY, nodeId: node.id })
  }, [])

  const onPaneContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY })
  }, [])

  const ctxDeleteNode = useCallback(() => {
    if (!contextMenu?.nodeId) return
    setNodes(nds => nds.filter(n => n.id !== contextMenu.nodeId))
    setEdges(eds => eds.filter(e => e.source !== contextMenu.nodeId && e.target !== contextMenu.nodeId))
    if (selectedNode?.id === contextMenu.nodeId) setSelectedNode(null)
    setContextMenu(null)
  }, [contextMenu, selectedNode, setNodes, setEdges])

  const ctxCopyNode = useCallback(() => {
    if (!contextMenu?.nodeId) return
    const node = nodes.find(n => n.id === contextMenu.nodeId)
    if (node) setClipboard(node)
    setContextMenu(null)
    toast({ title: "Copied", description: "Node copied to clipboard." })
  }, [contextMenu, nodes, toast])

  const ctxCutNode = useCallback(() => {
    if (!contextMenu?.nodeId) return
    const node = nodes.find(n => n.id === contextMenu.nodeId)
    if (node) setClipboard(node)
    setNodes(nds => nds.filter(n => n.id !== contextMenu.nodeId))
    setEdges(eds => eds.filter(e => e.source !== contextMenu.nodeId && e.target !== contextMenu.nodeId))
    if (selectedNode?.id === contextMenu.nodeId) setSelectedNode(null)
    setContextMenu(null)
    toast({ title: "Cut", description: "Node cut to clipboard." })
  }, [contextMenu, nodes, selectedNode, setNodes, setEdges, toast])

  const ctxDuplicateNode = useCallback(() => {
    if (!contextMenu?.nodeId) return
    const node = nodes.find(n => n.id === contextMenu.nodeId)
    if (!node) return
    const dup: Node = {
      id: nextId(node.type || "node"),
      type: node.type,
      position: { x: node.position.x + 40, y: node.position.y + 40 },
      data: { ...node.data },
    }
    setNodes(nds => nds.concat(dup))
    setContextMenu(null)
    toast({ title: "Duplicated" })
  }, [contextMenu, nodes, setNodes, toast])

  const ctxPasteNode = useCallback(() => {
    if (!clipboard) return
    const dup: Node = {
      id: nextId(clipboard.type || "node"),
      type: clipboard.type,
      position: {
        x: clipboard.position.x + 60,
        y: clipboard.position.y + 60,
      },
      data: { ...clipboard.data },
    }
    setNodes(nds => nds.concat(dup))
    setContextMenu(null)
    toast({ title: "Pasted" })
  }, [clipboard, setNodes, toast])

  const ctxSelectAll = useCallback(() => {
    setNodes(nds => nds.map(n => ({ ...n, selected: true })))
    setContextMenu(null)
  }, [setNodes])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return

      if ((e.key === "Delete" || e.key === "Backspace") && selectedNode) {
        setNodes(nds => nds.filter(n => n.id !== selectedNode.id))
        setEdges(eds => eds.filter(ed => ed.source !== selectedNode.id && ed.target !== selectedNode.id))
        setSelectedNode(null)
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "c" && selectedNode) {
          setClipboard(selectedNode)
          toast({ title: "Copied" })
        }
        if (e.key === "x" && selectedNode) {
          setClipboard(selectedNode)
          setNodes(nds => nds.filter(n => n.id !== selectedNode.id))
          setEdges(eds => eds.filter(ed => ed.source !== selectedNode.id && ed.target !== selectedNode.id))
          setSelectedNode(null)
          toast({ title: "Cut" })
        }
        if (e.key === "v" && clipboard) {
          const dup: Node = {
            id: nextId(clipboard.type || "node"),
            type: clipboard.type,
            position: { x: clipboard.position.x + 60, y: clipboard.position.y + 60 },
            data: { ...clipboard.data },
          }
          setNodes(nds => nds.concat(dup))
          toast({ title: "Pasted" })
        }
        if (e.key === "d" && selectedNode) {
          e.preventDefault()
          const dup: Node = {
            id: nextId(selectedNode.type || "node"),
            type: selectedNode.type,
            position: { x: selectedNode.position.x + 40, y: selectedNode.position.y + 40 },
            data: { ...selectedNode.data },
          }
          setNodes(nds => nds.concat(dup))
          toast({ title: "Duplicated" })
        }
        if (e.key === "a") {
          e.preventDefault()
          setNodes(nds => nds.map(n => ({ ...n, selected: true })))
        }
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [selectedNode, clipboard, setNodes, setEdges, toast])

  // Close context menu on scroll/click outside
  useEffect(() => {
    if (!contextMenu) return
    const close = () => setContextMenu(null)
    window.addEventListener("click", close)
    window.addEventListener("scroll", close, true)
    return () => { window.removeEventListener("click", close); window.removeEventListener("scroll", close, true) }
  }, [contextMenu])

  const updateNodeData = useCallback(
    (nodeId: string, data: Record<string, unknown>) => {
      setNodes(nds =>
        nds.map(n => (n.id === nodeId ? { ...n, data: { ...n.data, ...data } } : n)),
      )
      // Keep selected node in sync
      setSelectedNode(prev => (prev && prev.id === nodeId ? { ...prev, data: { ...prev.data, ...data } } : prev))
    },
    [setNodes],
  )

  // Build export payload
  const flowPayload = useMemo<FlowExport>(() => ({
    id: currentFlowId,
    name: flowName,
    projectId: flowProjectId || "",
    status: flowStatus,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    nodes: nodes.map(n => ({
      id: n.id,
      type: n.type as FlowExport["nodes"][0]["type"],
      data: n.data,
      position: n.position,
    })),
    edges: edges.map(e => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      label: typeof e.label === "string" ? e.label : undefined,
    })),
  }), [currentFlowId, flowName, nodes, edges, flowProjectId, flowStatus])

  // Save flow
  const handleSave = useCallback(() => {
    if (nodes.length === 0) {
      toast({ title: "Nothing to save", description: "Add nodes first.", variant: "destructive" })
      return
    }
    const existingId = savedFlowIdRef.current
    if (!existingId && !flowPayload.projectId) {
      toast({ title: "No project selected", description: "Create the flow from the Flows page so it is linked to a project.", variant: "destructive" })
      return
    }
    if (saving) return
    // The API ignores `id` on create and generates its own.
    const { id: _localId, createdAt: _c, updatedAt: _u, ...payload } = flowPayload
    setSaving(true)
    const apiCall = existingId
      ? API.updateFlow(existingId, payload)
      : API.createFlow(payload)

    apiCall
      .then(({ data }) => {
        if (data.success) {
          if (data.result) {
            const saved = normalizeFlow(data.result)
            if (saved.status) setFlowStatus(saved.status)
            db.putItem("flows", saved as any)
            if (!existingId && saved.id) {
              savedFlowIdRef.current = saved.id
              loadedOnceRef.current = true
              setSavedFlowId(saved.id)
              router.replace(buildFlowEditorUrl(saved.id, saved.projectId || flowPayload.projectId))
            }
          }
          toast({ title: "Flow saved", description: `"${flowName}" saved successfully.` })
        } else {
          throw new Error(data.message || "Save failed")
        }
      })
      .catch((err: any) => {
        toast({ title: "Failed to save", description: err?.response?.data?.message || err?.message, variant: "destructive" })
      })
      .finally(() => setSaving(false))
  }, [flowPayload, nodes.length, toast, flowName, saving, router])

  // Export JSON
  const handleExport = useCallback(() => {
    if (nodes.length === 0) return
    const blob = new Blob([JSON.stringify(flowPayload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${flowName.toLowerCase().replace(/\s+/g, "-")}-flow.json`
    a.click()
    URL.revokeObjectURL(url)
    toast({ title: "Exported", description: "Flow JSON downloaded." })
  }, [flowPayload, nodes.length, toast])

  // Clear canvas
  const handleClear = useCallback(() => {
    setNodes([])
    setEdges([])
    setSelectedNode(null)
    toast({ title: "Canvas cleared" })
  }, [setNodes, setEdges, toast])

  return (
    <div className="flex h-[calc(100vh-6.5rem)] min-h-[520px] overflow-hidden rounded-xl border bg-card shadow-sm">
      {/* ─── Left: Node Palette ─── */}
      <aside className="flex w-60 shrink-0 flex-col border-r bg-surface" aria-label="Node library">
        <div className="space-y-2 border-b px-3 py-3">
          <Button variant="ghost" size="sm" className="-ml-1 h-7 px-2 text-xs text-muted-foreground" onClick={() => router.push("/u/flows")}>
            <ArrowLeft className="mr-1 size-3.5" /> Flows
          </Button>
          <Input
            value={flowName}
            onChange={e => setFlowName(e.target.value)}
            aria-label="Flow name"
            className="h-8 border-transparent bg-transparent px-1.5 text-sm font-semibold shadow-none hover:border-border focus:border-border"
            placeholder="Flow name"
          />
          <p className="px-1.5 text-[11px] text-muted-foreground">Drag nodes onto the canvas</p>
        </div>
        <div className="flex-1 space-y-1 overflow-auto p-2">
          {PALETTE.map((p, i) => {
            const Icon = p.icon
            const theme = CATEGORY_THEME[categoryFor(p.type)]
            const showGroup = i === 0 || PALETTE[i - 1].group !== p.group
            return (
              <div key={p.type}>
                {showGroup && (
                  <p className={cn("eyebrow px-1.5 !text-[10px]", i > 0 ? "mb-1.5 mt-4" : "mb-1.5 mt-1")}>
                    {p.group}
                  </p>
                )}
                <div
                  draggable
                  onDragStart={e => {
                    e.dataTransfer.setData("application/notification-flow", p.type)
                    e.dataTransfer.effectAllowed = "move"
                  }}
                  className="group flex cursor-grab items-center gap-2.5 rounded-lg border border-transparent px-2 py-1.5 transition-colors hover:border-border hover:bg-card hover:shadow-xs active:cursor-grabbing"
                >
                  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md", theme.icon)}>
                    <Icon className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{p.label}</p>
                    <p className="truncate text-[10px] text-muted-foreground">{p.desc}</p>
                  </div>
                  <GripVertical className="size-3.5 shrink-0 text-muted-foreground/40 opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
              </div>
            )
          })}
        </div>
      </aside>

      {/* ─── Center: Canvas ─── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1 bg-surface-2/40" ref={wrapperRef}>
          <ReactFlowProvider>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onInit={setRfInstance}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onNodeClick={onNodeClick}
              onPaneClick={onPaneClick}
              onNodeContextMenu={onNodeContextMenu}
              onPaneContextMenu={onPaneContextMenu}
              nodeTypes={nodeTypes}
              defaultEdgeOptions={defaultEdgeOptions}
              connectionLineType={ConnectionLineType.SmoothStep}
              connectionLineStyle={{ stroke: "hsl(var(--primary))", strokeWidth: 2, strokeDasharray: "8 4" }}
              fitView
              fitViewOptions={{ duration: 500 }}
              snapToGrid
              snapGrid={[20, 20]}
              minZoom={0.2}
              maxZoom={2}
              proOptions={{ hideAttribution: true }}
            >
              <Background gap={20} size={1} color="hsl(var(--border))" />
              <Controls className="!overflow-hidden !rounded-lg !border !border-border !bg-card !shadow-sm [&>button]:!border-border [&>button]:!bg-card [&>button]:!fill-foreground [&>button:hover]:!bg-muted" />
              <MiniMap
                className="!overflow-hidden !rounded-lg !border !border-border !bg-card !shadow-sm"
                maskColor="hsl(var(--muted) / 0.6)"
                nodeBorderRadius={4}
                nodeClassName={n => CATEGORY_THEME[categoryFor(n.type)].fill}
              />

              {/* Toolbar */}
              <Panel position="top-right" className="flex items-center gap-1 rounded-lg border bg-card p-1 shadow-sm">
                <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={() => setShowPayload(!showPayload)} aria-pressed={showPayload}>
                  <Eye className="mr-1 size-3.5" /> {showPayload ? "Hide" : "Payload"}
                </Button>
                <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={handleExport}>
                  <Download className="mr-1 size-3.5" /> Export
                </Button>
                <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={handleClear}>
                  <Trash2 className="mr-1 size-3.5" /> Clear
                </Button>
                <div className="mx-0.5 h-5 w-px bg-border" aria-hidden />
                <Button size="sm" className="h-7 px-3 text-xs" onClick={handleSave} disabled={saving}>
                  <Save className="mr-1 size-3.5" /> {saving ? "Saving…" : "Save"}
                </Button>
              </Panel>

              {/* Empty state */}
              {nodes.length === 0 && (
                <Panel position="top-center" className="mt-24">
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card/80 px-8 py-6 text-center shadow-xs backdrop-blur">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Zap className="size-5" />
                    </span>
                    <p className="text-sm font-semibold">Drag an Event Trigger to start</p>
                    <p className="text-xs text-muted-foreground">Connect events → conditions → notifications</p>
                  </div>
                </Panel>
              )}
            </ReactFlow>
          </ReactFlowProvider>
        </div>

        {/* Payload Preview */}
        {showPayload && (
          <div className="max-h-72 overflow-auto border-t bg-card">
            <div className="flex items-center justify-between border-b px-4 py-2">
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-semibold">Flow payload</h4>
                <Badge variant="muted" className="numeric text-[10px]">{nodes.length} nodes · {edges.length} edges</Badge>
              </div>
            </div>
            <div className="p-3">
              <JsonEditor
                value={JSON.stringify(flowPayload, null, 2)}
                onChange={() => {}}
                readOnly
                height="h-48"
              />
            </div>
          </div>
        )}
      </div>

      {/* ─── Right: Config Panel ─── */}
      {selectedNode && (
        <FlowConfigPanel
          node={selectedNode as FlowNode}
          updateNodeData={updateNodeData}
          onClose={() => setSelectedNode(null)}
          usedEvents={nodes
            .filter(n => n.type === "event_trigger" && n.id !== selectedNode.id && (n.data as any).eventName)
            .map(n => (n.data as any).eventName as string)}
        />
      )}

      {/* ─── Context Menu ─── */}
      {contextMenu && (
        <div
          role="menu"
          className="fixed z-50 min-w-[200px] rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={e => e.stopPropagation()}
        >
          {contextMenu.nodeId ? (
            <>
              <button onClick={ctxCopyNode} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors hover:bg-muted">
                <Copy className="size-3.5 text-muted-foreground" /> Copy <kbd className="ml-auto font-mono text-[10px] text-muted-foreground">Ctrl+C</kbd>
              </button>
              <button onClick={ctxCutNode} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors hover:bg-muted">
                <Scissors className="size-3.5 text-muted-foreground" /> Cut <kbd className="ml-auto font-mono text-[10px] text-muted-foreground">Ctrl+X</kbd>
              </button>
              <button onClick={ctxDuplicateNode} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors hover:bg-muted">
                <CopyPlus className="size-3.5 text-muted-foreground" /> Duplicate <kbd className="ml-auto font-mono text-[10px] text-muted-foreground">Ctrl+D</kbd>
              </button>
              <div className="my-1 h-px bg-border" />
              <button onClick={ctxDeleteNode} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-destructive hover:bg-destructive/10 transition-colors">
                <Trash2 className="size-3.5" /> Delete <kbd className="ml-auto text-[10px] text-destructive/60">Del</kbd>
              </button>
            </>
          ) : (
            <>
              <button onClick={ctxPasteNode} disabled={!clipboard} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors hover:bg-muted disabled:opacity-40 disabled:pointer-events-none">
                <ClipboardPaste className="size-3.5 text-muted-foreground" /> Paste <kbd className="ml-auto font-mono text-[10px] text-muted-foreground">Ctrl+V</kbd>
              </button>
              <button onClick={ctxSelectAll} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors hover:bg-muted">
                <MousePointerSquareDashed className="size-3.5 text-muted-foreground" /> Select All <kbd className="ml-auto font-mono text-[10px] text-muted-foreground">Ctrl+A</kbd>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
