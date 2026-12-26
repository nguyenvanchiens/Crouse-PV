// Phỏng vấn thử: buổi đầy đủ theo phần, hoặc luyện nhanh theo chủ đề.
// Có AI thì AI chấm. Không có AI thì người học tự đối chiếu với ý chính, và app không đưa ra kết luận tuyển dụng.
import { h, fill, rich, icon, api, action, link, shuffle, loading } from "./dom.js";
import { codeBlock } from "./code.js";
import * as store from "./store.js";

let META, S = null, timer = null;
export const setMeta = (m) => { META = m; };
export const isRunning = () => Boolean(S && !S.done);

const LENGTHS = { short: [30, 0], standard: [60, 1], long: [90, 2] };
// Số câu mỗi phần theo [30, 60, 90 phút]
const PLAN = {
  fresher: { rapid: [6, 10, 14], foundation: [1, 2, 3], deep: [2, 4, 6], design: [0, 0, 0], behavioral: [1, 2, 3] },
  junior: { rapid: [5, 9, 13], foundation: [1, 2, 3], deep: [2, 4, 6], design: [0, 0, 0], behavioral: [1, 2, 3] },
  middle: { rapid: [4, 8, 12], foundation: [1, 2, 3], deep: [2, 4, 6], design: [1, 1, 2], behavioral: [1, 2, 3] },
  senior: { rapid: [3, 7, 10], foundation: [1, 2, 2], deep: [2, 3, 5], design: [1, 2, 3], behavioral: [1, 2, 3] },
  lead: { rapid: [3, 6, 9], foundation: [1, 1, 2], deep: [2, 3, 4], design: [1, 2, 3], behavioral: [1, 3, 4] },
};
const ROUNDS = {
  intro: ["Làm quen", (s) => `Chào bạn, mình là Minh, Tech Lead của team. Buổi hôm nay khoảng ${s.minutes} phút, gồm ${s.rounds.length} phần. Mình bắt đầu bằng phần làm quen nhé.`],
  rapid: ["Hỏi nhanh kiến thức", () => "Cảm ơn bạn. Giờ mình hỏi nhanh một loạt câu kiến thức. Mỗi câu bạn trả lời ngắn gọn trong khoảng một phút thôi."],
  foundation: ["Kiến thức nền", () => "Ok. Giờ mình đưa vài tình huống cơ bản để xem nền tảng của bạn chắc tới đâu."],
  deep: ["Tình huống chuyên sâu", () => "Tiếp theo là phần chính. Mình đưa ra vài tình huống production và sẽ hỏi sâu vào cách bạn xử lý."],
  design: ["Thiết kế hệ thống", () => "Giờ mình chuyển sang thiết kế hệ thống. Không có đáp án duy nhất, mình muốn nghe cách bạn làm rõ yêu cầu và cân nhắc trade-off."],
  behavioral: ["Hành vi và làm việc nhóm", () => "Phần này về cách bạn làm việc. Bạn kể một tình huống cụ thể đã xảy ra, đừng nói chung chung nhé."],
  closing: ["Câu hỏi của bạn", () => "Mình hỏi xong rồi. Bạn có câu hỏi gì cho mình hoặc cho team không?"],
};
const FOLLOW = new Set(["intro", "deep", "design"]);
const NEXT = ["Câu tiếp theo nhé.", "Ok, cảm ơn bạn. Mình chuyển sang tình huống khác.", "Mình hỏi thêm một tình huống nữa.", "Được rồi, sang câu tiếp nhé."];
const PRESS = ["Mình hỏi thêm một chút về ý bạn vừa nói.", "Chỗ này mình muốn đào sâu thêm.", "Bạn nói rõ hơn phần này được không?"];
const HIRE = [
  [8, "Strong hire", "Rất phù hợp với chặng này. Bạn trả lời có chiều sâu và chịu được câu hỏi vặn."],
  [6.5, "Hire", "Đạt chuẩn chặng này. Vẫn còn vài chỗ nên củng cố trước khi đi phỏng vấn thật."],
  [5, "Lean no hire", "Còn thiếu so với chuẩn chặng này. Interviewer thật nhiều khả năng sẽ chưa chọn."],
  [0, "No hire", "Chưa đạt chặng này. Hãy học lại các phần có điểm thấp rồi thử lại."],
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const levelOf = (id) => META.levels.find((l) => l.id === id);
const avg = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);

