// background.js — Service Worker (MV3)
// Intercepts top-frame navigations BEFORE the network request is sent,
// applies user-defined rewrite rules, and redirects the tab if the URL changed.

import { loadRules, DEFAULT_RULES } from "./rules.js";

// In-memory cache of rules, refreshed on storage change.
let rulesCache = [];

// Prevent redirect loops: remember the last rewritten URL per tab.
const lastRewrite = new Map(); // tabId -> rewrittenUrl

async function refreshRules() {
  rulesCache = await loadRules();
}

// Initialize on startup / install.
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    // Seed default rules on first install.
    const { rules } = await chrome.storage.sync.get("rules");
    if (!rules) {
      await chrome.storage.sync.set({ rules: DEFAULT_RULES });
    }
  }
  await refreshRules();
});

chrome.runtime.onStartup.addListener(refreshRules);

// Keep cache in sync with storage changes from options/popup pages.
chrome.storage.onChanged.addListener((changes, area) => {
  if ((area === "sync" || area === "local") && changes.rules) {
    rulesCache = changes.rules.newValue || [];
  }
});

// Ensure cache is ready even if the service worker just woke up.
refreshRules();

/**
 * Apply enabled rules to a URL, in order.
 * @param {string} url
 * @returns {string} rewritten URL (may equal original)
 */
function applyRules(url) {
  let out = url;
  for (const rule of rulesCache) {
    if (!rule || rule.enabled === false) continue;
    try {
      if (rule.type === "regex") {
        const flags = rule.flags || "g";
        const re = new RegExp(rule.pattern, flags);
        out = out.replace(re, rule.replacement ?? "");
      } else {
        // Default: plain string replace-all.
        out = out.split(rule.pattern).join(rule.replacement ?? "");
      }
    } catch (e) {
      console.warn("[UrlForge] Rule failed:", rule, e);
    }
  }
  return out;
}

// Only rewrite http/https top-frame navigations.
function isRewritable(url, frameId) {
  if (frameId !== 0) return false;
  return url.startsWith("http://") || url.startsWith("https://");
}

chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  const { tabId, frameId, url } = details;
  if (!isRewritable(url, frameId)) return;

  // Skip if this URL is the result of our own previous rewrite.
  if (lastRewrite.get(tabId) === url) {
    lastRewrite.delete(tabId);
    return;
  }

  const rewritten = applyRules(url);
  if (rewritten && rewritten !== url) {
    lastRewrite.set(tabId, rewritten);
    // Redirect the tab to the rewritten URL. Because onBeforeNavigate fires
    // before the network request, this effectively cancels the original load.
    chrome.tabs.update(tabId, { url: rewritten }).catch((err) => {
      console.warn("[UrlForge] tabs.update failed:", err);
    });
  }
});

// Clean up per-tab state.
chrome.tabs.onRemoved.addListener((tabId) => {
  lastRewrite.delete(tabId);
});

// Message API for popup/options pages (optional convenience).
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "PREVIEW_REWRITE" && typeof msg.url === "string") {
    sendResponse({ result: applyRules(msg.url) });
    return true;
  }
  if (msg?.type === "REFRESH_RULES") {
    refreshRules().then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});
