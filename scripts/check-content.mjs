// Kiểm cấu trúc nội dung. Dùng: node scripts/check-content.mjs [id module… | qa]
import { MODULES, LEARN_FILES, QA, OUTLINE } from "../src/content.js";
import { checkModule, checkQa } from "../src/validate.js";
const want = process.argv.slice(2);
const out = [];
for (const m of MODULES) if (!want.length || want.includes(m.id)) out.push(...(m.learn ? checkModule(m.learn, m.order) : [`${m.id}: chưa có file data/learn/${m.id}.js`]));
if (!want.length || want.includes("qa")) out.push(...checkQa(QA, OUTLINE.qa.map((q) => q.id)));
if (want.length) for (const f of LEARN_FILES) if (f.qa && want.includes(f.file.replace(".js", ""))) out.push(...checkQa(f.qa, Object.keys(f.qa)));
console.log(out.length ? out.join("\n") : "Nội dung hợp lệ.");
process.exit(out.length ? 1 : 0);
