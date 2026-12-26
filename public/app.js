// ───── Helpers ─────
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

// Dựng DOM an toàn: chuỗi luôn đi qua textContent, không dùng innerHTML cho nội dung AI.
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// Đoạn trong `backtick` hiển thị thành code, phần còn lại vẫn là text thuần
function rich(text) {
  return String(text ?? "").split(/(`[^`\n]+`)/).filter(Boolean).map((part) =>
    part.length > 2 && part.startsWith("`") && part.endsWith("`") ? h("code", { class: "ic" }, part.slice(1, -1)) : part);
}

const SVG_NS = "http://www.w3.org/2000/svg";
function icon(kind) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(SVG_NS, "path");
  p.setAttribute("fill", "none");
  p.setAttribute("stroke", "currentColor");
  p.setAttribute("stroke-width", "2.4");
  p.setAttribute("stroke-linecap", "round");
  p.setAttribute("stroke-linejoin", "round");
  p.setAttribute("d", { check: "M4 10.5l4 4 8-9", x: "M5 5l10 10M15 5L5 15", play: "M7 4.5v11l9-5.5z" }[kind]);
  svg.append(p);
  return svg;
}

const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },
};

async function api(path, body) {
  const res = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Lỗi ${res.status}`);
  return data;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const VERDICT = { strong: "Xuất sắc", pass: "Đạt", weak: "Còn yếu", fail: "Chưa đạt", noted: "Đã ghi nhận", skipped: "Bỏ qua" };

// Biểu tượng chương: một mẩu cú pháp đặc trưng của chủ đề
const GLYPH = {
  csharp: "C#", linq: "=>", async: "await", aspnet: "app.Use", sql: "SELECT", efcore: "EF", security: "JWT",
  testing: "Assert", performance: "p99", concurrency: "lock", api: "POST", devops: "CI/CD", distributed: "Saga",
  cloud: "IaC", architecture: "DDD", leadership: "1:1", observability: "OTel", rapid: "Q&A", real: "Thật",
};

// ───── State ─────
let META = null;
let S = null; // phiên đang chạy (bài học hoặc phỏng vấn thử)
let timerId = null;
let busy = false;

// ───── Tiến độ học ─────
const getProgress = () => store.get("nf-progress", {});
function saveResult(id, result) {
  if (!result || result.verdict === "skipped" || typeof result.score !== "number") return;
  const p = getProgress();
  // Giữ điểm cao nhất, nhưng luôn cập nhật lần làm gần nhất
  p[id] = { score: Math.max(result.score, p[id]?.score ?? 0), last: result.score, at: Date.now() };
  store.set("nf-progress", p);
}

const courseOf = (levelId) => META.course.find((c) => c.id === levelId);
const levelOf = (levelId) => META.levels.find((l) => l.id === levelId);
const lessonsOf = (levelId) => courseOf(levelId).chapters.flatMap((c) => c.lessons.map((x) => ({ ...x, topic: c.topic })));
function findLesson(id) {
  for (const c of META.course) {
    const list = lessonsOf(c.id);
    const index = list.findIndex((x) => x.id === id);
    if (index >= 0) return { level: c.id, index, list, chapter: c.chapters.find((ch) => ch.lessons.some((x) => x.id === id)) };
  }
  return null;
}
function levelStats(levelId) {
  const p = getProgress();
  const list = lessonsOf(levelId);
  const done = list.filter((x) => p[x.id]);
  const avg = done.length ? Math.round((done.reduce((a, x) => a + p[x.id].score, 0) / done.length) * 10) / 10 : null;
  return { total: list.length, done: done.length, avg, pct: list.length ? Math.round((done.length / list.length) * 100) : 0 };
}
// Bài nên học tiếp: bài chưa học đầu tiên của chặng đang học dở; chưa học gì thì bài đầu của Fresher
function nextLesson() {
  const p = getProgress();
  const started = META.course.filter((c) => lessonsOf(c.id).some((x) => p[x.id]));
  for (const c of started.length ? started : META.course) {
    const n = lessonsOf(c.id).find((x) => !p[x.id]);
    if (n) return { ...n, level: c.id };
  }
  return null;
}

const bankCache = {};
function getBank(level) {
  return (bankCache[level] ??= api(`/api/bank/${level}`).catch((err) => {
    delete bankCache[level];
    throw err;
  }));
}

// ───── Định tuyến ─────
const navOf = (view) =>
  ({ home: "home", level: "home", room: S?.mode === "lesson" ? "home" : "exam", setup: "exam", report: "exam", progress: "progress" })[view];

function show(view) {
  $$(".view").forEach((v) => (v.hidden = v.id !== `view-${view}`));
  $$("[data-nav]").forEach((a) => (a.dataset.nav === navOf(view) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  window.scrollTo({ top: 0, behavior: "instant" });
}

let lastHash = location.hash;
const examInProgress = () => S && !S.done && S.mode !== "lesson" && S.items.some((i) => i.result);

window.addEventListener("hashchange", () => {
  // Rời buổi phỏng vấn thử đang làm thì hỏi lại
  if (examInProgress() && !confirm("Rời trang sẽ hủy buổi phỏng vấn đang làm. Tiếp tục?")) {
    history.replaceState(null, "", lastHash || "#/");
    return;
  }
  route();
});

function route() {
  lastHash = location.hash;
  stopTimer();
  S = null;
  const [, page, arg] = (location.hash.replace(/^#/, "") || "/").split("/");
  if (page === "level" && levelOf(arg)) return renderLevel(arg);
  if (page === "lesson" && findLesson(arg)) return startLesson(arg);
  if (page === "exam") return openSetup(levelOf(arg) ? arg : undefined);
  if (page === "progress") return renderProgress();
  renderHome();
}

// ───── Theme ─────
$("#themeBtn").addEventListener("click", () => {
  const root = document.documentElement;
  const isDark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = isDark ? "light" : "dark";
  try { localStorage.setItem("nf-theme", root.dataset.theme); } catch {}
});

const meter = (pct, label) =>
  h("div", { class: "meter", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": label },
    h("span", { style: `width:${pct}%` }));

// ───── Trang chủ ─────
function renderHome() {
  const { market, levels } = META;
  const totalLessons = META.course.reduce((a, c) => a + lessonsOf(c.id).length, 0);
  const totalChapters = META.course.reduce((a, c) => a + c.chapters.length, 0);
  const progress = getProgress();
  const doneAll = META.course.reduce((a, c) => a + lessonsOf(c.id).filter((x) => progress[x.id]).length, 0);
  const next = nextLesson();

  $("#heroActions").replaceChildren(
    next
      ? h("a", { class: "btn btn--primary btn--lg", href: `#/lesson/${next.id}` }, icon("play"), doneAll ? "Học tiếp" : "Bắt đầu học từ chặng Fresher")
      : h("a", { class: "btn btn--primary btn--lg", href: "#/exam" }, "Bạn đã học hết, thử phỏng vấn"),
    h("a", { class: "btn btn--line btn--lg", href: "#/exam" }, "Phỏng vấn thử"),
  );
  $("#heroFacts").replaceChildren(
    h("div", {}, h("dt", {}, "Bài học"), h("dd", {}, totalLessons)),
    h("div", {}, h("dt", {}, "Chương"), h("dd", {}, totalChapters)),
    h("div", {}, h("dt", {}, "Bạn đã học"), h("dd", {}, doneAll)),
  );
  $("#heroLead").textContent = next && doneAll
    ? `Bài tiếp theo của bạn: “${next.title}”, chặng ${levelOf(next.level).name}.`
    : "Năm chặng từ Fresher đến Tech Lead. Mỗi bài là một tình huống thật: bạn trả lời, được chấm điểm, bị hỏi vặn, rồi đọc bài giảng để hiểu tận gốc.";

  $("#route").replaceChildren(
    ...levels.map((l, i) => {
      const st = levelStats(l.id);
      return h("li", { class: "station", "data-level": l.id },
        h("span", { class: "station__node", "aria-hidden": "true" }, i + 1),
        h("a", { class: "station__card", href: `#/level/${l.id}` },
          h("span", { class: "station__name" }, l.name),
          h("span", { class: "station__years" }, l.years),
          h("span", { class: "station__meta" }, `${st.total} bài, ${courseOf(l.id).chapters.length} chương`),
          meter(st.pct, `Tiến độ chặng ${l.name}`),
          h("span", { class: "station__pct" }, st.done ? `Đã học ${st.done}/${st.total}` : "Chưa bắt đầu")));
    }),
  );

  $("[data-market-date]").textContent = market.collectedAt.split("-").reverse().join("/");
  $("[data-market-sources]").textContent = (() => { const parts = market.sources.map((s) => `${s.jobs} tin trên ${s.name}`); return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} và ${parts.at(-1)}` : parts[0]; })();
  const max = Math.max(...market.skills.map(([, n]) => n));
  const total = market.skillBase;
  const allJobs = market.sources.reduce((a, s) => a + s.jobs, 0);
  $("#skillCaption").textContent = `Số tin gắn kỹ năng, trên ${total} tin có dữ liệu kỹ năng (tổng ${allJobs} tin .NET)`;
  $("#salaryCaption").textContent = `Chỉ tính ${market.publicSalaryJobs} tin .NET công khai lương, đơn vị VND/tháng`;
  $("#skillChart").replaceChildren(
    ...market.skills.map(([name, n]) =>
      h("li", { tabindex: "0", "aria-label": `${name}: ${n} tin` },
        h("span", { class: "lbl" }, name),
        h("span", { class: "track" }, h("span", { class: "fill", style: `width:${(n / max) * 100}%` }), h("span", { class: "val" }, n)),
        h("span", { class: "tip", role: "presentation" }, `${name}: ${n}/${total} tin (${Math.round((n / total) * 100)}%)`))),
  );
  $("#levelTiles").replaceChildren(
    ...market.salaryByExp.map(([exp, range, n]) =>
      h("tr", {}, h("th", { scope: "row" }, exp), h("td", {}, range, h("span", { class: "mini__n" }, `${n} tin`)))),
  );
  $("#insights").replaceChildren(...market.insights.map((t) => h("p", {}, rich(t))));
  show("home");
}

// ───── Trang chặng: chương và bài ─────
function renderLevel(levelId) {
  const lv = levelOf(levelId);
  const st = levelStats(levelId);
  const p = getProgress();
  const next = lessonsOf(levelId).find((x) => !p[x.id]);
  const idx = META.levels.indexOf(lv);

  $("#levelHero").setAttribute("data-level", levelId);
  $("#levelHero").replaceChildren(
    h("div", { class: "wrap level-hero__inner" },
      h("div", { class: "level-hero__main" },
        h("nav", { class: "crumb crumb--on-color", "aria-label": "Vị trí" }, h("a", { href: "#/" }, "Khóa học"), h("span", { "aria-hidden": "true" }, "/"), h("span", {}, `Chặng ${idx + 1}`)),
        h("h1", {}, lv.name),
        h("p", { class: "level-hero__meta" }, `${lv.years}. Lương tham khảo: ${lv.salary}.`),
        h("p", { class: "level-hero__desc" }, lv.expect),
        h("div", { class: "actions" },
          next
            ? h("a", { class: "btn btn--on-color btn--lg", href: `#/lesson/${next.id}` }, icon("play"), st.done ? "Học tiếp" : "Bắt đầu chặng này")
            : h("span", { class: "done-badge" }, icon("check"), "Đã học hết chặng"),
          h("a", { class: "btn btn--line-on-color btn--lg", href: `#/exam/${levelId}` }, "Kiểm tra cuối chặng"))),
      h("div", { class: "level-hero__stats" },
        h("p", { class: "big-pct" }, `${st.pct}%`),
        h("p", {}, `Đã học ${st.done} trên ${st.total} bài`),
        meter(st.pct, `Tiến độ chặng ${lv.name}`),
        h("p", { class: "small" }, st.avg == null ? "Chưa có điểm" : `Điểm trung bình ${st.avg}/10`),
        h("p", { class: "small" }, h("b", {}, "Ngưỡng đạt: "), lv.bar))),
  );

  $("#chapters").replaceChildren(
    ...courseOf(levelId).chapters.map((ch, ci) => {
      const done = ch.lessons.filter((x) => p[x.id]).length;
      return h("section", { class: "chapter", "data-level": levelId, "aria-labelledby": `ch-${ci}` },
        h("header", { class: "chapter__head" },
          h("span", { class: "glyph", "aria-hidden": "true" }, GLYPH[ch.topic] || "{ }"),
          h("div", { class: "chapter__title" }, h("p", { class: "chapter__n" }, `Chương ${ci + 1}`), h("h2", { id: `ch-${ci}` }, ch.name)),
          h("p", { class: "chapter__count" }, `${done}/${ch.lessons.length} bài`)),
        h("ol", { class: "lessons" },
          ...ch.lessons.map((x) => {
            const r = p[x.id];
            return h("li", {},
              h("a", { class: `lesson-row${r ? (r.score >= 6 ? " is-done" : " is-low") : ""}`, href: `#/lesson/${x.id}`, "aria-label": `${x.title}, ${r ? `${r.score} trên 10 điểm` : "chưa học"}` },
                h("span", { class: "lesson-row__status", "aria-hidden": "true" }, icon(r && r.score >= 6 ? "check" : "play")),
                h("span", { class: "lesson-row__title" }, x.title),
                h("span", { class: `lesson-row__score${r ? (r.score >= 6 ? " good" : " low") : ""}` }, r ? `${r.score}/10` : "Chưa học")));
          })));
    }),
  );
  show("level");
}

// ───── Phỏng vấn thử: thiết lập ─────
// ───── Buổi phỏng vấn đầy đủ ─────
const LENGTHS = { short: { min: 30, i: 0 }, standard: { min: 60, i: 1 }, long: { min: 90, i: 2 } };
// Số câu mỗi phần theo [30, 60, 90 phút]
// Câu hỏi nhanh chiếm 1–2 phút mỗi câu; tình huống và thiết kế 5–10 phút kèm câu hỏi vặn
const PLAN_COUNTS = {
  fresher: { rapid: [6, 10, 14], foundation: [1, 2, 3], deep: [2, 4, 6], design: [0, 0, 0], behavioral: [1, 2, 3] },
  junior: { rapid: [5, 9, 13], foundation: [1, 2, 3], deep: [2, 4, 6], design: [0, 0, 0], behavioral: [1, 2, 3] },
  middle: { rapid: [4, 8, 12], foundation: [1, 2, 3], deep: [2, 4, 6], design: [1, 1, 2], behavioral: [1, 2, 3] },
  senior: { rapid: [3, 7, 10], foundation: [1, 2, 2], deep: [2, 3, 5], design: [1, 2, 3], behavioral: [1, 2, 3] },
  lead: { rapid: [3, 6, 9], foundation: [1, 1, 2], deep: [2, 3, 4], design: [1, 2, 3], behavioral: [1, 3, 4] },
};
const ROUNDS = {
  intro: { name: "Làm quen", say: (s) => `Chào bạn, mình là Minh, Tech Lead của team. Buổi hôm nay khoảng ${s.minutes} phút, gồm ${s.rounds.length} phần. Mình bắt đầu bằng phần làm quen nhé.` },
  rapid: { name: "Hỏi nhanh kiến thức", say: () => "Cảm ơn bạn. Giờ mình hỏi nhanh một loạt câu kiến thức. Mỗi câu bạn trả lời ngắn gọn trong khoảng một phút thôi." },
  foundation: { name: "Kiến thức nền", say: () => "Ok. Giờ mình đưa vài tình huống cơ bản để xem nền tảng của bạn chắc tới đâu." },
  deep: { name: "Tình huống chuyên sâu", say: () => "Tiếp theo là phần chính. Mình đưa ra vài tình huống production và sẽ hỏi sâu vào cách bạn xử lý." },
  design: { name: "Thiết kế hệ thống", say: () => "Giờ mình chuyển sang thiết kế hệ thống. Không có đáp án duy nhất, mình muốn nghe cách bạn làm rõ yêu cầu và cân nhắc trade-off." },
  behavioral: { name: "Hành vi và làm việc nhóm", say: () => "Phần cuối về cách bạn làm việc. Bạn kể một tình huống cụ thể đã xảy ra, đừng nói chung chung nhé." },
  closing: { name: "Câu hỏi của bạn", say: () => "Mình hỏi xong rồi. Bạn có câu hỏi gì cho mình hoặc cho team không?" },
};
// Phần nào interviewer sẽ hỏi vặn sau câu trả lời
const FOLLOW_ROUNDS = new Set(["intro", "deep", "design"]);
const NEXT_LINES = ["Câu tiếp theo nhé.", "Ok, cảm ơn bạn. Mình chuyển sang tình huống khác.", "Mình hỏi thêm một tình huống nữa.", "Được rồi, sang câu tiếp nhé."];
const FOLLOW_LINES = ["Mình hỏi thêm một chút về ý bạn vừa nói.", "Chỗ này mình muốn đào sâu thêm.", "Bạn nói rõ hơn phần này được không?"];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Lấy n bài trải đều các chương thay vì dồn vào một chủ đề
function takeSpread(levelId, n, used) {
  const chapters = shuffle(courseOf(levelId).chapters.filter((c) => c.topic !== "rapid")
    .map((c) => shuffle(c.lessons.map((x) => x.id).filter((id) => !used.has(id)))));
  const out = [];
  for (let round = 0; out.length < n && chapters.some((c) => c.length); round++) {
    for (const c of chapters) if (c.length && out.length < n) out.push(c.shift());
  }
  out.forEach((id) => used.add(id));
  return out;
}

function buildPlan(levelId, length) {
  const li = META.levels.findIndex((l) => l.id === levelId);
  const prev = META.levels[Math.max(0, li - 1)].id;
  const k = LENGTHS[length].i;
  const counts = PLAN_COUNTS[levelId];
  const used = new Set();
  const iv = (kind, n) => {
    const ids = shuffle(META.interview.items.filter((x) => x.kind === kind && x.levels.includes(levelId)).map((x) => x.id)).slice(0, n);
    ids.forEach((id) => used.add(id));
    return ids;
  };
  return [
    { key: "intro", ids: iv("intro", 1) },
    { key: "rapid", ids: iv("rapid", counts.rapid[k]) },
    // Kiến thức nền lấy từ chặng dưới; Fresher không có chặng dưới nên dùng chính chặng Fresher
    { key: "foundation", ids: takeSpread(prev, counts.foundation[k], used) },
    { key: "deep", ids: takeSpread(levelId, counts.deep[k], used) },
    { key: "design", ids: iv("design", counts.design[k]) },
    { key: "behavioral", ids: iv("behavioral", counts.behavioral[k]) },
    { key: "closing", ids: iv("closing", 1) },
  ].filter((r) => r.ids.length);
}

function renderPlanPreview() {
  const f = $("#setupForm").elements;
  const level = f.level.value;
  const length = f.duration.value;
  if (!level || !length) return;
  const plan = buildPlan(level, length);
  const main = plan.reduce((a, r) => a + r.ids.length, 0);
  const follow = plan.filter((r) => FOLLOW_ROUNDS.has(r.key)).reduce((a, r) => a + r.ids.length, 0);
  $("#planPreview").setAttribute("data-level", level);
  $("#planPreview").replaceChildren(
    h("h3", {}, `Kế hoạch buổi ${LENGTHS[length].min} phút, chặng ${levelOf(level).name}`),
    h("p", { class: "muted" }, `${main} câu chính, cộng tối đa ${follow} câu hỏi vặn.`),
    h("ol", { class: "plan__rounds" },
      ...plan.map((r, i) =>
        h("li", {},
          h("span", { class: "plan__n" }, i + 1),
          h("span", { class: "plan__name" }, ROUNDS[r.key].name),
          h("span", { class: "plan__count" }, r.key === "closing" ? "cuối buổi" : `${r.ids.length} câu`)))),
  );
}

function startInterview(level, length, hideScores) {
  const rounds = buildPlan(level, length);
  const minutes = LENGTHS[length].min;
  startSession({
    level, mode: "interview", queue: rounds.flatMap((r) => r.ids), count: rounds.reduce((a, r) => a + r.ids.length, 0), timerMin: 0,
    rounds, roundOf: rounds.flatMap((r, ri) => r.ids.map(() => ri)), minutes, hideScores,
    startedAt: Date.now(), deadline: Date.now() + minutes * 60_000,
  });
}

const roundKeyOf = (idx) => S.rounds[S.roundOf[idx]].key;

// Sau mỗi câu trả lời trong buổi đầy đủ: hỏi vặn nếu còn thời gian, rồi sang câu tiếp
function interviewContinue(item, afterFollowUp) {
  if (S.timeUp) return finish();
  const key = roundKeyOf(S.items.length - 1);
  const timeLeft = S.deadline - Date.now();
  if (!afterFollowUp && item.result.followUp && FOLLOW_ROUNDS.has(key) && timeLeft > 2 * 60_000) return startFollowUp(item);
  nextQuestion();
}

function openSetup(levelId) {
  const { levels, topics } = META;
  const current = levelId || store.get("nf-last-level", "junior");
  $("#levelPick").replaceChildren(
    ...levels.map((l) =>
      h("label", { class: "pick", "data-level": l.id },
        h("input", { type: "radio", name: "level", value: l.id, checked: l.id === current, onchange: () => { fillTopics(l.id); renderPlanPreview(); } }),
        h("span", {}, h("b", {}, l.name), h("small", {}, l.years)))),
  );
  fillTopics(current);

  // Từ nút "Kiểm tra cuối chặng" thì mở sẵn buổi đầy đủ
  const kind = levelId ? "full" : store.get("nf-last-kind", "full");
  $(`input[name=kind][value=${kind}]`).checked = true;
  const syncKind = () => {
    const full = $("input[name=kind]:checked").value === "full";
    $("#fullFields").hidden = !full;
    $("#quickFields").hidden = full;
    $("#setupSubmit").textContent = full ? "Vào phòng phỏng vấn" : "Bắt đầu luyện";
    if (full) renderPlanPreview();
  };
  $$("input[name=kind]").forEach((r) => (r.onchange = syncKind));
  $$("input[name=duration]").forEach((r) => (r.onchange = renderPlanPreview));
  syncKind();

  $("#modeAi").disabled = !META.aiEnabled;
  $("#aiModeNote").textContent = META.aiEnabled ? "Mỗi lần một câu khác, AI chấm và hỏi vặn" : "Cần ANTHROPIC_API_KEY trên server để bật";
  $("#bankModeNote").textContent = META.aiEnabled ? "Lấy ngẫu nhiên từ các bài của chặng, AI chấm" : "Lấy ngẫu nhiên từ các bài của chặng";
  const lastMode = store.get("nf-last-mode", "bank");
  $(`input[name=mode][value=${META.aiEnabled ? lastMode : "bank"}]`).checked = true;
  $("#topicError").hidden = true;

  function fillTopics(id) {
    const lv = levels.find((l) => l.id === id);
    const available = new Set(courseOf(id).chapters.map((c) => c.topic));
    $("#topicPick").replaceChildren(
      ...Object.entries(topics).map(([k, v]) =>
        h("label", { class: "chip" },
          h("input", { type: "checkbox", name: "topic", value: k, checked: lv.topics.includes(k) && available.has(k) }),
          h("span", {}, v))),
    );
  }
  show("setup");
}

function startSession({ level, mode, topics = [], queue = [], count, timerMin, note = "", loc = null, ...extra }) {
  S = { level, levelName: levelOf(level).name, mode, topics, queue, count, timerMin, items: [], done: false, note, loc, ...extra };
  show("room");
  if (mode === "interview") startTimer();
  nextQuestion();
}

$("#setupForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const level = f.get("level");
  const kind = f.get("kind");
  store.set("nf-last-level", level);
  store.set("nf-last-kind", kind);
  if (kind === "full") return startInterview(level, f.get("duration"), f.get("hideScores") === "on");

  const topics = f.getAll("topic");
  $("#topicError").textContent = "Chọn ít nhất một chủ đề.";
  $("#topicError").hidden = topics.length > 0;
  if (!topics.length) return;
  const mode = META.aiEnabled ? f.get("mode") : "bank";
  const wanted = Number(f.get("count"));
  const timerMin = Number(f.get("timer"));
  store.set("nf-last-level", level);
  store.set("nf-last-mode", mode);

  if (mode === "ai") return startSession({ level, mode, topics: shuffle(topics), count: wanted, timerMin });

  const pool = shuffle(lessonsOf(level).filter((x) => topics.includes(x.topic)).map((x) => x.id));
  if (!pool.length) {
    $("#topicError").textContent = "Chặng này chưa có bài nào thuộc các chủ đề đã chọn. Hãy chọn thêm chủ đề.";
    $("#topicError").hidden = false;
    return;
  }
  const queue = pool.slice(0, wanted);
  startSession({
    level, mode, queue, count: queue.length, timerMin,
    note: queue.length < wanted ? `Các chủ đề đã chọn chỉ có ${queue.length} bài, nên buổi này có ${queue.length} câu.` : "",
  });
});

// ───── Bài học ─────
function startLesson(id) {
  const loc = findLesson(id);
  startSession({ level: loc.level, mode: "lesson", queue: [id], count: 1, timerMin: 0, loc });
}

// ───── Phòng: dùng chung cho bài học và phỏng vấn thử ─────
const current = () => S.items[S.items.length - 1];
const sep = () => h("span", { class: "crumb__sep", "aria-hidden": "true" }, "/");

function updateBar() {
  $("#view-room").setAttribute("data-level", S.level);
  if (S.mode === "lesson") {
    const { loc } = S;
    $("#roomCrumb").replaceChildren(
      h("a", { href: "#/" }, "Khóa học"), sep(),
      h("a", { href: `#/level/${S.level}` }, S.levelName), sep(),
      h("span", {}, loc.chapter.name), sep(),
      h("span", {}, `Bài ${loc.index + 1} trên ${loc.list.length} của chặng`));
    $("#progressFill").style.width = `${((loc.index + 1) / loc.list.length) * 100}%`;
    $("#endBtn").textContent = "Về chặng";
  } else if (S.mode === "interview") {
    const n = S.items.length;
    const ri = S.roundOf[n - 1];
    $("#roomCrumb").replaceChildren(
      h("b", {}, `Phỏng vấn ${S.levelName}`), sep(),
      h("span", {}, `Phần ${ri + 1}/${S.rounds.length}: ${ROUNDS[S.rounds[ri].key].name}`), sep(),
      h("span", {}, `Câu ${n}/${S.count}`));
    $("#progressFill").style.width = `${((n - 1) / S.count) * 100}%`;
    $("#endBtn").textContent = "Kết thúc buổi";
  } else {
    const n = S.items.length;
    $("#roomCrumb").replaceChildren(h("b", {}, `Phỏng vấn thử ${S.levelName}`), sep(), h("span", {}, `Câu ${n}/${S.count}`));
    $("#progressFill").style.width = `${((n - 1) / S.count) * 100}%`;
    $("#endBtn").textContent = "Kết thúc";
  }
}

async function nextQuestion() {
  const sess = S;
  if (!sess || sess.done) return;
  // Chặn bấm "Câu tiếp theo" hai lần khi câu hiện tại còn đang tải
  if (sess.items.length && !current().result) return;
  if (sess.items.length >= sess.count || sess.timeUp) return finish();
  const idx = sess.items.length;
  const bankId = sess.mode === "ai" ? null : sess.queue[idx];
  const topic = sess.mode === "ai" ? sess.topics[idx % sess.topics.length] : null;
  S.items.push({ topic, question: null, answer: "", result: null, followUp: null });
  updateBar();

  $("#feedback").hidden = true;
  $("#answerForm").hidden = true;
  $("#roomWarning").textContent = S.items.length === 1 ? S.note : "";
  $("#roomWarning").hidden = !$("#roomWarning").textContent;
  $("#qCard").replaceChildren(
    h("div", { class: "skeleton", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i")),
    h("p", { class: "loading-note" }, sess.mode === "ai" ? "Interviewer đang soạn câu hỏi riêng cho bạn…" : "Đang tải bài…"),
  );

  try {
    const q = await api("/api/question", bankId
      ? { mode: "bank", level: sess.level, id: bankId }
      : {
          level: sess.level,
          topic,
          asked: sess.items.filter((i) => i.question).map((i) => i.question.title),
          askedIds: sess.items.filter((i) => i.question).map((i) => i.question.id),
        });
    // Phiên đã bị hủy hoặc kết thúc trong lúc chờ: bỏ kết quả
    if (S !== sess || sess.done) return;
    if (q.warning) { $("#roomWarning").textContent = q.warning; $("#roomWarning").hidden = false; }
    current().question = q;
    current().topic = q.topic;
    renderQuestion(q);
  } catch (err) {
    if (S !== sess || sess.done) return;
    S.items.pop();
    if (S.items.length === 0) {
      $("#qCard").replaceChildren(h("p", {}, `Không tải được bài: ${err.message}`), h("a", { class: "btn btn--line", href: "#/" }, "Về trang chủ"));
      return;
    }
    S.count = S.items.length;
    S.note = `Buổi phỏng vấn kết thúc sớm sau ${S.count} câu: ${err.message}.`;
    finish();
  }
}

const SOURCE = { ai: "AI sinh", bank: "Bài trong khóa học", offline: "Câu dự phòng (AI lỗi)" };

function interviewerLine(isFollowUp) {
  if (isFollowUp) return pick(FOLLOW_LINES);
  const idx = S.items.length - 1;
  const firstOfRound = idx === 0 || S.roundOf[idx - 1] !== S.roundOf[idx];
  return firstOfRound ? ROUNDS[roundKeyOf(idx)].say(S) : pick(NEXT_LINES);
}

function renderQuestion(q, isFollowUp) {
  const interview = S.mode === "interview";
  $("#interviewer").hidden = !interview;
  if (interview) $("#interviewerText").textContent = interviewerLine(isFollowUp);
  $("#qCard").replaceChildren(...[
    h("div", { class: "qcard__meta" },
      isFollowUp
        ? h("span", { class: "followup-tag" }, "Interviewer hỏi vặn")
        : h("span", { class: "topic-tag" }, h("span", { class: "glyph glyph--sm", "aria-hidden": "true" }, GLYPH[q.topic] || "{ }"), META.topics[q.topic] || q.topic),
      S.mode === "lesson" || interview ? null : h("span", { class: "muted" }, SOURCE[q.source] || "")),
    h("h1", { class: "qcard__title" }, q.title),
    q.origin && !isFollowUp ? h("p", { class: "origin" }, "Câu hỏi từng được hỏi thật: ", h("a", { href: q.origin.url, target: "_blank", rel: "noopener" }, q.origin.label)) : null,
    q.scenario ? h("p", { class: "scenario" }, rich(q.scenario)) : null,
    q.code ? h("pre", {}, h("code", {}, q.code)) : null,
    h("p", { class: "q" }, rich(q.question)),
  ].filter(Boolean));
  const ta = $("#answer");
  ta.value = "";
  ta.placeholder = q.kind === "rapid" && !isFollowUp
    ? "Trả lời ngắn gọn, 2–4 câu là đủ"
    : "Trình bày như đang nói với interviewer: chẩn đoán, giải pháp, trade-off, công cụ bạn sẽ dùng";
  $("#charCount").textContent = "0 ký tự";
  $("#answerForm").hidden = false;
  $("#skipBtn").textContent = isFollowUp ? "Bỏ qua câu hỏi vặn"
    : q.kind === "closing" ? "Mình không có câu hỏi"
    : S.mode === "lesson" ? "Xem luôn bài giảng"
    : interview ? "Tôi chưa trả lời được câu này" : "Bỏ qua câu này";
  setBusy(false);
  ta.focus({ preventScroll: true });
  startTimer();
}

$("#answer").addEventListener("input", (e) => {
  $("#charCount").textContent = `${e.target.value.length} ký tự`;
});
$("#answer").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $("#answerForm").requestSubmit(); }
});

function setBusy(value) {
  busy = value;
  $("#submitBtn").disabled = busy;
  $("#skipBtn").disabled = busy;
  $("#answer").readOnly = busy;
  const quiet = S?.mode === "interview" && S.hideScores;
  $("#submitBtn").textContent = busy ? (quiet ? "Interviewer đang ghi chép…" : "Đang chấm…") : (quiet ? "Trả lời" : "Nộp câu trả lời");
}

$("#answerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  // Ctrl+Enter vẫn gọi requestSubmit() khi nút đang disabled, nên phải chặn bằng cờ
  if (busy || !S) return;
  const answer = $("#answer").value.trim();
  if (!answer) { $("#answer").focus(); return; }
  stopQuestionTimer();
  setBusy(true);
  const sess = S;
  const item = current();
  const inFollowUp = item.followUp && !item.followUp.result;
  try {
    // Phần "Câu hỏi của bạn" không chấm điểm
    const result = item.question.kind === "closing" && !inFollowUp
      ? { score: null, verdict: "noted", summary: "Cảm ơn bạn đã đặt câu hỏi.", strengths: [], gaps: [], modelAnswer: "", followUp: "" }
      : await api("/api/evaluate", inFollowUp
      ? { level: sess.level, question: item.followUp.question, answer, isFollowUp: true }
      : { level: sess.level, question: item.question, answer });
    setBusy(false);
    if (S !== sess || sess.done) return;
    if (inFollowUp) { item.followUp.answer = answer; item.followUp.result = result; }
    else {
      item.answer = answer;
      item.result = result;
      if (sess.mode !== "ai") saveResult(item.question.id, result);
    }
    $("#answerForm").hidden = true;
    if (sess.mode === "interview" && sess.hideScores) interviewContinue(item, inFollowUp);
    else renderFeedback(item);
  } catch (err) {
    setBusy(false);
    if (S !== sess || sess.done) return;
    $("#roomWarning").textContent = `Không chấm được: ${err.message}. Bạn có thể nộp lại.`;
    $("#roomWarning").hidden = false;
  }
});

