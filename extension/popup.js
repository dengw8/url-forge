// popup.js
import { loadRules } from "./rules.js";

const $ = (id) => document.getElementById(id);

async function renderRules() {
  const rules = await loadRules();
  const list = $("ruleList");
  list.innerHTML = "";
  if (!rules.length) {
    list.innerHTML = '<li class="empty">No rules yet. Click "Manage rules".</li>';
    return;
  }
  for (const r of rules) {
    const li = document.createElement("li");
    li.className = "rule-item" + (r.enabled === false ? " disabled" : "");
    li.innerHTML = `
      <span class="dot ${r.enabled === false ? "off" : "on"}"></span>
      <div class="meta">
        <div class="name">${escapeHtml(r.name || r.id || "(unnamed)")}</div>
        <div class="sub"><code>${escapeHtml(r.pattern)}</code> → <code>${escapeHtml(r.replacement ?? "")}</code> <em>[${r.type || "string"}]</em></div>
      </div>
    `;
    list.appendChild(li);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

$("openOptions").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

$("previewBtn").addEventListener("click", () => {
  const url = $("testInput").value.trim();
  if (!url) return;
  chrome.runtime.sendMessage({ type: "PREVIEW_REWRITE", url }, (resp) => {
    $("testOutput").value = resp?.result ?? "";
  });
});

renderRules();
