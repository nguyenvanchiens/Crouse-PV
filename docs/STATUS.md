# Trạng thái ngày 2026-12-26

## Đủ nội dung

25 module, 100 bài, 25 mini project, 97 câu hỏi đáp, bài đầu vào, 5 bài kiểm tra cuối chặng và project tổng hợp. Không còn module thiếu.

## Đã kiểm tra bằng máy

| Kiểm gì | Lệnh | Kết quả |
|---|---|---|
| Cấu trúc nội dung, độ dài đáp án, từ sáo, bài dạy và bài kiểm tra cho từng tiêu chí master | `node scripts/check-content.mjs`, `test/content.test.js` | Đạt |
| Bộ chấm và server, kể cả chặn truy cập từ xa | `test/graders.test.js`, `test/server.test.js` | Đạt |
| Bài C# và SQL: đề phải trượt, lời giải phải đạt | `node scripts/verify-labs.mjs` | Đạt. Lượt cuối có 2 bài trượt: `j-dbcontext-parallel` do test có race (đã sửa), `p-middle-efcore` do máy hết RAM (đã nới hạn chờ). Cả hai chạy lại đều đạt |
| Project tổng hợp: service mẫu đạt mọi tiêu chí, kể cả sau khi bị tắt đột ngột | `node scripts/verify-capstone.mjs reference crash` | Đạt |
| Project tổng hợp: 10 bản cố ý sai bị bắt đúng tiêu chí | `node scripts/verify-capstone.mjs <tên bản>` | Đạt, sau khi sửa bước tắt đột ngột từng để lọt bản `gui-mot-lan` |
| Mọi trang ở 1360 và 390 px, theme sáng và tối: lỗi console, tràn ngang, tương phản | Trình duyệt | Không có lỗi |
| Làm bài thật trên giao diện: SQL, từng bước, chọn dòng lỗi, cấu hình, bài viết, C#; ôn tập, đầu vào, thi, hỏi đáp, phỏng vấn, sao lưu | Trình duyệt | Đạt |

Máy thiếu RAM thì bài C# có thể chạy quá giờ. Chạy lại riêng bài đó trước khi kết luận là lỗi.

## Chưa kiểm được

- Dockerfile, manifest Kubernetes, Bicep, script T-SQL, cấu hình Prometheus và OpenTelemetry: đối chiếu với tài liệu, chưa chạy trên hạ tầng thật.
- Bài dạng cấu hình chấm bằng luật trên văn bản. Một cách viết đúng nhưng lạ có thể bị báo trượt.
- Bài viết (ADR, postmortem, kế hoạch): app chỉ kiểm cấu trúc, phần chất lượng là người học tự chấm theo rubric.
- Các phần dùng AI (chấm câu trả lời, phỏng vấn) chưa thử với khóa API thật.
- Chưa có người học thật đi hết khóa. Thời lượng ghi ở mỗi bài là ước lượng của người soạn.

## Ghi chú

- Số liệu trong tình huống là số dựng, có ghi rõ trong bài. Dữ kiện về phiên bản và hạn hỗ trợ đúng tới tháng 12/2026.
- Muốn thêm hoặc sửa bài: đọc `docs/AUTHORING.md`.