$("#skipBtn").addEventListener("click", () => {
  if (busy || !S) return;
  stopQuestionTimer();
  const item = current();
  const quiet = S.mode === "interview" && S.hideScores;
  if (item.followUp && !item.followUp.result) {
    item.followUp.result = { score: null, verdict: "skipped" };
    $("#answerForm").hidden = true;
    if (quiet) interviewContinue(item, true);
    else renderFeedback(item);
    return;
  }
  // Không đặt câu hỏi ở phần kết thì không bị trừ điểm
  const closing = item.question?.kind === "closing";
  item.result = { score: closing ? null : 0, verdict: "skipped", summary: "Bỏ qua", strengths: [], gaps: [], modelAnswer: "", followUp: "" };
  if (S.mode === "lesson") {
    $("#answerForm").hidden = true;
    renderFeedback(item);
  } else nextQuestion();
});

$("#endBtn").addEventListener("click", () => {
  stopTimer();
  if (!S || S.mode === "lesson") { location.hash = S ? `#/level/${S.level}` : "#/"; return; }
  if (S.done) { location.hash = "#/"; return; }
  const item = current();
  if (item && !item.result) S.items.pop();
  S.count = S.items.length;
  if (!S.items.length) { S = null; route(); return; }
  finish();
});

function resultBlock(r, compact) {
  const nodes = [];
  const tone = r.score == null ? "is-plain" : r.verdict === "strong" || r.verdict === "pass" ? "is-good" : "";
  nodes.push(
    h("div", { class: `verdict ${tone}` },
      h("div", { class: "big-score" }, r.score == null ? "—" : r.score, h("small", {}, "/10")),
      h("div", {},
        h("span", { class: `vlabel v-${r.verdict}` }, VERDICT[r.verdict] || r.verdict),
        h("p", {}, r.summary || ""))),
  );
  if (r.aiSuspicion === "high" || r.aiSuspicion === "medium") {
    nodes.push(h("p", { class: "ai-flag", role: "note" },
      r.aiSuspicion === "high"
        ? "Câu trả lời đọc giống văn mẫu AI: đúng thuật ngữ nhưng thiếu chi tiết từ trải nghiệm thật. Interviewer thật sẽ hỏi vặn ngay chỗ này."
        : "Một số đoạn khá chung chung. Thêm ví dụ cụ thể, con số hoặc công cụ bạn từng dùng."));
  }
  if (r.strengths?.length || r.gaps?.length) {
    nodes.push(h("div", { class: "cols" },
      h("div", { class: "panel" }, h("h3", {}, "Ý đã nêu tốt"),
        r.strengths.length ? h("ul", { class: "list list--good" }, ...r.strengths.map((s) => h("li", {}, icon("check"), h("span", {}, rich(s))))) : h("p", { class: "muted" }, "Chưa có ý nào đạt.")),
      h("div", { class: "panel" }, h("h3", {}, "Ý thiếu hoặc sai"),
        r.gaps.length ? h("ul", { class: "list list--bad" }, ...r.gaps.map((s) => h("li", {}, icon("x"), h("span", {}, rich(s))))) : h("p", { class: "muted" }, "Không có thiếu sót đáng kể."))));
  }
  // Trong bài học, đáp án đã có ở phần bài giảng nên không lặp lại
  if (r.modelAnswer && !compact && S?.mode !== "lesson") {
    nodes.push(h("details", { class: "model" }, h("summary", {}, "Xem đáp án mẫu"), h("div", { class: "body" }, r.modelAnswer)));
  }
  return nodes;
}

