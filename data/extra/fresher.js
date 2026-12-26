// Nội dung bổ sung cấp fresher: 10 bài mới và bài giảng cho 10 bài cũ.

export const EXTRA = [
  // ───────────── LINQ & Collections ─────────────
  {
    id: "f-modify-foreach",
    level: "fresher",
    topic: "linq",
    title: "Xóa phần tử trong foreach thì văng exception",
    scenario:
      "Hàm dọn giỏ hàng bỏ các sản phẩm đã hết hàng. Test với 3 sản phẩm thì văng InvalidOperationException: 'Collection was modified; enumeration operation may not execute.'",
    code: `var cart = new List<CartItem>(items);
foreach (var item in cart)
{
    if (item.Stock == 0)
        cart.Remove(item);
}`,
    question:
      "Vì sao lỗi? Đưa ra ít nhất hai cách sửa. Nếu đổi sang `for (int i = 0; i < cart.Count; i++)` rồi `RemoveAt(i)` thì vì sao vẫn có thể sai?",
    points: [
      { text: "List<T> có version; Remove làm đổi version, MoveNext của enumerator phát hiện và ném InvalidOperationException", kw: ["version", "collection was modified", "enumerator", "movenext"] },
      { text: "Dùng RemoveAll(predicate): một lượt O(n)", kw: ["removeall", "predicate"] },
      { text: "Hoặc tạo list mới bằng Where(...).ToList(), hoặc duyệt ngược từ cuối về đầu", kw: ["where(", "tolist", "duyệt ngược", "từ cuối", "reverse"] },
      { text: "Vòng for xuôi: sau RemoveAt, phần tử kế tiếp dịch về vị trí i rồi bị i++ bỏ qua", kw: ["bỏ sót", "dịch index", "dịch chỉ số", "shift", "nhảy qua"] },
      { text: "Mỗi Remove là O(n) do dịch mảng, xóa trong vòng lặp thành O(n²)", kw: ["o(n^2)", "o(n²)", "bình phương", "dịch mảng"] },
    ],
    followUp:
      "Với `Dictionary<TKey,TValue>` trên .NET 8, gọi `Remove` trong lúc foreach có văng lỗi không? Còn `Add` thì sao?",
    lesson:
      "List<T> giữ một bộ đếm version, tăng lên mỗi lần Add, Remove, Insert. Enumerator mà foreach dùng ghi nhớ version lúc bắt đầu; ở mỗi MoveNext nó so lại, thấy khác là ném InvalidOperationException. Đây là cơ chế fail-fast có chủ đích: thà báo lỗi còn hơn duyệt trên một danh sách đã bị dịch chuyển. Cách sửa gọn nhất là `cart.RemoveAll(i => i.Stock == 0)`: một lượt O(n), dồn các phần tử còn lại đúng một lần. Nếu cần giữ list gốc, tạo list mới bằng `Where(i => i.Stock > 0).ToList()`. Nếu bắt buộc xóa theo index, duyệt ngược từ cuối về đầu. Vòng for xuôi sai vì sau `RemoveAt(i)`, phần tử i+1 dịch về vị trí i, rồi i++ nhảy qua nó: hai sản phẩm hết hàng nằm liền nhau thì sót một cái. Lỗi hay gặp: 'sửa' bằng `foreach (var x in cart.ToList()) cart.Remove(x)` — hết exception nhưng mỗi Remove vẫn dịch mảng, tổng chi phí O(n²).",
  },
  {
    id: "f-todictionary-dup",
    level: "fresher",
    topic: "linq",
    title: "ToDictionary chết vì một dòng dữ liệu trùng",
    scenario:
      "Job đồng bộ đơn hàng chạy ổn 3 tháng, hôm nay văng ArgumentException: 'An item with the same key has already been added. Key: an@x.com'.",
    code: `var byEmail = customers.ToDictionary(c => c.Email);

foreach (var order in orders)
    order.CustomerName = byEmail[order.Email].Name;`,
    question:
      "Nguyên nhân là gì, và dòng `byEmail[order.Email]` còn tiềm ẩn lỗi nào khác? Đưa ra cách sửa tùy theo ý nghĩa nghiệp vụ của dữ liệu trùng.",
    points: [
      { text: "ToDictionary ném ArgumentException khi gặp key trùng; giả định email duy nhất chưa từng được bảo đảm", kw: ["argumentexception", "trùng key", "duplicate", "same key", "key trùng"] },
      { text: "Indexer ném KeyNotFoundException khi key không tồn tại; dùng TryGetValue", kw: ["keynotfoundexception", "trygetvalue"] },
      { text: "Trùng là hợp lệ: ToLookup/GroupBy; chỉ cần một bản ghi: GroupBy rồi chọn có chủ đích, hoặc DistinctBy", kw: ["tolookup", "groupby", "distinctby"] },
      { text: "Email nên so sánh không phân biệt hoa thường: StringComparer.OrdinalIgnoreCase", kw: ["stringcomparer", "ordinalignorecase", "ignorecase", "hoa thường"] },
      { text: "Sửa tận gốc: làm sạch dữ liệu và thêm unique index/constraint ở database", kw: ["unique", "constraint", "ràng buộc", "làm sạch"] },
    ],
    followUp:
      "Viết `GroupBy(c => c.Email).ToDictionary(g => g.Key, g => g.First())` thì `First()` là bản ghi nào — có xác định được không nếu không có OrderBy?",
    lesson:
      "ToDictionary duyệt nguồn và gọi Add cho từng phần tử; Dictionary không cho hai key bằng nhau, nên gặp email trùng là ném ArgumentException và cả job dừng. Code chạy ổn 3 tháng chỉ vì dữ liệu chưa trùng; database chưa bao giờ bảo đảm email là duy nhất. Cách sửa phụ thuộc nghiệp vụ: nếu một email thật sự thuộc nhiều khách, dùng ToLookup hoặc GroupBy để giữ tất cả; nếu chỉ cần một bản ghi, hãy chọn có chủ đích, ví dụ lấy bản cập nhật mới nhất của mỗi nhóm, đừng lấy đại. Nên truyền thêm `StringComparer.OrdinalIgnoreCase` để email không phân biệt hoa thường. Indexer `byEmail[key]` ném KeyNotFoundException khi đơn hàng mang email không có trong danh sách; dùng TryGetValue và quyết định rõ cách xử lý trường hợp thiếu. Sửa tận gốc bằng unique index trên cột Email sau khi làm sạch dữ liệu. Lỗi hay gặp: bọc try/catch rồi bỏ qua.",
  },

  // ───────────── Async / Threading ─────────────
  {
    id: "f-sequential-await",
    level: "fresher",
    topic: "async",
    title: "Dashboard chậm 3 giây dù mỗi API chỉ mất 1 giây",
    scenario:
      "Endpoint dashboard gọi 3 service độc lập (đơn hàng, tồn kho, khuyến mãi), mỗi service khoảng 1 giây. Tổng thời gian luôn khoảng 3 giây dù code 'đã dùng async'.",
    code: `var orders = await _orderApi.GetAsync(id);
var stock  = await _stockApi.GetAsync(id);
var promos = await _promoApi.GetAsync(id);
return new Dashboard(orders, stock, promos);`,
    question:
      "Vì sao mất 3 giây? Viết lại để ba lời gọi chạy đồng thời. Thời gian mới là bao nhiêu, và bạn đọc kết quả của từng lời gọi thế nào?",
    points: [
      { text: "await tuần tự: lời gọi sau chỉ bắt đầu khi lời gọi trước xong; async không tự chạy song song", kw: ["tuần tự", "sequential", "lần lượt", "nối tiếp"] },
      { text: "Khởi tạo cả ba Task trước rồi await Task.WhenAll; thời gian bằng lời gọi chậm nhất", kw: ["whenall", "song song", "parallel", "concurrent", "đồng thời"] },
      { text: "Đọc kết quả bằng await từng Task (hoặc .Result sau WhenAll vì Task đã xong nên không block)", kw: ["await t1", "await từng", ".result", "đã xong", "không block"] },
      { text: "Không cần Task.Run cho việc I/O-bound", kw: ["task.run", "i/o-bound", "io-bound", "i/o bound"] },
    ],
    followUp:
      "Nếu phải gọi 500 API thay vì 3, bắn hết bằng WhenAll cùng lúc có vấn đề gì? Bạn giới hạn số lời gọi đồng thời thế nào?",
    lesson:
      "`await` nghĩa là 'tạm dừng method này cho tới khi Task xong', không phải 'chạy song song'. Ba lệnh await liên tiếp vẫn tuần tự: lời gọi thứ hai chỉ bắt đầu khi lời gọi thứ nhất xong, nên tổng là 3 giây; async chỉ giúp không chiếm thread lúc chờ. Muốn chạy đồng thời, hãy khởi động cả ba Task trước (`var t1 = _orderApi.GetAsync(id);`…), rồi `await Task.WhenAll(t1, t2, t3)` và đọc `t1.Result` — lúc này Task đã xong nên không block. Thời gian còn bằng lời gọi chậm nhất. Không cần Task.Run cho I/O: nó chỉ đẩy việc sang thread khác. Hai điều cần biết khi đi tiếp sang chặng Junior: `await Task.WhenAll` chỉ ném lỗi đầu tiên dù nhiều Task cùng lỗi, và không được chạy đồng thời nhiều query trên cùng một DbContext.",
  },
  {
    id: "f-lock-await",
    level: "fresher",
    topic: "async",
    title: "Không biên dịch được vì await trong lock",
    scenario:
      "Bạn muốn chỉ một request được làm mới access token tại một thời điểm, nhưng code báo lỗi CS1996. Một bạn đề xuất đổi `await` thành `.Result` cho chạy được.",
    code: `private readonly object _gate = new();

public async Task<string> GetTokenAsync()
{
    lock (_gate)
    {
        if (_token is null || _token.IsExpired)
            _token = await _auth.FetchAsync();
        return _token.Value;
    }
}`,
    question:
      "Vì sao C# cấm `await` trong `lock`? Đề xuất dùng `.Result` sai ở đâu? Viết lại cho đúng.",
    points: [
      { text: "lock dùng Monitor gắn với thread sở hữu; sau await có thể chạy tiếp trên thread khác nên không nhả khóa đúng được", kw: ["monitor", "thread affinity", "thread khác", "synchronizationlockexception", "sở hữu"] },
      { text: ".Result block thread suốt lúc gọi mạng, các request chờ khóa cũng chiếm thread, dễ cạn thread pool", kw: ["block", "starvation", "thread pool", "chặn thread"] },
      { text: "Dùng SemaphoreSlim(1, 1) với WaitAsync và Release trong finally", kw: ["semaphoreslim", "waitasync", "release", "finally"] },
      { text: "Kiểm tra lại token sau khi vào vùng khóa vì request trước có thể đã làm mới", kw: ["kiểm tra lại", "double-check", "double check", "check lại"] },
    ],
    followUp:
      "SemaphoreSlim(1, 1) có reentrant không? Nếu bên trong vùng khóa lại gọi `GetTokenAsync()` thì chuyện gì xảy ra?",
    lesson:
      "`lock` dùng Monitor, và Monitor ghi nhận thread nào đang sở hữu khóa. Sau `await`, phần còn lại của method có thể chạy tiếp trên một thread khác của thread pool; thread đó gọi Monitor.Exit sẽ gặp SynchronizationLockException vì không sở hữu khóa. Compiler chặn từ sớm bằng lỗi CS1996. Đổi sang `.Result` thì biên dịch được nhưng sai kiểu khác: thread bị chặn suốt lúc gọi mạng, các request chờ khóa cũng giữ thread, tải cao là cạn thread pool. Công cụ đúng là `SemaphoreSlim(1, 1)`: không gắn với thread và có `WaitAsync()` để chờ không block. Mẫu chuẩn: `await _sem.WaitAsync(); try { ... } finally { _sem.Release(); }` — Release trong finally để exception không làm kẹt khóa. Bên trong vẫn kiểm tra lại token, vì request chờ phía sau có thể vào khi token vừa được làm mới. Lỗi hay gặp: tạo SemaphoreSlim mới trong mỗi lần gọi thay vì dùng chung một field.",
  },
  {
    id: "f-cancellation-token",
    level: "fresher",
    topic: "async",
    title: "Người dùng đóng tab, query báo cáo vẫn chạy 40 giây",
    scenario:
      "Người dùng hay bấm F5 liên tục ở trang báo cáo. Monitor database thấy cùng một query nặng chạy chồng 5–6 bản, mỗi bản 40 giây, dù trình duyệt đã hủy các request cũ.",
    code: `[HttpGet("report")]
public async Task<IActionResult> Report(int year)
{
    var rows = await _db.Sales
        .Where(s => s.Year == year)
        .GroupBy(s => s.Region)
        .Select(g => new { Region = g.Key, Total = g.Sum(x => x.Amount) })
        .ToListAsync();
    return Ok(rows);
}`,
    question:
      "Vì sao query cũ không dừng khi client đã ngắt? Sửa thế nào để hủy được tới tận database? Khi request bị hủy thì log và xử lý exception ra sao?",
    points: [
      { text: "Không có CancellationToken nên code không biết client đã ngắt kết nối", kw: ["cancellationtoken", "không truyền token", "thiếu token"] },
      { text: "Thêm tham số CancellationToken vào action, ASP.NET Core gắn nó với HttpContext.RequestAborted", kw: ["requestaborted", "tham số cancellationtoken", "bind"] },
      { text: "Truyền token xuống ToListAsync, HttpClient, Task.Delay...; SqlClient gửi lệnh hủy để SQL Server dừng query", kw: ["truyền xuống", "truyền tiếp", "propagate", "tolistasync(", "hủy query"] },
      { text: "OperationCanceledException/TaskCanceledException là kết quả bình thường, không log như lỗi", kw: ["operationcanceledexception", "taskcanceledexception", "không phải lỗi", "log error"] },
      { text: "Vòng lặp CPU tự kiểm tra ThrowIfCancellationRequested; thao tác ghi quan trọng có thể cố ý không hủy", kw: ["throwifcancellationrequested", "iscancellationrequested", "cancellationtoken.none"] },
    ],
    followUp:
      "Ngoài hủy query, bạn làm gì để 6 lần F5 liên tiếp không tạo ra 6 lần tính cùng một báo cáo?",
    lesson:
      "Khi trình duyệt hủy request (đóng tab, F5), Kestrel phát hiện kết nối đóng và kích hoạt `HttpContext.RequestAborted`. Đó chỉ là tín hiệu: code không đọc nó thì không có gì dừng. Khai báo tham số `CancellationToken ct` trong action, ASP.NET Core tự gắn nó với RequestAborted. Rồi truyền token xuống từng lời gọi async: `ToListAsync(ct)`, `GetAsync(url, ct)`. Khi token bị hủy, SqlClient gửi tín hiệu hủy lệnh để SQL Server dừng query thay vì chạy hết 40 giây. Vòng lặp tính toán thuần CPU không tự dừng; hãy gọi `ct.ThrowIfCancellationRequested()` định kỳ. Việc hủy được báo bằng OperationCanceledException (hoặc lớp con TaskCanceledException) — đây là kết quả bình thường, đừng log thành Error. Không phải thao tác nào cũng nên hủy: đang ghi một giao dịch thanh toán thì nên cho chạy xong, ví dụ truyền `CancellationToken.None`. Lỗi hay gặp: nhận token ở controller nhưng quên truyền vào service và repository, nên mọi thứ vẫn chạy như cũ.",
  },

  // ───────────── ASP.NET Core ─────────────
  {
    id: "f-singleton-state",
    level: "fresher",
    topic: "aspnet",
    title: "Khách A thấy giỏ hàng của khách B",
    scenario:
      "Demo nội bộ chạy đúng khi một người test. Khi 20 người cùng thử, giỏ hàng lẫn sản phẩm của nhau, thỉnh thoảng API còn văng exception lạ từ bên trong List<T>.Add.",
    code: `public class CartService
{
    private readonly List<CartItem> _items = new();
    public void Add(CartItem item) => _items.Add(item);
    public IReadOnlyList<CartItem> Items => _items;
}

builder.Services.AddSingleton<CartService>();`,
    question:
      "Giải thích vì sao dữ liệu bị lẫn và vì sao có exception. Nếu đổi sang `AddScoped` thì giỏ hàng có hoạt động đúng không? Giải pháp đúng là gì?",
    points: [
      { text: "Singleton: một instance duy nhất dùng chung cho mọi request và mọi người dùng", kw: ["singleton", "một instance", "dùng chung", "shared"] },
      { text: "List<T> không thread-safe; nhiều request ghi đồng thời làm hỏng dữ liệu hoặc ném exception", kw: ["thread-safe", "thread safe", "race condition", "đồng thời", "concurrent"] },
      { text: "Scoped chỉ sống trong một request nên giỏ hàng mất sau mỗi request; Scoped không phải 'theo người dùng'", kw: ["scoped", "mỗi request", "theo request", "per request"] },
      { text: "State theo người dùng lưu ở database, Redis hoặc session, có key theo UserId/cartId", kw: ["database", "redis", "session", "distributed cache", "userid"] },
      { text: "Singleton chỉ nên stateless hoặc giữ dữ liệu dùng chung thật sự bằng cấu trúc thread-safe", kw: ["stateless", "concurrentdictionary", "không lưu state"] },
    ],
    followUp:
      "Ứng dụng chạy 3 instance sau load balancer — lưu giỏ hàng trong Session mặc định (in-memory) có còn ổn không?",
    lesson:
      "Lifetime trong DI quyết định ai dùng chung instance. Singleton nghĩa là cả ứng dụng chỉ có một CartService, nên field `_items` là một danh sách duy nhất cho mọi người dùng: A thêm hàng thì B cũng thấy. Kestrel xử lý nhiều request song song, nên còn lỗi thứ hai: List<T> không thread-safe. Hai thread cùng Add có thể ghi đè nhau, làm mất phần tử, hoặc ném exception khi mảng bên trong đang mở rộng. Đổi sang Scoped thì hết lẫn, nhưng giỏ hàng mất sau mỗi request, vì Scoped là 'một instance mỗi request', không phải 'mỗi người dùng'. State theo người dùng phải lưu ở nơi có key rõ ràng: database, Redis hoặc session, theo UserId hoặc cartId. Singleton dành cho dịch vụ stateless hoặc dữ liệu dùng chung thật sự, khi đó dùng cấu trúc thread-safe như ConcurrentDictionary. Lỗi hay gặp: chỉ test một mình nên không thấy lỗi đồng thời.",
  },
  {
    id: "f-json-binding",
    level: "fresher",
    topic: "aspnet",
    title: "POST gửi đủ dữ liệu mà FullName luôn null",
    scenario:
      "Controller có [ApiController]. App mobile gửi JSON kiểu snake_case; API trả 200 nhưng bản ghi lưu xuống có FullName = null, không có lỗi nào trong log.",
    code: `public class CreateUserDto
{
    public string FullName;
    public int Age { get; set; }
}

[HttpPost]
public IActionResult Create(CreateUserDto dto) => Ok(dto);

// Client gửi: {"full_name":"An","age":20}
// Nhận về:    {"age":20}`,
    question:
      "Có mấy nguyên nhân khiến FullName không được nhận? Vì sao không hề có lỗi? Sửa thế nào, và làm sao để lần sau sai tên trường bị phát hiện ngay?",
    points: [
      { text: "System.Text.Json mặc định chỉ làm việc với public property, bỏ qua field (trừ khi IncludeFields/[JsonInclude])", kw: ["field", "includefields", "jsoninclude", "{ get; set; }", "property"] },
      { text: "ASP.NET Core dùng camelCase, không phân biệt hoa thường, nhưng full_name không khớp FullName", kw: ["camelcase", "snake_case", "full_name", "không khớp", "naming"] },
      { text: "Sửa bằng [JsonPropertyName] hoặc JsonNamingPolicy.SnakeCaseLower (.NET 8+) trong AddJsonOptions", kw: ["jsonpropertyname", "snakecaselower", "jsonnamingpolicy", "addjsonoptions", "propertynamingpolicy"] },
      { text: "Trường JSON lạ bị bỏ qua im lặng; .NET 8+ có UnmappedMemberHandling.Disallow để báo lỗi", kw: ["unmappedmemberhandling", "disallow", "trường lạ", "bỏ qua im lặng"] },
      { text: "Thêm validation [Required] để thiếu dữ liệu thì trả 400 thay vì lưu null", kw: ["[required]", "required", "validation", "modelstate"] },
    ],
    followUp:
      "Sau khi đổi FullName thành property, project bật nullable, client vẫn gửi `full_name` — giờ API trả 400 'The FullName field is required'. Vì sao?",
    lesson:
      "Với [ApiController], tham số kiểu class được bind từ body bằng System.Text.Json. Serializer này mặc định chỉ làm việc với public property; public field bị bỏ qua cả khi đọc lẫn khi ghi, nên FullName không được gán và cũng không có trong response. Muốn dùng field phải bật `IncludeFields` hoặc gắn `[JsonInclude]`, nhưng cách tự nhiên là đổi thành property `{ get; set; }`. Nguyên nhân thứ hai là tên: ASP.NET Core dùng JsonSerializerDefaults.Web, tức camelCase và không phân biệt hoa thường, nên `fullName` hay `FULLNAME` đều khớp, còn `full_name` thì không. Sửa từng property bằng `[JsonPropertyName(\"full_name\")]`, hoặc cả API bằng `PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower` (.NET 8+) trong AddJsonOptions. Không có lỗi vì trường JSON không khớp với member nào bị bỏ qua theo mặc định. Muốn phát hiện sớm, đặt `UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow` (.NET 8+) và thêm [Required] cho trường bắt buộc. Lỗi hay gặp: đổi naming policy toàn cục giữa chừng, làm hỏng mọi client đang gửi camelCase.",
  },

  // ───────────── SQL ─────────────
  {
    id: "f-not-in-null",
    level: "fresher",
    topic: "sql",
    title: "NOT IN trả về 0 dòng dù chắc chắn có dữ liệu",
    scenario:
      "Cần liệt kê nhân viên không quản lý ai. Bảng Employees có 500 người, 40 người là quản lý, nhưng query trả về 0 dòng. Tuần trước vẫn đúng — hôm qua có người thêm CEO với ManagerId = NULL.",
    code: `var sql = """
    SELECT Id, Name FROM Employees
    WHERE Id NOT IN (SELECT ManagerId FROM Employees);
    """;
var rows = await conn.QueryAsync<Employee>(sql); // Dapper`,
    question:
      "Vì sao thêm một dòng có NULL lại làm query trả rỗng? Viết lại cho đúng. Viết `WHERE ManagerId = NULL` để tìm CEO thì có ra kết quả không?",
    points: [
      { text: "Logic ba giá trị: so sánh với NULL cho UNKNOWN, WHERE chỉ giữ dòng TRUE", kw: ["unknown", "three-valued", "ba giá trị", "3 giá trị"] },
      { text: "NOT IN tương đương chuỗi phép <> nối bằng AND; có một NULL thì không dòng nào TRUE", kw: ["<> null", "!= null", "not in", "chuỗi and"] },
      { text: "Dùng NOT EXISTS hoặc lọc IS NOT NULL trong subquery", kw: ["not exists", "is not null"] },
      { text: "= NULL luôn UNKNOWN nên không trả dòng nào; phải dùng IS NULL", kw: ["is null", "= null"] },
      { text: "LEFT JOIN rồi lọc IS NULL ở bảng bên phải cũng là một cách anti-join", kw: ["left join", "anti-join", "anti join"] },
    ],
    followUp:
      "Khi cột không có NULL, `NOT IN` và `NOT EXISTS` có cho cùng kết quả không? Còn `COUNT(ManagerId)` khác `COUNT(*)` thế nào trên bảng này?",
    lesson:
      "SQL dùng logic ba giá trị: TRUE, FALSE và UNKNOWN. Với ANSI_NULLS ON (mặc định), mọi phép so sánh với NULL, kể cả `NULL = NULL`, đều cho UNKNOWN, và WHERE chỉ giữ dòng TRUE. `Id NOT IN (1, 2, NULL)` thực chất là `Id <> 1 AND Id <> 2 AND Id <> NULL`; vế cuối luôn UNKNOWN nên cả biểu thức không bao giờ TRUE — chỉ một ManagerId NULL là query trả rỗng. Cách an toàn là NOT EXISTS: `WHERE NOT EXISTS (SELECT 1 FROM Employees m WHERE m.ManagerId = e.Id)`, vì nó chỉ hỏi 'có dòng nào khớp không', còn NULL đơn giản là không khớp. Hoặc thêm `WHERE ManagerId IS NOT NULL` vào subquery. Muốn tìm dòng NULL phải viết `IS NULL`; `= NULL` không bao giờ trả dòng nào. Lỗi hay gặp: test trên dữ liệu mẫu không có NULL, nên lỗi chỉ lộ ra trên production.",
  },
  {
    id: "f-left-join-where",
    level: "fresher",
    topic: "sql",
    title: "LEFT JOIN mà khách chưa mua vẫn biến mất",
    scenario:
      "Báo cáo 'doanh thu năm 2025 theo khách, kể cả khách chưa mua' phải trả về 1.200 khách nhưng chỉ ra 830 — đúng bằng số khách có đơn trong năm.",
    code: `var sql = """
    SELECT c.Id, c.Name, SUM(o.Total) AS Revenue
    FROM Customers c
    LEFT JOIN Orders o ON o.CustomerId = c.Id
    WHERE o.CreatedAt >= '2025-01-01' AND o.CreatedAt < '2026-01-01'
    GROUP BY c.Id, c.Name;
    """;`,
    question:
      "Vì sao LEFT JOIN lại cư xử như INNER JOIN? Sửa thế nào? Sau khi sửa, khách chưa mua có Revenue là gì và muốn hiện 0 thì làm sao?",
    points: [
      { text: "WHERE chạy sau JOIN; khách không có đơn có cột Orders là NULL, điều kiện ra UNKNOWN nên bị loại", kw: ["sau join", "unknown", "cột null", "giá trị null"] },
      { text: "Kết quả thực tế giống INNER JOIN", kw: ["inner join", "như inner", "thành inner"] },
      { text: "Chuyển điều kiện lọc bảng bên phải vào mệnh đề ON", kw: ["mệnh đề on", "vào on", "điều kiện on", "and o.createdat", "join on"] },
      { text: "SUM không có giá trị nào trả NULL; dùng COALESCE hoặc ISNULL để ra 0", kw: ["coalesce", "isnull"] },
      { text: "Điều kiện của bảng bên trái vẫn để ở WHERE; hoặc lọc Orders trước trong subquery/CTE", kw: ["bảng bên trái", "subquery", "common table", "lọc trước"] },
    ],
    followUp:
      "Thêm `COUNT(*) AS OrderCount` thì khách chưa mua lại ra 1 — vì sao, và sửa thế nào?",
    lesson:
      "Về logic, câu SELECT xử lý FROM/JOIN trước, rồi mới tới WHERE, GROUP BY. LEFT JOIN giữ mọi khách; khách không có đơn nhận một dòng với mọi cột của Orders là NULL. Sau đó WHERE so sánh `o.CreatedAt >= '2025-01-01'` trên NULL, ra UNKNOWN, dòng bị loại — LEFT JOIN thực tế thành INNER JOIN. Quy tắc: điều kiện lọc bảng bên phải đặt trong ON (`ON o.CustomerId = c.Id AND o.CreatedAt >= ...`), nghĩa là 'chỉ ghép những đơn thỏa điều kiện', còn khách vẫn được giữ. Điều kiện của bảng bên trái, như `c.IsActive = 1`, vẫn ở WHERE. Cách khác là lọc Orders trong subquery hoặc CTE rồi mới LEFT JOIN. Khách chưa mua có `SUM(o.Total)` là NULL vì không có giá trị nào để cộng; dùng `COALESCE(SUM(o.Total), 0)`. Lỗi hay gặp: vá bằng `WHERE (...) OR o.Id IS NULL` — trông đúng nhưng vẫn loại mất khách chỉ có đơn ở năm khác.",
  },
  {
    id: "f-non-sargable",
    level: "fresher",
    topic: "sql",
    title: "Có index rồi mà query vẫn quét cả bảng",
    scenario:
      "Bảng Orders 20 triệu dòng, đã có index trên CreatedAt và trên Email. Cả hai query dưới mất 8–10 giây: query thứ nhất hiện Clustered Index Scan, query thứ hai hiện Index Scan đọc hết 20 triệu dòng của IX_Orders_Email, không có Index Seek nào.",
    code: `// Index có sẵn: IX_Orders_CreatedAt, IX_Orders_Email
var byMonth = """
    SELECT Id, Total FROM Orders
    WHERE YEAR(CreatedAt) = 2025 AND MONTH(CreatedAt) = 9;
    """;
var byDomain = """
    SELECT Id, Email FROM Orders
    WHERE Email LIKE '%@gmail.com';
    """;`,
    question:
      "Vì sao index không được dùng để seek? Viết lại query thứ nhất. Query thứ hai xử lý thế nào? Bạn kiểm chứng cải thiện bằng cách nào?",
    points: [
      { text: "Bọc cột trong hàm làm điều kiện không sargable: phải tính hàm trên từng dòng nên scan", kw: ["sargable", "non-sargable", "hàm trên cột", "function on column", "bọc cột"] },
      { text: "Viết lại dạng khoảng nửa mở: CreatedAt >= '2025-09-01' AND CreatedAt < '2025-10-01'", kw: ["2025-10-01", "range", "nửa mở", "half-open", ">= '2025"] },
      { text: "LIKE với wildcard ở đầu không seek được; cần cột domain riêng hoặc full-text search", kw: ["wildcard", "leading", "like '%", "full-text", "fulltext"] },
      { text: "Kiểm chứng bằng execution plan (Index Seek vs Scan) và SET STATISTICS IO (logical reads)", kw: ["index seek", "execution plan", "statistics io", "logical reads"] },
      { text: "BETWEEN '...09-01' AND '...09-30' trên cột datetime bỏ sót dữ liệu sau 00:00 ngày cuối", kw: ["between", "bỏ sót", "23:59", "00:00"] },
    ],
    followUp:
      "Cột Email là varchar nhưng code C# gửi tham số kiểu nvarchar — chuyện gì có thể xảy ra với index, và bạn kiểm tra trong execution plan ở đâu?",
    lesson:
      "Index B-tree trên CreatedAt là danh sách sắp xếp theo giá trị gốc của cột. Optimizer chỉ seek được khi điều kiện so trực tiếp cột với một giá trị hoặc một khoảng — điều kiện sargable. `YEAR(CreatedAt) = 2025` bọc cột trong hàm: index sắp theo CreatedAt chứ không theo YEAR(CreatedAt), nên SQL Server phải đọc từng dòng, tính hàm rồi mới so. Viết lại thành khoảng nửa mở `CreatedAt >= '2025-09-01' AND CreatedAt < '2025-10-01'`: kết quả như cũ nhưng seek thẳng tới đoạn cần đọc. Đừng dùng `BETWEEN ... AND '2025-09-30'` với cột datetime: đơn sau 00:00 ngày 30 bị bỏ sót. `LIKE 'abc%'` vẫn seek được vì biết điểm bắt đầu, còn `LIKE '%@gmail.com'` thì không; cần cột domain riêng có index, hoặc full-text search. Kiểm chứng bằng execution plan (Seek thay cho Scan) và `SET STATISTICS IO ON` để so logical reads. Lỗi hay gặp: tạo thêm index mà không sửa điều kiện.",
  },
];

