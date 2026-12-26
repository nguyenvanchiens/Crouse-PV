// Hiển thị và nộp từng dạng bài thực hành: C#, SQL, từng bước, cấu hình, bài viết, service.
import { h, add, fill, rich, lines, icon, api, action, say } from "./dom.js";
import { codeBlock, editor } from "./code.js";
import * as store from "./store.js";

export const TYPE_NAME = { csharp: "Viết code C#", sql: "Viết SQL", steps: "Phân tích và quyết định", text: "Viết cấu hình", write: "Viết tài liệu", service: "Service chạy thật" };
const UNLOCK = 3; // số lần chưa đạt trước khi được xem lời giải

let labs = null;
export const labInfo = async (fresh) => (labs = !fresh && labs?.ready ? labs : await api("/api/labs"));

/* ---------- Kết quả chấm ---------- */

const table = (t) => h("div", { class: "scroll", tabindex: "0", role: "region", "aria-label": "Kết quả truy vấn" }, h("table", {},
  h("thead", {}, h("tr", {}, t.columns.map((c) => h("th", {}, c)))),
  h("tbody", {}, t.rows.map((r) => h("tr", {}, r.map((v) => h("td", {}, v === null ? h("i", {}, "NULL") : String(v))))))));

function checkRow(c) {
  return h("li", { class: `check ${c.ok ? "is-ok" : "is-bad"}` },
    h("span", { class: "check__mark" }, icon(c.ok ? "check" : "x", 18), h("span", { class: "sr" }, c.ok ? "Đạt:" : "Chưa đạt:")),
    h("div", {},
      h("b", {}, rich(c.name)),
      !c.ok && c.detail && h("pre", { class: "detail" }, c.detail),
      !c.ok && c.why && h("p", {}, rich(c.why)),
      c.table && !c.ok && h("details", {}, h("summary", {}, `Kết quả câu của bạn (${c.table.total} dòng)`), c.table.columns.length ? table(c.table) : h("p", {}, "Không có dòng nào.")),
      c.plan?.length > 0 && h("details", { open: !c.ok }, h("summary", {}, "Kế hoạch thực thi"), h("pre", { class: "detail" }, c.plan.join("\n")))));
}

const HEAD = {
  compile: "Chưa biên dịch được", crashed: "Chương trình dừng giữa chừng", timeout: "Chạy quá thời gian",
  unavailable: "Máy này chưa chạy được lab", setup: "Cần tải EF Core một lần", busy: "Máy đang bận", empty: "Chưa có bài làm", refused: "Lệnh này không được chạy", error: "Chưa chấm được",
};

function resultView(r, ed) {
  const checks = r.checks ?? [], ok = checks.filter((c) => c.ok).length;
  const title = r.passed ? "Đạt mọi tiêu chí" : r.status === "ran" ? `Đạt ${ok} trên ${checks.length} tiêu chí` : HEAD[r.status] ?? "Chưa đạt";
  return h("div", { class: `result ${r.passed ? "is-ok" : "is-bad"}` },
    h("h4", {}, title),
    r.reason && h("p", {}, rich(r.reason)),
    r.crash && h("pre", { class: "detail" }, typeof r.crash === "string" ? r.crash : r.crash.message ?? JSON.stringify(r.crash)),
    r.errors?.length > 0 && h("ul", { class: "errors" }, r.errors.slice(0, 12).map((e) => h("li", {},
      e.file === "Answer.cs" && ed ? h("button", { class: "linkish", type: "button", onclick: () => ed.goto(e.line) }, `Dòng ${e.line}`) : h("b", {}, e.file === "Tests.cs" ? "Phần test gọi code của bạn" : e.file ?? ""),
      " ", e.text, e.code && h("code", { class: "ic" }, e.code)))),
    // Tiêu chí chưa đạt lên trước, vì đó là việc phải làm tiếp
    checks.length > 0 && h("ul", { class: "checks" }, [...checks].sort((a, b) => a.ok - b.ok).map(checkRow)),
    r.output?.trim() && h("details", { open: r.status !== "ran" }, h("summary", {}, "Những gì chương trình in ra"), h("pre", { class: "detail" }, r.output)));
}

