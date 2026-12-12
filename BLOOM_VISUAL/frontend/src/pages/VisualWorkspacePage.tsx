import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, FolderOpen, Loader2, Sparkles } from "lucide-react";
import { listDocuments } from "@bloom-reader/api/readerApi";
import type { DocumentMetadata } from "@bloom-reader/types/reader";
import { ApiError } from "@frontend/api/client";
import { StateNotice, WorkspaceHeader } from "@frontend/components/ui/WorkspacePrimitives";
import { useDashboardLayout } from "@frontend/contexts/AppearanceContext";
import {
  deleteVisualization,
  duplicateVisualization,
  exportVisualizationFile,
  generateVisualization,
  getVisualAIStatus,
  getVisualPreferences,
  getVisualization,
  listVisualizationRevisions,
  listVisualizations,
  saveVisualization,
  updateVisualPreferences,
} from "@bloom-visual/api/visualApi";
import { VisualDashboard } from "@bloom-visual/components/VisualDashboard";
import {
  VisualDocumentSourcePanel,
  type VisualSourceInputTab,
} from "@bloom-visual/components/VisualDocumentSourcePanel";
import { VisualEditorCanvas } from "@bloom-visual/components/VisualEditorCanvas";
import type {
  DiagramComplexity,
  DiagramDetailLevel,
  DiagramExportFormat,
  DiagramType,
  VisualAIStatus,
  VisualAudience,
  VisualPipelineStage,
  VisualTransfer,
  Visualization,
  VisualizationEdge,
  VisualizationNode,
  VisualizationPreferences,
  VisualizationRevision,
  VisualizationSummary,
} from "@bloom-visual/types/visual";

const DEFAULT_PREFS: VisualizationPreferences = {
  id: "",
  user_id: "",
  default_diagram_type: "mind_map",
  default_complexity: "standard",
  default_detail_level: "balanced",
  preferred_language: "English",
  created_at: "",
  updated_at: "",
};

const STAGE_LABELS: Record<VisualPipelineStage, string> = {
  idle: "Ready",
  uploading_document: "Uploading document...",
  extracting_text: "Extracting text & running OCR...",
  preparing_content: "Preparing content & page references...",
  generating_visual: "Generating structured visual via AI_ENGINE...",
  saving_visualization: "Saving visualization & revision history...",
  completed: "Completed",
};

