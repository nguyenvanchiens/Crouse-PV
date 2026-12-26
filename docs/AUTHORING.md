# Hướng dẫn soạn bài NetForge

File mẫu phải đọc trước: `data/learn/fresher-csharp.js`. Mọi module theo đúng cấu trúc và độ kỹ của file đó.

## Mục tiêu

Người học xong bài phải **làm được**, và app phải kiểm được điều đó. Bài đọc hay mà bài tập hời hợt là chưa đạt. Năm việc của "master" nằm ở `data/master.js` (M1–M5); mỗi bài gắn mã nó thật sự dạy và kiểm tra.

## Một module gồm gì

File `data/learn/<level>-<topic>.js`, `export default { level, topic, goal, before, primer, lessons, project }`.

- `goal`: học xong làm được việc gì. Động từ cụ thể, không viết "hiểu về".
- `before`: ít nhất 2 kiến thức nền mà module giả định đã có, ghi rõ học ở module nào.
- `primer`: `{ title, sections, more?: { t, u } }`. Bù đúng lỗ hổng nền của module.
- `lessons`: key là id bài có sẵn trong `data/bank.js` hoặc `data/extra/<level>.js`. **Thứ tự key là thứ tự học**: dễ trước khó sau.
- `project`: mini project, từ 2 phần trở lên, tổng hợp kiến thức cả module, ít gợi ý hơn bài lẻ.

Tình huống, code đề, câu hỏi, câu hỏi thêm của bài đã có sẵn trong dữ liệu gốc và vẫn hiển thị. Đừng chép lại. Đọc chúng cùng bài giảng cũ (`lesson`) bằng lệnh:

    node scripts/show-lessons.mjs junior-efcore

Giữ mọi ý đúng của bài giảng cũ, chia lại cho dễ đọc. Chỗ nào sai thì sửa.

### Một bài

| Trường | Nội dung |
|---|---|
| `can` | Một câu: học xong tự làm được gì |
| `master` | Mảng mã, ví dụ `["M1"]` |
| `minutes` | Tổng thời gian đọc và làm |
| `sections` | `[{ h, p: [..], code?, lang?, table?: { head, rows }, list?: [..], after?: [..] }]`. Cơ chế, khi nào chọn gì, bẫy thật |
| `fix` | `{ title, code, lang?, why: [..] }`. Code trước và sau, hoặc bản đúng |
| `mistakes` | `[{ wrong, right }]` |
| `followUp` | Đáp án đầy đủ cho câu hỏi thêm có sẵn của bài |
| `sources` | Tùy chọn `[{ t, u }]`, chỉ ghi link đã mở ra đọc |
| `practice` | Mảng phần thực hành, thường 1 phần |
| `recall` | Ít nhất 2 câu trắc nghiệm ôn lại, hỏi từ góc khác với bài giảng |

Chữ trong `p`, `list`, bảng, `why`… dùng được `` `code` `` và `**đậm**`. `brief` là mảng dòng; dòng bắt đầu bằng `- ` hiện thành gạch đầu dòng.

## Các dạng thực hành

Bài tập phải là **tình huống khác** với code trong bài giảng, để người học phải áp dụng chứ không chép.

### `csharp`: viết code thật, chấm bằng test

    { type: "csharp", title, minutes, brief, requires?: "web" | "ef", unit?: true,
      given?, starter, tests, solution, hints, debrief }

- `given`: code cho sẵn, chỉ đọc (interface, entity, DbContext, dịch vụ giả lập).
- `starter`: phải biên dịch được và phải trượt. `solution`: phải đạt hết.
- `tests`: top-level statements dùng `Lab.Check(tên, vì_sao, () => {…}, timeoutMs?)`, nhận cả lambda `async`. Dòng lệnh cuối là `Lab.Done();`, kiểu phụ khai báo sau đó.
- `vì_sao` hiện ra khi trượt. Viết như một người hướng dẫn: nguyên nhân thường gặp và hướng nghĩ, không đọc đáp án.
- Có sẵn: `Expect.Equal/True/False/Sequence/Contains/AtMost/AtLeast/Throws<T>/ThrowsAsync<T>/Fail` (tham số cuối là mô tả), `Measure.Allocated/Time/TimeAsync`, `Gauge` (đếm số việc đồng thời: `using (gauge.Enter())`, `Peak`, `Total`). Xem `src/labkit/`.
- `requires: "web"`: có ASP.NET Core. `await using var web = await LabWeb.StartAsync(builder => …, app => …)`, rồi `web.GetAsync/PostAsync/SendAsync` trả về `Status`, `Body`, `Header(..)`, `Json()`; log nằm ở `web.Logs.Entries` (có `State`, `Scope`, `Exception`). Source generator không chạy trong lab: không dùng `AddValidation()`, `[GeneratedRegex]`, `[LoggerMessage]`, chỉ giới thiệu trong bài giảng.
- `requires: "ef"`: thêm EF Core 10 và SQLite. `LabDb<Db>.Memory(o => new Db(o)).Seed(d => …)`; `db.New()` tạo context; `db.Sql.Count`, `db.Sql.Commands` để đếm và soi SQL; `LabDb<Db>.Concurrent(...)` cho bài đồng thời (mỗi context một connection).
- `unit: true`: có `[Fact]`, `[Theory]`, `[InlineData]`, `Assert.*` cùng cú pháp xUnit và `MiniUnit.Run(typeof(LopTest), doiTuongCanKiem)`. Dùng để chấm **test do người học viết**: chạy test của họ với bản đúng (phải xanh) rồi với từng bản cài lỗi (phải có test đỏ).
- Không có gói NuGet nào khác. Global usings giống project mới của .NET.

