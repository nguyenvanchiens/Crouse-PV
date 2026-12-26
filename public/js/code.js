// Tô màu cú pháp và ô viết code. Tự viết để không cần thư viện ngoài.
import { h } from "./dom.js";

const KW = {
  csharp: "abstract as async await base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach from get global goto if implicit in init int interface internal is join let lock long namespace new not null object on operator or orderby out override params partial private protected public readonly record ref required return sbyte scoped sealed select set short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using value var virtual void volatile when where while with yield and",
  sql: "add all alter and as asc begin between by case cast check coalesce column commit constraint count create cross default delete desc distinct drop else end exists explain foreign from full group having if in index inner insert into is join key lag lead left like limit max min not null offset on or order outer over partition primary references returning right rollback row_number rows select set sum avg table then top transaction union unique update using values view when where with",
  dockerfile: "FROM AS RUN CMD LABEL EXPOSE ENV ADD COPY ENTRYPOINT VOLUME USER WORKDIR ARG ONBUILD STOPSIGNAL HEALTHCHECK SHELL",
  yaml: "true false null", json: "true false null",
};
const SETS = Object.fromEntries(Object.entries(KW).map(([k, v]) => [k, new Set(v.split(" "))]));
const ALIAS = { cs: "csharp", yml: "yaml", docker: "dockerfile", xml: "xml", csproj: "xml", sh: "bash" };
const RULES = {
  csharp: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("""[\s\S]*?"""|\$?@?"(?:\\.|""|[^"\\\n])*"|'(?:\\.|[^'\\\n])+')|(\b\d[\d_.]*[a-zA-Z]*\b)|([A-Za-z_]\w*)/g,
  sql: /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*')|(\b\d[\d.]*\b)|([A-Za-z_]\w*)/g,
  dockerfile: /(#[^\n]*)|("(?:\\.|[^"\\\n])*")|(\b\d+\b)|([A-Za-z_]+)/g,
  yaml: /(#[^\n]*)|("(?:\\.|[^"\\\n])*"|'[^'\n]*')|(\b\d[\d.]*\b)|([A-Za-z_][\w.-]*(?=\s*:)|[A-Za-z_]\w*)/g,
  json: /(\/\/[^\n]*)|("(?:\\.|[^"\\\n])*")|(-?\b\d[\d.]*\b)|([A-Za-z_]\w*)/g,
  xml: /(<!--[\s\S]*?-->)|("[^"\n]*")|(\b\d[\d.]*\b)|(<\/?[\w.:-]+|\/?>)/g,
};

export function highlight(text, lang = "csharp") {
  const key = ALIAS[lang] ?? lang, re = RULES[key], out = document.createDocumentFragment();
  if (!re) { out.append(text); return out; }
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) out.append(text.slice(at, m.index));
    const word = m[4], tail = text[m.index + m[0].length];
    let cls = m[1] ? "c" : m[2] ? "s" : m[3] ? "n" : null;
    if (word) {
      if (key === "xml") cls = "k";
      else if (key === "yaml") cls = tail === ":" ? "t" : SETS.yaml.has(word) ? "k" : null;
      else if (SETS[key]?.has(key === "sql" ? word.toLowerCase() : word)) cls = "k";
      else if (key === "csharp" && /^[A-Z]/.test(word)) cls = tail === "(" ? "f" : "t";
      else if (key === "csharp" && tail === "(") cls = "f";
    }
    out.append(cls ? h("span", { class: `tk-${cls}` }, m[0]) : m[0]);
    at = m.index + m[0].length;
  }
  out.append(text.slice(at));
  return out;
}

export const codeBlock = (text, lang = "csharp", label) => h("pre", { class: "code", tabindex: "0", role: "region", "aria-label": label ?? "Đoạn code" }, h("code", {}, highlight(String(text).replace(/\s+$/, ""), lang)));

/** Ô viết code: số dòng, thụt lề, tô màu, đánh dấu dòng lỗi. */
export function editor({ value, lang, label, onChange }) {
  const area = h("textarea", { class: "ed__in", spellcheck: "false", autocapitalize: "off", autocomplete: "off", autocorrect: "off", wrap: "off", "aria-label": `${label}. Nhấn Esc rồi Tab để ra khỏi ô.` });
  const view = h("pre", { class: "ed__view", "aria-hidden": "true" }), gutter = h("div", { class: "ed__gut", "aria-hidden": "true" });
  let bad = new Set(), leave = false;
  const paint = () => {
    view.replaceChildren(highlight(area.value, lang), "\n");
    const n = area.value.split("\n").length;
    gutter.replaceChildren(...Array.from({ length: n }, (_, i) => h("span", { class: bad.has(i + 1) ? "bad" : null }, i + 1)));
  };
  const changed = () => { bad = new Set(); paint(); onChange?.(area.value); };
  area.value = value; paint();
  area.addEventListener("input", changed);
  const put = (text, from = area.selectionStart, to = area.selectionEnd) => { area.setSelectionRange(from, to); if (!document.execCommand("insertText", false, text)) { area.setRangeText(text, from, to, "end"); changed(); } };
  area.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { leave = true; return; }
    if (e.key === "Tab" && !leave && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      const s = area.selectionStart, t = area.selectionEnd, from = area.value.lastIndexOf("\n", s - 1) + 1;
      if (s === t && !e.shiftKey) return put("    ");
      const block = area.value.slice(from, t), next = e.shiftKey ? block.replace(/^ {1,4}/gm, "") : block.replace(/^/gm, "    ");
      if (next !== block) { put(next, from, t); area.setSelectionRange(s === t ? Math.max(from, s - (block.length - next.length)) : from, from + next.length); }
      return;
    }
    if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.isComposing) {
      const before = area.value.slice(area.value.lastIndexOf("\n", area.selectionStart - 1) + 1, area.selectionStart);
      const pad = before.match(/^\s*/)[0] + (/[{([]\s*$/.test(before) ? "    " : "");
      if (pad) { e.preventDefault(); put(`\n${pad}`); }
    }
    leave = e.key === "Shift" ? leave : false;
  });
  return {
    el: h("div", { class: "ed" }, gutter, h("div", { class: "ed__body" }, view, area)),
    get value() { return area.value; },
    set(v) { area.value = v; changed(); },
    mark(rows) { bad = new Set(rows); paint(); },
    goto(row) { const at = area.value.split("\n").slice(0, row - 1).join("\n").length + (row > 1 ? 1 : 0); area.focus(); area.setSelectionRange(at, at); gutter.children[row - 1]?.scrollIntoView({ block: "center" }); },
  };
}
