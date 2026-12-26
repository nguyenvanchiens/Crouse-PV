// Gộp câu hỏi gốc (data/) với phần học và thực hành (data/learn/), rồi tạo bản gửi cho trình duyệt.
// Đáp án, lời giải và bộ chấm luôn ở lại server cho tới khi người học nộp bài.
import { readdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { BANK } from "../data/course.js";
import { LEVELS, TOPICS } from "../data/levels.js";
import { MASTER } from "../data/master.js";
import { gradeChoice, gradeRules, gradeSteps, orderOf } from "./check.js";

const LEARN = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "learn");

async function load(dir) {
  const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith(".js") && !f.startsWith("_")).sort();
  // Một file lỗi cú pháp không được kéo sập cả khóa học: báo ra console và bỏ qua file đó
  const loaded = await Promise.all(files.map(async (f) => {
    try { return { file: f, ...(await import(pathToFileURL(path.join(dir, f)).href)).default }; }
    catch (e) { console.error(`data/learn/${f}: ${e.message}`); return null; }
  }));
  return loaded.filter(Boolean);
}

const all = await load(LEARN);

// Lỗi trong bài review được khai bằng đoạn chữ có trong dòng ("at") để không lệch khi sửa code; đổi ra số dòng ở đây
for (const m of all) for (const part of [...Object.values(m.lessons ?? {}).flatMap((l) => l.practice ?? []), ...(m.project?.parts ?? []), ...(m.capstone?.parts ?? [])]) {
  const lines = part.code?.text?.split("\n");
  for (const s of part.steps ?? []) for (const l of [...(s.lines ?? []), ...(s.decoys ?? [])]) {
    if (!l.at) continue;
    l.n = [l.at].flat().map((t) => {
      const hits = (lines ?? []).flatMap((x, i) => (x.includes(t) ? [i + 1] : []));
      if (hits.length !== 1) l.missing = t;
      return hits[0] ?? 0;
    });
  }
}
const modulesById = new Map(all.filter((m) => m.lessons).map((m) => [`${m.level}-${m.topic}`, m]));
export const LEARN_FILES = all;
export const QA = Object.assign({}, ...all.filter((m) => m.qa).map((m) => m.qa));
export const PLACEMENT = all.find((m) => m.placement)?.placement ?? [];
export const CAPSTONE = all.find((m) => m.capstone)?.capstone ?? null;

const base = new Map(BANK.map((q) => [q.id, q]));

/** 25 module theo đúng thứ tự học. */
export const MODULES = LEVELS.flatMap((l) => {
  const topics = [...new Set(BANK.filter((q) => q.level === l.id).map((q) => q.topic))]
    .sort((a, b) => (l.topics.indexOf(a) + 1 || 99) - (l.topics.indexOf(b) + 1 || 99));
  return topics.map((t) => {
    const id = `${l.id}-${t}`, learn = modulesById.get(id);
    const inBank = BANK.filter((q) => q.level === l.id && q.topic === t).map((q) => q.id);
    // Module tự khai thứ tự bài để độ khó tăng dần; bài nào chưa khai vẫn hiện ở cuối
    const order = learn ? [...Object.keys(learn.lessons).filter((x) => inBank.includes(x)), ...inBank.filter((x) => !learn.lessons[x])] : inBank;
    return { id, level: l.id, topic: t, name: TOPICS[t] ?? t, order, learn };
  });
});

const lessonModule = new Map(MODULES.flatMap((m) => m.order.map((id) => [id, m])));
const projects = new Map(MODULES.filter((m) => m.learn?.project).map((m) => [m.learn.project.id, { ...m.learn.project, module: m }]));

/** Danh sách phần thực hành của bài, project hoặc capstone. */
export function partsOf(id) {
  if (CAPSTONE && id === CAPSTONE.id) return CAPSTONE.parts;
  if (projects.has(id)) return projects.get(id).parts;
  const m = lessonModule.get(id);
  return m?.learn?.lessons[id]?.practice ?? null;
}

const publicStep = (step, seed, code) => {
  const s = { kind: step.kind, q: step.q, unit: step.unit, code: step.code };
  if (step.options) s.options = orderOf(step, seed).map((i) => step.options[i].t);
  if (step.items) s.options = orderOf(step, seed).map((i) => step.items[i].t);
  if (step.kind === "lines") { s.count = step.lines.length; s.total = code.split("\n").length; }
  return s;
};

