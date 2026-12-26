// Tiến độ học, lưu trong trình duyệt. Dữ liệu của bản cũ (nf-progress, nf-history) được giữ nguyên, không ghi đè.
const KEY = "nf2", DRAFTS = "nf2-drafts", DAY = 86_400_000;
export const STEPS = [1, 3, 7, 21, 60]; // số ngày giữa các lần ôn

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export let saveFailed = false;
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); saveFailed = false; } catch { saveFailed = true; } };

const empty = () => ({ v: 2, parts: {}, done: {}, reviews: {}, qa: {}, exams: {}, placement: null, spoken: {}, lastOpen: null });
let S = { ...empty(), ...read(KEY, {}) };
let META = null;
export const setMeta = (m) => { META = m; };
export const aiOn = () => Boolean(META.aiEnabled);
export const state = () => S;
const save = () => { write(KEY, S); };
// Mở hai tab: tab này nhận tiến độ vừa lưu ở tab kia
addEventListener("storage", (e) => { if (e.key === KEY) S = { ...empty(), ...read(KEY, {}) }; });

/* ---------- Bản nháp ---------- */
export const draft = (key) => read(DRAFTS, {})[key];
export function saveDraft(key, value) {
  const all = read(DRAFTS, {});
  if (value == null) delete all[key]; else all[key] = value;
  write(DRAFTS, all);
}

/* ---------- Thực hành ---------- */
const units = () => META.outline.modules.flatMap((m) => [...m.lessons.map((l) => ({ ...l, module: m, kind: "lesson" })), ...(m.project ? [{ ...m.project, module: m, kind: "project" }] : [])]);
export const unitOf = (id) => units().find((u) => u.id === id) ?? (META.outline.capstone?.id === id ? { ...META.outline.capstone, kind: "capstone" } : null);
export const partState = (id, i) => S.parts[`${id}:${i}`] ?? { tries: 0, ok: false };
export const isDone = (id) => Boolean(S.done[id]);
export const started = (id) => Object.keys(S.parts).some((k) => k.startsWith(`${id}:`));

/** Ghi một lần nộp. Bài chỉ hoàn thành khi mọi phần đều đạt. Trả về true nếu vừa hoàn thành. */
export function recordPart(id, i, ok) {
  const p = { ...partState(id, i) };
  p.tries++; p.at = Date.now();
  if (ok && !p.ok) { p.ok = true; p.passedTry = p.tries; }
  S.parts[`${id}:${i}`] = p;
  const unit = unitOf(id);
  const complete = unit?.parts.length > 0 && unit.parts.every((_, k) => partState(id, k).ok);
  let fresh = false;
  if (complete && !S.done[id]) {
    fresh = true;
    const assisted = unit.parts.some((_, k) => partState(id, k).assisted);
    S.done[id] = { at: Date.now(), assisted };
    // Đã xem lời giải thì gặp lại sớm hơn
    if (unit.recall) S.reviews[id] = { step: assisted ? 0 : 1, due: Date.now() + (assisted ? 1 : 3) * DAY, lapses: 0, seen: 0 };
  }
  save();
  return fresh;
}
export function markAssisted(id, i) { const p = { ...partState(id, i) }; if (!p.ok) p.assisted = true; S.parts[`${id}:${i}`] = p; save(); }

/* ---------- Ôn lại ---------- */
export const due = (now = Date.now()) => Object.entries(S.reviews).filter(([id, r]) => r.due <= now && unitOf(id)).sort((a, b) => a[1].due - b[1].due).map(([id]) => id);
export const nextDue = () => Math.min(...Object.values(S.reviews).map((r) => r.due));
export const reviewRef = (id) => `${id}#${(S.reviews[id]?.seen ?? 0) % unitOf(id).recall}`;
export function recordReview(id, ok) {
  const r = S.reviews[id];
  if (!r) return null;
  r.seen++;
  if (ok) r.step = Math.min(r.step + 1, STEPS.length - 1); else { r.step = 0; r.lapses++; }
  const days = STEPS[r.step];
  r.due = Date.now() + days * DAY; r.last = Date.now();
  save();
  return days;
}

/* ---------- Hỏi đáp, thi, đầu vào ---------- */
export function recordQa(id, ok) { S.qa[id] = { ok: ok || S.qa[id]?.ok || false, last: ok, at: Date.now() }; save(); }
export function recordExam(level, score, total) {
  const pct = Math.round((score / total) * 100), old = S.exams[level];
  S.exams[level] = { best: Math.max(pct, old?.best ?? 0), last: pct, at: Date.now(), passed: Boolean(old?.passed) || pct >= 80, tries: (old?.tries ?? 0) + 1 };
  save();
}
export function setPlacement(p) { S.placement = p; save(); }
export function saveSpoken(id, v) { S.spoken[id] = v; save(); }
export function setLast(id) { S.lastOpen = id; save(); }

