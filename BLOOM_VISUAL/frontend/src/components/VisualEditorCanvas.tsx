import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  type Edge,
  MiniMap,
  type Node,
  type OnEdgesChange,
  type OnNodesChange,
  ReactFlow,
  addEdge,
  type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Download,
  History,
  ListTree,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import type {
  DiagramExportFormat,
  DiagramNodeType,
  Visualization,
  VisualizationEdge,
  VisualizationNode,
  VisualizationRevision,
} from "@bloom-visual/types/visual";

const NODE_TYPE_STYLES: Record<DiagramNodeType, string> = {
  central: "bg-bloom-teal text-white border-bloom-teal-dark",
  main_topic: "bg-bloom-teal-soft text-bloom-ink border-bloom-teal",
  sub_topic: "bg-bloom-cream text-bloom-ink border-bloom-border",
  concept: "bg-blue-50 text-blue-950 border-blue-400",
  detail: "bg-white text-bloom-ink border-gray-300",
  start: "bg-emerald-50 text-emerald-950 border-emerald-500 rounded-full",
  end: "bg-rose-50 text-rose-950 border-rose-500 rounded-full",
  process: "bg-amber-50 text-amber-950 border-amber-500",
  decision: "bg-purple-50 text-purple-950 border-purple-500",
  summary_group: "bg-bloom-sand text-bloom-ink border-bloom-border",
};

const ALL_NODE_TYPES: DiagramNodeType[] = [
  "central",
  "main_topic",
  "sub_topic",
  "concept",
  "detail",
  "start",
  "end",
  "process",
  "decision",
  "summary_group",
];

function toFlowNodes(nodes: VisualizationNode[]): Node[] {
  return nodes.map((n) => ({
    id: n.node_identifier,
    position: { x: n.position_x, y: n.position_y },
    data: {
      label: `[${n.node_type.replace("_", " ")}] ${n.label}`,
      rawLabel: n.label,
      nodeType: n.node_type,
      description: n.description ?? "",
    },
    className: `!rounded-xl !border-2 !px-3 !py-2 !text-xs !font-semibold !shadow-sm !min-w-[160px] ${
      NODE_TYPE_STYLES[n.node_type] ?? "bg-white border-bloom-border"
    }`,
  }));
}

function toFlowEdges(edges: VisualizationEdge[]): Edge[] {
  return edges.map((e) => ({
    id: e.edge_identifier,
    source: e.source_node_identifier,
    target: e.target_node_identifier,
    label: e.relationship_label ?? undefined,
    animated: false,
  }));
}

interface Snapshot {
  title: string;
  nodes: VisualizationNode[];
  edges: VisualizationEdge[];
}

interface VisualEditorCanvasProps {
  visualization: Visualization;
  revisions: VisualizationRevision[];
  isSaving: boolean;
  onSave: (payload: {
    title: string;
    nodes: VisualizationNode[];
    edges: VisualizationEdge[];
  }) => Promise<void>;
  onExport: (format: DiagramExportFormat) => Promise<void>;
}

