// Biên dịch và chạy bài lab C# bằng .NET SDK có sẵn trên máy.
// Gọi thẳng trình biên dịch csc thay vì `dotnet run` để mỗi lần bấm Chạy chỉ mất vài giây.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
const KIT = path.join(HERE, "labkit");
const CACHE = path.join(ROOT, ".labs");

const COMPILE_TIMEOUT = 60_000;
const RUN_TIMEOUT = 90_000;
const MAX_OUTPUT = 256 * 1024;
const MAX_SOURCE = 64 * 1024;

// Bản EF Core tải về cho từng bản runtime
const EF_VERSION = { 8: "8.0.29", 9: "9.0.18", 10: "10.0.16", 11: "11.0.1" };
const LANG = { 8: "12", 9: "13", 10: "14", 11: "15" };

export const PROFILES = ["console", "web", "ef"];

// Bài lab chạy code của người học nên tiến trình con không được thấy biến môi trường của app (khóa API…)
const ENV_KEEP = ["PATH", "Path", "SystemRoot", "SYSTEMROOT", "windir", "TEMP", "TMP", "TMPDIR", "HOME", "USERPROFILE", "LOCALAPPDATA", "APPDATA", "ProgramFiles", "ProgramData", "DOTNET_ROOT", "NUGET_PACKAGES", "LANG", "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY"];
const childEnv = (extra = {}) => ({
  ...Object.fromEntries(ENV_KEEP.filter((k) => process.env[k] !== undefined).map((k) => [k, process.env[k]])),
  DOTNET_NOLOGO: "1",
  DOTNET_CLI_TELEMETRY_OPTOUT: "1",
  DOTNET_CLI_UI_LANGUAGE: "en",
  ...extra,
});

function exec(cmd, args, { cwd, timeout, env, maxOutput = MAX_OUTPUT } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    let out = "", err = "", size = 0, reason = null;
    const child = spawn(cmd, args, { cwd, env: env ?? childEnv(), windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const stop = (why) => { reason ??= why; child.kill("SIGKILL"); };
    const timer = timeout ? setTimeout(() => stop("timeout"), timeout) : null;
    const collect = (add) => (chunk) => {
      size += chunk.length;
      if (size > maxOutput) return stop("output");
      add(chunk);
    };
    child.stdout.setEncoding("utf8").on("data", collect((c) => (out += c)));
    child.stderr.setEncoding("utf8").on("data", collect((c) => (err += c)));
    child.on("error", (e) => { clearTimeout(timer); resolve({ code: -1, out, err: String(e.message), reason: "spawn", ms: Date.now() - started }); });
    child.on("close", (code) => { clearTimeout(timer); resolve({ code, out, err, reason, ms: Date.now() - started }); });
  });
}

const byVersion = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(/[.-]/).map((n) => Number.parseInt(n, 10) || 0));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return a.includes("-") === b.includes("-") ? 0 : a.includes("-") ? -1 : 1;
};
const major = (v) => Number.parseInt(v, 10);

/* ---------- Tìm SDK ---------- */

let sdkCache = null;

