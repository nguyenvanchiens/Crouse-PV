import express from "express";
import { fileURLToPath } from "node:url";
import { LEVELS, TOPICS, MARKET } from "./data/levels.js";
import { aiEnabled, generateQuestion, evaluateAnswer, describeAiError } from "./src/ai.js";
import { pickOfflineQuestion, gradeOffline, questionsForLevel } from "./src/offline.js";
import { BANK, COURSE, INTERVIEW_INDEX } from "./data/course.js";
import { CLOSING_TIPS } from "./data/interview.js";
import { OUTLINE, CAPSTONE, lessonView, projectView, qaView, partsOf, solutionOf, gradePart, publicItem, gradeItem, examRefs } from "./src/content.js";
import { labStatus, runLab, setupEf, warmUp } from "./src/runner.js";
import { gradeSql } from "./src/sqllab.js";
import { checkService } from "./src/service.js";
import { isLocal, localOnly } from "./src/guard.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "128kb" }));
app.use((_req, res, next) => {
  res.set({
    "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  next();
});
app.use(express.static(fileURLToPath(new URL("./public", import.meta.url))));

const isLevel = (id) => LEVELS.some((l) => l.id === id);
const isTopic = (id) => typeof id === "string" && Object.hasOwn(TOPICS, id);
const strList = (v, max, len) => (Array.isArray(v) ? v.slice(-max).map((x) => String(x).slice(0, len)) : []);
const clip = (v, len) => (typeof v === "string" ? v.slice(0, len) : "");

// Câu hỏi do client gửi lên được chèn vào prompt chấm, nên giới hạn độ dài từng trường
// để endpoint không bị dùng làm proxy gọi AI tùy ý.
const sanitizeQuestion = (q) => ({
  id: clip(q.id, 80),
  title: clip(q.title, 200),
  scenario: clip(q.scenario, 2000),
  code: clip(q.code, 3000),
  question: clip(q.question, 1000),
  points: strList(q.points, 8, 300),
});

// Câu hỏi offline gửi xuống client không kèm từ khóa chấm
const publicQuestion = (q, source) => ({
  id: q.id,
  source,
  topic: q.topic,
  kind: q.kind,
  origin: q.origin,
  title: q.title,
  scenario: q.scenario,
  code: q.code,
  question: q.question,
  // Câu AI không có từ khóa nên gửi kèm ý chính để client gửi lại khi chấm
  points: source === "ai" ? q.points : undefined,
  followUp: source === "ai" ? q.followUp : undefined,
});

app.get("/api/meta", (_req, res) => {
  res.json({
    aiEnabled,
    levels: LEVELS.map((l) => ({ ...l, bankCount: questionsForLevel(l.id) })),
    course: COURSE,
    interview: { items: INTERVIEW_INDEX, closingTips: CLOSING_TIPS },
    topics: TOPICS,
    market: MARKET,
    outline: OUTLINE,
  });
});

/* ---------- Học và thực hành ---------- */

const found = (res, value, what) => (value ? res.json(value) : res.status(404).json({ error: `Không tìm thấy ${what}` }));

app.get("/api/lesson/:id", (req, res) => found(res, lessonView(req.params.id), "bài học"));
app.get("/api/project/:id", (req, res) => found(res, projectView(req.params.id), "project"));
app.get("/api/qa/:id", (req, res) => found(res, qaView(req.params.id), "câu hỏi"));

app.get("/api/solution/:id/:part", (req, res) => found(res, solutionOf(req.params.id, Number(req.params.part)), "lời giải"));

// Câu trắc nghiệm ngắn dùng cho ôn lại, hỏi đáp, đầu vào và kiểm tra cuối chặng
app.post("/api/items", (req, res) => {
  const refs = strList(req.body?.refs, 40, 80);
  res.json(refs.map(publicItem).filter(Boolean));
});
app.post("/api/items/check", (req, res) => {
  const { ref, picks } = req.body ?? {};
  found(res, typeof ref === "string" ? gradeItem(ref, picks) : null, "câu hỏi");
});

const sample = (list, n) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
};
// Đề cuối chặng: 14 câu từ bài học, 6 câu từ phần hỏi đáp
app.get("/api/exam/:level", (req, res) => {
  if (!isLevel(req.params.level)) return res.status(400).json({ error: "level không hợp lệ" });
  const { recall, qa } = examRefs(req.params.level);
  res.json(sample([...sample(recall, 14), ...sample(qa, 6)], 20).map(publicItem));
});

const partOf = (body) => {
  const { id, part } = body ?? {};
  return typeof id === "string" && Number.isInteger(part) ? partsOf(id)?.[part] : null;
};

// Chấm một phần thực hành không chạy code C#
app.post("/api/check", async (req, res) => {
  const part = partOf(req.body);
  if (!part) return res.status(404).json({ error: "Không tìm thấy bài thực hành" });
  if (part.type === "csharp" || part.type === "service") return res.status(400).json({ error: "Dạng bài này chạy qua /api/labs" });
  if (part.type === "sql") return res.json(await gradeSql(part, clip(req.body.answer, 20_000)));
  const answer = part.type === "steps" ? (Array.isArray(req.body.answer) ? req.body.answer.slice(0, 40) : []) : clip(req.body.answer, 60_000);
  res.json(gradePart(req.body.id, req.body.part, answer));
});

app.get("/api/labs", async (req, res) => {
  if (!isLocal(req)) return res.json({ ready: false, remote: true, profiles: {}, reason: "Bạn đang mở NetForge từ máy khác. Lab C# chỉ chạy trên máy đang bật server." });
  const status = await labStatus();
  if (status.ready) warmUp();
  res.json(status);
});
app.post("/api/labs/setup", localOnly, async (_req, res) => res.json(await setupEf()));
app.post("/api/labs/run", localOnly, async (req, res) => {
  const part = partOf(req.body);
  if (part?.type === "service") return res.json(await checkService(part, req.body.port, clip(req.body.group, 40)));
  if (part?.type !== "csharp") return res.status(404).json({ error: "Không tìm thấy bài lab" });
  const code = typeof req.body.answer === "string" ? req.body.answer : "";
  res.json(await runLab({ profile: part.requires, unit: part.unit, files: { ...(part.given ? { "Given.cs": part.given } : {}), "Answer.cs": code, "Tests.cs": part.tests } }));
});

// Nhờ AI chấm bài viết theo rubric; chỉ có khi đã bật AI
app.post("/api/review-writing", async (req, res) => {
  const part = partOf(req.body);
  if (part?.type !== "write") return res.status(404).json({ error: "Không tìm thấy bài viết" });
  if (!aiEnabled) return res.status(409).json({ error: "Chưa bật AI trên server" });
  const answer = clip(req.body.answer, 16_000);
  if (!answer.trim()) return res.status(400).json({ error: "Chưa có nội dung" });
  try {
    const question = { title: part.title, scenario: part.brief.join("\n"), question: "Viết tài liệu theo yêu cầu trên.", points: part.rubric.map((r) => `${r.name}: ${r.levels.at(-1).text}`) };
    const level = isLevel(req.body.level) ? req.body.level : "lead";
    res.json(await evaluateAnswer({ level, question, answer, isFollowUp: true }));
  } catch (error) {
    console.error("review-writing:", error);
    res.status(502).json({ error: describeAiError(error) });
  }
});

/* ---------- Phỏng vấn thử ---------- */

// Toàn bộ bài của một cấp: đề, gợi ý đáp án, câu hỏi vặn và bài giảng.
// Từ khóa chấm điểm thì không gửi xuống trình duyệt.
app.get("/api/bank/:level", (req, res) => {
  const { level } = req.params;
  if (!isLevel(level)) return res.status(400).json({ error: "level không hợp lệ" });
  res.json(
    BANK.filter((q) => q.level === level || ((q.kind === "rapid" || q.kind === "real") && q.levels.includes(level))).map((q) => ({
      ...publicQuestion(q, "bank"),
      points: q.points.map((p) => p.text),
      followUp: q.followUp,
      lesson: q.lesson,
    })),
  );
});

app.post("/api/question", async (req, res) => {
  const { level, topic, mode, id } = req.body ?? {};

  // Luyện theo bộ có sẵn: client đã chọn sẵn câu
  if (mode === "bank") {
    // Bài của khóa học lấy được ở mọi chặng (phần "Kiến thức nền" dùng bài của chặng dưới);
    // câu riêng của buổi phỏng vấn chỉ dùng cho các chặng được khai báo. Điểm vẫn chấm theo chặng đang phỏng vấn.
    if (!isLevel(level)) return res.status(400).json({ error: "level không hợp lệ" });
    const q = BANK.find((x) => x.id === id && (x.level !== "interview" || x.levels.includes(level)));
    if (!q) return res.status(404).json({ error: "Không tìm thấy câu hỏi trong bộ" });
    return res.json(publicQuestion(q, "bank"));
  }

  if (!isLevel(level) || !isTopic(topic)) return res.status(400).json({ error: "level/topic không hợp lệ" });
  const asked = strList(req.body.asked, 10, 200);
  const askedIds = strList(req.body.askedIds, 50, 80);

  let warning;
  if (aiEnabled) {
    try {
      const q = await generateQuestion({ level, topic, asked });
      if (!isTopic(q.topic)) q.topic = topic;
      q.id = `ai-${Date.now()}`;
      return res.json(publicQuestion(q, "ai"));
    } catch (error) {
      console.error("generateQuestion:", error);
      warning = `${describeAiError(error)} — chuyển sang câu hỏi offline.`;
    }
  }

  const q = pickOfflineQuestion({ level, topic, askedIds });
  if (!q) return res.status(404).json({ error: "Đã hết câu hỏi offline cho cấp độ này", warning });
  res.json({ ...publicQuestion(q, "offline"), warning });
});

app.post("/api/evaluate", async (req, res) => {
  const { level, question, answer, isFollowUp = false } = req.body ?? {};
  if (!isLevel(level) || !question || typeof question !== "object" || typeof answer !== "string" || !answer.trim()) {
    return res.status(400).json({ error: "Thiếu dữ liệu chấm" });
  }
  const trimmed = answer.slice(0, 8000);
  const offlineQ = BANK.find((q) => q.id === question.id);

  if (aiEnabled) {
    try {
      const q = offlineQ ?? sanitizeQuestion(question);
      const result = await evaluateAnswer({ level, question: q, answer: trimmed, isFollowUp });
      result.score = Math.min(10, Math.max(0, Math.round(result.score)));
      return res.json({ ...result, source: "ai" });
    } catch (error) {
      console.error("evaluateAnswer:", error);
      if (!offlineQ) return res.status(502).json({ error: describeAiError(error) });
    }
  }

  // Không có AI: đưa đáp án để người học tự đối chiếu, không cho điểm
  if (isFollowUp || !offlineQ) {
    const id = clip(question.followOf, 80);
    const answerText = lessonView(id)?.followUpAnswer ?? qaView(id)?.followUpAnswer ?? "";
    return res.json({ score: null, verdict: "self", summary: "", strengths: [], gaps: [], points: strList(question.points, 8, 300).map((text) => ({ text, mentioned: false })), modelAnswer: answerText, followUp: "", aiSuspicion: null, source: "offline" });
  }
  res.json({ ...gradeOffline(offlineQ, trimmed), source: "offline" });
});

app.use("/api", (_req, res) => res.status(404).json({ error: "Không có API này" }));
// Express mặc định trả stack trace dạng HTML; client chỉ cần một câu dễ hiểu
app.use((err, _req, res, _next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status === 413 ? "Nội dung gửi lên quá dài." : status < 500 ? "Yêu cầu không hợp lệ." : "Server gặp lỗi. Xem cửa sổ đang chạy server để biết chi tiết." });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`NetForge chạy tại http://localhost:${port}  (AI: ${aiEnabled ? "bật" : "tắt"})`);
});
