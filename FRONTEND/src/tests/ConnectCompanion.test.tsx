import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@frontend/App";
import { AuthProvider } from "@frontend/authentication/AuthContext";
import { DEFAULT_APPEARANCE_PREF } from "@frontend/themes/presets";

function createConnectFetchMock() {
  window.localStorage.setItem("lexi_bloom_access_token", "valid-jwt");
  let deletedId: string | null = null;
  let simplifyCalled = false;

  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method || "GET").toUpperCase();

    if (url.endsWith("/auth/me")) {
      return new Response(
        JSON.stringify({
          id: "u1",
          email: "student@lexibloom.test",
          is_active: true,
          created_at: "2026-12-12T00:00:00Z",
        }),
        { status: 200 }
      );
    }
    if (url.includes("/preferences/appearance")) {
      return new Response(
        JSON.stringify({
          id: "ap-1",
          user_id: "u1",
          ...DEFAULT_APPEARANCE_PREF,
          updated_at: "2026-12-12T00:00:00Z",
        }),
        { status: 200 }
      );
    }
    if (url.includes("/connect/capabilities")) {
      return new Response(
        JSON.stringify({
          extension_version: "2.0.0",
          min_chrome_version: "114",
          api_version: "v1",
          max_selection_chars: 12000,
          max_page_chars: 24000,
          privacy_summary: "Only on explicit action.",
        }),
        { status: 200 }
      );
    }
    if (url.includes("/connect/auth/session")) {
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    }
    if (url.includes("/connect/preferences")) {
      return new Response(
        JSON.stringify({
          default_simplification_mode: "simple",
          preferred_speech_rate: 0.9,
          allow_page_extraction: true,
          save_history_in_app: true,
          web_app_base_url: "http://localhost:5173",
        }),
        { status: 200 }
      );
    }
    if (url.includes("/connect/sources/captured")) {
      return new Response(
        JSON.stringify({
          items: [
            {
              document_id: "doc-cap-1",
              title: "Photosynthesis - Wikipedia",
              source_url: "https://en.wikipedia.org/wiki/Photosynthesis",
              domain: "en.wikipedia.org",
              source_mode: "webpage",
              source_type: "lms",
              capture_status: "completed",
              character_count: 140,
              extracted_text:
                "Photosynthesis converts solar energy into glucose inside chloroplasts.",
              captured_at: "2026-12-12T10:00:00Z",
              adapter_id: "lms_platform_adapter",
            },
          ],
        }),
        { status: 200 }
      );
    }
    if (url.includes("/connect/sources/ingest-reader") && method === "POST") {
      return new Response(
        JSON.stringify({
          document: {
            id: "doc-pasted-1",
            title: "Mitosis Study Note",
            processing_status: "completed",
          },
          extraction_job: { id: "job-1", status: "completed" },
          extracted_character_count: 85,
          processing_status: "completed",
        }),
        { status: 201 }
      );
    }
    if (url.includes("/connect/library/notes/note-1") && method === "DELETE") {
      deletedId = "note-1";
      return new Response(
        JSON.stringify({ deleted: true, category: "notes", item_id: "note-1" }),
        { status: 200 }
      );
    }
    if (url.includes("/connect/library")) {
      const items = [
        {
          category: "notes",
          item_id: "note-1",
          title: "Cell Cycle Revision Note",
          source_website: "en.wikipedia.org",
          source_url: "https://en.wikipedia.org/wiki/Mitosis",
          content_type: "Study Note",
          status: "completed",
          created_at: "2026-12-12T11:00:00Z",
          last_activity: "2026-12-12T11:00:00Z",
          app_path: "/notes?noteId=note-1",
          can_delete: true,
        },
        {
          category: "captured_webpages",
          item_id: "doc-cap-1",
          title: "Photosynthesis - Wikipedia",
          source_website: "en.wikipedia.org",
          source_url: "https://en.wikipedia.org/wiki/Photosynthesis",
          content_type: "Captured Webpage",
          status: "completed",
          created_at: "2026-12-12T10:00:00Z",
          last_activity: "2026-12-12T10:00:00Z",
          app_path: "/reader?docId=doc-cap-1",
          can_delete: true,
        },
      ].filter((it) => it.item_id !== deletedId);
      return new Response(JSON.stringify({ items }), { status: 200 });
    }
    if (url.includes("/connect/activity")) {
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    }
    if (url.includes("/simplify/requests") && method === "POST") {
      simplifyCalled = true;
      return new Response(
        JSON.stringify({
          result: {
            id: "simp-1",
            simplified_text:
              "Cells divide to create two matching daughter cells so organisms can grow.",
            short_summary: "Cell division builds new tissue.",
            key_concepts: ["Mitosis"],
          },
        }),
        { status: 201 }
      );
    }
    return new Response("{}", { status: 200 });
  });

  return {
    mock,
    wasSimplifyCalled: () => simplifyCalled,
    getDeletedId: () => deletedId,
  };
}

describe("BLOOM CONNECT 2.0 Web Learning Companion", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders Learn Anywhere landing, loads pasted material into tools, deletes from library, and isolates settings", async () => {
    const user = userEvent.setup();
    const { mock, wasSimplifyCalled, getDeletedId } = createConnectFetchMock();
    vi.stubGlobal("fetch", mock);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/connect"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    // 1. Companion hero & Learn Anywhere visible first
    expect(await screen.findByText(/Your learning companion, wherever you study/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Learn Anywhere/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Extension Settings/i })).toBeInTheDocument();

    // 2. Paste study text and load directly into Learning Tools
    const textArea = screen.getByPlaceholderText(/Paste paragraphs, notes, or lesson transcripts here/i);
    await user.type(
      textArea,
      "Mitosis is eukaryotic cell division producing two genetically identical daughter cells."
    );
    await user.click(screen.getByRole("button", { name: /Load & Choose Learning Tool/i }));

    // Switches to Learning Tools -> switch to BLOOM SIMPLIFY and run simplification
    await user.click(await screen.findByRole("button", { name: /BLOOM SIMPLIFY/i }));
    await user.click(screen.getByRole("button", { name: /Simplify Captured Content/i }));
    await waitFor(() => {
      expect(wasSimplifyCalled()).toBe(true);
    });
    expect(
      await screen.findByText(/Cells divide to create two matching daughter cells/i)
    ).toBeInTheDocument();

    // 3. My Learning Library filtering & two-step delete
    await user.click(screen.getByRole("button", { name: /My Learning Library/i }));
    expect(await screen.findByText(/Cell Cycle Revision Note/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Notes$/i }));
    expect(screen.queryByText(/Photosynthesis - Wikipedia/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Delete/i }));
    await user.click(screen.getByRole("button", { name: /Confirm/i }));
    await waitFor(() => {
      expect(getDeletedId()).toBe("note-1");
    });

    // 4. Secondary Extension Settings contains device/preferences management
    await user.click(screen.getByRole("button", { name: /Extension Settings/i }));
    expect(await screen.findByText(/Connected Chrome Extension Sessions/i)).toBeInTheDocument();
    expect(screen.getByText(/Chrome Extension Setup & Privacy Policy/i)).toBeInTheDocument();
  }, 20000);
});
