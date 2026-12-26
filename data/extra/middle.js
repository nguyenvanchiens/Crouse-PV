// Nội dung bổ sung cấp middle: 10 bài mới và bài giảng cho 10 bài cũ.

export const EXTRA = [
  // ───────────── CONCURRENCY ─────────────
  {
    id: "m-dictionary-cpu",
    level: "middle",
    topic: "concurrency",
    title: "Cache dùng chung hỏng lúc tải cao",
    scenario:
      "Sau đợt tải cao, service tỷ giá (.NET 10) ném IndexOutOfRangeException và InvalidOperationException lác đác trong Dictionary.TryInsert, có lúc trả thiếu tỷ giá vừa lưu. Bản cũ của service này trên .NET Framework 4.8 từng kẹt CPU 100% ở đúng chỗ đó cho tới khi restart.",
    code: `public class FxRateCache {
    private static readonly Dictionary<string, decimal> _rates = new();

    public decimal Get(string ccy) {
        if (!_rates.TryGetValue(ccy, out var rate)) {
            rate = _api.Fetch(ccy);   // gọi HTTP
            _rates[ccy] = rate;
        }
        return rate;
    }
}`,
    question:
      "Vì sao một cái cache đơn giản lại sinh lỗi ở chỗ không ai ngờ, và vì sao hai phiên bản .NET hỏng theo hai kiểu? Sửa thế nào? Nếu dùng ConcurrentDictionary.GetOrAdd thì `_api.Fetch` có chắc chỉ chạy một lần cho mỗi key không?",
    points: [
      { text: "Dictionary<TKey,TValue> không thread-safe khi có ghi đồng thời; ghi song song làm hỏng cấu trúc bucket/entries: .NET hiện đại ném exception và mất dữ liệu, .NET Framework có thể lặp vô hạn", kw: ["thread-safe", "thread safe", "vòng lặp vô hạn", "infinite loop", "corrupt"] },
      { text: "Đổi sang ConcurrentDictionary (hoặc lock quanh mọi truy cập)", kw: ["concurrentdictionary", "lock quanh", "lock("] },
      { text: "GetOrAdd không đảm bảo valueFactory chạy một lần: nhiều thread có thể cùng gọi factory, chỉ một giá trị được lưu", kw: ["valuefactory", "factory chạy nhiều lần", "gọi nhiều lần", "chạy nhiều lần", "getoradd"] },
      { text: "Bọc giá trị bằng Lazy<T> (ExecutionAndPublication) hoặc lưu Task để chỉ một lần gọi HTTP", kw: ["lazy<", "executionandpublication", "lưu task", "task<decimal>"] },
      { text: "Dữ liệu ít đổi: build một lần rồi đọc bằng FrozenDictionary/ImmutableDictionary, swap tham chiếu khi cập nhật", kw: ["frozendictionary", "immutabledictionary", "swap", "copy-on-write", "interlocked.exchange"] },
    ],
    followUp:
      "Lưu Lazy<Task<decimal>> trong ConcurrentDictionary mà lần gọi HTTP đầu tiên bị lỗi thì mọi request sau sẽ ra sao? Bạn xử lý thế nào?",
    lesson:
      "Dictionary chỉ an toàn khi nhiều thread cùng đọc mà không ai ghi. Khi hai thread cùng TryInsert, mảng buckets và entries có thể bị resize dở dang, chuỗi `next` của entry tự trỏ vòng, và FindValue chạy mãi không thoát: CPU 100% mà không có exception nào. Cách sửa phổ biến là ConcurrentDictionary, nhưng phải hiểu GetOrAdd: nó không khóa trong lúc chạy valueFactory, nên ba thread miss cùng lúc có thể gọi API ba lần rồi chỉ giữ một kết quả. Nếu factory đắt hoặc có side effect, lưu `Lazy<T>` với ExecutionAndPublication hoặc lưu Task để các thread dùng chung một lần gọi. Với dữ liệu gần như chỉ đọc, build một FrozenDictionary rồi thay tham chiếu khi cần cập nhật sẽ nhanh hơn. Lỗi hay gặp: lưu Lazy/Task bị faulted, khiến exception bị cache vĩnh viễn; phải gỡ entry đó khi lỗi.",
  },
  {
    id: "m-parallel-async",
    level: "middle",
    topic: "concurrency",
    title: "Job sync báo xong sau 2 giây, dữ liệu về dần 10 phút",
    scenario:
      "Job đồng bộ 50.000 khách hàng từ CRM ghi log 'Sync xong' chỉ sau 2 giây, nhưng DB còn được cập nhật thêm 10 phút nữa. Thỉnh thoảng process crash với lỗi 'A second operation was started on this context instance'.",
    code: `Parallel.ForEach(customerIds, async id =>
{
    var c = await _crm.GetAsync(id);
    _db.Customers.Update(Map(c));
    await _db.SaveChangesAsync();
});
_log.LogInformation("Sync xong");`,
    question:
      "Giải thích cả ba triệu chứng: báo xong quá sớm, crash process, lỗi DbContext. Viết lại thế nào cho đúng và có giới hạn số lời gọi đồng thời tới CRM?",
    points: [
      { text: "Parallel.ForEach nhận Action<T> nên lambda async thành async void; ForEach trả về khi mỗi lambda gặp await đầu tiên", kw: ["async void", "action<t>", "không chờ", "await đầu tiên", "trả về ngay"] },
      { text: "Exception trong async void không về caller, bị ném lên thread pool và làm crash process", kw: ["crash process", "unhandled", "không bắt được", "thread pool"] },
      { text: "Một DbContext dùng chung cho nhiều thao tác song song; DbContext không thread-safe", kw: ["second operation", "không thread-safe", "dùng chung dbcontext", "idbcontextfactory", "scope riêng"] },
      { text: "Dùng Parallel.ForEachAsync (.NET 6+) với MaxDegreeOfParallelism và CancellationToken", kw: ["foreachasync", "maxdegreeofparallelism", "paralleloptions"] },
      { text: "Hoặc SemaphoreSlim + Task.WhenAll để giới hạn; không Task.WhenAll 50.000 task không giới hạn", kw: ["semaphoreslim", "task.whenall", "giới hạn đồng thời", "throttl"] },
    ],
    followUp:
      "Nếu 300 khách trong 50.000 bị lỗi từ CRM, bạn muốn job dừng ngay hay chạy tiếp và tổng hợp lỗi? Parallel.ForEachAsync hành xử thế nào khi một iteration throw?",
    lesson:
      "Parallel.ForEach được thiết kế cho việc CPU-bound đồng bộ; overload của nó nhận `Action<T>`, không nhận `Func<T, Task>`. Viết `async id => ...` vào đó, compiler tạo ra một async void lambda: mỗi iteration chạy tới await đầu tiên rồi trả quyền, ForEach thấy mọi delegate đã return nên kết thúc ngay. Phần còn lại chạy trôi nổi trên thread pool, exception của nó không có Task nào giữ nên làm sập process. Thêm vào đó, hàng chục continuation cùng đụng một DbContext, vốn không cho phép hai thao tác song song. Cách đúng cho việc I/O-bound là Parallel.ForEachAsync với MaxDegreeOfParallelism hợp lý (mặc định bằng số CPU, thường quá thấp hoặc quá cao so với giới hạn của CRM), mỗi iteration tạo DbContext riêng qua IDbContextFactory. SemaphoreSlim + Task.WhenAll cũng được nếu bạn cần kiểm soát kỹ hơn. Lỗi hay gặp: chuyển sang Task.WhenAll cho cả 50.000 id, tự tạo ra một cuộc DDoS vào đối tác.",
  },
  {
    id: "m-channel-backpressure",
    level: "middle",
    topic: "concurrency",
    title: "Hàng đợi trong bộ nhớ làm RAM tăng tới 6 GB",
    scenario:
      "Service nhận sự kiện tracking qua HTTP rồi đẩy vào một Channel cho BackgroundService ghi xuống database theo lô. Giờ cao điểm, RAM tăng đều từ 400 MB lên 6 GB rồi pod bị OOMKilled; sau mỗi lần restart thì mất hết sự kiện chưa ghi.",
    code: `var channel = Channel.CreateUnbounded<TrackingEvent>();

app.MapPost("/track", async (TrackingEvent e) => {
    await channel.Writer.WriteAsync(e);
    return Results.Accepted();
});
// Consumer: đọc từng sự kiện, gom 500 cái rồi INSERT`,
    question:
      "Vì sao RAM tăng mãi? Sửa thế nào để hệ thống tự điều tiết khi database ghi không kịp? Và làm sao để restart không làm mất dữ liệu?",
    points: [
      { text: "Channel không giới hạn (unbounded): producer nhanh hơn consumer thì hàng đợi phình vô hạn trong bộ nhớ", kw: ["unbounded", "không giới hạn", "nhanh hơn consumer", "phình"] },
      { text: "Dùng Channel.CreateBounded với capacity và BoundedChannelFullMode (Wait để tạo backpressure, hoặc DropOldest/DropWrite có chủ đích)", kw: ["createbounded", "boundedchannelfullmode", "capacity", "backpressure"] },
      { text: "Khi đầy thì trả 429/503 hoặc để client chờ, thay vì nhận vô hạn rồi chết", kw: ["429", "503", "từ chối", "trả lỗi khi đầy"] },
      { text: "Tăng tốc consumer: ghi theo lô lớn (SqlBulkCopy), nhiều consumer có giới hạn", kw: ["sqlbulkcopy", "theo lô", "nhiều consumer", "batch"] },
      { text: "Dữ liệu không được mất thì phải dùng hàng đợi bền vững (Kafka, RabbitMQ, Service Bus) thay vì hàng đợi trong bộ nhớ", kw: ["bền vững", "kafka", "rabbitmq", "service bus", "durable"] },
    ],
    followUp: "Với BoundedChannelFullMode.Wait, request HTTP sẽ treo khi kênh đầy — điều đó ảnh hưởng gì tới thread pool và client? Bạn đặt timeout ở đâu?",
    lesson: `Channel<T> là hàng đợi bất đồng bộ giữa producer và consumer trong cùng một tiến trình. Bản unbounded không bao giờ chặn producer: chừng nào database ghi chậm hơn tốc độ sự kiện đến, phần chênh lệch cứ dồn vào bộ nhớ cho tới khi tiến trình chết. Đây là thiếu backpressure: hệ thống không có cách nào báo cho phía gửi biết là mình đã quá tải.
Channel.CreateBounded đặt trần số phần tử. Khi đầy, BoundedChannelFullMode quyết định hành vi: Wait bắt WriteAsync chờ, nên áp lực lan ngược về phía gọi; DropOldest hay DropWrite bỏ bớt dữ liệu, chỉ hợp khi mất vài sự kiện là chấp nhận được. Với HTTP, cách rõ ràng hơn là kiểm tra TryWrite và trả 429 hoặc 503 để client thử lại sau.
Hàng đợi trong bộ nhớ luôn mất dữ liệu khi tiến trình dừng. Nếu sự kiện quan trọng, hãy đưa nó vào hàng đợi bền vững như Kafka hay RabbitMQ. Sai lầm hay gặp là chỉ tăng RAM cho pod: nó chỉ dời thời điểm sập, không giải quyết nguyên nhân.`,
  },

  // ───────────── PERFORMANCE ─────────────
  {
    id: "m-regex-redos",
    level: "middle",
    topic: "performance",
    title: "Một ô đăng ký làm CPU toàn cụm lên 100%",
    scenario:
      "Ai đó gửi liên tục các email dài khoảng 40 ký tự kiểu 'aaaa…aaa!' vào form đăng ký. Mỗi request chiếm trọn một core và không chịu kết thúc, cả cụm 6 pod CPU 100%.",
    code: `static bool IsValidEmail(string s) =>
    Regex.IsMatch(s, @"^([a-zA-Z0-9]+\\.?)+@[a-z]+\\.[a-z]+$");`,
    question:
      "Vì sao một regex ngắn lại tốn CPU đến thế với input chỉ 40 ký tự? Nêu các cách phòng thủ trong .NET và trade-off của từng cách.",
    points: [
      { text: "Catastrophic backtracking: lượng tử lồng nhau `(x+\\.?)+` có số cách chia chuỗi tăng theo hàm mũ khi match thất bại", kw: ["backtracking", "catastrophic", "hàm mũ", "exponential", "lồng nhau"] },
      { text: "Đây là lỗ hổng ReDoS vì regex chạy trên input của người dùng", kw: ["redos", "denial of service", "input người dùng", "user input"] },
      { text: "RegexOptions.NonBacktracking (.NET 7+) đảm bảo thời gian tuyến tính, nhưng không hỗ trợ backreference/lookaround", kw: ["nonbacktracking", "tuyến tính", "linear", "lookaround", "backreference"] },
      { text: "Đặt matchTimeout, bắt RegexMatchTimeoutException; giới hạn độ dài input trước khi match", kw: ["matchtimeout", "regexmatchtimeoutexception", "giới hạn độ dài", "max length"] },
      { text: "Viết lại pattern bỏ lượng tử lồng nhau; [GeneratedRegex] giúp nhanh hơn nhưng không tự sửa pattern xấu", kw: ["generatedregex", "viết lại pattern", "source generator", "mailaddress"] },
    ],
    followUp:
      "Regex trong code của bạn đến từ cấu hình do admin nhập lúc runtime. Bạn bảo vệ hệ thống thế nào khi không review được pattern trước?",
    lesson:
      "Engine regex mặc định của .NET là backtracking: khi một nhánh thất bại, nó lùi lại và thử cách chia khác. Với `([a-zA-Z0-9]+\\.?)+`, dấu chấm là tùy chọn nên chuỗi 'aaaa' có thể chia thành a|aaa, aa|aa, a|a|aa... và số cách tăng theo hàm mũ. Khi input khớp, engine dừng sớm nên test bình thường không thấy gì; chỉ khi input gần khớp rồi hỏng ở cuối, như dấu '!', nó mới thử hết mọi tổ hợp. Đó là ReDoS: kẻ tấn công chỉ cần vài request để chiếm hết core. Phòng thủ theo lớp: giới hạn độ dài input, luôn truyền matchTimeout cho regex chạy trên dữ liệu ngoài, và với .NET 7+ dùng RegexOptions.NonBacktracking để có thời gian tuyến tính, đổi lại không dùng được lookaround và backreference. Lỗi hay gặp: tự viết regex email phức tạp, trong khi chỉ cần kiểm tra đơn giản rồi gửi mail xác nhận.",
  },

  // ───────────── API ─────────────
  {
    id: "m-api-breaking",
    level: "middle",
    topic: "api",
    title: "Đổi một field, 30% người dùng mobile bị crash",
    scenario:
      "Backend đổi `price` từ số sang object `{ amount, currency }` và đổi `fullName` thành `name`. Web cập nhật cùng lúc nên không sao, nhưng 30% người dùng còn app bản cũ bị crash; bản sửa phải chờ store duyệt 3 ngày.",
    code: "",
    question:
      "Thay đổi nào là breaking, thay đổi nào không? Thiết kế quy trình versioning trong ASP.NET Core để chuyện này không lặp lại, và làm sao biết khi nào được phép tắt bản cũ?",
    points: [
      { text: "Phân biệt breaking change (đổi kiểu, đổi tên, xóa field, thêm field bắt buộc) với additive change (thêm field tùy chọn)", kw: ["breaking change", "additive", "đổi kiểu", "đổi tên field", "backward compatible"] },
      { text: "Versioning bằng thư viện Asp.Versioning (URL segment, header hoặc query), ReportApiVersions", kw: ["asp.versioning", "apiversion", "reportapiversions", "url segment"] },
      { text: "Chạy song song v1 và v2 trên cùng domain logic, chỉ khác lớp DTO/mapping", kw: ["song song", "chạy song song", "mapping", "dto riêng"] },
      { text: "Đo lưu lượng theo version/app version; báo trước bằng header Deprecation/Sunset; cơ chế force-update phía app", kw: ["sunset", "deprecation", "deprecated", "force update", "force-update"] },
      { text: "Phát hiện sớm bằng so sánh OpenAPI (diff) hoặc contract test trong CI", kw: ["openapi", "contract test", "swagger diff", "oasdiff"] },
    ],
    followUp:
      "Tính năng mới bắt buộc thêm field `currency` vào request tạo đơn. Làm sao để app bản cũ (không gửi field này) vẫn đặt hàng được?",
    lesson:
      "Web và backend deploy cùng nhau nên hay quên rằng client mobile là bản cài trên máy người dùng: bạn không kiểm soát được khi nào họ cập nhật. Vì vậy hợp đồng API phải được coi như public. Quy tắc cơ bản: thêm field tùy chọn ở response là an toàn; còn đổi kiểu, đổi tên, xóa field, hoặc thêm field bắt buộc ở request là breaking. Khi buộc phải breaking, tạo version mới bằng Asp.Versioning, giữ v1 chạy song song; domain logic dùng chung, chỉ khác lớp DTO và mapping. Bật ReportApiVersions để client thấy version nào sắp bị bỏ, gửi kèm header Deprecation/Sunset, và quan trọng nhất là đo traffic theo version cùng app version để quyết định ngày tắt bằng số liệu. Đưa OpenAPI diff vào CI để chặn breaking change vô tình. Lỗi hay gặp: version cả API cho mọi thay đổi nhỏ, sinh ra năm bản cần bảo trì.",
  },

  // ───────────── DEVOPS ─────────────
  {
    id: "m-migrate-startup",
    level: "middle",
    topic: "devops",
    title: "Database.Migrate() trong Program.cs trên 4 replica",
    scenario:
      "Deploy bản mới với 4 replica. Vài pod CrashLoopBackOff với lỗi 'There is already an object named…'; migration thêm index trên bảng 80 triệu dòng chạy 6 phút thì pod bị liveness probe kill; pod bản cũ còn chạy báo 'Invalid column name'.",
    code: `var app = builder.Build();
using (var scope = app.Services.CreateScope())
{
    scope.ServiceProvider.GetRequiredService<AppDbContext>()
         .Database.Migrate();
}
app.Run();`,
    question:
      "Giải thích từng triệu chứng. Bạn đưa migration ra khỏi lúc khởi động app thế nào, và viết migration ra sao để rolling update không làm hỏng bản cũ?",
    points: [
      { text: "Nhiều replica cùng chạy Migrate khi khởi động gây race; EF Core 9 có khóa chống chạy đồng thời nhưng vẫn không nên migrate trong app", kw: ["race condition", "nhiều replica", "cùng lúc migrate", "concurrent migration"] },
      { text: "Migration dài làm app khởi động chậm, bị probe kill giữa chừng", kw: ["liveness", "probe", "kill giữa chừng", "startup probe", "khởi động chậm"] },
      { text: "Tách migration thành bước riêng trong pipeline: migrations bundle hoặc script --idempotent, chạy bằng Job/init step", kw: ["migrations bundle", "efbundle", "--idempotent", "idempotent script", "kubernetes job"] },
      { text: "Tài khoản DB của app không cần quyền DDL (least privilege)", kw: ["quyền ddl", "least privilege", "quyền tối thiểu", "db_owner"] },
      { text: "Expand/contract: migration tương thích ngược, thêm trước, xóa cột ở release sau khi bản cũ đã tắt", kw: ["expand", "contract", "tương thích ngược", "backward compatible", "release sau"] },
    ],
    followUp:
      "Migration chạy được một nửa thì lỗi trên production (SQL Server). Database đang ở trạng thái nào và bạn khôi phục ra sao?",
    lesson:
      "Gọi Database.Migrate() khi khởi động rất tiện ở môi trường dev, nhưng trên production nó gộp hai việc có vòng đời khác nhau: thay đổi schema và chạy app. Bốn replica khởi động cùng lúc là bốn tiến trình cùng đọc bảng __EFMigrationsHistory và cùng thử tạo bảng. EF Core 9 đã thêm khóa để tránh chạy đồng thời, nhưng các vấn đề khác vẫn còn: migration dài làm probe kill pod giữa chừng, và app phải có quyền DDL. Cách chuẩn: CI sinh migrations bundle (`dotnet ef migrations bundle`) hoặc script `--idempotent`, pipeline chạy nó đúng một lần trước khi rollout. Rolling update nghĩa là bản cũ và bản mới chạy song song với cùng schema, nên migration phải theo expand/contract: thêm cột nullable trước, code mới ghi cả hai, xóa cột cũ ở release sau. Lỗi hay gặp: đổi tên cột trong một bước, làm bản cũ lỗi ngay khi migration xong.",
  },
  {
    id: "m-net8-port",
    level: "middle",
    topic: "devops",
    title: "Nâng base image, pod Running nhưng không nhận traffic",
    scenario:
      "Chỉ đổi base image từ aspnet:6.0 sang aspnet:10.0. Ở môi trường staging, pod Running nhưng readiness fail, Service trả 503; log ghi 'Now listening on: http://[::]:8080'. Ở production có bật runAsNonRoot thì pod không khởi động được, kubelet báo 'image has non-numeric user (app)'.",
    code: `FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .
USER app
EXPOSE 80
ENTRYPOINT ["dotnet", "Api.dll"]
# deployment.yaml: containerPort 80, readinessProbe port 80`,
    question:
      "Chuyện gì đã thay đổi ở container image từ .NET 8 trở đi? Sửa Dockerfile và manifest thế nào? Chạy non-root còn ảnh hưởng gì khác tới app?",
    points: [
      { text: "Từ .NET 8 image mặc định lắng nghe cổng 8080 (ASPNETCORE_HTTP_PORTS=8080) thay vì 80", kw: ["8080", "aspnetcore_http_ports", "cổng mặc định", "default port"] },
      { text: "EXPOSE chỉ là metadata, không đổi cổng app; phải sửa containerPort, Service targetPort và probe (hoặc đặt lại biến môi trường)", kw: ["expose", "targetport", "containerport", "metadata", "readinessprobe"] },
      { text: "Non-root không bind được cổng dưới 1024, đó là lý do đổi sang 8080", kw: ["non-root", "dưới 1024", "privileged port", "1024"] },
      { text: "runAsNonRoot cần UID dạng số: dùng `USER $APP_UID` thay vì `USER app`", kw: ["app_uid", "uid dạng số", "numeric uid", "runasnonroot"] },
      { text: "User app không ghi được vào thư mục của root (/app); ghi log/file vào volume hoặc /tmp", kw: ["quyền ghi", "permission denied", "volume", "/tmp", "read-only"] },
    ],
    followUp:
      "Từ .NET 8 image có sẵn user `app` không phải root. Sau khi bạn chuyển sang user đó, app cần ghi file vào /app/logs thì bạn xử lý quyền thư mục thế nào cho đúng?",
    lesson:
      "Image .NET 7 trở về trước đặt ASPNETCORE_URLS=http://+:80. Từ .NET 8, Microsoft đổi sang ASPNETCORE_HTTP_PORTS=8080 và kèm sẵn user `app` không phải root, vì tiến trình non-root trên Linux không được bind cổng dưới 1024. App vẫn khởi động bình thường, chỉ là lắng nghe ở cổng khác, nên mọi thứ trỏ vào 80 đều hỏng: containerPort, Service targetPort, readiness và liveness probe. EXPOSE trong Dockerfile chỉ là tài liệu cho người đọc và công cụ, không quyết định app nghe ở đâu. Sửa đúng là cập nhật manifest sang 8080; đặt lại biến môi trường về 80 chỉ là cách chữa cháy và phải chạy root. Khi bật policy runAsNonRoot, kubelet chỉ xác minh được UID dạng số, nên dùng `USER $APP_UID` (biến có sẵn trong image) thay vì tên user. Lỗi hay gặp sau khi chuyển non-root: app ghi file log hay upload vào thư mục ứng dụng và bị permission denied; hãy ghi ra volume hoặc stdout.",
  },

  // ───────────── EF CORE ─────────────
  {
    id: "m-bulk-import",
    level: "middle",
    topic: "efcore",
    title: "Import 500.000 dòng càng về sau càng chậm",
    scenario:
      "Job import CSV 500.000 khách hàng: 10.000 dòng đầu mất 5 giây, đến dòng 200.000 mỗi lô 1.000 dòng mất gần 1 phút, RAM lên 4 GB và job không bao giờ xong.",
    code: `using var db = _factory.CreateDbContext();
int n = 0;
foreach (var row in ReadCsv(file))
{
    db.Customers.Add(Map(row));
    if (++n % 1000 == 0)
        await db.SaveChangesAsync();
}
await db.SaveChangesAsync();`,
    question:
      "Đã chia lô 1.000 dòng rồi mà vì sao vẫn chậm dần và tốn RAM? Sửa thế nào, và khi nào nên bỏ EF Core cho tác vụ này?",
    points: [
      { text: "Sau SaveChanges entity vẫn được change tracker theo dõi (Unchanged), số entity tracked tăng mãi nên RAM tăng", kw: ["change tracker", "changetracker", "vẫn được theo dõi", "unchanged", "tracked"] },
      { text: "Mỗi SaveChanges gọi DetectChanges quét toàn bộ entity đang tracked, chi phí mỗi lô tăng tuyến tính nên tổng thành bậc hai", kw: ["detectchanges", "quét toàn bộ", "o(n^2)", "o(n²)", "bậc hai"] },
      { text: "Gọi ChangeTracker.Clear() sau mỗi lô hoặc tạo DbContext mới cho mỗi lô", kw: ["changetracker.clear", "clear()", "dbcontext mới", "context mới mỗi lô"] },
      { text: "Dữ liệu rất lớn: SqlBulkCopy hoặc thư viện bulk insert", kw: ["sqlbulkcopy", "bulk insert", "bulkextensions", "bulk copy"] },
      { text: "Thiết kế lô có thể chạy lại: transaction theo lô, đánh dấu tiến độ, xử lý dòng lỗi", kw: ["chạy lại", "resume", "checkpoint", "tiến độ", "transaction theo lô"] },
    ],
    followUp:
      "Bảng đích có cột Id là IDENTITY và bạn cần Id vừa sinh để chèn bảng con. SqlBulkCopy không trả Id về — bạn làm thế nào?",
    lesson:
      "Nhiều người nghĩ SaveChanges xong là EF 'quên' entity, nhưng thực tế entity chỉ chuyển từ Added sang Unchanged và vẫn nằm trong change tracker, kèm snapshot giá trị gốc để so sánh. Một DbContext sống suốt job import vì thế giữ cả 500.000 entity trong RAM. Tệ hơn, mỗi lần SaveChanges, EF gọi DetectChanges để so từng entity tracked với snapshot của nó: lô thứ 200 phải quét 200.000 entity chỉ để lưu 1.000 dòng mới, nên tổng chi phí tăng theo bậc hai. Chia lô chỉ có tác dụng khi bạn cũng xả tracker: ChangeTracker.Clear() sau mỗi lô, hoặc tạo DbContext mới cho từng lô qua IDbContextFactory. Khi dữ liệu lên hàng triệu dòng, SqlBulkCopy vào bảng staging rồi MERGE sẽ nhanh hơn hàng chục lần. Lỗi hay gặp: chỉ tắt AutoDetectChangesEnabled để 'tăng tốc' mà vẫn giữ một context, RAM vẫn tăng như cũ.",
  },
  {
    id: "m-pool-exhaustion",
    level: "middle",
    topic: "efcore",
    title: "Timeout khi lấy connection từ pool",
    scenario:
      "Giờ cao điểm, API trả 500 hàng loạt với lỗi: \"Timeout expired. The timeout period elapsed prior to obtaining a connection from the pool.\" CPU của SQL Server chỉ 20%, phần lớn query vẫn chạy dưới 50 ms. Một bạn đề xuất tăng Max Pool Size lên 1000.",
    code: `public class ReportJob : BackgroundService
{
    private readonly AppDbContext _db; // inject vào hosted service (singleton)
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        foreach (var shop in await _db.Shops.ToListAsync(ct))
            await _http.PostAsJsonAsync(shopUrl, await BuildReport(shop), ct);
        await tx.CommitAsync(ct);
    }
}`,
    question:
      "Lỗi này nghĩa là gì khi database vẫn rảnh? Đoạn code trên góp phần thế nào? Tăng Max Pool Size có phải cách sửa không?",
    points: [
      { text: "Pool của SqlClient mặc định tối đa 100 connection mỗi connection string; mọi connection đang bị giữ, request mới chờ tới hết thời gian", kw: ["max pool size", "100", "đang bị giữ", "chờ connection"] },
      { text: "Nguyên nhân là giữ connection quá lâu, không phải database quá tải: transaction dài bao cả lời gọi HTTP, DbContext sống mãi trong singleton, SqlConnection không dispose", kw: ["giữ connection", "transaction dài", "lời gọi http", "không dispose", "singleton"] },
      { text: "Sửa code: dùng IServiceScopeFactory/IDbContextFactory tạo DbContext ngắn hạn, không gọi HTTP khi đang mở transaction", kw: ["iservicescopefactory", "idbcontextfactory", "ngắn hạn", "không gọi http"] },
      { text: "Tăng Max Pool Size chỉ che triệu chứng và có thể dồn tải sang database; AddDbContextPool tái dùng object DbContext chứ không tăng số connection", kw: ["che triệu chứng", "adddbcontextpool", "tái dùng", "không tăng"] },
      { text: "Đo trước: số connection đang dùng (event counters của Microsoft.Data.SqlClient), sys.dm_exec_sessions, và thread pool starvation cũng làm connection bị giữ lâu", kw: ["event counters", "dm_exec_sessions", "đang dùng", "starvation"] },
    ],
    followUp: "Có 6 instance API, mỗi cái pool 100 connection, SQL Server giới hạn 300 connection — bạn tính toán và cấu hình thế nào?",
    lesson: `ADO.NET giữ một pool connection cho mỗi connection string trong mỗi tiến trình, mặc định tối đa 100. Khi code mở connection, nó lấy một cái từ pool; khi dispose, connection trở về pool chứ không đóng thật. Lỗi timeout lúc lấy connection nghĩa là cả 100 cái đều đang bị ai đó giữ, và request mới đứng chờ cho tới hết Connect Timeout.
Vì thế database rảnh mà vẫn lỗi là chuyện bình thường: vấn đề nằm ở thời gian giữ connection, không ở tốc độ query. Thủ phạm hay gặp là transaction mở trong lúc gọi HTTP hay chờ việc khác, DbContext bị giữ trong singleton hoặc BackgroundService, SqlConnection quên dispose, và thread pool starvation làm continuation chậm trả connection về.
Cách sửa là rút ngắn thời gian giữ: DbContext scoped hoặc tạo bằng factory cho mỗi đơn vị công việc, transaction chỉ bao các lệnh database. AddDbContextPool chỉ tái dùng object DbContext, không tạo thêm connection. Sai lầm hay gặp là tăng Max Pool Size lên rất lớn: lỗi biến mất một thời gian rồi database bị dồn hàng nghìn kết nối.`,
  },
  {
    id: "m-soft-delete",
    level: "middle",
    topic: "efcore",
    title: "Xóa tài khoản rồi không đăng ký lại được",
    scenario:
      "App dùng soft delete. Người dùng xóa tài khoản, tháng sau đăng ký lại bằng email cũ: bước kiểm tra trùng báo 'chưa tồn tại' nhưng INSERT lỗi 500 'Cannot insert duplicate key row… IX_Users_Email'.",
    code: `modelBuilder.Entity<User>().HasQueryFilter(u => !u.IsDeleted);
modelBuilder.Entity<User>().HasIndex(u => u.Email).IsUnique();

// Đăng ký
if (await db.Users.AnyAsync(u => u.Email == dto.Email))
    return Conflict();
db.Users.Add(new User(dto.Email));
await db.SaveChangesAsync();`,
    question:
      "Vì sao kiểm tra nói chưa có mà DB lại báo trùng? Sửa thế nào để vừa giữ soft delete vừa cho đăng ký lại? Đoạn kiểm tra trùng còn lỗ hổng gì khác?",
    points: [
      { text: "Global query filter ẩn dòng đã xóa khỏi query EF, nhưng unique index ở DB vẫn áp dụng cho mọi dòng", kw: ["query filter", "hasqueryfilter", "ẩn dòng", "unique index", "mọi dòng"] },
      { text: "Dùng filtered unique index: HasFilter(\"[IsDeleted] = 0\") để chỉ duy nhất trên dòng còn hiệu lực", kw: ["hasfilter", "filtered index", "isdeleted] = 0", "filtered unique"] },
      { text: "IgnoreQueryFilters khi cần thấy cả dòng đã xóa (khôi phục tài khoản, admin)", kw: ["ignorequeryfilters"] },
      { text: "AnyAsync rồi Add là check-then-act, hai request đồng thời vẫn lọt; dựa vào unique index và bắt DbUpdateException (SQL 2601/2627) để trả 409", kw: ["check-then-act", "dbupdateexception", "2601", "2627", "race condition"] },
      { text: "Soft delete tập trung bằng SaveChangesInterceptor đổi Deleted thành Modified; cẩn thận navigation bắt buộc bị filter làm thiếu dữ liệu", kw: ["savechangesinterceptor", "interceptor", "entitystate.deleted", "required navigation", "navigation bắt buộc"] },
    ],
    followUp:
      "Pháp lý yêu cầu xóa hẳn dữ liệu cá nhân sau 30 ngày (GDPR, Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15). Soft delete còn phù hợp không, bạn thiết kế lại thế nào?",
    lesson:
      "HasQueryFilter là một lớp lọc chỉ tồn tại trong EF: mỗi query LINQ tới User được tự động thêm `WHERE IsDeleted = 0`. Unique index trên Email vẫn kiểm tra toàn bộ bảng, kể cả dòng đã xóa mềm, nên EF nói 'không có' trong khi SQL Server nói 'đã có'. Cách sửa là cho ràng buộc ở DB hiểu cùng ngữ nghĩa: filtered unique index `HasFilter(\"[IsDeleted] = 0\")` trên SQL Server, chỉ yêu cầu duy nhất trong các dòng còn sống. Khi cần nhìn cả dòng đã xóa, chẳng hạn để khôi phục tài khoản, dùng IgnoreQueryFilters có chủ đích. Thêm một bài học về concurrency: AnyAsync rồi Add là check-then-act, hai request đăng ký cùng email vẫn có thể cùng lọt. Ràng buộc DB mới là nguồn sự thật; bắt DbUpdateException có lỗi 2601/2627 và trả 409. Lỗi hay gặp: viết `IsDeleted = true` rải rác khắp service thay vì gom vào một SaveChangesInterceptor.",
  },
];