// Bài giảng hiện sau khi làm xong (hoặc bỏ qua) một bài trong khóa học
async function lessonPanel(item) {
  const { loc } = S;
  const level = S.level;
  let q = null;
  try { q = (await getBank(level)).find((x) => x.id === item.question.id); } catch {}
  const prev = loc.list[loc.index - 1];
  const next = loc.list[loc.index + 1];
  const nextLevel = META.levels[META.levels.findIndex((l) => l.id === level) + 1];
  return h("section", { class: "lesson-panel", "aria-labelledby": "lessonTitle" },
    h("h2", { id: "lessonTitle" }, "Bài giảng"),
    q?.lesson ? h("div", { class: "lesson-text" }, ...q.lesson.split(/\n+/).map((t) => h("p", {}, t))) : null,
    h("h3", {}, "Câu trả lời đạt chuẩn cần nêu được"),
    h("ul", { class: "list list--good" }, ...(q?.points ?? []).map((t) => h("li", {}, icon("check"), h("span", {}, rich(t))))),
    q?.followUp ? h("p", { class: "followup-hint" }, h("b", {}, "Interviewer thường hỏi vặn: "), rich(q.followUp)) : null,
    h("nav", { class: "lesson-nav", "aria-label": "Chuyển bài" },
      prev ? h("a", { class: "btn btn--line", href: `#/lesson/${prev.id}` }, "Bài trước") : h("span"),
      next
        ? h("a", { class: "btn btn--primary lesson-nav__next", href: `#/lesson/${next.id}` }, h("span", { class: "lesson-nav__label" }, "Bài tiếp theo"), h("span", {}, next.title))
        : h("div", { class: "lesson-nav__end" },
            h("a", { class: "btn btn--primary", href: `#/exam/${level}` }, "Làm bài kiểm tra cuối chặng"),
            nextLevel ? h("a", { class: "btn btn--line", href: `#/level/${nextLevel.id}` }, `Sang chặng ${nextLevel.name}`) : null)));
}

