import type { ExtensionMessageResponse } from "@connect-shared/contracts/messages";
import type {
  ConnectFeatureAction,
  PageSourceContext,
  PendingConnectWorkflow,
} from "@connect-shared/types";

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function queryActiveTabMeta(): Promise<{
  tabId?: number;
  title: string;
  url: string;
  domain: string;
}> {
  if (typeof chrome === "undefined" || !chrome.tabs?.query) {
    return { title: "", url: "", domain: "" };
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url || "";
  let domain = "";
  try {
    domain = url ? new URL(url).hostname : "";
  } catch {
    domain = "";
  }
  return {
    tabId: tab?.id,
    title: tab?.title || domain || "Current Tab",
    url,
    domain,
  };
}

export async function requestTabCapture(
  includeFullPage: boolean,
  tabId?: number
): Promise<ExtensionMessageResponse<PageSourceContext>> {
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
    return {
      ok: false,
      error: "Chrome extension runtime is not available.",
      errorCode: "NO_CHROME_RUNTIME",
    };
  }
  const res = (await chrome.runtime.sendMessage({
    type: "BLOOM_GET_TAB_CONTEXT",
    requestId: newId(),
    tabId,
    includeFullPage,
  })) as ExtensionMessageResponse<PageSourceContext> | undefined;
  return (
    res ?? {
      ok: false,
      error: "No response received from the extension background worker.",
      errorCode: "NO_RESPONSE",
    }
  );
}

export async function triggerWorkflowInSidePanel(
  action: ConnectFeatureAction,
  source: PageSourceContext,
  tabId?: number
): Promise<ExtensionMessageResponse<PendingConnectWorkflow>> {
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
    return { ok: false, error: "Chrome extension runtime is unavailable." };
  }
  const res = (await chrome.runtime.sendMessage({
    type: "BLOOM_TRIGGER_ACTION",
    requestId: newId(),
    action,
    source,
    tabId,
  })) as ExtensionMessageResponse<PendingConnectWorkflow> | undefined;
  return res ?? { ok: false, error: "No response received from background worker." };
}

export async function consumePendingSidePanelWorkflow(): Promise<PendingConnectWorkflow | null> {
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
    return null;
  }
  try {
    const res = (await chrome.runtime.sendMessage({
      type: "BLOOM_CONSUME_PENDING_WORKFLOW",
      requestId: newId(),
    })) as ExtensionMessageResponse<PendingConnectWorkflow | null> | undefined;
    return res?.ok ? (res.data ?? null) : null;
  } catch {
    return null;
  }
}

export async function openExtensionOptions(): Promise<void> {
  if (typeof chrome !== "undefined" && chrome.runtime?.openOptionsPage) {
    await chrome.runtime.openOptionsPage();
    return;
  }
  window.open("options.html", "_blank", "noopener,noreferrer");
}
