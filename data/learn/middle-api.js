const cs = String.raw;

// Giả lập process bị giết: từ lệnh ghi thứ N trở đi, mọi lệnh tới database đều thất bại cho tới khi Restart
const CRASH = cs`
// Giả lập process bị giết giữa chừng. Đặt KillAtWrite = n thì lệnh ghi (hoặc commit) thứ n
// không bao giờ tới được database, và mọi lệnh sau đó cũng vậy, cho tới khi Restart().
public sealed class ProcessKilledException() : Exception("Process đã bị giết");

public sealed class Crash
{
    private int _writes;
    public int? KillAtWrite { get; set; }
    public bool Dead { get; private set; }

    public void Restart() { Dead = false; KillAtWrite = null; _writes = 0; }

    public void Hit(bool isWrite)
    {
        if (Dead) throw new ProcessKilledException();
        if (!isWrite || Interlocked.Increment(ref _writes) != KillAtWrite) return;
        Dead = true;
        throw new ProcessKilledException();
    }
}

public sealed class CrashCommands(Crash crash) : DbCommandInterceptor
{
    private void Hit(DbCommand c) => crash.Hit(c.CommandText.Contains("INSERT ") || c.CommandText.Contains("UPDATE ") || c.CommandText.Contains("DELETE "));
    public override InterceptionResult<DbDataReader> ReaderExecuting(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r) { Hit(c); return r; }
    public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r, CancellationToken t = default) { Hit(c); return new(r); }
    public override InterceptionResult<int> NonQueryExecuting(DbCommand c, CommandEventData d, InterceptionResult<int> r) { Hit(c); return r; }
    public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<int> r, CancellationToken t = default) { Hit(c); return new(r); }
}

public sealed class CrashCommits(Crash crash) : DbTransactionInterceptor
{
    public override InterceptionResult TransactionCommitting(DbTransaction t, TransactionEventData d, InterceptionResult r) { crash.Hit(true); return r; }
    public override ValueTask<InterceptionResult> TransactionCommittingAsync(DbTransaction t, TransactionEventData d, InterceptionResult r, CancellationToken c = default) { crash.Hit(true); return new(r); }
}
`;