/* ---------- Khung chung ---------- */

export function renderPart(id, index, part, { count = 1, onDone, onChange } = {}) {
  const key = `${id}:${index}`;
  const out = h("div", { class: "part__result", "aria-live": "polite" }), after = h("div", { class: "part__after" }), status = h("p", { class: "part__status" });
  const root = h("section", { class: `part part--${part.type}`, id: `part-${index}` });
  const st = () => store.partState(id, index);

  const paintStatus = () => {
    const s = st();
    fill(status, s.ok ? [icon("check", 18), `Đã đạt ở lần ${s.passedTry ?? s.tries}`, s.assisted && ", sau khi xem lời giải"] : s.tries ? `Đã thử ${s.tries} lần, chưa đạt` : "Chưa làm");
    status.className = `part__status ${s.ok ? "is-ok" : s.tries ? "is-bad" : ""}`;
  };

  async function showSolution(open) {
    const s = await api(`/api/solution/${encodeURIComponent(id)}/${index}`);
    fill(after,
      s.debrief && h("div", { class: "debrief" }, h("h4", {}, "Điều cần mang theo"), h("p", {}, rich(s.debrief))),
      s.code && h("details", { open }, h("summary", {}, part.type === "write" ? "Bài mẫu để so sánh" : "Lời giải tham khảo"), codeBlock(s.code, part.type === "csharp" || part.type === "service" ? "csharp" : part.lang ?? (part.type === "sql" ? "sql" : "text"), "Lời giải")),
      s.steps && h("details", { open }, h("summary", {}, "Đáp án từng bước"), h("ol", { class: "answers" }, s.steps.map((x, i) => h("li", {}, answerText(part, x, i), x.why && h("p", {}, rich(x.why)))))),
      s.evidence?.length > 0 && h("p", {}, "Bằng chứng quyết định: ", s.evidence.map((e, i) => [i > 0 && ", ", h("b", {}, e)])));
  }

  const paintAfter = () => {
    const s = st();
    if (s.ok || s.assisted) return void showSolution(false).catch(() => {});
    if (s.tries < UNLOCK) return void fill(after, s.tries > 0 && h("p", { class: "quiet" }, `Lời giải mở sau ${UNLOCK} lần thử chưa đạt, còn ${UNLOCK - s.tries} lần.`));
    fill(after, h("div", { class: "unlock" }, h("p", {}, "Bạn có thể xem lời giải ngay. Bài này sẽ được ghi là có trợ giúp và quay lại sớm hơn trong lịch ôn. Sau khi xem, bạn vẫn phải tự làm đạt."),
      action("Xem lời giải", async () => { store.markAssisted(id, index); paintStatus(); await showSolution(true); }, { kind: "line", busy: "Đang mở…" })));
  };

  /** Gửi bài, ghi kết quả rồi báo cho trang. `view` tự vẽ kết quả; mặc định dùng danh sách tiêu chí. */
  async function submit(send, view) {
    let r;
    try { r = await send(); }
    catch (e) { fill(out, h("div", { class: "result is-bad", role: "alert" }, h("h4", {}, "Chưa gửi được bài"), h("p", {}, e.message), h("p", {}, "Bài làm của bạn vẫn được giữ trong trình duyệt."))); return null; }
    view ? view(r) : fill(out, resultView(r, body.ed));
    // Không tính lượt khi máy bận, thiếu SDK hoặc bài trống: đó không phải lỗi của người học
    if (["ran", "compile", "crashed", "timeout"].includes(r.status) && !r.practice) {
      const fresh = store.recordPart(id, index, r.passed);
      paintStatus(); paintAfter(); onChange?.();
      say(r.passed ? "Đạt mọi tiêu chí." : "Chưa đạt. Xem các tiêu chí bên dưới.");
      if (fresh) onDone?.();
    }
    return r;
  }

  const ctx = { id, index, part, key, out, submit, root };
  const body = { csharp: codePart, sql: codePart, text: codePart, write: writePart, steps: stepsPart, service: servicePart }[part.type](ctx);

  let shown = 0;
  const hintList = h("ol", { class: "hints__list" });
  const hintBtn = part.hints.length > 0 && h("button", { class: "btn btn--quiet", type: "button", onclick: () => {
    hintList.append(h("li", {}, rich(part.hints[shown++])));
    if (shown >= part.hints.length) hintBtn.remove(); else hintBtn.textContent = `Xem gợi ý ${shown + 1} trên ${part.hints.length}`;
  } }, `Xem gợi ý 1 trên ${part.hints.length}`);

  add(root, [
    h("header", { class: "part__head" }, h("h3", {}, count > 1 && `Phần ${index + 1}: `, part.title), h("p", { class: "quiet" }, `${TYPE_NAME[part.type]}, khoảng ${part.minutes} phút`), status),
    h("div", { class: "part__cols" },
      h("div", { class: "part__brief" }, lines(part.brief), body.aside, hintBtn && h("div", { class: "hints" }, hintList, hintBtn)),
      h("div", { class: "part__work" }, body.main, out, after)),
  ]);
  paintStatus(); paintAfter();
  return root;
}

