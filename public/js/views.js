// Các trang học. Mỗi hàm trả về một phần tử (hoặc Promise) để main.js đưa vào trang.
import { h, add, fill, rich, lines, icon, api, action, link, minutes, shuffle } from "./dom.js";
import { codeBlock } from "./code.js";
import { renderPart, TYPE_NAME } from "./parts.js";
import { runItems, question } from "./items.js";
import * as store from "./store.js";

let META;
export const setMeta = (m) => { META = m; };
const levelOf = (id) => META.outline.levels.find((l) => l.id === id);
const moduleOf = (id) => META.outline.modules.find((m) => m.id === id);
const day = (t) => new Date(t).toLocaleDateString("vi-VN", { day: "numeric", month: "numeric", year: "numeric" });
const inDays = (t) => { const n = Math.ceil((t - Date.now()) / 86_400_000); return n <= 0 ? "hôm nay" : n === 1 ? "ngày mai" : `sau ${n} ngày`; };
const go = (hash) => { location.hash = hash; };
export class NotFound extends Error {}
const need = (v, what) => { if (!v) throw new NotFound(`Không có ${what} này. Có thể đường dẫn đã cũ.`); return v; };

/* ---------- Mảnh dùng chung ---------- */

const tick = (id, project) => h("i", { class: `tick is-${store.mark(id)}${project ? " tick--p" : ""}` });
const ticks = (m) => h("span", { class: "ticks", "aria-hidden": "true" }, m.lessons.map((l) => tick(l.id)), m.project && tick(m.project.id, true));
const legend = () => h("ul", { class: "legend" }, Object.entries(store.MARK_TEXT).map(([k, t]) => h("li", {}, h("i", { class: `tick is-${k}`, "aria-hidden": "true" }), t)), h("li", {}, h("i", { class: "tick tick--p is-none", "aria-hidden": "true" }), "mini project"));

/** Cả khóa học vẽ thành vạch test: mỗi vạch là một bài phải vượt qua. */
function strip() {
  return h("div", { class: "strip" }, META.outline.levels.map((l) => {
    const s = store.levelStats(l.id);
    return h("section", { class: "strip__row" }, h("h3", {}, h("a", { href: `#/path/${l.id}` }, l.name)), h("div", { class: "strip__mods" }, store.levelModules(l.id).map((m) => { const x = store.moduleStats(m); return h("a", { class: "strip__mod", href: `#/m/${m.id}`, "aria-label": `${m.name}, ${x.done} trên ${x.total} đã đạt` }, ticks(m), h("span", {}, m.name)); })), h("p", { class: "strip__n" }, `${s.done}/${s.total}`));
  }), legend());
}

const trail = (...items) => h("nav", { class: "trail", "aria-label": "Vị trí" }, h("ol", {}, items.map(([t, u]) => h("li", {}, u ? h("a", { href: u }, t) : h("span", { "aria-current": "page" }, t)))));
const masterTags = (ids) => ids?.length > 0 && h("ul", { class: "mtags", "aria-label": "Tiêu chí master" }, ids.map((id) => { const m = META.outline.master.find((x) => x.id === id); return h("li", {}, h("a", { href: "#/progress", title: m.can }, m.name)); }));

function sections(list, level = "h3") {
  return list.map((s) => [
    h(level, {}, rich(s.h)),
    lines(s.p),
    s.code && codeBlock(s.code, s.lang ?? "csharp"),
    s.table && h("div", { class: "scroll", tabindex: "0", role: "region", "aria-label": s.h }, h("table", {}, h("thead", {}, h("tr", {}, s.table.head.map((c) => h("th", {}, rich(c))))), h("tbody", {}, s.table.rows.map((r) => h("tr", {}, r.map((c) => h("td", {}, rich(c)))))))),
    s.list && h("ul", {}, s.list.map((x) => h("li", {}, rich(x)))),
    lines(s.after),
  ]);
}

function nextCard(step = store.nextStep()) {
  return h("section", { class: "next" }, h("div", {}, h("p", { class: "next__label" }, step.sub ?? "Việc tiếp theo"), h("h2", {}, step.title), h("p", {}, rich(step.why)), step.minutes > 0 && h("p", { class: "quiet" }, `Khoảng ${minutes(step.minutes)}`)), link(step.href, step.go));
}

/* ---------- Hôm nay ---------- */

// Kết quả thật khi chạy code đề của bài f-struct-copy qua bộ test của khóa học (lược bớt các dòng còn lại)
const SAMPLE = {
  code: `foreach (var account in _accounts)
{
    if (account.Owner != owner) continue;
    var found = account;
    found.Balance += amount;
}`,
  checks: [
    { name: "Nạp 100 thì số dư là 100", detail: "số dư của an: cần 100, nhận được 0." },
    { name: "Ví của người khác giữ nguyên", ok: true },
    { name: "Nạp vào ví chưa mở thì báo lỗi", detail: "nạp cho 'chi': cần ném InvalidOperationException nhưng không có exception nào." },
  ],
};

