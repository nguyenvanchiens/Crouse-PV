// Chấm project tổng hợp: gọi HTTP vào service mà người học đang chạy trên máy của mình.
// Chỉ gọi localhost, theo kịch bản định sẵn. Trong lúc chấm, app mở một nơi nhận event để xem service có gửi lại khi lỗi không.
import { createServer } from "node:http";

class CheckError extends Error {}
const show = (v) => { const s = typeof v === "string" ? `"${v}"` : JSON.stringify(v) ?? "không có gì"; return s.length > 200 ? `${s.slice(0, 200)}…` : s; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const expect = {
  status(want, res, what) {
    const list = [want].flat();
    if (!list.includes(res.status)) throw new CheckError(`${what}: cần HTTP ${list.join(" hoặc ")}, nhận được ${res.status}${res.body ? ` với body ${show(res.body)}` : ""}.`);
    return res;
  },
  equal(want, got, what) { if (JSON.stringify(want) !== JSON.stringify(got)) throw new CheckError(`${what}: cần ${show(want)}, nhận được ${show(got)}.`); },
  ok(cond, message) { if (!cond) throw new CheckError(message); },
  async until(fn, ms, message) { const end = Date.now() + ms; for (;;) { if (await fn()) return; if (Date.now() > end) throw new CheckError(typeof message === "function" ? message() : message); await sleep(200); } },
};

function client(port) {
  return async (method, path, { json, headers, timeout = 15_000, raw } = {}) => {
    let res, body;
    try {
      res = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { ...(json !== undefined || raw !== undefined ? { "content-type": "application/json" } : {}), ...headers }, body: raw ?? (json === undefined ? undefined : JSON.stringify(json)), signal: AbortSignal.timeout(timeout), redirect: "manual" });
      body = await res.text();
    } catch (e) {
      const code = e.cause?.code;
      throw new CheckError(e.name === "TimeoutError" ? `${method} ${path} không trả lời sau ${timeout / 1000} giây.` : code === "ECONNREFUSED" ? `Không có service nào ở cổng ${port}. Chạy service rồi thử lại.` : `${method} ${path} bị ngắt kết nối (${code ?? e.message}).`);
    }
    let data;
    try { data = body ? JSON.parse(body) : undefined; } catch { /* không phải JSON thì để undefined */ }
    return { status: res.status, body, json: data, headers: Object.fromEntries(res.headers) };
  };
}

/** Nơi nhận event. `decide` quyết định mã trả về cho từng lần gửi. */
async function openSink(port) {
  const sink = { received: [], decide: () => 200, for: (orderId) => sink.received.filter((x) => x.event?.orderId === orderId) };
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => { if (body.length < 100_000) body += c; });
    req.on("end", () => { let event; try { event = JSON.parse(body); } catch { /* giữ undefined */ } const status = event ? sink.decide(event, sink) : 400; sink.received.push({ event, status, at: Date.now() }); res.writeHead(status, { connection: "close" }).end(); });
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(port, "localhost", resolve); });
  sink.close = () => new Promise((r) => { server.close(r); server.closeAllConnections(); });
  return sink;
}

const memo = new Map(); // dữ liệu nối giữa hai bước "trước khi tắt" và "sau khi chạy lại"
let running = false;

export async function checkService(part, portValue, group) {
  const port = Number(portValue);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) return { status: "error", passed: false, checks: [], reason: "Nhập cổng từ 1024 tới 65535." };
  if (running) return { status: "busy", passed: false, checks: [], reason: "Một lượt kiểm tra khác đang chạy. Đợi xong rồi thử lại." };
  running = true;
  let sink;
  try {
    const call = client(port);
    try { await call("GET", part.probe, { timeout: 5000 }); } catch (e) { return { status: "error", passed: false, checks: [], reason: e.message }; }
    if (part.sinkPort) {
      try { sink = await openSink(part.sinkPort); }
      catch (e) { return { status: "error", passed: false, checks: [], reason: e.code === "EADDRINUSE" ? `Cổng ${part.sinkPort} đang bị chương trình khác dùng. App cần cổng này để nhận event từ service của bạn.` : `Không mở được cổng ${part.sinkPort}: ${e.message}` }; }
    }
    if (!memo.has(part.key)) memo.set(part.key, {});
    const run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const ctx = part.setup({ call, expect, sink, run, sleep, memo: memo.get(part.key) });
    const wanted = part.checks.filter((c) => !group || c.group === group), checks = [];
    // Từng tiêu chí chạy riêng, có dữ liệu riêng, nên một cái hỏng không kéo theo cái khác
    for (const c of wanted) {
      const at = Date.now(), base = { name: c.name, group: c.group, why: c.why };
      if (sink) sink.decide = () => 200;
      try { await c.run(ctx); checks.push({ ...base, ok: true, detail: null, ms: Date.now() - at }); }
      catch (e) { checks.push({ ...base, ok: false, detail: e instanceof CheckError ? e.message : `Phản hồi không đúng hợp đồng API: ${e.message}`, ms: Date.now() - at }); }
    }
    const complete = part.phases ? group === part.phases.at(-1) : !group;
    return { status: wanted.length ? "ran" : "error", passed: complete && wanted.length > 0 && checks.every((c) => c.ok), checks };
  } finally { await sink?.close(); running = false; }
}
