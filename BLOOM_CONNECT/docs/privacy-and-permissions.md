# BLOOM CONNECT Privacy & Permissions

## Manifest V3 Permissions Justification

| Permission / Host | Purpose | Least-Privilege Scope |
| --- | --- | --- |
| `activeTab` | Grants temporary tab access only when the user clicks the extension or invokes a context menu action. | Avoids `<all_urls>` host permission. |
| `scripting` | Injects `content.js` on demand to read explicit user selection or explicitly requested article text. | Never runs passively across unvisited pages. |
| `storage` | Stores signed-in extension session tokens, API base URL, and user reading preferences locally. | No webpage access; not readable by content scripts. |
| `contextMenus` | Registers 7 selection-triggered context menu actions (`Simplify with BLOOM`, `Read with BLOOM`, etc.). | Triggered strictly with `"contexts": ["selection"]`. |
| `sidePanel` | Opens Chrome's Side Panel for multi-feature learning workflows and voice playback. | Chrome 114+ standard panel UI. |
| `host_permissions` | `http://localhost:8000/*`, `http://127.0.0.1:8000/*` for local backend API communication. | Custom production API hosts use `optional_host_permissions` requested explicitly in Settings. |

## Permissions Explicitly NOT Requested
- `history` (browsing history is never read or transmitted)
- `cookies` or `webRequest`
- `<all_urls>` host access

## Privacy Protections Enforced in Code
1. **No Passive Scraping:** No DOM mutation observers or background page capture loops run on webpages.
2. **Sensitive Input Blocking:** `isSensitiveElementFocused()` blocks capture when focus is inside `<input type="password">`, form inputs, `<textarea>`, or `contentEditable` elements.
3. **Restricted Scheme Rejection:** Both extension (`isSupportedWebUrl`) and backend (`validate_source_url`) reject `chrome://`, `chrome-extension://`, `edge://`, `about:`, `file://`, `javascript:`, `data:`, and Chrome Web Store pages.
4. **Honest Truncation & Size Caps:** Selection input is capped at 12,000 characters and full-page extraction at 24,000 characters with explicit UI warnings when truncated.
5. **User Clear Control:** Users can sign out (`POST /api/v1/connect/auth/logout`) and wipe local storage via **Clear Extension Local Data** in Settings.
