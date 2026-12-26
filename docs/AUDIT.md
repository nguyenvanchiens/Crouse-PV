# Audit lộ trình NetForge (bản trước khi sửa)

Ngày audit: 2026-12-26. Bản gốc được lưu ở `.backup/ban-goc-2026-12-26.zip`.

Cách làm: đọc hết 100 bài lõi, 62 câu hỏi nhanh, 35 câu hỏi thật và 19 câu của buổi phỏng vấn; đóng vai người học trên desktop và mobile; chạy script chấm thử 216 câu; viết code C# chạy trên .NET 10 để kiểm những chỗ nghi sai.

## 1. Người học, đầu vào và lời hứa

- **Người học:** lập trình viên .NET ở Việt Nam đang chuẩn bị phỏng vấn, từ thực tập tới Tech Lead.
- **Đầu vào thật sự cần có:** không ghi ở đâu cả. Bài đầu tiên của chặng Fresher đã dùng struct, `List<T>`, property và heap/stack. Người chưa viết được một console app C# sẽ không theo nổi.
- **Lời hứa:** "Không hỏi định nghĩa", học qua tình huống thật, đủ sức qua phỏng vấn ở từng cấp, kết thúc bằng phán quyết "Strong hire".

## 2. "Master" nghĩa là gì

Năm việc, mỗi việc kiểm chứng được và phải tự làm, không có hướng dẫn từng bước:

| Mã | Người học phải tự làm được | Cách kiểm chứng |
|---|---|---|
| M1 | Nhận một service .NET lạ đang lỗi hoặc chậm, tìm nguyên nhân từ bằng chứng, sửa, và chứng minh đã hết | Test đỏ thành xanh, số đo trước và sau |
| M2 | Viết luồng đặt hàng và thanh toán vẫn đúng khi có request đồng thời, crash và retry | Bài test đồng thời: không bán vượt tồn, không trừ tiền hai lần, không mất event |
| M3 | Biến một yêu cầu mơ hồ thành thiết kế có ước lượng, phương án thay thế, điểm hỏng và ADR, rồi bảo vệ được nó | Phép tính đúng, chọn phương án có lý do, rubric |
| M4 | Đưa service lên production và vận hành: container, tắt êm, health check, migration không downtime, SLO, rate limit, secret | Kiểm tra cấu hình và hành vi khi chạy |
| M5 | Review code của người khác hoặc của AI, xếp hạng lỗi có bằng chứng, dẫn dắt quyết định khi có sự cố hoặc nợ kỹ thuật | Tìm đủ lỗi nặng, ít báo nhầm, chọn đúng thứ tự xử lý |

## 3. Kết luận thẳng

Bản hiện tại tạo ra người **đã đọc và nhận ra được** vấn đề. Nó không dạy làm và không chứng minh được là làm được.

- Tình huống và bài giảng khá sâu: có cơ chế, có lỗi hay gặp. Phần này đáng giữ.
- 0 trên 100 bài yêu cầu viết hoặc chạy code. 0 bài giảng cho xem code sau khi sửa.
- Hoàn thành bài không có nghĩa gì: trả lời 0 điểm vẫn được tính là "đã học".
- Điểm số không đáng tin. Nhồi từ khóa được từ 8 điểm trở lên ở 197/216 câu (91%). Phủ định hết các ý đúng cũng được 91%. Trả lời sai hoàn toàn bài `f-struct-copy` được 10/10; trả lời đúng bài `m-p99` bằng lời của mình được 0/10.
- Vì vậy "Strong hire" ở cuối là phán quyết không có căn cứ khi không bật AI.

Mức đạt được theo tiêu chí ở mục 2: M1, M3, M5 được **dạy một phần** và chưa được kiểm tra. M2, M4 được **nhắc tới** và chưa được luyện.

## 4. Vấn đề xếp theo ảnh hưởng tới kết quả học