function spread(level, n, used) {
  const chapters = shuffle(store.levelModules(level).map((m) => shuffle(m.lessons.map((x) => x.id).filter((id) => !used.has(id)))));
  const out = [];
  while (out.length < n && chapters.some((c) => c.length)) for (const c of chapters) if (c.length && out.length < n) out.push(c.shift());
  out.forEach((id) => used.add(id));
  return out;
}
function plan(level, length) {
  const at = META.levels.findIndex((l) => l.id === level), prev = META.levels[Math.max(0, at - 1)].id, k = LENGTHS[length][1], c = PLAN[level], used = new Set();
  const iv = (kind, n) => { const ids = shuffle(META.interview.items.filter((x) => x.kind === kind && x.levels.includes(level)).map((x) => x.id)).slice(0, n); ids.forEach((id) => used.add(id)); return ids; };
  return [["intro", iv("intro", 1)], ["rapid", iv("rapid", c.rapid[k])], ["foundation", spread(prev, c.foundation[k], used)], ["deep", spread(level, c.deep[k], used)], ["design", iv("design", c.design[k])], ["behavioral", iv("behavioral", c.behavioral[k])], ["closing", iv("closing", 1)]].filter(([, ids]) => ids.length).map(([key, ids]) => ({ key, ids }));
}

/* ---------- Chuẩn bị ---------- */

