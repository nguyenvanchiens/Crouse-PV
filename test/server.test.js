// Server thật: API chính, và hàng rào không cho máy khác hay trang web lạ chạy code.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { isLocal } from "../src/guard.js";

const PORT = 3177, base = `http://localhost:${PORT}`;
let child;
before(async () => {
  child = spawn(process.execPath, ["server.js"], { cwd: new URL("..", import.meta.url), env: { ...process.env, PORT, ANTHROPIC_API_KEY: "", ANTHROPIC_AUTH_TOKEN: "", AI_ENABLED: "" }, stdio: "ignore" });
  for (let i = 0; i < 100; i++) { try { await fetch(`${base}/api/meta`); return; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  throw new Error("server không khởi động");
});
after(() => child.kill());

const post = (path, body, headers = {}) => fetch(base + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
// fetch không cho đổi Host và Origin, nên dùng http trực tiếp để giả lập kẻ tấn công
const raw = (path, headers) => new Promise((resolve, reject) => {
  const req = http.request({ host: "127.0.0.1", port: PORT, path, method: "POST", headers: { "content-type": "application/json", host: `localhost:${PORT}`, ...headers } }, (res) => { res.resume(); resolve(res.statusCode); });
  req.on("error", reject); req.end("{}");
});

test("các API đọc trả dữ liệu, sai id trả 404 dạng JSON", async () => {
  const meta = await (await fetch(`${base}/api/meta`)).json();
  assert.equal(meta.outline.modules.length, 25);
  assert.equal((await fetch(`${base}/api/lesson/f-struct-copy`)).status, 200);
  for (const u of ["/api/lesson/x", "/api/project/x", "/api/qa/x", "/api/solution/x/0", "/api/khong-co"]) { const r = await fetch(base + u); assert.equal(r.status, 404, u); assert.ok((await r.json()).error); }
});
test("body hỏng hoặc quá dài trả lỗi gọn, không lộ stack trace", async () => {
  const bad = await fetch(`${base}/api/check`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
  assert.equal(bad.status, 400);
  assert.ok(!/at |node_modules/.test(await bad.text()));
  assert.equal((await post("/api/check", { a: "x".repeat(200_000) })).status, 413);
});
test("chạy code bị chặn với trang lạ, DNS rebinding và request qua proxy", async () => {
  const good = { origin: base };
  assert.equal(await raw("/api/labs/run", good), 404, "trang NetForge trên cùng máy thì được qua, chỉ là không có bài này");
  for (const [name, h] of Object.entries({
    "trang web lạ": { origin: "https://evil.example" }, "origin null": { origin: "null" }, "Host lạ": { host: "evil.example", origin: "http://evil.example" },
    "khác cổng": { origin: "http://localhost:9999" }, "sec-fetch-site cross-site": { "sec-fetch-site": "cross-site" }, "qua proxy": { "x-forwarded-for": "10.0.0.5" }, "form thường": { "content-type": "text/plain" },
  })) for (const path of ["/api/labs/run", "/api/labs/setup"]) assert.equal(await raw(path, h), 403, `${name} ${path}`);
});
test("địa chỉ ngoài loopback không phải máy này", () => {
  const req = (remoteAddress, host = "localhost:3000") => ({ socket: { remoteAddress }, headers: { host } });
  assert.equal(isLocal(req("127.0.0.1")), true);
  assert.equal(isLocal(req("::1", "[::1]:3000")), true);
  assert.equal(isLocal(req("192.168.1.9", "192.168.1.5:3000")), false);
});
test("phỏng vấn không có AI: có ý để đối chiếu, không có điểm", async () => {
  const q = await (await post("/api/question", { mode: "bank", level: "fresher", id: "f-struct-copy" })).json();
  assert.equal(q.points, undefined);
  const r = await (await post("/api/evaluate", { level: "fresher", question: q, answer: "struct copy value type heap stack boxing" })).json();
  assert.equal(r.score, null);
  assert.ok(r.points.length >= 3);
  const f = await (await post("/api/evaluate", { level: "fresher", isFollowUp: true, answer: "x", question: { question: "?", followOf: "f-struct-copy" } })).json();
  assert.ok(f.modelAnswer.length > 50);
});
test("đề cuối chặng có 20 câu, không trùng", async () => {
  for (const l of ["fresher", "junior", "middle", "senior", "lead"]) { const e = await (await fetch(`${base}/api/exam/${l}`)).json(); assert.equal(e.length, 20, l); assert.equal(new Set(e.map((x) => x.ref)).size, 20); }
});