export default {
  level: "middle",
  topic: "api",
  goal: "Viết API mà client gọi lại, gọi dồn hay dùng bản cũ đều không làm sai dữ liệu: trừ tiền đúng một lần, không mất email, chặn đúng đối tác gọi quá tay và đổi hợp đồng mà app cũ vẫn chạy.",
  before: [
    "Viết được Minimal API hoặc controller có DI, middleware và mã trạng thái HTTP (Junior, module ASP.NET Core).",
    "Dùng được transaction, unique index và `ExecuteUpdateAsync` của EF Core (Junior và Middle, module EF Core).",
    "Biết race condition là gì và vì sao kiểm tra rồi mới ghi là không an toàn (Middle, module Concurrency).",
  ],
  primer: {
    title: "Nền cần có: client không biết chuyện gì đã xảy ra",
    sections: [
      {
        h: "Timeout có ba nghĩa",
        p: [
          "Client gửi `POST /payments` rồi chờ 10 giây không thấy gì. Có ba khả năng: request chưa tới server, server đang làm dở, hoặc server làm xong nhưng response bị rơi trên đường về. Từ phía client, ba trường hợp trông **giống hệt nhau**.",
          "Vì vậy client luôn phải được phép gọi lại, và server phải chịu được việc bị gọi lại. Mọi bài trong module này đều xoay quanh sự thật đó.",
        ],
      },
      {
        h: "At-least-once và idempotent",
        p: [
          "**At-least-once**: việc chắc chắn được làm, có thể hơn một lần. Đây là mức mà retry cho bạn. **At-most-once**: không bao giờ trùng, nhưng có thể mất. Qua mạng, không có cách gửi nào vừa không mất vừa không trùng.",
          "**Idempotent**: làm một lần hay năm lần thì kết quả cuối như nhau. `PUT /users/7 {name:\"An\"}` vốn idempotent. `POST /payments` thì không, bạn phải tự làm cho nó idempotent.",
          "Công thức dùng suốt nghề: gửi kiểu at-least-once, nhận kiểu idempotent.",
        ],
      },
      {
        h: "Database là trọng tài",
        p: [
          "`lock`, `SemaphoreSlim` và `ConcurrentDictionary` chỉ có tác dụng trong một process. API của bạn chạy nhiều instance và mỗi lần deploy là một lần mất sạch bộ nhớ.",
          "Muốn mọi instance cùng đồng ý “việc này đã có người nhận”, hãy dùng thứ mà tất cả cùng nhìn thấy: unique index và transaction của database.",
        ],
      },
    ],
  },

  lessons: {
    "m-rate-limit": {
      can: "Chặn đúng đối tác gọi quá tay mà không ảnh hưởng người khác, trả 429 kèm thời gian chờ, và tính được hạn mức thật khi chạy nhiều instance.",
      master: ["M4", "M3"],
      minutes: 55,
      sections: [
        {
          h: "Đếm theo ai",
          p: [
            "Một bộ đếm chung cho cả hệ thống nghĩa là đối tác bị lỗi vòng lặp ăn hết hạn mức của mọi người. Bạn vừa tự làm giúp họ việc đánh sập dịch vụ. Hạn mức phải **chia ngăn** (partition): mỗi đối tác một bộ đếm.",
            "Khóa chia ngăn nên là danh tính đã xác thực, ví dụ mã đối tác. Đếm theo IP thì hàng trăm nhân viên sau một NAT bị tính là một người. Đếm theo chuỗi thô trong header `X-Api-Key` thì kẻ phá chỉ cần đổi key bịa mỗi lần gọi là có bộ đếm mới, và mỗi key bịa còn chiếm thêm RAM của bạn.",
          ],
        },
        {
          h: "Bốn thuật toán có sẵn từ .NET 7",
          table: {
            head: ["Thuật toán", "Hợp với", "Điều cần biết"],
            rows: [
              ["Fixed window", "Hạn mức hợp đồng kiểu “600 lần mỗi phút”", "Dồn được gần gấp đôi ở ranh giới hai cửa sổ: 600 ở giây 59 rồi 600 ở giây 61"],
              ["Sliding window", "Cần mượt hơn ở ranh giới", "Chia cửa sổ thành nhiều đoạn. Trên .NET 10 không cho biết thời gian chờ"],
              ["Token bucket", "Cho phép gọi dồn ngắn, giữ tốc độ trung bình", "`TokenLimit` là mức dồn, `TokensPerPeriod` là tốc độ"],
              ["Concurrency", "Endpoint nặng như xuất báo cáo", "Đếm số request **đang chạy**, không đếm theo thời gian"],
            ],
          },
          after: ["Cần cả hai thì ghép lại bằng `PartitionedRateLimiter.CreateChained`, ví dụ vừa 600 lần mỗi phút vừa tối đa 20 request cùng lúc."],
        },
        {
          h: "Ba thiết lập mặc định dễ gây lỗi",
          list: [
            "`RejectionStatusCode` mặc định là **503**, không phải 429. Client nhìn 503 sẽ tưởng server hỏng và thử lại ngay, làm mọi thứ tệ hơn.",
            "`Retry-After` không tự có. Bạn phải lấy `MetadataName.RetryAfter` từ lease trong `OnRejected` rồi tự ghi header. Chạy thử trên .NET 10: fixed window và token bucket có giá trị này, sliding window và concurrency thì không.",
            "`QueueLimit` khác 0 làm request xếp hàng chờ thay vì bị từ chối ngay. Với một đối tác đang bắn 2.000 lần mỗi giây, hàng đợi chỉ giữ thêm kết nối.",
          ],
          p: ["Middleware chạy theo thứ tự bạn khai báo. `UseRateLimiter()` đứng trước bước xác thực thì lúc đếm chưa ai biết đối tác là ai, và mọi người rơi vào cùng một ngăn."],
        },
        {
          h: "Sáu instance thì sao",
          p: [
            "Bộ đếm nằm trong RAM của từng process. Sáu instance, mỗi instance cho 600 lần mỗi phút, thì đối tác gọi được tới 3.600 lần. Lấy 600 chia 6 nghe hợp lý nhưng sai theo kiểu khác: khi scale lên 10 instance, hạn mức thành 1.000, còn đối tác dùng một kết nối giữ lâu thì có thể dính vào một instance và chỉ được 100.",
            "Cần con số đúng theo hợp đồng thì phải có một nơi đếm chung: API gateway, hoặc Redis. Redis thêm một lượt gọi mạng cho mỗi request và thêm một thứ có thể hỏng, nên phải quyết định trước: Redis chết thì cho qua hay chặn hết.",
            "Cách hay dùng là hai lớp. Gateway giữ hạn mức hợp đồng, còn limiter trong app đặt cao hơn và chỉ lo việc bảo vệ chính instance đó.",
          ],
        },
      ],
      fix: {
        title: "Limiter theo đối tác, đủ 429 và Retry-After",
        code: cs`builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.OnRejected = (ctx, ct) =>
    {
        if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var wait))
            ctx.HttpContext.Response.Headers.RetryAfter =
                ((int)Math.Ceiling(wait.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
        return ValueTask.CompletedTask;
    };
    o.AddPolicy("tenant", ctx => RateLimitPartition.GetTokenBucketLimiter(
        ctx.User.FindFirstValue("tenant") ?? "anonymous",
        _ => new TokenBucketRateLimiterOptions
        {
            TokenLimit = 100, TokensPerPeriod = 10, ReplenishmentPeriod = TimeSpan.FromSeconds(1)
        }));
});

app.UseAuthentication();   // biết là ai trước
app.UseRateLimiter();      // rồi mới đếm
app.UseAuthorization();
app.MapGet("/reports", GetReports).RequireRateLimiting("tenant");`,
        why: ["`Math.Ceiling` để client không quay lại sớm hơn một chút rồi bị chặn tiếp.", "Hàm tạo options chỉ chạy một lần cho mỗi ngăn. Đổi gói của đối tác thì ngăn đang có vẫn giữ hạn mức cũ cho tới khi bị dọn. Đưa tên gói vào khóa (`$\"{id}:{plan}\"`) là gói mới có hiệu lực ngay."],
      },
      mistakes: [
        { wrong: "Tạo ngăn từ dữ liệu client tự khai: header chưa kiểm tra, `User-Agent`, tham số trên URL.", right: "Xác thực trước rồi chia ngăn theo mã khách hàng. Khách chưa xác thực dùng chung một ngăn nhỏ hoặc chặn ở gateway." },
        { wrong: "Áp limiter toàn cục rồi quên endpoint `/health`. Kubernetes bị 429 và khởi động lại pod.", right: "Gắn policy cho nhóm endpoint nghiệp vụ, hoặc `DisableRateLimiting()` cho health check." },
      ],
      followUp: "Để tên gói trong claim hoặc bảng đối tác, rồi trong policy chọn options theo gói: miễn phí 60 lần mỗi phút, trả phí 600. Con số đọc từ cấu hình (`IOptionsMonitor`) để kinh doanh đổi được mà không phải deploy. Khóa của ngăn gồm cả mã đối tác lẫn gói, vì options chỉ được đọc lúc tạo ngăn. Ở nhiều instance, bảng gói này nên nằm ở gateway. Nhớ trả thêm header cho biết hạn mức để đối tác tự điều chỉnh, và gửi cảnh báo khi họ dùng quá 80%.",
      sources: [{ t: "Rate limiting middleware in ASP.NET Core", u: "https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit?view=aspnetcore-10.0" }],
      practice: [
        {
          type: "csharp",
          title: "API tỷ giá chặn nhầm khách",
          minutes: 25,
          requires: "web",
          brief: [
            "API tỷ giá đang dùng một bộ đếm chung 50 lần mỗi phút. Đối tác An chạy lỗi vòng lặp, và cả Bình lẫn hệ thống giám sát đều bị chặn theo.",
            "Sửa `RateLimits` để:",
            "- Gói `free` được 10 lần mỗi phút, gói `gold` được 50, tính **theo đối tác**. Một đối tác có thể có nhiều key.",
            "- Quá hạn mức thì trả 429, có `Retry-After` là số giây nguyên dương, thân là problem details (`application/problem+json`).",
            "- Key lạ nhận 401. `/health` không bao giờ bị giới hạn.",
            "- Request vượt hạn mức bị từ chối ngay, không xếp hàng.",
            "`UsePartnerKey()` và `GetPartner()` đã viết sẵn. Giữ nguyên tên hai method của `RateLimits` và các đường dẫn.",
          ],
          given: cs`public record Partner(string Id, string Plan);

public static class PartnerKeys
{
    private static readonly Dictionary<string, Partner> Keys = new()
    {
        ["key-an-web"] = new("an", "free"),
        ["key-an-job"] = new("an", "free"),
        ["key-binh"] = new("binh", "free"),
        ["key-chi"] = new("chi", "gold"),
    };

    // Kiểm tra key cho /rates: key lạ thì 401, key đúng thì gắn Partner vào request
    public static IApplicationBuilder UsePartnerKey(this IApplicationBuilder app) => app.Use(async (ctx, next) =>
    {
        if (ctx.Request.Path.StartsWithSegments("/rates"))
        {
            if (!Keys.TryGetValue(ctx.Request.Headers["X-Api-Key"].ToString(), out var partner))
            {
                ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                return;
            }
            ctx.Features.Set(partner);
        }
        await next();
    });

    // null khi UsePartnerKey chưa chạy cho request này
    public static Partner? GetPartner(this HttpContext ctx) => ctx.Features.Get<Partner>();
}
`,
          starter: cs`using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

public static class RateLimits
{
    public static void AddServices(IServiceCollection services) => services.AddRateLimiter(o =>
    {
        o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
            RateLimitPartition.GetFixedWindowLimiter("all", _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 50,
                Window = TimeSpan.FromMinutes(1),
            }));
    });

    public static void Configure(WebApplication app)
    {
        app.UseRateLimiter();
        app.UsePartnerKey();

        app.MapGet("/health", () => "ok");
        app.MapGet("/rates/{pair}", (string pair) => new { pair, rate = 25_400m });
    }
}
`,
          tests: cs`static Task<LabWeb> Start() => LabWeb.StartAsync(b => RateLimits.AddServices(b.Services), RateLimits.Configure);

static async Task<List<LabResponse>> Call(LabWeb web, string key, int times)
{
    var all = new List<LabResponse>();
    for (var i = 0; i < times; i++) all.Add(await web.GetAsync("/rates/USDVND", "X-Api-Key: " + key));
    return all;
}
static string Count(IEnumerable<LabResponse> all) => string.Join(", ", all.GroupBy(r => r.Status).OrderBy(g => g.Key).Select(g => $"{g.Key}: {g.Count()} lần"));

Lab.Check("Gói free được đúng 10 lần, lần sau là 429",
    "Có hai chỗ hay sót: hạn mức phải lấy theo gói của đối tác, và RejectionStatusCode mặc định là 503. Client thấy 503 sẽ tưởng server hỏng.",
    async () =>
    {
        await using var web = await Start();
        Expect.Equal("200: 10 lần, 429: 3 lần", Count(await Call(web, "key-binh", 13)), "13 lần gọi của Bình");
    });

Lab.Check("Gói gold được đúng 50 lần",
    "Chọn PermitLimit theo ctx.GetPartner()!.Plan. Nếu GetPartner() trả về null thì limiter đang chạy trước UsePartnerKey.",
    async () =>
    {
        await using var web = await Start();
        Expect.Equal("200: 50 lần, 429: 2 lần", Count(await Call(web, "key-chi", 52)), "52 lần gọi của Chi");
    });

Lab.Check("An hết hạn mức, Bình vẫn gọi được",
    "Khóa của ngăn phải khác nhau giữa các đối tác. Dùng chung một chuỗi hằng là mọi người chung một bộ đếm.",
    async () =>
    {
        await using var web = await Start();
        await Call(web, "key-an-web", 30);
        Expect.Equal("200: 5 lần", Count(await Call(web, "key-binh", 5)), "5 lần gọi của Bình sau khi An gọi 30 lần");
    });

Lab.Check("Hai key của An dùng chung một hạn mức",
    "Chia ngăn theo chuỗi API key thì đối tác xin thêm key là có thêm hạn mức. Hãy chia theo mã đối tác.",
    async () =>
    {
        await using var web = await Start();
        var all = await Call(web, "key-an-web", 6);
        all.AddRange(await Call(web, "key-an-job", 6));
        Expect.Equal("200: 10 lần, 429: 2 lần", Count(all), "6 lần mỗi key");
    });

Lab.Check("429 nói rõ phải chờ bao lâu",
    "Lấy MetadataName.RetryAfter từ lease trong OnRejected và làm tròn lên. Thân là problem details, ví dụ Results.Problem(...).ExecuteAsync(httpContext).",
    async () =>
    {
        await using var web = await Start();
        var last = (await Call(web, "key-binh", 11))[^1];
        Expect.Equal(429, last.Status, "mã trạng thái lần thứ 11");
        Expect.True(int.TryParse(last.Header("Retry-After"), out var seconds) && seconds is >= 1 and <= 60, $"Retry-After phải là số giây từ 1 tới 60, nhận được '{last.Header("Retry-After")}'");
        Expect.Contains("application/problem+json", last.Header("Content-Type"), "Content-Type");
    });

Lab.Check("Key bịa nhận 401, /health không bao giờ bị chặn",
    "GlobalLimiter áp cho mọi endpoint, kể cả health check. Gắn policy cho riêng nhóm /rates, hoặc miễn trừ /health.",
    async () =>
    {
        await using var web = await Start();
        var junk = new List<LabResponse>();
        for (var i = 0; i < 80; i++) junk.Add(await web.GetAsync("/rates/USDVND", "X-Api-Key: bia-" + i));
        Expect.Equal("401: 80 lần", Count(junk), "80 key bịa");
        var health = new List<LabResponse>();
        for (var i = 0; i < 80; i++) health.Add(await web.GetAsync("/health"));
        Expect.Equal("200: 80 lần", Count(health), "80 lần gọi /health");
        Expect.Equal("200: 1 lần", Count(await Call(web, "key-binh", 1)), "Bình sau đợt key bịa");
    }, 20000);

Lab.Check("60 request cùng lúc vẫn chỉ qua đúng 50",
    "QueueLimit lớn hơn 0 làm request xếp hàng tới hết cửa sổ, client treo cả phút thay vì biết ngay là bị từ chối.",
    async () =>
    {
        await using var web = await Start();
        var all = await Task.WhenAll(Enumerable.Range(0, 60).Select(_ => web.GetAsync("/rates/USDVND", "X-Api-Key: key-chi")));
        Expect.Equal("200: 50 lần, 429: 10 lần", Count(all), "60 request đồng thời của Chi");
    }, 20000);

Lab.Done();
`,
          solution: cs`using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

public static class RateLimits
{
    private const string PerPartner = "per-partner";

    public static void AddServices(IServiceCollection services) => services.AddRateLimiter(o =>
    {
        o.AddPolicy(PerPartner, ctx =>
        {
            var partner = ctx.GetPartner() ?? throw new InvalidOperationException("UsePartnerKey phải chạy trước UseRateLimiter.");
            // Khóa có cả gói: nâng gói là có ngăn mới với hạn mức mới
            return RateLimitPartition.GetFixedWindowLimiter($"{partner.Id}:{partner.Plan}", _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = partner.Plan == "gold" ? 50 : 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
            });
        });

        o.OnRejected = async (ctx, ct) =>
        {
            var http = ctx.HttpContext;
            if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var wait))
                http.Response.Headers.RetryAfter = Math.Max(1, (int)Math.Ceiling(wait.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
            await Results.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "Vượt hạn mức gọi API",
                detail: "Chờ theo header Retry-After rồi gọi lại.").ExecuteAsync(http);
        };
    });

    public static void Configure(WebApplication app)
    {
        app.UsePartnerKey();     // biết là ai trước
        app.UseRateLimiter();    // rồi mới đếm

        app.MapGet("/health", () => "ok");
        app.MapGet("/rates/{pair}", (string pair) => new { pair, rate = 25_400m }).RequireRateLimiting(PerPartner);
    }
}
`,
          hints: [
            "Trong `Configure`, thứ tự hai lệnh `Use…` quyết định lúc đếm đã biết đối tác hay chưa. Trong `AddServices`, đổi `GlobalLimiter` thành `o.AddPolicy(\"tên\", ctx => …)` rồi gắn cho `/rates` bằng `RequireRateLimiting`.",
          ],
          debrief: "Cửa sổ cố định trên .NET 10 báo `RetryAfter` bằng nguyên độ dài cửa sổ, kể cả khi chỉ còn vài giây là mở lại; từ .NET 11 giá trị này tính tới đúng lúc cửa sổ mới bắt đầu. Client chờ dư một chút, không sai. Trong dự án thật, hãy đếm số 429 theo đối tác và báo cho họ: phần lớn trường hợp vượt hạn mức là lỗi vòng lặp mà họ chưa biết.",
        },
        {
          type: "steps",
          title: "Hạn mức thật khi có nhiều instance",
          minutes: 10,
          brief: [
            "Hợp đồng với đối tác lớn ghi 1.200 lần mỗi phút. API chạy 4 instance sau load balancer chia đều từng request, giờ cao điểm tự tăng lên 9.",
            "Lập trình viên đặt limiter trong app với `PermitLimit = 1200`, cửa sổ 1 phút.",
          ],
          steps: [
            {
              kind: "number",
              q: "Lúc cao điểm, đối tác gọi được tối đa bao nhiêu lần trong một cửa sổ?",
              unit: "lần mỗi phút",
              answer: 10800,
              tolerance: 0,
              why: "Mỗi instance có bộ đếm riêng trong RAM: 9 × 1.200 = 10.800, gấp 9 lần hợp đồng.",
              traps: [
                { value: 1200, why: "Đó là con số nếu mọi instance dùng chung một bộ đếm. Bộ đếm có sẵn của ASP.NET Core nằm trong RAM của từng process." },
                { value: 4800, why: "4 × 1.200 đúng cho lúc bình thường. Đề hỏi lúc cao điểm, khi có 9 instance." },
              ],
            },
            {
              kind: "number",
              q: "Ai đó đề nghị đặt `PermitLimit = 1200 / 4 = 300`. Lúc cao điểm đối tác gọi được tối đa bao nhiêu?",
              unit: "lần mỗi phút",
              answer: 2700,
              tolerance: 0,
              why: "9 × 300 = 2.700. Con số chia tay chỉ đúng khi số instance không đổi, còn autoscale thì đổi liên tục.",
              traps: [
                { value: 1200, why: "Chỉ đúng khi còn 4 instance. Lúc cao điểm có 9 instance, mỗi instance cho 300." },
                { value: 300, why: "Đó là hạn mức của một instance. Load balancer chia request cho cả 9." },
              ],
            },
            {
              kind: "one",
              q: "Hợp đồng có điều khoản phạt nếu tính sai hạn mức. Bạn chọn cách nào?",
              options: [
                { t: "Đếm tập trung ở API gateway theo mã đối tác, giữ limiter trong app ở mức cao để tự bảo vệ", ok: true, why: "Con số hợp đồng cần một nơi đếm duy nhất. Limiter trong app vẫn có ích khi gateway cấu hình sai hoặc có lời gọi đi vòng qua gateway." },
                { t: "Bật sticky session để mỗi đối tác luôn rơi vào một instance, rồi giữ limiter trong app như hiện tại", why: "Một đối tác lớn dồn hết vào một instance, còn instance đó khởi động lại thì bộ đếm về 0. Client máy chủ gọi API cũng thường không giữ cookie." },
                { t: "Giữ nguyên limiter trong app, cập nhật `PermitLimit` bằng tay mỗi khi đổi số instance", why: "Autoscale đổi số instance nhiều lần mỗi ngày. Không ai cập nhật kịp." },
                { t: "Tắt autoscale, cố định 4 instance để phép chia luôn đúng", why: "Phép chia vẫn sai khi có một instance chết hoặc đang rolling update, và bạn mất khả năng chịu tải." },
              ],
            },
            {
              kind: "one",
              q: "Team đặt bộ đếm chung trên Redis. Redis mất kết nối 3 phút lúc cao điểm. Middleware nên làm gì?",
              options: [
                { t: "Cho request đi qua, dùng tạm limiter trong RAM và bắn cảnh báo", ok: true, why: "Với API tỷ giá, chặn hết khách trả tiền vì bộ đếm hỏng tệ hơn cho qua dư 3 phút. Limiter trong RAM vẫn giữ mức trần thô." },
                { t: "Từ chối mọi request bằng 429 cho tới khi Redis trở lại", why: "Bạn vừa biến Redis thành điểm hỏng duy nhất của cả API. Lựa chọn này chỉ hợp với chỗ mà vượt hạn mức gây thiệt hại thật, ví dụ gửi OTP tốn tiền." },
                { t: "Thử lại Redis tới khi thành công rồi mới xử lý request", why: "Mọi request treo theo Redis, tức là một phụ thuộc chậm kéo sập cả API." },
                { t: "Trả 500 để client biết hệ thống có lỗi và gọi lại sau", why: "Client gọi lại tạo thêm tải, trong khi API vẫn khỏe và trả lời được." },
              ],
            },
          ],
          debrief: "Hãy tách hai mục đích. Hạn mức hợp đồng là chuyện tiền và công bằng, cần đếm chung và đúng. Hạn mức tự vệ là chuyện sống còn của từng instance, đếm trong RAM là đủ và không phụ thuộc ai.",
        },
      ],
      recall: [
        {
          q: "Log của đối tác cho thấy họ nhận 503 mỗi khi gọi nhanh, trong khi API không có lỗi nào. Nguyên nhân dễ gặp nhất?",
          options: [
            { t: "Rate limiter từ chối nhưng chưa đặt `RejectionStatusCode`", ok: true, why: "Mặc định của `RateLimiterOptions` là 503. Phải tự đặt 429." },
            { t: "Kestrel hết thread nên tự trả 503 cho request dư", why: "Thiếu thread thì request chậm hoặc treo, không có 503 đều đặn theo tốc độ gọi." },
            { t: "Load balancer gỡ instance vì bị gọi quá nhiều", why: "Có thể xảy ra, nhưng khi đó mọi khách đều thấy 503, không riêng đối tác gọi nhanh." },
            { t: "Hàng đợi của limiter đang giữ request quá lâu", why: "Request trong hàng đợi thì chờ. Hết chỗ mới bị từ chối, và mã trả về vẫn do `RejectionStatusCode` quyết định." },
          ],
        },
        {
          q: "Endpoint xuất báo cáo tốn 2 GB RAM mỗi lần chạy. Khách gọi thưa nhưng thỉnh thoảng 15 người bấm cùng lúc làm server hết RAM. Chọn limiter nào?",
          options: [
            { t: "Concurrency limiter, giới hạn số báo cáo chạy cùng lúc", ok: true, why: "Tài nguyên cạn vì số việc chạy đồng thời, nên phải giới hạn đúng thứ đó." },
            { t: "Fixed window 15 lần mỗi phút cho toàn hệ thống", why: "15 lần vẫn có thể rơi vào cùng một giây. Cửa sổ thời gian không giới hạn số việc đang chạy." },
            { t: "Token bucket theo từng người dùng, mỗi phút một token", why: "Mỗi người chỉ bấm một lần nên không ai vượt hạn mức, và 15 báo cáo vẫn chạy cùng lúc." },
            { t: "Sliding window để làm mượt ở ranh giới cửa sổ", why: "Nó sửa chuyện dồn ở ranh giới, còn vấn đề ở đây là các việc chồng lên nhau." },
          ],
        },
      ],
    },

    "m-api-breaking": {
      can: "Nói đúng thay đổi nào làm hỏng client cũ, chạy hai phiên bản trên cùng một nghiệp vụ, và chọn ngày tắt bản cũ bằng số liệu.",
      master: ["M3", "M4"],
      minutes: 60,
      sections: [
        {
          h: "Breaking là do client quyết định",
          p: [
            "Web deploy cùng backend nên hai bên luôn khớp. App mobile nằm trên máy người dùng: bạn không biết khi nào họ cập nhật, và store cần vài ngày để duyệt. Hợp đồng API với mobile hay đối tác phải coi như API công khai.",
            "Câu hỏi đúng là “client đang chạy ngoài kia có đọc được không”, không phải “OpenAPI có đổi không”.",
          ],
          table: {
            head: ["Thay đổi", "Breaking?"],
            rows: [
              ["Thêm field vào response", "Không, nếu client bỏ qua field lạ"],
              ["Đổi kiểu, đổi tên, xóa field trong response", "Có"],
              ["Thêm field tùy chọn vào request", "Không"],
              ["Thêm field bắt buộc, siết validation của request", "Có"],
              ["Thêm giá trị mới cho enum trong response", "Thường là có. Nhiều app gặp giá trị lạ là crash"],
              ["Đổi ý nghĩa mà giữ tên: giá trước thuế thành sau thuế", "Có, và là loại tệ nhất vì không ai báo lỗi"],
            ],
          },
        },
        {
          h: "Ưu tiên thêm, đừng đổi",
          p: [
            "Phần lớn thay đổi không cần phiên bản mới. Muốn `price` có đơn vị tiền thì giữ `price` là số và thêm `priceMoney: { amount, currency }`. Client mới đọc field mới, client cũ không biết gì.",
            "Chỉ tạo v2 khi hình dạng dữ liệu thật sự khác. Mỗi phiên bản là một thứ phải test, theo dõi và sửa lỗi bảo mật trong nhiều tháng.",
          ],
        },
        {
          h: "Hai phiên bản, một nghiệp vụ",
          p: [
            "v1 và v2 chỉ khác nhau ở lớp vỏ: DTO và phần chuyển đổi. Nghiệp vụ bên trong dùng chung. Chép cả service thành `OrderServiceV2` là cách để sáu tháng sau một lỗi chỉ được sửa ở một bên.",
            "ASP.NET Core không có sẵn versioning. Gói `Asp.Versioning.Http` (Minimal API) và `Asp.Versioning.Mvc` lo phần chọn phiên bản theo URL, header hoặc query. `ReportApiVersions = true` thêm header `api-supported-versions` và `api-deprecated-versions` vào response. Chỉ có hai phiên bản với URL cố định thì `MapGroup(\"/v1\")` là đủ.",
          ],
        },
        {
          h: "Tắt bản cũ có quy trình",
          p: [
            "Hai header chuẩn để báo trước: `Deprecation: @1767225600` (RFC 9745, thời điểm Unix có `@` phía trước) và `Sunset: Wed, 01 Jul 2026 00:00:00 GMT` (RFC 8594, ngày kiểu HTTP). Hai định dạng khác nhau, rất dễ viết nhầm. Ngày Sunset không được sớm hơn ngày Deprecation.",
            "Header chỉ có ích với client có người đọc. App mobile cần thêm cơ chế **force update**: app hỏi server phiên bản tối thiểu lúc khởi động. Cơ chế này phải có sẵn **trong bản cũ**, nên hãy làm từ bản phát hành đầu tiên.",
            "Ngày tắt chọn bằng số đo: còn bao nhiêu **người dùng** và đối tác nào gọi v1. Đếm theo request dễ sai, vì một đối tác chạy một lần mỗi đêm cũng quan trọng như một nghìn người bấm cả ngày.",
          ],
        },
        {
          h: "Bắt lỗi trước khi deploy",
          p: ["Lưu file OpenAPI của bản đang chạy, rồi trong CI so với file sinh từ code mới. Công cụ như `oasdiff` chỉ ra thay đổi phá vỡ và làm build đỏ. Nó không thấy được loại đổi ý nghĩa mà giữ tên, nên vẫn cần người review."],
        },
      ],
      fix: {
        title: "Giữ field cũ, thêm field mới, client cũ gửi thiếu thì có mặc định",
        code: cs`// Trước: đổi kiểu của price và đổi tên fullName, app cũ crash
record ProductV1(int Id, Money Price, string Name);

// Sau, cách 1: chỉ thêm, không cần v2
record Product(int Id, decimal Price, Money PriceMoney, string FullName, string Name);

// Sau, cách 2: thật sự cần hình dạng mới thì hai DTO, một nghiệp vụ
var v1 = app.MapGroup("/v1");
var v2 = app.MapGroup("/v2");
v1.MapGet("/products/{id}", (int id, Catalog c) => c.Get(id) is { } p
    ? Results.Ok(new { p.Id, price = p.Price.Amount, fullName = p.Name }) : Results.NotFound());
v2.MapGet("/products/{id}", (int id, Catalog c) => c.Get(id) is { } p
    ? Results.Ok(new { p.Id, price = p.Price, name = p.Name }) : Results.NotFound());`,
        why: ["`Catalog` không biết phiên bản nào đang gọi nó. Luật giá, tồn kho, giảm giá chỉ sửa ở một chỗ."],
      },
      mistakes: [
        { wrong: "Tăng version cả API cho mỗi thay đổi nhỏ, sau một năm phải nuôi năm bản.", right: "Thêm field tùy chọn trước. Chỉ tạo bản mới khi không thể tương thích, và lên lịch tắt bản cũ ngay hôm đó." },
        { wrong: "Tắt v1 vì biểu đồ cho thấy nó chỉ còn 2% request.", right: "Xem 2% đó là ai. Đối tác chạy đối soát mỗi đêm chỉ gọi vài lần mà mất là cả tháng lệch sổ." },
      ],
      followUp: "Server coi `currency` là tùy chọn ở bản cũ và tự điền giá trị mà app cũ vẫn ngầm hiểu, ở đây là VND. Đừng để validation chung bắt buộc field này rồi mới xử lý phiên bản. Việc điền mặc định nằm ở lớp DTO của v1, còn nghiệp vụ bên trong luôn nhận đơn vị tiền rõ ràng. v2 thì bắt buộc và trả 400 khi thiếu. Nếu không thể đoán giá trị an toàn (ví dụ phải có sự đồng ý của người dùng) thì không được tự điền: trả lỗi mà app cũ hiểu được và yêu cầu cập nhật.",
      sources: [{ t: "RFC 9745: The Deprecation HTTP Response Header Field", u: "https://www.rfc-editor.org/rfc/rfc9745.html" }],
      practice: [
        {
          type: "steps",
          title: "Khai tử API thẻ thành viên bản 1",
          minutes: 20,
          brief: [
            "Chuỗi phòng gym muốn đổi API thẻ thành viên. App 4.x đang chạy với v1, app 5.x sẽ dùng bản mới. Có thêm một đối tác làm máy quét ở cửa.",
            "Mở bằng chứng, xác định thay đổi nào phá client cũ, rồi lên thứ tự và ngày tắt v1.",
          ],
          code: {
            lang: "text",
            text: `Các thay đổi định làm trên GET /cards/{id} và POST /checkins
1. response: thêm field tùy chọn photoUrl
2. response: status có thêm giá trị "FROZEN" (trước đây chỉ có ACTIVE, INACTIVE)
3. response: expiresOn "2026-12-31" đổi thành expiresAt 1798675200
4. request:  gateId trở thành bắt buộc trong POST /checkins
5. request:  pageSize tối đa giảm từ 200 xuống 50`,
          },
          evidence: [
            {
              id: "client", title: "Cách app 4.x đọc dữ liệu", key: true,
              body: `// Kotlin, app 4.3
val json = Json { ignoreUnknownKeys = true }

@Serializable data class Card(
  val id: String,
  val expiresOn: String,          // không có giá trị mặc định
  val status: CardStatus)

enum class CardStatus { ACTIVE, INACTIVE }   // giá trị lạ: ném SerializationException

// Mọi màn hình danh sách gọi với pageSize=20
// POST /checkins gửi { "cardId": "..." }`,
            },
            {
              id: "traffic", title: "Lưu lượng 7 ngày qua", key: true,
              body: `client              người dùng     request     bản API
app 5.x                 41.000   3.990.000     v2
app 4.3                  6.200     168.000     v1
app 4.1                  1.800      42.000     v1
máy quét GateCo              1          28     v1
Tổng                    49.001   4.200.028`,
            },
            {
              id: "contract", title: "Phụ lục hợp đồng với GateCo", key: true,
              body: `Điều 7. Mọi thay đổi làm gián đoạn tích hợp phải được báo bằng văn bản
trước ít nhất 90 ngày.
Ghi chú vận hành: máy quét đồng bộ danh sách thẻ 4 lần mỗi ngày.
Không đồng bộ được quá 24 giờ thì cửa chuyển sang chế độ khóa.`,
            },
            {
              id: "forecast", title: "Tốc độ người dùng rời app 4.x",
              body: `Sau khi bật nhắc cập nhật (đo ở đợt trước):
  sau 4 tuần còn khoảng 40% số người dùng bản cũ
  sau 8 tuần còn khoảng 6%
App 4.x có sẵn cơ chế force update, đọc cờ minVersion từ server.`,
            },
            {
              id: "size", title: "Kích thước response v1 và v2",
              body: `v1 trung bình 412 byte, v2 trung bình 537 byte.
p95 thời gian trả lời: v1 38 ms, v2 41 ms.`,
            },
          ],
          steps: [
            {
              kind: "many",
              q: "Những thay đổi nào làm hỏng app 4.x đang chạy trên máy người dùng?",
              options: [
                { t: "Thêm giá trị `FROZEN` cho `status`", ok: true, why: "App 4.x giải mã vào enum chỉ có hai giá trị và ném exception khi gặp giá trị lạ. OpenAPI diff thường coi đây là thay đổi nhỏ." },
                { t: "Đổi `expiresOn` thành `expiresAt` kiểu số", ok: true, why: "Vừa đổi tên vừa đổi kiểu. `expiresOn` không có giá trị mặc định nên thiếu là lỗi giải mã." },
                { t: "Bắt buộc `gateId` khi gọi `POST /checkins`", ok: true, why: "App 4.x chỉ gửi `cardId`, nên mọi lần check-in từ bản cũ sẽ nhận 400." },
                { t: "Thêm `photoUrl` vào response", why: "App đặt `ignoreUnknownKeys = true` nên bỏ qua field lạ. Thêm field tùy chọn vào response là an toàn." },
                { t: "Giảm `pageSize` tối đa xuống 50", why: "Về nguyên tắc đây là siết hợp đồng, nhưng bằng chứng cho thấy app luôn gọi 20. Cần kiểm tra thêm GateCo trước khi áp dụng, còn app 4.x thì không sao." },
              ],
            },
            {
              kind: "one",
              q: "Thẻ bị đóng băng là nghiệp vụ mới và phải chặn cửa ngay từ tuần này. v1 trả gì cho thẻ `FROZEN`?",
              options: [
                { t: "`INACTIVE`, còn v2 trả `FROZEN`", ok: true, why: "Lớp chuyển đổi của v1 đưa giá trị mới về giá trị cũ gần nghĩa nhất. App cũ chặn đúng, chỉ thiếu chi tiết lý do." },
                { t: "`FROZEN`, và nhắc người dùng cập nhật app", why: "8.000 người dùng app 4.x có thẻ bị đóng băng sẽ gặp crash trước khi kịp đọc lời nhắc." },
                { t: "`ACTIVE`, kèm field mới `frozen: true`", why: "App cũ bỏ qua field lạ nên vẫn mở cửa cho thẻ đã đóng băng. Không crash nhưng sai nghiệp vụ." },
                { t: "HTTP 409 để app hiển thị lỗi chung", why: "Đổi mã trạng thái cũng là đổi hợp đồng. App 4.x không biết 409 nghĩa là gì ở màn hình xem thẻ." },
              ],
            },
            {
              kind: "number",
              q: "Nếu tắt v1 hôm nay, bao nhiêu phần trăm người dùng app bị ảnh hưởng? (Không tính máy quét)",
              unit: "%",
              answer: 16.3,
              tolerance: 0.4,
              why: "(6.200 + 1.800) / (41.000 + 6.200 + 1.800) = 8.000 / 49.000 ≈ 16,3%.",
              traps: [
                { value: 5, tolerance: 0.3, why: "Đó là tỷ lệ theo request: 210.000 / 4,2 triệu. Người dùng bản cũ mở app ít hơn, nên đếm request làm con số trông nhỏ hơn hẳn thực tế." },
                { value: 12.7, tolerance: 0.3, why: "Bạn mới tính app 4.3. App 4.1 cũng đang gọi v1." },
              ],
            },
            {
              kind: "order",
              q: "Sắp xếp các bước từ lúc bắt đầu tới lúc xóa code v1.",
              items: [
                { t: "Deploy v2 chạy song song, v1 giữ nguyên hình dạng dữ liệu cũ", why: "App 5.x không thể phát hành khi server chưa có v2." },
                { t: "Phát hành app 5.x gọi v2 lên store", why: "Phải có bản app mới cho người dùng chuyển sang thì mới nói tới chuyện bỏ bản cũ." },
                { t: "Đo ai còn gọi v1 sau khi app 5.x đã ra: theo phiên bản app và theo đối tác", why: "Đo trước khi có app mới thì ai cũng ở v1, số liệu không nói lên gì." },
                { t: "Công bố ngày tắt dựa trên số vừa đo: header Deprecation và Sunset, văn bản gửi GateCo", why: "Ngày công bố cần số liệu, và thời hạn 90 ngày bắt đầu tính từ văn bản này." },
                { t: "Bật force update cho số app 4.x còn lại khi gần tới hạn", why: "Ép ngay từ đầu làm phiền cả những người đang tự cập nhật. Để sau khi đã báo trước, và trước lúc tắt thử." },
                { t: "Tắt thử v1 trong vài khung 15 phút và theo dõi ai kêu", why: "Tắt thử lộ ra client mà bảng đo bỏ sót, trong khi vẫn bật lại được ngay. Phải làm trước khi tắt hẳn." },
                { t: "Tắt hẳn v1, trả 410 Gone kèm link hướng dẫn", why: "Chỉ làm sau khi các lần tắt thử không còn ai bị ảnh hưởng." },
                { t: "Xóa code và test của v1", why: "Còn cần quay lại thì phải còn code. Xóa sau khi đã tắt hẳn một thời gian." },
              ],
              why: "Thêm trước, chuyển người dùng sang, đo, báo trước, tắt thử, rồi mới xóa. Mỗi bước cho phép quay lại bước trước.",
            },
            {
              kind: "one",
              q: "Bạn gửi văn bản cho GateCo và bật nhắc cập nhật ngày 02/03. Ngày sớm nhất được phép tắt hẳn v1?",
              options: [
                { t: "31/05, khi đủ 90 ngày báo trước cho GateCo", ok: true, why: "Từ 02/03 cộng 90 ngày là 31/05. Lúc đó app 4.x đã dưới 6% và force update lo phần còn lại, nên GateCo là ràng buộc cuối cùng." },
                { t: "27/04, khi app 4.x chỉ còn khoảng 6% người dùng", why: "Tám tuần là đủ cho app, nhưng GateCo chưa hết thời hạn báo trước. Cửa của họ sẽ khóa sau 24 giờ không đồng bộ." },
                { t: "30/03, khi 60% người dùng app cũ đã chuyển sang bản mới", why: "Còn hơn 3.000 người dùng và một đối tác bị ngắt, trong khi hợp đồng yêu cầu 90 ngày." },
                { t: "Khi v1 không còn request nào trong 7 ngày liên tục", why: "Nghe an toàn nhưng không có hạn cho ai cả. Máy cũ bật lại một lần là đồng hồ về 0, và v1 sống mãi." },
              ],
            },
          ],
          hints: [],
          debrief: "28 request mỗi tuần của GateCo gần như vô hình trên biểu đồ, nhưng mất chúng là khóa cửa cả chuỗi phòng gym. Bảng đo của bạn phải có cột “ai”, và người gọi API phải tự khai danh tính bằng key hoặc header phiên bản ngay từ ngày đầu.",
        },
        {
          type: "csharp",
          title: "v1 và v2 của API vé xem phim",
          minutes: 25,
          requires: "web",
          brief: [
            "Đồng nghiệp đổi hình dạng dữ liệu và deploy cho cả `/v1` lẫn `/v2`. App cũ gọi `/v1` đang crash.",
            "Sửa `TicketApi.Map` để:",
            "- `/v1` trả lại hình dạng cũ: `{ id, price: 90000, seatName: \"A1\" }`. `/v2` giữ hình dạng mới: `{ id, price: { amount, currency }, seat }`.",
            "- `POST /v1/tickets` nhận `{ seatName, price }` và hiểu ngầm là VND. `POST /v2/tickets` nhận `{ seat, amount, currency }`, thiếu `currency` thì 400.",
            "- Mọi response của `/v1`, kể cả 404, có `Deprecation` (RFC 9745) và `Sunset` (RFC 8594) lấy từ `V1Lifetime`. `/v2` không có hai header này.",
            "- Mỗi request ghi vào `VersionStats` phiên bản API và giá trị header `X-App-Version` (không có thì ghi `unknown`).",
            "Cả hai phiên bản dùng chung `TicketService`.",
          ],
          given: cs`public record Money(decimal Amount, string Currency);
public record Ticket(int Id, string Seat, Money Price);

// Nghiệp vụ dùng chung, không biết gì về phiên bản API
public class TicketService
{
    private readonly List<Ticket> _tickets = [new(1, "A1", new Money(90_000m, "VND"))];

    public Ticket? Find(int id) { lock (_tickets) return _tickets.Find(t => t.Id == id); }

    public Ticket Book(string seat, Money price)
    {
        lock (_tickets)
        {
            var ticket = new Ticket(_tickets.Count + 1, seat, price);
            _tickets.Add(ticket);
            return ticket;
        }
    }
}

public class VersionStats
{
    private readonly List<(string Api, string App)> _calls = new();
    public void Record(string api, string app) { lock (_calls) _calls.Add((api, app)); }
    public IReadOnlyList<(string Api, string App)> Calls { get { lock (_calls) return _calls.ToList(); } }
}

public static class V1Lifetime
{
    public static readonly DateTimeOffset DeprecatedAt = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
    public static readonly DateTimeOffset SunsetAt = new(2026, 7, 1, 0, 0, 0, TimeSpan.Zero);
}
`,
          starter: cs`public record BookRequest(string Seat, decimal Amount, string? Currency);

public static class TicketApi
{
    // TicketService và VersionStats đã được đăng ký singleton
    public static void Map(WebApplication app)
    {
        foreach (var version in new[] { "v1", "v2" })
        {
            var api = app.MapGroup("/" + version);

            api.MapGet("/tickets/{id:int}", (int id, TicketService tickets) =>
                tickets.Find(id) is { } t ? Results.Ok(new { t.Id, t.Price, t.Seat }) : Results.NotFound());

            api.MapPost("/tickets", (BookRequest body, TicketService tickets) =>
            {
                var t = tickets.Book(body.Seat, new Money(body.Amount, body.Currency!));
                return Results.Created($"/{version}/tickets/{t.Id}", new { t.Id, t.Price, t.Seat });
            });
        }
    }
}
`,
          tests: cs`using System.Globalization;
using System.Text.Json;

static Task<LabWeb> Start(TicketService? tickets = null, VersionStats? stats = null) => LabWeb.StartAsync(b =>
{
    b.Services.AddSingleton(tickets ?? new TicketService());
    b.Services.AddSingleton(stats ?? new VersionStats());
}, TicketApi.Map);

static JsonElement Field(LabResponse r, string name)
{
    Expect.True(r.Body.StartsWith('{') && r.Json().TryGetProperty(name, out _), $"Response thiếu field '{name}': {r.Status} {r.Body}");
    return r.Json().GetProperty(name);
}

Lab.Check("v1 vẫn trả hình dạng cũ",
    "App cũ đọc price là số và đọc seatName. Đổi kiểu hoặc đổi tên là nó crash. v1 cần DTO riêng.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.GetAsync("/v1/tickets/1");
        Expect.Equal(JsonValueKind.Number, Field(r, "price").ValueKind, "kiểu của price ở v1");
        Expect.Equal(90_000m, Field(r, "price").GetDecimal(), "price ở v1");
        Expect.Equal("A1", Field(r, "seatName").GetString(), "seatName ở v1");
    });

Lab.Check("v2 trả hình dạng mới",
    "Sửa v1 không được kéo v2 quay lại hình dạng cũ.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.GetAsync("/v2/tickets/1");
        Expect.Equal(JsonValueKind.Object, Field(r, "price").ValueKind, "kiểu của price ở v2");
        Expect.Equal("VND", Field(r, "price").GetProperty("currency").GetString(), "price.currency ở v2");
        Expect.Equal("A1", Field(r, "seat").GetString(), "seat ở v2");
    });

Lab.Check("App cũ đặt vé không gửi currency vẫn được",
    "Giá trị mặc định VND nằm ở lớp v1. Nghiệp vụ bên trong luôn phải nhận đơn vị tiền rõ ràng, không được nhận null.",
    async () =>
    {
        var tickets = new TicketService();
        await using var web = await Start(tickets);
        var r = await web.PostAsync("/v1/tickets", """{"seatName":"B2","price":75000}""");
        Expect.Equal(201, r.Status, "mã trạng thái");
        Expect.Equal(new Ticket(2, "B2", new Money(75_000m, "VND")), tickets.Find(2), "vé trong hệ thống");
        Expect.Equal(75_000m, Field(r, "price").GetDecimal(), "price trong response");
    });

Lab.Check("v2 thiếu currency thì từ chối",
    "Client mới phải nói rõ đơn vị tiền. Đoán hộ là nhận nhầm 90 USD thành 90 VND.",
    async () =>
    {
        var tickets = new TicketService();
        await using var web = await Start(tickets);
        Expect.Equal(400, (await web.PostAsync("/v2/tickets", """{"seat":"C3","amount":90}""")).Status, "mã trạng thái khi thiếu currency");
        Expect.True(tickets.Find(2) is null, "Vé vẫn được tạo dù request bị thiếu currency");
        Expect.Equal(201, (await web.PostAsync("/v2/tickets", """{"seat":"C3","amount":90,"currency":"USD"}""")).Status, "mã trạng thái khi đủ field");
        Expect.Equal(new Money(90m, "USD"), tickets.Find(2)?.Price, "giá trong hệ thống");
    });

Lab.Check("v1 báo trước ngày tắt, đúng định dạng từng header",
    "Deprecation là @ cộng số giây Unix. Sunset là ngày kiểu HTTP, định dạng 'R'. Gắn bằng endpoint filter hoặc middleware để response 404 cũng có.",
    async () =>
    {
        await using var web = await Start();
        foreach (var path in new[] { "/v1/tickets/1", "/v1/tickets/999" })
        {
            var r = await web.GetAsync(path);
            Expect.Equal("@1767225600", r.Header("Deprecation"), $"Deprecation của {path}");
            Expect.Equal("Wed, 01 Jul 2026 00:00:00 GMT", r.Header("Sunset"), $"Sunset của {path}");
        }
        Expect.Equal(404, (await web.GetAsync("/v1/tickets/999")).Status, "mã trạng thái của vé không tồn tại");
        Expect.True((await web.GetAsync("/v2/tickets/1")).Header("Deprecation") is null, "v2 không được có header Deprecation");
    });

Lab.Check("Biết được ai còn dùng bản nào",
    "Không đo thì không chọn được ngày tắt. Ghi cả request bị lỗi, vì client lỗi vẫn là client đang dùng v1.",
    async () =>
    {
        var stats = new VersionStats();
        await using var web = await Start(stats: stats);
        await web.GetAsync("/v1/tickets/1", "X-App-Version: 4.1");
        await web.GetAsync("/v1/tickets/999", "X-App-Version: 4.3");
        await web.GetAsync("/v2/tickets/1");
        Expect.Sequence([("v1", "4.1"), ("v1", "4.3"), ("v2", "unknown")], stats.Calls, "các lần gọi đã ghi");
    });

Lab.Done();
`,
          solution: cs`using System.Globalization;

// Mỗi phiên bản một bộ DTO, đặt cạnh nhau để thấy ngay khác chỗ nào
public record BookV1(string SeatName, decimal Price);
public record TicketV1(int Id, decimal Price, string SeatName);
public record BookV2(string Seat, decimal Amount, string? Currency);
public record TicketV2(int Id, Money Price, string Seat);

public static class TicketApi
{
    public static void Map(WebApplication app)
    {
        var v1 = Version(app, "v1").AddEndpointFilter(async (ctx, next) =>
        {
            var headers = ctx.HttpContext.Response.Headers;
            headers["Deprecation"] = $"@{V1Lifetime.DeprecatedAt.ToUnixTimeSeconds()}";
            headers["Sunset"] = V1Lifetime.SunsetAt.ToString("R", CultureInfo.InvariantCulture);
            return await next(ctx);
        });
        v1.MapGet("/tickets/{id:int}", (int id, TicketService tickets) =>
            tickets.Find(id) is { } t ? Results.Ok(ToV1(t)) : Results.NotFound());
        v1.MapPost("/tickets", (BookV1 body, TicketService tickets) =>
        {
            // App cũ chưa từng biết tới currency; điều nó ngầm hiểu được viết ra ở đúng chỗ này
            var t = tickets.Book(body.SeatName, new Money(body.Price, "VND"));
            return Results.Created($"/v1/tickets/{t.Id}", ToV1(t));
        });

        var v2 = Version(app, "v2");
        v2.MapGet("/tickets/{id:int}", (int id, TicketService tickets) =>
            tickets.Find(id) is { } t ? Results.Ok(ToV2(t)) : Results.NotFound());
        v2.MapPost("/tickets", (BookV2 body, TicketService tickets) =>
        {
            if (string.IsNullOrWhiteSpace(body.Currency))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["currency"] = ["Bắt buộc, ví dụ VND."] });
            var t = tickets.Book(body.Seat, new Money(body.Amount, body.Currency));
            return Results.Created($"/v2/tickets/{t.Id}", ToV2(t));
        });
    }

    private static RouteGroupBuilder Version(WebApplication app, string version) =>
        app.MapGroup("/" + version).AddEndpointFilter(async (ctx, next) =>
        {
            var appVersion = ctx.HttpContext.Request.Headers["X-App-Version"].ToString();
            ctx.HttpContext.RequestServices.GetRequiredService<VersionStats>().Record(version, appVersion.Length > 0 ? appVersion : "unknown");
            return await next(ctx);
        });

    private static TicketV1 ToV1(Ticket t) => new(t.Id, t.Price.Amount, t.Seat);
    private static TicketV2 ToV2(Ticket t) => new(t.Id, t.Price, t.Seat);
}
`,
          hints: [
            "Bỏ vòng `foreach`: hai nhóm route nay khác nhau thật. Viết DTO riêng cho mỗi phiên bản, còn việc chung (đếm, gắn header) đưa vào `AddEndpointFilter` của nhóm.",
          ],
          debrief: "Endpoint filter chỉ chạy khi request khớp một route và đọc được body. Request tới `/v1/abc` không tồn tại hoặc gửi JSON hỏng sẽ không có header và cũng không được đếm. Muốn bao hết thì dùng middleware với `UseWhen(ctx => ctx.Request.Path.StartsWithSegments(\"/v1\"), …)`. Trong dự án thật, `VersionStats` nên là một `Counter` của `System.Diagnostics.Metrics` có tag phiên bản, và số người dùng khác nhau thì đếm từ log.",
        },
      ],
      recall: [
        {
          q: "Response cũ là `{ total: 120000 }` với giá đã gồm thuế. Bản mới giữ nguyên tên `total` nhưng tính trước thuế, thêm `tax`. Đánh giá nào đúng?",
          options: [
            { t: "Breaking, và nguy hiểm hơn đổi tên vì không client nào báo lỗi", ok: true, why: "Client cũ vẫn đọc được số và hiển thị sai tiền. Đổi tên ít nhất còn gây lỗi để phát hiện." },
            { t: "Không breaking, vì tên và kiểu của `total` không thay đổi gì cả", why: "Hợp đồng gồm cả ý nghĩa. Công cụ so OpenAPI không thấy loại này nên càng cần người review." },
            { t: "Không breaking, vì client đọc được thêm `tax` để tự cộng lại", why: "Client cũ không biết `tax` tồn tại, nên không cộng gì cả." },
            { t: "Chỉ breaking với đối tác, còn app của mình thì tự sửa được", why: "App đã cài trên máy người dùng cũng là client bên ngoài tầm kiểm soát của bạn." },
          ],
        },
        {
          q: "Header nào viết đúng chuẩn để báo API ngừng khuyến khích dùng từ 01/01/2026?",
          options: [
            { t: "`Deprecation: @1767225600`", ok: true, why: "RFC 9745 dùng kiểu Date của structured field: dấu `@` rồi số giây Unix." },
            { t: "`Deprecation: true`", why: "Bản nháp cũ của chuẩn cho phép giá trị này, bản RFC chính thức thì yêu cầu ngày." },
            { t: "`Deprecation: Thu, 01 Jan 2026 00:00:00 GMT`", why: "Đó là định dạng của `Sunset`. Hai header dùng hai kiểu ngày khác nhau." },
            { t: "`Deprecation: 2026-01-01`", why: "Ngày ISO không phải kiểu Date của structured field." },
          ],
        },
      ],
    },

    "m-background-email": {
      can: "Tách việc gửi email, SMS ra khỏi request mà không mất việc nào khi process chết, và làm cho lần gửi trùng trở nên vô hại.",
      master: ["M2"],
      minutes: 60,
      sections: [
        {
          h: "Task.Run hỏng ở ba chỗ",
          list: [
            "**Mất việc.** Task chỉ nằm trong RAM. Khi tắt, host chờ request đang chạy và các `IHostedService`. Nó không biết gì về task bạn thả trôi.",
            "**Mất lỗi.** Không ai `await` nên exception không đi tới đâu. Mail server từ chối 200 email, log vẫn sạch.",
            "**Dùng đồ đã bị dọn.** `_mail` hay `DbContext` là scoped, bị dispose khi request xong. Task chạy sau đó gặp `ObjectDisposedException`, lúc có lúc không.",
          ],
          p: ["Trên máy dev bạn không bao giờ thấy lỗi này, vì bạn không tắt app đúng 50 mili giây sau khi bấm đặt hàng."],
        },
        {
          h: "Được phép mất hay không",
          p: ["Đây là câu hỏi quyết định thiết kế. Hỏi người làm nghiệp vụ, đừng tự đoán."],
          table: {
            head: ["Cách làm", "Process chết thì", "Dùng khi"],
            rows: [
              ["`Channel<T>` + `BackgroundService`", "Mất những gì còn trong hàng đợi", "Làm nóng cache, đếm lượt xem"],
              ["Bảng việc cần làm trong database (outbox)", "Không mất", "Email xác nhận, SMS, hóa đơn"],
              ["Hangfire, Quartz với kho lưu trong DB", "Không mất, có sẵn retry và màn hình theo dõi", "Nhiều loại job, có lịch chạy"],
              ["RabbitMQ, Kafka, Service Bus", "Không mất **sau khi** broker đã nhận", "Việc do service khác xử lý"],
            ],
          },
          after: ["Đẩy thẳng lên RabbitMQ sau `SaveChanges` vẫn còn khe hở: process chết giữa hai lệnh thì đơn có mà message không có. Hangfire cũng vậy nếu `Enqueue` không nằm chung transaction với đơn hàng."],
        },
        {
          h: "Ghi việc cần làm cùng transaction",
          p: [
            "Outbox là một bảng bình thường, ví dụ `email_outbox`. Khi tạo đơn, bạn thêm một dòng “cần gửi email” trong **cùng một `SaveChanges`**. Hai dòng cùng có hoặc cùng không, database lo việc đó.",
            "Một worker chạy nền đọc các dòng chưa gửi, gửi đi rồi đánh dấu. Process chết lúc nào cũng được: dòng chưa đánh dấu vẫn nằm đó, lần chạy sau làm tiếp.",
          ],
          code: cs`public class EmailWorker(IServiceScopeFactory scopes, ILogger<EmailWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(5));
        while (await timer.WaitForNextTickAsync(stop))
        {
            try
            {
                // Mỗi lượt một scope, vì DbContext là scoped còn worker là singleton
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<EmailSender>().RunOnceAsync(stop);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "Một lượt gửi email bị lỗi, thử lại ở lượt sau");
            }
        }
    }
}`,
          after: ["Khối `catch` này bắt buộc phải có. Từ .NET 6, một exception thoát ra khỏi `ExecuteAsync` sẽ dừng cả host."],
        },
        {
          h: "Gửi trùng là chuyện chắc chắn xảy ra",
          p: [
            "Gửi email và ghi “đã gửi” là hai hệ thống khác nhau. Chết ở giữa thì lần sau gửi lại. Đổi thứ tự, đánh dấu trước rồi mới gửi, thì chết ở giữa là mất email. Bạn phải chọn một trong hai, và với email xác nhận thì gửi trùng đỡ hại hơn.",
            "Làm cho lần trùng vô hại: gửi kèm một **khóa khử trùng ổn định**, ví dụ mã dòng outbox. Nhiều nhà cung cấp email và SMS nhận khóa này và bỏ qua lần thứ hai. Khóa phải giống hệt ở mọi lần thử, nên `Guid.NewGuid()` lúc gửi là vô dụng.",
          ],
        },
        {
          h: "Thử lại có kỷ luật",
          p: [
            "Mỗi dòng cần: số lần đã thử, thời điểm thử tiếp, lỗi gần nhất. Lỗi thì lùi dần: 1 phút, 2 phút, 4 phút. Quá số lần thì đánh dấu thất bại và báo người xem, đừng thử mãi mãi.",
            "Một dòng hỏng không được chặn các dòng sau. Và lưu trạng thái **sau từng dòng**, không gom tới cuối: gom 100 dòng rồi chết ở dòng 99 là gửi lại 98 email.",
          ],
        },
      ],
      fix: {
        title: "Đặt hàng và ghi việc cần gửi trong một lần SaveChanges",
        code: cs`[HttpPost]
public async Task<IActionResult> Place(OrderDto dto, CancellationToken ct)
{
    var order = Order.From(dto);
    _db.Orders.Add(order);
    _db.EmailOutbox.Add(new OutboxEmail
    {
        Order = order,                 // dùng navigation, EF tự điền OrderId khi lưu
        To = dto.Email,
        Template = "order-confirmed",
        NextTryAt = _clock.GetUtcNow().UtcDateTime,
    });
    await _db.SaveChangesAsync(ct);    // một transaction: có đơn là có việc gửi email
    return Accepted(new { order.Id });
}`,
        why: ["Một lần `SaveChangesAsync` tự nằm trong một transaction. Gọi hai lần (lần đầu để lấy `Id`) mà không mở transaction là mở lại khe hở."],
      },
      mistakes: [
        { wrong: "Thêm `try/catch` có log vào trong `Task.Run` rồi coi là xong.", right: "Bạn thấy được lỗi, nhưng việc vẫn mất khi deploy. Việc không được mất phải nằm trong database trước khi trả lời client." },
        { wrong: "Chạy worker trên 4 replica, cả 4 cùng đọc một dòng và gửi 4 email.", right: "Giành quyền trước khi gửi: `UPDATE … SET LockedUntil = … WHERE Id = @id AND LockedUntil < @now` rồi xem số dòng bị đổi, hoặc `FOR UPDATE SKIP LOCKED` trên PostgreSQL." },
      ],
      followUp: "Lần chạy sau thấy dòng vẫn chưa đánh dấu nên gửi lại, khách nhận hai email. Không có cách nào tránh hẳn, vì mail server và database không chung transaction. Bạn làm cho nó vô hại: gửi kèm khóa khử trùng cố định là mã dòng outbox để nhà cung cấp bỏ qua lần hai. Nhà cung cấp không hỗ trợ thì ghi “bắt đầu gửi” trước, và khi khởi động lại thấy dòng dở thì hỏi trạng thái trước khi gửi lại. Với email xác nhận, trùng một lần hiếm hoi là chấp nhận được. Với việc trừ tiền thì không, phải dùng idempotency key.",
      practice: [
        {
          type: "csharp",
          title: "SMS nhắc lịch khám bị mất",
          minutes: 35,
          requires: "ef",
          brief: [
            "Phòng khám gửi SMS xác nhận khi bệnh nhân đặt lịch. Mỗi lần deploy lại có người không nhận được tin. Lần khác, một số điện thoại sai làm cả loạt tin phía sau không gửi.",
            "Viết lại `BookingService` và `SmsWorker`, dùng bảng `SmsJobs` có sẵn:",
            "- `BookAsync` lưu lịch khám và việc gửi SMS cùng có hoặc cùng không. Method này không gọi cổng SMS.",
            "- `RunOnceAsync` gửi các tin tới hạn chưa gửi, đánh dấu `SentAt`, trả về số tin gửi thành công.",
            "- Process chết lúc nào thì lần chạy sau cũng làm tiếp được. Tin có thể gửi lại, nhưng `dedupKey` phải giống lần trước để nhà mạng khử trùng.",
            "- Tin lỗi: tăng `Attempts`, ghi `LastError`, lùi `NextTryAt` xa dần. Lỗi lần thứ 5 thì đặt `FailedAt` và không thử nữa. Tin khác vẫn được gửi.",
            "- App đang tắt (token bị hủy) thì dừng lại, không tính là một lần lỗi.",
          ],
          given: cs`using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

public class Appointment
{
    public int Id { get; set; }
    public string Patient { get; set; } = "";
    public string Phone { get; set; } = "";
    public DateTime At { get; set; }
}

public class SmsJob
{
    public int Id { get; set; }
    public int AppointmentId { get; set; }
    public Appointment? Appointment { get; set; }
    public string Phone { get; set; } = "";
    public string Text { get; set; } = "";
    public int Attempts { get; set; }
    public DateTime NextTryAt { get; set; }      // UTC
    public DateTime? SentAt { get; set; }
    public DateTime? FailedAt { get; set; }      // đã bỏ cuộc, chờ người xem
    public string? LastError { get; set; }
}

public class ClinicDb(DbContextOptions<ClinicDb> options, Crash crash) : DbContext(options)
{
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<SmsJob> SmsJobs => Set<SmsJob>();
    protected override void OnConfiguring(DbContextOptionsBuilder b) => b.AddInterceptors(new CrashCommands(crash), new CrashCommits(crash));
}

public interface ISmsGateway
{
    // Hai lần gọi cùng dedupKey thì bệnh nhân chỉ nhận một tin
    Task SendAsync(string phone, string text, string dedupKey, CancellationToken ct);
}
` + CRASH,
          starter: cs`public class BookingService(ClinicDb db, ISmsGateway sms, TimeProvider clock)
{
    public async Task<int> BookAsync(string patient, string phone, DateTime at)
    {
        var appointment = new Appointment { Patient = patient, Phone = phone, At = at };
        db.Appointments.Add(appointment);
        await db.SaveChangesAsync();

        _ = Task.Run(() => sms.SendAsync(phone, $"Lịch khám của {patient} lúc {at:HH:mm dd/MM}", Guid.NewGuid().ToString(), default));
        return appointment.Id;
    }
}

public class SmsWorker(ClinicDb db, ISmsGateway sms, TimeProvider clock)
{
    public async Task<int> RunOnceAsync(CancellationToken ct = default)
    {
        var jobs = await db.SmsJobs.Where(j => j.SentAt == null).ToListAsync(ct);
        foreach (var job in jobs)
        {
            await sms.SendAsync(job.Phone, job.Text, Guid.NewGuid().ToString(), ct);
            job.SentAt = clock.GetUtcNow().UtcDateTime;
        }
        await db.SaveChangesAsync(ct);
        return jobs.Count;
    }
}
`,
          tests: cs`Lab.Check("Đặt lịch xong thì có việc gửi SMS nằm trong database",
    "Việc cần làm phải được ghi bền vững. BookAsync chỉ ghi vào SmsJobs, còn gửi là việc của SmsWorker.",
    async () =>
    {
        using var clinic = new Clinic();
        await clinic.Book("An", "0901");
        await Task.Delay(100);
        Expect.Equal(0, clinic.Gateway.Calls.Count, "số lần gọi cổng SMS trong lúc đặt lịch");
        var job = clinic.Db.Read(d => d.SmsJobs.SingleOrDefault());
        Expect.True(job is not null, "Không có dòng nào trong SmsJobs");
        Expect.Equal("0901", job!.Phone, "số điện thoại");
        Expect.Equal(clinic.Db.Read(d => d.Appointments.Single().Id), job.AppointmentId, "AppointmentId");
    });

Lab.Check("Chết ở bất kỳ lệnh ghi nào: lịch và SMS cùng có hoặc cùng không",
    "SaveChanges hai lần để lấy Id là có khe hở ở giữa. Gán navigation Appointment = appointment rồi SaveChanges một lần, hoặc mở transaction bao cả hai.",
    async () =>
    {
        for (var n = 1; n <= 4; n++)
        {
            using var clinic = new Clinic();
            clinic.Crash.KillAtWrite = n;
            try { await clinic.Book("An", "0901"); } catch (Exception) when (clinic.Crash.Dead) { }
            clinic.Crash.Restart();
            var (appointments, jobs) = clinic.Db.Read(d => (d.Appointments.Count(), d.SmsJobs.Count()));
            Expect.Equal(appointments, jobs, $"số việc SMS khi có {appointments} lịch khám, process chết ở lệnh ghi thứ {n}");
        }
    });

Lab.Check("Gửi rồi thì đánh dấu, lần sau không gửi lại",
    "Kiểm tra SentAt được lưu xuống database chứ không chỉ gán trên object.",
    async () =>
    {
        using var clinic = new Clinic();
        await clinic.Book("An", "0901");
        await clinic.Book("Bình", "0902");
        Expect.Equal(2, await clinic.Work(), "số tin gửi được ở lượt đầu");
        Expect.Equal(0, await clinic.Work(), "số tin gửi được ở lượt hai");
        Expect.Equal(2, clinic.Gateway.Calls.Count, "tổng số lần gọi cổng SMS");
    });

Lab.Check("Chết sau khi gửi, trước khi đánh dấu: bệnh nhân vẫn chỉ nhận một tin",
    "Gọi lại là không tránh được. dedupKey phải suy ra từ chính công việc (mã dòng SmsJob), để lần gọi thứ hai mang đúng khóa cũ. Guid.NewGuid() cho khóa mới mỗi lần.",
    async () =>
    {
        using var clinic = new Clinic();
        await clinic.Book("An", "0901");
        clinic.Crash.Restart();
        clinic.Crash.KillAtWrite = 1;
        try { await clinic.Work(); } catch (Exception) when (clinic.Crash.Dead) { }
        clinic.Crash.Restart();
        clinic.Clock.Advance(TimeSpan.FromHours(1));
        await clinic.Work();
        Expect.Equal(2, clinic.Gateway.Calls.Count, "số lần gọi cổng SMS");
        Expect.Equal(1, clinic.Gateway.Received("0901"), "số tin An nhận được");
        Expect.Equal(0, clinic.Db.Read(d => d.SmsJobs.Count(j => j.SentAt == null)), "số tin chưa đánh dấu");
    });

Lab.Check("Chết giữa loạt tin thì chỉ gửi lại đúng một tin",
    "Lưu trạng thái sau từng tin. Gom tới cuối vòng lặp mới SaveChanges thì chết ở tin cuối là cả loạt bị gửi lại.",
    async () =>
    {
        using var clinic = new Clinic();
        foreach (var p in new[] { "0901", "0902", "0903" }) await clinic.Book("BN", p);
        clinic.Crash.Restart();
        clinic.Crash.KillAtWrite = 2;
        try { await clinic.Work(); } catch (Exception) when (clinic.Crash.Dead) { }
        clinic.Crash.Restart();
        clinic.Clock.Advance(TimeSpan.FromHours(1));
        await clinic.Work();
        Expect.Equal(4, clinic.Gateway.Calls.Count, "tổng số lần gọi cổng SMS cho 3 tin");
        foreach (var p in new[] { "0901", "0902", "0903" }) Expect.Equal(1, clinic.Gateway.Received(p), $"số tin {p} nhận được");
    });

Lab.Check("Một số điện thoại sai không chặn các tin khác",
    "Bắt exception quanh từng tin, không quanh cả vòng lặp. Ghi lại Attempts, LastError và lùi NextTryAt.",
    async () =>
    {
        using var clinic = new Clinic();
        foreach (var p in new[] { "0901", "sai", "0903" }) await clinic.Book("BN", p);
        Expect.Equal(2, await clinic.Work(), "số tin gửi được");
        var bad = clinic.Db.Read(d => d.SmsJobs.Single(j => j.Phone == "sai"));
        Expect.Equal(1, bad.Attempts, "Attempts của tin lỗi");
        Expect.True(!string.IsNullOrEmpty(bad.LastError), "LastError của tin lỗi đang trống");
        Expect.True(bad.NextTryAt > clinic.Clock.GetUtcNow().UtcDateTime, "NextTryAt của tin lỗi chưa được lùi lại");
        await clinic.Work();
        Expect.Equal(1, clinic.Gateway.Calls.Count(c => c.Phone == "sai"), "số lần gọi cho tin lỗi khi chưa tới hạn thử lại");
    });

Lab.Check("Thử lại thưa dần, lỗi 5 lần thì dừng và đánh dấu",
    "Khoảng chờ sau phải dài hơn khoảng chờ trước. Sau lần lỗi thứ 5, đặt FailedAt và loại tin này khỏi câu truy vấn.",
    async () =>
    {
        using var clinic = new Clinic();
        await clinic.Book("BN", "sai");
        var waits = new List<TimeSpan>();
        for (var i = 1; i <= 8; i++)
        {
            await clinic.Work();
            var job = clinic.Db.Read(d => d.SmsJobs.Single());
            if (job.FailedAt is not null) break;
            waits.Add(job.NextTryAt - clinic.Clock.GetUtcNow().UtcDateTime);
            clinic.Clock.Advance(TimeSpan.FromDays(1));
        }
        for (var i = 1; i < waits.Count; i++) Expect.True(waits[i] > waits[i - 1], $"Khoảng chờ thứ {i + 1} ({waits[i]}) phải dài hơn khoảng trước ({waits[i - 1]})");
        clinic.Clock.Advance(TimeSpan.FromDays(30));
        await clinic.Work();
        Expect.Equal(5, clinic.Gateway.Calls.Count, "tổng số lần thử");
        Expect.True(clinic.Db.Read(d => d.SmsJobs.Single().FailedAt) is not null, "FailedAt vẫn trống sau 5 lần lỗi");
    });

Lab.Check("App đang tắt thì không tính là lỗi",
    "Khi ct bị hủy, SendAsync ném OperationCanceledException. Đó là lệnh dừng, không phải lỗi của tin nhắn. Để nó đi ra ngoài và đừng tăng Attempts.",
    async () =>
    {
        using var clinic = new Clinic();
        await clinic.Book("An", "0901");
        using var stop = new CancellationTokenSource();
        clinic.Gateway.OnSend = () => stop.Cancel();
        try { await clinic.Work(stop.Token); } catch (OperationCanceledException) { }
        clinic.Gateway.OnSend = null;
        var job = clinic.Db.Read(d => d.SmsJobs.Single());
        Expect.Equal(0, job.Attempts, "Attempts sau khi app tắt");
        Expect.True(job.SentAt is null, "SentAt phải còn trống");
        Expect.Equal(1, await clinic.Work(), "số tin gửi được sau khi app chạy lại");
    });

Lab.Done();

// Một phòng khám cho mỗi tiêu chí: database riêng, cổng SMS giả, đồng hồ chỉnh được
sealed class Clinic : IDisposable
{
    public Crash Crash { get; } = new();
    public FakeGateway Gateway { get; } = new();
    public ManualClock Clock { get; } = new();
    public LabDb<ClinicDb> Db { get; }
    public Clinic() => Db = LabDb<ClinicDb>.Memory(o => new ClinicDb(o, Crash));

    public async Task<int> Book(string patient, string phone)
    {
        await using var db = Db.New();
        return await new BookingService(db, Gateway, Clock).BookAsync(patient, phone, new DateTime(2026, 12, 30, 9, 0, 0));
    }

    public async Task<int> Work(CancellationToken ct = default)
    {
        await using var db = Db.New();
        return await new SmsWorker(db, Gateway, Clock).RunOnceAsync(ct);
    }

    public void Dispose() => Db.Dispose();
}

sealed class FakeGateway : ISmsGateway
{
    public List<(string Phone, string Key)> Calls { get; } = new();
    public Action? OnSend { get; set; }
    public int Received(string phone) { lock (Calls) return Calls.Where(c => c.Phone == phone).Select(c => c.Key).Distinct().Count(); }

    public Task SendAsync(string phone, string text, string dedupKey, CancellationToken ct)
    {
        OnSend?.Invoke();
        ct.ThrowIfCancellationRequested();
        lock (Calls) Calls.Add((phone, dedupKey));
        return phone == "sai" ? throw new HttpRequestException("Số điện thoại không hợp lệ") : Task.CompletedTask;
    }
}

sealed class ManualClock : TimeProvider
{
    private DateTimeOffset _now = new(2026, 12, 26, 8, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => _now;
    public void Advance(TimeSpan by) => _now += by;
}
`,
          solution: cs`public class BookingService(ClinicDb db, ISmsGateway sms, TimeProvider clock)
{
    private readonly ISmsGateway _sms = sms;   // không dùng khi đặt lịch, gửi là việc của SmsWorker

    public async Task<int> BookAsync(string patient, string phone, DateTime at)
    {
        var appointment = new Appointment { Patient = patient, Phone = phone, At = at };
        db.SmsJobs.Add(new SmsJob
        {
            Appointment = appointment,   // EF lưu cả hai và tự điền AppointmentId
            Phone = phone,
            Text = $"Lịch khám của {patient} lúc {at:HH:mm dd/MM}",
            NextTryAt = clock.GetUtcNow().UtcDateTime,
        });
        await db.SaveChangesAsync();     // một transaction duy nhất
        return appointment.Id;
    }
}

public class SmsWorker(ClinicDb db, ISmsGateway sms, TimeProvider clock)
{
    private const int MaxAttempts = 5;

    public async Task<int> RunOnceAsync(CancellationToken ct = default)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var jobs = await db.SmsJobs
            .Where(j => j.SentAt == null && j.FailedAt == null && j.NextTryAt <= now)
            .OrderBy(j => j.NextTryAt).ThenBy(j => j.Id)
            .Take(100)
            .ToListAsync(ct);

        var sent = 0;
        foreach (var job in jobs)
        {
            try
            {
                await sms.SendAsync(job.Phone, job.Text, $"sms-{job.Id}", ct);   // khóa cố định theo dòng
                job.SentAt = clock.GetUtcNow().UtcDateTime;
                sent++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
            {
                job.Attempts++;
                job.LastError = ex.Message;
                job.NextTryAt = now + TimeSpan.FromMinutes(Math.Pow(2, job.Attempts));   // 2, 4, 8, 16 phút
                if (job.Attempts >= MaxAttempts) job.FailedAt = now;
            }
            // Tin đã gửi thì phải ghi lại bằng được, kể cả khi app đang tắt
            await db.SaveChangesAsync(CancellationToken.None);
        }
        return sent;
    }
}
`,
          hints: [
            "Làm `BookAsync` trước: `SmsJob` có navigation `Appointment`, gán object chưa lưu vào đó rồi gọi `SaveChangesAsync` một lần. Với `RunOnceAsync`, hỏi: nếu process chết ngay sau dòng này thì lần sau thấy gì trong database?",
          ],
          debrief: "`catch … when (… || !ct.IsCancellationRequested)` tách hai loại hủy. Token của app bị hủy thì đi ra ngoài. Còn `HttpClient` hết giờ cũng ném `TaskCanceledException`, nhưng đó là lỗi của lần gửi và phải được tính. Worker này chỉ an toàn khi chạy một bản. Chạy nhiều replica thì cần thêm bước giành quyền từng dòng, bạn sẽ làm ở module Distributed của Senior.",
        },
      ],
      recall: [
        {
          q: "Bạn chuyển từ `Task.Run` sang `Channel<T>` và `BackgroundService`. Deploy còn mất email không?",
          options: [
            { t: "Còn, với những việc đang nằm trong channel lúc process tắt", ok: true, why: "Channel nằm trong RAM. Nó chữa được chuyện scope và exception, không chữa được chuyện process chết." },
            { t: "Không, vì host chờ `BackgroundService` làm hết hàng đợi rồi mới tắt", why: "Host chỉ chờ trong `ShutdownTimeout`, và chỉ khi worker của bạn chủ động làm nốt. Bị kill hoặc mất điện thì không có gì chờ." },
            { t: "Không, vì channel được ghi xuống đĩa khi process nhận tín hiệu tắt", why: "`Channel<T>` không có cơ chế lưu trữ nào." },
            { t: "Còn, và mất nhiều hơn `Task.Run` vì phải xếp hàng", why: "Số việc mất phụ thuộc số việc đang chờ, nhưng `Task.Run` còn mất cả exception và dùng nhầm scope. Channel vẫn tốt hơn." },
          ],
        },
        {
          q: "Worker gửi email dùng khóa khử trùng `$\"{email}-{DateTime.UtcNow:yyyyMMdd}\"`. Vấn đề là gì?",
          options: [
            { t: "Khách đặt hai đơn trong ngày chỉ nhận một email", ok: true, why: "Khóa phải định danh đúng một công việc. Hai đơn khác nhau trùng khóa thì email thứ hai bị coi là gửi trùng." },
            { t: "Khóa quá dài so với giới hạn của nhà cung cấp email", why: "Chuỗi này ngắn. Vấn đề nằm ở ý nghĩa của khóa." },
            { t: "Mỗi lần thử lại sinh ra một khóa mới nên không khử được trùng", why: "Trong cùng một ngày khóa không đổi. Nó chỉ đổi khi thử lại qua nửa đêm, đó là lỗi phụ." },
            { t: "Không có vấn đề, vì email là duy nhất cho mỗi khách", why: "Một khách có nhiều đơn. Khóa cần gắn với đơn hoặc với dòng outbox." },
          ],
        },
      ],
    },

    "m-idempotency": {
      can: "Viết API trừ tiền mà 10 request trùng nhau rơi vào hai server cùng lúc vẫn chỉ trừ một lần và trả cùng một kết quả.",
      master: ["M2"],
      minutes: 65,
      sections: [
        {
          h: "Ai được quyền nói hai request là một",
          p: [
            "Server không đoán được. Hai lần chuyển 200.000 cho cùng một người trong 10 giây có thể là bấm trùng, cũng có thể là hai lần thật. Chỉ client biết ý định của nó.",
            "Client sinh một **Idempotency-Key** (thường là UUID) cho mỗi **ý định** thanh toán, lưu lại, và gửi đúng khóa đó trong mọi lần thử. Bấm nút lần mới, sau khi lần trước đã có kết quả, thì sinh khóa mới. Sinh khóa trong hàm gửi HTTP là sai: mỗi lần retry thành một ý định khác.",
          ],
        },
        {
          h: "Bốn trường hợp server phải xử lý",
          table: {
            head: ["Tình huống", "Trả về"],
            rows: [
              ["Khóa mới", "Làm việc, lưu kết quả cùng khóa"],
              ["Khóa cũ, đã xong, cùng nội dung", "Trả lại nguyên kết quả đã lưu"],
              ["Khóa cũ, đang làm dở", "409, hoặc chờ rồi trả kết quả"],
              ["Khóa cũ, **nội dung khác**", "422. Đây là lỗi của client, trả kết quả cũ sẽ giấu mất lỗi"],
              ["Thiếu khóa", "400"],
            ],
          },
          after: [
            "Các mã trên theo bản nháp chuẩn của IETF (`draft-ietf-httpapi-idempotency-key-header`, bản 09 tháng 11/2026, chưa thành RFC). Muốn biết nội dung khác hay giống thì lưu thêm hash của body.",
          ],
        },
        {
          h: "Giành khóa bằng INSERT, không phải bằng SELECT",
          p: [
            "`SELECT` thấy chưa có rồi mới `INSERT` thì hai request cùng thấy “chưa có”. Hãy để unique index quyết định: cứ `INSERT` thẳng, đúng một request thành công, request kia nhận lỗi trùng khóa rồi quay sang đọc kết quả.",
            "Khi việc cần làm nằm **cùng một database**, cách gọn nhất là đặt cả ba thứ vào một transaction: chèn khóa, trừ tiền, lưu response. Chết giữa chừng thì rollback hết, khóa cũng biến mất, client gọi lại là làm lại từ đầu. Không có trạng thái dở dang nào để dọn.",
            "Request trùng tới lúc đó sẽ chờ ở lệnh `INSERT` cho tới khi transaction đầu xong. SQL Server và PostgreSQL đều làm vậy với unique index.",
          ],
        },
        {
          h: "Khi có hệ thống bên ngoài",
          p: [
            "Gọi cổng thanh toán mất vài giây và không rollback được. Giữ transaction mở suốt lúc gọi HTTP là chiếm connection và khóa. Lúc này phải chia ba bước: commit dòng `Pending`, gọi cổng bên ngoài với **mã tham chiếu cố định** của mình, rồi commit kết quả.",
            "Chết ở giữa sẽ để lại dòng `Pending`. Phải có một tiến trình đối soát hỏi cổng thanh toán theo mã tham chiếu rồi chốt lại. Project cuối module làm đúng phần này.",
          ],
        },
        {
          h: "Những chi tiết hay bị quên",
          list: [
            "Khóa thuộc về một khách: unique trên `(CustomerId, Key)`. Chỉ unique trên `Key` thì khách B gửi trùng khóa của khách A sẽ nhận được response của A.",
            "Lưu cả lỗi nghiệp vụ như “không đủ tiền”. Lỗi hệ thống (500) thì không lưu, để client thử lại được.",
            "Khóa có hạn, thường 24 giờ tới vài ngày, dài hơn thời gian client còn có thể gọi lại. Có job dọn.",
            "Đừng để khóa trong `IMemoryCache`. Retry thường rơi vào instance khác, nhất là khi instance đầu vừa chết.",
          ],
          p: ["Kể cả đã có idempotency key, phép trừ tiền vẫn phải an toàn với hai **khóa khác nhau** chạy cùng lúc: dùng `UPDATE … WHERE Balance >= @amount`, không đọc ra rồi trừ."],
        },
      ],
      fix: {
        title: "Khóa, tiền và kết quả trong một transaction",
        code: cs`app.MapPost("/transfers", async (HttpRequest http, TransferRequest body, BankDb db, CancellationToken ct) =>
{
    var key = http.Headers["Idempotency-Key"].ToString();
    if (key is "") return Results.Problem(statusCode: 400, title: "Thiếu Idempotency-Key");
    var hash = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(body)));

    await using var tx = await db.Database.BeginTransactionAsync(ct);
    var record = new IdempotentCall { CustomerId = http.CustomerId(), Key = key, BodyHash = hash };
    db.Add(record);
    try { await db.SaveChangesAsync(ct); }              // unique index chọn ra một người thắng
    catch (DbUpdateException)
    {
        await tx.RollbackAsync(ct);
        db.ChangeTracker.Clear();
        var done = await db.Calls.SingleOrDefaultAsync(c => c.CustomerId == http.CustomerId() && c.Key == key, ct);
        if (done is null) throw;                         // lỗi khác, không phải trùng khóa
        return done.BodyHash == hash
            ? Results.Content(done.Body, "application/json", statusCode: done.Status)
            : Results.Problem(statusCode: 422, title: "Khóa này đã dùng cho nội dung khác");
    }

    var result = await Transfer(db, body, ct);           // trừ tiền trong cùng transaction
    (record.Status, record.Body) = (result.Status, JsonSerializer.Serialize(result.Value));
    await db.SaveChangesAsync(ct);
    await tx.CommitAsync(ct);
    return Results.Content(record.Body, "application/json", statusCode: record.Status);
});`,
        why: ["Response của lần đầu và lần sau đi ra từ cùng một chuỗi đã lưu, nên chắc chắn giống nhau từng byte.", "`ChangeTracker.Clear()` cần thiết: context vẫn đang giữ object chèn thất bại, và truy vấn sau sẽ trả về chính object đó thay vì dữ liệu trong database."],
      },
      mistakes: [
        { wrong: "Chống trùng bằng luật nghiệp vụ: cùng số tiền, cùng người nhận trong 1 phút thì bỏ qua.", right: "Bạn sẽ chặn nhầm giao dịch thật và bỏ lọt retry sau phút thứ hai. Để client nói rõ ý định bằng khóa." },
        { wrong: "Commit dòng khóa “đang xử lý” trước, chết giữa chừng, và client nhận 409 mãi mãi.", right: "Đặt khóa chung transaction với công việc. Nếu buộc phải tách thì dòng khóa cần thời hạn để người sau giành lại được." },
      ],
      followUp: "Bạn không biết, và đó là điểm mấu chốt: timeout không phải là thất bại. Đừng tự ý trừ lại, cũng đừng báo khách là hỏng. Trước khi gọi, lưu giao dịch ở trạng thái `Pending` với mã tham chiếu do mình sinh, và gửi mã đó sang cổng. Sau timeout, hỏi cổng theo mã tham chiếu (API tra cứu), hoặc đợi webhook, hoặc đối chiếu file đối soát cuối ngày. Nếu cổng cam kết idempotent theo mã tham chiếu thì gọi lại với đúng mã cũ là an toàn. Trong lúc chờ, API trả 202 và màn hình hiện “đang xử lý”.",
      sources: [{ t: "The Idempotency-Key HTTP Header Field (bản nháp IETF)", u: "https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/" }],
      practice: [
        {
          type: "csharp",
          title: "Đổi điểm lấy voucher, bị trừ điểm hai lần",
          minutes: 40,
          requires: "ef",
          brief: [
            "Thành viên đổi điểm lấy voucher. Mạng chập chờn làm app gọi lại, và có người mất điểm hai lần. API chạy hai instance sau load balancer, chung một database.",
            "Viết lại `RedeemApi.Map` cho `POST /redeem`:",
            "- Header `Idempotency-Key` bắt buộc, thiếu thì 400.",
            "- Các request cùng khóa, cùng nội dung, dù đồng thời và rơi vào hai instance: trừ điểm một lần, phát một voucher, mọi response giống nhau. Trong lúc bản đầu đang chạy, bạn được trả 409 để client gọi lại, hoặc để request sau chờ.",
            "- Cùng khóa, nội dung khác: 422, không trừ gì.",
            "- Không đủ điểm: 400. Nhiều khóa khác nhau chạy cùng lúc cũng không được làm âm điểm.",
            "- Process chết ở bất kỳ lệnh ghi nào thì sau khi chạy lại, client gọi bằng đúng khóa cũ phải nhận được kết quả ngay, không kẹt 409.",
            "Thành công trả 200 với `{ code, gift, points }`. `code` là mã voucher ngẫu nhiên.",
          ],
          given: cs`using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

public record RedeemRequest(int MemberId, int Points, string Gift);

public class Member
{
    public int Id { get; set; }
    public int Points { get; set; }
}

public class Voucher
{
    public int Id { get; set; }
    public int MemberId { get; set; }
    public string Code { get; set; } = "";
    public string Gift { get; set; } = "";
    public int Points { get; set; }
}

public class IdempotentCall
{
    public string Key { get; set; } = "";        // khóa chính, nên không thể có hai dòng cùng Key
    public string BodyHash { get; set; } = "";
    public int Status { get; set; }
    public string Body { get; set; } = "";
}

public class LoyaltyDb(DbContextOptions<LoyaltyDb> options, Crash crash) : DbContext(options)
{
    public DbSet<Member> Members => Set<Member>();
    public DbSet<Voucher> Vouchers => Set<Voucher>();
    public DbSet<IdempotentCall> Calls => Set<IdempotentCall>();
    protected override void OnModelCreating(ModelBuilder b) => b.Entity<IdempotentCall>().HasKey(c => c.Key);
    protected override void OnConfiguring(DbContextOptionsBuilder b) => b.AddInterceptors(new CrashCommands(crash), new CrashCommits(crash));
}
` + CRASH,
          starter: cs`using System.Collections.Concurrent;

public static class RedeemApi
{
    private static readonly ConcurrentDictionary<string, object> Done = new();

    // LoyaltyDb đã được đăng ký scoped
    public static void Map(WebApplication app)
    {
        app.MapPost("/redeem", async (HttpRequest http, RedeemRequest body, LoyaltyDb db) =>
        {
            var key = http.Headers["Idempotency-Key"].ToString();
            if (Done.TryGetValue(key, out var old)) return Results.Ok(old);

            var member = await db.Members.SingleAsync(m => m.Id == body.MemberId);
            if (member.Points < body.Points) return Results.Problem(statusCode: 400, title: "Không đủ điểm");
            member.Points -= body.Points;
            await db.SaveChangesAsync();

            var voucher = new Voucher { MemberId = member.Id, Gift = body.Gift, Points = body.Points, Code = Guid.NewGuid().ToString("N")[..10] };
            db.Vouchers.Add(voucher);
            await db.SaveChangesAsync();

            var result = new { code = voucher.Code, gift = voucher.Gift, points = voucher.Points };
            Done[key] = result;
            return Results.Ok(result);
        });
    }
}
`,
          tests: cs`const string Mug = """{"memberId":1,"points":30,"gift":"Cốc"}""";

Lab.Check("Đổi điểm bình thường",
    "Luồng chính phải đúng trước: trừ điểm, phát voucher, trả { code, gift, points }.",
    async () =>
    {
        await using var shop = await Shop.Open();
        var r = await shop.Redeem(0, "k1", Mug);
        Expect.Equal(200, r.Status, $"mã trạng thái ({r.Body})");
        Expect.Equal("Cốc", r.Json().GetProperty("gift").GetString(), "gift");
        shop.ExpectState(points: 70, vouchers: 1);
    });

Lab.Check("Thiếu Idempotency-Key thì 400",
    "Thiếu khóa thì không thể biết request này có phải là lần gọi lại hay không.",
    async () =>
    {
        await using var shop = await Shop.Open();
        Expect.Equal(400, (await shop.Send(0, null, Mug)).Status, "mã trạng thái");
        shop.ExpectState(points: 100, vouchers: 0);
    });

Lab.Check("Gọi lại qua instance khác vẫn nhận đúng kết quả cũ",
    "Bộ nhớ của process này không có ở process kia. Kết quả phải lưu trong database chung.",
    async () =>
    {
        await using var shop = await Shop.Open();
        var first = await shop.Redeem(0, "k1", Mug);
        var again = await shop.Redeem(1, "k1", Mug);
        Expect.Equal(200, again.Status, "mã trạng thái lần gọi lại");
        Expect.Equal(first.Body, again.Body, "nội dung lần gọi lại");
        shop.ExpectState(points: 70, vouchers: 1);
    });

Lab.Check("10 request trùng khóa cùng lúc trên hai instance: trừ một lần, cùng kết quả",
    "SELECT thấy chưa có rồi mới INSERT thì nhiều request cùng lọt qua. Chèn dòng khóa trước và để khóa chính của bảng Calls chọn ra một người thắng.",
    async () =>
    {
        await using var shop = await Shop.Open();
        var all = await Task.WhenAll(Enumerable.Range(0, 10).Select(i => shop.Redeem(i % 2, "k1", Mug)));
        Expect.True(all.All(r => r.Status == 200), "Mọi request phải kết thúc bằng 200, nhận được: " + string.Join(", ", all.Select(r => r.Status)));
        Expect.Equal(1, all.Select(r => r.Body).Distinct().Count(), "số nội dung response khác nhau");
        shop.ExpectState(points: 70, vouchers: 1);
    }, 40000);

Lab.Check("Cùng khóa, nội dung khác thì 422",
    "Trả kết quả cũ cho một yêu cầu khác là giấu lỗi của client. Lưu hash của body cùng với khóa rồi so lại.",
    async () =>
    {
        await using var shop = await Shop.Open();
        await shop.Redeem(0, "k1", Mug);
        Expect.Equal(422, (await shop.Redeem(1, "k1", """{"memberId":1,"points":50,"gift":"Áo"}""")).Status, "mã trạng thái");
        shop.ExpectState(points: 70, vouchers: 1);
    });

Lab.Check("Không đủ điểm thì 400 và không để lại gì",
    "Kiểm tra cả trường hợp gọi lại cùng khóa: vẫn 400, không phải 500 hay 409.",
    async () =>
    {
        await using var shop = await Shop.Open();
        const string tooMuch = """{"memberId":1,"points":500,"gift":"TV"}""";
        Expect.Equal(400, (await shop.Redeem(0, "k1", tooMuch)).Status, "lần đầu");
        Expect.Equal(400, (await shop.Redeem(1, "k1", tooMuch)).Status, "gọi lại");
        shop.ExpectState(points: 100, vouchers: 0);
    });

Lab.Check("5 khóa khác nhau cùng lúc không làm âm điểm",
    "100 điểm, mỗi lần 30 thì chỉ 3 lần thành công. Đọc Points ra rồi trừ thì hai request cùng đọc một số cũ. Dùng UPDATE có điều kiện Points >= số cần trừ, hoặc giữ khóa ghi từ đầu transaction.",
    async () =>
    {
        await using var shop = await Shop.Open();
        var all = await Task.WhenAll(Enumerable.Range(0, 5).Select(i => shop.Redeem(i % 2, "k" + i, Mug)));
        Expect.Equal("200, 200, 200, 400, 400", string.Join(", ", all.Select(r => r.Status).Order()), "mã trạng thái của 5 request");
        shop.ExpectState(points: 10, vouchers: 3);
    }, 40000);

Lab.Check("Chết ở bất kỳ lệnh ghi nào, gọi lại vẫn đúng một lần",
    "Trừ điểm, phát voucher và lưu khóa phải nằm trong cùng một transaction. Commit khóa trước thì gọi lại bị kẹt; commit khóa sau thì gọi lại bị trừ thêm.",
    async () =>
    {
        for (var n = 1; n <= 6; n++)
        {
            await using var shop = await Shop.Open();
            shop.Crash.KillAtWrite = n;
            await shop.Send(0, "k1", Mug);
            var died = shop.Crash.Dead;
            shop.Crash.Restart();
            var r = await shop.Send(1, "k1", Mug);
            Expect.Equal(200, r.Status, $"gọi lại sau khi chết ở lệnh ghi thứ {n}");
            shop.ExpectState(points: 70, vouchers: 1, $" (chết ở lệnh ghi thứ {n}, sau đó gọi lại)");
            if (!died) break;
        }
    }, 40000);

Lab.Done();

// Hai instance của API dùng chung một database, như trên production
sealed class Shop : IAsyncDisposable
{
    public Crash Crash { get; } = new();
    public LabDb<LoyaltyDb> Db { get; }
    private LabWeb[] _instances = [];
    private Shop() => Db = LabDb<LoyaltyDb>.Concurrent(o => new LoyaltyDb(o, Crash)).Seed(d => d.Members.Add(new Member { Id = 1, Points = 100 }));

    public static async Task<Shop> Open()
    {
        var shop = new Shop();
        shop.Crash.Restart();
        Task<LabWeb> Start() => LabWeb.StartAsync(b => b.Services.AddScoped(_ => shop.Db.New()), RedeemApi.Map);
        shop._instances = [await Start(), await Start()];
        return shop;
    }

    public Task<LabResponse> Send(int instance, string? key, string json) =>
        key is null ? _instances[instance].PostAsync("/redeem", json) : _instances[instance].PostAsync("/redeem", json, "Idempotency-Key: " + key);

    // Client tử tế: gặp 409 thì chờ một chút rồi gọi lại
    public async Task<LabResponse> Redeem(int instance, string key, string json)
    {
        for (var i = 0; ; i++)
        {
            var r = await Send(instance, key, json);
            if (r.Status != 409 || i == 100) return r;
            await Task.Delay(50);
        }
    }

    public void ExpectState(int points, int vouchers, string when = "")
    {
        Expect.Equal(points, Db.Read(d => d.Members.Single().Points), "số điểm còn lại" + when);
        Expect.Equal(vouchers, Db.Read(d => d.Vouchers.Count()), "số voucher đã phát" + when);
    }

    public async ValueTask DisposeAsync()
    {
        foreach (var web in _instances) await web.DisposeAsync();
        Db.Dispose();
    }
}
`,
          solution: cs`using System.Security.Cryptography;
using System.Text.Json;

public static class RedeemApi
{
    public static void Map(WebApplication app)
    {
        app.MapPost("/redeem", async (HttpRequest http, RedeemRequest body, LoyaltyDb db) =>
        {
            var key = http.Headers["Idempotency-Key"].ToString();
            if (string.IsNullOrWhiteSpace(key)) return Results.Problem(statusCode: 400, title: "Thiếu Idempotency-Key");
            var hash = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(body)));

            await using var tx = await db.Database.BeginTransactionAsync();
            var call = new IdempotentCall { Key = key, BodyHash = hash };
            db.Calls.Add(call);
            try
            {
                await db.SaveChangesAsync();   // khóa chính chọn ra đúng một người thắng
            }
            catch (DbUpdateException)
            {
                await tx.RollbackAsync();
                db.ChangeTracker.Clear();
                var done = await db.Calls.SingleOrDefaultAsync(c => c.Key == key);
                if (done is null) throw;       // không phải lỗi trùng khóa
                return done.BodyHash == hash ? Replay(done) : Results.Problem(statusCode: 422, title: "Khóa này đã dùng cho nội dung khác");
            }

            // Kiểm tra và trừ trong một câu lệnh, nên hai khóa khác nhau không thể cùng lọt qua
            var charged = await db.Members
                .Where(m => m.Id == body.MemberId && m.Points >= body.Points)
                .ExecuteUpdateAsync(s => s.SetProperty(m => m.Points, m => m.Points - body.Points));

            if (charged == 0)
            {
                call.Status = 400;
                call.Body = JsonSerializer.Serialize(new { title = "Không đủ điểm", status = 400 });
            }
            else
            {
                var voucher = new Voucher { MemberId = body.MemberId, Gift = body.Gift, Points = body.Points, Code = Guid.NewGuid().ToString("N")[..10] };
                db.Vouchers.Add(voucher);
                call.Status = 200;
                call.Body = JsonSerializer.Serialize(new { code = voucher.Code, gift = voucher.Gift, points = voucher.Points });
            }
            await db.SaveChangesAsync();
            await tx.CommitAsync();            // khóa, điểm, voucher và kết quả cùng có hiệu lực
            return Replay(call);
        });
    }

    private static IResult Replay(IdempotentCall call) => Results.Content(call.Body, "application/json", statusCode: call.Status);
}
`,
          hints: [
            "Bắt đầu bằng `BeginTransactionAsync`, rồi chèn `IdempotentCall` **trước** khi đụng tới điểm. `DbUpdateException` ở lệnh chèn nghĩa là có người đã giữ khóa: rollback, xóa ChangeTracker, đọc dòng của họ.",
          ],
          debrief: "Bài này được phép để cả thành công lẫn “không đủ điểm” cùng lưu theo khóa. Khách nạp thêm điểm rồi bấm lại thì app sinh khóa mới, vì đó là ý định mới. SQLite chỉ cho một transaction ghi mỗi lúc nên request sau chờ ngay ở `BEGIN`. Trên SQL Server và PostgreSQL chúng chờ ở lệnh `INSERT` trùng khóa. Bạn dựa vào unique index nên cách nào cũng đúng. Cẩn thận một chỗ: nếu bài của bạn đọc `Points` ra rồi trừ bên trong transaction, hoặc `SELECT` tìm khóa trước rồi mới chèn mà không bắt lỗi trùng, test ở đây vẫn đạt nhờ SQLite xếp hàng các transaction ghi. Trên SQL Server hay PostgreSQL ở mức cô lập mặc định, cả hai cách đó đều sai.",
        },
      ],
      recall: [
        {
          q: "App mobile sinh `Idempotency-Key` bằng `UUID.randomUUID()` ngay trong hàm `sendRequest()`, hàm này được gọi lại mỗi khi timeout. Chuyện gì xảy ra?",
          options: [
            { t: "Mỗi lần thử là một khóa mới, nên server trừ tiền thêm lần nữa", ok: true, why: "Khóa phải gắn với ý định thanh toán và được tạo một lần, trước vòng retry." },
            { t: "Server nhận ra nhờ so nội dung body giống nhau", why: "Server chỉ so body khi khóa đã tồn tại. Khóa mới là một giao dịch mới." },
            { t: "Server trả 422 vì cùng nội dung mà khác khóa", why: "422 dành cho trường hợp ngược lại: cùng khóa mà khác nội dung." },
            { t: "Không sao, miễn là app chỉ thử lại tối đa một lần", why: "Một lần thử lại là đủ để trừ tiền hai lần." },
          ],
        },
        {
          q: "Hai request cùng khóa tới cùng lúc. Code gọi `AnyAsync(c => c.Key == key)` rồi mới `Add` và `SaveChanges`, bảng có unique index. Kết quả?",
          options: [
            { t: "Request thua nhận lỗi trùng khóa, và thành 500 nếu không bắt", ok: true, why: "Unique index vẫn giữ cho dữ liệu đúng. Nhưng code phải bắt `DbUpdateException` rồi trả lại kết quả của người thắng." },
            { t: "Cả hai đều được ghi, vì `AnyAsync` đã kiểm tra trước", why: "Unique index không cho hai dòng trùng khóa, dù trước đó bạn kiểm tra kiểu gì." },
            { t: "Request thua tự động chờ và nhận response của người thắng", why: "Database chỉ báo lỗi trùng. Đọc lại và trả kết quả cũ là việc của code bạn." },
            { t: "EF Core tự thử lại cho tới khi chèn được dòng mới", why: "EF Core không thử lại lỗi trùng khóa, và có thử bao nhiêu lần cũng vẫn trùng." },
          ],
        },
        {
          q: "Hệ thống lưu mọi response theo khóa, kể cả 500 khi database quá tải. Hậu quả là gì?",
          options: [
            { t: "Client gọi lại bằng khóa cũ nhận 500 mãi dù hệ thống đã khỏe", ok: true, why: "Lỗi tạm thời không phải là kết quả của nghiệp vụ. Không lưu nó, để lần gọi lại được làm thật." },
            { t: "Khách bị trừ tiền hai lần khi hệ thống khỏe lại", why: "Ngược lại, khóa đã bị chiếm nên không có lần làm thật nào nữa." },
            { t: "Không sao, vì client nào cũng sinh khóa mới sau lỗi 500", why: "Client đúng chuẩn giữ khóa cũ khi gặp 500, vì nó không biết tiền đã trừ hay chưa." },
            { t: "Bảng khóa đầy nhanh hơn nhưng kết quả vẫn đúng", why: "Dung lượng là chuyện nhỏ. Vấn đề là ý định của khách không bao giờ được thực hiện." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-middle-api",
    title: "API thanh toán nhỏ",
    goal: "Tự viết một API thanh toán chịu được request trùng, ngân hàng timeout, process chết giữa chừng và client bản cũ. Bộ kiểm tra gọi bằng HTTP đồng thời vào hai instance.",
    master: ["M2", "M4", "M5"],
    minutes: 150,
    brief: [
      "Bạn nhận một service trống có sẵn database và một ngân hàng giả lập. Ngân hàng này giống đời thật ở một điểm: nó **không** khử trùng giúp bạn, gọi hai lần là trừ tiền hai lần.",
      "Phần một viết API và bộ đối soát. Phần hai review endpoint hoàn tiền do AI viết cho cùng hệ thống.",
    ],
    parts: [
      {
        type: "csharp",
        title: "Viết API thanh toán và bộ đối soát",
        minutes: 115,
        requires: "ef",
        brief: [
          "`POST /payments` với header `X-Merchant`, `Idempotency-Key` và thân `{ amount, currency }`. `GET /payments/{id}` xem lại. Thân trả về luôn là `{ id, amount, currency, status }`, `amount` là số, `status` là tên trong `PaymentStatus`.",
          "- `Paid` trả 201, `Pending` trả 202, `Declined` trả 402, `Failed` trả 502. Gọi lại cùng khóa thì trả trạng thái **hiện tại** của đúng giao dịch đó.",
          "- Thiếu khóa hoặc `amount` không dương: 400. Cùng khóa khác nội dung: 422. Khóa của merchant này không liên quan tới merchant khác. Xem giao dịch của merchant khác: 404.",
          "- App cũ không gửi `currency`. Hiểu là VND.",
          "- Ngân hàng chỉ được gọi **một lần** cho mỗi khóa, dù 10 request trùng tới cùng lúc ở hai instance. Không giữ transaction trong lúc gọi ngân hàng.",
          "- Ngân hàng timeout thì trả 202 và để `Pending`. Timeout không có nghĩa là chưa trừ tiền.",
          "- `Reconciler.RunOnceAsync` xử lý các giao dịch `Pending` đã quá 2 phút: hỏi ngân hàng bằng `FindAsync`. Có kết quả thì chốt theo đó, ngân hàng không biết giao dịch này thì chuyển `Failed`. Không tự trừ tiền lại.",
          "- Giao dịch chuyển sang `Paid` thì có đúng một dòng `ReceiptEmail`, kể cả khi request và bộ đối soát cùng chốt một lúc.",
          "- Mỗi merchant được 20 lần `POST /payments` mỗi phút, quá thì 429 kèm `Retry-After`.",
        ],
        given: cs`using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

public enum PaymentStatus { Pending, Paid, Declined, Failed }

public class Payment
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");   // cũng là mã tham chiếu gửi cho ngân hàng
    public string Merchant { get; set; } = "";
    public string Key { get; set; } = "";
    public string BodyHash { get; set; } = "";
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "";
    public PaymentStatus Status { get; set; }
    public DateTime CreatedAt { get; set; }                            // UTC
}

// Một worker khác đọc bảng này và gửi email, bạn chỉ cần thêm dòng
public class ReceiptEmail
{
    public int Id { get; set; }
    public string PaymentId { get; set; } = "";
}

public class PayDb(DbContextOptions<PayDb> options, Crash crash) : DbContext(options)
{
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<ReceiptEmail> Receipts => Set<ReceiptEmail>();
    protected override void OnModelCreating(ModelBuilder b) => b.Entity<Payment>().HasIndex(p => new { p.Merchant, p.Key }).IsUnique();
    protected override void OnConfiguring(DbContextOptionsBuilder b) => b.AddInterceptors(new CrashCommands(crash), new CrashCommits(crash));
}

public enum BankAnswer { Approved, Declined }

public interface IBank
{
    // Gọi hai lần là trừ tiền hai lần, kể cả khi trùng reference. Có thể ném TimeoutException SAU khi đã trừ.
    Task<BankAnswer> ChargeAsync(string reference, decimal amount, string currency);

    // Tra theo reference. null nghĩa là ngân hàng chưa từng thấy giao dịch này.
    Task<BankAnswer?> FindAsync(string reference);
}
` + CRASH,
        starter: cs`public record PaymentRequest(decimal Amount, string? Currency);

public static class PaymentApi
{
    public static void AddServices(IServiceCollection services)
    {
        // Đăng ký rate limiter ở đây. PayDb, IBank và TimeProvider đã được đăng ký sẵn.
    }

    public static void Configure(WebApplication app)
    {
        app.MapPost("/payments", (PaymentRequest body) => Results.StatusCode(501));
        app.MapGet("/payments/{id}", (string id) => Results.StatusCode(501));
    }
}

public class Reconciler(PayDb db, IBank bank, TimeProvider clock)
{
    public Task RunOnceAsync() => throw new NotImplementedException();
}
`,
        tests: cs`using System.Text.Json;

Lab.Check("Thanh toán thành công và xem lại được",
    "Bắt đầu từ luồng thẳng: lưu Pending, gọi ngân hàng, chốt Paid cùng một dòng ReceiptEmail.",
    async () =>
    {
        await using var s = await Station.Open();
        var r = await s.Pay("k1", """{"amount":50000,"currency":"USD"}""");
        Expect.Equal(201, r.Status, $"mã trạng thái ({r.Body})");
        Expect.Equal("Paid", r.Json().GetProperty("status").GetString(), "status");
        Expect.Equal(JsonValueKind.Number, r.Json().GetProperty("amount").ValueKind, "kiểu của amount");
        Expect.Equal("USD", r.Json().GetProperty("currency").GetString(), "currency");
        var id = r.Json().GetProperty("id").GetString();
        Expect.Equal(200, (await s.Get(id, "shop-a")).Status, "GET của chính merchant đó");
        Expect.Equal(404, (await s.Get(id, "shop-b")).Status, "GET của merchant khác");
        s.ExpectMoney(charges: 1, receipts: 1);
    });

Lab.Check("Từ chối yêu cầu sai",
    "Kiểm tra trước khi ghi bất cứ thứ gì hoặc gọi ngân hàng.",
    async () =>
    {
        await using var s = await Station.Open();
        Expect.Equal(400, (await s.Pay(null, """{"amount":5}""")).Status, "thiếu Idempotency-Key");
        Expect.Equal(400, (await s.Pay("k1", """{"amount":0}""")).Status, "amount bằng 0");
        Expect.Equal(400, (await s.Pay("k2", """{"amount":-5}""")).Status, "amount âm");
        s.ExpectMoney(charges: 0, receipts: 0);
    });

Lab.Check("App cũ không gửi currency thì là VND",
    "Điền mặc định trước khi tính hash và lưu, để { amount } và { amount, currency: VND } là cùng một yêu cầu.",
    async () =>
    {
        await using var s = await Station.Open();
        var r = await s.Pay("k1", """{"amount":70000}""");
        Expect.Equal("VND", r.Json().GetProperty("currency").GetString(), "currency");
        Expect.Equal(201, (await s.Pay("k1", """{"amount":70000,"currency":"VND"}""")).Status, "app mới gọi lại cùng khóa, ghi rõ VND");
        s.ExpectMoney(charges: 1, receipts: 1);
    });

Lab.Check("Ngân hàng từ chối thì 402, gọi lại vẫn 402",
    "Từ chối là kết quả cuối cùng. Không gọi ngân hàng lần nữa và không gửi biên nhận.",
    async () =>
    {
        await using var s = await Station.Open();
        Expect.Equal(402, (await s.Pay("k1", """{"amount":1}""")).Status, "lần đầu");
        Expect.Equal(402, (await s.Pay("k1", """{"amount":1}""", instance: 1)).Status, "gọi lại");
        s.ExpectMoney(charges: 0, receipts: 0, calls: 1);
    });

Lab.Check("Khóa trùng: khác nội dung thì 422, khác merchant thì độc lập",
    "Unique index nằm trên (Merchant, Key). Tra khóa phải lọc theo cả hai, nếu không shop-b nhận được giao dịch của shop-a.",
    async () =>
    {
        await using var s = await Station.Open();
        var a = await s.Pay("k1", """{"amount":50000}""");
        Expect.Equal(422, (await s.Pay("k1", """{"amount":60000}""")).Status, "cùng khóa, khác số tiền");
        var b = await s.Pay("k1", """{"amount":50000}""", merchant: "shop-b");
        Expect.Equal(201, b.Status, "shop-b dùng khóa trùng tên");
        Expect.False(a.Json().GetProperty("id").GetString() == b.Json().GetProperty("id").GetString(), "Hai merchant nhận cùng một giao dịch");
        s.ExpectMoney(charges: 2, receipts: 2);
    });

Lab.Check("10 request trùng cùng lúc trên hai instance: ngân hàng bị gọi một lần",
    "Giành quyền bằng INSERT dòng Pending trước khi gọi ngân hàng. Request thua đọc lại dòng đó và trả trạng thái hiện tại, thường là 202.",
    async () =>
    {
        await using var s = await Station.Open();
        s.Bank.Delay = TimeSpan.FromMilliseconds(300);
        var all = await Task.WhenAll(Enumerable.Range(0, 10).Select(i => s.Pay("k1", """{"amount":50000}""", instance: i % 2)));
        Expect.True(all.All(r => r.Status is 201 or 202), "Chỉ được trả 201 hoặc 202, nhận được: " + string.Join(", ", all.Select(r => r.Status)));
        Expect.Equal(1, all.Select(r => r.Json().GetProperty("id").GetString()).Distinct().Count(), "số mã giao dịch khác nhau");
        Expect.Equal(201, (await s.Pay("k1", """{"amount":50000}""")).Status, "gọi lại sau khi xong");
        s.ExpectMoney(charges: 1, receipts: 1);
    }, 40000);

Lab.Check("Không giữ transaction khi đang gọi ngân hàng",
    "Ngân hàng chậm 5 giây mà transaction còn mở thì mọi giao dịch khác phải chờ. Commit dòng Pending trước khi gọi.",
    async () =>
    {
        await using var s = await Station.Open();
        var blocked = false;
        s.Bank.OnCharge = () =>
        {
            using var db = s.Db.New();
            db.Database.SetCommandTimeout(2);
            try { db.Database.ExecuteSqlRaw("UPDATE Receipts SET PaymentId = PaymentId WHERE Id = -1"); }
            catch (Exception) { blocked = true; }
        };
        await s.Pay("k1", """{"amount":50000}""");
        Expect.Equal(1, s.Bank.Calls, "số lần gọi ngân hàng");
        Expect.False(blocked, "Trong lúc gọi ngân hàng, người khác không ghi được vào database");
    }, 20000);

Lab.Check("Timeout nhưng tiền đã trừ: 202, đối soát chốt Paid",
    "Bắt lỗi từ ngân hàng và trả 202. Reconciler hỏi FindAsync bằng đúng mã tham chiếu đã gửi. Gọi lại cùng khóa không được trừ thêm.",
    async () =>
    {
        await using var s = await Station.Open();
        Expect.Equal(202, (await s.Pay("k1", """{"amount":2}""")).Status, "khi ngân hàng timeout");
        Expect.Equal(202, (await s.Pay("k1", """{"amount":2}""")).Status, "gọi lại lúc còn Pending");
        await s.Reconcile();
        Expect.Equal(202, (await s.Pay("k1", """{"amount":2}""")).Status, "đối soát khi chưa quá 2 phút không được đụng tới giao dịch");
        s.Clock.Advance(TimeSpan.FromMinutes(5));
        await s.Reconcile();
        Expect.Equal(201, (await s.Pay("k1", """{"amount":2}""")).Status, "sau khi đối soát");
        s.ExpectMoney(charges: 1, receipts: 1);
    });

Lab.Check("Timeout và ngân hàng chưa nhận: đối soát chuyển Failed, không tự trừ lại",
    "FindAsync trả null thì chốt Failed. Khách muốn trả tiền tiếp sẽ bấm lại, và app sinh khóa mới.",
    async () =>
    {
        await using var s = await Station.Open();
        Expect.Equal(202, (await s.Pay("k1", """{"amount":3}""")).Status, "khi ngân hàng timeout");
        s.Clock.Advance(TimeSpan.FromMinutes(5));
        await s.Reconcile();
        Expect.Equal(502, (await s.Pay("k1", """{"amount":3}""")).Status, "sau khi đối soát");
        s.ExpectMoney(charges: 0, receipts: 0, calls: 1);
    });

Lab.Check("Hai bộ đối soát chạy cùng lúc chỉ tạo một biên nhận",
    "Đọc thấy Pending rồi mới ghi Paid thì cả hai cùng thắng. Dùng UPDATE có điều kiện Status = Pending và chỉ thêm ReceiptEmail khi đổi được đúng một dòng, trong cùng transaction.",
    async () =>
    {
        await using var s = await Station.Open();
        await s.Pay("k1", """{"amount":2}""");
        s.Clock.Advance(TimeSpan.FromMinutes(5));
        s.Bank.MeetAtFind(2);
        await Task.WhenAll(Task.Run(s.Reconcile), Task.Run(s.Reconcile));
        Expect.Equal(201, (await s.Pay("k1", """{"amount":2}""")).Status, "sau khi đối soát");
        s.ExpectMoney(charges: 1, receipts: 1);
    }, 20000);

Lab.Check("Chết ở bất kỳ lệnh ghi nào: tiền trừ một lần, một biên nhận",
    "Sau khi chạy lại, bộ đối soát chốt giao dịch dở, rồi client gọi lại bằng khóa cũ. Mọi đường đều phải dẫn tới cùng một kết quả.",
    async () =>
    {
        for (var n = 1; n <= 7; n++)
        {
            await using var s = await Station.Open();
            s.Crash.KillAtWrite = n;
            await s.Pay("k1", """{"amount":50000}""");
            var died = s.Crash.Dead;
            s.Crash.Restart();
            s.Clock.Advance(TimeSpan.FromMinutes(5));
            await s.Reconcile();
            Expect.Equal(201, (await s.Pay("k1", """{"amount":50000}""", instance: 1)).Status, $"gọi lại sau khi chết ở lệnh ghi thứ {n}");
            s.ExpectMoney(charges: 1, receipts: 1, when: $" (chết ở lệnh ghi thứ {n})");
            if (!died) break;
        }
    }, 40000);

Lab.Check("Mỗi merchant 20 lần mỗi phút",
    "Chia ngăn theo X-Merchant, trả 429 kèm Retry-After, và chỉ áp cho POST /payments.",
    async () =>
    {
        await using var s = await Station.Open();
        var all = new List<LabResponse>();
        for (var i = 0; i < 23; i++) all.Add(await s.Pay("k1", """{"amount":50000}"""));
        Expect.Equal(3, all.Count(r => r.Status == 429), "số lần 429 trong 23 lần gọi");
        Expect.True(int.TryParse(all[^1].Header("Retry-After"), out var wait) && wait > 0, "429 phải có Retry-After là số giây dương");
        Expect.Equal(201, (await s.Pay("k1", """{"amount":50000}""", merchant: "shop-b")).Status, "shop-b không bị ảnh hưởng");
        Expect.Equal(200, (await s.Get(all[0].Json().GetProperty("id").GetString(), "shop-a")).Status, "GET không bị giới hạn");
    }, 20000);

Lab.Done();

sealed class Station : IAsyncDisposable
{
    public Crash Crash { get; } = new();
    public FakeBank Bank { get; } = new();
    public ManualClock Clock { get; } = new();
    public LabDb<PayDb> Db { get; }
    private LabWeb[] _web = [];
    private Station() { Db = LabDb<PayDb>.Concurrent(o => new PayDb(o, Crash)); Crash.Restart(); }

    public static async Task<Station> Open()
    {
        var s = new Station();
        Task<LabWeb> Start() => LabWeb.StartAsync(b =>
        {
            b.Services.AddScoped(_ => s.Db.New());
            b.Services.AddSingleton<IBank>(s.Bank);
            b.Services.AddSingleton<TimeProvider>(s.Clock);
            PaymentApi.AddServices(b.Services);
        }, PaymentApi.Configure);
        s._web = [await Start(), await Start()];
        return s;
    }

    public Task<LabResponse> Pay(string? key, string json, string merchant = "shop-a", int instance = 0) => key is null
        ? _web[instance].PostAsync("/payments", json, "X-Merchant: " + merchant)
        : _web[instance].PostAsync("/payments", json, "X-Merchant: " + merchant, "Idempotency-Key: " + key);

    public Task<LabResponse> Get(string? id, string merchant) => _web[1].GetAsync("/payments/" + id, "X-Merchant: " + merchant);

    public async Task Reconcile()
    {
        await using var db = Db.New();
        await new Reconciler(db, Bank, Clock).RunOnceAsync();
    }

    public void ExpectMoney(int charges, int receipts, int? calls = null, string when = "")
    {
        Expect.Equal(charges, Bank.Charged, "số lần tiền thật sự bị trừ" + when);
        if (calls is { } c) Expect.Equal(c, Bank.Calls, "số lần gọi ngân hàng" + when);
        Expect.Equal(receipts, Db.Read(d => d.Receipts.Count()), "số dòng ReceiptEmail" + when);
    }

    public async ValueTask DisposeAsync() { foreach (var w in _web) await w.DisposeAsync(); Db.Dispose(); }
}

// amount quyết định kết quả: 1 là từ chối, 2 là trừ xong rồi timeout, 3 là timeout mà chưa nhận
sealed class FakeBank : IBank
{
    private readonly Dictionary<string, BankAnswer> _seen = new();
    private int _calls, _charged, _waiting;
    private TaskCompletionSource? _met;
    public int Calls => _calls;
    public int Charged => _charged;
    public TimeSpan Delay { get; set; }
    public Action? OnCharge { get; set; }

    public async Task<BankAnswer> ChargeAsync(string reference, decimal amount, string currency)
    {
        Interlocked.Increment(ref _calls);
        OnCharge?.Invoke();
        if (Delay > TimeSpan.Zero) await Task.Delay(Delay);
        if (amount == 3) throw new TimeoutException("Ngân hàng không trả lời");
        var answer = amount == 1 ? BankAnswer.Declined : BankAnswer.Approved;
        if (answer == BankAnswer.Approved) Interlocked.Increment(ref _charged);
        lock (_seen) _seen[reference] = answer;
        return amount == 2 ? throw new TimeoutException("Ngân hàng không trả lời") : answer;
    }

    // Ép các bộ đối soát cùng đọc xong rồi mới cho đi tiếp
    public void MeetAtFind(int people) { _waiting = people; _met = new(TaskCreationOptions.RunContinuationsAsynchronously); }

    public async Task<BankAnswer?> FindAsync(string reference)
    {
        if (_met is { } met)
        {
            if (Interlocked.Decrement(ref _waiting) == 0) met.TrySetResult();
            await Task.WhenAny(met.Task, Task.Delay(1000));
        }
        lock (_seen) return _seen.TryGetValue(reference, out var a) ? a : null;
    }
}

sealed class ManualClock : TimeProvider
{
    private DateTimeOffset _now = new(2026, 12, 26, 8, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => _now;
    public void Advance(TimeSpan by) => _now += by;
}
`,
        solution: cs`using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

public record PaymentRequest(decimal Amount, string? Currency);
public record PaymentView(string Id, decimal Amount, string Currency, string Status);

public static class PaymentApi
{
    private const string PerMerchant = "per-merchant";

    public static void AddServices(IServiceCollection services) => services.AddRateLimiter(o =>
    {
        o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        o.OnRejected = (ctx, _) =>
        {
            if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var wait))
                ctx.HttpContext.Response.Headers.RetryAfter = ((int)Math.Ceiling(wait.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
            return ValueTask.CompletedTask;
        };
        o.AddPolicy(PerMerchant, ctx => RateLimitPartition.GetFixedWindowLimiter(Merchant(ctx), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 20,
            Window = TimeSpan.FromMinutes(1),
        }));
    });

    public static void Configure(WebApplication app)
    {
        app.UseRateLimiter();

        app.MapPost("/payments", async (HttpContext http, PaymentRequest body, PayDb db, IBank bank, TimeProvider clock) =>
        {
            var (merchant, key) = (Merchant(http), http.Request.Headers["Idempotency-Key"].ToString());
            if (key.Length == 0) return Results.Problem(statusCode: 400, title: "Thiếu Idempotency-Key");
            if (body.Amount <= 0) return Results.Problem(statusCode: 400, title: "amount phải lớn hơn 0");

            var currency = string.IsNullOrEmpty(body.Currency) ? "VND" : body.Currency;   // app cũ ngầm hiểu là VND
            var hash = $"{body.Amount.ToString("0.############", CultureInfo.InvariantCulture)} {currency}";

            // Bước 1: giành khóa bằng INSERT và commit ngay
            var payment = new Payment { Merchant = merchant, Key = key, BodyHash = hash, Amount = body.Amount, Currency = currency, CreatedAt = clock.GetUtcNow().UtcDateTime };
            db.Payments.Add(payment);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException)
            {
                db.ChangeTracker.Clear();
                var existing = await db.Payments.AsNoTracking().SingleOrDefaultAsync(p => p.Merchant == merchant && p.Key == key);
                if (existing is null) throw;
                return existing.BodyHash == hash ? Answer(existing) : Results.Problem(statusCode: 422, title: "Khóa này đã dùng cho nội dung khác");
            }

            // Bước 2: gọi ngân hàng, không có transaction nào đang mở
            BankAnswer answer;
            try { answer = await bank.ChargeAsync(payment.Id, payment.Amount, payment.Currency); }
            catch (Exception)
            {
                return Answer(payment);   // không biết đã trừ hay chưa: để Pending cho bộ đối soát
            }

            // Bước 3: chốt
            await Settlement.Settle(db, payment.Id, Settlement.From(answer));
            return Answer(await db.Payments.AsNoTracking().SingleAsync(p => p.Id == payment.Id));
        }).RequireRateLimiting(PerMerchant);

        app.MapGet("/payments/{id}", async (string id, HttpContext http, PayDb db) =>
        {
            var merchant = Merchant(http);
            var p = await db.Payments.AsNoTracking().SingleOrDefaultAsync(p => p.Id == id && p.Merchant == merchant);
            return p is null ? Results.NotFound() : Results.Ok(View(p));
        });
    }

    private static string Merchant(HttpContext http) => http.Request.Headers["X-Merchant"].ToString();
    private static PaymentView View(Payment p) => new(p.Id, p.Amount, p.Currency, p.Status.ToString());

    private static IResult Answer(Payment p) => Results.Json(View(p), statusCode: p.Status switch
    {
        PaymentStatus.Paid => 201,
        PaymentStatus.Pending => 202,
        PaymentStatus.Declined => 402,
        _ => 502,
    });
}

public static class Settlement
{
    public static PaymentStatus From(BankAnswer? answer) => answer switch
    {
        BankAnswer.Approved => PaymentStatus.Paid,
        BankAnswer.Declined => PaymentStatus.Declined,
        _ => PaymentStatus.Failed,
    };

    // Chỉ người đổi được Pending mới được thêm biên nhận. Request và bộ đối soát cùng đi qua đây.
    public static async Task Settle(PayDb db, string id, PaymentStatus status)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        var changed = await db.Payments
            .Where(p => p.Id == id && p.Status == PaymentStatus.Pending)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.Status, status));
        if (changed == 1 && status == PaymentStatus.Paid)
        {
            db.Receipts.Add(new ReceiptEmail { PaymentId = id });
            await db.SaveChangesAsync();
        }
        await tx.CommitAsync();
    }
}

public class Reconciler(PayDb db, IBank bank, TimeProvider clock)
{
    public async Task RunOnceAsync()
    {
        var before = clock.GetUtcNow().UtcDateTime - TimeSpan.FromMinutes(2);
        var stuck = await db.Payments.AsNoTracking()
            .Where(p => p.Status == PaymentStatus.Pending && p.CreatedAt < before)
            .OrderBy(p => p.CreatedAt).Select(p => p.Id).Take(100).ToListAsync();
        foreach (var id in stuck)
            await Settlement.Settle(db, id, Settlement.From(await bank.FindAsync(id)));
    }
}
`,
        hints: [
          "Chia `POST` thành ba bước rời nhau: commit dòng `Pending`, gọi ngân hàng, chốt kết quả. Với mỗi khe giữa hai bước, tự hỏi nếu process chết ở đây thì ai làm tiếp.",
        ],
        debrief: "So ba điểm. Request và bộ đối soát có dùng chung một hàm chốt không? Hàm đó có phải `UPDATE … WHERE Status = Pending` không? Và 422 có được kiểm tra trước khi trả trạng thái cũ không? Ngoài đời còn hai việc nữa: ngân hàng có thể xử lý muộn sau khi bạn đã ghi `Failed`, nên vẫn phải đối chiếu file cuối ngày và hoàn tiền; và một giao dịch hỏi mãi không ra thì phải báo người, không im lặng để `Pending`.",
      },
      {
        type: "steps",
        title: "Review endpoint hoàn tiền do AI viết",
        minutes: 35,
        brief: [
          "Đồng nghiệp nhờ AI viết thêm endpoint hoàn tiền cho API của bạn. Code chạy đúng khi thử tay từng lần một.",
          "`RefundAsync(reference, amount)` có thể timeout **sau khi** đã hoàn tiền. Gọi lại với cùng `reference` thì ngân hàng từ chối vì trùng. Gọi với `reference` khác thì ngân hàng coi là một lượt hoàn mới.",
        ],
        code: {
          lang: "csharp",
          text: cs`app.MapPost("/refunds", async (HttpContext http, RefundRequest body, PayDb db, IBank bank, IMemoryCache cache, IMailer mail) =>
{
    var key = http.Request.Headers["Idempotency-Key"].ToString();
    if (key.Length == 0) return Results.Problem(statusCode: 400);
    if (cache.TryGetValue(key, out RefundView? old)) return Results.Ok(old);

    await using var tx = await db.Database.BeginTransactionAsync();
    var payment = await db.Payments.SingleOrDefaultAsync(p => p.Id == body.PaymentId);
    if (payment is null) return Results.NotFound();

    if (payment.Refunded + body.Amount > payment.Amount) return Results.Problem(statusCode: 400);
    payment.Refunded += body.Amount;
    await db.SaveChangesAsync();

    for (var attempt = 1; attempt <= 3; attempt++)
    {
        try { await bank.RefundAsync(Guid.NewGuid().ToString(), body.Amount); break; }
        catch (TimeoutException) { await Task.Delay(1000 * attempt); }
    }
    await tx.CommitAsync();

    _ = Task.Run(() => mail.SendAsync(payment.Email, "Đã hoàn tiền"));

    var view = new RefundView(payment.Id, body.Amount, payment.Currency);
    cache.Set(key, view, TimeSpan.FromHours(24));
    return Results.Ok(view);
}).RequireRateLimiting("per-merchant");`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng có lỗi. Có bảy lỗi.",
            lines: [
              { at: "cache.TryGetValue", label: "Khóa idempotency nằm trong RAM", why: "Retry rơi vào instance khác hoặc sau khi deploy là không thấy khóa. Hai request trùng cùng lúc cũng cùng lọt qua vì cache chỉ được ghi ở cuối. Khóa lại không gắn với merchant." },
              { at: "BeginTransactionAsync", label: "Transaction mở suốt lúc gọi ngân hàng", why: "Ba lần timeout cộng thời gian chờ là hàng chục giây giữ connection và khóa dòng. Phải commit trạng thái `Pending` rồi mới gọi ra ngoài." },
              { at: "p.Id == body.PaymentId", label: "Không kiểm tra giao dịch thuộc merchant nào", why: "Merchant A gửi mã giao dịch của merchant B là hoàn được tiền của B. Điều kiện phải có thêm `p.Merchant == merchant`." },
              { at: "Guid.NewGuid()", label: "Mỗi lần thử một mã tham chiếu mới", why: "Lần đầu timeout nhưng tiền đã hoàn, lần hai mang mã mới nên ngân hàng hoàn thêm. Mã phải cố định cho cả yêu cầu hoàn tiền." },
              { at: "catch (TimeoutException)", label: "Hết 3 lần timeout vẫn đi tiếp và báo thành công", why: "Vòng lặp kết thúc rồi code commit và trả 200. Khách được báo đã hoàn tiền dù không ai biết ngân hàng đã làm gì. Phải để `Pending` và đối soát." },
              { at: "payment.Refunded + body.Amount > payment.Amount", label: "Kiểm tra trên số liệu đã đọc ra từ trước", why: "Hai lượt hoàn đồng thời cùng đọc `Refunded` cũ và cùng thấy còn đủ, nên hoàn vượt số tiền gốc. Transaction ở mức cô lập mặc định không ngăn được. Dùng `UPDATE … WHERE Refunded + @amount <= Amount`." },
              { at: "Task.Run", label: "Email chỉ nằm trong RAM", why: "Deploy đúng lúc này là mất email, và lỗi gửi không ai thấy. Thêm một dòng outbox trong cùng transaction chốt kết quả." },
            ],
            decoys: [
              { at: "key.Length == 0", why: "Từ chối khi thiếu khóa là đúng." },
              { at: "payment is null", why: "Trả 404 khi không có giao dịch là đúng. Phần thiếu là điều kiện merchant ở dòng trên." },
              { at: "cache.Set", why: "Đây là hệ quả của lựa chọn lưu khóa trong RAM. Lỗi đã đánh dấu ở chỗ đọc cache." },
              { at: "RequireRateLimiting", why: "Giới hạn theo merchant là đúng." },
            ],
            maxWrong: 1,
          },
          {
            kind: "number",
            q: "Mỗi ngày có 3.000 lượt hoàn, trung bình 200.000 đ. 2% lượt gặp timeout ở lần gọi đầu dù ngân hàng đã hoàn xong, lần gọi thứ hai thì thành công. Mỗi ngày công ty mất bao nhiêu tiền?",
            unit: "triệu đồng",
            answer: 12,
            tolerance: 0,
            why: "3.000 × 2% = 60 lượt bị hoàn hai lần. Phần mất là lần hoàn thừa: 60 × 200.000 = 12.000.000 đ mỗi ngày.",
            traps: [
              { value: 24, why: "Bạn tính cả lần hoàn đúng. Khách được hoàn một lần là hợp lệ, công ty chỉ mất lần thứ hai." },
              { value: 36, why: "Bạn tính cả ba lần thử. Lần hai thành công thì vòng lặp dừng." },
              { value: 600, why: "Đó là tổng tiền hoàn mỗi ngày. Chỉ 2% trong số này bị hoàn thừa." },
            ],
          },
          {
            kind: "one",
            q: "Chiều nay phải phát hành, bạn chỉ kịp bắt sửa một điểm. Endpoint chỉ mở cho nhân viên nội bộ của từng merchant, chạy hai instance. Chọn điểm nào?",
            options: [
              { t: "Dùng một mã tham chiếu cố định cho mọi lần thử", ok: true, why: "Đây là lỗi mất tiền xảy ra mỗi ngày mà không cần ai làm gì sai. Mã cố định khiến ngân hàng từ chối lần hai." },
              { t: "Chuyển khóa idempotency từ RAM sang database", why: "Cũng gây hoàn trùng, nhưng cần client gọi lại. Mã tham chiếu mới thì tự gây lỗi ngay trong một request." },
              { t: "Đưa lời gọi ngân hàng ra ngoài transaction", why: "Gây chậm và nghẽn khi ngân hàng chậm, không làm sai số tiền. Sửa ngay sau đó." },
              { t: "Thay `Task.Run` bằng bảng outbox cho email", why: "Mất vài email mỗi lần deploy là khó chịu, không phải mất tiền." },
            ],
          },
          {
            kind: "one",
            q: "Thực ra có một cách an toàn hơn cả việc sửa một điểm. Cách nào giữ được ngày phát hành mà không mất tiền?",
            options: [
              { t: "Mở endpoint với `Pending`, bỏ vòng lặp thử lại, nhân viên đối soát tay tuần đầu", ok: true, why: "Gọi ngân hàng một lần, timeout thì dừng ở trạng thái chưa rõ và có người kiểm tra. Ít tính năng hơn nhưng không có đường nào hoàn thừa." },
              { t: "Giữ nguyên code, giảm số lần thử từ 3 xuống 2 để giảm rủi ro", why: "Chính lần thứ hai gây hoàn thừa. Giảm từ 3 xuống 2 gần như không đổi con số 12 triệu." },
              { t: "Giữ nguyên code, viết job hằng đêm tìm và đòi lại các lượt hoàn thừa", why: "Tiền đã về tài khoản khách thì đòi lại rất khó. Chặn trước rẻ hơn nhiều." },
              { t: "Tăng timeout của ngân hàng lên 60 giây để lần đầu luôn có kết quả", why: "Response vẫn có thể mất trên đường về, và transaction đang mở sẽ bị giữ lâu hơn." },
            ],
          },
        ],
        debrief: "Khi review code gọi ra ngoài, hỏi ba câu ở mỗi dòng `await`: process chết ngay sau dòng này thì sao, dòng này chạy hai lần thì sao, và timeout ở đây thì ta biết được gì. Thêm câu thứ tư là hai request chạy dòng này cùng lúc thì sao, và gần hết bảy lỗi trên sẽ lộ ra.",
      },
    ],
  },
};
