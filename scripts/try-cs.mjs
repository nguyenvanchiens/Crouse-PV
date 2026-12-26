// Chạy thử một đoạn C# (top-level statements) bằng đúng môi trường của bài lab, để kiểm chứng trước khi viết vào bài.
// Dùng: node scripts/try-cs.mjs <file.cs> [console|web|ef]
import { readFile } from "node:fs/promises";
import { runLab } from "../src/runner.js";
const [file, profile = "console"] = process.argv.slice(2);
const code = await readFile(file, "utf8");
const r = await runLab({ profile, unit: true, files: { "Answer.cs": "", "Tests.cs": code.includes("Lab.Done()") ? code : `${code}\nLab.Check("chạy hết", "", () => { }); Lab.Done();` } });
if (r.output) console.log(r.output);
for (const e of r.errors ?? []) console.log(`${e.file}(${e.line},${e.col}) ${e.code}: ${e.text}`);
for (const c of r.checks) console.log(`${c.ok ? "✓" : "✗"} ${c.name}${c.detail ? `: ${c.detail}` : ""}`);
if (r.crash || r.reason) console.log(r.crash ?? r.reason);