async function findSdk() {
  const [sdks, runtimes] = await Promise.all([exec("dotnet", ["--list-sdks"], { timeout: 20_000 }), exec("dotnet", ["--list-runtimes"], { timeout: 20_000 })]);
  if (sdks.reason === "spawn") return { ok: false, reason: "Không tìm thấy lệnh dotnet trên máy này." };
  const sdkList = [...sdks.out.matchAll(/^(\S+) \[(.+)\]$/gm)].map((m) => ({ version: m[1], dir: path.join(m[2], m[1]), root: path.dirname(m[2]) }))
    .filter((s) => major(s.version) >= 8 && existsSync(path.join(s.dir, "Roslyn", "bincore", "csc.dll")))
    .sort((a, b) => byVersion(b.version, a.version));
  if (!sdkList.length) return { ok: false, reason: "Máy có dotnet nhưng chưa có .NET SDK từ bản 8 trở lên." };
  const sdk = sdkList[0];

  const has = {};
  for (const m of runtimes.out.matchAll(/^(Microsoft\.(?:NETCore|AspNetCore)\.App) (\S+) \[/gm)) (has[major(m[2])] ??= {})[m[1]] = true;
  const pack = async (name, v) => {
    const dir = path.join(sdk.root, "packs", `${name}.Ref`);
    const found = (await readdir(dir).catch(() => [])).filter((x) => major(x) === v).sort(byVersion).at(-1);
    const ref = found && path.join(dir, found, "ref", `net${v}.0`);
    return ref && existsSync(ref) ? ref : null;
  };
  // .NET 10 là bản LTS mà khóa học lấy làm chuẩn, sau đó tới bản mới nhất
  const majors = Object.keys(has).map(Number).filter((v) => v >= 8 && has[v]["Microsoft.NETCore.App"]).sort((a, b) => (b === 10) - (a === 10) || b - a);
  for (const v of majors) {
    const core = await pack("Microsoft.NETCore.App", v);
    if (!core) continue;
    const web = has[v]["Microsoft.AspNetCore.App"] ? await pack("Microsoft.AspNetCore.App", v) : null;
    return { ok: true, sdk: sdk.version, csc: path.join(sdk.dir, "Roslyn", "bincore", "csc.dll"), net: v, core, web };
  }
  return { ok: false, reason: "SDK trên máy thiếu bộ tham chiếu (reference pack) để biên dịch. Cài lại .NET SDK 10 là xong." };
}

async function sdk() {
  if (!sdkCache?.ok) sdkCache = await findSdk();
  return sdkCache;
}

const RID = () => {
  const os = { win32: "win", linux: "linux", darwin: "osx" }[process.platform], cpu = { x64: "x64", arm64: "arm64" }[process.arch];
  return os && cpu ? `${os}-${cpu}` : null;
};

const efDir = (net) => path.join(CACHE, `ef-net${net}`);

async function efKit(net) {
  const out = path.join(efDir(net), "out");
  if (!existsSync(path.join(out, "ready.txt"))) return null;
  const refs = (await readdir(out)).filter((f) => /^(Microsoft|SQLitePCLRaw)\..*\.dll$/.test(f)).map((f) => path.join(out, f));
  return { out, refs };
}

/** Trạng thái để giao diện biết bài nào chạy được. */
export async function labStatus() {
  const s = await sdk();
  if (!s.ok) return { ready: false, reason: s.reason, profiles: { console: false, web: false, ef: false } };
  const kit = s.web ? await efKit(s.net) : null;
  return { ready: true, sdk: s.sdk, net: s.net, profiles: { console: true, web: Boolean(s.web), ef: Boolean(kit) }, efSetup: Boolean(s.web && !kit), setupRunning: Boolean(setupJob) };
}

/* ---------- Tải EF Core một lần ---------- */

let setupJob = null;

export function setupEf() {
  setupJob ??= (async () => {
    const s = await sdk();
    if (!s.ok || !s.web) return { ok: false, reason: s.reason ?? "Máy thiếu ASP.NET Core runtime." };
    const dir = efDir(s.net);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "Kit.csproj"), `<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <AssemblyName>Kit</AssemblyName>
    <TargetFramework>net${s.net}.0</TargetFramework>
    <ImplicitUsings>enable</ImplicitUsings>
    <EnableDefaultItems>false</EnableDefaultItems>
    <SatelliteResourceLanguages>en</SatelliteResourceLanguages>
  </PropertyGroup>
  <ItemGroup>
    <Compile Include="Program.cs" />
    <PackageReference Include="Microsoft.EntityFrameworkCore.Sqlite" Version="${EF_VERSION[s.net]}" />
  </ItemGroup>
</Project>
`);
    await writeFile(path.join(dir, "Program.cs"), 'Console.WriteLine("ok");\n');
    const out = path.join(dir, "out");
    const publish = (...more) => exec("dotnet", ["publish", "-c", "Release", "-o", "out", "-v", "q", "--nologo", ...more], { cwd: dir, timeout: 480_000 });
    // Biên dịch sẵn sang mã máy (ReadyToRun) để mỗi lần chạy không phải JIT lại cả EF Core
    const rid = RID();
    let r = rid ? await publish("-r", rid, "--self-contained", "false", "-p:PublishReadyToRun=true") : { code: 1, out: "", err: "" };
    if (r.code !== 0 && r.reason !== "timeout") r = await publish();
    if (r.code === 0) {
      await writeFile(path.join(out, "ready.txt"), new Date().toISOString());
      return { ok: true, ms: r.ms };
    }
    const line = (r.out + r.err).split("\n").find((l) => /error/i.test(l))?.replace(/^.*?error/i, "error").trim();
    return { ok: false, reason: r.reason === "timeout" ? "Tải quá 8 phút chưa xong. Kiểm tra mạng rồi thử lại." : `Không dựng được EF Core. ${line ?? "Kiểm tra kết nối tới nuget.org rồi thử lại."}` };
  })().finally(() => { setupJob = null; });
  return setupJob;
}