export function setup(root, wanted) {
  stop(); S = null;
  const ai = META.aiEnabled, last = store.pref("nf-last-level", "junior");
  const f = { level: levelOf(wanted)?.id ?? (levelOf(last) ? last : "junior"), kind: store.pref("nf-last-kind", "full") === "quick" ? "quick" : "full", length: "standard", hide: false, mode: ai && store.pref("nf-last-mode", "bank") === "ai" ? "ai" : "bank", count: 5, timer: 0, topics: null };
  const err = h("p", { class: "warn", role: "alert" }), preview = h("div", { class: "box" }), fields = h("div", {});
  const radio = (name, list, on = () => {}) => h("div", { class: "seg" }, list.map(([v, t, d, off]) => h("label", { class: "opt" }, h("input", { type: "radio", name, checked: f[name] === v, disabled: off, onchange: () => { f[name] = v; on(); } }), h("span", {}, h("b", {}, t), d && h("small", {}, d)))));
  const drawPreview = () => { const p = plan(f.level, f.length), n = p.reduce((a, r) => a + r.ids.length, 0), q = p.filter((r) => FOLLOW.has(r.key)).reduce((a, r) => a + r.ids.length, 0); fill(preview, h("h3", {}, `Kế hoạch buổi ${LENGTHS[f.length][0]} phút`), h("p", {}, `${n} câu chính, thêm tối đa ${q} câu hỏi vặn.`), h("ol", {}, p.map((r) => h("li", {}, `${ROUNDS[r.key][0]}${r.key === "closing" ? "" : `, ${r.ids.length} câu`}`)))); };
  const draw = () => {
    if (f.kind === "full") {
      drawPreview();
      return fill(fields, h("fieldset", {}, h("legend", {}, "Thời lượng"), radio("length", [["short", "30 phút"], ["standard", "60 phút"], ["long", "90 phút"]], drawPreview)), h("label", { class: "opt" }, h("input", { type: "checkbox", checked: f.hide, onchange: (e) => { f.hide = e.target.checked; } }), h("span", {}, h("b", {}, "Giấu nhận xét tới cuối buổi"), h("small", {}, "Giống phỏng vấn thật: trả lời xong là sang câu tiếp theo."))), preview);
    }
    const mods = store.levelModules(f.level); f.topics = new Set(mods.map((m) => m.topic));
    fill(fields, h("fieldset", {}, h("legend", {}, "Chủ đề"), h("div", { class: "seg" }, mods.map((m) => h("label", { class: "opt" }, h("input", { type: "checkbox", checked: true, onchange: (e) => { e.target.checked ? f.topics.add(m.topic) : f.topics.delete(m.topic); err.textContent = ""; } }), h("span", {}, m.name))))),
      h("fieldset", {}, h("legend", {}, "Số câu"), radio("count", [[3, "3"], [5, "5"], [10, "10"]])),
      h("fieldset", {}, h("legend", {}, "Thời gian mỗi câu"), radio("timer", [[0, "Không giới hạn"], [3, "3 phút"], [5, "5 phút"], [10, "10 phút"]])),
      h("fieldset", {}, h("legend", {}, "Nguồn câu hỏi"), radio("mode", [["bank", "Tình huống trong khóa học"], ["ai", "AI ra câu mới", ai ? "Mỗi lần một câu khác." : "Cần bật AI trên server.", !ai]])));
  };
  const start = () => {
    store.setPref("nf-last-level", f.level); store.setPref("nf-last-kind", f.kind);
    const base = { level: f.level, items: [], done: false, startedAt: Date.now(), hide: false, note: "" };
    if (f.kind === "full") {
      const rounds = plan(f.level, f.length), min = LENGTHS[f.length][0];
      S = { ...base, mode: "interview", hide: f.hide, rounds, queue: rounds.flatMap((r) => r.ids), roundOf: rounds.flatMap((r, i) => r.ids.map(() => i)), minutes: min, deadline: Date.now() + min * 60_000 };
      S.count = S.queue.length;
    } else {
      if (!f.topics.size) { err.textContent = "Chọn ít nhất một chủ đề."; return; }
      store.setPref("nf-last-mode", f.mode);
      const topics = shuffle([...f.topics]);
      if (f.mode === "ai") S = { ...base, mode: "ai", topics, count: f.count, timerMin: f.timer };
      else { const pool = shuffle(store.levelModules(f.level).filter((m) => f.topics.has(m.topic)).flatMap((m) => m.lessons.map((x) => x.id))).slice(0, f.count); S = { ...base, mode: "bank", queue: pool, count: pool.length, timerMin: f.timer, note: pool.length < f.count ? `Các chủ đề đã chọn chỉ có ${pool.length} bài nên buổi này có ${pool.length} câu.` : "" }; }
    }
    room(root);
  };
  draw();
  fill(root, h("div", { class: "page narrow" }, h("h1", {}, "Phỏng vấn thử"), h("p", { class: "lead" }, "Luyện nói và viết câu trả lời dưới áp lực thời gian. Buổi phỏng vấn không tính vào hoàn thành bài."),
    h("p", { class: "note" }, ai ? "AI chấm từng câu và hỏi vặn dựa trên câu trả lời của bạn. Câu trả lời được gửi tới Anthropic để chấm." : "Server chưa bật AI. Sau mỗi câu, bạn tự đối chiếu với các ý chính và đáp án câu hỏi vặn. App không đưa ra điểm tuyển dụng trong chế độ này."),
    h("fieldset", {}, h("legend", {}, "Chặng"), radio("level", META.levels.map((l) => [l.id, l.name, l.years]), draw)),
    h("fieldset", {}, h("legend", {}, "Hình thức"), radio("kind", [["full", "Buổi đầy đủ", "Đi qua mọi phần như phỏng vấn thật."], ["quick", "Luyện nhanh", "Vài câu theo chủ đề bạn chọn."]], draw)),
    fields, err, h("div", { class: "row" }, action("Bắt đầu", start))));
}

/* ---------- Phòng phỏng vấn ---------- */

export function stop() { clearInterval(timer); timer = null; }
const cur = () => S.items.at(-1);
const itemScore = (i) => { const m = i.result?.score ?? 0, f = i.followUp?.result?.score; return typeof f === "number" ? Math.round((m * 0.7 + f * 0.3) * 10) / 10 : m; };