async function renderFeedback(item) {
  const sess = S;
  const fb = $("#feedback");
  const skippedLesson = sess.mode === "lesson" && item.result.verdict === "skipped";
  const parts = [h("h2", { class: "sr-title" }, "Nhận xét"), ...(skippedLesson ? [] : resultBlock(item.result))];
  const isLast = sess.items.length >= sess.count;
  const nextBtn = () => h("button", { class: "btn btn--primary", type: "button", onclick: () => nextQuestion() }, isLast ? "Xem kết quả" : "Câu tiếp theo");
  const canFollow = !skippedLesson && item.result.followUp && !item.followUp;

  if (item.followUp?.result) {
    parts.push(h("h3", { class: "fu-title" }, "Câu hỏi vặn: ", item.followUp.question.question));
    if (item.followUp.result.verdict === "skipped") parts.push(h("p", { class: "muted" }, "Bạn đã bỏ qua câu hỏi vặn."));
    else parts.push(...resultBlock(item.followUp.result, true));
  }
  if (sess.mode === "lesson") {
    if (canFollow) parts.push(h("div", { class: "next-row" },
      h("button", { class: "btn btn--primary", type: "button", onclick: () => startFollowUp(item) }, "Trả lời câu hỏi vặn")));
    const panel = await lessonPanel(item);
    if (S !== sess) return;
    parts.push(panel);
  } else if (item.followUp?.result || !canFollow) {
    parts.push(h("div", { class: "next-row" }, nextBtn()));
  } else {
    parts.push(h("div", { class: "next-row" },
      h("button", { class: "btn btn--line", type: "button", onclick: () => nextQuestion() }, isLast ? "Bỏ qua, xem kết quả" : "Bỏ qua, câu tiếp"),
      h("button", { class: "btn btn--primary", type: "button", onclick: () => startFollowUp(item) }, "Trả lời câu hỏi vặn")));
  }
  fb.replaceChildren(...parts);
  fb.hidden = false;
  fb.children[1]?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function startFollowUp(item) {
  const q = item.question;
  item.followUp = {
    question: {
      id: `${q.id}-fu`,
      source: q.source,
      topic: q.topic,
      title: `Hỏi vặn: ${q.title}`,
      scenario: `Câu gốc: ${q.question}\nỨng viên đã trả lời: ${item.answer.slice(0, 1500)}`,
      code: "",
      question: item.result.followUp,
      points: [],
    },
    answer: "",
    result: null,
  };
  $("#feedback").hidden = true;
  renderQuestion({ ...item.followUp.question, scenario: "Interviewer hỏi tiếp dựa trên câu trả lời vừa rồi của bạn." }, true);
}

// ───── Đồng hồ ─────
function startTimer() {
  // Buổi đầy đủ dùng một đồng hồ chung đếm ngược tới hết buổi
  if (S.mode === "interview") {
    if (timerId) return;
    const el = $("#timer");
    el.hidden = false;
    const tick = () => {
      const left = Math.max(0, Math.round((S.deadline - Date.now()) / 1000));
      const m = String(Math.floor(left / 60)).padStart(2, "0");
      const sec = String(left % 60).padStart(2, "0");
      el.textContent = `Còn ${m}:${sec}`;
      el.classList.toggle("timer--low", left <= 5 * 60);
      el.setAttribute("aria-label", `Buổi phỏng vấn còn ${m} phút ${sec} giây`);
      if (left === 5 * 60) el.setAttribute("aria-live", "assertive");
      if (left <= 0) {
        clearInterval(timerId);
        timerId = null;
        S.timeUp = true;
        $("#roomWarning").textContent = "Hết thời gian của buổi phỏng vấn. Interviewer sẽ tổng kết sau câu trả lời này.";
        $("#roomWarning").hidden = false;
        if (!busy && !current()?.question) finish();
      }
    };
    tick();
    timerId = setInterval(tick, 1000);
    return;
  }
  stopTimer();
  if (!S.timerMin) return;
  const el = $("#timer");
  let left = S.timerMin * 60;
  el.hidden = false;
  const tick = () => {
    const m = String(Math.floor(left / 60)).padStart(2, "0");
    const s = String(left % 60).padStart(2, "0");
    el.textContent = `${m}:${s}`;
    el.classList.toggle("timer--low", left <= 30);
    el.setAttribute("aria-label", `Còn ${m} phút ${s} giây`);
    if (left === 30) el.setAttribute("aria-live", "assertive");
    if (left <= 0) {
      stopTimer();
      $("#roomWarning").textContent = "Hết giờ cho câu này.";
      $("#roomWarning").hidden = false;
      if ($("#answer").value.trim()) $("#answerForm").requestSubmit();
      else $("#skipBtn").click();
      return;
    }
    left--;
  };
  tick();
  timerId = setInterval(tick, 1000);
}
// Đồng hồ từng câu dừng khi nộp bài; đồng hồ của buổi đầy đủ thì chạy tiếp
function stopQuestionTimer() {
  if (S?.mode !== "interview") stopTimer();
}
function stopTimer() {
  clearInterval(timerId);
  timerId = null;
  $("#timer").setAttribute("aria-live", "off");
  $("#timer").hidden = true;
}

// ───── Kết quả phỏng vấn thử ─────
function itemScore(i) {
  const main = i.result?.score ?? 0;
  const fu = i.followUp?.result?.score;
  return typeof fu === "number" ? Math.round((main * 0.7 + fu * 0.3) * 10) / 10 : main;
}

function scoreRing(avg, good) {
  const C = 2 * Math.PI * 58;
  const ring = document.createElementNS(SVG_NS, "svg");
  ring.setAttribute("viewBox", "0 0 140 140");
  ring.setAttribute("class", "ring");
  ring.setAttribute("role", "img");
  ring.setAttribute("aria-label", `Điểm trung bình ${avg} trên 10`);
  // Chỉ chèn số, không có dữ liệu người dùng
  ring.innerHTML = `<circle cx="70" cy="70" r="58" fill="none" stroke="var(--line)" stroke-width="12"/>
    <circle cx="70" cy="70" r="58" fill="none" stroke="${good ? "var(--good)" : "var(--bad)"}" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${(avg / 10) * C} ${C}" transform="rotate(-90 70 70)"/>
    <text x="70" y="78" text-anchor="middle">${avg}</text><text x="70" y="98" text-anchor="middle" class="sub">/ 10</text>`;
  return ring;
}

function finish() {
  if (S.mode === "interview") return finishInterview();
  stopTimer();
  S.done = true;
  const items = S.items.filter((i) => i.result);
  const avg = items.length ? Math.round((items.reduce((a, i) => a + itemScore(i), 0) / items.length) * 10) / 10 : 0;
  const passed = avg >= 6;

  const byTopic = {};
  items.forEach((i) => ((byTopic[i.topic] ??= []).push(itemScore(i))));
  const topicRows = Object.entries(byTopic).map(([t, arr]) => [META.topics[t] || t, Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10]);
  const gaps = items.flatMap((i) => i.result.gaps || []).slice(0, 10);

  store.set("nf-history", [
    { at: Date.now(), level: S.levelName, levelId: S.level, avg, n: items.length, passed },
    ...store.get("nf-history", []),
  ].slice(0, 30));

  const ring = scoreRing(avg, passed);

  $("#report").replaceChildren(
    h("div", { class: "report-head" }, ring,
      h("div", {},
        h("p", { class: "muted" }, `Kết quả phỏng vấn thử chặng ${S.levelName}`),
        h("h1", {}, passed ? `Bạn đạt ngưỡng ${S.levelName}` : `Chưa đạt ngưỡng ${S.levelName}`),
        h("p", { class: "muted" }, passed
          ? "Điểm trung bình từ 6/10 trở lên. Hãy thử chặng cao hơn để biết khoảng cách còn lại."
          : "Ngưỡng đạt là 6/10. Ôn lại các bài có điểm thấp trong chặng rồi thử lại."),
        S.note ? h("p", { class: "notice", role: "status" }, S.note) : null,
        h("div", { class: "actions" },
          h("a", { class: "btn btn--primary", href: `#/level/${S.level}` }, "Ôn lại chặng này"),
          h("a", { class: "btn btn--line", href: `#/exam/${S.level}` }, "Làm lại")))),
    h("div", { class: "panel table-wrap" },
      h("table", {},
        h("thead", {}, h("tr", {}, h("th", {}, "#"), h("th", {}, "Câu hỏi"), h("th", {}, "Chủ đề"), h("th", {}, "Kết quả"), h("th", {}, "Điểm"))),
        h("tbody", {}, ...items.map((i, k) =>
          h("tr", {},
            h("td", { class: "num" }, k + 1),
            h("td", {}, i.question.title, i.followUp?.result?.score != null ? h("div", { class: "muted small" }, `Câu hỏi vặn: ${i.followUp.result.score}/10`) : null),
            h("td", {}, META.topics[i.topic] || i.topic),
            h("td", {}, h("span", { class: `vlabel v-${i.result.verdict}` }, VERDICT[i.result.verdict] || i.result.verdict)),
            h("td", { class: "num" }, `${itemScore(i)}/10`)))))),
    h("div", { class: "report-grid" },
      h("figure", { class: "panel chart" },
        h("figcaption", {}, h("h3", {}, "Điểm trung bình theo chủ đề")),
        h("ol", { class: "bars", "aria-label": "Điểm theo chủ đề" }, ...topicRows.map(([name, v]) =>
          h("li", { tabindex: "0", "aria-label": `${name}: ${v}/10` },
            h("span", { class: "lbl" }, name),
            h("span", { class: "track" }, h("span", { class: "fill", style: `width:${v * 10}%` }), h("span", { class: "val" }, v)))))),
      h("div", { class: "panel" }, h("h3", {}, "Cần ôn lại"),
        gaps.length ? h("ul", { class: "list list--bad" }, ...gaps.map((g) => h("li", {}, icon("x"), h("span", {}, rich(g))))) : h("p", { class: "muted" }, "Không có thiếu sót nổi bật."))),
  );
  show("report");
}

// ───── Kết quả buổi phỏng vấn đầy đủ ─────
const HIRE = [
  [8, "Strong hire", "Rất phù hợp với chặng này. Bạn trả lời có chiều sâu và chịu được câu hỏi vặn."],
  [6.5, "Hire", "Đạt chuẩn chặng này. Vẫn còn vài chỗ nên củng cố trước khi đi phỏng vấn thật."],
  [5, "Lean no hire", "Còn thiếu so với chuẩn chặng này. Interviewer thật nhiều khả năng sẽ chưa chọn."],
  [0, "No hire", "Chưa đạt chặng này. Hãy học lại các chương có điểm thấp rồi thử lại."],
];
const avgOf = (arr) => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null);