export const VisualWorkspacePage: React.FC = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const deepLinkedVizId = searchParams.get("visualizationId");
  const transfer =
    (location.state as { visualTransfer?: VisualTransfer } | null)
      ?.visualTransfer ?? null;

  const [sourceTab, setSourceTab] = useState<VisualSourceInputTab>(
    transfer?.source_text ? "paste_text" : "upload_pdf"
  );
  const [sourceText, setSourceText] = useState(transfer?.source_text ?? "");
  const [existingDocs, setExistingDocs] = useState<DocumentMetadata[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<DocumentMetadata | null>(null);

  const [titleInput, setTitleInput] = useState(transfer?.title ?? "");
  const [diagramType, setDiagramType] = useState<DiagramType>(
    transfer?.suggested_diagram_type ?? "mind_map"
  );
  const [complexity, setComplexity] = useState<DiagramComplexity>("standard");
  const [detailLevel, setDetailLevel] =
    useState<DiagramDetailLevel>("balanced");
  const [audience, setAudience] = useState<VisualAudience>("student");
  const [includeDefinitions, setIncludeDefinitions] = useState(true);
  const [includeExamples, setIncludeExamples] = useState(true);
  const [includeFormulas, setIncludeFormulas] = useState(false);
  const [includeRelationships, setIncludeRelationships] = useState(true);
  const [pageStart, setPageStart] = useState("");
  const [pageEnd, setPageEnd] = useState("");
  const [language, setLanguage] = useState("English");
  const [instructions, setInstructions] = useState("");
  const [sourceContext, setSourceContext] = useState<VisualTransfer | null>(
    transfer
  );

  const [aiStatus, setAiStatus] = useState<VisualAIStatus | null>(null);
  const [pipelineStage, setPipelineStage] =
    useState<VisualPipelineStage>("idle");
  const { layoutMode, isVisible } = useDashboardLayout("visual");
  const [showSavedDrawer, setShowSavedDrawer] = useState(true);
  const [showGenerator, setShowGenerator] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [visualizations, setVisualizations] = useState<VisualizationSummary[]>(
    []
  );
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [activeViz, setActiveViz] = useState<Visualization | null>(null);
  const [revisions, setRevisions] = useState<VisualizationRevision[]>([]);
  const [, setPrefs] = useState<VisualizationPreferences>(DEFAULT_PREFS);

  useEffect(() => {
    if (transfer) {
      setSourceText(transfer.source_text);
      setTitleInput(transfer.title ?? "");
      if (transfer.suggested_diagram_type) {
        setDiagramType(transfer.suggested_diagram_type);
      }
      setSourceTab("paste_text");
      setSourceContext(transfer);
      setShowGenerator(true);
      setError(null);
    }
  }, [transfer]);

  const refreshReaderDocuments = useCallback(async () => {
    setIsLoadingDocs(true);
    try {
      const res = await listDocuments({ page: 1, pageSize: 50 });
      setExistingDocs(res.items || []);
    } catch {
      // Optional when test mocks only mock visual routes
    } finally {
      setIsLoadingDocs(false);
    }
  }, []);

  const refreshList = useCallback(async () => {
    setIsLoadingList(true);
    try {
      const res = await listVisualizations({
        page: 1,
        pageSize: 30,
        diagramType: typeFilter || undefined,
        search: searchQuery || undefined,
      });
      setVisualizations(res.items);
    } catch {
      // Surface errors on user interactions
    } finally {
      setIsLoadingList(false);
    }
  }, [searchQuery, typeFilter]);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);

  useEffect(() => {
    void refreshReaderDocuments();
    getVisualAIStatus()
      .then((s) => setAiStatus(s))
      .catch(() => {
        // Optional when mocked environments omit /ai-status
      });
  }, [refreshReaderDocuments]);

  useEffect(() => {
    getVisualPreferences()
      .then((p) => {
        setPrefs(p);
        if (!transfer?.suggested_diagram_type) {
          setDiagramType(p.default_diagram_type);
        }
        setComplexity(p.default_complexity);
        setDetailLevel(p.default_detail_level);
        setLanguage(p.preferred_language);
      })
      .catch(() => {});
  }, [transfer?.suggested_diagram_type]);

  const openVisualization = useCallback(async (id: string) => {
    setError(null);
    try {
      const [viz, revs] = await Promise.all([
        getVisualization(id),
        listVisualizationRevisions(id),
      ]);
      setActiveViz(viz);
      setRevisions(revs);
      setShowGenerator(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to load visualization."
      );
    }
  }, []);

  useEffect(() => {
    if (deepLinkedVizId) {
      void openVisualization(deepLinkedVizId);
    }
  }, [deepLinkedVizId, openVisualization]);

  const handleGenerate = async () => {
    const usingDoc = sourceTab !== "paste_text" && selectedDoc;
    if (usingDoc) {
      if (selectedDoc.processing_status !== "completed") {
        setError(
          `Document "${selectedDoc.original_filename}" is "${selectedDoc.processing_status}". Wait for or retry text extraction before generating a visual.`
        );
        return;
      }
    } else if (
      !sourceText.trim() &&
      !sourceContext?.source_document_id &&
      !sourceContext?.source_result_id
    ) {
      setError(
        "Upload a PDF, choose an extracted Reader document, or paste learning text before generating."
      );
      return;
    }

    setIsGenerating(true);
    setPipelineStage("preparing_content");
    setError(null);

    const parsedStart = pageStart ? Number(pageStart) : null;
    const parsedEnd = pageEnd ? Number(pageEnd) : null;

    try {
      setPipelineStage("generating_visual");
      const created = await generateVisualization({
        source_text: usingDoc ? undefined : sourceText.trim() || undefined,
        title:
          titleInput.trim() ||
          (usingDoc ? selectedDoc.original_filename.replace(/\.[^.]+$/, "") : undefined),
        diagram_type: diagramType,
        complexity,
        detail_level: detailLevel,
        language,
        instructions: instructions.trim() || undefined,
        audience,
        include_definitions: includeDefinitions,
        include_examples: includeExamples,
        include_formulas: includeFormulas,
        include_relationships: includeRelationships,
        page_start: parsedStart && parsedStart >= 1 ? parsedStart : null,
        page_end: parsedEnd && parsedEnd >= 1 ? parsedEnd : null,
        source_type: usingDoc
          ? "reader_document"
          : sourceContext?.source_type ?? "text",
        source_document_id: usingDoc
          ? selectedDoc.id
          : sourceContext?.source_document_id ?? null,
        source_result_id: sourceContext?.source_result_id ?? null,
        source_page_number: sourceContext?.source_page_number ?? null,
      });
      setPipelineStage("saving_visualization");
      setActiveViz(created);
      const revs = await listVisualizationRevisions(created.id);
      setRevisions(revs);
      setPipelineStage("completed");
      setShowGenerator(false);
      await refreshList();
    } catch (err) {
      setPipelineStage("idle");
      setError(
        err instanceof ApiError
          ? err.message
          : "Diagram generation failed. Please try again."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async (payload: {
    title: string;
    nodes: VisualizationNode[];
    edges: VisualizationEdge[];
  }) => {
    if (!activeViz) return;
    setIsSaving(true);
    setError(null);
    try {
      const saved = await saveVisualization(activeViz.id, {
        title: payload.title,
        diagram_type: activeViz.diagram_type,
        layout_metadata: activeViz.layout_metadata,
        nodes: payload.nodes,
        edges: payload.edges,
        change_summary: "Saved diagram edits in editor",
      });
      setActiveViz(saved);
      const revs = await listVisualizationRevisions(saved.id);
      setRevisions(revs);
      await refreshList();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to save diagram changes."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const copy = await duplicateVisualization(id);
      setActiveViz(copy);
      setRevisions(await listVisualizationRevisions(copy.id));
      await refreshList();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to duplicate diagram."
      );
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteVisualization(id);
      if (activeViz?.id === id) {
        setActiveViz(null);
        setRevisions([]);
        setShowGenerator(true);
      }
      await refreshList();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to delete diagram."
      );
    }
  };

  const handleExport = async (format: DiagramExportFormat) => {
    if (!activeViz) return;
    setError(null);
    try {
      const { blob, filename } = await exportVisualizationFile(
        activeViz.id,
        format
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Diagram export failed."
      );
    }
  };

  const handleSaveDefaultPrefs = async () => {
    try {
      const updated = await updateVisualPreferences({
        default_diagram_type: diagramType,
        default_complexity: complexity,
        default_detail_level: detailLevel,
        preferred_language: language,
      });
      setPrefs(updated);
    } catch {
      // Optional preference save
    }
  };

  const pagesCovered = activeViz?.generation_metadata?.pages_covered as
    | number[]
    | undefined;
  const sourceDocFilename = activeViz?.generation_metadata
    ?.source_document_filename as string | undefined;
  const showSavedPanel = isVisible("saved_visuals") && showSavedDrawer;
  const showGeneratorPanel = isVisible("source_generator") && showGenerator;

  return (
    <div
      className={
        layoutMode === "spacious"
          ? "space-y-8"
          : layoutMode === "compact"
          ? "space-y-4"
          : "space-y-6"
      }
    >
      <WorkspaceHeader
        title="BLOOM VISUAL"
        description="Upload a PDF, pick a Reader document, or paste notes to build editable mind maps, flowcharts, and visual summaries."
        actions={
          <>
            {isVisible("saved_visuals") && (
              <button
                type="button"
                onClick={() => setShowSavedDrawer((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-bloom-border bg-bloom-paper hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
              >
                <FolderOpen className="w-4 h-4" aria-hidden="true" />
                <span>{showSavedDrawer ? "Hide Saved List" : "Saved Visuals"}</span>
              </button>
            )}
            {isVisible("source_generator") && (
              <button
                type="button"
                onClick={() => setShowGenerator((p) => !p)}
                className="px-4 py-2 rounded-xl border border-bloom-border bg-bloom-sky hover:opacity-90 text-xs font-semibold text-bloom-ink"
              >
                {showGenerator ? "Hide generator" : "Generate new diagram"}
              </button>
            )}
          </>
        }
      />

      {/* Honest AI Configuration Diagnostic Banner */}
      {aiStatus && !aiStatus.ai_configured && (
        <div
          role="status"
          className="rounded-2xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 space-y-1.5"
        >
          <p className="font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            AI Provider Setup Required for Diagram Generation
          </p>
          <p className="text-xs">{aiStatus.setup_message}</p>
          <p className="text-xs">
            <strong>Supported providers:</strong>{" "}
            {aiStatus.supported_providers.join(", ")} ·{" "}
            <strong>Missing environment variables:</strong>{" "}
            {aiStatus.missing_variables.join(", ") || "Check AI_PROVIDER value"}. You can still upload and extract PDFs or edit saved diagrams right now.
          </p>
        </div>
      )}

      {sourceContext && (
        <StateNotice
          variant="info"
          message={`Source linked from ${sourceContext.source_type.replace("_", " ")}${sourceContext.title ? ` — ${sourceContext.title}` : ""}`}
        />
      )}

      {error && <StateNotice variant="error" message={error} />}

      {pipelineStage !== "idle" && (
        <div
          role="status"
          className="rounded-xl border border-bloom-teal bg-bloom-teal-soft px-4 py-2.5 text-xs font-semibold text-bloom-teal-dark flex items-center gap-2"
        >
          {pipelineStage === "completed" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          )}
          <span>{STAGE_LABELS[pipelineStage]}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {showSavedPanel && (
          <div className="lg:col-span-4 space-y-5">
            <VisualDashboard
              visualizations={visualizations}
              selectedId={activeViz?.id ?? null}
              searchQuery={searchQuery}
              diagramTypeFilter={typeFilter}
              isLoading={isLoadingList}
              onSearchChange={setSearchQuery}
              onFilterChange={setTypeFilter}
              onCreateNew={() => {
                setShowGenerator(true);
                setActiveViz(null);
              }}
              onOpen={(id) => void openVisualization(id)}
              onDuplicate={(id) => void handleDuplicate(id)}
              onDelete={(id) => void handleDelete(id)}
            />
          </div>
        )}

        <div className={`${showSavedPanel ? "lg:col-span-8" : "lg:col-span-12"} space-y-6`}>
          {showGeneratorPanel && (
            <section
              aria-labelledby="visual-gen-heading"
              className="bg-bloom-paper border border-bloom-border rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
            >
              <h2
                id="visual-gen-heading"
                className="text-lg font-bold text-bloom-ink"
              >
                Generate Visual Learning Diagram
              </h2>

              <VisualDocumentSourcePanel
                sourceTab={sourceTab}
                onSourceTabChange={setSourceTab}
                existingDocs={existingDocs}
                isLoadingDocs={isLoadingDocs}
                selectedDoc={selectedDoc}
                onSelectDocument={setSelectedDoc}
                onRefreshDocuments={refreshReaderDocuments}
                sourceText={sourceText}
                onSourceTextChange={setSourceText}
                onStageChange={(st) => setPipelineStage(st)}
                onError={setError}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="visual-title"
                    className="block text-xs font-medium text-bloom-ink mb-1"
                  >
                    Optional diagram title
                  </label>
                  <input
                    id="visual-title"
                    type="text"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="e.g. Unit 1 Mind Map"
                    className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="visual-diagram-type"
                    className="block text-xs font-medium text-bloom-ink mb-1"
                  >
                    Diagram format
                  </label>
                  <select
                    id="visual-diagram-type"
                    value={diagramType}
                    onChange={(e) =>
                      setDiagramType(e.target.value as DiagramType)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm"
                  >
                    <option value="mind_map">Mind map</option>
                    <option value="concept_map">Concept map</option>
                    <option value="flowchart">Flowchart</option>
                    <option value="visual_summary">Visual summary</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="visual-complexity"
                    className="block text-xs font-medium text-bloom-ink mb-1"
                  >
                    Complexity
                  </label>
                  <select
                    id="visual-complexity"
                    value={complexity}
                    onChange={(e) =>
                      setComplexity(e.target.value as DiagramComplexity)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm"
                  >
                    <option value="simple">Simple</option>
                    <option value="standard">Balanced</option>
                    <option value="detailed">Detailed</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="visual-audience"
                    className="block text-xs font-medium text-bloom-ink mb-1"
                  >
                    Audience
                  </label>
                  <select
                    id="visual-audience"
                    value={audience}
                    onChange={(e) =>
                      setAudience(e.target.value as VisualAudience)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="student">Student</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="visual-detail"
                    className="block text-xs font-medium text-bloom-ink mb-1"
                  >
                    Detail level
                  </label>
                  <select
                    id="visual-detail"
                    value={detailLevel}
                    onChange={(e) =>
                      setDetailLevel(e.target.value as DiagramDetailLevel)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm"
                  >
                    <option value="concise">Concise</option>
                    <option value="balanced">Balanced</option>
                    <option value="comprehensive">Comprehensive</option>
                  </select>
                </div>

                {sourceTab !== "paste_text" && (
                  <>
                    <div>
                      <label
                        htmlFor="visual-page-start"
                        className="block text-xs font-medium text-bloom-ink mb-1"
                      >
                        From page (optional)
                      </label>
                      <input
                        id="visual-page-start"
                        type="number"
                        min={1}
                        value={pageStart}
                        onChange={(e) => setPageStart(e.target.value)}
                        placeholder="1"
                        className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="visual-page-end"
                        className="block text-xs font-medium text-bloom-ink mb-1"
                      >
                        To page (optional)
                      </label>
                      <input
                        id="visual-page-end"
                        type="number"
                        min={1}
                        value={pageEnd}
                        onChange={(e) => setPageEnd(e.target.value)}
                        placeholder="All"
                        className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-medium text-bloom-ink">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeDefinitions}
                    onChange={(e) => setIncludeDefinitions(e.target.checked)}
                  />
                  Include key definitions
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeExamples}
                    onChange={(e) => setIncludeExamples(e.target.checked)}
                  />
                  Include examples
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeFormulas}
                    onChange={(e) => setIncludeFormulas(e.target.checked)}
                  />
                  Include important formulas
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeRelationships}
                    onChange={(e) => setIncludeRelationships(e.target.checked)}
                  />
                  Include concept relationships
                </label>
              </div>

              <div>
                <label
                  htmlFor="visual-instructions"
                  className="block text-xs font-medium text-bloom-ink mb-1"
                >
                  Optional focus instructions
                </label>
                <input
                  id="visual-instructions"
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="e.g. Create a mind map explaining all the major concepts in Unit 1."
                  className="w-full px-3 py-2 rounded-xl border border-bloom-border bg-white text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveDefaultPrefs()}
                  className="px-3 py-2 rounded-xl border border-bloom-border bg-white hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
                >
                  Save as default preferences
                </button>

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void handleGenerate()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-bloom-teal hover:bg-bloom-teal-dark text-white text-sm font-semibold disabled:opacity-60"
                >
                  {isGenerating ? (
                    <>
                      <Loader2
                        className="w-4 h-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Generating diagram...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>Generate diagram</span>
                    </>
                  )}
                </button>
              </div>
            </section>
          )}

          {activeViz && (
            <div className="space-y-3">
              {(sourceDocFilename || (pagesCovered && pagesCovered.length > 0)) && (
                <div className="rounded-xl border border-bloom-border bg-bloom-sand/50 px-4 py-2 text-xs text-bloom-ink">
                  {sourceDocFilename && (
                    <span>
                      <strong>Document:</strong> {sourceDocFilename}{" "}
                    </span>
                  )}
                  {pagesCovered && pagesCovered.length > 0 && (
                    <span>
                      · <strong>Pages covered:</strong>{" "}
                      {pagesCovered[0]}–{pagesCovered[pagesCovered.length - 1]} ({pagesCovered.length} page(s))
                    </span>
                  )}
                </div>
              )}

              <VisualEditorCanvas
                visualization={activeViz}
                revisions={revisions}
                isSaving={isSaving}
                onSave={handleSave}
                onExport={handleExport}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
