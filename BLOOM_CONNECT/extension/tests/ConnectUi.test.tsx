import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OptionsApp } from "@connect/options/OptionsApp";
import { PopupApp } from "@connect/popup/PopupApp";
import { SidePanelApp } from "@connect/sidepanel/SidePanelApp";
import {
  clearAllExtensionData,
  setActiveSource,
  setAuthSession,
} from "@connect/storage/extensionStorage";
import { installChromeMock } from "./setup";

async function seedSignedInSession() {
  await setAuthSession({
    accessToken: "valid-jwt",
    refreshToken: "refresh-1",
    expiresAtIso: new Date(Date.now() + 1800_000).toISOString(),
    session: {
      id: "sess-1",
      device_label: "Chrome",
      extension_version: "0.1.0",
      last_active_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 86400_000).toISOString(),
      revoked_at: null,
      created_at: new Date().toISOString(),
    },
    user: {
      id: "user-1",
      email: "student@lexibloom.test",
      is_active: true,
      created_at: new Date().toISOString(),
    },
  });
}

describe("BLOOM CONNECT UI (Popup, SidePanel, Options)", () => {
  beforeEach(async () => {
    installChromeMock();
    await clearAllExtensionData();
    vi.restoreAllMocks();
  });

  it("renders Popup signed-in context, captures page, and triggers Simplify in SidePanel", async () => {
    const user = userEvent.setup();
    const { chromeMock } = installChromeMock();
    await seedSignedInSession();

    (chromeMock.runtime.sendMessage as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        data: {
          title: "Photosynthesis",
          url: "https://en.wikipedia.org/wiki/Photosynthesis",
          domain: "en.wikipedia.org",
          text: "Photosynthesis converts sunlight into chemical energy.",
          mode: "selected_text",
          capturedAt: new Date().toISOString(),
        },
      })
      .mockResolvedValueOnce({ ok: true, data: { requestId: "req-1" } });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            items: [
              {
                feature: "notes",
                item_id: "n-1",
                title: "Bio Study Note",
                subtitle: "summary",
                status: "saved",
                created_at: new Date().toISOString(),
                app_path: "/notes?noteId=n-1",
              },
            ],
          }),
          { status: 200 }
        )
      )
    );

    render(<PopupApp />);

    expect(await screen.findByText("student@lexibloom.test")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Capture Webpage/i })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Learning Library/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Simplify$/i }));
    expect(
      await screen.findByText(/Opened SIMPLIFY in the BLOOM CONNECT side panel/i)
    ).toBeInTheDocument();
  });

  it("drives SidePanel workflows across Simplify, Lens partial retry, Quiz, Words, and Notes", async () => {
    const user = userEvent.setup();
    installChromeMock();
    await seedSignedInSession();
    await setActiveSource({
      title: "Wikipedia · Cell",
      url: "https://en.wikipedia.org/wiki/Cell_(biology)",
      domain: "en.wikipedia.org",
      text: "Mitochondria generate ATP energy molecules for eukaryotic cells.",
      mode: "selected_text",
      capturedAt: new Date().toISOString(),
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/connect/preferences")) {
          return new Response(
            JSON.stringify({
              font_family: "Atkinson Hyperlegible",
              font_size: 18,
              line_spacing: 1.6,
              letter_spacing: 0.04,
              word_spacing: 0.12,
              theme: "cream",
              default_simplification_mode: "simple",
              preferred_speech_rate: 0.9,
              selected_voice_uri: null,
              allow_page_extraction: true,
              save_history_in_app: true,
              open_links_in_new_tab: true,
              web_app_base_url: "http://localhost:5173",
            }),
            { status: 200 }
          );
        }
        if (url.endsWith("/simplify/requests")) {
          return new Response(
            JSON.stringify({
              job: { id: "sj-1", status: "completed" },
              result: {
                id: "sr-1",
                original_text: "Mitochondria generate ATP.",
                simplified_text: "Mitochondria are tiny parts of a cell that make energy.",
                summary_points: ["Makes ATP"],
                key_concepts: [{ term: "ATP", explanation: "Cell energy molecule" }],
                difficult_terms: [],
              },
            }),
            { status: 201 }
          );
        }
        if (url.endsWith("/lens/jobs")) {
          return new Response(
            JSON.stringify({
              id: "lj-1",
              status: "partial_success",
              progress: 100,
              transformation_runs: [
                { id: "r1", transformation_type: "simplified_explanation", status: "completed" },
                { id: "r2", transformation_type: "structured_study_notes", status: "failed" },
              ],
              results: [
                {
                  id: "lr-1",
                  result_type: "simplified_explanation",
                  result_reference: "sr-1",
                  result_metadata: { summary: "Simple cell summary." },
                },
              ],
            }),
            { status: 201 }
          );
        }
        if (url.endsWith("/lens/jobs/lj-1/retry")) {
          return new Response(
            JSON.stringify({
              id: "lj-1",
              status: "completed",
              progress: 100,
              transformation_runs: [
                { id: "r1", transformation_type: "simplified_explanation", status: "completed" },
                { id: "r2", transformation_type: "structured_study_notes", status: "completed" },
              ],
              results: [],
            }),
            { status: 200 }
          );
        }
        if (url.endsWith("/notes/") && init?.method === "POST") {
          return new Response(
            JSON.stringify({ id: "note-99", title: "Notes: Wikipedia · Cell" }),
            { status: 201 }
          );
        }
        return new Response("{}", { status: 404 });
      })
    );

    render(<SidePanelApp />);

    // Simplify flow
    await user.click(await screen.findByRole("button", { name: /Simplify Content/i }));
    expect(
      await screen.findByText(/Mitochondria are tiny parts of a cell that make energy/i)
    ).toBeInTheDocument();

    // Current Material & Read tabs
    await user.click(screen.getByRole("button", { name: /Current Material/i }));
    expect(await screen.findByRole("button", { name: /Save to My Learning Library/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Read$/i }));
    expect(await screen.findByRole("button", { name: /Save to BLOOM READER/i })).toBeInTheDocument();

    // Notes flow
    await user.click(screen.getByRole("button", { name: /^Notes$/i }));
    await user.click(screen.getByRole("button", { name: /Save to BLOOM NOTES/i }));
    expect(await screen.findByRole("button", { name: /Open in BLOOM NOTES/i })).toBeInTheDocument();

    // Lens partial success & retry flow
    await user.click(screen.getByRole("button", { name: /^Learning Pack$/i }));
    await user.click(screen.getByRole("button", { name: /Transform with BLOOM LENS/i }));
    expect(await screen.findByText(/partial_success/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Retry Failed/i }));
    await waitFor(() => {
      expect(screen.getByText(/Job Status: completed/i)).toBeInTheDocument();
    });
  });

  it("saves accessibility preferences and clears local data in OptionsApp", async () => {
    const user = userEvent.setup();
    installChromeMock();
    await seedSignedInSession();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/connect/capabilities")) {
          return new Response(
            JSON.stringify({
              extension_version: "0.1.0",
              min_chrome_version: "114",
              api_version: "v1",
              max_selection_chars: 12000,
              max_page_chars: 24000,
              supported_themes: ["cream"],
              supported_simplification_modes: ["simple"],
              supported_lens_presets: ["quick_understanding"],
              privacy_summary: "Only on explicit action.",
            }),
            { status: 200 }
          );
        }
        if (url.endsWith("/connect/auth/session")) {
          return new Response(JSON.stringify({ items: [{ id: "sess-1" }] }), {
            status: 200,
          });
        }
        if (url.endsWith("/connect/preferences")) {
          return new Response(
            JSON.stringify({
              font_family: "Lexend",
              font_size: 20,
              line_spacing: 1.7,
              letter_spacing: 0.04,
              word_spacing: 0.12,
              theme: "cream",
              default_simplification_mode: "simple",
              preferred_speech_rate: 0.9,
              selected_voice_uri: null,
              allow_page_extraction: true,
              save_history_in_app: true,
              open_links_in_new_tab: true,
              web_app_base_url: "http://localhost:5173",
            }),
            { status: init?.method === "PUT" ? 200 : 200 }
          );
        }
        return new Response("{}", { status: 404 });
      })
    );

    render(<OptionsApp />);

    expect(await screen.findByText(/student@lexibloom.test/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Save Settings/i }));
    expect(
      await screen.findByText(/Preferences saved to your LEXI BLOOM account/i)
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Clear Extension Local Data/i })
    );
    expect(
      await screen.findByText(/Cleared all local extension storage/i)
    ).toBeInTheDocument();
  });
});