export function home() {
  const o = META.outline, total = o.modules.reduce((a, m) => a + m.lessons.length, 0), projects = o.modules.filter((m) => m.project).length;
  if (!store.hasStarted()) {
    return h("div", { class: "page home" },
      h("section", { class: "hero" },
        h("div", { class: "hero__text" },
          h("h1", {}, "Học .NET bằng cách làm cho test xanh"),
          h("p", { class: "lead" }, `${total} tình huống production, từ Fresher tới Tech Lead. Mỗi bài chỉ tính xong khi code, câu SQL hoặc quyết định của bạn vượt qua bài kiểm tra.`),
          h("div", { class: "row" }, o.placement > 0 && link("#/placement", "Làm bài đầu vào, 10 phút"), link(`#/m/${o.modules[0].id}`, "Học từ đầu", "line")),
          store.legacy() && Object.keys(store.legacy()).length > 0 && h("p", { class: "note" }, `Điểm ${Object.keys(store.legacy()).length} bài bạn làm ở bản trước vẫn còn trong trang Tiến độ. Bản trước chấm bằng từ khóa nên các điểm đó không được tính là hoàn thành.`)),
        h("figure", { class: "demo" }, h("figcaption", {}, "Nạp 100 vào ví, số dư vẫn 0. Bạn sẽ sửa đoạn này ở module đầu tiên."), codeBlock(SAMPLE.code), h("ul", { class: "checks" }, SAMPLE.checks.map((c) => h("li", { class: `check ${c.ok ? "is-ok" : "is-bad"}` }, h("span", { class: "check__mark" }, icon(c.ok ? "check" : "x", 18)), h("div", {}, h("b", {}, c.name), c.detail && h("pre", { class: "detail" }, c.detail))))))),
      h("section", { class: "band" }, h("h2", {}, "Học xong bạn tự làm được năm việc"), h("p", {}, "Khóa học gọi đó là mức master. Mỗi việc có bài dạy, bài kiểm tra và được gộp lại trong project cuối khóa."),
        h("dl", { class: "five" }, o.master.map((m) => h("div", {}, h("dt", {}, m.name), h("dd", {}, m.can))))),
      h("section", { class: "band" }, h("h2", {}, "Cần có trước khi bắt đầu"),
        h("ul", {}, h("li", {}, "Biết lập trình căn bản ở một ngôn ngữ bất kỳ: biến, vòng lặp, hàm, class. Khóa học không dạy lập trình từ số không."), h("li", {}, ".NET SDK 10 trên máy này để chạy bài C#. Bài SQL, phân tích và cấu hình chạy được ngay."), h("li", {}, "Khoảng 3 tới 5 giờ mỗi tuần. Học dồn một lúc rồi bỏ thì lịch ôn không giúp được."))),
      h("section", { class: "band" }, h("h2", {}, `${total} bài và ${projects} mini project`), h("p", {}, "Mỗi vạch là một bài phải vượt qua. Bấm vào một nhóm để xem bên trong."), strip()));
  }
  const due = store.due(), weak = store.weakSpots(), step = store.nextStep();
  return h("div", { class: "page home" },
    h("h1", { class: "sr" }, "Hôm nay"),
    nextCard(step),
    h("div", { class: "duo" },
      h("section", {}, h("h2", {}, "Ôn lại"),
        due.length ? [h("p", {}, `${due.length} bài đến hạn. Mỗi bài một câu hỏi, khoảng một phút.`), step.kind !== "review" && link("#/review", `Ôn ${due.length} bài`, "line")]
          : Number.isFinite(store.nextDue()) ? h("p", {}, `Chưa có bài nào đến hạn. Bài gần nhất quay lại ${inDays(store.nextDue())}.`)
          : h("p", {}, "Bài đầu tiên bạn vượt qua sẽ quay lại ở đây sau vài ngày để kiểm tra bạn còn nhớ không.")),
      h("section", {}, h("h2", {}, "Đang yếu"),
        weak.length ? h("ul", { class: "weak" }, weak.map((w) => h("li", {}, h("a", { href: w.target ? (w.target.id === w.module.project?.id ? `#/p/${w.target.id}` : `#/l/${w.target.id}`) : `#/m/${w.module.id}` }, `${w.module.name}, ${levelOf(w.module.level).name}`), h("p", {}, w.why.join(", ")))))
          : h("p", {}, "Chưa đủ dữ liệu. Phần này dựa vào số lần thử, số lần xem lời giải và số lần quên khi ôn."))),
    h("section", { class: "band" }, h("h2", {}, "Toàn bộ khóa học"), strip()));
}

/* ---------- Lộ trình ---------- */

