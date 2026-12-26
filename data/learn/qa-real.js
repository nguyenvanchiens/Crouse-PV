// Đáp án và câu kiểm tra cho 35 câu "phỏng vấn thật". Cách soạn: docs/AUTHORING.md.
const cs = String.raw;

export default {
  qa: {
    "real-if-no-else": {
      answer: [
        "Không sai cú pháp, nhưng có rủi ro: các `if` đứng rời nhau đều được kiểm tra, nên nhiều nhánh có thể cùng chạy.",
        "Ví dụ xếp hạng khách: `if (total > 100) rank = \"Bạc\"; if (total > 500) rank = \"Vàng\";`. Tổng 600 thì cả hai chạy và nhánh sau ghi đè. Kết quả đúng nhờ may mắn về thứ tự; ai đó đảo hai dòng là khách Vàng thành Bạc mà không có lỗi nào báo. Khi các điều kiện loại trừ nhau, `else if` hoặc `switch` nói rõ ý đó, và bỏ được các phép kiểm tra thừa.",
        "Toàn `if` vẫn tốt khi mỗi nhánh `return` ngay, gọi là guard clause: kiểm tra dữ liệu sai thì thoát sớm, phần chính không bị lồng sâu. Tôi chọn theo ý muốn diễn đạt: chỉ một nhánh được chạy thì dùng `else if` hoặc `switch`, các việc độc lập thì dùng `if` rời.",
      ],
      code: cs`static string Rank(decimal total) => total switch
{
    > 500 => "Vàng",
    > 100 => "Bạc",
    _     => "Thường",   // trường hợp còn lại luôn có câu trả lời
};`,
      trap: "“Không sao, chạy vẫn đúng.” Câu hỏi này để xem bạn có nghĩ tới trường hợp hai điều kiện cùng đúng, hoặc không điều kiện nào đúng. Trả lời ngay mà không đưa ví dụ là bỏ lỡ.",
      followUp: "Tôi đi từ ngoài vào trong. Đầu tiên đảo điều kiện và thoát sớm: giỏ rỗng thì ném lỗi, đơn từ 500 nghìn thì `return 0`. Mỗi lần thoát sớm bớt được một tầng lồng. Phần còn lại thường là tra bảng theo vùng và cân nặng, viết bằng `switch` trên tuple: `(zone, weight) switch { (Zone.City, <= 2) => 20_000m, ... }`. Trước khi sửa, tôi viết vài test cho các mốc biên như đúng 2 kg và đúng 500 nghìn, để chắc chắn kết quả không đổi. Phí hay thay đổi thì đưa bảng giá ra database hoặc cấu hình.",
      check: {
        q: "Khách VIP mua đơn 600.000đ. `fee` cuối cùng là bao nhiêu?",
        code: cs`decimal fee = 30_000;
if (isVip) fee = 0;
if (total >= 500_000) fee = 15_000;
Console.WriteLine(fee);`,
        options: [
          { t: "15000", ok: true, why: "Cả hai điều kiện đều đúng nên cả hai dòng đều chạy, dòng sau ghi đè dòng trước. Khách VIP phải trả phí mà không có lỗi nào báo." },
          { t: "0", why: "Đây là điều nghiệp vụ mong muốn. Muốn vậy cần `else if`, hoặc `return` ngay khi là VIP." },
          { t: "30000", why: "Giá trị khởi tạo đã bị ghi đè, vì ít nhất một điều kiện đúng." },
          { t: "Tùy trình biên dịch tối ưu nhánh nào trước", why: "Các câu lệnh luôn chạy theo đúng thứ tự viết. Kết quả ổn định, chỉ là sai." },
        ],
      },
    },

    "real-float-search": {
      answer: [
        "Bẫy nằm ở phép so sánh: không dùng `==` với `double` hay `float`, mà so theo sai số `Math.Abs(a - b) < epsilon`.",
        "`double` lưu số ở dạng nhị phân nên 0.1 không biểu diễn chính xác được. `0.1 + 0.2` ra 0.30000000000000004, so `==` với 0.3 là false. Vì vậy `Array.IndexOf` có thể trả -1 dù nhìn thấy số đó trong mảng.",
        "Epsilon phải theo bài toán: đo chiều dài bằng mét thì 0.001 là hợp lý. Nếu là tiền thì tôi đổi sang `decimal`, so bằng được.",
        "Tôi hỏi lại hai điều trước khi viết: có nhiều vị trí khớp thì trả vị trí nào, không có thì trả gì. Mảng đã sắp xếp thì tìm nhị phân vị trí đầu tiên không nhỏ hơn `target - epsilon`, rồi kiểm tra phần tử đó.",
      ],
      code: cs`static int FindIndex(double[] values, double target, double epsilon = 1e-9)
{
    for (var i = 0; i < values.Length; i++)
        if (Math.Abs(values[i] - target) < epsilon) return i;
    return -1;   // không tìm thấy
}`,
      trap: "Viết vòng lặp với `==` rồi nói xong. Đây là câu bẫy, và người phỏng vấn thường gợi ý thêm bằng cách hỏi “0.1 cộng 0.2 bằng bao nhiêu”.",
      followUp: "`decimal` lưu số theo cơ số 10, nên 0,1 hay 19,99 được biểu diễn chính xác, và cộng mười lần 0,1 ra đúng 1. Với `double`, cộng mười lần 0,1 ra 0.9999999999999999, lệch một chút mỗi phép tính, cộng cả triệu giao dịch là sai sổ. `decimal` chậm hơn vì tính bằng phần mềm, nhưng tính tiền hiếm khi là nút thắt, còn sai một đồng thì phải đối soát. `decimal` vẫn phải làm tròn khi chia, ví dụ chia ba, nên cần quy định phần lẻ dồn vào đâu.",
      check: {
        q: "Hệ thống bản đồ lưu tọa độ dạng `double`. Cần kiểm tra hai điểm có trùng nhau trong phạm vi 1 mét không, tọa độ tính bằng mét và có giá trị cỡ vài triệu. Epsilon nào hợp lý?",
        options: [
          { t: "Theo yêu cầu nghiệp vụ: khoảng cách nhỏ hơn 1 mét", ok: true, why: "Epsilon là sai số mà bài toán chấp nhận, ở đây đã cho sẵn là 1 mét. Nó cũng lớn hơn nhiều so với sai số biểu diễn ở cỡ số này." },
          { t: "`double.Epsilon`, vì đó là hằng số có sẵn cho việc này", why: "`double.Epsilon` là số dương nhỏ nhất biểu diễn được, khoảng 5e-324. Dùng nó thì gần như giống hệt so `==`." },
          { t: "Luôn dùng `1e-15`, vì `double` có khoảng 15 chữ số", why: "15 chữ số là tính trên toàn bộ con số. Với giá trị vài triệu, hai số kề nhau đã cách nhau cỡ 1e-10 đến 1e-9, nên ngưỡng này cũng giống `==`." },
          { t: "Không cần, đổi cả hai sang `decimal` rồi so `==`", why: "Hai lần đo cùng một điểm vẫn lệch vài centimet. Đổi kiểu không làm hai phép đo bằng nhau." },
        ],
      },
    },

    "real-greedy-knapsack": {
      answer: [
        "Không. Chọn tham lam theo doanh thu có thể bỏ lỡ tổ hợp tốt hơn. Phản ví dụ với tuần 40 giờ: khách A 100 triệu cần 40 giờ, B và C mỗi khách 60 triệu cần 20 giờ. Cách kia chọn A được 100 triệu, trong khi B cộng C được 120 triệu.",
        "Đây là bài toán cái túi 0/1: mỗi khách chọn hoặc không, tổng giờ không vượt giới hạn, tổng doanh thu lớn nhất. Tôi giải bằng quy hoạch động: `best[h]` là doanh thu cao nhất với tối đa `h` giờ. Xét từng khách, chọn giữa bỏ qua và nhận. Độ phức tạp O(n × W), W là số giờ.",
        "Sắp theo doanh thu trên mỗi giờ khá hơn nhưng vẫn là xấp xỉ, chỉ đúng tuyệt đối khi được làm dở một khách và hưởng theo tỷ lệ.",
      ],
      code: cs`static long MaxRevenue((int Hours, long Revenue)[] clients, int limit)
{
    var best = new long[limit + 1];
    foreach (var (hours, revenue) in clients)
        for (var h = limit; h >= hours; h--)      // đi ngược để mỗi khách chỉ chọn một lần
            best[h] = Math.Max(best[h], best[h - hours] + revenue);
    return best[limit];
}`,
      trap: "Sửa thành “sắp theo doanh thu trên giờ” rồi khẳng định là tối ưu. Đây là cái bẫy thứ hai, và interviewer có sẵn phản ví dụ cho nó.",
      followUp: "Chạy tốt. Một tuần 40 giờ là 2.400 phút, nên bảng có 2.401 ô, nhân 10.000 khách là khoảng 24 triệu phép tính, cỡ vài chục đến vài trăm mili giây. Bộ nhớ chỉ cần một mảng 2.401 phần tử. Quy hoạch động gặp khó khi W rất lớn, ví dụ tính bằng giây cho cả năm, hoặc thời gian là số thực. Lúc đó làm tròn đơn vị, dùng nhánh cận, hoặc chấp nhận lời giải tham lam gần đúng. Ngoài đời, doanh thu ước lượng vốn đã sai số lớn, nên lời giải gần đúng thường đủ dùng.",
      check: {
        q: "Tuần 10 giờ. Khách X: 6 giờ, 66 triệu. Khách Y: 5 giờ, 50 triệu. Khách Z: 5 giờ, 50 triệu. Chọn tham lam theo doanh thu mỗi giờ được bao nhiêu, và tối ưu là bao nhiêu?",
        options: [
          { t: "Tham lam 66 triệu, tối ưu 100 triệu", ok: true, why: "X có tỷ lệ cao nhất, 11 triệu mỗi giờ, nên được chọn trước và còn 4 giờ, không đủ cho Y hay Z. Bỏ X, chọn Y và Z thì dùng trọn 10 giờ." },
          { t: "Cả hai đều là 100 triệu", why: "Tham lam theo tỷ lệ chọn X trước, và khi đó không còn đủ giờ cho cả Y lẫn Z." },
          { t: "Tham lam 106 triệu, tối ưu 106 triệu", why: "Đây là khi được làm dở: X trọn 6 giờ cộng 4 trên 5 của Y là 40 triệu. Mỗi khách ở đây chỉ chọn hoặc bỏ." },
          { t: "Tham lam 116 triệu, tối ưu 116 triệu", why: "X cộng Y cần 11 giờ, vượt quá giới hạn 10 giờ." },
        ],
      },
    },

    "real-iqueryable-fpt": {
      answer: [
        "`IQueryable` giữ một expression tree để EF Core dịch sang SQL và chạy ở database. `IEnumerable` chạy LINQ bằng delegate, trong RAM của ứng dụng. Chọn sai thì kết quả vẫn đúng nhưng kéo cả bảng về.",
        "Điểm tinh vi là kiểu của biến quyết định. `IEnumerable<Order> q = db.Orders;` rồi `q.Where(...).Take(20)` thì SQL gửi đi là `SELECT` toàn bảng, lọc và lấy 20 dòng ở ứng dụng. Gọi `ToList` hay `AsEnumerable` quá sớm cũng vậy. Trên máy dev 100 dòng thì không ai thấy; lên production 5 triệu dòng thì hết RAM.",
        "Cả hai đều deferred: chưa chạy cho tới khi duyệt, `ToList` hoặc `Count`. Tôi giữ `IQueryable` cho tới khi lọc, sắp xếp, phân trang và `Select` xong, rồi mới `ToListAsync`. Muốn chắc thì xem log SQL.",
      ],
      code: cs`IQueryable<Order> q = db.Orders.Where(o => o.Status == "Paid");
var page = await q.OrderByDescending(o => o.Id).Take(20)
    .Select(o => new { o.Id, o.Total })
    .ToListAsync();          // tới đây mới gửi đúng một câu SQL`,
      trap: "“`IQueryable` nhanh hơn `IEnumerable`.” Không phải kiểu nào nhanh hơn, mà là công việc chạy ở đâu. Với dữ liệu đã nằm trong RAM thì `IEnumerable` là đúng.",
      followUp: "Cả hai, và tôi nghiêng về rủi ro. Ưu điểm là tầng trên ghép thêm lọc, phân trang mà vẫn ra một câu SQL. Rủi ro là truy vấn thật bị rải khắp nơi: ai cũng có thể thêm điều kiện không dịch được sang SQL, duyệt hai lần thành hai truy vấn, hoặc duyệt sau khi `DbContext` đã dispose. Test bằng mock lại không phát hiện, vì LINQ trên list chạy khác. Tôi trả về DTO đã `ToListAsync`, nhận tham số lọc và phân trang rõ ràng. Nếu cần linh hoạt thật sự thì để handler dùng thẳng `DbContext`.",
      check: {
        q: "`GetPaid()` trả về `IEnumerable<Order>`, thân là `return db.Orders.Where(o => o.Status == \"Paid\");`. Bảng có 1 triệu đơn, 400.000 đơn đã trả. Gọi `GetPaid().OrderBy(o => o.Id).Take(10).ToList()` thì bao nhiêu dòng đi qua mạng?",
        options: [
          { t: "400.000", ok: true, why: "`Where` nằm trong method, gọi trên `IQueryable` nên vào SQL. `OrderBy` và `Take` gọi trên `IEnumerable` nên chạy trong RAM, sau khi mọi đơn đã trả được đọc về." },
          { t: "10", why: "Chỉ đúng nếu method trả về `IQueryable<Order>`. Kiểu trả về đã cắt chuỗi dịch sang SQL tại đó." },
          { t: "1 triệu", why: "`Where` được gọi trước khi đổi sang `IEnumerable`, nên phần lọc vẫn nằm trong SQL." },
          { t: "0, vì truy vấn chưa được thực thi", why: "`ToList()` ở cuối duyệt kết quả, nên truy vấn được chạy tại đó." },
        ],
      },
    },

    "real-union-join": {
      answer: [
        "JOIN ghép theo chiều ngang: thêm cột từ bảng khác, dựa trên điều kiện khớp. UNION nối theo chiều dọc: chồng dòng của hai truy vấn lên nhau.",
        "Ví dụ JOIN: đơn hàng kèm tên khách. Ví dụ UNION: danh sách email từ bảng khách hàng và bảng nhà cung cấp. UNION yêu cầu hai truy vấn có cùng số cột, kiểu tương thích theo thứ tự; tên cột lấy từ truy vấn đầu.",
        "`UNION` loại dòng trùng nên phải sắp xếp hoặc băm toàn bộ kết quả. `UNION ALL` giữ nguyên, nhanh hơn. Tôi mặc định dùng `UNION ALL`, chỉ dùng `UNION` khi thật sự muốn bỏ trùng. Lưu ý là `UNION` bỏ cả dòng trùng nằm trong cùng một truy vấn, không riêng gì trùng giữa hai bên.",
      ],
      code: `SELECT Email, 'customer' AS Source FROM Customers
UNION ALL
SELECT Email, 'supplier' FROM Suppliers;`,
      trap: "“Dùng `UNION` cho chắc, khỏi bị trùng.” Nó có thể xóa mất dữ liệu thật: hai lần nạp 100.000đ cùng ngày trông giống hệt nhau nếu không chọn cột mã giao dịch.",
      followUp: "`UNION ALL`. Hai giao dịch giống hệt nhau về số tiền và ngày có thể là hai giao dịch thật, `UNION` sẽ nuốt mất một và tổng tiền sai. Tôi thêm một cột ghi nguồn, `'old_a' AS Source`, cùng mã giao dịch gốc, để đối chiếu và tránh đụng mã giữa hai hệ thống. Nếu nghi có giao dịch được ghi ở cả hai nơi thì xử lý trùng bằng quy tắc nghiệp vụ rõ ràng, ví dụ cùng mã tham chiếu ngân hàng. Xong thì so số dòng và tổng tiền trước và sau khi gộp.",
      check: {
        q: "Bảng A có hai lần nạp giống hệt nhau: (`An`, 100). Bảng B có một dòng (`An`, 100). Truy vấn dưới trả về tổng bao nhiêu?",
        code: `SELECT SUM(Amount) FROM (
  SELECT Name, Amount FROM A
  UNION
  SELECT Name, Amount FROM B
) t;`,
        options: [
          { t: "100", ok: true, why: "`UNION` gộp mọi dòng giống nhau thành một, kể cả hai dòng cùng nằm trong bảng A. Đổi sang `UNION ALL` thì ra 300." },
          { t: "200", why: "Đây là khi chỉ bỏ dòng trùng giữa A và B. `UNION` bỏ trùng trên toàn bộ kết quả, kể cả trong nội bộ A." },
          { t: "300", why: "Đây là kết quả của `UNION ALL`, giữ nguyên cả ba dòng." },
          { t: "Lỗi, vì hai bảng có dòng trùng nhau", why: "Dòng trùng không gây lỗi. Chỉ số cột khác nhau hoặc kiểu không tương thích mới lỗi." },
        ],
      },
    },

    "real-circular-json": {
      answer: [
        "Vì hai entity trỏ vào nhau. Serializer đi từ `Order` sang `Customer`, rồi sang `Orders`, lại gặp chính `Order` đó, cứ thế cho tới khi vượt độ sâu cho phép và ném lỗi. Kể cả bạn chỉ `Include` khách hàng, EF cũng tự nối ngược danh sách `Orders` lại.",
        "Cách đúng là không trả entity. Tôi `Select` sang DTO chỉ gồm trường màn hình cần: vòng lặp biến mất, câu SQL gọn hơn, và không lộ cột nhạy cảm như giá vốn.",
        "`ReferenceHandler.IgnoreCycles` thay chỗ lặp bằng null, `Preserve` thêm `$id`, `$ref` mà frontend khó đọc. Cả hai chỉ để chữa cháy: entity vẫn lộ ra ngoài, đổi tên cột là vỡ API, và lazy loading đang bật thì serializer kéo cả database theo.",
      ],
      code: cs`app.MapGet("/orders/{id:int}", async (int id, ShopDb db) =>
    await db.Orders.Where(o => o.Id == id)
        .Select(o => new { o.Id, o.Total, CustomerName = o.Customer.Name })
        .FirstOrDefaultAsync() is { } dto ? Results.Ok(dto) : Results.NotFound());`,
      trap: "“Thêm `[JsonIgnore]` vào `Customer.Orders` là xong.” Hết lỗi ở endpoint này, nhưng endpoint khác cần danh sách đơn của khách lại không có. Entity bắt đầu phải phục vụ cả JSON lẫn database.",
      followUp: "Với truy vấn đọc, tôi viết tay `Select`: compiler kiểm tra được, tìm nơi dùng một trường được, và chỉ lấy cột cần. Thư viện mapping đáng dùng khi có rất nhiều cặp kiểu gần giống nhau. Nhược điểm là đổi tên trường thì lỗi tới lúc chạy mới lộ, trừ khi có test cấu hình. AutoMapper từ tháng 7/2025 dùng giấy phép kép, công ty phải kiểm tra điều kiện trước. Nếu muốn tự động, thư viện dùng source generator như Mapperly báo lỗi ngay lúc build.",
      check: {
        q: "`Order` và `Customer` trỏ vào nhau. Đồng đội sửa lỗi vòng lặp bằng `ReferenceHandler.IgnoreCycles`. Gọi API lấy một đơn (đã `Include` khách hàng), JSON trả về trông thế nào?",
        options: [
          { t: "`{\"Id\":1,\"Customer\":{\"Name\":\"An\",\"Orders\":[null]}}`", ok: true, why: "Chỗ gặp lại chính đơn đó được ghi là null, nhưng mảng `Orders` vẫn còn. Client nhận một mảng có phần tử null, rất dễ gây lỗi phía họ." },
          { t: "`{\"Id\":1,\"Customer\":{\"Name\":\"An\"}}`", why: "`IgnoreCycles` không bỏ hẳn property. Muốn JSON gọn như vậy thì phải dùng DTO." },
          { t: "`{\"$id\":\"1\",\"Id\":1,\"Customer\":{\"$id\":\"2\"}}`", why: "Các khóa `$id` và `$ref` là của `ReferenceHandler.Preserve`." },
          { t: "`{\"Id\":1,\"Customer\":null}`", why: "`Customer` không phải chỗ lặp. Vòng lặp chỉ khép lại khi gặp `Order` lần thứ hai." },
        ],
      },
    },

    "real-fake-data": {
      answer: [
        "Tôi viết dữ liệu demo bằng code, để trong source control, và có một lệnh đưa môi trường về trạng thái ban đầu.",
        "Phần dữ liệu: dùng thư viện Bogus để sinh tên, địa chỉ, ngày tháng trông thật. Đặt seed ngẫu nhiên cố định để lần nào cũng ra cùng dữ liệu. Phần quan trọng khi demo thì viết tay theo kịch bản, ví dụ đúng một đơn đang trễ hạn và một khách VIP.",
        "Phần reset, tùy cỡ dữ liệu: nhỏ thì xóa và tạo lại database rồi seed; muốn nhanh thì Respawn xóa sạch dữ liệu giữ schema; lớn thì restore từ bản backup hoặc database snapshot. Tôi gắn nó vào pipeline, khách tự bấm được, và hẹn giờ chạy mỗi đêm.",
        "Không chép dữ liệu thật của khách sang, kể cả đã che tên, vì vẫn dễ suy ngược ra người thật.",
      ],
      code: cs`Randomizer.Seed = new Random(2026);        // cùng seed, cùng dữ liệu
var customers = new Faker<Customer>("vi")
    .RuleFor(c => c.Name, f => f.Name.FullName())
    .RuleFor(c => c.Phone, f => f.Phone.PhoneNumber("09########"))
    .Generate(200);`,
      trap: "“Copy database production sang rồi xóa cột số điện thoại.” Tên, địa chỉ, lịch sử mua vẫn là dữ liệu cá nhân được pháp luật bảo vệ, và môi trường demo thường lỏng hơn production nhiều.",
      followUp: "Đừng dùng `Add` rồi `SaveChanges` từng dòng. Sinh dữ liệu theo luồng và đẩy bằng `SqlBulkCopy`, thường chỉ mất vài chục giây cho một triệu dòng nhỏ. Có thể sinh thẳng trong SQL bằng `GENERATE_SERIES` của SQL Server 2022. Tạo index sau khi nạp sẽ nhanh hơn. Quan trọng hơn tốc độ là phân bố: nếu mỗi khách đều có đúng 10 đơn thì kết quả đo sẽ đẹp giả. Cần vài khách có hàng chục nghìn đơn như ngoài đời. Sinh xong thì backup lại, lần sau chỉ restore.",
      check: {
        q: "Kịch bản demo nói “khách có đơn đặt hôm qua sẽ hiện cảnh báo”. Dữ liệu seed ghi cứng ngày `2026-03-01`. Tuần sau demo thì không còn cảnh báo nào. Sửa thế nào?",
        options: [
          { t: "Tính ngày theo lúc reset, ví dụ hôm nay trừ 1", ok: true, why: "Dữ liệu demo phải đúng tương đối với ngày chạy. Seed cố định cho phần ngẫu nhiên, còn mốc thời gian thì lấy theo ngày reset." },
          { t: "Đổi seed ngẫu nhiên mỗi lần reset", why: "Seed khác cho dữ liệu khác, nhưng ngày ghi cứng vẫn là ngày cũ. Còn mất luôn tính lặp lại." },
          { t: "Trước mỗi buổi demo, sửa ngày bằng tay trong database", why: "Sẽ có buổi quên. Lần reset kế tiếp cũng ghi đè mất phần sửa tay." },
          { t: "Chép dữ liệu thật mới nhất từ production sang", why: "Vi phạm nguyên tắc không dùng dữ liệu thật, và cũng không chắc có đúng tình huống cần demo." },
        ],
      },
    },

    "real-sonarqube": {
      answer: [
        "SonarQube là công cụ phân tích tĩnh: đọc mã nguồn mà không chạy, rồi báo bug tiềm ẩn, lỗ hổng bảo mật, code khó bảo trì, code lặp, và hiển thị độ phủ test do công cụ khác đo.",
        "Cách dùng có hiệu quả là gắn vào CI. Mỗi pull request được quét, không đạt quality gate thì không merge được. Ngưỡng áp cho code mới, ví dụ độ phủ từ 80% và không có lỗi nghiêm trọng nào, thay vì bắt dọn hết code cũ.",
        "Nó bổ sung chứ không thay code review: nó thấy biến có thể null, không thấy công thức tính thuế sai. Chưa có SonarQube thì .NET đã có sẵn Roslyn analyzer: bật `AnalysisLevel`, `TreatWarningsAsErrors` và `.editorconfig` là đã chặn được nhiều lỗi ngay lúc build.",
      ],
      trap: "“Team em có SonarQube” rồi dừng. Câu hỏi là dùng thế nào. Quét mà không chặn merge, không ai xem báo cáo, thì có cũng như không.",
      followUp: "Không tắt, mà đổi cách áp dụng. Chốt mốc hiện tại, quality gate chỉ xét code mới, nên 800 lỗi cũ không chặn ai. Sau đó lọc trong 800 lỗi ra nhóm bảo mật và bug nghiêm trọng, thường chỉ vài chục, và đưa vào kế hoạch sửa. Quy tắc nào báo sai nhiều hoặc cả đội không đồng ý thì tắt riêng quy tắc đó, có ghi lý do. Phần còn lại sửa dần: đụng tới file nào thì dọn file đó. Mỗi tháng nhìn con số một lần để thấy nó giảm.",
      check: {
        q: "Quality gate đòi độ phủ 80% cho code mới. Một pull request bị chặn ở 62%, và đồng đội thêm test gọi mọi method nhưng không có `Assert` nào để qua. Bạn phản hồi gì?",
        options: [
          { t: "Yêu cầu test phải kiểm tra kết quả thật", ok: true, why: "Độ phủ chỉ cho biết dòng nào đã chạy qua. Test không có assert vẫn xanh khi code tính sai, nên con số 80% trở thành vô nghĩa." },
          { t: "Đồng ý merge, vì quality gate đã xanh", why: "Gate là mức tối thiểu máy kiểm được. Phần máy không thấy chính là việc của người review." },
          { t: "Hạ ngưỡng xuống 60% để mọi người khỏi đối phó", why: "Ngưỡng không phải vấn đề ở đây. Test rỗng vẫn sẽ xuất hiện ở mốc 60%." },
          { t: "Bỏ đo độ phủ, vì con số nào cũng lách được", why: "Con số vẫn hữu ích để tìm vùng chưa có test. Cần thêm review, không cần bỏ công cụ." },
        ],
      },
    },

    "real-tree-table": {
      answer: [
        "Tôi bắt đầu bằng adjacency list, bảng có cột `ParentId`, và chỉ đổi khi đọc cây con trở thành nút thắt. Có bốn phương án, khác nhau ở chỗ trả giá lúc đọc hay lúc ghi.",
        "**Adjacency list**: đơn giản, chuyển nhánh chỉ sửa một dòng; lấy cả cây con cần recursive CTE. **Materialized path**: lưu `/1/4/9/`, tìm cây con bằng `LIKE '/1/4/%'` dùng được index; chuyển nhánh phải sửa đường dẫn của mọi con cháu.",
        "**Closure table**: lưu mọi cặp tổ tiên và con cháu, đọc rất nhanh, ghi phức tạp và nhiều dòng. SQL Server còn có kiểu `hierarchyid`, giống materialized path nhưng nén gọn.",
        "Danh mục vài nghìn dòng, đọc nhiều mà ít sửa: `ParentId` kèm cache cả cây trong bộ nhớ thường là đủ.",
      ],
      code: `WITH Tree AS (
    SELECT Id, ParentId, Name FROM Categories WHERE Id = @rootId
    UNION ALL
    SELECT c.Id, c.ParentId, c.Name
    FROM Categories c JOIN Tree t ON c.ParentId = t.Id
)
SELECT * FROM Tree;`,
      trap: "Tạo cột `Level1Id`, `Level2Id`, `Level3Id`, hoặc viết vòng lặp C# query từng cấp. Cách đầu gãy khi có cấp thứ tư, cách sau là N+1.",
      followUp: "Adjacency list chịu tốt nhất: chuyển nhánh chỉ là một câu `UPDATE ParentId`. Materialized path và `hierarchyid` phải cập nhật mọi con cháu trong nhánh; nhánh vài trăm dòng thì ổn, vài trăm nghìn thì khóa lâu. Closure table phải xóa rồi thêm lại các cặp tổ tiên của cả nhánh. Dù chọn cách nào cũng phải chặn việc kéo một nhánh vào chính con cháu của nó, nếu không cây thành vòng tròn và CTE chạy mãi tới giới hạn đệ quy. Kiểm tra và cập nhật nên nằm trong cùng transaction.",
      check: {
        q: "Bảng dùng materialized path. Danh mục 4 có đường dẫn `/1/4/`. Cần lấy mọi con cháu của nó, không lẫn danh mục khác. Điều kiện nào đúng và dùng được index trên `Path`?",
        options: [
          { t: "`Path LIKE '/1/4/%' AND Path <> '/1/4/'`", ok: true, why: "Tiền tố cố định nên index tìm thẳng tới được. Dấu `/` ở cuối giúp không lẫn với danh mục 40 hay 41." },
          { t: "`Path LIKE '%/4/%' AND Path <> '/1/4/'`", why: "Kết quả đúng, nhưng bắt đầu bằng `%` nên phải quét toàn bộ index." },
          { t: "`Path LIKE '/1/4%' AND Path <> '/1/4/'`", why: "Thiếu dấu `/` nên lấy nhầm cả `/1/40/` và `/1/41/7/`." },
          { t: "`Path = '/1/4/' OR ParentId = 4`", why: "Chỉ ra chính nó và con trực tiếp, thiếu cháu chắt ở các cấp sâu hơn." },
        ],
      },
    },

    "real-eav": {
      answer: [
        "Đây là mô hình EAV. Khai báo nhanh lúc đầu, nhưng trả giá ở mọi truy vấn về sau, nên tôi không dùng nó chỉ để khỏi tạo cột.",
        "Mất kiểu và ràng buộc: giá trị nào cũng là chuỗi, database không ngăn được `\"abc\"` trong trường tuổi, không khóa ngoại, không NOT NULL. Truy vấn khổ: lọc theo ba thuộc tính là ba lần tự join hoặc pivot, khó index và chậm khi dữ liệu lớn.",
        "Nó chỉ hợp khi thuộc tính thật sự động, do người dùng tự định nghĩa lúc chạy. Ngay cả lúc đó, tôi chọn cột JSON trước: cột chung như tên, giá là cột thật; phần riêng của từng loại nằm trong một cột JSON. PostgreSQL có `jsonb`, SQL Server có kiểu `json` từ bản 2025, EF Core map được sang object.",
      ],
      code: cs`public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public decimal Price { get; set; }              // cột thật, có index
    public ProductSpecs Specs { get; set; } = new();  // cột JSON
}
// OnModelCreating
b.Entity<Product>().ComplexProperty(p => p.Specs, s => s.ToJson());   // EF Core 10`,
      trap: "Chê EAV mà không nói khi nào nó chấp nhận được, hoặc không đưa phương án thay thế. Người ta hỏi cả ba phần, và phần thay thế mới cho thấy kinh nghiệm.",
      followUp: "JSON chịu tốt hơn, với điều kiện có index đúng. EAV phải tự join năm lần trên bảng thuộc tính, vốn là 2 triệu nhân số thuộc tính, có thể vài chục triệu dòng. PostgreSQL với `jsonb` và GIN index lọc nhiều thuộc tính bằng một điều kiện `@>`. Ở SQL Server, tạo computed column từ `JSON_VALUE` rồi đánh index cho các thuộc tính hay lọc nhất. Nếu người dùng lọc tùy ý, kèm đếm số lượng theo từng giá trị như trang thương mại điện tử, thì đẩy sang công cụ tìm kiếm như Elasticsearch, còn database giữ dữ liệu gốc.",
      check: {
        q: "Bảng nhân viên có 40 trường, cố định theo hợp đồng lao động: ngày sinh, lương, phòng ban… Đồng đội muốn dùng bảng `name/type/value` cho đỡ khai báo. Bạn chọn gì?",
        options: [
          { t: "Tạo cột thật cho cả 40 trường đã biết", ok: true, why: "Các trường đã biết trước và ít đổi. Cột thật cho kiểu, ràng buộc, khóa ngoại tới phòng ban, và truy vấn lương đơn giản." },
          { t: "Một cột JSON chứa cả 40 trường cho linh hoạt", why: "Tốt hơn EAV, nhưng vẫn bỏ mất ràng buộc và khóa ngoại trong khi không có gì là động ở đây." },
          { t: "Dùng `name/type/value` nhưng thêm index cho cột name", why: "Index không trả lại kiểu và ràng buộc. Lấy một nhân viên vẫn phải ghép 40 dòng." },
          { t: "Dùng `name/type/value`, kiểm tra kiểu ở tầng ứng dụng", why: "Import, script sửa dữ liệu và ứng dụng khác đều đi vòng qua lớp kiểm tra đó." },
        ],
      },
    },

    "real-bulk-insert": {
      answer: [
        "1.000 dòng thì `AddRange` rồi `SaveChanges` một lần là đủ. 1 triệu dòng thì bỏ EF, dùng `SqlBulkCopy`.",
        "Điều cần tránh là gọi `SaveChanges` trong vòng lặp: mỗi dòng một lượt đi database và một transaction. Gọi một lần thì EF Core tự gom nhiều câu INSERT vào một lượt gửi, tất cả trong một transaction.",
        "Với 1 triệu dòng, `SqlBulkCopy` đẩy dữ liệu theo luồng, không qua change tracker, nhanh hơn rất nhiều. PostgreSQL có `COPY` tương đương. Cần xử lý ở phía SQL thì truyền table-valued parameter vào procedure.",
        "Tôi chia lô khoảng 5.000 đến 10.000 dòng để không giữ khóa quá lâu, và nạp vào bảng tạm trước, kiểm tra xong mới chuyển sang bảng chính.",
      ],
      code: cs`using var bulk = new SqlBulkCopy(connection)
{
    DestinationTableName = "staging.Orders",
    BatchSize = 10_000,
    EnableStreaming = true,
};
await bulk.WriteToServerAsync(reader, ct);   // IDataReader đọc thẳng từ file`,
      trap: "“Dùng `AddRangeAsync` cho nhanh.” Bản `Async` không nhanh hơn, vì lúc này chưa có gì gửi xuống database. Thời gian nằm ở `SaveChanges`.",
      followUp: "Nạp vào bảng staging trước, mỗi dòng có mã lần import và số thứ tự trong file. Hỏng ở dòng 600.000 thì bảng chính chưa bị đụng tới. Chạy lại thì xóa staging của lần import đó rồi nạp lại từ đầu, hoặc tiếp từ dòng lớn nhất đã có. Chuyển sang bảng chính bằng câu `INSERT ... WHERE NOT EXISTS` theo khóa nghiệp vụ, kèm unique constraint để chạy hai lần cũng không trùng. Ghi trạng thái từng lần import vào một bảng riêng để biết đang ở bước nào.",
      check: {
        q: "Import 20.000 dòng chạy 4 phút. Code như dưới. Thay đổi nào giảm thời gian nhiều nhất mà ít sửa nhất?",
        code: cs`foreach (var row in rows)
{
    db.Customers.Add(Map(row));
    await db.SaveChangesAsync();
}`,
        options: [
          { t: "Đưa `SaveChangesAsync` ra sau vòng lặp", ok: true, why: "20.000 transaction rút còn một, và EF tự gom nhiều lệnh vào mỗi lượt gửi. Nhiều dòng hơn nữa thì chia lô vài nghìn." },
          { t: "Đổi `Add` thành `AddAsync` để không chặn thread", why: "`AddAsync` chỉ cần cho vài bộ sinh khóa đặc biệt. Số lượt đi database vẫn là 20.000." },
          { t: "Chạy vòng lặp bằng `Parallel.ForEachAsync` trên cùng `db`", why: "`DbContext` không thread-safe, sẽ ném `InvalidOperationException` hoặc hỏng dữ liệu theo dõi." },
          { t: "Bọc cả vòng lặp trong một transaction duy nhất", why: "Bớt chi phí commit, nhưng vẫn 20.000 lượt đi về, và giữ khóa suốt thời gian import." },
        ],
      },
    },

    "real-cascade-dropdown": {
      answer: [
        "Tôi đo trước khi đề xuất, vì có ba chỗ có thể chậm: câu truy vấn, dung lượng JSON trả về, và trình duyệt vẽ hàng nghìn `option`. Tab Network cho biết ngay phần nào chiếm thời gian.",
        "Dù chậm ở đâu, dropdown 5.000 dòng cũng không ai dùng được. Đề xuất chính: đổi sang ô tìm kiếm có gợi ý. Gõ từ hai ký tự thì gọi API, trả 20 kết quả, có debounce khoảng 300 ms.",
        "Phía server: chỉ trả `id` và `tên`, có index theo danh mục và tên, giới hạn số dòng ngay trong SQL. Danh mục ít đổi thì cache vài phút.",
        "Với khách, tôi nói bằng lợi ích: “gõ ba chữ là ra sản phẩm, thay vì cuộn qua 5.000 dòng”, kèm một bản demo nhỏ.",
      ],
      code: cs`app.MapGet("/categories/{id:int}/products", async (int id, string? q, ShopDb db) =>
    await db.Products
        .Where(p => p.CategoryId == id && (q == null || p.Name.StartsWith(q)))
        .OrderBy(p => p.Name).Take(20)
        .Select(p => new { p.Id, p.Name })
        .ToListAsync());`,
      trap: "Nhảy thẳng vào “thêm index” hoặc “thêm Redis”. Nếu thời gian nằm ở việc trình duyệt vẽ 5.000 dòng thì hai cách đó không thay đổi gì.",
      followUp: "Giữ hình dáng dropdown nhưng đổi cách nạp: bấm vào thì hiện 20 sản phẩm hay dùng nhất, cuộn tới đâu tải tới đó, và có ô gõ để lọc ngay bên trong. Người dùng cũ vẫn thao tác như trước. Nếu ngay cả vậy cũng không được, chỉ áp dụng cho danh mục quá 200 sản phẩm, còn lại giữ nguyên. Tôi đề nghị cho một nhóm nhỏ dùng thử một tuần rồi hỏi ý kiến, vì số liệu và phản hồi thuyết phục hơn tranh luận.",
      check: {
        q: "Tab Network cho thấy: server trả lời sau 80 ms, tải xong 1,2 MB JSON sau 300 ms, nhưng dropdown đứng hình 4 giây rồi mới bấm được. Nên làm gì trước?",
        options: [
          { t: "Giảm số dòng đưa vào giao diện, dùng ô tìm kiếm", ok: true, why: "Hơn 3 giây nằm ở trình duyệt đang dựng hàng nghìn phần tử. Chỉ giảm số phần tử mới có tác dụng." },
          { t: "Thêm index cho cột `CategoryId` trong bảng sản phẩm", why: "Server đã trả lời trong 80 ms. Có nhanh gấp đôi cũng chỉ bớt 40 ms." },
          { t: "Cache danh sách sản phẩm trên Redis ở phía server", why: "Cùng lý do: phần server vốn không chậm." },
          { t: "Bật nén gzip hoặc brotli cho response JSON", why: "Giảm được một phần của 300 ms tải về, còn 4 giây dựng giao diện vẫn nguyên." },
        ],
      },
    },

    "real-excel-report": {
      answer: [
        "Tôi tách nó thành một job chạy theo lịch, không dính vào request web. Có bốn phần: lịch, tạo file, gửi, và ghi vết.",
        "Lịch: Hangfire hoặc Quartz.NET, hay CronJob của Kubernetes nếu đã có. Nhiều instance thì scheduler dùng chung storage, để mỗi kỳ chỉ một nơi chạy.",
        "Tạo file: ClosedXML mã mở, dễ dùng nhưng giữ cả file trong RAM. EPPlus từ bản 5 phải mua giấy phép khi dùng thương mại. Vài trăm nghìn dòng thì ghi theo luồng bằng `OpenXmlWriter`.",
        "Gửi: lưu file vào blob storage, email chứa link có hạn và phải đăng nhập, vì file lớn hay bị chặn và báo cáo có số liệu nhạy cảm. Mỗi lần chạy ghi một dòng gồm kỳ báo cáo, người nhận, trạng thái; retry nhìn vào đó để không gửi trùng.",
      ],
      trap: "Dùng `Timer` trong ứng dụng web. IIS tắt app khi rảnh thì báo cáo không gửi, còn chạy ba instance thì mỗi admin nhận ba email.",
      followUp: "Hai vấn đề riêng. Thứ nhất là không làm phiền giờ cao điểm: dời việc tổng hợp sang 3 giờ sáng, 8 giờ chỉ gửi file đã có. Thứ hai là giảm 20 phút: xem execution plan, đọc từ read replica hoặc kho báo cáo, và tổng hợp dần theo ngày vào một bảng riêng, để báo cáo tuần chỉ cộng bảy dòng thay vì quét lại hàng triệu đơn. Nếu khách cần số liệu tới sát 8 giờ thì tổng hợp phần tới nửa đêm trước, rồi cộng thêm phần từ nửa đêm tới lúc gửi.",
      check: {
        q: "Job gửi báo cáo cho 50 admin. Gửi tới người thứ 30 thì dịch vụ email lỗi, Hangfire tự chạy lại job từ đầu. Thiết kế nào tránh được chuyện 30 người đầu nhận hai lần?",
        options: [
          { t: "Lưu trạng thái từng người nhận, chạy lại chỉ gửi phần thiếu", ok: true, why: "Có khóa theo kỳ báo cáo và người nhận thì chạy lại bao nhiêu lần cũng được. Tách mỗi người thành một job nhỏ cũng theo ý này." },
          { t: "Tắt retry tự động để job không chạy lại lần nào nữa", why: "Hết gửi trùng, nhưng 20 người sau không nhận được gì cho tới khi có ai để ý." },
          { t: "Bọc cả vòng gửi 50 email trong một transaction của database", why: "Rollback không thu hồi được email đã gửi đi. Transaction chỉ quản được dữ liệu trong database." },
          { t: "Bắt mọi exception và coi như đã gửi xong để job luôn thành công", why: "Job xanh nhưng 20 người không nhận được, và không còn dấu vết để biết." },
        ],
      },
    },

    "real-linq-vs-sql": {
      answer: [
        "I start with LINQ and switch only when measurement tells me to. Nói gọn: tôi đo trước, rồi mới đổi.",
        "Đầu tiên tôi xem SQL thật bằng `ToQueryString()` hoặc log, rồi xem execution plan. Nhiều câu LINQ chậm chỉ vì `Include` thừa, thiếu index hoặc N+1, sửa ngay trong LINQ được.",
        "Tôi viết SQL tay khi LINQ không diễn đạt được, hoặc sinh SQL kém: window function, CTE đệ quy, hint, báo cáo gộp nhiều bảng. EF Core vẫn hỗ trợ an toàn: `FromSql`, `SqlQuery`, `ExecuteSql` tự biến giá trị nội suy thành tham số. Đường đọc phức tạp thì Dapper cũng tốt.",
        "Cái giá là đổi tên cột thì compiler không báo, câu lệnh dính vào một loại database. Vì vậy mỗi câu SQL tay cần một integration test.",
      ],
      code: cs`var top = await db.Database.SqlQuery<TopRow>($"""
    SELECT CustomerId, Id, Total FROM (
        SELECT CustomerId, Id, Total,
               ROW_NUMBER() OVER (PARTITION BY CustomerId ORDER BY Total DESC) AS rn
        FROM Orders WHERE CreatedAt >= {from}) t
    WHERE rn <= 3
    """).ToListAsync(ct);   // {from} thành tham số, không phải nối chuỗi`,
      trap: "“SQL thuần luôn nhanh hơn nên việc quan trọng thì viết SQL.” Cùng một câu SQL thì database chạy như nhau, dù EF sinh ra hay bạn gõ. Khác biệt nằm ở câu lệnh, không ở công cụ.",
      followUp: "Tôi hạn chế. Quy tắc nghiệp vụ trong procedure khó unit test, khó review cùng code, và phiên bản dễ lệch giữa các môi trường. Quy tắc bị chia đôi giữa C# và SQL là tệ nhất, vì không ai biết sửa ở đâu. Tôi chấp nhận procedure cho việc xử lý tập dữ liệu lớn ngay tại database, như chốt sổ cuối tháng, nơi kéo hàng triệu dòng về ứng dụng là vô lý. Khi đó procedure nằm trong source control, deploy qua migration và có integration test.",
      check: {
        q: "Hai dòng dưới khác nhau thế nào khi `status` là `x' OR 1=1 --` do người dùng gõ vào?",
        code: cs`db.Orders.FromSql($"SELECT * FROM Orders WHERE Status = {status}");
db.Orders.FromSqlRaw($"SELECT * FROM Orders WHERE Status = '{status}'");`,
        options: [
          { t: "Dòng đầu an toàn, dòng sau trả về toàn bộ bảng", ok: true, why: "`FromSql` nhận chuỗi nội suy và đổi giá trị thành tham số. `FromSqlRaw` nhận chuỗi đã ghép xong, nên phần người dùng gõ trở thành câu lệnh." },
          { t: "Cả hai đều an toàn, vì EF Core luôn dùng tham số", why: "EF chỉ tạo được tham số khi còn thấy giá trị rời. Với `FromSqlRaw`, C# đã ghép chuỗi xong trước khi EF nhận." },
          { t: "Cả hai đều bị SQL injection, vì đều dùng chuỗi `$`", why: "Nhìn giống nhau, nhưng tham số của `FromSql` có kiểu `FormattableString`, giữ riêng phần giá trị." },
          { t: "Dòng đầu lỗi cú pháp vì thiếu nháy đơn quanh giá trị", why: "Không cần nháy, vì ở đó là tham số `@p0`. Tự thêm nháy mới làm sai." },
        ],
      },
    },

    "real-duplicate-source": {
      answer: [
        "First, I define what “duplicate” means, then I ask the data owner before deleting anything. Tức là không tự ý xóa.",
        "Trùng thường là trùng theo khóa nghiệp vụ: cùng mã số thuế, dù tên viết khác nhau. So cả dòng sẽ bỏ sót phần lớn.",
        "Trong luồng đồng bộ, tôi nạp tất cả vào bảng tạm, tìm nhóm trùng, cho phần sạch đi tiếp và đưa phần trùng vào bảng chờ đối chiếu, kèm báo cáo cho chủ dữ liệu. Giữ bản ghi nào, mới nhất hay đầy đủ nhất, là quyết định của nghiệp vụ; tôi chỉ đề xuất.",
        "Phía đích, unique constraint trên khóa nghiệp vụ và upsert, để chạy lại mười lần vẫn ra một kết quả. Mỗi bản ghi lưu mã gốc ở nguồn để truy ngược được.",
      ],
      code: `-- Nhóm trùng theo mã số thuế đã làm sạch, đưa ra bảng chờ
SELECT TaxCodeNorm, COUNT(*) AS Copies
FROM staging.Customers
WHERE TaxCodeNorm <> ''
GROUP BY TaxCodeNorm
HAVING COUNT(*) > 1;`,
      trap: "“Dùng `DISTINCT` là hết trùng.” `DISTINCT` chỉ bỏ dòng giống hệt nhau. Hai dòng cùng mã số thuế mà khác số điện thoại vẫn lọt, và đó mới là trường hợp khó.",
      followUp: "Coi trùng lặp là chuyện bình thường, không phải sự cố. Mỗi lần gọi đều đi qua lớp làm sạch: chuẩn hóa khóa, bỏ trùng trong lô, upsert theo khóa nghiệp vụ, phần mập mờ vào hàng chờ. Lưu nguyên response gốc để chạy lại khi quy tắc đổi. Đo tỷ lệ trùng mỗi ngày và cảnh báo khi tăng đột ngột, vì đó thường là dấu hiệu đối tác vừa đổi gì đó. Quy tắc giữ bản ghi nào được nghiệp vụ duyệt và viết ra. Con số đo được cũng là bằng chứng khi đàm phán lại với đối tác.",
      check: {
        q: "Import khách hàng, khóa nghiệp vụ là mã số thuế. Hai worker cùng xử lý hai file có chung một mã. Mỗi worker kiểm tra “chưa có thì thêm”, vẫn sinh ra hai khách trùng. Chặn chắc chắn bằng cách nào?",
        options: [
          { t: "Unique index trên cột mã số thuế trong database", ok: true, why: "Chỉ database thấy được cả hai worker cùng lúc; worker đến sau gặp lỗi trùng thì chuyển sang cập nhật. Kiểm tra trong code luôn có khoảng hở giữa lúc đọc và lúc ghi." },
          { t: "Kiểm tra hai lần liên tiếp trước khi thêm vào bảng", why: "Hai worker vẫn có thể cùng kiểm tra xong trước khi bên nào kịp ghi." },
          { t: "Dùng `lock` trong C# quanh đoạn kiểm tra và thêm mới", why: "`lock` chỉ có tác dụng trong một tiến trình. Hai worker ở hai máy không thấy khóa của nhau." },
          { t: "Mỗi đêm chạy một job tìm và xóa các bản ghi trùng", why: "Trùng vẫn xảy ra và gây lỗi suốt cả ngày. Xóa tự động còn có thể mất bản ghi đang được tham chiếu." },
        ],
      },
    },

    "real-unicode-normalize": {
      answer: [
        "Vì cùng một chữ “ễ” có hai cách lưu trong Unicode. NFC là một ký tự dựng sẵn. NFD là chữ “e” cộng hai dấu rời. Nhìn y hệt nhau, nhưng “Nguyễn” dạng NFC dài 6 `char`, dạng NFD dài 8, nên `==` ra false và `WHERE Name = ...` có thể không khớp.",
        "Dữ liệu từ nhiều nguồn hay lẫn hai dạng, ví dụ tên file trên macOS thường ở dạng tách.",
        "Tôi chọn NFC làm chuẩn cho cả hệ thống: gọi `Normalize(NormalizationForm.FormC)` ở cửa vào, trước khi lưu, và chuẩn hóa cả từ khóa tìm kiếm. Dữ liệu cũ thì chạy script sửa một lần, nhớ kiểm tra trùng phát sinh. Test phải có cả hai dạng, viết bằng mã `\\u0301` cho rõ, vì mắt không phân biệt được.",
      ],
      code: cs`var a = "Nguyễn".Normalize(NormalizationForm.FormC);
var b = a.Normalize(NormalizationForm.FormD);
Console.WriteLine($"{a.Length} {b.Length} {a == b}");              // 6 8 False
Console.WriteLine(a == b.Normalize(NormalizationForm.FormC));      // True`,
      trap: "“Do font chữ hoặc encoding UTF-8 sai.” Cả hai chuỗi đều là UTF-8 hợp lệ. Dùng `ToLower()` hay `Trim()` cũng không giúp gì.",
      followUp: "Làm ở database nếu nó hỗ trợ, vì tìm kiếm phải dùng được index. SQL Server có collation không phân biệt dấu, ví dụ `Vietnamese_100_CI_AI`; PostgreSQL có extension `unaccent`. Cách kiểm soát tốt hơn là thêm cột `NameSearch` lưu sẵn bản không dấu, viết thường, có index, và từ khóa cũng xử lý y như vậy. Bẫy riêng của tiếng Việt: chữ “đ” không phải “d” cộng dấu, nên tách dấu bằng NFD xong vẫn còn “đ”, phải thay tay. Kết quả khớp đúng dấu nên xếp lên trước.",
      check: {
        q: "Bạn viết hàm bỏ dấu: chuyển sang NFD rồi bỏ mọi ký tự thuộc loại `NonSpacingMark`. Đưa vào “Đặng Nguyễn” thì ra gì?",
        options: [
          { t: "`Đang Nguyen`", ok: true, why: "“ặ” và “ễ” tách được thành chữ gốc cộng dấu. “Đ” là một chữ cái riêng trong Unicode, không tách được, nên phải `Replace('Đ', 'D')` và `Replace('đ', 'd')`." },
          { t: "`Dang Nguyen`", why: "Đây là kết quả mong muốn. Thiếu bước thay “Đ” thì tìm “dang” sẽ không ra khách họ Đặng." },
          { t: "`Đặng Nguyễn`", why: "Sẽ như vậy nếu quên chuyển sang NFD, vì ở dạng NFC không có dấu rời để bỏ." },
          { t: "`ang Nguyen`", why: "Chỉ dấu rời bị bỏ. “Đ” là chữ cái nên không bị xóa." },
        ],
      },
    },

    "real-release-dll": {
      answer: [
        "Về kỹ thuật thì thay mỗi `libA.dll` được, nếu thay đổi tương thích nhị phân: chỉ sửa thân method, không đổi chữ ký public, không xóa member. Trên thực tế tôi vẫn build và deploy cả gói từ một commit.",
        "Có ba trường hợp thay mỗi DLL là sai. Đổi `const`: giá trị cũ đã được chép vào DLL gọi nó. Đổi chữ ký, kể cả chỉ thêm tham số tùy chọn: DLL khác ném `MissingMethodException`. Hạ version của assembly: .NET từ chối nạp bản thấp hơn bản được yêu cầu. Riêng .NET Framework với assembly có strong name còn đòi đúng version, hoặc phải có binding redirect.",
        "Deploy cả gói thì biết chắc production đang chạy commit nào, và rollback chỉ là đưa lại gói trước. Tiết kiệm vài MB không đáng đổi lấy một server chạy tổ hợp DLL chưa ai test.",
      ],
      code: cs`// libA, bản cũ
public static int Calc(int x) => x * 5;
// libA, bản mới: build lại thì mọi nơi vẫn biên dịch được,
// nhưng DLL chưa build lại sẽ ném MissingMethodException
public static int Calc(int x, bool vat = false) => x * 8;`,
      trap: "“Các DLL khác không đổi code nên chắc chắn không ảnh hưởng.” Câu hỏi có vế “trường hợp nào là sai”, và `const` là đáp án họ chờ.",
      followUp: "Exception nói thẳng tên method và chữ ký đang tìm. Tôi so chữ ký đó với `libA.dll` đang nằm trên server, mở bằng ILSpy. Thường là method đã đổi tham số hoặc kiểu trả về, còn DLL gọi nó được build với bản cũ. Kiểm tra thêm version và ngày của file, vì có khi server còn sót bản cũ ở thư mục khác. Xử lý ngay bằng cách rollback cả gói. Sau đó sửa gốc: pipeline deploy trọn bộ từ một lần build, hoặc giữ lại overload cũ khi cần tương thích.",
      check: {
        q: "Bạn sửa bug làm tròn trong thân `Tax.Round(decimal)`, cùng chữ ký. Trong cùng lần sửa, bạn đổi `public const decimal Vat = 0.10m` thành `0.08m`. Chỉ chép `Tax.dll` mới lên server. `Billing.dll` cũ dùng cả hai. Kết quả?",
        options: [
          { t: "Làm tròn theo bản mới, thuế vẫn tính 10%", ok: true, why: "Lời gọi method tìm tới `Tax.dll` lúc chạy nên thấy code mới. Hằng số thì đã được chép vào `Billing.dll` khi biên dịch, nên vẫn là 0.10." },
          { t: "Cả làm tròn lẫn thuế đều theo bản mới", why: "Chỉ đúng khi `Billing.dll` được build lại, hoặc `Vat` là `static readonly`." },
          { t: "Cả làm tròn lẫn thuế đều theo bản cũ", why: "Thân method không bị chép sang DLL gọi nó. Phần làm tròn chạy code mới ngay." },
          { t: "Ném `MissingMethodException` khi gọi `Round`", why: "Chữ ký của `Round` không đổi nên vẫn tìm thấy." },
        ],
      },
    },

    "real-third-party-bug": {
      answer: [
        "Tôi đi theo thứ tự: chứng minh lỗi nằm ở thư viện, hiểu điều kiện gây lỗi, tìm cách sống chung, rồi báo cho tác giả.",
        "Lỗi thỉnh thoảng mới có thì phải bắt được trạng thái lúc nó xảy ra: log đủ tham số ở chỗ gọi, hoặc `dotnet-dump` thu dump khi có exception. Có đầu vào rồi, tôi dựng một project nhỏ chỉ gọi thư viện đó với đúng dữ liệu ấy. Nhiều khi bước này lộ ra là mình dùng sai, ví dụ chia sẻ object không thread-safe.",
        "Đọc code bên trong: bật Source Link nếu gói có hỗ trợ, không thì mở bằng ILSpy. Đồng thời tìm trong issue tracker và changelog, vì bản mới có thể đã sửa.",
        "Khắc phục tạm bằng một wrapper, nên chỗ né lỗi nằm gọn một nơi và gỡ ra dễ khi có bản vá.",
      ],
      trap: "Bọc `try/catch` rồi bỏ qua exception. Lỗi biến khỏi log, nhưng dữ liệu của lần gọi đó sai hoặc mất, và lần sau không còn dấu vết.",
      followUp: "Ba câu hỏi: thư viện quan trọng cỡ nào, có lỗ hổng bảo mật chưa vá không, và thay thì đụng bao nhiêu chỗ. Đang ổn, không có lỗ hổng, dùng ở một góc nhỏ thì giữ, nhưng bọc sau interface của mình để sẵn đường thay. Có lỗi phải sửa mà giấy phép cho phép thì fork, chấp nhận từ đó mình là người bảo trì. Thư viện nằm ở luồng chính, hoặc đã có CVE, thì lên kế hoạch thay, chuyển từng phần sau interface. Quyết định này nên ghi vào ADR kèm thời điểm xem lại.",
      check: {
        q: "Thư viện PDF ném `NullReferenceException` khoảng 1 lần trên 5.000, chỉ khi tải cao. Chạy lại đúng tài liệu đó ở máy dev, một luồng, thì không bao giờ lỗi. Giả thuyết nào nên kiểm tra trước?",
        options: [
          { t: "Nhiều request đang dùng chung một object", ok: true, why: "Phụ thuộc vào tải mà không phụ thuộc dữ liệu là dấu hiệu của tranh chấp giữa các luồng. Kiểm tra lifetime khi đăng ký DI, rồi chạy song song trong project tái hiện." },
          { t: "Tài liệu PDF đầu vào bị hỏng cấu trúc bên trong", why: "Nếu do dữ liệu thì chạy lại đúng tài liệu đó phải lỗi, kể cả ở máy dev." },
          { t: "Máy dev và server dùng hai phiên bản thư viện khác nhau", why: "Đáng kiểm tra và nhanh, nhưng lệch phiên bản thường gây lỗi đều đặn, không phải 1 trên 5.000 khi tải cao." },
          { t: "Server thiếu RAM nên thư viện nhận về null", why: ".NET thiếu bộ nhớ thì ném `OutOfMemoryException`, không trả về null." },
        ],
      },
    },

    "real-version-conflict": {
      answer: [
        "Tôi tìm xem ai kéo phiên bản nào, rồi chốt một phiên bản duy nhất ở chỗ dễ thấy.",
        "NuGet chỉ chọn một bản cho mỗi gói. Khai báo gần project nhất thắng; cùng khoảng cách thì lấy bản thấp nhất thỏa mọi ràng buộc. Bị hạ xuống dưới mức yêu cầu thì có NU1605, vượt khoảng cho phép thì có NU1608. Nhiều đội bỏ qua đúng những dòng cảnh báo này.",
        "Xem cây phụ thuộc bằng `dotnet list package --include-transitive`, hoặc `dotnet nuget why`. Sau đó ghim bản cao hơn bằng một `PackageReference` trực tiếp. Solution nhiều project thì dùng Central Package Management trong `Directory.Packages.props`.",
        ".NET hiện đại không cần binding redirect như .NET Framework: bản cao hơn được chấp nhận. Nhưng nếu bản cao đã bỏ method mà thư viện kia cần thì vẫn vỡ lúc chạy, nên phải chạy test.",
      ],
      code: `<!-- Directory.Packages.props -->
<PropertyGroup>
  <ManagePackageVersionsCentrally>true</ManagePackageVersionsCentrally>
  <CentralPackageTransitivePinningEnabled>true</CentralPackageTransitivePinningEnabled>
</PropertyGroup>
<ItemGroup>
  <PackageVersion Include="Newtonsoft.Json" Version="13.0.3" />
</ItemGroup>`,
      trap: "“Xóa `bin`, `obj` rồi build lại.” Đôi khi hết vì lý do khác, nhưng không trả lời được vì sao xung đột, và lỗi quay lại ở máy khác.",
      followUp: "Theo thứ tự ưu tiên: tìm bản mới hơn của một trong hai thư viện để cả hai gặp nhau ở cùng major. Không có thì thay một trong hai. Bắt buộc giữ cả hai thì nạp riêng bằng `AssemblyLoadContext`, mỗi bên một bản, nhưng không truyền được object kiểu của thư viện đó qua lại, vì hai kiểu trùng tên từ hai bản là hai kiểu khác nhau. Cách dễ vận hành hơn là tách phần cần bản cũ ra một tiến trình riêng, gọi qua HTTP hoặc hàng đợi.",
      check: {
        q: "Project tham chiếu trực tiếp `Json.Lib 12.0`. Gói `Reports` vừa thêm cần `Json.Lib >= 13.0`. Restore báo NU1605. Nên làm gì?",
        options: [
          { t: "Nâng tham chiếu trực tiếp lên 13.0 rồi chạy lại test", ok: true, why: "Khai báo trực tiếp luôn thắng nên đang ép `Reports` dùng bản 12. Nâng lên 13 thỏa cả hai, còn test để bắt thay đổi phá vỡ giữa hai major." },
          { t: "Thêm NU1605 vào `NoWarn` để build qua được", why: "`Reports` chạy với bản 12 mà nó không hỗ trợ. Lỗi dời từ lúc build sang lúc chạy." },
          { t: "Thêm binding redirect từ 12 lên 13 vào `app.config`", why: "Binding redirect thuộc về .NET Framework. .NET hiện đại không đọc nó, và output cũng chỉ có một bản DLL." },
          { t: "Chép tay cả hai bản `Json.Lib.dll` vào thư mục output", why: "Hai file trùng tên không nằm chung một thư mục được, và runtime mặc định chỉ nạp một bản." },
        ],
      },
    },

    "real-ip-whitelist": {
      answer: [
        "Hằng ngày team làm việc với bản giả của service, còn kiểm thử thật thì đi qua một máy ở Mỹ có IP cố định. Không ai phát triển trên production.",
        "Đầu tiên hỏi đối tác hai câu: có sandbox không giới hạn IP không, và có nhận thêm IP cho môi trường thử không. Nhiều khi câu trả lời là có và mọi thứ đơn giản hẳn.",
        "Nếu không: dựng staging ở region Mỹ, đi ra internet qua NAT gateway có IP tĩnh, xin đối tác whitelist IP đó. Từ Việt Nam, team vào mạng ấy bằng VPN hoặc bastion.",
        "Phần code nằm sau interface `IPartnerClient`. Máy dev và CI chạy với WireMock trả lại response đã ghi từ service thật, kể cả lỗi và timeout. Bộ test tích hợp thật chạy mỗi đêm từ staging để phát hiện đối tác đổi định dạng.",
      ],
      trap: "“Dùng VPN miễn phí để giả IP Mỹ.” Dữ liệu của khách đi qua máy chủ của người lạ, và có thể vi phạm hợp đồng với đối tác. Câu này kiểm tra cả ý thức bảo mật.",
      followUp: "Chịu được, nếu ngay từ đầu mọi lưu lượng ra đều đi qua một điểm. Các instance nằm trong mạng riêng, đi ra qua NAT gateway có một IP tĩnh, nên thêm bao nhiêu instance đối tác vẫn chỉ thấy một địa chỉ. Điểm yếu là NAT chỉ có một IP nên phải để ý sẵn sàng: dùng dịch vụ NAT quản lý sẵn và giữ địa chỉ IP tách khỏi máy, để thay máy không mất IP. Production và staging nên có thỏa thuận riêng, vì dùng chung một IP thì lỗi ở staging có thể khiến đối tác chặn cả production.",
      check: {
        q: "API chạy 4 instance ở region Mỹ, mỗi instance có IP public riêng và đổi khi scale. Đối tác chỉ whitelist một IP. Khoảng ba phần tư lời gọi bị từ chối. Sửa thế nào?",
        options: [
          { t: "Cho mọi instance đi ra qua chung một NAT gateway", ok: true, why: "NAT gateway có IP tĩnh, nên đối tác thấy một địa chỉ duy nhất dù bên trong có bao nhiêu instance, và scale không làm đổi IP." },
          { t: "Đặt load balancer phía trước cả bốn instance", why: "Load balancer nhận lưu lượng đi vào. Lời gọi từ instance đi ra ngoài vẫn mang IP của từng instance." },
          { t: "Thêm retry để lời gọi rơi trúng instance được phép", why: "Retry chạy trên chính instance đó nên IP không đổi. Chỉ làm đối tác thấy nhiều request lạ hơn." },
          { t: "Gửi header `X-Forwarded-For` với IP đã whitelist", why: "Tường lửa xét IP của kết nối. Nếu đối tác tin header này thì hệ thống của họ có lỗ hổng, và bạn đang lợi dụng nó." },
        ],
      },
    },

    "real-sso": {
      answer: [
        "Tôi tách phần đăng nhập ra một Identity Provider riêng, hai web trở thành client của nó qua OpenID Connect.",
        "Luồng chạy: người dùng vào web A, chưa đăng nhập nên được chuyển sang IdP, đăng nhập, quay về với một mã dùng một lần. Web A đổi mã lấy token rồi tạo cookie phiên của riêng mình. Khi sang web B, trình duyệt lại được chuyển tới IdP, nhưng IdP đã có phiên nên trả mã ngay, không hỏi mật khẩu. Hai web không chia sẻ cookie với nhau.",
        "Chọn IdP: khách dùng Microsoft 365 thì Entra ID; tự vận hành thì Keycloak hoặc OpenIddict; Duende IdentityServer cần mua giấy phép. Dùng Authorization Code kèm PKCE, redirect URI khai báo chính xác từng địa chỉ.",
        "Deploy: đưa web ít người dùng lên trước, và thống nhất cách ghép tài khoản cũ của hai hệ thống.",
      ],
      code: cs`builder.Services.AddAuthentication(o =>
{
    o.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme;
    o.DefaultChallengeScheme = OpenIdConnectDefaults.AuthenticationScheme;
})
.AddCookie()
.AddOpenIdConnect(o =>
{
    o.Authority = "https://login.khach.vn";
    o.ClientId = "web-a";
    o.ClientSecret = builder.Configuration["Oidc:Secret"];
    o.ResponseType = "code";      // Authorization Code, PKCE bật sẵn
});`,
      trap: "“Dùng chung một cookie hoặc truyền JWT qua URL.” Cookie không đi qua hai domain khác nhau, còn token trên URL thì nằm lại trong lịch sử trình duyệt và log.",
      followUp: "Không cần viết lại app. Nếu sửa được code, tôi thêm middleware OpenID Connect của OWIN (Katana), thay trang đăng nhập Forms bằng việc chuyển sang IdP, và dựng lại cùng loại principal mà code cũ đang đọc qua `User.Identity`. Bảng người dùng cũ giữ lại để ghép tài khoản với `sub` của IdP. Nếu app không sửa được, đặt trước nó một reverse proxy đã đăng nhập với IdP rồi truyền danh tính qua header, và chặn mọi đường vào app không qua proxy, nếu không ai cũng giả được header đó.",
      check: {
        q: "SSO đã chạy. Người dùng bấm Đăng xuất ở web A, sang web B vẫn thấy mình đang đăng nhập. Nguyên nhân và cách sửa?",
        options: [
          { t: "A chỉ xóa cookie của mình; cần đăng xuất cả ở IdP", ok: true, why: "Có ba phiên độc lập: A, B và IdP. Phải gọi đăng xuất ở IdP, và IdP báo cho các app khác bằng front-channel hoặc back-channel logout." },
          { t: "Cookie của A và B khác domain; cần gộp chung về một domain", why: "Chung domain không làm hai cookie thành một. Đây còn là bước lùi, vì SSO không cần chia sẻ cookie." },
          { t: "Token sống quá lâu; giảm thời hạn access token xuống 1 phút", why: "Phiên của B dựa vào cookie của B, không tự mất theo access token. Người dùng vẫn thấy mình đăng nhập." },
          { t: "Thiếu PKCE nên mã đăng nhập cũ vẫn dùng lại được", why: "PKCE bảo vệ bước đổi mã lấy token, không liên quan tới đăng xuất." },
        ],
      },
    },

    "real-oracle-reporting": {
      answer: [
        "Tôi không cho website báo cáo chạm trực tiếp vào ERP. Mỗi đêm chép dữ liệu cần thiết sang một kho riêng trên SQL Server, website chỉ đọc kho đó.",
        "Lý do: một câu tổng hợp nặng có thể làm chậm ERP đang vận hành công ty. Tài khoản đọc Oracle là read-only, chạy ngoài giờ, chỉ lấy phần thay đổi từ lần trước.",
        "Kho báo cáo dựng theo mô hình sao: bảng doanh thu ở giữa, xung quanh là ngày, sản phẩm, chi nhánh. Team quen .NET và SQL Server nên vận hành được ngay.",
        "Phần hiển thị, tôi đề nghị thử Power BI trước, chỉ tự viết màn hình nào công cụ không đáp ứng. Mỗi báo cáo ghi rõ “số liệu tới 23:59 hôm qua”, và quyền xem theo chi nhánh. Bước đầu làm đúng một báo cáo, đối chiếu số với kế toán, rồi mới mở rộng.",
      ],
      trap: "“Dùng EF Core với provider Oracle, query thẳng ERP cho nhanh.” Làm nhanh thật, tới sáng thứ Hai cả ban giám đốc mở báo cáo và nhân viên không nhập được đơn.",
      followUp: "Chỉ thay phần doanh thu, không thay cả kho. Hỏi lại trước: 5 phút dùng để quyết định gì, và mấy chỉ số cần như vậy. Kỹ thuật thì lấy phần thay đổi mỗi 5 phút, dựa vào cột thời gian cập nhật có index, hoặc dùng change data capture đọc từ log của Oracle để không tạo tải truy vấn. Nếu ERP có bản standby chỉ đọc thì lấy từ đó, sau khi kiểm tra giấy phép. Màn hình doanh thu tách riêng và ghi thời điểm cập nhật, các báo cáo khác vẫn chạy hằng đêm. Phải đo tải lên ERP trước và sau khi bật.",
      check: {
        q: "Job đêm lấy các đơn có `UpdatedAt` lớn hơn lần chạy trước. Sau một tháng, tổng doanh thu trong kho cao hơn ERP một chút. Kiểm tra thấy có đơn đã bị xóa hẳn trong ERP. Khắc phục thế nào?",
        options: [
          { t: "Định kỳ so danh sách mã đơn giữa hai bên", ok: true, why: "Dòng bị xóa không còn `UpdatedAt` để job nhìn thấy. Phải đối chiếu khóa, hoặc đọc sự kiện xóa bằng change data capture." },
          { t: "Chạy job mỗi giờ thay vì mỗi đêm để bắt kịp thay đổi", why: "Chạy dày hơn vẫn không thấy dòng đã biến mất. Lỗi nằm ở cách phát hiện, không ở tần suất." },
          { t: "Trừ đi một tỷ lệ cố định cho khớp với số của kế toán", why: "Con số khớp hôm nay, sai ngày mai, và không ai giải thích được khi bị hỏi." },
          { t: "Đổi `UpdatedAt` sang `CreatedAt` để không sót đơn nào", why: "Còn bỏ sót thêm các đơn được sửa sau khi tạo. Đơn bị xóa vẫn không được phát hiện." },
        ],
      },
    },

    "real-1k-concurrent": {
      answer: [
        "Tôi không hứa “chịu được” trước khi đo. Kế hoạch có bốn bước, kết thúc bằng báo cáo số liệu cho khách. Một, làm rõ yêu cầu. 1.000 người cùng lướt web khác 1.000 người cùng bấm thanh toán. Mỗi người thao tác khoảng 10 giây một lần thì là chừng 100 request mỗi giây. Chốt mục tiêu, ví dụ p95 dưới 500 ms, lỗi dưới 0,1%.",
        "Hai, viết kịch bản giống hành vi thật bằng k6 hoặc NBomber, chạy trên môi trường và lượng dữ liệu giống production.",
        "Ba, tăng tải dần, xem cái gì hết trước: CPU database, connection pool, thread pool hay API bên ngoài.",
        "Bốn, sửa đúng chỗ nghẽn: cache trang chủ, CDN cho ảnh, index, thêm instance. Đo lại sau từng thay đổi, và giữ dư khoảng gấp đôi cho lúc cao điểm.",
      ],
      trap: "“Thêm server và bật auto scale là được.” Nếu nghẽn ở database thì thêm web server chỉ tạo thêm kết nối đè lên nó. Trả lời giải pháp trước khi hỏi con số là điểm trừ lớn.",
      followUp: "Nói thẳng con số, kèm nguyên nhân và lựa chọn. Ví dụ: “Hiện tại giữ được mục tiêu tới 600 người. Quá mức đó, database hết CPU ở trang tìm kiếm. Có hai cách: cache kết quả tìm kiếm, 3 ngày công, dự kiến đạt 1.200; hoặc nâng gói database trong hai tuần chiến dịch, tốn thêm chi phí X.” Kèm phương án dự phòng: phòng chờ khi quá tải, tắt bớt tính năng phụ. Tôi hẹn ngày đo lại sau khi sửa. Giấu con số để rồi sập đúng ngày chiến dịch thì mất nhiều hơn một buổi họp khó.",
      check: {
        q: "Load test: tới 400 người thì p95 tăng từ 200 ms lên 5 giây. CPU web 25%, CPU database 30%, log đầy lỗi chờ lấy kết nối từ connection pool. Nên xem gì trước?",
        options: [
          { t: "Đoạn code giữ kết nối lâu mà không dùng", ok: true, why: "Cả hai máy đều rảnh mà kết nối thì hết, nghĩa là kết nối đang bị giữ mà không làm gì, ví dụ gọi API ngoài khi transaction còn mở. Rút ngắn thời gian giữ là sửa đúng gốc." },
          { t: "Nâng cấu hình máy chủ database lên gấp đôi số CPU", why: "Database mới dùng 30% CPU. Thêm CPU không giải phóng kết nối đang bị giữ." },
          { t: "Thêm hai web server để chia bớt số request", why: "CPU web còn dư nhiều. Thêm máy có thêm pool nên lỗi dịu đi tạm thời, còn nguyên nhân vẫn đó." },
          { t: "Tăng `Max Pool Size` lên 1.000 rồi chạy lại bài test", why: "Che được triệu chứng và đẩy áp lực sang database. Chỉ nên chỉnh sau khi biết vì sao kết nối bị giữ lâu." },
        ],
      },
    },

    "real-partition-shard": {
      answer: [
        "Partitioning chia một bảng thành nhiều phần trong cùng một database. Sharding chia dữ liệu ra nhiều database độc lập, mỗi cái giữ một phần khách hàng hoặc đơn hàng.",
        "Partition trong suốt với ứng dụng: vẫn `SELECT` từ một bảng. Lợi ích lớn nhất là bảo trì, ví dụ bỏ dữ liệu tháng cũ bằng thao tác metadata thay vì `DELETE` hàng chục triệu dòng. Truy vấn chỉ nhanh hơn khi điều kiện lọc có cột chia, để database bỏ qua các phần khác.",
        "Sharding thì ứng dụng phải biết khách nào nằm ở đâu. Mất join và transaction giữa các shard, báo cáo toàn hệ thống phải gom từ nhiều nơi.",
        "Tôi chỉ shard khi một máy không chịu nổi lượng ghi hoặc dung lượng. Trước đó còn index, archive, read replica, nâng máy.",
      ],
      code: `-- SQL Server: bỏ dữ liệu tháng cũ mà không DELETE từng dòng
ALTER TABLE dbo.Orders SWITCH PARTITION 1 TO dbo.Orders_Archive;
-- hoặc xóa thẳng phần đó
TRUNCATE TABLE dbo.Orders WITH (PARTITIONS (1));`,
      trap: "“Bảng lớn nên partition cho truy vấn nhanh.” Truy vấn không lọc theo cột chia phải dò mọi partition, có khi còn chậm hơn. Truy vấn chậm thì xem index trước.",
      followUp: "Mặc định chọn `TenantId`: hầu hết truy vấn đều có nó, nên mỗi request chỉ chạm một shard và vẫn dùng được transaction. Vấn đề là khách lớn: một tenant chiếm 40% đơn thì shard chứa nó sẽ nóng. Cách xử lý là không chia bằng `hash % N` cứng, mà có bảng ánh xạ tenant sang shard, để dời riêng khách lớn sang shard của họ. Tenant quá lớn cho một shard thì chia tiếp theo tenant cộng mã đơn. Tránh shard theo ngày tạo, vì mọi đơn mới sẽ dồn vào một shard.",
      check: {
        q: "Bảng `Orders` partition theo tháng của `CreatedAt`. Sau khi partition, trang “đơn của tôi” (`WHERE CustomerId = @id`), dùng index được chia theo cùng cách, chậm hơn trước. Vì sao?",
        options: [
          { t: "Phải tìm trong index của từng partition một", ok: true, why: "Index chia theo partition là nhiều cây nhỏ. Không có `CreatedAt` trong điều kiện thì 36 tháng là 36 lần tìm. Thêm khoảng thời gian vào truy vấn sẽ giới hạn lại." },
          { t: "Dữ liệu đã bị chuyển sang nhiều server nên phải gọi qua mạng", why: "Đó là sharding. Partition nằm trong cùng một database." },
          { t: "Partition làm mất hết index nên phải quét toàn bộ bảng", why: "Index vẫn còn, chỉ là được chia theo partition." },
          { t: "SQL Server phải khóa mọi partition trước khi đọc dữ liệu", why: "Đọc không cần khóa cả bảng hay mọi partition. Chi phí nằm ở số lần tìm trong index." },
        ],
      },
    },

    "real-takeover": {
      answer: [
        "Mục tiêu đầu tiên của tôi là tự build và deploy được từ source, trước khi nhận trách nhiệm vận hành. Chưa làm được việc đó thì coi như chưa bàn giao xong.",
        "Quy trình có bốn bước. Kiểm kê: source, quyền truy cập, hạ tầng, domain, chứng chỉ, secret, pipeline, license, lịch các job. Dựng lại: build từ source, deploy lên môi trường của mình, so hành vi với production.",
        "Chạy song song hai đến bốn tuần: đội cũ vẫn trực, đội mình ngồi cạnh, xử lý sự cố cùng họ và ghi thành runbook. Chuyển giao: mình trực chính, họ hỗ trợ.",
        "Ngay khi nhận: đổi toàn bộ secret, khóa, tài khoản, thu hồi quyền của đội cũ. Sau đó đánh giá rủi ro về test, bảo mật, thư viện hết hỗ trợ, và dành vài tuần ổn định trước khi thêm tính năng lớn.",
      ],
      trap: "Nói ngay tới viết lại hệ thống vì “code cũ tệ”. Chưa hiểu vì sao code như vậy mà đã đòi viết lại là dấu hiệu thiếu kinh nghiệm tiếp quản.",
      followUp: "Tuần đầu lo giữ được hệ thống. Lấy quyền từ phía khách: hosting, DNS, database, tài khoản cloud. Backup mọi thứ, kể cả file chạy trên server, vì source trong zip có thể không khớp với bản đang chạy. So sánh bằng cách decompile DLL trên production. Đưa source vào git, build cho được, ghi lại từng cấu hình thiếu. Tuần hai dựng staging từ bản sao dữ liệu đã che thông tin cá nhân, đi theo các luồng chính cùng người dùng của khách, thêm giám sát, đổi secret. Cuối tuần hai gửi PM và khách danh sách rủi ro kèm mức độ, để mọi người biết điều gì chưa chắc chắn.",
      check: {
        q: "Bàn giao xong một tuần, bạn build từ source rồi deploy bản sửa lỗi nhỏ. Một tính năng đang chạy trên production bỗng biến mất. Đáng ra bước nào đã phát hiện được chuyện này?",
        options: [
          { t: "Build từ source rồi so với bản đang chạy", ok: true, why: "Production đang chạy code chưa từng được commit. So hành vi, hoặc so DLL đã decompile, giữa hai bản sẽ lộ ra khi đội cũ còn ở đó để hỏi." },
          { t: "Đổi toàn bộ secret và khóa sau khi nhận bàn giao", why: "Cần làm vì bảo mật, nhưng không cho biết source có khớp với production hay không." },
          { t: "Đọc kỹ tài liệu kiến trúc mà đội cũ gửi kèm", why: "Tài liệu mô tả ý định. Nó hiếm khi ghi rằng có bản vá chép tay lên server." },
          { t: "Kiểm tra giấy phép của mọi thư viện bên thứ ba", why: "Quan trọng về pháp lý, không liên quan tới sai lệch giữa source và bản chạy." },
        ],
      },
    },

    "real-no-docs": {
      answer: [
        "Tôi không cố hiểu cả hệ thống. Tôi hiểu đúng luồng mà ticket chạm tới, và báo sớm phần chưa chắc.",
        "Ngày đầu: chạy được dự án trên máy, tái hiện vấn đề trong ticket, đặt breakpoint ở endpoint rồi đi theo xuống database. Vừa đi vừa vẽ sơ đồ ra giấy.",
        "Song song đó tôi hỏi: tester và BA biết hành vi đúng là gì; `git blame` và ticket cũ cho biết vì sao đoạn code lạ kia tồn tại.",
        "Trước khi sửa, tôi viết vài test ghi lại hành vi hiện tại, kể cả chỗ trông kỳ lạ, để biết ngay nếu làm đổi thứ khác. Sửa nhỏ nhất có thể, không tiện tay dọn code. Hết ngày thứ hai tôi báo lại ước lượng và rủi ro cho quản lý. Những gì hiểu được thì ghi vào README.",
      ],
      code: cs`// Characterization test: ghi lại hành vi hiện tại, chưa phán xét đúng sai
[Theory]
[InlineData(499_999, 30_000)]
[InlineData(500_000, 0)]
[InlineData(0, 30_000)]      // lạ, nhưng production đang như vậy
public void Phi_giao_hang_hien_tai(decimal total, decimal expected) =>
    Assert.Equal(expected, ShippingFee.Calculate(total));`,
      trap: "“Em sẽ đọc hết code trước rồi mới làm.” Với deadline gấp thì không khả thi, và đọc không có mục tiêu thì quên gần hết. Ngược lại, sửa ngay rồi cầu may cũng mất điểm.",
      followUp: "Tôi không tự ý sửa luôn, cũng không im lặng. Trước tiên xác định mức độ: có đang mất tiền, mất dữ liệu hay lộ thông tin không. Nếu có thì báo quản lý ngay trong ngày, kèm bằng chứng và cách khắc phục tạm. Nếu không gấp thì tạo ticket riêng, ghi cách tái hiện và ảnh hưởng, để người chịu trách nhiệm xếp ưu tiên. Sửa chung vào ticket hiện tại sẽ làm pull request khó review, và nếu sinh lỗi thì không ai biết do phần nào.",
      check: {
        q: "Ticket: “sửa phí giao hàng cho đơn từ 1 triệu”. Trong hàm có một dòng lạ: khách mã `C0017` luôn miễn phí, không ghi chú gì. Bạn làm gì với dòng đó?",
        options: [
          { t: "Giữ nguyên, tra lịch sử git và hỏi BA lý do", ok: true, why: "Có thể là thỏa thuận với một khách lớn. Dòng lạ thường có lý do, và tìm lý do rẻ hơn xử lý khiếu nại." },
          { t: "Xóa luôn, vì ghi cứng mã khách trong code là sai", why: "Cách viết không đẹp nhưng hành vi có thể đúng. Xóa đi là đổi nghiệp vụ ngoài phạm vi ticket." },
          { t: "Chuyển nó thành cấu hình trong cùng pull request này", why: "Hướng tốt về lâu dài, nhưng nên làm riêng, sau khi biết quy tắc đó còn hiệu lực hay không." },
          { t: "Giữ nguyên và không cần nói với ai, vì ngoài ticket", why: "Code không hỏng, nhưng người sau lại gặp đúng câu hỏi này. Hỏi một câu và ghi lại chỉ mất vài phút." },
        ],
      },
    },

    "real-lead-problem": {
      answer: [
        "Tôi kể theo bốn phần: bối cảnh có con số, việc chính tôi làm, cách kéo mọi người cùng làm, kết quả và điều sẽ làm khác. Dưới đây là một câu trả lời mẫu, hãy thay bằng chuyện thật của bạn.",
        "“Mỗi lần deploy, đội tôi 6 người mất gần nửa ngày và ba lần thì một lần phải quay lui. Tôi đề nghị sếp cho hai tuần để sửa. Tôi thống kê 12 lần deploy trước và thấy phần lớn lỗi do cấu hình sai và migration chạy tay.”",
        "“Tôi chia việc: một bạn làm pipeline, một bạn đưa migration vào script, tôi viết smoke test. Hai người lo chậm tính năng, nên tôi mời họ tự chọn phần nào làm trước.”",
        "“Sau hai tháng, deploy còn 20 phút, quay lui một lần trong 15 lần. Làm lại thì tôi sẽ hỏi đội vận hành sớm hơn, vì họ biết một nửa nguyên nhân từ đầu.”",
      ],
      trap: "Dùng “chúng em” từ đầu tới cuối. Interviewer không biết bạn đã làm gì, và sẽ hỏi “phần của em là phần nào”. Ngược lại, kể như một mình làm hết thì lộ ra là chưa từng dẫn dắt ai.",
      followUp: "Kể lại đúng những gì đã làm, theo khung này: tôi hỏi từng người lo điều gì trước khi bảo vệ ý mình, vì phản đối thường có lý do cụ thể. Phần họ đúng thì tôi sửa kế hoạch và nói rõ là nhờ góp ý đó. Phần còn bất đồng thì thử nhỏ, ví dụ áp dụng cho một service trong hai tuần, thống nhất trước tiêu chí thế nào là được. Tới hạn mà vẫn chia đôi ý kiến thì tôi quyết và chịu trách nhiệm. Nếu có lần bạn đã quyết sai, kể luôn lần đó: nó thuyết phục hơn một câu chuyện hoàn hảo.",
      check: {
        q: "Bạn chuẩn bị kể chuyện giảm thời gian phản hồi của API. Câu mở đầu nào giúp interviewer hiểu tầm vấn đề và vai trò của bạn nhanh nhất?",
        options: [
          { t: "“Trang thanh toán mất 8 giây, 1/5 khách bỏ đi; tôi nhận tìm nguyên nhân”", ok: true, why: "Một câu có đủ ảnh hưởng, con số và vai trò. Interviewer biết ngay vì sao chuyện này đáng nghe và hỏi tiếp được vào đúng phần của bạn." },
          { t: "“Hệ thống bên em khá phức tạp, có 14 service, dùng Kafka, Redis và Kubernetes”", why: "Liệt kê công nghệ chưa cho biết có vấn đề gì và ảnh hưởng tới ai." },
          { t: "“Team em đã cùng nhau tối ưu hiệu năng và cuối cùng đạt kết quả rất tốt”", why: "Không có con số, cũng không biết bạn đã làm phần nào trong đó." },
          { t: "“Em nghĩ kỹ năng quan trọng nhất của người dẫn dắt là biết lắng nghe mọi người”", why: "Đây là quan điểm, trong khi câu hỏi yêu cầu một trường hợp cụ thể đã xảy ra." },
        ],
      },
    },

    "real-cross-country": {
      answer: [
        "Nếu đã làm thì kể ngay một tình huống thật. Nếu chưa, nói thẳng là chưa, rồi nói cách bạn sẽ làm. Ý chính của tôi: viết ra thay vì chỉ nói, và thống nhất ranh giới giữa các team.",
        "Mặc định làm việc bất đồng bộ. Đề xuất viết thành RFC một trang, để mở hai ngày cho cả ba nơi góp ý, chốt thì ghi ADR. Việt Nam, Nhật và châu Âu có một khung giờ chung hẹp vào buổi chiều Việt Nam, tôi dành khung đó cho việc cần tranh luận trực tiếp.",
        "Giữa các team là hợp đồng rõ: API mô tả bằng OpenAPI, ai sở hữu phần nào, đổi thì báo trước bao lâu.",
        "Về văn hóa, đồng nghiệp im lặng chưa chắc là đồng ý. Tôi kết thúc họp bằng việc viết lại quyết định và nhờ từng bên xác nhận.",
      ],
      trap: "“Quan trọng là giỏi tiếng Anh và họp thường xuyên.” Họp nhiều qua ba múi giờ là có người luôn phải ngồi lúc tối. Interviewer muốn nghe cách giảm phụ thuộc vào họp.",
      followUp: "Trước mắt gỡ cho build chạy lại: ghim phiên bản client đang dùng. Sau đó nói chuyện trực tiếp với lead bên kia, đưa số liệu: ba lần trong một tháng, mỗi lần mất nửa ngày của bốn người. Hỏi vì sao, vì có thể họ không biết có ai đang dùng API đó. Đề xuất cơ chế thay cho lời hứa: contract test của team mình chạy trong CI của họ, và công cụ so sánh OpenAPI chặn merge khi có thay đổi phá vỡ. Thống nhất thời gian báo trước và giữ bản cũ. Vẫn lặp lại thì mới nhờ quản lý hai bên, kèm những gì đã thử.",
      check: {
        q: "Trong cuộc họp, bạn trình bày thay đổi API. Đồng nghiệp ở Nhật nói “chúng tôi sẽ xem xét”, team châu Âu im lặng. Bạn cần chốt trong tuần. Bước tiếp theo nào tốt nhất?",
        options: [
          { t: "Gửi bản tóm tắt, hỏi đích danh kèm hạn trả lời", ok: true, why: "Câu trả lời mơ hồ và sự im lặng đều chưa phải đồng ý. Viết ra cho mọi người thời gian đọc, và buộc phải có câu trả lời rõ ràng." },
          { t: "Bắt đầu làm luôn, vì không ai phản đối trong cuộc họp", why: "“Sẽ xem xét” có thể là một lời từ chối lịch sự. Làm xong mới biết thì phải làm lại." },
          { t: "Đặt thêm một cuộc họp nữa với đầy đủ cả ba team", why: "Cùng hình thức thì dễ ra cùng kết quả, lại tốn thêm khung giờ chung vốn đã hẹp." },
          { t: "Nhờ quản lý của hai team kia ép họ trả lời sớm", why: "Leo thang khi chưa hỏi rõ trực tiếp dễ làm hỏng quan hệ. Để dành cho lúc quá hạn mà vẫn không có phản hồi." },
        ],
      },
    },

    "real-lead-review": {
      answer: [
        "Tôi trả lời lần lượt ba ý: phạm vi, cách làm hằng tuần, vấn đề đã giải quyết. Đây là câu trả lời mẫu, hãy thay bằng số thật của bạn.",
        "“Tôi dẫn đội 7 người làm hệ thống đơn hàng, vẫn tự code khoảng 40%, chủ yếu phần thanh toán. Đầu tuần cả đội chốt việc, mỗi người 1:1 hai tuần một lần. Việc khó tôi giao kèm một người đỡ, để kiến thức không nằm ở một chỗ.”",
        "“Về review: formatter và analyzer lo phần hình thức, người chỉ bàn thiết kế, bảo mật, test. Pull request dưới 400 dòng, phản hồi trong một ngày. Tôi theo dõi tỷ lệ deploy lỗi và số lỗi lọt ra production.”",
        "“Đã giải quyết: thời gian chờ review từ 3 ngày xuống dưới 1 ngày. Chưa xong: nợ kỹ thuật ở module báo cáo, vì tôi đã chọn ưu tiên thanh toán.”",
      ],
      trap: "“Em review hết code của mọi người.” Nghe có trách nhiệm, nhưng nghĩa là bạn là nút cổ chai và đội không lớn lên. Interviewer thường hỏi tiếp: khi bạn nghỉ phép thì sao?",
      followUp: "Trả lời thật, và cho thấy đó là lựa chọn có cân nhắc. Khung nói: vấn đề là gì, tôi đã thử gì, vì sao dừng, và ai biết chuyện đó. Ví dụ: “Module báo cáo khó bảo trì, tôi ước lượng cần sáu tuần. Quý đó lỗi thanh toán gây mất tiền nên tôi xếp nó sau. Tôi ghi lại rủi ro, báo trưởng phòng và đặt điều kiện: hỏng quá hai lần một tháng thì làm ngay.” Tránh đổ cho cấp trên hay đồng đội. Nếu là do mình đánh giá sai thì nói luôn mình rút ra điều gì.",
      check: {
        q: "Một lập trình viên giỏi viết pull request 1.800 dòng, gồm tính năng mới và dọn code cũ, cần merge chiều nay. Hai người review đã bấm duyệt sau 5 phút. Là leader, bạn làm gì?",
        options: [
          { t: "Đề nghị tách phần dọn code sang pull request khác", ok: true, why: "Duyệt 1.800 dòng trong 5 phút nghĩa là chưa ai đọc. Tách ra thì phần cần gấp nhỏ lại và review được thật, còn phần dọn code không vội." },
          { t: "Cho merge, vì đã đủ hai người duyệt theo quy định", why: "Đủ thủ tục nhưng mất mục đích. Khi có lỗi thì không ai biết do phần nào." },
          { t: "Tự đọc cả 1.800 dòng tối nay rồi quyết định sáng mai", why: "Trễ hạn, và biến bạn thành chốt chặn duy nhất. Lần sau vẫn sẽ có pull request như vậy." },
          { t: "Từ chối và nhắc cả đội về giới hạn 400 dòng", why: "Đúng quy tắc nhưng không giúp gì cho hạn chiều nay. Cần đưa ra đường đi cụ thể." },
        ],
      },
    },

    "real-tradeoff": {
      answer: [
        "Tôi kể đủ bốn phần: có những phương án nào, tiêu chí theo bối cảnh, dữ liệu để quyết, và nhìn lại thấy đúng hay sai. Câu trả lời mẫu, hãy thay bằng chuyện của bạn:",
        "“Trang tìm kiếm mất 4 giây. Có ba phương án: tối ưu truy vấn SQL, dùng full-text search của SQL Server, hoặc đưa vào Elasticsearch. Tiêu chí là p95 dưới 500 ms, xong trong một tháng, và đội 5 người chưa ai vận hành Elasticsearch.”",
        "“Tôi thử hai phương án đầu trong ba ngày trên bản sao dữ liệu. Full-text đạt 350 ms, thiếu phần gợi ý từ gõ sai. Tôi chọn nó, ghi vào ADR rằng sẽ xem lại khi vượt 10 triệu sản phẩm hoặc khách cần tìm gần đúng.”",
        "“Một năm sau khách cần thật, và việc chuyển đổi khá nhẹ vì tìm kiếm đã nằm sau một interface.”",
      ],
      trap: "Chỉ nêu ưu điểm của phương án đã chọn. Không nói được mình đã hy sinh điều gì thì đó chưa phải trade-off, và interviewer sẽ nghĩ bạn chọn theo thói quen.",
      followUp: "Đầu tiên xác định nó sai thật, hay bối cảnh đã đổi: đối chiếu với tiêu chí ghi trong ADR. Rồi so chi phí đi tiếp với chi phí chuyển, tính từ hôm nay, không tính công đã bỏ ra. Nếu phải chuyển thì nói thẳng với đội và quản lý, kèm kế hoạch từng bước để hệ thống vẫn chạy. Viết ADR mới, ghi rõ lần trước đã bỏ qua tín hiệu nào. Bài học thường là nên thử nghiệm giả định rủi ro nhất trước, thay vì phần dễ nhất.",
      check: {
        q: "Hai phương án lưu file: tự dựng MinIO, hoặc dùng S3. Đội 4 người, không có người chuyên vận hành, 200 GB dữ liệu. Lập luận nào cân nhắc trade-off tốt nhất?",
        options: [
          { t: "“S3: tốn phí hằng tháng, đổi lại không phải tự vận hành”", ok: true, why: "Nói rõ được gì và mất gì, gắn với bối cảnh đội nhỏ. Với 200 GB, tiền lưu trữ nhỏ hơn nhiều so với công vận hành." },
          { t: "“MinIO: mã nguồn mở nên miễn phí, và mình kiểm soát được toàn bộ”", why: "Bỏ qua chi phí máy chủ, sao lưu, trực sự cố của đội 4 người. Miễn phí giấy phép không phải miễn phí vận hành." },
          { t: "“S3: công ty nào cũng dùng, nên chắc chắn là lựa chọn an toàn”", why: "Kết luận có thể đúng nhưng lý do là theo số đông. Không có tiêu chí nào gắn với bài toán này." },
          { t: "“MinIO: tương thích API của S3, nên sau này chuyển lúc nào cũng được”", why: "Đúng về mặt code, nhưng chỉ nói đường lui. Chưa so gì về chi phí vận hành từ giờ tới lúc đó." },
        ],
      },
    },

    "real-feature-flags": {
      answer: [
        "Điểm mấu chốt: đọc cực nhiều, ghi rất ít. Vì vậy flag được đánh giá ngay trong bộ nhớ của ứng dụng, không gọi database ở mỗi request.",
        "Dữ liệu gồm `Flag` (khóa, trạng thái, giá trị mặc định), `Rule` (theo user, tenant, nhóm, phần trăm, có thứ tự) và `AuditLog` (ai đổi gì, lúc nào). Tôi chọn SQL: dữ liệu nhỏ, có quan hệ, cần transaction khi đổi flag kèm audit. NoSQL cũng chạy được, vì đường đọc không đụng tới database.",
        "SDK tải toàn bộ luật lúc khởi động, nhận thay đổi qua SSE hoặc poll 30 giây. Mất kết nối thì dùng bản cuối đã có, chưa có thì dùng mặc định trong code.",
        "Chia phần trăm bằng cách băm `flagKey + userId` ra số 0–99, nên một người luôn ở cùng nhóm. Không muốn tự viết thì có `Microsoft.FeatureManagement` hoặc dịch vụ như LaunchDarkly.",
      ],
      code: cs`static bool InRollout(string flagKey, string userId, int percent)
{
    var hash = SHA256.HashData(Encoding.UTF8.GetBytes(flagKey + ":" + userId));
    return BitConverter.ToUInt32(hash) % 100 < percent;   // ổn định trên mọi máy
}`,
      trap: "Thiết kế bảng xong rồi cho mỗi request `SELECT` flag từ database. Đề có chữ “tối ưu hiệu năng”; trang dùng 20 flag là 20 truy vấn cho mỗi lượt xem.",
      followUp: "Phát hiện: mỗi lần đổi flag được ghi audit và vẽ thành mốc trên biểu đồ, nên thấy ngay tỷ lệ lỗi thanh toán tăng đúng lúc flag bật. Metric lỗi có gắn trạng thái flag để so hai nhóm. Tắt: một nút tắt khẩn cấp bỏ qua mọi luật, SDK nhận trong vài giây qua kênh push. Ngăn lần sau: flag ảnh hưởng thanh toán cần người thứ hai duyệt, và giao diện bắt đi theo nấc 1%, 10%, 50%, không cho nhảy thẳng lên 100%. Có thể tự động tắt khi tỷ lệ lỗi vượt ngưỡng. Đường code khi tắt flag cũng phải được test thường xuyên.",
      check: {
        q: "Bật flag cho 10% người dùng. Người dùng phàn nàn lúc thấy giao diện mới, lúc thấy cũ, thường là sau mỗi lần deploy. App chạy 4 instance. Lỗi ở đâu?",
        code: cs`bool enabled = Math.Abs(userId.GetHashCode() % 100) < 10;`,
        options: [
          { t: "`string.GetHashCode()` cho giá trị khác nhau ở mỗi tiến trình", ok: true, why: ".NET dùng hạt giống ngẫu nhiên cho mỗi tiến trình, nên 4 instance chia nhóm khác nhau và restart thì đổi hết. Phải dùng hàm băm ổn định như SHA-256." },
          { t: "Thiếu cache phân tán để 4 instance cùng thấy một giá trị flag", why: "Con số 10% ở mọi instance đều giống nhau. Khác nhau là ở cách xếp người dùng vào nhóm." },
          { t: "`Math.Abs` làm lệch phân bố nên có người bị tính vào hai nhóm", why: "Phép này có thể làm lệch tỷ lệ, nhưng cùng một đầu vào vẫn cho cùng một nhóm trong một tiến trình." },
          { t: "10% là quá nhỏ nên kết quả chia nhóm chưa ổn định", why: "Tính ổn định đến từ hàm băm, không phụ thuộc tỷ lệ. Băm đúng thì 1% cũng ổn định." },
        ],
      },
    },

    "real-e-wallet": {
      answer: [
        "Trung tâm của thiết kế là sổ cái chỉ thêm, không sửa. Mỗi giao dịch là một bút toán kép: ví khách tăng 100 thì tài khoản trung gian ở ngân hàng giảm 100, tổng luôn bằng 0. Số dư là tổng các dòng, có thể lưu sẵn để đọc nhanh nhưng phải tính lại được từ sổ.",
        "Rút tiền: trong một transaction, khóa ví, kiểm tra đủ tiền, ghi bút toán. Hai lệnh rút cùng lúc phải xếp hàng.",
        "Mỗi lệnh có idempotency key với unique constraint, nên client gọi lại không trừ hai lần.",
        "Ngân hàng nằm ngoài transaction: giữ tiền trước, trạng thái `Pending`, gọi ngân hàng, rồi `Completed` hoặc hoàn lại. Timeout thì giữ `Pending` và hỏi lại, không tự coi là thất bại. Đối soát hằng ngày. Tiền dùng `decimal` hoặc số nguyên theo đồng.",
      ],
      code: `BEGIN TRAN;
-- Trừ có điều kiện: 0 dòng nghĩa là không đủ tiền
UPDATE Wallets SET Balance = Balance - @amount
WHERE Id = @walletId AND Balance >= @amount;
IF @@ROWCOUNT = 0 BEGIN ROLLBACK; RETURN; END;

INSERT INTO Ledger (TxId, AccountId, Amount) VALUES
    (@txId, @walletId, -@amount),
    (@txId, @bankHoldingId, @amount);   -- hai dòng, tổng bằng 0
COMMIT;`,
      trap: "Thiết kế một bảng `Wallet` với cột `Balance` rồi cộng trừ trực tiếp, không có sổ. Khi khách nói “tôi mất 200 nghìn”, bạn không có gì để chứng minh.",
      followUp: "Lưu sẵn số dư trong một bảng, cập nhật cùng transaction với bút toán, nên đọc chỉ là lấy một dòng theo khóa. Sổ cái vẫn là nguồn đúng. Để tính lại không phải cộng từ đầu, chốt số dư mỗi ngày: số dư hiện tại bằng số chốt hôm qua cộng các bút toán từ đó. Một job đối chiếu số dư lưu sẵn với tổng sổ, lệch là cảnh báo ngay. Sổ cũ chia partition theo tháng và chuyển sang nơi lưu rẻ hơn. Màn hình xem số dư có thể đọc từ replica trễ vài giây, còn lệnh rút luôn kiểm tra trên bản chính.",
      check: {
        q: "Client gọi rút 500.000đ, server gọi API ngân hàng và bị timeout sau 30 giây. Không biết ngân hàng đã chuyển tiền chưa. Hệ thống nên làm gì?",
        options: [
          { t: "Giữ lệnh ở `Pending` và hỏi lại ngân hàng theo mã lệnh", ok: true, why: "Timeout nghĩa là chưa biết, không phải thất bại, nên tiền trong ví vẫn bị giữ. Chỉ kết luận khi có câu trả lời từ API tra cứu hoặc từ đối soát." },
          { t: "Hoàn 500.000đ vào ví ngay, vì lời gọi không thành công", why: "Nếu ngân hàng đã chuyển, khách vừa nhận tiền mặt vừa còn số dư. Công ty mất 500.000đ." },
          { t: "Gọi lại ngân hàng bằng một mã lệnh mới cho tới khi thành công", why: "Mã mới là lệnh mới với ngân hàng, tiền có thể được chuyển hai lần. Gọi lại phải dùng đúng mã cũ." },
          { t: "Đánh dấu thành công và báo khách kiểm tra tài khoản ngân hàng", why: "Nếu ngân hàng chưa nhận lệnh thì khách bị trừ tiền mà không nhận được gì." },
        ],
      },
    },

    "real-why-microservices": {
      answer: [
        "Tôi trả lời lý do bằng vấn đề thật. Ví dụ: 5 team dùng chung một lịch deploy nên chờ nhau, và phần xử lý ảnh cần scale gấp 10 lần phần còn lại. Tôi cũng nói cái giá: tracing, dữ liệu phân tán, vận hành.",
        "Giao tiếp: REST hoặc gRPC khi cần câu trả lời ngay, như kiểm tra tồn kho. Event qua broker khi chỉ cần báo tin, như “đơn đã thanh toán”, để bên nhận chết cũng không kéo bên gửi theo.",
        "Khóa phân tán: Redis `SET key value NX PX 30000`, giá trị ngẫu nhiên để chỉ chủ khóa mới xóa được; hoặc `sp_getapplock` của SQL Server. Luôn có thời hạn.",
        "Khóa có thể hết hạn khi việc chưa xong, nên chỗ ghi dữ liệu cần fencing token. Tốt nhất là thiết kế để khỏi cần khóa: idempotent, unique constraint, hoặc chia việc theo khóa.",
      ],
      code: cs`var token = Guid.NewGuid().ToString();
if (await redis.StringSetAsync("lock:invoice:42", token, TimeSpan.FromSeconds(30), When.NotExists))
{
    try { await CreateInvoiceAsync(42); }
    finally
    {
        // Chỉ xóa khi khóa vẫn là của mình
        await redis.ScriptEvaluateAsync(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end",
            ["lock:invoice:42"], [token]);
    }
}`,
      trap: "“Có RedLock là an toàn tuyệt đối.” Không khóa có thời hạn nào ngăn được một tiến trình bị dừng lâu rồi tỉnh dậy ghi tiếp. Không nhắc tới điều này là thiếu nửa quan trọng của câu hỏi.",
      followUp: "Tiến trình A đọc số dư 100, bị dừng 40 giây, khóa hết hạn. B vào, đọc 100, ghi 70. A tỉnh dậy, vẫn tin mình giữ khóa, ghi 50 và xóa mất thay đổi của B. Cách chống là fencing token: mỗi lần cấp khóa kèm một số tăng dần, A nhận 33, B nhận 34. Nơi lưu nhớ số lớn nhất đã thấy và từ chối ghi với số nhỏ hơn, nên lần ghi của A bị chặn. Với SQL, cột `rowversion` hoặc điều kiện `WHERE Version = @v` cho kết quả tương tự, và nhiều khi có nó rồi thì không cần khóa phân tán nữa.",
      check: {
        q: "Ba instance cùng chạy job xuất hóa đơn mỗi giờ, dùng khóa Redis hạn 60 giây. Tháng này job chạy mất 90 giây, và có hóa đơn bị xuất hai lần. Cách sửa nào chắc chắn nhất?",
        options: [
          { t: "Unique constraint trên mã đơn trong bảng hóa đơn", ok: true, why: "Kết quả đúng ngay cả khi hai instance cùng chạy. Khóa lúc này chỉ còn vai trò tránh làm việc thừa." },
          { t: "Tăng thời hạn khóa lên 10 phút cho dư thời gian chạy", why: "Hết lỗi cho tới lần job chạy lâu hơn. Còn khi instance đang giữ khóa bị chết, job phải chờ 10 phút." },
          { t: "Tự động gia hạn khóa mỗi 20 giây khi job còn chạy", why: "Đỡ hơn nhiều, nhưng tiến trình bị dừng lâu thì không kịp gia hạn, và khóa vẫn mất giữa chừng." },
          { t: "Chuyển từ một Redis sang RedLock trên năm node Redis", why: "RedLock giúp khi một node Redis chết. Khóa vẫn hết hạn sau 60 giây trong khi job cần 90 giây." },
        ],
      },
    },

    "real-third-party-api": {
      answer: [
        "Tôi coi API bên ngoài là thứ sẽ chậm, sẽ lỗi và sẽ đổi. Thiết kế xoay quanh ba điều đó.",
        "Sẽ đổi: bọc sau interface của mình, ví dụ `ISmsGateway.SendAsync(phone, text)`. Tên trường và mã lỗi của họ chỉ nằm trong một class, đổi nhà cung cấp là viết class khác.",
        "Sẽ chậm và lỗi: đặt timeout rõ ràng, circuit breaker, retry có backoff. Chỉ retry thao tác lặp lại được; lệnh thanh toán thì phải kèm idempotency key. Handler mặc định `AddStandardResilienceHandler` retry cả POST, nên phải tắt cho lệnh không an toàn.",
        "Việc quan trọng đi qua hàng đợi, nhận kết quả bằng webhook có kiểm tra chữ ký và chịu được gọi trùng. Tôi giới hạn tốc độ theo hạn mức của họ, đo tỷ lệ lỗi và độ trễ từng lời gọi, test trên sandbox.",
      ],
      code: cs`builder.Services.AddHttpClient<ISmsGateway, SmsGateway>(c =>
        c.BaseAddress = new Uri("https://api.nhacungcap.vn"))
    .AddStandardResilienceHandler(o =>
    {
        o.AttemptTimeout.Timeout = TimeSpan.FromSeconds(5);
        o.Retry.DisableForUnsafeHttpMethods();   // không tự gọi lại POST
    });`,
      trap: "“Gọi `HttpClient`, lỗi thì retry ba lần.” Retry một lệnh thanh toán đã thành công nhưng bị timeout là trừ tiền khách hai lần.",
      followUp: "“Gửi thành công” của họ thường chỉ là đã nhận lệnh, chưa phải tới máy khách. Tôi lưu mã tin nhắn họ trả về, nên tra được từng tin. Điều tra: hỏi trạng thái theo mã đó, kiểm tra số điện thoại đã chuẩn hóa chưa, nhà mạng nào, nội dung có bị chặn vì mẫu tin chưa đăng ký không. Về thiết kế, nhận webhook báo trạng thái cuối, tin nào quá 5 phút chưa có thì chủ động hỏi. Mỗi ngày so số tin mình gửi với báo cáo của họ, tính theo nhà mạng. Tin quan trọng như OTP thì có đường dự phòng: nhà cung cấp thứ hai, gọi thoại hoặc email.",
      check: {
        q: "Webhook “thanh toán thành công” của cổng thanh toán đôi khi được gửi hai lần, và khách bị cộng điểm thưởng hai lần. Sửa thế nào?",
        options: [
          { t: "Lưu mã sự kiện, gặp lại thì trả 200 và bỏ qua", ok: true, why: "Gửi trùng là hành vi bình thường của webhook. Lưu mã (có unique constraint) và cộng điểm trong cùng transaction thì lần hai không còn tác dụng." },
          { t: "Trả lỗi 409 cho lần gọi thứ hai để bên kia biết đã trùng", why: "Nhiều cổng coi mọi mã ngoài 2xx là thất bại và gửi lại tiếp. Đã xử lý rồi thì trả 200." },
          { t: "Đề nghị cổng thanh toán cam kết chỉ gửi đúng một lần", why: "Họ không cam kết được: mạng đứt sau khi bạn xử lý xong thì họ buộc phải gửi lại." },
          { t: "Bỏ qua webhook đến trong vòng 1 phút sau webhook trước", why: "Hai khách trả tiền cách nhau 10 giây thì mất một. Lần gửi lại cũng có thể tới sau cả giờ." },
        ],
      },
    },

    "real-conflict-manager": {
      answer: [
        "Với xung đột trong team, tôi nói chuyện riêng với từng người trước để tìm nguyên nhân. Thường gốc là vai trò mập mờ hoặc quá tải, không phải tính cách. Sau đó ngồi cùng nhau, bàn trên dữ liệu và mục tiêu chung, và chốt một quy tắc cụ thể.",
        "Ví dụ mẫu, hãy thay bằng chuyện của bạn: hai người cãi nhau trong mọi pull request về cách viết code. Tôi cho cả đội chốt quy ước, giao formatter và analyzer kiểm tra, từ đó review chỉ còn bàn thiết kế.",
        "Với manager, tôi nói riêng, không nói trước đám đông. Tôi nêu rủi ro bằng số liệu và đưa phương án thay thế. Nghe xong mà họ vẫn chọn hướng khác thì tôi làm hết sức cho hướng đó, và theo dõi kết quả đã thống nhất.",
        "Tôi đưa lên cấp trên khi đã thử trực tiếp mà vẫn ảnh hưởng tới người hoặc khách hàng.",
      ],
      trap: "“Em chưa bao giờ có xung đột.” Interviewer hiểu là bạn né tránh, hoặc chưa làm việc nào đủ khó. Kể xấu manager cũ cũng mất điểm không kém.",
      followUp: "Không. Disagree and commit dành cho những chuyện có nhiều cách làm hợp lý, như chọn công nghệ hay thứ tự ưu tiên. Lộ dữ liệu khách hàng, che giấu sự cố hay vi phạm pháp luật thì không thuộc nhóm đó. Tôi nói rõ lý do không thể làm, viết lại bằng văn bản, và đề xuất cách đạt cùng mục tiêu mà không vi phạm, vì đôi khi manager chưa nhìn ra rủi ro. Vẫn bị yêu cầu thì tôi đưa lên bộ phận bảo mật, pháp chế hoặc cấp cao hơn theo đúng kênh của công ty. Cuối cùng, tôi chấp nhận từ chối phần việc đó.",
      check: {
        q: "Manager muốn ra mắt đúng thứ Sáu và bỏ qua load test. Bạn cho là rủi ro, đã trình bày riêng kèm số liệu, manager nghe xong vẫn giữ quyết định. Không có vấn đề pháp lý hay an toàn. Bạn làm gì tiếp?",
        options: [
          { t: "Làm theo, và chuẩn bị sẵn giám sát cùng cách quay lui", ok: true, why: "Ý kiến đã được nghe, và quyết định thuộc quyền của họ. Commit nghĩa là làm cho hướng đó có cơ hội thành công nhất." },
          { t: "Làm theo, và nói với team rằng mình đã phản đối từ đầu", why: "Làm nhưng rút phần trách nhiệm ra. Team mất niềm tin vào cả quyết định lẫn manager." },
          { t: "Tự chạy load test và lùi ngày ra mắt tới khi có kết quả", why: "Lùi ngày là lật quyết định sau lưng manager. Chạy test song song thì được, miễn là nói trước." },
          { t: "Đưa ngay lên giám đốc để họ xem lại quyết định này", why: "Rủi ro kinh doanh bình thường, đã được cân nhắc, chưa tới mức vượt cấp. Lạm dụng thì lần cần thật sẽ không ai nghe." },
        ],
      },
    },
  },
};
