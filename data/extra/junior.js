// Nội dung bổ sung cấp junior: 10 bài mới và bài giảng cho 10 bài cũ.

export const EXTRA = [
  // ───────────── aspnet ─────────────
  {
    id: "j-response-started",
    level: "junior",
    topic: "aspnet",
    title: "Header X-Elapsed-Ms làm log đầy exception",
    scenario:
      "Bạn thêm middleware gắn thời gian xử lý vào header. Endpoint trả 204 thì có header, còn mọi endpoint trả JSON thì không có, và log đầy `InvalidOperationException: Headers are read-only, response has already started`.",
    code: `app.Use(async (context, next) =>
{
    var sw = Stopwatch.StartNew();
    await next(context);
    context.Response.Headers["X-Elapsed-Ms"] =
        sw.ElapsedMilliseconds.ToString();
});`,
    question:
      "Vì sao chỉ endpoint có body mới lỗi? Sửa middleware thế nào cho đúng? Nếu mục tiêu thật chỉ là theo dõi latency thì có cách nào tốt hơn header?",
    points: [
      { text: "Header phải gửi trước body; khi endpoint ghi body thì response đã bắt đầu (Response.HasStarted = true) và header bị khóa", kw: ["hasstarted", "has started", "already started", "read-only", "đã gửi header"] },
      { text: "Code sau `await next()` chạy khi response đã đi ra; endpoint 204 không ghi body nên header chỉ được gửi khi pipeline kết thúc", kw: ["sau next", "after next", "await next", "không có body", "no content"] },
      { text: "Đăng ký Response.OnStarting trước khi gọi next để set header ngay trước lúc header được gửi", kw: ["onstarting", "response.onstarting"] },
      { text: "Thời gian lấy trong OnStarting chỉ tính tới lúc bắt đầu gửi response, không gồm thời gian ghi body", kw: ["bắt đầu gửi", "không gồm body", "first byte", "ttfb"] },
      { text: "Theo dõi latency nên dùng metric có sẵn http.server.request.duration (.NET 8), HTTP logging hoặc OpenTelemetry", kw: ["http.server.request.duration", "request.duration", "opentelemetry", "metric", "httplogging"] },
    ],
    followUp: "Middleware xử lý exception của bạn muốn đổi status thành 500 nhưng response đã start — lúc đó còn làm được gì?",
    lesson:
      "HTTP gửi status line và header trước, body sau. Trong Kestrel, ngay khi endpoint ghi byte đầu tiên của body, header được chốt và `Response.HasStarted` thành true; từ đó mọi thay đổi header hay status code đều ném InvalidOperationException, vì không thể rút lại thứ đã gửi. Middleware bao quanh `next()` giống củ hành: code trước `next` chạy khi request đi vào, code sau `next` chạy khi response đã đi ra — thường là quá muộn. Endpoint 204 không ghi body nên header chỉ được gửi khi pipeline kết thúc, vì thế nó 'may mắn' chạy được. Cách đúng là đăng ký `Response.OnStarting` trước khi gọi `next`: callback chạy ngay trước khi header được gửi. Nếu chỉ cần theo dõi latency, hãy dùng metric `http.server.request.duration` có sẵn từ .NET 8 hoặc OpenTelemetry. Lỗi hay gặp: middleware bắt exception cố set status 500 sau khi response đã start — luôn kiểm tra `HasStarted` trước.",
  },

  // ───────────── efcore ─────────────
  {
    id: "j-untranslatable-query",
    level: "junior",
    topic: "efcore",
    title: "Hàm Normalize làm query ném exception",
    scenario:
      "Tính năng đăng nhập bằng email lỗi ngay lần chạy đầu: `The LINQ expression ... could not be translated`. Một bạn đề xuất thêm `.AsEnumerable()` trước `Where` cho chạy được. Bảng Customers có 2 triệu dòng.",
    code: `static string Normalize(string s) => s.Trim().ToLowerInvariant();

var customer = await db.Customers
    .Where(c => Normalize(c.Email) == Normalize(email))
    .FirstOrDefaultAsync();`,
    question:
      "Vì sao EF Core không dịch được? Vì sao `Normalize(email)` bên phải lại không gây lỗi? Đề xuất AsEnumerable sai ở đâu, và bạn sửa thế nào để query vẫn dùng được index?",
    points: [
      { text: "EF dịch expression tree sang SQL; hàm C# tự viết không có bản dịch nên ném exception (từ EF Core 3.0 không còn client evaluation ngầm)", kw: ["could not be translated", "expression tree", "client evaluation", "không dịch được", "translate"] },
      { text: "Normalize(email) không phụ thuộc tham số lambda nên được tính trước ở client và gửi thành SQL parameter", kw: ["parameter", "tham số sql", "tính trước", "closure", "biến bên ngoài"] },
      { text: "AsEnumerable kéo toàn bộ 2 triệu dòng về memory rồi mới lọc", kw: ["asenumerable", "kéo toàn bộ", "2 triệu", "memory", "client-side"] },
      { text: "Viết lại bằng biểu thức dịch được (c.Email.ToLower()) chạy được, nhưng bọc cột trong hàm khiến không seek được index (non-sargable)", kw: ["tolower", "sargable", "index seek", "index scan", "bọc cột"] },
      { text: "Bền nhất: chuẩn hóa khi ghi, lưu cột NormalizedEmail có index; hoặc dựa vào collation không phân biệt hoa thường", kw: ["normalizedemail", "normalized", "collation", "case-insensitive", "chuẩn hóa khi ghi"] },
    ],
    followUp: "Vì sao EF Core vẫn cho phép gọi hàm C# tự viết trong `Select` cuối cùng mà không ném lỗi?",
    lesson:
      "EF Core không chạy lambda trong `Where`; nó đọc expression tree và dịch từng node sang SQL. `c.Email.ToLower()` có bản dịch vì provider biết nó tương ứng `LOWER`, còn `Normalize` là hàm của bạn mà EF không biết nghĩa. Từ EF Core 3.0, thay vì âm thầm kéo dữ liệu về lọc trong memory, EF ném exception; client evaluation chỉ còn được phép ở `Select` cuối cùng. `Normalize(email)` bên phải không lỗi vì không dính tham số `c`: EF tính trước nó ở client và gửi thành parameter. Thêm `AsEnumerable` làm hết lỗi nhưng biến truy vấn thành đọc cả bảng. Viết lại thành `c.Email.ToLower() == x` thì chạy, song bọc cột trong hàm khiến SQL Server không seek được index. Giải pháp bền là chuẩn hóa lúc ghi: lưu cột `NormalizedEmail` có index — đúng cách ASP.NET Core Identity làm. Lỗi hay gặp: thấy exception là chèn ngay `ToList()` cho qua.",
  },
  {
    id: "j-dbcontext-parallel",
    level: "junior",
    topic: "efcore",
    title: "Task.WhenAll làm dashboard lúc chạy lúc lỗi",
    scenario:
      "Để dashboard nhanh hơn, bạn chạy 3 query song song. Ở máy dev thường ổn, lên staging lỗi gần như mỗi request: `A second operation was started on this context instance before a previous operation completed`.",
    code: `public async Task<DashboardDto> GetAsync()
{
    var orders  = _db.Orders.CountAsync();
    var revenue = _db.Orders.SumAsync(o => o.Total);
    var users   = _db.Users.CountAsync();
    await Task.WhenAll(orders, revenue, users);
    return new(orders.Result, revenue.Result, users.Result);
}`,
    question:
      "Vì sao lỗi, và vì sao lúc có lúc không? Đưa ra các cách sửa kèm trade-off. Bật MARS hoặc dùng AddDbContextPool có giải quyết được không?",
    points: [
      { text: "DbContext không thread-safe, chỉ hỗ trợ một thao tác tại một thời điểm trên mỗi instance; EF phát hiện và ném exception", kw: ["thread-safe", "thread safe", "second operation", "đồng thời", "concurrent"] },
      { text: "Lỗi phụ thuộc timing: ở dev database trả nhanh nên query trước thường xong kịp", kw: ["timing", "race", "thời điểm", "ngẫu nhiên"] },
      { text: "Cách đơn giản: await tuần tự (3 câu COUNT nhỏ chênh lệch không đáng kể) hoặc gộp thành một query", kw: ["tuần tự", "sequential", "await từng", "gộp thành", "một query"] },
      { text: "Cần song song thật: IDbContextFactory tạo context riêng cho từng task, mỗi context một connection", kw: ["idbcontextfactory", "dbcontextfactory", "createdbcontext", "context riêng"] },
      { text: "MARS hay DbContext pooling không thay đổi giới hạn một thao tác mỗi instance", kw: ["mars", "multipleactiveresultsets", "pooling", "adddbcontextpool"] },
    ],
    followUp: "Dùng IDbContextFactory cho 3 query song song thì mỗi request chiếm bao nhiêu connection, và điều đó ảnh hưởng gì đến connection pool dưới tải cao?",
    lesson:
      "DbContext giữ connection, change tracker và trạng thái nội bộ không có khóa bảo vệ, nên chỉ thiết kế cho đúng một thao tác tại một thời điểm. Khi bạn gọi `CountAsync` mà chưa await, query đầu còn đang chạy trên connection thì query thứ hai đã bắt đầu; bộ phát hiện concurrency của EF thấy và ném exception. Ở máy dev, database trả gần như tức thì nên query trước thường xong kịp — lỗi phụ thuộc timing. MARS chỉ cho phép nhiều result set trên một connection ở tầng ADO.NET, DbContext vẫn không thread-safe; pooling chỉ tái sử dụng instance chứ không tạo thêm. Với vài câu COUNT nhỏ, await tuần tự là đủ. Khi các query thật sự nặng và độc lập, dùng `IDbContextFactory<T>` tạo context riêng cho mỗi task và nhớ dispose. Lỗi hay gặp: dùng `Parallel.ForEach` với cùng một `_db` inject từ constructor.",
  },

  // ───────────── async ─────────────
  {
    id: "j-task-run-wrap",
    level: "junior",
    topic: "async",
    title: "Bọc Task.Run cho \"async\" mà server vẫn nghẽn",
    scenario: "Repository cũ chỉ có hàm đồng bộ. Một bạn bọc lại bằng Task.Run để controller \"thành async\". Load test 300 request đồng thời: throughput không tăng, thread pool còn tăng vọt.",
    code: `[HttpGet]
public async Task<IActionResult> Report()
{
    var rows = await Task.Run(() => _repo.GetReport()); // gọi SQL đồng bộ
    return Ok(rows);
}`,
    question: "Vì sao Task.Run ở đây không giúp gì cho khả năng chịu tải? Khi nào Task.Run mới đáng dùng, và bạn sửa đoạn này thế nào?",
    points: [
      { text: "Task.Run chỉ chuyển việc sang một thread khác trong cùng thread pool; thread đó vẫn bị block chờ SQL nên không giải phóng được thread nào", kw: ["thread pool", "vẫn bị block", "vẫn block", "chiếm thread", "không giải phóng"] },
      { text: "Còn tốn thêm chi phí lên lịch và chuyển ngữ cảnh, dưới tải cao làm thread pool phải sinh thêm thread", kw: ["context switch", "chuyển ngữ cảnh", "overhead", "chi phí", "sinh thêm thread"] },
      { text: "Giải pháp đúng là dùng API I/O bất đồng bộ thật: ToListAsync, ExecuteReaderAsync, async xuyên suốt từ repository", kw: ["tolistasync", "executereaderasync", "async thật", "async xuyên suốt", "async all the way"] },
      { text: "Task.Run hợp với việc tính toán nặng (CPU-bound) cần đẩy khỏi UI thread, không hợp với I/O trong ASP.NET Core", kw: ["cpu-bound", "cpu bound", "ui thread", "tính toán nặng", "desktop"] },
    ],
    followUp: "Thư viện bên thứ ba chỉ có API đồng bộ và không thể thay — bạn giới hạn ảnh hưởng của nó lên thread pool thế nào?",
    lesson: `Lợi ích của async trong ASP.NET Core đến từ I/O bất đồng bộ thật: khi gọi ToListAsync, thread trả về thread pool trong lúc chờ database, và chỉ một thread bất kỳ quay lại xử lý khi có kết quả. Nhờ vậy vài chục thread phục vụ được hàng nghìn request đang chờ I/O.
Task.Run không tạo ra I/O bất đồng bộ. Nó lấy một thread khác cũng từ thread pool để chạy code đồng bộ, và thread đó bị block suốt thời gian chờ SQL. Request thì "await", nhưng tổng số thread bị chiếm không giảm, lại cộng thêm chi phí lên lịch. Dưới tải cao, thread pool phải tăng dần số thread, gây trễ giống hệt sync-over-async.
Task.Run có chỗ dùng đúng: đẩy việc tính toán nặng khỏi UI thread trong ứng dụng desktop, hoặc chạy song song các việc CPU-bound. Trong web API, hãy đổi repository sang async thật. Sai lầm hay gặp là thêm hậu tố Async vào tên hàm nhưng bên trong vẫn gọi API đồng bộ.`,
  },
  {
    id: "j-whenall-exceptions",
    level: "junior",
    topic: "async",
    title: "Ba task lỗi mà log chỉ ghi một",
    scenario: "Hàm đồng bộ dữ liệu gọi song song ba nguồn bằng Task.WhenAll. Hôm qua cả kho hàng và CRM đều sập, nhưng log chỉ có lỗi của kho hàng; team CRM mất nửa ngày mới biết mình cũng lỗi.",
    code: `try
{
    await Task.WhenAll(SyncStockAsync(), SyncCrmAsync(), SyncPriceAsync());
}
catch (Exception ex)
{
    _log.LogError(ex, "Sync failed");
}`,
    question: "Vì sao chỉ có một lỗi được ghi lại? Viết lại để ghi đủ mọi lỗi. Khi một task lỗi, các task còn lại có dừng không?",
    points: [
      { text: "await Task.WhenAll chỉ ném lại một exception; các lỗi khác nằm trong Task.Exception (AggregateException.InnerExceptions)", kw: ["một exception", "một lỗi", "exception đầu tiên", "lỗi đầu tiên", "aggregateexception", "innerexceptions", "first exception"] },
      { text: "Giữ biến Task trả về từ WhenAll (hoặc từng task) rồi duyệt Exception.InnerExceptions để log tất cả", kw: ["innerexceptions", "giữ biến", "whenalltask", "task.exception", "từng task"] },
      { text: "Các task khác không tự dừng khi một task lỗi; chúng vẫn chạy tới khi xong", kw: ["vẫn chạy", "không tự dừng", "không dừng", "tiếp tục chạy"] },
      { text: "Muốn dừng sớm phải truyền CancellationToken chung và hủy bằng CancellationTokenSource khi có lỗi", kw: ["cancellationtoken", "cancellationtokensource", "hủy các task", "cancel"] },
    ],
    followUp: "Nếu một nguồn lỗi là chuyện bình thường và bạn vẫn muốn dùng kết quả của hai nguồn còn lại thì viết thế nào?",
    lesson: `Task.WhenAll trả về một task chỉ hoàn tất khi mọi task con đã xong. Nếu có task lỗi, task tổng hợp giữ toàn bộ lỗi trong Exception, là một AggregateException có danh sách InnerExceptions. Nhưng từ khóa await được thiết kế để code trông như đồng bộ: nó chỉ ném lại một exception, và đừng dựa vào việc đó là lỗi nào; các lỗi còn lại bị "giấu" đi.
Cách ghi đủ lỗi: giữ biến var all = Task.WhenAll(...), bọc await all trong try/catch, rồi trong catch duyệt all.Exception.InnerExceptions. Hoặc giữ từng task riêng và kiểm tra IsFaulted của mỗi cái.
Điểm thứ hai hay bị hiểu sai: một task lỗi không làm các task khác dừng lại. Chúng vẫn chạy tới cùng và vẫn tiêu tốn tài nguyên. Muốn hủy sớm, hãy truyền chung một CancellationToken và gọi Cancel trên CancellationTokenSource khi phát hiện lỗi. Sai lầm hay gặp là dùng .Wait() để "lấy đủ lỗi": đúng là nó ném ra AggregateException chứa mọi lỗi, nhưng block thread trong lúc chờ, nên không phải cách nên dùng trong code async.`,
  },

  // ───────────── security ─────────────
  {
    id: "j-password-hash",
    level: "junior",
    topic: "security",
    title: "Lộ backup, 60% mật khẩu bị bẻ trong một ngày",
    scenario:
      "File backup database bị lộ. Cột PasswordHash lưu SHA-256 dạng hex. Sau một ngày, nhóm tấn công công bố 60% mật khẩu dạng rõ, kèm thống kê '12.000 tài khoản dùng chung mật khẩu 123456'.",
    code: `public static string Hash(string password) =>
    Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(password)));

public static bool Verify(string password, string stored) =>
    Hash(password) == stored;`,
    question:
      "Vì sao SHA-256 'mạnh' mà vẫn bị bẻ nhanh? Hàm băm mật khẩu đúng cần tính chất gì, dùng gì trong .NET? Chuyển đổi hàng triệu user đang có hash cũ thế nào?",
    points: [
      { text: "SHA-256 được thiết kế để nhanh; phần cứng chuyên dụng thử hàng tỷ mật khẩu mỗi giây bằng dictionary/brute force", kw: ["brute force", "brute-force", "dictionary", "thiết kế để nhanh", "hash nhanh"] },
      { text: "Không có salt: cùng mật khẩu ra cùng hash, dùng được bảng tính sẵn (rainbow table) và lộ ai dùng chung mật khẩu", kw: ["salt", "rainbow", "cùng hash", "precomputed"] },
      { text: "Dùng thuật toán chậm, có salt và work factor: PBKDF2, bcrypt, Argon2id; trong .NET có PasswordHasher<TUser> của Identity hoặc Rfc2898DeriveBytes.Pbkdf2", kw: ["pbkdf2", "bcrypt", "argon2", "passwordhasher", "rfc2898derivebytes"] },
      { text: "Chuyển đổi: bọc ngay hash cũ PBKDF2(SHA-256 cũ) cho mọi user, rehash khi đăng nhập, buộc đổi mật khẩu sau sự cố", kw: ["rehash", "successrehashneeded", "bọc hash", "wrap", "đổi mật khẩu"] },
      { text: "So sánh hash bằng CryptographicOperations.FixedTimeEquals thay vì ==", kw: ["fixedtimeequals", "timing attack", "constant time", "constant-time"] },
    ],
    followUp: "Vì sao không nên 'mã hóa' mật khẩu bằng AES thay cho băm, dù khóa được cất trong Key Vault?",
    lesson:
      "Hàm băm mật mã như SHA-256 được tối ưu để nhanh — tốt cho kiểm tra file, thảm họa cho mật khẩu, vì kẻ tấn công thử được hàng tỷ ứng viên mỗi giây trên GPU. Không có salt thì mọi người dùng '123456' có cùng một hash: bẻ một lần là lộ cả 12.000 tài khoản. Hàm băm mật khẩu đúng cần ba thứ: salt ngẫu nhiên riêng cho mỗi user, chi phí tính toán điều chỉnh được (số vòng lặp, bộ nhớ), và so sánh thời gian hằng. Trong .NET, `PasswordHasher<TUser>` của Identity dùng PBKDF2 kèm salt và ghi phiên bản định dạng vào chuỗi hash để sau này nâng cấp được; bcrypt hay Argon2id thì dùng thư viện ngoài. Chuyển đổi: bọc ngay `PBKDF2(hashCũ)` cho mọi user, rồi rehash khi họ đăng nhập. Lỗi hay gặp: dùng AES 'mã hóa' mật khẩu — ai lấy được khóa là giải mã được tất cả.",
  },
  {
    id: "j-overposting",
    level: "junior",
    topic: "security",
    title: "Sửa tên hiển thị, thành luôn Admin",
    scenario:
      "Pentester gọi PUT /api/users/me với body `{\"displayName\":\"Teo\",\"role\":\"Admin\",\"credit\":99999999}` và trở thành admin có số dư khổng lồ. Ngoài ra, người dùng bình thường đổi tên xong thì mất số điện thoại.",
    code: `public class User {
    public int Id { get; set; }
    public string DisplayName { get; set; } = "";
    public string? Phone { get; set; }
    public string Role { get; set; } = "User";
    public decimal Credit { get; set; }
}
[HttpPut("me")]
public async Task<IActionResult> UpdateMe(User input) {
    input.Id = CurrentUserId;
    _db.Users.Update(input);
    await _db.SaveChangesAsync();
    return NoContent();
}`,
    question:
      "Gọi tên hai lỗi trong đoạn code. Sửa lại thế nào? Vì sao gắn `[JsonIgnore]` lên Role không phải giải pháp tốt?",
    points: [
      { text: "Over-posting / mass assignment: bind thẳng entity nên client set được mọi property (Role, Credit)", kw: ["over-posting", "overposting", "mass assignment", "bind thẳng entity", "bind entity"] },
      { text: "Dùng request model riêng (DTO/record) chỉ chứa field được phép sửa", kw: ["request model", "input model", "data transfer object", "record update", "chỉ chứa field"] },
      { text: "Load user hiện tại bằng query có tracking rồi gán từng field cho phép, thay vì Update() cả object", kw: ["findasync", "load entity", "load user", "gán từng", "map thủ công"] },
      { text: "Update() đánh dấu mọi property Modified nên field client không gửi (Phone) bị ghi đè thành null", kw: ["ghi đè", "modified", "mọi cột", "mọi property", "thành null"] },
      { text: "[JsonIgnore]/[BindNever] trên entity là blacklist mong manh: quên khi thêm field mới, ảnh hưởng mọi chỗ serialize; cũng không trả entity ra response", kw: ["jsonignore", "bindnever", "blacklist", "allowlist", "whitelist"] },
    ],
    followUp: "Admin cũng cần endpoint sửa Role cho user khác — bạn tách endpoint và kiểm tra quyền thế nào?",
    lesson:
      "Model binding không biết property nào 'nên' được sửa; nó gán mọi field có trong JSON vào object bạn khai báo. Tham số action là entity thì mọi cột đều bị tấn công được: Role, Credit... Đó là over-posting (mass assignment). Lỗi thứ hai đến từ `Update()`: EF đánh dấu tất cả property là Modified và sinh UPDATE cho mọi cột, nên field client không gửi (Phone) mang giá trị mặc định null và ghi đè dữ liệu thật. Cách đúng là tách request model, ví dụ `record UpdateProfileRequest(string DisplayName, string? Phone)`, load user hiện tại bằng query có tracking, gán từng field được phép rồi SaveChanges — EF chỉ cập nhật cột thực sự đổi. Đây là allowlist: field mới thêm vào entity mặc định không sửa được. `[JsonIgnore]` là blacklist đặt trên entity, quên một lần là thủng. Lỗi hay gặp: trả nguyên entity ra response, lộ luôn PasswordHash.",
  },

  // ───────────── testing ─────────────
  {
    id: "j-test-isolation",
    level: "junior",
    topic: "testing",
    title: "Chạy riêng thì xanh, chạy cả suite thì đỏ",
    scenario:
      "Trên máy bạn, chạy từng test đều pass. Trên CI chạy cả 300 test, mỗi lần lại có 3–5 test đỏ khác nhau; bấm chạy lại pipeline thì có khi xanh.",
    code: `// ReportServiceTests (class khác, chạy song song) cũng dùng TestData.Repo
public class OrderServiceTests
{
    private static readonly FakeOrderRepository Repo = TestData.Repo;
    private readonly OrderService _sut = new(Repo);

    [Fact]
    public async Task Create_AddsOneOrder()
    {
        await _sut.CreateAsync(new("SKU-1", 2));
        Assert.Single(Repo.Orders);
    }
    // ... 20 test khác cũng tạo/xóa order qua Repo
}`,
    question:
      "Nguyên nhân khả dĩ nhất là gì? Giải thích xUnit tạo instance và chạy song song các test như thế nào. Bạn sửa ra sao?",
    points: [
      { text: "Các test dùng chung trạng thái (static field, singleton, cùng database) nên kết quả phụ thuộc thứ tự chạy", kw: ["static", "shared state", "trạng thái chung", "dùng chung", "thứ tự chạy"] },
      { text: "xUnit tạo instance mới của test class cho mỗi test: field instance là mới, static thì không", kw: ["instance mới", "new instance", "mỗi test", "constructor"] },
      { text: "Mặc định mỗi test class là một collection; các collection chạy song song, test trong cùng collection chạy tuần tự", kw: ["collection", "song song", "parallel", "chạy đồng thời"] },
      { text: "Dựng trạng thái trong constructor, dọn trong Dispose; IClassFixture/ICollectionFixture chỉ cho tài nguyên đắt và không bị sửa", kw: ["iclassfixture", "icollectionfixture", "dispose", "idisposable", "fixture"] },
      { text: "Database thật: dữ liệu riêng mỗi test, rollback transaction hoặc reset bằng Respawn; [Collection] khi buộc phải chạy tuần tự", kw: ["respawn", "rollback", "[collection", "dữ liệu riêng", "reset"] },
    ],
    followUp: "Test phụ thuộc `CultureInfo.CurrentCulture` (định dạng số, ngày) pass trên máy bạn nhưng fail trên CI Linux — bạn xử lý thế nào?",
    lesson:
      "xUnit tạo một instance mới của test class cho mỗi test, nên field instance luôn sạch — đó là cơ chế cô lập mặc định. Static field, singleton, file hay database dùng chung nằm ngoài cơ chế đó và mang trạng thái từ test này sang test khác. Thêm nữa, xUnit không đảm bảo thứ tự test, và mặc định mỗi test class là một collection; các collection chạy song song, chỉ test trong cùng collection mới chạy tuần tự. Kết quả là test flaky tùy lịch chạy, và team dần quen bấm chạy lại. Cách sửa: dựng trạng thái trong constructor, dọn trong `Dispose`. Tài nguyên đắt như WebApplicationFactory hay container database thì chia sẻ bằng `IClassFixture` hoặc `ICollectionFixture`, nhưng dữ liệu bên trong phải riêng cho từng test: rollback transaction hoặc reset bằng Respawn. Lỗi hay gặp: tắt song song toàn bộ để 'hết lỗi' — CI chậm hơn mà lỗi vẫn còn.",
  },
  {
    id: "j-moq-setup-mismatch",
    level: "junior",
    topic: "testing",
    title: "Mock đã Setup mà vẫn trả về null",
    scenario:
      "Test của LoginService ném NullReferenceException. Debug thì thấy `FindAsync` trả về null, dù đã Setup ngay phía trên.",
    code: `public class UserQuery { public string Email { get; init; } = ""; }

var repo = new Mock<IUserRepository>();
repo.Setup(r => r.FindAsync(new UserQuery { Email = "an@x.vn" }))
    .ReturnsAsync(new User("an@x.vn", "hash"));

var sut = new LoginService(repo.Object);
var ok = await sut.LoginAsync("an@x.vn", "pw"); // NullReferenceException`,
    question:
      "Vì sao Setup không khớp? Sửa thế nào? Làm sao để lần sau lỗi kiểu này hiện ra rõ ràng thay vì một NullReferenceException khó hiểu?",
    points: [
      { text: "Moq so khớp tham số bằng Equals; UserQuery là class không override Equals nên instance trong test và instance service tạo ra không khớp", kw: ["equals", "reference equality", "so sánh tham chiếu", "instance khác", "không khớp"] },
      { text: "Mock mặc định Loose: lời gọi không khớp trả về default — với Task<User> là Task đã hoàn thành chứa null", kw: ["loose", "mockbehavior", "default", "giá trị mặc định"] },
      { text: "Dùng It.Is<UserQuery>(q => q.Email == ...) hoặc đổi UserQuery thành record để có value equality", kw: ["it.is", "record", "value equality", "so sánh theo giá trị"] },
      { text: "MockBehavior.Strict ném MockException khi gọi không có Setup; Verify cho thấy lời gọi thực tế", kw: ["strict", "mockexception", "verify", "times.once", "invocation"] },
      { text: "Không thay bừa bằng It.IsAny: test xanh nhưng không còn kiểm tra service truyền đúng email", kw: ["it.isany", "quá lỏng", "truyền đúng email", "kiểm tra tham số"] },
    ],
    followUp: "Khi nào bạn chọn viết fake class thủ công thay vì dùng Moq?",
    lesson:
      "Setup với giá trị cụ thể thì Moq so khớp lời gọi thật bằng `Equals`. `UserQuery` là class không override Equals nên so sánh theo tham chiếu: object tạo trong test và object service tạo bên trong là hai instance khác nhau, không bao giờ khớp. Mock mặc định là `MockBehavior.Loose`: lời gọi không khớp không báo lỗi mà trả về giá trị mặc định — với `Task<User>` là một Task đã hoàn thành chứa null. Lỗi vì thế lộ ra ở chỗ khác. Có ba cách sửa: dùng `It.Is<UserQuery>(q => q.Email == email)`, đổi UserQuery thành `record` để có value equality, hoặc bỏ điều kiện ở Setup rồi kiểm tra tham số bằng `Verify`. Muốn lỗi hiện rõ, dùng `MockBehavior.Strict`: lời gọi không có Setup ném MockException nêu tên phương thức. Lỗi hay gặp: thay bằng `It.IsAny<UserQuery>()` cho nhanh — test xanh nhưng không còn chứng minh service truyền đúng email.",
  },
  {
    id: "j-inmemory-provider",
    level: "junior",
    topic: "testing",
    title: "Integration test xanh, production lỗi trùng email",
    scenario:
      "Bộ integration test dùng WebApplicationFactory, thay SQL Server bằng EF Core InMemory, tất cả đều xanh. Lên production: đăng ký email trùng ném DbUpdateException do unique index, và tìm 'An@X.vn' ở production ra kết quả còn trong test thì không.",
    code: `public class ApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.ConfigureTestServices(services =>
        {
            // (đã gỡ đăng ký SQL Server ở trên)
            services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase("tests"));
        });
}`,
    question:
      "Vì sao InMemory provider che giấu các lỗi này? Bạn chọn database nào cho integration test, và trade-off là gì?",
    points: [
      { text: "InMemory không phải database quan hệ: không kiểm tra unique index, foreign key; không có transaction thật, không chạy raw SQL", kw: ["không phải relational", "not relational", "unique index", "foreign key", "raw sql"] },
      { text: "So sánh chuỗi chạy theo C# (phân biệt hoa thường), khác collation mặc định của SQL Server", kw: ["collation", "case-sensitive", "case sensitive", "hoa thường"] },
      { text: "Tài liệu EF Core khuyến cáo không dùng InMemory để test; dùng Testcontainers chạy SQL Server thật trong Docker", kw: ["testcontainers", "docker", "sql server thật", "container"] },
      { text: "SQLite in-memory là trung gian: relational, nhanh, nhưng dialect SQL và kiểu dữ liệu vẫn khác SQL Server", kw: ["sqlite", "dialect", "trung gian", ":memory:"] },
      { text: "Chạy migration thật lên DB test và reset dữ liệu giữa các test (Respawn, transaction)", kw: ["respawn", "migration", "migrate", "reset"] },
    ],
    followUp: "Testcontainers làm suite chậm thêm 20 giây lúc khởi động — bạn tổ chức fixture thế nào để chỉ dựng container một lần?",
    lesson:
      "EF Core InMemory provider lưu entity trong bộ nhớ của process và thực thi LINQ bằng chính C#; nó không phải database quan hệ. Nó không kiểm tra unique index hay foreign key, không có transaction thật, không chạy raw SQL, và so sánh chuỗi phân biệt hoa thường như C#, trong khi collation mặc định của SQL Server thường không phân biệt. Test xanh chỉ chứng minh code đúng với một database không tồn tại trên production. Lựa chọn tốt nhất cho integration test là database thật: Testcontainers dựng SQL Server trong Docker, chạy migration thật, reset dữ liệu giữa các test bằng Respawn. SQLite in-memory là trung gian nhanh và có ràng buộc quan hệ, nhưng dialect SQL và kiểu dữ liệu khác SQL Server. Lỗi hay gặp: mọi test dùng chung một tên database InMemory, khiến dữ liệu rò từ test này sang test khác.",
  },
];