export function path(focus) {
  const o = META.outline, step = store.nextStep();
  const page = h("div", { class: "page" }, h("header", { class: "head" }, h("h1", {}, "Lộ trình"), h("p", { class: "lead" }, "Học theo thứ tự từ trên xuống. Không có gì bị khóa: đã biết phần nào thì làm thẳng mini project của phần đó để kiểm tra lại.")),
    o.levels.map((l) => {
      const s = store.levelStats(l.id);
      return h("section", { class: "level", id: `level-${l.id}` },
        h("header", {}, h("h2", { tabindex: "-1" }, l.name), h("p", { class: "quiet" }, `${l.years} kinh nghiệm. Đã đạt ${s.done} trên ${s.total}.`), h("p", {}, l.expect)),
        h("ul", { class: "mods" }, store.levelModules(l.id).map((m) => {
          const x = store.moduleStats(m), here = step.href.endsWith(`/${m.project?.id}`) || m.lessons.some((y) => step.href.endsWith(`/${y.id}`));
          return h("li", { class: here ? "is-here" : "" }, h("a", { class: "mod", href: `#/m/${m.id}` }, h("span", { class: "mod__name" }, m.name, here && h("em", {}, "Bạn đang ở đây")), m.goal && h("span", { class: "mod__goal" }, rich(m.goal)), h("span", { class: "mod__state" }, ticks(m), h("span", {}, x.complete ? "Đã xong" : `${x.done}/${x.total}`))));
        }),
          h("li", {}, h("a", { class: "mod", href: `#/qa/${l.id}` }, h("span", { class: "mod__name" }, "Hỏi nhanh và câu phỏng vấn thật"), h("span", { class: "mod__goal" }, "Luyện trả lời ngắn, có đáp án và bẫy hay gặp."), h("span", { class: "mod__state" }, qaCount(l.id)))),
          h("li", {}, h("a", { class: "mod mod--exam", href: `#/exam/${l.id}` }, h("span", { class: "mod__name" }, `Kiểm tra cuối chặng ${l.name}`), h("span", { class: "mod__goal" }, "20 câu trộn từ mọi bài của chặng, cần đúng từ 80%."), h("span", { class: "mod__state" }, s.exam ? (s.exam.passed ? `Đã đạt, cao nhất ${s.exam.best}%` : `Chưa đạt, cao nhất ${s.exam.best}%`) : "Chưa làm")))));
    }),
    o.capstone && h("section", { class: "level" }, h("header", {}, h("h2", {}, "Project tổng hợp"), h("p", {}, rich(o.capstone.goal))), h("ul", { class: "mods" }, h("li", {}, h("a", { class: "mod mod--exam", href: "#/capstone" }, h("span", { class: "mod__name" }, o.capstone.title), h("span", { class: "mod__goal" }, `Khoảng ${minutes(o.capstone.minutes)}, làm trên máy của bạn.`), h("span", { class: "mod__state" }, store.isDone(o.capstone.id) ? "Đã xong" : store.started(o.capstone.id) ? "Đang làm" : "Chưa làm"))))));
  if (focus) requestAnimationFrame(() => { const t = page.querySelector(`#level-${CSS.escape(focus)}`); t?.scrollIntoView(); t?.querySelector("h2").focus({ preventScroll: true }); });
  return page;
}
const qaOf = (level) => META.outline.qa.filter((q) => q.levels.includes(level));
const qaCount = (level) => { const all = qaOf(level); return `${all.filter((q) => store.state().qa[q.id]?.ok).length}/${all.length}`; };

/* ---------- Module ---------- */

export function moduleView(id) {
  const m = need(moduleOf(id), "module"), l = levelOf(m.level), s = store.moduleStats(m);
  const item = (x, project) => {
    const k = store.mark(x.id);
    return h("li", {}, h("a", { class: "lesson", href: `#/${project ? "p" : "l"}/${x.id}` }, h("i", { class: `tick${project ? " tick--p" : ""} is-${k}`, "aria-hidden": "true" }),
      h("span", { class: "lesson__t" }, h("b", {}, x.title), x.can || x.goal ? h("span", {}, rich(x.can ?? x.goal)) : null),
      h("span", { class: "lesson__m" }, h("span", { class: `st-${k}` }, store.MARK_TEXT[k]), x.minutes > 0 && h("span", {}, minutes(x.minutes)), h("span", {}, [...new Set(x.parts.map((p) => TYPE_NAME[p.type]))].join(", ")))));
  };
  return h("div", { class: "page" }, trail(["Lộ trình", "#/path"], [l.name, `#/path/${l.id}`], [m.name]),
    h("header", { class: "head" }, h("h1", {}, m.name), m.goal && h("p", { class: "lead" }, rich(m.goal)), h("p", { class: "quiet" }, `Đã đạt ${s.done} trên ${s.total}`)),
    m.before?.length > 0 && h("section", { class: "box" }, h("h2", {}, "Cần biết trước"), h("ul", {}, m.before.map((b) => h("li", {}, rich(b))))),
    m.primer && h("details", { class: "primer", open: s.done === 0 }, h("summary", {}, h("h2", {}, m.primer.title)), h("div", { class: "prose" }, sections(m.primer.sections), m.primer.more && h("p", {}, "Đọc thêm: ", h("a", { href: m.primer.more.u, target: "_blank", rel: "noopener" }, m.primer.more.t)))),
    h("section", {}, h("h2", {}, "Các bài"), h("ul", { class: "lessons" }, m.lessons.map((x) => item(x)))),
    m.project && h("section", {}, h("h2", {}, "Mini project"), h("p", {}, "Làm sau cùng, ít gợi ý hơn bài lẻ. Đã có kinh nghiệm thì thử project trước, vướng đâu quay lại bài đó."), h("ul", { class: "lessons" }, item(m.project, true))));
}

/* ---------- Bài học ---------- */

