import {
  CONTEXT_MENU_ACTIONS,
  MAX_PAGE_CHARS,
  MAX_SELECTION_CHARS,
} from "@connect-shared/constants";
import {
  isSupportedWebUrl,
  isValidExtensionMessage,
  type ExtensionMessage,
  type ExtensionMessageResponse,
} from "@connect-shared/contracts/messages";
import type {
  ConnectFeatureAction,
  PageSourceContext,
  PendingConnectWorkflow,
} from "@connect-shared/types";
import {
  consumePendingWorkflow,
  setActiveSource,
  setPendingWorkflow,
} from "@connect/storage/extensionStorage";

function makeRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function registerContextMenus(): void {
  if (typeof chrome === "undefined" || !chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    for (const item of CONTEXT_MENU_ACTIONS) {
      chrome.contextMenus.create({
        id: item.id,
        title: item.title,
        contexts: ["selection"],
      });
    }
  });
}

async function ensureContentScriptReady(tabId: number): Promise<void> {
  try {
    const ping = (await chrome.tabs.sendMessage(tabId, {
      type: "BLOOM_PING",
      requestId: makeRequestId(),
    } satisfies ExtensionMessage)) as ExtensionMessageResponse | undefined;
    if (ping?.ok) return;
  } catch {
    // Content script not yet injected on this tab; inject on demand via activeTab permission
  }
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
}

export async function captureFromTab(
  tabId: number,
  tabUrl: string | undefined,
  mode: "selection" | "full_page"
): Promise<ExtensionMessageResponse<PageSourceContext>> {
  if (!isSupportedWebUrl(tabUrl)) {
    return {
      ok: false,
      error:
        "This page cannot be inspected (chrome://, edge://, file://, about:, or Chrome Web Store pages are restricted).",
      errorCode: "UNSUPPORTED_PAGE_URL",
    };
  }

  try {
    await ensureContentScriptReady(tabId);
    const message: ExtensionMessage =
      mode === "full_page"
        ? {
            type: "BLOOM_CAPTURE_PAGE",
            requestId: makeRequestId(),
            maxChars: MAX_PAGE_CHARS,
          }
        : {
            type: "BLOOM_CAPTURE_SELECTION",
            requestId: makeRequestId(),
          };
    const response = (await chrome.tabs.sendMessage(
      tabId,
      message
    )) as ExtensionMessageResponse<PageSourceContext>;
    if (response?.ok && response.data) {
      await setActiveSource(response.data);
    }
    return response;
  } catch {
    return {
      ok: false,
      error:
        "Unable to read this tab. Make sure you clicked the extension on a standard webpage and reload the page if needed.",
      errorCode: "INJECTION_FAILED",
    };
  }
}

export async function handleContextMenuAction(
  menuItemId: string,
  selectionText: string | undefined,
  tab: chrome.tabs.Tab | undefined
): Promise<void> {
  const matched = CONTEXT_MENU_ACTIONS.find((item) => item.id === menuItemId);
  if (!matched || !tab?.id) return;

  const pageUrl = tab.url || "";
  if (!isSupportedWebUrl(pageUrl)) {
    return;
  }

  let source: PageSourceContext | null = null;
  const captureRes = await captureFromTab(tab.id, pageUrl, "selection");
  if (captureRes.ok && captureRes.data) {
    source = captureRes.data;
  } else if (selectionText && selectionText.trim()) {
    const cleaned = selectionText.replace(/\s+/g, " ").trim();
    const truncated = cleaned.length > MAX_SELECTION_CHARS;
    let domain = "";
    try {
      domain = new URL(pageUrl).hostname;
    } catch {
      domain = "";
    }
    source = {
      title: (tab.title || domain || "Webpage Selection").trim(),
      url: pageUrl,
      domain,
      text: truncated ? cleaned.slice(0, MAX_SELECTION_CHARS).trim() : cleaned,
      mode: "selected_text",
      capturedAt: new Date().toISOString(),
      truncated,
      warnings: truncated
        ? [`Selected text truncated to ${MAX_SELECTION_CHARS} characters.`]
        : [],
    };
  }

  if (!source) return;

  const workflow: PendingConnectWorkflow = {
    requestId: makeRequestId(),
    action: matched.action as ConnectFeatureAction,
    source,
    createdAt: new Date().toISOString(),
  };
  await setActiveSource(source);
  await setPendingWorkflow(workflow);

  if (chrome.sidePanel?.open) {
    try {
      await chrome.sidePanel.open({ tabId: tab.id });
    } catch {
      // Opening sidePanel may require user gesture on older Chrome builds; pending workflow remains saved in storage
    }
  }
}