function answerText(part, x, i) {
  const s = part.steps[i];
  if (s.kind === "number") return h("p", {}, h("b", {}, `${x.right} ${s.unit ?? ""}`));
  if (s.kind === "lines") return h("ul", {}, x.right.map((n, k) => h("li", {}, h("b", {}, `Dòng ${n}. `), rich(x.notes?.[k]))));
  if (s.kind === "order") return h("ol", {}, x.right.map((p) => h("li", {}, rich(s.options[p]))));
  return h("ul", {}, x.right.map((p) => h("li", {}, h("b", {}, rich(s.options[p])), x.notes?.[p] && [": ", rich(x.notes[p])])));
}

/* ---------- C#, SQL, cấu hình ---------- */

const RUNNERS = { console: "console", web: "ASP.NET Core", ef: "EF Core và SQLite" };

function codePart({ id, index, part, key, out, submit }) {
  const lang = part.type === "csharp" ? "csharp" : part.type === "sql" ? "sql" : part.lang;
  const ed = editor({ value: store.draft(key) ?? part.starter ?? "", lang, label: "Bài làm", onChange: (v) => store.saveDraft(key, v) });
  const label = part.type === "csharp" ? "Chạy test" : part.type === "sql" ? "Chạy và kiểm tra" : "Kiểm tra";
  const run = async () => {
    if (part.type === "csharp") {
      const info = await labInfo().catch(() => null);
      if (info && (!info.ready || (part.profile === "ef" && !info.profiles?.ef))) return showBlocked(info);
    }
    fill(out, h("p", { class: "running", role: "status" }, part.type === "csharp" ? `Đang biên dịch và chạy test (${RUNNERS[part.profile]}). Lần đầu có thể mất hơn 10 giây.` : "Đang chấm…"));
    const r = await submit(() => api(part.type === "csharp" ? "/api/labs/run" : "/api/check", { id, part: index, answer: ed.value }));
    ed.mark((r?.errors ?? []).filter((e) => e.file === "Answer.cs").map((e) => e.line));
    if (r && !r.passed) out.scrollIntoView({ block: "nearest" });
  };
  function showBlocked(info) {
    if (info.ready && part.profile === "ef") {
      return void fill(out, h("div", { class: "result" }, h("h4", {}, HEAD.setup), h("p", {}, "Bài này chạy EF Core 10 với SQLite. App tải các gói từ nuget.org vào thư mục .labs của dự án, chỉ làm một lần, cần mạng và khoảng một phút."),
        action("Tải EF Core", async () => { const s = await api("/api/labs/setup", { go: true }).catch((e) => ({ ok: false, reason: e.message })); if (s.ok === false) return void fill(out, h("div", { class: "result is-bad" }, h("h4", {}, "Chưa tải được EF Core"), h("p", {}, s.reason))); await labInfo(true); await run(); }, { busy: "Đang tải, khoảng một phút…" })));
    }
    fill(out, h("div", { class: "result" }, h("h4", {}, info.remote ? "Mở trên máy chạy server để làm bài này" : HEAD.unavailable), h("p", {}, info.reason),
      !info.remote && h("p", {}, "Cài .NET SDK 10 tại ", h("a", { href: "https://dotnet.microsoft.com/download/dotnet/10.0", target: "_blank", rel: "noopener" }, "dotnet.microsoft.com"), " rồi khởi động lại NetForge."),
      h("p", {}, "Bạn vẫn viết code ở đây được, bản nháp được giữ trong trình duyệt này."),
      action("Kiểm tra lại", async () => { const i = await labInfo(true); if (i.ready) await run(); else showBlocked(i); }, { kind: "line" })));
  }
  const btn = action(label, run, { busy: part.type === "csharp" ? "Đang chạy…" : "Đang chấm…", ic: "play" });
  ed.el.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); btn.click(); } });
  const reset = h("button", { class: "btn btn--quiet", type: "button", onclick: () => { if (ed.value !== part.starter && confirm("Thay bài làm hiện tại bằng code ban đầu của đề?")) ed.set(part.starter ?? ""); } }, icon("reset", 18), "Về code ban đầu");
  return {
    ed,
    aside: [
      part.schema && h("details", { open: true }, h("summary", {}, "Cấu trúc bảng"), codeBlock(part.schema, "sql", "Cấu trúc bảng")),
      part.sample && h("details", {}, h("summary", {}, "Dữ liệu mẫu"), codeBlock(part.sample, "sql", "Dữ liệu mẫu")),
      part.probe && h("details", {}, h("summary", {}, "Câu đọc lại để chấm"), codeBlock(part.probe, "sql", "Câu đọc lại")),
      part.given && h("details", { open: part.given.split("\n").length <= 30 }, h("summary", {}, "Code cho sẵn, chỉ đọc"), codeBlock(part.given, "csharp", "Code cho sẵn")),
      part.checks?.length > 0 && h("div", {}, h("h4", {}, "Tiêu chí đạt"), h("ul", {}, part.checks.map((c) => h("li", {}, rich(c))))),
      part.tests && h("details", {}, h("summary", {}, "Test sẽ chạy"), codeBlock(part.tests, "csharp", "Test")),
    ],
    main: [ed.el, h("div", { class: "row" }, btn, reset, h("span", { class: "quiet hide-touch" }, "Ctrl+Enter để chạy"))],
  };
}

