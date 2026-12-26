// Dựng DOM an toàn: chuỗi luôn đi qua text node, không dùng innerHTML.
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k in { value: 1, checked: 1, disabled: 1, open: 1, hidden: 1 }) el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  add(el, children);
  return el;
}
export function add(el, children) {
  for (const c of [children].flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
export const fill = (el, ...children) => { el.replaceChildren(); return add(el, children); };

/** `code` và **đậm** trong nội dung bài học. */
export function rich(text) {
  return String(text ?? "").split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).filter(Boolean).map((p) =>
    p.length > 2 && p[0] === "`" && p.endsWith("`") ? h("code", { class: "ic" }, p.slice(1, -1))
    : p.length > 4 && p.startsWith("**") && p.endsWith("**") ? h("strong", {}, rich(p.slice(2, -2)))
    : p);
}

/** Mảng dòng, dòng bắt đầu bằng "- " gom thành danh sách. */
export function lines(list) {
  const out = [];
  for (const t of list ?? []) {
    if (t.startsWith("- ")) { if (out.at(-1)?.tagName !== "UL") out.push(h("ul", {})); out.at(-1).append(h("li", {}, rich(t.slice(2)))); }
    else out.push(h("p", {}, rich(t)));
  }
  return out;
}

const PATHS = {
  check: "M5 10.5l3.5 3.5L15 6.5", x: "M6 6l8 8M14 6l-8 8", play: "M7 5l8 5-8 5z", back: "M12 5l-5 5 5 5", next: "M8 5l5 5-5 5",
  clock: "M10 6v4l2.5 2M10 3a7 7 0 100 14 7 7 0 000-14", reset: "M4 10a6 6 0 106-6H6m0 0l3-3M6 4l3 3", theme: "M10 3a7 7 0 100 14V3z",
  today: "M4 9l6-5 6 5v7H4z", path: "M5 16V4M5 5h9l-2 3 2 3H5", repeat: "M4 9a5 5 0 015-5h6m0 0l-2.5-2.5M15 4l-2.5 2.5M16 11a5 5 0 01-5 5H5m0 0l2.5 2.5M5 16l2.5-2.5",
  talk: "M4 5h12v8H9l-4 3v-3H4z", chart: "M4 16h12M6 13V9m4 4V5m4 8v-6", up: "M10 15V5M6 9l4-4 4 4", down: "M10 5v10M6 11l4 4 4-4",
};
export function icon(name, size = 20) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  for (const [k, v] of Object.entries({ viewBox: "0 0 20 20", width: size, height: size, "aria-hidden": "true", class: "icon" })) svg.setAttribute(k, v);
  for (const [k, v] of Object.entries({ d: PATHS[name], fill: "none", stroke: "currentColor", "stroke-width": 1.9, "stroke-linecap": "round", "stroke-linejoin": "round" })) p.setAttribute(k, v);
  svg.append(p);
  return svg;
}

export class ApiError extends Error { constructor(message, code) { super(message); this.code = code; } }
export async function api(path, body) {
  let res;
  try { res = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined); }
  catch { throw new ApiError("Không kết nối được server. Kiểm tra cửa sổ đang chạy npm start.", "offline"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Server trả lỗi ${res.status}`, data.code ?? res.status);
  return data;
}

/** Nút có trạng thái đang chạy; bấm hai lần chỉ tính một. */
export function action(label, run, { kind = "primary", busy = "Đang xử lý…", ic } = {}) {
  const b = h("button", { class: `btn btn--${kind}`, type: "button" }, ic && icon(ic), h("span", {}, label));
  b.addEventListener("click", async () => {
    if (b.getAttribute("aria-busy") === "true") return;
    b.setAttribute("aria-busy", "true"); b.lastChild.textContent = busy;
    try { await run(b); } finally { b.removeAttribute("aria-busy"); b.lastChild.textContent = label; }
  });
  return b;
}
export const link = (href, label, kind = "primary") => h("a", { class: `btn btn--${kind}`, href }, label);

export const loading = (text = "Đang tải…") => h("div", { class: "state", role: "status" }, h("div", { class: "skeleton", "aria-hidden": "true" }, h("i"), h("i"), h("i")), h("p", {}, text));
export function failure(error, retry) {
  return h("div", { class: "state state--error", role: "alert" }, h("h2", {}, "Chưa tải được trang này"), h("p", {}, error.message), h("div", { class: "row" }, retry && action("Thử lại", retry), link("#/", "Về trang chính", "line")));
}
export const say = (text) => { const live = document.getElementById("live"); live.textContent = ""; setTimeout(() => { live.textContent = text; }, 30); };
export const minutes = (n) => (n >= 90 ? `${Math.round(n / 30) / 2} giờ`.replace(".", ",") : `${n} phút`);
export const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
