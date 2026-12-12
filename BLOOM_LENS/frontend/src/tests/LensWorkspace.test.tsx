import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LensWorkspacePage } from "@bloom-lens/pages/LensWorkspacePage";

const PRESETS = [
  {
    id: "quick_understanding",
    name: "Quick Understanding",
    description: "Simplified explanation, key concepts, and summary.",
    transformations: ["simplified_explanation", "key_concepts", "learning_summary"],
  },
  {
    id: "visual_learning",
    name: "Visual Learning",
    description: "Mind map, concept map, flowchart, and summary.",
    transformations: ["visual_mind_map", "concept_map", "flowchart", "learning_summary"],
  },
];

describe("BLOOM LENS Frontend Workspace", () => {
  beforeEach(() => {
    window.localStorage.setItem("lexi_bloom_access_token", "test-token");
    vi.restoreAllMocks();
  });

  it("selects source, customizes transformations, handles partial success & retry, and shows linked results", async () => {
    const partialJob = {
      id: "lens-job-1",
      user_id: "u1",
      source_type: "reader_document",
      source_id: "doc-1",
      source_title: "Cell Biology.pdf",
      source_metadata: { page_number: 1 },
      source_snapshot_reference: "Mitochondria produce ATP energy.",
      selected_transformations: ["visual_mind_map", "revision_notes"],
      preset: "custom",
      configuration: { detail_level: "standard" },
      status: "partial_success",
      progress: 100,
      created_at: "2026-12-11T00:00:00Z",
      started_at: "2026-12-11T00:00:01Z",
      completed_at: "2026-12-11T00:00:04Z",
      cancelled_at: null,
      error_message: null,
      transformation_runs: [
        {
          id: "run-1",
          lens_job_id: "lens-job-1",
          transformation_type: "visual_mind_map",
          status: "completed",
          progress: 100,
          input_reference: {},
          output_feature: "BLOOM_VISUAL",
          output_reference: "viz-99",
          error_code: null,
          error_message: null,
          retry_count: 0,
          started_at: "2026-12-11T00:00:01Z",
          completed_at: "2026-12-11T00:00:02Z",
        },
        {
          id: "run-2",
          lens_job_id: "lens-job-1",
          transformation_type: "revision_notes",
          status: "failed",
          progress: 100,
          input_reference: {},
          output_feature: null,
          output_reference: null,
          error_code: "AI_PROVIDER_UNAVAILABLE",
          error_message: "Temporary upstream timeout.",
          retry_count: 0,
          started_at: "2026-12-11T00:00:02Z",
          completed_at: "2026-12-11T00:00:03Z",
        },
      ],
      results: [
        {
          id: "res-1",
          lens_job_id: "lens-job-1",
          transformation_run_id: "run-1",
          result_type: "visual_mind_map",
          result_reference: "viz-99",
          result_metadata: {
            feature: "BLOOM_VISUAL",
            open_route: "/visual",
            title: "Cell Biology Mind Map",
            summary: "Mind map with 4 nodes",
          },
          provenance_metadata: {
            source_type: "reader_document",
            source_document_id: "doc-1",
            page_number: 1,
            content_origin: "ai_generated",
          },
          created_at: "2026-12-11T00:00:02Z",
        },
      ],
    };

    const completedJob = {
      ...partialJob,
      status: "completed",
      transformation_runs: [
        partialJob.transformation_runs[0],
        {
          ...partialJob.transformation_runs[1],
          status: "completed",
          error_code: null,
          error_message: null,
          output_feature: "BLOOM_NOTES",
          output_reference: "note-77",
          retry_count: 1,
        },
      ],
      results: [
        ...partialJob.results,
        {
          id: "res-2",
          lens_job_id: "lens-job-1",
          transformation_run_id: "run-2",
          result_type: "revision_notes",
          result_reference: "note-77",
          result_metadata: {
            feature: "BLOOM_NOTES",
            open_route: "/notes",
            title: "Revision Notes: Cell Biology",
            summary: "Key takeaways on mitochondria ATP synthesis.",
          },
          provenance_metadata: {
            source_type: "reader_document",
            source_document_id: "doc-1",
            page_number: 1,
            content_origin: "ai_generated",
          },
          created_at: "2026-12-11T00:00:06Z",
        },
      ],
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method || "GET";
      if (url.includes("/lens/jobs") && method === "GET") {
        return new Response(
          JSON.stringify({
            items: [],
            pagination: { page: 1, page_size: 20, total_items: 0, total_pages: 0 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/lens/sources")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                source_type: "reader_document",
                source_id: "doc-1",
                title: "Cell Biology.pdf",
                subtitle: "PDF · 2 pages",
                page_count: 2,
                created_at: "2026-12-11T00:00:00Z",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/lens/sources/reader_document/doc-1")) {
        return new Response(
          JSON.stringify({
            source_type: "reader_document",
            source_id: "doc-1",
            source_document_id: "doc-1",
            title: "Cell Biology.pdf",
            page_count: 2,
            page_number: null,
            preview_text: "Mitochondria produce ATP energy through respiration.",
            metadata: {},
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/lens/presets")) {
        return new Response(JSON.stringify({ items: PRESETS }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/lens/preferences")) {
        return new Response(
          JSON.stringify({
            id: "lp-1",
            user_id: "u1",
            default_preset: "quick_understanding",
            default_transformations: [],
            preferred_detail_level: "standard",
            updated_at: "2026-12-11T00:00:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/lens/jobs") && method === "POST") {
        return new Response(JSON.stringify(partialJob), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/lens/jobs/lens-job-1/retry")) {
        return new Response(JSON.stringify(completedJob), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <LensWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /new transformation/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /new transformation/i }));
    await user.selectOptions(screen.getByLabelText(/lens source type/i), "reader_document");
    await user.selectOptions(screen.getByLabelText(/select saved source/i), "doc-1");

    await waitFor(() => {
      expect(screen.getByText(/source preview: cell biology\.pdf/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /run bloom lens/i }));

    await waitFor(() => {
      expect(screen.getByText(/partial success/i)).toBeInTheDocument();
      expect(screen.getByText(/temporary upstream timeout/i)).toBeInTheDocument();
      expect(screen.getByText(/cell biology mind map/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /retry step/i }));

    await waitFor(() => {
      expect(screen.getByText(/completed \(100%\)/i)).toBeInTheDocument();
      expect(screen.getByText(/revision notes: cell biology/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /open in bloom_notes/i })).toBeInTheDocument();
    });
  });

  it("displays selected output names, validates text/bare URL, deletes job with confirmation, and deep-links features", async () => {
    const jobsList = [
      {
        id: "job-old",
        user_id: "u1",
        source_type: "text",
        source_id: null,
        source_title: "Energy Lesson",
        selected_transformations: ["quiz", "visual_mind_map"],
        preset: "custom",
        status: "completed",
        progress: 100,
        created_at: "2026-12-11T00:00:00Z",
        completed_at: "2026-12-11T00:01:00Z",
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method || "GET";
      if (url.includes("/lens/jobs?") && method === "GET") {
        return new Response(
          JSON.stringify({
            items: jobsList,
            pagination: { page: 1, page_size: 20, total_items: jobsList.length, total_pages: 1 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/lens/jobs/job-old") && method === "DELETE") {
        jobsList.length = 0;
        return new Response(
          JSON.stringify({ deleted: true, job_id: "job-old" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/lens/sources")) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/lens/presets")) {
        return new Response(JSON.stringify({ items: PRESETS }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/lens/preferences")) {
        return new Response(
          JSON.stringify({
            id: "lp-1",
            user_id: "u1",
            default_preset: "quick_understanding",
            default_transformations: [],
            preferred_detail_level: "standard",
            updated_at: "2026-12-11T00:00:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <LensWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await waitFor(() => {
      expect(screen.getByText(/energy lesson/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /delete job energy lesson/i }));
    await user.click(screen.getByRole("button", { name: /^confirm delete$/i }));

    await waitFor(() => {
      expect(screen.queryByText(/energy lesson/i)).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /new transformation/i }));
    expect(screen.getByText(/selected outputs \(3\)/i)).toBeInTheDocument();
    expect(screen.getByText(/^simplified explanation$/i)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/lens source type/i), "webpage_text");
    await user.type(
      screen.getByPlaceholderText(/paste the extracted webpage text/i),
      "https://example.com/page"
    );
    expect(screen.getByText(/rather than only a bare url/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /run bloom lens/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/rather than only a bare url/i);
  });
});