/* ---------- Biên dịch và chạy ---------- */

const USINGS = {
  console: ["System", "System.Collections.Generic", "System.IO", "System.Linq", "System.Net.Http", "System.Threading", "System.Threading.Tasks"],
  web: ["System.Net.Http.Json", "Microsoft.AspNetCore.Builder", "Microsoft.AspNetCore.Hosting", "Microsoft.AspNetCore.Http", "Microsoft.AspNetCore.Routing", "Microsoft.Extensions.Configuration", "Microsoft.Extensions.DependencyInjection", "Microsoft.Extensions.Hosting", "Microsoft.Extensions.Logging"],
  ef: ["Microsoft.EntityFrameworkCore"],
};
const usingsFor = (profile) => [...USINGS.console, ...(profile !== "console" ? USINGS.web : []), ...(profile === "ef" ? USINGS.ef : [])].map((u) => `global using ${u};`).join("\n");

let queue = Promise.resolve();
const QUEUE_LIMIT = 6;
let waiting = 0;

/**
 * Chạy một bài lab. `files` là { "Answer.cs": …, "Given.cs": …, "Tests.cs": … }.
 * Trả về { status, passed, errors, checks, output, crash, ms }.
 */
export async function runLab({ profile = "console", files, unit = false }) {
  if (!PROFILES.includes(profile)) throw new Error(`Không có cấu hình lab "${profile}"`);
  if (Object.values(files).some((f) => typeof f !== "string")) throw new Error("Thiếu nội dung file");
  if ((files["Answer.cs"] ?? "").length > MAX_SOURCE) return { status: "compile", passed: false, checks: [], errors: [{ file: "Answer.cs", line: 1, col: 1, code: "", text: "Bài làm dài quá 64 KB." }] };
  if (waiting >= QUEUE_LIMIT) return { status: "busy", passed: false, checks: [], reason: "Đang có nhiều bài chờ chạy. Đợi vài giây rồi bấm lại." };

  const s = await sdk();
  if (!s.ok) return { status: "unavailable", passed: false, checks: [], reason: s.reason };
  if (profile !== "console" && !s.web) return { status: "unavailable", passed: false, checks: [], reason: "Bài này cần ASP.NET Core runtime. Cài .NET SDK 10 là có sẵn." };
  const kit = profile === "ef" ? await efKit(s.net) : null;
  if (profile === "ef" && !kit) return { status: "setup", passed: false, checks: [], reason: "Bài này cần EF Core. Bấm tải một lần rồi chạy lại." };

  waiting++;
  const job = queue.then(() => execute(s, kit, profile, files, unit));
  queue = job.catch(() => {});
  try { return await job; } finally { waiting--; }
}