export function publicPart(part, seed) {
  const p = { type: part.type, title: part.title, brief: part.brief, hints: part.hints ?? [], minutes: part.minutes };
  if (part.type === "csharp") Object.assign(p, { profile: part.requires ?? "console", given: part.given, starter: part.starter, tests: part.tests });
  else if (part.type === "sql") Object.assign(p, { schema: part.schema, sample: part.datasets[0].sql, starter: part.starter, probe: part.probe, checks: [...part.datasets.map((d) => d.name), ...(part.plans ?? []).map((x) => x.name), ...(part.rules ?? []).map((r) => r.name)] });
  else if (part.type === "steps") Object.assign(p, { code: part.code, evidence: part.evidence?.map(({ key, ...e }) => e), budget: part.budget, steps: part.steps.map((s, i) => publicStep(s, `${seed}:${i}`, part.code?.text)) });
  else if (part.type === "text") Object.assign(p, { lang: part.lang, starter: part.starter, checks: part.rules.map((r) => r.name) });
  else if (part.type === "write") Object.assign(p, { template: part.template, checks: part.rules.map((r) => r.name), rubric: part.rubric });
  else if (part.type === "service") Object.assign(p, { port: part.port, contract: part.contract, phases: part.phases, checks: part.checks.map(({ name, why, group }) => ({ name, why, group })) });
  return p;
}

/** Lời giải, chỉ gửi khi người học yêu cầu. */
export function solutionOf(id, index) {
  const part = partsOf(id)?.[index];
  if (!part) return null;
  if (part.type === "steps") {
    const seed = `${id}:${index}`;
    return {
      debrief: part.debrief,
      steps: part.steps.map((s, i) => {
        const order = orderOf(s, `${seed}:${i}`);
        if (s.options) return { right: order.map((o, pos) => (s.options[o].ok ? pos : -1)).filter((x) => x >= 0), notes: order.map((o) => s.options[o].why ?? ""), why: s.why };
        if (s.kind === "order") return { right: s.items.map((_, orig) => order.indexOf(orig)), why: s.why };
        if (s.kind === "number") return { right: s.answer, why: s.why };
        return { right: s.lines.map((l) => [l.n].flat()[0]), notes: s.lines.map((l) => `${l.label}: ${l.why}`), why: s.why };
      }),
      evidence: part.evidence?.filter((e) => e.key).map((e) => e.title),
    };
  }
  return { code: part.solution ?? part.model, debrief: part.debrief };
}

/** Chấm mọi dạng trừ C# và SQL (hai dạng đó chạy bất đồng bộ ở runner và sqllab). */
export function gradePart(id, index, answer) {
  const part = partsOf(id)[index];
  if (part.type === "steps") return gradeSteps(part, answer, `${id}:${index}`);
  if (part.type === "text" || part.type === "write") return gradeRules(part, answer);
  throw new Error(`Không chấm trực tiếp dạng "${part.type}"`);
}

/* ---------- Bài học ---------- */

const minutesOf = (parts) => parts?.reduce((s, p) => s + (p.minutes ?? 0), 0) ?? 0;
const partInfo = (parts) => (parts ?? []).map((p) => ({ type: p.type, profile: p.type === "csharp" ? p.requires ?? "console" : undefined, title: p.title }));

export function lessonView(id) {
  const q = base.get(id), m = lessonModule.get(id);
  if (!q || !m) return null;
  const l = m.learn?.lessons[id];
  return {
    id, module: m.id, title: q.title, scenario: q.scenario, code: q.code, question: q.question, followUp: q.followUp,
    points: q.points.map((p) => p.text),
    can: l?.can, master: l?.master, minutes: l?.minutes,
    sections: l?.sections ?? [{ h: "Bài giảng", p: [q.lesson].flat() }],
    fix: l?.fix, mistakes: l?.mistakes, followUpAnswer: l?.followUp, sources: l?.sources,
    parts: (l?.practice ?? []).map((p, i) => publicPart(p, `${id}:${i}`)),
    recall: l?.recall?.length ?? 0,
  };
}

export function projectView(id) {
  const p = CAPSTONE?.id === id ? { ...CAPSTONE, module: null } : projects.get(id);
  if (!p) return null;
  return { id, module: p.module?.id ?? null, title: p.title, goal: p.goal, brief: p.brief, master: p.master, minutes: p.minutes, intro: p.intro, rubric: p.rubric, parts: p.parts.map((x, i) => publicPart(x, `${id}:${i}`)) };
}

