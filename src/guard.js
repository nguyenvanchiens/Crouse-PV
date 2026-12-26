// Bài lab C# chạy code thật trên máy này, nên chỉ nhận yêu cầu từ chính trang NetForge mở trên cùng máy.
// Chặn ba đường: máy khác trong mạng LAN, trang web lạ gọi tới localhost (CSRF), và DNS rebinding.
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

export function isLocal(req) {
  if (!LOOPBACK.has(req.socket.remoteAddress ?? "")) return false;
  if (!LOCAL_HOST.test(req.headers.host ?? "")) return false;
  // Có proxy đứng trước thì địa chỉ loopback không còn chứng minh được gì
  return !("x-forwarded-for" in req.headers) && !("forwarded" in req.headers) && !("x-real-ip" in req.headers);
}

export function localOnly(req, res, next) {
  const origin = req.headers.origin;
  const sameOrigin = !origin || origin === `http://${req.headers.host}`;
  const site = req.headers["sec-fetch-site"];
  if (isLocal(req) && sameOrigin && (!site || site === "same-origin" || site === "none") && req.is("application/json")) return next();
  res.status(403).json({ error: "Bài lab C# chỉ chạy được khi mở NetForge trên chính máy đang chạy server, tại http://localhost.", code: "local_only" });
}
