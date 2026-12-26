// Nội dung bổ sung cấp senior: 10 bài mới và bài giảng cho 10 bài cũ.
export const EXTRA = [
  // ───── Hiệu năng ─────
  {
    id: "s-gc-container",
    level: "senior",
    topic: "performance",
    title: "Lên Kubernetes, latency có những cú giật 300 ms",
    scenario: "API chuyển từ VM 16 core sang pod giới hạn 2 CPU, 1 GiB RAM. Trung bình vẫn ổn nhưng p99 có những cú giật 200–300 ms, và thỉnh thoảng pod bị OOMKilled dù heap .NET báo chưa tới 600 MB.",
    code: "",
    question: "Bạn nghi ngờ những gì liên quan tới GC và giới hạn của container? Đo bằng gì, và chỉnh những cấu hình nào?",
    points: [
      { text: "Đo trước: dotnet-counters xem % time in GC, số lần Gen2, kích thước LOH, và đối chiếu thời điểm giật với GC pause", kw: ["dotnet-counters", "time in gc", "gen2", "gc pause", "dotnet-trace"] },
      { text: ".NET đọc giới hạn cgroup của container; heap mặc định chỉ được khoảng 75% memory limit, phần còn lại cho native, thread stack, buffer", kw: ["cgroup", "memory limit", "heaphardlimit", "gcheaphardlimit", "bộ nhớ native"] },
      { text: "Server GC tạo heap theo số CPU; .NET 8/9 có DATAS (mặc định với Server GC ở .NET 9) để co giãn số heap theo tải; với pod nhỏ có thể cân nhắc Workstation hoặc GCHeapCount", kw: ["server gc", "workstation", "datas", "gcheapcount", "concurrent"] },
      { text: "Giảm cấp phát ở hot path: tránh mảng lớn trên LOH, dùng ArrayPool, stream thay vì đọc cả payload vào bộ nhớ", kw: ["arraypool", "large object", "cấp phát", "allocation", "stream"] },
      { text: "Đặt request/limit hợp lý (CPU limit quá thấp gây throttling làm GC chạy chậm hơn) và theo dõi CPU throttling của container", kw: ["throttling", "cpu limit", "cpu request", "cfs quota"] },
    ],
    followUp: "OOMKilled xảy ra khi heap .NET mới 600 MB trên limit 1 GiB — phần bộ nhớ còn lại đi đâu và bạn tìm nó thế nào?",
    lesson: `Trong container, .NET đọc giới hạn cgroup để tự cấu hình: số CPU nhìn thấy bằng CPU limit, và GC mặc định đặt trần heap khoảng 75% memory limit. Phần còn lại dành cho bộ nhớ native, thread stack, buffer của socket, code đã JIT. Vì vậy OOMKilled khi heap chưa đầy thường do bộ nhớ ngoài heap, không phải GC.
Server GC mặc định trong ASP.NET Core tạo một heap cho mỗi CPU logic và ưu tiên throughput, đổi lại dùng nhiều bộ nhớ. Từ .NET 8 có DATAS giúp số heap co giãn theo tải, và ở .NET 9 nó được bật mặc định với Server GC. Với pod rất nhỏ, Workstation GC hoặc giới hạn GCHeapCount đôi khi cho latency ổn định hơn.
Luôn đo trước khi chỉnh: dotnet-counters cho % thời gian GC và số lần Gen2, dotnet-trace cho từng pause. Sai lầm hay gặp là đặt CPU limit quá thấp: container bị throttle, GC chạy chậm lại và tạo đúng những cú giật cần tránh.`,
  },
  {
    id: "s-valuetask",
    level: "senior",
    topic: "performance",
    title: "Hàm đọc cache gọi 5 triệu lần/giây, GC vẫn bận",
    scenario: "Hàm GetPriceAsync được gọi khoảng 5 triệu lần mỗi giây; 98% lần gọi trả ngay từ cache trong bộ nhớ, chỉ 2% phải gọi Redis. Profiler cho thấy phần lớn cấp phát là object Task.",
    code: `public async Task<decimal> GetPriceAsync(string sku)
{
    if (_local.TryGetValue(sku, out var price))
        return price;
    price = await _redis.GetPriceAsync(sku);
    _local[sku] = price;
    return price;
}`,
    question: "Vì sao trả từ cache mà vẫn cấp phát? Bạn tối ưu thế nào, và có những quy tắc gì phải tuân theo khi dùng giải pháp đó?",
    points: [
      { text: "Mỗi lần gọi async method trả Task<decimal> hoàn tất đồng bộ vẫn cấp phát một Task mới (trừ vài giá trị được cache sẵn)", kw: ["cấp phát task", "allocate", "task<decimal>", "hoàn tất đồng bộ", "synchronously"] },
      { text: "Đổi sang ValueTask<decimal>: đường đi đồng bộ trả giá trị trực tiếp, không cấp phát", kw: ["valuetask"] },
      { text: "Quy tắc ValueTask: chỉ await đúng một lần, không await đồng thời, không gọi .Result khi chưa hoàn tất; cần nhiều lần thì gọi AsTask()", kw: ["một lần", "astask", "await hai lần", "chỉ await"] },
      { text: "Đo bằng BenchmarkDotNet với MemoryDiagnoser trước và sau; chỉ tối ưu ở hot path đã đo được", kw: ["benchmarkdotnet", "memorydiagnoser", "benchmark"] },
      { text: "Lựa chọn khác: tách đường nhanh không async và đường chậm async, hoặc cache sẵn Task cho giá trị lặp lại", kw: ["đường nhanh", "fast path", "task.fromresult", "cache task"] },
    ],
    followUp: "Nếu đây là interface public của thư viện nội bộ, đổi Task sang ValueTask có gây vấn đề gì cho các team đang dùng?",
    lesson: `Một async method trả Task<T> luôn phải trả về một object Task, kể cả khi kết quả có ngay. Runtime chỉ cache sẵn vài giá trị đặc biệt như true/false, còn decimal thì mỗi lần là một lần cấp phát. Ở 5 triệu lần mỗi giây, đó là 5 triệu object rác mỗi giây.
ValueTask<T> là struct có thể chứa thẳng kết quả. Khi method hoàn tất đồng bộ, không có cấp phát nào; khi phải chờ I/O, nó bọc một Task hoặc một IValueTaskSource như thường. Đổi lại, ValueTask có quy tắc chặt: chỉ được await một lần, không await từ nhiều nơi cùng lúc, không đọc .Result khi chưa xong. Cần dùng nhiều lần thì chuyển sang Task bằng AsTask().
Đừng đổi mọi Task thành ValueTask: với method thường xuyên phải chờ I/O, lợi ích gần như bằng không mà rủi ro dùng sai lại tăng. Đo bằng BenchmarkDotNet với MemoryDiagnoser, chỉ áp dụng ở hot path đã chứng minh được.`,
  },
  {
    id: "s-json-payload",
    level: "senior",
    topic: "performance",
    title: "API danh mục trả 5 MB JSON, CPU 80% vì serialize",
    scenario: "Endpoint GET /catalog trả về toàn bộ 40.000 sản phẩm kèm thuộc tính lồng nhau, khoảng 5 MB JSON. Mobile app gọi mỗi lần mở màn hình. Trace cho thấy phần lớn CPU nằm trong System.Text.Json và nén response.",
    code: "",
    question: "Bạn giảm chi phí ở những tầng nào? Sắp xếp theo mức độ hiệu quả và nêu trade-off của từng cách.",
    points: [
      { text: "Hiệu quả nhất là không gửi dữ liệu thừa: phân trang, projection chỉ các trường mobile cần, delta theo thời điểm cập nhật", kw: ["phân trang", "pagination", "projection", "delta", "trường cần"] },
      { text: "Cache kết quả đã serialize: Output Caching hoặc ETag/If-None-Match để client không tải lại khi không đổi", kw: ["output cach", "etag", "if-none-match", "304 not modified", "response cache"] },
      { text: "System.Text.Json source generator (JsonSerializerContext) giảm chi phí reflection và hỗ trợ trimming/AOT", kw: ["source generator", "jsonserializercontext", "jsonserializable", "reflection"] },
      { text: "Nén là trade-off CPU và băng thông: Brotli mức cao tốn CPU; chọn mức nén vừa phải hoặc nén sẵn một lần khi cache", kw: ["brotli", "gzip", "compressionlevel", "mức nén", "nén sẵn"] },
      { text: "Với tập dữ liệu lớn, stream từng phần (IAsyncEnumerable) thay vì dựng cả danh sách trong bộ nhớ", kw: ["iasyncenumerable", "stream", "từng phần"] },
    ],
    followUp: "Danh mục đổi giá vài lần mỗi ngày — ETag và cache phía CDN phối hợp thế nào để khách không thấy giá cũ quá lâu?",
    lesson: `Tối ưu serialize là việc cuối cùng nên làm, không phải đầu tiên. Thứ tự hiệu quả thường là: gửi ít dữ liệu hơn, rồi tránh tính lại, rồi mới làm cho việc tính rẻ hơn.
Gửi ít hơn nghĩa là phân trang, chỉ trả các trường màn hình thật sự dùng, và cho client hỏi những gì thay đổi kể từ lần trước. Tránh tính lại nghĩa là cache: Output Caching của ASP.NET Core lưu response đã serialize, còn ETag kèm If-None-Match cho phép trả 304 không có body khi dữ liệu không đổi.
Khi vẫn phải serialize nhiều, source generator của System.Text.Json sinh sẵn code serialize lúc build, bỏ được chi phí reflection lúc chạy và tương thích với trimming, Native AOT. Nén response giảm băng thông nhưng tốn CPU; Brotli mức cao trên payload lớn có thể đắt hơn cả serialize, nên chọn mức vừa phải hoặc nén một lần rồi cache. Sai lầm hay gặp là chỉ nhìn kích thước response mà quên rằng mỗi request đều trả lại toàn bộ chi phí đó.`,
  },

  // ───── EF Core ─────
  {
    id: "s-plan-cache",
    level: "senior",
    topic: "efcore",
    title: "Plan cache của SQL Server phình to vì một câu Contains",
    scenario: "Sau khi lên production, DBA báo plan cache có hàng chục nghìn plan gần giống nhau, CPU biên dịch query tăng mạnh. Nguồn gốc là một query lọc theo danh sách id có độ dài thay đổi theo từng request. Hệ thống đang chạy EF Core 6.",
    code: `var orders = await db.Orders
    .Where(o => ids.Contains(o.Id))   // ids có 1 đến 500 phần tử
    .ToListAsync();`,
    question: "Vì sao sinh nhiều plan như vậy? Cách xử lý trên EF Core 6, khi nâng lên EF Core 8 và lên EF Core 10 khác nhau thế nào? Rủi ro mới là gì?",
    points: [
      { text: "EF Core trước 8 đưa từng giá trị thành hằng số trong IN (...), mỗi danh sách khác nhau là một câu SQL khác, nên mỗi câu một plan", kw: ["hằng số", "constant", "in (", "câu sql khác", "mỗi plan"] },
      { text: "EF Core 8 dịch Contains trên collection thành một tham số JSON dùng OPENJSON, nên chỉ còn một câu SQL tham số hóa", kw: ["openjson", "ef core 8", "tham số json", "json parameter", "primitive collection"] },
      { text: "Rủi ro sau khi tham số hóa: parameter sniffing và ước lượng số dòng kém; có thể cần OPTION (RECOMPILE) hoặc kiểm tra plan", kw: ["parameter sniffing", "recompile", "ước lượng", "cardinality", "estimate"] },
      { text: "OPENJSON cần compatibility level ≥ 130; database cũ phải cấu hình UseCompatibilityLevel(120) để EF quay lại dịch thành IN", kw: ["compatibility level", "useCompatibilityLevel", "130", "compat"] },
      { text: "Trên EF Core 6: chia lô kích thước cố định, dùng table-valued parameter hoặc bảng tạm cho danh sách lớn", kw: ["table-valued", "tvp", "bảng tạm", "temp table", "chia lô", "batch"] },
      { text: "EF Core 10 đổi mặc định sang nhiều tham số vô hướng có đệm (ví dụ 8 phần tử sinh 10 tham số): ít plan mà optimizer vẫn biết số lượng; chọn lại cách dịch bằng UseParameterizedCollectionMode", kw: ["ef core 10", "tham số vô hướng", "padding", "đệm", "useparameterizedcollectionmode", "multipleparameters"] },
      { text: "Kiểm chứng bằng Query Store / sys.dm_exec_cached_plans và đo CPU biên dịch trước và sau", kw: ["query store", "dm_exec", "cached_plans", "compilation"] },
    ],
    followUp: "Một số danh sách chỉ có đúng 1–3 giá trị và cần plan riêng tối ưu — bạn cho phép EF dùng hằng số cho riêng trường hợp đó thế nào?",
    lesson: `SQL Server cache execution plan theo văn bản câu SQL. Khi EF Core (bản trước 8) dịch ids.Contains(o.Id) thành IN (1, 5, 9), mỗi tập giá trị khác nhau cho ra một câu SQL khác nhau, và mỗi câu bị biên dịch rồi cache thành một plan riêng. Hàng chục nghìn plan dùng một lần làm tốn CPU biên dịch và đẩy những plan có ích ra khỏi cache.
Từ EF Core 8, collection kiểu nguyên thủy được gửi dưới dạng một tham số JSON duy nhất và được giải nén bằng OPENJSON trong SQL. Câu SQL giờ cố định nên chỉ có một plan. Đổi lại, xuất hiện rủi ro kinh điển của tham số hóa: plan được tối ưu cho danh sách đầu tiên có thể rất tệ với danh sách khác, và việc ước lượng số dòng từ OPENJSON không chính xác.
Từ EF Core 10, mặc định lại đổi sang một kiểu thứ ba: mỗi giá trị là một tham số vô hướng, số tham số được đệm lên mức cố định (8 phần tử thành 10 tham số). Cách này giữ số plan ít mà optimizer vẫn biết số lượng; khi cần có thể chọn lại bằng UseParameterizedCollectionMode. Trên bản cũ, giải pháp là chia lô theo kích thước cố định, hoặc dùng table-valued parameter. Dù bản nào, hãy kiểm chứng bằng Query Store thay vì đoán.`,
  },
  {
    id: "s-read-replica",
    level: "senior",
    topic: "efcore",
    title: "Có read replica, khách vừa sửa hồ sơ đã thấy dữ liệu cũ",
    scenario: "Để giảm tải, team chuyển mọi truy vấn đọc sang read replica của PostgreSQL. Sau đó nhiều khách phàn nàn: vừa đổi địa chỉ giao hàng xong, tải lại trang vẫn thấy địa chỉ cũ, có người đặt hàng nhầm địa chỉ.",
    code: "",
    question: "Giải thích nguyên nhân và thiết kế lại việc định tuyến đọc/ghi trong ứng dụng .NET để vừa giảm tải vừa đúng dữ liệu.",
    points: [
      { text: "Replication bất đồng bộ có độ trễ (replication lag), nên đọc ngay sau khi ghi có thể chưa thấy dữ liệu mới", kw: ["replication lag", "độ trễ replication", "replicate bất đồng bộ", "asynchronous replication", "chưa kịp đồng bộ"] },
      { text: "Đảm bảo read-your-writes: sau khi người dùng ghi, các lần đọc của chính họ trong một khoảng thời gian đi về primary", kw: ["read-your-writes", "read your writes", "về primary", "sticky", "khoảng thời gian"] },
      { text: "Luồng nghiệp vụ quan trọng (đặt hàng, thanh toán) luôn đọc từ primary; replica cho báo cáo, danh mục, dữ liệu chấp nhận cũ", kw: ["luồng quan trọng", "luôn đọc primary", "báo cáo", "chấp nhận cũ", "critical"] },
      { text: "Tách hai DbContext hoặc hai connection string rõ ràng để code chọn có chủ đích, không tự động định tuyến mù", kw: ["hai dbcontext", "connection string", "readonlydbcontext", "tách", "có chủ đích"] },
      { text: "Giám sát replication lag và có ngưỡng tự chuyển đọc về primary khi lag quá cao", kw: ["giám sát", "monitor", "ngưỡng", "threshold", "alert"] },
    ],
    followUp: "Hệ thống chạy nhiều instance sau load balancer — bạn lưu thông tin \"người này vừa ghi\" ở đâu để mọi instance đều biết?",
    lesson: `Read replica nhận thay đổi từ primary qua replication, thường là bất đồng bộ để không làm chậm việc ghi. Vì vậy luôn có một khoảng trễ, bình thường vài mili giây nhưng có thể lên nhiều giây khi tải cao hoặc có transaction lớn. Mọi lần đọc từ replica đều có thể là dữ liệu hơi cũ.
Hầu hết dữ liệu chịu được điều đó: danh mục sản phẩm, báo cáo, bài viết. Thứ người dùng không chấp nhận là không thấy chính thay đổi vừa làm. Đây là yêu cầu read-your-writes: sau khi một người ghi, các lần đọc của chính họ trong một khoảng thời gian ngắn phải đi về primary. Có thể đánh dấu bằng cookie hoặc lưu thời điểm ghi cuối trong cache phân tán.
Trong code, tách hai DbContext (hoặc hai connection string) để mỗi luồng chọn nguồn có chủ đích. Sai lầm hay gặp là định tuyến tự động mọi SELECT sang replica, kể cả SELECT nằm giữa một nghiệp vụ đặt hàng cần dữ liệu chính xác.`,
  },

  // ───── Bảo mật ─────
  {
    id: "s-jwt-rotation",
    level: "senior",
    topic: "security",
    title: "Phải đổi khóa ký JWT mà không làm mọi người bị đăng xuất",
    scenario: "Hệ thống tự phát hành JWT ký bằng một khóa đối xứng nằm trong appsettings của cả 12 service. Kiểm toán yêu cầu xoay khóa định kỳ 90 ngày. Lần thử đổi khóa trước làm toàn bộ người dùng bị 401 cùng lúc.",
    code: "",
    question: "Thiết kế lại cách ký và xác thực token để xoay khóa không gây gián đoạn. Bạn thay đổi những gì ở bên phát hành và bên các API?",
    points: [
      { text: "Chuyển sang khóa bất đối xứng (RS256/ES256): chỉ bên phát hành giữ private key, các API chỉ cần public key", kw: ["bất đối xứng", "asymmetric", "rs256", "es256", "public key"] },
      { text: "Mỗi token mang kid trong header; công bố nhiều public key qua JWKS (discovery endpoint) để API chọn đúng khóa", kw: ["kid trong header", "jwks", "openid-configuration", "discovery", "key id"] },
      { text: "Xoay chồng lấn: công bố khóa mới trước, bắt đầu ký bằng khóa mới, giữ khóa cũ để xác thực tới khi token cũ hết hạn", kw: ["chồng lấn", "overlap", "giữ khóa cũ", "khóa mới trước", "hết hạn"] },
      { text: "API dùng Authority/metadata để JwtBearer tự tải và làm mới JWKS, không chép khóa vào cấu hình", kw: ["authority", "metadataaddress", "configurationmanager", "tự làm mới", "refresh"] },
      { text: "Private key nằm trong Key Vault/HSM, không trong appsettings hay repo", kw: ["key vault", "hsm", "kms", "secrets manager"] },
    ],
    followUp: "Private key bị nghi lộ — bạn thu hồi ngay thế nào, và chấp nhận ảnh hưởng gì với người dùng?",
    lesson: `Khóa đối xứng dùng chung cho 12 service có hai vấn đề: service nào cũng có thể tự ký token, và đổi khóa đòi hỏi mọi nơi đổi cùng một lúc, nên token cũ lập tức không còn hợp lệ.
Cách làm chuẩn là khóa bất đối xứng. Bên phát hành giữ private key, công bố các public key qua một JWKS endpoint, mỗi khóa có một kid. Mỗi token ghi kid trong header, nên API biết dùng public key nào để kiểm tra chữ ký. Trong ASP.NET Core, chỉ cần cấu hình Authority, JwtBearer sẽ tải metadata và JWKS, rồi làm mới định kỳ.
Xoay khóa khi đó diễn ra chồng lấn: công bố khóa mới vào JWKS trước, chờ các API kịp tải về, chuyển sang ký bằng khóa mới, và chỉ gỡ khóa cũ sau khi token cuối cùng ký bằng nó đã hết hạn. Sai lầm hay gặp là đổi khóa ký và gỡ khóa cũ trong cùng một bước.`,
  },
  {
    id: "s-dataprotection",
    level: "senior",
    topic: "security",
    title: "Scale lên 3 instance, người dùng bị đăng xuất liên tục",
    scenario: "App ASP.NET Core dùng cookie authentication và antiforgery. Chạy một instance thì ổn. Scale lên 3 instance sau load balancer thì người dùng bị đăng xuất ngẫu nhiên, form báo lỗi antiforgery, và mỗi lần deploy ai cũng phải đăng nhập lại.",
    code: "",
    question: "Nguyên nhân gốc là gì? Cấu hình lại thế nào cho đúng trên nhiều instance và qua các lần deploy?",
    points: [
      { text: "Cookie và antiforgery token được mã hóa bằng ASP.NET Core Data Protection; mặc định mỗi instance tự sinh key ring riêng", kw: ["data protection", "key ring", "dataprotection", "mã hóa cookie"] },
      { text: "Key ring lưu cục bộ (thư mục người dùng hoặc trong container) nên mất khi container bị tạo lại khi deploy", kw: ["cục bộ", "local", "container mới", "mất khi deploy", "ephemeral"] },
      { text: "Lưu key ring ở nơi dùng chung: PersistKeysToAzureBlobStorage, PersistKeysToDbContext, Redis hoặc file share", kw: ["persistkeysto", "blob", "redis", "dbcontext", "dùng chung"] },
      { text: "Bảo vệ key khi lưu (ProtectKeysWithAzureKeyVault hoặc certificate) và đặt SetApplicationName giống nhau", kw: ["protectkeyswith", "key vault", "certificate", "setapplicationname"] },
      { text: "Sticky session chỉ che triệu chứng, không giải quyết việc mất key sau deploy", kw: ["sticky session", "che triệu chứng", "affinity", "không giải quyết"] },
    ],
    followUp: "Key trong key ring mặc định hết hạn sau 90 ngày — cookie còn hạn được mã hóa bằng key cũ có bị vô hiệu không?",
    lesson: `Rất nhiều thứ trong ASP.NET Core dựa vào Data Protection: cookie đăng nhập, antiforgery token, TempData. Data Protection mã hóa bằng các key nằm trong một key ring. Nếu không cấu hình, mỗi instance tự tạo key ring và lưu cục bộ, trong container thường là thư mục sẽ mất khi container được tạo lại.
Hậu quả là cookie do instance A mã hóa không giải mã được ở instance B, nên load balancer chuyển request sang instance khác là người dùng bị đăng xuất. Mỗi lần deploy, key ring mới được sinh và mọi cookie cũ thành vô giá trị.
Cách sửa là lưu key ring ở nơi các instance cùng đọc được, như Blob Storage, database qua PersistKeysToDbContext, hoặc Redis, đồng thời mã hóa key khi lưu bằng Key Vault hoặc certificate và đặt cùng ApplicationName. Key được tự xoay định kỳ, key cũ vẫn được giữ để giải mã. Sai lầm hay gặp là bật sticky session cho "hết lỗi", rồi bị bất ngờ ở lần deploy tiếp theo.`,
  },

  // ───── Cloud ─────
  {
    id: "s-cold-start",
    level: "senior",
    topic: "cloud",
    title: "Function .NET lâu lâu mới gọi một lần mất 6 giây",
    scenario: "Webhook nhận thông báo thanh toán chạy trên serverless (Azure Functions gói Consumption / AWS Lambda). Bình thường xử lý 120 ms, nhưng sau một lúc không có request thì lần gọi đầu mất 5–6 giây, cổng thanh toán timeout và gửi lại.",
    code: "",
    question: "Phân tích chi phí cold start của một ứng dụng .NET và các cách giảm, kèm trade-off chi phí của từng cách.",
    points: [
      { text: "Cold start gồm cấp phát môi trường, khởi động runtime, JIT code, và phần khởi tạo của ứng dụng (DI, kết nối, tải cấu hình)", kw: ["cold start", "jit", "khởi tạo", "startup", "runtime"] },
      { text: "Giảm phần .NET: ReadyToRun hoặc Native AOT để bớt JIT, trimming, cắt bớt thư viện nặng", kw: ["readytorun", "native aot", "nativeaot", "trimming", "publishaot"] },
      { text: "Giảm phần ứng dụng: khởi tạo lười, không gọi mạng hay tải dữ liệu lớn lúc startup", kw: ["khởi tạo lười", "lazy", "không gọi mạng", "startup nhẹ"] },
      { text: "Giữ instance ấm: Premium/Flex plan với always-ready, hoặc provisioned concurrency trên Lambda, đổi lại trả tiền cả khi không có tải", kw: ["always ready", "always-ready", "provisioned concurrency", "premium", "pre-warmed"] },
      { text: "Webhook nên nhận nhanh rồi đẩy vào hàng đợi, xử lý idempotent vì đối tác sẽ gửi lại", kw: ["hàng đợi", "queue", "idempotent", "trả 200 nhanh", "gửi lại"] },
    ],
    followUp: "Native AOT có những giới hạn gì với code dùng reflection, EF Core hay thư viện serialize — bạn đánh giá có nên chuyển không thế nào?",
    lesson: `Cold start là thời gian để một instance mới sẵn sàng: nền tảng cấp môi trường, runtime .NET khởi động, JIT biên dịch code được gọi lần đầu, rồi đến code khởi tạo của chính bạn như dựng DI container, mở kết nối, tải cấu hình. Ở gói tính tiền theo lượt, instance bị thu hồi khi rảnh nên lần gọi đầu sau đó phải trả toàn bộ chi phí này.
Phía .NET có hai đòn bẩy lớn: ReadyToRun biên dịch sẵn phần lớn code để bớt JIT, còn Native AOT biên dịch toàn bộ thành mã máy, khởi động rất nhanh nhưng giới hạn reflection và không phải thư viện nào cũng hỗ trợ. Phía ứng dụng, hãy giữ startup thật nhẹ.
Nếu vẫn không đủ, có thể trả tiền để luôn có instance ấm: always-ready trên Azure Functions Premium/Flex, provisioned concurrency trên Lambda. Với webhook, thiết kế đúng quan trọng hơn: nhận nhanh, đẩy vào hàng đợi, xử lý idempotent, vì đối tác gần như chắc chắn sẽ gửi lại.`,
  },
  {
    id: "s-queue-scaling",
    level: "senior",
    topic: "cloud",
    title: "Sáng thứ Hai hàng đợi tồn 2 triệu message, autoscale không phản ứng",
    scenario: "Worker .NET đọc message từ Azure Service Bus / SQS để xuất hóa đơn. Autoscale đang cấu hình theo CPU > 70%. Sáng thứ Hai backlog tăng lên 2 triệu message, CPU worker chỉ 25% vì phần lớn thời gian chờ database, và hệ thống không scale.",
    code: "",
    question: "Vì sao autoscale theo CPU không phản ứng? Thiết kế lại cách scale và những gì cần chuẩn bị trước khi cho phép scale lên 30 worker.",
    points: [
      { text: "Worker chủ yếu chờ I/O nên CPU thấp; CPU không phản ánh lượng việc tồn đọng", kw: ["chờ i/o", "cpu thấp", "i/o bound", "không phản ánh"] },
      { text: "Scale theo độ dài hàng đợi hoặc tuổi của message cũ nhất (KEDA, scale rule theo queue length)", kw: ["queue length", "độ dài hàng đợi", "keda", "message age", "backlog"] },
      { text: "Trước khi scale: kiểm tra downstream (database) chịu được bao nhiêu kết nối/ghi đồng thời, đặt trần số worker và concurrency mỗi worker", kw: ["downstream", "connection pool", "giới hạn số worker", "max replicas", "maxconcurrentcalls", "concurrency"] },
      { text: "Xử lý idempotent và gia hạn lock/visibility timeout cho job dài để tránh message bị xử lý trùng", kw: ["idempotent", "visibility timeout", "lock renewal", "gia hạn lock", "xử lý trùng"] },
      { text: "Có dead-letter queue và cảnh báo theo tuổi message, không chỉ theo số lượng", kw: ["dead-letter", "dlq", "cảnh báo", "alert"] },
    ],
    followUp: "Một message lỗi định dạng làm worker crash, được trả lại hàng đợi rồi lại làm crash worker khác — bạn phát hiện và cách ly nó thế nào?",
    lesson: `Autoscale chỉ tốt khi thước đo phản ánh đúng lượng việc. Worker đọc hàng đợi rồi ghi database phần lớn thời gian đang chờ I/O, nên CPU có thể thấp ngay cả khi hàng đợi tồn hàng triệu message. Thước đo đúng là độ dài hàng đợi, hoặc tốt hơn là tuổi của message cũ nhất, vì nó cho biết khách đang phải chờ bao lâu. Trên Kubernetes, KEDA scale theo các chỉ số này; dịch vụ cloud cũng có scale rule theo queue.
Nhưng scale worker chỉ dời nút thắt sang chỗ khác. Ba mươi worker, mỗi worker xử lý song song mười message, là ba trăm kết nối ghi vào cùng một database. Hãy đặt trần số worker và concurrency mỗi worker dựa trên sức chịu của downstream.
Hệ thống hàng đợi đảm bảo at-least-once, nên xử lý phải idempotent; job dài cần gia hạn lock hoặc visibility timeout, nếu không message sẽ hiện lại và bị xử lý trùng. Sai lầm hay gặp là chỉ cảnh báo theo số lượng message.`,
  },
  {
    id: "s-geo-latency",
    level: "senior",
    topic: "cloud",
    title: "Khách ở châu Âu mất 3 giây để mở trang đơn hàng",
    scenario: "Hệ thống đặt tại region Singapore. Công ty mở thị trường châu Âu; khách ở Đức đo được trang đơn hàng mất gần 3 giây, trong khi ở Việt Nam chỉ 400 ms. Trang gọi 14 API nối tiếp nhau.",
    code: "",
    question: "Bạn phân tích và giảm độ trễ cho khách châu Âu thế nào? Những ràng buộc ngoài kỹ thuật nào cần làm rõ trước khi đặt dữ liệu sang region mới?",
    points: [
      { text: "Mỗi vòng request Đức–Singapore mất khoảng 150–200 ms; 14 lần gọi nối tiếp nhân độ trễ lên nhiều lần", kw: ["round trip", "độ trễ mạng", "nối tiếp", "rtt", "vòng request"] },
      { text: "Giảm số vòng trước: gộp API (BFF/aggregation), gọi song song, tránh API trò chuyện nhiều lần (chatty)", kw: ["chatty", "gộp api", "bff", "aggregation", "song song"] },
      { text: "Đưa nội dung tĩnh và dữ liệu cache được ra CDN/edge gần người dùng", kw: ["cdn", "edge", "front door", "cloudfront", "static"] },
      { text: "Triển khai thêm region hoặc read replica tại châu Âu, chấp nhận độ phức tạp về nhất quán dữ liệu và chi phí", kw: ["region châu âu", "read replica", "multi-region", "nhất quán", "geo-replication"] },
      { text: "Làm rõ GDPR và yêu cầu lưu trú dữ liệu trước khi sao chép dữ liệu cá nhân; đo bằng RUM theo vùng", kw: ["gdpr", "lưu trú dữ liệu", "data residency", "real user monitoring", "theo từng vùng"] },
    ],
    followUp: "Nếu đặt thêm region ở châu Âu, đơn hàng được ghi ở đâu khi khách châu Âu mua hàng của kho Việt Nam?",
    lesson: `Ánh sáng trong cáp quang cũng cần thời gian: một vòng request giữa Đức và Singapore thường mất khoảng 150–200 ms trước khi server kịp làm gì. Khi trang phải gọi 14 API nối tiếp, độ trễ mạng bị nhân lên, và không tối ưu code nào trên server bù lại được.
Vì vậy việc đầu tiên là giảm số vòng: gộp các lời gọi thành một API phục vụ đúng màn hình (backend for frontend), gọi song song những gì không phụ thuộc nhau, cache những gì cache được. Tiếp theo là đưa dữ liệu lại gần: CDN cho nội dung tĩnh và response cache được, rồi mới đến read replica hay cả một region mới ở châu Âu.
Mở region mới không chỉ là bài toán kỹ thuật. Dữ liệu cá nhân của khách EU chịu GDPR, có thể có yêu cầu lưu trú dữ liệu, và hệ thống đa region đặt ra câu hỏi khó về nơi ghi và nhất quán. Đo bằng RUM theo từng vùng để biết cải thiện thật sự đến từ đâu.`,
  },
];

