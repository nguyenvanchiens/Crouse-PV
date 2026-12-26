import { h, fill, icon, api, loading, failure, link } from "./dom.js";
import * as store from "./store.js";
import * as views from "./views.js";
import * as interview from "./interview.js";

const main = document.getElementById("main");
let META = null, shown = 0, current = location.hash;

const ROUTES = {
  "": [() => views.home(), "Hôm nay", "today"],
  path: [(l) => views.path(l), "Lộ trình", "path"], level: [(l) => views.path(l), "Lộ trình", "path"],
  m: [(id) => views.moduleView(id), "Module", "path"], l: [(id) => views.lesson(id), "Bài học", "path"], p: [(id) => views.project(id), "Mini project", "path"],
  capstone: [() => views.capstone(), "Project tổng hợp", "path"], exam: [(l) => views.exam(l), "Kiểm tra cuối chặng", "path"],
  qa: [(l) => views.qaList(l), "Hỏi đáp", "path"], q: [(id, l) => views.qa(id, l), "Hỏi đáp", "path"],
  review: [() => views.review(), "Ôn tập", "review"], placement: [() => views.placement(), "Kiểm tra đầu vào", "today"],
  interview: [(l) => { const box = h("div", {}); interview.setup(box, l); return box; }, "Phỏng vấn thử", "interview"], progress: [() => views.progress(), "Tiến độ", "progress"],
};

function nav(active) {
  const due = store.due().length;
  document.querySelectorAll("[data-nav]").forEach((a) => { a.dataset.nav === active ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
  document.querySelectorAll(".due").forEach((b) => { b.textContent = due ? (due > 99 ? "99+" : due) : ""; b.setAttribute("aria-label", due ? `${due} bài đến hạn` : ""); });
}

async function route() {
  // Đang phỏng vấn thì hỏi trước khi rời đi, vì phiên không được lưu
  if (interview.isRunning() && location.hash !== current && !confirm("Rời phòng phỏng vấn? Các câu đã trả lời trong buổi này sẽ mất.")) { history.replaceState(null, "", current || "#/"); return; }
  interview.stop();
  const sameHash = location.hash === current && shown; current = location.hash;
  const ticket = ++shown, [name, ...args] = location.hash.replace(/^#\/?/, "").split("/").map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  const r = ROUTES[name];
  document.body.dataset.view = name || "home";
  nav(r?.[2]);
  try {
    if (!r) throw new views.NotFound("Không có trang này. Có thể đường dẫn đã cũ.");
    const work = r[0](...args);
    // Tải nhanh thì không nháy khung chờ
    const wait = work instanceof Promise ? setTimeout(() => ticket === shown && fill(main, h("div", { class: "page" }, loading())), 150) : 0;
    const node = await Promise.resolve(work).finally(() => clearTimeout(wait));
    if (ticket !== shown) return;
    fill(main, store.saveFailed && h("p", { class: "note", role: "alert" }, "Trình duyệt đang chặn hoặc hết chỗ lưu dữ liệu, nên tiến độ mới không được giữ. Tải bản sao lưu ở trang Tiến độ trước khi đóng trang."), node);
  } catch (e) {
    if (ticket !== shown) return;
    if (!(e instanceof views.NotFound) && !e.code) console.error(e);
    fill(main, h("div", { class: "page narrow" }, e instanceof views.NotFound || e.code === 404 ? h("div", { class: "state" }, h("h1", {}, "Không tìm thấy"), h("p", {}, e.message), h("div", { class: "row" }, link("#/path", "Mở lộ trình"))) : failure(e, route)));
  }
  const title = main.querySelector("h1");
  document.title = `${title?.textContent || r?.[1] || "Không tìm thấy"} | NetForge`;
  if (args.length < 1 || name !== "path") scrollTo(0, 0);
  // Trang mới thì đưa focus về tiêu đề để trình đọc màn hình đọc đúng chỗ
  if (ticket > 1 && !sameHash && title && !main.contains(document.activeElement)) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
}

document.getElementById("theme").addEventListener("click", () => {
  const root = document.documentElement, dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  store.setPref("nf-theme", root.dataset.theme);
});
// Đường dẫn #main sẽ bị hiểu là một trang, nên tự chuyển focus
document.getElementById("skip").addEventListener("click", (e) => { e.preventDefault(); main.focus(); });
document.querySelectorAll("[data-icon]").forEach((el) => el.prepend(icon(el.dataset.icon, 22)));

async function boot() {
  fill(main, h("div", { class: "page" }, loading("Đang mở NetForge…")));
  try { META = await api("/api/meta"); } catch (e) { return fill(main, h("div", { class: "page narrow" }, failure(e, boot))); }
  store.setMeta(META); views.setMeta(META); interview.setMeta(META);
  addEventListener("hashchange", route);
  addEventListener("beforeunload", (e) => { if (interview.isRunning()) e.preventDefault(); });
  await route();
}
boot();