function room(root) {
  const sess = S;
  const clock = h("span", { class: "clock", role: "timer" }), bar = h("p", {}), warn = h("p", { class: "note", role: "status", hidden: true }), body = h("div", {});
  const alive = () => S === sess && !sess.done;
  const tell = (t) => { warn.textContent = t; warn.hidden = !t; };
  fill(root, h("div", { class: "page narrow" }, h("header", { class: "roombar" }, h("div", {}, h("h1", {}, `Phỏng vấn ${levelOf(sess.level).name}`), bar), clock, h("button", { class: "btn btn--quiet", type: "button", onclick: () => { const c = cur(); if (c && !c.result) sess.items.pop(); if (!sess.items.length) return void setup(root); if (confirm("Kết thúc và xem tổng kết các câu đã trả lời?")) finish(); } }, "Kết thúc")), warn, body));
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  let form = null;

  const startClock = () => {
    if (sess.mode === "interview") {
      if (timer) return;
      const t = () => { const left = Math.max(0, Math.round((sess.deadline - Date.now()) / 1000)); clock.textContent = `Còn ${fmt(left)}`; clock.classList.toggle("is-low", left <= 300); if (!left) { stop(); sess.timeUp = true; tell("Hết thời gian của buổi phỏng vấn. Buổi sẽ tổng kết sau câu trả lời này."); } };
      t(); timer = setInterval(t, 1000);
      return;
    }
    stop(); if (!sess.timerMin) return void (clock.textContent = "");
    const end = Date.now() + sess.timerMin * 60_000;
    const t = () => { const left = Math.max(0, Math.round((end - Date.now()) / 1000)); clock.textContent = fmt(left); clock.classList.toggle("is-low", left <= 30); if (!left) { stop(); tell("Hết giờ cho câu này."); form?.timeUp(); } };
    t(); timer = setInterval(t, 1000);
  };
  const stopQuestion = () => { if (sess.mode !== "interview") { stop(); clock.textContent = ""; } };

  async function next() {
    if (!alive()) return;
    if (sess.items.length >= sess.count || sess.timeUp) return finish();
    const i = sess.items.length; form = null;
    bar.textContent = sess.mode === "interview" ? `Phần ${sess.roundOf[i] + 1} trên ${sess.rounds.length}: ${ROUNDS[sess.rounds[sess.roundOf[i]].key][0]}` : `Câu ${i + 1} trên ${sess.count}`;
    tell(i === 0 ? sess.note : "");
    fill(body, loading(sess.mode === "ai" ? "Interviewer đang soạn câu hỏi…" : "Đang tải câu hỏi…"));
    try {
      const seen = sess.items.map((x) => x.question);
      const q = await api("/api/question", sess.mode === "ai" ? { level: sess.level, topic: sess.topics[i % sess.topics.length], asked: seen.map((x) => x.title), askedIds: seen.map((x) => x.id) } : { mode: "bank", level: sess.level, id: sess.queue[i] });
      if (!alive()) return;
      if (q.warning) tell(q.warning);
      sess.items.push({ question: q, answer: "", result: null, followUp: null });
      ask(q, false);
    } catch (e) {
      if (!alive()) return;
      fill(body, h("div", { class: "state state--error", role: "alert" }, h("p", {}, e.message), h("div", { class: "row" }, action("Thử lại", next), sess.items.length > 0 && action("Tổng kết các câu đã có", finish, { kind: "line" }))));
    }
  }

  function ask(q, isFollow) {
    const it = cur(), iv = sess.mode === "interview", i = sess.items.length - 1, closing = q.kind === "closing";
    const first = iv && (i === 0 || sess.roundOf[i - 1] !== sess.roundOf[i]);
    const area = h("textarea", { class: "prose-in", rows: q.kind === "rapid" && !isFollow ? 5 : 9, "aria-label": "Câu trả lời", placeholder: q.kind === "rapid" && !isFollow ? "Trả lời ngắn gọn, 2 tới 4 câu" : "Trình bày như đang nói với interviewer: chẩn đoán, giải pháp, trade-off, công cụ sẽ dùng" });
    const send = action(sess.hide ? "Trả lời" : "Nộp câu trả lời", submit, { busy: META.aiEnabled ? "Đang chấm…" : "Đang gửi…" });
    const skip = h("button", { class: "btn btn--quiet", type: "button", onclick: () => give() }, isFollow ? "Bỏ qua câu hỏi vặn" : closing ? "Mình không có câu hỏi" : "Tôi chưa trả lời được");
    area.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send.click(); } });
    fill(body, iv && h("p", { class: "speaker" }, h("b", {}, "Minh, interviewer"), isFollow ? pick(PRESS) : first ? ROUNDS[sess.rounds[sess.roundOf[i]].key][1](sess) : pick(NEXT)),
      h("article", { class: "prose" }, h("h2", { tabindex: "-1" }, isFollow ? "Câu hỏi vặn" : q.title), q.origin && !isFollow && h("p", { class: "quiet" }, "Từng được hỏi thật: ", h("a", { href: q.origin.url, target: "_blank", rel: "noopener" }, q.origin.label)), !isFollow && q.scenario && h("p", {}, rich(q.scenario)), !isFollow && q.code && codeBlock(q.code), h("p", { class: "ask" }, rich(q.question))),
      area, h("div", { class: "row" }, send, skip, h("span", { class: "quiet hide-touch" }, "Ctrl+Enter để nộp")));
    body.querySelector("h2").focus({ preventScroll: true }); scrollTo(0, 0);
    startClock();
    form = { timeUp: () => (area.value.trim() ? send.click() : give()) };

    async function submit() {
      const answer = area.value.trim();
      if (!answer) return void area.focus();
      stopQuestion();
      let r;
      try {
        r = closing && !isFollow ? { score: null, verdict: "noted", summary: "Cảm ơn bạn đã đặt câu hỏi." }
          : await api("/api/evaluate", { level: sess.level, answer, isFollowUp: isFollow, question: isFollow ? { ...q, scenario: `Câu gốc: ${it.question.question}\nỨng viên đã trả lời: ${it.answer.slice(0, 1500)}`, followOf: it.question.id } : q });
      } catch (e) { if (alive()) tell(`Chưa chấm được: ${e.message} Câu trả lời vẫn còn, bấm nộp lại.`); return; }
      if (!alive()) return;
      done(answer, r);
    }
    function give() { stopQuestion(); done("", { score: closing || (isFollow && !META.aiEnabled) || !META.aiEnabled ? null : 0, verdict: "skipped", summary: "", skipped: true, points: [] }); }
    async function done(answer, r) {
      if (isFollow) Object.assign(it.followUp, { answer, result: r }); else Object.assign(it, { answer, result: r });
      if (r.verdict === "skipped" && !isFollow && !META.aiEnabled && !closing) { try { it.result = { ...await api("/api/evaluate", { level: sess.level, question: q, answer: "-", isFollowUp: false }), skipped: true }; it.result.summary = ""; it.result.points.forEach((p) => { p.mentioned = false; }); } catch { /* không lấy được ý chính thì vẫn đi tiếp */ } if (!alive()) return; }
      if (sess.hide || closing) return go(isFollow);
      feedback(it, isFollow);
    }
  }

  const canFollow = (it) => it.result.followUp && !it.result.skipped && it.question.kind !== "closing" && (sess.mode !== "interview" || (FOLLOW.has(sess.rounds[sess.roundOf[sess.items.length - 1]].key) && sess.deadline - Date.now() > 120_000));
  const follow = (it) => { it.followUp = { question: { id: `${it.question.id}-fu`, topic: it.question.topic, title: `Hỏi vặn: ${it.question.title}`, question: it.result.followUp, points: [] }, answer: "", result: null }; ask(it.followUp.question, true); };
  const go = (wasFollow) => { const it = cur(); if (!wasFollow && !sess.timeUp && canFollow(it) && sess.mode === "interview") return follow(it); next(); };

  function feedback(it, isFollow) {
    fill(body, h("article", { class: "prose" }, h("h2", { tabindex: "-1" }, isFollow ? "Câu hỏi vặn" : it.question.title), h("p", { class: "ask" }, rich(isFollow ? it.followUp.question.question : it.question.question)), verdict(isFollow ? it.followUp : it)),
      h("div", { class: "row" }, !isFollow && canFollow(it) && action("Nhận câu hỏi vặn", () => follow(it)), action(sess.items.length >= sess.count || sess.timeUp ? "Xem tổng kết" : "Câu tiếp theo", next, { kind: !isFollow && canFollow(it) ? "line" : "primary" })));
    body.querySelector("h2").focus({ preventScroll: true }); scrollTo(0, 0);
  }

  function finish() { stop(); sess.done = true; sess.items = sess.items.filter((i) => i.result); report(root, sess); }
  next();
}