/** Viết ra câu trả lời trước khi đọc giúp nhớ lâu hơn; phần này không tính điểm. */
function tryFirst(id, points, { rows = 5, onReveal } = {}) {
  const saved = store.state().spoken[id];
  const area = h("textarea", { rows, class: "prose-in", "aria-label": "Câu trả lời của bạn", placeholder: "Viết vài câu: nguyên nhân là gì, sửa thế nào, vì sao cách đó đúng", value: saved?.text ?? "" });
  const out = h("div", { "aria-live": "polite" });
  const show = () => { store.saveSpoken(id, { text: area.value, at: Date.now() }); fill(out, h("h4", {}, "Đối chiếu với các ý cần có"), h("p", { class: "quiet" }, "Tự đánh dấu ý bạn đã nói được. Không tính điểm."), h("div", { class: "opts" }, points.map((p) => h("label", { class: "opt" }, h("input", { type: "checkbox" }), h("span", {}, rich(p)))))); btn.remove(); onReveal?.(); };
  const btn = h("div", { class: "row" }, action("Đối chiếu", () => { if (!area.value.trim()) { area.focus(); return; } show(); }, { kind: "line" }), h("button", { class: "btn btn--quiet", type: "button", onclick: show }, "Tôi chưa biết, cho xem luôn"));
  return [area, btn, out];
}

function finished(id, next) {
  const d = store.state().done[id], r = store.state().reviews[id];
  return h("section", { class: "done", role: "status" }, h("h2", { tabindex: "-1" }, icon("check", 24), "Bài này đã đạt"),
    h("p", {}, d.assisted ? "Bạn đã xem lời giải trước khi đạt, nên bài sẽ quay lại sớm hơn." : "Bạn tự làm được bài này.", r && ` Câu ôn lại xuất hiện ${inDays(r.due)}, ngày ${day(r.due)}.`), h("div", { class: "row" }, link(next.href, next.go), h("a", { class: "btn btn--quiet", href: "#/" }, "Về trang chính")), next.title && h("p", { class: "quiet" }, `Tiếp theo: ${next.title}`));
}
function after(m, id) {
  const i = m.lessons.findIndex((x) => x.id === id), x = m.lessons.slice(i + 1).find((y) => !store.isDone(y.id));
  if (i >= 0 && x) return { href: `#/l/${x.id}`, go: "Học bài tiếp theo", title: x.title };
  if (m.project && m.project.id !== id && !store.isDone(m.project.id)) return { href: `#/p/${m.project.id}`, go: "Làm mini project", title: m.project.title };
  return store.nextStep();
}

/** Danh sách phần thực hành kèm khối "đã đạt" hiện ra ngay khi xong. */
function practice(id, parts, next) {
  const end = h("div", {});
  const paint = () => fill(end, store.isDone(id) && finished(id, next()));
  paint();
  return { nodes: [parts.map((p, i) => renderPart(id, i, p, { count: parts.length, onDone: () => { paint(); end.querySelector("h2").focus({ preventScroll: true }); end.scrollIntoView({ block: "center" }); } })), end] };
}

export async function lesson(id) {
  const x = await api(`/api/lesson/${encodeURIComponent(id)}`), m = moduleOf(x.module), l = levelOf(m.level);
  store.setLast(id);
  const at = m.lessons.findIndex((y) => y.id === id), p = practice(id, x.parts, () => after(m, id));
  const nav = [["Tình huống", "s-case"], ["Bài giảng", "s-read"], ["Thực hành", "s-do"], x.followUp && ["Câu hỏi thêm", "s-more"]].filter(Boolean);
  const jump = (to) => (e) => { e.preventDefault(); const t = document.getElementById(to); t.scrollIntoView(); t.querySelector("h2").focus({ preventScroll: true }); };
  return h("article", { class: "page study" },
    trail(["Lộ trình", "#/path"], [l.name, `#/path/${l.id}`], [m.name, `#/m/${m.id}`], [`Bài ${at + 1} trên ${m.lessons.length}`]),
    h("header", { class: "head" }, h("h1", {}, x.title), x.can && h("p", { class: "lead" }, rich(x.can)), h("div", { class: "head__meta" }, x.minutes && h("span", { class: "quiet" }, icon("clock", 18), `Khoảng ${minutes(x.minutes)}`), masterTags(x.master))),
    h("nav", { class: "local", "aria-label": "Các phần của bài" }, nav.map(([t, to]) => h("a", { href: `#${to}`, onclick: jump(to) }, t))),
    h("section", { class: "prose", id: "s-case" }, h("h2", { tabindex: "-1" }, "Tình huống"), h("p", {}, rich(x.scenario)), x.code && codeBlock(x.code), h("p", { class: "ask" }, rich(x.question)), h("h3", {}, "Trả lời trước khi đọc"), tryFirst(id, x.points)),
    h("section", { class: "prose", id: "s-read" }, h("h2", { tabindex: "-1" }, "Bài giảng"), sections(x.sections),
      x.fix && [h("h3", {}, rich(x.fix.title)), codeBlock(x.fix.code, x.fix.lang ?? "csharp"), h("ul", {}, x.fix.why.map((w) => h("li", {}, rich(w))))],
      x.mistakes?.length > 0 && [h("h3", {}, "Lỗi hay gặp"), h("dl", { class: "mistakes" }, x.mistakes.map((k) => h("div", {}, h("dt", {}, icon("x", 18), h("span", {}, rich(k.wrong))), h("dd", {}, icon("check", 18), h("span", {}, rich(k.right))))))],
      x.sources?.length > 0 && [h("h3", {}, "Nguồn"), h("ul", {}, x.sources.map((s) => h("li", {}, h("a", { href: s.u, target: "_blank", rel: "noopener" }, s.t))))]),
    h("section", { class: "do", id: "s-do" }, h("h2", { tabindex: "-1" }, "Thực hành"), x.parts.length ? [h("p", { class: "narrow" }, "Bài chỉ tính hoàn thành khi phần này đạt."), p.nodes] : h("p", {}, "Bài này chưa nạp được phần thực hành. Xem cửa sổ chạy server để biết file nào bị lỗi.")),
    x.followUp && h("section", { class: "prose", id: "s-more" }, h("h2", { tabindex: "-1" }, "Câu hỏi thêm"), h("p", { class: "ask" }, rich(x.followUp)), x.followUpAnswer && h("details", {}, h("summary", {}, "Xem câu trả lời"), lines([x.followUpAnswer].flat().flatMap((t) => t.split("\n"))))),
    h("nav", { class: "pager", "aria-label": "Bài trước và sau" }, at > 0 ? h("a", { href: `#/l/${m.lessons[at - 1].id}` }, icon("back"), h("span", {}, m.lessons[at - 1].title)) : h("span"), m.lessons[at + 1] ? h("a", { href: `#/l/${m.lessons[at + 1].id}` }, h("span", {}, m.lessons[at + 1].title), icon("next")) : m.project ? h("a", { href: `#/p/${m.project.id}` }, h("span", {}, m.project.title), icon("next")) : h("span")),
    x.parts.length > 0 && h("div", { class: "dock" }, h("a", { class: "btn btn--line", href: `#/m/${m.id}` }, "Module"), h("a", { class: "btn btn--primary", href: "#s-do", onclick: jump("s-do") }, store.isDone(id) ? "Xem lại bài làm" : "Tới phần thực hành")));
}

