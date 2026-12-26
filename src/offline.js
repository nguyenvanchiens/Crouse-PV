import { BANK } from "../data/course.js";

const fold = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

export function pickOfflineQuestion({ level, topic, askedIds }) {
  const pool = BANK.filter((q) => q.level === level && !askedIds.includes(q.id));
  const sameTopic = pool.filter((q) => q.topic === topic);
  const candidates = sameTopic.length ? sameTopic : pool;
  if (!candidates.length) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function questionsForLevel(level) {
  return BANK.filter((q) => q.level === level).length;
}

// Không có AI thì app không chấm được câu trả lời tự do: đếm từ khóa cho điểm cao cả câu nhồi chữ và câu nói ngược.
// Vì vậy ở đây chỉ đưa ra các ý cần có để người học tự đối chiếu; `mentioned` là gợi ý, không phải điểm.
export function gradeOffline(question, answer) {
  const text = fold(answer);
  const len = answer.trim().length;
  const story = question.kind === "behavioral" || question.kind === "intro";
  const notes = [];
  if (story || question.kind === "design") {
    if (len < (story ? 400 : 500)) notes.push(`Câu trả lời còn ngắn (${len} ký tự). ${story ? "Một tình huống thật" : "Một bản thiết kế"} thường cần trình bày kỹ hơn.`);
    if (!/\d/.test(answer)) notes.push(story ? "Chưa có con số nào về thời gian, quy mô hoặc kết quả." : "Chưa có ước lượng nào về tải, dung lượng hoặc số request.");
  }
  return {
    score: null,
    verdict: "self",
    summary: notes.join(" "),
    strengths: [],
    gaps: [],
    points: (question.points ?? []).map((p) => (typeof p === "string" ? { text: p, mentioned: false } : { text: p.text, mentioned: p.kw.some((k) => text.includes(fold(k))) })),
    modelAnswer: "",
    followUp: question.followUp || "",
    aiSuspicion: null,
  };
}
