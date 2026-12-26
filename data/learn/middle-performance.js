const cs = String.raw;

export default {
  level: "middle",
  topic: "performance",
  goal: "Nhận một service .NET đang chậm hoặc ngốn RAM, dùng counter, stack và dump để chỉ đúng nguyên nhân, sửa code, rồi đưa ra số đo cho thấy lỗi đã hết.",
  before: [
    "Biết vì sao `.Result` và `.Wait()` chặn thread (module Async của chặng Junior, bài sync-over-async).",
    "Dùng được `SemaphoreSlim`, `CancellationToken` và `Task.WhenAll` (module Async của chặng Fresher và Junior).",
    "Biết khi nào phải `Dispose` một object (module C# & CLR của chặng Fresher, bài cuối).",
  ],
  primer: {
    title: "Nền cần có: đọc số đo trước khi đoán",
    sections: [
      {
        h: "Trung bình che mất người dùng khổ nhất",
        p: [
          "**p99 = 2 giây** nghĩa là cứ 100 request thì có 1 request chậm hơn 2 giây. **p50** là mức của request ở giữa. Trung bình trộn cả hai nên thường trông ổn trong khi một nhóm người dùng đang phải chờ rất lâu.",
          "Một trang gọi 20 API thì khả năng dính ít nhất một request chậm hơn p99 là 1 − 0,99²⁰, khoảng 18%. Vì vậy p99 không phải chuyện của riêng 1% người dùng.",
        ],
      },
      {
        h: "Chậm vì tính hay chậm vì chờ",
        p: ["Đây là câu hỏi đầu tiên cho mọi sự cố chậm, và CPU trả lời giúp bạn."],
        table: {
          head: ["CPU", "Service đang làm gì", "Nhìn vào đâu"],
          rows: [
            ["Cao", "Đang tính: regex xấu, serialize dữ liệu lớn, vòng lặp O(n²), GC chạy liên tục", "`dotnet-trace` để biết hàm nào ăn CPU"],
            ["Thấp", "Đang chờ: thread, lock, connection, dịch vụ khác", "Stack của các thread và trace của từng lời gọi ra ngoài"],
          ],
        },
      },
      {
        h: "Thread pool",
        p: [
          "ASP.NET Core chạy code của bạn trên các thread mượn từ thread pool. Số thread ban đầu thường bằng số core. Khi mọi thread đều bận hoặc bị chặn, việc mới nằm trong hàng đợi, còn pool thêm thread mới khá chậm, chừng một hai cái mỗi giây.",
          "`await` trả thread về pool trong lúc chờ I/O. `lock`, `.Result`, `Thread.Sleep` thì giữ thread đứng yên.",
        ],
      },
      {
        h: "Object sống bao lâu là do ai giữ nó",
        p: ["GC bắt đầu từ các **root** (field static, biến trên stack, handle) rồi đi theo tham chiếu. Object nào đi tới được thì sống. “Rò rỉ bộ nhớ” trong .NET gần như luôn có nghĩa: có một đường từ root tới object mà bạn quên cắt."],
      },
      {
        h: "Bốn công cụ đủ dùng",
        table: {
          head: ["Lệnh", "Trả lời câu hỏi"],
          rows: [
            ["`dotnet-counters monitor -p <pid>`", "Ngay lúc này pool, GC, lock ra sao"],
            ["`dotnet-stack report -p <pid>`", "Mỗi thread đang đứng ở dòng nào"],
            ["`dotnet-gcdump collect -p <pid>`", "Loại object nào chiếm heap, mỗi loại bao nhiêu"],
            ["`dotnet-dump collect -p <pid>`", "Chụp toàn bộ bộ nhớ, để hỏi “ai đang giữ object này”"],
          ],
        },
        after: ["Cài bằng `dotnet tool install -g <tên>`. Dump chứa cả dữ liệu khách hàng đang nằm trong RAM, nên cất giữ nó cẩn thận như một bản sao database."],
      },
    ],
    more: { t: "Danh sách công cụ chẩn đoán .NET của Microsoft", u: "https://learn.microsoft.com/dotnet/core/diagnostics/tools-overview" },
  },

  lessons: {
    "m-p99": {
      can: "Đi từ “p99 tăng, CPU thấp” tới đúng nguyên nhân bằng tối đa vài bằng chứng, và phân biệt được cách chữa tạm với cách sửa gốc.",
      master: ["M1"],
      minutes: 45,
      sections: [
        {
          h: "CPU thấp nghĩa là đang chờ",
          p: [
            "p99 tăng 25 lần mà CPU chỉ 30% thì service không thiếu sức tính. Request đang đứng chờ một thứ gì đó. Câu hỏi đúng là: chờ cái gì?",
            "Đừng thử sửa từng thứ một. Viết ra các giả thuyết, rồi với mỗi giả thuyết hỏi: số đo nào **xác nhận** nó, số đo nào **loại** nó?",
          ],
          table: {
            head: ["Giả thuyết", "Xác nhận bằng", "Loại khi"],
            rows: [
              ["Thread pool cạn", "`dotnet.thread_pool.queue.length` tăng, `dotnet.thread_pool.thread.count` leo dần, stack đứng hàng loạt ở `Task.Wait` hoặc `Monitor.Enter`", "Hàng đợi luôn gần 0"],
              ["Cạn connection pool", "Lỗi “obtaining a connection from the pool”, số connection đang dùng chạm trần", "Số connection đang dùng thấp hơn trần nhiều"],
              ["Lock contention", "Nhiều thread đứng ở cùng một `Monitor.Enter`", "Stack không có ai chờ lock"],
              ["Dịch vụ khác chậm", "Trace: một span chiếm gần hết thời gian", "Các span con đều ngắn mà request vẫn dài"],
              ["GC dừng lâu", "`dotnet.gc.pause.time` tăng nhanh", "Tổng thời gian dừng nhỏ hơn nhiều so với độ trễ tăng thêm"],
            ],
          },
          after: ["Đây là tên metric từ .NET 9 (meter `System.Runtime`). .NET 8 trở về trước dùng event counter với tên khác, ví dụ `threadpool-queue-length`."],
        },
        {
          h: "Thread pool cạn diễn ra thế nào",
          p: [
            "Một action gọi `.Result` giữ thread đứng yên trong suốt thời gian chờ HTTP. Tải tăng, mọi thread trong pool đều đứng yên. Request mới vào hàng đợi. Pool thêm thread rất chậm, nên hàng đợi dài ra nhanh hơn số thread.",
            "Từ .NET 6, pool thêm thread nhanh hơn khi thấy thread bị chặn trong `Task.Wait` hoặc `.Result`. `lock` và các lời gọi I/O đồng bộ thì không được hưởng việc đó.",
            "Dấu hiệu rất đặc trưng: **mọi** endpoint cùng chậm, kể cả `/health` không làm gì, vì tất cả dùng chung một pool.",
          ],
        },
        {
          h: "Số lần ít không có nghĩa là vô hại",
          p: [
            "`dotnet.monitor.lock_contentions` đếm **số lần** phải chờ lock, không đếm **bao lâu**. Mười thread chờ một lock trong 3 giây chỉ cộng thêm khoảng 10 vào counter, nhưng đủ làm cả service đứng hình.",
            "Vì vậy counter dùng để khoanh vùng, stack của thread mới cho biết thủ phạm.",
          ],
        },
        {
          h: "Chụp bằng chứng trước, rồi mới restart",
          p: [
            "Restart làm sự cố biến mất cùng với mọi bằng chứng. Nếu còn nhiều pod, rút một pod đang kẹt ra khỏi load balancer, chụp counters, stack và dump trên pod đó, rồi restart các pod còn lại.",
            "Bài có hai việc tách biệt: giảm đau ngay cho người dùng, và sửa gốc. Tăng `SetMinThreads` thuộc loại đầu. Nó mua thời gian, đổi lại nhiều thread đứng chờ hơn và tốn RAM hơn.",
          ],
        },
      ],
      fix: {
        title: "Sửa gốc: không giữ thread trong lúc chờ",
        code: cs`// Trước: mỗi request giữ một thread suốt thời gian chờ đối tác
public IActionResult Get(int id)
{
    var quote = _client.GetQuoteAsync(id).Result;
    return Ok(quote);
}

// Sau: thread về pool ngay khi bắt đầu chờ, và có giới hạn thời gian
public async Task<IActionResult> Get(int id, CancellationToken ct)
{
    using var limit = CancellationTokenSource.CreateLinkedTokenSource(ct);
    limit.CancelAfter(TimeSpan.FromSeconds(2));
    var quote = await _client.GetQuoteAsync(id, limit.Token);
    return Ok(quote);
}`,
        why: [
          "`await` phải đi suốt từ controller tới tận lời gọi I/O. Còn một `.Result` ở giữa là còn nguyên lỗi.",
          "Timeout giữ cho một đối tác chậm không kéo mọi request của bạn chậm theo.",
        ],
      },
      mistakes: [
        { wrong: "Thấy pool cạn liền đặt `ThreadPool.SetMinThreads(1000, 1000)` rồi đóng sự cố.", right: "Coi đó là băng cá nhân có hạn dùng. Mở ngay việc tìm và gỡ chỗ chặn thread, xong thì bỏ cấu hình này đi." },
        { wrong: "Thấy deploy lúc 9:52 và sự cố lúc 10:00 thì kết luận do deploy.", right: "Trùng giờ chỉ là manh mối. Phải chỉ ra được cơ chế: thay đổi nào khiến request đứng chờ ở đâu." },
        { wrong: "Đo bằng độ trễ trung bình nên báo “service bình thường”.", right: "Theo dõi p50, p95 và p99 cùng lúc. p50 đứng yên mà p99 tăng nghĩa là chỉ một phần request bị kẹt." },
      ],
      followUp: "Ngay lập tức: rút một pod ra chụp dump, thêm instance để chia tải, hạ timeout của lời gọi đang chặn, và nếu cần thì tăng `SetMinThreads` có thời hạn để pool không phải chờ thêm thread. Triệt để: lấy dump tìm chỗ `.Result`, `.Wait()`, `lock` bao quanh I/O hoặc API đồng bộ, đổi sang `async` từ đầu tới cuối, thêm timeout cho mọi lời gọi ra ngoài. Xong thì chạy lại đúng mức tải cũ, xác nhận `dotnet.thread_pool.queue.length` gần 0, bỏ `SetMinThreads`, và đặt cảnh báo trên hàng đợi này để lần sau biết trước người dùng.",
      practice: [
        {
          type: "steps",
          title: "Mỗi phút đứng hình một lần",
          minutes: 25,
          brief: [
            "API đặt vé xe chạy trên máy 8 core, tải đều 200 request mỗi giây. Từ 10:00 sáng nay, p99 tăng từ 90 ms lên 2,4 giây. p50 vẫn 48 ms, CPU trung bình 25%, RAM bình thường.",
            "Có 8 bằng chứng, bạn chỉ được mở 4. Trước khi mở, hãy viết ra giấy hai giả thuyết và chọn bằng chứng phân biệt được chúng.",
          ],
          budget: 4,
          evidence: [
            {
              id: "counters", key: true, title: "dotnet-counters quanh một lần kẹt",
              body: `Thời điểm                          10:41:58  10:41:59  10:42:00  10:42:01  10:42:02  10:42:03
CPU                                     24%       25%        3%        2%        2%       71%
dotnet.thread_pool.thread.count           8         8        10        12        14        14
dotnet.thread_pool.queue.length           0         0       190       388       586         0
dotnet.monitor.lock_contentions (+)       0         0         9         2         2         0

Hình này lặp lại y hệt mỗi 60 giây, mỗi lần kéo dài 3 giây.`,
            },
            {
              id: "stacks", key: true, title: "dotnet-stack report lúc 10:42:01",
              body: `12 thread của thread pool:

1 thread:
  System.Net.Sockets.Socket.Receive(...)
  System.Net.Http.HttpClient.Send(HttpRequestMessage)
  Tickets.TokenProvider.GetToken()
  Tickets.PartnerClient.CreateRequest()

11 thread:
  System.Threading.Monitor.Enter(Object)
  Tickets.TokenProvider.GetToken()
  Tickets.PartnerClient.CreateRequest()`,
            },
            {
              id: "endpoints", title: "Độ trễ theo endpoint, 10:00–11:00",
              body: `GET  /trips/search     p50  41 ms   p99 2,4 s
POST /bookings         p50  63 ms   p99 2,4 s
GET  /health           p50   1 ms   p99 2,4 s   (không gọi database, không gọi đối tác)`,
            },
            {
              id: "outbound", key: true, title: "Trace các lời gọi ra ngoài, 10:00–11:00",
              body: `Đích                          Số lần      p50       p99      p50 hôm qua
SQL Server                   900.000     6 ms     22 ms      6 ms
API ghế của đối tác          430.000    35 ms     80 ms     34 ms
Dịch vụ cấp token                 60     3,0 s     3,1 s     40 ms

Ghi chú của đội cấp token: 10:00 chuyển sang vùng dữ liệu mới. Token có hạn 60 giây.`,
            },
            {
              id: "slowlog", title: "Log câu SQL chậm hơn 1 giây",
              body: `10:17:32  1,9 s  SELECT ... FROM Bookings GROUP BY RouteId   (job báo cáo giờ)

Chỉ có một dòng này trong cả buổi sáng.`,
            },
            {
              id: "sqlpool", title: "Connection pool tới SQL Server",
              body: `Max Pool Size              100
Đang dùng, cao nhất         21
Lần chờ lấy connection       0`,
            },
            {
              id: "gc", title: "Bộ nhớ và GC",
              body: `Heap                                     310 MB, đi ngang từ 6:00
dotnet.gc.collections (gen2)             3 lần mỗi giờ
dotnet.gc.pause.time                     tăng 40 ms mỗi phút`,
            },
            {
              id: "deploy", title: "Lịch sử phát hành",
              body: `09:52  API đặt vé v3.18: đổi chữ trên banner Tết, thêm trường "channel" vào log
Hôm qua: không có`,
            },
          ],
          steps: [
            {
              kind: "one",
              q: "Trong 3 giây bị kẹt, phần lớn request đang chờ thứ gì?",
              options: [
                { t: "Một thread của pool, vì các thread đang đứng yên", ok: true, why: "Hàng đợi leo tới 586 trong khi CPU rơi xuống 2%. Có thread mà không thread nào làm việc. `/health` cũng chậm vì dùng chung pool đó." },
                { t: "Một connection SQL, vì pool đã hết chỗ trống", why: "Pool mới dùng cao nhất 21 trên 100 và chưa ai phải chờ. Hơn nữa `/health` không đụng tới database mà vẫn chậm." },
                { t: "GC chạy xong, vì mỗi phút có một lần dừng dài", why: "Tổng thời gian GC dừng chỉ 40 ms mỗi phút, quá nhỏ để tạo ra 3 giây." },
                { t: "CPU rảnh, vì 200 request mỗi giây là quá tải", why: "CPU rơi xuống 2% đúng lúc kẹt. Quá tải thì CPU phải cao." },
              ],
            },
            {
              kind: "one",
              q: "Điều gì khởi đầu chuỗi sự cố này?",
              options: [
                { t: "Xin token mất 3 giây, chạy đồng bộ bên trong một `lock`", ok: true, why: "Token hết hạn mỗi 60 giây. Một thread vào `lock` rồi đứng chờ HTTP 3 giây, các thread khác xếp hàng ngoài `lock`. Hôm qua lời gọi này mất 40 ms nên không ai để ý." },
                { t: "Bản v3.18 lúc 9:52 làm mỗi request nặng hơn trước", why: "Nặng hơn thì p50 và CPU phải tăng. Cả hai đứng yên, còn sự cố bắt đầu lúc 10:00 chứ không phải 9:52." },
                { t: "Pool chỉ có 8 thread ban đầu, quá ít cho mức tải này", why: "Hôm qua vẫn 8 thread và cùng mức tải, p99 là 90 ms. Số thread chỉ quyết định hàng đợi dài nhanh cỡ nào." },
                { t: "API ghế của đối tác chậm nên giữ request lại lâu hơn", why: "API này vẫn 35 ms như hôm qua, p99 là 80 ms. Nó không tạo ra được khoảng chờ hàng giây." },
              ],
            },
            {
              kind: "number",
              q: "Bao nhiêu phần trăm request trong mỗi phút rơi vào khoảng bị kẹt?",
              unit: "%",
              answer: 5,
              tolerance: 0.3,
              why: "Mỗi phút có 200 × 60 = 12.000 request. Trong 3 giây kẹt có 200 × 3 = 600 request tới. 600 / 12.000 = 5%. Những request này chờ từ 0 tới 3 giây tùy lúc tới, nên 1% chậm nhất của cả phút chờ trên 2,4 giây. Con số đó khớp với p99 đo được, và là cách kiểm tra rằng giải thích của bạn đủ để tạo ra triệu chứng.",
              traps: [
                { value: 1, tolerance: 0.2, why: "p99 cho biết mức của 1% chậm nhất, không cho biết bao nhiêu request bị ảnh hưởng. Hãy tính từ thời gian kẹt và chu kỳ lặp lại." },
                { value: 600, tolerance: 1, why: "600 là số request tới trong 3 giây. Chia cho tổng số request của cả phút để ra phần trăm." },
                { value: 3, tolerance: 0.2, why: "3 là số giây bị kẹt. Phần trăm là 3 giây trên chu kỳ 60 giây." },
              ],
            },
            {
              kind: "one",
              q: "Vì sao p50 vẫn là 48 ms trong khi người dùng phàn nàn?",
              options: [
                { t: "Hơn nửa số request rơi vào lúc service không kẹt", ok: true, why: "p50 là request ở giữa. Phải có quá nửa số request bị chậm thì p50 mới nhúc nhích." },
                { t: "p50 chỉ đo phần xử lý, không tính thời gian đứng chờ", why: "Cả p50 và p99 đều lấy từ cùng một phép đo từ đầu tới cuối request. Chúng chỉ khác vị trí trong danh sách đã sắp xếp." },
                { t: "Thread pool ưu tiên chạy trước các request nhẹ", why: "Pool không biết request nào nặng nhẹ. Hàng đợi chung chạy theo thứ tự vào." },
                { t: "Biểu đồ p50 lấy trung bình nhiều phút nên che mất đỉnh", why: "Kể cả tính riêng từng phút, p50 vẫn không đổi, vì trong mỗi phút phần bị kẹt là thiểu số." },
              ],
            },
            {
              kind: "one",
              q: "Chọn cách sửa gốc cho `TokenProvider`.",
              options: [
                { t: "Xin token mới bằng `await` trước khi token cũ hết hạn, trong lúc đó vẫn dùng token cũ", ok: true, why: "Không request nào phải đứng chờ token, và chỉ có một lời gọi làm mới. Dịch vụ token có chậm 3 giây thì người dùng cũng không thấy." },
                { t: "Đặt `SetMinThreads(1000, 1000)` để luôn dư thread cho request mới tới", why: "Các thread đó vẫn đứng xếp hàng ngoài `lock`. Request cần token vẫn chờ đủ 3 giây, chỉ `/health` là khá hơn." },
                { t: "Đổi `lock` sang `SemaphoreSlim.Wait()` vì nó nhẹ hơn khi tranh chấp", why: "`Wait()` cũng chặn thread như `lock`. Phải là `await WaitAsync()`, và người dùng vẫn chờ 3 giây nếu chỉ làm mới lúc đã hết hạn." },
                { t: "Bỏ `lock`, request nào thấy token hết hạn thì tự xin token mới", why: "600 request sẽ cùng gọi dịch vụ token vốn đang chậm. Bạn đổi sự cố của mình lấy sự cố của họ." },
              ],
            },
            {
              kind: "order",
              q: "Xếp các việc cần làm theo thứ tự.",
              items: [
                { t: "Lưu counters, stack và một dump từ pod đang kẹt", why: "Bằng chứng mất ngay khi restart hoặc đổi cấu hình, nên việc này phải đứng đầu." },
                { t: "Giảm ảnh hưởng ngay bằng một thay đổi cấu hình, chưa đụng code", why: "Người dùng đang bị ảnh hưởng nên không chờ bản sửa code được. Nhưng phải có bằng chứng mới biết đổi cấu hình nào." },
                { t: "Viết bản sửa kèm một bài đo tái hiện được cú kẹt", why: "Bài đo phải đỏ với code cũ và xanh với code mới, nếu không bạn chưa biết mình sửa đúng chỗ." },
                { t: "Đưa bản sửa lên một pod, so p99 với các pod còn lại", why: "So trên cùng tải thật, cùng thời điểm, trước khi đưa cho mọi pod. Việc này cần có bản sửa." },
                { t: "Đưa lên mọi pod, gỡ cấu hình tạm và đặt cảnh báo hàng đợi", why: "Cấu hình tạm chỉ gỡ được khi bản sửa đã chạy khắp nơi, nên việc này nằm cuối." },
              ],
              why: "Giữ bằng chứng, giảm đau, sửa gốc có kiểm chứng, đưa ra dần, rồi dọn dẹp. Đảo hai bước đầu là mất bằng chứng; bỏ bước cuối là cấu hình tạm ở lại mãi mãi.",
            },
          ],
          debrief: "Sự cố này trông như “thread pool cạn”, và nó đúng là vậy, nhưng đó mới là triệu chứng. Nguyên nhân nằm một tầng sâu hơn: I/O đồng bộ trong `lock`. Dấu hiệu để đào tiếp là chu kỳ đều 60 giây: cứ thấy sự cố lặp đúng nhịp thì tìm thứ gì có hạn dùng hoặc chạy theo lịch, như token, cache, timer.",
        },
      ],
      recall: [
        {
          q: "`dotnet.thread_pool.queue.length` bằng 0 suốt sự cố, CPU 20%, p99 tới 4 giây. Giả thuyết nào bị loại?",
          options: [
            { t: "Thread pool cạn", ok: true, why: "Pool cạn thì việc phải xếp hàng. Hàng đợi bằng 0 nghĩa là luôn có thread rảnh để nhận việc." },
            { t: "Dịch vụ đối tác chậm", why: "Vẫn có thể. Code `await` đúng cách thì chờ 4 giây mà không giữ thread nào, nên hàng đợi vẫn bằng 0." },
            { t: "Cạn connection pool", why: "Vẫn có thể. `OpenAsync` chờ connection mà không giữ thread, hàng đợi của thread pool không phản ánh điều đó." },
            { t: "Khóa trong database", why: "Vẫn có thể. Câu SQL bị chặn bởi transaction khác thì phía .NET chỉ thấy một `await` kéo dài." },
          ],
        },
        {
          q: "Một service gặp sự cố chậm đúng phút thứ 0 và thứ 30 của mỗi giờ, mỗi lần 40 giây. Nên nhìn vào đâu trước?",
          options: [
            { t: "Job định kỳ và cache có hạn 30 phút", ok: true, why: "Sự cố theo nhịp cố định thường do thứ gì đó chạy theo lịch hoặc hết hạn theo lịch." },
            { t: "Rò rỉ bộ nhớ", why: "Rò rỉ làm mọi thứ xấu dần theo thời gian, không tự hết sau 40 giây rồi lặp lại đúng giờ." },
            { t: "Regex chạy trên input của người dùng", why: "Chuyện đó xảy ra theo lúc input xấu tới, không theo đồng hồ." },
            { t: "Số thread tối thiểu của pool", why: "Giá trị này không đổi suốt ngày. Nó không giải thích được vì sao chỉ phút 0 và 30 mới chậm." },
          ],
        },
      ],
      sources: [
        { t: "Các setting của GC, gồm giới hạn heap trong container", u: "https://learn.microsoft.com/en-us/dotnet/core/runtime-config/garbage-collector" },
      ],
    },

    "m-regex-redos": {
      can: "Nhìn ra regex có thể bị tấn công, viết lại thành bản chạy tuyến tính, và cho người khác nhập regex mà không để họ làm sập service.",
      master: ["M1", "M5"],
      minutes: 45,
      sections: [
        {
          h: "Engine mặc định thử mọi cách chia",
          p: [
            "Regex mặc định của .NET là loại **backtracking**: đi theo một nhánh, hỏng thì lùi lại thử nhánh khác. Với `([a-zA-Z0-9]+\\.?)+`, dấu chấm là tùy chọn, nên `aaaa` chia được thành `aaaa`, `aaa|a`, `aa|aa`, `a|a|a|a`… Số cách chia gấp đôi mỗi khi chuỗi dài thêm một ký tự.",
            "Khi chuỗi khớp, engine dừng ngay ở cách đầu tiên nên test bình thường không thấy gì. Khi chuỗi **gần khớp rồi hỏng ở cuối**, như dấu `!`, nó phải thử hết mọi cách mới dám nói “không”.",
          ],
          table: {
            head: ["Số chữ `a` trước dấu `!`", "Thời gian đo thử trên một laptop, .NET 10"],
            rows: [["16", "28 ms"], ["20", "0,28 giây"], ["24", "4,9 giây"], ["40", "ước tính hơn 2 ngày"]],
          },
          after: ["Đây là **ReDoS**: kẻ tấn công không cần nhiều máy, chỉ cần vài request, mỗi request giữ trọn một core."],
        },
        {
          h: "Nhận ra pattern nguy hiểm",
          p: ["Tìm lượng tử lồng nhau mà phần bên trong có thể chia nhiều cách: một `+` hoặc `*` nằm trong nhóm, và nhóm đó lại có `+` hoặc `*`."],
          list: [
            "`(\\w+\\s?)+$`: dấu cách là tùy chọn, nên một từ dài chia được vô số cách.",
            "`(a|aa)+$`: hai nhánh cùng khớp một đoạn.",
            "`(.*,)*$`: `.*` nuốt được cả dấu phẩy.",
          ],
          after: ["Bản an toàn làm cho mỗi ký tự chỉ có **một** cách thuộc về pattern. `^\\w+(\\s\\w+)*$` bắt buộc phải có dấu cách mới sang từ mới, nên không còn gì để thử lại."],
        },
        {
          h: "Bốn lớp phòng thủ",
          table: {
            head: ["Cách", "Được gì", "Giá phải trả"],
            rows: [
              ["Viết lại pattern", "Hết gốc", "Phải hiểu pattern và có test cho nó"],
              ["`RegexOptions.NonBacktracking` (.NET 7+)", "Thời gian luôn tuyến tính theo độ dài input", "Không dùng được lookahead, lookbehind, backreference, atomic group: ném `NotSupportedException` khi tạo"],
              ["`matchTimeout`", "Chặn được mọi pattern, kể cả pattern lạ", "Mỗi input xấu vẫn đốt CPU tới hết timeout"],
              ["Giới hạn độ dài input", "Rẻ, nên có ở mọi form", "Không đủ một mình: với pattern lũy thừa, 40 ký tự đã quá dài"],
            ],
          },
          after: ["`[GeneratedRegex]` sinh code lúc biên dịch nên khởi động và chạy nhanh hơn, nhưng nó giữ nguyên cách thử lại. Pattern xấu vẫn là pattern xấu."],
        },
        {
          h: "Hai bẫy nhỏ hay đi kèm",
          p: [
            "`$` khớp cả vị trí **trước ký tự xuống dòng cuối cùng**. `Regex.IsMatch(\"a.pdf\\n\", @\"^\\w+\\.pdf$\")` trả về true. Kiểm tra input thì dùng `\\z`.",
            "Đừng tự viết regex email cầu kỳ. Kiểm tra có đúng một `@`, có phần trước và phần sau, độ dài hợp lý, rồi gửi mail xác nhận. Chỉ mail xác nhận mới chứng minh được địa chỉ là thật.",
          ],
        },
      ],
      fix: {
        title: "Viết lại để không còn chỗ mơ hồ, thêm timeout làm lưới đỡ",
        code: cs`// Sai: (x+\.?)+ có vô số cách chia cùng một chuỗi
@"^([a-zA-Z0-9]+\.?)+@[a-z]+\.[a-z]+$"

// Đúng: muốn sang cụm mới thì bắt buộc phải gặp dấu chấm
private static readonly Regex Email = new(
    @"^[a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)*@[a-z]+\.[a-z]+\z",
    RegexOptions.CultureInvariant,
    matchTimeout: TimeSpan.FromMilliseconds(100));

static bool IsValidEmail(string s) => s.Length <= 254 && Email.IsMatch(s);`,
        why: [
          "Chuỗi 60 chữ `a` cộng dấu `!` với bản mới trả về false trong chưa tới 1 ms.",
          "Để `Regex` trong field static: engine chỉ phải phân tích pattern một lần.",
        ],
      },
      mistakes: [
        { wrong: "Chỉ thêm `matchTimeout` 1 giây rồi coi như xong.", right: "Timeout là lưới đỡ. 8 request xấu mỗi giây vẫn giữ đủ 8 core. Sửa pattern trước, đặt timeout ngắn sau." },
        { wrong: "Đổi sang `RegexOptions.Compiled` cho nhanh.", right: "`Compiled` nhanh hơn vài lần, còn số cách chia tăng theo lũy thừa. Thêm hai ba ký tự là mất hết lợi ích." },
        { wrong: "Gặp `RegexMatchTimeoutException` thì trả về true để khỏi làm phiền người dùng.", right: "Không chắc hợp lệ thì coi là không hợp lệ, và ghi log pattern cùng độ dài input để biết đang bị tấn công." },
      ],
      followUp: "Coi pattern của admin là code không tin được. Lúc lưu: thử tạo `Regex` để bắt lỗi cú pháp, giới hạn độ dài, và ưu tiên `RegexOptions.NonBacktracking`. Pattern nào bị từ chối vì dùng lookaround thì hoặc báo admin viết lại, hoặc chấp nhận chạy bằng engine thường kèm timeout ngắn. Lúc chạy: luôn có `matchTimeout`, giới hạn độ dài input, đếm số lần timeout theo từng pattern và tự tắt rule nào timeout liên tục. Chạy thử pattern trên vài chuỗi dài gần khớp ngay khi admin bấm Lưu cũng bắt được phần lớn pattern xấu.",
      practice: [
        {
          type: "csharp",
          title: "Tên file hóa đơn làm treo máy chủ",
          minutes: 25,
          brief: [
            "Cổng nhận hóa đơn kiểm tên file bằng regex, và cho admin nhập regex để chia hóa đơn về từng phòng ban. Hôm qua một tên file dài 60 ký tự làm một core kẹt 100% tới khi restart.",
            "`InvoiceFile.IsValidName`:",
            "- Tên gồm các cụm chữ hoặc số (có dấu tiếng Việt), hai cụm cách nhau **đúng một** dấu cách hoặc gạch nối, kết thúc bằng `.pdf`. Dài tối đa 120 ký tự.",
            "- Không chấp nhận dấu cách hay gạch nối ngay trước `.pdf`, và không có gì sau `.pdf`, kể cả ký tự xuống dòng.",
            "- Tên xấu phải bị từ chối nhanh như tên tốt. Kẻ phá hoại gửi 200 tên liên tiếp thì service vẫn chạy bình thường.",
            "`RoutingRule.Check` chạy pattern do admin nhập, có thể dùng mọi cú pháp regex:",
            "- Trả về `Match`, `NoMatch`, `BadPattern` khi sai cú pháp, `TimedOut` khi chạy quá lâu. Mỗi lần kiểm không giữ thread quá khoảng 200 ms.",
          ],
          given: cs`public enum RuleResult { Match, NoMatch, TimedOut, BadPattern }
`,
          starter: cs`using System.Text.RegularExpressions;

public static class InvoiceFile
{
    public static bool IsValidName(string name) =>
        Regex.IsMatch(name, @"^([\p{L}\p{N}]+[ -]?)+\.pdf$");
}

public static class RoutingRule
{
    public static RuleResult Check(string pattern, string input) =>
        Regex.IsMatch(input, pattern) ? RuleResult.Match : RuleResult.NoMatch;
}
`,
          tests: cs`Lab.Check("Nhận đúng các tên hợp lệ",
    "Sửa để chạy nhanh nhưng không được từ chối tên thật. Chữ có dấu thuộc nhóm \\p{L}, không nằm trong a-z.",
    () =>
    {
        foreach (var name in new[] { "a.pdf", "HD-2026-12.pdf", "Hóa đơn tháng 12.pdf", "Điện lực HN 0099.pdf", new string('a', 116) + ".pdf" })
            Expect.True(InvoiceFile.IsValidName(name), $"'{name}' phải hợp lệ");
    });

Lab.Check("Từ chối tên sai luật",
    "Để ý ba chỗ dễ lọt: dấu cách hoặc gạch nối ngay trước '.pdf', ký tự xuống dòng ở cuối ('$' vẫn cho qua, '\\z' thì không), và tên dài quá 120 ký tự.",
    () =>
    {
        foreach (var name in new[] { "", ".pdf", "a", "a.exe", "a.pdf.exe", "a  b.pdf", "a -b.pdf", "-a.pdf", "a-.pdf", "a .pdf", "a.pdf\n", new string('a', 117) + ".pdf" })
            Expect.False(InvoiceFile.IsValidName(name), $"'{name.Replace("\n", "\\n")}' phải bị từ chối");
    });

Lab.Check("Rule bình thường của admin vẫn chạy",
    "Admin được dùng mọi cú pháp, kể cả lookahead. RegexOptions.NonBacktracking không hỗ trợ lookahead và ném NotSupportedException.",
    () =>
    {
        Expect.Equal(RuleResult.Match, RoutingRule.Check("^EVN", "EVN Hà Nội"), "rule ^EVN với 'EVN Hà Nội'");
        Expect.Equal(RuleResult.NoMatch, RoutingRule.Check("^EVN", "Viettel"), "rule ^EVN với 'Viettel'");
        Expect.Equal(RuleResult.Match, RoutingRule.Check("^(?=.*VIP)(?=.*HN).*$", "HN khách VIP"), "rule có lookahead");
    });

Lab.Check("Rule sai cú pháp trả về BadPattern",
    "Regex sai cú pháp ném RegexParseException, một loại ArgumentException. Lỗi nhập liệu của admin không được thành lỗi 500 cho người gửi hóa đơn.",
    () => Expect.Equal(RuleResult.BadPattern, RoutingRule.Check("(chưa đóng ngoặc", "abc"), "kết quả"));

Lab.Check("200 tên độc liên tiếp xong trong 4 giây",
    "Pattern có lượng tử lồng nhau phải thử số cách chia tăng theo lũy thừa. Nếu bạn chỉ thêm timeout, mỗi tên độc vẫn đốt CPU tới hết timeout, 200 tên là hàng chục giây. Hãy viết lại pattern để mỗi ký tự chỉ có một cách khớp.",
    () =>
    {
        for (var i = 0; i < 200; i++)
            Expect.False(InvoiceFile.IsValidName(new string('a', 60 + i % 40) + "!"), "tên độc phải bị từ chối");
    }, timeoutMs: 4000);

Lab.Check("Rule độc của admin không giữ thread",
    "Không review trước được pattern thì phải có matchTimeout cho mọi lần chạy, và bắt RegexMatchTimeoutException để trả về TimedOut.",
    () =>
    {
        var input = new string('a', 60) + "!";
        foreach (var pattern in new[] { @"^(\w+\s?)*$", @"^(?=.)(\w+\s?)*$" })
        {
            var clock = System.Diagnostics.Stopwatch.StartNew();
            var result = RoutingRule.Check(pattern, input);
            Expect.True(result is RuleResult.TimedOut or RuleResult.NoMatch, $"rule {pattern} trả về {result}");
            Expect.AtMost(1500L, clock.ElapsedMilliseconds, $"số mili giây của rule {pattern}");
        }
    }, timeoutMs: 5000);

Lab.Done();
`,
          solution: cs`using System.Text.RegularExpressions;

public static class InvoiceFile
{
    // Muốn sang cụm mới thì bắt buộc có dấu phân cách, nên không có hai cách chia cho cùng một chuỗi
    private static readonly Regex Name = new(
        @"^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*\.pdf\z",
        RegexOptions.CultureInvariant,
        TimeSpan.FromMilliseconds(100));

    public static bool IsValidName(string name) => name.Length <= 120 && Name.IsMatch(name);
}

public static class RoutingRule
{
    private static readonly TimeSpan Limit = TimeSpan.FromMilliseconds(200);

    public static RuleResult Check(string pattern, string input)
    {
        try
        {
            return Regex.IsMatch(input, pattern, RegexOptions.CultureInvariant, Limit) ? RuleResult.Match : RuleResult.NoMatch;
        }
        catch (RegexMatchTimeoutException)
        {
            return RuleResult.TimedOut;
        }
        catch (ArgumentException)
        {
            return RuleResult.BadPattern;
        }
    }
}
`,
          hints: [
            "Với chuỗi `aaaa`, pattern cũ có bao nhiêu cách chia thành các cụm? Hãy viết theo dạng “một cụm, rồi lặp lại (dấu phân cách bắt buộc + một cụm)”.",
            "`Regex.IsMatch` có overload nhận `RegexOptions` và `TimeSpan`. Quá hạn thì ném `RegexMatchTimeoutException`; sai cú pháp thì ném một loại `ArgumentException`.",
          ],
          debrief: "Hai hàm cần hai chiến lược khác nhau. Pattern của bạn thì sửa tận gốc, timeout chỉ là lưới đỡ. Pattern của người khác thì không sửa được, nên timeout là tuyến chính. Trong hệ thống thật, hãy thử thêm `NonBacktracking` trước, gặp `NotSupportedException` mới lùi về engine thường, và đếm số lần `TimedOut` theo từng rule để tắt rule xấu.",
        },
      ],
      recall: [
        {
          q: "Pattern nào có thể bị ReDoS?",
          options: [
            { t: "`^(\\d+-?)+$`", ok: true, why: "Gạch nối là tùy chọn nên một dãy số dài chia được theo vô số cách, và engine thử hết khi ký tự cuối không khớp." },
            { t: "`^\\d+(-\\d+)*$`", why: "Muốn lặp lại nhóm thì bắt buộc phải gặp gạch nối. Mỗi chuỗi chỉ có một cách chia." },
            { t: "`^\\d{1,10}$`", why: "Chỉ có một lượng tử và có giới hạn trên. Số bước nhiều nhất là khoảng 10." },
            { t: "`^[A-Z]{2}\\d+$`", why: "Hai phần dùng hai tập ký tự rời nhau nên không có chỗ nào mơ hồ." },
          ],
        },
        {
          q: "Service dùng `RegexOptions.NonBacktracking` cho mọi pattern. Điều gì đúng?",
          options: [
            { t: "Hết ReDoS, nhưng pattern có lookahead sẽ ném exception", ok: true, why: "Engine này chạy tuyến tính theo độ dài input, đổi lại không hỗ trợ lookaround, backreference và atomic group." },
            { t: "Hết ReDoS, và mọi pattern cũ chạy như trước", why: "Pattern có lookaround hoặc backreference sẽ ném `NotSupportedException` ngay khi tạo." },
            { t: "Vẫn có ReDoS, chỉ là hằng số nhỏ hơn", why: "Độ phức tạp đổi hẳn từ lũy thừa sang tuyến tính, không phải nhanh hơn vài lần." },
            { t: "Chỉ có tác dụng khi dùng cùng `[GeneratedRegex]`", why: "Hai thứ độc lập. `NonBacktracking` hoạt động với `Regex` tạo lúc chạy." },
          ],
        },
      ],
    },

    "m-memory-leak": {
      can: "Tìm được ai đang giữ object không cho GC thu hồi, sửa ba kiểu rò rỉ hay gặp nhất, và viết test chứng minh object đã được thu hồi.",
      master: ["M1"],
      minutes: 60,
      sections: [
        {
          h: "Rò rỉ là quên buông tay",
          p: [
            "GC thu hồi mọi object không còn ai giữ. Vì vậy “rò rỉ” trong .NET nghĩa là vẫn có một đường tham chiếu từ root tới object. Đường đó thường bắt đầu ở một thứ sống rất lâu: field static, singleton, timer.",
          ],
          table: {
            head: ["Kiểu rò rỉ", "Ai giữ ai", "Cách cắt"],
            rows: [
              ["Đăng ký event mà không gỡ", "`singleton.Changed += Handler`: singleton giữ delegate, delegate giữ object của bạn", "`-=` trong `Dispose`, dùng đúng method đã đăng ký"],
              ["`token.Register(...)` trên token sống lâu", "Token của cả ứng dụng giữ callback, callback giữ object", "Giữ `CancellationTokenRegistration` và `Dispose` nó"],
              ["Cache không giới hạn", "Dictionary static giữ mọi thứ từng đi qua", "Giới hạn số mục, có thời hạn"],
              ["Timer chưa dispose", "Bộ hẹn giờ của runtime giữ callback", "`Dispose` timer cùng lúc với object"],
              ["Tài nguyên ngoài heap", "Quên `Dispose` stream, socket, `HttpClient` tạo liên tục", "`using`, `IHttpClientFactory`"],
            ],
          },
        },
        {
          h: "Chiều của tham chiếu trong event",
          p: [
            "`publisher.Changed += subscriber.Handle` khiến **publisher giữ subscriber**, không phải ngược lại. Publisher sống lâu hơn subscriber thì mới rò rỉ. Hai object sống cùng nhau thì không sao.",
            "Đăng ký bằng lambda rồi viết lại cùng một lambda để gỡ là vô ích: mỗi lần viết lambda tạo ra một delegate khác. Hãy dùng method có tên, hoặc cất delegate vào field.",
          ],
          code: cs`feed.Changed += (s, p) => Update(p);
feed.Changed -= (s, p) => Update(p);   // không gỡ được gì, và không báo lỗi

feed.Changed += OnChanged;
feed.Changed -= OnChanged;             // gỡ đúng`,
        },
        {
          h: "Quy trình tìm thủ phạm",
          list: [
            "Nhìn đồ thị: heap sau mỗi lần GC gen2 có tăng đều không? Tăng rồi về mức cũ thì không phải rò rỉ.",
            "Chụp `dotnet-gcdump` hai lần cách nhau vài giờ, so xem loại object nào tăng về **số lượng**.",
            "Chụp `dotnet-dump`, mở bằng `dotnet-dump analyze`, chạy `dumpheap -stat -type TênKiểu` rồi `dumpheap -mt <mt>` để lấy địa chỉ một object.",
            "Chạy `gcroot <địa chỉ>`. Đọc từ trên xuống: dòng đầu là root, dòng cuối là object của bạn. Thủ phạm nằm ở mắt xích sống lâu mà đáng lẽ không nên biết tới object đó.",
          ],
          p: ["Loại chiếm nhiều MB nhất thường là `byte[]` hoặc `string`. Đó là nạn nhân. Hãy tìm kiểu của **chính bạn** tăng cùng nhịp với nó."],
        },
        {
          h: "Trong container",
          p: [
            "Container có giới hạn bộ nhớ thì heap của GC mặc định chỉ được dùng 75% giới hạn đó. Pod 1 GB có trần heap khoảng 768 MB, phần còn lại dành cho thread stack, JIT, buffer native.",
            "Chạm trần GC thì có `OutOfMemoryException` từ .NET. Cả process vượt giới hạn của container thì bị hệ điều hành giết: exit code 137, trạng thái OOMKilled, không có exception nào trong log. Nhìn cái nào xảy ra để biết phần tăng nằm trong heap hay ngoài heap.",
          ],
        },
      ],
      fix: {
        title: "Cache static thành cache có giới hạn",
        code: cs`// Trước: mỗi từ khóa người dùng gõ nằm lại mãi mãi
static readonly Dictionary<string, Result> Cache = new();

// Sau: có trần, có hạn, key đã chuẩn hóa
var cache = new MemoryCache(new MemoryCacheOptions { SizeLimit = 10_000 });

cache.Set(Normalize(term), result, new MemoryCacheEntryOptions
{
    Size = 1,                                   // bắt buộc khi đã đặt SizeLimit
    SlidingExpiration = TimeSpan.FromMinutes(10),
    AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(1),
});`,
        why: [
          "`SizeLimit` không có đơn vị. Bạn tự quy ước: ở đây mỗi mục tính là 1, tức tối đa 10.000 mục.",
          "Chỉ có sliding expiration thì mục được đọc đều sẽ sống mãi với dữ liệu cũ. Thêm hạn tuyệt đối để chặn.",
        ],
      },
      mistakes: [
        { wrong: "Gọi `GC.Collect()` định kỳ để giảm RAM.", right: "GC không thu hồi được thứ còn bị giữ. Lời gọi này chỉ thêm thời gian dừng. Hãy tìm ai đang giữ." },
        { wrong: "RAM tăng thì nâng giới hạn của pod từ 1 GB lên 2 GB.", right: "Với rò rỉ đều đặn, gấp đôi RAM chỉ gấp đôi thời gian tới lần chết sau. Dùng nó để có thời gian chụp dump, không phải để đóng sự cố." },
        { wrong: "Cache theo key chứa dữ liệu người dùng gõ mà không giới hạn số mục.", right: "Coi số key là vô hạn. Luôn có trần và thời hạn, và chuẩn hóa key trước khi lưu." },
      ],
      followUp: "Mở dump bằng `dotnet-dump analyze`. `dumpheap -stat -type OrderSession` cho biết có bao nhiêu object và method table (MT) của kiểu đó. `dumpheap -mt <MT>` liệt kê địa chỉ. Lấy một địa chỉ rồi chạy `gcroot <địa chỉ>`: công cụ in ra chuỗi tham chiếu từ root tới object. Thử với vài object khác nhau, vì một object vừa mới tạo có thể đang được dùng hợp lệ. Nếu nhiều object cùng đi qua một mắt xích, chẳng hạn một `Action` nằm trong singleton, thì đó là chỗ phải cắt.",
      practice: [
        {
          type: "steps",
          title: "Đọc hai gcdump và một gcroot",
          minutes: 10,
          brief: [
            "Service xem trước hợp đồng chạy trong pod 1 GB và gần như đêm nào cũng chết vì hết bộ nhớ. Sáng nay pod khởi động lại lúc 7:30. Bạn có hai lần chụp heap và một lần `gcroot`.",
            "Mỗi lần khách mở bản xem trước, server tạo một `PreviewSession`; khách đóng tab thì `Dispose`.",
          ],
          evidence: [
            {
              id: "gcdump", key: true, title: "dotnet-gcdump lúc 8:00 và 14:00",
              body: `                               8:00                 14:00
Kiểu                     Số lượng      MB     Số lượng      MB
System.Byte[]               4.100    96,0       16.700   336,0
Preview.PreviewSession      1.200     0,1       13.800     1,3
System.String             210.000    19,0      214.000    20,0
Preview.TemplateDto        50.000     6,0       50.000     6,0
Các kiểu khác                         8,9                  8,7
Tổng heap                           130,0                372,0

Số tab đang mở theo log: 8:00 có 1.150, 14:00 có 1.210.`,
            },
            {
              id: "gcroot", key: true, title: "gcroot của một PreviewSession đã Dispose",
              body: `> gcroot 7f3a2c41b0e8
HandleTable:
    7f3a9c0015f8 (strong handle)
      -> 7f3a2c000028  System.Object[]                (nơi chứa field static)
      -> 7f3a2c3f11a0  Preview.TemplateWatcher        (static Instance)
      -> 7f3a2d9982c0  System.Action\`1[[System.String]]
      -> 7f3a2d998170  System.Object[]
      -> 7f3a2d997f08  System.Action\`1[[System.String]]
      -> 7f3a2c41b0e8  Preview.PreviewSession
      
Found 1 unique roots.`,
            },
          ],
          steps: [
            {
              kind: "one",
              q: "Nên chạy `gcroot` trên object thuộc kiểu nào?",
              options: [
                { t: "`Preview.PreviewSession`", ok: true, why: "Số lượng tăng gấp hơn 11 lần trong khi số tab đang mở gần như không đổi. Đây là kiểu của bạn và nó giữ các `byte[]`." },
                { t: "`System.Byte[]`", why: "Nhiều MB nhất nhưng là nạn nhân. Mảng byte không tự biết mình thuộc về ai, và nhiều mảng khác trong heap là bình thường." },
                { t: "`Preview.TemplateDto`", why: "Vẫn 50.000 object ở cả hai lần chụp. Đây là cache có kích thước cố định." },
                { t: "`System.String`", why: "Tăng 2% trong 6 giờ, không giải thích được 242 MB." },
              ],
            },
            {
              kind: "one",
              q: "Theo `gcroot`, ai đang giữ session đã đóng?",
              options: [
                { t: "Event của `TemplateWatcher` mà session đăng ký", ok: true, why: "Chuỗi đi từ field static `Instance` qua một `Action` chứa danh sách delegate, tới `PreviewSession`. Đó là hình dạng của một event có nhiều người đăng ký." },
                { t: "Mảng `Object[]` trong bảng handle của runtime", why: "Mảng này là nơi runtime cất mọi field static. Nó xuất hiện trong hầu hết các chuỗi và không phải lỗi." },
                { t: "Một `Task` chưa chạy xong còn giữ session", why: "Trường hợp đó chuỗi sẽ có state machine của method `async`. Ở đây chỉ có `Action`." },
                { t: "`Dispose` của session chưa được gọi lần nào", why: "Đề bài chọn đúng một session đã `Dispose`. Gọi `Dispose` mà bên trong không gỡ event thì vẫn bị giữ." },
              ],
            },
            {
              kind: "number",
              q: "Tính từ 14:00, khoảng bao nhiêu giờ nữa heap chạm trần của GC?",
              unit: "giờ",
              answer: 9.8,
              tolerance: 0.7,
              why: "Heap tăng (372 − 130) / 6 ≈ 40 MB mỗi giờ. Trần mặc định trong container là 75% của 1 GB, khoảng 768 MB. Còn (768 − 372) / 40 ≈ 9,8 giờ, tức quãng nửa đêm. Biết con số này thì bạn biết còn kịp sửa trong giờ làm hay phải restart có chủ đích trước khi về.",
              traps: [
                { value: 16, tolerance: 0.6, why: "Bạn lấy trần là 1 GB. Heap của GC trong container mặc định chỉ được 75% giới hạn bộ nhớ." },
                { value: 19, tolerance: 0.8, why: "Đó là thời gian đi từ 0 lên 768 MB. Lúc 14:00 heap đã là 372 MB." },
              ],
            },
          ],
          debrief: "Để ý bước đối chiếu với số tab đang mở. 13.800 session không tự nó là lỗi; 13.800 session cho 1.210 tab mới là lỗi. Luôn tìm một con số bên ngoài để biết số lượng object đáng lẽ phải là bao nhiêu.",
        },
        {
          type: "csharp",
          title: "Bảng giá: đóng tab rồi mà session vẫn sống",
          minutes: 25,
          brief: [
            "Mỗi tab xem bảng giá là một `WatchSession`. Tab đóng thì server gọi `Dispose`. Sau một ngày có hàng chục nghìn session đã đóng còn nằm trong RAM.",
            "`PriceFeed` là singleton. `appStopping` là token báo ứng dụng sắp tắt, cũng sống suốt đời ứng dụng.",
            "Sửa `WatchSession` để:",
            "- Session đang mở vẫn nhận giá, và tự đóng (`Closed` thành true) khi ứng dụng tắt.",
            "- Session đã `Dispose` được GC thu hồi hết, kể cả khi `PriceFeed` và ứng dụng còn chạy.",
            "- `ActiveCount` luôn đúng, kể cả khi `Dispose` bị gọi hai lần hoặc ứng dụng tắt sau khi session đã đóng.",
          ],
          given: cs`// Singleton: sống từ lúc ứng dụng chạy tới lúc tắt
public class PriceFeed
{
    public event Action<string, decimal>? Changed;
    public void Publish(string symbol, decimal price) => Changed?.Invoke(symbol, price);
    public int Subscribers => Changed?.GetInvocationList().Length ?? 0;
}
`,
          starter: cs`public sealed class WatchSession : IDisposable
{
    private static readonly List<WatchSession> All = new();
    private readonly byte[] _buffer = new byte[200_000];

    public string Symbol { get; }
    public decimal LastPrice { get; private set; }
    public bool Closed { get; private set; }

    public WatchSession(PriceFeed feed, string symbol, CancellationToken appStopping)
    {
        Symbol = symbol;
        lock (All) All.Add(this);
        feed.Changed += (s, price) => { if (s == Symbol) LastPrice = price; };
        appStopping.Register(() => Closed = true);
    }

    // Số session đang mở, hiện trên trang quản trị
    public static int ActiveCount { get { lock (All) return All.Count(s => !s.Closed); } }

    public void Dispose()
    {
        Closed = true;
    }
}
`,
          tests: cs`using System.Runtime.CompilerServices;

Lab.Check("Session đang mở nhận đúng giá của mã mình xem",
    "Gỡ rò rỉ mà làm session ngừng nhận giá thì chưa phải là sửa.",
    () =>
    {
        var feed = new PriceFeed();
        using var stop = new CancellationTokenSource();
        using var s = new WatchSession(feed, "FPT", stop.Token);
        feed.Publish("FPT", 120.5m);
        feed.Publish("VNM", 60m);
        Expect.Equal(120.5m, s.LastPrice, "giá của FPT");
    });

Lab.Check("Ứng dụng tắt thì session đang mở tự đóng",
    "Vẫn phải đăng ký với appStopping. Cách sửa là gỡ đăng ký khi đóng, không phải bỏ đăng ký.",
    () =>
    {
        var feed = new PriceFeed();
        using var stop = new CancellationTokenSource();
        var before = WatchSession.ActiveCount;
        var s = new WatchSession(feed, "FPT", stop.Token);
        Expect.False(s.Closed, "Session vừa mở đã đóng");
        stop.Cancel();
        Expect.True(s.Closed, "Session vẫn mở sau khi ứng dụng tắt");
        Expect.Equal(before, WatchSession.ActiveCount, "số session đang mở");
    });

Lab.Check("Dispose gỡ đăng ký khỏi PriceFeed",
    "'+=' với một lambda thì không gỡ được, vì viết lại lambda đó là một delegate khác. Đăng ký bằng method có tên hoặc cất delegate vào field.",
    () =>
    {
        var feed = new PriceFeed();
        using var stop = new CancellationTokenSource();
        var a = new WatchSession(feed, "FPT", stop.Token);
        using var b = new WatchSession(feed, "FPT", stop.Token);
        a.Dispose();
        Expect.Equal(1, feed.Subscribers, "số người đăng ký còn lại");
    });

Lab.Check("50 session đã đóng được GC thu hồi",
    "Vẫn còn một đường từ thứ sống lâu tới session. Kiểm đủ ba nơi: event của PriceFeed, callback đăng ký với appStopping, và mọi collection static.",
    () =>
    {
        var feed = new PriceFeed();
        using var stop = new CancellationTokenSource();
        var refs = OpenAndClose(feed, stop.Token, 50);
        for (var i = 0; i < 3; i++) { GC.Collect(); GC.WaitForPendingFinalizers(); }
        Expect.Equal(0, refs.Count(r => r.IsAlive), "số session đã đóng mà vẫn còn trong RAM");
        GC.KeepAlive(feed);
    });

Lab.Check("ActiveCount đúng khi đóng hai lần và khi ứng dụng tắt sau đó",
    "Nếu mỗi lần đóng đều trừ một thì đóng hai lần sẽ trừ hai. Chỉ lần đóng đầu tiên được tính, và nó phải chọn bằng một thao tác nguyên tử.",
    () =>
    {
        var feed = new PriceFeed();
        using var stop = new CancellationTokenSource();
        var before = WatchSession.ActiveCount;
        var a = new WatchSession(feed, "A", stop.Token);
        var b = new WatchSession(feed, "B", stop.Token);
        Expect.Equal(before + 2, WatchSession.ActiveCount, "sau khi mở hai session");
        a.Dispose();
        a.Dispose();
        Expect.Equal(before + 1, WatchSession.ActiveCount, "sau khi đóng một session hai lần");
        stop.Cancel();
        b.Dispose();
        Expect.Equal(before, WatchSession.ActiveCount, "sau khi ứng dụng tắt");
    });

Lab.Done();

// Tách ra method riêng để biến cục bộ không giữ session sống trong lúc kiểm
[MethodImpl(MethodImplOptions.NoInlining)]
static List<WeakReference> OpenAndClose(PriceFeed feed, CancellationToken stop, int count)
{
    var refs = new List<WeakReference>();
    for (var i = 0; i < count; i++)
    {
        var s = new WatchSession(feed, "M" + i, stop);
        s.Dispose();
        refs.Add(new WeakReference(s));
    }
    return refs;
}
`,
          solution: cs`public sealed class WatchSession : IDisposable
{
    private static int _active;   // chỉ cần đếm thì đừng giữ cả object

    private readonly byte[] _buffer = new byte[200_000];
    private readonly PriceFeed _feed;
    private readonly CancellationTokenRegistration _stopping;
    private int _closed;

    public string Symbol { get; }
    public decimal LastPrice { get; private set; }
    public bool Closed => Volatile.Read(ref _closed) == 1;

    public WatchSession(PriceFeed feed, string symbol, CancellationToken appStopping)
    {
        Symbol = symbol;
        _feed = feed;
        Interlocked.Increment(ref _active);
        _feed.Changed += OnChanged;
        _stopping = appStopping.Register(Dispose);
    }

    public static int ActiveCount => Volatile.Read(ref _active);

    private void OnChanged(string symbol, decimal price)
    {
        if (symbol == Symbol) LastPrice = price;
    }

    public void Dispose()
    {
        if (Interlocked.Exchange(ref _closed, 1) == 1) return;   // chỉ lần đầu được làm tiếp
        _feed.Changed -= OnChanged;
        _stopping.Dispose();
        Interlocked.Decrement(ref _active);
    }
}
`,
          hints: [
            "Vẽ ra giấy ba mũi tên trỏ vào session: từ `PriceFeed`, từ `appStopping`, từ `All`. Mỗi mũi tên cần một dòng cắt trong `Dispose`.",
            "`appStopping.Register(...)` trả về `CancellationTokenRegistration`. Cất nó vào field và `Dispose` nó. `Interlocked.Exchange(ref _closed, 1)` cho biết đây có phải lần đóng đầu tiên không.",
          ],
          debrief: "Test bằng `WeakReference` cộng `GC.Collect()` là cách viết test hồi quy cho rò rỉ: nó đỏ khi ai đó thêm một mũi tên mới mà quên cắt. Chỉ dùng `GC.Collect()` trong test như vậy, đừng đưa vào code chạy thật.",
        },
      ],
      recall: [
        {
          q: "Trường hợp nào **không** gây rò rỉ dù quên `-=`?",
          options: [
            { t: "Form đăng ký event của nút bấm nằm trong chính form đó", ok: true, why: "Nút giữ form, form giữ nút. Khi không ai ở ngoài giữ cả cụm, GC thu hồi cả hai cùng lúc." },
            { t: "Request handler đăng ký event của một singleton", why: "Singleton sống mãi và giữ mọi handler từng đăng ký." },
            { t: "Session đăng ký event static", why: "Event static là root. Mọi object đăng ký đều sống tới khi process tắt." },
            { t: "Service scoped đăng ký event của một cache singleton", why: "Scope kết thúc nhưng cache vẫn giữ delegate trỏ tới service." },
          ],
        },
        {
          q: "Pod bị OOMKilled (exit code 137). Biểu đồ cho thấy heap của .NET đi ngang ở 200 MB, còn working set tăng đều. Nghi ngờ gì trước?",
          options: [
            { t: "Buffer native hoặc stream chưa dispose", ok: true, why: "Heap đi ngang nên object managed không rò. Phần tăng nằm ở nơi GC không quản lý." },
            { t: "Dictionary static làm cache không giới hạn", why: "Khi đó heap của .NET phải tăng cùng nhịp với working set." },
            { t: "Event handler chưa gỡ khỏi singleton", why: "Object bị giữ nằm trong heap managed, nên heap sẽ tăng chứ không đi ngang." },
            { t: "GC chạy quá ít nên cần gọi `GC.Collect()`", why: "Heap đã ổn định ở 200 MB, GC đang làm tốt việc của nó." },
          ],
        },
      ],
      sources: [
        { t: "Heap hard limit và mức mặc định 75% trong container", u: "https://learn.microsoft.com/en-us/dotnet/core/runtime-config/garbage-collector" },
      ],
    },

    "m-cache-stampede": {
      can: "Viết được cache mà key nóng hết hạn chỉ gây đúng một lần tính lại, lỗi không bị cache, và nghìn key không hết hạn cùng một giây.",
      master: ["M1", "M2"],
      minutes: 60,
      sections: [
        {
          h: "Khoảng trống giữa hết hạn và ghi lại",
          p: [
            "Cache thông thường làm ba bước: đọc cache, không có thì đi tính, tính xong thì ghi lại. Từ lúc key hết hạn tới lúc có người ghi lại, **mọi** request đều thấy “không có” và đều tự đi tính.",
            "Query nặng 2 giây, 3.000 request đang chờ, thế là 3.000 query nặng chạy cùng lúc. Database chậm đi, query 2 giây thành 60 giây, cache càng lâu được ghi lại, request càng dồn thêm. Vòng này tự nuôi nó cho tới khi database sập.",
          ],
        },
        {
          h: "Single-flight: một người đi, mọi người chờ",
          p: [
            "Với mỗi key, chỉ người đầu tiên được đi tính. Những người tới sau nhận cùng một `Task` và chờ kết quả đó.",
            "`ConcurrentDictionary<string, Lazy<Task<T>>>` làm được việc này. `GetOrAdd` có thể gọi factory nhiều lần khi nhiều thread cùng thấy trống, nhưng ở đây factory chỉ tạo ra cái vỏ `Lazy`. Dictionary giữ lại đúng một vỏ, và `Lazy` đảm bảo phần bên trong chỉ chạy một lần.",
          ],
          code: cs`var flight = _flights.GetOrAdd(key, k => new Lazy<Task<Report>>(() => LoadAsync(k)));
var report = await flight.Value;`,
        },
        {
          h: "Ba lỗi khi tự viết",
          list: [
            "**Một `lock` cho mọi key.** Tính lại trang chủ mất 2 giây thì trang sản phẩm cũng đứng chờ 2 giây. Khóa phải theo từng key.",
            "**Cache luôn cả lỗi.** Task thất bại nằm lại trong dictionary, mọi request sau nhận lại đúng exception cũ dù database đã khỏe. Lỗi thì phải gỡ mục đó ra.",
            "**Chỉ chống stampede lúc cache trống.** Lúc key **hết hạn** mới là lúc đông người. Đường hết hạn cũng phải qua single-flight.",
          ],
          p: ["Vì ba lỗi này, code tự viết chỉ nên có khi bạn hiểu nó và có test. Bài thực hành bắt bạn viết một lần để hiểu thư viện đang làm gì."],
        },
        {
          h: "Jitter, dữ liệu cũ và làm mới trước hạn",
          p: [
            "Khởi động lại server lúc 9:00, nạp 5.000 key, tất cả hạn 10 phút. Đúng 9:10 cả 5.000 key hết hạn cùng lúc. Single-flight không giúp được vì đây là 5.000 key khác nhau. Cộng thêm một khoảng ngẫu nhiên (**jitter**) vào thời hạn để chúng rải ra.",
            "**Stale-while-revalidate** đi xa hơn: key vừa hết hạn thì vẫn trả dữ liệu cũ ngay, còn một request làm mới ở phía sau. Không ai phải chờ, đổi lại dữ liệu cũ thêm vài giây. Hợp với trang chủ, bảng xếp hạng. Không hợp với tồn kho lúc thanh toán.",
          ],
        },
        {
          h: "Dùng HybridCache trong dự án thật",
          p: [
            "`HybridCache` (gói `Microsoft.Extensions.Caching.Hybrid`) gộp cache trong RAM và cache phân tán như Redis, và có sẵn single-flight trong `GetOrCreateAsync`.",
            "Theo tài liệu, việc gộp lời gọi chỉ diễn ra trong một instance `HybridCache`. Mười server dùng chung một Redis thì nhiều nhất vẫn có mười lần tính lại cùng lúc.",
          ],
        },
      ],
      fix: {
        title: "HybridCache lo phần single-flight, bạn lo thời hạn",
        code: cs`builder.Services.AddHybridCache();

public class HomePage(HybridCache cache, HomeQuery query)
{
    public ValueTask<HomeDto> GetAsync(CancellationToken ct)
    {
        // Rải thời hạn trong khoảng 10 tới 12 phút
        var ttl = TimeSpan.FromMinutes(10 + Random.Shared.NextDouble() * 2);
        return cache.GetOrCreateAsync(
            "homepage",
            async token => await query.RunAsync(token),
            new HybridCacheEntryOptions { Expiration = ttl, LocalCacheExpiration = ttl },
            cancellationToken: ct);
    }
}`,
        why: [
          "Token truyền vào factory chỉ bị hủy khi **mọi** người đang chờ đều hủy. Một người đóng tab không làm hỏng kết quả của người khác.",
          "Đừng dùng thẳng chữ người dùng gõ làm key: kẻ phá hoại tạo được vô số key và làm đầy cache.",
        ],
      },
      mistakes: [
        { wrong: "`lock (_gate)` toàn cục quanh cả đọc lẫn tính lại.", right: "Khóa theo key. Một key chậm không được giữ các key khác lại." },
        { wrong: "Dùng `GetOrAdd(key, k => LoadAsync(k))` và tin rằng `LoadAsync` chỉ chạy một lần.", right: "`GetOrAdd` không khóa trong lúc gọi factory. Tám thread cùng thấy trống thì factory chạy tám lần. Bọc bằng `Lazy`." },
        { wrong: "Đặt thời hạn của mọi key đúng 10 phút.", right: "Cộng jitter 10–20% để các key nạp cùng lúc không hết hạn cùng lúc." },
      ],
      followUp: "Khóa trong process giảm 3.000 query xuống còn tối đa 10, mỗi instance một query. Với đa số hệ thống, từng đó là đủ và bạn nên dừng ở đây. Khi mỗi lần tính quá đắt, có ba cách. Khóa phân tán ngắn hạn trong Redis (`SET key value NX PX 10000`), instance không lấy được khóa thì trả dữ liệu cũ hoặc chờ một chút rồi đọc lại cache. Một job nền làm mới key nóng trước khi hết hạn, request không bao giờ phải tính. Hoặc stale-while-revalidate ở tầng Redis. Khóa phân tán phải có hạn, để instance chết giữa chừng không giữ khóa mãi.",
      practice: [
        {
          type: "csharp",
          title: "Cache báo cáo cho giờ cao điểm",
          minutes: 35,
          brief: [
            "Trang báo cáo doanh thu có cache, nhưng cứ hết hạn là database bị dội hàng trăm query giống hệt nhau.",
            "Viết lại `ReportCache.GetAsync` để:",
            "- Nhiều người cùng hỏi một key thì `load` chỉ chạy **một** lần, cả lúc cache trống lẫn lúc key hết hạn. Mọi người nhận cùng kết quả.",
            "- Key này đang tính chậm thì key khác vẫn trả lời ngay.",
            "- `load` lỗi thì người đang chờ nhận lỗi đó, còn người hỏi sau được tính lại.",
            "- Hạn của mỗi key là ngẫu nhiên, từ `ttl` tới `ttl` cộng 20%, tính từ lúc `load` xong.",
            "Lấy giờ từ `clock` để test tua được thời gian. Không cần lo giới hạn số key trong bài này.",
          ],
          starter: cs`using System.Collections.Concurrent;

public sealed class ReportCache(TimeProvider clock, TimeSpan ttl)
{
    private readonly ConcurrentDictionary<string, (string Value, DateTimeOffset ExpiresAt)> _items = new();

    public async Task<string> GetAsync(string key, Func<Task<string>> load)
    {
        if (_items.TryGetValue(key, out var hit) && hit.ExpiresAt > clock.GetUtcNow())
            return hit.Value;

        var value = await load();
        _items[key] = (value, clock.GetUtcNow() + ttl);
        return value;
    }
}
`,
          tests: cs`using System.Collections.Concurrent;

var Ttl = TimeSpan.FromMinutes(10);

Lab.Check("Còn hạn thì không tính lại",
    "Trường hợp cơ bản nhất của cache phải còn nguyên sau khi bạn viết lại.",
    async () =>
    {
        var cache = new ReportCache(new ManualClock(), Ttl);
        var loads = 0;
        Task<string> Load() { loads++; return Task.FromResult("v" + loads); }
        Expect.Equal("v1", await cache.GetAsync("a", Load), "lần đầu");
        Expect.Equal("v1", await cache.GetAsync("a", Load), "lần hai");
        Expect.Equal(1, loads, "số lần load");
    });

Lab.Check("Cache trống, 16 người cùng hỏi, chỉ tính một lần",
    "Đọc thấy trống rồi mới đi tính là hai bước rời nhau, ai cũng lọt qua được. Nếu bạn dùng GetOrAdd với factory gọi thẳng load, factory đó vẫn chạy nhiều lần: hãy bọc bằng Lazy.",
    async () =>
    {
        var cache = new ReportCache(new ManualClock(), Ttl);
        for (var round = 0; round < 10; round++)
        {
            var loads = 0;
            var results = await Together(16, () => cache.GetAsync("k" + round, async () =>
            {
                Interlocked.Increment(ref loads);
                Thread.Sleep(5);          // giữ cửa sổ tranh chấp mở đủ lâu
                await Task.Yield();
                return "ok";
            }));
            Expect.Equal(1, loads, $"số lần load ở lượt {round + 1}");
            Expect.True(results.All(r => r == "ok"), "Mọi người phải nhận cùng kết quả");
        }
    });

Lab.Check("Key vừa hết hạn, 16 người cùng hỏi, chỉ tính một lần",
    "Đây mới là lúc stampede thật xảy ra. Đường xử lý khi hết hạn cũng phải qua single-flight: chỉ một người thay được mục cũ (TryUpdate hoặc khóa theo key), những người khác dùng mục mới của người đó.",
    async () =>
    {
        var clock = new ManualClock();
        var cache = new ReportCache(clock, Ttl);
        await cache.GetAsync("a", () => Task.FromResult("cũ"));
        for (var round = 0; round < 10; round++)
        {
            clock.Advance(Ttl * 2);
            var loads = 0;
            var results = await Together(16, () => cache.GetAsync("a", async () =>
            {
                Interlocked.Increment(ref loads);
                Thread.Sleep(5);
                await Task.Yield();
                return "mới " + round;
            }));
            Expect.Equal(1, loads, $"số lần load ở lượt {round + 1}");
            Expect.True(results.All(r => r == "mới " + round), "Có người vẫn nhận dữ liệu cũ sau khi hết hạn");
        }
    });

Lab.Check("Key chậm không giữ key khác",
    "Một khóa chung cho mọi key biến cache thành nút cổ chai. Mỗi key phải có khóa hoặc Lazy riêng.",
    async () =>
    {
        var cache = new ReportCache(new ManualClock(), Ttl);
        var gate = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        var slow = cache.GetAsync("chậm", () => gate.Task);
        try { Expect.Equal("nhanh", await Task.Run(() => cache.GetAsync("nhanh", () => Task.FromResult("nhanh"))).WaitAsync(TimeSpan.FromSeconds(4)), "key nhanh"); }
        catch (TimeoutException) { Expect.Fail("Key 'nhanh' phải chờ key 'chậm' tính xong"); }
        gate.SetResult("xong");
        Expect.Equal("xong", await slow, "key chậm");
    });

Lab.Check("Lỗi không bị cache",
    "Task thất bại mà còn nằm trong dictionary thì mọi người hỏi sau đều nhận lại lỗi cũ, dù database đã khỏe. Load lỗi thì gỡ mục đó ra.",
    async () =>
    {
        var cache = new ReportCache(new ManualClock(), Ttl);
        await Expect.ThrowsAsync<InvalidOperationException>(() => cache.GetAsync("a", async () => { await Task.Yield(); throw new InvalidOperationException("DB sập"); }), "load lỗi bất đồng bộ");
        await Expect.ThrowsAsync<InvalidOperationException>(() => cache.GetAsync("a", () => throw new InvalidOperationException("DB sập")), "load ném lỗi ngay");
        Expect.Equal("ok", await cache.GetAsync("a", () => Task.FromResult("ok")), "lần hỏi sau khi database khỏe lại");
    });

Lab.Check("300 key nạp cùng lúc không hết hạn cùng lúc",
    "Mỗi key cần một thời hạn riêng, ngẫu nhiên từ ttl tới ttl + 20%. Không key nào được hết hạn sớm hơn ttl hay muộn hơn ttl + 20%.",
    async () =>
    {
        async Task<int> ExpiredAt(double factor)
        {
            var clock = new ManualClock();
            var cache = new ReportCache(clock, Ttl);
            for (var i = 0; i < 300; i++) await cache.GetAsync("k" + i, () => Task.FromResult("v"));
            clock.Advance(Ttl * factor);
            var reloaded = 0;
            for (var i = 0; i < 300; i++) await cache.GetAsync("k" + i, () => { reloaded++; return Task.FromResult("v"); });
            return reloaded;
        }
        Expect.Equal(0, await ExpiredAt(0.99), "số key hết hạn ở 99% ttl");
        Expect.Equal(300, await ExpiredAt(1.21), "số key hết hạn ở 121% ttl");
        var middle = await ExpiredAt(1.10);
        Expect.True(middle is > 60 and < 240, $"Ở 110% ttl phải có khoảng một nửa số key hết hạn, đang có {middle}/300");
    });

Lab.Done();

// n thread cùng gọi một lúc: chờ nhau ở vạch xuất phát rồi mới chạy
static async Task<string[]> Together(int n, Func<Task<string>> call)
{
    using var start = new Barrier(n);
    var tasks = new Task<string>[n];
    var threads = Enumerable.Range(0, n).Select(i => new Thread(() => { start.SignalAndWait(); tasks[i] = call(); })).ToList();
    threads.ForEach(t => t.Start());
    threads.ForEach(t => t.Join());
    return await Task.WhenAll(tasks);
}

sealed class ManualClock : TimeProvider
{
    DateTimeOffset _now = new(2026, 12, 1, 9, 0, 0, TimeSpan.Zero);
    public void Advance(TimeSpan by) => _now += by;
    public override DateTimeOffset GetUtcNow() => _now;
    public override long TimestampFrequency => TimeSpan.TicksPerSecond;
    public override long GetTimestamp() => _now.UtcTicks;
}
`,
          solution: cs`using System.Collections.Concurrent;

public sealed class ReportCache(TimeProvider clock, TimeSpan ttl)
{
    private readonly ConcurrentDictionary<string, Entry> _entries = new();

    public async Task<string> GetAsync(string key, Func<Task<string>> load)
    {
        var entry = _entries.GetOrAdd(key, _ => new Entry(clock, ttl, load));
        if (entry.Expired)
        {
            // Nhiều người cùng thấy hết hạn, TryUpdate chỉ cho một người thay mục cũ
            var fresh = new Entry(clock, ttl, load);
            entry = _entries.TryUpdate(key, fresh, entry) ? fresh : _entries.GetOrAdd(key, fresh);
        }

        try
        {
            return await entry.Value;
        }
        catch
        {
            // Chỉ gỡ đúng mục đã lỗi, không đụng mục mới mà người khác vừa tạo
            _entries.TryRemove(KeyValuePair.Create(key, entry));
            throw;
        }
    }

    private sealed class Entry
    {
        private readonly TimeProvider _clock;
        private readonly Lazy<Task<string>> _value;
        private long _expiresAt = long.MaxValue;   // đang tính thì chưa có hạn

        public Entry(TimeProvider clock, TimeSpan ttl, Func<Task<string>> load)
        {
            _clock = clock;
            _value = new(async () =>
            {
                var value = await load();
                var lifetime = ttl * (1 + Random.Shared.NextDouble() * 0.2);
                Volatile.Write(ref _expiresAt, (clock.GetUtcNow() + lifetime).UtcTicks);
                return value;
            });
        }

        public Task<string> Value => _value.Value;
        public bool Expired => _clock.GetUtcNow().UtcTicks >= Volatile.Read(ref _expiresAt);
    }
}
`,
          hints: [
            "Lưu một object `Entry` cho mỗi key, bên trong có `Lazy<Task<string>>` và thời điểm hết hạn. Khi thấy hết hạn, tạo `Entry` mới rồi dùng `TryUpdate(key, mới, cũ)`: chỉ một người thành công.",
            "Tính thời hạn ngay sau `await load()`, bên trong phần được bọc bởi `Lazy`. Khi `await` ném lỗi, gỡ bằng `TryRemove(KeyValuePair.Create(key, entry))` để không xóa nhầm mục mới của người khác.",
          ],
          debrief: "Lời giải khác cũng tốt: một `SemaphoreSlim` cho mỗi key, vào trong thì kiểm tra lại cache lần nữa trước khi tính. Điều phải có ở mọi lời giải là bước “kiểm tra lại sau khi giành được quyền”. Thiếu nó, 16 người sẽ lần lượt tính 16 lần thay vì cùng lúc. Trong dự án thật, dùng `HybridCache` hoặc FusionCache, và giữ lại bộ test này để kiểm chứng cấu hình của bạn.",
        },
      ],
      recall: [
        {
          q: "Cache đã có single-flight theo key. Sau khi deploy, đúng 15 phút một lần database vẫn vọt tải. Nguyên nhân hợp lý nhất?",
          options: [
            { t: "Nhiều key khác nhau cùng hết hạn một lúc", ok: true, why: "Single-flight chỉ gộp các lời gọi cùng key. Nghìn key khác nhau hết hạn cùng giây vẫn là nghìn query. Cần jitter." },
            { t: "`Lazy` chạy lại factory mỗi khi có người đọc", why: "`Lazy` ở chế độ mặc định chạy factory một lần rồi giữ kết quả." },
            { t: "Kết quả lỗi bị giữ lại trong cache", why: "Lỗi bị giữ lại thì người dùng thấy lỗi liên tục, còn database lại nhàn rỗi." },
            { t: "Bộ nhớ cache đầy nên bị đuổi bớt", why: "Việc đuổi bớt xảy ra theo lượng dữ liệu, không đều đặn 15 phút một lần." },
          ],
        },
        {
          q: "Dữ liệu nào **không** nên dùng stale-while-revalidate?",
          options: [
            { t: "Số dư ví khi khách bấm thanh toán", ok: true, why: "Quyết định trừ tiền dựa trên số cũ là sai. Chỗ này phải đọc và trừ trong database." },
            { t: "Danh sách bài viết nổi bật", why: "Cũ thêm vài giây không ảnh hưởng ai, và người đọc không phải chờ." },
            { t: "Số lượt xem của một video", why: "Con số này vốn chỉ mang tính tương đối." },
            { t: "Bảng xếp hạng doanh thu tuần", why: "Trễ vài giây vẫn chấp nhận được với một bảng tổng hợp theo tuần." },
          ],
        },
      ],
      sources: [
        { t: "HybridCache trong ASP.NET Core", u: "https://learn.microsoft.com/en-us/aspnet/core/performance/caching/hybrid" },
      ],
    },
  },

  project: {
    id: "p-middle-performance",
    title: "Service gợi ý tìm kiếm ba bệnh",
    goal: "Nhận một service lạ có ba triệu chứng khác nhau, ghép đúng triệu chứng với nguyên nhân bằng bằng chứng, sửa code, rồi chọn đúng số đo để chứng minh đã sửa xong.",
    master: ["M1", "M5"],
    minutes: 120,
    brief: [
      "Bạn vừa nhận bàn giao service gợi ý từ khóa cho ô tìm kiếm. Người viết đã nghỉ. Tuần này nó có ba triệu chứng: pod chết vì hết bộ nhớ sau hơn một ngày; chiều nay CPU 100% suốt 15 phút tới khi restart; và mỗi khi catalog chậm thì cả service đứng hình.",
      "Project gồm ba phần: chẩn đoán, sửa code, rồi đọc số đo sau khi sửa.",
    ],
    parts: [
      {
        type: "steps",
        title: "Ghép triệu chứng với nguyên nhân",
        minutes: 30,
        brief: [
          "Pod 2 GB, 8 core. Bạn được mở 5 trong 8 bằng chứng.",
          "Ba triệu chứng có thể có ba nguyên nhân khác nhau. Đừng cố ép chúng vào một câu chuyện.",
        ],
        budget: 5,
        evidence: [
          {
            id: "heap", key: true, title: "dotnet-gcdump, 1 giờ và 9 giờ sau khi khởi động",
            body: `                                         sau 1 giờ     sau 9 giờ
Tổng heap                                    200 MB        600 MB
Entry trong Dictionary của SuggestService    50.000       450.000
Trung bình mỗi mục (khóa + 10 gợi ý)           1 KB          1 KB
Phần còn lại của heap                        150 MB        150 MB

Nhịp tăng đều suốt ngày đêm.`,
          },
          {
            id: "access", key: true, title: "Access log 14:05–14:20",
            body: `90 request GET /suggest từ 3 địa chỉ IP, không request nào được trả lời.
Ví dụ q = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!"

Các request khác trong khoảng này: 4.100, từ khóa bình thường.
14:20 đội vận hành restart pod, CPU trở lại bình thường.`,
          },
          {
            id: "stack1410", key: true, title: "dotnet-stack lúc 14:10",
            body: `61 thread:
  System.Text.RegularExpressions.RegexInterpreter.TryMatchAtCurrentPosition(...)
  System.Text.RegularExpressions.Regex.IsMatch(String, String)
  Search.SuggestService.SuggestAsync(String)`,
          },
          {
            id: "stack1632", key: true, title: "dotnet-stack lúc 16:32, khi catalog đang chậm",
            body: `1 thread:
  System.Threading.Tasks.Task.Wait(...)
  System.Threading.Tasks.Task\`1.get_Result()
  Search.SuggestService.SuggestAsync(String)

43 thread:
  System.Threading.Monitor.Enter(Object)
  Search.SuggestService.SuggestAsync(String)`,
          },
          {
            id: "miss", title: "20 từ khóa bị cache miss nhiều nhất",
            body: `"iphone"  "iPhone"  "iphone "  "IPHONE"  " iphone"
"áo khoác"  "Áo khoác"  "áo  khoác"  "áo khoác "  ...

Tỷ lệ trúng cache: 38%. Mỗi giờ có 50.000 chuỗi khác nhau được thêm vào.`,
          },
          {
            id: "gc", title: "GC và thời gian dừng",
            body: `dotnet.gc.pause.time    tăng 0,2 giây mỗi phút
Heap sau mỗi lần gen2   không giảm về mức cũ`,
          },
          {
            id: "catalog", title: "Database của catalog",
            body: `CPU 35%, không có câu nào bị khóa.
16:30–16:40: bảo trì index, thời gian trả lời tăng từ 20 ms lên 3 giây.`,
          },
          {
            id: "news", title: "Lịch sự kiện trong ngày",
            body: `09:00  Marketing gửi 200.000 email khuyến mãi
11:30  Đổi màu nút tìm kiếm trên web
14:00  Họp giao ban`,
          },
        ],
        steps: [
          {
            kind: "one",
            q: "CPU 100% trong khoảng 14:05–14:20 là do đâu?",
            options: [
              { t: "Vài từ khóa làm regex thử vô số cách chia", ok: true, why: "61 thread tranh nhau 8 core, thread nào cũng nằm trong `Regex.IsMatch`, và access log có chuỗi gần khớp rồi hỏng ở ký tự cuối. Client bỏ đi cũng không làm regex dừng, nên CPU chỉ hạ khi restart." },
              { t: "Lượng truy cập tăng vọt sau email khuyến mãi", why: "Email gửi từ 9:00, còn trong 15 phút đó chỉ có khoảng 4.200 request, gần 5 request mỗi giây." },
              { t: "GC phải chạy liên tục vì heap gần đầy", why: "GC chỉ dừng 0,2 giây mỗi phút. Stack cho thấy CPU nằm ở regex." },
              { t: "Nhiều thread tranh nhau `lock` trên cache", why: "Chờ `lock` không tốn CPU đáng kể. Triệu chứng của nó là CPU thấp." },
            ],
          },
          {
            kind: "one",
            q: "Vì sao catalog chậm 3 giây lại làm đứng cả service, kể cả với từ khóa đã có trong cache?",
            options: [
              { t: "Service chờ catalog trong lúc giữ khóa chung của cache", ok: true, why: "Một thread gọi `.Result` trong khi giữ `lock`. Người chỉ cần đọc cache cũng phải qua chính `lock` đó." },
              { t: "Cache hết hạn đúng lúc catalog bảo trì index", why: "Cache này không có thời hạn, vì vậy nó mới phình mãi. Từ khóa đã có vẫn còn đó, chỉ là không đọc được." },
              { t: "Catalog trả lỗi nên service phải thử lại nhiều lần", why: "Catalog chỉ chậm chứ không lỗi, và stack không có dấu vết của việc thử lại." },
              { t: "Thread pool không đủ thread cho lượng request đó", why: "Đã có 44 thread. Tất cả đứng ở cùng một `lock`, thêm thread chỉ thêm người xếp hàng." },
            ],
          },
          {
            kind: "number",
            q: "Từ lúc khởi động, khoảng bao nhiêu giờ thì heap chạm trần của GC?",
            unit: "giờ",
            answer: 27.7,
            tolerance: 1.2,
            why: "Mỗi giờ thêm 50.000 mục × 1 KB ≈ 50 MB. Phần cố định 150 MB. Trần heap mặc định là 75% của 2 GB ≈ 1.536 MB. (1.536 − 150) / 50 ≈ 27,7 giờ. Khớp với triệu chứng “chết sau hơn một ngày”, nên nguyên nhân này đủ sức giải thích, không cần tìm thêm chỗ rò khác.",
            traps: [
              { value: 38, tolerance: 1.2, why: "Bạn lấy trần là cả 2 GB. Heap của GC trong container mặc định chỉ được 75%." },
              { value: 30.7, tolerance: 0.6, why: "Bạn quên 150 MB cố định đã chiếm sẵn từ đầu." },
            ],
          },
          {
            kind: "one",
            q: "Chỉ kịp đưa lên một bản vá nhỏ trong tối nay. Chọn cái nào?",
            options: [
              { t: "Viết lại regex và giới hạn độ dài từ khóa", ok: true, why: "Ba địa chỉ IP đã đủ làm service đứng hẳn, và ai cũng làm lại được bất cứ lúc nào. Bản vá này nhỏ, dễ test, không đổi hành vi với từ khóa thật." },
              { t: "Đặt trần cho số mục trong cache", why: "Cần làm, nhưng restart có chủ đích mỗi ngày giữ được tới tuần sau. Còn 27 giờ là đủ để làm cẩn thận." },
              { t: "Bỏ `lock`, đổi sang gọi catalog bất đồng bộ", why: "Đáng làm sớm nhưng là thay đổi lớn nhất trong ba cái, dễ sinh lỗi mới nếu làm vội trong đêm." },
              { t: "Tăng RAM của pod lên 4 GB", why: "Chỉ dời một trong ba triệu chứng thêm khoảng 30 giờ. Người tấn công vẫn làm CPU kẹt được." },
            ],
          },
        ],
        debrief: "Ba triệu chứng, ba nguyên nhân, cùng nằm trong một hàm. Hai bằng chứng `gc` và `catalog` nói đúng sự thật nhưng không phải nguyên nhân: GC chạy nhiều hơn là hậu quả của heap phình, catalog chậm là cú hích làm lộ thiết kế sai. Hãy tự hỏi: “nếu sửa thứ này thì triệu chứng có hết không?”",
      },
      {
        type: "csharp",
        title: "Sửa SuggestService",
        minutes: 65,
        brief: [
          "Đây là code thật của service. Viết lại phần thân, giữ nguyên `SuggestAsync(string)` và `CachedTerms`.",
          "Hành vi cần có:",
          "- Chuẩn hóa từ khóa trước khi dùng: bỏ khoảng trắng hai đầu, gộp nhiều khoảng trắng thành một dấu cách, đổi sang chữ thường (`ToLowerInvariant`). Catalog nhận từ khóa đã chuẩn hóa.",
          "- Từ khóa rỗng, dài quá 100 ký tự, hoặc có ký tự ngoài chữ, số, gạch dưới và khoảng trắng thì trả danh sách rỗng, không gọi catalog. Từ khóa xấu bị từ chối ngay.",
          "- Không chặn thread khi chờ catalog. Từ khóa này chậm không giữ từ khóa khác lại.",
          "- Nhiều người cùng hỏi một từ khóa chưa có thì chỉ gọi catalog một lần.",
          "- Catalog lỗi thì người hỏi nhận đúng exception của catalog; lần hỏi sau gọi lại.",
          "- Cache giữ tối đa 500 từ khóa. Đầy thì bỏ mục nào là tùy bạn, miễn là từ khóa vừa hỏi xong vẫn còn.",
        ],
        given: cs`public interface ICatalog
{
    Task<IReadOnlyList<string>> SearchAsync(string term);
}
`,
        starter: cs`using System.Text.RegularExpressions;

public class SuggestService(ICatalog catalog)
{
    private readonly Dictionary<string, IReadOnlyList<string>> _cache = new();

    public int CachedTerms { get { lock (_cache) return _cache.Count; } }

    public Task<IReadOnlyList<string>> SuggestAsync(string input)
    {
        if (!Regex.IsMatch(input, @"^(\w+\s*)+$"))
            return Task.FromResult<IReadOnlyList<string>>([]);

        lock (_cache)
        {
            if (!_cache.TryGetValue(input, out var hit))
                _cache[input] = hit = catalog.SearchAsync(input).Result;
            return Task.FromResult(hit);
        }
    }
}
`,
        tests: cs`using System.Collections.Concurrent;

Lab.Check("Các cách gõ khác nhau dùng chung một mục",
    "'iPhone', ' iphone ' và 'IPHONE' là một từ khóa. Chuẩn hóa trước khi tra cache và trước khi gọi catalog.",
    async () =>
    {
        var catalog = new FakeCatalog();
        var service = new SuggestService(catalog);
        foreach (var q in new[] { "Áo  Khoác", " áo khoác ", "ÁO KHOÁC", "áo\tkhoác" })
            Expect.Sequence(["áo khoác 1", "áo khoác 2"], await service.SuggestAsync(q), $"gợi ý cho '{q}'");
        Expect.Sequence(["áo khoác"], catalog.Calls, "các từ khóa catalog nhận được");
    });

Lab.Check("Từ khóa không hợp lệ không tới được catalog",
    "Rỗng, toàn khoảng trắng, có ký tự lạ hoặc dài quá 100 ký tự thì trả danh sách rỗng ngay.",
    async () =>
    {
        var catalog = new FakeCatalog();
        var service = new SuggestService(catalog);
        foreach (var q in new[] { "", "   ", "a;b", "<script>", new string('a', 101) })
            Expect.Equal(0, (await service.SuggestAsync(q)).Count, $"số gợi ý cho '{q}'");
        Expect.Equal(0, catalog.Calls.Count, "số lần gọi catalog");
    });

Lab.Check("300 từ khóa độc xong trong 4 giây",
    "Lượng tử lồng nhau (\\w+\\s*)+ có vô số cách chia một từ dài. Duyệt từng ký tự hoặc viết pattern không mơ hồ thì mỗi lần chỉ tốn vài micro giây.",
    async () =>
    {
        var service = new SuggestService(new FakeCatalog());
        for (var i = 0; i < 300; i++) Expect.Equal(0, (await service.SuggestAsync(new string('a', 40 + i % 50) + "!")).Count, "số gợi ý");
    }, timeoutMs: 4000);

Lab.Check("Chờ catalog mà không giữ thread, và không giữ từ khóa khác",
    "SuggestAsync phải trả về một task chưa xong ngay lập tức. Còn '.Result' hoặc còn 'lock' bao quanh lời gọi catalog thì lời gọi này đứng yên.",
    async () =>
    {
        var catalog = new FakeCatalog { Gate = new(TaskCreationOptions.RunContinuationsAsynchronously), GateTerm = "chậm" };
        var service = new SuggestService(catalog);
        try
        {
            var slow = await Task.Run(() => (Pending: service.SuggestAsync("chậm"), 0)).WaitAsync(TimeSpan.FromSeconds(3));
            Expect.False(slow.Pending.IsCompleted, "Catalog chưa trả lời mà task đã xong");
            Expect.Equal(2, (await Task.Run(() => service.SuggestAsync("nhanh")).WaitAsync(TimeSpan.FromSeconds(3))).Count, "gợi ý cho từ khóa khác");
            catalog.Gate.SetResult();
            Expect.Equal(2, (await slow.Pending).Count, "gợi ý của từ khóa chậm");
        }
        catch (TimeoutException) { Expect.Fail("Lời gọi bị chặn trong lúc catalog chưa trả lời"); }
        finally { catalog.Gate.TrySetResult(); }
    });

Lab.Check("16 người cùng hỏi, catalog nhận một lời gọi",
    "Kiểm tra rồi mới gọi là hai bước rời nhau. Cất Task đang chạy vào cache ngay từ đầu để người tới sau dùng chung.",
    async () =>
    {
        for (var round = 0; round < 10; round++)
        {
            var catalog = new FakeCatalog { SyncDelayMs = 5 };
            var service = new SuggestService(catalog);
            using var start = new Barrier(16);
            var tasks = new Task<IReadOnlyList<string>>[16];
            var threads = Enumerable.Range(0, 16).Select(i => new Thread(() => { start.SignalAndWait(); tasks[i] = service.SuggestAsync("tủ lạnh"); })).ToList();
            threads.ForEach(t => t.Start());
            threads.ForEach(t => t.Join());
            var all = await Task.WhenAll(tasks);
            Expect.True(all.All(r => r.Count == 2), "Ai cũng phải nhận đủ gợi ý");
            Expect.Equal(1, catalog.Calls.Count, $"số lần gọi catalog ở lượt {round + 1}");
        }
    });

Lab.Check("Catalog lỗi thì báo đúng lỗi và lần sau thử lại",
    "'.Result' bọc lỗi thành AggregateException. Còn Task lỗi mà để lại trong cache thì từ khóa đó hỏng tới khi restart.",
    async () =>
    {
        var catalog = new FakeCatalog { Failures = 1 };
        var service = new SuggestService(catalog);
        await Expect.ThrowsAsync<HttpRequestException>(() => service.SuggestAsync("tivi"), "lần hỏi khi catalog lỗi");
        Expect.Equal(2, (await service.SuggestAsync("tivi")).Count, "gợi ý ở lần hỏi sau");
    });

Lab.Check("3.000 từ khóa khác nhau, cache giữ tối đa 500",
    "Người dùng gõ gì cũng thành key, nên số key là vô hạn. Thêm mục mới thì phải bỏ bớt mục cũ, và mục vừa thêm phải còn.",
    async () =>
    {
        var catalog = new FakeCatalog();
        var service = new SuggestService(catalog);
        for (var i = 0; i < 3000; i++)
        {
            await service.SuggestAsync("sp " + i);
            Expect.AtMost(500, service.CachedTerms, $"số từ khóa trong cache sau {i + 1} từ");
        }
        var calls = catalog.Calls.Count;
        await service.SuggestAsync("sp 2999");
        Expect.Equal(calls, catalog.Calls.Count, "số lần gọi catalog khi hỏi lại từ khóa vừa hỏi");
        Expect.AtLeast(100, service.CachedTerms, "số từ khóa còn trong cache");
    });

Lab.Check("Dùng đồng thời với nhiều từ khóa vẫn đúng",
    "Dictionary và Queue thường không chịu được ghi đồng thời. Mọi thao tác sửa cache phải nằm trong một khóa ngắn, hoặc dùng collection an toàn với đa luồng.",
    async () =>
    {
        var service = new SuggestService(new FakeCatalog());
        await Task.WhenAll(Enumerable.Range(0, 8).Select(w => Task.Run(async () =>
        {
            for (var i = 0; i < 1500; i++)
            {
                var term = "t" + (i * 7 + w) % 900;
                Expect.Equal(term + " 1", (await service.SuggestAsync(term))[0], "gợi ý đầu tiên");
            }
        })));
        Expect.AtMost(500, service.CachedTerms, "số từ khóa trong cache");
    });

Lab.Done();

sealed class FakeCatalog : ICatalog
{
    readonly ConcurrentQueue<string> _calls = new();
    public IReadOnlyCollection<string> Calls => _calls;
    public TaskCompletionSource? Gate;
    public string? GateTerm;
    public int SyncDelayMs, Failures;

    public async Task<IReadOnlyList<string>> SearchAsync(string term)
    {
        _calls.Enqueue(term);
        if (SyncDelayMs > 0) Thread.Sleep(SyncDelayMs);
        await Task.Yield();
        if (Interlocked.Decrement(ref Failures) >= 0) throw new HttpRequestException("catalog lỗi");
        if (term == GateTerm) await Gate!.Task;
        return [term + " 1", term + " 2"];
    }
}
`,
        solution: cs`using System.Text;

public class SuggestService(ICatalog catalog)
{
    private const int MaxTerms = 500, MaxLength = 100;

    private readonly Dictionary<string, Task<IReadOnlyList<string>>> _cache = new();
    private readonly Queue<string> _order = new();   // thứ tự thêm vào, đầy thì bỏ từ đầu

    public int CachedTerms { get { lock (_cache) return _cache.Count; } }

    public Task<IReadOnlyList<string>> SuggestAsync(string input) =>
        Normalize(input) is { } term ? GetOrLoad(term) : Task.FromResult<IReadOnlyList<string>>([]);

    private Task<IReadOnlyList<string>> GetOrLoad(string term)
    {
        TaskCompletionSource<IReadOnlyList<string>> mine;
        lock (_cache)   // khóa ngắn: chỉ thao tác trong bộ nhớ, không gọi catalog ở đây
        {
            if (_cache.TryGetValue(term, out var flight)) return flight;
            mine = new(TaskCreationOptions.RunContinuationsAsynchronously);
            while (_cache.Count >= MaxTerms) _cache.Remove(_order.Dequeue());
            _cache[term] = mine.Task;
            _order.Enqueue(term);
        }
        _ = LoadAsync(term, mine);
        return mine.Task;
    }

    private async Task LoadAsync(string term, TaskCompletionSource<IReadOnlyList<string>> flight)
    {
        try
        {
            flight.SetResult(await catalog.SearchAsync(term));
        }
        catch (Exception ex)
        {
            Forget(term, flight.Task);   // gỡ trước khi báo lỗi, để lần hỏi sau được gọi lại
            flight.SetException(ex);
        }
    }

    private void Forget(string term, Task<IReadOnlyList<string>> flight)
    {
        lock (_cache)
        {
            if (!_cache.TryGetValue(term, out var current) || current != flight) return;
            _cache.Remove(term);
            var kept = _order.Where(t => t != term).ToList();
            _order.Clear();
            kept.ForEach(_order.Enqueue);
        }
    }

    // Duyệt một lượt, không có gì để thử lại
    private static string? Normalize(string input)
    {
        if (input.Length > MaxLength) return null;
        var text = new StringBuilder(input.Length);
        foreach (var c in input)
        {
            if (char.IsWhiteSpace(c)) { if (text.Length > 0 && text[^1] != ' ') text.Append(' '); }
            else if (char.IsLetterOrDigit(c) || c == '_') text.Append(char.ToLowerInvariant(c));
            else return null;
        }
        var term = text.ToString().TrimEnd();
        return term.Length > 0 ? term : null;
    }
}
`,
        hints: [
          "Làm theo thứ tự: chuẩn hóa và kiểm tra từ khóa, rồi đổi giá trị trong cache từ kết quả sang `Task`, cuối cùng mới tới giới hạn 500 mục. Chạy test sau mỗi bước.",
          "`lock` vẫn dùng được, miễn là bên trong chỉ có thao tác trên bộ nhớ. Gọi catalog sau khi đã ra khỏi `lock`.",
        ],
        debrief: "So bài của bạn với lời giải ở ba điểm: việc gọi catalog có nằm ngoài mọi khóa không, lúc lỗi có gỡ đúng mục của mình không, và khi đầy thì có chỗ nào giữ key mà quên bỏ không. Lời giải dùng `lock` ngắn thay cho `ConcurrentDictionary` vì phải sửa hai cấu trúc cùng lúc. Trong dự án thật, `HybridCache` làm thay phần single-flight và thời hạn; phần chuẩn hóa từ khóa vẫn là việc của bạn.",
      },
      {
        type: "steps",
        title: "Chứng minh là đã hết",
        minutes: 15,
        brief: [
          "Bản sửa đã chạy trên một pod. Đồng nghiệp gửi bạn bốn phép so sánh và muốn đóng sự cố ngay hôm nay.",
        ],
        evidence: [
          {
            id: "runs", key: true, title: "Bốn phép so sánh",
            body: `A. Pod mới (hôm nay, 2:00–3:00 sáng)    p99  60 ms    12 request/s
   Pod cũ  (hôm qua, 20:00–21:00)       p99 310 ms   240 request/s

B. Pod mới và pod cũ, cùng 20:00–21:00 hôm nay, load balancer chia đều
   Pod mới  p99  85 ms   240 request/s   trúng cache 71%
   Pod cũ   p99 305 ms   240 request/s   trúng cache 38%

C. Pod mới trên máy lập trình viên      p99   9 ms     1 request/s

D. Trung bình của pod mới 22 ms, trung bình của pod cũ 26 ms, cùng khung giờ`,
          },
          {
            id: "heap", key: true, title: "Heap của pod mới sau 3 giờ chạy",
            body: `Sau 1 giờ: 168 MB   Sau 2 giờ: 171 MB   Sau 3 giờ: 170 MB
CachedTerms: 500 từ phút thứ 4`,
          },
        ],
        steps: [
          {
            kind: "one",
            q: "Phép so sánh nào dùng được để nói “p99 đã giảm”?",
            options: [
              { t: "B: hai pod cùng giờ, cùng tải", ok: true, why: "Chỉ có phiên bản code khác nhau. Mọi thứ khác giống nhau nên chênh lệch là do bản sửa." },
              { t: "A: pod mới ban đêm, pod cũ giờ cao điểm", why: "Tải chênh 20 lần. Pod cũ chạy lúc 2 giờ sáng có khi cũng chỉ 60 ms." },
              { t: "C: đo trên máy lập trình viên", why: "Một request mỗi giây không tạo ra tranh chấp nào, mà tranh chấp chính là thứ cần kiểm." },
              { t: "D: so hai con số trung bình", why: "Trung bình che mất nhóm request chậm. Sự cố nằm ở p99." },
            ],
          },
          {
            kind: "number",
            q: "Theo phép so sánh dùng được, số lời gọi tới catalog mỗi giây trên một pod giảm còn khoảng bao nhiêu?",
            unit: "lời gọi/s",
            answer: 70,
            tolerance: 2,
            why: "Chỉ request trượt cache mới gọi catalog. Trước: 240 × (1 − 0,38) ≈ 149 lời gọi mỗi giây. Sau: 240 × (1 − 0,71) ≈ 70. Catalog nhẹ đi hơn một nửa nhờ chuẩn hóa từ khóa, dù cache nhỏ hơn trước rất nhiều.",
            traps: [
              { value: 170, tolerance: 3, why: "Đó là số request **trúng** cache. Catalog chỉ nhận phần trượt." },
              { value: 149, tolerance: 3, why: "Đó là số của pod cũ, với tỷ lệ trúng 38%." },
            ],
          },
          {
            kind: "many",
            q: "Trước khi đóng cả ba sự cố, còn thiếu bằng chứng nào?",
            options: [
              { t: "Pod mới chạy qua mốc 28 giờ mà heap vẫn đi ngang", ok: true, why: "Heap phẳng trong 3 giờ là dấu hiệu tốt, nhưng triệu chứng gốc xuất hiện sau hơn một ngày. Phải đi qua mốc đó." },
              { t: "Gửi lại đúng chuỗi tấn công vào pod mới và xem CPU", ok: true, why: "Chưa phép đo nào ở trên chạm tới từ khóa độc. Test tự động đã có, thêm một lần thử trên môi trường gần production là chắc." },
              { t: "Làm catalog chậm 3 giây ở môi trường thử và đo từ khóa đã có trong cache", ok: true, why: "Triệu chứng thứ ba chỉ lộ khi catalog chậm. Giờ cao điểm hôm nay catalog bình thường nên chưa kiểm được." },
              { t: "Đo lại thời gian khởi động của pod mới", why: "Không triệu chứng nào trong ba cái liên quan tới khởi động." },
              { t: "So số dòng code của bản cũ và bản mới", why: "Số dòng code không nói gì về việc sự cố còn hay hết." },
            ],
          },
        ],
        debrief: "Mỗi triệu chứng cần một phép thử riêng tái hiện đúng điều kiện sinh ra nó. Một biểu đồ p99 đẹp chỉ trả lời được một trong ba câu hỏi. Khi đóng sự cố, hãy ghi vào phiếu: triệu chứng, cách tái hiện, số đo trước, số đo sau.",
      },
    ],
  },
};