/* ---------- Mini project và project tổng hợp ---------- */

export async function project(id) {
  const x = await api(`/api/project/${encodeURIComponent(id)}`), m = x.module && moduleOf(x.module), l = m && levelOf(m.level);
  store.setLast(id);
  const p = practice(id, x.parts, () => (m ? after(m, id) : store.nextStep()));
  return h("article", { class: "page study" },
    m ? trail(["Lộ trình", "#/path"], [l.name, `#/path/${l.id}`], [m.name, `#/m/${m.id}`], ["Mini project"]) : trail(["Lộ trình", "#/path"], ["Project tổng hợp"]),
    h("header", { class: "head" }, h("h1", {}, x.title), h("p", { class: "lead" }, rich(x.goal)), h("div", { class: "head__meta" }, x.minutes && h("span", { class: "quiet" }, icon("clock", 18), `Khoảng ${minutes(x.minutes)}, chia nhiều buổi được`), masterTags(x.master))),
    h("section", { class: "prose" }, h("h2", {}, "Đề bài"), lines(x.brief), x.intro && sections(x.intro)),
    x.rubric && h("section", { class: "prose" }, h("h2", {}, "Rubric"), h("div", { class: "scroll", tabindex: "0", role: "region", "aria-label": "Rubric" }, h("table", {}, h("thead", {}, h("tr", {}, x.rubric.head.map((c) => h("th", {}, c)))), h("tbody", {}, x.rubric.rows.map((r) => h("tr", {}, r.map((c) => h("td", {}, rich(c))))))))),
    h("section", { class: "do" }, h("h2", {}, "Các phần phải đạt"), p.nodes));
}
export const capstone = () => project(need(META.outline.capstone, "project tổng hợp").id);

/* ---------- Ôn lại ---------- */

export async function review() {
  const ids = store.due(), page = h("div", { class: "page narrow" });
  if (!ids.length) {
    const t = store.nextDue();
    return add(page, [h("h1", {}, "Ôn tập"), h("p", { class: "lead" }, Number.isFinite(t) ? `Không có bài nào đến hạn. Bài gần nhất quay lại ${inDays(t)}, ngày ${day(t)}.` : "Chưa có gì để ôn. Mỗi bài bạn vượt qua sẽ quay lại sau 1 hoặc 3 ngày, rồi 7, 21 và 60 ngày. Quên thì quay về 1 ngày."), h("div", { class: "row" }, link(store.nextStep().href, store.nextStep().go))]);
  }
  const items = shuffle(await api("/api/items", { refs: ids.slice(0, 20).map(store.reviewRef) }));
  const live = h("div"), more = ids.length - items.length;
  runItems(live, items, {
    title: "Ôn tập",
    onAnswer: (it, ok) => { const n = store.recordReview(it.lesson, ok); return h("p", { class: "quiet" }, `Từ bài `, h("a", { href: `#/l/${it.lesson}` }, it.title), `. Gặp lại sau ${n} ngày.`); },
    onEnd: (r) => { const bad = r.filter((x) => !x.ok); fill(live, h("h1", {}, "Xong phiên ôn"), h("p", { class: "lead" }, `Nhớ ${r.length - bad.length} trên ${r.length} bài.`), bad.length > 0 && [h("h2", {}, "Nên đọc lại"), h("ul", {}, bad.map((x) => h("li", {}, h("a", { href: `#/l/${x.item.lesson}` }, x.item.title))))], h("div", { class: "row" }, more > 0 ? action(`Ôn tiếp ${more} bài`, () => dispatchEvent(new Event("hashchange"))) : link("#/", "Về trang chính"))); },
  });
  return add(page, live);
}

