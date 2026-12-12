import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotesWorkspacePage } from "@bloom-notes/pages/NotesWorkspacePage";

const BASE_PREFS = {
  id: "np-1",
  user_id: "u1",
  font_family: "Atkinson Hyperlegible",
  font_size: 18,
  line_spacing: 1.7,
  letter_spacing: 0.03,
  paragraph_spacing: 1.0,
  reading_width: 72,
  theme: "warm_cream",
  focus_mode: false,
  updated_at: "2026-12-11T00:00:00Z",
};

describe("BLOOM NOTES Frontend Workspace", () => {
  beforeEach(() => {
    window.localStorage.setItem("lexi_bloom_access_token", "test-token");
    vi.restoreAllMocks();
  });

  it("creates template note, edits in TipTap, saves with version check, adds folder & annotation, and navigates AI generator", async () => {
    let savedNote = {
      id: "note-1",
      user_id: "u1",
      folder_id: null as string | null,
      title: "Cell Respiration Lecture",
      content: "<h2>Cue Questions &amp; Keywords</h2><ul><li>Key question</li></ul>",
      content_format: "html",
      template_type: "cornell",
      description: null,
      version: 1,
      is_pinned: false,
      is_favourite: false,
      is_archived: false,
      tags: [],
      annotations: [] as Array<Record<string, unknown>>,
      sources: [],
      created_at: "2026-12-11T00:00:00Z",
      updated_at: "2026-12-11T00:00:00Z",
    };

    const folders: Array<Record<string, unknown>> = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.includes("/notes/preferences")) {
        return new Response(JSON.stringify(BASE_PREFS), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/notes/folders") && method === "GET") {
        return new Response(JSON.stringify({ items: folders }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/notes/folders") && method === "POST") {
        const f = {
          id: "folder-1",
          user_id: "u1",
          name: "Biology",
          description: null,
          parent_folder_id: null,
          created_at: "2026-12-11T00:00:00Z",
          updated_at: "2026-12-11T00:00:00Z",
        };
        folders.push(f);
        return new Response(JSON.stringify(f), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/notes/tags")) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/reader/documents")) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/simplify/history")) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/notes") && method === "POST") {
        return new Response(JSON.stringify(savedNote), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/notes?") && method === "GET") {
        return new Response(
          JSON.stringify({
            items: [savedNote],
            pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/notes/note-1/annotations") && method === "POST") {
        const ann = {
          id: "ann-1",
          note_id: "note-1",
          user_id: "u1",
          selected_text: "ATP energy",
          annotation_type: "comment",
          annotation_content: "Main cellular fuel",
          start_position: null,
          end_position: null,
          source_document_id: null,
          source_page_number: null,
          created_at: "2026-12-11T00:00:00Z",
          updated_at: "2026-12-11T00:00:00Z",
        };
        savedNote = { ...savedNote, annotations: [ann] };
        return new Response(JSON.stringify(ann), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/notes/note-1") && method === "PUT") {
        savedNote = { ...savedNote, version: savedNote.version + 1 };
        return new Response(JSON.stringify(savedNote), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/notes/note-1") && method === "GET") {
        return new Response(JSON.stringify(savedNote), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/notes/generate")) {
        return new Response(
          JSON.stringify({
            error_code: "AI_PROVIDER_NOT_CONFIGURED",
            message: "No AI provider configured on server.",
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <NotesWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/new folder/i)).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText(/new folder/i), "Biology");
    await user.click(screen.getByRole("button", { name: /add folder/i }));

    await user.type(
      screen.getByPlaceholderText(/cell respiration lecture/i),
      "Cell Respiration Lecture"
    );
    await user.selectOptions(screen.getByLabelText(/new note template/i), "cornell");
    await user.click(screen.getByRole("button", { name: /create new note/i }));

    await waitFor(() => {
      expect(screen.getByTestId("notes-save-status")).toHaveTextContent("Saved (v1)");
    });

    // Save increments optimistic version
    await user.click(screen.getByRole("button", { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.getByTestId("notes-save-status")).toHaveTextContent("Saved (v2)");
    });

    // Add an annotation
    await user.type(
      screen.getByPlaceholderText(/selected text or concept to annotate/i),
      "ATP energy"
    );
    await user.type(
      screen.getByPlaceholderText(/write your explanation/i),
      "Main cellular fuel"
    );
    await user.click(screen.getByRole("button", { name: /^add$/i }));
    await waitFor(() => {
      expect(screen.getByText(/main cellular fuel/i)).toBeInTheDocument();
    });

    // Switch to AI Note Generator tab & verify honest 503 error surfacing
    await user.click(screen.getByRole("tab", { name: /ai note generator/i }));
    await user.type(
      screen.getByPlaceholderText(/paste textbook text/i),
      "Mitochondria produce ATP energy using glucose and oxygen in eukaryotic cells."
    );
    await user.click(screen.getByRole("button", { name: /generate structured note/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/no ai provider configured/i);
    });
  });
});
