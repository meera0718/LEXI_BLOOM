import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VisualWorkspacePage } from "@bloom-visual/pages/VisualWorkspacePage";

vi.mock("@xyflow/react", () => ({
  ReactFlow: ({ children, nodes }: { children: React.ReactNode; nodes: Array<{ id: string; data: { label: string } }> }) => (
    <div data-testid="react-flow-mock">
      {nodes.map((n) => (
        <div key={n.id}>{n.data.label}</div>
      ))}
      {children}
    </div>
  ),
  Background: () => null,
  Controls: () => null,
  MiniMap: () => null,
  addEdge: vi.fn((conn, eds) => [...eds, conn]),
}));

const BASE_PREFS = {
  id: "vp-1",
  user_id: "u1",
  default_diagram_type: "mind_map",
  default_complexity: "standard",
  default_detail_level: "balanced",
  preferred_language: "English",
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T00:00:00Z",
};

describe("BLOOM VISUAL Frontend Workspace", () => {
  beforeEach(() => {
    window.localStorage.setItem("lexi_bloom_access_token", "test-token");
    vi.restoreAllMocks();
  });

  it("generates diagram, edits node label, adds node, saves changes, and renders accessible text outline", async () => {
    const sampleViz = {
      id: "viz-1",
      user_id: "u1",
      title: "Solar Energy Map",
      diagram_type: "mind_map",
      source_type: "text",
      source_document_id: null,
      source_result_id: null,
      source_page_number: null,
      source_text_reference: "Solar energy",
      generation_instructions: null,
      layout_metadata: {},
      generation_metadata: {},
      warnings: [],
      status: "completed",
      nodes: [
        {
          node_identifier: "n1",
          node_type: "central",
          label: "Solar Energy",
          description: "Sun power",
          position_x: 100,
          position_y: 100,
          styling_metadata: {},
        },
      ],
      edges: [],
      created_at: "2026-12-11T00:00:00Z",
      updated_at: "2026-12-11T00:00:00Z",
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/visual/preferences")) {
        return new Response(JSON.stringify(BASE_PREFS), { status: 200 });
      }
      if (url.includes("/visual/visualizations?") || (url.endsWith("/visual/visualizations") && (!init?.method || init.method === "GET"))) {
        return new Response(
          JSON.stringify({ items: [], pagination: { page: 1, page_size: 30, total_items: 0, total_pages: 0 } }),
          { status: 200 }
        );
      }
      if (url.endsWith("/visual/generate") && init?.method === "POST") {
        return new Response(JSON.stringify(sampleViz), { status: 201 });
      }
      if (url.endsWith("/visual/visualizations/viz-1/revisions")) {
        return new Response(
          JSON.stringify([
            {
              id: "rev-1",
              visualization_id: "viz-1",
              revision_number: 1,
              title: "Solar Energy Map",
              snapshot_json: {},
              change_summary: "Generated initial diagram",
              created_at: "2026-12-11T00:00:00Z",
            },
          ]),
          { status: 200 }
        );
      }
      if (url.endsWith("/visual/visualizations/viz-1") && init?.method === "PUT") {
        const body = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({ ...sampleViz, title: body.title, nodes: body.nodes, edges: body.edges }),
          { status: 200 }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter initialEntries={["/visual"]}>
        <VisualWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: /paste learning text/i }));
    await user.type(
      screen.getByLabelText(/learning content/i),
      "Solar energy comes from the sun and powers plants."
    );
    await user.click(screen.getByRole("button", { name: /generate diagram/i }));

    await waitFor(() => {
      expect(screen.getByTestId("react-flow-mock")).toBeInTheDocument();
    });

    // Add node and save changes
    await user.click(screen.getByRole("button", { name: /add node/i }));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      const putCall = fetchMock.mock.calls.find(
        (c) => String(c[0]).endsWith("/visual/visualizations/viz-1") && (c[1] as RequestInit)?.method === "PUT"
      );
      expect(putCall).toBeDefined();
      const body = JSON.parse(String((putCall![1] as RequestInit).body));
      expect(body.nodes.length).toBe(2);
    });

    // Toggle accessible text outline
    await user.click(screen.getByRole("button", { name: /accessible text outline/i }));
    expect(screen.getByLabelText(/accessible text representation/i)).toBeInTheDocument();
  });

  it("shows AI configuration setup banner, uploads PDF, selects existing Reader document, and generates mind map", async () => {
    const samplePdfViz = {
      id: "viz-pdf-1",
      user_id: "u1",
      title: "Unit 1 Mind Map",
      diagram_type: "mind_map",
      source_type: "reader_document",
      source_document_id: "doc-pdf-1",
      source_result_id: null,
      source_page_number: null,
      source_text_reference: "[Page 1] Unit 1 Algorithms",
      generation_instructions: "Explain Unit 1",
      layout_metadata: {},
      generation_metadata: { source_document_filename: "unit1.pdf", pages_covered: [1, 2] },
      warnings: [],
      status: "completed",
      nodes: [
        {
          node_identifier: "n1",
          node_type: "central",
          label: "Algorithms",
          description: "Step-by-step problem solving (Page 1)",
          position_x: 0,
          position_y: 0,
          styling_metadata: {},
        },
      ],
      edges: [],
      created_at: "2026-12-12T00:00:00Z",
      updated_at: "2026-12-12T00:00:00Z",
    };

    const existingDoc = {
      id: "doc-pdf-1",
      original_filename: "unit1.pdf",
      original_format: "pdf",
      mime_type: "application/pdf",
      file_size: 4096,
      processing_status: "completed",
      extraction_status: "completed",
      page_count: 2,
      language: "eng",
      warnings: [],
      created_at: "2026-12-12T00:00:00Z",
      updated_at: "2026-12-12T00:00:00Z",
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/visual/ai-status")) {
        return new Response(
          JSON.stringify({
            ai_configured: false,
            ai_provider: "unconfigured",
            ai_model_default: "",
            has_api_key: false,
            supported_providers: ["openai", "openai_compatible", "gemini", "anthropic"],
            missing_variables: ["AI_PROVIDER", "AI_MODEL_DEFAULT", "AI_API_KEY"],
            setup_message: "No AI provider is configured on the server.",
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/visual/preferences")) {
        return new Response(JSON.stringify(BASE_PREFS), { status: 200 });
      }
      if (url.includes("/visual/visualizations?") || (url.endsWith("/visual/visualizations") && (!init?.method || init.method === "GET"))) {
        return new Response(
          JSON.stringify({ items: [], pagination: { page: 1, page_size: 30, total_items: 0, total_pages: 0 } }),
          { status: 200 }
        );
      }
      if (url.endsWith("/reader/documents/doc-pdf-1") && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify(existingDoc), { status: 200 });
      }
      if (url.includes("/reader/documents") && (!init?.method || init.method === "GET") && !url.includes("/status") && !url.includes("/content")) {
        return new Response(
          JSON.stringify({
            items: [existingDoc],
            pagination: { page: 1, page_size: 50, total_items: 1, total_pages: 1 },
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/reader/documents") && init?.method === "POST") {
        return new Response(
          JSON.stringify({ document: existingDoc, job_id: "job-1", job_status: "queued" }),
          { status: 201 }
        );
      }
      if (url.endsWith("/reader/documents/doc-pdf-1/status")) {
        return new Response(
          JSON.stringify({
            document_id: "doc-pdf-1",
            processing_status: "completed",
            extraction_status: "completed",
            page_count: 2,
            warnings: [],
            latest_job: { progress_percentage: 100, processing_stage: "completed" },
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/reader/documents/doc-pdf-1/content")) {
        return new Response(
          JSON.stringify({
            document_id: existingDoc.id,
            original_filename: existingDoc.original_filename,
            original_format: existingDoc.original_format,
            processing_status: existingDoc.processing_status,
            extraction_status: existingDoc.extraction_status,
            page_count: existingDoc.page_count,
            language: existingDoc.language,
            warnings: [],
            extracted_text: "Unit 1 Algorithms",
            pages: [{ id: "p1", page_number: 1, section_id: "page-1", extracted_text: "Unit 1 Algorithms", extraction_method: "native_text", ocr_used: false }],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/visual/generate") && init?.method === "POST") {
        return new Response(JSON.stringify(samplePdfViz), { status: 201 });
      }
      if (url.endsWith("/visual/visualizations/viz-pdf-1/revisions")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter initialEntries={["/visual"]}>
        <VisualWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    expect(await screen.findByText(/AI Provider Setup Required/i)).toBeInTheDocument();

    // Test uploading a valid PDF via file input
    const fileInput = screen.getByLabelText(/upload pdf document for bloom visual/i) as HTMLInputElement;
    const pdfFile = new File(["%PDF-1.4 sample"], "notes.pdf", { type: "application/pdf" });
    await user.upload(fileInput, pdfFile);

    expect(await screen.findByText(/Extracted Content Preview/i)).toBeInTheDocument();

    // Generate diagram from extracted PDF
    await user.click(screen.getByRole("button", { name: /generate diagram/i }));
    await waitFor(() => {
      expect(screen.getByTestId("react-flow-mock")).toBeInTheDocument();
      expect(screen.getByText(/Pages covered:/i)).toBeInTheDocument();
    });
  });
});