export const LESSONS = {
  "f-struct-copy":
    "Biến kiểu struct chứa chính dữ liệu, còn biến kiểu class chứa một tham chiếu tới object trên heap. Vì vậy `var b = a` với struct sao chép toàn bộ các field: sửa b không ảnh hưởng a, in ra 1. Đổi sang class thì phép gán chỉ sao chép tham chiếu, a và b cùng trỏ một object, in ra 2. Câu 'struct luôn nằm trên stack' là sai: struct nằm ở nơi chứa nó. Biến cục bộ thường ở stack hoặc register, nhưng struct là field của class, phần tử mảng, hay biến bị lambda hoặc async method capture thì nằm trên heap. Gán struct vào object hoặc interface gây boxing, tạo bản sao mới trên heap. Lỗi hay gặp: struct mutable trong List — `list[0].X = 5` không biên dịch (CS1612) vì indexer trả về bản sao; sửa qua biến tạm thì phần tử trong list vẫn không đổi.",
  "f-string-concat":
    "string trong .NET là immutable: `s += x` không nối vào chuỗi cũ mà cấp phát chuỗi mới rồi copy toàn bộ nội dung cũ sang. Ở vòng thứ i, chi phí copy tỉ lệ với độ dài hiện tại, nên tổng là 1 + 2 + … + n, tức O(n²), kèm hàng trăm nghìn chuỗi tạm mà GC phải dọn. StringBuilder giữ buffer mở rộng theo từng chunk, Append chỉ ghi thêm vào cuối nên chi phí gần tuyến tính; biết trước kích thước thì truyền capacity. Với file rất lớn, ghi thẳng từng dòng vào StreamWriter thay vì dựng cả chuỗi trong RAM. Lưu ý `a + b + c` trong một biểu thức được compiler gộp thành một lần String.Concat; cái chậm là nối lặp qua nhiều vòng. Lỗi hay gặp: dùng StringBuilder nhưng vẫn viết `sb.Append(a + \",\" + b)`, tạo chuỗi tạm ở mỗi vòng.",
  "f-asenumerable":
    "`db.Users` là IQueryable: mỗi toán tử LINQ chỉ ghép thêm vào expression tree, đến khi enumerate (ToList, foreach) EF Core mới dịch cả cây thành một câu SQL. `AsEnumerable()` cắt cây tại đó: phần trước nó thành `SELECT ... FROM Users` không có WHERE, còn Where và Take phía sau chạy bằng LINQ to Objects trên từng dòng vừa đọc về. Mỗi dòng phải đi qua mạng, được materialize và mặc định còn bị change tracker giữ lại; nếu người trên 18 tuổi hiếm, hoặc có OrderBy sau AsEnumerable, gần như cả 3 triệu dòng bị kéo về. Bỏ AsEnumerable để Where thành WHERE và Take thành TOP chạy ngay ở database. Chỉ dùng AsEnumerable có chủ đích: sau khi đã lọc và Select đủ hẹp ở SQL, để gọi tiếp một hàm C# không dịch được. Lỗi hay gặp: repository trả về IEnumerable hoặc gọi ToList quá sớm, khiến mọi điều kiện thêm sau đều chạy trong RAM.",
  "f-async-void":
    "Method `async Task` đóng gói kết quả và exception vào Task; caller await Task đó thì exception được ném lại đúng chỗ và try/catch bắt được. `async void` không có Task nào để trả về, nên khi exception xảy ra, nó được ném lên SynchronizationContext có mặt lúc method bắt đầu. ASP.NET Core và console không có SynchronizationContext, nên exception bị ném trên thread pool, thành unhandled exception và kết thúc process. try/catch quanh `SaveAsync()` không thấy nó, vì lời gọi đã trả về tại await đầu tiên. `async void` chỉ hợp lý cho event handler (WinForms, WPF, MAUI) vì chữ ký delegate bắt buộc trả void; khi đó hãy tự try/catch bên trong handler. Mọi chỗ khác dùng `async Task` và await. Lỗi hay gặp: truyền lambda async vào tham số kiểu Action, như `list.ForEach(async x => await SendAsync(x))` — lambda đó chính là async void.",
  "f-di-captive":
    "DI container có ba lifetime: Singleton sống suốt đời ứng dụng, Scoped sống một request, Transient tạo mới mỗi lần resolve. Singleton chỉ được tạo một lần, nên mọi dependency inject qua constructor của nó bị giữ lại và sống lâu bằng nó — đó là captive dependency. AppDbContext lẽ ra bị hủy sau mỗi request giờ bị mọi request dùng chung: change tracker phình dần, và vì DbContext không thread-safe, hai request đồng thời sẽ gặp InvalidOperationException 'A second operation was started on this context instance…'. Ở Development, ASP.NET Core bật ValidateScopes nên báo 'Cannot consume scoped service … from singleton' ngay khi khởi động hoặc resolve; production mặc định không kiểm tra nên lỗi lộ muộn. Cách sửa: inject IDbContextFactory<AppDbContext> (đăng ký bằng AddDbContextFactory) hoặc IServiceScopeFactory rồi tạo scope cho từng thao tác; hoặc hạ PriceCache xuống Scoped nếu nó không cần sống lâu. Lỗi hay gặp: tạo scope bằng CreateScope nhưng quên dispose.",
  "f-hashcode":
    "Dictionary và HashSet không so sánh key với từng phần tử. Chúng gọi GetHashCode để chọn bucket, rồi chỉ gọi Equals với các phần tử trong bucket đó có cùng hash. Class Money override Equals nhưng giữ GetHashCode mặc định của object, vốn dựa trên danh tính object, nên hai object cùng giá trị gần như chắc chắn có hash khác nhau: Dictionary tìm sai bucket và Equals không bao giờ được gọi. Hợp đồng bắt buộc: hai object Equals nhau thì phải cùng hash code; ngược lại thì không cần. Sửa bằng `HashCode.Combine(Amount, Currency)` trong GetHashCode, hoặc gọn hơn là `record Money(decimal Amount, string Currency)` để compiler sinh cả Equals, GetHashCode và ==. Key nên bất biến: nếu sửa Amount sau khi đã Add, hash mới trỏ sang bucket khác, phần tử vẫn nằm trong dictionary nhưng không tìm lại được nữa. Lỗi hay gặp: đưa vào GetHashCode một field không tham gia Equals.",
  "f-multiple-enum":
    "IEnumerable không phải dữ liệu mà là công thức để lấy dữ liệu. Với IQueryable, mỗi lần enumerate là một lần gửi SQL; với method dùng `yield return`, mỗi lần enumerate là một lần chạy lại thân method từ đầu. Ở đây `Count()` là lần thứ nhất (biến khai báo là IEnumerable nên EF chạy nguyên câu SELECT rồi đếm trong RAM; chỉ IQueryable mới ra SELECT COUNT), `foreach` là lần thứ hai. Cách sửa: materialize một lần bằng `ToList()` rồi dùng thuộc tính `Count` của list. Chỉ cần biết có phần tử hay không thì `Any()` rẻ hơn `Count() > 0` vì dừng ở phần tử đầu (với IQueryable, SQL dùng EXISTS). Trì hoãn thực thi có lợi khi còn muốn ghép thêm Where, OrderBy trước khi chạy, hoặc xử lý dữ liệu lớn theo luồng mà không giữ hết trong RAM. Analyzer CA1851 cảnh báo 'possible multiple enumerations'. Lỗi hay gặp: thêm ToList để sửa, nhưng đặt nó trước Where nên kéo cả bảng chưa lọc về.",
  "f-rethrow":
    "Stack trace của exception được ghi lại khi nó lan qua từng stack frame. `throw ex;` là một lần ném mới, nên runtime ghi đè stack trace, bắt đầu lại từ dòng 42 — mọi dấu vết về chỗ lỗi thật trong ProcessOrder biến mất. `throw;` không kèm biến ném lại chính exception đang xử lý và giữ nguyên stack trace gốc. Nếu cần ném lại ở chỗ khác, ví dụ exception bắt được từ thread khác, dùng `ExceptionDispatchInfo.Capture(ex).Throw()`. Khi muốn thêm ngữ cảnh nghiệp vụ, bọc lại bằng `throw new OrderProcessingException(message, ex)` — exception gốc nằm trong InnerException. Khối catch còn hai lỗi: chỉ log `ex.Message` làm mất kiểu exception, stack trace và inner exception (hãy dùng `_log.LogError(ex, ...)`); và catch Exception chung chỉ để log rồi ném lại thường sinh log trùng ở nhiều tầng. Exception filter `when (...)` giúp chỉ bắt đúng trường hợp xử lý được. Analyzer CA2200 cảnh báo `throw ex`.",
  "f-sql-injection":
    "Khi nối chuỗi, input của người dùng trở thành một phần cú pháp SQL. Nhập `' OR 1=1 --` sẽ đóng dấu nháy, thêm điều kiện luôn đúng và biến phần còn lại thành comment, nên WHERE trả về mọi dòng. Tham số hóa giải quyết tận gốc: câu lệnh và giá trị được gửi riêng, giá trị không bao giờ được parse như code. Trong EF Core, cách tốt nhất là LINQ `db.Users.Where(u => u.Name == name)`. Cần SQL thuần thì dùng `FromSql` (EF Core 7+) hoặc `FromSqlInterpolated` với chuỗi nội suy: chúng nhận FormattableString và tự biến mỗi lỗ `{name}` thành DbParameter. FromSqlRaw chỉ an toàn khi truyền tham số riêng, như `FromSqlRaw(\"... WHERE Name = {0}\", name)`. Lỗi hay gặp: dựng chuỗi nội suy vào biến string trước rồi mới truyền vào FromSqlRaw — giá trị đã bị nối thẳng. Tên cột trong ORDER BY không tham số hóa được, phải kiểm tra theo whitelist.",
  "f-dispose":
    "FileStream bọc một file handle của hệ điều hành. Mở bằng FileMode.Create, handle giữ file với chế độ chia sẻ hạn chế (mặc định chỉ cho tiến trình khác đọc), nên chừng nào handle chưa đóng thì không ai xóa hay ghi được file. Handle chỉ được trả lại khi gọi Dispose. GC không giúp được nhiều: nó quản lý bộ nhớ managed, không coi handle là tài nguyên khan hiếm; finalizer rồi cũng đóng file nhưng không ai biết khi nào. Tệ hơn, StreamWriter giữ dữ liệu trong buffer riêng và không có finalizer để tự flush; không Flush hoặc Dispose thì phần cuối file có thể không bao giờ được ghi. Sửa bằng `using var writer = new StreamWriter(path);` — Dispose StreamWriter sẽ flush rồi đóng luôn stream bên dưới, kể cả khi có exception. Lỗi hay gặp: gọi Close ở cuối hàm nhưng không đặt trong finally, nên exception giữa chừng vẫn làm rò handle.",
};