/* ---------- Từng bước ---------- */

function stepsPart({ id, index, part, key, out, submit, root }) {
  const saved = store.draft(key) ?? {}, answers = saved.answers ?? [], opened = saved.opened ?? [];
  const keep = () => store.saveDraft(key, { answers, opened });
  const boxes = [];

  const steps = part.steps.map((s, i) => {
    const note = h("div", { class: "step__note", "aria-live": "polite" }), name = `${key}-${i}`;
    let body;
    if (s.kind === "one" || s.kind === "many") {
      answers[i] ??= [];
      body = h("div", { class: "opts" }, s.options.map((t, k) => h("label", { class: "opt" },
        h("input", { type: s.kind === "one" ? "radio" : "checkbox", name, checked: answers[i].includes(k), onchange: (e) => { answers[i] = s.kind === "one" ? [k] : e.target.checked ? [...answers[i], k] : answers[i].filter((x) => x !== k); clear(i); keep(); } }),
        h("span", {}, rich(t)))));
    } else if (s.kind === "number") {
      body = h("label", { class: "num" }, h("span", { class: "sr" }, "Kết quả"), h("input", { type: "text", inputmode: "decimal", autocomplete: "off", value: answers[i] ?? "", oninput: (e) => { answers[i] = e.target.value; clear(i); keep(); } }), s.unit && h("span", {}, s.unit));
    } else if (s.kind === "order") {
      if (answers[i]?.length !== s.options.length) answers[i] = s.options.map((_, k) => k);
      const list = h("ol", { class: "order" });
      const move = (at, by) => { const a = answers[i], to = at + by; [a[at], a[to]] = [a[to], a[at]]; clear(i); keep(); draw(); const b = list.children[to].querySelectorAll("button")[by < 0 ? 0 : 1]; (b.disabled ? list.children[to].querySelector("button:not(:disabled)") : b)?.focus(); say(`Đã chuyển tới vị trí ${to + 1}`); };
      const draw = () => fill(list, answers[i].map((k, at) => h("li", {}, h("span", {}, rich(s.options[k])), h("span", { class: "order__btns" },
        h("button", { type: "button", class: "ibtn", disabled: at === 0, "aria-label": `Đưa lên: ${s.options[k]}`, onclick: () => move(at, -1) }, icon("up", 18)),
        h("button", { type: "button", class: "ibtn", disabled: at === answers[i].length - 1, "aria-label": `Đưa xuống: ${s.options[k]}`, onclick: () => move(at, 1) }, icon("down", 18))))));
      draw(); body = list;
    } else {
      answers[i] ??= [];
      const count = h("p", { class: "quiet" });
      const paint = () => { count.textContent = `Đã chọn ${answers[i].length} dòng. Đoạn code có ${s.count} lỗi.`; };
      body = h("div", {}, h("div", { class: "pick", role: "group", "aria-label": "Chọn dòng có lỗi" }, part.code.text.replace(/\s+$/, "").split("\n").map((l, k) => {
        const n = k + 1;
        return h("button", { type: "button", class: "pick__line", "data-n": n, "aria-pressed": String(answers[i].includes(n)), "aria-label": `Dòng ${n}: ${l.trim() || "trống"}`, disabled: !l.trim(), onclick: (e) => {
          const on = answers[i].includes(n); answers[i] = on ? answers[i].filter((x) => x !== n) : [...answers[i], n];
          e.currentTarget.setAttribute("aria-pressed", String(!on)); clear(i); keep(); paint();
        } }, h("span", { class: "pick__n" }, n), h("span", { class: "pick__t" }, l || " "));
      })), count);
      paint();
    }
    const box = h("fieldset", { class: "step" }, h("legend", {}, part.steps.length > 1 && `${i + 1}. `, rich(s.q)), s.kind === "many" && h("p", { class: "quiet" }, "Chọn mọi ý đúng."), s.code && codeBlock(s.code), body, note);
    boxes.push({ box, note });
    return box;
  });
  function clear(i) { boxes[i].box.classList.remove("is-ok", "is-bad"); fill(boxes[i].note); }

  const show = (r) => {
    fill(out);
    if (!r.steps) return void fill(out, resultView(r));
    r.steps.forEach((s, i) => {
      const { box, note } = boxes[i];
      box.classList.toggle("is-ok", s.ok); box.classList.toggle("is-bad", !s.ok);
      const step = part.steps[i];
      fill(note, h("p", { class: "verdict" }, icon(s.ok ? "check" : "x", 18), h("b", {}, s.ok ? "Đúng." : "Chưa đúng."), " ", rich(s.message)),
        s.notes?.length > 0 && h("ul", { class: "notes" }, s.notes.map((n) => h("li", { class: n.ok ? "is-ok" : "is-bad" }, h("b", {}, n.line ? `Dòng ${n.line}${n.label ? `, ${n.label}` : ""}: ` : [rich(step.options[n.i]), ": "]), rich(n.why)))));
    });
    const ok = r.steps.filter((s) => s.ok).length;
    fill(out, h("div", { class: `result ${r.passed ? "is-ok" : "is-bad"}` }, h("h4", {}, r.passed ? "Đúng mọi bước" : `Đúng ${ok} trên ${r.steps.length} bước`), !r.passed && h("p", {}, "Đọc nhận xét ở từng bước rồi sửa lại. Bước nào đúng thì giữ nguyên.")));
    if (!r.passed) boxes[r.steps.findIndex((s) => !s.ok)].box.scrollIntoView({ block: "center" });
  };

  // Bằng chứng mở dần: có hạn mức thì phải chọn xem gì trước, giống lúc xử lý sự cố thật
  const evid = part.evidence?.length > 0 && h("div", { class: "evidence" });
  const drawEvidence = () => {
    const free = !part.budget || store.partState(id, index).tries > 0, left = free ? Infinity : part.budget - opened.length;
    fill(evid, h("h4", {}, "Bằng chứng"), part.budget && h("p", { class: "quiet" }, free ? "Bạn đã nộp một lần nên mở được mọi bằng chứng." : `Mở được ${part.budget} trên ${part.evidence.length} mục trước lần nộp đầu, còn ${left}. Chọn mục giúp loại trừ nhiều giả thuyết nhất.`),
      part.evidence.map((e) => opened.includes(e.id) ? h("details", { open: true }, h("summary", {}, e.title), h("pre", { class: "detail" }, [e.body].flat().join("\n")))
        : h("button", { type: "button", class: "ev", disabled: left <= 0, onclick: () => { opened.push(e.id); keep(); drawEvidence(); } }, e.title)));
  };
  if (evid) drawEvidence();
  const hasLines = part.steps.some((s) => s.kind === "lines");
  return {
    aside: [part.code && !hasLines && codeBlock(part.code.text, part.code.lang), evid],
    main: [steps, h("div", { class: "row" }, action("Nộp bài", async () => { await submit(() => api("/api/check", { id, part: index, answer: answers }), show); if (evid) drawEvidence(); }, { busy: "Đang chấm…" }))],
  };
}

