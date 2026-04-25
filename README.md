<div align="center">

# 🔨 UrlForge

**Forge your URLs before they leave your browser.**

A lightweight Chrome extension that rewrites URLs with your own rules — *before* the HTTP request is sent.
Perfect for decoding JSON-escaped links (`\u0026` → `&`), stripping tracking parameters, redirecting old hosts, and taming ugly URLs in general.

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![No Dependencies](https://img.shields.io/badge/deps-zero-brightgreen)](#)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-blueviolet)](#contributing)

</div>

---

## What it does

You type or click a URL. UrlForge intercepts the navigation, runs it through your rules, and — if a rule fires — redirects the tab to the rewritten URL **before the original request is ever sent**.

```
Original:    https://example.com/?x=1\u0026y=2\u0026z=3
UrlForge →   https://example.com/?x=1&y=2&z=3
```

No server request to the broken URL. No redirect chain. Just the clean URL you actually wanted.

## Features

- 🔨 **Pre-request rewriting** — rules run inside `webNavigation.onBeforeNavigate`, so the network request never goes to the wrong URL.
- 🧩 **String or Regex rules** — literal replacement for simple fixes, full regex (with `$1` capture groups) for power users.
- 🎛 **Visual rule editor** — add, reorder, toggle, and delete rules from the options page. No JSON editing required.
- 🔁 **Import / Export** — share rule sets as JSON files.
- 🧪 **Live preview** — paste any URL into the popup and see what it would become, without navigating.
- ☁️ **Synced across devices** — rules live in `chrome.storage.sync` by default.
- 🕵️ **Zero telemetry, zero dependencies** — 100% local, ~100 lines of service worker code. [Read it yourself.](./extension/background.js)
- ⚡ **Manifest V3** — future-proof, works in modern Chrome, Edge, Brave, and Arc.

## Installation

### Option A — Load unpacked (recommended for now)

1. [Download the latest release](../../releases) and unzip, **or** `git clone` this repo.
2. Open `chrome://extensions` in Chrome / Edge / Brave / Arc.
3. Toggle **Developer mode** (top-right).
4. Click **Load unpacked** and select the `extension/` folder inside this repo.
5. Pin the UrlForge icon to your toolbar.

### Option B — Chrome Web Store

Coming soon.

## Quick Start

UrlForge ships with three rules pre-configured — one enabled, two ready to toggle on:

| Rule | Pattern | Replacement | Status |
|---|---|---|---|
| Decode `\u0026` → `&` | `\u0026` | `&` | ✅ Enabled |
| Decode `\u003c` → `<` | `\u003c` | `<` | ⬜ Disabled |
| Decode `\u003e` → `>` | `\u003e` | `>` | ⬜ Disabled |

Click the UrlForge icon in your toolbar → **Manage rules** to add your own.

## Rule Examples

Copy any of these into the options page to get started.

### Strip all `utm_*` tracking parameters

| Field | Value |
|---|---|
| Type | `regex` |
| Pattern | `[?&]utm_[^=]+=[^&#]*` |
| Replacement | *(empty)* |
| Flags | `g` |

### Force HTTPS on a specific site

| Field | Value |
|---|---|
| Type | `regex` |
| Pattern | `^http://(www\.)?example\.com` |
| Replacement | `https://$1example.com` |
| Flags | `i` |

### Redirect old host to new host

| Field | Value |
|---|---|
| Type | `regex` |
| Pattern | `^https://old\.company\.com` |
| Replacement | `https://new.company.com` |
| Flags | `g` |

### Remove Medium's `?source=` tag

| Field | Value |
|---|---|
| Type | `regex` |
| Pattern | `\?source=[^&]+&?` |
| Replacement | `?` |
| Flags | `g` |

### Decode percent-encoded ampersand

| Field | Value |
|---|---|
| Type | `string` |
| Pattern | `%26` |
| Replacement | `&` |

## How It Works

```
┌─────────────────┐   onBeforeNavigate    ┌─────────────────────┐
│  User navigates │ ─────────────────────▶│  Service Worker     │
└─────────────────┘                       │  applies rules      │
                                          └──────────┬──────────┘
                                                     │ URL changed?
                                 ┌───────────────────┴────────────────┐
                                 │                                    │
                          yes:  tabs.update()               no: let it go
                                 │                                    │
                                 ▼                                    ▼
                      ┌────────────────────┐              ┌────────────────────┐
                      │ New navigation     │              │ Original request   │
                      │ with rewritten URL │              │ proceeds untouched │
                      └────────────────────┘              └────────────────────┘
```

- Only **top-frame `http(s)://` navigations** are processed. Sub-resources, iframes, and `chrome://` pages are left alone.
- A per-tab loop-guard short-circuits the event loop to prevent redirect cycles.
- Rules apply **in order** — reorder them in the options page to change precedence.

## Project Structure

```
url-forge/
├── README.md             # This file
├── AGENT.md              # Guidance for AI coding agents
└── extension/            # The Chrome extension itself — load this folder
    ├── manifest.json     # MV3 manifest
    ├── background.js     # Service worker — navigation interception
    ├── rules.js          # Rule loader + defaults (ES module)
    ├── popup.html / .js  # Toolbar popup (quick preview + rule summary)
    ├── options.html / .js# Full rule editor
    ├── styles.css        # Shared styling
    └── icons/            # 16 / 48 / 128 PNG icons
```

**Zero build step. Zero dependencies. Just load unpacked.**

## Permissions — Why We Need Them

| Permission | Reason |
|---|---|
| `storage` | Persist your rules across sessions. |
| `webNavigation` | Hook `onBeforeNavigate` — the core of the extension. |
| `tabs` | Call `tabs.update()` to redirect the tab to the rewritten URL. |
| `<all_urls>` | So rules can match any site you visit. Narrow this in `manifest.json` if you only need specific hosts. |

**Privacy promise:** UrlForge never sends your URLs, rules, or any data off your device. There's no analytics, no telemetry, no remote fetch. The entire logic lives in ~100 lines of [`background.js`](./background.js).

## Development

UrlForge is intentionally build-less. Just edit and reload.

```bash
git clone https://github.com/<you>/url-forge.git
cd url-forge
# Edit any file under extension/
# In chrome://extensions, click the ↻ reload button on the UrlForge card
```

Inspect the service worker via `chrome://extensions` → **Service worker** → *Inspect* (logs are prefixed with `[UrlForge]`).

### Manual test checklist

- [ ] Navigate to `https://example.com/?x=1\u0026y=2` → address bar lands on `?x=1&y=2`.
- [ ] Disable the default rule → the same URL stays unchanged.
- [ ] Add a regex rule and verify `$1` capture groups work.
- [ ] Enter a malformed regex → options page still saves; SW logs a warning; unrelated navigations unaffected.
- [ ] Export JSON → Reset → Import JSON → rule list is restored verbatim.

## FAQ

<details>
<summary><strong>Does it work on Firefox?</strong></summary>

Not yet. The codebase is close to compatible — a `browser.*` polyfill plus a small manifest tweak — but it hasn't been officially tested. PRs welcome.
</details>

<details>
<summary><strong>Will the Back button take me to the original URL?</strong></summary>

No. Because UrlForge issues a second navigation via `tabs.update()`, history contains only the rewritten URL. This matches how most redirect extensions behave.
</details>

<details>
<summary><strong>Can I rewrite URLs inside <code>fetch</code> / XHR on the page?</strong></summary>

Not with the current approach. `webNavigation` only covers top-frame navigation. For sub-resource rewriting, use [`declarativeNetRequest`](https://developer.chrome.com/docs/extensions/reference/declarativeNetRequest/) instead — see [`AGENT.md`](./AGENT.md) for notes.
</details>

<details>
<summary><strong>Why not use <code>declarativeNetRequest</code> (DNR) directly?</strong></summary>

DNR is more performant but its regex support is limited and rules must be static JSON. UrlForge prioritizes ergonomic, user-editable rules with full JavaScript regex power.
</details>

<details>
<summary><strong>Are my rules synced across computers?</strong></summary>

Yes — via `chrome.storage.sync` (well within Chrome's per-extension quota for this use case). Switch to `chrome.storage.local` in `rules.js` if you prefer device-local storage.
</details>

<details>
<summary><strong>Why is it called UrlForge?</strong></summary>

Because you're forging URLs to the shape you want — hammering out the bugs, straightening out the escapes, trimming off the tracking scraps. A forge is where raw material becomes the finished tool.
</details>

## Roadmap

- [ ] Chrome Web Store listing
- [ ] Firefox (WebExtensions) port
- [ ] Per-rule domain scoping (`apply on: *.example.com`)
- [ ] Conditional rules (only when URL contains …)
- [ ] Rule presets / community gallery
- [ ] Optional DNR mode for sub-resource rewriting

## Contributing

PRs welcome! Please:

1. Open an issue first for anything larger than a typo.
2. Keep the zero-dependency philosophy — vendor code you can't justify in 20 lines.
3. Run through the manual test checklist before requesting review.
4. AI agents (Copilot, Cursor, Claude Code): start by reading [`AGENT.md`](./AGENT.md).

## License

[MIT](./LICENSE) © 2026 UrlForge contributors

## Acknowledgements

Inspired by [Redirector](https://github.com/einaregilsson/Redirector), [Requestly](https://github.com/requestly/requestly), and every developer who has ever stared at `\u0026` in an address bar and quietly despaired.