function finishInterview() {
  stopTimer();
  S.done = true;
  // Ghép mỗi câu với phần của nó; phần kết không chấm điểm
  const rows = S.items.map((it, i) => ({ it, ri: S.roundOf[i] })).filter((r) => r.it.result);
  const graded = rows.filter((r) => typeof r.it.result.score === "number");
  const avg = avgOf(graded.map((r) => itemScore(r.it))) ?? 0;
  // Không kết luận tuyển dụng khi mới trả lời chưa được một nửa số câu dự kiến (trừ phần kết)
  const planned = S.rounds.filter((r) => r.key !== "closing").reduce((a, r) => a + r.ids.length, 0);
  const enough = graded.length >= Math.ceil(planned / 2);
  const [, verdict, verdictText] = enough
    ? HIRE.find(([min]) => avg >= min)
    : [0, "Chưa đủ để kết luận", `Bạn mới trả lời ${graded.length} trên ${planned} câu dự kiến, quá ít để đánh giá. Hãy làm lại trọn buổi để có kết luận.`];
  if (!enough && S.timeUp && !S.note) S.note = "Buổi phỏng vấn hết giờ trước khi đi hết các phần. Ở phỏng vấn thật, hãy trả lời gọn hơn để kịp thời gian.";
  const followUps = rows.filter((r) => typeof r.it.followUp?.result?.score === "number" || r.it.followUp?.answer).length;
  const minutes = Math.max(1, Math.round((Date.now() - S.startedAt) / 60_000));
  const strengths = rows.flatMap((r) => r.it.result.strengths || []).slice(0, 6);
  const gaps = rows.flatMap((r) => r.it.result.gaps || []).slice(0, 8);

  store.set("nf-history", [
    { at: Date.now(), kind: "full", level: S.levelName, levelId: S.level, avg, n: graded.length, passed: enough && avg >= 6.5, verdict },
    ...store.get("nf-history", []),
  ].slice(0, 30));

  const roundRows = S.rounds.map((r, ri) => {
    const its = graded.filter((x) => x.ri === ri);
    return { name: ROUNDS[r.key].name, key: r.key, n: its.length, avg: avgOf(its.map((x) => itemScore(x.it))) };
  });

  const detail = (r) => {
    const { it } = r;
    const res = it.result;
    const fu = it.followUp;
    return h("details", { class: "qa" },
      h("summary", {},
        h("span", { class: "qa__title" }, it.question.title),
        h("span", { class: `qa__score${typeof res.score === "number" ? (itemScore(it) >= 6 ? " good" : " low") : ""}` },
          typeof res.score === "number" ? `${itemScore(it)}/10` : VERDICT[res.verdict] || "")),
      h("div", { class: "qa__body" },
        h("p", { class: "q" }, rich(it.question.question)),
        it.answer ? h("blockquote", { class: "qa__answer" }, it.answer) : h("p", { class: "muted" }, "Bạn đã bỏ qua câu này."),
        res.summary ? h("p", {}, res.summary) : null,
        res.strengths?.length ? h("ul", { class: "list list--good" }, ...res.strengths.map((s) => h("li", {}, icon("check"), h("span", {}, rich(s))))) : null,
        res.gaps?.length ? h("ul", { class: "list list--bad" }, ...res.gaps.map((s) => h("li", {}, icon("x"), h("span", {}, rich(s))))) : null,
        fu ? h("div", { class: "qa__fu" },
          h("p", {}, h("b", {}, "Câu hỏi vặn: "), rich(fu.question.question)),
          fu.answer ? h("blockquote", { class: "qa__answer" }, fu.answer) : h("p", { class: "muted" }, "Bạn đã bỏ qua câu hỏi vặn."),
          typeof fu.result?.score === "number" ? h("p", {}, `Điểm câu hỏi vặn: ${fu.result.score}/10. ${fu.result.summary || ""}`) : null) : null,
        res.modelAnswer ? h("details", { class: "model" }, h("summary", {}, "Xem đáp án gợi ý"), h("div", { class: "body" }, res.modelAnswer)) : null));
  };

  $("#report").replaceChildren(
    h("div", { class: "report-head" }, scoreRing(avg, enough && avg >= 6.5),
      h("div", {},
        h("p", { class: "muted" }, `Kết quả buổi phỏng vấn ${S.minutes} phút, chặng ${S.levelName}`),
        h("h1", { class: `hire hire--${verdict.split(" ").join("-").toLowerCase()}` }, verdict),
        h("p", {}, verdictText),
        h("p", { class: "muted small" }, `${graded.length} câu được chấm, ${followUps} câu hỏi vặn, dùng ${minutes} phút.${META.aiEnabled ? "" : " Chưa bật AI nên điểm được chấm tự động theo ý chính, chỉ để tham khảo."}`),
        S.note ? h("p", { class: "notice", role: "status" }, S.note) : null,
        h("div", { class: "actions" },
          h("a", { class: "btn btn--primary", href: `#/level/${S.level}` }, "Ôn lại chặng này"),
          h("a", { class: "btn btn--line", href: `#/exam/${S.level}` }, "Phỏng vấn lại")))),
    h("div", { class: "panel" },
      h("h2", { class: "panel__title" }, "Điểm theo từng phần"),
      h("ol", { class: "bars", "aria-label": "Điểm theo phần" },
        ...roundRows.filter((r) => r.key !== "closing").map((r) =>
          h("li", { tabindex: "0", "aria-label": `${r.name}: ${r.avg ?? "chưa có"}` },
            h("span", { class: "lbl" }, r.name),
            h("span", { class: "track" },
              h("span", { class: "fill", style: `width:${(r.avg ?? 0) * 10}%` }),
              h("span", { class: "val" }, r.avg == null ? "chưa trả lời" : `${r.avg}/10`)))))),
    h("div", { class: "report-grid" },
      h("div", { class: "panel" }, h("h3", {}, "Điểm mạnh"),
        strengths.length ? h("ul", { class: "list list--good" }, ...strengths.map((s) => h("li", {}, icon("check"), h("span", {}, rich(s))))) : h("p", { class: "muted" }, "Chưa có điểm mạnh nổi bật.")),
      h("div", { class: "panel" }, h("h3", {}, "Cần cải thiện"),
        gaps.length ? h("ul", { class: "list list--bad" }, ...gaps.map((s) => h("li", {}, icon("x"), h("span", {}, rich(s))))) : h("p", { class: "muted" }, "Không có thiếu sót nổi bật."))),
    h("section", { class: "report-rounds" },
      h("h2", {}, "Chi tiết từng câu"),
      ...S.rounds.map((r, ri) => {
        const its = rows.filter((x) => x.ri === ri);
        if (!its.length) return null;
        return h("div", { class: "round" },
          h("h3", {}, `Phần ${ri + 1}: ${ROUNDS[r.key].name}`),
          ...its.map(detail));
      })),
    h("div", { class: "panel tips" },
      h("h3", {}, "Gợi ý cho phần \"Bạn có câu hỏi gì không?\""),
      h("ul", {}, ...META.interview.closingTips.map((t) => h("li", {}, t)))),
  );
  show("report");
}