/* ---------- Bài viết ---------- */

function writePart({ id, index, part, key, out, submit }) {
  const saved = store.draft(key) ?? {};
  let text = saved.text ?? part.template ?? "", scores = saved.scores ?? {};
  const keep = () => store.saveDraft(key, { text, scores });
  const area = h("textarea", { class: "prose-in", rows: 22, "aria-label": "Bài viết", value: text, oninput: (e) => { text = e.target.value; keep(); } });
  const max = part.rubric.reduce((a, r) => a + Math.max(...r.levels.map((l) => l.score)), 0);

  const rubric = (model) => {
    const total = h("p", { class: "rubric__sum", "aria-live": "polite" });
    const sum = () => part.rubric.reduce((a, r, i) => a + (scores[i] ?? 0), 0), full = () => part.rubric.every((_, i) => scores[i] != null);
    const paint = () => { total.textContent = full() ? `Tổng ${sum()} trên ${max} điểm. Cần từ ${Math.ceil(max * 0.7)} điểm để đạt.` : "Chấm đủ mọi tiêu chí để có tổng điểm."; };
    paint();
    return [
      h("h4", {}, "Đủ cấu trúc. Giờ tự chấm phần chất lượng"),
      h("p", {}, "App kiểm được bài có đủ các phần, nhưng không đo được lập luận hay dở. Đọc bài mẫu, rồi chấm bài của mình như đang chấm bài đồng nghiệp: chọn mức cao chỉ khi chỉ ra được câu chứng minh nó."),
      model && h("details", { open: true }, h("summary", {}, "Bài mẫu"), h("div", { class: "model" }, model)),
      part.rubric.map((r, i) => h("fieldset", { class: "step" }, h("legend", {}, r.name), h("div", { class: "opts" }, r.levels.map((l) => h("label", { class: "opt" }, h("input", { type: "radio", name: `${key}-r${i}`, checked: scores[i] === l.score, onchange: () => { scores[i] = l.score; keep(); paint(); } }), h("span", {}, h("b", {}, `${l.score} điểm. `), rich(l.text))))))),
      total,
      h("div", { class: "row" }, action("Lưu điểm tự chấm", async () => {
        if (!full()) return void say("Chấm đủ mọi tiêu chí trước.");
        const ok = sum() >= max * 0.7;
        await submit(async () => ({ status: "ran", passed: ok, checks: [] }), () => {
          const old = out.querySelector(".result"); old?.remove();
          out.append(h("div", { class: `result ${ok ? "is-ok" : "is-bad"}` }, h("h4", {}, ok ? `Đạt, ${sum()} trên ${max} điểm tự chấm` : `Chưa đạt, ${sum()} trên ${max} điểm tự chấm`), h("p", {}, ok ? "Đây là điểm bạn tự cho. Nhờ một người có kinh nghiệm đọc bài sẽ cho bạn nhận xét mà app không có." : "Sửa những tiêu chí điểm thấp trong bài, rồi kiểm tra và chấm lại.")));
        });
      }, { busy: "Đang lưu…" }), store.aiOn() && action("Nhờ AI nhận xét", async (b) => {
        const r = await api("/api/review-writing", { id, part: index, answer: text }).catch((e) => ({ summary: e.message }));
        b.closest(".row").after(h("div", { class: "debrief" }, h("h4", {}, "Nhận xét của AI, chỉ để tham khảo"), h("p", {}, r.summary), r.gaps?.length > 0 && h("ul", {}, r.gaps.map((g) => h("li", {}, rich(g))))));
      }, { kind: "line", busy: "AI đang đọc…" })),
    ];
  };

  return {
    aside: [h("h4", {}, "Bài phải có"), h("ul", {}, part.checks.map((c) => h("li", {}, rich(c)))), h("details", {}, h("summary", {}, "Rubric chấm chất lượng"), part.rubric.map((r) => [h("p", {}, h("b", {}, r.name)), h("ul", {}, r.levels.map((l) => h("li", {}, `${l.score} điểm: `, rich(l.text))))]))],
    main: [area, h("div", { class: "row" }, action("Kiểm tra cấu trúc", async () => {
      let r;
      try { r = await api("/api/check", { id, part: index, answer: text }); } catch (e) { return void fill(out, h("p", { role: "alert" }, e.message)); }
      if (!r.passed) return void await submit(async () => r);
      const s = await api(`/api/solution/${encodeURIComponent(id)}/${index}`).catch(() => null);
      fill(out, h("div", { class: "rubric" }, rubric(s?.code)));
    }, { busy: "Đang kiểm tra…" }))],
  };
}