export const LESSONS = {
  "s-outbox": `Dual-write là khi một thao tác nghiệp vụ phải ghi vào hai hệ thống không chung transaction, ở đây là database và Kafka. Dù viết theo thứ tự nào cũng có khe hở: commit DB xong rồi pod chết thì mất event, publish trước rồi DB rollback thì có event cho đơn hàng không tồn tại.
Transactional outbox đóng khe hở bằng cách chỉ ghi vào một nơi: event được lưu vào bảng outbox trong cùng transaction với đơn hàng. Một tiến trình riêng (polling relay, hoặc CDC như Debezium đọc transaction log) đẩy các dòng outbox lên broker và đánh dấu đã gửi. Nếu relay chết giữa chừng, nó gửi lại, nên phía nhận sẽ thấy trùng.
Vì vậy outbox luôn đi kèm consumer idempotent: lưu message id đã xử lý (inbox) hoặc thiết kế thao tác sao cho chạy lại không gây hại. Thư viện như MassTransit, NServiceBus, CAP có sẵn outbox. Sai lầm hay gặp là nghĩ outbox cho "exactly-once"; nó chỉ cho at-least-once, phần còn lại là việc của consumer.`,
  "s-saga": `Khi một nghiệp vụ trải qua nhiều service, mỗi service có database riêng, không còn transaction ACID bao trùm. Saga thay thế bằng một chuỗi transaction cục bộ, mỗi bước có một hành động bù trừ: thu tiền thì có hoàn tiền, giữ hàng thì có trả hàng.
Có hai cách điều phối. Choreography để mỗi service phản ứng với event của service trước, đơn giản khi ít bước nhưng khó theo dõi luồng tổng thể. Orchestration có một bộ điều phối giữ trạng thái và ra lệnh cho từng bước, dễ quan sát, dễ thêm timeout; MassTransit state machine hay Durable Functions là ví dụ.
Thứ tự các bước cũng là quyết định thiết kế: giữ hàng trước rồi mới thu tiền thì trường hợp hết hàng không cần hoàn tiền. Mỗi bước và mỗi bước bù trừ phải idempotent, vì có thể bị gọi lại. Người dùng sẽ thấy trạng thái trung gian như "đang xử lý"; giao diện cần được thiết kế cho điều đó. Sai lầm hay gặp là quên rằng chính bước bù trừ cũng có thể thất bại.`,
  "s-resilience": `Một phụ thuộc chậm nguy hiểm hơn một phụ thuộc chết hẳn. Khi đối tác trả lỗi ngay, request của bạn thất bại nhanh. Khi đối tác chậm 30 giây, mỗi request giữ thread, kết nối và bộ nhớ suốt 30 giây đó; chỉ vài phút sau toàn bộ tài nguyên bị chiếm và cả những chức năng không liên quan cũng chết theo.
Lớp phòng thủ đầu tiên là timeout chặt cho mỗi lần gọi. Tiếp theo là retry có giới hạn với exponential backoff và jitter, chỉ cho thao tác idempotent. Circuit breaker ngừng gọi một phụ thuộc đang hỏng để nó có thời gian hồi phục, và để request của bạn thất bại nhanh. Bulkhead giới hạn số lời gọi đồng thời tới một phụ thuộc để nó không chiếm hết tài nguyên chung.
Trong .NET, Microsoft.Extensions.Http.Resilience (dựa trên Polly 8) có AddStandardResilienceHandler gói sẵn các lớp này. Sai lầm hay gặp là retry ở nhiều tầng cùng lúc, biến một sự cố nhỏ thành retry storm.`,
  "s-hotpath": `Ở hot path xử lý hàng triệu dòng mỗi giây, chi phí lớn nhất thường không phải tính toán mà là cấp phát. string.Split tạo một mảng và một chuỗi mới cho mỗi phần, DateTime.Parse trên chuỗi tạm lại cấp phát thêm; GC phải dọn hàng triệu object mỗi giây.
Span<T> và ReadOnlySpan<char> cho phép cắt một vùng của chuỗi hay buffer có sẵn mà không sao chép. Các API như int.Parse, DateTime.TryParse, Utf8Parser đều nhận span, nên có thể parse thẳng từ buffer. ArrayPool cho mượn lại mảng thay vì cấp phát mới, còn System.IO.Pipelines quản lý buffer đọc từ stream hiệu quả và xử lý dòng bị cắt ngang giữa hai buffer.
Tất cả những kỹ thuật này làm code khó đọc hơn, nên phải có số liệu: BenchmarkDotNet với MemoryDiagnoser cho thấy thời gian và số byte cấp phát trước và sau. Sai lầm hay gặp là tối ưu theo cảm tính ở những đoạn code chỉ chạy vài lần mỗi giây.`,
  "s-pagination": `OFFSET n bắt database phải tìm và bỏ qua n dòng đầu theo thứ tự sắp xếp trước khi trả về trang cần lấy. Trang càng sâu, số dòng phải đọc rồi vứt đi càng nhiều; với bảng hàng trăm triệu dòng, trang thứ năm mươi nghìn gần như là quét bảng.
Keyset pagination (còn gọi là seek method) dùng giá trị của dòng cuối trang trước làm mốc: WHERE CreatedAt > @lastCreatedAt OR (CreatedAt = @lastCreatedAt AND Id > @lastId) ORDER BY CreatedAt, Id. Trong EF Core viết .Where(t => t.CreatedAt > c || (t.CreatedAt == c && t.Id > id)). Cú pháp gọn (a, b) > (x, y) có trên PostgreSQL, MySQL và SQLite, SQL Server không hỗ trợ. Với index phù hợp trên đúng các cột đó, database nhảy thẳng tới vị trí mốc, nên trang nào cũng nhanh như trang đầu. Cột Id làm tie-breaker để thứ tự ổn định khi nhiều dòng trùng thời điểm.
Đổi lại, keyset không cho nhảy tới trang bất kỳ và không có tổng số trang chính xác; COUNT(*) trên bảng lớn cũng đắt. Đây là quyết định sản phẩm: cuộn vô hạn hay nút "xem thêm" phù hợp hơn số trang. Sai lầm hay gặp là thêm index mà không khớp với thứ tự sắp xếp của query.`,
  "s-multitenant": `Rò rỉ dữ liệu giữa tenant thường không đến từ tấn công phức tạp mà từ một query quên điều kiện TenantId. Vì vậy phòng thủ phải nằm ở tầng mà lập trình viên không thể quên.
Trong EF Core, global query filter (HasQueryFilter) tự thêm điều kiện TenantId vào mọi query trên entity. TenantId phải lấy từ danh tính đã xác thực, ví dụ claim trong token, không bao giờ từ tham số do client gửi lên. Những lối thoát như IgnoreQueryFilters, raw SQL hay Dapper cần được rà soát riêng.
Tầng sâu hơn là Row-Level Security của SQL Server hoặc PostgreSQL: database tự lọc theo một giá trị phiên, nên kể cả code sai cũng không đọc được dữ liệu tenant khác. Mô hình mạnh nhất là mỗi tenant một database hoặc schema, đổi lại chi phí vận hành và migration cao hơn. Background job không có HttpContext cần cách truyền tenant tường minh. Cuối cùng, hãy có test tự động thử đọc chéo tenant.`,
  "s-grpc": `gRPC chạy trên HTTP/2 với payload protobuf nhị phân, nên gọn hơn và parse nhanh hơn JSON, có streaming hai chiều, và sinh client có kiểu từ file .proto. Hợp đồng chặt giúp các team ít phá vỡ nhau, miễn là tuân thủ quy tắc tiến hóa schema: không đổi số field, chỉ thêm field mới.
Nhưng gRPC có giá. Trình duyệt không gọi trực tiếp được mà cần gRPC-Web; debug khó hơn vì payload không đọc được bằng mắt; cache HTTP và nhiều công cụ quen thuộc không dùng được. Kết nối HTTP/2 tồn tại lâu cũng làm load balancing kiểu L4 phân phối không đều, cần cân bằng phía client hoặc proxy L7 hiểu gRPC.
Vì vậy quyết định nên dựa trên số liệu: serialization và kích thước payload có thật sự là nút thắt không? Thường gRPC đáng dùng cho giao tiếp nội bộ tần suất cao hoặc cần streaming, còn API công khai giữ REST. Sai lầm hay gặp là chuyển đồng loạt 40 service vì "nhanh hơn" mà chưa đo.`,
  "s-oauth": `OAuth2 có nhiều flow vì mỗi loại client có mức độ tin cậy khác nhau. Password grant bắt ứng dụng cầm mật khẩu người dùng, không hỗ trợ đăng nhập bằng nhà cung cấp danh tính hay MFA đúng nghĩa, và đã bị loại khỏi khuyến nghị hiện hành; implicit flow cũng vậy.
SPA và mobile là public client, không giữ được secret, nên dùng Authorization Code kèm PKCE: client tạo một mã bí mật dùng một lần, gửi bản băm khi xin code và bản gốc khi đổi code lấy token, nên code bị chặn giữa đường cũng vô dụng. Service gọi service không có người dùng thì dùng Client Credentials.
Phía API, JwtBearer phải kiểm tra issuer, audience, chữ ký, thời hạn và scope; thiếu kiểm tra audience là lỗi rất phổ biến, cho phép token của API này dùng cho API khác. Với SPA, mẫu BFF giữ token ở server và chỉ đưa cho trình duyệt một cookie HttpOnly. Sai lầm hay gặp là coi access token như danh tính người dùng.`,
  "s-sql-deadlock": `Deadlock xảy ra khi hai transaction giữ khóa mà transaction kia cần, và chờ nhau mãi. SQL Server phát hiện vòng chờ, chọn một bên làm nạn nhân và rollback nó với lỗi 1205. Nguyên nhân kinh điển là hai luồng code truy cập cùng các bảng theo thứ tự ngược nhau.
Cách sửa căn bản là thống nhất thứ tự truy cập tài nguyên trong mọi luồng. Kế đến là thu nhỏ khóa: transaction ngắn, không gọi HTTP khi đang giữ transaction, có index phù hợp để câu UPDATE khóa đúng dòng cần thay vì quét và khóa cả dải. Vì deadlock không thể loại bỏ hoàn toàn, code phải retry khi gặp 1205; EnableRetryOnFailure của EF Core làm điều này.
Để chẩn đoán, đọc deadlock graph từ phiên system_health của Extended Events. Bật Read Committed Snapshot Isolation giúp việc đọc không chặn việc ghi và giảm nhiều deadlock giữa đọc và ghi, đổi lại tăng tải tempdb và có thể đọc phiên bản cũ. Sai lầm hay gặp là tăng timeout để "chờ lâu hơn".`,
  "s-cloud-cost": `Hóa đơn cloud tăng nhanh hơn traffic gần như luôn có một vài nguyên nhân cụ thể, không phải tăng đều mọi nơi. Bước đầu là phân bổ chi phí: gắn tag theo service, môi trường, team, rồi dùng Cost Management hay Cost Explorer để tìm khoản tăng mạnh nhất.
Những thủ phạm hay gặp: tài nguyên bị bỏ quên như môi trường test, disk, snapshot, IP không dùng; log và metrics ingestion tăng vọt sau khi bật debug log; băng thông egress giữa region hay ra internet; và máy được cấp dư, autoscale chỉ scale lên mà không scale xuống.
Sau khi cắt lãng phí mới tối ưu giá: right-sizing theo số liệu dùng thực tế, reserved instance hoặc savings plan cho tải nền ổn định, spot cho worker chịu được bị thu hồi. Cuối cùng là phòng ngừa: budget alert và cảnh báo bất thường để phát hiện trong vài ngày thay vì cuối tháng. Sai lầm hay gặp là cắt giảm ngay vào dự phòng và độ sẵn sàng.`,
};