1. **Không có thực hành.** Không lab, không test, không mini project, không project tổng hợp.
2. **Cách chấm và cách tính hoàn thành sai.** Từ khóa thay cho hiểu biết; 0 điểm vẫn xong bài.
3. **97 câu dùng chung không có lời giảng.** Đó là 62 câu hỏi nhanh và 35 câu hỏi thật. Trang chủ ghi 279 bài, thực tế chỉ có 197 bài khác nhau.
4. **Điểm vào sai.** Nút "Bắt đầu học" mở câu `r-abstract-interface`, một câu hỏi định nghĩa, trái với lời hứa và nằm trước mọi bài nền tảng.
5. **Có chỗ dạy sai hoặc lỗi thời** (mục 5).
6. **Không ôn lại, không chỉ ra điểm yếu, không biết bước tiếp theo.** Câu hỏi thêm của mỗi bài không có đáp án khi tắt AI.
7. **UX.** Đang gõ mà tải lại trang là mất bài; bài học không có URL riêng; trang chặng là một danh sách phẳng dài khoảng 4.500 px trên desktop và 6.400 px trên mobile.
8. **UI.** 48/100 bài giảng hiện dấu backtick thô, 76/100 bài là một khối chữ liền, tiêu đề siết khoảng cách tới mức dấu tiếng Việt chạm nhau, trang chủ dành quá nhiều chỗ cho số liệu thị trường.

## 5. Chỗ sai hoặc lỗi thời, đã kiểm chứng

| Bài | Bản cũ nói | Thực tế | Cách kiểm |
|---|---|---|---|
| `f-multiple-enum` | `Count()` trên biến `IEnumerable<User>` được dịch thành `SELECT COUNT`, `Any()` thành `EXISTS` | Biến khai báo là `IEnumerable` nên cả hai chạy lại nguyên câu `SELECT` và đếm trong RAM. Chỉ biến `IQueryable` mới ra `COUNT` và `EXISTS` | Chạy EF Core 10, xem SQL |
| `m-dictionary-cpu` | Ghi đồng thời vào `Dictionary` làm CPU kẹt 100% vì vòng lặp vô hạn | Trên .NET 10 ném `IndexOutOfRangeException` hoặc `InvalidOperationException`, 0 thread bị treo sau 40 lượt × 8 thread. Kẹt CPU là chuyện của .NET Framework | Chạy thử |
| `s-pagination` | Cú pháp `(a, b) > (x, y)` chỉ có trên PostgreSQL | SQLite và MySQL cũng có; SQL Server thì không | Chạy SQLite, tài liệu |
| `s-resilience` | Giới thiệu `AddStandardResilienceHandler` mà không cảnh báo | Mặc định gọi lại **cả POST**: đo được 4 lần gọi. Phải thêm `DisableForUnsafeHttpMethods()` | Chạy thử |
| `l-pii-encryption`, `m-soft-delete` | Căn cứ Nghị định 13/2023 | Từ 2026-01-01 là Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP | Trang pháp luật |
| `r-dora` | 4 chỉ số DORA | DORA hiện dùng 5, thêm deployment rework rate | dora.dev |
| `r-reverse-proxy` | `KnownNetworks` | .NET 10 đánh dấu obsolete, thay bằng `KnownIPNetworks` | Reflection trên .NET 10 |
| Toàn khóa | Chuẩn .NET 8/9 | Cả hai hết hỗ trợ ngày 2026-11-10. .NET 10 LTS được hỗ trợ tới 11/2028; .NET 11 (STS) ra ngày 2026-11-10 | Trang chính sách của Microsoft |

Thiếu so với hiện tại: `AddValidation()` cho Minimal API (.NET 10), named query filter (EF Core 10), tên metric mới từ .NET 9 (`dotnet.gc.pause.time`, `dotnet.thread_pool.queue.length`), image .NET 10 mặc định chạy Ubuntu 24.04, `PasswordHasher` mặc định 100.000 vòng trong khi OWASP khuyên cao hơn, Azure Functions in-process và SQL Server 2016 đã hết hỗ trợ.

## 6. Đóng vai người học qua 25 module

Cột "Chứng minh" giống nhau ở mọi module: **không có gì**, vì bài tập duy nhất là gõ câu trả lời rồi chấm bằng từ khóa. Cột cuối ghi phần thiếu nặng nhất.

