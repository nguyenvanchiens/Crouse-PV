// Nội dung: đủ bài, đúng cấu trúc, và mỗi việc của "master" vừa có bài dạy vừa có bài kiểm tra.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MODULES, QA, OUTLINE, PLACEMENT, CAPSTONE, publicItem, publicPart, partsOf, lessonView, projectView, qaView, examRefs, gradeItem } from "../src/content.js";
import { checkModule, checkQa, checkPart } from "../src/validate.js";
import { MASTER } from "../data/master.js";

const list = (p) => `\n${p.slice(0, 20).join("\n")}`;

test("khóa học giữ nguyên 100 bài trong 25 module", () => {
  assert.equal(MODULES.length, 25);
  assert.equal(new Set(MODULES.flatMap((m) => m.order)).size, 100);
});
for (const m of MODULES) test(`module ${m.id}`, () => {
  assert.ok(m.learn, "chưa có file bài học");
  const p = checkModule(m.learn, m.order);
  assert.equal(p.length, 0, list(p));
});
test("mọi câu hỏi đáp có đáp án và câu kiểm tra", () => { const p = checkQa(QA, OUTLINE.qa.map((q) => q.id)); assert.equal(p.length, 0, list(p)); });
test("đầu vào có 3 câu mỗi chặng, mỗi câu một đáp án đúng", () => {
  assert.deepEqual(OUTLINE.levels.map((l) => PLACEMENT.filter((x) => x.level === l.id).length), [3, 3, 3, 3, 3]);
  for (const x of PLACEMENT) { assert.equal(x.options.filter((o) => o.ok).length, 1, x.q); assert.ok(x.options.every((o) => o.why.length > 20), x.q); }
});
test("project tổng hợp hợp lệ và phủ cả năm tiêu chí", () => {
  const p = [];
  CAPSTONE.parts.forEach((x, i) => { if (x.type !== "service") checkPart(x, `parts[${i}]`, "lead", (a, m) => p.push(`${a}: ${m}`)); });
  assert.equal(p.length, 0, list(p));
  assert.deepEqual([...CAPSTONE.master].sort(), MASTER.map((x) => x.id));
});

for (const c of MASTER) test(`${c.id} ${c.name}: có dạy, có kiểm tra ở chặng cao`, () => {
  const has = (x) => x.master?.includes(c.id);
  const lessons = MODULES.flatMap((m) => Object.entries(m.learn?.lessons ?? {}).filter(([, l]) => has(l)).map(([id, l]) => ({ id, l, level: m.level })));
  const projects = MODULES.filter((m) => m.learn?.project && has(m.learn.project));
  assert.ok(lessons.length >= 8, `mới có ${lessons.length} bài`);
  assert.ok(lessons.every(({ l }) => l.practice.length), "có bài không có phần thực hành");
  assert.ok(lessons.some((x) => ["senior", "lead"].includes(x.level)), "chưa có bài ở chặng Senior hoặc Lead");
  assert.ok(projects.length >= 2, `mới có ${projects.length} mini project`);
});

test("không gửi đáp án xuống trình duyệt trước khi nộp", () => {
  const units = [...MODULES.flatMap((m) => [...m.order, m.learn?.project?.id].filter(Boolean)), CAPSTONE.id];
  for (const id of units) {
    const view = JSON.stringify(lessonView(id)?.parts ?? projectView(id)?.parts);
    (partsOf(id) ?? []).forEach((part, i) => {
      const p = publicPart(part, `${id}:${i}`);
      assert.ok(!("solution" in p) && !("model" in p) && !("debrief" in p), `${id}:${i}`);
      for (const s of part.steps ?? []) for (const o of s.options ?? []) if (o.why?.length > 30) assert.ok(!view.includes(JSON.stringify(o.why).slice(1, -1)), `${id}:${i} lộ lời giải thích`);
      for (const s of p.steps ?? []) assert.ok(!("answer" in s) && !("lines" in s) && !("why" in s), `${id}:${i} lộ đáp án bước`);
      for (const e of p.evidence ?? []) assert.ok(!("key" in e), `${id}:${i} lộ bằng chứng quyết định`);
    });
  }
});
test("mọi câu ngắn đều chấm được và có đáp án đúng", () => {
  const refs = [...OUTLINE.levels.flatMap((l) => Object.values(examRefs(l.id)).flat()), ...PLACEMENT.map((_, i) => `place#${i}`)];
  for (const ref of new Set(refs)) {
    const it = publicItem(ref), all = it.options.map((_, i) => i), r = gradeItem(ref, all);
    assert.ok(!JSON.stringify(it).includes('"ok"'), ref);
    assert.equal(gradeItem(ref, r.right).ok, true, ref);
    assert.equal(gradeItem(ref, all.filter((i) => !r.right.includes(i))).ok, false, ref);
  }
});
test("mỗi chặng đủ câu để ra đề khác nhau", () => { for (const l of OUTLINE.levels) { const r = examRefs(l.id); assert.ok(r.recall.length >= 28, `${l.id}: ${r.recall.length} câu`); assert.ok(r.qa.length >= 6, l.id); } });
test("mọi câu hỏi đáp mở được", () => { for (const q of OUTLINE.qa) assert.ok(qaView(q.id).answer.length, q.id); });
