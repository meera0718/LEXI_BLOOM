import { describe, expect, it, vi, beforeEach } from "vitest";
import manifest from "../public/manifest.json";
import {
  isSupportedWebUrl,
  isValidExtensionMessage,
} from "@connect-shared/contracts/messages";
import { MAX_PAGE_CHARS } from "@connect-shared/constants";
import { connectApi } from "@connect/api/connectClient";
import {
  handleContextMenuAction,
  handleRuntimeMessage,
} from "@connect/background";
import {
  captureUserSelection,
  extractReadableWebpage,
} from "@connect/extraction/webpageExtractor";
import {
  clearAllExtensionData,
  consumePendingWorkflow,
  setAuthSession,
} from "@connect/storage/extensionStorage";
import { installChromeMock } from "./setup";

describe("BLOOM CONNECT unit & security boundaries", () => {
  beforeEach(() => {
    installChromeMock();
    vi.restoreAllMocks();
  });

  it("validates Manifest V3 structure and least-privilege permissions", () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.minimum_chrome_version).toBe("114");
    expect(manifest.background.service_worker).toBe("background.js");
    expect(manifest.action.default_popup).toBe("popup.html");
    expect(manifest.side_panel.default_path).toBe("sidepanel.html");
    expect(manifest.options_page).toBe("options.html");
    expect(manifest.permissions).toEqual([
      "activeTab",
      "scripting",
      "storage",
      "contextMenus",
      "sidePanel",
    ]);
    expect(manifest.permissions).not.toContain("history");
    expect(manifest.permissions).not.toContain("<all_urls>");
    expect(manifest.host_permissions).not.toContain("<all_urls>");
  });

  it("validates URLs, messages, selection capture, and sensitive input protection", () => {
    expect(isSupportedWebUrl("https://en.wikipedia.org/wiki/Cell")).toBe(true);
    expect(isSupportedWebUrl("chrome://settings")).toBe(false);
    expect(isSupportedWebUrl("file:///C:/secret.txt")).toBe(false);
    expect(isSupportedWebUrl("javascript:alert(1)")).toBe(false);

    expect(
      isValidExtensionMessage({ type: "BLOOM_PING", requestId: "req-1" })
    ).toBe(true);
    expect(
      isValidExtensionMessage({
        type: "BLOOM_TRIGGER_ACTION",
        requestId: "req-2",
        action: "simplify",
        source: { title: "Bad", url: "chrome://settings", text: "nope" },
      })
    ).toBe(false);

    // Block selection inside password / form inputs
    document.body.innerHTML = `<input id="pw" type="password" value="secret123" /><p id="p">Plants make glucose from sunlight cleanly.</p>`;
    const pw = document.getElementById("pw") as HTMLInputElement;
    pw.focus();
    const blocked = captureUserSelection(document, {
      ...window,
      location: { href: "https://example.org/lesson" } as Location,
      getSelection: () =>
        ({ toString: () => "secret123" } as unknown as Selection),
    } as unknown as Window);
    expect(blocked.errorCode).toBe("SENSITIVE_INPUT_BLOCKED");

    // Extract selection normally after blurring password input
    pw.blur();
    const p = document.getElementById("p") as HTMLElement;
    const okSel = captureUserSelection(document, {
      ...window,
      location: { href: "https://example.org/lesson" } as Location,
      getSelection: () =>
        ({
          toString: () => "Plants make glucose from sunlight.",
          anchorNode: p.firstChild,
        } as unknown as Selection),
    } as unknown as Window);
    expect(okSel.context?.mode).toBe("selected_text");
    expect(okSel.context?.text).toContain("Plants make glucose");
  });

  it("extracts readable webpage cleanly via Readability, strips noise, and flags truncation", () => {
    document.title = "Cellular Respiration Lesson";
    document.body.innerHTML = `
      <nav>Home | Login | Subscribe</nav>
      <div class="cookie-banner">Accept cookies now</div>
      <form><input type="password" value="should-never-appear" /></form>
      <main>
        <article>
          <h1>Cellular Respiration</h1>
          <p>Cellular respiration converts biochemical energy from nutrients into adenosine triphosphate (ATP) and releases waste products.</p>
          <p>Mitochondria carry out aerobic respiration across eukaryotes so cells have usable energy for active transport and growth.</p>
        </article>
      </main>
    `;

    const res = extractReadableWebpage(
      document,
      "https://biology.example.org/respiration"
    );
    expect(res.context?.mode).toBe("full_page");
    expect(res.context?.text).toContain("adenosine triphosphate");
    expect(res.context?.text).not.toContain("should-never-appear");
    expect(res.context?.text).not.toContain("Accept cookies now");

    const huge = "A".repeat(MAX_PAGE_CHARS + 500);
    document.body.innerHTML = `<article><h1>Long</h1><p>${huge}</p></article>`;
    const trunc = extractReadableWebpage(
      document,
      "https://biology.example.org/long",
      500
    );
    expect(trunc.context?.truncated).toBe(true);
    expect(trunc.context?.text.length).toBeLessThanOrEqual(500);
    expect(trunc.context?.warnings?.[0]).toContain("truncated");
  });

  it("routes context menu actions through storage & opens side panel without trusting external senders", async () => {
    const { chromeMock } = installChromeMock();
    (chromeMock.tabs.sendMessage as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({ ok: true, data: { ready: true } })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          title: "Photosynthesis",
          url: "https://en.wikipedia.org/wiki/Photosynthesis",
          domain: "en.wikipedia.org",
          text: "Plants use chlorophyll to turn sunlight into glucose.",
          mode: "selected_text",
          capturedAt: new Date().toISOString(),
        },
      });

    await handleContextMenuAction("bloom-connect-simplify", "Plants use chlorophyll", {
      id: 42,
      url: "https://en.wikipedia.org/wiki/Photosynthesis",
      title: "Photosynthesis",
    } as chrome.tabs.Tab);

    expect(chromeMock.sidePanel.open).toHaveBeenCalledWith({ tabId: 42 });
    const pending = await consumePendingWorkflow();
    expect(pending?.action).toBe("simplify");
    expect(pending?.source.url).toBe("https://en.wikipedia.org/wiki/Photosynthesis");

    const rejected = await handleRuntimeMessage(
      { type: "BLOOM_PING", requestId: "1" },
      { id: "rogue-other-extension-id" } as chrome.runtime.MessageSender
    );
    expect(rejected.ok).toBe(false);
    expect(rejected.errorCode).toBe("UNTRUSTED_SENDER");
  });

  it("refreshes expired Bearer tokens cleanly using refresh_token rotation", async () => {
    await clearAllExtensionData();
    await setAuthSession({
      accessToken: "expired-jwt",
      refreshToken: "refresh-token-1",
      expiresAtIso: new Date(Date.now() - 1000).toISOString(),
      session: {
        id: "sess-1",
        device_label: "Chrome",
        extension_version: "0.1.0",
        last_active_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 86400000).toISOString(),
        revoked_at: null,
        created_at: new Date().toISOString(),
      },
      user: {
        id: "u-1",
        email: "student@example.com",
        is_active: true,
        created_at: new Date().toISOString(),
      },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "fresh-jwt-2",
            refresh_token: "refresh-token-2",
            token_type: "bearer",
            expires_in_minutes: 30,
            session: {
              id: "sess-1",
              device_label: "Chrome",
              extension_version: "0.1.0",
              last_active_at: new Date().toISOString(),
              expires_at: new Date(Date.now() + 86400000).toISOString(),
              revoked_at: null,
              created_at: new Date().toISOString(),
            },
            user: {
              id: "u-1",
              email: "student@example.com",
              is_active: true,
              created_at: new Date().toISOString(),
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [] }), { status: 200 })
      );

    vi.stubGlobal("fetch", fetchMock);
    const res = await connectApi.getRecentActivity(5);
    expect(res.items).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("extracts LMS articles, video transcripts, and PDF viewer fallback via modular adapters", () => {
    // 1. LMS / Wikipedia article extraction stripping navigation clutter
    const wikiDoc = new DOMParser().parseFromString(
      `<html><head><title>Photosynthesis - Wikipedia</title></head><body>
        <nav>Site Navigation</nav>
        <div id="mw-content-text"><div class="mw-parser-output">
          <h1>Photosynthesis</h1>
          <p>Photosynthesis is the biological process used by plants to convert light energy into chemical energy.</p>
          <ul><li>Light-dependent reactions occur in thylakoid membranes.</li></ul>
        </div></div>
      </body></html>`,
      "text/html"
    );
    const wikiRes = extractReadableWebpage(wikiDoc, "https://en.wikipedia.org/wiki/Photosynthesis");
    expect(wikiRes.error).toBeUndefined();
    expect(wikiRes.context?.sourceType).toBe("lms_lesson");
    expect(wikiRes.context?.adapterId).toBe("lms_wikipedia_lms");
    expect(wikiRes.context?.text).toContain("convert light energy into chemical energy");
    expect(wikiRes.context?.text).not.toContain("Site Navigation");

    // 2. Accessible video transcript panel extraction
    const videoDoc = new DOMParser().parseFromString(
      `<html><head><title>Cell Membrane Lecture</title></head><body>
        <div class="ytd-watch-flexy">
          <ytd-transcript-segment-renderer>
            <div class="segment-timestamp">0:05</div>
            <div class="segment-text">The phospholipid bilayer controls what enters the cell.</div>
          </ytd-transcript-segment-renderer>
          <ytd-transcript-segment-renderer>
            <div class="segment-timestamp">0:18</div>
            <div class="segment-text">Hydrophobic tails face inward away from water.</div>
          </ytd-transcript-segment-renderer>
        </div>
      </body></html>`,
      "text/html"
    );
    const videoRes = extractReadableWebpage(videoDoc, "https://www.youtube.com/watch?v=abc123");
    expect(videoRes.error).toBeUndefined();
    expect(videoRes.context?.sourceType).toBe("video_transcript");
    expect(videoRes.context?.transcriptSegments?.length).toBe(2);
    expect(videoRes.context?.text).toContain("phospholipid bilayer");

    // 3. Chrome native PDF embed gracefully reports PDF_DOM_RESTRICTED fallback guidance
    const restrictedPdfDoc = new DOMParser().parseFromString(
      `<html><head><title>Biology.pdf</title></head><body>
        <embed type="application/pdf" src="https://example.org/biology.pdf" />
      </body></html>`,
      "text/html"
    );
    const pdfRestricted = extractReadableWebpage(restrictedPdfDoc, "https://example.org/biology.pdf");
    expect(pdfRestricted.errorCode).toBe("PDF_DOM_RESTRICTED");
    expect(pdfRestricted.error).toMatch(/BLOOM READER/i);

    // 4. PDF.js text layer extracts text cleanly when present
    const pdfJsDoc = new DOMParser().parseFromString(
      `<html><head><title>Biology PDF.js</title></head><body>
        <div id="viewer" class="pdfViewer">
          <div class="page" data-page-number="1">
            <div class="textLayer"><span>Mitosis produces two genetically identical daughter cells for growth and repair.</span></div>
          </div>
        </div>
      </body></html>`,
      "text/html"
    );
    const pdfJsRes = extractReadableWebpage(pdfJsDoc, "https://example.org/viewer.pdf");
    expect(pdfJsRes.error).toBeUndefined();
    expect(pdfJsRes.context?.sourceType).toBe("pdf");
    expect(pdfJsRes.context?.text).toContain("two genetically identical daughter cells");
  });
});
