// Luật cho nội dung trong data/learn. Dùng chung cho test và script kiểm tra khi soạn bài.
import { MASTER } from "../data/master.js";

const HINTS = { fresher: [2, 3], junior: [2, 2], middle: [1, 2], senior: [1, 1], lead: [0, 1] };
const TYPES = ["csharp", "sql", "steps", "text", "write", "service"];
const BANNED = /\b(todo|tbd|lorem|placeholder)\b|sẽ bổ sung|đang cập nhật|cập nhật sau|viết sau/i;
const masters = new Set(MASTER.map((m) => m.id));

const text = (v, min = 1) => typeof v === "string" && v.trim().length >= min;

function* strings(v, path = "") {
  if (typeof v === "string") yield [path, v];
  else if (Array.isArray(v)) for (const [i, x] of v.entries()) yield* strings(x, `${path}[${i}]`);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) yield* strings(x, path ? `${path}.${k}` : k);
}

function choice(q, at, err) {
  if (!text(q.q, 10)) err(at, "thiếu câu hỏi");
  if (!Array.isArray(q.options) || q.options.length < 3) return err(at, "cần ít nhất 3 phương án");
  if (!q.options.some((o) => o.ok)) err(at, "không có phương án đúng");
  if (q.options.every((o) => o.ok)) err(at, "mọi phương án đều đúng");
  q.options.forEach((o, i) => { if (!text(o.t)) err(`${at}.options[${i}]`, "thiếu nội dung"); if (!text(o.why, 20)) err(`${at}.options[${i}]`, "thiếu lời giải thích vì sao đúng hoặc sai"); });
  if (new Set(q.options.map((o) => o.t)).size !== q.options.length) err(at, "phương án trùng nhau");
}

function sections(list, at, err) {
  if (!Array.isArray(list) || !list.length) return err(at, "thiếu nội dung");
  list.forEach((s, i) => {
    if (!text(s.h)) err(`${at}[${i}]`, "thiếu tiêu đề");
    if (!s.p?.length && !s.table && !s.code && !s.list) err(`${at}[${i}]`, "mục rỗng");
    for (const p of [...(s.p ?? []), ...(s.after ?? [])]) if (p.length > 720) err(`${at}[${i}]`, `đoạn văn dài ${p.length} ký tự, tách ra`);
    if (s.table?.rows.some((r) => r.length !== s.table.head.length)) err(`${at}[${i}]`, "bảng lệch số cột");
  });
}

