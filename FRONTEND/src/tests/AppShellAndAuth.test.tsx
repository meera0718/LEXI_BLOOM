import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@frontend/App";
import { AuthProvider } from "@frontend/authentication/AuthContext";

describe("Shared AppShell and Authentication flow", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders login form with validation and authenticates into unified AppShell showing all 9 feature dashboards and settings", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/login")) {
        return new Response(
          JSON.stringify({
            access_token: "jwt-token-123",
            token_type: "bearer",
            expires_in_minutes: 30,
            user: {
              id: "user-1",
              email: "student@lexibloom.test",
              is_active: true,
              created_at: "2026-12-11T00:00:00Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/reader/documents")) {
        return new Response(
          JSON.stringify({
            items: [],
            pagination: { page: 1, page_size: 50, total_items: 0, total_pages: 0 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/reader/preferences")) {
        return new Response(
          JSON.stringify({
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
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      /please enter both your email/i
    );

    await user.type(
      screen.getByLabelText(/email address/i),
      "student@lexibloom.test"
    );
    await user.type(screen.getByLabelText(/^password$/i), "StrongPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole("link", { name: /^bloom reader$/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /^bloom simplify$/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /^bloom voice$/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /^bloom visual$/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /^bloom quiz$/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /^bloom words$/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /^bloom notes$/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /^bloom lens$/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /^bloom connect$/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /^appearance studio$/i })).toBeInTheDocument();
    });
  });

  it("supports forgot-password navigation and password visibility toggle on login", async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    const user = userEvent.setup();
    const pwdInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(pwdInput.type).toBe("password");
    await user.click(screen.getByRole("button", { name: /show password/i }));
    expect(pwdInput.type).toBe("text");

    await user.click(screen.getByRole("link", { name: /forgot password\?/i }));
    expect(await screen.findByText(/account recovery help/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to sign in/i })).toBeInTheDocument();
  });
});
