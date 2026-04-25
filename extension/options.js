// options.js
import { loadRules, saveRules, DEFAULT_RULES } from "./rules.js";

const $ = (id) => document.getElementById(id);
let rules = [];

function uid() {
  return "r_" + Math.random().toString(36).slice(2, 10);
}

function render() {
  const body = $("ruleBody");
  body.innerHTML = "";
  rules.forEach((r, idx) => {
    const tr = document.createElement("tr");
    tr.dataset.idx = String(idx);
    tr.innerHTML = `
      <td><input type="checkbox" data-k="enabled" ${r.enabled === false ? "" : "checked"} /></td>
      <td><input type="text" data-k="name" value="${attr(r.name)}" placeholder="Rule name" /></td>
      <td>
        <select data-k="type">
          <option value="string" ${r.type !== "regex" ? "selected" : ""}>string</option>
          <option value="regex"  ${r.type === "regex" ? "selected" : ""}>regex</option>
        </select>
      </td>
      <td><input type="text" data-k="pattern" value="${attr(r.pattern)}" spellcheck="false" /></td>
      <td><input type="text" data-k="replacement" value="${attr(r.replacement ?? "")}" spellcheck="false" /></td>
      <td><input type="text" data-k="flags" value="${attr(r.flags ?? "g")}" ${r.type === "regex" ? "" : "disabled"} /></td>
      <td class="actions">
        <button data-a="up"    title="Move up">▲</button>
        <button data-a="down"  title="Move down">▼</button>
        <button data-a="del" class="danger" title="Delete">✕</button>
      </td>
    `;
    body.appendChild(tr);
  });
}

function attr(v) {
  return String(v ?? "").replace(/"/g, "&quot;");
}

function readFromDom() {
  const rows = $("ruleBody").querySelectorAll("tr");
  const next = [];
  rows.forEach((tr) => {
    const idx = Number(tr.dataset.idx);
    const prev = rules[idx] || { id: uid() };
    const get = (k) => tr.querySelector(`[data-k="${k}"]`);
    next.push({
      id: prev.id || uid(),
      name: get("name").value.trim(),
      type: get("type").value,
      pattern: get("pattern").value,
      replacement: get("replacement").value,
      flags: get("flags").value,
      enabled: get("enabled").checked
    });
  });
  rules = next;
}

async function persist(msg = "Saved") {
  readFromDom();
  await saveRules(rules);
  flash(msg);
}

function flash(msg) {
  const el = $("status");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 1200);
}

// Event delegation
$("ruleBody").addEventListener("input", (e) => {
  const t = e.target;
  if (t.matches('[data-k="type"]')) {
    const tr = t.closest("tr");
    tr.querySelector('[data-k="flags"]').disabled = t.value !== "regex";
  }
  persist("Auto-saved");
});

$("ruleBody").addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-a]");
  if (!btn) return;
  const tr = btn.closest("tr");
  const idx = Number(tr.dataset.idx);
  readFromDom();
  if (btn.dataset.a === "del") {
    rules.splice(idx, 1);
  } else if (btn.dataset.a === "up" && idx > 0) {
    [rules[idx - 1], rules[idx]] = [rules[idx], rules[idx - 1]];
  } else if (btn.dataset.a === "down" && idx < rules.length - 1) {
    [rules[idx + 1], rules[idx]] = [rules[idx], rules[idx + 1]];
  }
  await saveRules(rules);
  render();
  flash("Updated");
});

$("addRule").addEventListener("click", async () => {
  readFromDom();
  rules.push({
    id: uid(),
    name: "New rule",
    type: "string",
    pattern: "",
    replacement: "",
    flags: "g",
    enabled: true
  });
  await saveRules(rules);
  render();
});

$("resetBtn").addEventListener("click", async () => {
  if (!confirm("Reset all rules to defaults?")) return;
  rules = JSON.parse(JSON.stringify(DEFAULT_RULES));
  await saveRules(rules);
  render();
  flash("Reset");
});

$("exportBtn").addEventListener("click", () => {
  readFromDom();
  const blob = new Blob([JSON.stringify(rules, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "urlforge-rules.json";
  a.click();
  URL.revokeObjectURL(url);
});

$("importBtn").addEventListener("click", () => $("importFile").click());
$("importFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const txt = await file.text();
    const data = JSON.parse(txt);
    if (!Array.isArray(data)) throw new Error("JSON must be an array");
    rules = data.map((r) => ({ id: r.id || uid(), ...r }));
    await saveRules(rules);
    render();
    flash("Imported");
  } catch (err) {
    alert("Import failed: " + err.message);
  } finally {
    e.target.value = "";
  }
});

$("tRun").addEventListener("click", () => {
  const url = $("tInput").value;
  chrome.runtime.sendMessage({ type: "PREVIEW_REWRITE", url }, (resp) => {
    $("tOutput").value = resp?.result ?? "";
  });
});

(async function init() {
  rules = await loadRules();
  render();
})();
