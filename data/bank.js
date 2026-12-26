// Ngân hàng câu hỏi offline. Mỗi ý chính có danh sách từ khóa để chấm sơ bộ khi không có AI.
// Câu hỏi thiên về tình huống và trade-off, không hỏi định nghĩa thuộc lòng.

export const BANK = [
  // ───────────── FRESHER ─────────────
  {
    id: "f-struct-copy",
    level: "fresher",
    topic: "csharp",
    title: "Struct hay class: giá trị nào được in ra?",
    scenario: "Bạn review đoạn code của một bạn thực tập.",
    code: `struct Point { public int X; }

var a = new Point { X = 1 };
var b = a;
b.X = 2;
Console.WriteLine(a.X);`,
    question:
      "Đoạn code in ra gì? Nếu đổi `struct` thành `class` thì sao? Giải thích ở mức bộ nhớ, và cho biết câu 'struct luôn nằm trên stack' đúng hay sai.",
    points: [
      { text: "In ra 1 vì struct là value type, phép gán sao chép toàn bộ giá trị", kw: ["value type", "sao chép", "copy", "in ra 1", "bằng 1"] },
      { text: "Với class in ra 2 vì a và b cùng trỏ tới một object trên heap", kw: ["reference", "tham chiếu", "in ra 2", "cùng trỏ", "heap"] },
      { text: "Struct không luôn ở stack: là field của class hoặc phần tử mảng thì nằm trên heap", kw: ["không luôn", "field của class", "mảng", "array", "boxing", "nằm trong heap"] },
      { text: "Gán struct vào object/interface gây boxing", kw: ["boxing", "box"] },
    ],
    followUp: "Khi nào bạn chọn `readonly struct` hoặc `record struct` thay vì class?",
  },
  {
    id: "f-string-concat",
    level: "fresher",
    topic: "csharp",
    title: "Vòng lặp nối chuỗi chậm bất thường",
    scenario: "Hàm xuất báo cáo CSV 100.000 dòng mất gần một phút.",
    code: `string s = "";
for (int i = 0; i < 100_000; i++)
    s += i + ",";`,
    question: "Vì sao đoạn code này chậm? Độ phức tạp thực tế là bao nhiêu? Sửa thế nào?",
    points: [
      { text: "string là immutable, mỗi lần += tạo chuỗi mới và copy toàn bộ", kw: ["immutable", "bất biến", "tạo chuỗi mới", "copy"] },
      { text: "Tổng chi phí xấp xỉ O(n²) do copy lặp lại", kw: ["o(n^2)", "o(n²)", "bình phương", "n^2"] },
      { text: "Dùng StringBuilder (hoặc string.Join / string.Create)", kw: ["stringbuilder", "string.join", "string.create"] },
      { text: "Nhiều object tạm gây áp lực GC", kw: ["gc", "garbage", "allocation", "cấp phát"] },
    ],
    followUp: "Với 100 triệu dòng thì StringBuilder có còn đủ tốt không? Bạn sẽ ghi thẳng ra stream thế nào?",
  },
  {
    id: "f-asenumerable",
    level: "fresher",
    topic: "linq",
    title: "AsEnumerable làm sập database",
    scenario: "Bảng Users có 3 triệu dòng. API sau làm server ngốn RAM.",
    code: `var adults = db.Users
    .AsEnumerable()
    .Where(u => u.Age > 18)
    .Take(10)
    .ToList();`,
    question: "Vấn đề là gì? Phân biệt IEnumerable và IQueryable trong trường hợp này. Sửa lại thế nào?",
    points: [
      { text: "AsEnumerable khiến Where/Take chạy trong memory: SQL gửi đi là SELECT toàn bảng, app đọc từng dòng tới khi đủ 10, nếu dòng thỏa điều kiện hiếm thì gần như kéo cả bảng về", kw: ["memory", "bộ nhớ", "kéo toàn bộ", "load toàn bộ", "client-side", "client side"] },
      { text: "IQueryable dịch expression tree thành SQL chạy ở database", kw: ["expression tree", "dịch sang sql", "translate", "iqueryable"] },
      { text: "Bỏ AsEnumerable để WHERE và TOP chạy trên SQL", kw: ["bỏ asenumerable", "xóa asenumerable", "top 10", "where trong sql", "server-side"] },
      { text: "Deferred execution: query chỉ chạy khi enumerate (ToList)", kw: ["deferred", "trì hoãn", "lazy", "tolist"] },
    ],
    followUp: "Nếu enumerate một IQueryable hai lần thì chuyện gì xảy ra với database?",
  },
  {
    id: "f-async-void",
    level: "fresher",
    topic: "async",
    title: "async void làm crash cả process",
    scenario: "Service thỉnh thoảng tắt đột ngột, log không có gì trong try/catch bên ngoài.",
    code: `public async void SaveAsync() {
    await _repo.SaveAsync(); // đôi khi throw
}

try { SaveAsync(); } catch (Exception ex) { _log.Error(ex); }`,
    question: "Vì sao try/catch không bắt được lỗi? `async void` hợp lệ trong trường hợp nào?",
    points: [
      { text: "Exception trong async void không quay về caller, bị ném lên SynchronizationContext/thread pool và có thể crash process", kw: ["crash", "không bắt được", "unhandled", "synchronizationcontext", "thread pool"] },
      { text: "Caller không await được async void nên không biết khi nào xong", kw: ["không await", "không thể await", "fire and forget", "fire-and-forget"] },
      { text: "Chỉ dùng cho event handler", kw: ["event handler", "sự kiện", "event"] },
      { text: "Đổi thành async Task và await", kw: ["async task", "trả về task", "return task"] },
    ],
    followUp: "Nếu bắt buộc fire-and-forget thì bạn xử lý exception và vòng đời thế nào?",
  },
  {
    id: "f-di-captive",
    level: "fresher",
    topic: "aspnet",
    title: "DbContext bị inject vào Singleton",
    scenario: "Một bạn đăng ký `PriceCache` là Singleton và inject `AppDbContext` vào constructor.",
    code: `builder.Services.AddDbContext<AppDbContext>(); // Scoped
builder.Services.AddSingleton<PriceCache>();    // ctor(AppDbContext db)`,
    question: "Điều gì xảy ra khi chạy và khi có nhiều request đồng thời? Sửa thế nào?",
    points: [
      { text: "Captive dependency: scoped bị giữ sống suốt đời singleton", kw: ["captive", "giữ sống", "sống mãi", "suốt đời"] },
      { text: "DbContext không thread-safe, nhiều request dùng chung sẽ lỗi", kw: ["thread-safe", "thread safe", "đồng thời", "concurrent", "a second operation"] },
      { text: "Môi trường Development bật ValidateScopes sẽ ném exception khi khởi động", kw: ["validatescopes", "validate scopes", "cannot consume scoped", "exception khi khởi động"] },
      { text: "Dùng IServiceScopeFactory hoặc IDbContextFactory", kw: ["iservicescopefactory", "createscope", "idbcontextfactory", "dbcontextfactory"] },
    ],
    followUp: "Transient service được inject vào Singleton thì có vấn đề tương tự không?",
  },

  // ───────────── JUNIOR ─────────────
  {
    id: "j-middleware-order",
    level: "junior",
    topic: "aspnet",
    title: "Đăng nhập rồi vẫn bị 401",
    scenario: "Sau khi refactor Program.cs, mọi endpoint [Authorize] đều trả 401 dù token hợp lệ.",
    code: `app.UseAuthorization();
app.UseAuthentication();
app.UseCors();
app.MapControllers();`,
    question: "Giải thích nguyên nhân. Thứ tự đúng của các middleware chính là gì và vì sao thứ tự lại quan trọng?",
    points: [
      { text: "Authorization chạy trước Authentication nên HttpContext.User chưa được thiết lập", kw: ["chưa có user", "chưa xác thực", "httpcontext.user", "trước authentication", "user chưa"] },
      { text: "Pipeline chạy theo thứ tự đăng ký", kw: ["thứ tự đăng ký", "pipeline", "tuần tự", "theo thứ tự"] },
      { text: "ExceptionHandler đầu tiên; Routing → CORS → Authentication → Authorization → Endpoints", kw: ["exceptionhandler", "userouting", "cors trước", "authentication rồi authorization", "authentication → authorization"] },
      { text: "CORS đứng trước auth: preflight không bị đòi đăng nhập, và response 401 vẫn có header CORS để trình duyệt đọc được", kw: ["preflight", "options", "header cors"] },
    ],
    followUp: "Viết một middleware đo thời gian xử lý request thì nên đặt ở đâu trong pipeline?",
  },
  {
    id: "j-n-plus-1",
    level: "junior",
    topic: "efcore",
    title: "Một API, 51 câu query",
    scenario: "API trả 50 đơn hàng kèm tên khách. SQL Profiler ghi nhận 51 query cho mỗi request.",
    code: `var orders = await db.Orders.Take(50).ToListAsync();
return orders.Select(o => new { o.Id, o.Customer.Name });`,
    question: "Vì sao có 51 query? Đưa ra ít nhất hai cách sửa và nói rõ khi nào chọn cách nào.",
    points: [
      { text: "Lỗi N+1 do lazy loading Customer cho từng Order", kw: ["n+1", "lazy loading", "lazy load"] },
      { text: "Dùng Include để eager load", kw: ["include", "eager"] },
      { text: "Tốt hơn: projection Select chỉ lấy cột cần thiết", kw: ["projection", "select new", "chỉ lấy cột", "dto"] },
      { text: "AsNoTracking cho truy vấn chỉ đọc; AsSplitQuery khi Include nhiều collection", kw: ["asnotracking", "no tracking", "splitquery", "split query", "cartesian"] },
    ],
    followUp: "Include ba collection lồng nhau thì sinh ra vấn đề gì về số dòng trả về?",
  },
  {
    id: "j-sync-over-async",
    level: "junior",
    topic: "async",
    title: ".Result: ASP.NET cũ deadlock, ASP.NET Core thì không?",
    scenario: "Code cũ gọi `_client.GetAsync(url).Result` trong controller.",
    code: "",
    question:
      "Vì sao ở ASP.NET (Framework) đoạn này có thể deadlock còn ở ASP.NET Core thì không? Dù không deadlock, nó vẫn gây hại gì khi tải cao?",
    points: [
      { text: "ASP.NET cũ có SynchronizationContext; continuation chờ thread đang bị block", kw: ["synchronizationcontext", "sync context", "continuation"] },
      { text: "ASP.NET Core không có SynchronizationContext", kw: ["không có synchronizationcontext", "no synchronizationcontext", "không có sync context"] },
      { text: "Block thread gây thread pool starvation khi tải cao", kw: ["starvation", "thread pool", "cạn thread", "block thread"] },
      { text: "Dùng async/await xuyên suốt; ConfigureAwait(false) trong thư viện", kw: ["await xuyên suốt", "async all the way", "configureawait"] },
    ],
    followUp: "Làm sao phát hiện thread pool starvation trên production mà không cần attach debugger?",
  },
  {
    id: "j-jwt-storage",
    level: "junior",
    topic: "security",
    title: "Thu hồi JWT của tài khoản bị khóa",
    scenario: "Admin khóa một tài khoản nhưng người đó vẫn gọi API được thêm 7 ngày.",
    code: "",
    question:
      "Vì sao chuyện này xảy ra? Thiết kế lại cơ chế token thế nào? Nên lưu token ở localStorage hay cookie?",
    points: [
      { text: "JWT stateless, server không thu hồi được trước khi hết hạn", kw: ["stateless", "không thu hồi", "hết hạn", "expire"] },
      { text: "Access token ngắn hạn + refresh token có rotation", kw: ["ngắn hạn", "short-lived", "refresh token", "rotation"] },
      { text: "Danh sách thu hồi theo jti hoặc security stamp", kw: ["jti", "blacklist", "denylist", "security stamp", "revocation"] },
      { text: "localStorage dễ bị XSS đọc; HttpOnly cookie + SameSite + chống CSRF", kw: ["xss", "httponly", "samesite", "csrf"] },
    ],
    followUp: "Refresh token bị đánh cắp thì rotation giúp phát hiện như thế nào?",
  },
  {
    id: "j-testing-time",
    level: "junior",
    topic: "testing",
    title: "Unit test phụ thuộc giờ hệ thống và HTTP",
    scenario: "Service tính phí trễ hạn dùng `DateTime.Now` và gọi API tỷ giá qua HttpClient. Test lúc pass lúc fail.",
    code: "",
    question: "Bạn refactor để test được thế nào? Mock HttpClient ra sao cho đúng?",
    points: [
      { text: "Trừu tượng hóa thời gian bằng TimeProvider (.NET 8) hoặc IClock", kw: ["timeprovider", "iclock", "fake time", "faketimeprovider"] },
      { text: "Không mock HttpClient trực tiếp; mock HttpMessageHandler hoặc bọc bằng interface", kw: ["httpmessagehandler", "message handler", "interface bọc", "typed client"] },
      { text: "Inject qua DI để thay thế trong test", kw: ["inject", "dependency injection", "constructor"] },
      { text: "Test phải deterministic", kw: ["deterministic", "ổn định", "lặp lại được"] },
    ],
    followUp: "Khi nào bạn chọn integration test với WebApplicationFactory thay vì unit test?",
  },
  {
    id: "j-httpclient",
    level: "junior",
    topic: "aspnet",
    title: "new HttpClient() trong mỗi request",
    scenario: "Dưới tải 500 req/s service bắt đầu lỗi 'Only one usage of each socket address…'.",
    code: `using var client = new HttpClient();
var res = await client.GetAsync(url);`,
    question: "Nguyên nhân là gì? Nếu chuyển sang một HttpClient static thì phát sinh vấn đề gì khác? Giải pháp chuẩn?",
    points: [
      { text: "Socket exhaustion: socket ở trạng thái TIME_WAIT sau khi dispose", kw: ["socket exhaustion", "time_wait", "cạn socket", "hết socket"] },
      { text: "HttpClient static không cập nhật DNS", kw: ["dns"] },
      { text: "Dùng IHttpClientFactory (named/typed client)", kw: ["ihttpclientfactory", "httpclientfactory", "addhttpclient"] },
      { text: "Hoặc SocketsHttpHandler với PooledConnectionLifetime", kw: ["pooledconnectionlifetime", "socketshttphandler"] },
    ],
    followUp: "Inject typed client vào một Singleton thì có còn an toàn về DNS không?",
  },

  // ───────────── MIDDLE ─────────────
  {
    id: "m-oversell",
    level: "middle",
    topic: "concurrency",
    title: "Bán vượt tồn kho trong flash sale",
    scenario: "Sản phẩm còn 1 cái, hai request đặt hàng đến cùng lúc và đều thành công.",
    code: `var p = await db.Products.FindAsync(id);
if (p.Stock >= qty) {
    p.Stock -= qty;
    await db.SaveChangesAsync();
}`,
    question: "Phân tích race condition và đưa ra ít nhất hai giải pháp với EF Core + SQL Server, kèm trade-off.",
    points: [
      { text: "Race condition read-check-write giữa hai request", kw: ["race condition", "đọc rồi ghi", "check-then-act", "cùng đọc"] },
      { text: "Optimistic concurrency: rowversion/ConcurrencyToken, bắt DbUpdateConcurrencyException và retry", kw: ["rowversion", "concurrency token", "concurrencytoken", "dbupdateconcurrencyexception", "optimistic"] },
      { text: "Câu UPDATE nguyên tử có điều kiện (WHERE Stock >= qty) hoặc ExecuteUpdate", kw: ["where stock", "executeupdate", "nguyên tử", "atomic"] },
      { text: "Pessimistic lock (UPDLOCK) hoặc isolation level, đánh đổi throughput", kw: ["updlock", "pessimistic", "isolation", "serializable", "khóa"] },
    ],
    followUp: "Với 50.000 request/giây vào cùng một SKU, giải pháp nào còn trụ được? Có cần Redis không?",
  },
  {
    id: "m-p99",
    level: "middle",
    topic: "performance",
    title: "p99 tăng vọt mà CPU chỉ 30%",
    scenario: "Giờ cao điểm p99 của API tăng từ 80 ms lên 2 s, CPU 30%, RAM bình thường.",
    code: "",
    question: "Bạn điều tra từng bước thế nào? Nêu các giả thuyết và công cụ để xác nhận từng giả thuyết.",
    points: [
      { text: "Giả thuyết thread pool starvation do sync-over-async", kw: ["starvation", "thread pool", "sync-over-async", ".result"] },
      { text: "Dùng dotnet-counters (ThreadPool queue length), dotnet-trace, dotnet-dump", kw: ["dotnet-counters", "dotnet-trace", "dotnet-dump", "queue length"] },
      { text: "Cạn connection pool database hoặc lock contention", kw: ["connection pool", "pool", "lock contention", "contention", "deadlock"] },
      { text: "Phụ thuộc bên ngoài chậm; dùng tracing/APM (OpenTelemetry) để khoanh vùng", kw: ["opentelemetry", "apm", "tracing", "application insights", "downstream"] },
      { text: "GC pause hoặc allocation cao", kw: ["gc", "gen2", "garbage"] },
    ],
    followUp: "Nếu xác nhận là thread pool starvation, bạn sửa tạm thời ngay và sửa triệt để ra sao?",
  },
  {
    id: "m-memory-leak",
    level: "middle",
    topic: "performance",
    title: "RAM tăng dần rồi OOM sau 2 ngày",
    scenario: "Service chạy trong container 1 GB, memory tăng tuyến tính và bị OOMKilled sau khoảng 48 giờ.",
    code: "",
    question: "Các nguyên nhân hay gặp trong .NET là gì? Quy trình tìm ra thủ phạm?",
    points: [
      { text: "Event handler không unsubscribe giữ tham chiếu", kw: ["event", "unsubscribe", "-="] },
      { text: "Cache static/MemoryCache không giới hạn kích thước", kw: ["static", "memorycache", "sizelimit", "không giới hạn", "dictionary"] },
      { text: "Chụp gcdump/dump và so sánh heap theo thời gian", kw: ["gcdump", "dotnet-gcdump", "dump", "heap snapshot", "so sánh heap"] },
      { text: "Không dispose IDisposable, LOH fragmentation", kw: ["dispose", "idisposable", "loh", "large object"] },
      { text: "Kiểm tra GC config trong container (heap hard limit, server GC)", kw: ["container", "heaphardlimit", "server gc", "gcheaphardlimit"] },
    ],
    followUp: "Trong dump, làm sao tìm được ai đang giữ tham chiếu tới object bị leak?",
  },
  {
    id: "m-cache-stampede",
    level: "middle",
    topic: "performance",
    title: "Cache stampede khi key nóng hết hạn",
    scenario: "Key 'homepage' hết hạn, 3.000 request đồng thời cùng query DB nặng 2 giây, DB sập.",
    code: "",
    question: "Giải thích hiện tượng và đưa ra các cách phòng tránh trong .NET.",
    points: [
      { text: "Nhiều request cùng cache miss và đồng loạt tính lại", kw: ["stampede", "thundering herd", "cùng miss", "đồng loạt"] },
      { text: "Khóa theo key (SemaphoreSlim/Lazy) để chỉ một request tính lại", kw: ["semaphoreslim", "lock", "lazy", "một request", "single flight"] },
      { text: "HybridCache (package Microsoft.Extensions.Caching.Hybrid, phát hành chính thức từ 3/2025) có sẵn chống stampede", kw: ["hybridcache"] },
      { text: "TTL có jitter, stale-while-revalidate, làm mới chủ động", kw: ["jitter", "stale", "refresh trước", "làm mới", "background refresh"] },
    ],
    followUp: "Khi chạy 10 instance thì khóa trong process còn đủ không?",
  },
  {
    id: "m-background-email",
    level: "middle",
    topic: "api",
    title: "Task.Run để gửi email sau khi đặt hàng",
    scenario: "Mỗi lần deploy, một số khách đặt hàng xong không nhận được email xác nhận.",
    code: `[HttpPost]
public async Task<IActionResult> Place(OrderDto dto) {
    await _orders.CreateAsync(dto);
    _ = Task.Run(() => _mail.SendConfirmAsync(dto.Email));
    return Ok();
}`,
    question: "Những vấn đề nào ẩn trong code này? Thiết kế lại để không mất email.",
    points: [
      { text: "Mất việc khi app restart/deploy vì task chỉ nằm trong memory", kw: ["restart", "deploy", "bị mất", "in-memory", "trong memory"] },
      { text: "Exception bị nuốt, không retry", kw: ["nuốt", "swallow", "retry", "không ai biết"] },
      { text: "Dùng service scoped bên ngoài request scope", kw: ["scope", "disposed", "scoped"] },
      { text: "Outbox pattern + BackgroundService/queue (Channel, Hangfire, RabbitMQ)", kw: ["outbox", "backgroundservice", "hangfire", "rabbitmq", "channel", "queue", "hàng đợi"] },
    ],
    followUp: "Worker gửi email xong nhưng crash trước khi đánh dấu 'đã gửi' thì sao?",
  },
  {
    id: "m-idempotency",
    level: "middle",
    topic: "api",
    title: "Khách bị trừ tiền hai lần",
    scenario: "Mobile app timeout và tự retry POST /payments; hệ thống tạo hai giao dịch.",
    code: "",
    question: "Thiết kế lại API thanh toán để retry an toàn.",
    points: [
      { text: "Idempotency-Key do client sinh và gửi kèm", kw: ["idempotency", "idempotent", "idempotency-key"] },
      { text: "Lưu key + kết quả; request trùng trả lại response cũ", kw: ["lưu kết quả", "response cũ", "trả lại", "cached response"] },
      { text: "Unique constraint ở DB để chống trùng khi đồng thời", kw: ["unique", "ràng buộc", "constraint"] },
      { text: "Xử lý request đang chạy dở (409/đợi) và TTL cho key", kw: ["409", "đang xử lý", "in progress", "ttl", "hết hạn"] },
    ],
    followUp: "Gọi sang cổng thanh toán bên thứ ba bị timeout — bạn biết tiền đã bị trừ hay chưa bằng cách nào?",
  },

  // ───────────── SENIOR ─────────────
  {
    id: "s-outbox",
    level: "senior",
    topic: "distributed",
    title: "DB commit nhưng event biến mất",
    scenario: "Order service lưu đơn rồi publish OrderCreated lên Kafka. Thỉnh thoảng đơn có trong DB nhưng service khác không nhận được event.",
    code: `await db.SaveChangesAsync();
await _producer.ProduceAsync("orders", evt); // pod bị kill ở đây`,
    question: "Gọi tên vấn đề và thiết kế giải pháp đảm bảo nhất quán. Phía consumer cần làm gì?",
    points: [
      { text: "Dual-write problem: hai hệ thống không cùng transaction", kw: ["dual write", "dual-write", "hai hệ thống", "không cùng transaction"] },
      { text: "Transactional outbox: ghi event vào bảng outbox cùng transaction", kw: ["outbox"] },
      { text: "Relay/CDC (Debezium) đẩy outbox lên broker", kw: ["cdc", "debezium", "relay", "polling"] },
      { text: "At-least-once nên consumer phải idempotent (inbox/dedup theo message id)", kw: ["at-least-once", "at least once", "idempotent", "inbox", "dedup", "trùng lặp"] },
    ],
    followUp: "Thứ tự event theo từng đơn hàng có được đảm bảo không? Partition key chọn thế nào?",
  },
  {
    id: "s-saga",
    level: "senior",
    topic: "distributed",
    title: "Thanh toán xong nhưng hết hàng",
    scenario: "Luồng đặt hàng đi qua Order → Payment → Inventory. Payment thành công nhưng Inventory báo hết hàng.",
    code: "",
    question: "Thiết kế luồng xử lý. So sánh orchestration và choreography cho trường hợp này.",
    points: [
      { text: "Saga với compensating transaction (hoàn tiền, hủy đơn)", kw: ["saga", "compensat", "bù trừ", "hoàn tiền", "refund"] },
      { text: "Orchestration (state machine, ví dụ MassTransit) vs choreography (event)", kw: ["orchestration", "choreography", "state machine", "masstransit"] },
      { text: "Timeout và retry cho từng bước, mỗi bước idempotent", kw: ["timeout", "retry", "idempotent"] },
      { text: "Eventual consistency và trạng thái trung gian hiển thị cho người dùng", kw: ["eventual", "trạng thái", "pending", "nhất quán cuối"] },
      { text: "Cân nhắc đổi thứ tự: giữ hàng (reserve) trước khi thu tiền", kw: ["reserve", "giữ hàng", "đổi thứ tự", "trước khi thanh toán"] },
    ],
    followUp: "Bước hoàn tiền cũng thất bại thì hệ thống xử lý thế nào?",
  },
  {
    id: "s-resilience",
    level: "senior",
    topic: "distributed",
    title: "Đối tác chậm, cả hệ thống sập dây chuyền",
    scenario: "API vận chuyển của đối tác chậm lên 30 s. Sau 5 phút toàn bộ checkout không phản hồi.",
    code: "",
    question: "Vì sao một phụ thuộc chậm lại kéo sập cả hệ thống? Thiết kế lớp resilience trong .NET.",
    points: [
      { text: "Request treo giữ thread/connection, cạn tài nguyên lan rộng", kw: ["cạn", "treo", "exhaust", "dây chuyền", "cascading"] },
      { text: "Timeout chặt cho từng lần gọi", kw: ["timeout"] },
      { text: "Retry có exponential backoff + jitter, chỉ cho thao tác idempotent", kw: ["backoff", "jitter", "exponential"] },
      { text: "Circuit breaker và bulkhead/giới hạn đồng thời", kw: ["circuit breaker", "bulkhead", "concurrency limit"] },
      { text: "Polly / Microsoft.Extensions.Http.Resilience và fallback; tắt retry cho POST vì mặc định thư viện gọi lại cả POST", kw: ["polly", "http.resilience", "addstandardresiliencehandler", "fallback"] },
    ],
    followUp: "Retry ở cả gateway, service và client cùng lúc gây ra hiện tượng gì?",
  },
  {
    id: "s-hotpath",
    level: "senior",
    topic: "performance",
    title: "Parse 1 triệu dòng log mỗi giây",
    scenario: "Ingestion service parse log dạng `ts|level|msg`. Profiler cho thấy 70% thời gian nằm ở GC.",
    code: `foreach (var line in lines) {
    var parts = line.Split('|');
    var ts = DateTime.Parse(parts[0]);
    ...
}`,
    question: "Bạn tối ưu thế nào? Làm sao chứng minh tối ưu có hiệu quả?",
    points: [
      { text: "Split và substring tạo nhiều chuỗi tạm; dùng Span/ReadOnlySpan để cắt không cấp phát", kw: ["span", "readonlyspan", "không cấp phát", "zero allocation"] },
      { text: "ArrayPool/MemoryPool tái sử dụng buffer", kw: ["arraypool", "memorypool", "pool"] },
      { text: "System.IO.Pipelines hoặc đọc UTF-8 trực tiếp (Utf8Parser)", kw: ["pipelines", "utf8", "utf8parser"] },
      { text: "Đo bằng BenchmarkDotNet ([MemoryDiagnoser]) trước và sau", kw: ["benchmarkdotnet", "memorydiagnoser", "benchmark"] },
    ],
    followUp: "Khi nào tối ưu kiểu này không đáng làm?",
  },
  {
    id: "s-pagination",
    level: "senior",
    topic: "efcore",
    title: "OFFSET 1.000.000 trên bảng 200 triệu dòng",
    scenario: "Trang lịch sử giao dịch càng về sau càng chậm, trang 50.000 mất 12 giây.",
    code: `db.Transactions.OrderBy(t => t.CreatedAt)
  .Skip(page * 20).Take(20)`,
    question: "Vì sao chậm? Giải pháp ở tầng query, index và sản phẩm?",
    points: [
      { text: "OFFSET vẫn phải quét và bỏ qua toàn bộ các dòng phía trước", kw: ["quét", "scan", "bỏ qua", "đọc hết"] },
      { text: "Keyset/seek pagination: WHERE CreatedAt > @c OR (CreatedAt = @c AND Id > @id) theo mốc của trang trước (SQL Server không hỗ trợ so sánh cặp (a, b) > (x, y))", kw: ["keyset", "seek", "cursor", "mốc"] },
      { text: "Index phù hợp (covering index, cột tie-breaker)", kw: ["index", "covering", "chỉ mục"] },
      { text: "Đọc execution plan; tránh COUNT(*) chính xác trên bảng lớn", kw: ["execution plan", "query plan", "count"] },
    ],
    followUp: "Keyset pagination không cho nhảy tới 'trang 37' — bạn thuyết phục team sản phẩm thế nào?",
  },
  {
    id: "s-multitenant",
    level: "senior",
    topic: "security",
    title: "Tenant A đọc được dữ liệu tenant B",
    scenario: "Một khách hàng SaaS báo thấy hóa đơn của công ty khác.",
    code: "",
    question: "Thiết kế cách cô lập dữ liệu multi-tenant trong ASP.NET Core + EF Core để lỗi này không thể tái diễn.",
    points: [
      { text: "Global query filter (HasQueryFilter) theo TenantId", kw: ["hasqueryfilter", "query filter", "global filter"] },
      { text: "TenantId lấy từ token/claim đã xác thực, không lấy từ input", kw: ["claim", "token", "không tin input", "từ token"] },
      { text: "Cảnh giác IgnoreQueryFilters và raw SQL", kw: ["ignorequeryfilters", "raw sql", "fromsql"] },
      { text: "Row-Level Security SQL Server hoặc tách DB/schema theo tenant (trade-off)", kw: ["row-level security", "rls", "tách db", "database per tenant", "schema"] },
      { text: "Test tự động kiểm tra cô lập tenant", kw: ["test", "kiểm thử"] },
    ],
    followUp: "Background job không có HttpContext thì tenant được xác định ở đâu?",
  },

  // ───────────── LEAD ─────────────
  {
    id: "l-microservices",
    level: "lead",
    topic: "architecture",
    title: "CTO muốn chuyển sang microservices",
    scenario: "Team 8 người, monolith ASP.NET Core 5 năm tuổi, deploy mỗi 2 tuần. CTO muốn microservices trong 6 tháng.",
    code: "",
    question: "Bạn đánh giá đề xuất này thế nào và trình bày lộ trình ra sao?",
    points: [
      { text: "Làm rõ vấn đề thật: tốc độ deploy, scale, ranh giới team", kw: ["vấn đề thật", "tại sao", "mục tiêu", "pain point", "đau"] },
      { text: "Modular monolith trước, tách theo bounded context (DDD)", kw: ["modular monolith", "bounded context", "ddd", "module"] },
      { text: "Strangler fig, tách dần từng phần", kw: ["strangler"] },
      { text: "Chi phí vận hành: observability, CI/CD, dữ liệu phân tán; Conway's law với team 8 người", kw: ["chi phí", "observability", "conway", "vận hành", "distributed data"] },
      { text: "Chỉ số đo thành công (DORA, lead time)", kw: ["dora", "lead time", "metric", "đo lường"] },
    ],
    followUp: "CTO vẫn khăng khăng giữ deadline 6 tháng — bạn làm gì?",
  },
  {
    id: "l-incident",
    level: "lead",
    topic: "leadership",
    title: "Release chiều thứ Sáu làm lỗi thanh toán",
    scenario: "17h thứ Sáu release, 20% người dùng không thanh toán được. Bạn là lead trực.",
    code: "",
    question: "Bạn làm gì trong 60 phút đầu? Sau sự cố thay đổi quy trình ra sao?",
    points: [
      { text: "Ưu tiên giảm thiệt hại: rollback hoặc tắt feature flag trước khi tìm nguyên nhân", kw: ["rollback", "feature flag", "tắt tính năng", "revert", "kill switch"] },
      { text: "Chỉ định incident commander, phân vai rõ ràng", kw: ["incident commander", "phân vai", "điều phối"] },
      { text: "Thông báo stakeholder định kỳ, đo mức ảnh hưởng", kw: ["thông báo", "stakeholder", "ảnh hưởng", "impact"] },
      { text: "Postmortem blameless và action item", kw: ["postmortem", "blameless", "rca", "action item"] },
      { text: "Canary/blue-green, quy định thời điểm release", kw: ["canary", "blue-green", "blue green", "progressive"] },
    ],
    followUp: "Rollback không được vì migration DB đã chạy — bạn xử lý thế nào và lần sau thiết kế migration ra sao?",
  },
  {
    id: "l-notification",
    level: "lead",
    topic: "architecture",
    title: "5 triệu thông báo mỗi ngày",
    scenario: "Thiết kế hệ thống gửi push/email/SMS cho 5 triệu thông báo/ngày, có đợt cao điểm gấp 20 lần.",
    code: "",
    question: "Trình bày kiến trúc bằng .NET và các điểm dễ hỏng nhất.",
    points: [
      { text: "Hàng đợi tách producer/consumer, worker scale ngang", kw: ["queue", "hàng đợi", "worker", "scale ngang", "kafka", "rabbitmq", "service bus"] },
      { text: "Rate limit theo từng provider, ưu tiên theo loại thông báo", kw: ["rate limit", "giới hạn", "ưu tiên", "priority"] },
      { text: "Retry, dead-letter queue", kw: ["dead letter", "dlq", "retry"] },
      { text: "Dedup/idempotency, tôn trọng preference và giờ im lặng", kw: ["dedup", "idempotent", "preference", "trùng"] },
      { text: "Observability: tỷ lệ gửi thành công theo kênh", kw: ["observability", "metric", "giám sát", "tỷ lệ"] },
    ],
    followUp: "Provider SMS chính sập 2 giờ — hệ thống của bạn phản ứng thế nào?",
  },
  {
    id: "l-ai-quality",
    level: "lead",
    topic: "leadership",
    title: "Team dùng AI viết code, bug tăng",
    scenario: "Sau 3 tháng dùng AI coding assistant, số PR tăng 40% nhưng bug production tăng gấp đôi.",
    code: "",
    question: "Bạn chẩn đoán và đặt quy trình thế nào mà không cấm dùng AI?",
    points: [
      { text: "Người tạo PR chịu trách nhiệm hiểu và giải thích được code", kw: ["chịu trách nhiệm", "ownership", "hiểu code", "giải thích được"] },
      { text: "Quality gate: test bắt buộc, coverage cho phần thay đổi", kw: ["test", "coverage", "quality gate"] },
      { text: "Static analysis, Roslyn analyzers, scan bảo mật/dependency", kw: ["analyzer", "static analysis", "sonar", "security scan", "dependency"] },
      { text: "PR nhỏ, review checklist", kw: ["pr nhỏ", "small pr", "checklist", "review"] },
      { text: "Đo bằng số liệu (DORA, change failure rate)", kw: ["dora", "change failure", "metric", "số liệu"] },
    ],
    followUp: "Một senior từ chối review PR do AI sinh vì 'quá dài' — bạn xử lý thế nào?",
  },
  {
    id: "l-observability",
    level: "lead",
    topic: "observability",
    title: "Không ai biết request chết ở service nào",
    scenario: "15 service .NET, mỗi sự cố mất hàng giờ để tìm request lỗi đi qua đâu.",
    code: "",
    question: "Thiết kế chiến lược observability cho toàn hệ thống.",
    points: [
      { text: "OpenTelemetry cho traces, metrics, logs", kw: ["opentelemetry", "otel"] },
      { text: "Lan truyền trace context (W3C traceparent), correlation id", kw: ["traceparent", "w3c", "correlation", "trace id"] },
      { text: "Structured logging (Serilog), không log dữ liệu nhạy cảm", kw: ["structured", "serilog", "nhạy cảm", "pii"] },
      { text: "SLO/SLI và alert theo triệu chứng người dùng", kw: ["slo", "sli", "alert", "error budget"] },
      { text: "Sampling để kiểm soát chi phí", kw: ["sampling", "chi phí", "tail sampling"] },
    ],
    followUp: "Chi phí lưu trữ log tăng 5 lần sau 3 tháng — bạn cắt giảm ở đâu?",
  },

  // ───────────── FRESHER (bổ sung) ─────────────
  {
    id: "f-hashcode",
    level: "fresher",
    topic: "csharp",
    title: "Dictionary không tìm thấy key vừa thêm",
    scenario: "Class `Money` được dùng làm key của Dictionary. Thêm vào xong, tra lại bằng object có cùng giá trị thì không thấy.",
    code: `class Money {
    public decimal Amount; public string Currency;
    public override bool Equals(object o) =>
        o is Money m && m.Amount == Amount && m.Currency == Currency;
}
dict[new Money { Amount = 10, Currency = "VND" }] = "x";
dict.ContainsKey(new Money { Amount = 10, Currency = "VND" }); // false`,
    question: "Vì sao trả về false? Sửa thế nào, và vì sao dùng object có thể thay đổi giá trị làm key là nguy hiểm?",
    points: [
      { text: "Dictionary dùng GetHashCode để chọn bucket trước rồi mới gọi Equals", kw: ["gethashcode", "hash code", "bucket"] },
      { text: "Override Equals thì bắt buộc override GetHashCode nhất quán (HashCode.Combine)", kw: ["override gethashcode", "hashcode.combine", "cả hai", "nhất quán"] },
      { text: "Key bị thay đổi giá trị sau khi thêm thì hash đổi, không tìm lại được", kw: ["mutable", "thay đổi giá trị", "immutable", "bất biến"] },
      { text: "Dùng record hoặc readonly struct để có value equality tự sinh", kw: ["record", "readonly struct", "value equality"] },
    ],
    followUp: "Hai object khác nhau có cùng hash code thì Dictionary xử lý thế nào?",
  },
  {
    id: "f-multiple-enum",
    level: "fresher",
    topic: "linq",
    title: "Query chạy hai lần không rõ lý do",
    scenario: "Log cho thấy hàm `GetActiveUsers()` gọi database hai lần dù chỉ được gọi một lần.",
    code: `IEnumerable<User> users = GetActiveUsers(); // trả về IQueryable / yield
if (users.Count() > 0)
    foreach (var u in users) Send(u);`,
    question: "Vì sao database bị gọi hai lần? Sửa thế nào? Khi nào trì hoãn thực thi lại có lợi?",
    points: [
      { text: "Deferred execution: mỗi lần enumerate (Count, foreach) là một lần chạy lại query", kw: ["deferred", "trì hoãn", "chạy lại", "enumerate"] },
      { text: "Materialize một lần bằng ToList/ToArray", kw: ["tolist", "toarray", "materialize"] },
      { text: "Dùng Any() thay vì Count() > 0", kw: ["any()", ".any", "any "] },
      { text: "Lợi ích: ghép thêm điều kiện trước khi chạy, xử lý dữ liệu lớn theo luồng", kw: ["ghép", "compose", "streaming", "theo luồng", "lazy"] },
    ],
    followUp: "Trả về IEnumerable hay IReadOnlyList từ repository thì tốt hơn? Vì sao?",
  },
  {
    id: "f-rethrow",
    level: "fresher",
    topic: "csharp",
    title: "Stack trace trỏ sai chỗ",
    scenario: "Mọi lỗi trong log đều báo dòng nằm ở `OrderService.cs:42`, không bao giờ chỉ ra nơi thật sự gây lỗi.",
    code: `try { ProcessOrder(order); }
catch (Exception ex) {
    _log.Error(ex.Message);
    throw ex; // dòng 42
}`,
    question: "Vì sao stack trace bị sai? Viết lại cho đúng và nêu các sai lầm khác trong khối catch này.",
    points: [
      { text: "`throw ex` reset stack trace về dòng hiện tại", kw: ["reset", "mất stack trace", "throw ex", "stack trace"] },
      { text: "Dùng `throw;` để giữ nguyên stack trace (hoặc ExceptionDispatchInfo)", kw: ["throw;", "exceptiondispatchinfo", "giữ nguyên"] },
      { text: "Log cả exception, không chỉ Message", kw: ["log cả exception", "log ex", "_log.error(ex", "toàn bộ exception"] },
      { text: "Không catch Exception chung chung nếu không xử lý được; dùng exception filter `when`", kw: ["chung chung", "when", "filter", "catch cụ thể"] },
    ],
    followUp: "Khi nào nên bọc exception vào một exception mới (wrap) thay vì rethrow?",
  },
  {
    id: "f-sql-injection",
    level: "fresher",
    topic: "sql",
    title: "Ô tìm kiếm làm lộ cả bảng Users",
    scenario: "Pentest nhập `' OR 1=1 --` vào ô tìm kiếm và nhận về toàn bộ người dùng.",
    code: `var sql = "SELECT * FROM Users WHERE Name = '" + name + "'";
var users = db.Users.FromSqlRaw(sql).ToList();`,
    question: "Giải thích lỗ hổng và sửa bằng EF Core. Còn lớp phòng thủ nào khác?",
    points: [
      { text: "SQL injection do nối chuỗi input vào câu lệnh", kw: ["sql injection", "injection", "nối chuỗi"] },
      { text: "Dùng tham số: LINQ Where, FromSql/FromSqlInterpolated (tự tham số hóa) hoặc SqlParameter", kw: ["tham số", "parameter", "fromsqlinterpolated", "fromsql(", "fromsql $", "linq"] },
      { text: "FromSqlRaw với chuỗi tự nối vẫn nguy hiểm", kw: ["fromsqlraw"] },
      { text: "Tài khoản DB quyền tối thiểu, không trả thừa cột", kw: ["quyền tối thiểu", "least privilege", "phân quyền", "select *"] },
    ],
    followUp: "Tên cột để sắp xếp (ORDER BY) do người dùng chọn thì tham số hóa được không? Xử lý thế nào?",
  },
  {
    id: "f-dispose",
    level: "fresher",
    topic: "csharp",
    title: "File bị khóa sau khi export",
    scenario: "Sau khi chạy hàm export, người dùng không xóa được file vì 'đang được tiến trình khác sử dụng'.",
    code: `var fs = new FileStream(path, FileMode.Create);
var writer = new StreamWriter(fs);
writer.Write(csv);`,
    question: "Vì sao file bị khóa? Sửa thế nào? GC có tự giải quyết không?",
    points: [
      { text: "FileStream giữ handle hệ điều hành, phải Dispose để giải phóng", kw: ["dispose", "handle", "idisposable"] },
      { text: "Dùng `using` hoặc using declaration", kw: ["using"] },
      { text: "GC/finalizer không đảm bảo thời điểm chạy", kw: ["finalizer", "không đảm bảo", "không biết khi nào", "gc"] },
      { text: "StreamWriter có buffer, không flush/dispose có thể mất dữ liệu", kw: ["flush", "buffer", "mất dữ liệu"] },
    ],
    followUp: "`await using` khác `using` ở điểm nào và khi nào cần?",
  },

  // ───────────── JUNIOR (bổ sung) ─────────────
  {
    id: "j-validation",
    level: "junior",
    topic: "aspnet",
    title: "Đơn hàng số lượng âm vẫn được lưu",
    scenario: "Ai đó gọi API với `quantity: -5` và hệ thống hoàn tiền cho họ.",
    code: "",
    question: "Bạn kiểm tra dữ liệu đầu vào ở những tầng nào trong ASP.NET Core? Trả lỗi cho client theo chuẩn gì?",
    points: [
      { text: "Validation ở API: DataAnnotations hoặc FluentValidation", kw: ["dataannotations", "[range", "fluentvalidation", "data annotation"] },
      { text: "[ApiController] tự trả 400 với ProblemDetails khi ModelState không hợp lệ", kw: ["apicontroller", "problemdetails", "modelstate", "400"] },
      { text: "Quy tắc nghiệp vụ kiểm tra lại ở domain/service, không chỉ tin validate ở UI", kw: ["domain", "service", "nghiệp vụ", "không tin client", "frontend"] },
      { text: "Ràng buộc ở DB (CHECK constraint) là lớp cuối", kw: ["check constraint", "constraint", "ràng buộc"] },
    ],
    followUp: "Minimal API không có [ApiController] thì bạn validate thế nào?",
  },
  {
    id: "j-tracking",
    level: "junior",
    topic: "efcore",
    title: "SaveChanges chạy mà dữ liệu không đổi",
    scenario: "Hàm cập nhật tên sản phẩm không báo lỗi nhưng database vẫn giữ tên cũ.",
    code: `var p = await db.Products.AsNoTracking().FirstAsync(x => x.Id == id);
p.Name = newName;
await db.SaveChangesAsync();`,
    question: "Vì sao không cập nhật? Nêu các cách sửa và vì sao `db.Update(entity)` cũng có nhược điểm.",
    points: [
      { text: "AsNoTracking: change tracker không theo dõi entity nên SaveChanges không thấy thay đổi", kw: ["change tracker", "không theo dõi", "tracking"] },
      { text: "Bỏ AsNoTracking khi cần sửa", kw: ["bỏ asnotracking", "tracking query", "query có tracking"] },
      { text: "Update() đánh dấu mọi cột là Modified, ghi đè toàn bộ", kw: ["mọi cột", "toàn bộ cột", "modified", "ghi đè"] },
      { text: "ExecuteUpdate (EF Core 7+) cập nhật trực tiếp không cần load", kw: ["executeupdate"] },
    ],
    followUp: "Hai người cùng sửa sản phẩm này một lúc thì ai thắng? Bạn có muốn thế không?",
  },
  {
    id: "j-secrets",
    level: "junior",
    topic: "security",
    title: "Mật khẩu database nằm trên GitHub",
    scenario: "Connection string có mật khẩu production nằm trong appsettings.json và đã commit lên repo 6 tháng.",
    code: "",
    question: "Bạn xử lý sự cố này thế nào ngay bây giờ? Sau đó quản lý cấu hình bí mật ra sao?",
    points: [
      { text: "Đổi (rotate) mật khẩu ngay; xóa khỏi lịch sử git là không đủ", kw: ["rotate", "đổi mật khẩu", "thay mật khẩu", "lịch sử git", "history"] },
      { text: "Dev dùng User Secrets", kw: ["user secrets", "user-secrets", "secrets.json"] },
      { text: "Production dùng biến môi trường hoặc Key Vault / Secrets Manager", kw: ["key vault", "secrets manager", "biến môi trường", "environment variable"] },
      { text: "Managed identity để không cần mật khẩu", kw: ["managed identity", "không cần mật khẩu", "passwordless"] },
      { text: "Bật secret scanning trên repo", kw: ["secret scanning", "gitleaks", "scan"] },
    ],
    followUp: "Production chạy trên Kubernetes — bạn đưa secret từ Key Vault vào pod thế nào mà không ghi nó ra biến môi trường hay file trong image?",
  },
  {
    id: "j-logging",
    level: "junior",
    topic: "aspnet",
    title: "Log có rồi nhưng không lọc được",
    scenario: "Team dùng Seq/Elastic nhưng không lọc được log theo UserId.",
    code: `_logger.LogInformation($"User {userId} đã đặt đơn {orderId}");`,
    question: "Sai ở đâu? Viết lại cho đúng và nêu thêm các thực hành logging tốt.",
    points: [
      { text: "String interpolation làm mất cấu trúc, UserId không thành property", kw: ["interpolation", "mất cấu trúc", "property", "nội suy"] },
      { text: "Dùng message template: LogInformation(\"User {UserId}…\", userId, orderId)", kw: ["message template", "template", "{userid}"] },
      { text: "Interpolation tốn cấp phát dù log level đang tắt; LoggerMessage source generator cho hot path", kw: ["cấp phát", "allocation", "loggermessage", "source generator", "log level"] },
      { text: "Không log dữ liệu nhạy cảm (mật khẩu, token, PII)", kw: ["nhạy cảm", "pii", "mật khẩu", "token"] },
    ],
    followUp: "Làm sao để mọi log trong một request tự có TraceId mà không phải truyền tay?",
  },

  // ───────────── MIDDLE (bổ sung) ─────────────
  {
    id: "m-docker",
    level: "middle",
    topic: "devops",
    title: "Image Docker 1,2 GB, build 12 phút",
    scenario: "Mỗi lần sửa một dòng code, pipeline build lại từ đầu, image nặng 1,2 GB.",
    code: `FROM mcr.microsoft.com/dotnet/sdk:9.0
COPY . .
RUN dotnet publish -c Release -o /app
ENTRYPOINT ["dotnet", "/app/Api.dll"]`,
    question: "Tối ưu Dockerfile này thế nào? Giải thích vì sao từng thay đổi có tác dụng.",
    points: [
      { text: "Multi-stage build: build bằng sdk, chạy bằng image aspnet runtime", kw: ["multi-stage", "multi stage", "aspnet:", "runtime image", "nhiều stage"] },
      { text: "Copy csproj và restore trước để tận dụng layer cache", kw: ["restore trước", "layer cache", "cache layer", "csproj"] },
      { text: ".dockerignore loại bin/obj/.git", kw: ["dockerignore"] },
      { text: "Image nhỏ hơn (chiseled/alpine), chạy non-root", kw: ["chiseled", "alpine", "non-root", "distroless"] },
    ],
    followUp: "Image chiseled không có shell — bạn debug container đang lỗi trên production thế nào?",
  },
  {
    id: "m-shutdown",
    level: "middle",
    topic: "devops",
    title: "Mỗi lần deploy lại có lỗi 502",
    scenario: "Rolling update trên Kubernetes, mỗi lần deploy có vài trăm request lỗi 502 trong khoảng 10 giây.",
    code: "",
    question: "Nguyên nhân và cách để deploy không làm rơi request?",
    points: [
      { text: "Pod nhận SIGTERM nhưng vẫn còn nhận traffic hoặc bị kill khi request đang chạy", kw: ["sigterm", "đang chạy", "in-flight", "bị kill"] },
      { text: "Readiness probe đúng, tách khỏi liveness", kw: ["readiness", "liveness"] },
      { text: "preStop delay để load balancer kịp gỡ pod", kw: ["prestop", "delay", "sleep"] },
      { text: "Graceful shutdown: ShutdownTimeout, CancellationToken trong BackgroundService", kw: ["graceful", "shutdowntimeout", "cancellationtoken", "ihostapplicationlifetime", "stoppingtoken"] },
    ],
    followUp: "Có job chạy 20 phút đang dở khi pod bị tắt — bạn thiết kế thế nào để không mất việc?",
  },
  {
    id: "m-rate-limit",
    level: "middle",
    topic: "api",
    title: "Một đối tác gọi API 2.000 lần/giây",
    scenario: "Một API key của đối tác bị lỗi vòng lặp, làm chậm dịch vụ của mọi khách hàng khác.",
    code: "",
    question: "Thiết kế rate limiting trong ASP.NET Core. Hệ thống chạy 6 instance thì sao?",
    points: [
      { text: "Middleware Microsoft.AspNetCore.RateLimiting (AddRateLimiter) .NET 7+", kw: ["addratelimiter", "ratelimiting", "rate limiter", "ratelimiter"] },
      { text: "Chọn thuật toán: fixed/sliding window, token bucket, concurrency", kw: ["token bucket", "sliding", "fixed window", "concurrency"] },
      { text: "Partition theo API key/tenant thay vì toàn cục", kw: ["partition", "theo api key", "theo tenant", "theo khách"] },
      { text: "Trả 429 kèm Retry-After", kw: ["429", "retry-after"] },
      { text: "Nhiều instance: giới hạn ở gateway hoặc dùng Redis", kw: ["gateway", "redis", "phân tán", "distributed"] },
    ],
    followUp: "Đối tác lớn trả tiền nhiều hơn muốn hạn mức cao hơn — cấu hình theo gói thế nào?",
  },
  {
    id: "m-transaction",
    level: "middle",
    topic: "efcore",
    title: "Đơn hàng có, chi tiết đơn không",
    scenario: "Thỉnh thoảng có Order trong DB nhưng không có OrderItem nào.",
    code: `db.Orders.Add(order);
await db.SaveChangesAsync();
foreach (var i in items) db.OrderItems.Add(new OrderItem(order.Id, i));
await db.SaveChangesAsync(); // đôi khi lỗi`,
    question: "Vì sao dữ liệu nửa vời? Sửa thế nào? Lưu ý gì khi bật retry (EnableRetryOnFailure)?",
    points: [
      { text: "Mỗi SaveChanges là một transaction riêng", kw: ["transaction riêng", "mỗi savechanges", "hai transaction"] },
      { text: "Gắn items qua navigation và gọi SaveChanges một lần", kw: ["navigation", "một lần", "một savechanges", "order.items"] },
      { text: "Hoặc BeginTransaction bao cả hai", kw: ["begintransaction", "transactionscope", "explicit transaction"] },
      { text: "Với retry strategy phải chạy transaction trong CreateExecutionStrategy().ExecuteAsync", kw: ["executionstrategy", "createexecutionstrategy", "execution strategy"] },
      { text: "Không gọi HTTP/IO chậm khi đang giữ transaction", kw: ["giữ transaction", "gọi http", "transaction ngắn", "transaction dài"] },
    ],
    followUp: "Một bước cần gọi sang service khác giữa hai lần lưu — transaction còn dùng được không?",
  },

  // ───────────── SENIOR (bổ sung) ─────────────
  {
    id: "s-grpc",
    level: "senior",
    topic: "distributed",
    title: "gRPC hay REST giữa các service nội bộ",
    scenario: "Team đề xuất chuyển toàn bộ giao tiếp nội bộ (40 service) từ REST sang gRPC để 'nhanh hơn'.",
    code: "",
    question: "Bạn đánh giá đề xuất này thế nào? Khi nào chọn gRPC, khi nào giữ REST?",
    points: [
      { text: "gRPC: HTTP/2, protobuf nhị phân, contract chặt, sinh client", kw: ["http/2", "protobuf", "contract", "proto"] },
      { text: "Hỗ trợ streaming hai chiều", kw: ["streaming"] },
      { text: "Trình duyệt cần gRPC-Web; REST dễ debug, cache HTTP, công cụ phổ biến", kw: ["grpc-web", "trình duyệt", "browser", "debug", "cache"] },
      { text: "Quản lý thay đổi schema backward compatible (không đổi số field)", kw: ["backward", "tương thích", "field number", "versioning"] },
      { text: "Đo trước: bottleneck có thật sự nằm ở serialization không", kw: ["đo trước", "đo đạc", "benchmark", "bottleneck", "nút thắt", "profil"] },
    ],
    followUp: "Load balancing gRPC trên Kubernetes có gì khác REST vì kết nối HTTP/2 tồn tại lâu?",
  },
  {
    id: "s-oauth",
    level: "senior",
    topic: "security",
    title: "Đăng nhập cho SPA, mobile và service nội bộ",
    scenario: "Hệ thống có React SPA, app mobile và 10 service gọi nhau. Hiện đang dùng password grant.",
    code: "",
    question: "Thiết kế lại xác thực/ủy quyền theo OAuth2/OIDC cho từng loại client.",
    points: [
      { text: "SPA và mobile: Authorization Code + PKCE", kw: ["pkce", "authorization code"] },
      { text: "Service-to-service: Client Credentials", kw: ["client credentials"] },
      { text: "Bỏ password grant và implicit flow", kw: ["password grant", "implicit", "ropc"] },
      { text: "API kiểm tra issuer, audience, chữ ký, thời hạn và scope", kw: ["issuer", "audience", "scope", "chữ ký", "signature"] },
      { text: "BFF pattern để SPA không giữ token trong trình duyệt", kw: ["bff", "backend for frontend"] },
    ],
    followUp: "Service A gọi B thay mặt người dùng — B cần biết người dùng gốc thì làm sao (token exchange / on-behalf-of)?",
  },
  {
    id: "s-sql-deadlock",
    level: "senior",
    topic: "efcore",
    title: "SQL deadlock mỗi giờ cao điểm",
    scenario: "Log có lỗi 'Transaction was deadlocked… victim' (SQL 1205) vài chục lần mỗi giờ cao điểm.",
    code: `// Luồng A: cập nhật Orders rồi Inventory
// Luồng B: cập nhật Inventory rồi Orders`,
    question: "Phân tích nguyên nhân và đưa ra các biện pháp từ ngắn hạn đến dài hạn.",
    points: [
      { text: "Hai transaction khóa tài nguyên theo thứ tự ngược nhau", kw: ["thứ tự ngược", "ngược nhau", "chờ nhau", "vòng"] },
      { text: "Thống nhất thứ tự truy cập bảng/dòng", kw: ["thống nhất thứ tự", "cùng thứ tự", "same order"] },
      { text: "Transaction ngắn, index phù hợp để giảm phạm vi khóa", kw: ["transaction ngắn", "index", "phạm vi khóa", "lock escalation"] },
      { text: "Retry khi gặp 1205 (EnableRetryOnFailure / Polly)", kw: ["retry", "1205", "enableretryonfailure"] },
      { text: "Đọc deadlock graph (Extended Events); RCSI cho truy vấn đọc", kw: ["deadlock graph", "extended events", "rcsi", "snapshot"] },
    ],
    followUp: "Bật RCSI thì có rủi ro gì về tính đúng đắn của dữ liệu đọc?",
  },
  {
    id: "s-cloud-cost",
    level: "senior",
    topic: "cloud",
    title: "Hóa đơn cloud tăng gấp ba",
    scenario: "Hóa đơn Azure/AWS tăng từ 3.000 lên 9.000 USD/tháng trong khi traffic chỉ tăng 20%.",
    code: "",
    question: "Bạn tìm nguyên nhân và cắt giảm chi phí thế nào mà không ảnh hưởng độ ổn định?",
    points: [
      { text: "Phân bổ chi phí theo tag/resource, tìm khoản tăng mạnh nhất", kw: ["tag", "cost explorer", "cost management", "phân bổ"] },
      { text: "Right-sizing và autoscale theo metric thật", kw: ["right-size", "rightsizing", "autoscale", "hpa"] },
      { text: "Chi phí ẩn: log ingestion, egress, tài nguyên bị bỏ quên", kw: ["log", "egress", "bỏ quên", "orphan", "băng thông"] },
      { text: "Reserved instance / savings plan cho tải ổn định", kw: ["reserved", "savings plan", "spot"] },
      { text: "Đặt budget alert để phát hiện sớm", kw: ["budget", "alert", "cảnh báo"] },
    ],
    followUp: "Muốn dùng spot instance cho worker — code .NET cần chuẩn bị gì để chịu được việc bị thu hồi máy?",
  },

  // ───────────── LEAD (bổ sung) ─────────────
  {
    id: "l-tech-debt",
    level: "lead",
    topic: "leadership",
    title: "PO không cho thời gian trả nợ kỹ thuật",
    scenario: "Sprint nào cũng kín feature. Module thanh toán ai cũng sợ sửa, mỗi thay đổi nhỏ mất cả tuần.",
    code: "",
    question: "Bạn thuyết phục PO và lên kế hoạch xử lý nợ kỹ thuật thế nào?",
    points: [
      { text: "Lượng hóa bằng số liệu: lead time, số bug, incident ở module đó", kw: ["số liệu", "lead time", "đo lường", "bug", "incident"] },
      { text: "Gắn với rủi ro và chi phí kinh doanh, nói ngôn ngữ của PO", kw: ["kinh doanh", "rủi ro", "doanh thu", "chi phí"] },
      { text: "Dành tỷ lệ capacity cố định mỗi sprint", kw: ["capacity", "20%", "tỷ lệ", "mỗi sprint"] },
      { text: "Trả dần cùng feature (boy scout rule), ưu tiên hotspot", kw: ["boy scout", "trả dần", "hotspot", "cùng feature"] },
      { text: "Viết test bảo vệ trước khi refactor", kw: ["test", "characterization", "an toàn"] },
    ],
    followUp: "Sau 2 sprint, chỉ số chưa cải thiện và PO muốn dừng — bạn làm gì?",
  },
  {
    id: "l-hiring",
    level: "lead",
    topic: "leadership",
    title: "Thiết kế vòng phỏng vấn trong thời AI",
    scenario: "Ba ứng viên gần nhất làm bài test online điểm tuyệt đối nhưng đi làm thì không tự debug được.",
    code: "",
    question: "Bạn thiết kế lại quy trình phỏng vấn kỹ thuật cho team .NET thế nào?",
    points: [
      { text: "Pair programming/debug trực tiếp trên code thật thay vì bài test tự làm", kw: ["pair", "trực tiếp", "live coding", "debug"] },
      { text: "Hỏi đào sâu trade-off và trải nghiệm thật, follow-up nhiều tầng", kw: ["đào sâu", "follow-up", "trade-off", "trải nghiệm"] },
      { text: "Rubric chấm thống nhất giữa các interviewer", kw: ["rubric", "tiêu chí", "thống nhất"] },
      { text: "Cho phép dùng AI nhưng đánh giá khả năng thẩm định kết quả", kw: ["cho phép dùng ai", "thẩm định", "kiểm chứng", "review code ai"] },
      { text: "Giảm thiên kiến, phản hồi cho ứng viên", kw: ["bias", "thiên kiến", "phản hồi"] },
    ],
    followUp: "Bạn đo thế nào để biết quy trình mới tuyển tốt hơn quy trình cũ?",
  },
  {
    id: "l-upgrade",
    level: "lead",
    topic: "architecture",
    title: "Nâng .NET Framework 4.8 lên .NET hiện đại",
    scenario: "Hệ thống 600 nghìn dòng code trên .NET Framework 4.8, có WCF và Web Forms, vẫn phải chạy kinh doanh hằng ngày.",
    code: "",
    question: "Lập chiến lược nâng cấp. Phần nào khó nhất và bạn giảm rủi ro thế nào?",
    points: [
      { text: "Kiểm kê phụ thuộc và mức tương thích bằng GitHub Copilot modernization agent (.NET Upgrade Assistant đã chính thức ngừng phát triển), kết hợp analyzer", kw: ["copilot", "modernization", "upgrade assistant", "kiểm kê", "phụ thuộc", "analyzer"] },
      { text: "Web Forms không có trên .NET hiện đại, phải viết lại; WCF server dùng CoreWCF hoặc chuyển gRPC/REST", kw: ["web forms", "corewcf", "viết lại", "grpc"] },
      { text: "Chạy song song và chuyển dần bằng YARP / strangler fig", kw: ["yarp", "strangler", "song song", "từng phần"] },
      { text: "Thư viện dùng chung chuyển sang .NET Standard 2.0 hoặc multi-target", kw: ["netstandard", ".net standard", "multi-target"] },
      { text: "Test hồi quy tự động trước khi chuyển", kw: ["hồi quy", "regression", "test tự động"] },
    ],
    followUp: "Session state của Web Forms cần chia sẻ với app mới trong giai đoạn chạy song song — bạn xử lý thế nào?",
  },
  {
    id: "l-dr",
    level: "lead",
    topic: "cloud",
    title: "Yêu cầu RTO 15 phút, RPO 1 phút",
    scenario: "Ngân hàng đối tác yêu cầu hệ thống thanh toán phải khôi phục trong 15 phút và mất tối đa 1 phút dữ liệu khi một region sập.",
    code: "",
    question: "Thiết kế phương án disaster recovery và các trade-off bạn phải trình bày với ban lãnh đạo.",
    points: [
      { text: "Hiểu RTO (thời gian khôi phục) và RPO (lượng dữ liệu mất)", kw: ["rto", "rpo"] },
      { text: "Active-passive (warm standby) hay active-active và chi phí tương ứng", kw: ["active-passive", "active-active", "warm standby", "chi phí"] },
      { text: "Geo-replication database, trade-off async/sync với độ trễ", kw: ["geo-replication", "replication", "đồng bộ", "async"] },
      { text: "Failover tự động và chuyển traffic (Front Door / Route 53 / Traffic Manager)", kw: ["failover", "front door", "route 53", "traffic manager", "dns"] },
      { text: "Diễn tập DR định kỳ, runbook", kw: ["diễn tập", "drill", "runbook", "định kỳ"] },
    ],
    followUp: "Sau failover, giao dịch ghi ở region cũ chưa kịp replicate — bạn đối soát thế nào?",
  },
  {
    id: "l-supply-chain",
    level: "lead",
    topic: "security",
    title: "Package NuGet bị chèn mã độc",
    scenario: "Thông báo bảo mật cho biết một package NuGet team đang dùng bị chèn mã đánh cắp biến môi trường trong 3 tuần qua.",
    code: "",
    question: "Bạn xử lý sự cố thế nào, và thay đổi gì để giảm rủi ro chuỗi cung ứng?",
    points: [
      { text: "Xác định phạm vi: build/service nào đã dùng phiên bản bị nhiễm", kw: ["phạm vi", "phiên bản", "ảnh hưởng", "build nào"] },
      { text: "Rotate toàn bộ secret có thể bị lộ", kw: ["rotate", "đổi secret", "thu hồi"] },
      { text: "Lock file (packages.lock.json) và Package Source Mapping", kw: ["lock file", "packages.lock.json", "source mapping"] },
      { text: "Quét lỗ hổng (dotnet list package --vulnerable, Dependabot), SBOM", kw: ["--vulnerable", "dependabot", "sbom", "quét"] },
      { text: "Nguồn package nội bộ có kiểm duyệt, kiểm tra chữ ký", kw: ["nội bộ", "artifacts", "chữ ký", "signed", "proxy"] },
    ],
    followUp: "Build server có quyền deploy production — bạn tách quyền thế nào để package độc không với tới được?",
  },
];
