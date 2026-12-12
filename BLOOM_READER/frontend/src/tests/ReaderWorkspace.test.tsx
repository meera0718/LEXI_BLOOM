import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReaderWorkspacePage } from "@bloom-reader/pages/ReaderWorkspacePage";

const BASE_PREFS = {
  id: "pref-1",
  user_id: "user-1",
  preferred_font_family: "Atkinson Hyperlegible",
  font_size: 18,
  font_weight: 400,
  line_spacing: 1.6,
  letter_spacing: 0.04,
  word_spacing: 0.12,
  text_alignment: "left",
  paragraph_width: 70,
  text_color: "#1F2937",
  background_color: "#FDF8EE",
  reading_ruler_enabled: false,
  reading_focus_mode: "none",
  keyword_highlighting_enabled: false,
  updated_at: "2026-12-11T00:00:00Z",
};

describe("BLOOM READER Frontend Workspace", () => {
  beforeEach(() => {
    window.localStorage.setItem("lexi_bloom_access_token", "test-token");
    vi.restoreAllMocks();
  });

  it("loads documents, opens content, navigates pages, updates preferences, and hands off passage to Simplify", async () => {
    let docsList = [
      {
        id: "doc-1",
        original_filename: "biology_notes.pdf",
        original_format: "pdf",
        mime_type: "application/pdf",
        file_size: 2048,
        checksum: "abc",
        storage_provider: "local_private",
        processing_status: "completed",
        extraction_status: "completed",
        page_count: 2,
        language: "eng",
        warnings: null,
        processing_metadata: null,
        created_at: "2026-12-11T00:00:00Z",
        updated_at: "2026-12-11T00:00:00Z",
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/reader/documents?") || (url.endsWith("/reader/documents") && (!init?.method || init.method === "GET"))) {
        return new Response(
          JSON.stringify({
            items: docsList,
            pagination: { page: 1, page_size: 50, total_items: docsList.length, total_pages: 1 },
          }),
          { status: 200 }
        );
      }
      if (url.includes("/reader/documents/doc-1/content")) {
        return new Response(
          JSON.stringify({
            document_id: "doc-1",
            original_filename: "biology_notes.pdf",
            original_format: "pdf",
            processing_status: "completed",
            extraction_status: "completed",
            page_count: 2,
            language: "eng",
            warnings: [],
            extracted_text: "Page 1 text\n\nPage 2 text",
            pages: [
              {
                id: "p1",
                document_id: "doc-1",
                page_number: 1,
                section_id: "page-1",
                extracted_text: "Photosynthesis uses sunlight inside plant chloroplasts.",
                extraction_method: "native_text",
                ocr_used: false,
                ocr_engine: null,
                ocr_language: null,
                ocr_confidence: null,
                processing_status: "completed",
                page_metadata: null,
                created_at: "2026-12-11T00:00:00Z",
              },
              {
                id: "p2",
                document_id: "doc-1",
                page_number: 2,
                section_id: "page-2",
                extracted_text: "Mitochondria generate cellular ATP energy.",
                extraction_method: "ocr",
                ocr_used: true,
                ocr_engine: "tesseract",
                ocr_language: "eng",
                ocr_confidence: 92.4,
                processing_status: "completed",
                page_metadata: null,
                created_at: "2026-12-11T00:00:00Z",
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/reader/preferences") && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify(BASE_PREFS), { status: 200 });
      }
      if (url.endsWith("/reader/preferences") && init?.method === "PUT") {
        const body = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ ...BASE_PREFS, ...body }), { status: 200 });
      }
      if (url.endsWith("/reader/documents/doc-1") && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body));
        docsList = docsList.map((d) =>
          d.id === "doc-1" ? { ...d, original_filename: `${body.filename}.pdf` } : d
        );
        return new Response(JSON.stringify(docsList[0]), { status: 200 });
      }
      if (url.endsWith("/reader/documents/doc-1") && init?.method === "DELETE") {
        docsList = [];
        return new Response(JSON.stringify({ document_id: "doc-1", deleted: true }), { status: 200 });
      }
      if (url.includes("/simplify/requests") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            result: {
              id: "simp-inline-1",
              simplified_text: "Mitochondria make cell energy.",
            },
          }),
          { status: 201 }
        );
      }
      if (url.includes("/words/explore") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            id: "w-1",
            word: "chloroplasts",
            part_of_speech: "noun",
            simple_definition: "Green parts in plant cells that capture sunlight.",
            detailed_definition: "Organelles conducting photosynthesis.",
            context_meaning: "Where plants convert sunlight.",
            is_saved: false,
            syllable_breakdown: { syllables: ["chlo", "ro", "plasts"], stressed_syllable: "chlo" },
          }),
          { status: 201 }
        );
      }
      if (url.includes("/notes/") && init?.method === "POST") {
        return new Response(
          JSON.stringify({ id: "note-1", title: "biology_notes.pdf (p.2)" }),
          { status: 201 }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter initialEntries={["/reader"]}>
        <Routes>
          <Route path="/reader" element={<ReaderWorkspacePage />} />
          <Route
            path="/simplify"
            element={<div data-testid="simplify-handoff-route">Simplify Route</div>}
          />
        </Routes>
      </MemoryRouter>
    );

    const user = userEvent.setup();

    await waitFor(() => {
      expect(screen.getAllByText("biology_notes.pdf").length).toBeGreaterThan(0);
    });

    await user.click(screen.getByRole("button", { name: /^open$/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/photosynthesis uses sunlight/i)
      ).toBeInTheDocument();
    });

    // Navigate to Page 2
    await user.click(screen.getByRole("button", { name: /next/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/mitochondria generate cellular atp energy/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/page 2 of 2/i)).toBeInTheDocument();

    // Update reading preference inside collapsible Reading Settings drawer
    await user.click(screen.getByRole("button", { name: /reading settings/i }));
    await user.click(screen.getByLabelText(/reading ruler/i));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/reader/preferences"),
      expect.objectContaining({ method: "PUT" })
    );

    // Search within document jumps across pages
    await user.click(screen.getByRole("button", { name: /search within document/i }));
    await user.type(screen.getByLabelText(/search text inside document/i), "Photosynthesis");
    expect(await screen.findByText(/1 of 1/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /next search match/i }));
    await waitFor(() => {
      expect(screen.getByText(/page 1 of 2/i)).toBeInTheDocument();
    });

    // Focus Mode hides clutter and provides explicit Exit Focus Mode
    await user.click(screen.getByRole("button", { name: /^focus mode$/i }));
    expect(await screen.findByRole("button", { name: /exit focus mode/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /exit focus mode/i }));

    // Send paragraph to BLOOM SIMPLIFY
    await user.click(screen.getByRole("button", { name: /simplify paragraph/i }));
    await waitFor(() => {
      expect(screen.getByTestId("simplify-handoff-route")).toBeInTheDocument();
    });
  }, 20000);

  it("displays backend upload validation errors honestly", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/reader/documents") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            error_code: "UNSUPPORTED_DOCUMENT_FORMAT",
            message: "The uploaded document format is not supported.",
          }),
          { status: 415 }
        );
      }
      if (url.includes("/reader/documents")) {
        return new Response(
          JSON.stringify({
            items: [],
            pagination: { page: 1, page_size: 50, total_items: 0, total_pages: 0 },
          }),
          { status: 200 }
        );
      }
      if (url.includes("/reader/preferences")) {
        return new Response(JSON.stringify(BASE_PREFS), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter initialEntries={["/reader"]}>
        <ReaderWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup({ applyAccept: false });
    await user.click(screen.getByRole("button", { name: /upload document/i }));
    const fileInput = screen.getByLabelText(/choose document file to upload/i);
    const badFile = new File(["binary"], "malware.exe", { type: "application/octet-stream" });
    await user.upload(fileInput, badFile);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /the uploaded document format is not supported/i
      );
    });
  });
});
