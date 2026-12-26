// Bộ kiểm cấu trúc cho bài viết (dạng "write"). Dòng bắt đầu bằng ">" là gợi ý của mẫu, không tính là nội dung.
const written = (src) => src.normalize("NFC").split("\n").filter((l) => !l.trim().startsWith(">")).join("\n");
const words = (s) => (s.match(/[\p{L}\p{N}]+/gu) ?? []).length;
const numbers = (s) => (s.match(/\d+(?:[.,]\d+)*/g) ?? []).length;

function section(src, name) {
  const lines = written(src).split("\n");
  const from = lines.findIndex((l) => /^##\s/.test(l) && l.toLowerCase().includes(name));
  if (from < 0) return "";
  const rest = lines.slice(from + 1), to = rest.findIndex((l) => /^##\s/.test(l));
  return (to < 0 ? rest : rest.slice(0, to)).join("\n");
}
const items = (s, min = 8) => s.split("\n").filter((l) => /^\s*(?:[-*]|\d+[.)]|\|)\s*\S/.test(l) && words(l) >= min);

export const needSections = (names, min) => (src) => {
  const bad = names.filter((n) => words(section(src, n)) < min);
  return bad.length ? `Chưa đủ nội dung ở mục: ${bad.join(", ")} (mỗi mục từ ${min} từ).` : true;
};
export const needNumbers = (name, min) => (src) => {
  const n = numbers(section(src, name));
  return n >= min || `Mục “${name}” mới có ${n} con số, cần ít nhất ${min}.`;
};
export const needItems = (name, min) => (src) => {
  const n = items(section(src, name)).length;
  return n >= min || `Mục “${name}” mới có ${n} dòng đủ dài, cần ít nhất ${min}.`;
};
/** Mỗi dòng việc phải có ngày hoặc thời hạn. */
export const needDates = (name, min) => (src) => {
  const n = items(section(src, name)).filter((l) => /\d{1,2}[/-]\d{1,2}|\btuần\s+\d+|\btháng\s+\d+|\d+\s+(?:ngày|giờ|tuần|phút)/i.test(l)).length;
  return n >= min || `Mục “${name}” mới có ${n} dòng ghi thời hạn, cần ít nhất ${min}.`;
};
export const atMostWords = (max) => (src) => {
  const n = words(written(src));
  return n <= max || `Bài dài ${n} từ, cắt còn dưới ${max}.`;
};
