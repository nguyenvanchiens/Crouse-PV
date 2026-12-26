# Trạng thái ngày 2026-12-26

## Đã xong và đã kiểm tra

- Audit bản cũ (`docs/AUDIT.md`), sửa các chỗ sai và lỗi thời trong dữ liệu gốc.
- Bộ chấm: 18/18 test trong `test/graders.test.js` đạt.
- Module `fresher-csharp`: 6 lab, đề trượt và lời giải đạt.
- Giao diện mới: đã chạy thử trên trình duyệt trang chủ, lộ trình, module, và trọn một bài học (trượt, sửa, đạt, lên lịch ôn).

## Đã viết, chưa kiểm tra hết

- Các module khác trong `data/learn/`: soạn song song, chưa được duyệt lại nội dung và chưa chạy lại toàn bộ lab.
- Project tổng hợp: bản mẫu biên dịch được, chưa chạy bộ nghiệm thu với bản mẫu.
- `test/content.test.js` và `test/server.test.js`: chưa chạy lần nào.
- Các trang ôn tập, đầu vào, kiểm tra chặng, hỏi đáp, phỏng vấn, tiến độ: chưa chạy thử trên trình duyệt.

## Việc tiếp theo

1. `node scripts/check-content.mjs` để biết module nào còn thiếu hoặc lỗi, rồi soạn nốt theo `docs/AUTHORING.md`.
2. `node scripts/verify-labs.mjs <module>` cho từng module.
3. Chạy `reference/capstone` ở cổng 5080, bấm kiểm tra trong app, sửa tới khi đạt hết.
4. `npm test`, rồi đi thử mọi trang trên desktop và mobile.
