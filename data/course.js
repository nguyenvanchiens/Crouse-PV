// Gộp bộ câu gốc với nội dung bổ sung theo cấp (data/extra/<level>.js),
// rồi tổ chức thành khóa học: cấp → chương (theo chủ đề) → bài.
import { BANK as BASE } from "./bank.js";
import { LEVELS, TOPICS } from "./levels.js";
import { INTERVIEW } from "./interview.js";

const extras = await Promise.all(
  LEVELS.map((l) =>
    import(`./extra/${l.id}.js`).catch((err) => {
      // Thiếu file là bình thường; file lỗi cú pháp thì phải báo
      if (err.code !== "ERR_MODULE_NOT_FOUND") console.error(`data/extra/${l.id}.js:`, err.message);
      return { EXTRA: [], LESSONS: {} };
    }),
  ),
);

const lessons = Object.assign({}, ...extras.map((e) => e.LESSONS ?? {}));

// Câu riêng của buổi phỏng vấn mang level "interview" để không lọt vào chương nào
export const BANK = [
  ...[...BASE, ...extras.flatMap((e) => e.EXTRA ?? [])].map((q) => ({ ...q, lesson: q.lesson ?? lessons[q.id] ?? "" })),
  ...INTERVIEW.map((q) => ({ ...q, level: "interview" })),
];

// Danh sách gọn cho trình duyệt dựng kế hoạch buổi phỏng vấn
export const INTERVIEW_INDEX = INTERVIEW.map(({ id, kind, levels, title }) => ({ id, kind, levels, title }));

// Thứ tự chương: chủ đề trọng tâm của cấp trước, sau đó các chủ đề còn lại
export const COURSE = LEVELS.map((l) => {
  const items = BANK.filter((q) => q.level === l.id);
  const topics = [...new Set(items.map((q) => q.topic))].sort((a, b) => {
    const ia = l.topics.indexOf(a), ib = l.topics.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  // Chương dựng từ kho câu dùng chung nhiều chặng: hỏi nhanh và câu hỏi phỏng vấn thật
  const shared = (kind, name) => {
    const list = INTERVIEW.filter((q) => q.kind === kind && q.levels.includes(l.id));
    return list.length ? [{ topic: kind, name, lessons: list.map((q) => ({ id: q.id, title: q.title })) }] : [];
  };
  const rapidChapter = [...shared("rapid", "Hỏi nhanh thường gặp"), ...shared("real", "Câu hỏi phỏng vấn thật")];
  return {
    id: l.id,
    chapters: [...rapidChapter, ...topics.map((t) => ({
      topic: t,
      name: TOPICS[t] ?? t,
      lessons: items.filter((q) => q.topic === t).map((q) => ({ id: q.id, title: q.title })),
    }))],
  };
});
