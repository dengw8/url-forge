# AGENT.md

Guidance for AI coding agents (Claude Code, Cursor, Copilot, etc.) working on this repository.

## Project Overview

**UrlForge** is a Chrome Manifest V3 browser extension that rewrites URLs based on user-defined rules **before** the HTTP request is sent. The canonical use case is decoding `\u0026` → `&` inside URLs that were accidentally JSON-escaped, but rules are fully configurable (string or regex, flags, ordering, enable/disable).

The rewrite happens during `chrome.webNavigation.onBeforeNavigate` on the top frame. When a rule changes the URL, the service worker calls `chrome.tabs.update(tabId, {url})` to redirect the navigation before the network request goes out. A short-lived per-tab cache (`lastRewrite`) prevents redirect loops.

## Directory Layout

```
url-forge/
├── README.md             # User-facing docs
├── AGENT.md              # This file — agent guidance
└── extension/            # The Chrome extension (load this in chrome://extensions)
    ├── manifest.json     # MV3 manifest; declares permissions, SW, popup, options
    ├── background.js     # Service worker: intercepts navigations, applies rules
    ├── rules.js          # ES module: default rules + storage load/save helpers
    ├── popup.html / .js  # Toolbar popup: quick preview + active-rule summary
    ├── options.html / .js# Full rule editor: add/edit/reorder/import/export
    ├── styles.css        # Shared styling for popup + options pages
    └── icons/            # 16/48/128 PNG icons
```

There is **no build step**. The extension loads as-is via `chrome://extensions` → *Load unpacked* → select the `extension/` folder.

## Architecture Notes

- **Manifest V3 service worker** (`background.js`) runs with `"type": "module"`, so it can `import` from `rules.js`.
- **Rule storage** uses `chrome.storage.sync` under key `"rules"`. The in-memory `rulesCache` in the SW is refreshed on `chrome.storage.onChanged` so edits take effect immediately without reinstalling.
- **Rule schema**:
  ```ts
  {
    id: string,               // stable identifier
    name: string,             // human label
    type: "string" | "regex", // how pattern is interpreted
    pattern: string,          // literal string OR regex source
    replacement: string,      // replacement text (supports $1 etc. for regex)
    flags?: string,           // regex flags, default "g"
    enabled: boolean          // toggle without deleting
  }
  ```
- **Rules apply in array order**; reordering in the options page changes precedence.
- **Redirect-loop guard**: the SW remembers the last URL it rewrote per tab and skips reprocessing it when Chrome re-fires `onBeforeNavigate` for the redirected URL.
- **Scope**: only top-frame (`frameId === 0`) `http(s)://` navigations are rewritten. Sub-resources, iframes, and `chrome://` / `about:` URLs are left alone.

## Permissions (manifest.json)

| Permission | Why |
|---|---|
| `storage` | Persist rules across sessions. |
| `webNavigation` | Listen to `onBeforeNavigate`. |
| `tabs` | Call `chrome.tabs.update()` to perform the redirect. |
| `scripting` | Reserved for future DOM-level hooks (not used yet; safe to remove if unneeded). |
| `host_permissions: <all_urls>` | Required so the extension can act on any site the user navigates to. |

If scope needs to be narrowed (enterprise / review friction), replace `<all_urls>` with an explicit allow-list and gate `applyRules` on `new URL(url).hostname`.

## Common Tasks

### Run / reload locally
1. Open `chrome://extensions`, enable *Developer mode*.
2. *Load unpacked* → select the `extension/` directory inside `url-forge/`.
3. After editing code, click the **reload** icon on the extension card.
4. Service worker logs appear under *Inspect views → service worker* (look for the `[UrlForge]` prefix).

### Add a new default rule
Edit `DEFAULT_RULES` in `rules.js`. Existing users will **not** get the new default retroactively (their `storage.sync.rules` is already populated); they can click *Reset to defaults* in options.

### Change the interception point
Current hook is `chrome.webNavigation.onBeforeNavigate`. Alternatives:
- `chrome.declarativeNetRequest` (DNR) — more performant, no SW wake-up, but rules must be static/JSON and regex support is limited. Good fit if rules stabilize.
- `chrome.webRequest.onBeforeRequest` — deprecated for blocking in MV3 for non-enterprise extensions. Avoid.

### Add subframe or sub-resource rewriting
Relax the `frameId !== 0` guard in `background.js` and switch to DNR — `tabs.update` only works for top frames.

## Coding Conventions

- **ES modules** everywhere (`type="module"` on script tags and SW).
- **No external dependencies**. Keep the extension dependency-free; anything added must be vendored.
- **Vanilla DOM APIs** in popup/options — no frameworks.
- **CSS variables** in `styles.css` for theming; keep popup + options visually consistent.
- **Defensive rule application**: wrap each rule in try/catch so a malformed regex never breaks the whole pipeline. Log with `console.warn("[UrlForge] ...")` prefix.
- **IDs**: use the `uid()` helper in `options.js` (`r_` + base36) for new rules.

## Testing Checklist (manual)

Before shipping a change, verify:

- [ ] Navigate to `https://example.com/?x=1\u0026y=2` — address bar should land on `?x=1&y=2`.
- [ ] Disable the default rule → same URL stays unchanged.
- [ ] Add a regex rule `^https://old\.example\.com` → `https://new.example.com` and verify redirect.
- [ ] Enter a malformed regex → options page still saves other rules; SW logs a warning; navigation to unrelated sites is unaffected.
- [ ] Export JSON, reset to defaults, re-import JSON → rule list is restored verbatim.
- [ ] Open two tabs navigating simultaneously → no redirect loop, both arrive correctly.

## Security & Privacy

- The extension reads URLs the user navigates to; **nothing is sent off-device**. No telemetry, no analytics, no remote fetch.
- Rules live in `chrome.storage.sync`, which Chrome syncs across the user's signed-in profile. If rules may contain sensitive patterns, switch to `chrome.storage.local` in `rules.js` (`loadRules` / `saveRules`).
- Regex rules are user-supplied and executed in the SW. Catastrophic backtracking is possible; consider adding a timeout wrapper if rules become shared/untrusted.

## Known Limitations

- `chrome.tabs.update` triggers a second navigation entry in session history; *Back* goes to the rewritten URL, not the original.
- Rules do **not** apply to `fetch`/`XHR` issued by pages, only to user-initiated top-frame navigations. Use DNR for sub-resources.
- Service workers may be evicted; the first navigation after eviction briefly waits for `refreshRules()` to re-populate `rulesCache`.

## Do-Not-Touch List

- `manifest.json` `"manifest_version": 3` — MV2 is no longer accepted by the Chrome Web Store.
- The `lastRewrite` loop-guard logic in `background.js`. Removing it causes infinite redirect loops.
- The `<all_urls>` host permission without also narrowing the `onBeforeNavigate` filter — otherwise rules will silently fail on some sites.

## Release Notes Template

When bumping `manifest.json` `version`:

```
## vX.Y.Z — YYYY-MM-DD
- Added: ...
- Fixed: ...
- Changed: ...
```

Keep the version string `MAJOR.MINOR.PATCH` — Chrome Web Store rejects non-numeric segments.
