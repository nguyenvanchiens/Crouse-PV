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

## Ghi chú bàn giao từng phần

- `lead-cloud`, `lead-leadership`, `senior-distributed`, `senior-security`: chưa có file lúc ghi chú này được viết.
- `fresher-async` (`f-lock-await`, `p-fresher-async`) và `fresher-aspnet` (4 bài C#): cần chạy lại `verify-labs`.
- `lead-security`: viết đủ, 3 bài C# chưa chạy `verify-labs`.
- `senior-cloud`, `lead-architecture`, `lead-observability`: lab đã đạt, chưa đọc lại với vai người học.
- Hỏi đáp (`qa-rapid`, `qa-real`): đủ 97 câu, một số câu về SQL Server, Kafka, Redis, Kubernetes chưa chạy thử.
- Cần sửa trong `data/real.js`: `real-release-dll` (strong name đòi đúng version chỉ đúng với .NET Framework) và `real-version-conflict` (bản thấp hơn trên .NET 9 ra `FileNotFoundException`).
- `public/app.js` là bản cũ, không còn trang nào dùng.
- `middle-efcore`: 5 bài đạt `verify-labs`, mới một lượt sạch.
- `middle-concurrency`, `junior-testing`: viết đủ nhưng chưa chạy `verify-labs`.
- `middle-performance`: đạt `verify-labs`, mới một lượt sạch.
- Cần sửa dữ liệu gốc `m-regex-redos`: "40 ký tự mất hàng chục giây" là sai, đo được 26 ký tự đã mất khoảng 13 giây.
- `middle-api`: 5 bài C# đạt qua 4 lượt. `middle-devops`: `m-shutdown` đạt 1 lượt; Dockerfile, manifest và script T-SQL chưa chạy thật, rule chấm chưa thử với nhiều cách viết đúng khác.
- `fresher-sql`, `junior-aspnet`, `junior-efcore`: mọi lab đạt `verify-labs` theo từng bài; chưa đọc lại với vai người học.
- Cần xem lại dữ liệu gốc: `j-middleware-order` (preflight chỉ bị chặn khi endpoint có `RequireCors`/`[EnableCors]` hoặc có `FallbackPolicy`), `j-httpclient` (từ .NET 9, typed client trong Singleton không còn kẹt DNS nếu dùng handler mặc định), `j-whenall-exceptions` (thứ tự lỗi khác nhau giữa `Task` và `Task<T>`).
