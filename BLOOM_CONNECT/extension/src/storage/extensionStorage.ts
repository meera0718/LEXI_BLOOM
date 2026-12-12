import {
  DEFAULT_API_BASE_URL,
  DEFAULT_PREFERENCES,
  STORAGE_KEYS,
} from "@connect-shared/constants";
import type {
  ConnectAuthSessionState,
  ConnectPreferences,
  PageSourceContext,
  PendingConnectWorkflow,
} from "@connect-shared/types";

const memoryFallback = new Map<string, unknown>();

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== "undefined" &&
    Boolean(chrome.storage) &&
    Boolean(chrome.storage.local)
  );
}

async function getRaw<T>(key: string): Promise<T | null> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(key);
    return (result[key] as T | undefined) ?? null;
  }
  return (memoryFallback.get(key) as T | undefined) ?? null;
}

async function setRaw<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }
  memoryFallback.set(key, value);
}

async function removeRaw(keys: string[]): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.remove(keys);
    return;
  }
  for (const key of keys) {
    memoryFallback.delete(key);
  }
}

export async function getApiBaseUrl(): Promise<string> {
  const stored = await getRaw<string>(STORAGE_KEYS.API_BASE_URL);
  if (!stored || !stored.trim()) return DEFAULT_API_BASE_URL;
  return stored.trim().replace(/\/+$/, "");
}

export async function setApiBaseUrl(url: string): Promise<string> {
  const normalized = url.trim().replace(/\/+$/, "");
  await setRaw(STORAGE_KEYS.API_BASE_URL, normalized);
  return normalized;
}

export async function getAuthSession(): Promise<ConnectAuthSessionState | null> {
  return getRaw<ConnectAuthSessionState>(STORAGE_KEYS.AUTH_SESSION);
}

export async function setAuthSession(
  session: ConnectAuthSessionState | null
): Promise<void> {
  if (!session) {
    await removeRaw([STORAGE_KEYS.AUTH_SESSION]);
    return;
  }
  await setRaw(STORAGE_KEYS.AUTH_SESSION, session);
}

export async function getStoredPreferences(): Promise<ConnectPreferences> {
  const stored = await getRaw<ConnectPreferences>(STORAGE_KEYS.PREFERENCES);
  return { ...DEFAULT_PREFERENCES, ...(stored ?? {}) };
}

export async function setStoredPreferences(
  prefs: ConnectPreferences
): Promise<void> {
  await setRaw(STORAGE_KEYS.PREFERENCES, prefs);
}

export async function getActiveSource(): Promise<PageSourceContext | null> {
  return getRaw<PageSourceContext>(STORAGE_KEYS.ACTIVE_SOURCE);
}

export async function setActiveSource(
  source: PageSourceContext | null
): Promise<void> {
  if (!source) {
    await removeRaw([STORAGE_KEYS.ACTIVE_SOURCE]);
    return;
  }
  await setRaw(STORAGE_KEYS.ACTIVE_SOURCE, source);
}

export async function getPendingWorkflow(): Promise<PendingConnectWorkflow | null> {
  return getRaw<PendingConnectWorkflow>(STORAGE_KEYS.PENDING_WORKFLOW);
}

export async function setPendingWorkflow(
  workflow: PendingConnectWorkflow | null
): Promise<void> {
  if (!workflow) {
    await removeRaw([STORAGE_KEYS.PENDING_WORKFLOW]);
    return;
  }
  await setRaw(STORAGE_KEYS.PENDING_WORKFLOW, workflow);
}

export async function consumePendingWorkflow(): Promise<PendingConnectWorkflow | null> {
  const pending = await getPendingWorkflow();
  if (pending) {
    await removeRaw([STORAGE_KEYS.PENDING_WORKFLOW]);
  }
  return pending;
}

export async function clearAllExtensionData(): Promise<void> {
  await removeRaw(Object.values(STORAGE_KEYS));
}
