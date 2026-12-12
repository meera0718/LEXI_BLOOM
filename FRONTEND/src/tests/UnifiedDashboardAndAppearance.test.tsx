import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@frontend/App";
import { AuthProvider } from "@frontend/authentication/AuthContext";
import { BACKGROUND_PRESETS, DEFAULT_APPEARANCE_PREF } from "@frontend/themes/presets";

function stubSignedInFetch(extraHandler?: (url: string, init?: RequestInit) => Response | null) {
  window.localStorage.setItem("lexi_bloom_access_token", "valid-jwt");
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (extraHandler) {
      const custom = extraHandler(url, init);
      if (custom) return custom;
    }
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
    if (url.includes("/connect/activity")) {
      return new Response(
        JSON.stringify({
          items: [
            {
              feature: "reader",
              item_id: "doc-1",
              title: "Biology Chapter 1.pdf",
              subtitle: "PDF · 4 page(s)",
              status: "completed",
              created_at: "2026-12-12T00:00:00Z",
              app_path: "/reader?docId=doc-1",
            },
          ],
        }),
        { status: 200 }
      );
    }
    if (url.includes("/connect/capabilities")) {
      return new Response(
        JSON.stringify({
          extension_version: "0.1.0",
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
    if (url.includes("/reader/documents")) {
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    }
    if (url.includes("/quiz/history")) {
      return new Response(
        JSON.stringify({ total_attempts: 2, average_percentage: 85 }),
        { status: 200 }
      );
    }
    if (url.includes("/words/statistics")) {
      return new Response(
        JSON.stringify({ total_saved_words: 12, words_mastered: 5, due_today: 3 }),
        { status: 200 }
      );
    }
    if (url.includes("/lens/jobs")) {
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    }
    return new Response("{}", { status: 200 });
  });
}

describe("Unified Student Dashboard, Connect Dashboard & Appearance Studio", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders main Student Dashboard with real metrics and navigates to Connect Dashboard", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", stubSignedInFetch());

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/Welcome back, student/i)).toBeInTheDocument();
    expect(await screen.findByText(/Biology Chapter 1\.pdf/i)).toBeInTheDocument();
    expect(screen.getByText(/12 saved · 3 due/i)).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /^BLOOM CONNECT$/i }));
    expect(
      await screen.findByText(/Your learning companion, wherever you study/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Extension Settings/i }));
    expect(
      await screen.findByText(/Chrome Extension Setup & Privacy Policy/i)
    ).toBeInTheDocument();
    expect(await screen.findByText(/Min Chrome:/i)).toBeInTheDocument();
  });

  it("supports all 16 presets, HEX validation, contrast warnings, feature overrides, and persistence in Appearance Studio", async () => {
    const user = userEvent.setup();
    let savedPayload: Record<string, unknown> | null = null;

    const fetchMock = stubSignedInFetch((url, init) => {
      if (url.endsWith("/preferences/appearance") && init?.method === "PUT") {
        savedPayload = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({
            id: "ap-1",
            user_id: "u1",
            ...savedPayload,
            updated_at: "2026-12-12T00:00:00Z",
          }),
          { status: 200 }
        );
      }
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/settings/appearance"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/BLOOM APPEARANCE STUDIO/i)).toBeInTheDocument();
    for (const preset of BACKGROUND_PRESETS) {
      expect(
        screen.getByRole("button", { name: new RegExp(`^${preset.name}\\b`, "i") })
      ).toBeInTheDocument();
    }

    // Apply Pale Lavender globally
    await user.click(screen.getByRole("button", { name: /^Pale Lavender\b/i }));
    expect(document.documentElement.style.getPropertyValue("--bloom-app-bg")).toBe("#F3EEFA");

    // Test invalid HEX validation
    const textHexInput = screen.getByLabelText("Main Text Colour") as HTMLInputElement;
    await user.clear(textHexInput);
    await user.type(textHexInput, "INVALID");
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid 6-digit HEX/i);

    // Fix HEX to very light yellow on light surface to trigger low-contrast warning
    await user.clear(textHexInput);
    await user.type(textHexInput, "#FAF7FD");
    expect(await screen.findByText(/Low contrast/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Apply Accessible Text Colour/i }));

    // Feature-specific override for Reader -> Soft Mint
    await user.click(screen.getByRole("button", { name: /^BLOOM READER\b/i }));
    await user.click(screen.getByRole("button", { name: /^Soft Mint\b/i }));

    // Persist preferences to backend
    await user.click(screen.getByRole("button", { name: /Save Appearance Preferences/i }));
    await waitFor(() => {
      expect(savedPayload).not.toBeNull();
    });
    expect(savedPayload!.active_preset).toBe("custom");
    expect(
      (savedPayload!.feature_overrides as Record<string, { enabled: boolean }>).reader.enabled
    ).toBe(true);
  });

  it("manages independent Dashboard Customisation layouts, section hiding/reordering, and backend persistence", async () => {
    const user = userEvent.setup();
    let savedLayouts: Record<string, { layout_mode: string; hidden_sections: string[] }> | null = null;

    const fetchMock = stubSignedInFetch((url, init) => {
      if (url.endsWith("/preferences/dashboards") && init?.method === "PUT") {
        const parsed = JSON.parse(String(init.body));
        savedLayouts = parsed.dashboard_layouts;
        return new Response(JSON.stringify(savedLayouts), { status: 200 });
      }
      return null;
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/settings/dashboards"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/Select Dashboard to Customise/i)).toBeInTheDocument();
    // Essential controls cannot be hidden
    expect(screen.getByLabelText(/Welcome & Primary Action is essential/i)).toBeDisabled();

    // Hide Recent Activity on Home Dashboard and switch layout arrangement to Spacious
    await user.click(screen.getByRole("button", { name: /Hide Recent Activity/i }));
    await user.click(screen.getByRole("button", { name: /Spacious/i }));
    await user.click(screen.getByRole("button", { name: /Save Layout Changes/i }));

    await waitFor(() => {
      expect(savedLayouts).not.toBeNull();
    });
    const homeCfg = savedLayouts!.home;
    expect(homeCfg.layout_mode).toBe("spacious");
    expect(homeCfg.hidden_sections).toContain("recent_activity");
  });
});