/** Nhận xét một câu: điểm của AI, hoặc danh sách ý để tự đối chiếu. */
function verdict({ answer, result: r }, onTick) {
  const out = [answer ? h("blockquote", {}, answer) : h("p", { class: "quiet" }, "Bạn đã bỏ qua câu này.")];
  if (typeof r.score === "number" && !r.skipped) out.push(h("p", { class: "score" }, h("b", {}, `${r.score}/10`), " ", r.summary));
  else if (r.summary) out.push(h("p", {}, r.summary));
  if (r.points?.length) out.push(h("h3", {}, "Tự đối chiếu"), h("p", { class: "quiet" }, "Đánh dấu ý bạn đã nói được và nói đúng. Các ý được đánh dấu sẵn chỉ vì câu trả lời có từ khóa liên quan, hãy kiểm lại."), h("div", { class: "opts" }, r.points.map((p) => { p.got ??= p.mentioned; return h("label", { class: "opt" }, h("input", { type: "checkbox", checked: p.got, onchange: (e) => { p.got = e.target.checked; onTick?.(); } }), h("span", {}, rich(p.text))); })));
  const list = (items, cls, name) => items?.length > 0 && [h("h3", {}, name), h("ul", { class: "notes" }, items.map((t) => h("li", { class: cls }, rich(t))))];
  out.push(list(r.strengths, "is-ok", "Điểm mạnh"), list(r.gaps, "is-bad", "Còn thiếu hoặc sai"));
  if (r.modelAnswer) out.push(h("details", { open: r.verdict === "self" }, h("summary", {}, "Đáp án gợi ý"), h("div", { class: "model" }, r.modelAnswer)));
  if (r.verdict === "self" && !r.points?.length && !r.modelAnswer) out.push(h("p", { class: "quiet" }, "Câu này phụ thuộc trải nghiệm của bạn nên không có đáp án mẫu. Tự hỏi: mình đã nói việc cụ thể mình làm, có con số, và nói vì sao chọn cách đó chưa?"));
  return out;
}