export const LESSONS = {
  "j-middleware-order":
    "Pipeline ASP.NET Core là chuỗi delegate lồng nhau: mỗi middleware nhận request, làm việc của mình rồi gọi `next`, và thứ tự gọi `app.Use...` chính là thứ tự request đi qua. `UseAuthentication` đọc token hoặc cookie, chạy authentication handler và gán `HttpContext.User`. `UseAuthorization` đọc metadata `[Authorize]` của endpoint mà routing đã chọn và đánh giá policy dựa trên `User`. Đặt Authorization trước thì nó chỉ thấy một user ẩn danh; policy mặc định yêu cầu user đã xác thực nên trả challenge — 401 dù token hợp lệ. Thứ tự chuẩn: ExceptionHandler đầu tiên để bắt lỗi của mọi thứ phía sau, rồi HttpsRedirection, StaticFiles, Routing, CORS, Authentication, Authorization, cuối cùng là endpoint. CORS đứng trước Authorization vì hai lý do: preflight OPTIONS không mang token nên sẽ bị 401 nếu endpoint có `RequireCors` hoặc app có `FallbackPolicy`; và response 401 cần có header CORS thì trình duyệt mới cho frontend đọc mã lỗi. Middleware cần đọc `User` thì đặt sau Authentication. Lỗi hay gặp: đặt UseExceptionHandler ở giữa pipeline, nên exception từ các middleware đứng trước nó không được bắt và trả về ProblemDetails.",

  "j-n-plus-1":
    "N+1 xuất hiện khi code duyệt một danh sách N phần tử và mỗi phần tử lại kích hoạt một query riêng. Ở đây: 1 query lấy 50 Order, rồi mỗi lần đọc `o.Customer`, lazy loading proxy (`UseLazyLoadingProxies` + navigation `virtual`) bắn thêm một SELECT — 51 lượt đi về database. Cách sửa thứ nhất là `Include(o => o.Customer)`: EF sinh JOIN, nhưng lấy toàn bộ cột của cả hai bảng và tracking các entity. Cách tốt hơn cho API đọc là projection: viết `Select(o => new { o.Id, o.Customer.Name })` ngay trên IQueryable, EF tự JOIN và chỉ SELECT hai cột, không cần Include. Dùng Include khi bạn cần entity đầy đủ để sửa rồi SaveChanges. Khi Include nhiều collection, một câu JOIN làm số dòng nhân lên (cartesian explosion); `AsSplitQuery` tách thành nhiều query. Lỗi hay gặp: N+1 ẩn trong AutoMapper hoặc vòng lặp ở tầng service, chỉ lộ ra khi bật log SQL.",

  "j-sync-over-async":
    "Trên ASP.NET Framework, mỗi request có một `AspNetSynchronizationContext` chỉ cho một thread chạy trong context tại một thời điểm. `.Result` chặn thread đang giữ context đó. Nếu phương thức async bị chặn có một `await` không dùng `ConfigureAwait(false)`, continuation của nó phải quay về đúng context — nhưng context đang bị chính thread chờ nó chiếm. Hai bên chờ nhau: deadlock. ASP.NET Core không có SynchronizationContext, continuation chạy trên bất kỳ thread nào của thread pool nên không deadlock. Nhưng thread gọi `.Result` vẫn bị chặn suốt thời gian chờ I/O; dưới tải cao, hàng trăm thread cùng bị chặn, thread pool chỉ bơm thêm thread từ từ, request mới phải xếp hàng: latency tăng vọt trong khi CPU thấp — đó là thread pool starvation. Cách sửa là async xuyên suốt từ controller xuống repository. Lỗi hay gặp: bọc `Task.Run(...).Result` để tránh deadlock — vẫn chặn một thread, còn tốn thêm thread thứ hai.",

  "j-jwt-storage":
    "JWT được API xác thực hoàn toàn tại chỗ: kiểm tra chữ ký, issuer, audience và `exp`, không hỏi database. Vì thế server không 'quên' được token đã phát: khóa tài khoản trong DB không làm token 7 ngày mất hiệu lực. Thiết kế chuẩn là access token ngắn hạn (5–15 phút) cộng refresh token dài hạn lưu phía server dưới dạng hash. Khóa tài khoản thì thu hồi refresh token. Rotation: mỗi lần refresh cấp token mới, vô hiệu token cũ; token cũ bị dùng lại nghĩa là bị đánh cắp, thu hồi cả chuỗi. Cần cắt ngay thì thêm denylist theo `jti` hoặc security stamp. localStorage đọc được bằng JavaScript nên một lỗ XSS là mất token; HttpOnly cookie chặn điều đó nhưng được gửi tự động nên phải có SameSite và chống CSRF. Lỗi hay gặp: quên `ClockSkew` mặc định 5 phút của JwtBearer, token đã hết hạn vẫn được chấp nhận thêm 5 phút.",

  "j-testing-time":
    "Test flaky thường do code phụ thuộc thứ nằm ngoài tầm kiểm soát của test: đồng hồ hệ thống và mạng. `DateTime.Now` là static, không thay được; test chạy lúc 23:59 hoặc trên CI ở múi giờ UTC sẽ cho kết quả khác. .NET 8 có abstract class `TimeProvider`: production inject `TimeProvider.System`, code gọi `GetUtcNow()`; trong test dùng `FakeTimeProvider` (package Microsoft.Extensions.TimeProvider.Testing) để đặt giờ và `Advance` tùy ý. Với HttpClient, các phương thức như `GetAsync` không virtual nên Moq không mock trực tiếp được. HttpClient thực chất chuyển mọi request qua `HttpMessageHandler.SendAsync`; bạn viết handler giả trả response định sẵn rồi tạo `new HttpClient(fakeHandler)`. Ở tầng cao hơn, bọc API tỷ giá sau interface như `IExchangeRateClient` và mock interface đó, để test nghiệp vụ không dính chi tiết HTTP. Lỗi hay gặp: trộn `DateTime.Now` và `DateTime.UtcNow` trong cùng hệ thống, lệch 7 tiếng khi deploy lên server chạy UTC.",

  "j-httpclient":
    "`HttpClient` bọc một handler giữ connection pool. `using var client = new HttpClient()` trong mỗi request nghĩa là mỗi lần tạo pool mới, mở TCP connection mới, rồi dispose đóng nó. Bên chủ động đóng connection giữ socket ở trạng thái TIME_WAIT một khoảng thời gian; ở 500 req/s, cổng ephemeral cạn trước khi socket cũ được giải phóng — đó là lỗi 'Only one usage of each socket address'. Dùng một HttpClient static thì connection được tái sử dụng, nhưng connection sống mãi nên không thấy DNS thay đổi. Có hai cách chuẩn. `IHttpClientFactory` qua `AddHttpClient` pool handler và xoay vòng sau `HandlerLifetime`, mặc định 2 phút. Hoặc dùng một HttpClient dài hạn với `SocketsHttpHandler { PooledConnectionLifetime = TimeSpan.FromMinutes(2) }`. Lỗi hay gặp: inject typed client vào Singleton. Instance HttpClient bị giữ mãi nên factory không xoay vòng handler được; tới .NET 8 việc này đưa bạn về đúng bài toán DNS. Từ .NET 9, handler mặc định của factory đặt sẵn `PooledConnectionLifetime` nên đỡ được, trừ khi bạn tự thay primary handler.",

  "j-validation":
    "Validation cần nhiều lớp vì mỗi lớp bảo vệ một thứ khác nhau. Ở rìa API, `[ApiController]` chạy model binding rồi validation; nếu ModelState không hợp lệ, filter tự trả 400 kèm `ValidationProblemDetails` trước khi vào action. Attribute như `[Range(1, 1000)]` đủ cho quy tắc đơn giản; quy tắc phức tạp hoặc phụ thuộc nhau thì dùng FluentValidation và gọi validator tường minh. Nhưng validation ở API chỉ kiểm tra hình dạng request. Quy tắc nghiệp vụ — số lượng hoàn trả không vượt số đã mua — phải nằm ở domain hoặc service, vì service còn được gọi từ job và consumer. CHECK constraint ở database là lưới an toàn cuối cùng. Lỗi hay gặp: `[Required]` trên `int` không có tác dụng với JSON — thiếu field thì System.Text.Json để giá trị 0 và validation vẫn qua; dùng `int?` kèm `[Required]`, hoặc `[Range]` loại trừ 0.",

  "j-tracking":
    "Change tracker của EF Core lưu snapshot giá trị gốc của mọi entity được load bằng query có tracking. Khi gọi `SaveChanges`, EF chạy `DetectChanges`, so giá trị hiện tại với snapshot và chỉ sinh UPDATE cho cột khác biệt. `AsNoTracking` bỏ qua bước lưu snapshot: entity trả về chỉ là object C# bình thường, context không biết nó tồn tại, nên `SaveChanges` không có gì để lưu. Sửa đơn giản nhất là bỏ `AsNoTracking` ở luồng cập nhật, giữ nó cho luồng chỉ đọc. Với entity detached, `db.Update(entity)` đánh dấu mọi property là Modified, ghi đè cả cột người khác vừa sửa. Chính xác hơn là `Attach` rồi đánh dấu riêng `Entry(p).Property(x => x.Name).IsModified = true`. `ExecuteUpdateAsync` (EF Core 7+) gửi thẳng UPDATE mà không cần load. Lỗi hay gặp: dùng ExecuteUpdate rồi đọc entity đã track trong cùng context — giá trị cũ vẫn nằm trong memory vì ExecuteUpdate không đồng bộ change tracker.",

  "j-secrets":
    "Một secret đã lên Git phải được coi là đã lộ: mọi clone, fork, cache CI và máy dev đều giữ bản sao lịch sử. Vì vậy việc đầu tiên là rotate mật khẩu, sau đó mới dọn lịch sử bằng `git filter-repo` hoặc BFG — dọn lịch sử mà không rotate thì vô nghĩa. Về lâu dài, tận dụng cơ chế configuration của ASP.NET Core: nhiều provider được nạp theo thứ tự, provider sau ghi đè provider trước — appsettings.json, appsettings.{Environment}.json, User Secrets (chỉ ở Development), biến môi trường, command line. Dev dùng `dotnet user-secrets`, lưu ngoài thư mục repo nhưng không mã hóa. Production đọc từ biến môi trường như `ConnectionStrings__Default` hoặc Key Vault/Secrets Manager; tốt hơn là managed identity, không cần mật khẩu. Bật secret scanning và push protection để chặn ngay từ lúc push. Lỗi hay gặp: xóa dòng mật khẩu trong một commit mới rồi nghĩ là xong.",

  "j-logging":
    "Structured logging tách message template khỏi giá trị. Với `LogInformation(\"User {UserId} đặt đơn {OrderId}\", userId, orderId)`, provider như Serilog giữ template cố định và lưu `UserId`, `OrderId` thành property riêng; nhờ đó Seq hay Elastic lọc được `UserId = 42` và gom mọi log cùng loại. Khi dùng chuỗi nội suy `$\"...\"`, chuỗi đã được ghép xong trước khi logger nhận, nên mỗi dòng log là một message khác nhau và không có property nào. Interpolation còn tốn cấp phát chuỗi ngay cả khi level Information đang bị tắt. Trên hot path, dùng source generator `[LoggerMessage]` để sinh code logging có sẵn kiểm tra `IsEnabled` và tránh boxing. Để mọi log trong request có TraceId, dùng scope (`BeginScope`, ActivityTrackingOptions) thay vì truyền tay. Lỗi hay gặp: log nguyên request body hoặc object user, kéo theo mật khẩu, token, số điện thoại vào hệ thống log.",
};
