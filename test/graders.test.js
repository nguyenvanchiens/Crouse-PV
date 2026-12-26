// Bộ chấm: đúng phải đạt, sai phải trượt, và không lộ đáp án khi trượt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeSteps, gradeRules, orderOf, shuffled } from "../src/check.js";
import { gradeSql, splitSql, forbidden } from "../src/sqllab.js";
import { compileErrors, parseRun } from "../src/runner.js";
import { gradeOffline } from "../src/offline.js";

const seed = "bai:0";
const at = (step, i, wanted) => orderOf(step, `${seed}:${i}`).map((o, pos) => (wanted.includes(o) ? pos : -1)).filter((x) => x >= 0);
const one = { kind: "one", q: "Chọn", options: [{ t: "a", ok: true, why: "đúng a" }, { t: "b", why: "sai b" }, { t: "c", why: "sai c" }], why: "chung" };
const many = { kind: "many", q: "Chọn", options: [{ t: "a", ok: true, why: "1" }, { t: "b", ok: true, why: "2" }, { t: "c", why: "3" }] };

test("trộn thứ tự ổn định và là hoán vị", () => {
  assert.deepEqual(shuffled(8, "x"), shuffled(8, "x"));
  assert.deepEqual([...shuffled(8, "x")].sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
});
test("đáp án đúng không nằm mãi ở một vị trí", () => {
  const spots = new Set(Array.from({ length: 40 }, (_, i) => orderOf(one, `s${i}`).indexOf(0)));
  assert.equal(spots.size, 3);
});
test("chọn đúng thì đạt, chọn sai chỉ giải thích lựa chọn sai", () => {
  const part = { steps: [one] };
  assert.equal(gradeSteps(part, [at(one, 0, [0])], seed).passed, true);
  const bad = gradeSteps(part, [at(one, 0, [1])], seed);
  assert.equal(bad.passed, false);
  assert.deepEqual(bad.steps[0].notes.map((n) => n.why), ["sai b"]);
  assert.ok(!JSON.stringify(bad).includes("đúng a"));
});
test("chọn thiếu ý trong câu nhiều đáp án thì chưa đạt", () => {
  const r = gradeSteps({ steps: [many] }, [at(many, 0, [0])], seed);
  assert.equal(r.passed, false);
  assert.match(r.steps[0].message, /thiếu 1 ý/);
  assert.equal(gradeSteps({ steps: [many] }, [at(many, 0, [0, 1])], seed).passed, true);
  assert.equal(gradeSteps({ steps: [many] }, [at(many, 0, [0, 1, 2])], seed).passed, false);
});
test("câu số: chấp nhận dấu phẩy, sai số, và nhận ra lỗi tính hay gặp", () => {
  const s = { kind: "number", q: "?", answer: 43.2, tolerance: 0.5, why: "tính", traps: [{ value: 432, tolerance: 1, why: "nhầm 1%" }] };
  const g = (v) => gradeSteps({ steps: [s] }, [v], seed).steps[0];
  assert.equal(g("43,2").ok, true);
  assert.equal(g("43").ok, true);
  assert.equal(g("432").message, "nhầm 1%");
  assert.equal(g("").empty, true);
  assert.equal(g("abc").ok, false);
});
test("câu sắp xếp: không hiện sẵn đáp án, báo đúng vị trí sai đầu tiên", () => {
  const s = { kind: "order", q: "?", why: "w", items: ["1", "2", "3", "4"].map((t) => ({ t, why: `vì ${t}` })) };
  for (let i = 0; i < 30; i++) assert.notDeepEqual(orderOf(s, `k${i}`), [0, 1, 2, 3]);
  const order = orderOf(s, `${seed}:0`), right = [0, 1, 2, 3].map((o) => order.indexOf(o));
  assert.equal(gradeSteps({ steps: [s] }, [right], seed).passed, true);
  assert.equal(gradeSteps({ steps: [s] }, [[right[0], right[2], right[1], right[3]]], seed).steps[0].wrongAt, 1);
  assert.equal(gradeSteps({ steps: [s] }, [[0]], seed).passed, false);
});
test("câu tìm dòng lỗi: thiếu lỗi hoặc bấm bừa mọi dòng đều trượt", () => {
  const code = { text: "a\nb\nc\nd\ne" }, s = { kind: "lines", q: "?", maxWrong: 1, lines: [{ n: [2], label: "L2", why: "x" }, { n: [4], label: "L4", why: "y" }], decoys: [{ n: [1], why: "ổn" }] };
  const g = (v) => gradeSteps({ steps: [s], code }, [v], seed).steps[0];
  assert.equal(g([2, 4]).ok, true);
  assert.equal(g([2, 4, 1]).ok, true);
  assert.equal(g([2]).ok, false);
  assert.equal(g([1, 2, 3, 4, 5]).ok, false);
});
test("đáp án lạ từ client không làm sập bộ chấm", () => {
  for (const a of [null, undefined, {}, [null], ["x"], [[99, -1]], [{ a: 1 }]]) assert.equal(gradeSteps({ steps: [one, many] }, a, seed).passed, false);
});
test("bài viết và cấu hình: bỏ trống thì không chấm, lỗi thì nói còn thiếu gì", () => {
  const part = { rules: [{ name: "có A", why: "vì A", test: (s) => s.includes("A") || "thiếu A" }] };
  assert.equal(gradeRules(part, "  ").status, "empty");
  assert.equal(gradeRules(part, "b").checks[0].detail, "thiếu A");
  assert.equal(gradeRules(part, "A").passed, true);
});

/* ---------- SQL ---------- */

const sql = {
  schema: "CREATE TABLE t(id INTEGER PRIMARY KEY, name TEXT, qty INTEGER);",
  datasets: [{ name: "thường", sql: "INSERT INTO t VALUES (1,'a',5),(2,'b',7);", why: "w" }, { name: "có NULL", sql: "INSERT INTO t VALUES (1,'a',NULL),(2,NULL,7);", why: "w" }],
  solution: "SELECT id, COALESCE(qty,0) AS qty FROM t",
};
test("SQL: đáp án khác cách viết nhưng cùng kết quả vẫn đạt", async () => assert.equal((await gradeSql(sql, "select id, ifnull(qty, 0) qty from t order by id desc;")).passed, true));
test("SQL: bẫy NULL bắt được câu chỉ đúng với dữ liệu đẹp", async () => {
  const r = await gradeSql(sql, "SELECT id, qty FROM t");
  assert.deepEqual(r.checks.map((c) => c.ok), [true, false]);
});
test("SQL: cú pháp sai trả lỗi đọc được", async () => assert.match((await gradeSql(sql, "SELEC 1")).checks[0].detail, /SQLite báo/));
test("SQL: câu chạy mãi bị dừng", async () => assert.equal((await gradeSql(sql, "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n) SELECT count(*) AS id, 1 AS qty FROM n")).status, "timeout"));
test("SQL: không cho chạm ra ngoài database của bài", async () => {
  for (const q of ["ATTACH 'x.db' AS y", "VACUUM INTO 'x.db'", "PRAGMA journal_mode", "SELECT load_extension('x')"]) assert.equal((await gradeSql(sql, q)).status, "refused", q);
  assert.equal(forbidden(["SELECT 'attach'"]), null);
});
test("SQL: tách câu lệnh không bị lừa bởi chuỗi và comment", () => assert.deepEqual(splitSql("SELECT ';' -- a; b\n; /* ; */ SELECT 2"), ["SELECT ';'", "SELECT 2"]));

/* ---------- Đọc kết quả của lab C# ---------- */

test("lab: chỉ tính dòng có token, và phải chạy tới cuối", () => {
  const line = (o, t = "tok") => `##LAB:${t} ${JSON.stringify(o)}`;
  const ok = { t: "check", name: "a", ok: true, why: "", detail: null, ms: 1 };
  assert.equal(parseRun({ out: `${line({ ...ok }, "khac")}\n`, err: "", code: 0 }, "tok").passed, false);
  assert.equal(parseRun({ out: `${line(ok)}\n`, err: "", code: 0 }, "tok").passed, false, "thoát sớm trước Lab.Done thì không đạt");
  assert.equal(parseRun({ out: `${line(ok)}\n${line({ t: "done", count: 1 })}\n`, err: "", code: 0 }, "tok").passed, true);
});
test("lab: đọc được lỗi biên dịch của file bài làm", () => {
  const [e] = compileErrors("C:\\x\\Answer.cs(3,5): error CS1002: ; expected");
  assert.equal(e.line, 3);
  assert.match(e.file, /Answer\.cs$/);
});

/* ---------- Phỏng vấn không có AI ---------- */

test("không có AI thì không cho điểm, kể cả khi câu trả lời nhồi đủ từ khóa", () => {
  const q = { kind: "scenario", points: [{ text: "ý 1", kw: ["index"] }, { text: "ý 2", kw: ["cache"] }], followUp: "?" };
  const r = gradeOffline(q, "index cache");
  assert.equal(r.score, null);
  assert.equal(r.verdict, "self");
  assert.deepEqual(r.points.map((p) => p.mentioned), [true, true]);
});
