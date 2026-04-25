// rules.js — Shared rule loader and defaults.

export const DEFAULT_RULES = [
  {
    id: "unicode-ampersand",
    name: "Decode \\u0026 → &",
    type: "string",
    pattern: "\\u0026",
    replacement: "&",
    enabled: true
  },
  {
    id: "unicode-lt",
    name: "Decode \\u003c → <",
    type: "string",
    pattern: "\\u003c",
    replacement: "<",
    enabled: false
  },
  {
    id: "unicode-gt",
    name: "Decode \\u003e → >",
    type: "string",
    pattern: "\\u003e",
    replacement: ">",
    enabled: false
  }
];

/**
 * Load rules from chrome.storage.sync, fall back to defaults.
 * @returns {Promise<Array>}
 */
export async function loadRules() {
  const { rules } = await chrome.storage.sync.get("rules");
  if (Array.isArray(rules)) return rules;
  return DEFAULT_RULES;
}

/**
 * Persist rules to chrome.storage.sync.
 * @param {Array} rules
 */
export async function saveRules(rules) {
  await chrome.storage.sync.set({ rules });
}
