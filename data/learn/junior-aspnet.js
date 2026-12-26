const cs = String.raw;

export default {
  level: "junior",
  topic: "aspnet",
  goal: "Dựng một API mà request sai được trả lỗi rõ ràng, request lỗi để lại dấu vết tra được, và gọi dịch vụ ngoài không làm cạn socket. Giải thích được từng dòng `app.Use…` nằm ở đó vì lý do gì.",
  before: [
    "Đăng ký service với đúng vòng đời Singleton, Scoped, Transient, và biết vì sao Singleton không được giữ Scoped (module ASP.NET Core, chặng Fresher).",
    "Hiểu JSON được đổi thành object C# thế nào, thiếu field thì giá trị ra sao (module ASP.NET Core, chặng Fresher).",
    "Bắt, bọc và ghi log exception đúng một lần (module C# & CLR, bài về `throw`).",
    "Viết được `async`/`await` và truyền `CancellationToken` (module Async / Threading, chặng Fresher).",
  ],
  primer: {
    title: "Nền cần có: một request đi qua những gì",
    sections: [
      {
        h: "HTTP gửi theo thứ tự cố định",
        p: [
          "Một response gồm ba phần, gửi lần lượt: dòng trạng thái (`HTTP/1.1 200 OK`), các header, rồi tới body. Đã gửi phần sau thì không sửa được phần trước. Bài về `HasStarted` dựa hoàn toàn vào điều này.",
          "Mã trạng thái cho máy đọc. Nhóm 4xx nghĩa là request có vấn đề, gửi lại y nguyên thì vẫn hỏng. Nhóm 5xx nghĩa là server có vấn đề, gửi lại có thể được.",
        ],
        table: {
          head: ["Mã", "Nghĩa", "Ví dụ"],
          rows: [
            ["400", "Request sai định dạng", "Thiếu `quantity`, JSON hỏng"],
            ["401", "Chưa biết bạn là ai", "Không có token, token hết hạn"],
            ["403", "Biết bạn là ai, nhưng bạn không được phép", "Nhân viên mở trang quản trị"],
            ["404", "Không có thứ đó", "Đơn hàng 999"],
            ["409", "Request đúng, nhưng xung đột với trạng thái hiện tại", "Hết hàng, số dư không đủ"],
            ["500", "Server hỏng ngoài dự kiến", "Database không kết nối được"],
          ],
        },
      },
      {
        h: "Middleware là các lớp lồng nhau",
        p: [
          "Mỗi `app.Use(…)` thêm một lớp. Request đi qua từng lớp theo thứ tự bạn viết, tới endpoint, rồi response đi ngược trở ra. Trong mỗi lớp, code trước `await next(context)` chạy lúc đi vào, code sau nó chạy lúc đi ra.",
          "Một lớp không gọi `next` thì request dừng tại đó. `UseAuthorization` làm đúng như vậy khi trả 401.",
        ],
        code: cs`app.Use(async (context, next) =>
{
    // đi vào: request chưa tới endpoint
    await next(context);
    // đi ra: endpoint đã chạy xong, response có thể đã được gửi
});`,
      },
      {
        h: "Routing chọn endpoint trước, chạy sau",
        p: [
          "`WebApplication` tự thêm bước routing ở đầu pipeline: nó xem URL và method rồi **chọn** endpoint, chưa chạy. Nhờ vậy các middleware ở giữa đọc được thông tin của endpoint đó, ví dụ nó có `[Authorize]` không. Endpoint chỉ chạy ở cuối pipeline.",
        ],
      },
      {
        h: "ProblemDetails: một khuôn chung cho lỗi",
        p: [
          "RFC 9457 quy định một dạng JSON cho lỗi, kiểu nội dung `application/problem+json`, gồm `type`, `title`, `status`, `detail` và các field bạn thêm. Client chỉ cần viết một đoạn code đọc lỗi cho mọi endpoint.",
          "Gọi `builder.Services.AddProblemDetails()` một lần. Sau đó `UseExceptionHandler()` và `UseStatusCodePages()` tự trả đúng khuôn này.",
        ],
        code: cs`{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Không đủ hàng",
  "status": 409,
  "code": "out_of_stock"
}`,
        lang: "json",
      },
    ],
    more: { t: "Danh sách middleware có sẵn và thứ tự khuyến nghị (Microsoft Learn, tiếng Anh)", u: "https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/?view=aspnetcore-10.0" },
  },

  lessons: {
    "j-middleware-order": {
      can: "Xếp đúng thứ tự pipeline và nói được mỗi middleware phải đứng trước hoặc sau cái nào, vì sao.",
      master: ["M1"],
      minutes: 40,
      sections: [
        {
          h: "Vì sao token hợp lệ vẫn 401",
          p: [
            "`UseAuthentication` đọc token rồi gán `HttpContext.User`. `UseAuthorization` đọc yêu cầu của endpoint (`[Authorize]`, policy) và so với `User`. Đảo hai dòng thì lúc kiểm tra quyền, `User` vẫn là người ẩn danh, nên endpoint nào cần đăng nhập cũng trả 401.",
            "Không có exception, không có cảnh báo. Pipeline làm đúng thứ tự bạn viết.",
          ],
        },
        {
          h: "Thứ tự chuẩn và lý do",
          table: {
            head: ["Thứ tự", "Middleware", "Vì sao đứng ở đây"],
            rows: [
              ["1", "`UseExceptionHandler`", "Chỉ bắt được lỗi của những gì đứng sau nó"],
              ["2", "`UseHttpsRedirection`, file tĩnh", "Trả lời sớm, khỏi tốn công xác thực"],
              ["3", "`UseRouting`", "Chọn endpoint. `WebApplication` tự thêm, ít khi phải gọi"],
              ["4", "`UseCors`", "Response 401, 403 phía sau cũng cần header CORS"],
              ["5", "`UseAuthentication`", "Gán `User`"],
              ["6", "Middleware của bạn cần đọc `User`", "Trước đó thì `User` luôn ẩn danh"],
              ["7", "`UseAuthorization`", "Cần cả endpoint đã chọn lẫn `User`"],
              ["8", "Endpoint", "`MapGet`, `MapControllers`"],
            ],
          },
          after: ["Middleware ghi nhật ký truy cập cần cả tên người dùng lẫn những request bị từ chối thì phải nằm **giữa** authentication và authorization. Đặt sau authorization thì các request 401, 403 không bao giờ tới được nó."],
        },
        {
          h: "CORS đặt sai chỗ hỏng thế nào",
          p: [
            "Trước khi gửi request có token sang domain khác, trình duyệt gửi một request `OPTIONS` thăm dò (preflight), **không kèm token**. Nếu authorization đứng trước CORS và endpoint có khai báo CORS riêng (`RequireCors`, `[EnableCors]`), hoặc app bắt đăng nhập mặc định bằng `FallbackPolicy`, preflight nhận 401 và trình duyệt không gửi request thật.",
            "Không rơi vào hai trường hợp đó thì preflight vẫn qua, nhưng còn một lỗi khó thấy hơn: response 401 thiếu header CORS. Trình duyệt giấu luôn mã 401 và chỉ báo “CORS error”, nên lập trình viên frontend đi sửa CORS trong khi nguyên nhân là token hết hạn.",
          ],
        },
        {
          h: "Thứ WebApplication tự thêm",
          p: [
            "Khi đã đăng ký service tương ứng mà bạn không gọi `UseAuthentication` và `UseAuthorization`, `WebApplication` tự thêm chúng ở **đầu** pipeline, trước mọi middleware của bạn. Đăng nhập chạy đúng, nhưng authorization đã đứng trước `UseCors` và `UseExceptionHandler`.",
            "Vì vậy khi có gọi `UseCors`, hãy tự viết đủ cả ba dòng theo thứ tự: CORS, authentication, authorization.",
          ],
        },
      ],
      fix: {
        title: "Pipeline viết lại, mỗi dòng có lý do",
        code: cs`app.UseExceptionHandler();   // đầu tiên: bắt lỗi của mọi thứ phía sau
app.UseHttpsRedirection();
app.UseCors();               // trước auth: 401 cũng có header CORS
app.UseAuthentication();     // gán User
app.UseAuthorization();      // so User với yêu cầu của endpoint
app.MapControllers();`,
        why: [
          "`UseExceptionHandler()` không tham số cần `builder.Services.AddProblemDetails()` để biết trả lỗi theo khuôn nào. Thiếu dòng đó, app báo lỗi ngay khi khởi động.",
        ],
      },
      mistakes: [
        { wrong: "Đặt `UseExceptionHandler` ở giữa, sau vài middleware tự viết.", right: "Đặt đầu tiên. Exception của middleware đứng trước nó sẽ thành 500 trống trơn, không có ProblemDetails." },
        { wrong: "Thấy “CORS error” là nới `AllowAnyOrigin`.", right: "Mở tab Network hoặc gọi bằng curl xem mã thật. Rất hay là 401 hoặc 500 thiếu header CORS." },
        { wrong: "Tự kiểm tra `User.IsInRole` trong một middleware đứng đầu pipeline.", right: "Khai báo policy ở endpoint và để `UseAuthorization` làm. Middleware riêng thì phải đứng sau `UseAuthentication`." },
      ],
      followUp: "Đặt càng ngoài càng tốt, trước cả `UseExceptionHandler`, để thời gian đo gồm toàn bộ phần xử lý và bạn đọc được mã trạng thái cuối cùng (500 sau khi exception đã được xử lý). Nếu đặt bên trong exception handler thì khi có lỗi, dòng code sau `await next()` không chạy, nên phải dùng `try/finally`. Trước khi tự viết, hãy xem metric `http.server.request.duration` có sẵn từ .NET 8: nó đã đo việc này, kèm route và mã trạng thái.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "Xếp lại pipeline của cổng đối tác",
          minutes: 20,
          brief: [
            "Sau một lần dọn `Program.cs`, cổng đối tác hỏng theo nhiều kiểu cùng lúc. Các middleware đều đúng, chỉ có thứ tự sai. App đang bật `FallbackPolicy`: endpoint nào cũng phải đăng nhập.",
            "Sửa thứ tự trong `Pipeline.Configure` để:",
            "- Có token thì vào được, không có token thì 401, thiếu quyền thì 403.",
            "- Trang web ở `https://doitac.test` gọi được API, kể cả preflight, và đọc được mã 401 khi token hết hạn.",
            "- `TenantMiddleware` biết công ty của người đang đăng nhập.",
            "- `AuditMiddleware` ghi tên người dùng cho mọi request đã đăng nhập, **kể cả request bị 403**.",
            "- Lỗi văng ra ở bất kỳ đâu, kể cả trong middleware, đều thành 500 dạng ProblemDetails.",
            "Đọc phần code cho sẵn để biết từng middleware cần gì. Bạn chỉ sửa thứ tự, không viết thêm middleware.",
          ],
          given: cs`using System.Collections.Concurrent;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;

// Token giả lập: "Bearer ten:congty" hoặc "Bearer ten:congty:admin"
public class DemoAuth(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var header = Request.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer ")) return Task.FromResult(AuthenticateResult.NoResult());
        var parts = header["Bearer ".Length..].Split(':');
        var claims = new List<Claim> { new(ClaimTypes.Name, parts[0]), new("tenant", parts[1]) };
        if (parts.Length > 2) claims.Add(new(ClaimTypes.Role, parts[2]));
        var user = new ClaimsPrincipal(new ClaimsIdentity(claims, Scheme.Name));
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(user, Scheme.Name)));
    }
}

public class AuditTrail { public ConcurrentQueue<(string User, string Path, int Status)> Entries { get; } = new(); }

// Ghi ai đã gọi gì và nhận mã nào
public class AuditMiddleware(RequestDelegate next, AuditTrail trail)
{
    public async Task InvokeAsync(HttpContext context)
    {
        await next(context);
        trail.Entries.Enqueue((context.User.Identity?.Name ?? "(khách)", context.Request.Path, context.Response.StatusCode));
    }
}

// Tìm công ty của người đang đăng nhập để endpoint dùng
public class TenantMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var tenant = context.User.FindFirst("tenant")?.Value;
        if (tenant == "congty-la") throw new InvalidOperationException("Không có cấu hình cho công ty này");
        context.Items["tenant"] = tenant;
        await next(context);
    }
}

public static class Setup
{
    public static void Services(WebApplicationBuilder builder)
    {
        builder.Services.AddProblemDetails();
        builder.Services.AddSingleton<AuditTrail>();
        builder.Services.AddAuthentication("Demo").AddScheme<AuthenticationSchemeOptions, DemoAuth>("Demo", _ => { });
        builder.Services.AddAuthorization(o =>
            o.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());
        builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
            p.WithOrigins("https://doitac.test").AllowAnyHeader().AllowAnyMethod()));
    }

    public static void Endpoints(WebApplication app)
    {
        app.MapGet("/orders", (HttpContext c) => $"{c.User.Identity!.Name}@{c.Items["tenant"]}");
        app.MapGet("/admin", () => "ok").RequireAuthorization(p => p.RequireRole("admin"));
    }
}
`,
          starter: cs`public static class Pipeline
{
    public static void Configure(WebApplication app)
    {
        app.UseMiddleware<TenantMiddleware>();
        app.UseExceptionHandler();
        app.UseAuthorization();
        app.UseAuthentication();
        app.UseMiddleware<AuditMiddleware>();
        app.UseCors();

        Setup.Endpoints(app);
    }
}
`,
          tests: cs`const string An = "Authorization: Bearer an:alpha";
const string Origin = "Origin: https://doitac.test";
Task<LabWeb> Start() => LabWeb.StartAsync(Setup.Services, Pipeline.Configure);

Lab.Check("Có token thì vào được, không có thì 401, thiếu quyền thì 403",
    "UseAuthorization so quyền với HttpContext.User, mà User chỉ có sau khi UseAuthentication chạy. Đảo thứ tự thì ai cũng là khách.",
    async () =>
    {
        await using var web = await Start();
        Expect.Equal(200, (await web.GetAsync("/orders", An)).Status, "có token");
        Expect.Equal(401, (await web.GetAsync("/orders")).Status, "không có token");
        Expect.Equal(403, (await web.GetAsync("/admin", An)).Status, "không phải admin");
        Expect.Equal(200, (await web.GetAsync("/admin", "Authorization: Bearer chi:alpha:admin")).Status, "là admin");
    });

Lab.Check("Preflight qua được dù không có token",
    "Trình duyệt gửi OPTIONS không kèm token. FallbackPolicy bắt đăng nhập, nên nếu authorization đứng trước CORS thì preflight nhận 401.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.SendAsync("OPTIONS", "/orders", null, Origin, "Access-Control-Request-Method: GET", "Access-Control-Request-Headers: authorization");
        Expect.Equal(204, r.Status, "mã trạng thái của preflight");
        Expect.Equal("https://doitac.test", r.Header("Access-Control-Allow-Origin"), "Access-Control-Allow-Origin");
    });

Lab.Check("Frontend đọc được mã 401",
    "Response 401 thiếu header CORS thì trình duyệt giấu mã thật và chỉ báo lỗi CORS. UseCors phải bọc bên ngoài UseAuthorization.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.GetAsync("/orders", Origin);
        Expect.Equal(401, r.Status, "mã trạng thái");
        Expect.Equal("https://doitac.test", r.Header("Access-Control-Allow-Origin"), "Access-Control-Allow-Origin trên response 401");
    });

Lab.Check("Endpoint biết công ty của người gọi",
    "TenantMiddleware đọc claim từ HttpContext.User. Chạy trước UseAuthentication thì User chưa có claim nào.",
    async () =>
    {
        await using var web = await Start();
        Expect.Equal("an@alpha", (await web.GetAsync("/orders", An)).Body, "nội dung trả về");
    });

Lab.Check("Nhật ký có tên người dùng, kể cả khi bị 403",
    "Đặt trước UseAuthentication thì chưa có tên. Đặt sau UseAuthorization thì request bị từ chối không đi tới. Chỗ đúng nằm giữa hai dòng đó.",
    async () =>
    {
        await using var web = await Start();
        await web.GetAsync("/orders", An);
        await web.GetAsync("/admin", An);
        var trail = web.App.Services.GetRequiredService<AuditTrail>().Entries;
        Expect.Sequence([("an", "/orders", 200), ("an", "/admin", 403)], trail, "nhật ký");
    });

Lab.Check("Lỗi trong middleware cũng thành ProblemDetails",
    "UseExceptionHandler chỉ bắt được lỗi của những gì đứng sau nó. TenantMiddleware văng lỗi khi đứng trước thì client nhận 500 với body rỗng.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.GetAsync("/orders", "Authorization: Bearer an:congty-la");
        Expect.Equal(500, r.Status, "mã trạng thái");
        Expect.Contains("application/problem+json", r.Header("Content-Type"), "Content-Type");
    });

Lab.Done();
`,
          solution: cs`public static class Pipeline
{
    public static void Configure(WebApplication app)
    {
        app.UseExceptionHandler();                // bắt lỗi của mọi thứ phía sau
        app.UseCors();                            // 401, 403 phía sau cũng có header CORS
        app.UseAuthentication();                  // từ đây trở đi mới biết User
        app.UseMiddleware<AuditMiddleware>();     // có tên, và thấy cả request bị từ chối
        app.UseMiddleware<TenantMiddleware>();
        app.UseAuthorization();

        Setup.Endpoints(app);
    }
}
`,
          hints: [
            "Với mỗi middleware, ghi ra hai điều: nó cần đọc gì đã có sẵn, và nó cần thấy kết quả của những ai phía sau.",
            "`AuditMiddleware` cần `User` (vậy phải sau authentication) và cần thấy mã 403 (vậy phải bọc bên ngoài authorization).",
          ],
          debrief: "`TenantMiddleware` đứng trước hay sau authorization đều đạt. Đứng sau thì request bị từ chối khỏi tốn công tìm công ty, đứng trước thì policy phân quyền dùng được thông tin công ty. Khi thêm một middleware mới vào dự án, hãy ghi một dòng chú thích nói nó phải đứng cạnh ai, vì người dọn code sau bạn không nhìn thấy ràng buộc đó.",
        },
      ],
      recall: [
        {
          q: "App gọi `AddAuthentication`, `AddAuthorization` và chỉ có dòng này trong pipeline. Token hết hạn thì trang web ở domain khác thấy gì?",
          code: cs`var app = builder.Build();
app.UseCors();
app.MapGet("/me", (ClaimsPrincipal u) => u.Identity!.Name).RequireAuthorization();
app.Run();`,
          options: [
            { t: "Lỗi CORS, dù server đã trả 401", ok: true, why: "`WebApplication` tự thêm authentication và authorization ở đầu pipeline, trước `UseCors`. Response 401 không đi qua CORS nên thiếu header, và trình duyệt giấu mã thật." },
            { t: "401 kèm đủ header CORS", why: "Muốn vậy phải tự gọi `UseCors`, `UseAuthentication`, `UseAuthorization` theo đúng thứ tự đó." },
            { t: "200 với tên rỗng, vì thiếu `UseAuthorization`", why: "Không gọi thì `WebApplication` vẫn tự thêm khi đã đăng ký service, nên endpoint vẫn được bảo vệ." },
            { t: "500, vì không có middleware xác thực", why: "Middleware được thêm tự động. Lỗi ở đây là vị trí của nó so với CORS." },
          ],
        },
        {
          q: "Một middleware nén response cần xử lý được cả trang lỗi 500 do `UseExceptionHandler` tạo ra. Nó nên đứng ở đâu?",
          options: [
            { t: "Trước `UseExceptionHandler`", ok: true, why: "Response đi ngược từ trong ra ngoài. Muốn thấy thứ exception handler viết ra, nó phải bọc bên ngoài." },
            { t: "Ngay sau `UseExceptionHandler`", why: "Khi có exception, lớp này đã bị bỏ qua trên đường đi ra. Trang lỗi được viết ở lớp ngoài nó." },
            { t: "Cuối cùng, ngay trước endpoint", why: "Chỉ thấy response do endpoint tạo ra, không thấy response của các lớp ngoài." },
            { t: "Vị trí nào cũng được", why: "Thứ tự quyết định lớp nào thấy kết quả của lớp nào." },
          ],
        },
      ],
      sources: [
        { t: "ASP.NET Core middleware: thứ tự và những gì WebApplication tự thêm", u: "https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/?view=aspnetcore-10.0" },
      ],
    },

    "j-response-started": {
      can: "Gắn header đúng thời điểm và xử lý được lỗi xảy ra khi response đã gửi đi một nửa.",
      master: ["M1"],
      minutes: 40,
      sections: [
        {
          h: "Thời điểm header bị khóa",
          p: [
            "Header phải đi trước body. Khi endpoint ghi và đẩy những byte body đầu tiên, Kestrel gửi dòng trạng thái và header trước, rồi khóa lại. Lúc đó `Response.HasStarted` là true, và mọi cố gắng sửa header hay status đều ném `InvalidOperationException`.",
            "Code sau `await next(context)` chạy lúc response đi ra, tức là sau khi endpoint đã ghi JSON. Endpoint trả 204 không có body, header chưa được gửi cho tới khi pipeline kết thúc, nên ở đó middleware chạy được. Chạy được ở vài endpoint làm lỗi này khó nhận ra hơn.",
          ],
        },
        {
          h: "OnStarting: hẹn trước",
          p: [
            "`Response.OnStarting(callback)` đăng ký một hàm chạy **ngay trước** khi header được gửi, dù lúc đó là lúc nào. Đăng ký trước khi gọi `next`, và đọc giá trị cần ghi bên trong callback.",
            "Callback chỉ biết những gì đã xảy ra tới lúc đó. Endpoint đẩy ra một file dài thì thời gian đo được là thời gian tới byte đầu tiên, không phải tổng thời gian.",
          ],
        },
        {
          h: "Lỗi xảy ra sau khi đã gửi một nửa",
          p: [
            "Bạn đang xuất CSV, tới dòng 5.000 thì database ngắt. Status 200 đã đi rồi, không đổi thành 500 được. Hai cách xử lý sai hay gặp:",
          ],
          list: [
            "Viết thêm JSON báo lỗi: người dùng nhận một file CSV có đoạn JSON ở cuối, status vẫn 200.",
            "Bắt exception, ghi log rồi thôi: response kết thúc bình thường. Người dùng nhận file thiếu mà không có dấu hiệu nào.",
          ],
          after: ["Cách đúng là ghi log rồi cắt kết nối, bằng `throw;` hoặc `context.Abort()`. Client sẽ thấy tải về thất bại, và đó là thông tin đúng. Kestrel tự cắt kết nối khi exception thoát ra ngoài lúc response đã bắt đầu."],
        },
        {
          h: "Chỉ cần theo dõi latency thì đừng tự viết",
          table: {
            head: ["Nhu cầu", "Dùng"],
            rows: [
              ["Biểu đồ p95 theo endpoint, cảnh báo", "Metric `http.server.request.duration` có sẵn từ .NET 8, đọc bằng OpenTelemetry"],
              ["Xem một request chậm ở đâu", "Trace của OpenTelemetry"],
              ["Ghi từng request vào log", "`UseHttpLogging`"],
              ["Lập trình viên frontend muốn thấy ngay trong trình duyệt", "Header `Server-Timing` gắn bằng `OnStarting`"],
            ],
          },
        },
      ],
      fix: {
        title: "Đăng ký trước khi gọi next",
        code: cs`app.Use(async (context, next) =>
{
    var start = Stopwatch.GetTimestamp();
    context.Response.OnStarting(() =>
    {
        var ms = Stopwatch.GetElapsedTime(start).TotalMilliseconds;
        context.Response.Headers["X-Elapsed-Ms"] = ((long)ms).ToString();
        return Task.CompletedTask;
    });
    await next(context);
});`,
        why: [
          "Giá trị được tính trong callback. Tính `ms` ở ngoài rồi dùng bên trong thì luôn ra 0.",
          "Đặt header trước `next` cũng được nếu bạn đã biết giá trị từ đầu, ví dụ mã request.",
        ],
      },
      mistakes: [
        { wrong: "Bọc dòng gắn header bằng `if (!Response.HasStarted)`.", right: "Hết exception nhưng header vẫn thiếu ở mọi endpoint có body. Dùng `OnStarting`." },
        { wrong: "Middleware bắt exception rồi luôn đặt `StatusCode = 500`.", right: "Kiểm `HasStarted` trước. Chưa bắt đầu thì `Response.Clear()` rồi viết lỗi. Đã bắt đầu thì ghi log và để kết nối bị cắt." },
        { wrong: "Đổi status thành 500 nhưng quên xóa header endpoint đã đặt.", right: "`Response.Clear()` xóa cả header, status lẫn body chưa gửi. Thiếu nó, trang lỗi có thể mang `Content-Disposition` và bị tải về thành file." },
      ],
      followUp: "Không đổi được status hay header nữa, vì chúng đã nằm ở phía client. Còn làm được hai việc: ghi log kèm exception để có dấu vết, và cắt kết nối để client biết response bị hỏng (`throw;` để Kestrel cắt, hoặc `context.Abort()`). Đừng viết thêm nội dung lỗi vào body, vì nó sẽ nằm lẫn trong dữ liệu. `UseExceptionHandler` có sẵn của ASP.NET Core cũng xử sự như vậy: nó kiểm `HasStarted`, ghi log rồi ném lại. Với file lớn mà phải biết chắc đầy đủ, hãy tạo file xong ở nơi khác rồi mới cho tải.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "File CSV cụt mà không ai biết",
          minutes: 20,
          brief: [
            "Kế toán đối soát bằng file CSV tải từ hệ thống. Tuần trước file thiếu nửa sau, cuối file có một đoạn JSON lạ, còn trình duyệt vẫn báo tải thành công.",
            "Sửa `ResponseGuard` (middleware đứng đầu pipeline):",
            "- Mọi response thành công có header `X-Db-Queries`, là số câu truy vấn tính tới lúc response bắt đầu được gửi (`DbCounter.Queries`).",
            "- Lỗi xảy ra **trước** khi gửi: trả 500 dạng `application/problem+json`. Không còn header nào endpoint đã đặt cho file.",
            "- Lỗi xảy ra **sau** khi đã gửi một phần: client phải thấy là tải thất bại, và không có nội dung nào được viết thêm.",
            "- Cả hai trường hợp đều có log mức `Error` kèm exception.",
          ],
          given: cs`// Tầng dữ liệu tăng số này mỗi lần chạy một câu truy vấn trong request
public class DbCounter { public int Queries; }

public static class Reports
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/summary", (DbCounter db) => { db.Queries += 2; return new { Total = 120 }; });

        app.MapDelete("/drafts", (DbCounter db) => { db.Queries += 1; return Results.NoContent(); });

        // Đọc dữ liệu tới đâu ghi ra tới đó
        app.MapGet("/export", async (HttpContext context, DbCounter db) =>
        {
            db.Queries += 3;
            context.Response.ContentType = "text/csv";
            context.Response.Headers.ContentDisposition = "attachment; filename=doisoat.csv";
            await context.Response.WriteAsync("id,amount\n1,500\n");
            await context.Response.Body.FlushAsync();
            db.Queries += 1;
            if (context.Request.Query.ContainsKey("broken")) throw new IOException("Mất kết nối tới database");
            await context.Response.WriteAsync("2,700\n");
        });

        // Hỏng ngay khi chuẩn bị, chưa ghi byte nào
        app.MapGet("/export-fail", (HttpContext context, DbCounter db) =>
        {
            db.Queries += 1;
            context.Response.ContentType = "text/csv";
            context.Response.Headers.ContentDisposition = "attachment; filename=doisoat.csv";
            throw new IOException("Không mở được database");
        });
    }
}
`,
          starter: cs`using Microsoft.AspNetCore.Mvc;

public class ResponseGuard(RequestDelegate next, ILogger<ResponseGuard> log)
{
    public async Task InvokeAsync(HttpContext context, DbCounter db)
    {
        try
        {
            await next(context);
            if (!context.Response.HasStarted)
                context.Response.Headers["X-Db-Queries"] = db.Queries.ToString();
        }
        catch (Exception ex)
        {
            log.LogError("Lỗi: " + ex.Message);
            if (!context.Response.HasStarted) context.Response.StatusCode = 500;
            var problem = new ProblemDetails { Status = 500, Title = "Có lỗi khi xử lý yêu cầu" };
            await context.Response.WriteAsJsonAsync(problem);
        }
    }
}
`,
          tests: cs`Task<LabWeb> Start() => LabWeb.StartAsync(
    b => b.Services.AddScoped<DbCounter>(),
    app => { app.UseMiddleware<ResponseGuard>(); Reports.Map(app); });

Lab.Check("Response có body vẫn có header",
    "Sau await next(), endpoint đã ghi JSON nên header bị khóa. Kiểm HasStarted chỉ giấu lỗi đi. Đăng ký Response.OnStarting trước khi gọi next.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.GetAsync("/summary");
        Expect.Equal(200, r.Status, "mã trạng thái");
        Expect.Equal("2", r.Header("X-Db-Queries"), "X-Db-Queries của /summary");
    });

Lab.Check("Response không có body cũng có header",
    "Endpoint 204 không ghi body. OnStarting vẫn chạy khi pipeline kết thúc, nên không cần xử lý riêng.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.SendAsync("DELETE", "/drafts");
        Expect.Equal(204, r.Status, "mã trạng thái");
        Expect.Equal("1", r.Header("X-Db-Queries"), "X-Db-Queries của /drafts");
    });

Lab.Check("Header đọc giá trị đúng lúc bắt đầu gửi",
    "File CSV được đẩy ra sau 3 câu truy vấn, câu thứ 4 chạy sau đó. Ra 0 nghĩa là bạn đọc db.Queries trước khi endpoint chạy, hãy đọc nó bên trong callback.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.GetAsync("/export");
        Expect.Equal("id,amount\n1,500\n2,700\n", r.Body, "nội dung file");
        Expect.Equal("3", r.Header("X-Db-Queries"), "X-Db-Queries của /export");
    });

Lab.Check("Lỗi trước khi gửi thành 500 ProblemDetails",
    "Endpoint đã đặt Content-Disposition trước khi hỏng. Không xóa thì trình duyệt tải trang lỗi về thành file doisoat.csv. Gọi Response.Clear() trước khi viết lỗi, và đặt đúng Content-Type.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.GetAsync("/export-fail");
        Expect.Equal(500, r.Status, "mã trạng thái");
        Expect.Contains("application/problem+json", r.Header("Content-Type"), "Content-Type");
        Expect.Equal(null, r.Header("Content-Disposition"), "Content-Disposition");
        Expect.False(r.Body.Contains("database"), "Thông báo lỗi nội bộ bị trả ra ngoài: " + r.Body);
    });

Lab.Check("Lỗi giữa chừng thì client biết là tải hỏng",
    "Bắt exception rồi để middleware kết thúc bình thường thì client nhận 200 với file cụt. Khi HasStarted đã true, hãy để kết nối bị cắt: ném lại bằng throw; hoặc gọi context.Abort().",
    async () =>
    {
        await using var web = await Start();
        try
        {
            var r = await web.GetAsync("/export?broken=1");
            Expect.Fail($"Client nhận {r.Status} và tưởng đã tải xong. Nội dung: {r.Body}");
        }
        catch (HttpRequestException) { }
    });

Lab.Check("Cả hai loại lỗi đều có log kèm exception",
    "Chỉ ghi ex.Message thì mất stack trace. Truyền ex làm tham số đầu tiên: log.LogError(ex, \"…\"). Khi lỗi xảy ra giữa chừng, log là dấu vết duy nhất còn lại.",
    async () =>
    {
        foreach (var path in new[] { "/export-fail", "/export?broken=1" })
        {
            await using var web = await Start();
            try { await web.GetAsync(path); } catch (HttpRequestException) { }
            var mine = web.Logs.Entries.Where(e => e.Category == "ResponseGuard" && e.Level == LogLevel.Error).ToList();
            Expect.Equal(1, mine.Count, $"số dòng log Error của ResponseGuard với {path}");
            Expect.True(mine[0].Exception is IOException, $"Log của {path} phải kèm IOException");
        }
    });

Lab.Done();
`,
          solution: cs`using Microsoft.AspNetCore.Mvc;

public class ResponseGuard(RequestDelegate next, ILogger<ResponseGuard> log)
{
    public async Task InvokeAsync(HttpContext context, DbCounter db)
    {
        context.Response.OnStarting(() =>
        {
            context.Response.Headers["X-Db-Queries"] = db.Queries.ToString();
            return Task.CompletedTask;
        });

        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            log.LogError(ex, "Lỗi khi xử lý {Path}, đã gửi một phần: {Started}", context.Request.Path, context.Response.HasStarted);

            // Đã gửi rồi thì không sửa được nữa. Ném lại để Kestrel cắt kết nối
            if (context.Response.HasStarted) throw;

            context.Response.Clear();
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            var problem = new ProblemDetails { Status = 500, Title = "Có lỗi khi xử lý yêu cầu" };
            await context.Response.WriteAsJsonAsync(problem, options: null, contentType: "application/problem+json");
        }
    }
}
`,
          hints: [
            "Tách khối `catch` thành hai nhánh theo `context.Response.HasStarted`. Nhánh nào còn sửa được response, nhánh nào không?",
            "`WriteAsJsonAsync` tự đặt Content-Type là `application/json`. Truyền tham số `contentType: \"application/problem+json\"`, hoặc dùng `Results.Problem(…).ExecuteAsync(context)`.",
          ],
          debrief: "Trong dự án thật, phần xử lý lỗi nên giao cho `UseExceptionHandler`, vì nó đã làm đúng cả hai nhánh. Bài này bắt bạn tự viết để hiểu nó làm gì. Khi viết thật, tách thêm một trường hợp: client đóng tab giữa chừng cũng gây exception (`context.RequestAborted` đã bị hủy), và đó không phải lỗi của server nên không cần log mức Error.",
        },
      ],
      recall: [
        {
          q: "Gọi endpoint này thì client nhận được gì?",
          code: cs`app.MapGet("/r/{id}", async (int id, HttpContext c) =>
{
    await c.Response.WriteAsync("Không thấy " + id);
    c.Response.StatusCode = 404;
});`,
          options: [
            { t: "Status 200, rồi kết nối bị cắt vì server ném exception", ok: true, why: "`WriteAsync` đã gửi header với status 200. Dòng sau ném `InvalidOperationException`, response không kết thúc hợp lệ. Đặt status trước khi ghi body." },
            { t: "Status 404 kèm dòng chữ, vì status được gửi lúc endpoint kết thúc", why: "Status là dòng đầu tiên của response. Nó đi cùng header, trước byte body đầu tiên." },
            { t: "Status 200 kèm dòng chữ, dòng gán 404 bị bỏ qua trong im lặng", why: "ASP.NET Core không bỏ qua. Nó ném exception, và bạn sẽ thấy lỗi trong log của server." },
            { t: "Status 500 dạng ProblemDetails do exception handler viết lại", why: "Exception handler cũng không sửa được response đã bắt đầu. Nó chỉ ghi log rồi ném lại." },
          ],
        },
        {
          q: "Endpoint xuất file 2 GB gặp lỗi ở giữa. Middleware bắt exception, ghi log, không ném lại. Người dùng thấy gì?",
          options: [
            { t: "Tải xong bình thường, nhưng file thiếu", ok: true, why: "Middleware kết thúc êm nên server gửi dấu kết thúc hợp lệ. Trình duyệt không có cách nào biết dữ liệu chưa đủ." },
            { t: "Trang lỗi 500", why: "Status 200 đã được gửi từ đầu, không đổi được nữa." },
            { t: "Trình duyệt báo tải thất bại", why: "Điều này chỉ xảy ra khi kết nối bị cắt, tức là exception thoát ra ngoài hoặc có gọi `Abort()`." },
            { t: "Trình duyệt tự tải lại từ chỗ dừng", why: "Tải tiếp cần server hỗ trợ `Range` và client biết là chưa xong. Ở đây client tưởng đã xong." },
          ],
        },
      ],
    },

    "j-validation": {
      can: "Chặn dữ liệu sai ở đúng tầng, và trả lỗi mà client đọc được bằng máy: lỗi định dạng riêng, lỗi nghiệp vụ riêng.",
      master: ["M1", "M2"],
      minutes: 50,
      sections: [
        {
          h: "Hai loại sai, hai câu hỏi khác nhau",
          table: {
            head: ["", "Sai định dạng", "Sai nghiệp vụ"],
            rows: [
              ["Câu hỏi", "Request này có đọc được và hợp lý không?", "Lúc này có được phép làm việc đó không?"],
              ["Cần tra database", "Không", "Thường có"],
              ["Ví dụ", "`quantity: -5`, thiếu email", "Hoàn 3 cái trong khi chỉ mua 2"],
              ["Kiểm ở", "Rìa API", "Service hoặc domain"],
              ["Trả về", "400 kèm lỗi từng field", "409 hoặc 422 kèm một mã lỗi cố định"],
            ],
          },
          after: ["Gộp cả hai vào một câu “Dữ liệu không hợp lệ” thì frontend không biết nên tô đỏ ô nhập hay hiện thông báo hết hàng."],
        },
        {
          h: "Mỗi lớp giữ một cửa",
          p: [
            "Validate ở giao diện chỉ để người dùng đỡ mất công, ai cũng gọi thẳng API được. Validate ở API chặn request sai hình dạng. Service phải kiểm lại quy tắc của mình, vì nó còn được gọi từ job, từ message queue, từ service khác.",
            "Lớp cuối là database: `CHECK (Quantity > 0)`, `UNIQUE`, `NOT NULL`. Nó đúng cả khi code có lỗi hoặc có người sửa dữ liệu bằng tay. `quantity: -5` trong tình huống đầu bài lọt được là vì cả bốn lớp cùng tin rằng lớp khác đã kiểm.",
          ],
        },
        {
          h: "Controller và Minimal API khác nhau",
          p: [
            "Controller có `[ApiController]` thì tự validate theo attribute và trả 400 kèm `ValidationProblemDetails` trước khi vào action.",
            "Minimal API **không** tự làm việc đó. Bạn đặt `[Range(1, 100)]` rồi quên, attribute nằm đó cho đẹp và `-5` vẫn đi vào. Từ .NET 10 có cách chính thức:",
          ],
          code: cs`builder.Services.AddValidation();   // .NET 10, kiểu dữ liệu phải là public

app.MapPost("/orders", (CreateOrder order) => …);   // sai thì tự trả 400 kèm errors

public record CreateOrder([Required] string? Sku, [Range(1, 1000)] int Quantity);`,
          after: ["`AddValidation` dựa vào source generator chạy lúc build, nên bài lab trong app này không dùng được. Ở bài thực hành bạn sẽ gọi `Validator` bằng tay, cũng là cách làm trên .NET 8 và 9."],
        },
        {
          h: "Ba cái bẫy của DataAnnotations",
          list: [
            "`[Required]` trên `int` vô tác dụng. Thiếu field trong JSON thì giá trị là 0, và 0 không phải null. Dùng `int?` kèm `[Required]`, hoặc `[Range]` không chứa 0.",
            "`Validator.TryValidateObject(obj, ctx, results)` mặc định **chỉ kiểm `[Required]`**. Phải truyền `validateAllProperties: true` thì `[Range]`, `[MaxLength]`… mới chạy.",
            "Với record viết gọn, attribute gắn vào tham số chứ không gắn vào property, nên `Validator` không thấy. Viết `[property: Range(1, 10)] int Quantity`, hoặc dùng property thường. `AddValidation()` của .NET 10 thì đọc được cả hai.",
          ],
          after: ["Thêm nữa, `Validator` không đi vào phần tử của danh sách con. Đơn hàng có `Lines` thì phải tự kiểm từng dòng, hoặc dùng `AddValidation()` hay FluentValidation."],
        },
        {
          h: "JSON hỏng thì ai trả lời",
          p: [
            "Client gửi `\"quantity\": \"ba\"`. Request chết ở bước đọc JSON, trước khi tới code của bạn. Minimal API trả 400 với **body rỗng** ở Production. Thêm `AddProblemDetails()` và `app.UseStatusCodePages()` thì mọi mã lỗi không có body được điền ProblemDetails, nên client luôn nhận cùng một khuôn.",
          ],
        },
      ],
      fix: {
        title: "Ba lớp cho một phiếu hoàn hàng",
        code: cs`public class RefundRequest
{
    [Required, Range(1, 1000)] public int? Quantity { get; init; }
}

// Lớp 1, rìa API: hình dạng của request
app.MapPost("/orders/{id:int}/refunds", (int id, RefundRequest request, RefundService refunds) =>
{
    var errors = new List<ValidationResult>();
    if (!Validator.TryValidateObject(request, new ValidationContext(request), errors, validateAllProperties: true))
        return Results.ValidationProblem(errors
            .SelectMany(e => e.MemberNames, (e, name) => (name, e.ErrorMessage!))
            .GroupBy(x => x.name)
            .ToDictionary(g => g.Key, g => g.Select(x => x.Item2).ToArray()));

    // Lớp 2, service: quy tắc nghiệp vụ, đúng với mọi nơi gọi
    return refunds.Refund(id, request.Quantity!.Value) switch
    {
        RefundResult.Done => Results.NoContent(),
        RefundResult.MoreThanBought => Results.Problem(
            statusCode: 409, title: "Hoàn nhiều hơn số đã mua",
            extensions: new Dictionary<string, object?> { ["code"] = "refund_exceeds_purchase" }),
        _ => Results.NotFound(),
    };
});

// Lớp 3, database: ALTER TABLE Refunds ADD CONSTRAINT CK_Quantity CHECK (Quantity > 0)`,
        why: [
          "`code` là một chuỗi cố định cho máy đọc. `title` là câu cho người đọc và có thể sửa lời bất cứ lúc nào, nên client đừng so sánh theo `title`.",
          "Service trả kết quả thay vì ném exception, vì “hết hàng” là chuyện bình thường, không phải sự cố.",
        ],
      },
      mistakes: [
        { wrong: "Chỉ kiểm ở API, service tin dữ liệu truyền vào.", right: "Service tự bảo vệ quy tắc của nó. Job nhập file đêm không đi qua endpoint nào cả." },
        { wrong: "Trả 200 kèm `{ \"success\": false }`.", right: "Dùng mã 4xx. Công cụ giám sát, retry và cache đều đọc mã trạng thái, không đọc body của bạn." },
        { wrong: "Báo từng lỗi một: sửa ô này xong mới biết ô kia sai.", right: "Kiểm hết rồi trả mọi lỗi trong một lần, theo tên field." },
      ],
      followUp: "Từ .NET 10: gọi `builder.Services.AddValidation()`, các kiểu dùng trong endpoint được kiểm theo DataAnnotations và tự trả 400 kèm `errors`; muốn bỏ qua một endpoint thì gọi `.DisableValidation()`. Kiểu phải là `public`. Trên .NET 8 và 9 thì viết một endpoint filter gọi `Validator.TryValidateObject` với `validateAllProperties: true` rồi trả `Results.ValidationProblem`, hoặc dùng FluentValidation trong filter đó. Quy tắc phức tạp, phụ thuộc nhiều field thì FluentValidation dễ đọc và dễ test hơn attribute. Dù chọn cách nào, quy tắc nghiệp vụ vẫn nằm ở service.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "Chuyển điểm thưởng số âm",
          minutes: 28,
          brief: [
            "Hội viên phát hiện chuyển `-500` điểm cho người khác thì điểm của mình tăng lên. App di động còn kêu: lỗi nào cũng chỉ nhận một câu “Lỗi”, không biết hiện ở ô nào.",
            "Sửa file để `POST /transfers` với body `{ \"to\": \"M0002\", \"points\": 50, \"note\": \"…\" }` xử lý như sau:",
            "- **Sai định dạng** thì 400 ProblemDetails có `errors` theo tên field, báo **mọi** field sai trong một lần. `to` bắt buộc, dạng `M` và 4 chữ số. `points` bắt buộc, từ 1 tới 10.000. `note` không bắt buộc, tối đa 100 ký tự.",
            "- **JSON hỏng hoặc sai kiểu** cũng phải là 400 dạng `application/problem+json`, không để body rỗng.",
            "- **Sai nghiệp vụ** thì 409 ProblemDetails có thêm field `code`: `unknown_member` khi người nhận không tồn tại, `not_enough_points` khi không đủ điểm.",
            "- Thành công thì 200 và `{ \"balance\": số điểm còn lại }`.",
            "- `PointService.Transfer` còn được job tặng điểm gọi trực tiếp. Điểm nhỏ hơn 1 thì nó phải ném `ArgumentOutOfRangeException`.",
            "Người gửi lấy từ header `X-Member` (giả lập đăng nhập), luôn hợp lệ. Giữ nguyên tên method và tham số.",
          ],
          given: cs`// Kho điểm trong bộ nhớ, thay cho database
public class PointStore
{
    public Dictionary<string, int> Balances { get; } = new() { ["M0001"] = 100, ["M0002"] = 20 };
}

public enum TransferResult { Done, UnknownMember, NotEnoughPoints }
`,
          starter: cs`using System.ComponentModel.DataAnnotations;

public class TransferRequest
{
    [Required] public string? To { get; init; }
    [Required] public int Points { get; init; }
    public string? Note { get; init; }
}

public class PointService(PointStore store)
{
    private readonly Lock _gate = new();

    public TransferResult Transfer(string from, string to, int points)
    {
        lock (_gate)
        {
            store.Balances[from] -= points;
            store.Balances[to] = store.Balances.GetValueOrDefault(to) + points;
            return TransferResult.Done;
        }
    }
}

public static class TransferApi
{
    public static void AddServices(IServiceCollection services)
    {
        services.AddSingleton<PointStore>();
        services.AddSingleton<PointService>();
    }

    public static void Map(WebApplication app)
    {
        app.MapPost("/transfers", (TransferRequest request, HttpContext context, PointService points, PointStore store) =>
        {
            var from = context.Request.Headers["X-Member"].ToString();
            var errors = new List<ValidationResult>();
            if (!Validator.TryValidateObject(request, new ValidationContext(request), errors))
                return Results.BadRequest("Lỗi");

            points.Transfer(from, request.To!, request.Points);
            return Results.Ok(new { balance = store.Balances[from] });
        });
    }
}
`,
          tests: cs`using System.Text.Json;

Task<LabWeb> Start() => LabWeb.StartAsync(b => TransferApi.AddServices(b.Services), TransferApi.Map);
Task<LabResponse> Send(LabWeb web, string json) => web.PostAsync("/transfers", json, "X-Member: M0001");
Dictionary<string, int> Balances(LabWeb web) => web.App.Services.GetRequiredService<PointStore>().Balances;

// Tên các field có lỗi, viết thường để không phụ thuộc cách đặt tên
static string[] ErrorFields(LabResponse r)
{
    Expect.Equal(400, r.Status, "mã trạng thái");
    Expect.Contains("application/problem+json", r.Header("Content-Type"), "Content-Type");
    if (!r.Json().TryGetProperty("errors", out var errors)) { Expect.Fail("Body không có 'errors': " + r.Body); return []; }
    return errors.EnumerateObject().Select(p => p.Name.ToLowerInvariant()).Order().ToArray();
}

Lab.Check("Chuyển đúng thì điểm đổi đúng",
    "Luồng bình thường: người gửi giảm, người nhận tăng, trả về số điểm còn lại.",
    async () =>
    {
        await using var web = await Start();
        var r = await Send(web, "{\"to\":\"M0002\",\"points\":30,\"note\":\"cảm ơn\"}");
        Expect.Equal(200, r.Status, "mã trạng thái");
        Expect.Equal(70, r.Json().GetProperty("balance").GetInt32(), "balance");
        Expect.Equal(50, Balances(web)["M0002"], "điểm của người nhận");
    });

Lab.Check("Số âm, số 0 và quá lớn đều bị chặn",
    "[Range] có gắn cũng không chạy nếu TryValidateObject thiếu validateAllProperties: true. Mặc định nó chỉ kiểm [Required].",
    async () =>
    {
        await using var web = await Start();
        foreach (var points in new[] { -500, 0, 10_001 })
            Expect.Sequence(["points"], ErrorFields(await Send(web, $"{{\"to\":\"M0002\",\"points\":{points}}}")), $"các field lỗi khi points = {points}");
        Expect.Equal(100, Balances(web)["M0001"], "điểm của người gửi không đổi");
    });

Lab.Check("Mọi field sai được báo cùng lúc",
    "Trả ValidationProblem với một dictionary từ tên field tới danh sách lỗi. Dừng ở lỗi đầu tiên thì người dùng phải sửa đi sửa lại nhiều lần.",
    async () =>
    {
        await using var web = await Start();
        var note = new string('x', 101);
        Expect.Sequence(["note", "points", "to"], ErrorFields(await Send(web, $"{{\"to\":\"abc\",\"points\":-1,\"note\":\"{note}\"}}")), "các field lỗi");
        Expect.Sequence(["points", "to"], ErrorFields(await Send(web, "{}")), "các field lỗi khi body là {}");
    });

Lab.Check("JSON hỏng cũng trả ProblemDetails",
    "Request chết ở bước đọc JSON, trước khi vào endpoint, và mặc định body rỗng. AddProblemDetails cùng UseStatusCodePages sẽ điền nội dung cho các response lỗi không có body.",
    async () =>
    {
        await using var web = await Start();
        foreach (var body in new[] { "{\"to\":", "{\"to\":\"M0002\",\"points\":\"ba\"}" })
        {
            var r = await Send(web, body);
            Expect.Equal(400, r.Status, $"mã trạng thái khi gửi {body}");
            Expect.Contains("application/problem+json", r.Header("Content-Type"), $"Content-Type khi gửi {body}");
        }
    });

Lab.Check("Lỗi nghiệp vụ trả 409 kèm mã cố định",
    "Request đúng định dạng nhưng không làm được lúc này. Kiểm trong PointService trước khi trừ điểm, rồi đổi kết quả thành Results.Problem(statusCode: 409, extensions: …) ở endpoint.",
    async () =>
    {
        await using var web = await Start();
        foreach (var (json, code) in new[] { ("{\"to\":\"M0002\",\"points\":101}", "not_enough_points"), ("{\"to\":\"M9999\",\"points\":10}", "unknown_member") })
        {
            var r = await Send(web, json);
            Expect.Equal(409, r.Status, $"mã trạng thái của {code}");
            Expect.Contains("application/problem+json", r.Header("Content-Type"), "Content-Type");
            Expect.Equal(code, r.Json().TryGetProperty("code", out var c) ? c.GetString() : null, "field code");
        }
        Expect.Equal(100, Balances(web)["M0001"], "điểm của người gửi không đổi");
        Expect.False(Balances(web).ContainsKey("M9999"), "Người nhận không tồn tại lại được tạo ra trong kho điểm");
    });

Lab.Check("Gọi thẳng service cũng không chuyển được số âm",
    "Job tặng điểm không đi qua endpoint. Quy tắc 'điểm phải từ 1' thuộc về PointService, API chỉ kiểm sớm để báo lỗi đẹp hơn.",
    () =>
    {
        var store = new PointStore();
        var service = new PointService(store);
        foreach (var points in new[] { -500, 0 })
            Expect.Throws<ArgumentOutOfRangeException>(() => service.Transfer("M0001", "M0002", points), $"Transfer với {points} điểm");
        Expect.Equal(100, store.Balances["M0001"], "điểm của người gửi không đổi");
        Expect.Equal(20, store.Balances["M0002"], "điểm của người nhận không đổi");
    });

Lab.Done();
`,
          solution: cs`using System.ComponentModel.DataAnnotations;

public class TransferRequest
{
    [Required, RegularExpression(@"^M\d{4}$", ErrorMessage = "Mã hội viên gồm chữ M và 4 chữ số.")]
    public string? To { get; init; }

    // int? để phân biệt "không gửi" với "gửi số 0"
    [Required, Range(1, 10_000)] public int? Points { get; init; }

    [MaxLength(100)] public string? Note { get; init; }
}

public class PointService(PointStore store)
{
    private readonly Lock _gate = new();

    public TransferResult Transfer(string from, string to, int points)
    {
        // Người gọi truyền sai là lỗi lập trình, khác với "không đủ điểm"
        ArgumentOutOfRangeException.ThrowIfLessThan(points, 1);
        lock (_gate)
        {
            if (!store.Balances.ContainsKey(to)) return TransferResult.UnknownMember;
            if (store.Balances[from] < points) return TransferResult.NotEnoughPoints;
            store.Balances[from] -= points;
            store.Balances[to] += points;
            return TransferResult.Done;
        }
    }
}

public static class TransferApi
{
    public static void AddServices(IServiceCollection services)
    {
        services.AddProblemDetails();
        services.AddSingleton<PointStore>();
        services.AddSingleton<PointService>();
    }

    public static void Map(WebApplication app)
    {
        app.UseStatusCodePages();   // response lỗi không có body được điền ProblemDetails

        app.MapPost("/transfers", (TransferRequest request, HttpContext context, PointService points, PointStore store) =>
        {
            if (Errors(request) is { Count: > 0 } errors) return Results.ValidationProblem(errors);

            var from = context.Request.Headers["X-Member"].ToString();
            return points.Transfer(from, request.To!, request.Points!.Value) switch
            {
                TransferResult.UnknownMember => Conflict("unknown_member", "Người nhận không tồn tại"),
                TransferResult.NotEnoughPoints => Conflict("not_enough_points", "Không đủ điểm để chuyển"),
                _ => Results.Ok(new { balance = store.Balances[from] }),
            };
        });
    }

    static Dictionary<string, string[]> Errors(object request)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(request, new ValidationContext(request), results, validateAllProperties: true);
        return results
            .SelectMany(r => r.MemberNames, (r, name) => (name, message: r.ErrorMessage ?? "Không hợp lệ"))
            .GroupBy(x => x.name)
            .ToDictionary(g => g.Key, g => g.Select(x => x.message).ToArray());
    }

    static IResult Conflict(string code, string title) =>
        Results.Problem(statusCode: 409, title: title, extensions: new Dictionary<string, object?> { ["code"] = code });
}
`,
          hints: [
            "Làm từng lớp: attribute trên `TransferRequest`, rồi quy tắc trong `PointService`, cuối cùng mới tới cách trả lỗi ở endpoint. Để ý tham số `validateAllProperties`.",
            "`Results.ValidationProblem(dictionary)` và `Results.Problem(statusCode: 409, title: …, extensions: …)` tạo sẵn đúng khuôn. Phần JSON hỏng cần `services.AddProblemDetails()` và `app.UseStatusCodePages()`.",
          ],
          debrief: "Có đội trả 422 cho lỗi nghiệp vụ, có đội trả 409. Cả hai đều chấp nhận được, miễn là cả hệ thống dùng một kiểu và có `code` để client dựa vào. Để ý thứ tự trong `Transfer`: kiểm hết rồi mới trừ điểm, và cả hai việc nằm trong cùng một `lock`. Tách ra thì hai request đồng thời cùng thấy đủ điểm. Với database, vai trò của `lock` thuộc về transaction hoặc câu `UPDATE … WHERE Balance >= @points`.",
        },
      ],
      recall: [
        {
          q: "Minimal API trên .NET 10, app không gọi `AddValidation()`. Client gửi `{ \"quantity\": 0 }`. Kết quả?",
          code: cs`app.MapPost("/cart", (AddItem item) => Results.Ok(item.Quantity));

public class AddItem { [Range(1, 99)] public int Quantity { get; set; } }`,
          options: [
            { t: "200 và trả về 0", ok: true, why: "Minimal API không tự đọc DataAnnotations. Cần `AddValidation()`, hoặc tự gọi `Validator`." },
            { t: "400 kèm lỗi của `Quantity`", why: "Đây là hành vi của controller có `[ApiController]`, hoặc Minimal API đã gọi `AddValidation()`." },
            { t: "400 với body rỗng", why: "Chỉ xảy ra khi không đọc được JSON. `0` là một số nguyên hợp lệ." },
            { t: "500 vì attribute không được xử lý", why: "Attribute không ai đọc thì nằm im, không gây lỗi." },
          ],
        },
        {
          q: "Khách hủy đơn đã giao xong. Request đúng định dạng. Nên trả về gì?",
          options: [
            { t: "409 kèm `code: \"order_already_delivered\"`", ok: true, why: "Request không sai, nhưng xung đột với trạng thái hiện tại của đơn. Mã cố định giúp client hiện đúng thông báo." },
            { t: "400 kèm lỗi ở field `orderId`", why: "`orderId` viết đúng và có tồn tại. Tô đỏ ô đó làm người dùng tưởng mình nhập sai." },
            { t: "500 kèm nội dung của exception", why: "Server không hỏng. Trả 500 sẽ làm cảnh báo kêu và client có thể tự gửi lại." },
            { t: "200 kèm `{ \"success\": false }`", why: "Mọi công cụ đứng giữa đều hiểu là thành công. Client nào quên đọc `success` sẽ báo hủy thành công." },
          ],
        },
      ],
      sources: [
        { t: "Validation support in Minimal APIs (có gì mới trong ASP.NET Core 10)", u: "https://learn.microsoft.com/en-us/aspnet/core/release-notes/aspnetcore-10.0?view=aspnetcore-10.0" },
      ],
    },

    "j-logging": {
      can: "Viết log mà lọc được theo từng trường, theo dõi được trọn một request, và không làm lộ dữ liệu của khách.",
      master: ["M1", "M4"],
      minutes: 45,
      sections: [
        {
          h: "Log là dữ liệu, không phải câu văn",
          p: [
            "`LogInformation(\"User {UserId} đã đặt đơn {OrderId}\", userId, orderId)` gửi đi hai thứ: một câu mẫu cố định, và các giá trị `UserId = 42`, `OrderId = 7`. Seq hay Elastic lưu mỗi giá trị thành một trường, nên lọc được `UserId = 42` và đếm được câu mẫu này xuất hiện bao nhiêu lần.",
            "`$\"User {userId} …\"` thì C# ghép xong chuỗi trước khi logger nhận. Mỗi dòng thành một câu khác nhau, không có trường nào. Muốn tìm user 42 chỉ còn cách dò chữ, và bạn sẽ dính cả user 420.",
          ],
        },
        {
          h: "Tên trong ngoặc khớp theo vị trí",
          p: [
            "Giá trị được gán theo **thứ tự**, không theo tên biến. `LogInformation(\"{UserId} {OrderId}\", orderId, userId)` biên dịch được và ghi sai mà không báo gì.",
            "Đặt tên trường thống nhất trong cả hệ thống. Chỗ ghi `UserId`, chỗ ghi `userID`, chỗ ghi `Id` thì không lọc chung được.",
          ],
        },
        {
          h: "Scope: gắn một lần, mọi dòng đều có",
          p: [
            "`BeginScope` gắn các trường vào mọi dòng log viết ra bên trong khối `using`, kể cả log của thư viện và của service nằm sâu bên dưới. Đặt trong một middleware ở đầu pipeline là cả request có chung mã.",
            "**Correlation id** là mã đi theo một yêu cầu qua nhiều service. Nhận từ header nếu bên gọi đã gửi, tự tạo nếu chưa có, và trả lại trong response để khách đọc cho bạn khi báo lỗi.",
          ],
          code: cs`using (log.BeginScope(new Dictionary<string, object?> { ["CorrelationId"] = id }))
{
    await next(context);
}`,
          after: ["ASP.NET Core đã tự gắn `TraceId`, `RequestId`, `RequestPath` vào scope của mỗi request. Provider Console mặc định **không in** scope, phải bật `\"Logging\": { \"Console\": { \"FormatterOptions\": { \"IncludeScopes\": true } } }`."],
        },
        {
          h: "Chọn mức log",
          table: {
            head: ["Mức", "Dùng khi", "Ví dụ"],
            rows: [
              ["`Information`", "Sự kiện nghiệp vụ đáng nhớ", "Đơn 7 đã thanh toán"],
              ["`Warning`", "Bất thường nhưng hệ thống vẫn xử lý được", "Thẻ bị từ chối, phải gọi lại lần hai"],
              ["`Error`", "Một việc thất bại và cần người xem", "Cổng thanh toán không trả lời"],
              ["`Critical`", "Cả hệ thống nguy hiểm", "Hết dung lượng đĩa"],
            ],
          },
          after: ["Khách nhập sai mật khẩu mà ghi `Error` thì vài hôm sau không ai nhìn vào cảnh báo nữa. Ghi `Error` thì luôn kèm exception: `LogError(ex, \"…\")`, `ex` đứng **đầu tiên**."],
        },
        {
          h: "Thứ không được vào log",
          p: [
            "Mật khẩu, token, số thẻ, mã CVV, dữ liệu cá nhân. Log được nhiều người đọc, lưu nhiều nơi, giữ nhiều tháng, và khó xóa. Đường rò hay gặp nhất là ghi cả object: `LogInformation(\"Nhận {@Request}\", request)` hoặc ghi một `record`, vì `ToString()` của record in ra mọi property.",
            "Ghi mã định danh (`OrderId`, `CustomerId`) là đủ để tra. Thật sự cần nhận ra cái thẻ thì chỉ ghi 4 số cuối.",
          ],
        },
      ],
      fix: {
        title: "Câu mẫu cố định, giá trị truyền riêng",
        code: cs`_logger.LogInformation("User {UserId} đã đặt đơn {OrderId}", userId, orderId);

// Chỗ chạy hàng nghìn lần mỗi giây: source generator tạo sẵn code,
// tự kiểm mức log và không cấp phát khi mức đó đang tắt
public static partial class Log
{
    [LoggerMessage(Level = LogLevel.Information, Message = "User {UserId} đã đặt đơn {OrderId}")]
    public static partial void OrderPlaced(this ILogger logger, int userId, int orderId);
}

_logger.OrderPlaced(userId, orderId);`,
        why: [
          "Analyzer CA2254 cảnh báo khi câu mẫu không phải hằng số. Bật nó thành lỗi là cả đội hết viết `$\"…\"` trong log.",
          "Với cách gọi thường, mức `Information` bị tắt thì chuỗi không được ghép, nhưng tham số vẫn bị đóng gói vào mảng `object`. `[LoggerMessage]` tránh được cả khoản đó.",
        ],
      },
      mistakes: [
        { wrong: "`_logger.LogError(\"Lỗi {Error}\", ex.Message)`", right: "`_logger.LogError(ex, \"Thanh toán đơn {OrderId} thất bại\", id)`. Chỉ có message thì mất kiểu lỗi, stack trace và nguyên nhân gốc." },
        { wrong: "Ghi `Đã gọi cổng thanh toán {Request}` với `Request` là một record có số thẻ.", right: "Ghi từng trường được chọn. Đừng bao giờ đưa nguyên object nhận từ client vào log." },
        { wrong: "Ghi log ở mọi tầng cho cùng một lỗi.", right: "Ghi một lần, ở nơi quyết định kết quả. Các tầng khác để exception đi lên." },
      ],
      followUp: "Dùng scope. ASP.NET Core đã bật sẵn: mỗi request có một `Activity`, và logging của host mặc định gắn `TraceId`, `SpanId` vào scope của mọi dòng log trong request đó (thiết lập `ActivityTrackingOptions`). Việc còn lại là để provider ghi scope ra: bật `IncludeScopes` cho Console, còn Serilog, Seq hay OpenTelemetry thì đọc được. Muốn thêm trường riêng như `CorrelationId` hay `TenantId` thì viết một middleware mở `BeginScope` quanh `next`. Khi gọi service khác bằng `HttpClient`, `TraceId` tự đi theo qua header `traceparent`, nên log của hai service nối được với nhau.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "Log thanh toán không tra được gì",
          minutes: 25,
          brief: [
            "Khách báo “trả tiền bị lỗi lúc 9 giờ”. Trong log có 4.000 dòng, không lọc được theo đơn, và bộ phận bảo mật vừa phát hiện số thẻ nằm trong đó.",
            "Sửa `PaymentService` và `CorrelationMiddleware`:",
            "- Mỗi lần thanh toán ghi **đúng một dòng** từ `PaymentService`, có trường `OrderId` kiểu số. Dòng thành công có thêm `Amount`. Đơn nào cũng dùng chung một câu mẫu.",
            "- Mức log: thành công là `Information`, thẻ bị từ chối là `Warning`, cổng hỏng là `Error` kèm exception.",
            "- Mọi dòng log trong request, kể cả của `ReceiptMailer`, có trường `CorrelationId` trong scope. Lấy từ header `X-Correlation-Id`, không có thì tự tạo. Response trả lại đúng header đó.",
            "- Không dòng nào chứa số thẻ, CVV hay email của khách.",
          ],
          given: cs`public record PayRequest(string CardNumber, string Cvv, string Email, long Amount);

public enum PayStatus { Paid, Declined, GatewayError }

// Cổng giả lập: số tiền quyết định kết quả
public class Gateway
{
    public Task<bool> ChargeAsync(string card, string cvv, long amount) => amount switch
    {
        1 => Task.FromResult(false),
        2 => Task.FromException<bool>(new TimeoutException("Cổng thanh toán không trả lời")),
        _ => Task.FromResult(true),
    };
}

// Code của đội khác, bạn không sửa được
public class ReceiptMailer(ILogger<ReceiptMailer> log)
{
    public async Task SendAsync(int orderId)
    {
        await Task.Yield();
        log.LogInformation("Đã xếp hàng gửi biên nhận cho đơn {OrderId}", orderId);
    }
}

public static class PaymentApp
{
    public static void Services(WebApplicationBuilder b)
    {
        b.Services.AddSingleton<Gateway>();
        b.Services.AddScoped<ReceiptMailer>();
        b.Services.AddScoped<PaymentService>();
    }

    public static void Pipeline(WebApplication app)
    {
        app.UseMiddleware<CorrelationMiddleware>();
        app.MapPost("/orders/{id:int}/pay", async (int id, PayRequest request, PaymentService payments) =>
            await payments.PayAsync(id, request) switch
            {
                PayStatus.Paid => Results.Ok(),
                PayStatus.Declined => Results.Problem(statusCode: 409, title: "Thẻ bị từ chối"),
                _ => Results.Problem(statusCode: 502, title: "Cổng thanh toán không trả lời"),
            });
    }
}
`,
          starter: cs`public class PaymentService(Gateway gateway, ReceiptMailer mailer, ILogger<PaymentService> log)
{
    public async Task<PayStatus> PayAsync(int orderId, PayRequest request)
    {
        log.LogInformation($"Bắt đầu thanh toán đơn {orderId}: {request}");
        try
        {
            if (!await gateway.ChargeAsync(request.CardNumber, request.Cvv, request.Amount))
            {
                log.LogError($"Đơn {orderId} của {request.Email} bị từ chối");
                return PayStatus.Declined;
            }
        }
        catch (TimeoutException ex)
        {
            log.LogError($"Lỗi đơn {orderId}: {ex.Message}");
            return PayStatus.GatewayError;
        }
        await mailer.SendAsync(orderId);
        log.LogInformation($"Đơn {orderId} đã thanh toán {request.Amount}");
        return PayStatus.Paid;
    }
}

public class CorrelationMiddleware(RequestDelegate next, ILogger<CorrelationMiddleware> log)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var id = Guid.NewGuid().ToString("N");
        log.LogInformation($"Bắt đầu request {id}");
        await next(context);
    }
}
`,
          tests: cs`const string Card = "4111111111111111", Cvv = "739", Email = "khach.hang@mail.test";
string Body(long amount) => $"{{\"cardNumber\":\"{Card}\",\"cvv\":\"{Cvv}\",\"email\":\"{Email}\",\"amount\":{amount}}}";
Task<LabWeb> Start() => LabWeb.StartAsync(PaymentApp.Services, PaymentApp.Pipeline);
List<LogEntry> From(LabWeb web, string category) => web.Logs.Entries.Where(e => e.Category == category).ToList();
LogEntry Only(LabWeb web)
{
    var mine = From(web, "PaymentService");
    Expect.Equal(1, mine.Count, "số dòng log của PaymentService");
    return mine[0];
}

Lab.Check("Thanh toán thành công có OrderId và Amount lọc được",
    "Chuỗi nội suy $\"…\" được ghép xong trước khi logger nhận, nên không còn trường nào. Viết câu mẫu có {OrderId}, {Amount} và truyền giá trị làm tham số.",
    async () =>
    {
        await using var web = await Start();
        Expect.Equal(200, (await web.PostAsync("/orders/42/pay", Body(500))).Status, "mã trạng thái");
        var e = Only(web);
        Expect.Equal(LogLevel.Information, e.Level, "mức log");
        Expect.Equal<object?>(42, e.State.GetValueOrDefault("OrderId"), "trường OrderId");
        Expect.Equal<object?>(500L, e.State.GetValueOrDefault("Amount"), "trường Amount");
    });

Lab.Check("Mọi đơn dùng chung một câu mẫu",
    "Công cụ xem log gom nhóm theo câu mẫu. Mỗi đơn một câu khác nhau thì không đếm được 'hôm nay có bao nhiêu lần thanh toán'.",
    async () =>
    {
        await using var web = await Start();
        await web.PostAsync("/orders/1/pay", Body(500));
        await web.PostAsync("/orders/2/pay", Body(900));
        var templates = From(web, "PaymentService").Select(e => e.State.GetValueOrDefault("{OriginalFormat}") as string).Distinct().ToList();
        Expect.Equal(1, templates.Count, "số câu mẫu khác nhau");
        Expect.Contains("{OrderId}", templates[0], "câu mẫu");
    });

Lab.Check("Thẻ bị từ chối là Warning",
    "Khách hết hạn mức là chuyện thường ngày. Ghi Error thì cảnh báo kêu suốt và không ai để ý tới lỗi thật.",
    async () =>
    {
        await using var web = await Start();
        Expect.Equal(409, (await web.PostAsync("/orders/42/pay", Body(1))).Status, "mã trạng thái");
        var e = Only(web);
        Expect.Equal(LogLevel.Warning, e.Level, "mức log");
        Expect.Equal<object?>(42, e.State.GetValueOrDefault("OrderId"), "trường OrderId");
    });

Lab.Check("Cổng hỏng là Error và kèm exception",
    "Truyền ex làm tham số đầu tiên của LogError. Đưa ex.Message vào câu chữ thì mất kiểu lỗi và stack trace.",
    async () =>
    {
        await using var web = await Start();
        Expect.Equal(502, (await web.PostAsync("/orders/42/pay", Body(2))).Status, "mã trạng thái");
        var e = Only(web);
        Expect.Equal(LogLevel.Error, e.Level, "mức log");
        Expect.True(e.Exception is TimeoutException, "Dòng log phải kèm TimeoutException");
        Expect.Equal<object?>(42, e.State.GetValueOrDefault("OrderId"), "trường OrderId");
    });

Lab.Check("Mọi dòng log trong request có CorrelationId của bên gọi",
    "ReceiptMailer không biết gì về mã này nên không thể tự ghi. Mở BeginScope bao quanh await next(context) trong middleware, với một Dictionary có khóa CorrelationId.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.PostAsync("/orders/42/pay", Body(500), "X-Correlation-Id: khach-9h");
        Expect.Equal("khach-9h", r.Header("X-Correlation-Id"), "header trong response");
        foreach (var category in new[] { "PaymentService", "ReceiptMailer" })
        {
            var entries = From(web, category);
            Expect.AtLeast(1, entries.Count, $"số dòng log của {category}");
            foreach (var e in entries) Expect.Equal("khach-9h", e.Scope.GetValueOrDefault("CorrelationId")?.ToString(), $"CorrelationId trong scope của {category}");
        }
    });

Lab.Check("Không ai gửi mã thì tự tạo, mỗi request một mã",
    "Trả mã về trong response để khách đọc lại cho tổng đài. Mã trong response phải trùng với mã trong log.",
    async () =>
    {
        await using var web = await Start();
        var a = (await web.PostAsync("/orders/1/pay", Body(500))).Header("X-Correlation-Id");
        var b = (await web.PostAsync("/orders/2/pay", Body(500))).Header("X-Correlation-Id");
        Expect.True(!string.IsNullOrWhiteSpace(a) && !string.IsNullOrWhiteSpace(b), "Response thiếu header X-Correlation-Id");
        Expect.True(a != b, "Hai request khác nhau lại chung một mã: " + a);
        Expect.Sequence([a, b], From(web, "PaymentService").Select(e => e.Scope.GetValueOrDefault("CorrelationId")?.ToString()), "mã trong log");
    });

Lab.Check("Không lộ số thẻ, CVV, email",
    "Ghi nguyên một record là in ra mọi property của nó. Chỉ ghi những trường bạn chọn.",
    async () =>
    {
        await using var web = await Start();
        foreach (var amount in new[] { 500L, 1, 2 }) await web.PostAsync("/orders/42/pay", Body(amount));
        foreach (var e in web.Logs.Entries)
        {
            var all = $"{e.Message} {string.Join(" ", e.State.Values)} {string.Join(" ", e.Scope.Values)}";
            foreach (var secret in new[] { Card, "Cvv = " + Cvv, Email })
                Expect.False(all.Contains(secret), $"Log của {e.Category} chứa dữ liệu nhạy cảm: {e.Message}");
            Expect.False(e.State.Values.Concat(e.Scope.Values).Any(v => v is PayRequest || v as string == Cvv), $"Log của {e.Category} mang theo dữ liệu thẻ");
        }
    });

Lab.Done();
`,
          solution: cs`public class PaymentService(Gateway gateway, ReceiptMailer mailer, ILogger<PaymentService> log)
{
    public async Task<PayStatus> PayAsync(int orderId, PayRequest request)
    {
        try
        {
            if (!await gateway.ChargeAsync(request.CardNumber, request.Cvv, request.Amount))
            {
                log.LogWarning("Thẻ bị từ chối khi thanh toán đơn {OrderId}", orderId);
                return PayStatus.Declined;
            }
        }
        catch (TimeoutException ex)
        {
            log.LogError(ex, "Cổng thanh toán lỗi khi xử lý đơn {OrderId}", orderId);
            return PayStatus.GatewayError;
        }

        await mailer.SendAsync(orderId);
        log.LogInformation("Đơn {OrderId} đã thanh toán {Amount}", orderId, request.Amount);
        return PayStatus.Paid;
    }
}

public class CorrelationMiddleware(RequestDelegate next, ILogger<CorrelationMiddleware> log)
{
    private const string Header = "X-Correlation-Id";

    public async Task InvokeAsync(HttpContext context)
    {
        var id = context.Request.Headers[Header].ToString();
        if (string.IsNullOrWhiteSpace(id)) id = Guid.NewGuid().ToString("N");

        // Biết giá trị từ đầu nên đặt header trước khi gọi next, khỏi cần OnStarting
        context.Response.Headers[Header] = id;

        using (log.BeginScope(new Dictionary<string, object?> { ["CorrelationId"] = id }))
        {
            await next(context);
        }
    }
}
`,
          hints: [
            "Bắt đầu từ `PaymentService`: mỗi nhánh kết quả giữ đúng một lệnh log, bỏ dòng “Bắt đầu”. Câu mẫu là chuỗi thường, không có `$` ở trước.",
            "Trong middleware: `using (log.BeginScope(new Dictionary<string, object?> { [\"CorrelationId\"] = id })) { await next(context); }`. Header của response đặt trước khi gọi `next`.",
          ],
          debrief: "Middleware này nhận mã do bên ngoài gửi vào, nên ở API công khai phải kiểm độ dài và ký tự trước khi dùng, nếu không người lạ nhét được nội dung tùy ý vào hệ thống log của bạn. Bạn sẽ làm việc đó trong mini project. Khi hệ thống đã dùng OpenTelemetry, `TraceId` đảm nhận vai trò của mã này, và bạn chỉ cần trả nó về cho khách.",
        },
      ],
      recall: [
        {
          q: "Dòng log này ghi ra gì khi `userId = 42`, `orderId = 7`?",
          code: cs`_logger.LogInformation("User {UserId} hủy đơn {OrderId}", orderId, userId);`,
          options: [
            { t: "`UserId = 7`, `OrderId = 42`", ok: true, why: "Giá trị được gán theo vị trí. Tên biến C# không có vai trò gì, nên lỗi này không ai báo cho bạn." },
            { t: "`UserId = 42`, `OrderId = 7`", why: "Logger không biết tên biến C#. Nó chỉ nhận một mảng giá trị theo thứ tự." },
            { t: "Lỗi biên dịch vì sai thứ tự", why: "Các tham số có kiểu `object`, compiler không so được." },
            { t: "Exception lúc chạy vì tên không khớp", why: "Logger không so tên. Chỉ khi số lượng giá trị ít hơn số chỗ trống mới có lỗi." },
          ],
        },
        {
          q: "Bạn mở scope có `TenantId`. Trong Seq thì thấy, còn trên console của container thì không. Vì sao?",
          options: [
            { t: "Console mặc định không in scope, phải bật `IncludeScopes`", ok: true, why: "Scope vẫn có đó. Mỗi provider tự quyết định có ghi ra hay không, và Console mặc định tắt." },
            { t: "Scope chỉ chạy trong môi trường Development", why: "Scope hoạt động ở mọi môi trường. Khác biệt nằm ở cấu hình của provider." },
            { t: "`BeginScope` phải được gọi lại trong từng service", why: "Scope đi theo luồng `async`, nên mở một lần ở middleware là mọi service bên dưới đều có." },
            { t: "Container không hỗ trợ log có cấu trúc", why: "Bật formatter JSON cho console là có log có cấu trúc trong container." },
          ],
        },
      ],
    },

    "j-httpclient": {
      can: "Gọi API bên ngoài mà không cạn socket, không kẹt ở địa chỉ IP cũ và không treo theo khi đối tác chậm.",
      master: ["M1", "M4"],
      minutes: 45,
      sections: [
        {
          h: "Dispose HttpClient không trả socket ngay",
          p: [
            "Mỗi `new HttpClient()` có một connection pool riêng. Bọc trong `using` thì mỗi request mở một kết nối TCP mới rồi đóng. Bên chủ động đóng phải giữ socket ở trạng thái `TIME_WAIT` một lúc nữa, thường từ 1 tới 4 phút tùy hệ điều hành.",
            "Tính thử: Windows mặc định có khoảng 16.000 cổng cho kết nối đi. Với 500 request mỗi giây, sau 32 giây là hết cổng, trong khi socket đầu tiên vẫn chưa được trả. Đó là lỗi “Only one usage of each socket address…”.",
          ],
        },
        {
          h: "Một HttpClient dùng mãi thì kẹt DNS",
          p: [
            "Một `static HttpClient` tái sử dụng kết nối nên hết cạn socket. `HttpClient` chỉ hỏi DNS **khi mở kết nối mới**. Kết nối còn được dùng đều thì không bao giờ mở lại, nên đối tác chuyển sang máy mới mà bạn vẫn gọi máy cũ.",
            "Cách sửa là giới hạn tuổi của kết nối: `PooledConnectionLifetime`. Hết tuổi thì kết nối được thay, và DNS được hỏi lại.",
          ],
        },
        {
          h: "Hai cách chuẩn",
          table: {
            head: ["", "`IHttpClientFactory`", "Một `HttpClient` sống lâu"],
            rows: [
              ["Vòng đời của client", "Ngắn. Xin mới mỗi lần, dùng xong bỏ", "Singleton, dùng suốt đời app"],
              ["Ai lo DNS", "Factory thay handler sau `HandlerLifetime`, mặc định 2 phút", "Bạn đặt `PooledConnectionLifetime`"],
              ["Hợp với", "App ASP.NET Core có nhiều đối tác, cần cấu hình riêng, retry, log", "Thư viện, console, một đích duy nhất"],
            ],
          },
          after: ["`CreateClient()` rẻ vì các client dùng chung handler bên dưới. Dispose một client lấy từ factory không đóng kết nối."],
        },
        {
          h: "Typed client: gói một đối tác vào một class",
          p: [
            "`AddHttpClient<RateClient>(…)` đăng ký `RateClient` là transient, và đưa cho nó một `HttpClient` đã cấu hình sẵn. Địa chỉ, timeout, header nằm ở một nơi. Phần còn lại của app chỉ thấy method như `GetRateAsync`.",
          ],
          code: cs`builder.Services.AddHttpClient<ShippingClient>(http =>
{
    http.BaseAddress = new Uri("https://api.ship.test/v1/");   // có dấu / ở cuối
    http.Timeout = TimeSpan.FromSeconds(5);
});

public class ShippingClient(HttpClient http)
{
    public Task<Quote?> QuoteAsync(string zip, CancellationToken ct) =>
        http.GetFromJsonAsync<Quote>($"quotes/{zip}", ct);     // không có dấu / ở đầu
}`,
          after: ["Bẫy địa chỉ: `BaseAddress` là `https://host/v1` (thiếu `/` cuối) mà gọi `quotes/1` thì URL thành `https://host/quotes/1`, mất `v1`. Gọi `/quotes/1` cũng mất, kể cả khi `BaseAddress` viết đúng."],
        },
        {
          h: "Timeout mặc định là 100 giây",
          p: [
            "Đối tác treo thì mỗi request của bạn treo theo 100 giây, giữ kết nối, giữ bộ nhớ, rồi cả hệ thống nghẽn vì một dịch vụ phụ. Luôn đặt `Timeout` theo mức người dùng chịu được, và truyền `CancellationToken` để khách bỏ đi thì cuộc gọi cũng dừng.",
          ],
        },
      ],
      fix: {
        title: "Dùng factory, hoặc một client có giới hạn tuổi kết nối",
        code: cs`// Cách 1: factory
builder.Services.AddHttpClient<PartnerClient>(http => http.BaseAddress = new Uri("https://partner.test/"));

// Cách 2: một client dùng chung cho cả app
static readonly HttpClient Http = new(new SocketsHttpHandler
{
    PooledConnectionLifetime = TimeSpan.FromMinutes(2)
})
{
    Timeout = TimeSpan.FromSeconds(5)
};`,
        why: ["Cả hai cùng giải quyết hai vấn đề: tái sử dụng kết nối, và làm mới nó định kỳ để thấy DNS mới."],
      },
      mistakes: [
        { wrong: "Đổi sang `static HttpClient` rồi coi như xong.", right: "Đặt thêm `PooledConnectionLifetime`. Mặc định kết nối không có giới hạn tuổi." },
        { wrong: "Đặt header theo từng người dùng vào `DefaultRequestHeaders` của client dùng chung.", right: "Hai request chạy song song sẽ lẫn token của nhau. Đặt header trên từng `HttpRequestMessage`." },
        { wrong: "Đọc body mà không kiểm mã trạng thái.", right: "Gọi `EnsureSuccessStatusCode()` hoặc kiểm `IsSuccessStatusCode`. `GetFromJsonAsync` đã làm sẵn việc này." },
      ],
      followUp: "Tùy phiên bản và cách cấu hình. Factory chỉ đổi handler khi có người xin client mới; singleton giữ client từ lúc tạo nên factory không can thiệp được. Tới .NET 8, việc đó làm app kẹt ở DNS cũ. Từ .NET 9, handler mặc định của factory là `SocketsHttpHandler` có `PooledConnectionLifetime` đặt sẵn bằng `HandlerLifetime` (2 phút), nên kết nối vẫn được thay và DNS vẫn được hỏi lại. Nhưng nếu bạn tự cấu hình handler bằng `ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { … })` thì giá trị đặt sẵn đó mất. An toàn nhất: trong singleton, inject `IHttpClientFactory` và gọi `CreateClient` mỗi lần dùng, hoặc tự đặt `PooledConnectionLifetime`.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "Bảng tỷ giá làm cạn socket",
          minutes: 22,
          brief: [
            "Màn hình tỷ giá gọi API đối tác liên tục. Sau vài phút tải cao, app báo “Only one usage of each socket address”. Hôm đối tác treo, cả trang treo theo.",
            "Sửa `RateClient` và `RateSetup.AddRates` để dùng `IHttpClientFactory`:",
            "- Gọi 20 lần liên tiếp chỉ mở vài kết nối TCP (tối đa 2).",
            "- URL gọi ra là `{partner}/rates/{currency}`. `partner` có dạng `http://host/v2`, **không** có `/` ở cuối.",
            "- Đối tác treo thì bỏ cuộc sau khoảng 3 giây, ném `TaskCanceledException`.",
            "- Đối tác luôn trả nội dung nén gzip, nên vẫn phải giải nén được.",
            "- `RateBoard` là singleton và giữ `RateClient` suốt đời app. Khi đối tác đổi địa chỉ IP, nó vẫn phải theo kịp trong vài phút.",
            "Không sửa `RateBoard`. Được đổi constructor của `RateClient`.",
          ],
          given: cs`public record RateDto(string Currency, decimal Rate);

// Singleton: các màn hình đọc tỷ giá từ đây, một job gọi RefreshAsync định kỳ
public class RateBoard(RateClient client)
{
    private volatile IReadOnlyDictionary<string, decimal> _rates = new Dictionary<string, decimal>();
    public decimal? this[string currency] => _rates.TryGetValue(currency, out var r) ? r : null;

    public async Task RefreshAsync(string[] currencies, CancellationToken ct = default)
    {
        var fresh = new Dictionary<string, decimal>();
        foreach (var c in currencies) fresh[c] = await client.GetRateAsync(c, ct);
        _rates = fresh;
    }
}
`,
          starter: cs`using System.Net;
using System.Net.Http.Json;

public class RateClient(Uri partner)
{
    public async Task<decimal> GetRateAsync(string currency, CancellationToken ct = default)
    {
        using var http = new HttpClient(new SocketsHttpHandler { AutomaticDecompression = DecompressionMethods.GZip });
        var dto = await http.GetFromJsonAsync<RateDto>($"{partner}/rates/{currency}", ct);
        return dto!.Rate;
    }
}

public static class RateSetup
{
    public static void AddRates(IServiceCollection services, Uri partner)
    {
        services.AddSingleton(new RateClient(partner));
        services.AddSingleton<RateBoard>();
    }
}
`,
          tests: cs`using System.Collections.Concurrent;
using System.IO.Compression;
using System.Text;
using Microsoft.Extensions.Http;

// Đối tác giả lập: đếm kết nối TCP theo Connection.Id
var connections = new ConcurrentDictionary<string, bool>();
var paths = new ConcurrentQueue<string>();
await using var partner = await LabWeb.StartAsync(_ => { }, app => app.Run(async c =>
{
    connections[c.Connection.Id] = true;
    paths.Enqueue(c.Request.Path);
    if (c.Request.Path.Value!.EndsWith("/SLOW")) { try { await Task.Delay(Timeout.Infinite, c.RequestAborted); } catch (OperationCanceledException) { } return; }
    c.Response.Headers.ContentEncoding = "gzip";
    c.Response.ContentType = "application/json";
    using var buffer = new MemoryStream();
    using (var gzip = new GZipStream(buffer, CompressionMode.Compress, leaveOpen: true))
        gzip.Write(Encoding.UTF8.GetBytes("{\"currency\":\"USD\",\"rate\":25400.5}"));
    await c.Response.Body.WriteAsync(buffer.ToArray());
}));

// Gọi nháp một lần để thời gian khởi động không tính vào timeout của bạn
using (var warm = new HttpClient()) await warm.GetByteArrayAsync(partner.Url + "/v2/rates/USD");

(ServiceProvider Services, SpyFactory? Factory) Build()
{
    var services = new ServiceCollection();
    RateSetup.AddRates(services, new Uri(partner.Url + "/v2"));
    // Bọc factory để biết client nào đã được tạo
    SpyFactory? spy = null;
    if (services.LastOrDefault(d => d.ServiceType == typeof(IHttpClientFactory)) is { ImplementationFactory: { } make } d)
    {
        services.Remove(d);
        services.AddSingleton<IHttpClientFactory>(sp => spy = new SpyFactory((IHttpClientFactory)make(sp)));
    }
    var provider = services.BuildServiceProvider();
    provider.GetService<IHttpClientFactory>();
    return (provider, spy);
}

Lab.Check("20 lần gọi dùng chung kết nối",
    "Mỗi new HttpClient có connection pool riêng, dispose là đóng kết nối. Đăng ký bằng AddHttpClient<RateClient> và nhận HttpClient qua constructor.",
    async () =>
    {
        connections.Clear();
        var (services, _) = Build();
        await using (services)
        {
            for (var i = 0; i < 20; i++) Expect.Equal(25400.5m, await services.GetRequiredService<RateClient>().GetRateAsync("USD"), "tỷ giá");
        }
        Expect.AtMost(2, connections.Count, "số kết nối TCP đã mở");
    });

Lab.Check("URL giữ nguyên phần /v2",
    "BaseAddress 'http://host/v2' ghép với 'rates/USD' ra 'http://host/rates/USD'. Thêm dấu / vào cuối BaseAddress, và đường dẫn tương đối không bắt đầu bằng /.",
    async () =>
    {
        paths.Clear();
        var (services, _) = Build();
        await using (services) await services.GetRequiredService<RateClient>().GetRateAsync("USD");
        Expect.Sequence(["/v2/rates/USD"], paths, "đường dẫn đối tác nhận được");
    });

Lab.Check("RateBoard làm mới được nhiều mã",
    "RateBoard là singleton và phải lấy được từ DI như cũ.",
    async () =>
    {
        var (services, _) = Build();
        await using (services)
        {
            var board = services.GetRequiredService<RateBoard>();
            await board.RefreshAsync(["USD", "EUR"]);
            Expect.Equal<decimal?>(25400.5m, board["EUR"], "tỷ giá trên bảng");
        }
    });

Lab.Check("Kết nối có giới hạn tuổi nên theo kịp DNS",
    "RateBoard giữ một RateClient suốt đời app, nên factory không thay handler cho nó được. Tự tạo SocketsHttpHandler thì mất giá trị PooledConnectionLifetime mà factory đặt sẵn, kết nối sống mãi và DNS không được hỏi lại. Đặt PooledConnectionLifetime vài phút.",
    async () =>
    {
        var (services, spy) = Build();
        await using (services)
        {
            await services.GetRequiredService<RateBoard>().RefreshAsync(["USD"]);
            if (spy is null || spy.Names.IsEmpty) { Expect.Fail("RateClient không lấy HttpClient từ IHttpClientFactory"); return; }
            HttpMessageHandler? handler = services.GetRequiredService<IHttpMessageHandlerFactory>().CreateHandler(spy.Names.First());
            while (handler is DelegatingHandler d) handler = d.InnerHandler;
            Expect.True(handler is SocketsHttpHandler, $"Handler chính là {handler?.GetType().Name}, không đặt được PooledConnectionLifetime");
            var life = ((SocketsHttpHandler)handler!).PooledConnectionLifetime;
            Expect.True(life > TimeSpan.Zero && life <= TimeSpan.FromMinutes(15), $"PooledConnectionLifetime đang là {(life < TimeSpan.Zero ? "vô hạn" : life)}, cần vài phút");
        }
    });

Lab.Check("Đối tác treo thì bỏ cuộc sớm",
    "HttpClient mặc định chờ 100 giây. Đặt Timeout khi cấu hình client.",
    async () =>
    {
        var (services, _) = Build();
        await using (services)
        {
            var client = services.GetRequiredService<RateClient>();
            var took = await Measure.TimeAsync(() => Expect.ThrowsAsync<TaskCanceledException>(() => client.GetRateAsync("SLOW"), "gọi đối tác đang treo"));
            Expect.AtMost(15.0, took.TotalSeconds, "số giây chờ");
        }
    }, 20000);

Lab.Done();

sealed class SpyFactory(IHttpClientFactory inner) : IHttpClientFactory
{
    public ConcurrentQueue<string> Names { get; } = new();
    public HttpClient CreateClient(string name) { Names.Enqueue(name); return inner.CreateClient(name); }
}
`,
          solution: cs`using System.Net;
using System.Net.Http.Json;

public class RateClient(HttpClient http)
{
    public async Task<decimal> GetRateAsync(string currency, CancellationToken ct = default)
    {
        var dto = await http.GetFromJsonAsync<RateDto>($"rates/{currency}", ct);
        return dto!.Rate;
    }
}

public static class RateSetup
{
    public static void AddRates(IServiceCollection services, Uri partner)
    {
        services.AddHttpClient<RateClient>(http =>
        {
            // Thiếu / ở cuối thì "v2" bị thay mất khi ghép với "rates/USD"
            http.BaseAddress = new Uri(partner.ToString().TrimEnd('/') + "/");
            http.Timeout = TimeSpan.FromSeconds(3);
        })
        .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
        {
            AutomaticDecompression = DecompressionMethods.GZip,
            // RateBoard giữ client này mãi, nên chính kết nối phải tự hết hạn
            PooledConnectionLifetime = TimeSpan.FromMinutes(2),
        });
        services.AddSingleton<RateBoard>();
    }
}
`,
          hints: [
            "`services.AddHttpClient<RateClient>(http => { … })` lo địa chỉ và timeout. `RateClient` đổi sang nhận `HttpClient` qua constructor.",
            "Phần gzip cấu hình bằng `.ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { … })`. Khi tự tạo handler, bạn phải tự đặt cả `PooledConnectionLifetime`.",
          ],
          debrief: "Cách khác là để `RateBoard` nhận `IHttpClientFactory` và xin client mới mỗi lần làm mới, như vậy factory tự thay handler. Bài này không cho sửa `RateBoard` vì ngoài đời typed client thường bị giữ trong singleton một cách vô tình. Để ý `AddHttpClient<RateClient>` đã đăng ký sẵn `RateClient`; gọi thêm `AddSingleton<RateClient>()` phía sau sẽ ghi đè và DI không còn biết đưa `HttpClient` đã cấu hình vào.",
        },
      ],
      recall: [
        {
          q: "Đoạn này chạy trên server, nhiều người dùng cùng lúc. `_http` là một HttpClient dùng chung. Lỗi nặng nhất là gì?",
          code: cs`_http.DefaultRequestHeaders.Authorization = new("Bearer", userToken);
var profile = await _http.GetFromJsonAsync<Profile>("me");`,
          options: [
            { t: "Người này có thể nhận hồ sơ của người khác", ok: true, why: "Header mặc định thuộc về client dùng chung. Giữa lúc gán và lúc gửi, request khác đã đổi token. Hãy đặt header trên `HttpRequestMessage` của từng lần gọi." },
            { t: "Mỗi lần gọi mở một kết nối TCP mới", why: "Client dùng chung nên kết nối được tái sử dụng. Đổi header không mở kết nối mới." },
            { t: "Token bị ghi vào log của HttpClient", why: "Log mặc định của factory che giá trị header `Authorization`. Rủi ro ở đây là lẫn token giữa các request." },
            { t: "Ném exception vì header chỉ gán được một lần", why: "`Authorization` gán lại được bao nhiêu lần cũng được, và chính vì thế lỗi không lộ ra khi test một mình." },
          ],
        },
        {
          q: "`BaseAddress = new Uri(\"https://api.test/v1/\")`. Lệnh nào gọi đúng `https://api.test/v1/users`?",
          options: [
            { t: "`http.GetAsync(\"users\")`", ok: true, why: "Đường dẫn tương đối không có `/` ở đầu được nối vào sau `v1/`." },
            { t: "`http.GetAsync(\"/users\")`", why: "Dấu `/` ở đầu nghĩa là tính từ gốc của host, nên thành `https://api.test/users`." },
            { t: "`http.GetAsync(\"v1/users\")`", why: "Thành `https://api.test/v1/v1/users`." },
            { t: "`http.GetAsync(\"../users\")`", why: "`..` lùi ra khỏi `v1/`, nên thành `https://api.test/users`." },
          ],
        },
      ],
      sources: [
        { t: "Hướng dẫn dùng HttpClient của Microsoft", u: "https://learn.microsoft.com/en-us/dotnet/fundamentals/networking/http/httpclient-guidelines" },
        { t: "Từ .NET 9, HttpClientFactory dùng SocketsHttpHandler và đặt sẵn PooledConnectionLifetime", u: "https://learn.microsoft.com/en-us/dotnet/core/compatibility/networking/9.0/default-handler" },
      ],
    },
  },

  project: {
    id: "p-junior-aspnet",
    title: "Order API có thể vận hành được",
    goal: "Tự dựng một API đặt hàng nhỏ, trong đó request sai được trả lời rõ, lỗi không lộ chi tiết nội bộ, và mỗi sự cố tra được từ một mã duy nhất.",
    master: ["M1", "M4", "M5"],
    minutes: 120,
    brief: [
      "Bạn nhận phần API đặt hàng của một cửa hàng. Phần tra giá và lưu đơn đã có sẵn, bạn viết mọi thứ từ HTTP tới đó.",
      "Phần một viết code, phần hai review bản của một đồng nghiệp cho cùng yêu cầu.",
    ],
    parts: [
      {
        type: "csharp",
        requires: "web",
        title: "Viết Order API",
        minutes: 90,
        brief: [
          "`OrderApi.AddServices` đăng ký service, `OrderApi.Configure` dựng pipeline và endpoint. `Catalog` và `OrderStore` có sẵn, hãy đăng ký chúng là singleton.",
          "**Endpoint**",
          "- `POST /orders` với `{ \"customerId\": \"C01\", \"lines\": [{ \"sku\": \"TRA\", \"quantity\": 2 }] }`: 201, header `Location: /orders/{id}`, body có `id` và `total`.",
          "- `GET /orders/{id}`: 200 kèm đơn, hoặc 404.",
          "**Lỗi**, tất cả là `application/problem+json`",
          "- 400 kèm `errors`: `customerId` bắt buộc, `lines` có ít nhất 1 dòng, mỗi dòng có `sku` và `quantity` từ 1 tới 100. Lỗi ở dòng thứ hai phải chỉ được dòng đó, khóa có dạng `lines[1].quantity` (hoa thường tùy bạn).",
          "- 409 kèm `code`: `unknown_sku` hoặc `out_of_stock`. Không lưu đơn.",
          "- 500 khi có exception. Không để lộ message của exception.",
          "**Dấu vết**",
          "- Header `X-Correlation-Id`: dùng mã client gửi nếu nó gồm 1 tới 64 ký tự chữ, số, gạch ngang; nếu không thì tự tạo. Trả lại trong mọi response, kể cả 500.",
          "- Mọi dòng log của request có `CorrelationId` trong scope, kể cả dòng log lỗi 500.",
          "- Tạo đơn xong ghi một dòng `Information` có trường `OrderId`.",
        ],
        given: cs`using System.Collections.Concurrent;

public record StockItem(long Price, int Stock);
public record OrderLine(string Sku, int Quantity);
public record Order(int Id, string CustomerId, IReadOnlyList<OrderLine> Lines, long Total);

public class Catalog
{
    private readonly Dictionary<string, StockItem> _items = new()
    {
        ["TRA"] = new(30_000, 50),
        ["BANH"] = new(45_000, 3),
    };
    public StockItem? Find(string sku) => _items.GetValueOrDefault(sku);
}

public class OrderStore
{
    private readonly ConcurrentDictionary<int, Order> _orders = new();
    private int _lastId;
    public int Count => _orders.Count;

    public Order Add(string customerId, IReadOnlyList<OrderLine> lines, long total)
    {
        // Giả lập database hỏng
        if (customerId == "C-DBDOWN") throw new InvalidOperationException("Login failed for user 'sa' on db01.noibo");
        var order = new Order(Interlocked.Increment(ref _lastId), customerId, lines, total);
        return _orders[order.Id] = order;
    }

    public Order? Find(int id) => _orders.GetValueOrDefault(id);
}
`,
        starter: cs`// Viết request model, middleware và endpoint của bạn trong file này.
public static class OrderApi
{
    public static void AddServices(IServiceCollection services)
    {
        services.AddSingleton<Catalog>();
        services.AddSingleton<OrderStore>();
    }

    public static void Configure(WebApplication app)
    {
    }
}
`,
        tests: cs`using System.Text.Json;

Task<LabWeb> Start() => LabWeb.StartAsync(b => OrderApi.AddServices(b.Services), OrderApi.Configure);
const string Good = "{\"customerId\":\"C01\",\"lines\":[{\"sku\":\"TRA\",\"quantity\":2},{\"sku\":\"BANH\",\"quantity\":1}]}";
int Saved(LabWeb web) => web.App.Services.GetRequiredService<OrderStore>().Count;

static void Problem(LabResponse r, int status, string what)
{
    Expect.Equal(status, r.Status, $"mã trạng thái, {what}");
    Expect.Contains("application/problem+json", r.Header("Content-Type"), $"Content-Type, {what}");
}
static string[] Fields(LabResponse r) =>
    r.Json().TryGetProperty("errors", out var e) ? e.EnumerateObject().Select(p => p.Name.ToLowerInvariant()).Order().ToArray() : [];

Lab.Check("Tạo đơn rồi đọc lại được",
    "201 kèm Location và body có id, total. Tổng tiền tính từ giá trong Catalog.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.PostAsync("/orders", Good);
        Expect.Equal(201, r.Status, "mã trạng thái");
        Expect.Equal(105_000L, r.Json().GetProperty("total").GetInt64(), "total");
        var id = r.Json().GetProperty("id").GetInt32();
        Expect.Equal($"/orders/{id}", r.Header("Location"), "Location");
        var got = await web.GetAsync($"/orders/{id}");
        Expect.Equal(200, got.Status, "mã trạng thái khi đọc lại");
        Expect.Equal("C01", got.Json().GetProperty("customerId").GetString(), "customerId");
    });

Lab.Check("Không có đơn thì 404 dạng ProblemDetails",
    "Results.NotFound() không có body. UseStatusCodePages cùng AddProblemDetails sẽ điền giúp cho mọi mã lỗi.",
    async () =>
    {
        await using var web = await Start();
        Problem(await web.GetAsync("/orders/999"), 404, "đơn không tồn tại");
    });

Lab.Check("Lỗi định dạng chỉ đúng field, kể cả trong danh sách",
    "Validator không đi vào phần tử của danh sách. Duyệt từng dòng, validate riêng và ghép tên thành lines[1].quantity.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.PostAsync("/orders", "{\"lines\":[{\"sku\":\"TRA\",\"quantity\":2},{\"quantity\":-5}]}");
        Problem(r, 400, "nhiều field sai");
        Expect.Sequence(["customerid", "lines[1].quantity", "lines[1].sku"], Fields(r), "các field lỗi");
        foreach (var body in new[] { "{\"customerId\":\"C01\"}", "{\"customerId\":\"C01\",\"lines\":[]}" })
        {
            var empty = await web.PostAsync("/orders", body);
            Problem(empty, 400, "không có dòng nào");
            Expect.Sequence(["lines"], Fields(empty), "các field lỗi khi không có dòng nào");
        }
        Expect.Equal(0, Saved(web), "số đơn đã lưu");
    });

Lab.Check("JSON hỏng cũng ra ProblemDetails",
    "Lỗi đọc JSON xảy ra trước khi vào endpoint và mặc định body rỗng.",
    async () =>
    {
        await using var web = await Start();
        Problem(await web.PostAsync("/orders", "{\"customerId\":"), 400, "JSON hỏng");
    });

Lab.Check("Lỗi nghiệp vụ trả 409 kèm code và không lưu đơn",
    "Kiểm hết các dòng rồi mới lưu. BANH chỉ còn 3 cái, và hai dòng cùng mã phải cộng lại khi so với tồn kho.",
    async () =>
    {
        await using var web = await Start();
        foreach (var (lines, code) in new[]
        {
            ("{\"sku\":\"TRA\",\"quantity\":1},{\"sku\":\"KHONGCO\",\"quantity\":1}", "unknown_sku"),
            ("{\"sku\":\"BANH\",\"quantity\":4}", "out_of_stock"),
            ("{\"sku\":\"BANH\",\"quantity\":2},{\"sku\":\"BANH\",\"quantity\":2}", "out_of_stock"),
        })
        {
            var r = await web.PostAsync("/orders", $"{{\"customerId\":\"C01\",\"lines\":[{lines}]}}");
            Problem(r, 409, code);
            Expect.Equal(code, r.Json().TryGetProperty("code", out var c) ? c.GetString() : null, "field code");
        }
        Expect.Equal(0, Saved(web), "số đơn đã lưu");
    });

Lab.Check("Exception thành 500 và không lộ chi tiết",
    "UseExceptionHandler trả ProblemDetails chung. Message của exception chỉ được nằm trong log.",
    async () =>
    {
        await using var web = await Start();
        var r = await web.PostAsync("/orders", Good.Replace("C01", "C-DBDOWN"));
        Problem(r, 500, "database hỏng");
        Expect.False(r.Body.Contains("db01") || r.Body.Contains("Login failed"), "Body lộ thông tin nội bộ: " + r.Body);
        Expect.True(web.Logs.Entries.Any(e => e.Level == LogLevel.Error && e.Exception is InvalidOperationException), "Không có dòng log Error nào kèm exception");
    });

Lab.Check("Response nào cũng có correlation id, kể cả 500",
    "UseExceptionHandler xóa header đã đặt trước đó khi viết trang lỗi. Gắn header trong Response.OnStarting thì nó được thêm vào phút cuối, sau khi mọi thứ đã xóa xong.",
    async () =>
    {
        await using var web = await Start();
        var cases = new[] { ("/orders", Good, 201), ("/orders", "{}", 400), ("/orders", Good.Replace("C01", "C-DBDOWN"), 500) };
        foreach (var (path, body, status) in cases)
        {
            var r = await web.PostAsync(path, body, "X-Correlation-Id: don-abc-1");
            Expect.Equal(status, r.Status, "mã trạng thái");
            Expect.Equal("don-abc-1", r.Header("X-Correlation-Id"), $"X-Correlation-Id khi trả {status}");
        }
    });

Lab.Check("Mã lạ từ client bị thay bằng mã mới",
    "Giá trị này đi vào log và quay lại response, nên không được tin nguyên. Chỉ nhận 1 tới 64 ký tự chữ, số, gạch ngang.",
    async () =>
    {
        await using var web = await Start();
        foreach (var bad in new[] { new string('a', 65), "<script>alert(1)</script>", "a b" })
        {
            var id = (await web.GetAsync("/orders/1", "X-Correlation-Id: " + bad)).Header("X-Correlation-Id");
            Expect.True(!string.IsNullOrEmpty(id) && id != bad && id.Length <= 64, $"Gửi '{bad}' thì nhận lại '{id}'");
        }
    });

Lab.Check("Log của request có CorrelationId, kể cả log lỗi 500",
    "Dòng log lỗi do UseExceptionHandler ghi, sau khi exception đã thoát ra khỏi các lớp bên trong. Middleware mở scope phải bọc bên ngoài nó.",
    async () =>
    {
        await using var web = await Start();
        await web.PostAsync("/orders", Good, "X-Correlation-Id: tao-don");
        await web.PostAsync("/orders", Good.Replace("C01", "C-DBDOWN"), "X-Correlation-Id: hong-db");
        var created = web.Logs.Entries.Where(e => e.Level == LogLevel.Information && e.State.ContainsKey("OrderId")).ToList();
        Expect.Equal(1, created.Count, "số dòng Information có trường OrderId");
        Expect.Equal("tao-don", created[0].Scope.GetValueOrDefault("CorrelationId")?.ToString(), "CorrelationId của dòng tạo đơn");
        var error = web.Logs.Entries.FirstOrDefault(e => e.Level == LogLevel.Error && e.Exception is InvalidOperationException);
        Expect.True(error is not null, "Không có dòng log Error nào kèm exception");
        Expect.Equal("hong-db", error!.Scope.GetValueOrDefault("CorrelationId")?.ToString(), "CorrelationId của dòng lỗi");
    });

Lab.Done();
`,
        solution: cs`using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;

public class CreateOrder
{
    [Required] public string? CustomerId { get; init; }
    [Required, MinLength(1)] public List<CreateLine>? Lines { get; init; }
}

public class CreateLine
{
    [Required] public string? Sku { get; init; }
    [Required, Range(1, 100)] public int? Quantity { get; init; }
}

public class CorrelationMiddleware(RequestDelegate next, ILogger<CorrelationMiddleware> log)
{
    private const string Header = "X-Correlation-Id";

    public async Task InvokeAsync(HttpContext context)
    {
        var id = context.Request.Headers[Header].ToString();
        if (!Regex.IsMatch(id, "^[A-Za-z0-9-]{1,64}\\z")) id = Guid.NewGuid().ToString("N");

        // Exception handler xóa header khi viết trang lỗi, nên gắn vào phút cuối
        context.Response.OnStarting(() => { context.Response.Headers[Header] = id; return Task.CompletedTask; });

        using (log.BeginScope(new Dictionary<string, object?> { ["CorrelationId"] = id }))
            await next(context);
    }
}

public static class OrderApi
{
    public static void AddServices(IServiceCollection services)
    {
        services.AddProblemDetails();
        services.AddSingleton<Catalog>();
        services.AddSingleton<OrderStore>();
    }

    public static void Configure(WebApplication app)
    {
        app.UseMiddleware<CorrelationMiddleware>();   // ngoài cùng: log của exception handler cũng có mã
        app.UseExceptionHandler();
        app.UseStatusCodePages();

        app.MapPost("/orders", Create);
        app.MapGet("/orders/{id:int}", (int id, OrderStore store) =>
            store.Find(id) is { } order ? Results.Ok(order) : Results.NotFound());
    }

    static IResult Create(CreateOrder request, Catalog catalog, OrderStore store, ILogger<Order> log)
    {
        var errors = Validate(request);
        if (errors.Count > 0) return Results.ValidationProblem(errors);

        var lines = request.Lines!.Select(l => new OrderLine(l.Sku!, l.Quantity!.Value)).ToList();
        long total = 0;
        // Gộp theo mã trước khi so tồn kho, vì hai dòng có thể cùng một mã
        foreach (var group in lines.GroupBy(l => l.Sku))
        {
            var quantity = group.Sum(l => l.Quantity);
            if (catalog.Find(group.Key) is not { } item) return Conflict("unknown_sku", $"Không có mã {group.Key}");
            if (item.Stock < quantity) return Conflict("out_of_stock", $"Mã {group.Key} không đủ hàng");
            total += item.Price * quantity;
        }

        var order = store.Add(request.CustomerId!, lines, total);
        log.LogInformation("Đã tạo đơn {OrderId} gồm {LineCount} dòng", order.Id, lines.Count);
        return Results.Created($"/orders/{order.Id}", new { order.Id, order.Total });
    }

    static Dictionary<string, string[]> Validate(CreateOrder request)
    {
        var errors = new Dictionary<string, string[]>();
        Collect(request, "", errors);
        for (var i = 0; i < (request.Lines?.Count ?? 0); i++) Collect(request.Lines![i], $"lines[{i}].", errors);
        return errors;
    }

    static void Collect(object target, string prefix, Dictionary<string, string[]> errors)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(target, new ValidationContext(target), results, validateAllProperties: true);
        foreach (var group in results.SelectMany(r => r.MemberNames, (r, name) => (name, r.ErrorMessage)).GroupBy(x => x.name))
            errors[prefix + System.Text.Json.JsonNamingPolicy.CamelCase.ConvertName(group.Key)] = group.Select(x => x.ErrorMessage ?? "Không hợp lệ").ToArray();
    }

    static IResult Conflict(string code, string title) =>
        Results.Problem(statusCode: 409, title: title, extensions: new Dictionary<string, object?> { ["code"] = code });
}
`,
        hints: ["Dựng theo thứ tự: endpoint chạy đúng trước, rồi 400, 409, 500, cuối cùng mới tới correlation id. Khi thêm middleware, tự hỏi nó cần bọc ngoài những ai."],
        debrief: "So bài của bạn với lời giải ở ba điểm. Middleware mở scope có đứng ngoài `UseExceptionHandler` không. Header có gắn bằng `OnStarting` không, vì exception handler xóa header khi viết trang lỗi. Và hai dòng cùng mã có được cộng lại trước khi so tồn kho không. Còn một lỗ hổng cả hai bài đều có: hai request đồng thời cùng mua cái cuối cùng. Chặng Middle xử lý việc đó.",
      },
      {
        type: "steps",
        title: "Review bản của đồng nghiệp",
        minutes: 30,
        brief: [
          "Đồng nghiệp gửi pull request cho cùng yêu cầu, có thêm phần báo cho kho qua HTTP. Các test của họ đều xanh.",
          "Tìm những lỗi sẽ gây sự cố hoặc rò dữ liệu trên production.",
        ],
        code: {
          lang: "csharp",
          text: cs`public record CreateOrder([Required] string? CustomerId, [Range(1, 100)] int Quantity, string Phone);

var app = builder.Build();
app.UseMiddleware<CorrelationMiddleware>();
app.UseStatusCodePages();
app.UseExceptionHandler();
app.UseAuthentication();
app.UseAuthorization();

app.MapPost("/orders", async (CreateOrder request, OrderStore store, ILogger<Program> log) =>
{
    var errors = new List<ValidationResult>();
    if (!Validator.TryValidateObject(request, new ValidationContext(request), errors, true))
        return Results.ValidationProblem(ToDictionary(errors));

    var order = await store.AddAsync(request);
    log.LogInformation("Đã tạo đơn {OrderId} từ {Request}", order.Id, request);

    using var http = new HttpClient();
    var response = await http.PostAsJsonAsync("https://kho.noibo/reservations", new { order.Id });
    if (!response.IsSuccessStatusCode)
        log.LogWarning("Kho trả {StatusCode} cho đơn {OrderId}", response.StatusCode, order.Id);

    return Results.Created($"/orders/{order.Id}", new { order.Id });
}).RequireAuthorization();`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng có lỗi. Có ba lỗi.",
            lines: [
              { at: "record CreateOrder(", label: "Attribute gắn vào tham số của record nên Validator không thấy", why: "`Validator` đọc attribute trên property. Với record viết gọn phải ghi `[property: Range(1, 100)]`. Hiện tại số lượng -5 đi thẳng vào database, và đoạn validate bên dưới tạo cảm giác an toàn giả." },
              { at: "từ {Request}", label: "Ghi cả request vào log, có số điện thoại", why: "`ToString()` của record in ra mọi property, gồm `Phone`. Dữ liệu cá nhân nằm lại trong hệ thống log nhiều tháng." },
              { at: "new HttpClient()", label: "Tạo HttpClient mỗi request", why: "Mỗi đơn mở một kết nối TCP mới và để lại socket ở `TIME_WAIT`. Client này cũng dùng timeout mặc định 100 giây, nên kho treo là việc đặt hàng treo theo." },
            ],
            decoys: [
              { at: "app.UseStatusCodePages();", why: "Đứng trước hay sau `UseExceptionHandler` đều được: nó chỉ điền nội dung cho response lỗi chưa có body." },
              { at: "app.UseMiddleware<CorrelationMiddleware>();", why: "Đứng ngoài cùng là đúng, để dòng log của exception handler cũng có mã." },
              { at: "log.LogWarning(", why: "Mức Warning và các trường đều hợp lý. Việc có nên chỉ cảnh báo khi kho từ chối là câu hỏi nghiệp vụ, đáng hỏi lại nhưng dòng log không sai." },
              { at: "Results.ValidationProblem", why: "Đúng khuôn. Vấn đề là danh sách lỗi luôn rỗng, và nguyên nhân nằm ở khai báo record." },
            ],
            maxWrong: 1,
          },
          {
            kind: "one",
            q: "Vì sao bộ test của đồng nghiệp xanh hết mà lỗi validation vẫn lọt?",
            options: [
              { t: "Test chỉ gửi request hợp lệ, không có test nào gửi số lượng âm và chờ 400", ok: true, why: "Một quy tắc chưa có test chứng minh nó **từ chối** thì coi như chưa được kiểm. Với mỗi attribute, hãy có một request sai tương ứng." },
              { t: "Test chạy ở Development, nơi DataAnnotations hoạt động khác Production", why: "`Validator` xử sự như nhau ở mọi môi trường." },
              { t: "Test dùng database giả nên không thấy ràng buộc `CHECK` của database thật", why: "Ràng buộc ở database là lớp cuối. Ở đây lớp đầu tiên đã không chạy và test không phát hiện ra điều đó." },
              { t: "Compiler bỏ qua attribute khi build ở chế độ Release", why: "Attribute luôn có trong assembly, ở cả hai chế độ. Nó chỉ nằm ở tham số thay vì property." },
            ],
          },
          {
            kind: "order",
            q: "Sự cố: khách báo “đặt hàng bị lỗi”, kèm mã `X-Correlation-Id`. Xếp các bước tra theo thứ tự hợp lý.",
            items: [
              { t: "Lọc log theo `CorrelationId` khách gửi", why: "Mã này đưa bạn từ hàng nghìn dòng về đúng một request. Mọi bước sau đều cần kết quả của nó." },
              { t: "Tìm dòng `Error` và đọc exception đi kèm", why: "Exception cho biết loại lỗi và vị trí trong code. Chưa lọc theo mã thì không biết dòng nào của khách này." },
              { t: "Đếm xem lỗi cùng loại xảy ra bao nhiêu lần trong giờ qua", why: "Phải biết loại lỗi rồi mới đếm được. Con số quyết định đây là chuyện của một khách hay của cả hệ thống." },
              { t: "Viết test tái hiện lỗi rồi sửa", why: "Chỉ sửa khi đã biết nguyên nhân và mức độ. Test đứng trước bản sửa để chứng minh lỗi đã hết." },
            ],
            why: "Đi từ một request cụ thể tới nguyên nhân, rồi mới nhìn rộng ra để biết mức độ. Nếu bước ba cho thấy cả hệ thống đang lỗi thì ưu tiên giảm thiệt hại trước, sửa gốc sau.",
          },
        ],
        hints: ["Với mỗi dòng, hỏi: dữ liệu xấu đi qua đây thì sao, 500 request mỗi giây thì sao, và ai đọc được thứ dòng này ghi ra."],
        debrief: "Lỗi validation nguy hiểm nhất vì code nhìn vào thấy có kiểm tra đầy đủ. Khi review, đừng dừng ở việc thấy có attribute; hãy hỏi test nào chứng minh nó chặn được. Trên .NET 10, dùng `AddValidation()` thì attribute trên tham số của record được đọc đúng, và cả đoạn gọi `Validator` bằng tay có thể bỏ.",
      },
    ],
  },
};