export function checkPart(part, at, level, err) {
  if (!TYPES.includes(part.type)) return err(at, `dạng bài "${part.type}" không tồn tại`);
  if (!text(part.title)) err(at, "thiếu title");
  if (!part.brief?.length) err(at, "thiếu brief");
  if (!(part.minutes > 0)) err(at, "thiếu minutes");
  if (!text(part.debrief, 40)) err(at, "thiếu debrief");
  if (part.type === "csharp") {
    for (const k of ["starter", "tests", "solution"]) if (!text(part[k], 20)) err(at, `thiếu ${k}`);
    if (!/^\s*Lab\.Done\(\);/m.test(part.tests ?? "")) err(at, "tests phải kết thúc phần lệnh bằng Lab.Done();");
    if ((part.tests?.match(/Lab\.Check\(/g) ?? []).length < 3) err(at, "cần ít nhất 3 tiêu chí");
    if (!["console", "web", "ef", undefined].includes(part.requires)) err(at, "requires chỉ nhận console, web, ef");
  }
  if (part.type === "sql") {
    if (!(part.datasets?.length >= 2)) err(at, "bài SQL cần ít nhất 2 bộ dữ liệu, trong đó có dữ liệu bẫy");
    part.datasets?.forEach((d, i) => { if (!text(d.name) || !text(d.why, 20)) err(`${at}.datasets[${i}]`, "thiếu name hoặc why"); });
    for (const k of ["schema", "solution"]) if (!text(part[k], 10)) err(at, `thiếu ${k}`);
  }
  if (part.type === "text" || part.type === "write") {
    if (!(part.rules?.length >= 3)) err(at, "cần ít nhất 3 rules");
    part.rules?.forEach((r, i) => { if (!text(r.name) || !text(r.why, 20) || typeof r.test !== "function") err(`${at}.rules[${i}]`, "cần name, why và test"); });
    const good = part.type === "text" ? part.solution : part.model, start = part.type === "text" ? part.starter : part.template;
    if (!text(good, 40)) err(at, part.type === "text" ? "thiếu solution" : "thiếu model");
    else for (const r of part.rules ?? []) { const v = r.test(good); if (v !== true) err(at, `lời giải mẫu không qua rule "${r.name}": ${v}`); }
    if (part.rules?.every((r) => r.test(start ?? "") === true)) err(at, "đề bài đã đạt sẵn mọi rule");
    if (part.type === "write" && !(part.rubric?.length >= 3 && part.rubric.every((r) => text(r.name) && r.levels?.length >= 3))) err(at, "write cần rubric từ 3 tiêu chí, mỗi tiêu chí từ 3 mức");
  }
  if (part.type === "steps") {
    if (!(part.steps?.length >= 2)) err(at, "cần ít nhất 2 bước");
    part.steps?.forEach((s, i) => {
      const p = `${at}.steps[${i}]`;
      if (!text(s.q, 10)) err(p, "thiếu q");
      if (s.kind === "one" || s.kind === "many") {
        choice(s, p, err);
        if (s.kind === "one" && s.options?.filter((o) => o.ok).length !== 1) err(p, "kind one cần đúng một phương án đúng");
      } else if (s.kind === "number") {
        if (typeof s.answer !== "number" || !text(s.why, 20)) err(p, "number cần answer là số và why ghi rõ cách tính");
        if (!s.traps?.length) err(p, "number cần traps cho lỗi tính hay gặp");
      } else if (s.kind === "order") {
        if (!(s.items?.length >= 4)) err(p, "order cần ít nhất 4 bước");
        s.items?.forEach((x, k) => { if (!text(x.t) || !text(x.why, 15)) err(`${p}.items[${k}]`, "cần t và why"); });
        if (!text(s.why, 20)) err(p, "thiếu why");
      } else if (s.kind === "lines") {
        if (!part.code?.text) err(p, "lines cần part.code.text");
        if (!(s.lines?.length >= 2)) err(p, "cần ít nhất 2 lỗi");
        [...(s.lines ?? []), ...(s.decoys ?? [])].forEach((l, k) => { if (l.missing) err(`${p}[${k}]`, `không tìm thấy đúng một dòng chứa: ${l.missing}`); if (!text(l.why, 20)) err(`${p}[${k}]`, "thiếu why"); });
      } else err(p, `kind "${s.kind}" không tồn tại`);
    });
  }
  const [lo, hi] = HINTS[level] ?? [0, 3], n = part.hints?.length ?? 0;
  if (["csharp", "sql", "text"].includes(part.type) && (n < lo || n > hi)) err(at, `chặng ${level} cần ${lo === hi ? lo : `${lo}–${hi}`} gợi ý, đang có ${n}`);
}

export function checkModule(m, ids) {
  const problems = [], err = (at, msg) => problems.push(`${m.level}-${m.topic} › ${at}: ${msg}`);
  if (!text(m.goal, 40)) err("goal", "thiếu");
  if (!(m.before?.length >= 2)) err("before", "cần ít nhất 2 kiến thức nền");
  if (!m.primer) err("primer", "thiếu phần nền"); else sections(m.primer.sections, "primer", err);
  for (const id of ids) if (!m.lessons[id]) err(id, "chưa có bài học");
  for (const [id, l] of Object.entries(m.lessons)) {
    if (!ids.includes(id)) err(id, "id không có trong khóa học");
    if (!text(l.can, 30)) err(id, "thiếu can");
    if (!l.master?.length || l.master.some((x) => !masters.has(x))) err(id, "master phải là mã M1–M5");
    if (!(l.minutes > 0)) err(id, "thiếu minutes");
    if (!(l.sections?.length >= 2)) err(id, "cần ít nhất 2 mục giảng"); else sections(l.sections, id, err);
    if (!text(l.fix?.code, 20)) err(id, "thiếu fix.code");
    if (!l.mistakes?.length || l.mistakes.some((x) => !text(x.wrong, 10) || !text(x.right, 10))) err(id, "thiếu mistakes");
    if (!text(l.followUp, 80)) err(id, "thiếu đáp án câu hỏi thêm");
    if (!l.practice?.length) err(id, "thiếu practice"); else l.practice.forEach((p, i) => checkPart(p, `${id}.practice[${i}]`, m.level, err));
    if (!(l.recall?.length >= 2)) err(id, "cần ít nhất 2 câu ôn lại"); else l.recall.forEach((q, i) => choice(q, `${id}.recall[${i}]`, err));
  }
  const p = m.project;
  if (!p) err("project", "thiếu mini project");
  else {
    if (!text(p.id) || !text(p.title) || !text(p.goal, 40) || !p.master?.length || !(p.minutes > 0) || !p.brief?.length) err("project", "thiếu id, title, goal, master, minutes hoặc brief");
    if (!(p.parts?.length >= 2)) err("project", "cần ít nhất 2 phần"); else p.parts.forEach((x, i) => checkPart(x, `project.parts[${i}]`, m.level, (a, b) => { if (!/gợi ý/.test(b)) err(a, b); }));
  }
  problems.push(...checkWords(m, `${m.level}-${m.topic}`), ...lengthBias(m, `${m.level}-${m.topic}`));
  return problems;
}

export function checkQa(qa, ids) {
  const problems = [], err = (at, msg) => problems.push(`qa › ${at}: ${msg}`);
  for (const id of ids) if (!qa[id]) err(id, "chưa có đáp án");
  for (const [id, x] of Object.entries(qa)) {
    if (!ids.includes(id)) err(id, "id không có trong khóa học");
    if (!x.answer?.length || x.answer.join("").length < 200) err(id, "answer quá ngắn");
    if (!text(x.trap, 30)) err(id, "thiếu trap");
    if (!text(x.followUp, 60)) err(id, "thiếu followUp");
    if (!x.check) err(id, "thiếu check"); else choice(x.check, `${id}.check`, err);
  }
  problems.push(...checkWords(qa, "qa"), ...lengthBias(qa, "qa"));
  return problems;
}

function checkWords(v, name) {
  const out = [];
  for (const [at, s] of strings(v)) {
    if (BANNED.test(s) && !/\.(starter|solution|tests|given)$/.test(at)) out.push(`${name} › ${at}: còn chữ giữ chỗ`);
    if (s.includes("—")) out.push(`${name} › ${at}: có dấu gạch dài, viết lại câu`);
  }
  return out;
}

/** Đáp án đúng luôn dài nhất thì người học đoán được mà không cần hiểu. */
function lengthBias(v, name) {
  let n = 0, longest = 0;
  const walk = (x) => {
    if (!x || typeof x !== "object") return;
    if (Array.isArray(x.options) && x.options.filter((o) => o.ok).length === 1) {
      n++;
      const right = x.options.find((o) => o.ok).t.length;
      if (x.options.every((o) => o.ok || o.t.length * 1.15 < right)) longest++;
    }
    for (const c of Object.values(x)) walk(c);
  };
  walk(v);
  return n >= 6 && longest / n > 0.4 ? [`${name}: đáp án đúng dài hơn hẳn ở ${longest}/${n} câu, cân lại độ dài các phương án`] : [];
}
