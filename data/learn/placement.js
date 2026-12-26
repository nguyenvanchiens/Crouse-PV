// Kiểm tra đầu vào: 3 câu mỗi chặng, từ dễ tới khó. Chỉ dùng để chọn chỗ bắt đầu.
export default {
  placement: [
    {
      level: "fresher", topic: "csharp",
      q: "Đoạn code in ra gì?",
      code: `var a = new List<int> { 1, 2 };
var b = a;
b.Add(3);
Console.WriteLine(a.Count);`,
      options: [
        { t: "3", ok: true, why: "`List<int>` là class. `b = a` chép tham chiếu, hai biến cùng trỏ một danh sách." },
        { t: "2", why: "Phép gán không tạo danh sách mới. Muốn bản riêng thì viết `new List<int>(a)`." },
        { t: "Không biên dịch được", why: "Code hợp lệ. Biến khai báo bằng `var` vẫn có kiểu rõ ràng là `List<int>`." },
        { t: "Ném exception lúc chạy", why: "Thêm phần tử qua một tham chiếu khác không gây lỗi." },
      ],
    },
    {
      level: "fresher", topic: "linq",
      q: "`numbers` là `List<int>`. Dòng nào thực sự chạy hàm lọc?",
      code: `var q = numbers.Where(n => IsPrime(n)); // (1)
q = q.Where(n => n > 10);               // (2)
var first = q.First();                  // (3)`,
      options: [
        { t: "Chỉ dòng 3", ok: true, why: "`Where` chỉ ghi lại cách lọc. `First` mới bắt đầu duyệt, và dừng ngay khi có phần tử đầu tiên." },
        { t: "Dòng 1 và dòng 2", why: "LINQ to Objects thực thi trễ, hai dòng này chưa đụng tới phần tử nào." },
        { t: "Cả ba dòng", why: "Hai dòng đầu chỉ dựng chuỗi xử lý." },
        { t: "Dòng 1, rồi dòng 3 chạy lại", why: "Dòng 1 không chạy hàm lọc. Chạy lại chỉ xảy ra khi bạn duyệt `q` lần thứ hai." },
      ],
    },
    {
      level: "fresher", topic: "sql",
      q: "Cần liệt kê mọi khách hàng kèm số đơn, kể cả khách chưa mua lần nào (số đơn là 0). Câu nào đúng?",
      options: [
        { t: "`FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id`, đếm bằng `COUNT(o.id)`", ok: true, why: "Khách chưa mua vẫn có một dòng với `o.id` là NULL, và `COUNT(o.id)` bỏ qua NULL nên ra 0." },
        { t: "`FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id`, đếm bằng `COUNT(*)`", why: "`COUNT(*)` đếm cả dòng NULL, nên khách chưa mua ra 1." },
        { t: "`FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.id`, đếm bằng `COUNT(*)`", why: "`JOIN` loại luôn khách chưa có đơn." },
        { t: "`FROM customers c LEFT JOIN orders o ON … WHERE o.id IS NOT NULL GROUP BY c.id`, đếm bằng `COUNT(o.id)`", why: "Điều kiện ở `WHERE` bỏ đúng những dòng mà `LEFT JOIN` vừa giữ lại." },
      ],
    },
    {
      level: "junior", topic: "aspnet",
      q: "`CartCache` đăng ký Singleton và nhận `AppDbContext` (Scoped) qua constructor. Chuyện gì xảy ra trên Production?",
      options: [
        { t: "App chạy, nhiều request dùng chung một DbContext", ok: true, why: "Đây là captive dependency. Kiểm tra scope mặc định chỉ bật ở Development, nên Production không báo gì cho tới khi hai request đụng nhau." },
        { t: "App báo lỗi ngay khi khởi động, chưa nhận request", why: "Chỉ đúng ở Development, hoặc khi bạn tự bật `ValidateScopes` và `ValidateOnBuild`." },
        { t: "Mỗi request nhận một DbContext mới vì nó là Scoped", why: "Constructor của Singleton chỉ chạy một lần, nên nó giữ đúng một context." },
        { t: "DbContext tự đổi thành Singleton an toàn với nhiều thread", why: "Lifetime không làm thay đổi cách viết của class. DbContext không chịu được truy cập đồng thời." },
      ],
    },
    {
      level: "junior", topic: "efcore",
      q: "Trang danh sách 50 đơn chạy 51 câu SQL. Cách sửa nào đúng nguyên nhân?",
      code: `var orders = await db.Orders.Take(50).ToListAsync();
foreach (var o in orders)
    rows.Add(new Row(o.Id, o.Customer.Name)); // lazy loading`,
      options: [
        { t: "Dùng `Select` lấy `Id` và `Customer.Name` trước `ToListAsync`", ok: true, why: "EF dịch thành một câu có JOIN và chỉ lấy hai cột cần dùng." },
        { t: "Thêm `AsNoTracking()` vào câu lấy đơn để EF bớt việc theo dõi", why: "Nó giảm chi phí theo dõi thay đổi, không giảm số câu SQL." },
        { t: "Đánh index cho `Customers.Name`", why: "50 câu lấy khách tìm theo khóa chính, vốn đã có index. Vấn đề là số lượt đi về database." },
        { t: "Thay `foreach` bằng `Parallel.ForEach` để 50 câu chạy cùng lúc", why: "Vẫn 51 câu, và thêm lỗi vì DbContext không dùng được từ nhiều thread." },
      ],
    },
    {
      level: "junior", topic: "async",
      q: "Vì sao `var x = GetAsync().Result;` trong controller là vấn đề, dù chạy thử một mình vẫn ổn?",
      options: [
        { t: "Mỗi request giữ một thread chỉ để ngồi chờ", ok: true, why: "Pool chỉ thêm thread từ từ. Khi số request chờ vượt số thread, mọi request đều chậm dù CPU rảnh." },
        { t: "ASP.NET Core sẽ deadlock ngay từ request đầu", why: "ASP.NET Core không có SynchronizationContext nên không deadlock kiểu đó. Đó là chuyện của ASP.NET cũ và ứng dụng giao diện." },
        { t: "`.Result` chạy lại method thêm một lần nữa", why: "Task chỉ chạy một lần. `.Result` chỉ chờ rồi lấy kết quả." },
        { t: "Kết quả trả về có thể bị cắt mất một phần", why: "Dữ liệu vẫn đủ. Cái mất là thread trong lúc chờ." },
      ],
    },
    {
      level: "middle", topic: "concurrency",
      q: "Kho còn 1 sản phẩm, hai request mua cùng lúc. Cách nào chắc chắn không bán vượt khi service chạy 3 instance?",
      options: [
        { t: "`UPDATE stock SET qty = qty - 1 WHERE sku = @s AND qty >= 1`, rồi kiểm tra số dòng bị đổi", ok: true, why: "Kiểm tra và trừ nằm trong một câu lệnh, database khóa dòng đó. Request thứ hai đổi 0 dòng và biết là hết hàng." },
        { t: "Đọc `qty`, kiểm tra trong C#, rồi trong cùng transaction Read Committed ghi `qty - 1`", why: "Hai transaction cùng đọc thấy 1 trước khi ai ghi. Read Committed không chặn được việc này." },
        { t: "Bọc đoạn đọc và ghi bằng `SemaphoreSlim` tĩnh", why: "Khóa chỉ có tác dụng trong một process, còn hai instance kia không biết gì." },
        { t: "Kiểm tra `qty` trong Redis cache trước khi ghi", why: "Cache có thể cũ, và giữa lúc kiểm tra với lúc ghi vẫn còn khoảng hở." },
      ],
    },
    {
      level: "middle", topic: "api",
      q: "Client gọi `POST /payments`, bị timeout, rồi gửi lại. Server cần gì để không trừ tiền hai lần?",
      options: [
        { t: "Lưu Idempotency-Key có ràng buộc unique, cùng transaction với payment", ok: true, why: "Lần gửi lại đụng ràng buộc unique, và server trả lại kết quả của lần đầu." },
        { t: "Server so sánh số tiền và thời gian, trùng trong 5 giây thì bỏ qua", why: "Hai lần mua thật giống nhau sẽ bị nuốt mất, còn lần gửi lại sau 6 giây thì lọt." },
        { t: "Đổi `POST` thành `PUT`, vì theo chuẩn HTTP thì `PUT` là idempotent", why: "Tên method không tự làm code idempotent. Code bên trong vẫn phải nhận ra yêu cầu đã xử lý." },
        { t: "Tăng timeout của client để không phải gửi lại", why: "Kết nối vẫn có thể đứt sau khi server đã xử lý xong. Giảm xác suất không phải là hết lỗi." },
      ],
    },
    {
      level: "middle", topic: "performance",
      q: "Latency tăng từ 40 ms lên 4 giây khi tải cao. CPU 20%, database nhanh, `dotnet.thread_pool.queue.length` tăng liên tục. Nghi ngờ gì trước?",
      options: [
        { t: "Có code chặn thread trong đường xử lý request", ok: true, why: "Hàng đợi dài mà CPU rảnh nghĩa là thread đang ngồi chờ. Lấy `dotnet-stack` để thấy chúng chờ ở đâu." },
        { t: "Thiếu CPU, cần thêm instance để chia tải", why: "CPU mới 20%. Thêm instance làm nhẹ triệu chứng nhưng nguyên nhân còn nguyên." },
        { t: "GC dừng quá lâu nên request phải chờ", why: "Có thể kiểm tra bằng `dotnet.gc.pause.time`, nhưng GC nặng thường kéo CPU lên và không làm hàng đợi tăng đều như vậy." },
        { t: "Thiếu index nên câu truy vấn chậm dần", why: "Đề đã cho biết database trả lời nhanh." },
      ],
    },
    {
      level: "senior", topic: "distributed",
      q: "Service lưu đơn vào database rồi publish `OrderPlaced` lên broker. Thỉnh thoảng có đơn mà không có event. Cách sửa nào đóng được lỗ hổng?",
      options: [
        { t: "Ghi event vào outbox cùng transaction với đơn, gửi sau", ok: true, why: "Đơn và event cùng được lưu hoặc cùng không. Event có thể gửi trùng nên consumer vẫn phải idempotent." },
        { t: "Publish trước, lưu database sau, lỗi thì publish event hủy", why: "Đổi chiều lỗi: có event mà không có đơn khi lưu database thất bại." },
        { t: "Bọc `Publish` bằng retry với backoff tới khi thành công", why: "Process chết giữa hai bước thì không còn ai để retry." },
        { t: "Gọi `Publish` bên trong transaction của database", why: "Broker không nằm trong transaction đó. Publish xong rồi commit lỗi thì event đã đi mất." },
      ],
    },
    {
      level: "senior", topic: "efcore",
      q: "Cần thêm cột bắt buộc vào bảng 80 triệu dòng mà không dừng hệ thống, trong khi bản cũ và bản mới của app chạy song song lúc rollout. Thứ tự nào đúng?",
      options: [
        { t: "Thêm cột nullable, deploy code ghi cột, backfill theo lô, đặt NOT NULL", ok: true, why: "Ở mọi thời điểm, cả bản cũ lẫn bản mới đều chạy được với schema hiện có." },
        { t: "Deploy code dùng cột mới, chạy migration thêm cột NOT NULL ngay sau đó", why: "Trong khoảng giữa, code mới ghi vào cột chưa tồn tại và lỗi." },
        { t: "Thêm cột NOT NULL không có giá trị mặc định, rồi deploy code mới", why: "Bảng đã có dữ liệu nên lệnh bị từ chối. Nếu qua được thì bản cũ cũng không insert được." },
        { t: "Backfill cả bảng bằng một câu UPDATE, rồi deploy code mới", why: "Một câu UPDATE 80 triệu dòng giữ khóa rất lâu và làm phình transaction log." },
      ],
    },
    {
      level: "senior", topic: "security",
      q: "`GET /invoices/{id}` có `[Authorize]`. Khách A đổi id trên URL và xem được hóa đơn của khách B. Sửa ở đâu?",
      options: [
        { t: "Lọc theo chủ sở hữu ngay trong câu truy vấn", ok: true, why: "`[Authorize]` chỉ biết ai đang gọi, không biết hóa đơn này của ai. Lọc trong truy vấn thì không quên được ở từng chỗ." },
        { t: "Đổi id từ số tăng dần sang GUID", why: "Khó đoán hơn nhưng id vẫn lộ qua email, log, link chia sẻ. Đó không phải kiểm tra quyền." },
        { t: "Rút ngắn thời hạn của access token xuống 5 phút", why: "Token của A vẫn hợp lệ, và A vẫn xem được hóa đơn của B trong thời hạn đó." },
        { t: "Ẩn hóa đơn của người khác ở giao diện", why: "Người tấn công gọi API trực tiếp, không đi qua giao diện." },
      ],
    },
    {
      level: "lead", topic: "observability",
      q: "SLO 99,9% trong 30 ngày. Tháng này service đã lỗi trọn vẹn 30 phút. Team muốn đẩy một thay đổi rủi ro cao vào tuần cuối. Đọc con số thế nào?",
      options: [
        { t: "Ngân sách còn khoảng 13 phút, nên hoãn hoặc chia nhỏ thay đổi", ok: true, why: "30 ngày × 24 × 60 = 43.200 phút, 0,1% là 43,2 phút. Một sự cố ngắn nữa là vượt." },
        { t: "Ngân sách lỗi khoảng 7 giờ, còn nhiều, cứ đẩy", why: "Đó là ngân sách của SLO 99%, không phải 99,9%." },
        { t: "30 phút là đã vượt SLO, phải dừng mọi thay đổi", why: "Ngân sách là 43,2 phút, chưa vượt. Dừng tất cả cũng chặn luôn bản sửa lỗi." },
        { t: "SLO chỉ để báo cáo, quyết định dựa vào hạn của khách", why: "Ngân sách lỗi sinh ra để trả lời đúng câu hỏi này: còn được phép rủi ro bao nhiêu." },
      ],
    },
    {
      level: "lead", topic: "architecture",
      q: "Monolith .NET, 8 developer, release chậm vì test tay 2 ngày và các module gọi chéo bảng của nhau. Bước đầu tiên nào hợp lý nhất?",
      options: [
        { t: "Dựng ranh giới module trong monolith và tự động hóa phần test tay", ok: true, why: "Đúng hai nguyên nhân đang làm chậm. Ranh giới rõ rồi thì sau này tách service, nếu cần, cũng rẻ hơn nhiều." },
        { t: "Tách thành 6 microservice theo nhóm chức năng để release độc lập", why: "Dữ liệu đang dính nhau, nên tách ra sẽ thành hệ phân tán gọi chéo, thêm lỗi mạng và chi phí vận hành cho 8 người." },
        { t: "Viết lại từ đầu bằng kiến trúc mới, chạy song song với hệ cũ", why: "Mất nhiều tháng không giao được gì, trong khi quy trình test tay vẫn còn nguyên." },
        { t: "Thêm message broker giữa các module", why: "Broker không gỡ được việc dùng chung bảng, mà thêm một thứ phải vận hành." },
      ],
    },
    {
      level: "lead", topic: "leadership",
      q: "Lỗi 5xx tăng vọt 4 phút sau khi deploy. Bản này không có migration. Người trực muốn đọc log để tìm nguyên nhân trước. Bạn làm gì?",
      options: [
        { t: "Rollback ngay, thấy lỗi giảm rồi mới tìm nguyên nhân", ok: true, why: "Thời điểm trùng khớp và rollback an toàn vì không đổi schema. Giảm thiệt hại trước, log vẫn còn đó để đọc sau." },
        { t: "Đọc log tới khi chắc chắn nguyên nhân rồi sửa tiến", why: "Mỗi phút chờ là thêm khách bị lỗi. Chỉ sửa tiến khi rollback không làm được hoặc nguy hiểm hơn." },
        { t: "Tăng gấp đôi số instance", why: "Lỗi do code mới thì thêm instance chỉ thêm nơi trả lỗi." },
        { t: "Chờ 15 phút xem lỗi có tự hết", why: "Không có cơ sở nào để nghĩ lỗi tự hết, và ngân sách lỗi đang mất dần." },
      ],
    },
  ],
};
