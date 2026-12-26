// Phiên trả lời câu hỏi ngắn: dùng chung cho ôn lại, đầu vào, hỏi đáp và kiểm tra cuối chặng.
import { h, fill, rich, icon, api, action, say } from "./dom.js";
import { codeBlock } from "./code.js";

/** Một câu. `submit(picks)` trả kết quả chấm; `quiet` thì không hiện đúng sai ngay. */
export function question(item, { quiet = false, next, last, onAnswer }) {
  let picks = [];
  const note = h("div", { class: "step__note", "aria-live": "polite" }), row = h("div", { class: "row" });
  const opts = item.options.map((t, k) => h("label", { class: "opt" }, h("input", { type: item.many ? "checkbox" : "radio", name: item.ref, onchange: (e) => { picks = item.many ? (e.target.checked ? [...picks, k] : picks.filter((x) => x !== k)) : [k]; warn.textContent = ""; } }), h("span", {}, rich(t))));
  const warn = h("p", { class: "warn", role: "status" });
  const box = h("fieldset", { class: "step quiz" }, h("legend", { tabindex: "-1" }, rich(item.q)), item.many && h("p", { class: "quiet" }, "Chọn mọi ý đúng."), item.code && codeBlock(item.code), h("div", { class: "opts" }, opts), note, warn, row);

  const answer = async (chosen) => {
    let r;
    try { r = await api("/api/items/check", { ref: item.ref, picks: chosen }); } catch (e) { warn.textContent = `${e.message} Câu trả lời chưa được ghi, bấm lại để gửi.`; return; }
    box.querySelectorAll("input").forEach((x) => { x.disabled = true; });
    const extra = await onAnswer?.(r.ok, { picks: chosen, ...r });
    if (quiet) return next();
    opts.forEach((o, k) => { if (r.right.includes(k)) o.classList.add("is-right"); else if (chosen.includes(k)) o.classList.add("is-wrong"); });
    box.classList.add(r.ok ? "is-ok" : "is-bad");
    fill(note, h("p", { class: "verdict" }, icon(r.ok ? "check" : "x", 18), h("b", {}, r.ok ? "Đúng." : chosen.length ? "Chưa đúng." : "Đáp án được đánh dấu ở trên."), " ", rich(r.why)),
      h("ul", { class: "notes" }, r.notes.map((n, k) => n && (r.right.includes(k) || chosen.includes(k)) && h("li", { class: r.right.includes(k) ? "is-ok" : "is-bad" }, h("b", {}, rich(item.options[k]), ": "), rich(n)))), extra);
    say(r.ok ? "Đúng." : "Chưa đúng.");
    fill(row, next && action(last ? "Xem kết quả" : "Câu tiếp theo", next));
    row.querySelector("button")?.focus();
  };
  fill(row, action(quiet ? (last ? "Nộp bài" : "Câu tiếp theo") : "Trả lời", async () => { if (!picks.length) { warn.textContent = "Chọn một phương án trước."; return; } await answer(picks); }),
    h("button", { class: "btn btn--quiet", type: "button", onclick: () => answer([]) }, quiet ? "Tôi không biết" : "Tôi không nhớ, cho xem đáp án"));
  return box;
}

/** Chạy lần lượt các câu. */
export function runItems(root, items, { quiet, onAnswer, onEnd, title }) {
  const results = [];
  const step = (i) => {
    if (i >= items.length) return onEnd(results);
    const item = items[i];
    fill(root, h("div", { class: "quizbar" }, title && h("h1", {}, title), h("p", {}, `Câu ${i + 1} trên ${items.length}`), h("progress", { max: items.length, value: i, "aria-label": "Tiến độ phiên" })),
      question(item, { quiet, last: i === items.length - 1, next: () => step(i + 1), onAnswer: (ok, r) => { results.push({ item, ok, r }); return onAnswer?.(item, ok, r); } }));
    if (i > 0) root.querySelector("legend")?.focus();
    scrollTo(0, 0);
  };
  step(0);
}
