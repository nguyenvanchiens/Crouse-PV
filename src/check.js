// Chấm các dạng bài không cần chạy code: từng bước (chọn, tính, sắp xếp, bắt lỗi theo dòng), file cấu hình và bài viết.
// Khi sai, người học chỉ thấy vì sao lựa chọn của mình sai, không thấy đáp án.

/** Trộn có hạt giống: cùng một bài luôn ra cùng một thứ tự, và đáp án đúng không nằm mãi ở vị trí đầu. */
export function shuffled(length, seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const order = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}

/** Thứ tự hiển thị của một bước; bước sắp xếp không bao giờ hiện sẵn đáp án. */
export function orderOf(step, seed) {
  const n = (step.options ?? step.items ?? []).length;
  const order = shuffled(n, seed);
  if (step.kind === "order" && n > 1 && order.every((v, i) => v === i)) order.push(order.shift());
  return order;
}

const ints = (v, max) => [...new Set((Array.isArray(v) ? v : [v]).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < max))];

/** Chấm một câu chọn đáp án. `picks` là vị trí theo thứ tự hiển thị. */
export function gradeChoice(step, picks, seed) {
  const order = orderOf(step, seed);
  const chosen = ints(picks, order.length);
  if (!chosen.length) return { ok: false, empty: true, notes: [], message: "Bạn chưa chọn đáp án." };
  const right = order.map((orig) => Boolean(step.options[orig].ok));
  const missing = right.filter((r, i) => r && !chosen.includes(i)).length;
  const wrong = chosen.filter((i) => !right[i]).length;
  const ok = !missing && !wrong;
  const note = (i) => ({ i, ok: right[i], why: step.options[order[i]].why ?? "" });
  return {
    ok,
    // Đúng rồi thì giải thích mọi phương án; chưa đúng thì chỉ nhận xét những gì đã chọn
    notes: (ok ? order.map((_, i) => i) : chosen).map(note),
    message: ok ? step.why ?? "" : missing && !wrong ? `Những ý đã chọn đều đúng, nhưng còn thiếu ${missing} ý.` : "",
  };
}

function gradeNumber(step, value) {
  const n = Number(String(value ?? "").trim().replace(/\s/g, "").replace(",", "."));
  if (value === "" || value == null || !Number.isFinite(n)) return { ok: false, empty: true, notes: [], message: "Nhập một con số." };
  if (Math.abs(n - step.answer) <= (step.tolerance ?? 0)) return { ok: true, notes: [], message: step.why };
  const trap = step.traps?.find((t) => Math.abs(n - t.value) <= (t.tolerance ?? step.tolerance ?? 0));
  return { ok: false, notes: [], message: trap?.why ?? (n > step.answer ? "Con số này lớn hơn thực tế." : "Con số này nhỏ hơn thực tế.") + (step.hint ? ` ${step.hint}` : "") };
}

function gradeOrder(step, value, seed) {
  const order = orderOf(step, seed);
  const picked = ints(value, order.length);
  if (picked.length !== order.length) return { ok: false, empty: true, notes: [], message: "Xếp đủ mọi bước rồi hãy nộp." };
  const given = picked.map((i) => order[i]);
  const at = given.findIndex((orig, pos) => orig !== pos);
  if (at < 0) return { ok: true, notes: [], message: step.why };
  const item = step.items[given[at]];
  return { ok: false, wrongAt: at, notes: [], message: `Vị trí ${at + 1} chưa đúng: “${item.t}”. ${item.why ?? ""}`.trim() };
}

function gradeLines(step, value, code) {
  const total = code.split("\n").length;
  const chosen = ints(value, total + 1).filter((n) => n > 0);
  if (!chosen.length) return { ok: false, empty: true, notes: [], message: "Bấm vào dòng bạn cho là có lỗi." };
  const spans = step.lines.map((l) => ({ ...l, all: [l.n].flat() }));
  const notes = chosen.map((n) => {
    const hit = spans.find((s) => s.all.includes(n));
    if (hit) return { line: n, ok: true, label: hit.label, why: hit.why };
    return { line: n, ok: false, why: step.decoys?.find((d) => [d.n].flat().includes(n))?.why ?? "Dòng này không phải nguyên nhân." };
  });
  const missing = spans.filter((s) => !s.all.some((n) => chosen.includes(n))).length;
  const wrong = notes.filter((n) => !n.ok).length;
  const ok = !missing && wrong <= (step.maxWrong ?? 0);
  return { ok, notes, message: ok ? step.why ?? "" : [missing ? `Còn sót ${missing} lỗi.` : "", wrong > (step.maxWrong ?? 0) ? `Đánh dấu nhầm ${wrong} dòng.` : ""].filter(Boolean).join(" ") };
}

export function gradeSteps(part, answers, seed) {
  const steps = part.steps.map((s, i) => {
    const key = `${seed}:${i}`, a = answers?.[i];
    if (s.kind === "one" || s.kind === "many") return gradeChoice(s, a, key);
    if (s.kind === "number") return gradeNumber(s, a);
    if (s.kind === "order") return gradeOrder(s, a, key);
    if (s.kind === "lines") return gradeLines(s, a, part.code.text);
    throw new Error(`Không có dạng bước "${s.kind}"`);
  });
  return { status: "ran", passed: steps.every((s) => s.ok), steps };
}

/** File cấu hình và bài viết: mỗi quy tắc trả true khi đạt, hoặc một câu nói rõ còn thiếu gì. */
export function gradeRules(part, text) {
  const src = String(text ?? "").replace(/\r\n/g, "\n");
  if (!src.trim()) return { status: "empty", passed: false, checks: [], reason: "Chưa có nội dung để chấm." };
  const checks = part.rules.map((r) => {
    const v = r.test(src);
    return { name: r.name, ok: v === true, why: r.why, detail: typeof v === "string" ? v : null };
  });
  return { status: "ran", passed: checks.every((c) => c.ok), checks };
}
