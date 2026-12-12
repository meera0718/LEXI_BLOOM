import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SimplifyWorkspacePage } from "@bloom-simplify/pages/SimplifyWorkspacePage";

const BASE_PREFS = {
  id: "sp-1",
  user_id: "user-1",
  default_simplification_mode: "simple",
  preserve_technical_terms: true,
  include_vocabulary_support: true,
  include_concept_explanations: true,
  preferred_output_style: "paragraphs",
  updated_at: "2026-12-11T00:00:00Z",
};

describe("BLOOM SIMPLIFY Frontend Workspace", () => {
  beforeEach(() => {
    window.localStorage.setItem("lexi_bloom_access_token", "test-token");
    vi.restoreAllMocks();
  });

  it("submits text with selected mode, renders comparison, vocabulary, concept notes, and handles Reader handoff", async () => {
    let historyItems: Array<Record<string, unknown>> = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/simplify/preferences")) {
        return new Response(JSON.stringify(BASE_PREFS), { status: 200 });
      }
      if (url.includes("/simplify/history") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            items: historyItems,
            pagination: {
              page: 1,
              page_size: 30,
              total_items: historyItems.length,
              total_pages: historyItems.length ? 1 : 0,
            },
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/simplify/requests") && init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        const resObj = {
          id: "res-1",
          job_id: "job-1",
          source_document_id: body.source_document_id ?? null,
          source_page_number: body.source_page_number ?? null,
          source_section_id: body.source_section_id ?? null,
          original_text: body.source_text,
          simplified_text: "Plants use sunlight and water to make food.",
          simplification_mode: body.simplification_mode,
          key_concepts: ["Photosynthesis"],
          difficult_terms: [
            {
              word: "chlorophyll",
              simple_definition: "Green pigment in leaves.",
              contextual_meaning: "Absorbs sunlight for energy.",
              example_sentence: "Chlorophyll makes leaves green.",
            },
          ],
          explanation_notes: [
            {
              concept: "Photosynthesis",
              explanation: "Plants turn light into sugar inside their leaves.",
            },
          ],
          warnings: [],
          provider_metadata: { provider: "openai", model: "test" },
          created_at: "2026-12-11T00:00:00Z",
          updated_at: "2026-12-11T00:00:00Z",
        };
        historyItems = [
          {
            id: "res-1",
            job_id: "job-1",
            simplification_mode: body.simplification_mode,
            source_document_id: body.source_document_id ?? null,
            source_page_number: body.source_page_number ?? null,
            source_section_id: body.source_section_id ?? null,
            original_preview: body.source_text,
            simplified_preview: resObj.simplified_text,
            created_at: "2026-12-11T00:00:00Z",
          },
        ];
        return new Response(
          JSON.stringify({
            job: {
              id: "job-1",
              status: "completed",
              simplification_mode: body.simplification_mode,
              source_type: body.source_type ?? "text",
              input_character_count: body.source_text.length,
              processing_stage: "completed",
              created_at: "2026-12-11T00:00:00Z",
            },
            result: resObj,
          }),
          { status: 201 }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/simplify",
            state: {
              readerTransfer: {
                source_text: "Chlorophyll facilitates photosynthetic light absorption.",
                source_document_id: "doc-1",
                source_page_number: 2,
                source_section_id: "page-2",
                document_filename: "biology.pdf",
              },
            },
          },
        ]}
      >
        <Routes>
          <Route path="/simplify" element={<SimplifyWorkspacePage />} />
          <Route path="/reader" element={<div>Reader Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    const user = userEvent.setup();

    // Linked source banner & Return to BLOOM READER button appear
    expect(screen.getByText(/biology\.pdf/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /return to bloom reader/i })
    ).toBeInTheDocument();

    // Select Very Simple mode
    await user.click(screen.getByRole("radio", { name: /very simple/i }));
    await user.click(screen.getByRole("button", { name: /simplify text/i }));

    await waitFor(() => {
      expect(
        screen.getAllByText(/plants use sunlight and water to make food/i).length
      ).toBeGreaterThan(0);
    });

    // Vocabulary and separate concept explanation panels render
    expect(screen.getByText("chlorophyll")).toBeInTheDocument();
    expect(
      screen.getByText(/concept explanations \(separate study notes\)/i)
    ).toBeInTheDocument();

    // Verify request sent selected mode & source_document_id
    const postCall = fetchMock.mock.calls.find(
      (call) =>
        String(call[0]).endsWith("/simplify/requests") &&
        (call[1] as RequestInit | undefined)?.method === "POST"
    );
    expect(postCall).toBeDefined();
    const sent = JSON.parse(String((postCall![1] as RequestInit).body));
    expect(sent.simplification_mode).toBe("very_simple");
    expect(sent.source_document_id).toBe("doc-1");
  });

  it("surfaces unconfigured AI provider errors honestly", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/simplify/preferences")) {
        return new Response(JSON.stringify(BASE_PREFS), { status: 200 });
      }
      if (url.includes("/simplify/history")) {
        return new Response(
          JSON.stringify({
            items: [],
            pagination: { page: 1, page_size: 30, total_items: 0, total_pages: 0 },
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/simplify/requests") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            error_code: "AI_PROVIDER_NOT_CONFIGURED",
            message: "No AI provider is configured on the server.",
          }),
          { status: 503 }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter initialEntries={["/simplify"]}>
        <SimplifyWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText(/text to simplify/i),
      "Complex educational sentence to simplify."
    );
    await user.click(screen.getByRole("button", { name: /simplify text/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /no ai provider is configured on the server/i
      );
    });
  });
});