async function execute(s, kit, profile, files, unit) {
  const dir = await mkdtemp(path.join(tmpdir(), "netforge-lab-"));
  const token = randomBytes(9).toString("hex");
  // Bài EF Core đặt file chạy ngay trong thư mục kit nên không phải chép lại các DLL mỗi lần
  const bin = kit ? kit.out : dir, name = kit ? `Lab_${token}` : "Lab";
  const dll = path.join(bin, `${name}.dll`), config = path.join(bin, `${name}.runtimeconfig.json`);
  try {
    const kitFiles = ["Lab.cs", ...(unit ? ["LabUnit.cs"] : []), ...(profile !== "console" ? ["LabWeb.cs"] : []), ...(profile === "ef" ? ["LabDb.cs"] : [])];
    const sources = Object.keys(files);
    await Promise.all([
      ...sources.map((f) => writeFile(path.join(dir, f), files[f])),
      writeFile(path.join(dir, "Usings.cs"), usingsFor(profile)),
    ]);

    const q = (p) => `"${p}"`;
    const refs = [];
    for (const d of [s.core, ...(profile !== "console" ? [s.web] : [])]) refs.push(...(await readdir(d)).filter((f) => f.endsWith(".dll")).map((f) => path.join(d, f)));
    if (kit) refs.push(...kit.refs);
    await writeFile(path.join(dir, "build.rsp"), [
      "-nologo", "-nostdlib+", "-target:exe", `-out:${q(dll)}`, `-langversion:${LANG[s.net]}`, "-nullable:enable", "-optimize+",
      "-debug:embedded", `-pathmap:${q(dir)}=.,${q(KIT)}=./labkit`, "-warn:0", "-utf8output", "-preferreduilang:en-US",
      ...refs.map((r) => `-r:${q(r)}`),
      ...sources.map((f) => q(path.join(dir, f))), q(path.join(dir, "Usings.cs")), ...kitFiles.map((f) => q(path.join(KIT, f))),
    ].join("\n"));

    const build = await exec("dotnet", [s.csc, "-noconfig", "-shared:netforge", "-keepalive:600", `@${path.join(dir, "build.rsp")}`], { cwd: dir, timeout: COMPILE_TIMEOUT });
    if (build.reason === "timeout") return { status: "timeout", passed: false, checks: [], reason: "Biên dịch quá 60 giây. Máy đang bận, thử chạy lại." };
    if (build.code !== 0) return { status: "compile", passed: false, checks: [], errors: compileErrors(build.out + build.err), ms: { compile: build.ms } };

    const frameworks = [{ name: "Microsoft.NETCore.App", version: `${s.net}.0.0` }];
    if (profile !== "console") frameworks.push({ name: "Microsoft.AspNetCore.App", version: `${s.net}.0.0` });
    await writeFile(config, JSON.stringify({ runtimeOptions: { tfm: `net${s.net}.0`, frameworks, configProperties: { "System.GC.Server": false, "System.GC.Concurrent": false } } }));

    const run = await exec("dotnet", ["exec", "--runtimeconfig", config, dll], { cwd: dir, timeout: RUN_TIMEOUT, env: childEnv({ NF_LAB_TOKEN: token }) });
    return { ...parseRun(run, token), ms: { compile: build.ms, run: run.ms } };
  } finally {
    // Windows có thể giữ file thêm chốc lát sau khi tiến trình thoát
    const drop = (p) => rm(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    await Promise.all([drop(dir), ...(kit ? [drop(dll), drop(config)] : [])]);
  }
}

export function compileErrors(text) {
  const seen = new Set(), list = [];
  for (const m of text.matchAll(/^(?:.*[\\/])?([\w.]+)\((\d+),(\d+)\): error (\w+): (.+)$/gm)) {
    const key = m.slice(1).join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ file: m[1], line: Number(m[2]), col: Number(m[3]), code: m[4], text: m[5].trim() });
  }
  if (!list.length) list.push({ file: "", line: 0, col: 0, code: "", text: text.trim().split("\n").slice(0, 4).join("\n") || "Không biên dịch được, trình biên dịch không nói lý do." });
  return list.slice(0, 12);
}

export function parseRun(run, token) {
  const tag = `##LAB:${token} `;
  const checks = [], output = [];
  let done = null;
  for (const line of run.out.split(/\r?\n/)) {
    if (!line.startsWith(tag)) { output.push(line); continue; }
    try {
      const e = JSON.parse(line.slice(tag.length));
      if (e.t === "check") checks.push({ name: e.name, why: e.why, ok: e.ok, detail: e.detail ?? null, ms: e.ms });
      else if (e.t === "done") done = e.count;
    } catch { output.push(line); }
  }
  const shown = output.join("\n").trim().slice(0, 8000);
  const complete = done !== null && done === checks.length;
  if (complete) return { status: "ran", passed: checks.length > 0 && checks.every((c) => c.ok), checks, output: shown };

  const crash = run.reason === "timeout" ? "Chương trình chạy quá 90 giây nên bị dừng. Thường là do vòng lặp vô hạn hoặc deadlock."
    : run.reason === "output" ? "Chương trình in ra quá nhiều nên bị dừng. Kiểm tra vòng lặp có in ra console."
    : `Chương trình dừng giữa chừng nên các tiêu chí sau chưa được chấm.\n${run.err.trim().split(/\r?\n/).slice(0, 8).join("\n")}`.trim();
  return { status: run.reason === "timeout" ? "timeout" : "crashed", passed: false, checks, output: shown, crash };
}

/** Biên dịch thử một chương trình rỗng để compile server sẵn sàng trước khi người học bấm Chạy. */
let warmed = false;
export function warmUp() {
  if (warmed) return;
  warmed = true;
  runLab({ files: { "Answer.cs": "", "Tests.cs": "Lab.Done();" } }).then((r) => { if (r.status !== "ran") warmed = false; }, () => { warmed = false; });
}
