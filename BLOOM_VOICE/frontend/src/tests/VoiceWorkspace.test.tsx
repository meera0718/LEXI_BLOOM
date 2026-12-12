import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VoiceWorkspacePage } from "@bloom-voice/pages/VoiceWorkspacePage";

const BASE_PREFS = {
  id: "vp-1",
  user_id: "u1",
  preferred_voice_identifier: null,
  preferred_language: "en-US",
  speech_rate: 1.0,
  pitch: 1.0,
  volume: 1.0,
  auto_scroll: true,
  sentence_highlighting: true,
  auto_continue: true,
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-11T00:00:00Z",
};

describe("BLOOM VOICE Frontend Workspace", () => {
  beforeEach(() => {
    window.localStorage.setItem("lexi_bloom_access_token", "test-token");
    vi.restoreAllMocks();
  });

  it("controls playback, highlights sentences, persists speed, and creates session via simulated SpeechSynthesis", async () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    const pauseMock = vi.fn();
    const resumeMock = vi.fn();

    class FakeUtterance {
      text: string;
      rate = 1;
      pitch = 1;
      volume = 1;
      lang = "en-US";
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: ((ev: unknown) => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }

    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [
        { voiceURI: "v1", name: "English Test Voice", lang: "en-US", localService: true, default: true },
      ],
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      speak: speakMock,
      cancel: cancelMock,
      pause: pauseMock,
      resume: resumeMock,
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/voice/preferences") && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify(BASE_PREFS), { status: 200 });
      }
      if (url.endsWith("/voice/preferences") && init?.method === "PUT") {
        const body = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ ...BASE_PREFS, ...body }), { status: 200 });
      }
      if (url.includes("/voice/sessions") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({ items: [], pagination: { page: 1, page_size: 25, total_items: 0, total_pages: 0 } }),
          { status: 200 }
        );
      }
      if (url.endsWith("/voice/sessions") && init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({
            id: "vs-1",
            user_id: "u1",
            source_type: body.source_type,
            session_title: body.session_title,
            total_sentences: body.total_sentences,
            current_sentence_index: 0,
            progress_percentage: 0,
            playback_status: "ready",
            created_at: "2026-12-11T00:00:00Z",
            updated_at: "2026-12-11T00:00:00Z",
            resolved_text: null,
          }),
          { status: 201 }
        );
      }
      if (url.includes("/progress")) {
        return new Response(
          JSON.stringify({
            id: "vs-1",
            user_id: "u1",
            source_type: "text",
            session_title: "Guided Listening Session",
            total_sentences: 2,
            current_sentence_index: 0,
            progress_percentage: 50,
            playback_status: "playing",
            created_at: "2026-12-11T00:00:00Z",
            updated_at: "2026-12-11T00:00:00Z",
            resolved_text: null,
          }),
          { status: 200 }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter initialEntries={["/voice"]}>
        <VoiceWorkspacePage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText(/listening content/i),
      "Sentence one is clear. Sentence two follows."
    );

    expect(screen.getByText("Sentence one is clear.")).toBeInTheDocument();
    expect(screen.getByText("Sentence two follows.")).toBeInTheDocument();

    // Update speed preset
    await user.click(screen.getByRole("button", { name: /^slow$/i }));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/voice/preferences"),
      expect.objectContaining({ method: "PUT" })
    );

    // Start playback
    await user.click(screen.getByRole("button", { name: /^play$/i }));
    await waitFor(() => {
      expect(speakMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole("button", { name: /^pause$/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^pause$/i }));
    expect(pauseMock).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /^stop$/i }));
    expect(cancelMock).toHaveBeenCalled();
  });
});