Test phải ổn định trên máy chậm. Đếm (số lần gọi, `Gauge.Peak`, số câu SQL, byte cấp phát) thay cho bấm giờ. Buộc phải đo thời gian thì chừa biên ít nhất 5 lần. Test đồng thời dùng `Barrier` hoặc `TaskCompletionSource` để ép đúng thứ tự, không dựa vào may rủi. Test phải bắt được lời giải nửa vời hay gặp nhất, không chỉ bắt code đề bài.

### `sql`: chạy thật trên SQLite

    { type: "sql", title, minutes, brief, schema, datasets: [{ name, sql, why }], starter, solution,
      ordered?: true, probe?, plans?: [{ name, why, must?: ["USING INDEX x"], mustNot?: ["SCAN orders"], query? }], hints, debrief }

Kết quả của người học được so với `solution` trên từng bộ dữ liệu, nên phải có bộ chứa bẫy (NULL, trùng, rỗng). `probe` là câu SELECT đọc lại sau khi người học chạy UPDATE/INSERT/CREATE INDEX. Khác biệt so với SQL Server thì nói trong bài giảng.

### `steps`: đọc bằng chứng, tính, quyết định, review

    { type: "steps", title, minutes, brief, code?: { lang, text }, evidence?: [{ id, title, body, key? }], budget?, steps, debrief }

- `{ kind: "one" | "many", q, options: [{ t, ok?, why }], why? }`
- `{ kind: "number", q, unit, answer, tolerance, why, traps: [{ value, tolerance?, why }] }`: `why` ghi đủ phép tính, `traps` là các kết quả sai hay gặp kèm lý do.
- `{ kind: "order", q, items: [{ t, why }], why }`: ghi `items` theo thứ tự đúng; `why` của mỗi bước nói vì sao nó không thể đứng chỗ khác.
- `{ kind: "lines", q, lines: [{ at, label, why }], decoys: [{ at, why }], maxWrong }`: `at` là đoạn chữ chỉ có ở đúng một dòng của `code.text` (hoặc mảng nhiều đoạn).
- `evidence` là log, số đo, cấu hình mà người học bấm mở; `budget` giới hạn số lần mở; `key: true` cho bằng chứng quyết định. Dữ liệu phải khớp nhau và đủ để suy ra đáp án. Có cả bằng chứng gây nhiễu.

App tự trộn thứ tự phương án. Các phương án sai phải là lựa chọn mà người thật hay chọn, độ dài tương đương đáp án đúng.

### `text`: viết Dockerfile, YAML, cấu hình

    { type: "text", title, minutes, brief, lang, starter, rules: [{ name, why, test: (src) => true | "còn thiếu gì" }], solution, hints, debrief }

### `write`: bài viết (ADR, postmortem, kế hoạch)

    { type: "write", title, minutes, brief, template, rules, rubric: [{ name, levels: [{ score, text }] }], model, debrief }

App chỉ kiểm được cấu trúc bằng `rules`; phần chất lượng do người học tự chấm theo `rubric`. Vì vậy bài có `write` luôn phải đi kèm một phần `steps` hoặc `csharp` chấm khách quan.

## Số gợi ý giảm dần

Fresher 2–3, Junior 2, Middle 1–2, Senior 1, Lead 0–1. Chặng cao thì đề cũng mơ hồ hơn, giống ngoài đời.

## Giọng văn

- Tiếng Việt tự nhiên, câu ngắn, nói thẳng. Thuật ngữ quen thuộc giữ tiếng Anh.
- Không dùng dấu gạch dài, không khen người học, không câu mở bài cho có, không "không chỉ… mà còn".
- Đoạn văn dưới khoảng 90 từ. Mỗi khái niệm có một ví dụ thật và một lỗi hay gặp.
- Nói rõ phiên bản khi hành vi phụ thuộc phiên bản.

## Kiểm chứng

- Hành vi C#/ASP.NET Core/EF Core chưa chắc thì chạy thử: `node scripts/try-cs.mjs file.cs [console|web|ef]`.
- Số liệu, chính sách, giá, luật thì tìm nguồn. Không xác minh được thì viết rõ là chưa xác minh, hoặc bỏ.
- Số liệu trong bài mô phỏng là dữ liệu dựng, không gán cho công ty có thật.

