import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

export function installChromeMock(overrides: Partial<typeof chrome> = {}) {
  const store: Record<string, unknown> = {};
  const chromeMock = {
    runtime: {
      id: "abcdefghijklmnopabcdefghijklmnop",
      onInstalled: { addListener: vi.fn() },
      onMessage: { addListener: vi.fn() },
      sendMessage: vi.fn(async (msg: { type?: string }) => {
        if (msg?.type === "BLOOM_CONSUME_PENDING_WORKFLOW") {
          return { ok: true, data: null };
        }
        return { ok: true };
      }),
      openOptionsPage: vi.fn(),
    },
    storage: {
      local: {
        get: vi.fn(async (key: string | string[]) => {
          if (typeof key === "string") {
            return key in store ? { [key]: store[key] } : {};
          }
          const out: Record<string, unknown> = {};
          for (const k of key) {
            if (k in store) out[k] = store[k];
          }
          return out;
        }),
        set: vi.fn(async (items: Record<string, unknown>) => {
          Object.assign(store, items);
        }),
        remove: vi.fn(async (keys: string | string[]) => {
          const list = Array.isArray(keys) ? keys : [keys];
          for (const k of list) delete store[k];
        }),
      },
      onChanged: {
        addListener: vi.fn(),
        removeListener: vi.fn(),
      },
    },
    tabs: {
      query: vi.fn(async () => [
        {
          id: 42,
          title: "Photosynthesis - Biology Guide",
          url: "https://en.wikipedia.org/wiki/Photosynthesis",
        },
      ]),
      get: vi.fn(async (tabId: number) => ({
        id: tabId,
        title: "Photosynthesis - Biology Guide",
        url: "https://en.wikipedia.org/wiki/Photosynthesis",
      })),
      sendMessage: vi.fn(async (msg: { type?: string }) => {
        if (msg?.type === "BLOOM_CONSUME_PENDING_WORKFLOW") {
          return { ok: true, data: null };
        }
        return { ok: true };
      }),
      create: vi.fn(),
    },
    scripting: {
      executeScript: vi.fn(async () => []),
    },
    contextMenus: {
      removeAll: vi.fn((cb?: () => void) => cb?.()),
      create: vi.fn(),
      onClicked: { addListener: vi.fn() },
    },
    sidePanel: {
      open: vi.fn(async () => {}),
    },
    ...overrides,
  };

  Object.defineProperty(globalThis, "chrome", {
    configurable: true,
    writable: true,
    value: chromeMock,
  });
  return { chromeMock, store };
}
