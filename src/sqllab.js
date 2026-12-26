// Chấm bài SQL: chạy câu của người học và đáp án trên cùng nhiều bộ dữ liệu rồi so kết quả.
// Dùng SQLite có sẵn trong Node, chạy trong tiến trình con: vòng lặp vô hạn nằm trong mã native
// của SQLite nên worker thread không dừng được nó, chỉ giết tiến trình mới dừng hẳn.
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

const TIMEOUT = 5_000;
const MAX_ROWS = 5_000;

/** Tách các câu lệnh theo dấu ; bỏ qua dấu ; nằm trong chuỗi, tên có ngoặc và comment. */
export function splitSql(text) {
  const out = [];
  let cur = "", i = 0;
  const until = (end) => { const j = text.indexOf(end, i + 1); const stop = j < 0 ? text.length : j + end.length; cur += text.slice(i, stop); i = stop; };
  while (i < text.length) {
    const two = text.slice(i, i + 2);
    if (two === "--") { const j = text.indexOf("\n", i); i = j < 0 ? text.length : j; }
    else if (two === "/*") { const j = text.indexOf("*/", i + 2); i = j < 0 ? text.length : j + 2; }
    else if (text[i] === "'" || text[i] === '"' || text[i] === "`") until(text[i]);
    else if (text[i] === "[") until("]");
    else if (text[i] === ";") { if (cur.trim()) out.push(cur.trim()); cur = ""; i++; }
    else cur += text[i++];
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Các lệnh chạm ra ngoài database của bài lab. */
export function forbidden(statements) {
  for (const s of statements) {
    const bare = s.replace(/'(?:[^']|'')*'/g, "''").replace(/"[^"]*"/g, '""');
    const m = bare.match(/\b(attach|detach|vacuum|pragma|load_extension|readfile|writefile)\b/i);
    if (m) return m[1].toUpperCase();
  }
  return null;
}

const norm = (v) => (typeof v === "bigint" ? Number(v) : typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v instanceof Uint8Array ? `0x${Buffer.from(v).toString("hex")}` : v);
const key = (row) => JSON.stringify(row);

async function work(job) {
  const { DatabaseSync } = await import("node:sqlite");

  const open = (dataset) => {
    const db = new DatabaseSync(":memory:");
    db.exec(job.schema);
    if (dataset.sql) db.exec(dataset.sql);
    return db;
  };
  // Chạy hết các câu; trả về kết quả của câu SELECT cuối cùng
  const run = (db, statements) => {
    let result = null;
    for (const s of statements) {
      const st = db.prepare(s);
      if (/^\s*(select|with|values)\b/i.test(s) || /\breturning\b/i.test(s)) {
        const rows = [];
        for (const r of st.iterate()) { rows.push(r); if (rows.length > MAX_ROWS) throw new Error(`Kết quả quá ${MAX_ROWS} dòng. Thường là do thiếu điều kiện JOIN.`); }
        result = { columns: rows.length ? Object.keys(rows[0]) : (st.columns?.().map((c) => c.name) ?? []), rows: rows.map((r) => Object.values(r).map(norm)) };
      } else st.run();
    }
    return result;
  };
  const observe = (db, statements) => {
    const direct = run(db, statements);
    return job.probe ? run(db, [job.probe]) : direct;
  };

  const answer = splitSql(job.answer), solution = splitSql(job.solution);
  const results = [];
  for (const d of job.datasets) {
    const right = open(d), left = open(d);
    const want = observe(right, solution);
    let got;
    try { got = observe(left, answer); }
    catch (e) { results.push({ name: d.name, ok: false, error: e.message, why: d.why }); continue; }
    if (!got) { results.push({ name: d.name, ok: false, error: "Câu cuối cùng phải là SELECT để có kết quả so sánh.", why: d.why }); continue; }

    const problems = [];
    const lower = (l) => l.map((c) => c.toLowerCase());
    if (got.rows.length && want.rows.length && got.columns.length !== want.columns.length) problems.push(`Cần ${want.columns.length} cột (${want.columns.join(", ")}), bạn trả về ${got.columns.length} cột (${got.columns.join(", ")}).`);
    else if (got.rows.length && want.rows.length && key(lower(got.columns)) !== key(lower(want.columns))) problems.push(`Tên hoặc thứ tự cột chưa đúng: cần ${want.columns.join(", ")}.`);
    if (!problems.length) {
      const count = new Map();
      for (const r of want.rows) count.set(key(r), (count.get(key(r)) ?? 0) + 1);
      const extra = [];
      for (const r of got.rows) { const n = count.get(key(r)) ?? 0; if (n) count.set(key(r), n - 1); else extra.push(r); }
      const missing = [...count].flatMap(([k, n]) => Array(n).fill(JSON.parse(k)));
      if (missing.length) problems.push(`Thiếu ${missing.length} dòng, ví dụ: ${missing.slice(0, 2).map((r) => `(${r.map((v) => v ?? "NULL").join(", ")})`).join(" ")}`);
      if (extra.length) problems.push(`Thừa ${extra.length} dòng, ví dụ: ${extra.slice(0, 2).map((r) => `(${r.map((v) => v ?? "NULL").join(", ")})`).join(" ")}`);
      if (!problems.length && job.ordered && key(got.rows) !== key(want.rows)) problems.push("Đủ dòng nhưng sai thứ tự sắp xếp.");
    }
    results.push({ name: d.name, ok: !problems.length, problems, why: d.why, table: { columns: got.columns, rows: got.rows.slice(0, 20), total: got.rows.length } });
  }

  // Kiểm tra cách database đi tìm dữ liệu, không chỉ kết quả
  const plans = [];
  for (const p of job.plans ?? []) {
    const db = open(job.datasets[0]);
    let query = p.query ? [p.query] : answer.slice(-1);
    try {
      if (p.query) run(db, answer);
      else if (answer.length > 1) run(db, answer.slice(0, -1));
      const lines = db.prepare(`EXPLAIN QUERY PLAN ${query[0]}`).all().map((r) => r.detail);
      const text = lines.join("\n");
      const bad = (p.mustNot ?? []).find((x) => text.includes(x)), lack = (p.must ?? []).find((x) => !text.includes(x));
      plans.push({ name: p.name, ok: !bad && !lack, why: p.why, plan: lines });
    } catch (e) { plans.push({ name: p.name, ok: false, why: p.why, error: e.message, plan: [] }); }
  }
  return { results, plans };
}

if (process.env.NETFORGE_SQL_JOB === "1" && process.send) {
  process.once("message", (job) => work(job).then((r) => ({ ok: true, r }), (e) => ({ ok: false, error: e.message })).then((m) => process.send(m, () => process.exit(0))));
}

/** Chấm một bài SQL. Trả về { passed, checks: [{ name, ok, why, detail, table?, plan? }] }. */
export function gradeSql(part, answer) {
  const statements = splitSql(answer);
  if (!statements.length) return Promise.resolve({ status: "empty", passed: false, checks: [], reason: "Chưa có câu SQL nào để chạy." });
  const bad = forbidden(statements);
  if (bad) return Promise.resolve({ status: "refused", passed: false, checks: [], reason: `Bài lab không dùng lệnh ${bad}.` });

  const extra = (part.rules ?? []).map((r) => { const v = r.test(answer); return { name: r.name, ok: v === true, why: r.why, detail: typeof v === "string" ? v : null }; });
  const job = { schema: part.schema, datasets: part.datasets, solution: part.solution, answer, probe: part.probe, ordered: Boolean(part.ordered), plans: part.plans };
  return new Promise((resolve) => {
    // Môi trường tối thiểu: tiến trình này không cần và không được thấy API key
    const child = fork(fileURLToPath(import.meta.url), { env: { NETFORGE_SQL_JOB: "1", SystemRoot: process.env.SystemRoot }, execArgv: ["--no-warnings", "--max-old-space-size=256"], stdio: ["ignore", "ignore", "ignore", "ipc"], windowsHide: true });
    let settled = false;
    const finish = (value) => { if (settled) return; settled = true; clearTimeout(timer); child.kill("SIGKILL"); resolve(value); };
    const timer = setTimeout(() => finish({ status: "timeout", passed: false, checks: [], reason: "Câu SQL chạy quá 5 giây nên bị dừng. Kiểm tra CTE đệ quy hoặc phép JOIN thiếu điều kiện." }), TIMEOUT);
    child.on("message", (m) => {
      if (!m.ok) return finish({ status: "error", passed: false, checks: [], reason: m.error });
      const checks = [
        ...m.r.results.map((d) => ({ name: d.name, ok: d.ok, why: d.why, detail: d.error ? `SQLite báo: ${d.error}` : d.problems.join("\n") || null, table: d.table })),
        ...m.r.plans.map((p) => ({ name: p.name, ok: p.ok, why: p.why, detail: p.error ? `SQLite báo: ${p.error}` : null, plan: p.plan })),
        ...extra,
      ];
      finish({ status: "ran", passed: checks.every((c) => c.ok), checks });
    });
    child.on("error", (e) => finish({ status: "error", passed: false, checks: [], reason: e.message }));
    child.on("exit", () => finish({ status: "error", passed: false, checks: [], reason: "Câu SQL dùng quá nhiều bộ nhớ nên bị dừng." }));
    child.send(job);
  });
}
