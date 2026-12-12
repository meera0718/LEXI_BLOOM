import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import {
  archiveNote,
  createAnnotation,
  createFolder,
  createNote,
  createTag,
  deleteAnnotation,
  deleteFolder,
  deleteNote,
  deleteTag,
  duplicateNote,
  exportNoteFile,
  favouriteNote,
  generateStudyNote,
  getNote,
  getNotePreferences,
  listFolders,
  listNotes,
  listTags,
  pinNote,
  saveNote,
  updateAnnotation,
  updateNotePreferences,
} from "@bloom-notes/api/notesApi";
import type {
  Note,
  NoteFolder,
  NotePreferences,
  NoteSummary,
  NotesTransfer,
  NoteTag,
  NoteTemplateType,
} from "@bloom-notes/api/notesTypes";
import { NotesAnnotationPanel } from "@bloom-notes/components/NotesAnnotationPanel";
import { NotesDashboard } from "@bloom-notes/components/NotesDashboard";
import { type AutosaveState, NotesEditor } from "@bloom-notes/components/NotesEditor";
import { NotesExportAndSourcePanel } from "@bloom-notes/components/NotesExportAndSourcePanel";
import {
  NotesGenerator,
  type NotesReaderDocOption,
  type NotesSimplifyOption,
} from "@bloom-notes/components/NotesGenerator";
import { NotesSidebar } from "@bloom-notes/components/NotesSidebar";
import { NOTE_TEMPLATES } from "@bloom-notes/templates/noteTemplates";
import { StateNotice, WorkspaceHeader } from "@frontend/components/ui/WorkspacePrimitives";
import { useDashboardLayout } from "@frontend/contexts/AppearanceContext";
import { ApiError, apiFetch } from "@frontend/api/client";

type NotesTab = "dashboard" | "editor" | "generate";

const DEFAULT_PREFS: NotePreferences = {
  id: "default",
  user_id: "",
  font_family: "Atkinson Hyperlegible",
  font_size: 18,
  line_spacing: 1.7,
  letter_spacing: 0.03,
  paragraph_spacing: 1.0,
  reading_width: 72,
  theme: "warm_cream",
  focus_mode: false,
  updated_at: "",
};

