// Fresher · LINQ & Collections
const cs = String.raw;

export default {
  level: "fresher",
  topic: "linq",
  goal: "Đọc một chuỗi LINQ và nói đúng nó chạy lúc nào, chạy mấy lần, chạy ở database hay trong RAM. Viết được báo cáo từ dữ liệu có dòng trùng, dòng thiếu mà không sập và không kéo cả bảng về.",
  before: [
    "Dùng được `List<T>`, `Dictionary<TKey, TValue>` và `record`. Ôn ở module C# & CLR nếu còn ngập ngừng.",
    "Hiểu vì sao key của Dictionary cần `Equals` và `GetHashCode` khớp nhau: bài hash code trong module C# & CLR.",
    "Đọc hiểu câu SQL có `SELECT`, `WHERE`, `ORDER BY`. Chỉ cần mức đọc hiểu, module SQL cuối chặng này sẽ học kỹ.",
  ],
  primer: {
    title: "Nền cần có: lambda, chuỗi toán tử và lúc nào nó thật sự chạy",
    sections: [
      {
        h: "Lambda là một hàm đem đi truyền",
        p: [
          "`o => o.Total > 100` là một hàm không tên: nhận `o`, trả về `true` hoặc `false`. Bạn đưa hàm đó cho `Where`, còn `Where` quyết định gọi nó lúc nào và gọi bao nhiêu lần.",
          "Lambda dùng được biến bên ngoài. Nó giữ chính biến đó, không giữ bản chép giá trị. Biến đổi trước khi truy vấn chạy thì truy vấn dùng giá trị mới.",
        ],
      },
      {
        h: "Hai nhóm toán tử",
        p: ["Phân biệt được hai nhóm này là giải được phần lớn lỗi LINQ của người mới."],
        table: {
          head: ["Nhóm", "Ví dụ", "Khi bạn gọi"],
          rows: [
            ["Trả về một dãy khác", "`Where`, `Select`, `OrderBy`, `GroupBy`, `Take`", "Chưa chạy gì. Bạn chỉ vừa ghép thêm một bước vào công thức"],
            ["Trả về kết quả cuối", "`ToList`, `Count`, `Sum`, `Any`, `First`, `ToDictionary`", "Chạy cả công thức ngay, từ đầu nguồn"],
          ],
        },
        after: ["`foreach` cũng làm công thức chạy. Cách làm này tên là **deferred execution** (trì hoãn thực thi)."],
      },
      {
        h: "yield return: một dãy được sinh dần",
        p: ["Method có `yield return` không chạy khi bạn gọi nó. Nó chạy từng đoạn mỗi lần có người xin phần tử kế tiếp. Duyệt lại lần nữa thì thân method chạy lại từ dòng đầu."],
        code: cs`static IEnumerable<int> Read()
{
    Console.WriteLine("mở file");
    yield return 1;
    yield return 2;
}

var numbers = Read();      // chưa in gì
numbers.Sum();             // in "mở file"
numbers.Sum();             // in "mở file" lần nữa`,
      },
    ],
    more: { t: "Chưa từng viết LINQ? Làm qua phần hướng dẫn của Microsoft trước", u: "https://learn.microsoft.com/dotnet/csharp/linq/" },
  },

  lessons: {
    "f-multiple-enum": {
      can: "Nhìn một biến `IEnumerable` và đếm được nguồn bị đọc mấy lần, rồi viết lại để chỉ đọc một lần hoặc dừng sớm khi đủ.",
      master: ["M1"],
      minutes: 35,
      sections: [
        {
          h: "IEnumerable là công thức, không phải dữ liệu",
          p: [
            "Biến `users` không chứa người dùng nào. Nó chứa cách lấy người dùng. Mỗi lần có ai duyệt nó, cách lấy đó chạy lại từ đầu.",
            "Trong đoạn code đề bài có hai chỗ duyệt: `Count()` và `foreach`. Nguồn là truy vấn EF Core thì mỗi chỗ gửi một câu SQL. Nguồn là method có `yield return` thì thân method chạy hai lượt.",
            "Giữa hai lần đọc, dữ liệu có thể đã đổi. Vì vậy lỗi này còn làm số liệu lệch nhau: tổng tính từ lần đọc thứ nhất, danh sách lấy từ lần đọc thứ hai.",
          ],
        },
        {
          h: "Kiểu khai báo của biến quyết định Count chạy ở đâu",
          p: ["Biến khai báo là `IEnumerable<User>` thì `Count()` là bản của LINQ to Objects: EF Core chạy nguyên câu SELECT, kéo mọi dòng về rồi đếm trong RAM. Biến là `IQueryable<User>` thì cùng lời gọi đó thành `SELECT COUNT(*)`."],
          table: {
            head: ["Bạn cần", "Viết", "Ghi chú"],
            rows: [
              ["Chỉ biết có phần tử hay không", "`Any()`", "Dừng ở phần tử đầu. Với `IQueryable`, SQL dùng `EXISTS`"],
              ["Dùng dữ liệu từ hai lần trở lên", "`var list = users.ToList();`", "Đọc nguồn một lần, sau đó dùng `list.Count`"],
              ["Đi qua một lượt rồi thôi", "`foreach` thẳng trên nguồn", "Không cần `ToList`, dữ liệu lớn vẫn nhẹ RAM"],
              ["Tìm phần tử đầu tiên thỏa điều kiện", "`FirstOrDefault(...)`", "Dừng ngay khi thấy"],
            ],
          },
        },
        {
          h: "Khi nào trì hoãn lại có lợi",
          p: [
            "Vì chưa chạy, bạn còn ghép thêm được điều kiện: có từ khóa thì thêm `Where`, chọn sắp xếp thì thêm `OrderBy`, cuối cùng mới `ToList()`. Database chỉ nhận một câu đã đủ điều kiện.",
            "Với file 10 GB, duyệt theo luồng chỉ giữ một dòng trong RAM mỗi lúc. Gọi `ToList()` ở đây là tự bỏ mất lợi ích đó.",
          ],
        },
        {
          h: "Bẫy: ToList đặt sai chỗ",
          p: ["Thấy lỗi đọc hai lần, nhiều người gắn `ToList()` vào ngay sau nguồn: `db.Users.ToList().Where(...)`. Hết đọc hai lần, nhưng giờ cả bảng chưa lọc bị kéo về. `ToList()` phải nằm sau mọi điều kiện lọc."],
        },
      ],
      fix: {
        title: "Đọc một lần, dùng nhiều lần",
        code: cs`// Trước: Count() đọc một lượt, foreach đọc thêm một lượt
IEnumerable<User> users = GetActiveUsers();
if (users.Count() > 0)
    foreach (var u in users) Send(u);

// Sau: lấy dữ liệu về một lần rồi mới dùng
var active = GetActiveUsers().ToList();
if (active.Count > 0)
    foreach (var u in active) Send(u);

// Gọn nhất ở đây: danh sách rỗng thì foreach tự không làm gì
foreach (var u in GetActiveUsers()) Send(u);`,
        why: [
          "`active.Count` là property có sẵn của List, đọc nó không duyệt gì cả.",
          "Analyzer CA1851 nhắc “possible multiple enumerations”. Nó tắt mặc định, bật bằng dòng `dotnet_diagnostic.CA1851.severity = warning` trong `.editorconfig`.",
        ],
      },
      mistakes: [
        { wrong: "Trả về `IEnumerable` từ một truy vấn còn sống, bên trong `using var db = …`.", right: "Lúc người gọi duyệt thì DbContext đã bị đóng, và họ nhận `ObjectDisposedException`. Lấy dữ liệu xong trong hàm rồi trả về list." },
        { wrong: "Gắn `ToList()` sau mỗi bước cho chắc.", right: "Mỗi `ToList()` là thêm một bản danh sách trong RAM. Chỉ gọi một lần, ở chỗ dữ liệu đã lọc xong và sắp được dùng nhiều lần." },
        { wrong: "Đo thời gian quanh dòng `var q = items.Where(...)` rồi kết luận truy vấn rất nhanh.", right: "Dòng đó chưa chạy gì. Phải đo tới chỗ `ToList()` hoặc `foreach`." },
      ],
      followUp: "Mặc định nên trả `IReadOnlyList<T>`. Người gọi biết chắc dữ liệu đã nằm trong RAM, có sẵn `Count`, duyệt bao nhiêu lần cũng được, và DbContext có đóng cũng không sao. `IEnumerable<T>` không nói gì về chi phí nên dễ bị đọc hai lần hoặc đọc khi kết nối đã đóng. Chỉ trả dãy trì hoãn khi có chủ đích, ví dụ xuất hàng triệu dòng theo luồng; khi đó `IAsyncEnumerable<T>` là lựa chọn rõ nghĩa hơn, và nên ghi trong tên hoặc tài liệu của method.",
      practice: [
        {
          type: "csharp",
          title: "Báo cáo cuối ca đọc máy bán hàng bốn lần",
          minutes: 20,
          brief: [
            "Cuối ca, phần mềm tải giao dịch từ máy bán hàng qua mạng. Mỗi lần duyệt `sales` là một lần tải lại từ đầu, mất khoảng 20 giây. Báo cáo hiện tải nhiều lần, và có hôm tổng tiền không khớp số giao dịch vì có người bán thêm giữa hai lần tải.",
            "- `Build` chỉ duyệt nguồn **đúng một lần**. Bỏ qua giao dịch đã hoàn tiền (`Refunded`). Ca không có giao dịch nào thì mọi con số là 0 và `TopCashier` là `null`.",
            "- `TopCashier` là thu ngân có **tổng tiền** cao nhất. Bằng nhau thì lấy tên đứng trước theo bảng chữ cái.",
            "- `FirstLarge` trả về giao dịch đầu tiên chưa hoàn tiền có `Amount` từ `limit` trở lên, không có thì trả `null`. Tìm thấy là **ngừng tải** ngay.",
          ],
          given: cs`public record Sale(string Cashier, decimal Amount, bool Refunded);

// Largest: số tiền của giao dịch lớn nhất
public record ShiftReport(int Count, decimal Total, decimal Largest, string? TopCashier);
`,
          starter: cs`public static class ShiftReports
{
    public static ShiftReport Build(IEnumerable<Sale> sales)
    {
        var valid = sales.Where(s => !s.Refunded);
        if (valid.Count() == 0) return new ShiftReport(0, 0m, 0m, null);

        var top = valid.OrderByDescending(s => s.Amount).First();
        return new ShiftReport(valid.Count(), valid.Sum(s => s.Amount), top.Amount, top.Cashier);
    }

    public static Sale? FirstLarge(IEnumerable<Sale> sales, decimal limit)
    {
        var all = sales.ToList();
        return all.FirstOrDefault(s => !s.Refunded && s.Amount >= limit);
    }
}
`,
          tests: cs`Lab.Check("Số liệu đúng, bỏ giao dịch đã hoàn tiền",
    "Lọc Refunded trước, rồi mọi con số đều tính trên cùng một danh sách đã lọc.",
    () =>
    {
        var r = ShiftReports.Build(new Machine(new("An", 100m, false), new("Bình", 900m, true), new("An", 50m, false)));
        Expect.Equal(2, r.Count, "số giao dịch");
        Expect.Equal(150m, r.Total, "tổng tiền");
        Expect.Equal(100m, r.Largest, "giao dịch lớn nhất");
    });

Lab.Check("Build chỉ tải dữ liệu một lần",
    "Where chỉ ghép công thức. Mỗi lời gọi Count, Sum, First… phía sau lại chạy công thức đó từ đầu, tức là tải lại. Gọi ToList() một lần sau khi lọc rồi tính trên list đó.",
    () =>
    {
        var machine = new Machine(new("An", 100m, false), new("Bình", 70m, false), new("An", 50m, false));
        ShiftReports.Build(machine);
        Expect.Equal(1, machine.Downloads, "số lần tải");
    });

Lab.Check("Thu ngân đứng đầu tính theo tổng tiền",
    "Người có một giao dịch lớn nhất chưa chắc là người bán nhiều nhất. Gom theo thu ngân bằng GroupBy rồi so tổng của từng nhóm.",
    () =>
    {
        var r = ShiftReports.Build(new Machine(new("Bình", 100m, false), new("An", 60m, false), new("An", 70m, false)));
        Expect.Equal("An", r.TopCashier, "thu ngân đứng đầu");
        Expect.Equal(100m, r.Largest, "giao dịch lớn nhất");
    });

Lab.Check("Bằng tổng tiền thì lấy tên đứng trước",
    "Không ghi rõ luật cho trường hợp bằng nhau thì kết quả phụ thuộc thứ tự dữ liệu tải về. Thêm ThenBy theo tên.",
    () =>
    {
        Expect.Equal("An", ShiftReports.Build(new Machine(new("Bình", 100m, false), new("An", 100m, false))).TopCashier, "thu ngân khi hai người bằng nhau");
        Expect.Equal("An", ShiftReports.Build(new Machine(new("An", 100m, false), new("Bình", 100m, false))).TopCashier, "thu ngân khi đổi thứ tự dữ liệu");
    });

Lab.Check("Ca không có giao dịch vẫn ra báo cáo",
    "Max và First ném InvalidOperationException khi dãy rỗng. Kiểm tra list rỗng trước, trên chính list đã lấy về.",
    () =>
    {
        foreach (var machine in new[] { new Machine(), new Machine(new Sale("An", 100m, true)) })
        {
            Expect.Equal(new ShiftReport(0, 0m, 0m, null), ShiftReports.Build(machine), "báo cáo rỗng");
            Expect.Equal(1, machine.Downloads, "số lần tải");
        }
    });

Lab.Check("FirstLarge tìm đúng giao dịch",
    "Bỏ qua giao dịch đã hoàn tiền, và Amount bằng đúng limit cũng được tính.",
    () =>
    {
        Machine New() => new(new("An", 10m, false), new("Bình", 500m, true), new("Chi", 200m, false), new("An", 300m, false));
        Expect.Equal(new Sale("Chi", 200m, false), ShiftReports.FirstLarge(New(), 200m), "giao dịch từ 200");
        Expect.True(ShiftReports.FirstLarge(New(), 9999m) is null, "Không có giao dịch nào đủ lớn thì phải trả null");
    });

Lab.Check("FirstLarge thấy là dừng",
    "ToList() tải hết 1.000 giao dịch rồi mới tìm. FirstOrDefault đặt thẳng trên nguồn sẽ ngừng xin phần tử tiếp theo ngay khi thấy.",
    () =>
    {
        var machine = new Machine(Enumerable.Range(1, 1000).Select(i => new Sale("An", i, false)).ToArray());
        ShiftReports.FirstLarge(machine, 5m);
        Expect.AtMost(5, machine.RowsRead, "số giao dịch đã tải");
    });

Lab.Done();

// Máy bán hàng giả lập: đếm số lần tải và số dòng đã đọc
sealed class Machine(params Sale[] rows) : IEnumerable<Sale>
{
    public int Downloads { get; private set; }
    public int RowsRead { get; private set; }
    public IEnumerator<Sale> GetEnumerator() { Downloads++; return Rows(); }
    IEnumerator<Sale> Rows() { foreach (var r in rows) { RowsRead++; yield return r; } }
    System.Collections.IEnumerator System.Collections.IEnumerable.GetEnumerator() => GetEnumerator();
}
`,
          solution: cs`public static class ShiftReports
{
    public static ShiftReport Build(IEnumerable<Sale> sales)
    {
        // Lần duyệt duy nhất. Từ đây trở đi chỉ làm việc với dữ liệu trong RAM.
        var valid = sales.Where(s => !s.Refunded).ToList();
        if (valid.Count == 0) return new ShiftReport(0, 0m, 0m, null);

        var topCashier = valid
            .GroupBy(s => s.Cashier)
            .OrderByDescending(g => g.Sum(s => s.Amount))
            .ThenBy(g => g.Key, StringComparer.Ordinal)
            .First().Key;

        return new ShiftReport(valid.Count, valid.Sum(s => s.Amount), valid.Max(s => s.Amount), topCashier);
    }

    // Không ToList: FirstOrDefault dừng ngay khi thấy
    public static Sale? FirstLarge(IEnumerable<Sale> sales, decimal limit) =>
        sales.FirstOrDefault(s => !s.Refunded && s.Amount >= limit);
}
`,
          hints: [
            "Đánh dấu mọi lời gọi trong `Build` trả về một con số hoặc một phần tử: `Count`, `First`, `Sum`. Mỗi lời gọi như vậy trên `valid` là một lần tải.",
            "Biến `valid` thành list bằng `ToList()`. Với `TopCashier`: `GroupBy(s => s.Cashier)`, rồi sắp giảm dần theo tổng của nhóm, rồi `ThenBy` theo tên.",
            "Trong `FirstLarge`, thử bỏ hẳn biến `all` và gọi `FirstOrDefault` thẳng trên `sales`.",
          ],
          debrief: "Hai method cần hai cách ngược nhau. `Build` dùng dữ liệu nhiều lần nên phải `ToList()`. `FirstLarge` chỉ cần một phần tử nên `ToList()` là lãng phí. Vì vậy đừng nhớ “cứ ToList là đúng”. Hãy hỏi: mình sẽ đi qua dữ liệu này mấy lần, và có cần đi hết không. Một vòng `foreach` tự cộng dồn cũng là lời giải tốt cho `Build`, nhất là khi dữ liệu quá lớn để giữ trong RAM.",
        },
      ],
      recall: [
        {
          q: "Đoạn code này in ra gì?",
          code: cs`var min = 1;
var big = new[] { 1, 2, 3 }.Where(x => x > min);
min = 2;
Console.WriteLine(big.Count());`,
          options: [
            { t: "1", ok: true, why: "`Where` chưa chạy lúc khai báo. Khi `Count()` chạy, lambda đọc biến `min` lúc này đã là 2, nên chỉ còn số 3." },
            { t: "2", why: "Đây là kết quả nếu lambda chép giá trị 1 tại chỗ khai báo. Thực tế nó giữ chính biến `min`." },
            { t: "3", why: "Không giá trị nào của `min` ở đây cho qua cả ba phần tử." },
            { t: "Không biên dịch được vì `min` bị đổi", why: "C# cho phép lambda dùng biến ngoài và biến đó vẫn đổi được. Quy định cấm đổi biến là của Java." },
          ],
        },
        {
          q: "Hàm nhận `IEnumerable<string> lines` lấy từ `File.ReadLines(path)`, một file 8 GB. Cần đếm số dòng chứa chữ “ERROR”. Viết cách nào?",
          options: [
            { t: "`lines.Count(l => l.Contains(\"ERROR\"))`", ok: true, why: "Đi qua một lượt, mỗi lúc chỉ giữ một dòng. Trì hoãn ở đây đúng là thứ bạn cần." },
            { t: "`lines.ToList().Count(l => l.Contains(\"ERROR\"))`", why: "Kết quả đúng nhưng kéo cả 8 GB vào RAM trước khi đếm, trong khi chỉ cần đi qua một lần." },
            { t: "`lines.Where(l => l.Contains(\"ERROR\")).ToArray().Length`", why: "Tốt hơn vì đã lọc trước, nhưng vẫn giữ mọi dòng lỗi trong RAM chỉ để lấy một con số." },
            { t: "`if (lines.Any()) return lines.Count(...)`", why: "`Any()` mở file một lần, `Count()` mở lại lần nữa. File rỗng thì `Count` tự trả 0 nên không cần kiểm tra." },
          ],
        },
        {
          q: "Service trả về `IEnumerable<Order>` bằng `yield return` bên trong `using var file = …`. Người gọi viết `var orders = Load();` rồi không dùng tới. File có được mở không?",
          options: [
            { t: "Không, vì thân method chưa chạy dòng nào", ok: true, why: "Method có `yield return` chỉ bắt đầu chạy khi có người duyệt. Cũng vì thế mà lỗi sai đường dẫn không văng ở dòng `Load()`, nó văng ở chỗ `foreach`." },
            { t: "Có, và được đóng ngay khi Load kết thúc", why: "`Load()` ở đây chỉ tạo ra một object biết cách duyệt. Dòng mở file nằm trong thân method, chưa chạy." },
            { t: "Có, và bị giữ tới khi GC dọn", why: "Điều này đúng với code mở file ngay khi gọi. Method có `yield` thì chưa mở gì." },
            { t: "Có, nhưng chỉ đọc dòng đầu tiên", why: "Không có gì được đọc trước. Phần tử đầu chỉ được lấy khi có người xin." },
          ],
        },
      ],
    },

    "f-modify-foreach": {
      can: "Dọn một List hoặc Dictionary mà không văng lỗi, không sót phần tử, và không biến việc dọn 200.000 dòng thành vài chục giây.",
      master: ["M1"],
      minutes: 35,
      sections: [
        {
          h: "Vì sao foreach phát hiện được",
          p: [
            "`List<T>` giữ một số đếm phiên bản. Mỗi lần thêm, xóa, chèn, sắp xếp hoặc gán `list[i] = x`, số đó tăng lên. `foreach` ghi nhớ số này lúc bắt đầu, và mỗi lần lấy phần tử tiếp theo thì so lại. Khác nhau là ném `InvalidOperationException`.",
            "Đây là cố ý. Danh sách đã bị dịch chuyển mà vẫn duyệt tiếp thì sẽ sót hoặc lặp phần tử mà không ai biết. Báo lỗi ngay dễ sửa hơn.",
          ],
        },
        {
          h: "Vòng for xuôi hết lỗi nhưng sót phần tử",
          p: ["`for` không có ai canh phiên bản nên không văng gì. Nhưng sau `RemoveAt(i)`, phần tử ở `i + 1` lùi về vị trí `i`, rồi `i++` nhảy qua nó. Hai món hết hàng nằm liền nhau thì sót món thứ hai."],
          code: cs`// [hết, hết, còn]
// i = 0: xóa → [hết, còn], rồi i thành 1
// i = 1: xem "còn". Món "hết" ở vị trí 0 không bao giờ được xét`,
        },
        {
          h: "Bốn cách sửa và giá của chúng",
          table: {
            head: ["Cách", "Chi phí", "Dùng khi"],
            rows: [
              ["`cart.RemoveAll(i => i.Stock == 0)`", "O(n), dồn mảng một lượt", "Sửa ngay trên list. Nên chọn trước"],
              ["`cart = cart.Where(i => i.Stock > 0).ToList()`", "O(n), thêm một list", "Cần giữ list cũ, hoặc nhiều nơi đang đọc list cũ"],
              ["`for` ngược từ cuối về, `RemoveAt(i)`", "O(n²) khi xóa nhiều", "Xóa vài phần tử và cần làm thêm việc ở mỗi vị trí"],
              ["`foreach (var x in cart.ToList()) cart.Remove(x)`", "O(n²), nặng nhất", "Tránh. Mỗi `Remove` vừa đi tìm vừa dịch mảng"],
            ],
          },
          after: ["O(n²) không lộ ra với 3 sản phẩm. Với 100.000 phần tử, trên máy soạn bài này `RemoveAll` mất khoảng 3 mili giây, còn cách cuối bảng mất 13 giây."],
        },
        {
          h: "Dictionary có luật khác",
          p: [
            "Từ .NET Core 3.0, gọi `Remove` hoặc ghi đè giá trị của key **đã có** trong lúc `foreach` một `Dictionary` là được phép. Thêm key mới thì vẫn ném `InvalidOperationException`.",
            "`HashSet<T>` cũng vậy. `List<T>` và `SortedDictionary` thì mọi thay đổi đều ném lỗi. Trên .NET Framework, xóa khỏi Dictionary lúc duyệt cũng ném lỗi.",
          ],
          after: ["Cần thêm key trong lúc duyệt thì gom việc cần làm ra một list trước, duyệt xong mới áp dụng."],
        },
      ],
      fix: {
        title: "Nói điều kiện, để List tự dọn",
        code: cs`// Trước: ném InvalidOperationException
foreach (var item in cart)
    if (item.Stock == 0) cart.Remove(item);

// Sau: một lượt, trả về số phần tử đã xóa
var removed = cart.RemoveAll(item => item.Stock == 0);

// Dictionary: thêm key mới thì phải tách hai bước
var expired = sessions.Where(s => s.Value.ExpiresAt <= now).ToList();
foreach (var (id, session) in expired)
{
    sessions.Remove(id);
    sessions["archived-" + id] = session;
}`,
        why: ["`expired` là một list riêng nên sửa `sessions` không ảnh hưởng vòng lặp.", "Số trả về của `RemoveAll` tiện để ghi log hoặc báo cho người dùng."],
      },
      mistakes: [
        { wrong: "Đổi `foreach` thành `for` xuôi, chạy thử thấy hết exception là coi như xong.", right: "Thử với hai phần tử cần xóa nằm cạnh nhau. Đó là dữ liệu làm lộ lỗi sót." },
        { wrong: "`foreach (var x in cart.ToList()) cart.Remove(x)` trên danh sách lớn.", right: "Dùng `RemoveAll`. Nếu có sẵn tập id cần xóa, đưa vào `HashSet` rồi `RemoveAll(x => ids.Contains(x.Id))`." },
        { wrong: "Gọi `cart.Where(...)` rồi bỏ kết quả đi, tưởng rằng `cart` đã được lọc.", right: "`Where` không sửa nguồn. Phải gán kết quả lại, hoặc dùng `RemoveAll`." },
      ],
      followUp: "`Remove` không văng lỗi, `Add` thì có. Từ .NET Core 3.0 trở đi, Dictionary không tăng phiên bản khi xóa key hay khi ghi đè giá trị của key đã có, nên `foreach` vẫn duyệt tiếp được. Thêm key mới có thể làm bảng băm phải cấp phát và xếp lại toàn bộ, nên lần `MoveNext` kế tiếp ném `InvalidOperationException`. Code phải chạy cả trên .NET Framework thì đừng dựa vào điều này: hãy gom key cần xóa ra một list trước.",
      practice: [
        {
          type: "csharp",
          title: "Rạp phim giữ chỗ cho người không trả tiền",
          minutes: 20,
          brief: [
            "Trước giờ chiếu, hệ thống dọn chỗ chưa thanh toán. Khách kêu ghế vẫn báo “đã đặt” dù không ai trả tiền, và job nhả ghế giữ tạm thỉnh thoảng văng exception giữa chừng.",
            "- `DropUnpaid` xóa mọi booking chưa trả tiền **ngay trên list nhận vào** (các màn hình khác đang giữ tham chiếu tới list đó), giữ nguyên thứ tự còn lại, trả về số booking đã xóa. Đợt mở bán lớn có 200.000 booking, việc dọn phải xong gần như tức thì.",
            "- `ReleaseExpired` xóa khỏi `holds` mọi ghế có `ExpiresAt` từ `now` trở về trước, trả về tên các ghế vừa nhả, sắp theo bảng chữ cái.",
            "- Ghế hết hạn của khách VIP thì thêm một mục chờ vào cùng Dictionary: key là `cho-` nối tên ghế, giữ tên khách, `Vip = false`, hạn mới là `now` cộng 10 phút.",
          ],
          given: cs`public record Booking(int Id, string Seat, bool Paid);

public record Hold(string Guest, DateTime ExpiresAt, bool Vip);
`,
          starter: cs`public static class CinemaCleaner
{
    public static int DropUnpaid(List<Booking> bookings)
    {
        var removed = 0;
        for (var i = 0; i < bookings.Count; i++)
        {
            if (bookings[i].Paid) continue;
            bookings.RemoveAt(i);
            removed++;
        }
        return removed;
    }

    public static IReadOnlyList<string> ReleaseExpired(Dictionary<string, Hold> holds, DateTime now)
    {
        var released = new List<string>();
        foreach (var (seat, hold) in holds)
        {
            if (hold.ExpiresAt > now) continue;
            holds.Remove(seat);
            released.Add(seat);
            if (hold.Vip)
                holds["cho-" + seat] = hold with { Vip = false, ExpiresAt = now.AddMinutes(10) };
        }
        return released;
    }
}
`,
          tests: cs`var now = new DateTime(2026, 12, 26, 20, 0, 0);

Lab.Check("Hai booking chưa trả nằm cạnh nhau đều bị xóa",
    "Sau RemoveAt(i), phần tử kế tiếp lùi về vị trí i rồi bị i++ bỏ qua. Dùng RemoveAll, hoặc duyệt ngược từ cuối về.",
    () =>
    {
        var list = new List<Booking> { new(1, "A1", false), new(2, "A2", false), new(3, "A3", true), new(4, "A4", false), new(5, "A5", false) };
        Expect.Equal(4, CinemaCleaner.DropUnpaid(list), "số booking đã xóa");
        Expect.Sequence(["A3"], list.Select(b => b.Seat), "ghế còn lại trong chính list đã đưa vào");
    });

Lab.Check("Booking đã trả giữ nguyên thứ tự",
    "Chỉ bỏ những dòng chưa trả, không xếp lại những dòng còn lại.",
    () =>
    {
        var list = new List<Booking> { new(3, "C3", true), new(9, "B9", false), new(1, "A1", true), new(2, "A2", true) };
        CinemaCleaner.DropUnpaid(list);
        Expect.Sequence([3, 1, 2], list.Select(b => b.Id), "mã booking còn lại");
        Expect.Equal(0, CinemaCleaner.DropUnpaid(list), "dọn lần hai không còn gì để xóa");
    });

Lab.Check("Nhả ghế hết hạn, giữ ghế còn hạn",
    "Hạn đúng bằng now cũng là hết hạn.",
    () =>
    {
        var holds = new Dictionary<string, Hold>
        {
            ["B2"] = new("An", now.AddMinutes(-1), false),
            ["B1"] = new("Bình", now, false),
            ["B3"] = new("Chi", now.AddMinutes(5), false),
        };
        Expect.Sequence(["B1", "B2"], CinemaCleaner.ReleaseExpired(holds, now), "ghế vừa nhả, theo bảng chữ cái");
        Expect.Sequence(["B3"], holds.Keys, "ghế còn giữ");
    });

Lab.Check("Khách VIP được chuyển sang danh sách chờ",
    "Thêm key mới trong lúc foreach chính Dictionary đó sẽ ném InvalidOperationException. Lấy danh sách ghế hết hạn ra trước (có ToList), rồi mới xóa và thêm.",
    () =>
    {
        var holds = new Dictionary<string, Hold>();
        for (var i = 1; i <= 20; i++) holds["V" + i.ToString("00")] = new("Khách " + i, now.AddMinutes(-i), Vip: true);
        var released = CinemaCleaner.ReleaseExpired(holds, now);
        Expect.Equal(20, released.Count, "số ghế vừa nhả");
        Expect.Equal(20, holds.Count, "số mục trong Dictionary sau khi dọn");
        Expect.Equal(new Hold("Khách 7", now.AddMinutes(10), false), holds["cho-V07"], "mục chờ của ghế V07");
    });

Lab.Check("Mục chờ hết hạn thì bỏ hẳn",
    "Mục chờ có Vip = false nên không được sinh thêm một mục chờ nữa.",
    () =>
    {
        var holds = new Dictionary<string, Hold> { ["A1"] = new("An", now.AddMinutes(-1), true) };
        CinemaCleaner.ReleaseExpired(holds, now);
        Expect.Sequence(["cho-A1"], CinemaCleaner.ReleaseExpired(holds, now.AddMinutes(10)), "ghế nhả ở lần chạy sau");
        Expect.Equal(0, holds.Count, "số mục còn lại");
    });

Lab.Check("Dọn 200.000 booking gần như tức thì",
    "Mỗi Remove hay RemoveAt phải dịch mọi phần tử phía sau, nên xóa trong vòng lặp là O(n²). RemoveAll dồn mảng đúng một lượt.",
    () =>
    {
        var list = Enumerable.Range(0, 200_000).Select(i => new Booking(i, "S" + i, i % 3 == 0)).ToList();
        var time = Measure.Time(() => CinemaCleaner.DropUnpaid(list));
        Expect.Equal(66_667, list.Count, "số booking còn lại");
        Expect.AtMost(700, (int)time.TotalMilliseconds, "thời gian dọn (mili giây)");
    });

Lab.Done();
`,
          solution: cs`public static class CinemaCleaner
{
    public static int DropUnpaid(List<Booking> bookings) => bookings.RemoveAll(b => !b.Paid);

    public static IReadOnlyList<string> ReleaseExpired(Dictionary<string, Hold> holds, DateTime now)
    {
        // Chụp danh sách cần xử lý trước, sau đó sửa holds thoải mái
        var expired = holds.Where(h => h.Value.ExpiresAt <= now).ToList();
        foreach (var (seat, hold) in expired)
        {
            holds.Remove(seat);
            if (hold.Vip)
                holds["cho-" + seat] = hold with { Vip = false, ExpiresAt = now.AddMinutes(10) };
        }
        return expired.Select(h => h.Key).Order(StringComparer.Ordinal).ToList();
    }
}
`,
          hints: [
            "`List<T>` có sẵn một method nhận điều kiện và trả về số phần tử đã xóa. Nó sửa ngay trên list, không tạo list mới.",
            "Trong `ReleaseExpired`, `foreach` đang duyệt `holds` còn thân vòng lặp thêm key vào `holds`. Hãy duyệt một thứ khác: `holds.Where(...).ToList()`.",
            "Sắp danh sách chuỗi bằng `.Order(StringComparer.Ordinal)` (có từ .NET 7), hoặc `.OrderBy(x => x)`.",
          ],
          debrief: "Gán `bookings = bookings.Where(...).ToList()` bên trong hàm sẽ trượt tiêu chí đầu: tham số chỉ là bản sao của tham chiếu, list của người gọi vẫn còn nguyên. Bạn đã gặp chuyện này ở bài struct và class. Ở `ReleaseExpired`, xóa trong lúc duyệt chạy được trên .NET hiện nay, nên code cũ chỉ văng khi có khách VIP. Kiểu lỗi “thỉnh thoảng” như vậy thường là dấu hiệu của một nhánh ít khi chạy.",
        },
      ],
      recall: [
        {
          q: "Chạy trên .NET 10, vòng lặp nào ném InvalidOperationException?",
          options: [
            { t: "`foreach (var x in list) list[0] = 9;`", ok: true, why: "Gán qua indexer của `List<T>` cũng tăng phiên bản, nên lần lấy phần tử kế tiếp sẽ ném lỗi." },
            { t: "`foreach (var p in dict) dict.Remove(p.Key);`", why: "Từ .NET Core 3.0, xóa khỏi `Dictionary` trong lúc duyệt là được phép." },
            { t: "`foreach (var p in dict) dict[p.Key] = 0;`", why: "Ghi đè giá trị của key đã có không làm hỏng việc duyệt Dictionary." },
            { t: "`foreach (var x in list.ToList()) list.Remove(x);`", why: "Đang duyệt bản sao nên không có lỗi. Nó chỉ chậm." },
          ],
        },
        {
          q: "Có 50.000 đơn hàng trong `List<Order>` và 20.000 mã đơn cần xóa trong `List<int> ids`. Cách nào nhanh nhất?",
          options: [
            { t: "Đưa `ids` vào `HashSet` rồi `orders.RemoveAll(o => set.Contains(o.Id))`", ok: true, why: "Mỗi lần tra set là O(1), và `RemoveAll` đi một lượt. Tổng gần như tuyến tính." },
            { t: "`orders.RemoveAll(o => ids.Contains(o.Id))`", why: "Đúng kết quả, nhưng `Contains` trên `List` phải đi dò. Tới 50.000 × 20.000 phép so sánh, tức khoảng một tỷ." },
            { t: "Với mỗi mã, gọi `orders.RemoveAll(o => o.Id == id)`", why: "20.000 lượt đi hết danh sách. Cũng khoảng một tỷ phép so sánh." },
            { t: "Duyệt ngược và `RemoveAt` khi `ids` có chứa mã đó", why: "Vừa tốn công dò trong `ids`, vừa phải dịch mảng ở mỗi lần xóa." },
          ],
        },
      ],
    },

    "f-todictionary-dup": {
      can: "Dựng bảng tra từ dữ liệu bẩn với một luật chọn rõ ràng khi trùng, báo lại dòng trùng, và không sập khi thiếu key.",
      master: ["M1"],
      minutes: 35,
      sections: [
        {
          h: "ToDictionary là một lời khẳng định",
          p: [
            "Viết `ToDictionary(c => c.Email)` là bạn khẳng định email không bao giờ trùng. Gặp dòng trùng đầu tiên, nó ném `ArgumentException` và cả job dừng. Code chạy ổn ba tháng vì dữ liệu may mắn chưa trùng; database chưa từng bảo đảm điều đó.",
            "Exception này có ích: nó báo rằng giả định của bạn sai. Việc cần làm là trả lời “trùng nghĩa là gì”, không phải làm cho exception im đi.",
          ],
        },
        {
          h: "Trùng có ý nghĩa gì thì sửa theo ý nghĩa đó",
          table: {
            head: ["Trong nghiệp vụ", "Viết", "Kết quả"],
            rows: [
              ["Một email thật sự có nhiều khách", "`ToLookup(c => c.Email)`", "Mỗi key có một dãy. Key không tồn tại thì trả dãy rỗng, không ném lỗi"],
              ["Chỉ bản mới nhất có giá trị", "`GroupBy` rồi trong mỗi nhóm `OrderByDescending(...).First()`", "Một bản ghi được chọn có lý do"],
              ["Các dòng trùng giống hệt nhau", "`DistinctBy(c => c.Email)`", "Giữ dòng gặp đầu tiên"],
              ["Trùng là dữ liệu sai", "Giữ `ToDictionary`, hoặc gom các dòng trùng ra báo cho người nhập", "Lỗi lộ ra sớm, có dấu vết"],
            ],
          },
          after: ["Khi bạn phải chọn một dòng và bỏ dòng khác, hãy ghi lại dòng bị bỏ. Người nhập liệu cần biết để sửa ở nguồn."],
        },
        {
          h: "Tra cứu: indexer ném lỗi, TryGetValue thì không",
          p: ["`byEmail[order.Email]` ném `KeyNotFoundException` khi đơn hàng có email lạ. Dùng `TryGetValue` và quyết định rõ: bỏ qua, ghi “không rõ”, hay gom vào danh sách cần xử lý."],
          code: cs`if (byEmail.TryGetValue(order.Email, out var customer))
    order.CustomerName = customer.Name;
else
    missing.Add(order.Id);`,
        },
        {
          h: "Hai key giống nhau theo luật nào",
          p: [
            "Mặc định `An@x.com` và `an@x.com` là hai key. Truyền `StringComparer.OrdinalIgnoreCase` vào `ToDictionary`, `GroupBy` hoặc `ToLookup` để coi chúng là một.",
            "Khoảng trắng thừa thì comparer không lo được, phải `Trim()` trước. Và nếu bạn gom nhóm bằng comparer không phân biệt hoa thường rồi gọi `ToDictionary` mà quên comparer, Dictionary kết quả vẫn phân biệt hoa thường: gom đúng, tra sai.",
          ],
        },
        {
          h: "Sửa tận gốc",
          p: ["Code xử lý trùng chỉ là lớp đỡ. Email phải là duy nhất thì đặt unique index ở database, sau khi đã làm sạch dữ liệu cũ. Từ đó dòng trùng bị chặn ngay lúc ghi, không đợi tới job đêm."],
        },
      ],
      fix: {
        title: "Luật chọn nằm ngay trong code",
        code: cs`// Trước: sập khi trùng, sập khi thiếu
var byEmail = customers.ToDictionary(c => c.Email);

// Sau: mỗi email giữ bản cập nhật mới nhất
var byEmail = customers
    .GroupBy(c => c.Email.Trim(), StringComparer.OrdinalIgnoreCase)
    .ToDictionary(
        g => g.Key,
        g => g.OrderByDescending(c => c.UpdatedAt).ThenBy(c => c.Id).First(),
        StringComparer.OrdinalIgnoreCase);`,
        why: [
          "`ThenBy(c => c.Id)` để hai bản cùng thời điểm vẫn cho một kết quả cố định, không phụ thuộc thứ tự dữ liệu trả về.",
          "Comparer xuất hiện hai lần vì `GroupBy` và Dictionary là hai bảng băm khác nhau.",
        ],
      },
      mistakes: [
        { wrong: "Bọc `ToDictionary` trong try/catch rồi bỏ qua.", right: "Exception ném ra trước khi có Dictionary nào được trả về, nên bạn mất toàn bộ dữ liệu của lượt đó, không phải chỉ dòng trùng." },
        { wrong: "`GroupBy(...).ToDictionary(g => g.Key, g => g.First())` cho qua lỗi.", right: "Nói rõ chọn bản nào bằng `OrderBy…` trước `First()`. Không nói thì kết quả là dòng nào tới trước." },
        { wrong: "Viết vòng lặp `dict[row.Key] = row`, dòng sau lặng lẽ đè dòng trước.", right: "Chỉ dùng khi luật đúng là “dòng cuối thắng”, và nên đếm hoặc ghi lại số dòng bị đè." },
      ],
      followUp: "`First()` lấy phần tử đầu tiên của nhóm theo thứ tự của nguồn. LINQ to Objects giữ nguyên thứ tự đó trong từng nhóm, nên với một `List` cố định thì kết quả xác định. Nhưng nếu nguồn là câu SQL không có `ORDER BY`, database được phép trả các dòng theo thứ tự bất kỳ; thêm một index hay đổi kế hoạch thực thi là bản ghi được chọn có thể khác đi. Muốn chắc chắn thì sắp trong nhóm theo tiêu chí nghiệp vụ, kèm một cột duy nhất để phân định khi bằng nhau.",
      practice: [
        {
          type: "csharp",
          title: "Bảng giá nhà cung cấp có dòng trùng",
          minutes: 20,
          brief: [
            "Nhà cung cấp gửi bảng giá bằng file Excel do nhiều người gõ. Sáng nay job nhập giá văng `ArgumentException` vì có mã SKU lặp lại, và cả ngày không báo giá được cho khách.",
            "Viết lại `PriceBook`:",
            "- SKU không phân biệt hoa thường và bỏ khoảng trắng hai đầu: ` ab-1` và `AB-1` là một.",
            "- Trùng thì lấy dòng có `From` (ngày hiệu lực) mới nhất. Cùng ngày thì lấy dòng có số `Line` lớn hơn. Kết quả **không được phụ thuộc** vào thứ tự các dòng đưa vào.",
            "- `Duplicates` liệt kê mỗi SKU bị trùng một lần, `Lines` là mọi dòng có SKU đó theo thứ tự tăng dần. Cả danh sách sắp theo số dòng đầu tiên. `Sku` viết theo dòng được chọn, đã bỏ khoảng trắng.",
            "- `Find` trả `null` khi không có giá. `QuoteFor` cộng tiền các món có giá, và trả về **mọi** SKU thiếu giá trong `Missing`, đúng thứ tự khách đặt.",
          ],
          given: cs`// Một dòng trong file Excel
public record PriceRow(int Line, string Sku, decimal Price, DateOnly From);

public record DuplicateSku(string Sku, IReadOnlyList<int> Lines);

public record Quote(decimal Total, IReadOnlyList<string> Missing);
`,
          starter: cs`public class PriceBook
{
    private readonly Dictionary<string, PriceRow> _bySku;

    public PriceBook(IEnumerable<PriceRow> rows)
    {
        _bySku = rows.ToDictionary(r => r.Sku);
    }

    public IReadOnlyList<DuplicateSku> Duplicates { get; } = [];

    public PriceRow? Find(string sku) => _bySku[sku];

    public Quote QuoteFor(IEnumerable<(string Sku, int Quantity)> items)
    {
        var total = items.Sum(i => _bySku[i.Sku].Price * i.Quantity);
        return new Quote(total, []);
    }
}
`,
          tests: cs`var jan = new DateOnly(2026, 1, 1);
var jun = new DateOnly(2026, 6, 1);

PriceRow[] rows =
[
    new(2, "AB-1", 100m, jan),
    new(3, "CD-2", 50m, jun),
    new(4, " ab-1 ", 120m, jun),
    new(5, "EF-3", 70m, jan),
    new(6, "cd-2", 55m, jun),
    new(7, "Ab-1", 90m, jan),
];

Lab.Check("Bảng giá có dòng trùng vẫn nhập được",
    "ToDictionary ném ArgumentException khi gặp key trùng. Gom bằng GroupBy trước, rồi chọn một dòng cho mỗi nhóm.",
    () =>
    {
        var book = new PriceBook([new(2, "X", 1m, jan), new(3, "X", 2m, jun), new(4, "Y", 5m, jan)]);
        Expect.Equal(5m, book.Find("Y")?.Price, "giá của Y");
    });

Lab.Check("Trùng thì lấy giá có hiệu lực mới nhất",
    "Trong mỗi nhóm, sắp giảm dần theo From rồi giảm dần theo Line, sau đó mới First().",
    () =>
    {
        var book = new PriceBook(rows);
        Expect.Equal(120m, book.Find("AB-1")?.Price, "giá AB-1 (dòng 4, hiệu lực tháng 6)");
        Expect.Equal(55m, book.Find("CD-2")?.Price, "giá CD-2 (cùng ngày, dòng 6 lớn hơn dòng 3)");
    });

Lab.Check("Đảo thứ tự dòng, kết quả không đổi",
    "First() không có OrderBy lấy dòng nào tới trước. Dữ liệu trả về theo thứ tự khác là giá khác.",
    () =>
    {
        var book = new PriceBook(rows.Reverse());
        Expect.Equal(120m, book.Find("AB-1")?.Price, "giá AB-1");
        Expect.Equal(55m, book.Find("CD-2")?.Price, "giá CD-2");
        Expect.Sequence([2, 3], book.Duplicates.Select(d => d.Lines[0]), "dòng đầu tiên của từng SKU trùng");
    });

Lab.Check("Tra cứu bỏ qua hoa thường và khoảng trắng",
    "Dictionary kết quả cũng phải nhận StringComparer.OrdinalIgnoreCase. Truyền comparer cho GroupBy thôi là chưa đủ. Chuỗi khách gõ cũng cần Trim().",
    () =>
    {
        var book = new PriceBook(rows);
        foreach (var typed in new[] { "ab-1", "AB-1", "  Ab-1 " })
            Expect.Equal(120m, book.Find(typed)?.Price, "giá khi gõ \"" + typed + "\"");
    });

Lab.Check("Báo đủ dòng trùng để người nhập sửa",
    "Nhóm nào có từ hai dòng trở lên là trùng. Trả về số dòng để mở Excel ra là thấy.",
    () =>
    {
        var dup = new PriceBook(rows).Duplicates;
        Expect.Sequence(["ab-1", "cd-2"], dup.Select(d => d.Sku), "SKU trùng, viết theo dòng được chọn");
        Expect.Sequence([2, 4, 7], dup[0].Lines, "các dòng của ab-1");
        Expect.Sequence([3, 6], dup[1].Lines, "các dòng của cd-2");
    });

Lab.Check("SKU lạ thì trả null, không văng lỗi",
    "Indexer của Dictionary ném KeyNotFoundException. Dùng TryGetValue hoặc GetValueOrDefault.",
    () => Expect.True(new PriceBook(rows).Find("ZZ-9") is null, "Find phải trả null khi không có giá"));

Lab.Check("Báo giá nêu đủ mọi món thiếu giá",
    "Dừng ở món thiếu đầu tiên thì khách phải sửa từng lần một. Gom hết các món thiếu rồi trả về cùng lúc.",
    () =>
    {
        var q = new PriceBook(rows).QuoteFor([("ab-1", 2), ("ZZ-9", 1), ("EF-3", 3), ("QQ-0", 4)]);
        Expect.Equal(450m, q.Total, "tổng của các món có giá");
        Expect.Sequence(["ZZ-9", "QQ-0"], q.Missing, "SKU thiếu giá");
    });

Lab.Done();
`,
          solution: cs`public class PriceBook
{
    private static readonly StringComparer SkuComparer = StringComparer.OrdinalIgnoreCase;
    private readonly Dictionary<string, PriceRow> _bySku;

    public PriceBook(IEnumerable<PriceRow> rows)
    {
        var groups = rows.GroupBy(r => r.Sku.Trim(), SkuComparer).ToList();

        // Luật chọn: hiệu lực mới nhất, cùng ngày thì dòng nằm dưới trong file
        _bySku = groups.ToDictionary(
            g => g.Key,
            g => g.OrderByDescending(r => r.From).ThenByDescending(r => r.Line).First(),
            SkuComparer);

        Duplicates = groups
            .Where(g => g.Count() > 1)
            .Select(g => new DuplicateSku(_bySku[g.Key].Sku.Trim(), g.Select(r => r.Line).Order().ToList()))
            .OrderBy(d => d.Lines[0])
            .ToList();
    }

    public IReadOnlyList<DuplicateSku> Duplicates { get; }

    public PriceRow? Find(string sku) => _bySku.GetValueOrDefault(sku.Trim());

    public Quote QuoteFor(IEnumerable<(string Sku, int Quantity)> items)
    {
        var total = 0m;
        var missing = new List<string>();
        foreach (var (sku, quantity) in items)
        {
            if (Find(sku) is { } row) total += row.Price * quantity;
            else missing.Add(sku);
        }
        return new Quote(total, missing);
    }
}
`,
          hints: [
            "Bắt đầu bằng `rows.GroupBy(r => r.Sku.Trim(), StringComparer.OrdinalIgnoreCase).ToList()`. Cả bảng tra lẫn danh sách trùng đều lấy từ đây.",
            "`ToDictionary` nhận tham số thứ ba là comparer. Tham số thứ hai chọn giá trị: sắp trong nhóm rồi `First()`.",
            "Viết `Find` trước bằng `GetValueOrDefault`, rồi cho `QuoteFor` gọi `Find`. Như vậy luật tra cứu chỉ nằm một chỗ.",
          ],
          debrief: "Điểm đáng giữ lại là `Duplicates`. Code chọn giúp một dòng để job chạy tiếp, nhưng vẫn nói cho người nhập biết dòng nào đang mâu thuẫn. Chọn im lặng thì sai giá sẽ chỉ bị phát hiện khi khách khiếu nại. Còn `QuoteFor` không ném exception khi thiếu giá, vì thiếu giá là chuyện bình thường của nghiệp vụ; bên gọi nhìn `Missing` rồi quyết định có gửi báo giá hay không.",
        },
      ],
      recall: [
        {
          q: "Một khách có thể có nhiều địa chỉ. Bạn cần tra mọi địa chỉ theo mã khách, và nhiều khách chưa có địa chỉ nào. Chọn cấu trúc nào?",
          options: [
            { t: "`addresses.ToLookup(a => a.CustomerId)`", ok: true, why: "Một key giữ nhiều giá trị, và key không tồn tại trả về dãy rỗng, nên không cần kiểm tra trước khi duyệt." },
            { t: "`addresses.ToDictionary(a => a.CustomerId)`", why: "Khách có hai địa chỉ là ném `ArgumentException`." },
            { t: "`addresses.DistinctBy(a => a.CustomerId)`", why: "Mỗi khách chỉ còn một địa chỉ, các địa chỉ khác biến mất không dấu vết." },
            { t: "`addresses.GroupBy(a => a.CustomerId)`", why: "Gom đúng, nhưng kết quả là một dãy nhóm. Muốn tra theo mã khách vẫn phải đi dò từng nhóm." },
          ],
        },
        {
          q: "Đoạn code này chạy với hai dòng `An@x.com` và `an@x.com`. Chuyện gì xảy ra?",
          code: cs`var map = customers
    .GroupBy(c => c.Email, StringComparer.OrdinalIgnoreCase)
    .ToDictionary(g => g.Key, g => g.First());
var found = map.ContainsKey("AN@X.COM");`,
          options: [
            { t: "`map` có một phần tử, `found` là false", ok: true, why: "`GroupBy` gom hai dòng làm một. Dictionary tạo ra không được truyền comparer nên vẫn phân biệt hoa thường, và key đang giữ là `An@x.com`." },
            { t: "`map` có một phần tử, `found` là true", why: "Comparer của `GroupBy` không truyền sang `ToDictionary`. Phải đưa nó vào lần nữa." },
            { t: "`map` có hai phần tử, `found` là false", why: "`GroupBy` đã dùng comparer không phân biệt hoa thường nên hai dòng vào cùng một nhóm." },
            { t: "Ném `ArgumentException` vì trùng key", why: "Mỗi nhóm có một key riêng, và chỉ có một nhóm. Không còn gì trùng." },
          ],
        },
      ],
    },

    "f-asenumerable": {
      can: "Viết truy vấn EF Core để database làm phần lọc, sắp xếp và đếm, rồi đọc câu SQL sinh ra để chứng minh.",
      master: ["M1"],
      minutes: 45,
      sections: [
        {
          h: "Hai LINQ trông giống hệt nhau",
          p: [
            "`db.Users` là `IQueryable<User>`. Với `IQueryable`, lambda không được biên dịch thành hàm mà thành **expression tree**, tức một mô tả của biểu thức. EF Core đọc mô tả đó và dịch thành SQL khi bạn duyệt.",
            "Với `IEnumerable<User>`, lambda là hàm C# bình thường. Nó chỉ chạy được trên object đã nằm trong RAM. Cùng chữ `Where`, một bên thành `WHERE` ở database, một bên thành vòng lặp trong server của bạn.",
          ],
        },
        {
          h: "AsEnumerable là đường ranh",
          p: [
            "Mọi thứ đứng trước `AsEnumerable()` chạy ở database, mọi thứ đứng sau chạy trong RAM. Trong đề bài, phần đứng trước chỉ có `db.Users`, nên SQL gửi đi là `SELECT … FROM Users`, không có `WHERE`.",
            "`Take(10)` chạy theo luồng, nên app đọc từng dòng tới khi gom đủ 10 người trên 18 tuổi. Người đủ điều kiện mà hiếm thì gần như cả 3 triệu dòng đi qua mạng. Thêm `OrderBy` sau `AsEnumerable()` thì chắc chắn kéo hết, vì phải có đủ dữ liệu mới sắp xếp được.",
          ],
          code: cs`-- Có AsEnumerable()
SELECT u.Id, u.Age, u.Name FROM Users AS u

-- Bỏ AsEnumerable()
SELECT TOP(10) u.Id, u.Age, u.Name FROM Users AS u WHERE u.Age > 18`,
          lang: "sql",
          after: ["`TOP` là của SQL Server. SQLite và PostgreSQL dùng `LIMIT`. Bài thực hành chạy trên SQLite nên bạn sẽ thấy `LIMIT`."],
        },
        {
          h: "Những chỗ đường ranh ẩn mình",
          table: {
            head: ["Bạn viết", "Chuyện xảy ra"],
            rows: [
              ["`IEnumerable<User> q = db.Users;`", "Không có lời gọi nào lạ, nhưng mọi `Where`, `Count` phía sau chạy trong RAM"],
              ["Repository trả về `IEnumerable<User>`", "Người gọi thêm điều kiện thì điều kiện đó không vào SQL"],
              ["`db.Users.ToList().Where(...)`", "Kéo cả bảng, còn tốn thêm một list"],
              ["Truyền `Func<User, bool>` vào `Where`", "`Func` là hàm đã biên dịch nên C# chọn bản `IEnumerable`. Muốn vào SQL thì tham số phải là `Expression<Func<User, bool>>`"],
            ],
          },
        },
        {
          h: "Hàm C# mà SQL không hiểu",
          p: [
            "`Where(u => FormatCode(u.Id) == code)` ném `InvalidOperationException` với chữ “could not be translated”. Lời khuyên hay gặp trên mạng là thêm `AsEnumerable()` để hết lỗi. Hết lỗi thật, và cả bảng bị kéo về.",
            "Hãy thử theo thứ tự: đổi phép so sánh để SQL hiểu (tách `Id` ra khỏi `code` rồi so `u.Id == id`); nếu chỉ cần hàm C# để hiển thị thì đặt nó trong `Select` cuối cùng, EF Core cho phép việc đó; còn lại mới lọc thật hẹp bằng SQL, rồi `AsEnumerable()` và xử lý tiếp trong RAM.",
          ],
        },
        {
          h: "Nhìn SQL trước khi tin",
          p: ["Gọi `query.ToQueryString()` để xem câu SQL mà không chạy nó. Hoặc bật log khi phát triển bằng `options.LogTo(Console.WriteLine, LogLevel.Information)`. Tìm ba thứ: có `WHERE` không, có `TOP` hay `LIMIT` không, và có đúng một câu không."],
        },
      ],
      fix: {
        title: "Để database làm phần việc của nó",
        code: cs`// Trước: SELECT cả bảng, lọc trong RAM
var adults = db.Users.AsEnumerable().Where(u => u.Age > 18).Take(10).ToList();

// Sau: WHERE, ORDER BY và TOP đều nằm trong SQL, chỉ lấy hai cột cần dùng
var adults = db.Users
    .Where(u => u.Age > 18)
    .OrderBy(u => u.Id)
    .Take(10)
    .Select(u => new { u.Id, u.Name })
    .ToList();`,
        why: [
          "`Take` không có `OrderBy` thì database trả 10 dòng bất kỳ, và lần sau có thể là 10 dòng khác.",
          "`Select` chỉ các cột cần dùng vừa giảm dữ liệu qua mạng, vừa không để change tracker giữ lại từng entity.",
        ],
      },
      mistakes: [
        { wrong: "Gặp “could not be translated” liền thêm `AsEnumerable()` hoặc `ToList()` ngay sau bảng.", right: "Viết lại điều kiện để SQL hiểu. Nếu buộc phải chạy trong RAM thì lọc hẹp bằng SQL trước." },
        { wrong: "Repository trả `IEnumerable<User>` rồi để controller lọc và phân trang.", right: "Nhận điều kiện làm tham số và trả về list đã lọc, hoặc giữ kiểu `IQueryable` trong nội bộ tầng dữ liệu." },
        { wrong: "Thử với bảng 50 dòng ở máy mình rồi kết luận truy vấn nhanh.", right: "Đọc câu SQL. Thiếu `WHERE` thì 50 dòng hay 3 triệu dòng đều là kéo cả bảng." },
      ],
      followUp: "Mỗi lần duyệt là một câu SQL gửi tới database, tức hai lượt đi về và hai lần database làm việc. Hai kết quả còn có thể khác nhau nếu dữ liệu đổi ở giữa. Nếu context đang tracking, lần đọc thứ hai vẫn chạy SQL, nhưng entity đã có trong change tracker thì EF Core trả lại object cũ và không cập nhật các giá trị mới đọc được. Cần dùng nhiều lần thì `ToList()` một lần rồi dùng list đó.",
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Màn hình hỗ trợ kéo cả bảng ticket",
          minutes: 25,
          brief: [
            "Màn hình của tổ hỗ trợ mất 12 giây để hiện 10 ticket quá hạn. Bảng `Tickets` có 2 triệu dòng, và log cho thấy câu SQL nào cũng không có `WHERE`.",
            "Sửa ba method của `TicketQueries` để database làm phần lọc. App sẽ soi câu SQL thật và đếm số `Ticket` được dựng trong RAM.",
            "- `Overdue`: ticket đang mở có `DueAt` trước `now`, hạn sớm nhất đứng đầu, trùng hạn thì theo `Id`. Chỉ lấy `take` dòng. Mã hiển thị vẫn tạo bằng `TicketCode.Format`.",
            "- `FindByCode`: khách đọc mã `TK-00042` qua điện thoại. Mã sai định dạng thì trả `null` và **không** hỏi database.",
            "- `CountOpen`: chỉ cần một con số, không kéo dòng nào về.",
          ],
          given: cs`public enum TicketStatus { Open, Closed }

public class Ticket
{
    // Đếm số object được dựng, để thấy bao nhiêu dòng đã bị kéo về
    public static int Built;
    public Ticket() => Interlocked.Increment(ref Built);

    public int Id { get; set; }
    public string Title { get; set; } = "";
    public TicketStatus Status { get; set; }
    public DateTime DueAt { get; set; }
}

public class SupportDb(DbContextOptions<SupportDb> options) : DbContext(options)
{
    public DbSet<Ticket> Tickets => Set<Ticket>();
}

public record TicketRow(string Code, string Title, DateTime DueAt);

public static class TicketCode
{
    public static string Format(int id) => $"TK-{id:00000}";

    // "TK-00042" -> true, id = 42
    public static bool TryParse(string code, out int id)
    {
        id = 0;
        return code.StartsWith("TK-", StringComparison.OrdinalIgnoreCase) && int.TryParse(code.AsSpan(3), out id);
    }
}
`,
          starter: cs`public class TicketQueries(SupportDb db)
{
    public List<TicketRow> Overdue(DateTime now, int take) =>
        AllTickets()
            .Where(t => t.Status == TicketStatus.Open && t.DueAt < now)
            .OrderBy(t => t.DueAt)
            .Take(take)
            .Select(t => new TicketRow(TicketCode.Format(t.Id), t.Title, t.DueAt))
            .ToList();

    // Không có AsEnumerable thì báo "could not be translated"
    public Ticket? FindByCode(string code) =>
        db.Tickets.AsEnumerable().FirstOrDefault(t => TicketCode.Format(t.Id) == code);

    public int CountOpen() =>
        AllTickets().Count(t => t.Status == TicketStatus.Open);

    private IEnumerable<Ticket> AllTickets() => db.Tickets;
}
`,
          tests: cs`var now = new DateTime(2026, 12, 26, 9, 0, 0);

// 300 ticket: 100 đã đóng, 200 đang mở; trong số mở có 60 ticket quá hạn
using var lab = LabDb<SupportDb>.Memory(o => new SupportDb(o)).Seed(d =>
{
    for (var i = 1; i <= 300; i++)
        d.Add(new Ticket
        {
            Title = "Việc " + i,
            Status = i % 3 == 0 ? TicketStatus.Closed : TicketStatus.Open,
            DueAt = i <= 90 ? now.AddHours(-(i / 2)).AddMinutes(-1) : now.AddDays(i),
        });
});

(T Result, IReadOnlyList<string> Sql, int Built) Run<T>(Func<TicketQueries, T> call)
{
    lab.Sql.Clear();
    using var db = lab.New();
    Ticket.Built = 0;
    var result = call(new TicketQueries(db));
    return (result, lab.Sql.Commands, Ticket.Built);
}

Lab.Check("Overdue trả đúng ticket, đúng thứ tự",
    "Hạn sớm nhất đứng đầu. Hai ticket cùng hạn phải có thứ tự cố định, nên thêm ThenBy(t => t.Id).",
    () =>
    {
        var (rows, _, _) = Run(q => q.Overdue(now, 5));
        Expect.Sequence(["TK-00088", "TK-00089", "TK-00086", "TK-00085", "TK-00082"], rows.Select(r => r.Code), "mã ticket");
        Expect.Equal("Việc 88", rows[0].Title, "tiêu đề dòng đầu");
    });

Lab.Check("Overdue xếp ticket trùng hạn theo Id",
    "Thiếu tiêu chí phụ thì hai ticket cùng hạn có thể đổi chỗ ở lần tải sau, và một dòng sẽ hiện ở cả hai trang.",
    () =>
    {
        using var same = LabDb<SupportDb>.Memory(o => new SupportDb(o)).Seed(d => { for (var i = 1; i <= 6; i++) d.Add(new Ticket { Title = "x", DueAt = now.AddDays(-1) }); });
        using var db = same.New();
        new TicketQueries(db).Overdue(now, 4);
        var sql = same.Sql.Commands[0];
        var order = sql.IndexOf("ORDER BY", StringComparison.Ordinal);
        Expect.True(order >= 0 && sql[order..].Contains("Id"), "ORDER BY phải có cả Id. SQL đã gửi:\n" + sql);
    });

Lab.Check("Overdue lọc, sắp và cắt ngay trong SQL",
    "AllTickets() trả về IEnumerable, nên Where, OrderBy, Take phía sau đều chạy trong RAM. Viết thẳng trên db.Tickets, hoặc đổi kiểu trả về thành IQueryable<Ticket>.",
    () =>
    {
        var (_, sql, built) = Run(q => q.Overdue(now, 5));
        Expect.Equal(1, sql.Count, "số câu SQL");
        Expect.Contains("WHERE", sql[0], "câu SQL");
        Expect.Contains("ORDER BY", sql[0], "câu SQL");
        Expect.Contains("LIMIT", sql[0], "câu SQL");
        Expect.AtMost(5, built, "số Ticket dựng trong RAM");
    });

Lab.Check("FindByCode tìm đúng ticket",
    "Mã TK-00042 ứng với Id 42. Khách có thể đọc mã bằng chữ thường.",
    () =>
    {
        Expect.Equal(42, Run(q => q.FindByCode("TK-00042")).Result?.Id, "Id của TK-00042");
        Expect.Equal(42, Run(q => q.FindByCode("tk-00042")).Result?.Id, "Id của tk-00042");
        Expect.True(Run(q => q.FindByCode("TK-99999")).Result is null, "Mã không tồn tại thì phải trả null");
    });

Lab.Check("FindByCode chỉ đọc một dòng",
    "SQL không biết TicketCode.Format là gì, nhưng biết so Id. Đổi mã thành Id bằng TryParse trước, rồi Where theo Id.",
    () =>
    {
        var (_, sql, built) = Run(q => q.FindByCode("TK-00290"));
        Expect.Equal(1, sql.Count, "số câu SQL");
        Expect.Contains("WHERE", sql[0], "câu SQL");
        Expect.AtMost(1, built, "số Ticket dựng trong RAM");
    });

Lab.Check("Mã sai định dạng thì không hỏi database",
    "Biết chắc không tìm được thì trả null luôn.",
    () =>
    {
        foreach (var code in new[] { "42", "TK-abc", "" })
        {
            var (ticket, sql, _) = Run(q => q.FindByCode(code));
            Expect.True(ticket is null, "Mã \"" + code + "\" phải trả null");
            Expect.Equal(0, sql.Count, "số câu SQL khi mã là \"" + code + "\"");
        }
    });

Lab.Check("CountOpen để database đếm",
    "Count trên IEnumerable là kéo mọi dòng về rồi đếm. Count trên IQueryable thành SELECT COUNT(*).",
    () =>
    {
        var (count, sql, built) = Run(q => q.CountOpen());
        Expect.Equal(200, count, "số ticket đang mở");
        Expect.Contains("COUNT(*)", sql[0], "câu SQL");
        Expect.Equal(0, built, "số Ticket dựng trong RAM");
    });

Lab.Done();
`,
          solution: cs`public class TicketQueries(SupportDb db)
{
    public List<TicketRow> Overdue(DateTime now, int take) =>
        db.Tickets
            .Where(t => t.Status == TicketStatus.Open && t.DueAt < now)
            .OrderBy(t => t.DueAt).ThenBy(t => t.Id)
            .Take(take)
            // Hàm C# trong Select cuối cùng thì được: EF lấy các cột cần dùng rồi gọi Format trong RAM
            .Select(t => new TicketRow(TicketCode.Format(t.Id), t.Title, t.DueAt))
            .ToList();

    public Ticket? FindByCode(string code) =>
        TicketCode.TryParse(code, out var id)
            ? db.Tickets.FirstOrDefault(t => t.Id == id)
            : null;

    public int CountOpen() => db.Tickets.Count(t => t.Status == TicketStatus.Open);
}
`,
          hints: [
            "Nhìn kiểu trả về của `AllTickets()`. Cả hai method dùng nó đều mất phần dịch sang SQL vì chữ đó.",
            "Thay `AllTickets()` bằng `db.Tickets`. `Select` có `TicketCode.Format` vẫn chạy được, miễn nó là bước cuối.",
            "Với `FindByCode`, đừng bắt database hiểu mã. Gọi `TicketCode.TryParse(code, out var id)`, sai thì trả `null`, đúng thì `FirstOrDefault(t => t.Id == id)`.",
          ],
          debrief: "`TicketCode.Format` xuất hiện ở cả `Overdue` lẫn `FindByCode`, nhưng một chỗ chạy được còn một chỗ không. Trong `Select` cuối, EF Core chỉ cần gọi hàm trên 5 dòng đã lấy về. Trong `Where`, muốn gọi hàm thì phải có mọi dòng trước, nên EF Core từ chối thay vì âm thầm kéo cả bảng. Lỗi “could not be translated” là một lời cảnh báo tốt, `AsEnumerable()` chỉ bịt miệng nó.",
        },
      ],
      recall: [
        {
          q: "Hàm này được gọi với `u => u.City == \"Huế\"`. Điều kiện chạy ở đâu?",
          code: cs`List<User> Search(AppDb db, Func<User, bool> filter) =>
    db.Users.Where(filter).ToList();`,
          options: [
            { t: "Trong RAM, sau khi kéo cả bảng về", ok: true, why: "`Func` là hàm đã biên dịch, EF Core không đọc được bên trong. C# chọn bản `Where` của `IEnumerable`. Đổi tham số thành `Expression<Func<User, bool>>` thì vào SQL." },
            { t: "Ở database, vì `db.Users` là IQueryable", why: "Bản `Where` của `IQueryable` đòi `Expression<Func<…>>`. Có `Func` trong tay thì nó không dùng được." },
            { t: "Ở database nếu cột City có index", why: "Index chỉ có ích khi điều kiện nằm trong câu SQL. Ở đây SQL không có `WHERE`." },
            { t: "Ném lỗi “could not be translated”", why: "Lỗi đó xảy ra khi EF Core cố dịch mà không được. Ở đây EF Core không hề được giao việc dịch." },
          ],
        },
        {
          q: "Cần tính tuổi chính xác bằng một hàm C# phức tạp, chỉ cho nhân viên phòng Kế toán (40 người trong 100.000). Viết thế nào hợp lý?",
          options: [
            { t: "`Where` theo phòng ban, rồi `AsEnumerable()`, rồi gọi hàm tính tuổi", ok: true, why: "Database lọc từ 100.000 xuống 40, phần còn lại trong RAM không đáng kể. Đây là cách dùng `AsEnumerable()` có chủ đích." },
            { t: "`AsEnumerable()`, rồi `Where` theo phòng ban và gọi hàm tính tuổi", why: "Đường ranh đặt sai chỗ: 100.000 dòng qua mạng để lấy 40." },
            { t: "Gọi hàm tính tuổi trong `Where` cùng điều kiện phòng ban", why: "EF Core không dịch được hàm C# của bạn, truy vấn ném `InvalidOperationException`." },
            { t: "Viết SQL thuần vì LINQ không làm được việc này", why: "LINQ làm được, chỉ cần chia đúng chỗ. SQL thuần để dành cho truy vấn mà LINQ sinh ra câu quá tệ." },
          ],
        },
        {
          q: "Log có câu `SELECT o.Id, o.Total, o.Note … FROM Orders AS o` chạy 200 lần mỗi phút, không có `WHERE`. Bạn tìm gì trong code trước?",
          options: [
            { t: "Một biến hoặc method kiểu `IEnumerable<Order>` lấy từ DbSet", ok: true, why: "Đó là dạng khó thấy nhất: không có `AsEnumerable()` hay `ToList()` nào trong câu lệnh, chỉ có kiểu khai báo đổi." },
            { t: "Một cột thiếu index trên bảng Orders", why: "Index giúp `WHERE` chạy nhanh hơn. Câu này không có `WHERE` để mà nhanh." },
            { t: "Một chỗ quên `await` khi gọi `ToListAsync`", why: "Quên `await` gây lỗi khác, không làm mất điều kiện khỏi câu SQL." },
            { t: "Connection string trỏ nhầm database", why: "Trỏ nhầm thì sai dữ liệu hoặc lỗi kết nối. Hình dạng câu SQL do code quyết định." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-fresher-linq",
    title: "Báo cáo chuỗi cửa hàng cuối tháng",
    goal: "Tự viết phần tính báo cáo cho một chuỗi cửa hàng từ dữ liệu thật thà mà bẩn: mã trùng, mã lạ, ngày không có đơn, đơn trả hàng. Sau đó review bản do AI viết.",
    master: ["M1", "M5"],
    minutes: 90,
    brief: [
      "Mỗi tối, các cửa hàng gửi dòng bán hàng về văn phòng. Cuối tháng kế toán cần ba bảng: doanh thu theo cửa hàng, sản phẩm bán chạy, và doanh thu cộng dồn theo ngày.",
      "Phần một bạn tự viết toàn bộ. Phần hai là đọc code người khác và tìm lỗi trước khi nó lên production.",
    ],
    parts: [
      {
        type: "csharp",
        title: "Viết MonthlyReport.Build",
        minutes: 60,
        brief: [
          "`lines` đọc từ file nén, **chỉ được duyệt một lần** cho cả báo cáo. Chỉ tính các dòng thuộc đúng tháng và năm yêu cầu. Tiền của một dòng là `Quantity * UnitPrice`; trả hàng có `Quantity` âm.",
          "- `ByStore`: mỗi cửa hàng trong danh mục có một dòng, **kể cả cửa hàng không bán được gì** (0 đơn, 0 đồng). `Orders` là số đơn khác nhau, một đơn có thể có nhiều dòng. Sắp theo doanh thu giảm dần, bằng nhau thì theo tên.",
          "- Mã cửa hàng không phân biệt hoa thường. Danh mục có mã trùng thì dòng đứng sau là bản mới, dùng tên của nó.",
          "- Dòng bán có mã cửa hàng không nằm trong danh mục vẫn phải được tính, tên hiện là `Không rõ (MÃ)` với mã viết hoa. Mất doanh thu mà không ai biết là lỗi nặng.",
          "- `TopProducts`: `top` sản phẩm có tổng số lượng lớn nhất, bằng nhau thì theo tên. Không đủ `top` thì trả hết.",
          "- `Daily`: mỗi ngày trong tháng một dòng, từ ngày 1 tới ngày cuối, kể cả ngày không bán. `Cumulative` là doanh thu cộng dồn từ đầu tháng.",
        ],
        given: cs`public record SaleLine(int OrderId, DateOnly Date, string StoreCode, string Product, int Quantity, decimal UnitPrice);

public record Store(string Code, string Name);

public record StoreRow(string Store, int Orders, decimal Revenue);
public record ProductRow(string Product, int Quantity);
public record DayRow(DateOnly Date, decimal Revenue, decimal Cumulative);

public record Report(IReadOnlyList<StoreRow> ByStore, IReadOnlyList<ProductRow> TopProducts, IReadOnlyList<DayRow> Daily);
`,
        starter: cs`// Giữ nguyên tên và tham số. Phần thân do bạn viết, tách thêm method riêng thoải mái.
public static class MonthlyReport
{
    public static Report Build(IEnumerable<SaleLine> lines, IEnumerable<Store> stores, int year, int month, int top) =>
        throw new NotImplementedException();
}
`,
        tests: cs`Store[] stores = [new("HN", "Hà Nội cũ"), new("SG", "Sài Gòn"), new("DN", "Đà Nẵng"), new("hn", "Hà Nội")];
static DateOnly Day(int d, int m = 2) => new(2026, m, d);

SaleLine[] sample =
[
    new(1, Day(1), "HN", "Trà", 2, 30_000m),
    new(1, Day(1), "HN", "Bánh", 1, 50_000m),
    new(2, Day(1), "sg", "Trà", 5, 30_000m),
    new(3, Day(3), "hn", "Trà", 1, 30_000m),
    new(4, Day(3), "SG", "Trà", -1, 30_000m),
    new(5, Day(28), "HN", "Cà phê", 3, 40_000m),
    new(6, Day(1, 3), "HN", "Trà", 100, 30_000m),
    new(7, new DateOnly(2025, 2, 1), "HN", "Trà", 100, 30_000m),
];
Report Build(IEnumerable<SaleLine> lines, int top = 10) => MonthlyReport.Build(lines, stores, 2026, 2, top);

Lab.Check("Doanh thu theo cửa hàng, chỉ tính đúng tháng",
    "Lọc theo cả năm lẫn tháng. Tháng 2 năm 2025 và tháng 3 năm 2026 không được lẫn vào.",
    () =>
    {
        var rows = Build(sample).ByStore;
        Expect.Equal(260_000m, rows.Single(r => r.Store == "Hà Nội").Revenue, "doanh thu Hà Nội");
        Expect.Equal(120_000m, rows.Single(r => r.Store == "Sài Gòn").Revenue, "doanh thu Sài Gòn (đã trừ hàng trả)");
    });

Lab.Check("Số đơn là số OrderId khác nhau",
    "Đơn 1 có hai dòng nhưng vẫn là một đơn. Đếm số dòng của nhóm là đếm sai.",
    () => Expect.Equal(3, Build(sample).ByStore.Single(r => r.Store == "Hà Nội").Orders, "số đơn của Hà Nội"));

Lab.Check("Cửa hàng không bán được gì vẫn có mặt",
    "Bắt đầu từ các dòng bán thì cửa hàng không có dòng nào sẽ biến mất. Bắt đầu từ danh mục rồi tra doanh thu sang.",
    () => Expect.Equal(new StoreRow("Đà Nẵng", 0, 0m), Build(sample).ByStore.SingleOrDefault(r => r.Store == "Đà Nẵng"), "dòng Đà Nẵng"));

Lab.Check("Danh mục trùng mã thì lấy tên mới, không nhân đôi",
    "HN và hn là một cửa hàng. Dòng đứng sau trong danh mục là bản mới. Join thẳng với danh mục có mã trùng sẽ nhân đôi doanh thu.",
    () =>
    {
        var rows = Build(sample).ByStore;
        Expect.Equal(3, rows.Count, "số cửa hàng");
        Expect.False(rows.Any(r => r.Store == "Hà Nội cũ"), "Tên cũ không được xuất hiện");
    });

Lab.Check("Mã cửa hàng lạ vẫn được tính tiền",
    "Tra không thấy tên thì vẫn phải có một dòng. Hai cách viết hoa thường của cùng một mã lạ gộp làm một.",
    () =>
    {
        var rows = Build([.. sample, new(8, Day(2), "ct", "Trà", 1, 10_000m), new(9, Day(2), "CT", "Trà", 1, 5_000m)]).ByStore;
        Expect.Equal(new StoreRow("Không rõ (CT)", 2, 15_000m), rows.SingleOrDefault(r => r.Store.StartsWith("Không rõ")), "dòng của mã lạ");
    });

Lab.Check("Thứ tự cửa hàng cố định",
    "Doanh thu giảm dần, bằng nhau thì theo tên. So tên bằng StringComparer.Ordinal cho ổn định trên mọi máy.",
    () =>
    {
        Expect.Sequence(["Hà Nội", "Sài Gòn", "Đà Nẵng"], Build(sample).ByStore.Select(r => r.Store), "thứ tự");
        var tie = MonthlyReport.Build([], [new("B", "Beta"), new("A", "Alpha")], 2026, 2, 1).ByStore;
        Expect.Sequence(["Alpha", "Beta"], tie.Select(r => r.Store), "thứ tự khi bằng nhau");
    });

Lab.Check("Sản phẩm bán chạy",
    "Cộng số lượng của mọi cửa hàng, trừ hàng trả. Thêm tiêu chí theo tên cho trường hợp bằng nhau.",
    () =>
    {
        Expect.Sequence([new("Trà", 7), new("Cà phê", 3)], Build(sample, top: 2).TopProducts, "hai sản phẩm đầu");
        Expect.Equal(3, Build(sample, top: 50).TopProducts.Count, "số sản phẩm khi top lớn hơn thực tế");
        Expect.Sequence(["A", "B"], Build([new(1, Day(1), "HN", "B", 1, 1m), new(1, Day(1), "HN", "A", 1, 1m)], 2).TopProducts.Select(p => p.Product), "thứ tự khi bằng nhau");
    });

Lab.Check("Đủ mọi ngày trong tháng, cộng dồn đúng",
    "GroupBy theo ngày chỉ cho những ngày có bán. Sinh dãy ngày bằng Enumerable.Range và DateTime.DaysInMonth, rồi tra doanh thu của từng ngày.",
    () =>
    {
        var days = Build(sample).Daily;
        Expect.Equal(28, days.Count, "số ngày của tháng 2 năm 2026");
        Expect.Equal(new DayRow(Day(1), 260_000m, 260_000m), days[0], "ngày 1");
        Expect.Equal(new DayRow(Day(2), 0m, 260_000m), days[1], "ngày 2");
        Expect.Equal(new DayRow(Day(28), 120_000m, 380_000m), days[27], "ngày cuối tháng");
        Expect.Equal(29, MonthlyReport.Build([], stores, 2028, 2, 1).Daily.Count, "số ngày của tháng 2 năm nhuận");
    });

Lab.Check("File chỉ được đọc một lần",
    "Ba bảng cùng dùng một dữ liệu. Lọc theo tháng rồi ToList() một lần, sau đó cả ba tính trên list đó.",
    () =>
    {
        var opened = 0;
        IEnumerable<SaleLine> File() { opened++; foreach (var l in sample) yield return l; }
        Build(File());
        Expect.Equal(1, opened, "số lần mở file");
    });

Lab.Check("Tháng không có đơn nào vẫn ra báo cáo",
    "Max, First, Average ném lỗi trên dãy rỗng. Sum và Count thì trả 0.",
    () =>
    {
        var r = Build([]);
        Expect.Equal(3, r.ByStore.Count, "số cửa hàng");
        Expect.Equal(0, r.TopProducts.Count, "số sản phẩm");
        Expect.Equal(0m, r.Daily[^1].Cumulative, "cộng dồn cuối tháng");
    });

Lab.Done();
`,
        solution: cs`public static class MonthlyReport
{
    private static readonly StringComparer Codes = StringComparer.OrdinalIgnoreCase;

    public static Report Build(IEnumerable<SaleLine> lines, IEnumerable<Store> stores, int year, int month, int top)
    {
        // Lần đọc file duy nhất
        var sales = lines.Where(l => l.Date.Year == year && l.Date.Month == month).ToList();
        return new Report(ByStore(sales, stores), TopProducts(sales, top), Daily(sales, year, month));
    }

    private static List<StoreRow> ByStore(List<SaleLine> sales, IEnumerable<Store> stores)
    {
        // Mã trùng thì dòng đứng sau thắng
        var names = stores.GroupBy(s => s.Code, Codes).ToDictionary(g => g.Key, g => g.Last().Name, Codes);
        var byCode = sales.ToLookup(l => l.StoreCode, Codes);

        // Mã trong danh mục, cộng thêm mã chỉ thấy ở dòng bán
        return names.Keys.Union(byCode.Select(g => g.Key), Codes)
            .Select(code => new StoreRow(
                names.TryGetValue(code, out var name) ? name : $"Không rõ ({code.ToUpperInvariant()})",
                byCode[code].Select(l => l.OrderId).Distinct().Count(),
                byCode[code].Sum(Money)))
            .OrderByDescending(r => r.Revenue)
            .ThenBy(r => r.Store, StringComparer.Ordinal)
            .ToList();
    }

    private static List<ProductRow> TopProducts(List<SaleLine> sales, int top) =>
        sales.GroupBy(l => l.Product)
            .Select(g => new ProductRow(g.Key, g.Sum(l => l.Quantity)))
            .OrderByDescending(p => p.Quantity)
            .ThenBy(p => p.Product, StringComparer.Ordinal)
            .Take(top)
            .ToList();

    private static List<DayRow> Daily(List<SaleLine> sales, int year, int month)
    {
        var byDay = sales.ToLookup(l => l.Date);
        var rows = new List<DayRow>();
        var running = 0m;
        for (var day = 1; day <= DateTime.DaysInMonth(year, month); day++)
        {
            var date = new DateOnly(year, month, day);
            var revenue = byDay[date].Sum(Money);
            running += revenue;
            rows.Add(new DayRow(date, revenue, running));
        }
        return rows;
    }

    private static decimal Money(SaleLine l) => l.Quantity * l.UnitPrice;
}
`,
        hints: [
          "Làm từng bảng một, mỗi bảng một method riêng. Bắt đầu bằng dòng lọc theo tháng và `ToList()`.",
          "`ToLookup` hợp với cả ba chỗ cần “có thể không có dòng nào”: tra key không tồn tại trả về dãy rỗng, và `Sum` của dãy rỗng là 0.",
        ],
        debrief: "So bài của bạn với lời giải ở ba điểm. Báo cáo bắt đầu từ danh mục hay từ dòng bán: bắt đầu từ dòng bán thì cửa hàng ế biến mất. Mã lạ đi đâu: bỏ qua im lặng thì tổng của báo cáo nhỏ hơn tiền thật thu về. Và luật khi bằng nhau có được viết ra không: thiếu nó, hai lần in cùng một báo cáo có thể ra hai thứ tự.",
      },
      {
        type: "steps",
        title: "Review truy vấn do AI viết",
        minutes: 30,
        brief: [
          "Đồng nghiệp nhờ AI viết phần lấy dữ liệu bằng EF Core. Code chạy đúng trên database thử nghiệm có 200 đơn, và sắp được đưa lên production.",
          "Trên production, bảng `Orders` có 800.000 dòng, trong đó 12.000 dòng là đơn đã trả tiền của năm 2026. Cột `Email` của `Customers` không có unique index. Khách mua không cần tài khoản, nên có đơn mang email không nằm trong `Customers`.",
        ],
        code: {
          lang: "csharp",
          text: cs`public class YearReportService(ShopDb db, IDraftStore drafts)
{
    public YearReport Build(int year, string? keyword)
    {
        IEnumerable<Order> orders = db.Orders;
        var paid = orders.Where(o => o.Paid && o.Year == year);

        if (!string.IsNullOrWhiteSpace(keyword))
            paid = paid.Where(o => o.Note.Contains(keyword));

        var count = paid.Count();
        if (count == 0) return YearReport.Empty(year);
        var total = paid.Sum(o => o.Total);

        var customers = db.Customers.ToDictionary(c => c.Email);
        var names = new List<string>();
        foreach (var order in paid)
            names.Add(customers[order.Email].Name);

        var old = drafts.Load().Where(d => d.Year < year).ToList();
        foreach (var draft in old)
            if (draft.IsEmpty) old.Remove(draft);
        drafts.Save(old);

        var top = names.GroupBy(n => n).OrderByDescending(g => g.Count()).Take(10);
        return new YearReport(year, count, total, top.Select(g => g.Key).ToList());
    }
}`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu bốn dòng sẽ gây lỗi hoặc làm sập hiệu năng trên production.",
            lines: [
              { at: "IEnumerable<Order> orders = db.Orders;", label: "Đổi sang IEnumerable, mất phần dịch SQL", why: "Từ dòng này trở đi, mọi `Where`, `Count`, `Sum` chạy trong RAM. SQL gửi đi luôn là `SELECT` cả bảng `Orders`. Đổi thành `IQueryable<Order>` là xong." },
              { at: "ToDictionary(c => c.Email)", label: "Giả định email không trùng", why: "Không có unique index thì sớm muộn cũng có hai khách cùng email, và cả báo cáo chết vì `ArgumentException`. Nó còn kéo toàn bộ bảng khách hàng về." },
              { at: "customers[order.Email].Name", label: "Indexer ném lỗi khi thiếu key", why: "Đề bài nói có đơn mang email không nằm trong `Customers`. Gặp đơn đó là `KeyNotFoundException`. Dùng `TryGetValue`." },
              { at: "old.Remove(draft)", label: "Sửa list trong lúc foreach", why: "Có một bản nháp rỗng là văng `InvalidOperationException`. Database thử nghiệm không có bản nháp rỗng nên không ai thấy. Dùng `old.RemoveAll(d => d.IsEmpty)`." },
            ],
            decoys: [
              { at: "string.IsNullOrWhiteSpace(keyword)", why: "Ghép điều kiện khi có từ khóa là cách dùng tốt của trì hoãn thực thi. Nó chỉ chưa vào được SQL vì lỗi ở dòng đầu." },
              { at: "if (count == 0)", why: "Kiểm tra trên biến `count` đã tính, không gây thêm lần đọc nào." },
              { at: "drafts.Load().Where", why: "`Where` rồi `ToList()` đúng thứ tự: lọc trước, lấy một lần." },
              { at: "names.GroupBy(n => n)", why: "`names` là list trong RAM nên gom nhóm ở đây không gây lỗi. Đẩy phần này vào SQL sẽ tốt hơn, nhưng đó là việc tối ưu sau." },
              { at: "top.Select(g => g.Key).ToList()", why: "`top` chỉ được duyệt một lần, ở đúng dòng này." },
            ],
            maxWrong: 1,
          },
          {
            kind: "number",
            q: "Gọi `Build(2026, null)` trên production. Giả sử `Customers` đủ dữ liệu nên không có exception. Tổng cộng bao nhiêu dòng của bảng `Orders` được gửi từ database về app?",
            unit: "dòng",
            answer: 2400000,
            tolerance: 0,
            why: "`paid` được duyệt ba lần: `Count()`, `Sum()` và `foreach`. Mỗi lần gửi một câu SELECT không có `WHERE`, kéo về cả 800.000 dòng. 3 × 800.000 = 2.400.000 dòng, để dùng 12.000 dòng.",
            traps: [
              { value: 800000, why: "Đây là một lần đọc cả bảng. Biến `paid` không giữ dữ liệu, nên `Count`, `Sum` và `foreach` mỗi cái đọc lại từ đầu." },
              { value: 1600000, why: "Bạn đếm hai lần duyệt. Còn thiếu một: `Count()`, `Sum()` và `foreach` là ba." },
              { value: 36000, why: "Bạn đã tính đủ ba lần duyệt, nhưng coi như `WHERE` chạy ở database. Biến khai báo `IEnumerable` nên điều kiện chạy trong RAM, sau khi dòng đã về." },
              { value: 12000, why: "Đây là số dòng cần dùng, và là kết quả lý tưởng sau khi sửa. Code hiện tại lọc trong RAM và đọc ba lần." },
            ],
          },
          {
            kind: "one",
            q: "Đồng nghiệp chỉ sửa một chữ: `IEnumerable<Order>` thành `IQueryable<Order>`. Lúc này `Count()`, `Sum()` và `foreach` chạy ra sao?",
            options: [
              { t: "Vẫn ba câu SQL, nhưng câu nào cũng có `WHERE`", ok: true, why: "`COUNT(*)` và `SUM` mỗi câu trả về một số, câu thứ ba trả 12.000 dòng. Đỡ hơn rất nhiều, và nếu muốn thì gộp tiếp thành một câu." },
              { t: "Chỉ còn một câu SQL, EF Core tự nhớ kết quả", why: "EF Core không lưu kết quả của truy vấn. Mỗi lần duyệt một `IQueryable` là một câu SQL mới." },
              { t: "Ba câu SQL giống hệt trước, vì vẫn duyệt ba lần", why: "Số câu vẫn là ba, nhưng nội dung khác hẳn: điều kiện đã vào SQL, và hai câu đầu chỉ trả về một con số." },
              { t: "Lỗi biên dịch, vì `Where` đã gán vào biến `paid`", why: "`var paid` tự nhận kiểu `IQueryable<Order>`, và gán lại `paid = paid.Where(...)` vẫn hợp lệ." },
            ],
          },
          {
            kind: "one",
            q: "Báo cáo phải chạy tối nay, bạn chỉ kịp sửa và kiểm tra một lỗi. Kế toán chấp nhận báo cáo chậm vài phút, không chấp nhận không có báo cáo. Sửa lỗi nào?",
            options: [
              { t: "Indexer ném lỗi khi email không có trong `Customers`", ok: true, why: "Đề bài cho biết chắc chắn có đơn như vậy, nên báo cáo năm nay chắc chắn văng lỗi. Các lỗi kia hoặc chỉ làm chậm, hoặc chưa chắc xảy ra tối nay." },
              { t: "Biến `IEnumerable` khiến cả bảng bị kéo về ba lần", why: "Lỗi nặng nhất về hiệu năng, nhưng kết quả vẫn đúng. Kế toán chấp nhận chậm, nên việc này để sáng mai." },
              { t: "`ToDictionary` theo cột email không có unique index", why: "Có thể làm sập, nhưng chưa biết tối nay có email trùng hay không. Đơn có email lạ thì đã biết chắc là có." },
              { t: "`old.Remove` trong lúc duyệt danh sách bản nháp", why: "Chỉ văng khi có bản nháp rỗng, và phần dọn nháp có thể tạm tắt mà báo cáo vẫn ra." },
            ],
          },
        ],
        hints: ["Với mỗi biến, tự hỏi: nó đang giữ dữ liệu hay giữ công thức? Rồi đếm số chỗ duyệt nó."],
        debrief: "Cả bốn lỗi đều qua được database thử nghiệm: ít dòng nên không thấy chậm, dữ liệu sạch nên không trùng, không thiếu. Khi review LINQ, hãy đọc kiểu của biến trước khi đọc các toán tử, rồi hỏi ba câu: dữ liệu trùng thì sao, thiếu thì sao, và nhiều gấp nghìn lần thì sao.",
      },
    ],
  },
};
