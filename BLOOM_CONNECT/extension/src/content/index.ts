import { isValidExtensionMessage } from "@connect-shared/contracts/messages";
import type { ExtensionMessageResponse } from "@connect-shared/contracts/messages";
import {
  captureUserSelection,
  extractReadableWebpage,
} from "@connect/extraction/webpageExtractor";

/**
 * Privacy-conscious MV3 content script.
 * Injected on explicit user invocation via activeTab/scripting.
 * Never reads passwords, never monitors keystrokes, and never transmits automatically.
 */
(() => {
  const globalFlag = "__bloomConnectContentLoaded";
  if ((window as unknown as Record<string, unknown>)[globalFlag]) {
    return;
  }
  (window as unknown as Record<string, unknown>)[globalFlag] = true;

  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener(
      (
        rawMessage: unknown,
        sender: chrome.runtime.MessageSender,
        sendResponse: (response: ExtensionMessageResponse) => void
      ) => {
        if (sender.id && sender.id !== chrome.runtime.id) {
          sendResponse({
            ok: false,
            error: "Untrusted message sender rejected.",
            errorCode: "UNTRUSTED_SENDER",
          });
          return false;
        }

        if (!isValidExtensionMessage(rawMessage)) {
          sendResponse({
            ok: false,
            error: "Invalid extension message payload.",
            errorCode: "INVALID_MESSAGE",
          });
          return false;
        }

        if (rawMessage.type === "BLOOM_PING") {
          sendResponse({ ok: true, data: { ready: true } });
          return false;
        }

        if (rawMessage.type === "BLOOM_CAPTURE_SELECTION") {
          const result = captureUserSelection(document, window);
          if (result.error || !result.context) {
            sendResponse({
              ok: false,
              error: result.error,
              errorCode: result.errorCode,
            });
            return false;
          }
          sendResponse({ ok: true, data: result.context });
          return false;
        }

        if (rawMessage.type === "BLOOM_CAPTURE_PAGE") {
          const result = extractReadableWebpage(
            document,
            window.location.href,
            rawMessage.maxChars
          );
          if (result.error || !result.context) {
            sendResponse({
              ok: false,
              error: result.error,
              errorCode: result.errorCode,
            });
            return false;
          }
          sendResponse({ ok: true, data: result.context });
          return false;
        }

        return false;
      }
    );
  }
})();
