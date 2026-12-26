// Chạy thật mọi bài C# và SQL: code đề bài phải CHƯA đạt, lời giải phải đạt.
// Dùng: node scripts/verify-labs.mjs [lọc theo id hoặc module…]   Ví dụ: node scripts/verify-labs.mjs fresher-csharp
import { mkdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { MODULES, CAPSTONE } from "../src/content.js";
import { runLab, setupEf, labStatus } from "../src/runner.js";
import { gradeSql } from "../src/sqllab.js";

const filters = process.argv.slice(2);
const jobs = [];
const add = (module, id, parts) => (parts ?? []).forEach((part, i) => {
  if (["csharp", "sql"].includes(part.type) && (!filters.length || filters.some((f) => f === id || f === module || `${id}:${i}` === f))) jobs.push({ id: `${id}:${i}`, part });
});
for (const m of MODULES) {
  for (const id of m.order) add(m.id, id, m.learn?.lessons[id]?.practice);
  if (m.learn?.project) add(m.id, m.learn.project.id, m.learn.project.parts);
}
if (CAPSTONE) add("capstone", CAPSTONE.id, CAPSTONE.parts);

// Khóa chung cho cả máy: nhiều người cùng chạy script thì xếp hàng, không tranh RAM
const lock = path.join(tmpdir(), "netforge-verify.lock");
async function locked(fn) {
  for (;;) {
    try { await mkdir(lock); break; }
    catch {
      const age = Date.now() - (await stat(lock).then((s) => s.mtimeMs, () => Date.now()));
      if (age > 240_000) await rm(lock, { recursive: true, force: true });
      else await new Promise((r) => setTimeout(r, 400));
    }
  }
  try { return await fn(); } finally { await rm(lock, { recursive: true, force: true }); }
}

const run = (part, code) => part.type === "sql" ? gradeSql(part, code)
  : locked(() => runLab({ profile: part.requires, unit: part.unit, files: { ...(part.given ? { "Given.cs": part.given } : {}), "Answer.cs": code, "Tests.cs": part.tests } }));

const brief = (r) => [r.reason, r.crash, ...(r.errors ?? []).map((e) => `${e.file}(${e.line}) ${e.code} ${e.text}`), ...r.checks.filter((c) => !c.ok).map((c) => `✗ ${c.name}: ${c.detail ?? ""}`)].filter(Boolean).join("\n      ");

if (jobs.some((j) => j.part.requires === "ef") && !(await labStatus()).profiles.ef) console.log("Tải EF Core…", await setupEf());
let bad = 0;
for (const { id, part } of jobs) {
  const starter = await run(part, part.starter);
  const solution = await run(part, part.solution);
  const problems = [];
  if (starter.status === "compile") problems.push(`Đề bài không biên dịch được:\n      ${brief(starter)}`);
  else if (starter.passed) problems.push("Đề bài đã đạt sẵn, không có gì để làm");
  if (!solution.passed) problems.push(`Lời giải chưa đạt (${solution.status}):\n      ${brief(solution)}`);
  if (problems.length) bad++;
  const failing = starter.checks?.filter((c) => !c.ok).length ?? 0;
  console.log(`${problems.length ? "LỖI" : "ok "} ${id}  đề bài trượt ${failing}/${solution.checks.length} tiêu chí${solution.ms ? `, ${((solution.ms.compile + solution.ms.run) / 1000).toFixed(1)}s` : ""}${problems.length ? "\n    - " + problems.join("\n    - ") : ""}`);
}
console.log(`\n${jobs.length} bài, ${bad} lỗi.`);
process.exit(bad ? 1 : 0);