/* ---------- Thống kê ---------- */
export function moduleStats(m) {
  const all = [...m.lessons, ...(m.project ? [m.project] : [])];
  const done = all.filter((x) => isDone(x.id)).length;
  return { done, total: all.length, complete: done === all.length };
}
export const levelModules = (id) => META.outline.modules.filter((m) => m.level === id);
export function levelStats(id) {
  const s = levelModules(id).map(moduleStats);
  return { done: s.reduce((a, x) => a + x.done, 0), total: s.reduce((a, x) => a + x.total, 0), exam: S.exams[id], complete: s.every((x) => x.complete) && Boolean(S.exams[id]?.passed) };
}

/** Trạng thái một bài để vẽ vạch test. */
export function mark(id) {
  if (isDone(id)) return S.reviews[id]?.due <= Date.now() ? "due" : "pass";
  return Object.keys(S.parts).some((k) => k.startsWith(`${id}:`) && !S.parts[k].ok && S.parts[k].tries) ? "fail" : "none";
}
export const MARK_TEXT = { pass: "đã đạt", due: "đến hạn ôn", fail: "đã thử, chưa đạt", none: "chưa làm" };

/** Việc nên làm tiếp theo, kèm lý do để người học hiểu vì sao. */
export function nextStep() {
  const o = META.outline, waiting = due();
  if (waiting.length >= 5) return { kind: "review", href: "#/review", title: `Ôn ${waiting.length} bài đến hạn`, why: "Có từ 5 bài đến hạn thì ôn trước. Kiến thức cũ rơi rụng nhanh hơn tốc độ học bài mới.", go: "Bắt đầu ôn" };
  const from = Math.max(0, o.levels.findIndex((l) => l.id === (S.placement?.level ?? o.levels[0].id)));
  const order = [...o.levels.slice(from), ...o.levels.slice(0, from)];
  for (const l of order) {
    for (const m of levelModules(l.id)) {
      const lesson = m.lessons.find((x) => x.parts.length && !isDone(x.id));
      if (lesson) return { kind: "lesson", href: `#/l/${lesson.id}`, title: lesson.title, sub: `${l.name}, ${m.name}`, why: lesson.can, minutes: lesson.minutes, go: started(lesson.id) ? "Làm tiếp bài này" : "Học bài này" };
      if (m.project && !isDone(m.project.id)) return { kind: "project", href: `#/p/${m.project.id}`, title: m.project.title, sub: `Mini project, ${m.name}`, why: m.project.goal, minutes: m.project.minutes, go: started(m.project.id) ? "Làm tiếp project" : "Bắt đầu project" };
    }
    if (!S.exams[l.id]?.passed) return { kind: "exam", href: `#/exam/${l.id}`, title: `Kiểm tra cuối chặng ${l.name}`, why: "20 câu trộn từ mọi bài của chặng. Đạt từ 80% là qua chặng.", minutes: 25, go: "Vào bài kiểm tra" };
  }
  if (o.capstone && !isDone(o.capstone.id)) return { kind: "capstone", href: "#/capstone", title: o.capstone.title, sub: "Project tổng hợp", why: o.capstone.goal, minutes: o.capstone.minutes, go: "Mở project tổng hợp" };
  return waiting.length ? { kind: "review", href: "#/review", title: `Ôn ${waiting.length} bài đến hạn`, why: "Bạn đã đi hết lộ trình. Việc còn lại là giữ kiến thức.", go: "Bắt đầu ôn" }
    : { kind: "interview", href: "#/interview", title: "Phỏng vấn thử", why: "Bạn đã đi hết lộ trình và không còn bài đến hạn.", go: "Vào phỏng vấn" };
}

