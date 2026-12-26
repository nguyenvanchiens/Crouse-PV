const cs = String.raw;

// Đọc file luật cảnh báo của người học: tách từng alert, rồi tính ngưỡng trong expr bằng số thật.
// Viết 0.072 hay (14.4 * 0.005) hay 14.4 * (1 - 0.995) đều được chấm như nhau.
function calc(text) {
  const t = text.match(/\d+(?:\.\d+)?|[()*/+-]/g) ?? [];
  let i = 0;
  const atom = () => { if (t[i] === "(") { i++; const v = sum(); if (t[i] === ")") i++; return v; } return Number(t[i++]); };
  const mul = () => { let v = atom(); while (t[i] === "*" || t[i] === "/") v = t[i++] === "*" ? v * atom() : v / atom(); return v; };
  const sum = () => { let v = mul(); while (t[i] === "+" || t[i] === "-") v = t[i++] === "+" ? v + mul() : v - mul(); return v; };
  return sum();
}
function alertsOf(src) {
  const clean = src.split("\n").map((l) => l.replace(/(^|\s)#.*$/, "")).join("\n");
  return clean.split(/-\s*alert\s*:/).slice(1).map((block) => {
    const name = block.split("\n")[0].trim();
    const expr = (block.match(/expr\s*:\s*([\s\S]*?)(?=\n\s*(?:for|labels|annotations|keep_firing_for)\s*:|$)/)?.[1] ?? "").replace(/^[|>][-+]?/, "").trim();
    const windows = {};
    for (const m of expr.matchAll(/error_ratio:rate(\w+)\s*>=?\s*([\d.()*/+\s-]+)/g)) windows[m[1]] = calc(m[2]);
    return {
      name, expr, windows,
      severity: block.match(/severity\s*:\s*["']?(\w+)/)?.[1] ?? "",
      runbook: /runbook_url\s*:\s*["']?https?:\/\/\S+/.test(block),
      joined: /\band\b/i.test(expr) && !/\bor\b/i.test(expr),
    };
  });
}
const near = (a, b) => Math.abs(a - b) <= b * 0.02;
function wantAlert(src, severity, long, short, threshold) {
  const list = alertsOf(src).filter((a) => a.windows[long] !== undefined && a.severity === severity && Object.keys(a.windows).length >= 2);
  if (!list.length) return `chưa có alert severity ${severity} nào dùng cửa sổ dài ${long} kèm một cửa sổ ngắn`;
  const a = list.find((x) => x.windows[short] !== undefined);
  if (!a) return `${list[0].name}: thiếu cửa sổ ngắn ${short}`;
  if (!a.joined) return `${a.name}: hai cửa sổ phải nối bằng and`;
  for (const w of [long, short]) if (!near(a.windows[w], threshold)) return `${a.name}: ngưỡng của cửa sổ ${w} đang là ${+a.windows[w].toFixed(5)}, chưa đúng`;
  return true;
}

export default {
  level: "lead",
  topic: "observability",
  goal: "Thiết kế được hệ thống đo cho nhiều service: nối trace qua hàng đợi, giữ chi phí metric trong ngân sách, đặt SLO và cảnh báo theo burn rate, rồi dùng chính dữ liệu đó để tìm nguyên nhân một sự cố.",
  before: [
    "Đọc được percentile p50, p95, p99 và biết vì sao trung bình đánh lừa (Middle · Hiệu năng, bài `m-p99`).",
    "Viết log có cấu trúc với message template (Junior · ASP.NET Core, bài `j-logging`).",
    "Đã dùng hàng đợi và biết message có thể được giao lại (Senior · Hệ phân tán, bài `s-outbox`).",
    "Hiểu connection pool và chuyện gì xảy ra khi pool cạn (Middle · EF Core, bài `m-pool-exhaustion`).",
  ],
  primer: {
    title: "Nền cần có: ba loại tín hiệu và bốn từ hay nhầm",
    sections: [
      {
        h: "Metric, trace, log trả lời ba câu khác nhau",
        table: {
          head: ["Tín hiệu", "Trả lời câu hỏi", "Chi phí tăng theo"],
          rows: [
            ["Metric", "Có chuyện gì không, nặng tới đâu, từ lúc nào", "Số tổ hợp tag, không theo lượng request"],
            ["Trace", "Thời gian của một request nằm ở đâu, qua service nào", "Số request nhân số span mỗi request"],
            ["Log", "Tại điểm đó chính xác đã xảy ra điều gì", "Số dòng nhân độ dài mỗi dòng"],
          ],
        },
        after: ["Điều tra thường đi theo đúng thứ tự này: metric báo động, trace khoanh vùng, log xác nhận. Đi được từ cái này sang cái kia hay không phụ thuộc vào một thứ: trace id có mặt ở cả ba."],
      },
      {
        h: "SLI, SLO, error budget, burn rate",
        p: [
          "**SLI** là một tỷ lệ đo được, ví dụ “số lần thanh toán thành công chia tổng số lần thanh toán”. **SLO** là mức bạn cam kết với chính mình, ví dụ 99,9% trong 30 ngày.",
          "**Error budget** là phần được phép hỏng: 100% trừ SLO. Với 99,9% và 10 triệu request mỗi 30 ngày, budget là 10.000 request lỗi.",
          "**Burn rate** là tốc độ tiêu budget: tỷ lệ lỗi hiện tại chia cho tỷ lệ lỗi cho phép. Burn rate 1 thì vừa hết budget đúng ngày thứ 30. Burn rate 10 thì hết trong 3 ngày.",
        ],
      },
      {
        h: "Span và trace trong .NET",
        p: [
          "Trong .NET, một span là một object `System.Diagnostics.Activity`. Nó có `TraceId` (chung cho cả request), `SpanId` (riêng của nó) và `ParentSpanId`. `Activity.Current` là span đang mở trên luồng thực thi hiện tại, đi theo `await` nhưng không đi qua mạng hay hàng đợi.",
          "OpenTelemetry SDK chỉ đứng nghe các `ActivitySource` và `Meter` rồi gửi dữ liệu đi. Code nghiệp vụ của bạn dùng API có sẵn của .NET, không cần tham chiếu gói của hãng nào.",
        ],
      },
    ],
    more: { t: "Khái niệm distributed tracing trong .NET, tài liệu Microsoft", u: "https://learn.microsoft.com/dotnet/core/diagnostics/distributed-tracing-concepts" },
  },

  lessons: {
    "l-observability": {
      can: "Nối được một trace đi qua hàng đợi, kể cả khi message bị giao lại hoặc được xử lý theo lô, và tính được tỷ lệ lấy mẫu vừa với ngân sách lưu trữ.",
      master: ["M1", "M4"],
      minutes: 75,
      sections: [
        {
          h: "Mười lăm service, một thứ phải giống nhau",
          p: [
            "Chọn Grafana, Application Insights hay Datadog là việc đổi được sau. Thứ khó đổi là quy ước chung: context lan truyền theo chuẩn nào, `service.name` đặt ra sao, tên thuộc tính viết thế nào. Mỗi team tự chọn thì lúc sự cố có đủ dữ liệu mà không ghép được.",
            "Dùng OpenTelemetry làm chuẩn: gắn đo một lần, đổi nơi lưu bằng cấu hình. Đặt một OpenTelemetry Collector ở giữa để lọc, lấy mẫu và che dữ liệu nhạy cảm tại một chỗ, không phải sửa 15 repo.",
          ],
        },
        {
          h: "Trace đứt ở đâu",
          p: [
            "Chuẩn W3C truyền context qua header `traceparent`, dạng `00-<trace id>-<span id>-<cờ>`. ASP.NET Core đọc header này và `HttpClient` tự gắn nó, nên HTTP gọi HTTP thường liền mạch mà không phải viết gì.",
            "Trace đứt ở nơi công việc rời khỏi luồng thực thi hiện tại rồi được làm tiếp ở chỗ khác: hàng đợi, bảng outbox, job chạy theo lịch. `Activity.Current` không đi theo dữ liệu. Bạn phải tự ghi context vào cạnh dữ liệu lúc gửi, và đọc lại lúc nhận.",
          ],
          code: cs`// Ví dụ với bảng outbox: lưu context cùng dòng dữ liệu
db.Outbox.Add(new OutboxRow { Payload = json, TraceParent = Activity.Current?.Id });

// Job quét bảng, có thể chạy vài phút sau, trong process khác
ActivityContext.TryParse(row.TraceParent, null, isRemote: true, out var parent);
using var activity = Source.StartActivity("outbox dispatch", ActivityKind.Producer, parent);`,
        },
        {
          h: "Nối bằng cha con hay bằng link",
          p: [
            "Một consumer xử lý một message: đặt span xử lý làm con của span gửi là cách dễ đọc nhất. Một consumer xử lý cả lô 100 message từ 100 request: một span chỉ có một cha, nên phải mở một span cho cả lô và gắn **100 link** trỏ về 100 span gửi.",
            "Đặc tả messaging của OpenTelemetry coi link là cách mặc định, còn quan hệ cha con là lựa chọn được phép khi xử lý từng message. Chọn kiểu nào cũng được, miễn cả tổ chức chọn một kiểu và ghi vào quy ước.",
          ],
        },
        {
          h: "Log phải mang trace id mà không cần ai nhớ",
          p: [
            "Khi có `Activity.Current`, logging của ASP.NET Core tự đưa `TraceId` và `SpanId` vào scope. Vì vậy đừng tự sinh `correlationId` riêng: bạn sẽ có hai mã cho một request và phải tra bảng đối chiếu lúc 2 giờ sáng.",
            "Không đưa số điện thoại, email, token vào tag, log hay baggage. **Baggage** là phần dữ liệu đi kèm context sang mọi service phía sau, kể cả bên thứ ba. Header rời khỏi hệ thống của bạn thì coi như đã công khai.",
          ],
        },
        {
          h: "Lấy mẫu: giữ cái đáng xem",
          table: {
            head: ["Cách", "Quyết định lúc nào", "Được gì, mất gì"],
            rows: [
              ["Head sampling", "Ngay khi request bắt đầu", "Rẻ và đơn giản. Không biết request sẽ lỗi hay chậm nên bỏ sót phần đáng xem"],
              ["Tail sampling", "Sau khi trace kết thúc, ở Collector", "Giữ được 100% trace lỗi và chậm. Collector phải giữ tạm mọi span trong RAM, và mọi span của một trace phải về cùng một Collector"],
            ],
          },
          after: ["Đếm lỗi và độ trễ bằng metric, đừng đếm từ trace đã lấy mẫu. Trace lấy mẫu dùng để tìm ví dụ, không dùng để tính tỷ lệ."],
        },
      ],
      fix: {
        title: "Đăng ký một lần, chuẩn chung cho mọi service",
        code: cs`// Trước: mỗi service một kiểu, log bằng chuỗi, tự sinh mã
var correlationId = Guid.NewGuid();
logger.LogInformation($"[{correlationId}] nhận đơn {order.Id} của {order.Email}");

// Sau: gói nội bộ Shop.Telemetry gọi một lần trong Program.cs của mọi service
builder.Services.AddOpenTelemetry()
    .ConfigureResource(r => r.AddService("shop-orders", serviceVersion: version))
    .WithTracing(t => t.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation().AddSource("Shop.*"))
    .WithMetrics(m => m.AddAspNetCoreInstrumentation().AddMeter("Shop.*"))
    .UseOtlpExporter();          // địa chỉ Collector lấy từ biến môi trường

logger.LogInformation("Nhận đơn {OrderId}", order.Id);   // TraceId tự có trong scope`,
        why: [
          "`AddSource(\"Shop.*\")` quyết định `ActivitySource` nào được nghe. Quên đăng ký thì `StartActivity` trả về null và không có lỗi nào báo cho bạn.",
          "Đóng gói cấu hình thành một thư viện nội bộ để quy ước nằm trong code, không nằm trong trang wiki.",
        ],
      },
      mistakes: [
        { wrong: "Để mỗi team tự chọn công cụ và cách đặt tên thuộc tính, hẹn “sau này chuẩn hóa”.", right: "Chốt trước ba thứ: W3C trace context, `service.name`, danh sách tên thuộc tính nghiệp vụ. Công cụ hiển thị chọn sau cũng được." },
        { wrong: "Viết `activity!.SetTag(…)` vì chạy ở máy mình không lỗi.", right: "`StartActivity` trả về null khi không ai nghe hoặc trace không được lấy mẫu. Luôn dùng `activity?.`." },
        { wrong: "Consumer bắt exception, ghi log rồi trả về bình thường.", right: "Đánh dấu span là `Error` và để lỗi đi lên cho broker biết mà giao lại." },
      ],
      followUp: "Đo trước khi cắt: xếp log theo service, theo mẫu message và theo mức, vì thường vài mẫu chiếm phần lớn dung lượng. Cắt theo thứ tự: bỏ log Information lặp mỗi request vì trace và metric đã trả lời thay; bỏ body request và response; hạ mức log của thư viện (`Microsoft.*`, `System.Net.Http.*`) xuống Warning. Sau đó chia tầng lưu: 7 tới 14 ngày ở nơi truy vấn nhanh, phần còn lại sang kho rẻ. Log kiểm toán và bảo mật đi đường riêng, không lấy mẫu, giữ theo quy định. Cuối cùng đặt ngân sách GB mỗi ngày cho từng service và cảnh báo khi vượt, nếu không 3 tháng sau lại tăng 5 lần.",
      sources: [
        { t: "OpenTelemetry: semantic conventions cho messaging spans", u: "https://opentelemetry.io/docs/specs/semconv/messaging/messaging-spans/" },
      ],
      practice: [
        {
          type: "csharp",
          title: "Trace đứt ở hàng đợi",
          minutes: 40,
          requires: "web",
          brief: [
            "Khách đặt đơn qua API, đơn vào broker, worker lấy ra và đặt lịch giao. Khi giao hàng lỗi, đội trực không lần ngược được về request ban đầu: mỗi bên có một mã riêng.",
            "Viết lại `OrderPublisher` và `OrderConsumer`. Mọi span của bạn phải tạo từ `Telemetry.Source`.",
            "- Gửi: mở span `Producer`, ghi `traceparent` và `tracestate` (nếu có) vào header của message.",
            "- `HandleAsync`: mở span `Consumer` là con của span gửi. Log trong lúc xử lý phải mang đúng trace id của request.",
            "- Đặt giao hàng lỗi thì span mang trạng thái `Error`, và broker phải biết để giao lại. `Worker` giao lại khi `HandleAsync` ném exception.",
            "- Message cũ không có header, hoặc header hỏng, vẫn phải được xử lý.",
            "- `Settle` đối soát cả lô trong **một** span, truy ngược được về từng message.",
            "- Broker này dùng chung với đối tác vận chuyển. Middleware của team khác đang nhét email khách vào baggage của `Activity`, và email đó không được lọt sang header.",
            "- Môi trường tắt telemetry (không ai nghe) thì gửi và nhận vẫn chạy.",
          ],
          given: cs`using System.Collections.Concurrent;
using System.Diagnostics;
using System.Threading.Channels;

// Ngoài Body, Headers là nơi duy nhất mang được dữ liệu sang phía nhận
public sealed record Message(string Body, Dictionary<string, string> Headers);

public sealed class Broker
{
    private readonly Channel<Message> _queue = Channel.CreateUnbounded<Message>();
    public ConcurrentQueue<Message> Sent { get; } = new();

    public async Task SendAsync(Message message)
    {
        Sent.Enqueue(message);
        await _queue.Writer.WriteAsync(message);
    }

    public IAsyncEnumerable<Message> ReadAllAsync(CancellationToken ct) => _queue.Reader.ReadAllAsync(ct);
}

public interface IShipping { Task BookAsync(string orderId); }

public static class Telemetry
{
    public static readonly ActivitySource Source = new("Shop.Orders");
}

// Chạy nền từ lúc app khởi động, nên không dính gì tới request đã gửi message.
// HandleAsync ném lỗi thì giao lại, tối đa 3 lần.
public sealed class Worker(Broker broker, OrderConsumer consumer) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        await foreach (var message in broker.ReadAllAsync(stop))
        {
            for (var attempt = 1; attempt <= 3; attempt++)
            {
                try { await consumer.HandleAsync(message); break; }
                catch (Exception) { /* broker giao lại */ }
            }
        }
    }
}
`,
          starter: cs`using System.Diagnostics;

public sealed class OrderPublisher(Broker broker)
{
    public async Task PublishAsync(string orderId)
    {
        var headers = new Dictionary<string, string> { ["correlation-id"] = Guid.NewGuid().ToString() };
        await broker.SendAsync(new Message(orderId, headers));
    }
}

public sealed class OrderConsumer(IShipping shipping, ILogger<OrderConsumer> log)
{
    public async Task HandleAsync(Message message)
    {
        try
        {
            log.LogInformation("Đặt giao hàng cho đơn {OrderId}", message.Body);
            await shipping.BookAsync(message.Body);
        }
        catch (Exception ex)
        {
            log.LogError(ex, "Lỗi đặt giao hàng");
        }
    }

    // Cuối ngày đối soát cả lô một lần
    public void Settle(IReadOnlyList<Message> messages)
    {
        log.LogInformation("Đối soát {Count} đơn", messages.Count);
    }
}
`,
          tests: cs`using System.Collections.Concurrent;
using System.Diagnostics;

var spans = new ConcurrentQueue<Activity>();
var listener = new ActivityListener
{
    ShouldListenTo = _ => true,
    Sample = (ref ActivityCreationOptions<ActivityContext> _) => ActivitySamplingResult.AllDataAndRecorded,
    ActivityStopped = spans.Enqueue,
};
ActivitySource.AddActivityListener(listener);

var shipping = new FakeShipping();
var web = await LabWeb.StartAsync(b =>
{
    b.Services.AddSingleton<Broker>();
    b.Services.AddSingleton<IShipping>(shipping);
    b.Services.AddSingleton<OrderPublisher>();
    b.Services.AddSingleton<OrderConsumer>();
    b.Services.AddHostedService<Worker>();
}, app =>
{
    app.Use((ctx, next) => { Activity.Current?.AddBaggage("customer.email", "an@example.com"); return next(ctx); });
    app.MapPost("/orders/{id}", async (string id, OrderPublisher p) => { await p.PublishAsync(id); return Results.Accepted(); });
});
var broker = web.App.Services.GetRequiredService<Broker>();
var consumer = web.App.Services.GetRequiredService<OrderConsumer>();

// Mỗi tiêu chí dùng một trace id riêng, do "gateway" gửi vào qua traceparent
async Task<Message> Order(string id, string trace, string? state = null)
{
    var headers = new List<string> { $"traceparent: 00-{trace}-00f067aa0ba902b7-01" };
    if (state is not null) headers.Add("tracestate: " + state);
    var r = await web.PostAsync("/orders/" + id, "{}", headers.ToArray());
    Expect.Equal(202, r.Status, "HTTP status của POST /orders");
    return broker.Sent.Last(m => m.Body == id);
}
Activity[] Mine(string trace, ActivityKind kind) => spans.Where(s => s.Source.Name == "Shop.Orders" && s.Kind == kind && s.TraceId.ToString() == trace).ToArray();
async Task Until(Func<bool> done, string what)
{
    for (var i = 0; i < 250; i++) { if (done()) return; await Task.Delay(20); }
    Expect.Fail(what);
}

Lab.Check("Message mang traceparent của span gửi",
    "Hàng đợi không tự truyền context như HttpClient. Mở span Producer từ Telemetry.Source rồi ghi Id của nó vào header traceparent, trước khi gọi SendAsync.",
    async () =>
    {
        const string trace = "11111111111111111111111111111111";
        var m = await Order("a1", trace, "vendor=x1");
        Expect.True(m.Headers.TryGetValue("traceparent", out var tp), "Message không có header traceparent");
        Expect.Contains(trace, tp, "traceparent");
        await Until(() => Mine(trace, ActivityKind.Producer).Length == 1, "Không thấy đúng một span Producer trong trace của request");
        Expect.Equal(Mine(trace, ActivityKind.Producer)[0].SpanId.ToString(), tp!.Split('-')[2], "span id trong traceparent");
        Expect.True(m.Headers.TryGetValue("tracestate", out var ts) && ts == "vendor=x1", "Header tracestate phải được chuyển tiếp nguyên vẹn");
    });

Lab.Check("Span xử lý là con của span gửi",
    "Đọc header bằng ActivityContext.TryParse rồi truyền kết quả vào tham số parentContext của StartActivity. Worker chạy nền nên Activity.Current ở đó là null, không có gì để kế thừa.",
    async () =>
    {
        const string trace = "22222222222222222222222222222222";
        await Order("a2", trace);
        await Until(() => Mine(trace, ActivityKind.Consumer).Length == 1, "Không có span Consumer nào mang trace id của request");
        Expect.Equal(Mine(trace, ActivityKind.Producer)[0].SpanId, Mine(trace, ActivityKind.Consumer)[0].ParentSpanId, "cha của span xử lý");
    });

Lab.Check("Log của worker mang trace id của request",
    "ASP.NET Core tự đưa TraceId của Activity.Current vào scope. Log phải được ghi bên trong span xử lý, sau StartActivity và trước khi span đóng.",
    async () =>
    {
        const string trace = "33333333333333333333333333333333";
        await Order("a3", trace);
        await Until(() => shipping.Booked.Contains("a3"), "Đơn a3 chưa được đặt giao hàng");
        var entry = web.Logs.Entries.FirstOrDefault(e => e.Category.EndsWith("OrderConsumer") && e.Message.Contains("a3"));
        Expect.True(entry is not null, "Consumer không ghi log nào có mã đơn a3");
        Expect.Equal(trace, entry!.Scope.GetValueOrDefault("TraceId")?.ToString(), "TraceId trong scope của log");
    });

Lab.Check("Lỗi được đánh dấu và message được giao lại",
    "Nuốt exception thì broker tưởng đã xong và đơn mất. Gọi SetStatus(ActivityStatusCode.Error) rồi ném lại bằng 'throw;'. Lần xử lý sau thành công thì span của nó không được mang Error.",
    async () =>
    {
        const string trace = "44444444444444444444444444444444";
        shipping.FailOnce("hong");
        await Order("hong", trace);
        await Until(() => shipping.Booked.Contains("hong"), "Đơn không được giao lại sau lần lỗi đầu");
        await Until(() => Mine(trace, ActivityKind.Consumer).Length == 2, "Hai lần xử lý phải thành hai span Consumer trong cùng một trace");
        var statuses = Mine(trace, ActivityKind.Consumer).OrderBy(s => s.StartTimeUtc).Select(s => s.Status == ActivityStatusCode.Error);
        Expect.Sequence([true, false], statuses, "span lần 1 và lần 2 có mang Error không");
    });

Lab.Check("Header thiếu hoặc hỏng vẫn xử lý được",
    "Message cũ còn nằm trong hàng đợi lúc bạn triển khai. ActivityContext.Parse ném exception với chuỗi hỏng, và message sẽ bị giao lại mãi. Dùng TryParse, không đọc được thì bắt đầu trace mới.",
    async () =>
    {
        await broker.SendAsync(new Message("cu-1", new()));
        await broker.SendAsync(new Message("cu-2", new() { ["traceparent"] = "khong-phai-w3c" }));
        await Until(() => shipping.Booked.Contains("cu-1") && shipping.Booked.Contains("cu-2"), "Message thiếu header hoặc header hỏng không được xử lý");
    });

Lab.Check("Email khách không lọt sang header",
    "Baggage đi theo context sang mọi bên nhận. DistributedContextPropagator.Inject ghi cả baggage, nên ở ranh giới với đối tác hãy tự ghi đúng hai header cần thiết.",
    async () =>
    {
        var m = await Order("a6", "66666666666666666666666666666666");
        Expect.True(m.Headers.ContainsKey("traceparent"), "Message không có header traceparent");
        Expect.False(m.Headers.Any(h => (h.Key + h.Value).Contains("example.com") || h.Value.Contains("an%40")), "Header đang chứa email khách");
    });

Lab.Check("Đối soát cả lô bằng một span có link",
    "Một span chỉ có một cha. Lấy message đầu làm cha thì các message còn lại mất dấu. Tạo ActivityLink cho từng context đọc được và truyền vào tham số links; message không có header thì bỏ qua, đừng tạo link rỗng.",
    async () =>
    {
        string[] traces = ["77777777777777777777777777777771", "77777777777777777777777777777772"];
        List<Message> batch = [await Order("b1", traces[0]), new Message("cu-3", new()), await Order("b2", traces[1])];
        var before = spans.Count;
        consumer.Settle(batch);
        var span = spans.Skip(before).Where(s => s.Source.Name == "Shop.Orders" && s.Links.Any()).ToArray();
        Expect.Equal(1, span.Length, "số span có link sau khi gọi Settle");
        Expect.Sequence(traces, span[0].Links.Select(l => l.Context.TraceId.ToString()), "các trace mà lô này trỏ về");
        Expect.False(traces.Contains(span[0].TraceId.ToString()), "Span của lô không được nằm trong trace của một message bất kỳ");
    });

Lab.Check("Tắt telemetry thì nghiệp vụ vẫn chạy",
    "Không ai nghe thì StartActivity trả về null. Mọi chỗ dùng activity phải chịu được null.",
    async () =>
    {
        listener.Dispose();
        await new OrderPublisher(broker).PublishAsync("tat");
        await Until(() => shipping.Booked.Contains("tat"), "Đơn không được xử lý khi tắt telemetry");
        consumer.Settle([new Message("x", new())]);
    });

await web.DisposeAsync();
Lab.Done();

sealed class FakeShipping : IShipping
{
    private readonly ConcurrentDictionary<string, bool> _failing = new();
    public ConcurrentQueue<string> Booked { get; } = new();
    public void FailOnce(string id) => _failing[id] = true;
    public async Task BookAsync(string orderId)
    {
        await Task.Yield();
        if (_failing.TryRemove(orderId, out _)) throw new TimeoutException("Hãng vận chuyển không trả lời");
        Booked.Enqueue(orderId);
    }
}
`,
          solution: cs`using System.Diagnostics;

public sealed class OrderPublisher(Broker broker)
{
    public async Task PublishAsync(string orderId)
    {
        using var activity = Telemetry.Source.StartActivity("orders publish", ActivityKind.Producer);
        activity?.SetTag("messaging.destination.name", "orders");

        var headers = new Dictionary<string, string>();
        // Trace không được lấy mẫu thì activity là null, nhưng vẫn nên chuyển tiếp context đang có
        if ((activity ?? Activity.Current) is { IdFormat: ActivityIdFormat.W3C } current)
        {
            headers["traceparent"] = current.Id!;
            if (!string.IsNullOrEmpty(current.TraceStateString)) headers["tracestate"] = current.TraceStateString;
        }
        await broker.SendAsync(new Message(orderId, headers));
    }
}

public sealed class OrderConsumer(IShipping shipping, ILogger<OrderConsumer> log)
{
    public async Task HandleAsync(Message message)
    {
        // Không đọc được thì parent là default, StartActivity tự mở trace mới
        TryGetContext(message, out var parent);
        using var activity = Telemetry.Source.StartActivity("orders process", ActivityKind.Consumer, parent);
        activity?.SetTag("messaging.destination.name", "orders");
        try
        {
            log.LogInformation("Đặt giao hàng cho đơn {OrderId}", message.Body);
            await shipping.BookAsync(message.Body);
        }
        catch (Exception ex)
        {
            activity?.SetStatus(ActivityStatusCode.Error, ex.GetType().Name);
            throw;   // broker cần biết để giao lại
        }
    }

    public void Settle(IReadOnlyList<Message> messages)
    {
        var links = new List<ActivityLink>();
        foreach (var m in messages)
            if (TryGetContext(m, out var context)) links.Add(new ActivityLink(context));

        using var activity = Telemetry.Source.StartActivity("orders settle", ActivityKind.Consumer, default(ActivityContext), links: links);
        log.LogInformation("Đối soát {Count} đơn", messages.Count);
    }

    private static bool TryGetContext(Message message, out ActivityContext context)
    {
        message.Headers.TryGetValue("tracestate", out var state);
        context = default;
        return message.Headers.TryGetValue("traceparent", out var parent)
            && ActivityContext.TryParse(parent, state, isRemote: true, out context);
    }
}
`,
          hints: ["Hai API quyết định cả bài: `ActivityContext.TryParse(traceparent, tracestate, isRemote: true, out var ctx)` và `ActivitySource.StartActivity(name, kind, parentContext, tags, links)`."],
          debrief: "Trong dự án thật, SDK của Azure Service Bus hay instrumentation cho RabbitMQ làm hộ phần lớn việc này. Bạn vẫn cần tự làm với bảng outbox, job theo lịch và broker tự viết. Khi review một service mới, hỏi ba câu: context được ghi vào đâu lúc gửi, span nào mang lỗi, và cái gì đi ra ngoài cùng header.",
        },
        {
          type: "steps",
          title: "Lấy mẫu trace trong ngân sách",
          minutes: 15,
          brief: [
            "Hệ thống nhận trung bình 800 request mỗi giây, mỗi request sinh 15 span, mỗi span khoảng 1 KB khi lưu (tính 1 KB = 1.000 byte, 1 GB = 10⁹ byte).",
            "Ngân sách lưu trace là 60 GB mỗi ngày. Trace lỗi hoặc chậm chiếm 1,5% tổng số trace, và cả team muốn giữ lại toàn bộ phần này.",
          ],
          steps: [
            {
              kind: "number",
              q: "Lưu 100% trace thì mỗi ngày tốn bao nhiêu GB?",
              unit: "GB/ngày",
              answer: 1036.8,
              tolerance: 5,
              why: "800 × 15 = 12.000 span mỗi giây. Nhân 86.400 giây là 1.036,8 triệu span, mỗi span 1 KB nên khoảng 1.037 GB. Gấp hơn 17 lần ngân sách.",
              traps: [
                { value: 69.12, tolerance: 1, why: "Con số này là khi mỗi request chỉ có một span. Một trace gồm 15 span, và bạn trả tiền theo span." },
                { value: 43.2, tolerance: 0.5, why: "Bạn đang tính cho một giờ. Ngày có 86.400 giây." },
              ],
            },
            {
              kind: "number",
              q: "Giữ 100% trace lỗi và chậm, phần ngân sách còn lại dành cho trace bình thường. Được giữ bao nhiêu phần trăm trace bình thường?",
              unit: "%",
              answer: 4.35,
              tolerance: 0.12,
              why: "Phần lỗi và chậm: 1.036,8 × 1,5% = 15,6 GB. Còn lại 60 − 15,6 = 44,4 GB cho 1.036,8 × 98,5% = 1.021,2 GB trace bình thường. 44,4 / 1.021,2 ≈ 4,35%.",
              traps: [
                { value: 5.79, tolerance: 0.1, why: "Đó là 60 / 1.036,8, tức lấy mẫu đều cho mọi trace. Phải trừ phần lỗi và chậm đã giữ 100% trước." },
                { value: 4.29, tolerance: 0.02, why: "Gần đúng. Mẫu số phải là lượng trace bình thường (98,5%), không phải toàn bộ." },
              ],
            },
            {
              kind: "one",
              q: "Một bạn đề xuất cho đơn giản: head sampling 5% ở mọi service. Lỗi hoàn tiền xảy ra khoảng 20 lần mỗi ngày. Hậu quả đáng lo nhất là gì?",
              options: [
                { t: "Trung bình mỗi ngày chỉ còn khoảng 1 trace hoàn tiền lỗi để xem", ok: true, why: "20 × 5% = 1. Head sampling quyết định trước khi biết kết quả, nên lỗi hiếm bị bỏ với đúng tỷ lệ như request bình thường." },
                { t: "Tỷ lệ lỗi trên dashboard thấp hơn thực tế khoảng 20 lần", why: "Tỷ lệ lỗi phải lấy từ metric, vốn đếm mọi request. Nếu ai đó tính tỷ lệ từ trace đã lấy mẫu đều thì tử và mẫu cùng giảm, tỷ lệ vẫn xấp xỉ đúng." },
                { t: "Trace bị đứt vì mỗi service tự quyết định giữ hay bỏ", why: "Với sampler theo cha (mặc định của OpenTelemetry), quyết định nằm trong cờ của `traceparent` và các service sau tuân theo." },
                { t: "Chi phí CPU tăng vì phải tạo span rồi mới bỏ", why: "Ngược lại, head sampling rẻ nhất: request không được chọn thì gần như không tạo span." },
              ],
            },
            {
              kind: "many",
              q: "Chuyển sang tail sampling ở Collector. Điều nào phải đúng thì cách này mới giữ được trọn trace lỗi?",
              options: [
                { t: "Mọi span của một trace được đưa về cùng một Collector", ok: true, why: "Mỗi Collector chỉ thấy phần của nó. Chạy nhiều bản thì cần một tầng định tuyến theo trace id phía trước." },
                { t: "Thời gian chờ quyết định dài hơn thời gian message nằm trong hàng đợi", ok: true, why: "Span của worker tới muộn. Quyết định trước khi nó tới thì lỗi ở worker không được tính." },
                { t: "Các service gửi hết span về Collector, không tự lấy mẫu trước", ok: true, why: "Đã bỏ ở SDK thì Collector không còn gì để chọn. Bạn trả giá bằng băng thông nội bộ và RAM của Collector." },
                { t: "Mỗi service phải đặt cùng một tỷ lệ lấy mẫu với Collector", why: "Collector là nơi duy nhất quyết định. Đặt tỷ lệ ở service nghĩa là lấy mẫu hai lần." },
                { t: "Trace id phải được sinh ở API gateway", why: "Ai sinh trace id cũng được, miễn nó được truyền đi. Vị trí sinh không ảnh hưởng tới quyết định lấy mẫu." },
              ],
            },
          ],
          debrief: "Con số 4,35% chỉ đúng khi tỷ lệ lỗi là 1,5%. Lúc có sự cố, trace lỗi tăng vọt và phá ngân sách đúng lúc bạn cần nó. Vì vậy cấu hình thật luôn có thêm trần: tối đa bao nhiêu trace lỗi mỗi giây cho một loại lỗi.",
        },
      ],
      recall: [
        {
          q: "Trace của bạn liền mạch qua 6 service HTTP, rồi mất hẳn sau bước “ghi bảng outbox”. Nguyên nhân dễ gặp nhất?",
          options: [
            { t: "Dòng outbox không lưu `traceparent` nên job mở trace mới", ok: true, why: "Job chạy ở luồng khác, có khi process khác. `Activity.Current` lúc ghi không còn ở đó lúc đọc." },
            { t: "Database không hỗ trợ W3C trace context nên cắt mất trace", why: "Database không tham gia việc này. Dữ liệu bạn ghi gì thì nó giữ nấy." },
            { t: "Lấy mẫu đã bỏ mất phần sau của trace", why: "Cờ lấy mẫu áp cho cả trace. Bị bỏ thì mất cả phần trước, không chỉ phần sau." },
            { t: "Job chạy quá lâu sau request nên trace đã hết hạn", why: "Trace không có hạn dùng. Backend vẫn ghép span tới muộn nếu cùng trace id." },
          ],
        },
        {
          q: "`source.StartActivity(\"import\")` luôn trả về null trên staging, còn máy dev thì không. Kiểm tra gì trước?",
          options: [
            { t: "Cấu hình staging đã gọi `AddSource(...)` cho nó chưa", ok: true, why: "Không ai nghe source đó, hoặc sampler quyết định bỏ, thì `StartActivity` trả về null theo thiết kế." },
            { t: "Collector trên staging có đang chạy không", why: "Collector tắt thì span vẫn được tạo, chỉ là gửi đi không được." },
            { t: "Bản .NET trên staging có hỗ trợ `ActivitySource` không", why: "`ActivitySource` có từ .NET 5. Thiếu API thì lỗi ở lúc biên dịch hoặc nạp, không trả về null." },
            { t: "Request có mang header `traceparent` không", why: "Không có header thì span trở thành gốc của một trace mới, vẫn khác null." },
          ],
        },
      ],
    },

    "l-metric-cardinality": {
      can: "Tính trước số time series mà một metric sẽ sinh ra, chọn đúng tag phải bỏ, và viết lớp ghi metric không thể bùng nổ dù dữ liệu đầu vào thế nào.",
      master: ["M1", "M3"],
      minutes: 65,
      sections: [
        {
          h: "Bạn trả tiền theo tổ hợp, không theo request",
          p: [
            "Hệ thống metric gộp dữ liệu trước khi lưu: mỗi tổ hợp giá trị tag là một **time series**. Một triệu request có cùng bộ tag vẫn là một series. Mười request có mười `user_id` khác nhau là mười series.",
            "Số series tối đa bằng tích số giá trị của các tag. Thêm một tag 2 triệu giá trị là nhân với 2 triệu, chứ không phải cộng.",
          ],
        },
        {
          h: "Histogram nhân thêm một lần nữa",
          p: [
            "Histogram kiểu bucket cố định lưu mỗi bucket thành một series, thêm `_sum` và `_count`. Metric `http.server.request.duration` của OpenTelemetry có 14 ranh giới, tức 15 bucket. Trên Prometheus mỗi tổ hợp tag tốn 15 + 2 = 17 series.",
            "Vì vậy tag “chỉ có 300 giá trị” trên histogram là 5.100 series, chưa nhân với các tag khác.",
          ],
        },
        {
          h: "Tag phụ thuộc nhau thì không nhân",
          p: [
            "Tích các tag là trần, không phải con số thật. Pod nào chỉ chạy ở một vùng, nên cặp (pod, vùng) có đúng bằng số pod. Route quyết định luôn method. Khi ước lượng, gom các tag phụ thuộc nhau thành một rồi mới nhân.",
            "Điều này cũng cho biết bỏ tag nào thì vô ích: bỏ `region` khi đã có `pod` không giảm được series nào.",
          ],
        },
        {
          h: "Dữ liệu nào ở đâu",
          table: {
            head: ["Câu hỏi", "Nơi trả lời"],
            rows: [
              ["p99 của đường `/orders/{id}` hôm nay ra sao", "Metric, tag là route template"],
              ["Khách 98213 bị chậm lúc 14:05, chậm ở đâu", "Trace, có thuộc tính `user.id`"],
              ["Từ điểm nhọn trên biểu đồ nhảy tới một request thật", "Exemplar: metric giữ kèm vài trace id mẫu mà không tạo thêm series"],
              ["Từng khách VIP có đạt cam kết không", "Metric với danh sách VIP cố định, phần còn lại gộp vào `other`"],
            ],
          },
        },
        {
          h: "Chặn bằng máy, đừng chỉ dặn nhau",
          p: [
            "Lỗi này xảy ra với bất kỳ ai, nên hàng rào phải tự động. OpenTelemetry .NET mặc định giới hạn 2.000 tổ hợp cho mỗi metric. Từ bản 1.10, phần vượt được dồn vào một điểm có tag `otel.metric.overflow=true`: tổng vẫn đúng, nhưng lọc theo tag thì không còn tin được.",
            "Giới hạn này tính trên từng process. 20 pod vẫn có thể gửi 40.000 tổ hợp cho một metric, nên Collector và backend cũng cần trần riêng.",
          ],
          code: cs`// View: chỉ giữ các tag nằm trong danh sách, dù code có ghi thêm gì
metrics.AddView("shop.order.duration", new ExplicitBucketHistogramConfiguration
{
    TagKeys = ["http.route", "outcome", "tenant"],
    CardinalityLimit = 500,
});`,
        },
      ],
      fix: {
        title: "Sửa đoạn code trong đề",
        code: cs`// Trước: tenant × 2 triệu user × mọi path từng được gọi
_orderDuration.Record(elapsedMs,
    new("tenant", tenantId), new("user_id", userId), new("path", ctx.Request.Path.Value));

// Sau: route template có số lượng cố định, id chi tiết chuyển sang trace
var route = (ctx.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText ?? "unmatched";
_orderDuration.Record(elapsed.TotalSeconds,
    new("http.route", route), new("tenant", _vip.Contains(tenantId) ? tenantId : "other"));
Activity.Current?.SetTag("user.id", userId);
Activity.Current?.SetTag("tenant.id", tenantId);`,
        why: [
          "`GetEndpoint()` trả về null với đường dẫn không khớp. Đừng rơi về `Request.Path`: bot quét lỗ hổng sẽ tạo cho bạn hàng nghìn series rác.",
          "Cầm máu ngay lúc sự cố thì bỏ tag ở Collector trước, vì không cần chờ triển khai lại service.",
        ],
      },
      mistakes: [
        { wrong: "Trách người thêm tag rồi nhắc cả team cẩn thận.", right: "Đặt View có danh sách tag cho phép, giới hạn ở Collector và cảnh báo khi số series tăng quá 20% một ngày. Người mới vào sẽ không đọc lời nhắc của bạn." },
        { wrong: "Đổi `user_id` thành hash của `user_id` rồi lấy dư cho 1.000 nhóm.", right: "Số series có giảm, nhưng tag đó không trả lời câu hỏi nào. Tag không ai dùng để lọc hay gộp thì bỏ." },
      ],
      followUp: "300 tenant chấp nhận được nếu các tag còn lại ít: 300 × 10 route × 3 kết quả × 17 series của histogram là 153.000 series, đã là một khoản đáng kể, nên hãy bỏ bớt route hoặc dùng riêng một metric cho tenant. Lên 20.000 tenant thì cùng công thức ra 10,2 triệu, không giữ được. Lúc đó chỉ đặt tên cho khách có cam kết trong hợp đồng, phần còn lại gộp vào `other`, và danh sách này có trần. Khách cần xem latency riêng thì tính từ trace hoặc log trong kho phân tích, chậm vài phút cũng không sao. Nhắc sales: dashboard cho khách là một tính năng sản phẩm có chi phí, phải nằm trong giá.",
      sources: [
        { t: "OpenTelemetry .NET: metrics và cardinality limit", u: "https://github.com/open-telemetry/opentelemetry-dotnet/blob/main/docs/metrics/README.md" },
        { t: "OpenTelemetry: ranh giới bucket của http.server.request.duration", u: "https://opentelemetry.io/docs/specs/semconv/http/http-metrics/" },
      ],
      practice: [
        {
          type: "steps",
          title: "Metric mới của gateway có vừa ngân sách không",
          minutes: 20,
          brief: [
            "Team gateway xin thêm histogram `gateway.request.duration` với 5 tag. Bạn duyệt PR. Ngân sách cho metric này là **100.000 series** trên Prometheus.",
            "Histogram có 14 ranh giới bucket. Giả sử mọi tổ hợp có thể xảy ra đều xuất hiện trong tháng.",
          ],
          code: {
            lang: "text",
            text: `Tag            Số giá trị   Ghi chú
route          40           template kèm method, ví dụ "GET /orders/{id}"
status_code    6
app_version    25           phiên bản app mobile của khách
pod            20           tổng cộng, chia đều cho 3 vùng
region         3            vùng mà pod đang chạy`,
          },
          steps: [
            {
              kind: "number",
              q: "Metric này sinh tối đa bao nhiêu series?",
              unit: "series",
              answer: 2040000,
              tolerance: 1000,
              why: "Pod đã xác định vùng nên cặp (pod, region) có 20 giá trị. 40 × 6 × 25 × 20 = 120.000 tổ hợp. Mỗi tổ hợp có 15 bucket cộng `_sum` và `_count` là 17 series, ra 2.040.000.",
              traps: [
                { value: 6120000, why: "Bạn nhân cả `region`. Một pod chỉ ở một vùng, nên thêm tag này không sinh thêm tổ hợp nào." },
                { value: 120000, why: "Đây mới là số tổ hợp tag. Histogram lưu mỗi bucket thành một series." },
                { value: 360000, why: "Hai chỗ chưa ổn: `region` phụ thuộc `pod`, và chưa tính các bucket của histogram." },
                { value: 1800000, why: "Bạn đã tính 15 bucket. Còn `_sum` và `_count` nữa." },
                { value: 1680000, why: "14 ranh giới chia trục thành 15 khoảng, vì có thêm bucket cuối tới vô cùng. Cộng `_sum` và `_count` nữa." },
              ],
            },
            {
              kind: "one",
              q: "Chỉ được bỏ **một** tag. Bỏ tag nào thì metric vừa ngân sách?",
              options: [
                { t: "`app_version`", ok: true, why: "2.040.000 / 25 = 81.600, dưới 100.000. Câu hỏi “phiên bản app nào chậm” trả lời bằng số đo phía client hoặc trace." },
                { t: "`pod`", why: "2.040.000 / 20 = 102.000 nếu bỏ cả `pod` lẫn `region`. Chỉ bỏ `pod` thì `region` còn đó, thành 306.000." },
                { t: "`region`", why: "Không giảm series nào, vì `pod` đã quyết định vùng." },
                { t: "`status_code`", why: "2.040.000 / 6 = 340.000, vẫn vượt. Bạn còn mất khả năng tính tỷ lệ lỗi, thứ cần nhất." },
              ],
            },
            {
              kind: "number",
              q: "Sau khi bỏ `app_version`, còn 18.400 series trống. Bạn dùng cho một histogram riêng theo tenant: 3 nhóm route, 2 kết quả, 14 ranh giới bucket. Collector đã cộng gộp các pod trước khi gửi. Tối đa bao nhiêu tenant?",
              unit: "tenant",
              answer: 180,
              tolerance: 0.5,
              why: "Mỗi tenant tốn 3 × 2 × 17 = 102 series. 18.400 / 102 = 180,4, làm tròn xuống 180.",
              traps: [
                { value: 9, why: "Bạn vẫn nhân 20 pod. Collector đã gộp pod trước khi gửi." },
                { value: 3066, tolerance: 1, why: "Thiếu số series của histogram: mỗi tổ hợp là 17 series, không phải 1." },
                { value: 181, tolerance: 0.4, why: "181 tenant cần 18.462 series, vượt phần còn trống. Ngân sách thì làm tròn xuống." },
              ],
            },
            {
              kind: "many",
              q: "Công ty có 1.200 tenant. Hàng rào nào giữ được ngân sách kể cả khi người viết code sau này không biết gì về cardinality?",
              options: [
                { t: "View trong gói telemetry dùng chung, chỉ cho qua các tag đã khai", ok: true, why: "Tag lạ bị bỏ trước khi thành series, không cần ai nhớ." },
                { t: "Collector chặn metric vượt số series đã cấp cho từng service", ok: true, why: "Lớp thứ hai, bắt được cả service không dùng gói chung." },
                { t: "Cảnh báo khi số series của một metric tăng bất thường trong ngày", ok: true, why: "Bắt được trường hợp giá trị tag tăng dần mà không ai sửa code, ví dụ số tenant tăng." },
                { t: "Quy định trong wiki: tag không được quá 100 giá trị", why: "Đáng viết, nhưng câu hỏi là chặn được người chưa đọc wiki. Quy định không tự chạy." },
                { t: "Tăng gấp đôi ngân sách series để có chỗ cho sai sót", why: "Một tag `user_id` nhân lên hàng triệu lần. Gấp đôi ngân sách chỉ làm bạn phát hiện muộn hơn." },
              ],
            },
          ],
          debrief: "Phép tính này mất hai phút lúc duyệt PR và tiết kiệm được cả một tuần dọn dẹp. Hãy đưa nó vào mẫu PR: metric mới phải kèm số tổ hợp tag ước tính và người trả tiền.",
        },
        {
          type: "csharp",
          title: "Lớp ghi metric không thể bùng nổ",
          minutes: 25,
          brief: [
            "Viết `OrderMetrics`, nơi duy nhất trong service được phép ghi thời gian xử lý đơn. Dữ liệu đầu vào không tin được: có bot quét đường dẫn, có hàng nghìn tenant.",
            "- Histogram `shop.order.duration`, đơn vị `s`, thuộc meter `Shop.Orders`. Giá trị ghi bằng giây.",
            "- Đúng ba tag: `http.route`, `outcome`, `tenant`. Đường dẫn không khớp route nào thì ghi `unmatched`.",
            "- `outcome` là `ok`, `client_error` (4xx) hoặc `server_error` (5xx).",
            "- `tenant` là tên khách nếu nằm trong danh sách VIP, còn lại là `other`. Danh sách VIP quá `MaxVip` thì ném `ArgumentException` ngay lúc khởi động, không chờ hóa đơn cuối tháng.",
            "- Vẫn phải debug được theo từng khách: đơn xử lý từ 2 giây trở lên thì ghi một bản ghi vào `ISlowLog`, kèm trace id đang có.",
          ],
          given: cs`public sealed record OrderDone(string TenantId, string UserId, string? RouteTemplate, string RawPath, int StatusCode, TimeSpan Elapsed);

public sealed record SlowOrder(string TenantId, string UserId, string RawPath, double Seconds, string? TraceId);

public interface ISlowLog { void Write(SlowOrder entry); }
`,
          starter: cs`using System.Diagnostics.Metrics;

public sealed class OrderMetrics : IDisposable
{
    public const int MaxVip = 20;

    private readonly Meter _meter = new("Shop.Orders");
    private readonly Histogram<double> _duration;

    public OrderMetrics(IReadOnlyCollection<string> vipTenants, ISlowLog slowLog)
    {
        _duration = _meter.CreateHistogram<double>("shop.order.duration", "ms");
    }

    public void Record(OrderDone order)
    {
        _duration.Record(order.Elapsed.TotalMilliseconds,
            new("tenant", order.TenantId),
            new("user_id", order.UserId),
            new("path", order.RawPath));
    }

    public void Dispose() => _meter.Dispose();
}
`,
          tests: cs`using System.Diagnostics;
using System.Diagnostics.Metrics;

var points = new List<(double Value, string Key, Dictionary<string, string?> Tags)>();
string? unit = null;
var listener = new MeterListener
{
    InstrumentPublished = (instrument, l) =>
    {
        if (instrument.Meter.Name != "Shop.Orders" || instrument.Name != "shop.order.duration") return;
        unit = instrument.Unit;
        l.EnableMeasurementEvents(instrument);
    },
};
listener.SetMeasurementEventCallback<double>((_, value, tags, _) =>
{
    var map = new Dictionary<string, string?>();
    foreach (var t in tags) map[t.Key] = t.Value?.ToString();
    points.Add((value, string.Join("|", map.OrderBy(t => t.Key).Select(t => t.Key + "=" + t.Value)), map));
});
listener.Start();

var slow = new ListSlowLog();
var metrics = new OrderMetrics(["acme", "vinfoods"], slow);

OrderDone Done(string tenant = "shop-77", string user = "u1", string? route = "/orders/{id}", string path = "/orders/98213", int status = 200, double ms = 120)
    => new(tenant, user, route, path, status, TimeSpan.FromMilliseconds(ms));
(double Value, string Key, Dictionary<string, string?> Tags) Last(OrderDone o)
{
    points.Clear();
    metrics.Record(o);
    Expect.Equal(1, points.Count, "số lần ghi vào shop.order.duration");
    return points[0];
}

Lab.Check("Giá trị ghi bằng giây",
    "Quy ước của OpenTelemetry là giây. Service này ghi ms, service kia ghi s thì dashboard gộp ra con số vô nghĩa. Đổi cả đơn vị khai báo lẫn giá trị.",
    () =>
    {
        Expect.True(Math.Abs(Last(Done(ms: 250)).Value - 0.25) < 1e-9, "250 ms phải được ghi là 0.25");
        Expect.Equal("s", unit, "đơn vị của histogram");
    });

Lab.Check("Đúng ba tag, không hơn",
    "user_id và path thô là hai tag làm số series bùng nổ. Chi tiết theo khách nằm ở ISlowLog và trace.",
    () => Expect.Sequence(["http.route", "outcome", "tenant"], Last(Done()).Tags.Keys.Order(), "các tag"));

Lab.Check("Đường dẫn lạ không tạo series mới",
    "RouteTemplate là null khi bot quét đường dẫn không tồn tại. Rơi về RawPath nghĩa là để người ngoài quyết định hóa đơn của bạn.",
    () =>
    {
        Expect.Equal("unmatched", Last(Done(route: null, path: "/wp-admin/x.php", status: 404)).Tags["http.route"], "http.route");
        Expect.Equal("/orders/{id}", Last(Done()).Tags["http.route"], "http.route của đường hợp lệ");
    });

Lab.Check("Kết quả gom thành ba nhóm",
    "Dùng thẳng status code thì mỗi mã là một giá trị. Ba nhóm là đủ để tính tỷ lệ lỗi.",
    () =>
    {
        foreach (var (status, outcome) in new[] { (200, "ok"), (302, "ok"), (400, "client_error"), (499, "client_error"), (500, "server_error"), (503, "server_error") })
            Expect.Equal(outcome, Last(Done(status: status)).Tags["outcome"], $"outcome của {status}");
    });

Lab.Check("Khách VIP có tên, còn lại là other",
    "Danh sách VIP cố định nên số giá trị của tag tenant có trần: số VIP cộng một.",
    () =>
    {
        Expect.Equal("acme", Last(Done(tenant: "acme")).Tags["tenant"], "tenant VIP");
        Expect.Equal("other", Last(Done(tenant: "shop-77")).Tags["tenant"], "tenant thường");
    });

Lab.Check("60.000 đơn đủ kiểu vẫn dưới trần series",
    "Tích của ba tag: 4 route × 3 kết quả × 3 tenant = 36 tổ hợp. Vượt con số này là có tag đang nhận giá trị từ bên ngoài.",
    () =>
    {
        points.Clear();
        string?[] routes = ["/orders", "/orders/{id}", "/orders/{id}/pay", null];
        int[] statuses = [200, 201, 204, 400, 404, 409, 429, 500, 502, 503];
        for (var i = 0; i < 60_000; i++)
            metrics.Record(Done(tenant: i % 50 == 0 ? "acme" : "shop-" + i % 5000, user: "u" + i, route: routes[i % 4], path: "/p/" + i, status: statuses[i % 7 + i % 4], ms: i % 900));
        Expect.Equal(60_000, points.Count, "số lần ghi");
        Expect.AtMost(36, points.Select(p => p.Key).Distinct().Count(), "số tổ hợp tag");
    });

Lab.Check("Danh sách VIP quá dài thì dừng lúc khởi động",
    "Trần không ai kiểm thì không phải trần. Ném ArgumentException trong constructor để lỗi lộ ra khi triển khai, trước khi hóa đơn tăng.",
    () =>
    {
        new OrderMetrics(Enumerable.Range(0, OrderMetrics.MaxVip).Select(i => "v" + i).ToList(), slow).Dispose();
        Expect.Throws<ArgumentException>(() => new OrderMetrics(Enumerable.Range(0, OrderMetrics.MaxVip + 1).Select(i => "v" + i).ToList(), slow), $"{OrderMetrics.MaxVip + 1} khách VIP");
    });

Lab.Check("Đơn chậm để lại đủ dấu vết",
    "Đây là phần trả lời “khách nào bị chậm”. Bản ghi cần tenant, user, đường dẫn thật và trace id lấy từ Activity.Current.",
    () =>
    {
        slow.Entries.Clear();
        metrics.Record(Done(ms: 1999));
        Expect.Equal(0, slow.Entries.Count, "số bản ghi khi đơn mất 1.999 ms");
        using var activity = new Activity("test").SetIdFormat(ActivityIdFormat.W3C).Start();
        metrics.Record(Done(user: "u9", ms: 2000));
        activity.Stop();
        Expect.Equal(new SlowOrder("shop-77", "u9", "/orders/98213", 2, activity.TraceId.ToString()), slow.Entries.SingleOrDefault(), "bản ghi đơn chậm");
        metrics.Record(Done(ms: 5000));
        Expect.True(slow.Entries.Count == 2 && slow.Entries[1].TraceId is null, "Không có trace nào đang mở thì TraceId là null, không được ném lỗi");
    });

Lab.Done();

sealed class ListSlowLog : ISlowLog
{
    public List<SlowOrder> Entries { get; } = new();
    public void Write(SlowOrder entry) => Entries.Add(entry);
}
`,
          solution: cs`using System.Diagnostics;
using System.Diagnostics.Metrics;

public sealed class OrderMetrics : IDisposable
{
    public const int MaxVip = 20;
    private const double SlowSeconds = 2;

    private readonly Meter _meter = new("Shop.Orders");
    private readonly Histogram<double> _duration;
    private readonly HashSet<string> _vip;
    private readonly ISlowLog _slowLog;

    public OrderMetrics(IReadOnlyCollection<string> vipTenants, ISlowLog slowLog)
    {
        _vip = new HashSet<string>(vipTenants, StringComparer.Ordinal);
        if (_vip.Count > MaxVip)
            throw new ArgumentException($"Có {_vip.Count} khách VIP, tối đa {MaxVip}. Mỗi khách nhân thêm số series của metric.", nameof(vipTenants));
        _slowLog = slowLog;
        _duration = _meter.CreateHistogram<double>("shop.order.duration", "s", "Thời gian xử lý đơn");
    }

    public void Record(OrderDone order)
    {
        var seconds = order.Elapsed.TotalSeconds;
        // Mọi giá trị tag dưới đây đều lấy từ một tập cố định, không lấy thẳng từ request
        _duration.Record(seconds,
            new("http.route", order.RouteTemplate ?? "unmatched"),
            new("outcome", order.StatusCode switch { >= 500 => "server_error", >= 400 => "client_error", _ => "ok" }),
            new("tenant", _vip.Contains(order.TenantId) ? order.TenantId : "other"));

        if (seconds >= SlowSeconds)
            _slowLog.Write(new SlowOrder(order.TenantId, order.UserId, order.RawPath, seconds, Activity.Current?.TraceId.ToString()));
    }

    public void Dispose() => _meter.Dispose();
}
`,
          hints: [],
          debrief: "Điểm cốt lõi là mọi giá trị tag đi ra từ một tập đóng do bạn quyết định. Khi review PR có metric mới, hãy chỉ vào từng tag và hỏi: ai quyết định giá trị này, code của mình hay người gọi. Trong app thật nên tạo `Meter` qua `IMeterFactory` để test từng phần tách biệt.",
        },
      ],
      recall: [
        {
          q: "Counter `login.attempts` có tag `result` (2 giá trị) và `country` (tối đa 200 giá trị). Một bạn muốn thêm `ip`. Bạn trả lời thế nào?",
          options: [
            { t: "Không thêm; ghi IP vào log bảo mật và đếm IP lạ ở đó", ok: true, why: "IP không có trần và do người ngoài quyết định. Kẻ tấn công đổi IP là tăng được số series của bạn." },
            { t: "Thêm được, vì counter không có bucket như histogram", why: "Counter rẻ hơn 17 lần, nhưng nhân với hàng triệu IP thì vẫn vỡ." },
            { t: "Thêm được nếu chỉ lưu metric trong 7 ngày", why: "Chi phí và tốc độ truy vấn phụ thuộc số series đang hoạt động, không chỉ thời gian lưu." },
            { t: "Thêm `ip` nhưng bỏ `country` để bù lại", why: "Bỏ tag 200 giá trị để thêm tag hàng triệu giá trị thì không bù được gì." },
          ],
        },
        {
          q: "Metric có tag `otel.metric.overflow=true` xuất hiện trên dashboard. Kết luận nào đúng?",
          options: [
            { t: "Tổng vẫn đúng, số liệu lọc theo tag thì không tin được", ok: true, why: "Khi vượt giới hạn, tổ hợp mới được dồn vào một điểm chung nên không mất phép đo, nhưng không biết nó thuộc tag nào." },
            { t: "Các phép đo sau khi vượt giới hạn đã bị bỏ mất", why: "Từ OpenTelemetry .NET 1.10, chúng được cộng vào điểm overflow chứ không bị bỏ." },
            { t: "Backend đang quá tải nên từ chối nhận dữ liệu", why: "Giới hạn này nằm trong SDK ở từng process, xảy ra trước khi gửi đi." },
            { t: "Giá trị đo vượt quá bucket lớn nhất của histogram", why: "Giá trị lớn rơi vào bucket cuối cùng (tới vô cùng). Overflow nói về số tổ hợp tag." },
          ],
        },
      ],
    },

    "l-green-dashboard": {
      can: "Đối chiếu số đo của server với số đo từ máy khách, tính ra tỷ lệ thành công người dùng thật sự nhận được, và chọn đúng chỗ sửa.",
      master: ["M1", "M3"],
      minutes: 50,
      sections: [
        {
          h: "Hai số đúng, một kết luận sai",
          p: [
            "Server đo từ lúc nhận request tới lúc trả response. Người dùng còn chịu DNS, mở kết nối, TLS, sóng 4G, các lần thử lại, và mọi request phải gọi trước khi màn hình hiện ra.",
            "Request không tới được server thì server không đếm. Vì vậy mạng càng tệ, dashboard càng đẹp: request hỏng biến mất khỏi cả tử số lẫn mẫu số.",
          ],
        },
        {
          h: "Trung bình giấu đi một nhóm khách",
          p: [
            "97% request mất 80 ms và 3% mất 4 giây thì trung bình là 0,97 × 80 + 0,03 × 4.000 ≈ 198 ms. Con số nghe ổn. Còn 3% kia thường không rải đều: đó là cùng một nhóm người, cùng nhà mạng, cùng dòng máy.",
            "Xem p95, p99 rồi **cắt theo nhóm**: vùng, loại mạng, phiên bản app. Percentile của toàn hệ thống vẫn giấu được một tỉnh.",
            "Màn hình gọi 7 API, mỗi API có 1% khả năng chậm, thì 1 − 0,99⁷ ≈ 6,8% lượt mở màn hình gặp ít nhất một lần chậm. p99 của từng API không phải p99 của người dùng.",
          ],
        },
        {
          h: "Lỗi được đếm là thành công",
          list: [
            "HTTP 200 kèm body `{\"success\": false}`. Server, load balancer và dashboard đều đếm là tốt.",
            "Client hết giờ ở giây thứ 10, server vẫn xử lý xong ở giây thứ 11 và ghi 200.",
            "App thử lại 3 lần. Server thấy 3 request, 1 lỗi 2 tốt; người dùng thấy một lần chờ dài.",
          ],
          p: ["Ba trường hợp này không thấy được từ log của server, dù bạn đọc kỹ tới đâu."],
        },
        {
          h: "Đo ở đâu",
          table: {
            head: ["Nơi đo", "Thấy gì", "Không thấy gì"],
            rows: [
              ["Trong service", "Thời gian xử lý, lỗi 5xx", "Mọi thứ trước và sau nó"],
              ["Load balancer, edge", "Request bị từ chối, hàng đợi trước service", "Request không tới nơi, thời gian dựng màn hình"],
              ["Synthetic (máy gọi định kỳ)", "Nền ổn định để so sánh, chạy cả lúc không có khách", "Mạng và máy thật của khách"],
              ["RUM (đo từ app, trình duyệt)", "Đúng những gì khách chịu", "Khách bỏ đi trước khi kịp gửi số đo; dữ liệu nhiễu"],
            ],
          },
          after: ["SLI chính nên đặt gần người dùng nhất mà bạn còn hành động được. Số đo ở service vẫn giữ, để khoanh vùng khi SLI chính xấu đi."],
        },
      ],
      fix: {
        title: "Đếm kết quả nghiệp vụ, không đếm mã HTTP",
        code: cs`// Trước: lỗi nghiệp vụ trả về 200, mọi tầng đo đều thấy "tốt"
return Results.Ok(new { success = false, error = "SLOT_TAKEN" });

// Sau: mã HTTP nói đúng sự thật, và kết quả nghiệp vụ là một tag có số giá trị cố định
_bookings.Add(1, new KeyValuePair<string, object?>("result", "slot_taken"));
return Results.Problem(statusCode: 409, title: "Chỗ này vừa có người đặt", type: "https://loi.example.vn/slot-taken");`,
        why: [
          "409 do khách bấm trùng không tính vào lỗi của SLO; 409 vì hệ thống giữ chỗ sai thì có. Phân biệt bằng `result`, và viết định nghĩa đó vào tài liệu SLO.",
          "Client cũ đang đọc `success` thì đổi theo kiểu thêm trước, bỏ sau: giữ body cũ, đổi mã HTTP ở phiên bản API mới.",
        ],
      },
      mistakes: [
        { wrong: "Trả lời CEO: “Số liệu của bọn em đúng, chắc do mạng của khách.”", right: "Nói rõ ba điều: trước giờ đo cái gì, bỏ sót cái gì, từ ngày nào sẽ đo thế nào. Con số cũ đúng với câu hỏi cũ." },
        { wrong: "Coi độ trễ trên app là việc của team mobile.", right: "Bảy API gọi nối tiếp là hệ quả của thiết kế API. Người thiết kế contract phải ngồi cùng." },
      ],
      followUp: "Là việc chung, và cần một người chịu trách nhiệm cho cả hành trình “mở màn hình chính”. Xem 7 lời gọi có phụ thuộc nhau không. Lời gọi độc lập thì cho app gọi song song, sửa trong một bản phát hành. Lời gọi phụ thuộc nhau thì gom vào một endpoint BFF (backend for frontend) để server gọi nội bộ, nơi mỗi vòng chỉ vài mili giây. Dữ liệu ít đổi thì trả kèm `ETag` hoặc cache trên máy để hiện ngay rồi làm mới sau. Đo lại bằng đúng chỉ số RUM đã phát hiện vấn đề, tách riêng nhóm mạng yếu. Đánh đổi của BFF: thêm một thành phần phải vận hành, và một API nội bộ chậm có thể kéo chậm cả màn hình, nên phần phụ phải có timeout riêng và được phép thiếu.",
      practice: [
        {
          type: "steps",
          title: "App tài xế “quay mãi” mà dashboard 99,96%",
          minutes: 30,
          brief: [
            "App giao hàng có 1 triệu lượt gọi API mỗi ngày từ điện thoại tài xế. Tài xế ở huyện báo bấm “Nhận đơn” thì quay mãi. Dashboard của server xanh.",
            "Bạn được mở tối đa 4 bằng chứng. Mở xong hãy trả lời các câu bên dưới.",
          ],
          budget: 4,
          evidence: [
            { id: "server", title: "Dashboard server, 24 giờ", body: "Request nhận được: 975.000\nPhản hồi 5xx: 400  (thành công 99,96%)\nTrung bình 95 ms | p95 210 ms | p99 380 ms\nCPU 35%, không pod nào khởi động lại" },
            { id: "rum", title: "RUM từ app: kết quả của từng lượt gọi, 24 giờ", key: true, body: "Lượt gọi app đã thực hiện: 1.000.000\n\nKết quả app nhận được:\n  Thành công                                      961.600\n  Không kết nối được, request chưa rời máy         25.000\n  Hết giờ 10 giây khi đang chờ response             5.500\n  HTTP 200 nhưng body {\"success\": false}            7.500\n  HTTP 5xx                                            400" },
            { id: "network", title: "RUM: số lượt hỏng theo loại mạng", key: true, body: "Loại mạng       Lượt gọi    Lượt hỏng\nWiFi            550.000      2.750\n4G nội thành    330.000      5.650\n4G huyện, xã    120.000     30.000" },
            { id: "waterfall", title: "RUM: một lần mở màn hình “Nhận đơn” trên 4G huyện", key: true, body: "RTT (một vòng đi về) đo được: 300 ms\n\nMở kết nối: DNS, TCP, TLS 1.3      3 vòng    900 ms\nGET /me                     chờ 300 + server 60\nGET /me/shift               chờ 300 + server 60\nGET /config                 chờ 300 + server 60\nGET /orders/nearby          chờ 300 + server 60\nGET /orders/123             chờ 300 + server 60\nGET /orders/123/route       chờ 300 + server 60\n\nSáu request gọi nối tiếp, dùng lại một kết nối. Màn hình chỉ hiện khi đủ cả sáu." },
            { id: "synthetic", title: "Synthetic: gọi thử mỗi phút", body: "Vị trí đặt máy: trung tâm dữ liệu tại TP.HCM, cáp quang\nThành công 100% trong 24 giờ\nTrung bình 110 ms" },
            { id: "gc", title: "Runtime của service đơn hàng", body: "dotnet.gc.pause.time: 0,4% thời gian\ndotnet.thread_pool.queue.length: gần 0\nWorking set ổn định 420 MB" },
            { id: "store", title: "30 đánh giá 1 sao mới nhất", body: "17 đánh giá: “quay mãi”, “không nhận được đơn”\n8 đánh giá: phàn nàn mức chiết khấu\n5 đánh giá: đòi thêm tính năng\nKhông có thông tin loại mạng hay phiên bản app" },
          ],
          steps: [
            {
              kind: "number",
              q: "Tỷ lệ thành công mà tài xế thật sự nhận được là bao nhiêu?",
              unit: "%",
              answer: 96.16,
              tolerance: 0.03,
              why: "961.600 / 1.000.000 = 96,16%. Mẫu số là số lượt app đã gọi, không phải số request server nhận được. Tỷ lệ hỏng thật là 3,84%, gấp gần 100 lần con số 0,04% trên dashboard.",
              traps: [
                { value: 99.96, tolerance: 0.02, why: "Đó là góc nhìn của server: 25.000 lượt không tới nơi đã biến mất khỏi mẫu số, còn 7.500 lượt lỗi nghiệp vụ được đếm là tốt." },
                { value: 96.95, tolerance: 0.05, why: "Bạn chưa trừ 7.500 lượt trả 200 kèm `success: false`. Tài xế vẫn không nhận được đơn." },
                { value: 98.63, tolerance: 0.05, why: "Mẫu số đang là 975.000 request tới server. Lượt gọi chưa rời máy cũng là một lần thất bại của tài xế." },
              ],
            },
            {
              kind: "number",
              q: "Bao nhiêu phần trăm số lượt hỏng nằm ở 4G huyện, xã?",
              unit: "%",
              answer: 78.1,
              tolerance: 0.5,
              why: "Tổng lượt hỏng là 2.750 + 5.650 + 30.000 = 38.400. 30.000 / 38.400 ≈ 78,1%, trong khi nhóm này chỉ chiếm 12% số lượt gọi.",
              traps: [
                { value: 25, tolerance: 0.5, why: "25% là tỷ lệ hỏng bên trong nhóm này (30.000 / 120.000). Câu hỏi là nhóm này chiếm bao nhiêu phần trong tổng số lượt hỏng." },
                { value: 12, tolerance: 0.5, why: "12% là phần của nhóm trong tổng số lượt gọi, không phải trong số lượt hỏng." },
              ],
            },
            {
              kind: "number",
              q: "Gom sáu request thành một endpoint BFF. Server gọi nội bộ và trả lời trong 90 ms, chi phí mở kết nối giữ nguyên. Màn hình trên 4G huyện hiện nhanh hơn bao nhiêu mili giây?",
              unit: "ms",
              answer: 1770,
              tolerance: 10,
              why: "Hiện tại: 900 + 6 × (300 + 60) = 3.060 ms. Sau khi gom: 900 + 300 + 90 = 1.290 ms. Tiết kiệm 1.770 ms, gần như toàn bộ là 5 vòng mạng không phải đi nữa.",
              traps: [
                { value: 270, tolerance: 5, why: "Bạn chỉ tính phần server (360 − 90). Phần lớn thời gian là 5 vòng mạng, mỗi vòng 300 ms." },
                { value: 1290, tolerance: 10, why: "Đó là thời gian còn lại sau khi gom. Câu hỏi là nhanh hơn bao nhiêu." },
                { value: 2670, tolerance: 10, why: "Sau khi gom vẫn phải mở kết nối, mất 900 ms." },
              ],
            },
            {
              kind: "one",
              q: "Backend đề xuất dành hai sprint tối ưu SQL để thời gian xử lý giảm từ 60 xuống 30 ms. Với màn hình này, bạn quyết định sao?",
              options: [
                { t: "Từ chối: chỉ giảm 180 ms trên 3.060 ms, gom request được nhiều gấp mười", ok: true, why: "6 × 30 = 180 ms, khoảng 6% thời gian chờ. Cùng công sức đó, BFF giảm 1.770 ms." },
                { t: "Đồng ý: server nhanh gấp đôi thì màn hình cũng nhanh gần gấp đôi", why: "Server chỉ chiếm 360 trong 3.060 ms, chưa tới 12%. Phần còn lại không đổi." },
                { t: "Đồng ý, nhưng làm song song với việc nâng CPU cho server", why: "CPU đang 35%. Không có bằng chứng nào nói server thiếu tài nguyên." },
                { t: "Hoãn: chờ có đủ ba tháng số liệu RUM rồi mới quyết định", why: "Đã có đủ số để tính. Chờ ba tháng là ba tháng tài xế ở huyện không nhận được đơn." },
              ],
            },
            {
              kind: "one",
              q: "Synthetic báo 100% thành công. Đọc nó thế nào cho đúng?",
              options: [
                { t: "Dịch vụ chạy được từ mạng tốt, chưa nói gì về mạng yếu", ok: true, why: "Máy gọi đặt trong trung tâm dữ liệu. Nó loại trừ khả năng dịch vụ sập, và chỉ vậy." },
                { t: "Synthetic hỏng, vì nó trái ngược với số liệu RUM", why: "Hai số không mâu thuẫn. Chúng đo hai nhóm khác nhau." },
                { t: "RUM bị nhiễu, vì synthetic là phép đo có kiểm soát", why: "Có kiểm soát nghĩa là ổn định, không có nghĩa là đại diện cho tài xế ở huyện." },
                { t: "Lỗi nằm ở app, vì server và synthetic đều tốt", why: "78% lượt hỏng tập trung ở một loại mạng, trong khi mọi nhóm dùng cùng một app." },
              ],
            },
            {
              kind: "one",
              q: "Bạn viết lại SLI chính cho hành trình “Nhận đơn”. Chọn định nghĩa nào?",
              options: [
                { t: "Số lượt mở màn hình có dữ liệu trong 3 giây, chia số lượt mở, đo tại app và tách theo loại mạng", ok: true, why: "Đo đúng điều tài xế cần, có ngưỡng thời gian, mẫu số gồm cả lượt không tới được server." },
                { t: "Số request trả 2xx dưới 300 ms, chia tổng số request, đo tại load balancer của từng API", why: "Tốt để khoanh vùng, nhưng vẫn bỏ sót lượt không tới nơi, 200 kèm lỗi, và chuỗi 6 request nối tiếp." },
                { t: "Trung bình thời gian mở màn hình của toàn bộ tài xế, mục tiêu dưới 1 giây, đo tại app", why: "Đo đúng chỗ nhưng dùng trung bình: 88% lượt gọi từ mạng tốt sẽ che đi 12% còn lại." },
                { t: "Điểm đánh giá trung bình trên cửa hàng ứng dụng, lấy mỗi tuần một lần", why: "Đến quá muộn, lẫn chuyện chiết khấu và tính năng, không hành động được." },
              ],
            },
          ],
          debrief: "Nếu bạn mở dashboard server, GC hay synthetic trước, đó là thói quen nhìn vào thứ mình sở hữu. Khi khách kêu mà số liệu của mình đẹp, bằng chứng đầu tiên cần mở là số đo từ phía khách. Lưu ý thêm: RUM cũng thiếu, vì máy mất mạng hẳn không gửi được số đo. Hãy để app lưu tạm rồi gửi bù khi có sóng.",
        },
      ],
      recall: [
        {
          q: "Sau khi app thêm cơ chế tự thử lại 3 lần, tỷ lệ lỗi đo ở server tăng từ 0,5% lên 1,2%, còn khách ít kêu hơn. Giải thích hợp lý nhất?",
          options: [
            { t: "Một lượt sinh nhiều request, server đếm cả lần thử hỏng", ok: true, why: "SLI theo request và SLI theo lượt thao tác của khách là hai số khác nhau. Khách chỉ quan tâm lần cuối có được không." },
            { t: "Cơ chế thử lại làm server quá tải nên lỗi nhiều hơn", why: "Có thể xảy ra, nhưng khi đó khách phải kêu nhiều hơn chứ không ít đi." },
            { t: "Số đo của server sai và cần bỏ", why: "Server đếm đúng số request nó nhận. Chỉ là nó trả lời một câu hỏi khác." },
            { t: "Khách đã bỏ app nên không còn ai kêu", why: "Khách bỏ đi thì lượng request giảm. Dữ kiện đề bài không có dấu hiệu đó." },
          ],
        },
        {
          q: "p99 toàn hệ thống là 400 ms và ổn định ba tháng. Điều nào vẫn có thể đang xảy ra?",
          options: [
            { t: "Một nhóm 0,5% khách đang chờ 8 giây ở mọi request", ok: true, why: "Nhóm 0,5% nằm trọn trong 1% mà p99 bỏ qua. Phải cắt theo nhóm mới thấy." },
            { t: "Một nửa số request chậm hơn 1 giây", why: "Khi đó p50 đã trên 1 giây, p99 không thể là 400 ms." },
            { t: "5% request chậm hơn 1 giây", why: "p99 là 400 ms nghĩa là chỉ còn 1% request vượt 400 ms." },
            { t: "Không điều gì cả, vì p99 đã bao phủ gần hết mọi người", why: "1% của một triệu lượt là 10.000 lượt, và thường là cùng một nhóm người." },
          ],
        },
      ],
    },

    "l-alert-fatigue": {
      can: "Tính error budget và burn rate, viết luật cảnh báo nhiều cửa sổ, và quyết định alert nào được phép đánh thức người.",
      master: ["M4", "M3"],
      minutes: 70,
      sections: [
        {
          h: "Điều kiện để được gọi người dậy",
          p: [
            "Một alert chỉ được page khi cả ba điều sau đúng: người dùng đang chịu ảnh hưởng hoặc sắp chịu trong vài giờ; người nhận làm được gì đó ngay; và chờ tới sáng thì thiệt hại tăng. Thiếu một điều thì chuyển thành ticket hoặc biểu đồ.",
            "CPU 85% không qua được điều kiện đầu. Có exception trong log cũng vậy. 300 alert mỗi tuần dạy cho người trực một thói quen: bấm tắt mà không đọc. Lỗi thanh toán 50 phút bị bỏ lỡ là hệ quả của 299 alert còn lại.",
          ],
        },
        {
          h: "Vì sao dùng burn rate thay cho “lỗi > 1%”",
          p: [
            "Ngưỡng cố định không biết lỗi kéo dài bao lâu. Burn rate nối tỷ lệ lỗi với cam kết: tiêu 2% budget tháng trong một giờ là chuyện khẩn, tiêu 10% trong ba ngày là chuyện của giờ hành chính.",
            "Phần budget đã tiêu = burn rate × độ dài cửa sổ / kỳ SLO. Với kỳ 30 ngày (720 giờ), burn rate 14,4 trong 1 giờ tiêu 14,4 / 720 = 2%.",
          ],
          table: {
            head: ["Mức", "Cửa sổ dài", "Cửa sổ ngắn", "Burn rate", "Budget đã tiêu"],
            rows: [
              ["Page", "1 giờ", "5 phút", "14,4", "2%"],
              ["Page", "6 giờ", "30 phút", "6", "5%"],
              ["Ticket", "3 ngày", "6 giờ", "1", "10%"],
            ],
          },
          after: ["Đây là bộ số khởi điểm trong SRE Workbook của Google. Ngưỡng tỷ lệ lỗi = burn rate × (1 − SLO), nên SLO khác 99,9% thì phải tính lại, đừng chép nguyên con số."],
        },
        {
          h: "Hai cửa sổ, mỗi cái một việc",
          p: [
            "Cửa sổ dài chống báo giả: một đợt lỗi 30 giây không đủ kéo trung bình một giờ qua ngưỡng. Cửa sổ ngắn làm alert **tắt sớm**: lỗi hết thì sau khoảng 5 phút alert hết, trong khi trung bình một giờ còn cao rất lâu.",
            "Vì vậy hai điều kiện nối bằng `and`. Nối bằng `or` thì cửa sổ 5 phút tự nó page, và bạn quay lại đúng chỗ cũ.",
          ],
        },
        {
          h: "Lưu lượng thấp làm hỏng phép tính",
          p: [
            "Ban đêm có 10 request mỗi giờ thì một lỗi là 10%. Với SLO 99,9% đó là burn rate 100. Các cách xử lý: gửi thêm request thử định kỳ, gộp vài service nhỏ có chung kiểu hỏng, kéo dài cửa sổ, hoặc đòi thêm số lỗi tối thiểu. Hạ SLO cũng là một cách, nhưng đó là quyết định của sản phẩm.",
          ],
        },
        {
          h: "Alert nguyên nhân vẫn có chỗ",
          p: [
            "SLO phát hiện muộn với thứ cạn dần: đĩa, bộ nhớ, chứng chỉ sắp hết hạn. Giữ alert cho chúng, nhưng dựa trên **thời gian còn lại** (“đầy trong 4 giờ nữa”) thay cho mức hiện tại (“đã dùng 80%”), và chỉ page khi còn dưới một ca trực.",
            "Quản lý số alert như quản lý code: đo số page mỗi ca và tỷ lệ page có hành động, xem lại hằng tháng, mỗi alert có chủ và runbook. Google khuyên trung bình tối đa hai sự cố mỗi ca trực. Vượt thì việc của lead là lấy người ra khỏi feature để sửa gốc.",
          ],
        },
      ],
      fix: {
        title: "Từ ngưỡng cố định sang burn rate",
        lang: "yaml",
        code: `# Trước: page mỗi khi có vài lỗi, không biết nặng nhẹ
- alert: CheckoutErrors
  expr: rate(checkout_errors_total[1m]) > 0
  labels: { severity: page }

# Sau: SLO 99,9% nên tỷ lệ lỗi cho phép là 0.001
- alert: CheckoutBudgetBurnFast
  expr: |
    checkout:error_ratio:rate1h > (14.4 * 0.001)
    and
    checkout:error_ratio:rate5m > (14.4 * 0.001)
  labels: { severity: page, team: payments }
  annotations:
    summary: "Đang tiêu 2% error budget tháng mỗi giờ"
    runbook_url: https://runbook.example.vn/checkout-burn`,
        why: [
          "`checkout:error_ratio:rate1h` là recording rule tính sẵn tỷ lệ lỗi, để alert và dashboard dùng cùng một con số.",
          "Runbook tốt mở đầu bằng cách giảm thiệt hại (rollback, tắt flag), rồi mới tới cách tìm nguyên nhân.",
        ],
      },
      mistakes: [
        { wrong: "Sau mỗi postmortem thêm một alert, không bao giờ xóa cái nào.", right: "Thêm một thì xem lại một. Alert không dẫn tới hành động trong 3 tháng thì hạ xuống ticket hoặc xóa." },
        { wrong: "Đặt SLO 99,99% cho đẹp trong khi ba dịch vụ phụ thuộc chỉ cam kết 99,9%.", right: "Đặt theo mức người dùng thật sự thấy khác, và theo thứ bạn điều khiển được. SLO không ai giữ được thì alert kêu suốt." },
      ],
      followUp: "Rút kinh nghiệm theo loại sự cố, không theo alert đã xóa. Bộ nhớ là thứ cạn dần: SLO chỉ thấy khi nó đã cạn. Thêm một alert dự báo: với đà tăng 6 giờ qua, bộ nhớ chạm giới hạn trong bao lâu, dưới 4 giờ thì page, dưới 3 ngày thì ticket. Alert này qua được ba điều kiện: khách sắp chịu, khởi động lại cuốn chiếu là hành động được ngay, chờ tới sáng thì chết. CPU 80% thì không. Song song, làm cho hỏng nhẹ hơn: đặt giới hạn bộ nhớ và nhiều bản chạy để một pod chết không thành sự cố. Ghi tiêu chí đó vào quy định đặt alert, để lần sau người ta hỏi “có qua ba điều kiện không” thay vì “có nên thêm lại alert CPU không”.",
      sources: [
        { t: "Google SRE Workbook: Alerting on SLOs", u: "https://sre.google/workbook/alerting-on-slos/" },
      ],
      practice: [
        {
          type: "steps",
          title: "Dọn 286 alert mỗi tuần của app đặt lịch khám",
          minutes: 25,
          brief: [
            "App đặt lịch khám có SLO: **99,5%** lượt đặt lịch thành công trong **30 ngày**, trung bình 6 triệu request mỗi 30 ngày. Dùng bộ số page/ticket trong bài giảng.",
            "Bảng dưới là thống kê 4 tuần của các alert đang page người trực.",
          ],
          code: {
            lang: "text",
            text: `Mã  Điều kiện                                    Số lần  Có hành động  Khách bị ảnh hưởng
A1  CPU > 80% trong 5 phút                           412             3                   0
A2  Có exception trong log                           386             9                   1
A3  Hàng đợi email > 100 message                     205            11                   1
A4  Đĩa database còn dưới 10%                          4             4                   1
A5  Chứng chỉ TLS còn 14 ngày                          2             2                   0
A6  Một pod khởi động lại                            131             6                   0
A7  Đặt lịch thử (mỗi phút) hỏng 3 lần liên tiếp       3             3                   3

Ghi chú A3: email nhắc lịch gửi trước giờ khám 24 tiếng, trễ một giờ không ai thấy.
Ghi chú A4: cả bốn lần, đĩa chỉ còn 3 tới 5 giờ là đầy; đầy thì database ngừng ghi.`,
          },
          steps: [
            {
              kind: "number",
              q: "Bao nhiêu phần trăm số alert trong 4 tuần dẫn tới một hành động?",
              unit: "%",
              answer: 3.32,
              tolerance: 0.1,
              why: "Có hành động: 3 + 9 + 11 + 4 + 2 + 6 + 3 = 38. Tổng: 412 + 386 + 205 + 4 + 2 + 131 + 3 = 1.143. 38 / 1.143 ≈ 3,3%. Cứ 30 lần kêu thì 29 lần vô ích.",
              traps: [
                { value: 0.52, tolerance: 0.05, why: "Đó là tỷ lệ alert trùng với lúc khách bị ảnh hưởng (6 / 1.143). Câu hỏi là tỷ lệ có hành động." },
              ],
            },
            {
              kind: "many",
              q: "Alert nào được giữ quyền đánh thức người lúc 3 giờ sáng?",
              options: [
                { t: "A4: đĩa database còn dưới 10%", ok: true, why: "Chờ tới sáng là database ngừng ghi. Người trực làm được ngay: mở rộng đĩa. Nên viết lại thành “đầy trong dưới 6 giờ nữa”." },
                { t: "A7: đặt lịch thử hỏng 3 lần liên tiếp", ok: true, why: "Ba lần kêu, ba lần khách bị ảnh hưởng thật. Nó cũng bù cho ban đêm ít khách." },
                { t: "A2: có exception trong log", why: "386 lần kêu, 1 lần trùng sự cố. Exception mà khách phải chịu đã nằm trong tỷ lệ lỗi của SLO." },
                { t: "A3: hàng đợi email trên 100 message", why: "Email trễ một giờ không ai thấy. Chuyển thành ticket, đo theo tuổi của message cũ nhất." },
                { t: "A5: chứng chỉ TLS còn 14 ngày", why: "Rất đáng làm, nhưng trong giờ hành chính. Đó là ticket. Còn 2 ngày mà chưa ai làm thì hãy page." },
                { t: "A6: một pod khởi động lại", why: "Kubernetes sinh ra để tự làm việc này. Đưa lên dashboard, tạo ticket nếu lặp lại nhiều." },
              ],
            },
            {
              kind: "number",
              q: "Sau một bản phát hành, 3,6% lượt đặt lịch lỗi liên tục. Burn rate là bao nhiêu?",
              unit: "lần",
              answer: 7.2,
              tolerance: 0.05,
              why: "SLO 99,5% cho phép 0,5% lỗi. 3,6 / 0,5 = 7,2: budget bị tiêu nhanh gấp 7,2 lần mức cho phép.",
              traps: [
                { value: 36, tolerance: 0.5, why: "Bạn đang chia cho 0,1%, tức SLO 99,9% trong bài giảng. SLO ở đây là 99,5%." },
                { value: 3.6, tolerance: 0.05, why: "Đó là tỷ lệ lỗi. Burn rate là tỷ lệ lỗi chia cho tỷ lệ lỗi cho phép." },
              ],
            },
            {
              kind: "number",
              q: "Với tốc độ đó, budget của cả 30 ngày hết sau bao nhiêu giờ (giả sử đầu kỳ còn nguyên)?",
              unit: "giờ",
              answer: 100,
              tolerance: 1,
              why: "30 ngày là 720 giờ. 720 / 7,2 = 100 giờ, tức hơn 4 ngày.",
              traps: [
                { value: 4.17, tolerance: 0.1, why: "Đúng số ngày rồi, đổi ra giờ." },
                { value: 3.6, tolerance: 0.1, why: "216 phút (3,6 giờ) là thời gian cạn budget khi 100% request lỗi. Ở đây chỉ 3,6% lỗi." },
              ],
            },
            {
              kind: "one",
              q: "Lỗi 3,6% bắt đầu lúc 9:00, trước đó không có lỗi. Luật nào page đầu tiên, và khoảng mấy giờ?",
              options: [
                { t: "Luật 6 giờ / 30 phút, khoảng 14:00", ok: true, why: "Ngưỡng là 6 × 0,5% = 3%. Trung bình 6 giờ chạm 3% sau 3 / 3,6 × 6 = 5 giờ. Lúc đó đã tiêu 7,2 × 5 / 720 = 5% budget, đúng như thiết kế." },
                { t: "Luật 1 giờ / 5 phút, khoảng 9:05", why: "Ngưỡng của luật này là 14,4 × 0,5% = 7,2%. Lỗi 3,6% không bao giờ chạm tới, dù kéo dài bao lâu." },
                { t: "Luật 6 giờ / 30 phút, khoảng 9:30", why: "Cửa sổ ngắn qua ngưỡng từ sớm, nhưng hai điều kiện nối bằng `and`. Trung bình 6 giờ lúc 9:30 mới là 0,3%." },
                { t: "Luật 3 ngày / 6 giờ, khoảng 15:00", why: "Luật này chỉ tạo ticket. Nó cũng chạm ngưỡng 0,5% của cửa sổ 3 ngày sau 10 giờ, muộn hơn luật 6 giờ." },
              ],
            },
            {
              kind: "one",
              q: "PO nói: 5 giờ mới biết là quá chậm với lỗi do phát hành. Cách nào rút ngắn mà không làm alert ban đêm ồn trở lại?",
              options: [
                { t: "So canary với bản cũ lúc phát hành, lỗi vượt thì tự rollback", ok: true, why: "Lúc phát hành là lúc biết trước có rủi ro, nên dùng một kiểm tra nhạy hơn, chỉ chạy trong khoảng đó và tự hành động." },
                { t: "Hạ ngưỡng burn rate của luật 1 giờ từ 14,4 xuống 3", why: "Bắt được lỗi này sau vài chục phút, nhưng mọi đợt lỗi nhỏ ban đêm cũng page. Đó là đường quay lại 286 alert." },
                { t: "Bỏ cửa sổ dài, chỉ giữ cửa sổ 5 phút", why: "Cửa sổ dài là thứ lọc báo giả. Bỏ nó thì một đợt lỗi 30 giây cũng gọi người dậy." },
                { t: "Nâng SLO lên 99,9% để mọi ngưỡng thấp đi 5 lần", why: "SLO là cam kết với người dùng, không phải núm chỉnh độ nhạy của alert." },
              ],
            },
            {
              kind: "number",
              q: "Từ 1 tới 5 giờ sáng chỉ có khoảng 40 lượt đặt mỗi giờ. Trong một giờ, bao nhiêu lượt lỗi là đủ vượt ngưỡng 14,4 của cửa sổ 1 giờ?",
              unit: "lượt",
              answer: 3,
              tolerance: 0.1,
              why: "Ngưỡng 7,2% của 40 lượt là 2,88, nên 3 lượt lỗi là vượt. Ba khách nhập sai kiểu gì đó cũng gọi được người dậy. Thêm điều kiện số lỗi tối thiểu cho cửa sổ này, và để A7 canh ban đêm.",
              traps: [
                { value: 2, tolerance: 0.1, why: "2 / 40 = 5%, chưa tới 7,2%." },
                { value: 1, tolerance: 0.1, why: "1 / 40 = 2,5%, burn rate 5. Chưa chạm 14,4." },
                { value: 2.88, tolerance: 0.05, why: "Phép tính đúng, nhưng số lượt là số nguyên: phải tới lượt lỗi thứ mấy thì vượt?" },
              ],
            },
          ],
          debrief: "Từ 286 alert mỗi tuần xuống còn hai alert nguyên nhân cộng ba luật SLO. Rủi ro bỏ sót không tăng, vì năm alert bị hạ cấp cộng lại chỉ trùng sự cố 2 lần trong 1.136 lần kêu. Trước khi hạ, hãy kiểm lại đúng hai lần đó: luật SLO có bắt được không, nếu không thì hành trình nào đang thiếu SLI.",
        },
        {
          type: "text",
          title: "Viết luật cảnh báo cho SLO 99,5%",
          minutes: 20,
          lang: "yaml",
          brief: [
            "Viết file luật Prometheus cho app đặt lịch khám, SLO **99,5%** trong 30 ngày. Recording rule đã có sẵn, đặt tên `booking:error_ratio:rate5m`, `rate30m`, `rate1h`, `rate6h`, `rate3d` (giá trị từ 0 tới 1).",
            "- Ba alert theo bảng burn rate trong bài giảng, mỗi mức một alert riêng: page nhanh, page chậm, ticket.",
            "- Nhãn `severity` là `page` hoặc `ticket`. Mỗi alert có `runbook_url`.",
            "- Bỏ alert một cửa sổ đang có.",
          ],
          starter: `groups:
  - name: booking-slo
    rules:
      - alert: BookingErrors
        expr: booking:error_ratio:rate5m > 0.005
        labels:
          severity: page
`,
          rules: [
            { name: "Page nhanh: 1 giờ và 5 phút, burn rate 14,4", why: "Ngưỡng = 14,4 × tỷ lệ lỗi cho phép. SLO 99,5% cho phép 0,005, không phải 0,001 như ví dụ trong bài giảng.", test: (s) => wantAlert(s, "page", "1h", "5m", 0.072) },
            { name: "Page chậm: 6 giờ và 30 phút, burn rate 6", why: "Mức này bắt lỗi vừa phải nhưng kéo dài, thứ mà luật nhanh không bao giờ thấy.", test: (s) => wantAlert(s, "page", "6h", "30m", 0.03) },
            { name: "Ticket: 3 ngày và 6 giờ, burn rate 1", why: "Burn rate 1 nghĩa là đúng tốc độ sẽ hết budget cuối kỳ. Việc của giờ hành chính, không gọi ai dậy.", test: (s) => wantAlert(s, "ticket", "3d", "6h", 0.005) },
            { name: "Không alert nào page chỉ dựa trên một cửa sổ", why: "Một cửa sổ ngắn thì ồn, một cửa sổ dài thì kêu mãi sau khi đã sửa xong.", test: (s) => { const bad = alertsOf(s).find((a) => a.severity === "page" && (Object.keys(a.windows).length < 2 || !a.joined)); return bad ? `${bad.name} vẫn page mà chưa có hai cửa sổ nối bằng and` : alertsOf(s).length > 0 || "chưa có alert nào"; } },
            { name: "Alert nào cũng có runbook", why: "Người bị gọi dậy lúc 3 giờ cần biết bước đầu tiên, không cần biết công thức.", test: (s) => { const bad = alertsOf(s).find((a) => !a.runbook); return bad ? `${bad.name} thiếu runbook_url dạng https://…` : alertsOf(s).length > 0 || "chưa có alert nào"; } },
          ],
          solution: `groups:
  - name: booking-slo
    rules:
      # SLO 99,5% nên tỷ lệ lỗi cho phép là 0.005
      - alert: BookingBudgetBurnFast
        expr: |
          booking:error_ratio:rate1h > (14.4 * 0.005)
          and
          booking:error_ratio:rate5m > (14.4 * 0.005)
        labels:
          severity: page
        annotations:
          summary: "Đã tiêu 2% error budget tháng trong 1 giờ"
          runbook_url: https://runbook.example.vn/booking-burn

      - alert: BookingBudgetBurnSlow
        expr: |
          booking:error_ratio:rate6h > (6 * 0.005)
          and
          booking:error_ratio:rate30m > (6 * 0.005)
        labels:
          severity: page
        annotations:
          summary: "Đã tiêu 5% error budget tháng trong 6 giờ"
          runbook_url: https://runbook.example.vn/booking-burn

      - alert: BookingBudgetBurnTicket
        expr: |
          booking:error_ratio:rate3d > (1 * 0.005)
          and
          booking:error_ratio:rate6h > (1 * 0.005)
        labels:
          severity: ticket
        annotations:
          summary: "Đang đi đúng tốc độ hết budget cuối kỳ"
          runbook_url: https://runbook.example.vn/booking-budget-review
`,
          hints: [],
          debrief: "Ba luật này thay cho mọi alert kiểu “lỗi > x%” của hành trình đặt lịch. Trước khi bật, chạy thử trên dữ liệu 3 tháng cũ: đếm xem nó kêu mấy lần và có bắt được sự cố đã biết không. Luật chưa thử lại với quá khứ thì chưa nên page ai.",
        },
      ],
      recall: [
        {
          q: "SLO 99,9% trong 30 ngày. Hệ thống sập hoàn toàn 20 phút. Còn lại bao nhiêu error budget, nếu lưu lượng đều?",
          options: [
            { t: "Khoảng 54%", ok: true, why: "Budget là 43.200 phút × 0,1% = 43,2 phút. Đã tiêu 20 phút, tức 46%." },
            { t: "Khoảng 98%", why: "Đó là khi SLO rất lỏng. Với 99,9%, cả tháng chỉ được hỏng 43,2 phút." },
            { t: "0%, vì đã sập hoàn toàn", why: "Sập hoàn toàn làm budget cháy nhanh nhất, nhưng 20 phút chưa hết 43,2 phút." },
            { t: "Khoảng 80%", why: "Con số này đúng khi budget là 100 phút. Tính lại: 30 ngày có 43.200 phút." },
          ],
        },
        {
          q: "Alert burn rate vẫn kêu 40 phút sau khi đã rollback xong và lỗi về 0. Thiếu gì?",
          options: [
            { t: "Cửa sổ ngắn nối bằng `and`", ok: true, why: "Trung bình một giờ còn cao dù lỗi đã hết. Cửa sổ 5 phút về 0 rất nhanh và làm alert tắt." },
            { t: "Một ngưỡng burn rate cao hơn", why: "Ngưỡng cao hơn làm alert tắt sớm hơn chút, đổi lại phát hiện muộn hơn lúc có lỗi thật." },
            { t: "Mệnh đề `for: 40m`", why: "`for` làm alert kêu muộn đi. Nó không giúp alert tắt sớm." },
            { t: "Cửa sổ dài hơn, ví dụ 6 giờ", why: "Cửa sổ càng dài thì càng lâu mới tắt." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-lead-observability",
    title: "Đêm mở bán vé",
    goal: "Thiết kế SLO cho hệ thống bán vé, tìm nguyên nhân một sự cố chỉ bằng telemetry với số lần tra cứu giới hạn, rồi viết báo cáo mà ban điều hành và đội kỹ thuật cùng dùng được.",
    master: ["M1", "M3", "M4", "M5"],
    minutes: 130,
    brief: [
      "Bạn vừa nhận vai trò lead của hệ thống bán vé sự kiện. Phần một: đặt SLO và cảnh báo. Phần hai: 20:06 tối mở bán, cảnh báo kêu, bạn điều tra. Phần ba: viết báo cáo.",
      "Phần hai và ba dùng cùng một bộ số liệu. Ghi lại các con số khi điều tra, bạn sẽ cần chúng lúc viết.",
    ],
    parts: [
      {
        type: "steps",
        title: "Đặt SLO cho hành trình mua vé",
        minutes: 30,
        brief: [
          "Hành trình “Thanh toán vé” đi qua ba thứ, gọi nối tiếp, hỏng cái nào là hỏng cả lượt: service đặt vé của bạn (đo được 99,95%), database (99,9%), cổng thanh toán của đối tác (cam kết 99,9%).",
          "Mỗi tháng 30 ngày có 30 triệu lượt thanh toán. Lưu lượng dồn vào các đêm mở bán.",
        ],
        steps: [
          {
            kind: "number",
            q: "Nếu ba thành phần hỏng độc lập với nhau, tỷ lệ thành công cao nhất bạn có thể kỳ vọng cho cả hành trình là bao nhiêu?",
            unit: "%",
            answer: 99.75,
            tolerance: 0.006,
            why: "0,9995 × 0,999 × 0,999 = 0,9975. Nối tiếp thì các phần hỏng cộng dồn: 0,05 + 0,1 + 0,1 ≈ 0,25%.",
            traps: [
              { value: 99.9, tolerance: 0.006, why: "Bạn lấy thành phần yếu nhất. Khi gọi nối tiếp, các phần hỏng cộng dồn chứ không che nhau." },
              { value: 99.92, tolerance: 0.01, why: "Đó là trung bình cộng. Gọi nối tiếp thì phải nhân." },
              { value: 99.95, tolerance: 0.006, why: "Đó mới là phần service của bạn, chưa tính database và cổng thanh toán." },
            ],
          },
          {
            kind: "one",
            q: "Giám đốc sản phẩm muốn công bố SLO 99,9% cho hành trình thanh toán. Bạn trả lời thế nào?",
            options: [
              { t: "Đưa giá của 99,9%: thêm hàng chờ và cổng dự phòng, kèm chi phí và thời gian", ok: true, why: "Con số thành một quyết định có giá. Khi cổng lỗi mà vé vẫn được giữ và thu tiền sau, cổng không còn nằm trong chuỗi nối tiếp." },
              { t: "Đồng ý 99,9%, rồi đặt mục tiêu nội bộ cho team để cố đạt trong quý tới", why: "Kiến trúc hiện tại có trần 99,75%. Cố gắng không đổi được phép nhân, và cảnh báo sẽ kêu cả tháng." },
              { t: "Đồng ý 99,9% nhưng loại lỗi của cổng thanh toán ra khỏi phép tính", why: "Người mua không mua được vé thì không quan tâm lỗi của ai. Tách riêng lỗi đối tác để đòi bồi thường, nhưng SLI của hành trình vẫn phải đếm nó." },
              { t: "Từ chối, vì 99,75% là giới hạn vật lý của hệ thống và không thay đổi được", why: "Đó là giới hạn của cách ghép hiện tại, không phải của hệ thống. Bạn chưa đưa ra lựa chọn nào cho người ra quyết định." },
            ],
          },
          {
            kind: "one",
            q: "Chọn SLI cho hành trình này.",
            options: [
              { t: "Lượt bấm “Thanh toán” có kết quả rõ ràng trong 5 giây, chia mọi lượt bấm, đo từ app và web", ok: true, why: "Gồm cả lượt không tới được server và lượt chậm. “Thẻ bị từ chối” là kết quả rõ ràng, không tính là lỗi hệ thống." },
              { t: "Lượt thanh toán ra vé thành công, chia mọi lượt bấm “Thanh toán”, đo từ database đơn hàng", why: "Thẻ hết tiền cũng bị tính là lỗi của bạn, và lượt không tới server thì database không biết." },
              { t: "Request trả 2xx, chia tổng số request tới `POST /checkout`, đo tại load balancer", why: "Dùng tốt để khoanh vùng. Nhưng bỏ sót lượt không tới nơi, và không có ngưỡng thời gian nên chờ 40 giây vẫn là thành công." },
              { t: "Thời gian service đặt vé hoạt động, chia tổng thời gian trong tháng, đo bằng health check", why: "Service sống mà thanh toán hỏng thì health check vẫn xanh. Đây là kiểu số liệu khiến khách gọi tổng đài trước bạn." },
            ],
          },
          {
            kind: "number",
            q: "Công ty chốt SLO 99,9% sau khi duyệt chi phí sửa thiết kế. Error budget mỗi tháng là bao nhiêu lượt lỗi?",
            unit: "lượt",
            answer: 30000,
            tolerance: 1,
            why: "30.000.000 × 0,1% = 30.000 lượt.",
            traps: [
              { value: 300000, why: "Bạn đang lấy 1%. 100% − 99,9% = 0,1%." },
              { value: 75000, tolerance: 10, why: "Đó là budget với 99,75%. SLO đã chốt là 99,9%." },
            ],
          },
          {
            kind: "one",
            q: "Một đêm mở bán có thể tiêu cả tháng budget trong một giờ. Chính sách nào hợp lý nhất?",
            options: [
              { t: "Ngừng phát hành từ 24 giờ trước đêm mở bán; budget âm thì sửa độ ổn định trước", ok: true, why: "Có điều kiện rõ ràng, viết trước khi có sự cố, và gắn đúng vào lúc rủi ro cao. Bên sản phẩm cũng phải ký vào đó." },
              { t: "Tính SLO riêng từng ngày để một đêm xấu không ảnh hưởng tới số liệu của cả tháng", why: "Đêm mở bán là lúc khách cần bạn nhất. Tách ra là giấu đúng phần quan trọng." },
              { t: "Loại các đêm mở bán khỏi SLO vì lưu lượng bất thường", why: "Sự kiện biết trước, doanh thu dồn vào đó. Loại nó đi thì SLO không còn đo điều khách quan tâm." },
              { t: "Tăng số người trực và giữ nguyên lịch phát hành", why: "Thêm người giúp phản ứng nhanh hơn, không giảm khả năng hỏng do thay đổi." },
            ],
          },
        ],
        debrief: "SLO là một thỏa thuận có giá. Bạn vừa dùng phép nhân để chuyển câu “cố lên 99,9%” thành “muốn 99,9% thì cần tách cổng thanh toán khỏi luồng chính”. Người ra quyết định cần câu thứ hai.",
      },
      {
        type: "steps",
        title: "20:06, cảnh báo kêu",
        minutes: 50,
        brief: [
          "Đêm mở bán bắt đầu 19:30. Lúc 20:06 cảnh báo burn rate page bạn. Bạn chỉ có telemetry, không được vào máy chủ hay đọc code.",
          "Được mở tối đa **6** trong 11 bằng chứng. Hãy đặt giả thuyết trước, rồi mở thứ có thể bác bỏ nó.",
        ],
        budget: 6,
        evidence: [
          { id: "slo", title: "SLI theo từng route, 19:30 tới 20:15", body: "Route                 Lỗi trước 20:05   Lỗi sau 20:05   p99 trước   p99 sau\nPOST /checkout        0,02%             4,1%            380 ms      6.200 ms\nGET /events/{id}      0,01%             0,01%           45 ms       48 ms\nGET /me/tickets       0,01%             0,9%            60 ms       5.050 ms\n\nMọi route đều do service đặt vé phục vụ. GET /events/{id} đọc từ cache, không vào database." },
          { id: "changes", title: "Nhật ký thay đổi trong ngày", key: true, body: "14:10  Hạ tầng: gia hạn chứng chỉ TLS của trang quản trị\n19:40  Triển khai service gợi ý sự kiện, bản 212\n20:04  Bật cờ tính năng voucher-v2 từ 1% lên 100% (service đặt vé)\n20:06  Cảnh báo burn rate" },
          { id: "trace-slow", title: "Trace mẫu: một lượt checkout lỗi", key: true, body: "POST /checkout                                    5.040 ms  Error\n  (khoảng trống, không có span con)               5.001 ms\n  Lỗi tại bước mở kết nối database\n\nSo với một lượt checkout chậm nhưng thành công:\nPOST /checkout                                    3.420 ms\n  (khoảng trống, không có span con)               3.020 ms\n  SELECT orders                                       9 ms\n  POST cổng thanh toán                              240 ms" },
          { id: "trace-voucher", title: "Trace mẫu: một lượt checkout có voucher", key: true, body: "POST /checkout                                    3.260 ms\n  BEGIN TRANSACTION\n  SELECT voucher                                      8 ms\n  POST https://doi-tac-voucher/verify             2.900 ms\n  UPDATE voucher                                      7 ms\n  COMMIT\n  POST cổng thanh toán                              240 ms" },
          { id: "pool", title: "Connection pool của service đặt vé, mỗi pod", key: true, body: "Giờ     Đang dùng / tối đa   Đang chờ kết nối\n19:50          6 / 100                     0\n20:03          7 / 100                     0\n20:05        100 / 100                    38\n20:10        100 / 100                   240" },
          { id: "db", title: "Máy chủ database", body: "CPU 22%, đọc ghi đĩa bình thường\nThời gian chạy câu lệnh p99: 14 ms, không đổi cả ngày\nPhiên đang mở: 201, trong đó 190 phiên ở trạng thái mở transaction nhưng không chạy lệnh nào\nKhông có deadlock" },
          { id: "partner", title: "Độ trễ API xác minh voucher của đối tác, 30 ngày", body: "p50 mỗi ngày: 2,8 tới 3,0 giây, đều trong suốt 30 ngày\nTỷ lệ lỗi: 0,02%\nTài liệu đối tác: “thời gian phản hồi thông thường dưới 4 giây”" },
          { id: "runtime", title: "Runtime .NET của service đặt vé", body: "dotnet.gc.pause.time: 0,6% thời gian, không đổi\ndotnet.thread_pool.queue.length: 0 tới 3\nCPU 31%, bộ nhớ ổn định" },
          { id: "traffic", title: "Lưu lượng checkout, mỗi pod (có 2 pod)", body: "19:30 tới 20:00: 100 lượt mỗi giây\n20:00 tới 20:15: 100 lượt mỗi giây\n40% số lượt có nhập voucher, tỷ lệ này không đổi cả buổi\n\nMột lượt không có voucher giữ kết nối database khoảng 50 ms." },
          { id: "suggest", title: "Service gợi ý sự kiện sau bản 212", body: "Lỗi 0,01%, p99 70 ms, như trước khi triển khai\nKhông gọi service đặt vé, không dùng chung database" },
          { id: "log", title: "Log lỗi của service đặt vé từ 20:05 tới 20:15, gom theo mẫu", body: "4.870 lần  InvalidOperationException: Timeout expired. The timeout period elapsed prior to obtaining a connection from the pool.\n   14 lần  Thẻ bị từ chối\nChuỗi kết nối đặt Connect Timeout = 5 giây, Max Pool Size = 100" },
        ],
        steps: [
          {
            kind: "one",
            q: "Khoảng trống 5 giây không có span con trong trace nghĩa là gì?",
            options: [
              { t: "Request đang chờ lấy kết nối từ pool, trước khi có câu SQL nào", ok: true, why: "Chờ trong process thì không sinh span. Nó dừng đúng 5 giây vì đó là Connect Timeout, và pool đang 100/100 với 240 lượt chờ." },
              { t: "Database chạy một câu SQL 5 giây mà instrumentation không ghi", why: "p99 câu lệnh ở database vẫn 14 ms, và lượt chậm vẫn hiện span SELECT 9 ms bình thường sau khoảng trống." },
              { t: "Garbage collector dừng cả process trong 5 giây", why: "Thời gian dừng vì GC không đổi, và `GET /events/{id}` trên cùng process vẫn 48 ms." },
              { t: "Thread pool cạn nên request phải xếp hàng chờ thread", why: "Hàng đợi thread pool gần 0. Nếu thiếu thread thì mọi route đều chậm, kể cả route đọc cache." },
            ],
          },
          {
            kind: "one",
            q: "Thay đổi nào gây ra sự cố?",
            options: [
              { t: "Bật cờ voucher-v2 lên 100% lúc 20:04", ok: true, why: "Pool đầy một phút sau đó. Trace cho thấy cơ chế: luồng voucher mở transaction rồi gọi API đối tác 2,9 giây trong lúc vẫn giữ kết nối." },
              { t: "Triển khai service gợi ý bản 212 lúc 19:40", why: "Checkout bình thường suốt 25 phút sau đó, và service này không dùng chung gì với checkout." },
              { t: "API voucher của đối tác chậm đi", why: "p50 của họ ở mức 2,8 tới 3,0 giây suốt 30 ngày. Họ không đổi, cách bạn gọi họ mới đổi." },
              { t: "Lưu lượng tăng vọt trong đêm mở bán", why: "Lưu lượng đứng ở 100 lượt mỗi giây mỗi pod từ 19:30, trước sự cố nửa giờ." },
            ],
          },
          {
            kind: "number",
            q: "Kiểm chứng giả thuyết bằng số: khi cờ bật 100%, mỗi pod cần trung bình bao nhiêu kết nối cùng lúc? (Số kết nối bận = lượt mỗi giây × số giây giữ kết nối.)",
            unit: "kết nối",
            answer: 119,
            tolerance: 3.5,
            why: "Lượt có voucher: 100 × 40% × 2,9 = 116. Lượt không voucher: 60 × 0,05 = 3. Tổng 119, vượt 100 nên hàng chờ tăng mãi. Trước đó chỉ cần 100 × 0,05 = 5, khớp với mức 6 tới 7 đo được.",
            traps: [
              { value: 290, tolerance: 5, why: "Chỉ 40% số lượt có voucher. 60% còn lại giữ kết nối 50 ms." },
              { value: 5, tolerance: 1, why: "Đó là mức trước khi bật cờ." },
              { value: 238, tolerance: 4, why: "Đó là tổng của hai pod. Pool tính theo từng process." },
            ],
          },
          {
            kind: "one",
            q: "Đang 20:12. Việc đầu tiên bạn cho làm là gì?",
            options: [
              { t: "Đưa cờ voucher-v2 về 1%, rồi nhìn pool và tỷ lệ lỗi trong 5 phút", ok: true, why: "Vài giây là xong, đảo lại được, và là phép thử trực tiếp cho giả thuyết: pool phải tụt về khoảng 7." },
              { t: "Tăng Max Pool Size lên 300 rồi khởi động lại hai pod", why: "Có thể đỡ được, nhưng khởi động lại giữa đêm mở bán làm rơi request, và giữ hàng trăm transaction mở đẩy rủi ro sang database." },
              { t: "Tăng từ 2 lên 6 pod để chia tải", why: "Mỗi pod cần khoảng 40 kết nối nên cũng đỡ, nhưng mất vài phút khởi động và nguyên nhân còn nguyên. Tắt cờ nhanh hơn." },
              { t: "Gọi đối tác voucher yêu cầu họ tăng tốc API", why: "Họ đang chạy đúng cam kết. Chờ người khác trong khi bạn có sẵn công tắc là kéo dài thiệt hại." },
            ],
          },
          {
            kind: "number",
            q: "Lỗi 4,1% kéo dài 34 phút trên cả hai pod, mỗi pod 100 lượt mỗi giây. Sự cố tiêu bao nhiêu phần trăm error budget tháng (30.000 lượt)?",
            unit: "%",
            answer: 55.8,
            tolerance: 0.6,
            why: "2 × 100 × 60 × 34 = 408.000 lượt. 4,1% là 16.728 lượt lỗi. 16.728 / 30.000 ≈ 55,8%.",
            traps: [
              { value: 27.9, tolerance: 0.4, why: "Bạn mới tính một pod." },
              { value: 4.1, tolerance: 0.1, why: "Đó là tỷ lệ lỗi trong lúc sự cố. Budget là số lượt lỗi được phép trong cả tháng." },
              { value: 78.7, tolerance: 1.5, why: "34 phút trên 43,2 phút chỉ đúng khi 100% lượt lỗi và lưu lượng đều. Ở đây 4,1% lỗi, dồn vào giờ cao điểm." },
            ],
          },
          {
            kind: "many",
            q: "Chọn các việc sửa tận gốc, để lần sau bật cờ này mà không hỏng.",
            options: [
              { t: "Gọi API đối tác trước khi mở transaction, chỉ mở transaction lúc ghi", ok: true, why: "Kết nối chỉ bị giữ vài mili giây. Cần xử lý thêm trường hợp voucher bị dùng mất giữa hai bước." },
              { t: "Bật cờ theo từng nấc 1%, 10%, 50% và tự dừng khi pool vượt 50%", ok: true, why: "Ở 1%, mỗi pod chỉ cần thêm khoảng 1 kết nối nên không ai thấy gì. Ở 50%, pool lên khoảng 60 trên 100: đủ để lộ ra mà chưa ai bị lỗi." },
              { t: "Thêm metric và ticket cho số lượt chờ kết nối, đặt cạnh SLO checkout", ok: true, why: "Lần này bạn phải suy ra từ khoảng trống trong trace. Lần sau nhìn là thấy." },
              { t: "Tăng Max Pool Size lên 1.000 để có dư", why: "Đẩy giới hạn sang database, và hàng trăm transaction mở sẽ giữ khóa lâu. Vấn đề là thời gian giữ, không phải kích thước pool." },
              { t: "Cấm bật cờ tính năng vào buổi tối", why: "Lỗi vẫn nằm đó và nổ vào buổi sáng. Quy định về thời điểm chỉ giảm số người bị ảnh hưởng." },
            ],
          },
          {
            kind: "one",
            q: "`GET /me/tickets` cũng lỗi 0,9% dù không liên quan tới voucher. Vì sao?",
            options: [
              { t: "Nó dùng chung connection pool nên cũng phải chờ kết nối", ok: true, why: "p99 của nó là 5.050 ms, đúng bằng thời gian chờ pool. Route đọc cache không cần kết nối nên không sao. Tách pool cho luồng rủi ro là một cách khoanh vùng." },
              { t: "Người dùng tải lại trang vé liên tục nên route này quá tải", why: "Quá tải thì CPU hoặc thread pool phải thể hiện. Thời gian chờ dừng đúng ở 5 giây chỉ ra giới hạn chờ kết nối." },
              { t: "Bảng vé bị khóa bởi transaction của voucher", why: "Chờ khóa thì câu lệnh ở database phải chạy lâu, mà p99 câu lệnh vẫn 14 ms." },
              { t: "Đó là lỗi có từ trước, trùng hợp xuất hiện cùng lúc", why: "Trước 20:05 route này lỗi 0,01%. Nó bắt đầu đúng lúc pool đầy." },
            ],
          },
        ],
        debrief: "Con đường ngắn nhất: nhật ký thay đổi, pool, hai trace, lưu lượng. Năm lần mở là đủ. Nếu bạn dùng lượt mở cho GC, CPU hay service gợi ý, hãy tự hỏi lúc đó bạn đang kiểm tra giả thuyết nào. Lỗi này lọt được vì ở mức 1% nó hoàn toàn vô hình: chỉ cần thêm khoảng 1 kết nối.",
      },
      {
        type: "write",
        title: "Báo cáo sự cố và chính sách SLO",
        minutes: 50,
        brief: [
          "Viết một báo cáo khoảng một trang rưỡi cho hai nhóm người đọc: ban điều hành đọc phần đầu, đội kỹ thuật đọc hết.",
          "Dùng số liệu từ hai phần trước: cờ bật 20:04, cảnh báo 20:06, xử lý xong 20:38. Mỗi kết luận phải chỉ ra số đo làm bằng chứng.",
          "Phần chính sách: khi nào ngừng phát hành, ai được quyền quyết định, và một điều bạn **chưa biết** cần đo thêm.",
        ],
        template: `# Sự cố thanh toán đêm mở bán

## Tóm tắt cho ban điều hành

## Ảnh hưởng

## Diễn biến

## Nguyên nhân và bằng chứng

## Vì sao không phát hiện sớm hơn

## Việc cần làm

## Chính sách SLO

## Điều chưa biết
`,
        rules: [
          { name: "Đủ các mục", why: "Người đọc tìm đúng phần của mình trong vài giây. Thiếu mục nào là thiếu câu trả lời cho một nhóm người.", test: (s) => { const miss = ["Tóm tắt", "Ảnh hưởng", "Diễn biến", "Nguyên nhân", "phát hiện sớm", "Việc cần làm", "Chính sách SLO", "chưa biết"].filter((h) => !new RegExp(`^#+ .*${h}`, "im").test(s)); return miss.length ? `thiếu mục: ${miss.join(", ")}` : true; } },
          { name: "Nêu ảnh hưởng bằng số tính được", why: "“Một số khách bị ảnh hưởng” không giúp ai quyết định. Bạn đã tính được số lượt lỗi và phần budget đã tiêu.", test: (s) => /16[.,\s]?[67]\d\d|17[.,\s]?000/.test(s) && /5[56]([.,]\d+)?\s*%/.test(s) || "cần có số lượt lỗi (khoảng 16.700) và phần trăm error budget đã tiêu" },
          { name: "Diễn biến có ít nhất 4 mốc giờ", why: "Mốc giờ cho thấy khoảng nào tốn thời gian: phát hiện, chẩn đoán hay khôi phục.", test: (s) => { const n = new Set(s.match(/\b(19|20):[0-5]\d\b/g) ?? []).size; return n >= 4 || `mới có ${n} mốc giờ khác nhau`; } },
          { name: "Nguyên nhân gắn với bằng chứng đo được", why: "Phải nói được cơ chế: kết nối bị giữ trong lúc gọi đối tác, và con số chứng minh pool không đủ.", test: (s) => /(pool|kết nối)/i.test(s) && /2[.,]9/.test(s) && /11[6-9]|120/.test(s) || "cần nêu pool kết nối, thời gian gọi đối tác 2,9 giây và số kết nối cần có" },
          { name: "Mỗi việc cần làm có người và hạn", why: "Việc không có chủ thì không ai làm. Viết trên cùng một dòng: việc, người, ngày.", test: (s) => { const part = s.split(/^#+ .*Việc cần làm.*$/im)[1]?.split(/^#+ /m)[0] ?? ""; const n = part.split("\n").filter((l) => /^\s*([-*|]|\d+\.)/.test(l) && /\d{1,2}\/\d{1,2}/.test(l)).length; return n >= 3 || `mới có ${n} việc ghi ngày dạng ngày/tháng`; } },
          { name: "Độ dài vừa đủ", why: "Dưới 250 từ thì thiếu bằng chứng, trên 1.100 từ thì không ai đọc hết.", test: (s) => { const n = s.split(/\s+/).filter(Boolean).length; return n >= 250 && n <= 1100 || `đang có ${n} từ, cần 250 tới 1.100`; } },
        ],
        rubric: [
          { name: "Tóm tắt cho ban điều hành", levels: [
            { score: 0, text: "Mở đầu bằng thuật ngữ (pool, transaction) hoặc chỉ nói “đã khắc phục, rất tiếc về sự cố”." },
            { score: 1, text: "Nói được chuyện gì xảy ra và bao lâu, nhưng thiếu con số ảnh hưởng hoặc thiếu việc cần họ quyết định." },
            { score: 2, text: "Ba tới năm câu không thuật ngữ: khách chịu gì, bao nhiêu lượt, đã hết chưa, và một quyết định cụ thể cần họ duyệt." },
          ] },
          { name: "Bằng chứng cho nguyên nhân", levels: [
            { score: 0, text: "Chỉ dựa vào trùng thời điểm: “bật cờ rồi lỗi nên do cờ”." },
            { score: 1, text: "Có cơ chế (giữ kết nối trong lúc gọi đối tác) nhưng không có phép tính, hoặc không nói đã loại trừ khả năng nào." },
            { score: 2, text: "Có cơ chế, có phép tính 119 so với 100, có số đo sau khi tắt cờ xác nhận, và ít nhất hai giả thuyết khác bị loại kèm lý do." },
          ] },
          { name: "Việc cần làm", levels: [
            { score: 0, text: "Có câu kiểu “cẩn thận hơn”, “tăng cường kiểm tra”, “nâng cao ý thức”." },
            { score: 1, text: "Việc cụ thể nhưng chỉ sửa đúng lỗi này, không có việc nào giúp phát hiện sớm hoặc giới hạn thiệt hại." },
            { score: 2, text: "Có đủ ba loại: sửa gốc, giới hạn thiệt hại khi lỗi tương tự xảy ra, phát hiện sớm hơn. Mỗi việc nói được làm sao biết là đã xong." },
          ] },
          { name: "Trung thực về giới hạn", levels: [
            { score: 0, text: "Không có gì chưa biết, hoặc ghi “sẽ theo dõi thêm”." },
            { score: 1, text: "Nêu một điều chưa biết nhưng không nói đo thế nào." },
            { score: 2, text: "Nêu điều chưa biết có ảnh hưởng tới quyết định, kèm cách đo và khi nào có câu trả lời." },
          ] },
        ],
        model: `# Sự cố thanh toán đêm mở bán

## Tóm tắt cho ban điều hành

Từ 20:04 tới 20:38, khoảng 1 trong 25 lượt thanh toán vé bị lỗi, tổng cộng khoảng 16.700 lượt. Khách bị lỗi không bị trừ tiền. Sự cố đã hết sau khi tắt tính năng voucher mới. Chúng tôi cần ban điều hành duyệt một việc: lùi ngày mở lại tính năng này tới sau đợt bán ngày 24/1.

## Ảnh hưởng

- 408.000 lượt thanh toán trong khoảng sự cố, 4,1% lỗi, tức khoảng 16.700 lượt.
- Trang "Vé của tôi" lỗi 0,9% vì dùng chung kết nối database.
- Tiêu 55,8% error budget của tháng (30.000 lượt). Phần còn lại không đủ chịu thêm một sự cố cùng cỡ.
- Doanh thu mất chưa tính được, xem mục cuối.

## Diễn biến

- 20:04: bật cờ voucher-v2 từ 1% lên 100%.
- 20:05: số kết nối database trên mỗi pod chạm trần 100/100.
- 20:06: cảnh báo burn rate gọi người trực.
- 20:12: nghi cờ voucher, dựa vào nhật ký thay đổi và biểu đồ pool. Chưa tắt ngay vì chờ xác nhận với đội marketing.
- 20:33: đưa cờ về 1%.
- 20:38: pool về 7/100, tỷ lệ lỗi về 0,02%.

Từ lúc nghi đúng tới lúc tắt cờ mất 21 phút. Đây là khoảng đáng tiếc nhất.

## Nguyên nhân và bằng chứng

Luồng voucher mới mở transaction, gọi API của đối tác, rồi mới đóng transaction. Lời gọi đó mất 2,9 giây, và trong suốt thời gian ấy một kết nối database bị giữ.

Mỗi pod nhận 100 lượt mỗi giây, 40% có voucher. Số kết nối cần là 40 × 2,9 + 60 × 0,05 = 119, trong khi pool có 100. Hàng chờ tăng tới 240 lượt, và mỗi lượt lỗi sau đúng 5 giây chờ. Khi cờ về 1%, pool về 7, khớp với phép tính.

Đã loại trừ: đối tác chậm đi (p50 của họ giữ mức 2,8 tới 3,0 giây suốt 30 ngày); lưu lượng tăng (đứng yên từ 19:30); database quá tải (CPU 22%, p99 câu lệnh 14 ms).

## Vì sao không phát hiện sớm hơn

Cờ đã chạy ở 1% trong một tuần mà không có dấu hiệu gì, vì ở mức đó chỉ cần thêm khoảng 1 kết nối. Chúng tôi nhảy thẳng từ 1% lên 100% và không theo dõi pool. Quy trình review cũng không hỏi có lời gọi mạng nào nằm trong transaction không.

## Việc cần làm

- Gọi đối tác trước khi mở transaction, có test tải ở 100% voucher. Xong khi pool dưới 20 ở tải đêm mở bán. Người làm: Hà, hạn 9/1.
- Quy trình bật cờ: 1%, 10%, 50%, 100%, mỗi nấc 30 phút, tự dừng khi pool vượt 50%. Người làm: Quân, hạn 12/1.
- Tách pool riêng cho luồng voucher để lỗi không lan sang "Vé của tôi". Người làm: Hà, hạn 16/1.
- Metric số lượt chờ kết nối, ticket khi khác 0 trong 5 phút. Người làm: Minh, hạn 5/1.
- Người trực được tắt mọi cờ tính năng mà không cần hỏi, ghi vào runbook. Người làm: Lan (lead), hạn 3/1.

## Chính sách SLO

SLO: 99,9% lượt bấm "Thanh toán" có kết quả trong 5 giây, tính trên 30 ngày, đo từ app và web.

- Không phát hành và không bật cờ từ 24 giờ trước tới khi kết thúc đêm mở bán.
- Budget còn dưới 25%: chỉ phát hành bản sửa lỗi. Lead và trưởng sản phẩm cùng ký nếu muốn ngoại lệ.
- Budget âm: một nửa sprint kế tiếp dành cho độ ổn định.

## Điều chưa biết

Chưa biết bao nhiêu người trong 16.700 lượt lỗi đã thử lại và mua được vé. Con số này quyết định thiệt hại thật và có nên gửi mã bù không. Minh nối log lỗi với bảng đơn hàng theo mã khách, có kết quả ngày 30/12.
`,
        debrief: "So bài của bạn với bài mẫu ở đoạn “Diễn biến”. Bài mẫu tự chỉ ra 21 phút chần chừ và biến nó thành một việc cần làm: người trực được tắt cờ mà không cần hỏi. Báo cáo chỉ kể lỗi kỹ thuật thì sẽ bỏ sót đúng khoảng đó.",
      },
    ],
  },
};