/* ---------- Kiểm tra đầu vào ---------- */

export async function placement() {
  const n = META.outline.placement, page = h("div", { class: "page narrow" }), live = h("div");
  if (!n) throw new NotFound("Bài đầu vào chưa nạp được. Bạn có thể bắt đầu từ chặng Fresher trong Lộ trình.");
  const start = async () => {
    const items = await api("/api/items", { refs: Array.from({ length: n }, (_, i) => `place#${i}`) });
    runItems(live, items, { title: "Kiểm tra đầu vào", quiet: true, onEnd: (r) => {
      const by = META.outline.levels.map((l) => { const a = r.filter((x) => x.item.level === l.id); return { l, ok: a.filter((x) => x.ok).length, n: a.length }; });
      const stop = by.find((b) => b.n && b.ok / b.n < 0.66) ?? by.at(-1);
      store.setPlacement({ level: stop.l.id, at: Date.now(), scores: Object.fromEntries(by.map((b) => [b.l.id, `${b.ok}/${b.n}`])) });
      const bad = r.filter((x) => !x.ok);
      fill(live, h("h1", {}, `Bắt đầu từ chặng ${stop.l.name}`), h("p", { class: "lead" }, "Đây là chặng đầu tiên bạn trả lời đúng dưới hai phần ba. Vài câu trắc nghiệm chỉ ước lượng được điểm bắt đầu, bạn đổi chặng lúc nào cũng được."),
        h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Chặng"), h("th", {}, "Đúng"))), h("tbody", {}, by.map((b) => h("tr", {}, h("td", {}, b.l.name), h("td", {}, `${b.ok}/${b.n}`))))),
        h("p", {}, "Bài đầu tiên của bạn: ", h("b", {}, store.nextStep().title)),
        h("div", { class: "row" }, link(store.nextStep().href, store.nextStep().go), link("#/path", "Xem lộ trình", "line")),
        bad.length > 0 && h("section", {}, h("h2", {}, "Các câu chưa đúng"), bad.map((x) => wrongItem(x))));
      scrollTo(0, 0);
    } });
  };
  fill(live, h("h1", {}, "Kiểm tra đầu vào"), h("p", { class: "lead" }, `${n} câu, từ dễ tới khó, khoảng 10 phút. Kết quả chỉ dùng để chọn chỗ bắt đầu.`), h("p", {}, "Không biết thì chọn “Tôi không biết”. Đoán đúng sẽ đẩy bạn vào chặng quá khó."), h("div", { class: "row" }, action("Bắt đầu", () => start().catch((e) => fill(live, h("p", { role: "alert" }, e.message)))), link("#/path", "Bỏ qua, tự chọn chặng", "quiet")));
  return add(page, live);
}

const wrongItem = ({ item, r }) => h("details", { class: "wrong" }, h("summary", {}, rich(item.q)), item.code && codeBlock(item.code), h("p", {}, h("b", {}, "Đáp án: "), r.right.map((k, i) => [i > 0 && "; ", rich(item.options[k])])), r.why && h("p", {}, rich(r.why)), r.picks.filter((k) => !r.right.includes(k)).map((k) => h("p", {}, h("b", {}, "Bạn chọn: "), rich(item.options[k]), ". ", rich(r.notes[k]))), item.lesson && h("p", {}, h("a", { href: `#/l/${item.lesson}` }, `Đọc lại bài “${item.title}”`)));

/* ---------- Kiểm tra cuối chặng ---------- */

export async function exam(level) {
  const l = need(levelOf(level), "chặng"), page = h("div", { class: "page narrow" }), live = h("div"), s = store.levelStats(level);
  const start = async () => {
    const items = await api(`/api/exam/${level}`);
    if (!items.length) throw new Error("Chưa nạp được câu hỏi của chặng này.");
    runItems(live, items, { title: `Kiểm tra cuối chặng ${l.name}`, quiet: true, onEnd: (r) => {
      const ok = r.filter((x) => x.ok).length, pass = ok / r.length >= 0.8;
      store.recordExam(level, ok, r.length);
      const topics = {};
      for (const x of r) { const t = (topics[META.topics[x.item.topic] ?? x.item.topic] ??= [0, 0]); t[1]++; if (x.ok) t[0]++; }
      const left = store.levelStats(level);
      fill(live, h("h1", {}, pass ? `Đạt, đúng ${ok} trên ${r.length} câu` : `Chưa đạt, đúng ${ok} trên ${r.length} câu`), h("p", { class: "lead" }, pass ? (left.done < left.total ? `Chặng này còn ${left.total - left.done} bài và project chưa vượt qua. Bài kiểm tra chỉ đo phần hiểu, phần làm nằm ở các bài đó.` : `Bạn đã qua chặng ${l.name}.`) : `Cần đúng từ ${Math.ceil(r.length * 0.8)} câu. Đọc lại các bài dưới đây rồi thi lại, đề sẽ khác.`),
        h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Chủ đề"), h("th", {}, "Đúng"))), h("tbody", {}, Object.entries(topics).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([t, [a, b]]) => h("tr", {}, h("td", {}, t), h("td", {}, `${a}/${b}`))))),
        h("div", { class: "row" }, link(store.nextStep().href, store.nextStep().go), action("Thi lại", () => dispatchEvent(new Event("hashchange")), { kind: "line" })),
        ok < r.length && h("section", {}, h("h2", {}, "Các câu chưa đúng"), r.filter((x) => !x.ok).map(wrongItem)));
      scrollTo(0, 0);
    } });
  };
  fill(live, trail(["Lộ trình", "#/path"], [l.name, `#/path/${l.id}`], ["Kiểm tra cuối chặng"]), h("h1", {}, `Kiểm tra cuối chặng ${l.name}`), h("p", { class: "lead" }, "20 câu trộn từ mọi bài của chặng, khoảng 25 phút. Cần đúng từ 80%. Đáp án hiện sau khi nộp."),
    s.done < s.total && h("p", { class: "note" }, `Bạn còn ${s.total - s.done} bài chưa vượt qua ở chặng này. Vẫn thi được, nhưng chặng chỉ tính xong khi cả bài và bài thi đều đạt.`), s.exam && h("p", {}, `Lần trước ${s.exam.last}%, cao nhất ${s.exam.best}%.`),
    h("div", { class: "row" }, action("Bắt đầu làm bài", () => start().catch((e) => fill(live, h("p", { role: "alert" }, e.message))))));
  return add(page, live);
}