/* ---------- Service của project tổng hợp ---------- */

function servicePart({ id, index, part, key, out, submit }) {
  const port = h("input", { type: "text", inputmode: "numeric", value: store.draft(key)?.port ?? part.port, oninput: (e) => store.saveDraft(key, { port: e.target.value }) });
  const groups = [...new Set(part.checks.map((c) => c.group))];
  const go = async (group) => {
    fill(out, h("p", { class: "running", role: "status" }, "Đang gọi vào service của bạn…"));
    await submit(async () => { const r = await api("/api/labs/run", { id, part: index, port: Number(port.value), group }); return group && group !== part.phases?.at(-1) ? { ...r, practice: true } : r; });
  };
  return {
    aside: [part.contract && [h("h4", {}, "Hợp đồng API"), codeBlock(part.contract, "text", "Hợp đồng API")], groups.map((g) => h("details", {}, h("summary", {}, `${g} (${part.checks.filter((c) => c.group === g).length} tiêu chí)`), h("ul", {}, part.checks.filter((c) => c.group === g).map((c) => h("li", {}, h("b", {}, rich(c.name)), ". ", rich(c.why))))))],
    main: [h("p", {}, "Chạy service bằng ", h("code", { class: "ic" }, `dotnet run --urls http://localhost:${part.port}`), ", rồi nhập cổng và chạy bộ kiểm tra. App chỉ gọi HTTP vào localhost, không đọc code của bạn."),
      h("label", { class: "num" }, h("span", {}, "Cổng"), port),
      part.phases ? h("div", { class: "row" }, part.phases.map((g) => action(g, () => go(g), { kind: g === part.phases.at(-1) ? "primary" : "line", busy: "Đang chạy…" })))
        : [h("div", { class: "row" }, action("Chạy toàn bộ kiểm tra", () => go(), { busy: "Đang chạy, khoảng 30 giây…", ic: "play" })),
          h("p", { class: "quiet" }, "Chạy riêng một nhóm khi đang sửa. Chỉ lượt chạy toàn bộ mới được tính."),
          h("div", { class: "row" }, groups.map((g) => action(g, () => go(g), { kind: "line", busy: "Đang chạy…" })))]],
  };
}