/* ---------- Tổng kết ---------- */

function report(root, s) {
  const rows = s.items.map((it, i) => ({ it, ri: s.roundOf?.[i] ?? 0 })), scored = rows.filter((r) => typeof r.it.result.score === "number"), full = s.mode === "interview";
  const self = !scored.length, level = levelOf(s.level), summary = h("div", { "aria-live": "polite" });
  const covered = (list) => { const p = list.flatMap((r) => r.it.result.points ?? []); return p.length ? p.filter((x) => x.got ?? x.mentioned).length / p.length : null; };
  const record = { at: Date.now(), ...(full ? { kind: "full" } : {}), level: level.name, levelId: s.level, n: rows.length };
  const groups = full ? s.rounds.map((r, i) => [ROUNDS[r.key][0], rows.filter((x) => x.ri === i)]).filter(([, l]) => l.length) : Object.entries(Object.groupBy(rows, (r) => META.topics[r.it.question.topic] ?? r.it.question.topic));

  const save = () => { const hist = store.history(), i = hist.findIndex((x) => x.at === record.at); if (i < 0) store.addHistory(record); else { hist[i] = record; store.setPref("nf-history", hist); } };
  const draw = () => {
    const all = self ? covered(rows) : null;
    let title, text;
    if (self) {
      Object.assign(record, { avg: Math.round((all ?? 0) * 100) / 10, passed: false, self: true });
      title = all == null ? "Xong buổi phỏng vấn" : `Bạn nói được ${Math.round(all * 100)}% ý chính`;
      text = "Đây là phần bạn tự chấm nên chỉ cho biết đã nhắc đủ ý chưa, không cho biết bạn có được nhận hay không. Muốn có người chấm, nhờ đồng nghiệp hỏi lại những câu này hoặc bật AI trên server.";
    } else {
      const a = avg(scored.map((r) => itemScore(r.it))), planned = full ? s.rounds.filter((r) => r.key !== "closing").reduce((x, r) => x + r.ids.length, 0) : 0, enough = !full || scored.length >= Math.ceil(planned / 2);
      if (full) { const v = enough ? HIRE.find(([m]) => a >= m) : [0, "Chưa đủ để kết luận", `Bạn mới trả lời ${scored.length} trên ${planned} câu dự kiến. Làm lại trọn buổi để có kết luận.`]; title = v[1]; text = `${v[2]} Điểm trung bình ${a}/10, do AI chấm.`; Object.assign(record, { verdict: v[1], passed: enough && a >= 6.5 }); }
      else { title = `Trung bình ${a}/10`; text = a >= 6 ? "Từ 6 điểm là đạt ngưỡng chặng này. Điểm do AI chấm." : "Ngưỡng đạt là 6 điểm. Ôn lại những câu điểm thấp rồi thử lại."; record.passed = a >= 6; }
      record.avg = a;
    }
    save();
    fill(summary, h("h1", {}, title), h("p", { class: "lead" }, text), s.timeUp && h("p", { class: "note" }, "Buổi phỏng vấn đã hết giờ. Ở phỏng vấn thật, hãy trả lời gọn hơn để kịp các phần sau."),
      h("div", { class: "scroll" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, full ? "Phần" : "Chủ đề"), h("th", {}, "Số câu"), h("th", {}, self ? "Ý chính đã nói" : "Điểm"))), h("tbody", {}, groups.map(([name, list]) => { const c = covered(list), a = avg(list.filter((r) => typeof r.it.result.score === "number").map((r) => itemScore(r.it))); return h("tr", {}, h("td", {}, name), h("td", {}, list.length), h("td", {}, self ? (c == null ? "Không chấm" : `${Math.round(c * 100)}%`) : a == null ? "Không chấm" : `${a}/10`)); })))));
  };
  draw();
  const isLesson = (id) => store.unitOf(id);
  fill(root, h("div", { class: "page narrow" }, summary, h("div", { class: "row" }, link(`#/path/${s.level}`, "Về lộ trình chặng này"), action("Phỏng vấn lại", () => setup(root, s.level), { kind: "line" })),
    h("section", {}, h("h2", {}, "Từng câu"), groups.map(([name, list]) => [h("h3", {}, name), list.map(({ it }) => h("details", { class: "wrong" }, h("summary", {}, it.question.title, typeof it.result.score === "number" && ` (${itemScore(it)}/10)`), h("p", { class: "ask" }, rich(it.question.question)), verdict(it, draw), it.followUp?.result && [h("h3", {}, "Câu hỏi vặn"), h("p", {}, rich(it.followUp.question.question)), verdict(it.followUp)], isLesson(it.question.id) && h("p", {}, h("a", { href: `#/l/${it.question.id}` }, "Học bài này"))))])),
    full && h("section", { class: "box" }, h("h2", {}, "Nên hỏi gì khi interviewer hỏi lại bạn"), h("ul", {}, META.interview.closingTips.map((t) => h("li", {}, t))))));
  scrollTo(0, 0);
}