// ───── Trang tiến độ ─────
function renderProgress() {
  const hist = store.get("nf-history", []);
  $("#progressBody").replaceChildren(
    h("div", { class: "prog-levels" },
      ...META.levels.map((l) => {
        const st = levelStats(l.id);
        return h("a", { class: "prog-level", href: `#/level/${l.id}`, "data-level": l.id },
          h("span", { class: "prog-level__name" }, l.name),
          meter(st.pct, `Tiến độ chặng ${l.name}`),
          h("span", { class: "prog-level__num" }, `${st.done}/${st.total} bài`),
          h("span", { class: "prog-level__avg" }, st.avg == null ? "Chưa có điểm" : `Trung bình ${st.avg}/10`));
      })),
    h("h2", { class: "prog-title" }, "Các buổi phỏng vấn thử"),
    hist.length
      ? h("div", { class: "panel table-wrap" }, h("table", {},
          h("thead", {}, h("tr", {}, h("th", {}, "Thời gian"), h("th", {}, "Hình thức"), h("th", {}, "Chặng"), h("th", {}, "Số câu"), h("th", {}, "Kết quả"))),
          h("tbody", {}, ...hist.map((x) => h("tr", {},
            h("td", {}, new Date(x.at).toLocaleString("vi-VN")),
            h("td", {}, x.kind === "full" ? "Buổi đầy đủ" : "Luyện nhanh"),
            h("td", {}, x.level),
            h("td", { class: "num" }, x.n),
            h("td", {}, h("span", { class: `vlabel v-${x.passed ? "pass" : "weak"}` }, x.verdict ? `${x.verdict}, ${x.avg}/10` : `${x.avg}/10, ${x.passed ? "đạt" : "chưa đạt"}`)))))))
      : h("p", { class: "muted" }, "Chưa có buổi phỏng vấn thử nào. ", h("a", { href: "#/exam" }, "Thử ngay")),
  );
  show("progress");
}

// ───── Khởi động ─────
(async function init() {
  try {
    META = await api("/api/meta");
  } catch {
    $("#aiStatus").textContent = "Không kết nối được server";
    $("#aiStatus").className = "status status--off";
    return;
  }
  const st = $("#aiStatus");
  st.textContent = META.aiEnabled ? "AI chấm điểm đang bật" : "Chưa bật AI";
  st.className = `status ${META.aiEnabled ? "status--on" : "status--off"}`;
  st.title = META.aiEnabled ? "Câu hỏi và điểm do Claude tạo" : "Chưa có ANTHROPIC_API_KEY: chấm theo ý chính";
  route();
})();