export async function handleRuntimeMessage(
  rawMessage: unknown,
  sender: chrome.runtime.MessageSender
): Promise<ExtensionMessageResponse> {
  if (sender.id && sender.id !== chrome.runtime.id) {
    return {
      ok: false,
      error: "Rejected message from unauthorized sender.",
      errorCode: "UNTRUSTED_SENDER",
    };
  }

  if (!isValidExtensionMessage(rawMessage)) {
    return {
      ok: false,
      error: "Rejected malformed extension message.",
      errorCode: "INVALID_MESSAGE",
    };
  }

  if (rawMessage.type === "BLOOM_PING") {
    return { ok: true, data: { alive: true } };
  }

  if (rawMessage.type === "BLOOM_CONSUME_PENDING_WORKFLOW") {
    const workflow = await consumePendingWorkflow();
    return { ok: true, data: workflow };
  }

  if (rawMessage.type === "BLOOM_GET_TAB_CONTEXT") {
    let targetTabId = rawMessage.tabId;
    let targetUrl: string | undefined;
    if (targetTabId === undefined) {
      const [activeTab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      targetTabId = activeTab?.id;
      targetUrl = activeTab?.url;
    } else {
      try {
        const tab = await chrome.tabs.get(targetTabId);
        targetUrl = tab?.url;
      } catch {
        return {
          ok: false,
          error: "Unable to read the requested browser tab.",
          errorCode: "TAB_NOT_FOUND",
        };
      }
    }

    if (targetTabId === undefined) {
      return {
        ok: false,
        error: "No active browser tab found.",
        errorCode: "NO_ACTIVE_TAB",
      };
    }

    return captureFromTab(
      targetTabId,
      targetUrl,
      rawMessage.includeFullPage ? "full_page" : "selection"
    );
  }

  if (rawMessage.type === "BLOOM_TRIGGER_ACTION") {
    const workflow: PendingConnectWorkflow = {
      requestId: rawMessage.requestId,
      action: rawMessage.action,
      source: rawMessage.source,
      createdAt: new Date().toISOString(),
    };
    await setActiveSource(rawMessage.source);
    await setPendingWorkflow(workflow);
    if (rawMessage.tabId !== undefined && chrome.sidePanel?.open) {
      try {
        await chrome.sidePanel.open({ tabId: rawMessage.tabId });
      } catch {
        // Pending workflow still stored safely
      }
    }
    return { ok: true, data: workflow };
  }

  return {
    ok: false,
    error: "Unsupported background action.",
    errorCode: "UNSUPPORTED_ACTION",
  };
}

if (typeof chrome !== "undefined" && chrome.runtime) {
  chrome.runtime.onInstalled.addListener(() => {
    registerContextMenus();
  });

  if (chrome.contextMenus?.onClicked) {
    chrome.contextMenus.onClicked.addListener((info, tab) => {
      void handleContextMenuAction(
        String(info.menuItemId),
        info.selectionText,
        tab
      );
    });
  }

  if (chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      void handleRuntimeMessage(message, sender)
        .then(sendResponse)
        .catch((err: unknown) => {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : "Extension background error.",
            errorCode: "BACKGROUND_ERROR",
          });
        });
      return true;
    });
  }
}
