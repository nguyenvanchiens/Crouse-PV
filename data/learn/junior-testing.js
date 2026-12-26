const cs = String.raw;

export default {
  level: "junior",
  topic: "testing",
  goal: "Tự viết bộ test bắt được lỗi thật: test đỏ khi code sai, xanh khi code đúng, chạy lúc nào và theo thứ tự nào cũng cho cùng kết quả.",
  before: [
    "Viết được class nhận phụ thuộc qua constructor và hiểu vì sao cần interface (module Junior ASP.NET Core).",
    "Biết `async`/`await` và exception trong `Task` (module Junior async).",
    "Biết EF Core ở mức thêm, truy vấn, `SaveChangesAsync` và unique index (module Junior EF Core).",
  ],
  primer: {
    title: "Nền cần có: một test tốt trông thế nào",
    sections: [
      {
        h: "Ba phần của một test",
        p: ["Test là một method nhỏ có ba bước: dựng dữ liệu, gọi đúng một hành động, kiểm kết quả. Tên test nói rõ tình huống và điều mong đợi, để lúc đỏ người đọc hiểu ngay mà chưa cần mở code."],
        code: cs`public class ShippingFeeTests
{
    [Fact]
    public void Fee_OrderFrom500k_IsFree()
    {
        var sut = new ShippingFee();              // dựng
        var fee = sut.For(orderTotal: 500_000m);  // gọi
        Assert.Equal(0m, fee);                    // kiểm
    }

    [Theory]                                      // một test, nhiều bộ dữ liệu
    [InlineData(499_999, 30_000)]
    [InlineData(500_000, 0)]
    public void Fee_AroundTheLimit(int total, int expected) =>
        Assert.Equal((decimal)expected, new ShippingFee().For(total));
}`,
        after: ["`sut` là viết tắt của “system under test”, tức thứ đang được kiểm. xUnit dùng `[Fact]` cho test đơn và `[Theory]` cho test có tham số."],
      },
      {
        h: "Test xanh chưa chắc là test có ích",
        p: [
          "Muốn biết một bộ test có bắt được lỗi không, hãy thử **cố ý làm hỏng code** rồi chạy lại. Đổi `>=` thành `>`, bỏ một dòng `if`, trả về hằng số. Bản hỏng nào mà mọi test vẫn xanh là một lỗi thật sẽ lọt. Cách kiểm này tên là **mutation testing**.",
          "Mọi bài thực hành viết test trong module này được chấm đúng như vậy: test của bạn chạy với bản đúng và phải xanh hết, sau đó chạy với từng bản cài lỗi và phải có ít nhất một test đỏ.",
        ],
      },
      {
        h: "Bài chấm đưa code cần kiểm vào thế nào",
        p: ["Class test của bạn nhận một hàm tạo qua constructor, thường đặt tên là `create`. Bài chấm truyền vào hàm tạo bản đúng hoặc bản lỗi. Phần còn lại viết y như xUnit, chép sang project xUnit thật là dùng được. Tab Tests cho xem các bản cài lỗi; hãy tự viết test từ yêu cầu trước, bí rồi hẵng mở."],
      },
    ],
    more: { t: "Microsoft Learn: Unit testing best practices", u: "https://learn.microsoft.com/dotnet/core/testing/unit-testing-best-practices" },
  },

  lessons: {
    "j-testing-time": {
      can: "Tách đồng hồ và HTTP ra khỏi code nghiệp vụ, rồi viết test tua thời gian tới đúng giây cần kiểm.",
      master: ["M1"],
      minutes: 60,
      sections: [
        {
          h: "Test lúc xanh lúc đỏ vì phụ thuộc thứ bên ngoài",
          p: [
            "Test cần cho cùng một kết quả mỗi lần chạy. `DateTime.Now` và mạng thì mỗi lần mỗi khác. Test chạy lúc 23:59, chạy trên CI đặt giờ UTC, hay chạy khi API tỷ giá bảo trì, đều đỏ dù code không đổi.",
            "Cách chữa không phải là chạy lại, mà là đưa hai thứ đó vào từ ngoài qua constructor. Production truyền đồ thật, test truyền đồ giả.",
          ],
        },
        {
          h: "TimeProvider: đồng hồ thay được",
          p: [
            "Từ .NET 8 có sẵn abstract class `TimeProvider`. Production đăng ký `TimeProvider.System`. Code gọi `clock.GetUtcNow()` thay cho `DateTime.UtcNow`.",
            "Trong test, viết một class kế thừa `TimeProvider` trả về giờ do bạn đặt, hoặc dùng `FakeTimeProvider` trong gói `Microsoft.Extensions.TimeProvider.Testing`. Gói này còn điều khiển được `Task.Delay` và timer nhận `TimeProvider`.",
          ],
        },
        {
          h: "Lưu UTC, chỉ đổi múi giờ khi cần ngày của người dùng",
          p: [
            "Trộn `DateTime.Now` với `DateTime.UtcNow` thì chạy trên máy ở Việt Nam trông vẫn đúng, lên server UTC là lệch 7 tiếng. Hãy dùng `DateTimeOffset` theo UTC ở mọi nơi.",
            "Luật nghiệp vụ như “trước 14 giờ” hay “trong ngày hôm nay” thì tính theo giờ Việt Nam: đổi từ UTC sang múi giờ `Asia/Ho_Chi_Minh` rồi mới lấy giờ và ngày. Lúc 17:30 UTC ngày 1 thì ở Việt Nam đã là 0:30 ngày 2.",
          ],
          code: cs`private static readonly TimeZoneInfo Vietnam = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");

var local = TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Vietnam);
var today = DateOnly.FromDateTime(local.DateTime);`,
        },
        {
          h: "HttpClient: giả phần bên dưới, không giả chính nó",
          p: [
            "Các method như `GetAsync` không phải virtual nên thư viện mock không chen vào được. Nhưng `HttpClient` chỉ là lớp vỏ: mọi request đều đi qua `HttpMessageHandler.SendAsync`. Viết một handler giả, truyền vào `new HttpClient(handler)`, là bạn kiểm soát được response và đọc được request đã gửi.",
            "Với code nghiệp vụ, bọc API sau một interface như `IExchangeRateClient` thì test còn gọn hơn. Khi đó handler giả chỉ dùng để test riêng class gọi HTTP.",
          ],
        },
      ],
      fix: {
        title: "Đồ thật ở production, đồ giả trong test",
        code: cs`public class LateFeeService(IExchangeRateClient rates, TimeProvider clock)
{
    public async Task<decimal> FeeAsync(Loan loan, CancellationToken ct)
    {
        var days = (clock.GetUtcNow() - loan.DueAt).Days;
        return days <= 0 ? 0m : days * loan.DailyFee * await rates.GetAsync(loan.Currency, ct);
    }
}

// Program.cs
builder.Services.AddSingleton(TimeProvider.System);

// Trong test
sealed class FixedClock(DateTimeOffset start) : TimeProvider
{
    public DateTimeOffset Now { get; set; } = start;
    public override DateTimeOffset GetUtcNow() => Now;
}

sealed class FakeHandler(HttpStatusCode status, string body = "") : HttpMessageHandler
{
    public List<(string Url, string Body)> Requests { get; } = new();
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var sent = request.Content is null ? "" : await request.Content.ReadAsStringAsync(ct);
        Requests.Add((request.RequestUri!.ToString(), sent));
        return new HttpResponseMessage(status) { Content = new StringContent(body) };
    }
}`,
        why: ["Hai class giả này ngắn và dùng lại được cho cả project. Bài thực hành thứ hai cần cả hai."],
      },
      mistakes: [
        { wrong: "Dùng `Thread.Sleep(5000)` trong test để chờ cho hết hạn.", right: "Đặt lại giờ trên đồng hồ giả. Test chạy trong một mili giây và không bao giờ lệch." },
        { wrong: "So sánh `DateTime.Now` trong test với giá trị code vừa tính bằng `DateTime.Now`.", right: "Hai lần đọc đồng hồ cho hai giá trị khác nhau, và qua nửa đêm thì khác cả ngày. Dùng chung một đồng hồ giả." },
        { wrong: "Chỉ kiểm lúc còn hạn rõ ràng và lúc quá hạn rõ ràng.", right: "Kiểm đúng mốc: ngay trước, đúng lúc, ngay sau. Lỗi `>` thay cho `>=` chỉ lộ ra ở đó." },
      ],
      followUp: "Dùng unit test cho luật nghiệp vụ có nhiều nhánh: chạy nhanh, đỏ ở đâu biết ngay ở đó. Dùng `WebApplicationFactory` khi điều cần kiểm nằm ở chỗ các mảnh ghép với nhau: routing, model binding, middleware, phân quyền, cấu hình DI, JSON, truy vấn EF Core. Những lỗi này không unit test nào thấy. Tỉ lệ thường gặp là nhiều unit test cho phần tính toán, và cho mỗi endpoint vài integration test: một luồng đúng, một lần thiếu quyền, một lần dữ liệu sai.",
      practice: [
        {
          type: "csharp",
          title: "Sửa code để test được",
          minutes: 12,
          brief: [
            "`DeliveryPlanner` tính ngày giao sớm nhất. Đặt **trước 14:00 giờ Việt Nam** thì giao trong ngày, từ 14:00 trở đi thì giao ngày hôm sau. Gặp ngày nghỉ thì lùi tiếp tới ngày làm việc.",
            "Server chạy giờ UTC. Khách đặt lúc 8 giờ tối bị báo giao ngay trong ngày, còn test thì chỉ xanh vào buổi sáng.",
            "Sửa để code lấy giờ từ `clock` và tính theo giờ Việt Nam. Giữ nguyên constructor và lời gọi HTTP.",
          ],
          starter: cs`public class DeliveryPlanner(HttpClient http, TimeProvider clock)
{
    public async Task<DateOnly> EarliestDateAsync()
    {
        var date = DateOnly.FromDateTime(DateTime.Now);
        if (DateTime.Now.Hour >= 14) date = date.AddDays(1);

        while (await http.GetStringAsync($"holidays/{date:yyyy-MM-dd}") == "yes") date = date.AddDays(1);
        return date;
    }
}
`,
          tests: cs`using System.Net;

static async Task<(DateOnly Date, Handler Api)> Plan(string utc, params string[] holidays)
{
    var api = new Handler(holidays);
    var clock = new FixedClock(DateTimeOffset.Parse(utc + "Z"));
    var planner = new DeliveryPlanner(new HttpClient(api) { BaseAddress = new Uri("https://lich.test/") }, clock);
    return (await planner.EarliestDateAsync(), api);
}

Lab.Check("Buổi sáng thì giao trong ngày",
    "02:00 UTC là 09:00 ở Việt Nam. Lấy giờ từ clock.GetUtcNow(), không lấy từ DateTime.Now.",
    async () => Expect.Equal(new DateOnly(2026, 12, 1), (await Plan("2026-12-01T02:00:00")).Date, "ngày giao"));

Lab.Check("13:59:59 vẫn kịp trong ngày",
    "06:59:59 UTC là 13:59:59 ở Việt Nam, còn một giây nữa mới tới giờ chốt.",
    async () => Expect.Equal(new DateOnly(2026, 12, 1), (await Plan("2026-12-01T06:59:59")).Date, "ngày giao"));

Lab.Check("Đúng 14:00 thì giao hôm sau",
    "07:00 UTC là 14:00 ở Việt Nam. So sánh giờ sau khi đã đổi múi giờ.",
    async () => Expect.Equal(new DateOnly(2026, 12, 2), (await Plan("2026-12-01T07:00:00")).Date, "ngày giao"));

Lab.Check("Nửa đêm ở Việt Nam đã sang ngày mới",
    "17:30 UTC ngày 1 là 00:30 ngày 2 ở Việt Nam. Lấy ngày từ giờ UTC thì báo giao vào hôm qua của khách.",
    async () => Expect.Equal(new DateOnly(2026, 12, 2), (await Plan("2026-12-01T17:30:00")).Date, "ngày giao"));

Lab.Check("Ngày nghỉ thì lùi tới ngày làm việc",
    "Phần gọi API lịch nghỉ phải giữ nguyên cách hoạt động.",
    async () =>
    {
        var (date, api) = await Plan("2026-12-30T08:00:00", "2026-12-31", "2027-01-01");
        Expect.Equal(new DateOnly(2027, 1, 2), date, "ngày giao");
        Expect.Sequence(["/holidays/2026-12-31", "/holidays/2027-01-01", "/holidays/2027-01-02"], api.Paths, "các ngày đã hỏi");
    });

Lab.Done();

sealed class FixedClock(DateTimeOffset now) : TimeProvider { public override DateTimeOffset GetUtcNow() => now; }

sealed class Handler(string[] holidays) : HttpMessageHandler
{
    public List<string> Paths { get; } = new();
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var path = request.RequestUri!.AbsolutePath;
        Paths.Add(path);
        return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(holidays.Any(path.EndsWith) ? "yes" : "no") });
    }
}
`,
          solution: cs`public class DeliveryPlanner(HttpClient http, TimeProvider clock)
{
    private static readonly TimeZoneInfo Vietnam = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");

    public async Task<DateOnly> EarliestDateAsync()
    {
        // Đọc đồng hồ đúng một lần, rồi suy ra cả ngày lẫn giờ từ giá trị đó
        var now = TimeZoneInfo.ConvertTime(clock.GetUtcNow(), Vietnam);
        var date = DateOnly.FromDateTime(now.DateTime);
        if (now.Hour >= 14) date = date.AddDays(1);

        while (await http.GetStringAsync($"holidays/{date:yyyy-MM-dd}") == "yes") date = date.AddDays(1);
        return date;
    }
}
`,
          hints: [
            "Thay cả hai lần `DateTime.Now` bằng một biến duy nhất, tính từ `clock.GetUtcNow()`.",
            "`TimeZoneInfo.ConvertTime(clock.GetUtcNow(), vietnam)` cho bạn một `DateTimeOffset` theo giờ Việt Nam. Lấy cả `.Hour` lẫn ngày từ đó.",
          ],
          debrief: "Bản cũ đọc đồng hồ hai lần. Nếu lần đầu là 23:59:59.999 và lần sau là 00:00, ngày và giờ thuộc về hai thời điểm khác nhau. Lỗi kiểu này mỗi năm xảy ra vài lần và không ai tái hiện được. Đọc một lần, dùng lại.",
        },
        {
          type: "csharp",
          unit: true,
          title: "Viết test cho mã OTP",
          minutes: 28,
          brief: [
            "Lần này bạn viết test. `IOtpService` gửi mã 6 chữ số qua một API SMS và kiểm mã người dùng nhập. Yêu cầu nghiệp vụ:",
            "- `SendAsync(phone)` gọi `POST sms` với body `{\"to\":\"0901\",\"text\":\"123456\"}`. Trường `text` là mã, từ 100000 tới 999999.",
            "- API SMS trả lỗi thì `SendAsync` trả `false`.",
            "- Mã có hiệu lực 5 phút. Đúng mốc 5 phút là đã hết hạn.",
            "- Mã chỉ dùng được một lần, và chỉ cho đúng số điện thoại đó.",
            "- Nhập sai 3 lần thì mã bị hủy, lần thứ tư nhập đúng cũng không được.",
            "- Gửi lại mã mới thì mã cũ hết tác dụng.",
            "Viết `OtpTests` sao cho mọi test xanh với bản đúng, và mỗi bản cài lỗi làm ít nhất một test đỏ. Tự viết đồng hồ giả và handler giả.",
          ],
          given: cs`public interface IOtpService
{
    Task<bool> SendAsync(string phone);
    bool Verify(string phone, string code);
}

// Bài chấm đưa hàm này vào constructor của class test. HttpClient phải có BaseAddress
public delegate IOtpService OtpFactory(HttpClient sms, TimeProvider clock);
`,
          starter: cs`using System.Net;
using Xunit;

public class OtpTests(OtpFactory create)
{
    [Fact]
    public async Task Send_Ok_ReturnsTrue()
    {
        var http = new HttpClient(new FakeSms()) { BaseAddress = new Uri("https://sms.test/") };
        var sut = create(http, TimeProvider.System);

        Assert.True(await sut.SendAsync("0901"));
    }
}

public class FakeSms : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct) =>
        Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK));
}
`,
          tests: cs`using System.Net.Http.Json;

static OtpFactory Version(string bug = "") => (sms, clock) => new Otp(sms, clock, bug);

static void MustBeGreen()
{
    var results = MiniUnit.Run(typeof(OtpTests), Version());
    Expect.True(results.Count > 0, "Chưa có test nào. Method test phải public và có [Fact] hoặc [Theory]");
    var red = results.FirstOrDefault(r => !r.Passed);
    if (red is not null) Expect.Fail($"{red.Name} đỏ với bản đúng: {red.Error}");
}

static void Catch(string bug)
{
    MustBeGreen();
    var results = MiniUnit.Run(typeof(OtpTests), Version(bug));
    Expect.True(results.Any(r => !r.Passed), $"Cả {results.Count} test vẫn xanh với bản cài lỗi này");
}

Lab.Check("Mọi test xanh với bản đúng",
    "Test đỏ với code đúng là test hiểu sai yêu cầu. Đọc lại yêu cầu về mốc 5 phút và số lần nhập sai.",
    MustBeGreen);

Lab.Check("Bắt được bản dùng đồng hồ của máy",
    "Cần một test gửi mã, tua đồng hồ giả qua 5 phút rồi kiểm rằng mã không còn dùng được.",
    () => Catch("system-clock"));

Lab.Check("Bắt được bản hết hạn quá sớm",
    "Cần một test ở phía còn hạn, sát mốc: 4 phút 59 giây thì mã vẫn phải dùng được.",
    () => Catch("too-early"));

Lab.Check("Bắt được bản sai đúng ở mốc 5 phút",
    "Lỗi > thay cho >= chỉ lộ ra khi test đứng đúng ở 5:00, không phải 5:01 hay 6:00.",
    () => Catch("boundary"));

Lab.Check("Bắt được bản cho dùng mã nhiều lần",
    "Kiểm cùng một mã hai lần liên tiếp. Lần thứ hai phải thất bại.",
    () => Catch("reusable"));

Lab.Check("Bắt được bản không giới hạn số lần sai",
    "Nhập sai 3 lần rồi nhập đúng. Mã 000000 luôn sai vì mã thật bắt đầu từ 100000.",
    () => Catch("unlimited"));

Lab.Check("Bắt được bản vẫn nhận mã cũ sau khi gửi lại",
    "Gửi hai lần, lấy mã của lần đầu từ request mà handler giả ghi lại, rồi thử dùng nó.",
    () => Catch("old-code"));

Lab.Check("Bắt được bản không kiểm số điện thoại",
    "Gửi mã cho hai số khác nhau rồi dùng mã của số này cho số kia.",
    () => Catch("any-phone"));

Lab.Check("Bắt được bản bỏ qua lỗi của API SMS",
    "Handler giả cần trả được mã lỗi, ví dụ 500, để kiểm nhánh thất bại.",
    () => Catch("ignore-error"));

Lab.Done();

// bug rỗng là bản đúng
sealed class Otp(HttpClient sms, TimeProvider clock, string bug) : IOtpService
{
    sealed class Entry { public string Phone = "", Code = ""; public DateTimeOffset SentAt; public int Wrong; public bool Dead; }
    readonly List<Entry> _entries = new();
    int _seed = Random.Shared.Next(100_000, 900_000);

    DateTimeOffset Now => bug == "system-clock" ? DateTimeOffset.UtcNow : clock.GetUtcNow();

    public async Task<bool> SendAsync(string phone)
    {
        var code = (++_seed).ToString();
        var response = await sms.PostAsJsonAsync("sms", new { to = phone, text = code });
        if (!response.IsSuccessStatusCode && bug != "ignore-error") return false;
        if (bug != "old-code") foreach (var e in _entries.Where(e => e.Phone == phone)) e.Dead = true;
        _entries.Add(new Entry { Phone = phone, Code = code, SentAt = Now });
        return true;
    }

    public bool Verify(string phone, string code)
    {
        foreach (var e in _entries.Where(e => !e.Dead && (e.Phone == phone || bug == "any-phone")))
        {
            var age = Now - e.SentAt;
            var limit = TimeSpan.FromMinutes(bug == "too-early" ? 3 : 5);
            if (bug == "boundary" ? age > limit : age >= limit) continue;
            if (e.Code != code) { if (++e.Wrong >= 3 && bug != "unlimited") e.Dead = true; continue; }
            if (bug != "reusable") e.Dead = true;
            return true;
        }
        return false;
    }
}
`,
          solution: cs`using System.Net;
using System.Text.Json;
using Xunit;

public class OtpTests
{
    private readonly FixedClock _clock = new();
    private readonly FakeSms _sms = new();
    private readonly IOtpService _sut;

    public OtpTests(OtpFactory create) =>
        _sut = create(new HttpClient(_sms) { BaseAddress = new Uri("https://sms.test/") }, _clock);

    private async Task<string> SendAndReadCode(string phone = "0901")
    {
        Assert.True(await _sut.SendAsync(phone));
        return _sms.Sent[^1].Text;
    }

    [Fact]
    public async Task Send_PostsCodeToThatPhone()
    {
        var code = await SendAndReadCode("0901");
        Assert.Equal("0901", _sms.Sent[^1].To);
        Assert.Equal(6, code.Length);
        Assert.True(_sut.Verify("0901", code));
    }

    [Fact]
    public async Task Send_GatewayFails_ReturnsFalse()
    {
        _sms.Status = HttpStatusCode.InternalServerError;
        Assert.False(await _sut.SendAsync("0901"));
    }

    [Theory]
    [InlineData(299, true)]    // còn một giây
    [InlineData(300, false)]   // đúng mốc 5 phút
    [InlineData(301, false)]
    public async Task Verify_ExpiresAtFiveMinutes(int seconds, bool expected)
    {
        var code = await SendAndReadCode();
        _clock.Now += TimeSpan.FromSeconds(seconds);
        Assert.Equal(expected, _sut.Verify("0901", code));
    }

    [Fact]
    public async Task Verify_SecondUse_Fails()
    {
        var code = await SendAndReadCode();
        Assert.True(_sut.Verify("0901", code));
        Assert.False(_sut.Verify("0901", code));
    }

    [Theory]
    [InlineData(2, true)]
    [InlineData(3, false)]
    public async Task Verify_AfterWrongAttempts(int wrong, bool expected)
    {
        var code = await SendAndReadCode();
        for (var i = 0; i < wrong; i++) Assert.False(_sut.Verify("0901", "000000"));
        Assert.Equal(expected, _sut.Verify("0901", code));
    }

    [Fact]
    public async Task Resend_KillsOldCode()
    {
        var first = await SendAndReadCode();
        var second = await SendAndReadCode();
        Assert.False(_sut.Verify("0901", first));
        Assert.True(_sut.Verify("0901", second));
    }

    [Fact]
    public async Task Verify_CodeOfAnotherPhone_Fails()
    {
        var code = await SendAndReadCode("0901");
        await SendAndReadCode("0902");
        Assert.False(_sut.Verify("0902", code));
    }
}

public class FixedClock : TimeProvider
{
    public DateTimeOffset Now { get; set; } = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => Now;
}

public class FakeSms : HttpMessageHandler
{
    public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;
    public List<(string To, string Text)> Sent { get; } = new();

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var json = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct)).RootElement;
        Sent.Add((json.GetProperty("to").GetString()!, json.GetProperty("text").GetString()!));
        return new HttpResponseMessage(Status);
    }
}
`,
          hints: [
            "Mã chỉ xuất hiện trong request gửi tới API SMS. Cho `FakeSms` đọc body và cất lại, rồi viết một method nhỏ trong class test: gửi mã và trả về mã vừa đọc được.",
            "Chép `FixedClock` từ bài giảng. Dùng `[Theory]` với 299, 300 và 301 giây là gom được cả ba tình huống quanh mốc 5 phút vào một test.",
          ],
          debrief: "Bảy test ngắn bắt được tám bản lỗi. Để ý test theo mốc 299, 300, 301 giây một mình bắt ba bản, còn một test kiểu “sau 10 phút thì hết hạn” chỉ bắt được một. Khi viết test, tìm các con số trong yêu cầu (5 phút, 3 lần, 1 lần) rồi đứng đúng ở mốc đó và ngay cạnh nó.",
        },
      ],
      recall: [
        {
          q: "Yêu cầu: “đơn từ 500.000đ được miễn phí ship”. Bộ dữ liệu nào có khả năng bắt lỗi cao nhất?",
          options: [
            { t: "499.999 và 500.000", ok: true, why: "Hai giá trị nằm sát hai bên mốc. Viết nhầm `>` thay cho `>=`, hay nhầm con số, đều lộ ra." },
            { t: "100.000 và 900.000", why: "Cách mốc quá xa. Code viết nhầm mốc thành 600.000 vẫn xanh." },
            { t: "0 và 1.000.000", why: "Giá trị biên của kiểu dữ liệu, không phải của luật này. Lỗi ở mốc 500.000 vẫn lọt." },
            { t: "500.001 và 600.000", why: "Cả hai cùng một phía. Không test nào chứng minh dưới mốc thì phải trả phí." },
          ],
        },
        {
          q: "Code gọi `await Task.Delay(TimeSpan.FromMinutes(1), clock)` với `clock` là `FixedClock` chỉ override `GetUtcNow`. Test sẽ thế nào?",
          options: [
            { t: "Chờ đúng một phút thật", ok: true, why: "`Task.Delay` dùng `CreateTimer` của TimeProvider. Bạn chưa override nên nó dùng timer thật. `FakeTimeProvider` có lo phần này." },
            { t: "Xong ngay lập tức vì đồng hồ là giả", why: "`FixedClock` chỉ giả việc đọc giờ. Hẹn giờ là một method khác." },
            { t: "Treo mãi mãi vì đồng hồ đứng yên", why: "Timer thật vẫn chạy theo giờ của máy, không nhìn vào `GetUtcNow` của bạn." },
            { t: "Không biên dịch được", why: "Từ .NET 8, `Task.Delay` có bản nhận `TimeProvider`." },
          ],
        },
      ],
    },

    "j-test-isolation": {
      can: "Tìm ra vì sao test chạy riêng thì xanh mà chạy chung thì đỏ, và viết lại để thứ tự nào cũng xanh, kể cả chạy song song.",
      master: ["M1", "M2"],
      minutes: 45,
      sections: [
        {
          h: "xUnit chạy test của bạn thế nào",
          list: [
            "Mỗi test được chạy trên một **instance mới** của class test. Field thường luôn sạch.",
            "Field `static`, singleton, file, database dùng chung thì sống qua mọi test. xUnit không dọn giúp.",
            "Không có gì đảm bảo thứ tự giữa các test.",
            "Mặc định mỗi class là một **collection**. Test trong cùng collection chạy lần lượt, các collection chạy **song song**.",
          ],
          after: ["Ghép lại: hai class cùng dùng `TestData.Repo` là hai thread cùng sửa một list. Chạy riêng từng test thì không ai tranh với ai, nên xanh. Chạy cả 300 test thì mỗi lần lịch chạy mỗi khác, nên mỗi lần đỏ một chỗ."],
        },
        {
          h: "Dọn dẹp không thay được cho tách riêng",
          p: [
            "Gọi `Repo.Clear()` ở đầu mỗi test chữa được chuyện thứ tự, và trên máy bạn có vẻ đã xong. Nhưng khi hai class chạy song song, class này xóa đúng lúc class kia vừa thêm dữ liệu.",
            "Tách riêng thì hết hẳn: mỗi test tạo dữ liệu của mình trong constructor. Tạo một list hay một repository giả gần như không tốn gì.",
          ],
        },
        {
          h: "Khi tài nguyên đắt thật",
          p: ["Dựng container database mất vài giây, không thể làm lại cho từng test. Khi đó dùng chung **tài nguyên**, nhưng dữ liệu bên trong vẫn phải riêng."],
          table: {
            head: ["Tình huống", "Cách làm"],
            rows: [
              ["Object nhẹ: list, repository giả, service", "Tạo mới trong constructor"],
              ["Một class cần `WebApplicationFactory`", "`IClassFixture<T>`, tạo một lần cho cả class"],
              ["Nhiều class dùng chung container database", "`ICollectionFixture<T>` cùng `[Collection(\"db\")]`, các class này chạy lần lượt"],
              ["Dữ liệu trong database dùng chung", "Transaction rồi rollback, reset bằng Respawn, hoặc mỗi test dùng khóa riêng như một email ngẫu nhiên"],
              ["Test đổi thiết lập toàn cục", "Trả lại giá trị cũ trong `Dispose`"],
            ],
          },
        },
        {
          h: "Đừng chữa bằng nút chạy lại",
          p: ["Bấm chạy lại cho tới khi xanh dạy cả nhóm bỏ qua test đỏ. Ngày có lỗi thật, không ai nhìn. Test chập chờn thì hoặc sửa ngay, hoặc tạm tách ra khỏi pipeline kèm một ticket có người nhận."],
        },
      ],
      fix: {
        title: "Mỗi test có kho dữ liệu riêng",
        code: cs`public class OrderServiceTests
{
    // Field thường: xUnit tạo class mới cho mỗi test, nên cả hai luôn mới
    private readonly FakeOrderRepository _repo = new();
    private readonly OrderService _sut;

    public OrderServiceTests() => _sut = new OrderService(_repo);

    [Fact]
    public async Task Create_AddsOneOrder()
    {
        await _sut.CreateAsync(new("SKU-1", 2));
        Assert.Single(_repo.Orders);
    }
}`,
        why: ["Thứ duy nhất bị xóa là chữ `static` và class `TestData`. Không cần `Clear()`, không cần tắt chạy song song."],
      },
      mistakes: [
        { wrong: "Tắt chạy song song cho cả project test để hết đỏ.", right: "CI chậm đi, còn lỗi phụ thuộc thứ tự vẫn nguyên. Tìm thứ đang dùng chung và tách nó ra." },
        { wrong: "Đặt tên test theo thứ tự `T1_`, `T2_` để test sau dùng dữ liệu của test trước.", right: "Mỗi test tự dựng đủ thứ nó cần. Đỏ một test không kéo theo mười test khác." },
        { wrong: "Sửa `Assert.Single(repo.Orders)` thành `Assert.NotEmpty(repo.Orders)` cho hết chập chờn.", right: "Test xanh nhưng không còn bắt được lỗi thêm hai lần. Sửa chỗ dùng chung, giữ nguyên điều kiện kiểm." },
      ],
      followUp: "Trước hết xem code production có phụ thuộc văn hóa của máy một cách vô ý không. File hay dữ liệu cho máy đọc thì sửa code để ghi rõ `CultureInfo.InvariantCulture`, test sẽ xanh ở mọi nơi. Nếu định dạng theo vùng là chủ ý, ví dụ hiển thị cho khách Việt Nam, hãy truyền `CultureInfo` vào như một tham số và test với `new CultureInfo(\"vi-VN\")`. Bất đắc dĩ phải đổi `CultureInfo.CurrentCulture` trong test thì lưu giá trị cũ ở constructor và trả lại trong `Dispose`. Thêm một điểm khi CI chạy Linux: image rút gọn có thể bật chế độ invariant globalization, khi đó không có dữ liệu vùng nào để dùng.",
      sources: [{ t: "xUnit: Running tests in parallel", u: "https://xunit.net/docs/running-tests-in-parallel" }],
      practice: [
        {
          type: "csharp",
          unit: true,
          title: "Bộ test đặt phòng họp chập chờn",
          minutes: 25,
          brief: [
            "Hai class test dưới đây kiểm phần đặt phòng họp. Chạy từng test thì xanh, chạy cả bộ thì đỏ, mỗi lần một chỗ.",
            "Sửa hai class test để:",
            "- Xanh khi chạy theo thứ tự viết, theo thứ tự ngược lại, và khi hai class chạy song song.",
            "- Vẫn bắt được lỗi như trước: ít nhất 6 test, không nới lỏng điều kiện kiểm.",
            "Constructor của class test vẫn nhận `BookingFactory`. Không cần `IClassFixture`.",
          ],
          given: cs`public record Booking(int Id, string Room, DateOnly Day);

// Kho dữ liệu giả, đã an toàn khi nhiều thread cùng gọi
public class FakeBookingRepo
{
    private readonly object _gate = new();
    private readonly List<Booking> _items = new();
    private int _lastId;

    public IReadOnlyList<Booking> All { get { lock (_gate) return _items.ToList(); } }
    public int Add(string room, DateOnly day) { lock (_gate) { _items.Add(new Booking(++_lastId, room, day)); return _lastId; } }
    public bool Remove(int id) { lock (_gate) return _items.RemoveAll(b => b.Id == id) > 0; }
    public void Clear() { lock (_gate) { _items.Clear(); _lastId = 0; } }
}

public interface IBookingService
{
    int Book(string room, DateOnly day);              // trùng phòng, trùng ngày thì ném InvalidOperationException
    bool Cancel(int id);
    IReadOnlyList<string> BusyRooms(DateOnly day);    // sắp theo tên phòng
}

public delegate IBookingService BookingFactory(FakeBookingRepo repo);
`,
          starter: cs`using Xunit;

public static class TestData
{
    public static readonly FakeBookingRepo Repo = new();
    public static readonly DateOnly Day = new(2026, 12, 1);
}

public class BookingTests(BookingFactory create)
{
    private readonly IBookingService _sut = create(TestData.Repo);

    [Fact]
    public void Book_AddsOneBooking()
    {
        _sut.Book("A1", TestData.Day);
        Assert.Single(TestData.Repo.All);
    }

    [Fact]
    public void Book_FirstBooking_HasIdOne() =>
        Assert.Equal(1, _sut.Book("A1", TestData.Day));

    [Fact]
    public void Book_SameRoomSameDay_Throws()
    {
        _sut.Book("A1", TestData.Day);
        Assert.Throws<InvalidOperationException>(() => _sut.Book("A1", TestData.Day));
    }

    [Fact]
    public void Cancel_RemovesTheBooking()
    {
        var id = _sut.Book("A1", TestData.Day);
        Assert.True(_sut.Cancel(id));
        Assert.Empty(TestData.Repo.All);
    }
}

public class BusyRoomsTests(BookingFactory create)
{
    private readonly IBookingService _sut = create(TestData.Repo);

    [Fact]
    public void BusyRooms_NothingBooked_IsEmpty() =>
        Assert.Empty(_sut.BusyRooms(TestData.Day));

    [Fact]
    public void BusyRooms_AreSortedByName()
    {
        _sut.Book("B2", TestData.Day);
        _sut.Book("A1", TestData.Day);
        Assert.Equal(new[] { "A1", "B2" }, _sut.BusyRooms(TestData.Day));
    }
}
`,
          tests: cs`using System.Reflection;
using Xunit;

// Tìm mọi test trong bài làm, giống cách xUnit quét project
static List<Case> Cases() =>
    typeof(Case).Assembly.GetTypes()
        .SelectMany(t => t.GetMethods(BindingFlags.Public | BindingFlags.Instance).Where(m => m.GetCustomAttribute<FactAttribute>() is not null).Select(m => (t, m)))
        .OrderBy(x => x.m.MetadataToken)
        .SelectMany(x =>
        {
            var rows = x.m.GetCustomAttributes<InlineDataAttribute>().Select(a => a.Data).ToList();
            return (rows.Count == 0 ? [[]] : rows).Select(row => new Case(x.t, x.m, row));
        }).ToList();

static BookingFactory Version(string bug = "") => repo => new Service(repo, bug);

static void AllGreen(IEnumerable<Case> cases, string how)
{
    foreach (var c in cases)
        if (c.Run(Version()) is { } error) Expect.Fail($"{how}, {c.Name} đỏ: {error}");
}

static void Catch(string bug)
{
    AllGreen(Cases(), "Chạy với bản đúng");
    Expect.True(Cases().Any(c => c.Run(Version(bug)) is not null), "Mọi test vẫn xanh với bản cài lỗi này. Có điều kiện kiểm nào bị nới lỏng không?");
}

Lab.Check("Xanh khi chạy theo thứ tự viết",
    "TestData.Repo là static nên giữ dữ liệu của mọi test chạy trước đó. Mỗi test cần một FakeBookingRepo của riêng nó.",
    () => AllGreen(Cases(), "Chạy theo thứ tự viết"));

Lab.Check("Xanh khi chạy ngược thứ tự",
    "xUnit không hứa thứ tự nào cả. Test nào cần test khác chạy trước là test chưa tự dựng đủ dữ liệu.",
    () => AllGreen(Cases().AsEnumerable().Reverse(), "Chạy ngược thứ tự"));

Lab.Check("Xanh khi hai class chạy song song",
    "Gọi Clear() ở đầu mỗi test chữa được thứ tự nhưng không chữa được chuyện này: hai class cùng xóa rồi cùng thêm vào một kho. Bài chấm bắt hai test đi song song từng bước một để lỗi luôn lộ ra.",
    () =>
    {
        var cases = Cases();
        foreach (var a in cases)
            foreach (var b in cases.Where(x => x.Class != a.Class))
            {
                using var step = new Barrier(2);
                BookingFactory together = repo => new Lockstep(new Service(repo, ""), step);
                string? ea = null, eb = null;
                var ta = new Thread(() => { ea = a.Run(together); step.RemoveParticipant(); });
                var tb = new Thread(() => { eb = b.Run(together); step.RemoveParticipant(); });
                ta.Start(); tb.Start(); ta.Join(); tb.Join();
                if ((ea ?? eb) is { } error) Expect.Fail($"{a.Name} chạy cùng lúc với {b.Name} thì đỏ: {error}");
            }
    });

Lab.Check("Vẫn còn đủ test, chia ở hai class",
    "Xóa test chập chờn đi thì hết chập chờn, và cũng hết bảo vệ.",
    () =>
    {
        Expect.AtLeast(6, Cases().Count, "số test");
        Expect.AtLeast(2, Cases().Select(c => c.Class).Distinct().Count(), "số class test");
    });

Lab.Check("Vẫn bắt được bản lưu hai lần",
    "Assert.Single phải còn đó. Đổi thành NotEmpty hay AtLeast là bỏ lọt lỗi này.",
    () => Catch("double-add"));

Lab.Check("Vẫn bắt được bản hủy mà không xóa",
    "Sau khi hủy phải kiểm kho đã trống, không chỉ kiểm giá trị trả về.",
    () => Catch("cancel-lies"));

Lab.Check("Vẫn bắt được bản cho đặt trùng phòng",
    "Giữ test kiểm InvalidOperationException khi đặt trùng.",
    () => Catch("allow-duplicate"));

Lab.Check("Vẫn bắt được bản không sắp xếp",
    "Đặt B2 trước A1 rồi kiểm đúng thứ tự trong kết quả.",
    () => Catch("unsorted"));

Lab.Done();

sealed record Case(Type Class, MethodInfo Method, object?[] Row)
{
    public string Name => $"{Class.Name}.{Method.Name}";

    // Trả về null khi xanh, hoặc lý do khi đỏ. Mỗi test một instance mới, như xUnit
    public string? Run(BookingFactory create)
    {
        try
        {
            var ctor = Class.GetConstructors().OrderByDescending(c => c.GetParameters().Length).First();
            var instance = ctor.Invoke(ctor.GetParameters().Select(p => p.ParameterType == typeof(BookingFactory) ? (object)create : throw new InvalidOperationException($"Constructor chỉ nhận BookingFactory, đang cần thêm {p.ParameterType.Name}")).ToArray());
            try { if (Method.Invoke(instance, Row) is Task task) task.GetAwaiter().GetResult(); }
            finally { (instance as IDisposable)?.Dispose(); }
            return null;
        }
        catch (Exception ex) { return (ex is TargetInvocationException { InnerException: { } inner } ? inner : ex).Message; }
    }
}

sealed class Service(FakeBookingRepo repo, string bug) : IBookingService
{
    public int Book(string room, DateOnly day)
    {
        if (bug != "allow-duplicate" && repo.All.Any(b => b.Room == room && b.Day == day)) throw new InvalidOperationException($"Phòng {room} đã có người đặt.");
        if (bug == "double-add") repo.Add(room, day);
        return repo.Add(room, day);
    }
    public bool Cancel(int id) => bug == "cancel-lies" || repo.Remove(id);
    public IReadOnlyList<string> BusyRooms(DateOnly day)
    {
        var rooms = repo.All.Where(b => b.Day == day).Select(b => b.Room);
        return (bug == "unsorted" ? rooms : rooms.Order(StringComparer.Ordinal)).ToList();
    }
}

// Bắt hai test đi cùng nhịp: cả hai tới lời gọi thì mới cùng chạy, cả hai gọi xong thì mới cùng đi tiếp
sealed class Lockstep(IBookingService inner, Barrier step) : IBookingService
{
    T Together<T>(Func<T> call)
    {
        step.SignalAndWait();
        try { return call(); } finally { step.SignalAndWait(); }
    }
    public int Book(string room, DateOnly day) => Together(() => inner.Book(room, day));
    public bool Cancel(int id) => Together(() => inner.Cancel(id));
    public IReadOnlyList<string> BusyRooms(DateOnly day) => Together(() => inner.BusyRooms(day));
}
`,
          solution: cs`using Xunit;

public class BookingTests
{
    // Hằng số không đổi thì dùng chung được, kho dữ liệu thì không
    private static readonly DateOnly Day = new(2026, 12, 1);

    private readonly FakeBookingRepo _repo = new();
    private readonly IBookingService _sut;

    public BookingTests(BookingFactory create) => _sut = create(_repo);

    [Fact]
    public void Book_AddsOneBooking()
    {
        _sut.Book("A1", Day);
        Assert.Single(_repo.All);
    }

    [Fact]
    public void Book_FirstBooking_HasIdOne() =>
        Assert.Equal(1, _sut.Book("A1", Day));

    [Fact]
    public void Book_SameRoomSameDay_Throws()
    {
        _sut.Book("A1", Day);
        Assert.Throws<InvalidOperationException>(() => _sut.Book("A1", Day));
    }

    [Fact]
    public void Cancel_RemovesTheBooking()
    {
        var id = _sut.Book("A1", Day);
        Assert.True(_sut.Cancel(id));
        Assert.Empty(_repo.All);
    }
}

public class BusyRoomsTests(BookingFactory create)
{
    private static readonly DateOnly Day = new(2026, 12, 1);
    private readonly IBookingService _sut = create(new FakeBookingRepo());

    [Fact]
    public void BusyRooms_NothingBooked_IsEmpty() =>
        Assert.Empty(_sut.BusyRooms(Day));

    [Fact]
    public void BusyRooms_AreSortedByName()
    {
        _sut.Book("B2", Day);
        _sut.Book("A1", Day);
        Assert.Equal(new[] { "A1", "B2" }, _sut.BusyRooms(Day));
    }
}
`,
          hints: [
            "Class test được tạo mới cho mỗi test. Vậy `private readonly FakeBookingRepo _repo = new();` cho mỗi test một kho riêng mà không cần dọn gì.",
            "Field này không dùng được trong phần khởi tạo của field khác. Hãy viết constructor thường: `public BookingTests(BookingFactory create) => _sut = create(_repo);`.",
          ],
          debrief: "`Day` vẫn là `static readonly` và điều đó ổn, vì không ai sửa được nó. Thứ nguy hiểm là trạng thái **sửa được** mà lại dùng chung. Khi đọc một bộ test lạ đang chập chờn, tìm chữ `static` trước, rồi tới file, thư mục tạm, cổng mạng và database.",
        },
      ],
      recall: [
        {
          q: "Class test có field `private int _count = 0;`. Ba test trong class đều chạy `_count++` rồi `Assert.Equal(1, _count)`. Kết quả với xUnit?",
          options: [
            { t: "Cả ba đều xanh", ok: true, why: "xUnit tạo một instance mới cho mỗi test, nên `_count` luôn bắt đầu từ 0." },
            { t: "Test đầu xanh, hai test sau đỏ", why: "Sẽ như vậy nếu field là `static`, hoặc với NUnit mặc định vốn dùng chung một instance cho cả class." },
            { t: "Lúc xanh lúc đỏ tùy thứ tự chạy", why: "Không có trạng thái chung nên thứ tự không ảnh hưởng." },
            { t: "Lỗi vì ba test chạy song song cùng sửa một biến", why: "Test trong cùng một class chạy lần lượt theo mặc định, và mỗi test có biến riêng." },
          ],
        },
        {
          q: "20 class test cùng cần một container SQL Server, dựng mất 15 giây. Tổ chức thế nào?",
          options: [
            { t: "Một `ICollectionFixture` giữ container, mỗi test tự lo dữ liệu riêng", ok: true, why: "Container dựng một lần. Dữ liệu riêng cho từng test, bằng rollback, Respawn hoặc khóa ngẫu nhiên, thì vẫn cô lập." },
            { t: "Mỗi test dựng một container mới trong constructor", why: "Cô lập tuyệt đối, nhưng 200 test là gần một giờ chỉ để dựng container." },
            { t: "Một biến static giữ container, và mọi test dùng chung cả dữ liệu trong đó", why: "Dựng một lần, nhưng test này thấy dữ liệu của test kia. Quay lại lỗi ban đầu." },
            { t: "`IClassFixture` trong từng class, để class nào cũng độc lập", why: "Tốt khi chỉ có một class cần. Với 20 class là 20 container, tốn 5 phút và rất nhiều RAM." },
          ],
        },
      ],
    },

    "j-moq-setup-mismatch": {
      can: "Hiểu vì sao mock trả về null, và viết được đồ giả báo lỗi rõ ràng ngay tại chỗ gọi sai.",
      master: ["M1"],
      minutes: 50,
      sections: [
        {
          h: "Setup so khớp bằng Equals",
          p: [
            "`Setup(r => r.FindAsync(new UserQuery { … }))` nghĩa là: khi được gọi với một tham số **bằng** object này. Moq hỏi bằng `Equals`. `UserQuery` là class không viết lại `Equals`, nên so theo tham chiếu. Object bạn tạo trong test và object service tự tạo bên trong là hai object khác nhau, không bao giờ khớp.",
            "Kiểu có sẵn so sánh theo nội dung như `string`, `int`, `record` thì khớp bình thường. Vì vậy cùng một cách viết mà lúc được lúc không.",
          ],
        },
        {
          h: "Vì sao lỗi hiện ra ở chỗ khác",
          p: [
            "Mock mặc định là `MockBehavior.Loose`: gọi mà không khớp Setup nào thì trả giá trị mặc định, không kêu ca. Với `Task<User>`, đó là một task đã xong chứa null. Service nhận null rồi vấp ở vài dòng sau, và bạn thấy `NullReferenceException` thay vì thấy “tham số không khớp”.",
          ],
        },
        {
          h: "Ba cách sửa với Moq",
          table: {
            head: ["Cách", "Khi nào dùng"],
            rows: [
              ["`It.Is<UserQuery>(q => q.Email == \"an@x.vn\")`", "Mặc định nên dùng. Ghi rõ điều bạn quan tâm"],
              ["Đổi `UserQuery` thành `record`", "Khi kiểu đó chỉ chứa dữ liệu và bạn được sửa nó"],
              ["Bỏ điều kiện ở Setup, kiểm bằng `Verify`", "Khi muốn báo lỗi rõ: Verify trượt thì in ra các lời gọi thật"],
            ],
          },
          after: ["Thêm `new Mock<IUserRepository>(MockBehavior.Strict)` thì lời gọi không có Setup ném `MockException` ngay, nêu tên method và tham số. Đổi lại, test phải khai báo mọi lời gọi, kể cả những cái không liên quan."],
        },
        {
          h: "Đồ giả tự viết",
          p: [
            "Một class giả vài dòng thường dễ đọc hơn mười dòng Setup, nhất là khi nhiều test dùng chung một interface. Bạn quyết định nó so khớp theo gì, và nó nói gì khi bị gọi sai.",
            "Quy tắc giữ cho đồ giả có ích: **không im lặng**. Bị hỏi điều chưa được dạy thì ném lỗi kèm đúng tham số nhận được. Muốn trả về “không tìm thấy” thì test phải nói ra điều đó.",
          ],
        },
      ],
      fix: {
        title: "Ghi rõ điều kiện, và để lỗi lộ ra tại chỗ",
        code: cs`var repo = new Mock<IUserRepository>(MockBehavior.Strict);
repo.Setup(r => r.FindAsync(It.Is<UserQuery>(q => q.Email == "an@x.vn")))
    .ReturnsAsync(new User("an@x.vn", "hash"));

var ok = await new LoginService(repo.Object).LoginAsync("an@x.vn", "pw");

repo.Verify(r => r.FindAsync(It.IsAny<UserQuery>()), Times.Once);`,
        why: ["Service gọi với email khác thì `Strict` ném `MockException` ngay ở lời gọi đó. Bạn biết liền là sai tham số, không phải đi tìm chỗ null."],
      },
      mistakes: [
        { wrong: "Thay điều kiện bằng `It.IsAny<UserQuery>()` cho hết null.", right: "Test xanh nhưng service truyền sai email cũng xanh. Dùng `It.Is` với đúng trường cần kiểm." },
        { wrong: "Giả luôn cả class đang cần kiểm, rồi kiểm rằng mock trả về giá trị vừa Setup.", right: "Test đó chỉ kiểm chính Moq. Chỉ giả những thứ class đang kiểm phụ thuộc vào." },
        { wrong: "Verify từng lời gọi nội bộ theo đúng thứ tự.", right: "Đổi cách viết bên trong là test đỏ dù kết quả vẫn đúng. Kiểm kết quả và tác dụng ra ngoài: gửi mail cho ai, lưu gì." },
      ],
      followUp: "Viết fake khi nhiều test dùng chung một phụ thuộc, khi phụ thuộc có trạng thái (thêm rồi đọc lại được, như repository, đồng hồ, hàng đợi), hoặc khi phần Setup bắt đầu dài hơn phần test. Fake là code thường nên đổi interface là compiler chỉ ra chỗ cần sửa. Dùng Moq khi chỉ cần một câu trả lời đơn giản, một lần, hoặc cần dựng tình huống khó như ném lỗi ở lần gọi thứ hai. Fake có logic phức tạp thì chính nó cũng cần test, và đó là dấu hiệu nên dùng đồ thật, ví dụ SQLite hoặc container.",
      practice: [
        {
          type: "csharp",
          unit: true,
          title: "Viết đồ giả biết kêu, rồi viết test",
          minutes: 30,
          brief: [
            "`INewsletter.SendWelcomeAsync(tenantId, email)` gửi thư chào khách mới. Yêu cầu:",
            "- Email được bỏ khoảng trắng hai đầu và đổi về chữ thường trước khi tìm khách.",
            "- Tìm khách bằng `ICustomerRepo.FindAsync` với đúng `tenantId` được truyền vào. Hai công ty có thể có khách trùng email.",
            "- Không có khách, hoặc khách đã hủy nhận thư: trả `false`, không gửi gì.",
            "- Có khách: gửi **một** thư tới `customer.Email`, tiêu đề `Chào {Name}`, trả `true`.",
            "Đồ giả hiện tại mắc đúng lỗi của mock mặc định: so khớp sai và im lặng trả null. Việc của bạn:",
            "- Sửa `FakeCustomerRepo`. `Returns(tenantId, email, customer)` dạy nó câu trả lời, `customer` null nghĩa là cố ý trả về không tìm thấy. Bị hỏi điều chưa dạy thì ném exception, nội dung có tên `FindAsync` cùng `TenantId` và `Email` nhận được.",
            "- Viết `NewsletterTests` bắt được mọi bản cài lỗi.",
          ],
          given: cs`// Nằm trong gói dùng chung của công ty, không sửa được. Là class, không có Equals
public class CustomerQuery
{
    public string TenantId { get; init; } = "";
    public string Email { get; init; } = "";
}

public record Customer(string Email, string Name, bool Subscribed);

public interface ICustomerRepo
{
    Task<Customer?> FindAsync(CustomerQuery query);
}

public interface IMailer
{
    Task SendAsync(string to, string subject);
}

public interface INewsletter
{
    Task<bool> SendWelcomeAsync(string tenantId, string email);
}

public delegate INewsletter NewsletterFactory(ICustomerRepo customers, IMailer mailer);
`,
          starter: cs`using Xunit;

public class FakeCustomerRepo : ICustomerRepo
{
    private readonly Dictionary<CustomerQuery, Customer?> _answers = new();

    public void Returns(string tenantId, string email, Customer? customer) =>
        _answers[new CustomerQuery { TenantId = tenantId, Email = email }] = customer;

    public Task<Customer?> FindAsync(CustomerQuery query) =>
        Task.FromResult(_answers.GetValueOrDefault(query));
}

public class FakeMailer : IMailer
{
    public List<(string To, string Subject)> Sent { get; } = new();

    public Task SendAsync(string to, string subject)
    {
        Sent.Add((to, subject));
        return Task.CompletedTask;
    }
}

public class NewsletterTests(NewsletterFactory create)
{
    [Fact]
    public async Task UnknownCustomer_ReturnsFalse()
    {
        var sut = create(new FakeCustomerRepo(), new FakeMailer());
        Assert.False(await sut.SendWelcomeAsync("cty-a", "la@x.vn"));
    }
}
`,
          tests: cs`static NewsletterFactory Version(string bug = "") => (repo, mailer) => new Newsletter(repo, mailer, bug);
static CustomerQuery Ask(string tenant, string email) => new() { TenantId = tenant, Email = email };

static void MustBeGreen()
{
    var results = MiniUnit.Run(typeof(NewsletterTests), Version());
    Expect.True(results.Count > 0, "Chưa có test nào. Method test phải public và có [Fact] hoặc [Theory]");
    var red = results.FirstOrDefault(r => !r.Passed);
    if (red is not null) Expect.Fail($"{red.Name} đỏ với bản đúng: {red.Error}");
}

static void Catch(string bug)
{
    MustBeGreen();
    var results = MiniUnit.Run(typeof(NewsletterTests), Version(bug));
    Expect.True(results.Any(r => !r.Passed), $"Cả {results.Count} test vẫn xanh với bản cài lỗi này");
}

Lab.Check("Đồ giả so khớp theo nội dung",
    "CustomerQuery không có Equals nên dùng nó làm key của Dictionary là so theo tham chiếu. Hãy cất theo (TenantId, Email).",
    async () =>
    {
        var repo = new FakeCustomerRepo(); var an = new Customer("an@x.vn", "An", true);
        repo.Returns("cty-a", "an@x.vn", an);
        Customer? found = null;
        try { found = await repo.FindAsync(Ask("cty-a", "an@x.vn")); } catch (Exception ex) { Expect.Fail("Đã dạy câu trả lời mà vẫn ném lỗi: " + ex.Message); }
        Expect.Equal(an, found, "khách trả về");
    });

Lab.Check("Bị hỏi điều chưa dạy thì ném lỗi rõ ràng",
    "Trả null trong im lặng đẩy lỗi sang chỗ khác. Ném ngay, và cho người đọc thấy tên method cùng tham số thật sự nhận được.",
    async () =>
    {
        var repo = new FakeCustomerRepo();
        repo.Returns("cty-a", "an@x.vn", new Customer("an@x.vn", "An", true));
        foreach (var (tenant, email) in new[] { ("cty-a", "AN@X.VN"), ("cty-b", "an@x.vn") })
        {
            string? message = null;
            try { await repo.FindAsync(Ask(tenant, email)); } catch (Exception ex) { message = ex.Message; }
            Expect.True(message is not null, $"FindAsync({tenant}, {email}) chưa được dạy mà vẫn trả lời");
            foreach (var part in new[] { "FindAsync", tenant, email }) Expect.Contains(part, message, "nội dung exception");
        }
    });

Lab.Check("Dạy trả về null thì trả null",
    "“Cố ý không tìm thấy” khác với “quên dạy”. TryGetValue phân biệt được hai trường hợp, GetValueOrDefault thì không.",
    async () =>
    {
        var repo = new FakeCustomerRepo();
        repo.Returns("cty-a", "la@x.vn", null);
        try { Expect.True(await repo.FindAsync(Ask("cty-a", "la@x.vn")) is null, "Phải trả về null"); }
        catch (Exception ex) when (ex is not ExpectException) { Expect.Fail("Đã dạy trả null mà lại ném lỗi: " + ex.Message); }
    });

Lab.Check("Mọi test xanh với bản đúng",
    "Test cũ UnknownCustomer_ReturnsFalse sẽ đỏ sau khi đồ giả biết kêu: nó dựa vào sự im lặng. Hãy dạy đồ giả trả null một cách rõ ràng.",
    MustBeGreen);

Lab.Check("Bắt được bản không chuẩn hóa email",
    "Gọi với \"  An@X.vn \" còn dạy đồ giả với an@x.vn. Service truyền nguyên chuỗi thì đồ giả kêu ngay.",
    () => Catch("raw-email"));

Lab.Check("Bắt được bản bỏ quên tenant",
    "Dạy đồ giả đúng một tenant cụ thể. Nếu đồ giả không so tenant thì lỗi này lọt, và công ty này gửi thư cho khách của công ty kia.",
    () => Catch("no-tenant"));

Lab.Check("Bắt được bản gửi cả người đã hủy nhận thư",
    "Cần một test với khách có Subscribed = false, kiểm cả giá trị trả về lẫn danh sách thư đã gửi.",
    () => Catch("ignore-unsubscribed"));

Lab.Check("Bắt được bản báo thành công mà không gửi",
    "Giá trị trả về true chưa nói lên gì. Kiểm FakeMailer.Sent.",
    () => Catch("no-send"));

Lab.Check("Bắt được bản gửi hai lần",
    "Assert.Single bắt được, Assert.NotEmpty thì không.",
    () => Catch("send-twice"));

Lab.Check("Bắt được bản sai người nhận hoặc sai tiêu đề",
    "Kiểm cả To lẫn Subject của thư đã gửi. Dùng email đầu vào có chữ hoa để thấy khác biệt giữa thứ người dùng gõ và customer.Email.",
    () => { Catch("wrong-to"); Catch("wrong-subject"); });

Lab.Done();

// bug rỗng là bản đúng
sealed class Newsletter(ICustomerRepo customers, IMailer mailer, string bug) : INewsletter
{
    public async Task<bool> SendWelcomeAsync(string tenantId, string email)
    {
        var clean = bug == "raw-email" ? email : email.Trim().ToLowerInvariant();
        var customer = await customers.FindAsync(new CustomerQuery { TenantId = bug == "no-tenant" ? "" : tenantId, Email = clean });
        if (customer is null) return false;
        if (!customer.Subscribed && bug != "ignore-unsubscribed") return false;

        for (var i = 0; i < (bug switch { "no-send" => 0, "send-twice" => 2, _ => 1 }); i++)
            await mailer.SendAsync(bug == "wrong-to" ? email : customer.Email, bug == "wrong-subject" ? "Chào bạn" : $"Chào {customer.Name}");
        return true;
    }
}
`,
          solution: cs`using Xunit;

public class FakeCustomerRepo : ICustomerRepo
{
    private readonly Dictionary<(string TenantId, string Email), Customer?> _answers = new();

    public void Returns(string tenantId, string email, Customer? customer) => _answers[(tenantId, email)] = customer;

    public Task<Customer?> FindAsync(CustomerQuery query) =>
        _answers.TryGetValue((query.TenantId, query.Email), out var customer)
            ? Task.FromResult(customer)
            : throw new InvalidOperationException(
                $"FindAsync được gọi với TenantId='{query.TenantId}', Email='{query.Email}' nhưng test chưa dạy câu trả lời. " +
                $"Đã dạy: {string.Join("; ", _answers.Keys)}");
}

public class FakeMailer : IMailer
{
    public List<(string To, string Subject)> Sent { get; } = new();

    public Task SendAsync(string to, string subject)
    {
        Sent.Add((to, subject));
        return Task.CompletedTask;
    }
}

public class NewsletterTests
{
    private readonly FakeCustomerRepo _customers = new();
    private readonly FakeMailer _mailer = new();
    private readonly INewsletter _sut;

    public NewsletterTests(NewsletterFactory create) => _sut = create(_customers, _mailer);

    [Fact]
    public async Task SubscribedCustomer_GetsOneWelcomeMail()
    {
        _customers.Returns("cty-a", "an@x.vn", new Customer("an@x.vn", "An", Subscribed: true));

        Assert.True(await _sut.SendWelcomeAsync("cty-a", "  An@X.vn "));

        var mail = Assert.Single(_mailer.Sent);
        Assert.Equal(("an@x.vn", "Chào An"), mail);
    }

    [Fact]
    public async Task UnsubscribedCustomer_GetsNothing()
    {
        _customers.Returns("cty-a", "an@x.vn", new Customer("an@x.vn", "An", Subscribed: false));

        Assert.False(await _sut.SendWelcomeAsync("cty-a", "an@x.vn"));
        Assert.Empty(_mailer.Sent);
    }

    [Fact]
    public async Task UnknownCustomer_ReturnsFalse()
    {
        _customers.Returns("cty-a", "la@x.vn", null);

        Assert.False(await _sut.SendWelcomeAsync("cty-a", "la@x.vn"));
        Assert.Empty(_mailer.Sent);
    }
}
`,
          hints: [
            "Đổi key của Dictionary thành tuple `(string TenantId, string Email)`, tuple so sánh theo nội dung. Dùng `TryGetValue` để phân biệt “đã dạy là null” với “chưa dạy”.",
            "Một test cho luồng thành công bắt được sáu bản lỗi nếu bạn gọi với `\"  An@X.vn \"`, dạy đồ giả với `an@x.vn`, rồi kiểm đúng một thư, đúng người nhận, đúng tiêu đề.",
          ],
          debrief: "Hai bản lỗi về email và tenant không cần câu `Assert` nào: chính đồ giả phát hiện và nói rõ nó nhận được gì. Đó là điều `MockBehavior.Strict` cùng `It.Is` mang lại trong Moq. Thông báo lỗi tốt của đồ giả tiết kiệm nhiều thời gian hơn bạn nghĩ, vì người đọc nó lúc test đỏ thường không phải là bạn.",
        },
      ],
      recall: [
        {
          q: "`Setup(r => r.GetAsync(5)).ReturnsAsync(order)` với mock mặc định, còn service gọi `GetAsync(6)`. Service nhận được gì?",
          options: [
            { t: "null, và không có thông báo nào", ok: true, why: "Mock Loose trả giá trị mặc định cho lời gọi không khớp. Với `Task<Order>` là task đã xong chứa null." },
            { t: "`order`, vì GetAsync đã được Setup", why: "Setup chỉ áp dụng khi tham số khớp. 5 và 6 khác nhau." },
            { t: "`MockException` nêu tên method", why: "Đó là hành vi của `MockBehavior.Strict`. Mặc định là Loose." },
            { t: "Một task không bao giờ hoàn thành", why: "Moq trả về task đã hoàn thành, nên `await` đi tiếp ngay với giá trị null." },
          ],
        },
        {
          q: "Test nào chỉ đang kiểm chính đồ giả, không kiểm code của bạn?",
          options: [
            { t: "Giả `IPriceService` trả 100 rồi kiểm `priceService.Get()` bằng 100", ok: true, why: "Không có dòng code production nào chạy. Xóa hết logic thật thì test này vẫn xanh." },
            { t: "Giả `IPriceService` trả 100 rồi kiểm tổng giỏ hàng 3 món là 300", why: "Phép nhân và phép cộng của giỏ hàng là code thật đang được kiểm." },
            { t: "Giả `IMailer` rồi kiểm service đã gửi đúng một thư cho khách", why: "Quyết định gửi mail, gửi cho ai, là hành vi của service thật." },
            { t: "Giả đồng hồ rồi kiểm mã hết hạn sau 5 phút", why: "Phép so sánh thời gian nằm trong code thật. Đồng hồ chỉ là dữ liệu đầu vào." },
          ],
        },
      ],
    },

    "j-inmemory-provider": {
      can: "Chọn đúng database cho integration test, và viết test bắt được lỗi trùng dữ liệu mà EF Core InMemory che mất.",
      master: ["M1", "M2"],
      minutes: 65,
      sections: [
        {
          h: "InMemory không phải là database",
          p: [
            "Provider InMemory cất entity trong RAM và chạy LINQ bằng chính C#. Không unique index, không foreign key, transaction bị bỏ qua, không chạy được raw SQL. Đăng ký hai người cùng email thì nó lưu cả hai và test xanh.",
            "Chuỗi được so sánh theo C#, phân biệt hoa thường. SQL Server với collation mặc định thì không phân biệt, nên tìm `An@X.vn` ở production ra kết quả còn trong test thì không. Tài liệu EF Core khuyên tránh dùng provider này để test.",
          ],
        },
        {
          h: "Ba lựa chọn",
          table: {
            head: ["", "InMemory", "SQLite in-memory", "Database thật trong container"],
            rows: [
              ["Unique index, foreign key", "Không", "Có", "Có"],
              ["Transaction, raw SQL", "Không", "Có, theo cú pháp SQLite", "Có"],
              ["So sánh chuỗi", "Theo C#, phân biệt hoa thường", "Phân biệt hoa thường", "Đúng như production"],
              ["Tốc độ khởi động", "Tức thì", "Vài mili giây", "Vài giây tới vài chục giây, một lần"],
              ["Nên dùng cho", "Không nên dùng", "Kiểm nhanh ràng buộc và luồng lưu", "Integration test chính thức"],
            ],
          },
          after: ["Testcontainers dựng SQL Server hoặc PostgreSQL trong Docker ngay từ code test. Chạy migration thật lên đó, rồi reset dữ liệu giữa các test bằng transaction rollback hoặc Respawn."],
        },
        {
          h: "SQLite in-memory: giữ connection mở",
          p: ["Database `:memory:` tồn tại đúng bằng thời gian connection còn mở. Để EF Core tự mở đóng thì mỗi lần lại là một database trống, và bạn gặp lỗi “no such table”. Hãy tự mở connection, giữ nó trong field và đóng trong `Dispose`."],
          code: cs`private readonly SqliteConnection _connection = new("Data Source=:memory:");

public OrderTests()
{
    _connection.Open();
    using var db = NewDb();
    db.Database.EnsureCreated();   // tạo bảng, unique index, foreign key từ model
}

private ShopDb NewDb() => new(new DbContextOptionsBuilder<ShopDb>().UseSqlite(_connection).Options);

public void Dispose() => _connection.Dispose();`,
        },
        {
          h: "Kiểm tra trước rồi mới lưu là chưa đủ",
          p: [
            "Hai request cùng hỏi “email này có chưa”, cùng nhận “chưa”, rồi cùng lưu. Chỉ unique index trong database chặn được, và nó báo bằng `DbUpdateException`. Code phải bắt lỗi đó và trả về “đã tồn tại”.",
            "Đừng coi mọi `DbUpdateException` là trùng. Sai foreign key hay thiếu cột bắt buộc cũng ném kiểu này. Nhìn vào mã lỗi của database trong `InnerException`.",
          ],
          table: {
            head: ["Database", "Kiểu exception", "Mã lỗi trùng unique"],
            rows: [
              ["SQL Server", "`SqlException.Number`", "2601 (unique index), 2627 (unique constraint, primary key)"],
              ["PostgreSQL", "`PostgresException.SqlState`", "23505"],
              ["SQLite", "`SqliteException.SqliteExtendedErrorCode`", "2067 (unique), 1555 (primary key)"],
            ],
          },
          after: ["Một bẫy nữa: sau khi lưu thất bại, entity vẫn ở trạng thái Added trong context. Lần `SaveChanges` sau sẽ thử chèn lại và lỗi tiếp. Gỡ nó ra bằng `db.Entry(entity).State = EntityState.Detached`."],
        },
      ],
      fix: {
        title: "Để database quyết định, code dịch lỗi ra nghiệp vụ",
        code: cs`db.Users.Add(user);
try
{
    await db.SaveChangesAsync(ct);
    return RegisterResult.Created;
}
catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 2601 or 2627 })
{
    db.Entry(user).State = EntityState.Detached;
    return RegisterResult.EmailTaken;
}

// Factory cho integration test, dùng container SQL Server thật
public class ApiFactory(string connectionString) : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.UseSetting("ConnectionStrings:Default", connectionString);
}`,
        why: ["Factory chỉ đổi chuỗi kết nối. Provider, migration, collation giống hệt production, nên test kiểm đúng thứ sẽ chạy thật."],
      },
      mistakes: [
        { wrong: "Mọi test dùng chung `UseInMemoryDatabase(\"tests\")`.", right: "Cùng tên là cùng một kho, dữ liệu rò từ test này sang test khác. Thêm một lý do để bỏ hẳn provider này." },
        { wrong: "`catch (DbUpdateException) { return EmailTaken; }` cho mọi trường hợp.", right: "Lỗi foreign key cũng thành “email đã dùng” và không ai biết có sự cố. Lọc theo mã lỗi bằng `when`." },
        { wrong: "Kiểm kết quả bằng chính DbContext vừa ghi.", right: "Entity có thể vẫn nằm trong bộ theo dõi dù chưa xuống database. Mở context mới để đọc lại." },
      ],
      followUp: "Đặt container trong một `ICollectionFixture` và gắn mọi class cần database vào cùng một `[Collection]`: container dựng một lần, migration chạy một lần, cả bộ test chỉ trả 20 giây đó đúng một lần. Các class trong collection này chạy lần lượt nên không tranh nhau dữ liệu, giữa các test thì reset bằng Respawn. Bộ test lớn lên mà muốn chạy song song thì chia thành vài collection, mỗi collection một database riêng tên khác nhau trong cùng container. Trên máy dev có thể bật chế độ dùng lại container của Testcontainers để lần chạy sau không phải dựng lại.",
      sources: [{ t: "EF Core: Choosing a testing strategy", u: "https://learn.microsoft.com/en-us/ef/core/testing/choosing-a-testing-strategy" }],
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Mỗi khách chỉ nhận một phiếu",
          minutes: 18,
          brief: [
            "Khuyến mãi cho mỗi khách nhận đúng một phiếu trong mỗi chương trình. Database có unique index trên (`CustomerId`, `CampaignId`). Khách bấm nút hai lần thật nhanh thì API trả lỗi 500.",
            "Sửa `ClaimAsync`:",
            "- Trùng thì trả `AlreadyClaimed`, kể cả khi hai request chen nhau giữa lúc kiểm tra và lúc lưu.",
            "- Lỗi khác của database, ví dụ chương trình không tồn tại, vẫn phải ném `DbUpdateException` ra ngoài.",
            "- Sau khi gặp trùng, chính DbContext đó vẫn dùng tiếp được.",
            "`PromoDb.BeforeSave` là móc cho bài chấm: nó chạy ngay trước khi lưu, dùng để chen một request khác vào đúng lúc.",
          ],
          given: cs`public class Campaign
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
}

public class Claim
{
    public int Id { get; set; }
    public int CustomerId { get; set; }
    public int CampaignId { get; set; }
}

public class PromoDb(DbContextOptions<PromoDb> options) : DbContext(options)
{
    public DbSet<Campaign> Campaigns => Set<Campaign>();
    public DbSet<Claim> Claims => Set<Claim>();

    // Chạy ngay trước khi lưu. Dùng trong test để giả lập một request khác chen vào
    public Func<Task>? BeforeSave { get; set; }

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Claim>().HasIndex(c => new { c.CustomerId, c.CampaignId }).IsUnique();
        model.Entity<Claim>().HasOne<Campaign>().WithMany().HasForeignKey(c => c.CampaignId);
    }

    public override async Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        if (BeforeSave is { } hook) { BeforeSave = null; await hook(); }
        return await base.SaveChangesAsync(ct);
    }
}

public enum ClaimResult { Claimed, AlreadyClaimed }
`,
          starter: cs`public class PromoService(PromoDb db)
{
    public async Task<ClaimResult> ClaimAsync(int customerId, int campaignId, CancellationToken ct = default)
    {
        if (await db.Claims.AnyAsync(c => c.CustomerId == customerId && c.CampaignId == campaignId, ct))
            return ClaimResult.AlreadyClaimed;

        db.Claims.Add(new Claim { CustomerId = customerId, CampaignId = campaignId });
        await db.SaveChangesAsync(ct);
        return ClaimResult.Claimed;
    }
}
`,
          tests: cs`static LabDb<PromoDb> NewDb() => LabDb<PromoDb>.Memory(o => new PromoDb(o))
    .Seed(d => d.AddRange(new Campaign { Id = 1, Name = "Tết" }, new Campaign { Id = 2, Name = "Hè" }));

static int Rows(LabDb<PromoDb> lab) => lab.Read(d => d.Claims.Count());

// Một request khác nhận phiếu xong ngay trước khi request này kịp lưu
static PromoDb Raced(LabDb<PromoDb> lab, int customerId, int campaignId)
{
    var db = lab.New();
    db.BeforeSave = async () => { await using var other = lab.New(); other.Add(new Claim { CustomerId = customerId, CampaignId = campaignId }); await other.SaveChangesAsync(); };
    return db;
}

Lab.Check("Lần đầu nhận được, lần sau báo đã nhận",
    "Luồng bình thường, không có tranh chấp.",
    async () =>
    {
        using var lab = NewDb();
        await using (var db = lab.New()) Expect.Equal(ClaimResult.Claimed, await new PromoService(db).ClaimAsync(7, 1), "lần đầu");
        await using (var db = lab.New()) Expect.Equal(ClaimResult.AlreadyClaimed, await new PromoService(db).ClaimAsync(7, 1), "lần sau");
        Expect.Equal(1, Rows(lab), "số phiếu trong database");
    });

Lab.Check("Hai request chen nhau: một nhận, một báo đã nhận",
    "Cả hai cùng thấy chưa có phiếu rồi cùng lưu. Unique index chặn request sau bằng DbUpdateException, code phải dịch lỗi đó thành AlreadyClaimed.",
    async () =>
    {
        using var lab = NewDb();
        await using var db = Raced(lab, 7, 1);
        Expect.Equal(ClaimResult.AlreadyClaimed, await new PromoService(db).ClaimAsync(7, 1), "request đến sau");
        Expect.Equal(1, Rows(lab), "số phiếu trong database");
    });

Lab.Check("Chương trình không tồn tại thì vẫn là lỗi",
    "Sai foreign key cũng là DbUpdateException. Bắt hết mọi DbUpdateException thì khách được báo là đã nhận phiếu, trong khi không có phiếu nào. Lọc theo SqliteExtendedErrorCode.",
    async () =>
    {
        using var lab = NewDb();
        await using var db = lab.New();
        await Expect.ThrowsAsync<DbUpdateException>(() => new PromoService(db).ClaimAsync(7, 999), "nhận phiếu của chương trình 999");
    });

Lab.Check("DbContext vẫn dùng được sau khi gặp trùng",
    "Entity lưu hỏng vẫn nằm trong context ở trạng thái Added, và lần lưu kế tiếp lại chèn nó. Gỡ nó ra bằng EntityState.Detached.",
    async () =>
    {
        using var lab = NewDb();
        await using var db = Raced(lab, 7, 1);
        var service = new PromoService(db);
        await service.ClaimAsync(7, 1);
        Expect.Equal(ClaimResult.Claimed, await service.ClaimAsync(7, 2), "nhận phiếu của chương trình khác bằng cùng DbContext");
        Expect.Equal(2, Rows(lab), "số phiếu trong database");
    });

Lab.Check("Gặp trùng không làm mất thay đổi khác đang chờ lưu",
    "ChangeTracker.Clear() gỡ cả những thứ không liên quan. Chỉ gỡ đúng phiếu vừa bị từ chối.",
    async () =>
    {
        using var lab = NewDb();
        await using var db = Raced(lab, 7, 1);
        (await db.Campaigns.SingleAsync(c => c.Id == 2)).Name = "Hè rực rỡ";
        await new PromoService(db).ClaimAsync(7, 1);
        await db.SaveChangesAsync();
        Expect.Equal("Hè rực rỡ", lab.Read(d => d.Campaigns.Single(c => c.Id == 2).Name), "tên chương trình sau khi lưu");
    });

Lab.Done();
`,
          solution: cs`using Microsoft.Data.Sqlite;

public class PromoService(PromoDb db)
{
    public async Task<ClaimResult> ClaimAsync(int customerId, int campaignId, CancellationToken ct = default)
    {
        // Kiểm trước cho trường hợp thường gặp, đỡ phải đi qua exception
        if (await db.Claims.AnyAsync(c => c.CustomerId == customerId && c.CampaignId == campaignId, ct))
            return ClaimResult.AlreadyClaimed;

        var claim = new Claim { CustomerId = customerId, CampaignId = campaignId };
        db.Claims.Add(claim);
        try
        {
            await db.SaveChangesAsync(ct);
            return ClaimResult.Claimed;
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            db.Entry(claim).State = EntityState.Detached;
            return ClaimResult.AlreadyClaimed;
        }
    }

    // SQL Server: SqlException.Number là 2601 hoặc 2627. PostgreSQL: SqlState "23505"
    private static bool IsUniqueViolation(DbUpdateException ex) =>
        ex.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 };
}
`,
          hints: [
            "Bọc `SaveChangesAsync` bằng `try/catch (DbUpdateException ex) when (…)`. Điều kiện nhìn vào `ex.InnerException`, với SQLite đó là `SqliteException` trong namespace `Microsoft.Data.Sqlite`.",
            "Mã lỗi trùng unique là `SqliteExtendedErrorCode: 2067`. Giữ `claim` trong một biến để trong khối catch gỡ đúng nó ra bằng `db.Entry(claim).State = EntityState.Detached`.",
          ],
          debrief: "Với InMemory provider, bản đề bài vượt qua mọi test: không có unique index thì hai phiếu cùng được lưu mà không ai hay. Chỉ cần một database biết ràng buộc là lỗi lộ ra. Lệnh `AnyAsync` ở đầu giờ chỉ là tối ưu; bỏ nó đi code vẫn đúng.",
        },
        {
          type: "csharp",
          requires: "ef",
          unit: true,
          title: "Viết integration test trên SQLite",
          minutes: 25,
          brief: [
            "Vẫn nghiệp vụ phiếu khuyến mãi, lần này bạn viết test. Bài chấm đưa vào `create`, tạo `IPromoService` từ một `PromoDb`.",
            "Viết `ClaimTests` chạy trên SQLite in-memory: tự mở connection, tạo bảng, nạp chương trình, dọn trong `Dispose`. Test xanh với bản đúng và bắt được từng bản cài lỗi:",
            "- Nhận lần đầu: trả `Claimed` và có đúng một dòng trong database.",
            "- Nhận lần hai cùng chương trình: `AlreadyClaimed`. Chương trình khác, hoặc khách khác, thì vẫn nhận được.",
            "- Request khác chen vào ngay trước lúc lưu: `AlreadyClaimed`. Dùng `db.BeforeSave` để dựng tình huống này.",
            "- Sau khi gặp trùng, cùng DbContext đó nhận tiếp được phiếu khác.",
            "- Chương trình không tồn tại: ném `DbUpdateException`.",
          ],
          given: cs`public class Campaign
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
}

public class Claim
{
    public int Id { get; set; }
    public int CustomerId { get; set; }
    public int CampaignId { get; set; }
}

public class PromoDb(DbContextOptions<PromoDb> options) : DbContext(options)
{
    public DbSet<Campaign> Campaigns => Set<Campaign>();
    public DbSet<Claim> Claims => Set<Claim>();

    // Chạy một lần, ngay trước khi lưu. Dùng để giả lập một request khác chen vào
    public Func<Task>? BeforeSave { get; set; }

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Claim>().HasIndex(c => new { c.CustomerId, c.CampaignId }).IsUnique();
        model.Entity<Claim>().HasOne<Campaign>().WithMany().HasForeignKey(c => c.CampaignId);
    }

    public override async Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        if (BeforeSave is { } hook) { BeforeSave = null; await hook(); }
        return await base.SaveChangesAsync(ct);
    }
}

public enum ClaimResult { Claimed, AlreadyClaimed }

public interface IPromoService
{
    Task<ClaimResult> ClaimAsync(int customerId, int campaignId);
}

public delegate IPromoService PromoFactory(PromoDb db);
`,
          starter: cs`using Microsoft.Data.Sqlite;
using Xunit;

public class ClaimTests : IDisposable
{
    private readonly PromoFactory _create;
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    public ClaimTests(PromoFactory create)
    {
        _create = create;
        _connection.Open();
        // Còn thiếu: tạo bảng và nạp chương trình khuyến mãi
    }

    private PromoDb NewDb() => new(new DbContextOptionsBuilder<PromoDb>().UseSqlite(_connection).Options);

    public void Dispose() => _connection.Dispose();

    [Fact]
    public async Task FirstClaim_IsAccepted()
    {
        await using var db = NewDb();
        Assert.Equal(ClaimResult.Claimed, await _create(db).ClaimAsync(7, 1));
    }
}
`,
          tests: cs`using Microsoft.Data.Sqlite;

static PromoFactory Version(string bug = "") => db => new Promo(db, bug);

static void MustBeGreen()
{
    var results = MiniUnit.Run(typeof(ClaimTests), Version());
    Expect.True(results.Count > 0, "Chưa có test nào. Method test phải public và có [Fact] hoặc [Theory]");
    var red = results.FirstOrDefault(r => !r.Passed);
    if (red is not null) Expect.Fail($"{red.Name} đỏ với bản đúng: {red.Error}");
}

static void Catch(string bug)
{
    MustBeGreen();
    var results = MiniUnit.Run(typeof(ClaimTests), Version(bug));
    Expect.True(results.Any(r => !r.Passed), $"Cả {results.Count} test vẫn xanh với bản cài lỗi này");
}

Lab.Check("Mọi test xanh với bản đúng",
    "Lỗi 'no such table' nghĩa là chưa gọi EnsureCreated. Lỗi FOREIGN KEY nghĩa là chưa nạp chương trình khuyến mãi mà phiếu trỏ tới.",
    MustBeGreen, 20000);

Lab.Check("Bắt được bản quên lưu",
    "Giá trị trả về Claimed chưa chứng minh dữ liệu đã xuống database. Mở DbContext mới rồi đếm số dòng.",
    () => Catch("no-save"), 20000);

Lab.Check("Bắt được bản không xử lý tranh chấp",
    "Gọi ClaimAsync hai lần liên tiếp không tạo ra tranh chấp, vì lần sau thấy dữ liệu của lần trước. Dùng BeforeSave để chèn một phiếu giống hệt từ DbContext khác.",
    () => Catch("no-catch"), 20000);

Lab.Check("Bắt được bản gọi mọi lỗi là trùng",
    "Nhận phiếu của chương trình không tồn tại và kiểm rằng DbUpdateException đi ra ngoài.",
    () => Catch("catch-all"), 20000);

Lab.Check("Bắt được bản mỗi khách chỉ nhận được một phiếu trong đời",
    "Một khách nhận hai chương trình khác nhau thì cả hai lần đều phải được.",
    () => Catch("customer-only"), 20000);

Lab.Check("Bắt được bản mỗi chương trình chỉ có một phiếu",
    "Hai khách khác nhau nhận cùng một chương trình thì cả hai đều phải được.",
    () => Catch("campaign-only"), 20000);

Lab.Check("Bắt được bản để lại phiếu hỏng trong DbContext",
    "Sau tình huống tranh chấp, dùng tiếp chính DbContext và service đó để nhận phiếu của chương trình khác.",
    () => Catch("dirty-context"), 20000);

Lab.Done();

// bug rỗng là bản đúng
sealed class Promo(PromoDb db, string bug) : IPromoService
{
    public async Task<ClaimResult> ClaimAsync(int customerId, int campaignId)
    {
        if (await db.Claims.AnyAsync(c => (c.CustomerId == customerId || bug == "campaign-only") && (c.CampaignId == campaignId || bug == "customer-only")))
            return ClaimResult.AlreadyClaimed;
        var claim = new Claim { CustomerId = customerId, CampaignId = campaignId };
        db.Claims.Add(claim);
        if (bug == "no-save") return ClaimResult.Claimed;
        try { await db.SaveChangesAsync(); return ClaimResult.Claimed; }
        catch (DbUpdateException ex) when (bug != "no-catch" && (bug == "catch-all" || ex.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 }))
        {
            if (bug != "dirty-context") db.Entry(claim).State = EntityState.Detached;
            return ClaimResult.AlreadyClaimed;
        }
    }
}
`,
          solution: cs`using Microsoft.Data.Sqlite;
using Xunit;

public class ClaimTests : IDisposable
{
    private readonly PromoFactory _create;
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    public ClaimTests(PromoFactory create)
    {
        _create = create;
        _connection.Open();   // database sống cùng connection này
        using var db = NewDb();
        db.Database.EnsureCreated();
        db.Campaigns.AddRange(new Campaign { Id = 1, Name = "Tết" }, new Campaign { Id = 2, Name = "Hè" });
        db.SaveChanges();
    }

    private PromoDb NewDb() => new(new DbContextOptionsBuilder<PromoDb>().UseSqlite(_connection).Options);

    public void Dispose() => _connection.Dispose();

    // Mỗi lời gọi một DbContext, giống mỗi request
    private async Task<ClaimResult> Claim(int customerId, int campaignId)
    {
        await using var db = NewDb();
        return await _create(db).ClaimAsync(customerId, campaignId);
    }

    [Fact]
    public async Task FirstClaim_IsSaved()
    {
        Assert.Equal(ClaimResult.Claimed, await Claim(7, 1));

        await using var db = NewDb();
        var row = Assert.Single(await db.Claims.ToListAsync());
        Assert.Equal((7, 1), (row.CustomerId, row.CampaignId));
    }

    [Fact]
    public async Task SecondClaim_SameCampaign_IsRejected()
    {
        await Claim(7, 1);
        Assert.Equal(ClaimResult.AlreadyClaimed, await Claim(7, 1));
    }

    [Fact]
    public async Task OtherCampaignOrOtherCustomer_IsAccepted()
    {
        await Claim(7, 1);
        Assert.Equal(ClaimResult.Claimed, await Claim(7, 2));
        Assert.Equal(ClaimResult.Claimed, await Claim(8, 1));
    }

    [Fact]
    public async Task RaceBeforeSave_IsRejected_AndContextStaysUsable()
    {
        await using var db = NewDb();
        db.BeforeSave = async () =>
        {
            await using var other = NewDb();
            other.Claims.Add(new Claim { CustomerId = 7, CampaignId = 1 });
            await other.SaveChangesAsync();
        };
        var sut = _create(db);

        Assert.Equal(ClaimResult.AlreadyClaimed, await sut.ClaimAsync(7, 1));
        Assert.Equal(ClaimResult.Claimed, await sut.ClaimAsync(7, 2));
    }

    [Fact]
    public async Task UnknownCampaign_IsAnError() =>
        await Assert.ThrowsAsync<DbUpdateException>(() => Claim(7, 999));
}
`,
          hints: [
            "Trong constructor, sau `Open()`: tạo một `PromoDb`, gọi `Database.EnsureCreated()`, thêm chương trình 1 và 2 rồi `SaveChanges()`.",
            "Dựng tranh chấp: đặt `db.BeforeSave` là một hàm async mở `NewDb()` khác, thêm phiếu (7, 1) và lưu. Sau đó gọi `ClaimAsync(7, 1)` trên `db`.",
          ],
          debrief: "Test tranh chấp là test có giá trị nhất ở đây và cũng là test hay bị bỏ qua nhất, vì gọi hai lần liên tiếp trông có vẻ đã đủ. Nhớ hỏi: hai request chen nhau ở đúng chỗ xấu nhất thì sao. Test này trên SQLite nhanh và bắt được ràng buộc, nhưng mã lỗi 2067 là của SQLite. Muốn chắc nhánh `2601/2627` chạy đúng thì phải có test trên SQL Server thật.",
        },
      ],
      recall: [
        {
          q: "Test với SQLite in-memory báo “no such table: Orders”, dù đã gọi `EnsureCreated()` ở constructor. Nguyên nhân hay gặp nhất?",
          options: [
            { t: "Connection bị đóng giữa hai DbContext nên database biến mất", ok: true, why: "Database `:memory:` chỉ sống cùng connection. Truyền chuỗi kết nối thay vì một connection đang mở là mỗi context có một database trống." },
            { t: "SQLite không hỗ trợ tạo bảng từ model của EF Core", why: "`EnsureCreated` tạo đủ bảng, index và foreign key trên SQLite." },
            { t: "Tên bảng trong SQLite phân biệt hoa thường", why: "SQLite không phân biệt hoa thường với tên bảng." },
            { t: "Phải chạy migration, `EnsureCreated` chỉ dùng cho SQL Server", why: "`EnsureCreated` chạy với mọi provider quan hệ. Nó chỉ không dùng chung được với migration." },
          ],
        },
        {
          q: "Bộ test chạy trên SQLite xanh hết. Lỗi nào vẫn có thể xuất hiện trên SQL Server?",
          options: [
            { t: "`An@x.vn` và `an@x.vn` bị báo trùng khi đăng ký", ok: true, why: "SQLite phân biệt hoa thường nên coi là hai email. SQL Server với collation mặc định thì coi là một, và unique index sẽ chặn." },
            { t: "Hai dòng trùng khóa unique cùng được lưu", why: "SQLite có kiểm unique index, nên test đã bắt được lỗi này." },
            { t: "Đơn hàng trỏ tới khách không tồn tại vẫn được lưu", why: "SQLite qua EF Core có bật kiểm foreign key." },
            { t: "Dữ liệu vẫn còn sau khi rollback transaction", why: "SQLite có transaction thật. InMemory mới là provider bỏ qua transaction." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-junior-testing",
    title: "Bộ test cho engine giảm giá",
    goal: "Viết từ đầu một bộ test cho phần tính tiền, đủ chặt để bắt 9 bản cài lỗi, rồi review một bộ test xanh nhưng gần như vô dụng.",
    master: ["M1", "M5"],
    minutes: 95,
    brief: [
      "Tháng trước cửa hàng mất 80 triệu vì một lỗi ở mốc giảm giá mà không test nào thấy. Trước khi ai được sửa engine tính tiền, nhóm cần một bộ test đáng tin.",
      "Bạn không được xem code của engine, chỉ có yêu cầu nghiệp vụ. Giống như khi viết test cho một module do người khác phụ trách.",
    ],
    parts: [
      {
        type: "csharp",
        unit: true,
        title: "Viết PricingTests",
        minutes: 65,
        brief: [
          "`IPricing.Calculate(cart)` trả về `Bill` gồm tạm tính, tiền giảm và tổng phải trả. Yêu cầu nghiệp vụ:",
          "- `Subtotal` là tổng đơn giá nhân số lượng. Giỏ trống thì cả ba số đều bằng 0.",
          "- Khách `Silver` giảm 5%, `Gold` giảm 10%, tính trên `Subtotal`.",
          "- `Subtotal` từ 1.000.000đ trở lên thì giảm thêm 50.000đ.",
          "- Mã giảm giá còn hạn thì giảm thêm `Percent` phần trăm, cũng tính trên `Subtotal`. Đúng thời điểm `ExpiresAt` là đã hết hạn. Mã không tồn tại hoặc hết hạn thì bỏ qua, không báo lỗi.",
          "- Tổng tiền giảm không quá 30% của `Subtotal`.",
          "- `Discount` làm tròn tới đồng, phần lẻ 0,5 làm tròn lên. `Total = Subtotal - Discount`.",
          "- Có dòng nào số lượng từ 0 trở xuống thì ném `ArgumentException`.",
          "Viết `PricingTests` cùng những đồ giả bạn cần. Bộ test phải xanh với bản đúng và bắt được cả 9 bản cài lỗi. Hãy viết từ yêu cầu trước, đừng mở tab Tests để xem bản lỗi.",
        ],
        given: cs`public enum Tier { Regular, Silver, Gold }

public record CartLine(string Sku, decimal UnitPrice, int Quantity);

public record Cart(Tier Tier, IReadOnlyList<CartLine> Lines, string? CouponCode = null);

public record Coupon(string Code, decimal Percent, DateTimeOffset ExpiresAt);

public record Bill(decimal Subtotal, decimal Discount, decimal Total);

public interface ICouponBook
{
    Coupon? Find(string code);
}

public interface IPricing
{
    Bill Calculate(Cart cart);
}

public delegate IPricing PricingFactory(ICouponBook coupons, TimeProvider clock);
`,
        starter: cs`using Xunit;

public class PricingTests(PricingFactory create)
{
    [Fact]
    public void RegularCustomer_SmallCart_PaysFullPrice()
    {
        var sut = create(new NoCoupons(), TimeProvider.System);

        var bill = sut.Calculate(new Cart(Tier.Regular, [new CartLine("A", 100_000m, 1)]));

        Assert.Equal(new Bill(100_000m, 0m, 100_000m), bill);
    }
}

public class NoCoupons : ICouponBook
{
    public Coupon? Find(string code) => null;
}
`,
        tests: cs`static PricingFactory Version(string bug = "") => (coupons, clock) => new Engine(coupons, clock, bug);

static void MustBeGreen()
{
    var results = MiniUnit.Run(typeof(PricingTests), Version());
    Expect.True(results.Count > 0, "Chưa có test nào. Method test phải public và có [Fact] hoặc [Theory]");
    var red = results.FirstOrDefault(r => !r.Passed);
    if (red is not null) Expect.Fail($"{red.Name} đỏ với bản đúng: {red.Error}");
}

static void Catch(string bug)
{
    MustBeGreen();
    var results = MiniUnit.Run(typeof(PricingTests), Version(bug));
    Expect.True(results.Any(r => !r.Passed), $"Cả {results.Count} test vẫn xanh với bản cài lỗi này");
}

Lab.Check("Mọi test xanh với bản đúng",
    "Test đỏ ở đây nghĩa là bạn tính tay sai hoặc hiểu khác yêu cầu. Đọc thông báo, tính lại từng bước trên giấy.",
    MustBeGreen);

Lab.Check("Bản lỗi 1: quên nhân số lượng",
    "Cần ít nhất một dòng hàng có số lượng lớn hơn 1.",
    () => Catch("ignore-quantity"));

Lab.Check("Bản lỗi 2: nhầm mức giảm theo hạng",
    "Mỗi hạng khách cần một test riêng với con số cụ thể.",
    () => Catch("silver-as-gold"));

Lab.Check("Bản lỗi 3: sai ở đúng mốc 1.000.000đ",
    "Yêu cầu ghi “từ 1.000.000đ trở lên”. Test phải đứng đúng ở con số đó.",
    () => Catch("threshold"));

Lab.Check("Bản lỗi 4: sai ở đúng lúc mã hết hạn",
    "Đặt đồng hồ giả đúng bằng ExpiresAt.",
    () => Catch("expiry-boundary"));

Lab.Check("Bản lỗi 5: xem giờ của máy thay vì giờ được đưa vào",
    "Mã phải còn hạn hoặc hết hạn theo đồng hồ giả. Dùng những thời điểm cách xa ngày hôm nay để hai đồng hồ cho hai kết quả khác nhau.",
    () => Catch("system-clock"));

Lab.Check("Bản lỗi 6: không chặn ở mức 30%",
    "Cộng hạng khách với một mã giảm giá lớn để vượt 30%.",
    () => Catch("no-cap"));

Lab.Check("Bản lỗi 7: mã giảm giá tính trên số tiền đã trừ hạng khách",
    "Cần một test vừa có hạng vừa có mã giảm giá mà chưa chạm mức 30%.",
    () => Catch("compound"));

Lab.Check("Bản lỗi 8: làm tròn 0,5 xuống số chẵn",
    "Math.Round mặc định làm tròn 0,5 về số chẵn gần nhất: 4,5 thành 4. Chọn giá sao cho tiền giảm có phần lẻ đúng 0,5 đứng sau một số chẵn.",
    () => Catch("bankers-rounding"));

Lab.Check("Bản lỗi 9: cho qua dòng có số lượng 0",
    "Yêu cầu ghi “từ 0 trở xuống”. Kiểm cả 0, không chỉ số âm.",
    () => Catch("zero-quantity"));

Lab.Done();

// bug rỗng là bản đúng
sealed class Engine(ICouponBook coupons, TimeProvider clock, string bug) : IPricing
{
    public Bill Calculate(Cart cart)
    {
        if (cart.Lines.Any(l => bug == "zero-quantity" ? l.Quantity < 0 : l.Quantity <= 0)) throw new ArgumentException("Số lượng phải lớn hơn 0.");

        var subtotal = cart.Lines.Sum(l => l.UnitPrice * (bug == "ignore-quantity" ? 1 : l.Quantity));
        var tier = cart.Tier switch { Tier.Gold => 0.10m, Tier.Silver => bug == "silver-as-gold" ? 0.10m : 0.05m, _ => 0m };
        var discount = subtotal * tier;

        if (cart.CouponCode is { } code && coupons.Find(code) is { } coupon)
        {
            var now = bug == "system-clock" ? DateTimeOffset.UtcNow : clock.GetUtcNow();
            if (bug == "expiry-boundary" ? now <= coupon.ExpiresAt : now < coupon.ExpiresAt)
                discount += (bug == "compound" ? subtotal - discount : subtotal) * coupon.Percent / 100m;
        }
        if (bug == "threshold" ? subtotal > 1_000_000m : subtotal >= 1_000_000m) discount += 50_000m;
        if (bug != "no-cap") discount = Math.Min(discount, subtotal * 0.30m);

        discount = Math.Round(discount, 0, bug == "bankers-rounding" ? MidpointRounding.ToEven : MidpointRounding.AwayFromZero);
        return new Bill(subtotal, discount, subtotal - discount);
    }
}
`,
        solution: cs`using Xunit;

public class PricingTests
{
    // Cách xa ngày hôm nay về cả hai phía, để đồng hồ của máy không thể tình cờ cho kết quả đúng
    private static readonly DateTimeOffset Past = new(2001, 1, 1, 0, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset Future = new(2099, 1, 1, 0, 0, 0, TimeSpan.Zero);

    private readonly FixedClock _clock = new() { Now = Past };
    private readonly FakeCoupons _coupons = new();
    private readonly IPricing _sut;

    public PricingTests(PricingFactory create) => _sut = create(_coupons, _clock);

    private Bill Calculate(Tier tier, decimal price, int quantity = 1, string? coupon = null) =>
        _sut.Calculate(new Cart(tier, [new CartLine("A", price, quantity)], coupon));

    [Fact]
    public void EmptyCart_IsZero() =>
        Assert.Equal(new Bill(0m, 0m, 0m), _sut.Calculate(new Cart(Tier.Gold, [])));

    [Fact]
    public void Subtotal_SumsPriceTimesQuantity()
    {
        var bill = _sut.Calculate(new Cart(Tier.Regular, [new CartLine("A", 100_000m, 2), new CartLine("B", 30_000m, 3)]));
        Assert.Equal(new Bill(290_000m, 0m, 290_000m), bill);
    }

    [Theory]
    [InlineData(Tier.Regular, 0)]
    [InlineData(Tier.Silver, 10_000)]
    [InlineData(Tier.Gold, 20_000)]
    public void Tier_DiscountOn200k(Tier tier, int discount) =>
        Assert.Equal((decimal)discount, Calculate(tier, 200_000m).Discount);

    [Theory]
    [InlineData(999_999, 0)]
    [InlineData(1_000_000, 50_000)]
    public void BigOrder_ExtraDiscountFromOneMillion(int subtotal, int discount) =>
        Assert.Equal((decimal)discount, Calculate(Tier.Regular, subtotal).Discount);

    [Theory]
    [InlineData(-1, 20_000)]
    [InlineData(0, 0)]        // đúng lúc hết hạn
    [InlineData(1, 0)]
    public void Coupon_AroundExpiry(int secondsAfterExpiry, int discount)
    {
        _coupons.Add(new Coupon("TET", 10m, Past));
        _clock.Now = Past.AddSeconds(secondsAfterExpiry);
        Assert.Equal((decimal)discount, Calculate(Tier.Regular, 200_000m, coupon: "TET").Discount);
    }

    [Fact]
    public void Coupon_UsesTheGivenClock()
    {
        _coupons.Add(new Coupon("TET", 10m, Future));
        _clock.Now = Future.AddDays(1);
        Assert.Equal(0m, Calculate(Tier.Regular, 200_000m, coupon: "TET").Discount);
    }

    [Fact]
    public void UnknownCoupon_IsIgnored() =>
        Assert.Equal(0m, Calculate(Tier.Regular, 200_000m, coupon: "KHONG-CO").Discount);

    [Fact]
    public void TierAndCoupon_BothApplyToSubtotal()
    {
        _coupons.Add(new Coupon("TET", 10m, Future));
        // 10% hạng Gold + 10% mã, cùng tính trên 200.000
        Assert.Equal(new Bill(200_000m, 40_000m, 160_000m), Calculate(Tier.Gold, 200_000m, coupon: "TET"));
    }

    [Fact]
    public void Discount_NeverExceeds30Percent()
    {
        _coupons.Add(new Coupon("SOC", 50m, Future));
        Assert.Equal(new Bill(200_000m, 60_000m, 140_000m), Calculate(Tier.Gold, 200_000m, coupon: "SOC"));
    }

    [Fact]
    public void Discount_HalfDong_RoundsUp() =>
        // 5% của 90 là 4,5
        Assert.Equal(new Bill(90m, 5m, 85m), Calculate(Tier.Silver, 90m));

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void NonPositiveQuantity_Throws(int quantity) =>
        Assert.Throws<ArgumentException>(() => Calculate(Tier.Regular, 100_000m, quantity));
}

public class FixedClock : TimeProvider
{
    public DateTimeOffset Now { get; set; }
    public override DateTimeOffset GetUtcNow() => Now;
}

public class FakeCoupons : ICouponBook
{
    private readonly Dictionary<string, Coupon> _all = new();
    public void Add(Coupon coupon) => _all[coupon.Code] = coupon;
    public Coupon? Find(string code) => _all.GetValueOrDefault(code);
}
`,
        hints: [
          "Đi từng gạch đầu dòng của yêu cầu. Gạch nào có con số thì viết test đứng đúng ở con số đó, và một test ngay cạnh.",
        ],
        debrief: "So bộ test của bạn với lời giải ở ba điểm: con số kỳ vọng có được tính tay và ghi thẳng ra không (đừng viết lại công thức trong test), mỗi test đỏ có cho biết ngay luật nào hỏng không, và bạn có thử tự thêm một bản lỗi thứ 10 không. Ví dụ: áp mức 30% trước khi cộng 50.000đ. Bộ test của bạn có bắt được không? Trong dự án thật, công cụ Stryker.NET tự sinh các bản lỗi như vậy.",
      },
      {
        type: "steps",
        title: "Review một bộ test luôn xanh",
        minutes: 30,
        brief: [
          "Bộ test này do AI viết cho `InvoiceService`: hạn thanh toán 30 ngày sau ngày tạo, VAT 10%, tạo xong gửi mail cho khách, trả tiền hóa đơn không tồn tại thì ném `KeyNotFoundException`, hủy hóa đơn đổi trạng thái sang `Canceled`.",
          "Độ phủ dòng lệnh là 95%, pipeline xanh. Tháng trước vẫn có ba lỗi lọt ra production.",
        ],
        code: {
          lang: "csharp",
          text: cs`public class InvoiceServiceTests
{
    private static readonly FakeInvoiceRepo Repo = new();
    private readonly Mock<IMailer> _mailer = new();
    private readonly InvoiceService _sut;

    public InvoiceServiceTests() => _sut = new InvoiceService(Repo, _mailer.Object);

    [Fact]
    public void Create_SetsDueDate()
    {
        var invoice = _sut.Create("KH1", 500_000m);
        Assert.Equal(DateTime.Now.AddDays(30).Date, invoice.DueDate);
    }

    [Fact]
    public void Create_AddsVat()
    {
        var invoice = _sut.Create("KH1", 100_000m);
        Assert.Equal(100_000m * (1 + InvoiceService.VatRate), invoice.Total);
    }

    [Fact]
    public void Create_SendsMail()
    {
        _sut.Create("KH1", 100_000m);
        _mailer.Verify(m => m.Send(It.IsAny<string>(), It.IsAny<string>()), Times.Once);
    }

    [Fact]
    public async Task Pay_UnknownInvoice_Throws()
    {
        await Task.Yield();
        Assert.ThrowsAsync<KeyNotFoundException>(() => _sut.PayAsync(999));
    }

    [Fact]
    public void Cancel_ChangesStatus()
    {
        var invoice = _sut.Create("KH1", 100_000m);
        try { _sut.Cancel(invoice.Id); } catch (Exception) { }
        Assert.NotNull(invoice);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Create_NonPositiveAmount_Throws(int amount) =>
        Assert.Throws<ArgumentException>(() => _sut.Create("KH1", amount));
}`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng làm bộ test chập chờn hoặc không bắt được lỗi. Có sáu chỗ.",
            lines: [
              { at: "private static readonly FakeInvoiceRepo", label: "Kho dữ liệu static", why: "Hóa đơn của test này còn nguyên khi test khác chạy. Thêm một test đếm số hóa đơn là bắt đầu chập chờn." },
              { at: "DateTime.Now.AddDays(30).Date", label: "Phụ thuộc đồng hồ của máy", why: "Đỏ khi chạy sát nửa đêm, và không bao giờ kiểm được mốc cuối tháng hay múi giờ. Đưa `TimeProvider` vào service." },
              { at: "InvoiceService.VatRate", label: "Tính kỳ vọng bằng chính hằng số của code", why: "Ai đó sửa nhầm `VatRate` thành 0,01 thì cả hai vế cùng đổi và test vẫn xanh. Ghi thẳng con số: 110.000." },
              { at: "It.IsAny<string>(), It.IsAny<string>()", label: "Không kiểm gửi cho ai", why: "Gửi hóa đơn của khách này cho khách khác thì test vẫn xanh. Kiểm đúng địa chỉ và tiêu đề." },
              { at: "Assert.ThrowsAsync<KeyNotFoundException>", label: "Quên await", why: "`ThrowsAsync` trả về một Task. Không `await` thì test kết thúc trước khi có kết quả, và luôn xanh dù `PayAsync` không ném gì." },
              { at: ["try { _sut.Cancel(invoice.Id); }", "Assert.NotNull(invoice);"], label: "Nuốt lỗi rồi kiểm điều luôn đúng", why: "`Cancel` có ném lỗi hay không làm gì cả thì test vẫn xanh. Phải kiểm trạng thái đã thành `Canceled`." },
            ],
            decoys: [
              { at: "private readonly Mock<IMailer> _mailer", why: "Field thường, mỗi test có một mock mới. Không có vấn đề." },
              { at: "Assert.Throws<ArgumentException>", why: "Test này tốt: kiểm đúng hai giá trị ở mốc 0, và không cần `await` vì `Create` là hàm đồng bộ." },
              { at: "public InvoiceServiceTests() =>", why: "Dựng `_sut` trong constructor là đúng cách của xUnit." },
              { at: "await Task.Yield();", why: "Dòng thừa, được thêm vào để compiler không cảnh báo method async thiếu `await`. Bản thân nó không gây lỗi; vấn đề là dòng ngay dưới." },
            ],
            maxWrong: 1,
          },
          {
            kind: "number",
            q: "Bạn chạy mutation testing. Công cụ sinh 40 bản lỗi, trong đó 4 bản có hành vi giống hệt bản gốc nên không test nào phân biệt được. Bộ test bắt được 18 bản. Điểm mutation là bao nhiêu phần trăm, tính trên số bản có thể bắt được?",
            unit: "%",
            answer: 50,
            tolerance: 0.6,
            why: "Loại 4 bản tương đương: 40 - 4 = 36 bản có thể bắt. Bắt được 18: 18 / 36 = 50%. Tức là một nửa số lỗi kiểu này sẽ lọt, dù độ phủ dòng lệnh là 95%.",
            traps: [
              { value: 45, tolerance: 0.6, why: "Bạn chia cho cả 40 bản. 4 bản tương đương không phải lỗi, nên không tính vào mẫu số." },
              { value: 55, tolerance: 0.7, why: "Bạn cộng 4 bản tương đương vào số đã bắt được. Không test nào bắt được chúng cả, phải bỏ khỏi cả tử lẫn mẫu." },
              { value: 95, tolerance: 0.6, why: "95% là độ phủ dòng lệnh, đo xem dòng nào đã được chạy qua chứ không đo xem lỗi có bị phát hiện không." },
            ],
          },
          {
            kind: "one",
            q: "Trưởng nhóm hỏi: độ phủ 95% mà sao vẫn lọt lỗi? Câu trả lời nào đúng?",
            options: [
              { t: "Độ phủ chỉ cho biết dòng nào đã chạy, không cho biết kết quả của dòng đó có được kiểm", ok: true, why: "`Cancel` được chạy qua nên tính là đã phủ, còn chuyện nó có đổi trạng thái không thì không ai hỏi." },
              { t: "Vì còn thiếu 5%, ba lỗi kia nằm đúng trong phần chưa được phủ", why: "Có thể trùng hợp, nhưng các test ở đây đã chạy qua VAT, mail và hủy mà vẫn không phát hiện được gì." },
              { t: "Vì đây là unit test, chỉ integration test mới bắt được lỗi trên production", why: "VAT sai hay hủy không đổi trạng thái là lỗi logic thuần, unit test viết đúng là bắt được." },
              { t: "Vì mock làm sai lệch độ phủ, bỏ hết mock đi thì con số 95% mới đáng tin", why: "Độ phủ đo code thật đã chạy. Vấn đề nằm ở các câu Assert, không nằm ở mock." },
            ],
          },
        ],
        debrief: "Khi nhận một bộ test do AI viết, thử làm hỏng code ở ba chỗ rồi chạy lại. Test vẫn xanh thì phần đó chưa được bảo vệ, bất kể độ phủ là bao nhiêu. Cách này mất năm phút và đáng tin hơn đọc từng dòng.",
      },
    ],
  },
};