export const NotesWorkspacePage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const deepLinkedNoteId = searchParams.get("noteId");
  const transfer = (location.state as { notesTransfer?: NotesTransfer } | null)
    ?.notesTransfer;

  const { layoutMode, isVisible } = useDashboardLayout("notes");
  const [showSidebarDrawer, setShowSidebarDrawer] = useState(true);
  const [tab, setTab] = useState<NotesTab>(
    transfer?.open_note_id ? "editor" : transfer ? "generate" : "dashboard"
  );
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [folders, setFolders] = useState<NoteFolder[]>([]);
  const [tags, setTags] = useState<NoteTag[]>([]);
  const [preferences, setPreferences] = useState<NotePreferences>(DEFAULT_PREFS);
  const [readerDocs, setReaderDocs] = useState<NotesReaderDocOption[]>([]);
  const [simplifyResults, setSimplifyResults] = useState<NotesSimplifyOption[]>([]);

  const [search, setSearch] = useState("");
  const [folderFilter, setFolderFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [favouriteOnly, setFavouriteOnly] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<"updated_at" | "created_at" | "title">(
    "updated_at"
  );

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saveState, setSaveState] = useState<AutosaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingAnnotatedText, setPendingAnnotatedText] = useState("");
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadWorkspace = async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [notesRes, foldersRes, tagsRes, prefsRes] = await Promise.all([
        listNotes({
          folderId: folderFilter || undefined,
          tagId: tagFilter || undefined,
          sourceType: sourceFilter || undefined,
          pinnedOnly: pinnedOnly || undefined,
          favouriteOnly: favouriteOnly || undefined,
          archived: showArchived,
          search: search || undefined,
          sortBy,
        }),
        listFolders(),
        listTags(),
        getNotePreferences(),
      ]);
      setNotes(notesRes.items);
      setFolders(foldersRes.items);
      setTags(tagsRes.items);
      setPreferences(prefsRes);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : "Could not load BLOOM NOTES workspace."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadWorkspace();
  }, [
    search,
    folderFilter,
    tagFilter,
    sourceFilter,
    pinnedOnly,
    favouriteOnly,
    showArchived,
    sortBy,
  ]);

  useEffect(() => {
    const targetId = transfer?.open_note_id || deepLinkedNoteId;
    if (targetId) {
      void (async () => {
        try {
          const loaded = await getNote(targetId);
          setActiveNote(loaded);
          setTab("editor");
        } catch (err) {
          if (err instanceof ApiError) setErrorBanner(err.message);
        }
      })();
    }
  }, [transfer?.open_note_id, deepLinkedNoteId]);

  useEffect(() => {
    let active = true;
    const loadSources = async () => {
      try {
        const [dRes, sRes] = await Promise.all([
          apiFetch<{ items: NotesReaderDocOption[] }>("/reader/documents?page_size=25"),
          apiFetch<{ items: NotesSimplifyOption[] }>("/simplify/history?page_size=25"),
        ]);
        if (!active) return;
        setReaderDocs(dRes.items || []);
        setSimplifyResults(sRes.items || []);
      } catch {
        // Optional helper sources
      }
    };
    void loadSources();
    return () => {
      active = false;
    };
  }, []);

  const handleOpenNote = async (noteId: string) => {
    setErrorBanner(null);
    try {
      const loaded = await getNote(noteId);
      setActiveNote(loaded);
      setSaveState("saved");
      setSaveError(null);
      setTab("editor");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Could not open note.");
    }
  };

  const handleCreateNote = async (title: string, template: NoteTemplateType) => {
    setErrorBanner(null);
    const tpl = NOTE_TEMPLATES.find((t) => t.id === template);
    try {
      const created = await createNote({
        title,
        content: tpl?.initialHtml ?? "<p></p>",
        template_type: template,
        folder_id: folderFilter || null,
        tag_ids: tagFilter ? [tagFilter] : [],
      });
      setActiveNote(created);
      setSaveState("saved");
      setTab("editor");
      void loadWorkspace();
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Could not create note.");
    }
  };

  const handleSaveNote = async (
    noteId: string,
    patch: {
      title: string;
      content: string;
      template_type: NoteTemplateType;
      folder_id?: string | null;
      clear_folder?: boolean;
      tag_ids?: string[];
      expected_version?: number;
    }
  ) => {
    setSaveState("saving");
    setSaveError(null);
    try {
      const updated = await saveNote(noteId, patch);
      setActiveNote(updated);
      setSaveState("saved");
      void loadWorkspace();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setSaveState("conflict");
        setSaveError(err.message);
      } else {
        setSaveState("error");
        setSaveError(err instanceof ApiError ? err.message : "Failed to save note.");
      }
    }
  };

  const docSource = activeNote?.sources.find(
    (s) => s.source_type === "reader_document" || s.source_type === "reader_page"
  );

  const showLibraryColumn = showSidebarDrawer && isVisible("notes_library");
  const showAssistColumn = isVisible("notes_assist");

  return (
    <section
      aria-labelledby="bloom-notes-heading"
      className={
        layoutMode === "spacious"
          ? "space-y-8"
          : layoutMode === "compact"
          ? "space-y-4"
          : "space-y-6"
      }
    >
      <WorkspaceHeader
        title="BLOOM NOTES"
        description="Dyslexia-friendly rich study notes, structured templates, annotations, dictation, and AI synthesis."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Notes views">
              {(
                [
                  { id: "dashboard", label: "All Notes" },
                  { id: "editor", label: "Editor", disabled: !activeNote },
                  { id: "generate", label: "AI Note Generator" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  disabled={"disabled" in item && item.disabled}
                  onClick={() => setTab(item.id)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold border disabled:opacity-45 ${
                    tab === item.id
                      ? "bg-bloom-teal text-white border-bloom-teal-dark"
                      : "bg-bloom-paper text-bloom-ink border-bloom-border hover:bg-bloom-sand"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {isVisible("notes_library") && (
              <button
                type="button"
                onClick={() => setShowSidebarDrawer((v) => !v)}
                className="px-3.5 py-2 rounded-xl border border-bloom-border bg-bloom-paper hover:bg-bloom-sand text-xs font-semibold text-bloom-ink"
              >
                {showSidebarDrawer ? "Focus Editor" : "Show Folders & Tags"}
              </button>
            )}
          </div>
        }
      />

      {errorBanner && <StateNotice variant="error" message={errorBanner} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {showLibraryColumn && (
          <div className="lg:col-span-3">
            <NotesSidebar
              folders={folders}
              tags={tags}
              activeFolderId={folderFilter}
              activeTagId={tagFilter}
              preferences={preferences}
              onSelectFolder={setFolderFilter}
              onSelectTag={setTagFilter}
              onCreateFolder={async (name) => {
                await createFolder({ name });
                void loadWorkspace();
              }}
              onDeleteFolder={async (id) => {
                await deleteFolder(id);
                if (folderFilter === id) setFolderFilter("");
                void loadWorkspace();
              }}
              onCreateTag={async (name) => {
                await createTag(name);
                void loadWorkspace();
              }}
              onDeleteTag={async (id) => {
                await deleteTag(id);
                if (tagFilter === id) setTagFilter("");
                void loadWorkspace();
              }}
              onUpdatePreferences={(patch) => {
                void (async () => {
                  const updated = await updateNotePreferences(patch);
                  setPreferences(updated);
                })();
              }}
            />
          </div>
        )}

        <div className={`${showLibraryColumn ? "lg:col-span-9" : "lg:col-span-12"} space-y-6`}>
          {tab === "dashboard" && (
            <NotesDashboard
              notes={notes}
              folders={folders}
              tags={tags}
              search={search}
              folderFilter={folderFilter}
              tagFilter={tagFilter}
              sourceFilter={sourceFilter}
              pinnedOnly={pinnedOnly}
              favouriteOnly={favouriteOnly}
              showArchived={showArchived}
              sortBy={sortBy}
              loading={loading}
              onSearchChange={setSearch}
              onFolderFilterChange={setFolderFilter}
              onTagFilterChange={setTagFilter}
              onSourceFilterChange={setSourceFilter}
              onPinnedOnlyChange={setPinnedOnly}
              onFavouriteOnlyChange={setFavouriteOnly}
              onShowArchivedChange={setShowArchived}
              onSortByChange={setSortBy}
              onCreateNote={handleCreateNote}
              onOpenNote={(id) => void handleOpenNote(id)}
              onPinNote={async (id) => {
                await pinNote(id);
                void loadWorkspace();
              }}
              onFavouriteNote={async (id) => {
                await favouriteNote(id);
                void loadWorkspace();
              }}
              onDuplicateNote={async (id) => {
                const copy = await duplicateNote(id);
                setActiveNote(copy);
                setTab("editor");
                void loadWorkspace();
              }}
              onArchiveNote={async (id) => {
                await archiveNote(id);
                void loadWorkspace();
              }}
              onDeleteNote={async (id) => {
                await deleteNote(id);
                if (activeNote?.id === id) setActiveNote(null);
                void loadWorkspace();
              }}
            />
          )}

          {tab === "generate" && (
            <NotesGenerator
              folders={folders}
              readerDocs={readerDocs}
              simplifyResults={simplifyResults}
              existingNotes={notes}
              initialSourceType={transfer?.source_type ?? "text"}
              initialSourceId={transfer?.source_id ?? ""}
              initialPageNumber={transfer?.source_page_number ?? undefined}
              initialTitle={transfer?.title ?? ""}
              initialText={transfer?.source_text ?? ""}
              generating={generating}
              onGenerate={async (payload) => {
                setGenerating(true);
                setErrorBanner(null);
                try {
                  const res = await generateStudyNote(payload);
                  if (res.note) {
                    setActiveNote(res.note);
                    setSaveState("saved");
                    setTab("editor");
                    void loadWorkspace();
                  }
                } catch (err) {
                  setErrorBanner(
                    err instanceof ApiError ? err.message : "Failed to generate study notes."
                  );
                } finally {
                  setGenerating(false);
                }
              }}
            />
          )}

          {tab === "editor" && activeNote && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className={showAssistColumn ? "xl:col-span-8" : "xl:col-span-12"}>
                <NotesEditor
                  note={activeNote}
                  folders={folders}
                  allTags={tags}
                  preferences={preferences}
                  saveState={saveState}
                  saveError={saveError}
                  onSaveNote={handleSaveNote}
                  onRefreshConflict={handleOpenNote}
                  onAnnotateSelection={(txt) => setPendingAnnotatedText(txt)}
                  onSimplifySelection={(text) =>
                    navigate("/simplify", {
                      state: {
                        readerTransfer: {
                          document_id: docSource?.source_id || activeNote.id,
                          document_name: activeNote.title,
                          page_number: docSource?.source_page_number || 1,
                          source_text: text,
                        },
                      },
                    })
                  }
                  onQuizSelection={(text, title) =>
                    navigate("/quiz", {
                      state: {
                        quizTransfer: {
                          source_type: "text",
                          title: `Quiz: ${title}`,
                          source_text: text,
                        },
                      },
                    })
                  }
                  onVisualizeSelection={(text, title) =>
                    navigate("/visual", {
                      state: {
                        visualTransfer: {
                          source_type: "text",
                          title: `${title} Map`,
                          source_text: text,
                          suggested_diagram_type: "mind_map",
                        },
                      },
                    })
                  }
                  onExploreWord={(word, ctx) =>
                    navigate("/words", {
                      state: {
                        wordsTransfer: {
                          word,
                          context_sentence: ctx,
                          source_type: "manual",
                        },
                      },
                    })
                  }
                  onSendToLens={(n) =>
                    navigate("/lens", {
                      state: {
                        lensTransfer: {
                          source_type: "note",
                          source_id: n.id,
                          title: n.title,
                        },
                      },
                    })
                  }
                />
              </div>

              {showAssistColumn && (
                <div className="xl:col-span-4 space-y-4">
                  <NotesAnnotationPanel
                    annotations={activeNote.annotations}
                    pendingSelectedText={pendingAnnotatedText}
                    defaultSourceDocumentId={docSource?.source_id ?? null}
                    defaultSourcePageNumber={docSource?.source_page_number ?? null}
                    onCreate={async (payload) => {
                      await createAnnotation(activeNote.id, payload);
                      setPendingAnnotatedText("");
                      await handleOpenNote(activeNote.id);
                    }}
                    onUpdate={async (annId, payload) => {
                      await updateAnnotation(activeNote.id, annId, payload);
                      await handleOpenNote(activeNote.id);
                    }}
                    onDelete={async (annId) => {
                      await deleteAnnotation(activeNote.id, annId);
                      await handleOpenNote(activeNote.id);
                    }}
                    onOpenReaderSource={(docId, page) => {
                      navigate(`/reader?docId=${docId}${page ? `&page=${page}` : ""}`);
                    }}
                  />

                  <NotesExportAndSourcePanel
                    sources={activeNote.sources}
                    onExport={async (fmt) => {
                      const { blob, filename } = await exportNoteFile(activeNote.id, fmt);
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement("a");
                      link.href = url;
                      link.download = filename;
                      document.body.appendChild(link);
                      link.click();
                      link.remove();
                      URL.revokeObjectURL(url);
                    }}
                    onOpenReaderSource={(docId, page) => {
                      navigate(`/reader?docId=${docId}${page ? `&page=${page}` : ""}`);
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