export const LESSONS = {
  "m-oversell":
    "Race condition ở đây là kiểu check-then-act: hai request cùng đọc Stock = 1, cùng thấy đủ hàng, cùng trừ và cùng lưu. Có ba hướng. Optimistic concurrency: thêm cột rowversion (IsRowVersion) hoặc đánh dấu Stock là concurrency token, EF thêm điều kiện giá trị cũ vào WHERE; nếu 0 dòng bị ảnh hưởng, nó ném DbUpdateConcurrencyException để bạn reload và thử lại. Hợp với xung đột hiếm. Câu UPDATE nguyên tử có điều kiện, ví dụ ExecuteUpdateAsync với `Where(p => p.Id == id && p.Stock >= qty)`, để database tự khóa dòng trong một câu lệnh; số dòng bị ảnh hưởng bằng 0 nghĩa là hết hàng. Đây là lựa chọn tốt nhất cho flash sale vì không cần retry. Pessimistic lock (UPDLOCK) an toàn nhưng xếp hàng mọi request trên một dòng nóng. Lỗi hay gặp: bọc đoạn code cũ trong transaction mặc định ReadCommitted và tưởng thế là đủ.",
  "m-p99":
    "p99 tăng mà CPU thấp nghĩa là request đang chờ, không phải đang tính. Câu hỏi đúng là: chờ cái gì? Ứng viên số một là thread pool starvation: code sync-over-async (.Result, .Wait()) chặn thread, thread pool chỉ bơm thêm thread khá chậm, nên hàng đợi work item dài ra trong khi CPU nhàn rỗi. Xác nhận bằng dotnet-counters: `dotnet.thread_pool.queue.length` tăng và `dotnet.thread_pool.thread.count` leo dần (tên metric từ .NET 9); dotnet-dump rồi xem stack cho thấy hàng trăm thread đứng ở Task.Wait. Ứng viên thứ hai là connection pool database cạn (mặc định Max Pool Size 100 với SqlClient) hoặc lock contention, thấy qua timeout lấy connection và wait stats bên SQL. Thứ ba là downstream chậm: distributed tracing với OpenTelemetry chỉ ra span nào chiếm thời gian. Lỗi hay gặp: tăng SetMinThreads để che triệu chứng mà không gỡ chỗ chặn thread.",
  "m-memory-leak":
    "Trong .NET, 'leak' gần như luôn là object còn được tham chiếu từ một GC root mà bạn quên: field static, singleton, event, timer. GC chỉ thu hồi object không còn ai giữ, nên một Dictionary static làm cache không giới hạn, hay một singleton đăng ký event của object sống ngắn mà không `-=`, sẽ lớn mãi. Cách chẩn đoán có phương pháp: chụp dotnet-gcdump ở hai thời điểm cách nhau vài giờ, so sánh loại object nào tăng về số lượng và kích thước; sau đó dùng dotnet-dump với lệnh `gcroot` trên một object nghi vấn để thấy chuỗi tham chiếu từ root. Trong container, .NET đọc giới hạn cgroup và mặc định đặt GC heap hard limit khoảng 75% memory limit. Lỗi hay gặp: MemoryCache không đặt SizeLimit và dùng key chứa dữ liệu người dùng, số key tăng không giới hạn.",
  "m-cache-stampede":
    "Stampede xảy ra vì cache-aside có một khoảng trống: từ lúc key hết hạn đến lúc ai đó ghi lại, mọi request đều thấy miss và đều tự đi tính. Query 2 giây nhân 3.000 request đồng thời là 3.000 query nặng chạy cùng lúc, DB sập, cache không bao giờ được ghi lại. Ý tưởng cốt lõi là single-flight: với mỗi key, chỉ một caller tính, những caller khác chờ kết quả đó. Trong một process, có thể dùng SemaphoreSlim theo key hoặc lưu Lazy/Task trong ConcurrentDictionary. HybridCache (package Microsoft.Extensions.Caching.Hybrid, phát hành chính thức từ 3/2025) làm sẵn việc này trong GetOrCreateAsync, kèm cache hai tầng L1 trong memory và L2 phân tán. Thêm jitter vào TTL để nhiều key không hết hạn cùng lúc, và cân nhắc stale-while-revalidate: trả dữ liệu cũ trong khi một request làm mới. Lỗi hay gặp: dùng `lock` toàn cục cho mọi key, biến cache thành nút cổ chai.",
  "m-background-email":
    "`_ = Task.Run(...)` trong controller là fire-and-forget: công việc chỉ tồn tại trong memory của process, không ai await, không ai quan sát. Khi deploy, host shutdown chỉ chờ request đang chạy và các IHostedService; task trôi nổi kia bị bỏ dở, email biến mất không để lại dấu vết. Thêm một bẫy: nếu `_mail` là scoped hoặc dùng DbContext của request, scope đã dispose khi task còn chạy. Nếu chấp nhận mất khi restart, một Channel<T> trong memory cùng BackgroundService tạo scope riêng cho mỗi việc là đủ. Nếu không được mất, công việc phải được ghi bền vững: outbox pattern, ghi bản ghi 'cần gửi email' trong cùng transaction với đơn hàng, rồi worker đọc và gửi; hoặc dùng Hangfire, RabbitMQ. Đổi lại, bạn có at-least-once: worker crash sau khi gửi có thể gửi trùng. Lỗi hay gặp: tin rằng Task.Run 'chạy nền an toàn' vì trên máy dev không bao giờ thấy mất.",
  "m-idempotency":
    "Timeout ở client không có nghĩa là server chưa xử lý; có thể giao dịch đã xong và chỉ response bị mất. Vì vậy retry POST là nguy hiểm trừ khi server nhận biết được 'đây là cùng một yêu cầu'. Idempotency-Key giải quyết điều đó: client sinh một UUID cho mỗi ý định thanh toán, gửi lại đúng key đó trong mọi lần retry. Server lưu key cùng kết quả; gặp lại key đã hoàn tất thì trả lại response cũ. Phần khó là tính đồng thời: hai lần retry có thể đến cùng lúc, nên việc 'giữ chỗ' key phải dựa vào unique constraint trong DB, không phải kiểm tra rồi ghi. Request trùng đến khi bản đầu còn đang chạy thì trả 409 hoặc bảo client thử lại sau. Key cần TTL hợp lý. Lỗi hay gặp: lưu key trong cache memory của một instance, trong khi retry rơi vào instance khác.",
  "m-docker":
    "Docker build theo từng layer, và mỗi layer được cache nếu instruction cùng mọi file nó dùng không đổi. `COPY . .` đứng đầu nghĩa là sửa một dòng code làm vô hiệu cache từ đó trở xuống, nên restore NuGet chạy lại mỗi lần. Thứ tự đúng: copy các file .csproj (và Directory.Packages.props nếu có), chạy `dotnet restore`, sau đó mới copy source và publish; restore chỉ chạy lại khi dependency thay đổi. Multi-stage build tách stage build dùng image sdk khỏi stage runtime dùng aspnet. Image cuối không chứa SDK, source hay obj, nhỏ đi rất nhiều và ít bề mặt tấn công hơn. .dockerignore loại bin, obj, .git để build context nhỏ và không lọt file rác vào image. Muốn nhỏ hơn nữa có thể dùng image chiseled (Ubuntu) hoặc alpine, chạy non-root. Lỗi hay gặp: không biết image alpine mặc định bật invariant globalization, app cần culture vi-VN gặp CultureNotFoundException.",
  "m-shutdown":
    "Rolling update gây 502 vì hai việc xảy ra song song: Kubernetes gửi SIGTERM cho pod và đồng thời gỡ pod khỏi Endpoints. Việc gỡ phải lan truyền tới kube-proxy, ingress, mất vài giây; trong thời gian đó traffic vẫn đổ vào một app đang tắt. Hook preStop với lệnh sleep vài giây giữ pod sống trong lúc mạng cập nhật. Khi nhận SIGTERM, ASP.NET Core ngừng nhận kết nối mới và chờ request đang xử lý trong HostOptions.ShutdownTimeout (mặc định 30 giây từ .NET 6), đồng thời báo stoppingToken cho BackgroundService. Tổng preStop cộng shutdown phải nhỏ hơn terminationGracePeriodSeconds (mặc định 30 giây), không thì pod bị SIGKILL. Readiness probe quyết định pod mới có nhận traffic chưa, tách khỏi liveness; liveness không nên kiểm tra database, nếu không DB chậm sẽ khiến mọi pod bị restart dây chuyền. Lỗi hay gặp: BackgroundService bỏ qua stoppingToken, nên shutdown luôn chờ hết timeout rồi bị kill.",
  "m-rate-limit":
    "Hạn mức toàn cục để một khách lỗi ăn hết phần của mọi người; mấu chốt là partition, mỗi API key có một bộ đếm riêng. ASP.NET Core từ .NET 7 có sẵn middleware qua AddRateLimiter và UseRateLimiter, với PartitionedRateLimiter tạo limiter theo key lấy từ header hay claim. Chọn thuật toán theo bản chất tải: fixed window đơn giản nhưng cho phép dồn gấp đôi ở ranh giới cửa sổ; sliding window mượt hơn; token bucket cho phép burst ngắn nhưng giữ tốc độ trung bình; concurrency limiter giới hạn số request đang chạy, hợp với endpoint nặng. Khi từ chối, trả 429 kèm Retry-After. Limiter có sẵn đếm trong memory từng instance, nên với 6 instance, hạn mức thực tế xấp xỉ gấp 6. Muốn chính xác thì đặt ở API gateway hoặc dùng bộ đếm chung trên Redis. Lỗi hay gặp: partition theo IP, trong khi mọi request của đối tác đi qua cùng một NAT.",
  "m-transaction":
    "SaveChanges tự bọc mọi thay đổi đang tracked trong một transaction, nhưng chỉ trong phạm vi lần gọi đó. Gọi hai lần là hai transaction độc lập: lần một commit Order, lần hai lỗi thì OrderItem không có. Cách tốt nhất: gắn items vào navigation `order.Items` rồi gọi SaveChanges một lần; EF tự insert Order trước, lấy Id sinh ra, gán khóa ngoại cho từng item. Khi buộc phải gọi SaveChanges nhiều lần, bọc bằng `BeginTransactionAsync` và commit ở cuối. Bẫy lớn: khi bật EnableRetryOnFailure, EF không thể tự retry một transaction do bạn mở vì nó không biết phải chạy lại những gì, và sẽ ném exception. Bạn phải đặt cả khối transaction trong `db.Database.CreateExecutionStrategy().ExecuteAsync(...)` để strategy chạy lại toàn bộ. Transaction phải ngắn: đừng gọi HTTP hay gửi mail khi đang giữ khóa. Lỗi hay gặp: retry cả khối mà trong đó có side effect bên ngoài, khiến side effect chạy hai lần.",
};