/* ---------- Câu hỏi ngắn: ôn lại, hỏi đáp, đầu vào, kiểm tra cuối chặng ---------- */

// ref: "<id bài>#<số>" cho câu ôn lại, "<id câu>" cho hỏi đáp, "place#<số>" cho kiểm tra đầu vào
export function itemOf(ref) {
  const [id, n] = String(ref).split("#");
  if (id === "place") return PLACEMENT[Number(n)] ?? null;
  if (n === undefined) return QA[id]?.check ?? null;
  return lessonModule.get(id)?.learn?.lessons[id]?.recall?.[Number(n)] ?? null;
}

export function publicItem(ref) {
  const it = itemOf(ref);
  if (!it) return null;
  const id = ref.split("#")[0], m = lessonModule.get(id);
  return { ref, q: it.q, code: it.code, many: it.options.filter((o) => o.ok).length > 1, options: orderOf({ kind: "one", options: it.options }, ref).map((i) => it.options[i].t), lesson: m ? id : null, title: base.get(id)?.title, level: it.level ?? m?.level, topic: it.topic ?? m?.topic ?? base.get(id)?.topic };
}

export function gradeItem(ref, picks) {
  const it = itemOf(ref);
  if (!it) return null;
  const r = gradeChoice({ kind: "many", options: it.options, why: it.why }, picks, ref);
  // Câu hỏi ngắn chỉ trả lời một lần, nên luôn cho xem đáp án đúng sau khi nộp
  const order = orderOf({ kind: "one", options: it.options }, ref);
  return { ref, ok: r.ok, right: order.map((o, i) => (it.options[o].ok ? i : -1)).filter((i) => i >= 0), notes: order.map((o) => it.options[o].why ?? ""), why: it.why ?? "" };
}

export function qaView(id) {
  const q = base.get(id);
  if (!q || !["rapid", "real"].includes(q.kind)) return null;
  const x = QA[id];
  return { id, kind: q.kind, title: q.title, scenario: q.scenario, code: q.code, question: q.question, followUp: q.followUp, origin: q.origin, topic: q.topic, levels: q.levels, points: q.points.map((p) => p.text), answer: x?.answer ?? [], example: x?.code, trap: x?.trap, followUpAnswer: x?.followUp, check: x?.check ? ref1(id) : null };
}
const ref1 = (id) => publicItem(id);

/** Bộ câu của một chặng để ra đề: câu ôn lại của mọi bài cộng câu hỏi đáp của chặng. */
export function examRefs(level) {
  const recall = MODULES.filter((m) => m.level === level).flatMap((m) => m.order.flatMap((id) => (m.learn?.lessons[id]?.recall ?? []).map((_, i) => `${id}#${i}`)));
  const qa = BANK.filter((q) => ["rapid", "real"].includes(q.kind) && q.levels?.includes(level) && QA[q.id]?.check).map((q) => q.id);
  return { recall, qa };
}

/* ---------- Tổng quan khóa học ---------- */

export const OUTLINE = {
  levels: LEVELS.map((l) => ({ ...l, modules: MODULES.filter((m) => m.level === l.id).map((m) => m.id) })),
  modules: MODULES.map((m) => ({
    id: m.id, level: m.level, topic: m.topic, name: m.name,
    goal: m.learn?.goal, before: m.learn?.before, primer: m.learn?.primer,
    lessons: m.order.map((id) => {
      const l = m.learn?.lessons[id];
      return { id, title: base.get(id).title, can: l?.can, master: l?.master ?? [], minutes: l?.minutes ?? 0, parts: partInfo(l?.practice), recall: l?.recall?.length ?? 0 };
    }),
    project: m.learn?.project ? { id: m.learn.project.id, title: m.learn.project.title, goal: m.learn.project.goal, master: m.learn.project.master, minutes: m.learn.project.minutes ?? minutesOf(m.learn.project.parts), parts: partInfo(m.learn.project.parts) } : null,
  })),
  qa: BANK.filter((q) => ["rapid", "real"].includes(q.kind)).map((q) => ({ id: q.id, kind: q.kind, title: q.title, topic: q.topic, levels: q.levels, check: Boolean(QA[q.id]?.check) })),
  capstone: CAPSTONE ? { id: CAPSTONE.id, title: CAPSTONE.title, goal: CAPSTONE.goal, minutes: CAPSTONE.minutes, master: CAPSTONE.master, parts: partInfo(CAPSTONE.parts) } : null,
  placement: PLACEMENT.length,
  master: MASTER,
};
