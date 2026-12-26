// Fresher · ASP.NET Core
const cs = String.raw;

export default {
  level: "fresher",
  topic: "aspnet",
  goal: "Viết được một API nhỏ nhận JSON không rơi trường nào, không lẫn dữ liệu giữa các người dùng, và chọn đúng vòng đời cho từng service. Chứng minh được bằng cách gọi HTTP đồng thời.",
  before: [
    "Dùng được `async`/`await` và `SemaphoreSlim`: module Async / Threading.",
    "Biết tài nguyên `IDisposable` phải được đóng, và ai tạo thì người đó dọn: bài dispose trong module C# & CLR.",
    "Đã gửi thử một request bằng trình duyệt, curl hoặc Postman, và biết JSON trông ra sao.",
  ],
  primer: {
    title: "Nền cần có: request, DI container và ba vòng đời",
    sections: [
      {
        h: "Một request đi qua những đâu",
        p: [
          "Client gửi method (`GET`, `POST`…), đường dẫn, các header và có thể có thân (body). **Kestrel**, web server nằm trong app của bạn, nhận lấy. Request đi qua một dãy **middleware** (ghi log, xác thực…), rồi tới **endpoint**: action của controller hoặc lambda của minimal API.",
          "ASP.NET Core đọc request và điền vào các tham số của endpoint. Việc này gọi là **binding**.",
        ],
        code: cs`app.MapPost("/orders/{id:int}/notes", async (
    int id,                                  // từ đường dẫn
    [FromHeader(Name = "X-User")] string user,   // từ header
    AddNote body,                            // từ JSON trong thân
    NoteService notes,                       // từ DI container
    CancellationToken ct) =>                 // báo khi client ngắt
{
    await notes.AddAsync(id, user, body.Text, ct);
    return Results.NoContent();              // 204
});`,
        after: ["Mã trả về là một phần của kết quả: 200 có dữ liệu, 204 xong và không có gì để trả, 400 client gửi sai, 404 không tìm thấy, 500 lỗi phía server."],
      },
      {
        h: "DI container làm gì",
        p: [
          "Trong `Program.cs`, bạn đăng ký: “khi ai cần `IClock` thì đưa `SystemClock`”. Class khác chỉ việc khai báo thứ mình cần trong constructor. Container nhìn constructor, tạo các object theo đúng thứ tự và đưa vào. Bạn không viết `new` cho service.",
          "Khi đăng ký, bạn cũng nói luôn object đó **sống bao lâu**. Hai trong ba bài của module này là lỗi do chọn sai chỗ này.",
        ],
        code: cs`builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddScoped<OrderService>();

public class OrderService(IClock clock) { … }    // container tự đưa clock vào`,
      },
      {
        h: "Ba vòng đời",
        table: {
          head: ["Đăng ký", "Container tạo mới khi", "Hợp với"],
          rows: [
            ["`AddSingleton`", "Một lần cho cả ứng dụng", "Cache dùng chung, cấu hình, service không giữ dữ liệu"],
            ["`AddScoped`", "Một lần cho mỗi request", "`DbContext`, service nghiệp vụ dùng DbContext"],
            ["`AddTransient`", "Mỗi lần có người xin", "Object nhẹ, không giữ gì"],
          ],
        },
        after: ["**Scope** là khoảng thời gian một object scoped được sống. ASP.NET Core mở một scope khi request tới, đóng khi request xong, và dispose mọi thứ được tạo trong đó."],
      },
      {
        h: "Server phục vụ nhiều người cùng lúc",
        p: ["Khi bạn tự thử trên máy, mỗi lúc chỉ có một request. Trên server thật có hàng trăm request chạy cùng một thời điểm, trên nhiều thread, trong **cùng một process**. Mọi thứ singleton hoặc `static` đều đang bị tất cả request đó cùng đụng vào."],
      },
    ],
    more: { t: "Hướng dẫn tạo minimal API đầu tiên của Microsoft", u: "https://learn.microsoft.com/aspnet/core/tutorials/min-web-api" },
  },

  lessons: {
    "f-json-binding": {
      can: "Tìm ra vì sao một trường JSON không vào được object, và cấu hình API để lần sau gửi sai tên hoặc thiếu trường là nhận 400 ngay.",
      master: ["M1"],
      minutes: 40,
      sections: [
        {
          h: "Hai nguyên nhân chồng lên nhau",
          p: [
            "Thứ nhất, `FullName` là **field**, không phải property. `System.Text.Json` mặc định chỉ nhìn thấy public property, cả khi đọc lẫn khi ghi. Vì vậy response cũng không có trường này.",
            "Thứ hai, tên không khớp. ASP.NET Core đổi tên property sang camelCase và so không phân biệt hoa thường. `full_name` có dấu gạch dưới nên không khớp với `FullName`. Sửa một nguyên nhân mà quên nguyên nhân kia thì vẫn mất dữ liệu.",
          ],
          table: {
            head: ["Client gửi", "Property `FullName { get; set; }` nhận được không"],
            rows: [
              ["`fullName`", "Có, đây là tên mặc định"],
              ["`FULLNAME`, `FullName`", "Có, vì so không phân biệt hoa thường"],
              ["`full_name`", "Không"],
              ["`full-name`", "Không"],
            ],
          },
        },
        {
          h: "Vì sao không có lỗi nào",
          p: ["Trường JSON không khớp với property nào thì bị bỏ qua. Property không có dữ liệu thì giữ giá trị mặc định. Cả hai đều là hành vi mặc định, nên API vẫn trả 200. Bạn phải tự bật phần báo lỗi."],
          table: {
            head: ["Muốn bắt", "Cách làm"],
            rows: [
              ["Client gửi trường lạ hoặc sai chính tả", "`UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow` (từ .NET 8)"],
              ["Thiếu chuỗi", "`[Required]`. Chuỗi rỗng cũng bị từ chối"],
              ["Thiếu số", "`[Required]` trên `int?`, hoặc từ khóa `required`, hoặc `[JsonRequired]`"],
              ["Số ngoài khoảng cho phép", "`[Range(1, 30000)]`"],
            ],
          },
        },
        {
          h: "Bẫy: [Required] trên int không bắt được gì",
          p: ["`int` không bao giờ null. Client quên gửi thì nó bằng 0, và `[Required]` thấy đã có giá trị nên cho qua. Đơn hàng số lượng 0 được lưu xuống. Dùng `int?` để phân biệt được “không gửi” với “gửi số 0”."],
        },
        {
          h: "Đổi tên ở một trường hay cả API",
          p: [
            "Một trường lạc loài thì gắn `[JsonPropertyName(\"full_name\")]`. Cả API dùng snake_case thì đặt `PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower` (từ .NET 8), áp dụng cho cả request lẫn response.",
            "API đã có client dùng thì đừng đổi quy tắc toàn cục. Mọi client đang gửi `fullName` sẽ hỏng cùng một lúc.",
          ],
        },
        {
          h: "Controller và minimal API cấu hình ở hai nơi",
          p: [
            "Controller đọc `AddControllers().AddJsonOptions(...)`. Minimal API đọc `ConfigureHttpJsonOptions(...)`. Cấu hình chỗ này không ảnh hưởng chỗ kia.",
            "Phần kiểm tra cũng khác. Controller có `[ApiController]` tự trả 400 khi `[Required]`, `[Range]` không đạt. Minimal API mặc định bỏ qua các attribute đó; .NET 10 có `builder.Services.AddValidation()` để bật. Riêng từ khóa `required` do serializer kiểm tra nên có tác dụng ở cả hai.",
          ],
        },
      ],
      fix: {
        title: "Property, tên khớp, và thiếu là báo",
        code: cs`public class CreateUserDto
{
    [Required] public string FullName { get; set; } = "";
    [Required, Range(1, 120)] public int? Age { get; set; }
}

builder.Services.AddControllers().AddJsonOptions(o =>
{
    o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower;
    o.JsonSerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
});`,
        why: [
          "Gửi `{\"ful_name\":\"An\"}` giờ nhận 400, và thân lỗi nói rõ trường `ful_name` không khớp với gì.",
          "`Disallow` khiến client mới gửi thêm trường cho phiên bản sau cũng bị từ chối. Hợp với API nội bộ và lúc phát triển; API công khai thì cân nhắc.",
        ],
      },
      mistakes: [
        { wrong: "Bật `IncludeFields = true` để field nhận được dữ liệu.", right: "Đổi field thành property. Validation, tài liệu OpenAPI và nhiều thư viện khác cũng chỉ làm việc với property." },
        { wrong: "Gọi `AddJsonOptions` rồi thắc mắc vì sao `app.MapPost` không đổi gì.", right: "Minimal API cần `ConfigureHttpJsonOptions`. Dùng cả hai kiểu endpoint thì cấu hình cả hai." },
        { wrong: "Thử API bằng cách nhìn mã 200.", right: "Gửi thiếu trường, sai tên trường, rồi nhìn dữ liệu đã lưu. Trường bị rơi không làm đổi mã trả về." },
      ],
      followUp: "Vì tên vẫn chưa khớp. `full_name` không khớp `FullName` nên property vẫn null. Khi project bật nullable, `string` không có dấu `?` được MVC coi như có `[Required]`, nên `[ApiController]` trả 400 “The FullName field is required”. Lỗi này là tin tốt: lúc còn là field thì dữ liệu mất im lặng, giờ API đã nói ra. Việc còn lại là làm cho tên khớp, bằng `[JsonPropertyName(\"full_name\")]` hoặc `JsonNamingPolicy.SnakeCaseLower`. Đừng thêm dấu `?` cho hết lỗi, vì như vậy là quay lại trạng thái mất dữ liệu im lặng.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "Đơn giao hàng không có tên người nhận",
          minutes: 20,
          brief: [
            "App mobile của hãng giao hàng gửi JSON kiểu snake_case. Tài xế nhận đơn không có tên người nhận, cân nặng bằng 0, và API vẫn trả 200. Controller cho sẵn và không cần sửa.",
            "Sửa `CreateShipment` và `ApiSetup.Configure` để:",
            "- Request và response đều dùng snake_case: `receiver_name`, `phone_number`, `weight_grams`, `note`.",
            "- Thiếu hoặc để trống `receiver_name`, `phone_number` thì trả 400.",
            "- Thiếu `weight_grams` thì trả 400. Giá trị hợp lệ từ 1 tới 30000.",
            "- `note` không bắt buộc.",
            "- Gửi trường API không biết (ví dụ gõ nhầm `reciever_name`) thì trả 400 và thân lỗi có nhắc tên trường đó.",
          ],
          given: cs`using Microsoft.AspNetCore.Mvc;

[ApiController]
[Route("shipments")]
public class ShipmentsController : ControllerBase
{
    // Trả lại đúng những gì server hiểu được
    [HttpPost]
    public IActionResult Create(CreateShipment request) => Ok(request);
}
`,
          starter: cs`using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using System.Text.Json.Serialization;

public class CreateShipment
{
    public string ReceiverName = "";
    public string PhoneNumber { get; set; } = "";
    public int WeightGrams { get; set; }
    public string? Note { get; set; }
}

public static class ApiSetup
{
    public static void Configure(IServiceCollection services)
    {
        services.AddControllers();
    }
}
`,
          tests: cs`await using var web = await LabWeb.StartAsync(b => ApiSetup.Configure(b.Services), app => app.MapControllers());

async Task Rejects(string json, string what)
{
    var r = await web.PostAsync("/shipments", json);
    Expect.True(r.Status == 400, what + ": cần 400, nhận được " + r.Status + " với thân " + r.Body);
}

Lab.Check("Nhận đủ bốn trường và trả về cùng kiểu tên",
    "Hai việc: ReceiverName đang là field nên serializer không thấy, và snake_case chưa khớp tên nào. Đặt PropertyNamingPolicy trong AddJsonOptions của AddControllers.",
    async () =>
    {
        var r = await web.PostAsync("/shipments", """{"receiver_name":"An","phone_number":"0901","weight_grams":500,"note":"gọi trước"}""");
        Expect.Equal(200, r.Status, "mã trả về");
        foreach (var part in new[] { "\"receiver_name\":\"An\"", "\"phone_number\":\"0901\"", "\"weight_grams\":500", "\"note\":" })
            Expect.Contains(part, r.Body, "thân trả về");
    });

Lab.Check("Không có note vẫn được",
    "string? là không bắt buộc. Đừng gắn [Required] cho mọi trường.",
    async () => Expect.Equal(200, (await web.PostAsync("/shipments", """{"receiver_name":"An","phone_number":"0901","weight_grams":500}""")).Status, "mã trả về khi không có note"));

Lab.Check("Thiếu hoặc để trống tên, số điện thoại thì 400",
    "Giá trị mặc định \"\" làm property không null, nên chỉ dựa vào nullable là chưa đủ. [Required] từ chối cả chuỗi rỗng.",
    async () =>
    {
        await Rejects("""{"phone_number":"0901","weight_grams":500}""", "Thiếu receiver_name");
        await Rejects("""{"receiver_name":"An","weight_grams":500}""", "Thiếu phone_number");
        await Rejects("""{"receiver_name":"","phone_number":"0901","weight_grams":500}""", "receiver_name rỗng");
    });

Lab.Check("Thiếu cân nặng thì 400, không phải 0 gram",
    "int không bao giờ null nên [Required] trên int luôn cho qua. Dùng int? kèm [Required], hoặc từ khóa required.",
    async () => await Rejects("""{"receiver_name":"An","phone_number":"0901"}""", "Thiếu weight_grams"));

Lab.Check("Cân nặng ngoài khoảng thì 400",
    "Dùng [Range(1, 30000)]. Cả hai đầu 1 và 30000 đều hợp lệ.",
    async () =>
    {
        foreach (var bad in new[] { "0", "-5", "30001" })
            await Rejects("{\"receiver_name\":\"An\",\"phone_number\":\"0901\",\"weight_grams\":" + bad + "}", "weight_grams = " + bad);
        foreach (var good in new[] { "1", "30000" })
            Expect.Equal(200, (await web.PostAsync("/shipments", "{\"receiver_name\":\"An\",\"phone_number\":\"0901\",\"weight_grams\":" + good + "}")).Status, "mã trả về khi weight_grams = " + good);
    });

Lab.Check("Gửi trường lạ thì bị báo ngay, có tên trường",
    "Mặc định trường lạ bị bỏ qua. Đặt UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow trong cùng AddJsonOptions.",
    async () =>
    {
        var r = await web.PostAsync("/shipments", """{"receiver_name":"An","phone_number":"0901","weight_grams":500,"reciever_note":"x"}""");
        Expect.Equal(400, r.Status, "mã trả về");
        Expect.Contains("reciever_note", r.Body, "thân lỗi");
    });

Lab.Done();
`,
          solution: cs`using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using System.Text.Json.Serialization;

public class CreateShipment
{
    [Required] public string ReceiverName { get; set; } = "";
    [Required] public string PhoneNumber { get; set; } = "";

    // int? để phân biệt "không gửi" với "gửi số 0"
    [Required, Range(1, 30000)] public int? WeightGrams { get; set; }

    public string? Note { get; set; }
}

public static class ApiSetup
{
    public static void Configure(IServiceCollection services)
    {
        services.AddControllers().AddJsonOptions(o =>
        {
            o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower;
            o.JsonSerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
        });
    }
}
`,
          hints: [
            "Bắt đầu với `ReceiverName`: so nó với ba dòng dưới, bạn thấy thiếu gì?",
            "`services.AddControllers().AddJsonOptions(o => { … })`. Bên trong, `o.JsonSerializerOptions` có `PropertyNamingPolicy` và `UnmappedMemberHandling`.",
            "Với cân nặng: `[Required, Range(1, 30000)] public int? WeightGrams { get; set; }`. Dấu `?` là phần quan trọng.",
          ],
          debrief: "Thân lỗi 400 của `[ApiController]` gọi là ProblemDetails, có danh sách trường sai để app mobile hiển thị. Đừng tự viết `if (dto.Name == null) return BadRequest()` cho từng trường. Các luật dùng nhiều trường cùng lúc, ví dụ hàng trên 20 kg bắt buộc có ghi chú, sẽ học ở bài validation chặng Junior.",
        },
      ],
      recall: [
        {
          q: "Client gửi `{\"name\":\"Trà\"}`, quên trường `price`. Property nào giúp API trả 400 trong controller có `[ApiController]`?",
          options: [
            { t: "`[Required] public decimal? Price { get; set; }`", ok: true, why: "Không gửi thì `Price` là null, `[Required]` thấy và trả 400." },
            { t: "`[Required] public decimal Price { get; set; }`", why: "`decimal` thiếu thì bằng 0. `[Required]` chỉ kiểm tra null nên cho qua." },
            { t: "`public decimal Price { get; set; }`", why: "Không có luật nào. Giá bằng 0 được lưu xuống." },
            { t: "`public decimal? Price { get; set; }`", why: "Dấu `?` nói rằng giá không bắt buộc, nên null được chấp nhận." },
          ],
        },
        {
          q: "API dùng minimal API. Bạn đã thêm đoạn dưới nhưng response vẫn là `unitPrice`. Vì sao?",
          code: cs`builder.Services.AddControllers().AddJsonOptions(o =>
    o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower);`,
          options: [
            { t: "Cấu hình này chỉ dành cho controller, minimal API đọc `ConfigureHttpJsonOptions`", ok: true, why: "Hai kiểu endpoint dùng hai bộ tùy chọn riêng. Đặt cùng giá trị trong `ConfigureHttpJsonOptions`." },
            { t: "`SnakeCaseLower` chỉ áp dụng khi đọc request, không áp dụng khi ghi response", why: "`PropertyNamingPolicy` áp dụng cho cả hai chiều. Vấn đề là nó đang đặt ở nhầm chỗ." },
            { t: "Phải gắn thêm `[JsonPropertyName]` cho từng property thì mới có tác dụng", why: "Attribute này thay thế cho policy ở từng trường, không phải điều kiện để policy chạy." },
            { t: "Trình duyệt đang giữ response cũ trong cache", why: "Có thể kiểm tra bằng curl, nhưng với API JSON mới thêm cấu hình thì sai chỗ đăng ký là nguyên nhân gần nhất." },
          ],
        },
      ],
    },

    "f-singleton-state": {
      can: "Chỉ ra dữ liệu nào của service đang bị mọi người dùng dùng chung, chuyển nó về đúng chủ, và chứng minh bằng nhiều người dùng cùng lúc.",
      master: ["M1", "M2"],
      minutes: 40,
      sections: [
        {
          h: "Một object cho cả thế giới",
          p: [
            "`AddSingleton<CartService>()` nghĩa là cả ứng dụng có đúng một `CartService`. Field `_items` vì vậy là đúng một danh sách. An thêm hàng, Bình mở giỏ ra là thấy hàng của An.",
            "Test một mình không bao giờ thấy lỗi này, vì lúc đó “mọi người dùng” chỉ là bạn. Muốn thấy, hãy thử với hai người dùng xen kẽ.",
          ],
        },
        {
          h: "Lỗi thứ hai: List không chịu được nhiều thread",
          p: ["Kestrel chạy nhiều request song song. Hai request cùng gọi `List<T>.Add` có thể ghi vào cùng một ô, và một món hàng biến mất. Hiếm hơn, hai bên cùng mở rộng mảng bên trong và `Add` văng ra exception lạ. Khi chạy thử 8 thread cùng thêm vào một List trên .NET 10, gần như lần nào cũng mất phần tử, và phần lớn không có exception nào."],
        },
        {
          h: "Scoped không có nghĩa là “theo người dùng”",
          p: ["Đổi sang `AddScoped` thì hết lẫn, và giỏ hàng cũng mất luôn. Scoped sống trong **một request**: request thêm hàng có một giỏ, request xem giỏ kế tiếp có một giỏ mới tinh. Không có vòng đời DI nào mang nghĩa “mỗi người dùng một bản”."],
          table: {
            head: ["Dữ liệu này là của ai", "Để ở đâu"],
            rows: [
              ["Của một request (người đang gọi là ai, mã theo dõi)", "Service Scoped"],
              ["Của một người dùng (giỏ hàng, bản nháp)", "Database, Redis hoặc session, có key là mã người dùng"],
              ["Của cả hệ thống (bảng tỷ giá, tổng số lượt truy cập)", "Singleton, với cấu trúc chịu được nhiều thread"],
            ],
          },
        },
        {
          h: "Singleton có dữ liệu thì phải an toàn với nhiều thread",
          p: [
            "Số đếm dùng `Interlocked.Increment`. Bảng tra dùng `ConcurrentDictionary`. Nhiều thay đổi phải đi cùng nhau thì dùng `lock`.",
            "`ConcurrentDictionary<string, List<T>>` là cái bẫy quen: chỉ lớp ngoài an toàn, còn cái `List` bên trong thì không. Hai request của cùng một người vẫn làm mất dữ liệu.",
          ],
        },
        {
          h: "Đừng đưa object nội bộ ra ngoài",
          p: ["Trả về chính danh sách đang được sửa thì lúc chuyển thành JSON, request khác thêm phần tử là gặp “Collection was modified”. Trả về một bản chụp: `ToArray()` hoặc `new Dictionary<…>(…)`, làm trong vùng khóa nếu bạn dùng `lock`."],
        },
      ],
      fix: {
        title: "Dữ liệu có chủ thì phải có key",
        code: cs`// Singleton được, vì mỗi giỏ có key riêng và cấu trúc an toàn với nhiều thread
public class CartStore
{
    private readonly ConcurrentDictionary<string, ConcurrentDictionary<string, int>> _carts = new();

    public void Add(string userId, string sku, int quantity) =>
        _carts.GetOrAdd(userId, _ => new())
              .AddOrUpdate(sku, quantity, (_, old) => old + quantity);

    public IReadOnlyDictionary<string, int> Get(string userId) =>
        _carts.TryGetValue(userId, out var cart) ? new Dictionary<string, int>(cart) : new Dictionary<string, int>();
}`,
        why: [
          "Cách này hợp với bài tập và demo. App thật để giỏ hàng ở database hoặc Redis: khởi động lại không mất, và nhiều instance cùng thấy.",
          "`AddOrUpdate` đọc giá trị cũ và ghi giá trị mới trong một bước. Viết `cart[sku] = cart[sku] + quantity` là hai bước, hai request chen nhau sẽ mất một lần cộng.",
        ],
      },
      mistakes: [
        { wrong: "Đổi `AddSingleton` thành `AddScoped` cho hết lẫn, không thử lại bằng hai request liên tiếp.", right: "Thử đúng luồng thật: thêm hàng ở request một, xem giỏ ở request hai." },
        { wrong: "Để field `static` trong service Scoped.", right: "`static` là chung cho cả process, bất kể class được đăng ký thế nào. Nó mắc đúng lỗi của singleton." },
        { wrong: "Lấy mã người dùng từ body hoặc header do client tự điền.", right: "Trong app thật, lấy từ phiên đăng nhập (`HttpContext.User`). Header trong bài thực hành chỉ để dễ thử." },
      ],
      followUp: "Không ổn. Session mặc định cất dữ liệu trong RAM của từng instance (`AddDistributedMemoryCache` tuy có chữ distributed nhưng vẫn nằm trong RAM). Request đầu vào máy 1, request sau vào máy 2 thì giỏ hàng trống. Bật sticky session để mỗi khách luôn vào một máy thì đỡ, nhưng khởi động lại hoặc triển khai bản mới là mất giỏ. Cách đúng là đưa dữ liệu ra ngoài process: Redis làm nơi lưu session, hoặc lưu giỏ hàng vào database theo mã người dùng. Khi dùng cookie session với nhiều máy, các máy còn phải dùng chung khóa Data Protection.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "Thí sinh này thấy đáp án của thí sinh kia",
          minutes: 25,
          brief: [
            "Hệ thống thi trực tuyến chạy tốt khi thầy cô tự thử. Tới buổi thi thử 200 người, thí sinh mở bài ra thấy đáp án người khác, có câu đã chọn thì biến mất, và số lượt lưu trên màn hình giám thị thiếu so với thực tế.",
            "Mỗi request mang header `X-Candidate` là mã thí sinh. Sửa `AnswerStore` và `ExamApi`:",
            "- `PUT /answers/{question}` lưu đáp án cho **đúng thí sinh**, trả 204. `GET /answers` trả các câu của riêng người gọi, dạng `{\"1\":\"B\"}`.",
            "- Đáp án còn nguyên ở những request sau. Thiếu header `X-Candidate` thì trả 400.",
            "- `TotalSaves` là tổng số lần lưu của cả kỳ thi, tính chung mọi thí sinh. Lưu lại một câu cũng tính một lần.",
            "- Nhiều request cùng lúc không làm mất đáp án hay lượt đếm nào, kể cả khi cùng một thí sinh mở hai tab.",
            "- `Get` trả về bản chụp: lần lưu sau đó không làm thay đổi kết quả đã trả.",
          ],
          given: cs`public record AnswerBody(string Answer);

public interface IAnswerStore
{
    void Save(string candidate, int question, string answer);
    IReadOnlyDictionary<int, string> Get(string candidate);
    long TotalSaves { get; }
}
`,
          starter: cs`using System.Collections.Concurrent;
using Microsoft.AspNetCore.Mvc;

public class AnswerStore : IAnswerStore
{
    private readonly Dictionary<int, string> _answers = new();
    private long _saves;

    public void Save(string candidate, int question, string answer)
    {
        _answers[question] = answer;
        _saves++;
    }

    public IReadOnlyDictionary<int, string> Get(string candidate) => _answers;

    public long TotalSaves => _saves;
}

public static class ExamApi
{
    public static void Register(IServiceCollection services)
    {
        services.AddSingleton<IAnswerStore, AnswerStore>();
    }

    public static void Map(WebApplication app)
    {
        app.MapPut("/answers/{question:int}", (int question, AnswerBody body, IAnswerStore store) =>
        {
            store.Save("", question, body.Answer);
            return Results.NoContent();
        });

        app.MapGet("/answers", (IAnswerStore store) => store.Get(""));

        app.MapGet("/stats", (IAnswerStore store) => new { total = store.TotalSaves });
    }
}
`,
          tests: cs`static Task<LabWeb> Start() => LabWeb.StartAsync(b => ExamApi.Register(b.Services), ExamApi.Map);
static Task<LabResponse> Put(LabWeb web, string who, int question, string answer) =>
    web.SendAsync("PUT", "/answers/" + question, "{\"answer\":\"" + answer + "\"}", "X-Candidate: " + who);
static async Task<string> Answers(LabWeb web, string who) => (await web.GetAsync("/answers", "X-Candidate: " + who)).Body;

Lab.Check("Hai thí sinh làm bài xen kẽ không lẫn đáp án",
    "Store là singleton nên một Dictionary duy nhất là chung cho mọi người. Dữ liệu của thí sinh phải nằm dưới key là mã thí sinh, và endpoint phải đọc mã đó từ header.",
    async () =>
    {
        await using var web = await Start();
        Expect.Equal(204, (await Put(web, "an", 1, "A")).Status, "mã trả về của PUT");
        await Put(web, "binh", 1, "C");
        await Put(web, "an", 2, "B");
        Expect.Equal("""{"1":"A","2":"B"}""", await Answers(web, "an"), "bài của an");
        Expect.Equal("""{"1":"C"}""", await Answers(web, "binh"), "bài của binh");
        Expect.Equal("{}", await Answers(web, "chi"), "bài của chi, người chưa làm câu nào");
    });

Lab.Check("Đáp án còn nguyên ở request sau",
    "Đăng ký Scoped thì mỗi request có một store mới, và đáp án mất ngay khi request kết thúc.",
    async () =>
    {
        await using var web = await Start();
        await Put(web, "an", 1, "A");
        await Put(web, "an", 1, "D");
        Expect.Equal("""{"1":"D"}""", await Answers(web, "an"), "bài của an sau khi đổi đáp án");
    });

Lab.Check("Không có mã thí sinh thì 400",
    "Tham số [FromHeader(Name = \"X-Candidate\")] string candidate (không có dấu ?) khiến minimal API tự trả 400 khi thiếu header.",
    async () =>
    {
        await using var web = await Start();
        Expect.Equal(400, (await web.SendAsync("PUT", "/answers/1", """{"answer":"A"}""")).Status, "PUT không có header");
        Expect.Equal(400, (await web.GetAsync("/answers")).Status, "GET không có header");
    });

Lab.Check("20 thí sinh cùng nộp, ai nhận đúng bài người đó",
    "Gửi 200 request cùng lúc qua HTTP. Thiếu đáp án nghĩa là cấu trúc dữ liệu chưa chịu được nhiều thread.",
    async () =>
    {
        await using var web = await Start();
        await Task.WhenAll(Enumerable.Range(0, 200).Select(i => Put(web, "ts" + i % 20, i / 20 + 1, "của" + i % 20)));
        for (var c = 0; c < 20; c++)
        {
            var expected = "{" + string.Join(",", Enumerable.Range(1, 10).Select(q => "\"" + q + "\":\"" + "của" + c + "\"")) + "}";
            var got = System.Text.Json.JsonDocument.Parse(await Answers(web, "ts" + c)).RootElement.EnumerateObject().OrderBy(p => int.Parse(p.Name)).ToList();
            Expect.Equal(expected, "{" + string.Join(",", got.Select(p => "\"" + p.Name + "\":\"" + p.Value.GetString() + "\"")) + "}", "bài của ts" + c);
        }
        Expect.Equal(200, (await web.GetAsync("/stats")).Json().GetProperty("total").GetInt32(), "tổng số lượt lưu");
    }, 20000);

Lab.Check("Một thí sinh mở nhiều tab, không mất câu nào",
    "Lớp ngoài là ConcurrentDictionary nhưng bên trong là Dictionary thường thì hai request của cùng một người vẫn giẫm lên nhau. Lớp trong cũng phải an toàn.",
    async () =>
    {
        var store = new AnswerStore();
        await Hammer(8, t => { for (var i = 0; i < 5000; i++) store.Save("an", t * 5000 + i, "A"); });
        Expect.Equal(40_000, store.Get("an").Count, "số câu của an");
    });

Lab.Check("Tổng lượt lưu không thiếu",
    "_saves++ là ba bước: đọc, cộng, ghi. Hai thread cùng đọc một giá trị thì mất một lần cộng. Dùng Interlocked.Increment, hoặc làm trong lock.",
    async () =>
    {
        var store = new AnswerStore();
        await Hammer(8, t => { for (var i = 0; i < 50_000; i++) store.Save("ts" + t, 1, "A"); });
        Expect.Equal(400_000L, store.TotalSaves, "tổng số lượt lưu");
    }, 20000);

Lab.Check("Kết quả đã trả không đổi theo lần lưu sau",
    "Trả về chính object nội bộ thì request khác lưu thêm là kết quả đang được ghi ra JSON cũng thay đổi. Trả về một bản sao.",
    () =>
    {
        var store = new AnswerStore();
        store.Save("an", 1, "A");
        var before = store.Get("an");
        store.Save("an", 1, "B");
        store.Save("an", 2, "C");
        Expect.Equal(1, before.Count, "số câu trong kết quả đã lấy trước đó");
        Expect.Equal("A", before[1], "đáp án câu 1 trong kết quả đã lấy trước đó");
    });

Lab.Done();

// Cho nhiều thread xuất phát cùng một lúc
static Task Hammer(int threads, Action<int> work)
{
    var gate = new Barrier(threads);
    return Task.WhenAll(Enumerable.Range(0, threads).Select(t => Task.Factory.StartNew(() => { gate.SignalAndWait(); work(t); }, TaskCreationOptions.LongRunning)));
}
`,
          solution: cs`using System.Collections.Concurrent;
using Microsoft.AspNetCore.Mvc;

public class AnswerStore : IAnswerStore
{
    // Hai lớp đều an toàn với nhiều thread: mã thí sinh -> (câu -> đáp án)
    private readonly ConcurrentDictionary<string, ConcurrentDictionary<int, string>> _byCandidate = new();
    private long _saves;

    public void Save(string candidate, int question, string answer)
    {
        _byCandidate.GetOrAdd(candidate, _ => new())[question] = answer;
        Interlocked.Increment(ref _saves);
    }

    public IReadOnlyDictionary<int, string> Get(string candidate) =>
        _byCandidate.TryGetValue(candidate, out var answers)
            ? new Dictionary<int, string>(answers)
            : new Dictionary<int, string>();

    public long TotalSaves => Interlocked.Read(ref _saves);
}

public static class ExamApi
{
    public static void Register(IServiceCollection services)
    {
        // Singleton đúng ở đây: dữ liệu phải sống qua nhiều request, và mỗi người có key riêng
        services.AddSingleton<IAnswerStore, AnswerStore>();
    }

    public static void Map(WebApplication app)
    {
        app.MapPut("/answers/{question:int}", (int question, AnswerBody body, [FromHeader(Name = "X-Candidate")] string candidate, IAnswerStore store) =>
        {
            store.Save(candidate, question, body.Answer);
            return Results.NoContent();
        });

        app.MapGet("/answers", ([FromHeader(Name = "X-Candidate")] string candidate, IAnswerStore store) => store.Get(candidate));

        app.MapGet("/stats", (IAnswerStore store) => new { total = store.TotalSaves });
    }
}
`,
          hints: [
            "Có hai loại dữ liệu trong `AnswerStore`: đáp án là của từng thí sinh, tổng lượt lưu là của cả kỳ thi. Loại nào cần key?",
            "Đọc header bằng tham số `[FromHeader(Name = \"X-Candidate\")] string candidate` trong lambda của endpoint.",
            "Dùng `ConcurrentDictionary<string, ConcurrentDictionary<int, string>>` với `GetOrAdd`, hoặc một `lock` bao quanh cả `Save` lẫn `Get`. Số đếm dùng `Interlocked.Increment(ref _saves)`.",
          ],
          debrief: "Store vẫn là singleton trong lời giải. Singleton không sai; sai là để dữ liệu của từng người vào một chỗ không ghi tên chủ. Một `lock` cho mọi thao tác cũng là lời giải tốt và dễ đọc hơn: mỗi thao tác chỉ vài trăm nano giây nên 200 thí sinh không thành vấn đề. Còn điều RAM không làm được: server khởi động lại giữa giờ thi là mất sạch bài. Đáp án thi thật phải nằm trong database.",
        },
      ],
      recall: [
        {
          q: "`CurrentUser` có property `Id`, được middleware gán ở đầu mỗi request rồi các service đọc lại. Đăng ký vòng đời nào?",
          options: [
            { t: "Scoped", ok: true, why: "Mỗi request có một bản riêng, và mọi service trong cùng request thấy cùng một bản." },
            { t: "Singleton", why: "Request sau ghi đè `Id` của request trước. Đơn hàng của An sẽ được ghi tên Bình khi hai người gửi cùng lúc." },
            { t: "Transient", why: "Mỗi service nhận một object khác nhau. Middleware gán `Id` vào một bản, service đọc ở bản khác nên thấy rỗng." },
            { t: "Không cần DI, dùng field `static`", why: "`static` là chung cho cả process, giống hệt singleton." },
          ],
        },
        {
          q: "Singleton chứa `ConcurrentDictionary<string, int> _stock`. Method dưới đây có an toàn khi 100 request cùng gọi không?",
          code: cs`public void Take(string sku)
{
    var left = _stock[sku];
    _stock[sku] = left - 1;
}`,
          options: [
            { t: "Không, đọc và ghi là hai bước nên có lần trừ bị mất", ok: true, why: "Hai request cùng đọc 10 rồi cùng ghi 9. Từng thao tác an toàn, nhưng hai thao tác ghép lại thì không. Dùng `AddOrUpdate` hoặc `lock`." },
            { t: "Có, vì `ConcurrentDictionary` an toàn với nhiều thread", why: "Nó bảo đảm từng lời gọi không làm hỏng cấu trúc. Nó không biết bạn cần hai lời gọi đi liền nhau." },
            { t: "Có, miễn là đăng ký Scoped thay cho Singleton", why: "Scoped thì mỗi request có một `_stock` riêng, và tồn kho không bao giờ giảm thật." },
            { t: "Không, vì indexer của `ConcurrentDictionary` ném lỗi khi ghi đồng thời", why: "Nó không ném lỗi. Kết quả sai trong im lặng, và vì vậy khó phát hiện hơn." },
          ],
        },
      ],
    },

    "f-di-captive": {
      can: "Nhìn constructor và dòng đăng ký để phát hiện service sống ngắn bị giữ trong service sống lâu, rồi sửa bằng scope được mở và đóng đúng lúc.",
      master: ["M1", "M2"],
      minutes: 45,
      sections: [
        {
          h: "Ai giữ thì người đó quyết định vòng đời",
          p: [
            "`PriceCache` là singleton nên chỉ được tạo một lần. Lúc tạo, container đưa vào một `AppDbContext`, và `PriceCache` giữ nó trong field mãi mãi. Bạn đăng ký DbContext là Scoped, nhưng nó đang sống như singleton. Lỗi này gọi là **captive dependency**, tức dependency bị cầm tù.",
            "Quy tắc: một service chỉ nên nhận qua constructor những service **sống bằng hoặc lâu hơn** nó.",
          ],
          table: {
            head: ["Service của bạn là", "Nhận Singleton", "Nhận Scoped", "Nhận Transient"],
            rows: [
              ["Singleton", "Được", "**Sai**", "Cẩn thận: nó cũng sống mãi"],
              ["Scoped", "Được", "Được", "Được"],
              ["Transient", "Được", "Được, nếu không bị singleton giữ", "Được"],
            ],
          },
        },
        {
          h: "Hậu quả với DbContext",
          list: [
            "Hai request cùng dùng một context: `InvalidOperationException`, “A second operation was started on this context instance before a previous operation completed”.",
            "Change tracker giữ mọi entity từng đọc, RAM tăng dần theo ngày.",
            "Đọc lại một entity đã được theo dõi thì nhận object cũ, dữ liệu mới trong database không hiện ra.",
          ],
        },
        {
          h: "Vì sao máy bạn báo lỗi mà production im lặng",
          p: [
            "Ở môi trường Development, ASP.NET Core bật hai kiểm tra: `ValidateOnBuild` và `ValidateScopes`. App không khởi động được và nói thẳng: “Cannot consume scoped service 'AppDbContext' from singleton 'PriceCache'”.",
            "Ở Production hai kiểm tra này mặc định tắt. App chạy bình thường, sai âm thầm. Kiểm tra lúc khởi động cũng không nhìn được bên trong lambda: `AddSingleton(sp => new PriceCache(sp.GetRequiredService<AppDbContext>()))` chỉ lộ ra khi có người gọi tới.",
          ],
          code: cs`// Bật cho mọi môi trường: thà không khởi động được còn hơn chạy sai
builder.Host.UseDefaultServiceProvider(o =>
{
    o.ValidateScopes = true;
    o.ValidateOnBuild = true;
});`,
        },
        {
          h: "Ba cách sửa",
          table: {
            head: ["Cách", "Chọn khi"],
            rows: [
              ["Hạ service xuống Scoped", "Nó không thật sự cần sống lâu. Hỏi câu này đầu tiên"],
              ["`IDbContextFactory<AppDbContext>` (đăng ký bằng `AddDbContextFactory`)", "Singleton chỉ cần DbContext. Mỗi thao tác tạo một context và dispose nó"],
              ["`IServiceScopeFactory`, tự mở scope", "Singleton cần những service scoped khác, ví dụ repository"],
            ],
          },
          after: ["Tự mở scope thì phải tự đóng: `await using var scope = …`. Quên đóng là rò kết nối, và lỗi chỉ hiện ra sau vài giờ."],
        },
        {
          h: "Những singleton bạn không nhận ra",
          list: [
            "`BackgroundService` và mọi `IHostedService`: được tạo một lần, nên không nhận DbContext qua constructor.",
            "Middleware viết bằng class: constructor chạy một lần khi khởi động. Service scoped phải nhận qua tham số của `InvokeAsync`.",
            "Field `static` và lambda trong `Program.cs` bắt giữ một service lấy từ `app.Services`.",
          ],
        },
      ],
      fix: {
        title: "Mượn DbContext cho từng lần tải",
        code: cs`builder.Services.AddDbContextFactory<AppDbContext>(o => o.UseSqlServer(connection));
builder.Services.AddSingleton<PriceCache>();

public class PriceCache(IDbContextFactory<AppDbContext> contexts)
{
    public async Task<List<Price>> LoadAsync(CancellationToken ct)
    {
        await using var db = await contexts.CreateDbContextAsync(ct);
        return await db.Prices.AsNoTracking().ToListAsync(ct);
    }   // context bị dispose ở đây, kết nối được trả về pool
}

// Cần service scoped khác thì mở scope
public class PriceCache(IServiceScopeFactory scopes)
{
    public async Task<List<Price>> LoadAsync(CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<IPriceRepository>();
        return await repository.AllAsync(ct);
    }
}`,
        why: ["Phải `await` xong mới ra khỏi khối `using`. Trả thẳng Task về mà không `await` thì scope đóng khi truy vấn còn đang chạy, và bạn gặp `ObjectDisposedException`."],
      },
      mistakes: [
        { wrong: "Đổi DbContext thành Singleton để app khởi động được.", right: "Thông báo lỗi biến mất, còn mọi request dùng chung một context. Đây là cách biến lỗi lộ ra sớm thành lỗi ẩn." },
        { wrong: "Inject `IServiceProvider` vào singleton rồi gọi thẳng `GetRequiredService<AppDbContext>()`.", right: "Đó là provider gốc, object scoped lấy từ đây cũng sống tới khi app tắt. Phải mở scope rồi lấy từ `scope.ServiceProvider`." },
        { wrong: "Mở scope trong constructor và giữ lại trong field.", right: "Scope sống bằng singleton thì mọi thứ trong đó cũng vậy. Mở và đóng trong từng thao tác." },
      ],
      followUp: "Có. Transient được inject vào Singleton cũng chỉ được tạo một lần và sống tới khi app tắt, nên nó mất ý nghĩa “mỗi lần một bản”. Service không giữ dữ liệu thì vô hại. Nó thành vấn đề khi Transient có trạng thái, không an toàn với nhiều thread, hoặc cần được làm mới, ví dụ typed `HttpClient` bị giữ lâu thì không nhận thay đổi DNS. Khác với Scoped, container **không** cảnh báo trường hợp này, kể cả ở Development. Nếu Transient đó lại cần một service Scoped thì container mới phát hiện.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "Cache khuyến mãi giữ chặt một kết nối",
          minutes: 25,
          brief: [
            "`PromotionCache` nạp mã giảm giá một lần rồi dùng lại cho mọi request. Trên production nó chạy được, nhưng khi hai nhân viên cùng bấm “Làm mới” thì API trả 500, và một kết nối database không bao giờ được trả. Trên máy bạn, app còn không khởi động được.",
            "Sửa `PromotionCache` và `PromotionSetup`:",
            "- App khởi động được ở môi trường Development, nơi container kiểm tra vòng đời.",
            "- Cache vẫn là cache: nhiều request đọc mã nhưng database chỉ bị hỏi một lần, cho tới khi có người làm mới.",
            "- Mỗi lần nạp dùng một repository riêng và trả kết nối ngay sau đó, kể cả khi nạp lỗi.",
            "- `IPromotionRepository` vẫn là Scoped, vì các service khác trong một request cần dùng chung nó.",
            "Giữ tên và chữ ký của hai method `PercentAsync`, `RefreshAsync`. Constructor đổi tùy ý.",
          ],
          given: cs`public record Promotion(string Code, decimal Percent);

public interface IPromotionRepository
{
    Task<IReadOnlyList<Promotion>> LoadAsync();
}

// Mỗi repository mở một kết nối khi được tạo và trả lại khi bị dispose.
// Giống DbContext, nó không cho hai thao tác chạy cùng lúc.
public sealed class PromotionRepository(PromotionDb db) : IPromotionRepository, IDisposable
{
    private readonly int _connection = db.Open();
    private int _busy;
    private bool _disposed;

    public async Task<IReadOnlyList<Promotion>> LoadAsync()
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        if (Interlocked.Exchange(ref _busy, 1) == 1)
            throw new InvalidOperationException("A second operation was started on this context instance before a previous operation completed.");
        try { return await db.QueryAsync(); }
        finally { Volatile.Write(ref _busy, 0); }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        db.Close(_connection);
    }
}

// Database giả lập, đếm số kết nối và số lần bị hỏi
public sealed class PromotionDb
{
    private int _opened, _closed, _queries;
    public List<Promotion> Rows { get; } = [new("TET", 10m), new("SINHNHAT", 20m)];
    public bool FailNextQuery { get; set; }
    public int OpenConnections => Volatile.Read(ref _opened) - Volatile.Read(ref _closed);
    public int Queries => Volatile.Read(ref _queries);

    public int Open() => Interlocked.Increment(ref _opened);
    public void Close(int connection) => Interlocked.Increment(ref _closed);

    public async Task<IReadOnlyList<Promotion>> QueryAsync()
    {
        Interlocked.Increment(ref _queries);
        await Task.Delay(50);
        if (FailNextQuery) { FailNextQuery = false; throw new TimeoutException("Database không trả lời"); }
        return Rows.ToList();
    }
}

public static class PromotionApi
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/promotions/{code}", async (string code, PromotionCache cache) => new { percent = await cache.PercentAsync(code) });
        app.MapPost("/promotions/refresh", async (PromotionCache cache) => { await cache.RefreshAsync(); return Results.NoContent(); });
    }
}
`,
          starter: cs`public class PromotionCache(IPromotionRepository repository)
{
    private IReadOnlyList<Promotion>? _items;

    // Phần trăm giảm của mã, 0 nếu mã không tồn tại
    public async Task<decimal> PercentAsync(string code)
    {
        _items ??= await repository.LoadAsync();
        return _items.FirstOrDefault(p => p.Code == code)?.Percent ?? 0m;
    }

    public async Task RefreshAsync() => _items = await repository.LoadAsync();
}

public static class PromotionSetup
{
    // PromotionDb đã được đăng ký sẵn ở nơi khác
    public static void Register(IServiceCollection services)
    {
        services.AddScoped<IPromotionRepository, PromotionRepository>();
        services.AddSingleton<PromotionCache>();
    }
}
`,
          tests: cs`static async Task<(LabWeb Web, PromotionDb Db)> Start(string environment = "Production")
{
    var db = new PromotionDb();
    var web = await LabWeb.StartAsync(b => { b.Services.AddSingleton(db); PromotionSetup.Register(b.Services); }, PromotionApi.Map, environment);
    return (web, db);
}
static async Task<decimal> Percent(LabWeb web, string code) => (await web.GetAsync("/promotions/" + code)).Json().GetProperty("percent").GetDecimal();

Lab.Check("Khởi động được ở Development",
    "Container báo 'Cannot consume scoped service … from singleton …' vì PromotionCache nhận repository qua constructor. Cho nó nhận IServiceScopeFactory, thứ sống lâu bằng ứng dụng.",
    async () =>
    {
        var (web, _) = await Start("Development");
        await using var app = web;
        Expect.Equal(10m, await Percent(web, "TET"), "phần trăm của mã TET");
        Expect.Equal(0m, await Percent(web, "LA"), "phần trăm của mã không tồn tại");
    });

Lab.Check("Vẫn là cache: nhiều request, một lần hỏi database",
    "Hạ PromotionCache xuống Scoped hoặc Transient thì hết lỗi vòng đời, nhưng mỗi request có một cache trống và phải nạp lại.",
    async () =>
    {
        var (web, db) = await Start();
        await using var app = web;
        for (var i = 0; i < 5; i++) await Percent(web, "TET");
        Expect.Equal(1, db.Queries, "số lần hỏi database");
    });

Lab.Check("Làm mới thì thấy dữ liệu mới",
    "RefreshAsync nạp lại rồi thay danh sách trong cache.",
    async () =>
    {
        var (web, db) = await Start();
        await using var app = web;
        await Percent(web, "TET");
        db.Rows.Add(new("HE", 15m));
        Expect.Equal(0m, await Percent(web, "HE"), "phần trăm của mã HE trước khi làm mới");
        Expect.Equal(204, (await web.PostAsync("/promotions/refresh", "{}")).Status, "mã trả về khi làm mới");
        Expect.Equal(15m, await Percent(web, "HE"), "phần trăm của mã HE sau khi làm mới");
    });

Lab.Check("Mười người cùng bấm làm mới, không ai bị lỗi",
    "Dùng chung một repository thì thao tác thứ hai văng 'A second operation was started…'. Mỗi lần nạp phải mở scope riêng và lấy repository từ scope đó.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        var all = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => web.PostAsync("/promotions/refresh", "{}")));
        Expect.Equal(0, all.Count(r => r.Status != 204), "số lần làm mới bị lỗi");
    });

Lab.Check("Nạp xong là trả kết nối",
    "Scope tự mở thì phải tự đóng. Viết await using var scope = …, và mở nó bên trong method, không phải trong constructor.",
    async () =>
    {
        var (web, db) = await Start();
        await using var app = web;
        await Percent(web, "TET");
        for (var i = 0; i < 3; i++) await web.PostAsync("/promotions/refresh", "{}");
        Expect.Equal(0, db.OpenConnections, "số kết nối còn mở");
    });

Lab.Check("Nạp lỗi vẫn trả kết nối, dữ liệu cũ còn dùng được",
    "Gọi scope.Dispose() ở dòng cuối thì exception nhảy qua nó. using đảm bảo đóng scope trong mọi trường hợp. Và chỉ thay dữ liệu trong cache sau khi nạp xong.",
    async () =>
    {
        var (web, db) = await Start();
        await using var app = web;
        await Percent(web, "TET");
        db.FailNextQuery = true;
        Expect.Equal(500, (await web.PostAsync("/promotions/refresh", "{}")).Status, "mã trả về khi database lỗi");
        Expect.Equal(0, db.OpenConnections, "số kết nối còn mở");
        Expect.Equal(10m, await Percent(web, "TET"), "phần trăm của mã TET sau khi làm mới thất bại");
    });

Lab.Check("Repository vẫn là Scoped",
    "Đổi repository thành Singleton hay Transient để container thôi kêu là sửa nhầm chỗ. Trong một request phải dùng chung một bản, hai request thì hai bản.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        using var a = web.App.Services.CreateScope();
        using var b = web.App.Services.CreateScope();
        var first = a.ServiceProvider.GetRequiredService<IPromotionRepository>();
        Expect.True(ReferenceEquals(first, a.ServiceProvider.GetRequiredService<IPromotionRepository>()), "Trong một scope phải nhận cùng một repository");
        Expect.False(ReferenceEquals(first, b.ServiceProvider.GetRequiredService<IPromotionRepository>()), "Hai scope phải nhận hai repository khác nhau");
    });

Lab.Done();
`,
          solution: cs`public class PromotionCache(IServiceScopeFactory scopes)
{
    private IReadOnlyList<Promotion>? _items;

    public async Task<decimal> PercentAsync(string code)
    {
        var items = _items ??= await LoadAsync();
        return items.FirstOrDefault(p => p.Code == code)?.Percent ?? 0m;
    }

    public async Task RefreshAsync() => _items = await LoadAsync();

    // Mượn repository cho đúng một lần nạp, ra khỏi method là scope đóng và kết nối được trả
    private async Task<IReadOnlyList<Promotion>> LoadAsync()
    {
        await using var scope = scopes.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<IPromotionRepository>();
        return await repository.LoadAsync();
    }
}

public static class PromotionSetup
{
    public static void Register(IServiceCollection services)
    {
        services.AddScoped<IPromotionRepository, PromotionRepository>();
        services.AddSingleton<PromotionCache>();
    }
}
`,
          hints: [
            "Hai dòng đăng ký đang đúng. Thứ cần đổi là constructor của `PromotionCache`: nhận `IServiceScopeFactory` thay cho repository.",
            "Viết một method riêng `LoadAsync()` trong cache: mở scope, lấy repository từ `scope.ServiceProvider`, `await` kết quả rồi trả về.",
            "`await using var scope = scopes.CreateAsyncScope();`. Nhớ `return await …`, không trả thẳng Task, để scope chỉ đóng sau khi nạp xong.",
          ],
          debrief: "Lời giải còn một khe hở: 50 request đầu tiên tới cùng lúc khi cache trống thì có thể cùng nạp. Bạn đã biết cách đóng nó từ bài `SemaphoreSlim` ở module Async. Để ý thêm là dữ liệu trong cache chỉ gồm các `record` không đổi, không có object nào còn dính tới repository đã dispose. Cache thẳng entity của EF Core có lazy loading thì lỗi sẽ quay lại dưới dạng `ObjectDisposedException`.",
        },
      ],
      recall: [
        {
          q: "Bạn viết `ReminderWorker : BackgroundService` để mỗi 5 phút quét database. Constructor nên nhận gì?",
          options: [
            { t: "`IServiceScopeFactory`, và mở một scope cho mỗi lượt quét", ok: true, why: "Hosted service sống suốt đời app. Mỗi lượt cần một DbContext mới, dùng xong thì đóng." },
            { t: "`AppDbContext`, vì worker chỉ chạy một luồng nên an toàn", why: "Không có tranh chấp, nhưng context sống nhiều ngày: change tracker phình ra và đọc phải dữ liệu cũ. Ở Development app cũng không khởi động được." },
            { t: "`IServiceProvider`, rồi gọi `GetRequiredService<AppDbContext>()`", why: "Đây là provider gốc. DbContext lấy ra sống tới khi app tắt, và Development ném lỗi khi gọi." },
            { t: "Một `static AppDbContext` được tạo sẵn trong `Program.cs`", why: "Cùng một vấn đề, thêm việc không ai chịu trách nhiệm dispose nó." },
          ],
        },
        {
          q: "App chạy tốt ở Production từ lâu. Bạn kéo code về, chạy ở máy mình thì gặp “Cannot consume scoped service 'IAuditRepository' from singleton 'AuditWriter'”. Kết luận nào đúng?",
          options: [
            { t: "Production cũng có lỗi này, chỉ là không kiểm tra nên không báo", ok: true, why: "Development bật `ValidateScopes` và `ValidateOnBuild`. Production mặc định tắt, nên `AuditWriter` đang giữ một repository dùng chung cho mọi request." },
            { t: "Máy bạn thiếu cấu hình, đổi môi trường sang Production là chạy được", why: "Chạy được thật, vì phần kiểm tra bị tắt. Lỗi vẫn còn nguyên." },
            { t: "Bản .NET SDK trên máy bạn mới hơn nên chặt chẽ hơn", why: "Việc kiểm tra phụ thuộc môi trường đang chạy, không phụ thuộc phiên bản SDK." },
            { t: "Chỉ cần đăng ký `IAuditRepository` thành Singleton là đúng", why: "Lỗi hết hiện nhưng repository và DbContext bên trong bị mọi request dùng chung." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-fresher-aspnet",
    title: "API giỏ hàng nhỏ",
    goal: "Tự dựng một API giỏ hàng chạy thật: nhận JSON chặt chẽ, mỗi người một giỏ, giá luôn lấy từ server, và chịu được nhiều request cùng lúc.",
    master: ["M1", "M2", "M5"],
    minutes: 95,
    brief: [
      "Cửa hàng trà cần API giỏ hàng cho web và app mobile. Danh mục sản phẩm đã có sẵn dưới dạng một service Scoped.",
      "Phần một bạn viết API, app chấm bằng cách gọi HTTP thật. Phần hai là review `Program.cs` của một dịch vụ đặt hàng đang có khiếu nại.",
    ],
    parts: [
      {
        type: "csharp",
        requires: "web",
        title: "Viết CartApi",
        minutes: 65,
        brief: [
          "Mọi endpoint cần header `X-User`, thiếu thì trả 400. Giỏ hàng để trong RAM. JSON dùng snake_case ở cả hai chiều.",
          "- `POST /cart/items` với `{\"sku\":\"TRA\",\"quantity\":2}`: thêm vào giỏ, trả 204. Thêm món đã có thì **cộng dồn**. SKU không có trong danh mục thì 404.",
          "- `quantity` bắt buộc, từ 1 tới 99, sai thì 400. Client gửi thêm trường lạ, ví dụ `unit_price`, cũng nhận 400: giá là việc của server.",
          "- `GET /cart` trả `{\"items\":[{\"sku\",\"name\",\"quantity\",\"unit_price\",\"line_total\"}],\"total\"}`, sắp theo `sku`. Giá lấy từ danh mục **tại lúc xem**. Giỏ trống thì `items` rỗng và `total` là 0.",
          "- `DELETE /cart/items/{sku}`: xóa món, trả 204. Món không có trong giỏ thì 404.",
          "- Khách gõ `tra` hay `TRA` đều là một món, hiển thị theo SKU trong danh mục.",
          "- App phải khởi động được ở Development. `IProductCatalog` là Scoped và đã được đăng ký sẵn, đừng đăng ký lại.",
          "Dùng minimal API hay controller đều được.",
        ],
        given: cs`public record Product(string Sku, string Name, decimal Price);

// Scoped. Tìm không phân biệt hoa thường, trả null khi không có sản phẩm.
public interface IProductCatalog
{
    Task<Product?> FindAsync(string sku, CancellationToken ct);
}
`,
        starter: cs`using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;

// Giữ nguyên tên hai method này. Các kiểu và class khác do bạn tự đặt.
public static class CartApi
{
    // Đăng ký service và cấu hình JSON
    public static void Register(IServiceCollection services)
    {
    }

    // Khai báo các endpoint
    public static void Map(WebApplication app)
    {
    }
}
`,
        tests: cs`static async Task<(LabWeb Web, Shelf Shelf)> Start(string environment = "Production")
{
    var shelf = new Shelf();
    var web = await LabWeb.StartAsync(b => { b.Services.AddSingleton(shelf); b.Services.AddScoped<IProductCatalog, Catalog>(); CartApi.Register(b.Services); }, CartApi.Map, environment);
    return (web, shelf);
}
static Task<LabResponse> Add(LabWeb web, string user, string sku, int quantity) =>
    web.PostAsync("/cart/items", "{\"sku\":\"" + sku + "\",\"quantity\":" + quantity + "}", "X-User: " + user);
static Task<LabResponse> Cart(LabWeb web, string user) => web.GetAsync("/cart", "X-User: " + user);
static string Lines(LabResponse r)
{
    Expect.Equal(200, r.Status, "mã trả về của GET /cart");
    return string.Join("; ", r.Json().GetProperty("items").EnumerateArray().Select(i => i.GetProperty("sku").GetString() + " x" + i.GetProperty("quantity").GetInt32()));
}

Lab.Check("Khởi động ở Development, thêm và xem giỏ",
    "Lỗi 'Cannot consume scoped service' nghĩa là một singleton của bạn nhận IProductCatalog qua constructor. Để endpoint nhận cả catalog lẫn nơi giữ giỏ hàng, thay vì để singleton giữ catalog.",
    async () =>
    {
        var (web, _) = await Start("Development");
        await using var app = web;
        Expect.Equal(204, (await Add(web, "an", "TRA", 2)).Status, "mã trả về khi thêm");
        Expect.Equal(204, (await Add(web, "an", "BANH", 1)).Status, "mã trả về khi thêm");
        Expect.Equal("BANH x1; TRA x2", Lines(await Cart(web, "an")), "các món trong giỏ, sắp theo sku");
    });

Lab.Check("Response đúng tên trường và đúng tiền",
    "Minimal API lấy cấu hình JSON từ ConfigureHttpJsonOptions, controller lấy từ AddJsonOptions. Kiểm tra lại tên unit_price và line_total.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        await Add(web, "an", "TRA", 2);
        await Add(web, "an", "BANH", 1);
        var cart = (await Cart(web, "an")).Json();
        var tea = cart.GetProperty("items").EnumerateArray().Single(i => i.GetProperty("sku").GetString() == "TRA");
        foreach (var name in new[] { "name", "unit_price", "line_total" }) Expect.True(tea.TryGetProperty(name, out _), "Món hàng thiếu trường " + name + ": " + tea);
        Expect.Equal("Trà sen", tea.GetProperty("name").GetString(), "tên món");
        Expect.Equal(60_000m, tea.GetProperty("line_total").GetDecimal(), "tiền của món TRA");
        Expect.Equal(105_000m, cart.GetProperty("total").GetDecimal(), "tổng giỏ hàng");
    });

Lab.Check("Mỗi người một giỏ, giỏ còn nguyên ở request sau",
    "Dữ liệu của người dùng phải có key là X-User và nằm ở nơi sống lâu hơn một request.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        await Add(web, "an", "TRA", 1);
        await Add(web, "binh", "BANH", 3);
        Expect.Equal("TRA x1", Lines(await Cart(web, "an")), "giỏ của an");
        Expect.Equal("BANH x3", Lines(await Cart(web, "binh")), "giỏ của binh");
        var empty = await Cart(web, "chi");
        Expect.Equal("", Lines(empty), "giỏ của người chưa mua gì");
        Expect.Equal(0m, empty.Json().GetProperty("total").GetDecimal(), "tổng của giỏ trống");
    });

Lab.Check("Cộng dồn, không phân biệt hoa thường",
    "Dùng Sku của sản phẩm tìm được trong danh mục làm key, thay vì chuỗi khách gõ. Như vậy 'tra' và 'TRA' tự thành một.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        await Add(web, "an", "TRA", 2);
        await Add(web, "an", "tra", 3);
        Expect.Equal("TRA x5", Lines(await Cart(web, "an")), "giỏ của an");
    });

Lab.Check("Giá lấy tại lúc xem giỏ",
    "Lưu giá vào giỏ lúc thêm thì khi cửa hàng đổi giá, khách vẫn thấy giá cũ. Giỏ chỉ cần giữ SKU và số lượng.",
    async () =>
    {
        var (web, shelf) = await Start();
        await using var app = web;
        await Add(web, "an", "TRA", 2);
        shelf.Set(new("TRA", "Trà sen", 35_000m));
        Expect.Equal(70_000m, (await Cart(web, "an")).Json().GetProperty("total").GetDecimal(), "tổng sau khi đổi giá");
    });

Lab.Check("Request sai thì 400, giỏ không đổi",
    "Thiếu quantity thì int thành 0, nên hãy dùng int? hoặc từ khóa required. Trường lạ cần UnmappedMemberHandling.Disallow. Minimal API không tự kiểm tra [Range], bạn phải tự viết điều kiện.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        string[] bad =
        [
            """{"sku":"TRA"}""", """{"quantity":1}""", """{"sku":"TRA","quantity":0}""", """{"sku":"TRA","quantity":-2}""",
            """{"sku":"TRA","quantity":100}""", """{"sku":"TRA","quantity":1,"unit_price":1}""", """{"sku":"TRA","quantity":"hai"}""",
        ];
        foreach (var json in bad) Expect.Equal(400, (await web.PostAsync("/cart/items", json, "X-User: an")).Status, "mã trả về khi gửi " + json);
        Expect.Equal("", Lines(await Cart(web, "an")), "giỏ của an");
    });

Lab.Check("Thiếu X-User thì 400 ở mọi endpoint",
    "Khai báo tham số [FromHeader(Name = \"X-User\")] string user, không có dấu ?, thì ASP.NET Core tự trả 400.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        Expect.Equal(400, (await web.GetAsync("/cart")).Status, "GET /cart");
        Expect.Equal(400, (await web.PostAsync("/cart/items", """{"sku":"TRA","quantity":1}""")).Status, "POST /cart/items");
        Expect.Equal(400, (await web.SendAsync("DELETE", "/cart/items/TRA")).Status, "DELETE /cart/items/TRA");
    });

Lab.Check("Món lạ và món không có trong giỏ thì 404",
    "404 nói rằng thứ được hỏi không tồn tại. 400 dành cho request viết sai.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        Expect.Equal(404, (await Add(web, "an", "CAPHE", 1)).Status, "thêm SKU không có trong danh mục");
        await Add(web, "binh", "TRA", 1);
        Expect.Equal(404, (await web.SendAsync("DELETE", "/cart/items/TRA", null, "X-User: an")).Status, "an xóa món chỉ có trong giỏ của binh");
        Expect.Equal("TRA x1", Lines(await Cart(web, "binh")), "giỏ của binh");
    });

Lab.Check("Xóa món khỏi giỏ",
    "DELETE nhận sku từ đường dẫn, và cũng không phân biệt hoa thường.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        await Add(web, "an", "TRA", 1);
        await Add(web, "an", "BANH", 1);
        Expect.Equal(204, (await web.SendAsync("DELETE", "/cart/items/tra", null, "X-User: an")).Status, "mã trả về khi xóa");
        Expect.Equal("BANH x1", Lines(await Cart(web, "an")), "giỏ của an");
        Expect.Equal(404, (await web.SendAsync("DELETE", "/cart/items/tra", null, "X-User: an")).Status, "mã trả về khi xóa lần hai");
    });

Lab.Check("300 lượt thêm cùng lúc, không mất lượt nào",
    "Đọc số lượng cũ rồi ghi số mới là hai bước, hai request chen nhau thì mất một lượt. Dùng AddOrUpdate của ConcurrentDictionary, hoặc lock quanh cả hai bước.",
    async () =>
    {
        var (web, _) = await Start();
        await using var app = web;
        for (var round = 0; round < 3; round++)
            await Task.WhenAll(Enumerable.Range(0, 100).Select(i => Add(web, i % 2 == 0 ? "an" : "binh", "TRA", 1)));
        Expect.Equal("TRA x150", Lines(await Cart(web, "an")), "giỏ của an");
        Expect.Equal("TRA x150", Lines(await Cart(web, "binh")), "giỏ của binh");
    }, 20000);

Lab.Done();

// Kệ hàng dùng chung, còn Catalog là service Scoped đọc từ kệ
sealed class Shelf
{
    readonly System.Collections.Concurrent.ConcurrentDictionary<string, Product> _products = new(StringComparer.OrdinalIgnoreCase)
    {
        ["TRA"] = new("TRA", "Trà sen", 30_000m),
        ["BANH"] = new("BANH", "Bánh đậu xanh", 45_000m),
    };
    public void Set(Product p) => _products[p.Sku] = p;
    public Product? Find(string sku) => _products.GetValueOrDefault(sku);
}

sealed class Catalog(Shelf shelf) : IProductCatalog
{
    public async Task<Product?> FindAsync(string sku, CancellationToken ct) { await Task.Yield(); return shelf.Find(sku); }
}
`,
        solution: cs`using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;

public class AddItem
{
    // required: thiếu trường là serializer từ chối, API trả 400
    public required string Sku { get; init; }
    public required int Quantity { get; init; }
}

public record CartLine(string Sku, string Name, int Quantity, decimal UnitPrice, decimal LineTotal);
public record CartView(IReadOnlyList<CartLine> Items, decimal Total);

// Singleton: chỉ giữ SKU và số lượng theo từng người, không giữ service nào
public class CartStore
{
    private readonly ConcurrentDictionary<string, ConcurrentDictionary<string, int>> _carts = new();

    public void Add(string user, string sku, int quantity) =>
        _carts.GetOrAdd(user, _ => new(StringComparer.OrdinalIgnoreCase))
              .AddOrUpdate(sku, quantity, (_, old) => old + quantity);

    public bool Remove(string user, string sku) =>
        _carts.TryGetValue(user, out var cart) && cart.TryRemove(sku, out _);

    public IReadOnlyList<(string Sku, int Quantity)> Get(string user) =>
        _carts.TryGetValue(user, out var cart)
            ? cart.ToArray().Select(i => (i.Key, i.Value)).OrderBy(i => i.Key, StringComparer.Ordinal).ToList()
            : [];
}

public static class CartApi
{
    public static void Register(IServiceCollection services)
    {
        services.AddSingleton<CartStore>();
        services.ConfigureHttpJsonOptions(o =>
        {
            o.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower;
            o.SerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
        });
    }

    public static void Map(WebApplication app)
    {
        app.MapPost("/cart/items", async (AddItem item, [FromHeader(Name = "X-User")] string user, CartStore carts, IProductCatalog catalog, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(item.Sku) || item.Quantity is < 1 or > 99)
                return Results.BadRequest(new { error = "Cần sku, và quantity từ 1 tới 99." });

            var product = await catalog.FindAsync(item.Sku, ct);
            if (product is null) return Results.NotFound();

            carts.Add(user, product.Sku, item.Quantity);
            return Results.NoContent();
        });

        app.MapGet("/cart", async ([FromHeader(Name = "X-User")] string user, CartStore carts, IProductCatalog catalog, CancellationToken ct) =>
        {
            var lines = new List<CartLine>();
            foreach (var (sku, quantity) in carts.Get(user))
            {
                // Sản phẩm vừa bị gỡ khỏi danh mục thì không hiện nữa
                if (await catalog.FindAsync(sku, ct) is { } p)
                    lines.Add(new CartLine(p.Sku, p.Name, quantity, p.Price, p.Price * quantity));
            }
            return new CartView(lines, lines.Sum(l => l.LineTotal));
        });

        app.MapDelete("/cart/items/{sku}", (string sku, [FromHeader(Name = "X-User")] string user, CartStore carts) =>
            carts.Remove(user, sku) ? Results.NoContent() : Results.NotFound());
    }
}
`,
        hints: [
          "Chia ba phần: một class singleton giữ giỏ theo người dùng (chỉ SKU và số lượng), các kiểu cho request và response, và các endpoint nối hai thứ đó với `IProductCatalog`.",
          "Làm `POST` và `GET` cho chạy trước, rồi thêm phần kiểm tra. Danh mục được đưa vào endpoint qua tham số, không đưa vào singleton.",
        ],
        debrief: "Xem lại ba quyết định của bạn. Singleton có nhận service nào không: lời giải chỉ cho nó giữ dữ liệu, nên không thể có captive dependency. Giá nằm ở đâu: giỏ không lưu giá, và client gửi giá là bị từ chối. Cộng dồn có vượt 99 được không: đề chỉ giới hạn mỗi lần thêm, nên thêm hai lần 60 thành 120. Người viết yêu cầu có muốn vậy không là câu nên hỏi lại trước khi viết code. `GET /cart` còn hỏi danh mục từng món một; giỏ 50 món là 50 lượt, và bài N+1 ở chặng Junior sẽ xử lý chuyện này.",
      },
      {
        type: "steps",
        title: "Review Program.cs có khiếu nại",
        minutes: 30,
        brief: [
          "Dịch vụ đặt hàng này do một đồng nghiệp cùng AI viết, đã chạy production hai tuần. Tổ hỗ trợ báo: thỉnh thoảng đơn của khách A ghi tên khách B, có lúc API trả 500, và đơn từ đối tác gửi sang có mã hàng trống.",
          "`ShopDb` là DbContext, đăng ký bằng `AddDbContext` nên là Scoped. Đọc code rồi trả lời.",
        ],
        code: {
          lang: "csharp",
          text: cs`var builder = WebApplication.CreateBuilder(args);
builder.Services.AddDbContext<ShopDb>(o => o.UseSqlServer(builder.Configuration.GetConnectionString("Shop")));
builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddSingleton<CurrentUser>();
builder.Services.AddSingleton<OrderService>();
builder.Services.AddScoped<InvoiceBuilder>();
var app = builder.Build();

app.Use(async (HttpContext http, RequestDelegate next) =>
{
    var current = http.RequestServices.GetRequiredService<CurrentUser>();
    current.Id = http.User.Identity?.Name ?? "khách";
    await next(http);
});

app.MapPost("/orders", async (OrderRequest request, OrderService orders, CancellationToken ct) =>
    Results.Ok(await orders.PlaceAsync(request, ct)));
app.MapGet("/orders/recent", (OrderService orders) => orders.Recent());
app.Run();

public class CurrentUser { public string Id { get; set; } = ""; }

public class OrderRequest
{
    public string Sku = "";
    public required int Quantity { get; init; }
}

public class OrderService(ShopDb db, CurrentUser user, IClock clock)
{
    private readonly List<int> _recentIds = new();

    public async Task<int> PlaceAsync(OrderRequest request, CancellationToken ct)
    {
        var order = new Order { UserId = user.Id, Sku = request.Sku, Quantity = request.Quantity, At = clock.Now };
        db.Orders.Add(order);
        await db.SaveChangesAsync(ct);
        _recentIds.Add(order.Id);
        return order.Id;
    }

    public int[] Recent() => _recentIds.TakeLast(20).ToArray();
}`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu bốn dòng là gốc của các lỗi.",
            lines: [
              { at: "AddSingleton<CurrentUser>()", label: "Người dùng hiện tại bị dùng chung", why: "Cả app có một `CurrentUser`. Request của B gán `Id` khi request của A chưa kịp tạo đơn, và đơn của A ghi tên B. Phải là Scoped." },
              { at: "AddSingleton<OrderService>()", label: "Singleton giữ DbContext", why: "`OrderService` nhận `ShopDb` qua constructor nên một context phục vụ mọi request. Hai đơn cùng lúc là `InvalidOperationException`, tức các lỗi 500." },
              { at: "public string Sku = \"\";", label: "Field không được đọc từ JSON", why: "Serializer chỉ thấy property. `Sku` luôn là chuỗi rỗng dù client gửi gì, và không có lỗi nào." },
              { at: "_recentIds.Add(order.Id);", label: "Ghi vào List từ nhiều request", why: "`List<T>` không chịu được nhiều thread, sẽ mất phần tử hoặc văng lỗi. Nó còn lớn mãi vì không ai xóa bớt. Danh sách đơn mới nên đọc từ database." },
            ],
            decoys: [
              { at: "AddSingleton<IClock, SystemClock>()", why: "Đồng hồ không giữ dữ liệu gì nên singleton là hợp lý." },
              { at: "AddScoped<InvoiceBuilder>()", why: "Scoped là lựa chọn an toàn cho service nghiệp vụ. Không có dấu hiệu lỗi ở đây." },
              { at: "http.RequestServices.GetRequiredService<CurrentUser>()", why: "Lấy từ `RequestServices` là lấy theo scope của request, cách làm đúng. Sai ở chỗ `CurrentUser` được đăng ký singleton." },
              { at: "public required int Quantity", why: "`required` khiến API trả 400 khi thiếu số lượng. Dòng này viết đúng." },
              { at: "await db.SaveChangesAsync(ct);", why: "Có `await` và có truyền token. Lỗi nằm ở việc `db` bị dùng chung." },
            ],
            maxWrong: 1,
          },
          {
            kind: "one",
            q: "Bạn chạy project này ở máy mình (môi trường Development). Chuyện gì xảy ra đầu tiên?",
            options: [
              { t: "App không khởi động, báo singleton `OrderService` dùng service scoped `ShopDb`", ok: true, why: "Development kiểm tra vòng đời khi build container. Chạy thử ở máy một lần là thấy lỗi này, nên có vẻ hai tuần trước code chưa từng chạy ở Development." },
              { t: "App khởi động bình thường, và chỉ báo lỗi khi có hai request tới cùng lúc", why: "Đó là hành vi ở Production, nơi hai kiểm tra vòng đời mặc định bị tắt." },
              { t: "App không khởi động, báo `CurrentUser` không được phép là singleton", why: "Container không biết `CurrentUser` chứa dữ liệu của từng request. Lỗi về ý nghĩa như vậy chỉ con người mới thấy." },
              { t: "App không khởi động, báo `OrderRequest` có field không đọc được từ JSON", why: "Serializer bỏ qua field trong im lặng, cả lúc khởi động lẫn lúc chạy." },
            ],
          },
          {
            kind: "many",
            q: "Đồng nghiệp chỉ đổi **một** dòng: `AddSingleton<OrderService>()` thành `AddScoped<OrderService>()`. Những điều nào đúng sau khi đổi?",
            options: [
              { t: "Mỗi request có `ShopDb` riêng, hết lỗi hai thao tác trên một context", ok: true, why: "`OrderService` giờ sống cùng request, nên DbContext của nó cũng vậy." },
              { t: "`GET /orders/recent` luôn trả về mảng rỗng", ok: true, why: "`_recentIds` nằm trong `OrderService`, mà mỗi request có một bản mới. Đây là lỗi mới do cách sửa sinh ra." },
              { t: "Đơn của khách A hết bị ghi tên khách B", why: "`CurrentUser` vẫn là singleton nên vẫn bị ghi đè giữa hai request." },
              { t: "App báo lỗi vì service Scoped không được nhận `IClock` là Singleton", why: "Chiều này được phép. Chỉ cấm service sống lâu giữ service sống ngắn hơn." },
              { t: "Mã hàng trong đơn hết bị trống", why: "`Sku` vẫn là field. Vòng đời DI không liên quan tới việc đọc JSON." },
            ],
            why: "Đổi một dòng vòng đời có thể sửa một lỗi, để nguyên lỗi khác và tạo ra lỗi mới. Sau mỗi lần đổi, tìm mọi field của class đó và hỏi: giờ nó sống bao lâu.",
          },
          {
            kind: "one",
            q: "Bạn sửa xong cả bốn lỗi. Bằng chứng nào thuyết phục nhất rằng chuyện “đơn của A ghi tên B” đã hết?",
            options: [
              { t: "Test gửi đồng thời đơn của nhiều người dùng, rồi so tên trên từng đơn; chạy trên code cũ thì trượt", ok: true, why: "Test tái hiện đúng điều kiện gây lỗi, và đã được chứng minh là bắt được lỗi trên code cũ." },
              { t: "Tự đăng nhập bằng tài khoản A rồi tài khoản B, đặt mỗi bên một đơn, thấy tên đúng cả hai", why: "Hai đơn cách nhau vài giây thì code cũ cũng cho kết quả đúng. Lỗi chỉ xảy ra khi hai request chồng lên nhau." },
              { t: "App khởi động được ở Development mà không có cảnh báo nào về vòng đời", why: "Kiểm tra vòng đời không bắt được `CurrentUser` singleton, nên không chứng minh gì cho lỗi này." },
              { t: "Theo dõi production một tuần, không có khiếu nại mới nào từ khách hàng", why: "Khách không phải lúc nào cũng nhận ra hoặc báo lại. Không có khiếu nại không có nghĩa là không có lỗi." },
            ],
          },
        ],
        hints: ["Với mỗi `AddSingleton`, tìm class đó và liệt kê các field cùng tham số constructor. Thứ nào thuộc về một request hoặc một người dùng?"],
        debrief: "Ba khiếu nại có ba nguyên nhân khác nhau, và một nguyên nhân thứ tư chưa ai phàn nàn. Container chỉ phát hiện được đúng một trong bốn. Phần còn lại dựa vào câu hỏi bạn tự đặt khi đọc code: dữ liệu này là của ai, và sống bao lâu.",
      },
    ],
  },
};