| Module | Học xong nói được | Vẫn chưa làm được | Thiếu nền hoặc điểm yếu |
|---|---|---|---|
| Fresher · C# | Vì sao struct bị sao chép, vì sao `throw ex` làm mất stack trace | Tự sửa một class có lỗi `GetHashCode` và chứng minh bằng test | Không giải thích heap/stack trước khi dùng |
| Fresher · LINQ | IEnumerable khác IQueryable | Viết truy vấn chỉ chạy đúng một câu SQL | `f-multiple-enum` dạy sai |
| Fresher · Async | Vì sao `async void` làm sập process | Viết code có giới hạn số lời gọi đồng thời và hủy được | Bốn bài đều giả định đã biết `Task` là gì |
| Fresher · ASP.NET | Captive dependency là gì | Tự đăng ký DI đúng vòng đời trong một app chạy được | Không nói `ValidateScopes` chỉ bật ở Development |
| Fresher · SQL | Vì sao `NOT IN` gặp NULL ra rỗng | Viết và chạy một câu SQL | Không có chỗ chạy SQL; thiếu nền về transaction, dùng tới ở Middle |
| Junior · ASP.NET | Thứ tự middleware | Viết middleware đúng và kiểm chứng bằng request thật | Thiếu validation của .NET 10 |
| Junior · EF Core | N+1, tracking | Hạ 51 query xuống 1 và chứng minh | Không xem log SQL lần nào |
| Junior · Async | Thread pool starvation | Đo thông lượng trước và sau khi bỏ `.Result` | Nói về đo đạc mà không đo |
| Junior · Bảo mật | Overposting, băm mật khẩu | Viết đoạn nâng cấp hash cũ khi đăng nhập | Không nêu số vòng băm khuyến nghị |
| Junior · Testing | Vì sao test lúc xanh lúc đỏ | **Viết một unit test.** Cả module testing không có bài nào viết test | Nặng nhất trong chặng Junior |
| Middle · Hiệu năng | Các bước điều tra p99 | Đọc số liệu thật rồi kết luận | Tên counter cũ |
| Middle · EF Core | Transaction, cạn connection pool | Viết import 500.000 dòng không phình RAM | Căn cứ pháp lý cũ |
| Middle · Concurrency | Race condition khi trừ kho | Viết trừ kho đúng dưới tải đồng thời | `m-dictionary-cpu` lỗi thời |
| Middle · API | Idempotency key | Cài đặt idempotency và kiểm bằng hai request trùng nhau | Kỹ năng lõi của M2 mà không luyện |
| Middle · DevOps | Multi-stage build, tắt êm | Viết Dockerfile đạt yêu cầu | Trọng tâm vẫn là .NET 8 |
| Senior · Phân tán | Outbox, saga | Viết outbox và consumer chịu được trùng lặp | Thiếu cảnh báo retry POST |
| Senior · Hiệu năng | `Span`, `ValueTask`, GC trong container | Tối ưu và chứng minh bằng số byte cấp phát | "Đo trước" nhưng không có chỗ để đo |
| Senior · EF Core | Keyset, deadlock, plan cache | Viết keyset và đọc query plan | Sai về row value |
| Senior · Bảo mật | Multi-tenant, OAuth theo loại client | Chặn được rò dữ liệu chéo tenant | Thiếu named filter |
| Senior · Cloud | Cold start, scale theo hàng đợi | Tính số worker cần có | Chi phí, sức chứa đều không phải tính |
| Lead · Kiến trúc | Khi nào không nên làm microservices | Nộp một thiết kế có số liệu | Không có sản phẩm nào phải nộp |
| Lead · Lãnh đạo | Xử lý 60 phút đầu của sự cố | Ra quyết định khi thông tin thiếu | Đúng hướng, dễ trả lời sáo |
| Lead · Cloud | RTO, RPO, rời data center | Tính RPO, sức chứa DB khi scale | Bốn bài đều cần con số mà không tính |
| Lead · Observability | Cardinality, alert fatigue | Tính error budget, đặt burn-rate alert | Không có phép tính SLO nào |
| Lead · Bảo mật | SSRF, chuỗi cung ứng | Viết bộ lọc chặn SSRF và thử bị lách | Căn cứ pháp lý cũ |