/** Module yếu nhất, kèm dấu hiệu cụ thể. */
export function weakSpots(limit = 3) {
  return META.outline.modules.map((m) => {
    const ids = [...m.lessons, ...(m.project ? [m.project] : [])];
    let score = 0; const why = [];
    const lapses = ids.reduce((a, x) => a + (S.reviews[x.id]?.lapses ?? 0), 0);
    const parts = ids.flatMap((x) => x.parts.map((_, i) => partState(x.id, i)));
    const stuck = parts.filter((p) => !p.ok && p.tries >= 2).length, assisted = parts.filter((p) => p.assisted).length, hard = parts.filter((p) => p.ok && p.passedTry >= 5).length;
    if (lapses) { score += lapses * 3; why.push(`quên ${lapses} lần khi ôn`); }
    if (stuck) { score += stuck * 3; why.push(`${stuck} bài thử nhiều lần chưa đạt`); }
    if (assisted) { score += assisted * 2; why.push(`${assisted} bài phải xem lời giải`); }
    if (hard) { score += hard; why.push(`${hard} bài cần từ 5 lần thử`); }
    const target = ids.find((x) => mark(x.id) === "fail") ?? ids.find((x) => S.reviews[x.id]?.lapses) ?? ids.find((x) => x.parts.some((_, i) => partState(x.id, i).assisted));
    return { module: m, score, why, target };
  }).filter((x) => x.score).sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Bằng chứng cho năm tiêu chí master. */
export function masterStats() {
  const all = units().filter((u) => u.parts.length);
  return META.outline.master.map((c) => {
    const mine = all.filter((u) => u.master?.includes(c.id)), done = mine.filter((u) => isDone(u.id));
    const cap = META.outline.capstone;
    return { ...c, lessons: mine.filter((u) => u.kind === "lesson"), projects: mine.filter((u) => u.kind === "project"), done: done.length, total: mine.length, alone: done.filter((u) => !S.done[u.id].assisted).length, capstone: cap?.master.includes(c.id) ? isDone(cap.id) : null };
  });
}

/* ---------- Dữ liệu cũ, xuất và nhập ---------- */
export const legacy = () => read("nf-progress", {});
export const history = () => read("nf-history", []);
export const addHistory = (x) => write("nf-history", [x, ...history()].slice(0, 60));
export const pref = (k, d) => read(k, d);
export const setPref = (k, v) => write(k, v);
export const hasStarted = () => Object.keys(S.parts).length > 0 || Boolean(S.placement) || Object.keys(S.qa).length > 0;

export const exportAll = () => JSON.stringify({ app: "netforge", at: new Date().toISOString(), progress: S, drafts: read(DRAFTS, {}), history: history(), old: legacy() }, null, 1);
/** Gộp file sao lưu vào tiến độ hiện có: không xóa gì, bên nào đi xa hơn thì giữ bên đó. */
export function importAll(text) {
  let d; try { d = JSON.parse(text); } catch { throw new Error("File này không phải JSON hợp lệ."); }
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  if (d?.app !== "netforge" || !d.progress) throw new Error("File này không phải bản sao lưu của NetForge.");
  const p = obj(d.progress);
  for (const [k, v] of Object.entries(obj(p.parts))) { const mine = S.parts[k]; if (v && (!mine || (v.ok && !mine.ok))) S.parts[k] = { tries: Number(v.tries) || 0, ok: Boolean(v.ok), at: Number(v.at) || 0, assisted: Boolean(v.assisted), passedTry: Number(v.passedTry) || undefined }; }
  for (const [k, v] of Object.entries(obj(p.done))) if (v) S.done[k] ??= { at: Number(v.at) || Date.now(), assisted: Boolean(v.assisted) };
  for (const [k, v] of Object.entries(obj(p.reviews))) if (v && (!S.reviews[k] || Number(v.seen) > S.reviews[k].seen)) S.reviews[k] = { step: Math.min(STEPS.length - 1, Math.max(0, Number(v.step) || 0)), due: Number(v.due) || Date.now(), lapses: Number(v.lapses) || 0, seen: Number(v.seen) || 0 };
  for (const [k, v] of Object.entries(obj(p.qa))) if (v && !S.qa[k]?.ok) S.qa[k] = { ok: Boolean(v.ok), last: Boolean(v.last), at: Number(v.at) || 0 };
  for (const [k, v] of Object.entries(obj(p.exams))) if (v && !(S.exams[k]?.best >= v.best)) S.exams[k] = { best: Number(v.best) || 0, last: Number(v.last) || 0, at: Number(v.at) || 0, passed: Boolean(v.passed), tries: Number(v.tries) || 1 };
  for (const [k, v] of Object.entries(obj(p.spoken))) if (v?.text) S.spoken[k] ??= v;
  if (!S.placement && META.outline.levels.some((l) => l.id === p.placement?.level)) S.placement = p.placement;
  save();
  write(DRAFTS, { ...obj(d.drafts), ...read(DRAFTS, {}) });
  if (!history().length && Array.isArray(d.history)) write("nf-history", d.history);
}