/* ---------- Hỏi đáp ---------- */

export function qaList(level) {
  const l = need(levelOf(level), "chặng"), all = qaOf(level), st = store.state().qa;
  const list = (kind, name, intro) => { const items = all.filter((q) => q.kind === kind); return items.length > 0 && h("section", {}, h("h2", {}, name), h("p", {}, intro), h("ul", { class: "lessons" }, items.map((q) => { const s = st[q.id], k = s?.ok ? "pass" : s ? "fail" : "none"; return h("li", {}, h("a", { class: "lesson", href: `#/q/${q.id}/${level}` }, h("i", { class: `tick is-${k}`, "aria-hidden": "true" }), h("span", { class: "lesson__t" }, h("b", {}, q.title)), h("span", { class: "lesson__m" }, h("span", { class: `st-${k}` }, store.MARK_TEXT[k])))); }))); };
  return h("div", { class: "page" }, trail(["Lộ trình", "#/path"], [l.name, `#/path/${l.id}`], ["Hỏi đáp"]), h("header", { class: "head" }, h("h1", {}, `Hỏi đáp chặng ${l.name}`), h("p", { class: "lead" }, "Tự trả lời trước, xem đáp án, rồi làm câu kiểm tra ngắn. Câu kiểm tra đúng thì mới tính là xong.")),
    list("rapid", "Hỏi nhanh", "Những câu interviewer hỏi liên tiếp trong vài phút, mỗi câu trả lời trong 2 tới 4 câu."), list("real", "Câu từng được hỏi thật", "Có ghi nguồn. Một số câu dùng chung cho nhiều chặng."));
}

export async function qa(id, level) {
  const x = await api(`/api/qa/${encodeURIComponent(id)}`), lv = levelOf(level) ?? levelOf(x.levels[0]);
  const all = qaOf(lv.id), at = all.findIndex((q) => q.id === id), nx = all[at + 1];
  const rest = h("div", { hidden: true });
  add(rest, [h("section", {}, h("h2", {}, "Đáp án"), lines(x.answer), x.example && codeBlock(x.example), x.trap && [h("h3", {}, "Bẫy hay gặp"), h("p", {}, rich(x.trap))], x.followUp && h("details", {}, h("summary", {}, rich(x.followUp)), lines([x.followUpAnswer].flat().filter(Boolean)))),
    x.check && h("section", {}, h("h2", {}, "Kiểm tra lại"), question(x.check, { last: true, onAnswer: (ok) => { store.recordQa(id, ok); return !ok && h("p", { class: "quiet" }, "Đọc lại đáp án rồi quay lại câu này sau."); } }))]);
  return h("article", { class: "page prose" }, trail(["Lộ trình", "#/path"], [lv.name, `#/path/${lv.id}`], ["Hỏi đáp", `#/qa/${lv.id}`], [`Câu ${at + 1} trên ${all.length}`]), h("h1", {}, x.title),
    x.origin && h("p", { class: "quiet" }, "Từng được hỏi thật: ", h("a", { href: x.origin.url, target: "_blank", rel: "noopener" }, x.origin.label)), x.scenario && h("p", {}, rich(x.scenario)), x.code && codeBlock(x.code), h("p", { class: "ask" }, rich(x.question)),
    tryFirst(id, x.points, { rows: 4, onReveal: () => { rest.hidden = false; } }), rest, h("div", { class: "row" }, nx ? link(`#/q/${nx.id}/${lv.id}`, "Câu tiếp theo", "line") : link(`#/qa/${lv.id}`, "Về danh sách", "line")));
}

/* ---------- Tiến độ ---------- */

