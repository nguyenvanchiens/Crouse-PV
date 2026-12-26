// Kiểm bộ nghiệm thu của project tổng hợp: bản mẫu phải đạt hết, bản cố ý sai phải trượt đúng tiêu chí.
// Dùng: node scripts/verify-capstone.mjs [reference | crash | tên bản sai]   (không ghi gì: chạy tất cả)
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import data from "../data/learn/capstone.js";
import { checkService } from "../src/service.js";

const PORT = 5080;
const parts = data.capstone.parts.filter((p) => p.type === "service");
const [main, crash] = parts;
const source = readFileSync(new URL("../reference/capstone/Program.cs", import.meta.url), "utf8");

const TX = "await using var tx = await db.Database.BeginTransactionAsync(ct);\n    if (await Replay()";
const NO_TX = "await using var tx = new NoTx();\n    if (await Replay()";
const NO_TX_CLASS = "\nclass NoTx : IAsyncDisposable { public Task CommitAsync(CancellationToken _) => Task.CompletedTask; public Task RollbackAsync(CancellationToken _) => Task.CompletedTask; public ValueTask DisposeAsync() => default; }\n";

/** Mỗi bản sai: các chỗ thay, và tiêu chí phải trượt. */
const BROKEN = {
  "khong-transaction": { edits: [[TX, NO_TX]], tail: NO_TX_CLASS, fails: ["Một món hết hàng"] },
  "doc-roi-moi-tru": {
    edits: [[TX, NO_TX], [/var changed = await db\.Products\.Where\(p => p\.Sku == line\.Sku && p\.Stock >= line\.Quantity\)\s+\.ExecuteUpdateAsync\([^;]+;/,
      "var seen = await db.Products.AsNoTracking().Where(p => p.Sku == line.Sku).Select(p => p.Stock).SingleOrDefaultAsync(ct); var left = seen - line.Quantity;\n        var changed = left < 0 ? 0 : await db.Products.Where(p => p.Sku == line.Sku).ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, left), ct);"]],
    tail: NO_TX_CLASS, fails: ["40 người mua"],
  },
  "huy-cong-kho-nhieu-lan": { edits: [["if (won == 1)", "if (won >= 0)"]], fails: ["Hủy đơn 8 lần"] },
  "bo-qua-noi-dung-khac": { edits: [["seen.RequestHash == hash ?", "seen.RequestHash != \"\" ?"]], fails: ["Gửi lại cùng Idempotency-Key"] },
  "phan-trang-offset": { edits: [["query = query.Where(o => string.Compare(o.Id, cursor) < 0);", "query = query.OrderByDescending(o => o.Id).Skip(int.Parse(cursor));"], ["query.OrderByDescending(o => o.Id).Take(limit + 1)", "(cursor is null ? query.OrderByDescending(o => o.Id) : query).Take(limit + 1)"], ["more ? page[limit - 1].Id : null", "more ? (int.Parse(cursor ?? \"0\") + limit).ToString() : null"]], fails: ["Phân trang"] },
  "xem-don-nguoi-khac": { edits: [[/(orders\.MapGet\("\/\{id\}"[\s\S]+?o\.Id == id) && o\.CustomerId == customer/, "$1"]], fails: ["Không xem và không hủy"] },
  "khong-kiem-chu-ky-token": { edits: [["ValidAlgorithms = [SecurityAlgorithms.HmacSha256],", "SignatureValidator = (t, _) => new JsonWebToken(t),"]], fails: ["Không có token hợp lệ"] },
  "bo-qua-tien-toi-muon": { edits: [['"cancelled" => ("refund_required", "RefundRequired"),', ""]], fails: ["Tiền tới sau khi", "Hủy và thanh toán cùng lúc"] },
  "gui-mot-lan": { edits: [["if (ok) m.SentAt", "if (m.Attempts > 0) m.SentAt"]], fails: ["Nơi nhận lỗi hai lần"], crash: ["Event còn nợ"] },
  "doi-id-moi-lan-gui": { edits: [["new { id = m.Id, type", "new { id = Guid.NewGuid(), type"]], fails: ["Nơi nhận lỗi hai lần"] },
};

const work = mkdtempSync(join(tmpdir(), "capstone-"));
let child;
const env = { ...process.env, ASPNETCORE_ENVIRONMENT: "Development", ADMIN_KEY: "capstone-admin", PAYMENT_SECRET: "capstone-secret", EVENT_SINK_URL: "http://localhost:5099/events", Logging__LogLevel__Default: "Error" };

function build(name, edits = [], tail = "") {
  const dir = join(work, name);
  mkdirSync(dir);
  cpSync(new URL("../reference/capstone/Capstone.csproj", import.meta.url), join(dir, "Capstone.csproj"));
  let text = source.replace(/\r\n/g, "\n");
  for (const [from, to] of edits) {
    const next = text.replace(from, to);
    if (next === text) throw new Error(`${name}: không tìm thấy chỗ cần thay: ${String(from).slice(0, 70)}`);
    text = next;
  }
  writeFileSync(join(dir, "Program.cs"), text + tail);
  const r = spawnSync("dotnet", ["build", "-c", "Release", "-v", "q", "--nologo", "-o", "out"], { cwd: dir, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`${name}: không biên dịch được\n${r.stdout.slice(0, 1500)}`);
  return dir;
}

async function start(dir) {
  let output = "";
  child = spawn("dotnet", [join(dir, "out", "Capstone.dll"), "--urls", `http://localhost:${PORT}`], { cwd: dir, env });
  child.stdout.on("data", (d) => (output += d));
  child.stderr.on("data", (d) => (output += d));
  for (let i = 0; i < 300; i++) {
    if (child.exitCode !== null) throw new Error(`Service tắt ngay khi chạy (mã ${child.exitCode}):\n${output.slice(0, 1500)}`);
    try { if ((await fetch(`http://127.0.0.1:${PORT}/health/live`)).ok) return; } catch { /* chưa lên */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Service không lên sau 60 giây:\n${output.slice(0, 1500)}`);
}
const kill = () => new Promise((r) => { if (!child || child.exitCode !== null || child.signalCode) return r(); child.once("exit", r); child.kill("SIGKILL"); });

let problems = 0;
const report = (ok, text) => { if (!ok) problems++; console.log(`${ok ? "ok " : "SAI"}  ${text}`); };

async function crashRun(dir) {
  const [before, after] = crash.phases;
  const a = await checkService(crash, PORT, before);
  await kill();
  await start(dir);
  const b = await checkService(crash, PORT, after);
  return { checks: [...a.checks, ...b.checks], passed: b.passed };
}

async function reference() {
  const dir = build("reference");
  await start(dir);
  const r = await checkService(main, PORT);
  for (const c of r.checks) report(c.ok, `mẫu  ${c.name} (${c.ms} ms)${c.ok ? "" : `\n     ${c.detail}`}`);
  if (!r.checks.length) report(false, `mẫu  ${r.reason}`);
  report(r.passed, "mẫu  phần 2 đạt");
}

async function referenceCrash() {
  const dir = build("reference-crash");
  await start(dir);
  const k = await crashRun(dir);
  for (const c of k.checks) report(c.ok, `mẫu  ${c.name}${c.ok ? "" : `\n     ${c.detail}`}`);
  report(k.passed, "mẫu  phần 3 đạt sau khi tắt đột ngột");
}

async function broken(name) {
  const { edits, tail, fails, crash: crashFails } = BROKEN[name];
  const dir = build(name, edits, tail);
  await start(dir);
  const only = { ...main, checks: main.checks.filter((c) => fails.some((f) => c.name.startsWith(f))) };
  if (only.checks.length !== fails.length) throw new Error(`${name}: tên tiêu chí không khớp`);
  for (const c of (await checkService(only, PORT)).checks) report(!c.ok, `${name}: ${c.ok ? "LỌT QUA" : "bị bắt ở"} “${c.name}”${c.ok ? "" : `\n     ${c.detail}`}`);
  if (crashFails) {
    const k = await crashRun(dir);
    for (const f of crashFails) { const c = k.checks.find((x) => x.name.startsWith(f)); report(c && !c.ok, `${name}: ${c?.ok ? "LỌT QUA" : "bị bắt ở"} “${f}…” sau khi tắt đột ngột`); }
  }
}

const wanted = process.argv.slice(2);
try {
  for (const name of wanted.length ? wanted : ["reference", "crash", ...Object.keys(BROKEN)]) {
    try { if (name === "reference") await reference(); else if (name === "crash") await referenceCrash(); else if (BROKEN[name]) await broken(name); else throw new Error(`Không có bản “${name}”. Các bản: ${Object.keys(BROKEN).join(", ")}`); }
    catch (e) { report(false, e.message); }
    finally { await kill(); }
  }
} finally { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
console.log(problems ? `\n${problems} chỗ sai.` : "\nBộ nghiệm thu đúng.");
process.exit(problems ? 1 : 0);
