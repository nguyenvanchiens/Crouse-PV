// In nội dung gốc của một module hoặc của các câu hỏi đáp. Dùng: node scripts/show-lessons.mjs <id module | rapid | real>
import { BANK } from "../data/course.js";
import { MODULES } from "../src/content.js";
const id = process.argv[2], m = MODULES.find((x) => x.id === id);
const list = m ? BANK.filter((q) => m.order.includes(q.id)) : BANK.filter((q) => q.kind === id);
for (const q of list) console.log(`#### ${q.id} | ${q.title}${q.levels ? ` | ${q.levels.join(",")}` : ""}
TÌNH HUỐNG: ${q.scenario ?? ""}${q.code ? `\nCODE:\n${q.code}` : ""}
HỎI: ${q.question}
Ý ĐÚNG:\n${q.points.map((p) => ` - ${p.text}`).join("\n")}
HỎI THÊM: ${q.followUp ?? ""}${q.lesson ? `\nBÀI GIẢNG CŨ: ${[q.lesson].flat().join("\n  ")}` : ""}\n`);