### Đã kiểm chứng ngày 2026-12-26, dùng thẳng

- .NET 8 và 9 hết hỗ trợ ngày 2026-11-10. Chuẩn của khóa học là **.NET 10 LTS** (tới 11/2028). .NET 11 (STS, 2 năm) ra ngày 2026-11-10, C# 15.
- `IEnumerable<T> q = db.Users.Where(..)`: `q.Count()` và `q.Any()` chạy nguyên câu SELECT rồi đếm trong RAM. Chỉ `IQueryable` mới ra `COUNT(*)` và `EXISTS`.
- `Dictionary` ghi đồng thời trên .NET 8 và 10: ném `IndexOutOfRangeException`, `InvalidOperationException` ("Operations that change non-concurrent collections must have exclusive access") hoặc `ArgumentException`, và mất dữ liệu. CPU kẹt 100% là hành vi của .NET Framework.
- `Task.WhenAll` khi nhiều task lỗi (đo trên .NET 10): với `Task` không generic, `await` ném lỗi xảy ra **sớm nhất theo thời gian**; với `Task<T>`, `await` ném lỗi theo **thứ tự tham số**. `task.Exception.InnerExceptions` có đủ cả hai. Đừng viết code dựa vào thứ tự.
- `WebApplication` tự thêm middleware authentication/authorization khi đã đăng ký service. Tự gọi `UseAuthorization()` trước `UseAuthentication()` thì vẫn 401.
- Captive dependency: Development bật kiểm tra scope nên lỗi khi khởi động; Production chạy bình thường và sai âm thầm.
- `AllowAnyOrigin()` cùng `AllowCredentials()` ném exception.
- Minimal API không tự kiểm tra DataAnnotations. .NET 10 có `AddValidation()`, kiểu phải `public`.
- `AddStandardResilienceHandler()` mặc định gọi lại cả POST (đo được 4 lần gọi). Tắt bằng `o.Retry.DisableForUnsafeHttpMethods()`.
- `ForwardedHeadersOptions.KnownNetworks` đã obsolete ở .NET 10, dùng `KnownIPNetworks`.
- EF Core 10: `HasQueryFilter("tên", …)` đặt được nhiều filter có tên, `IgnoreQueryFilters(["tên"])` chỉ bỏ một. Trước đó gọi `HasQueryFilter` lần hai ghi đè lần đầu, và `IgnoreQueryFilters()` bỏ luôn filter tenant.
- EF Core 10 dịch `ids.Contains(x)` thành nhiều tham số `IN (@p1, @p2, …)`; EF Core 8 và 9 gửi một mảng JSON.
- Metric của runtime từ .NET 9 (meter `System.Runtime`): `dotnet.gc.pause.time`, `dotnet.gc.collections`, `dotnet.gc.heap.total_allocated`, `dotnet.thread_pool.queue.length`, `dotnet.thread_pool.thread.count`, `dotnet.monitor.lock_contentions`, `dotnet.process.memory.working_set`.
- `PasswordHasher` mặc định PBKDF2-HMAC-SHA512, 100.000 vòng. OWASP ưu tiên Argon2id (19 MiB, t=2, p=1). Constructor của `Rfc2898DeriveBytes` đã obsolete (SYSLIB0060), dùng `Rfc2898DeriveBytes.Pbkdf2`.
- Image .NET từ bản 8 có sẵn user `app` nhưng **mặc định vẫn chạy root**; phải ghi `USER $APP_UID`. Chỉ image chiseled mặc định non-root.
- Row value `(a, b) > (x, y)` có ở PostgreSQL, MySQL, SQLite; SQL Server không có.
- Image .NET 10 mặc định chạy Ubuntu 24.04 (không còn Debian); từ .NET 8 cổng 8080 và có sẵn user `app`.
- `System.Threading.Lock` từ C# 13; vẫn không `await` được bên trong.
- HybridCache là gói NuGet GA từ 3/2025.
- Azure Functions in-process hết hỗ trợ ngày 2026-11-10, dùng isolated worker. Lambda SnapStart hỗ trợ .NET 8 trở lên. SQL Server 2016 hết hỗ trợ ngày 2026-07-14.
- DORA hiện có 5 chỉ số: change lead time, deployment frequency, failed deployment recovery time, change fail rate, deployment rework rate.
- Dữ liệu cá nhân: Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP, hiệu lực 2026-01-01, thay cho Nghị định 13/2023.
- MassTransit v9 bán thương mại (v8 mã mở, hỗ trợ hết 2026); MediatR và AutoMapper cấp phép kép từ 7/2025. .NET Upgrade Assistant đã ngừng phát triển.

## Trước khi coi là xong

    node scripts/check-content.mjs <id module>     # cấu trúc, phải "hợp lệ"
    node scripts/verify-labs.mjs <id module>       # đề bài trượt, lời giải đạt

Rồi tự đọc lại một lượt với vai người học: đề có đủ thông tin để làm không, đáp án có suy ra được không, có câu nào đọc lên thấy sáo không.
