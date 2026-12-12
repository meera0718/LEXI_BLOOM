import { apiFetch } from "@frontend/api/client";
import type {
  ConnectActivityItem,
  ConnectCapabilities,
  ConnectCapturedSource,
  ConnectLibraryCategory,
  ConnectLibraryItem,
  ConnectPreferences,
  ConnectSessionItem,
  ConnectUrlFetchResponse,
} from "./connectTypes";

export async function getConnectCapabilities(): Promise<ConnectCapabilities> {
  return apiFetch<ConnectCapabilities>("/connect/capabilities");
}

export async function listConnectSessions(): Promise<{ items: ConnectSessionItem[] }> {
  return apiFetch<{ items: ConnectSessionItem[] }>("/connect/auth/session");
}

export async function disconnectConnectSession(sessionId: string): Promise<void> {
  await apiFetch("/connect/auth/logout", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId }),
  });
}

export async function getConnectPreferences(): Promise<ConnectPreferences> {
  return apiFetch<ConnectPreferences>("/connect/preferences");
}

export async function updateConnectPreferences(
  prefs: ConnectPreferences
): Promise<ConnectPreferences> {
  return apiFetch<ConnectPreferences>("/connect/preferences", {
    method: "PUT",
    body: JSON.stringify(prefs),
  });
}

export async function listCapturedSources(): Promise<{ items: ConnectCapturedSource[] }> {
  return apiFetch<{ items: ConnectCapturedSource[] }>("/connect/sources/captured?limit=15");
}

export async function ingestSourceToReader(payload: {
  title: string;
  source_url: string;
  content: string;
  source_mode: "selected_text" | "full_page";
  source_type?: string;
  adapter_id?: string;
}): Promise<{
  document: { id: string; original_filename: string; processing_status: string };
}> {
  return apiFetch("/connect/sources/ingest-reader", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchPublicWebpageUrl(payload: {
  url: string;
  save_to_reader?: boolean;
}): Promise<ConnectUrlFetchResponse> {
  return apiFetch<ConnectUrlFetchResponse>("/connect/sources/fetch-url", {
    method: "POST",
    body: JSON.stringify({
      url: payload.url,
      save_to_reader: payload.save_to_reader ?? true,
    }),
  });
}

export async function getConnectLibrary(): Promise<{ items: ConnectLibraryItem[] }> {
  return apiFetch<{ items: ConnectLibraryItem[] }>("/connect/library?limit_per_category=12");
}

export async function deleteConnectLibraryItem(
  category: ConnectLibraryCategory,
  itemId: string
): Promise<void> {
  await apiFetch(`/connect/library/${category}/${itemId}`, { method: "DELETE" });
}

export async function listConnectActivity(): Promise<{ items: ConnectActivityItem[] }> {
  return apiFetch<{ items: ConnectActivityItem[] }>("/connect/activity?limit=16");
}