export function progress() {
  const o = META.outline, weak = store.weakSpots(8), hist = store.history(), old = Object.entries(store.legacy());
  const status = h("p", { role: "status" });
  const file = h("input", { type: "file", accept: "application/json,.json", id: "import", class: "sr", onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { store.importAll(await f.text()); sessionStorage.setItem("nf-flash", "Đã gộp bản sao lưu vào tiến độ hiện có."); dispatchEvent(new Event("hashchange")); } catch (err) { status.textContent = err.message; } e.target.value = ""; } });
  const flash = sessionStorage.getItem("nf-flash"); if (flash) { status.textContent = flash; sessionStorage.removeItem("nf-flash"); }
  return h("div", { class: "page" }, h("header", { class: "head" }, h("h1", {}, "Tiến độ"), h("p", { class: "lead" }, "Chỉ tính những gì đã vượt qua bài kiểm tra. Mở bài ra đọc không làm tăng con số nào ở đây.")),
    h("section", {}, h("h2", {}, "Năm việc của mức master"), h("ul", { class: "mlist" }, store.masterStats().map((m) => h("li", {}, h("h3", {}, m.name), h("p", {}, m.can), h("progress", { max: m.total || 1, value: m.done, "aria-label": m.name }), h("p", { class: "quiet" }, `${m.done} trên ${m.total} bài đã đạt, ${m.alone} bài tự làm không xem lời giải. `, m.capstone != null && (m.capstone ? "Đã chứng minh trong project tổng hợp." : "Chưa chứng minh trong project tổng hợp.")),
      h("details", {}, h("summary", {}, "Bài dạy và kiểm tra việc này"), h("ul", {}, m.lessons.map((x) => h("li", {}, h("a", { href: `#/l/${x.id}` }, x.title), store.isDone(x.id) && " (đã đạt)")), m.projects.map((x) => h("li", {}, "Project: ", h("a", { href: `#/p/${x.id}` }, x.title), store.isDone(x.id) && " (đã đạt)")))))))),
    h("section", {}, h("h2", {}, "Theo chặng"), strip(), h("div", { class: "scroll" }, h("table", {}, h("thead", {}, h("tr", {}, ["Chặng", "Bài và project", "Hỏi đáp", "Kiểm tra cuối chặng"].map((t) => h("th", {}, t)))), h("tbody", {}, o.levels.map((l) => { const s = store.levelStats(l.id); return h("tr", {}, h("td", {}, h("a", { href: `#/path/${l.id}` }, l.name)), h("td", {}, `${s.done}/${s.total}`), h("td", {}, qaCount(l.id)), h("td", {}, h("a", { href: `#/exam/${l.id}` }, s.exam ? `${s.exam.best}%, ${s.exam.passed ? "đạt" : "chưa đạt"}` : "Chưa làm"))); }))))),
    h("section", {}, h("h2", {}, "Phần đang yếu"), weak.length ? h("ul", { class: "weak" }, weak.map((w) => h("li", {}, h("a", { href: `#/m/${w.module.id}` }, `${w.module.name}, ${levelOf(w.module.level).name}`), h("p", {}, w.why.join(", "))))) : h("p", {}, "Chưa có dấu hiệu nào. Phần này dựa vào số lần thử, số lần xem lời giải và số lần quên khi ôn.")),
    h("section", {}, h("h2", {}, "Phỏng vấn thử"), hist.length ? h("div", { class: "scroll" }, h("table", {}, h("thead", {}, h("tr", {}, ["Ngày", "Hình thức", "Chặng", "Số câu", "Kết quả"].map((t) => h("th", {}, t)))), h("tbody", {}, hist.map((x) => h("tr", {}, h("td", {}, day(x.at)), h("td", {}, x.kind === "full" ? "Buổi đầy đủ" : "Luyện nhanh"), h("td", {}, x.level), h("td", {}, x.n), h("td", {}, x.self ? `Tự chấm, nói được ${Math.round(x.avg * 10)}% ý chính` : x.verdict ? `${x.verdict}, ${x.avg}/10` : `${x.avg}/10`)))))) : h("p", {}, "Chưa có buổi nào. ", h("a", { href: "#/interview" }, "Vào phỏng vấn thử"))),
    old.length > 0 && h("section", {}, h("h2", {}, "Điểm từ bản trước"), h("p", {}, `Có ${old.length} bài được chấm ở bản trước. Bản đó chấm bằng từ khóa khi không có AI, nên điểm được giữ để bạn xem lại nhưng không tính là hoàn thành.`), h("details", {}, h("summary", {}, "Xem điểm cũ"), h("ul", {}, old.map(([id, v]) => { const u = store.unitOf(id); return h("li", {}, u ? h("a", { href: `#/l/${id}` }, u.title) : id, `: ${v.score}/10`); })))),
    h("section", {}, h("h2", {}, "Sao lưu"), h("p", {}, "Tiến độ nằm trong trình duyệt này. Xóa dữ liệu trình duyệt là mất, nên thỉnh thoảng tải một bản về. Khi nạp lại, app gộp hai bên và không xóa gì."), h("div", { class: "row" }, action("Tải bản sao lưu", () => { const a = h("a", { href: URL.createObjectURL(new Blob([store.exportAll()], { type: "application/json" })), download: `netforge-${new Date().toISOString().slice(0, 10)}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }, { kind: "line" }), file, h("label", { class: "btn btn--line", for: "import" }, "Nạp bản sao lưu")), status));
}
