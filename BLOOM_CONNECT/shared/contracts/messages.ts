import type { ConnectFeatureAction, PageSourceContext } from "../types";
import { BLOCKED_URL_PREFIXES, MAX_PAGE_CHARS } from "../constants";

export type ExtensionMessage =
  | { type: "BLOOM_PING"; requestId: string }
  | { type: "BLOOM_CAPTURE_SELECTION"; requestId: string }
  | {
      type: "BLOOM_CAPTURE_PAGE";
      requestId: string;
      maxChars?: number;
    }
  | {
      type: "BLOOM_GET_TAB_CONTEXT";
      requestId: string;
      tabId?: number;
      includeFullPage?: boolean;
    }
  | {
      type: "BLOOM_TRIGGER_ACTION";
      requestId: string;
      action: ConnectFeatureAction;
      source: PageSourceContext;
      tabId?: number;
    }
  | {
      type: "BLOOM_CONSUME_PENDING_WORKFLOW";
      requestId: string;
    };

export interface ExtensionMessageResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  errorCode?: string;
}

const VALID_TYPES = new Set<ExtensionMessage["type"]>([
  "BLOOM_PING",
  "BLOOM_CAPTURE_SELECTION",
  "BLOOM_CAPTURE_PAGE",
  "BLOOM_GET_TAB_CONTEXT",
  "BLOOM_TRIGGER_ACTION",
  "BLOOM_CONSUME_PENDING_WORKFLOW",
]);

const VALID_ACTIONS = new Set<ConnectFeatureAction>([
  "reader",
  "simplify",
  "voice",
  "visual",
  "quiz",
  "words",
  "notes",
  "lens",
]);

export function isSupportedWebUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    return false;
  }
  return !BLOCKED_URL_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

export function isValidExtensionMessage(raw: unknown): raw is ExtensionMessage {
  if (!raw || typeof raw !== "object") return false;
  const msg = raw as Record<string, unknown>;
  if (typeof msg.type !== "string" || !VALID_TYPES.has(msg.type as ExtensionMessage["type"])) {
    return false;
  }
  if (typeof msg.requestId !== "string" || msg.requestId.length < 1 || msg.requestId.length > 100) {
    return false;
  }
  if (msg.type === "BLOOM_CAPTURE_PAGE" && msg.maxChars !== undefined) {
    if (
      typeof msg.maxChars !== "number" ||
      msg.maxChars < 100 ||
      msg.maxChars > MAX_PAGE_CHARS
    ) {
      return false;
    }
  }
  if (msg.type === "BLOOM_TRIGGER_ACTION") {
    if (typeof msg.action !== "string" || !VALID_ACTIONS.has(msg.action as ConnectFeatureAction)) {
      return false;
    }
    const src = msg.source as Record<string, unknown> | undefined;
    if (!src || typeof src.text !== "string" || typeof src.url !== "string") {
      return false;
    }
    if (!isSupportedWebUrl(src.url) || src.text.length > MAX_PAGE_CHARS + 500) {
      return false;
    }
  }
  return true;
}