export const VisualEditorCanvas: React.FC<VisualEditorCanvasProps> = ({
  visualization,
  revisions,
  isSaving,
  onSave,
  onExport,
}) => {
  const [title, setTitle] = useState(visualization.title);
  const [nodes, setNodes] = useState<VisualizationNode[]>(visualization.nodes);
  const [edges, setEdges] = useState<VisualizationEdge[]>(visualization.edges);
  const [undoStack, setUndoStack] = useState<Snapshot[]>([]);
  const [redoStack, setRedoStack] = useState<Snapshot[]>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [showTextOutline, setShowTextOutline] = useState(false);
  const [showRevisions, setShowRevisions] = useState(false);
  const [showPropertiesPanel, setShowPropertiesPanel] = useState(true);

  useEffect(() => {
    setTitle(visualization.title);
    setNodes(visualization.nodes);
    setEdges(visualization.edges);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedNodeId(visualization.nodes[0]?.node_identifier ?? null);
    setSelectedEdgeId(null);
  }, [visualization]);

  const pushHistory = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-19), { title, nodes, edges }]);
    setRedoStack([]);
  }, [edges, nodes, title]);

  const handleUndo = () => {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    setRedoStack((r) => [...r, { title, nodes, edges }]);
    setUndoStack((u) => u.slice(0, -1));
    setTitle(prev.title);
    setNodes(prev.nodes);
    setEdges(prev.edges);
  };

  const handleRedo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setUndoStack((u) => [...u, { title, nodes, edges }]);
    setRedoStack((r) => r.slice(0, -1));
    setTitle(next.title);
    setNodes(next.nodes);
    setEdges(next.edges);
  };

  const flowNodes = useMemo(() => toFlowNodes(nodes), [nodes]);
  const flowEdges = useMemo(() => toFlowEdges(edges), [edges]);

  const onNodesChange: OnNodesChange<Node> = useCallback(
    (changes) => {
      const updatedFlow = changes.applyTo(flowNodes);
      setNodes((prev) =>
        prev.map((n) => {
          const matched = updatedFlow.find((fn) => fn.id === n.node_identifier);
          if (!matched) return n;
          return {
            ...n,
            position_x: matched.position.x,
            position_y: matched.position.y,
          };
        })
      );
    },
    [flowNodes]
  );

  const onEdgesChange: OnEdgesChange<Edge> = useCallback(
    (changes) => {
      const updatedFlow = changes.applyTo(flowEdges);
      const remainingIds = new Set(updatedFlow.map((e) => e.id));
      setEdges((prev) => prev.filter((e) => remainingIds.has(e.edge_identifier)));
    },
    [flowEdges]
  );

  const onConnect = useCallback(
    (conn: Connection) => {
      if (!conn.source || !conn.target) return;
      pushHistory();
      const newEdgeId = `e-${Date.now()}`;
      const added = addEdge(
        {
          ...conn,
          id: newEdgeId,
          label: "relates to",
        },
        flowEdges
      );
      const created = added.find((e) => e.id === newEdgeId);
      if (created) {
        setEdges((prev) => [
          ...prev,
          {
            edge_identifier: newEdgeId,
            source_node_identifier: created.source,
            target_node_identifier: created.target,
            relationship_label: "relates to",
            edge_type: "default",
            styling_metadata: {},
          },
        ]);
        setSelectedEdgeId(newEdgeId);
      }
    },
    [flowEdges, pushHistory]
  );

  const selectedNode = useMemo(
    () => nodes.find((n) => n.node_identifier === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );
  const selectedEdge = useMemo(
    () => edges.find((e) => e.edge_identifier === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );

  const handleAddNode = () => {
    pushHistory();
    const idx = nodes.length + 1;
    const newId = `node-${Date.now()}-${idx}`;
    const newNode: VisualizationNode = {
      node_identifier: newId,
      node_type: "concept",
      label: `New Concept ${idx}`,
      description: "",
      position_x: 120 + (idx % 4) * 180,
      position_y: 100 + Math.floor(idx / 4) * 140,
      styling_metadata: {},
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(newId);
    setSelectedEdgeId(null);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (nodes.length <= 1) return;
    pushHistory();
    setNodes((prev) => prev.filter((n) => n.node_identifier !== nodeId));
    setEdges((prev) =>
      prev.filter(
        (e) =>
          e.source_node_identifier !== nodeId &&
          e.target_node_identifier !== nodeId
      )
    );
    setSelectedNodeId(null);
  };

  const handleUpdateSelectedNode = (patch: Partial<VisualizationNode>) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.node_identifier === selectedNodeId ? { ...n, ...patch } : n
      )
    );
  };

  const handleUpdateSelectedEdge = (label: string) => {
    if (!selectedEdgeId) return;
    setEdges((prev) =>
      prev.map((e) =>
        e.edge_identifier === selectedEdgeId
          ? { ...e, relationship_label: label }
          : e
      )
    );
  };

  const handleDeleteEdge = (edgeId: string) => {
    pushHistory();
    setEdges((prev) => prev.filter((e) => e.edge_identifier !== edgeId));
    setSelectedEdgeId(null);
  };

  return (
    <section
      aria-label="Interactive diagram editor"
      className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 shadow-sm space-y-4"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-bloom-border">
        <div className="flex-1 min-w-[200px]">
          <label htmlFor="viz-title-input" className="sr-only">
            Diagram title
          </label>
          <input
            id="viz-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl border border-bloom-border bg-white text-base font-bold text-bloom-ink"
          />
          <p className="text-xs text-bloom-muted mt-1">
            Type: {visualization.diagram_type.replace("_", " ")} • {nodes.length}{" "}
            nodes • {edges.length} connections
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddNode}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add node</span>
          </button>

          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            aria-label="Undo edit"
            className="p-2 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand disabled:opacity-40"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            aria-label="Redo edit"
            className="p-2 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand disabled:opacity-40"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => void onSave({ title, nodes, edges })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-bloom-teal hover:bg-bloom-teal-dark text-white text-xs font-semibold disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isSaving ? "Saving..." : "Save changes"}</span>
          </button>
        </div>
      </div>

      {/* Export & Accessibility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowTextOutline((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-bloom-border bg-bloom-cream hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
          >
            <ListTree className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {showTextOutline ? "Hide text outline" : "Accessible text outline"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowRevisions((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-bloom-border bg-bloom-cream hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Revisions ({revisions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPropertiesPanel((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-bloom-border bg-bloom-cream hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
          >
            <span>{showPropertiesPanel ? "Hide Properties" : "Show Properties"}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium text-bloom-muted">Export:</span>
          {(["png", "svg", "pdf"] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => void onExport(fmt)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold uppercase text-bloom-ink"
            >
              <Download className="w-3 h-3" aria-hidden="true" />
              <span>{fmt}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Canvas + Collapsible Inspector Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div
          className={`${
            showPropertiesPanel ? "xl:col-span-8" : "xl:col-span-12"
          } h-[480px] rounded-2xl border border-bloom-border bg-bloom-cream overflow-hidden`}
        >
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_e, node) => {
              setSelectedNodeId(node.id);
              setSelectedEdgeId(null);
            }}
            onEdgeClick={(_e, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeId(null);
            }}
            fitView
          >
            <Background />
            <Controls />
            <MiniMap />
          </ReactFlow>
        </div>

        {/* Collapsible Node & Connection Inspector */}
        {showPropertiesPanel && (
          <div className="xl:col-span-4 space-y-4">
          {selectedNode ? (
            <div className="p-4 rounded-xl bg-bloom-cream border border-bloom-border space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-bloom-ink">
                  Edit Selected Node
                </h3>
                <button
                  type="button"
                  disabled={nodes.length <= 1}
                  onClick={() => handleDeleteNode(selectedNode.node_identifier)}
                  aria-label="Delete selected node"
                  className="p-1 rounded-lg border border-red-200 bg-red-50 text-red-700 disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <label
                  htmlFor="edit-node-label"
                  className="block text-xs font-medium text-bloom-ink mb-1"
                >
                  Node label
                </label>
                <input
                  id="edit-node-label"
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) =>
                    handleUpdateSelectedNode({ label: e.target.value })
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-bloom-border bg-white text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-node-type"
                  className="block text-xs font-medium text-bloom-ink mb-1"
                >
                  Node role / type
                </label>
                <select
                  id="edit-node-type"
                  value={selectedNode.node_type}
                  onChange={(e) =>
                    handleUpdateSelectedNode({
                      node_type: e.target.value as DiagramNodeType,
                    })
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-bloom-border bg-white text-xs"
                >
                  {ALL_NODE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-node-desc"
                  className="block text-xs font-medium text-bloom-ink mb-1"
                >
                  Description
                </label>
                <textarea
                  id="edit-node-desc"
                  rows={3}
                  value={selectedNode.description ?? ""}
                  onChange={(e) =>
                    handleUpdateSelectedNode({ description: e.target.value })
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-bloom-border bg-white text-xs"
                />
              </div>
            </div>
          ) : selectedEdge ? (
            <div className="p-4 rounded-xl bg-bloom-cream border border-bloom-border space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-bloom-ink">
                  Edit Selected Connection
                </h3>
                <button
                  type="button"
                  onClick={() => handleDeleteEdge(selectedEdge.edge_identifier)}
                  aria-label="Delete selected connection"
                  className="p-1 rounded-lg border border-red-200 bg-red-50 text-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div>
                <label
                  htmlFor="edit-edge-label"
                  className="block text-xs font-medium text-bloom-ink mb-1"
                >
                  Relationship label
                </label>
                <input
                  id="edit-edge-label"
                  type="text"
                  value={selectedEdge.relationship_label ?? ""}
                  onChange={(e) => handleUpdateSelectedEdge(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-bloom-border bg-white text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-bloom-cream border border-bloom-border text-xs text-bloom-muted">
              Click any node or connection line on the canvas to edit its label,
              role, or description. Drag handles between nodes to connect them.
            </div>
          )}

          {/* Accessible Node Selector List for Keyboard Editing */}
          <div className="p-4 rounded-xl bg-white border border-bloom-border space-y-2 max-h-[180px] overflow-y-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-bloom-muted">
              Keyboard Node List
            </p>
            <div className="flex flex-wrap gap-1.5">
              {nodes.map((n) => (
                <button
                  key={n.node_identifier}
                  type="button"
                  onClick={() => {
                    setSelectedNodeId(n.node_identifier);
                    setSelectedEdgeId(null);
                  }}
                  className={`px-2 py-1 rounded-lg text-xs border ${
                    selectedNodeId === n.node_identifier
                      ? "bg-bloom-teal text-white border-bloom-teal"
                      : "bg-bloom-cream text-bloom-ink border-bloom-border"
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>
          </div>
          </div>
        )}
      </div>

      {/* Accessible Textual Representation */}
      {showTextOutline && (
        <div
          aria-label="Accessible text representation of diagram"
          className="p-4 rounded-xl bg-bloom-cream border border-bloom-border space-y-2 text-sm"
        >
          <h3 className="font-bold text-bloom-ink">
            Text Outline ({title})
          </h3>
          <ul className="list-disc pl-5 space-y-1">
            {nodes.map((n) => (
              <li key={n.node_identifier}>
                <strong>{n.label}</strong> [{n.node_type.replace("_", " ")}]
                {n.description ? ` — ${n.description}` : ""}
              </li>
            ))}
          </ul>
          {edges.length > 0 && (
            <div className="pt-2">
              <p className="text-xs font-semibold uppercase text-bloom-muted mb-1">
                Connections
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs">
                {edges.map((e) => (
                  <li key={e.edge_identifier}>
                    {e.source_node_identifier} —[
                    {e.relationship_label || "relates to"}]→{" "}
                    {e.target_node_identifier}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Revisions Panel */}
      {showRevisions && (
        <div className="p-4 rounded-xl bg-white border border-bloom-border space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-bloom-muted">
            Saved Revision History
          </h3>
          <ul className="space-y-1.5 text-xs">
            {revisions.map((rev) => (
              <li
                key={rev.id}
                className="flex items-center justify-between p-2 rounded-lg bg-bloom-cream"
              >
                <span>
                  <strong>v{rev.revision_number}</strong> — {rev.change_summary}
                </span>
                <span className="text-bloom-muted">
                  {new Date(rev.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
