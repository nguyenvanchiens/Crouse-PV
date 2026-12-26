// Module mẫu: mọi module khác theo đúng cấu trúc và độ kỹ của file này (xem docs/AUTHORING.md).
const cs = String.raw;

export default {
  level: "fresher",
  topic: "csharp",
  goal: "Đọc một đoạn C# và nói đúng dữ liệu đang nằm ở đâu, ai đang giữ nó, và khi có lỗi thì dấu vết còn lại những gì. Sửa được năm lỗi nền tảng mà người mới hay gặp nhất.",
  before: [
    "Viết được một console app có class, `List<T>`, vòng lặp và method có tham số.",
    "Biết dùng `Dictionary<TKey, TValue>` ở mức thêm và tra cứu.",
    "Đã cài .NET SDK 10. Kiểm tra bằng lệnh `dotnet --version`.",
  ],
  primer: {
    title: "Nền cần có: giá trị, tham chiếu và nơi dữ liệu nằm",
    sections: [
      {
        h: "Hai loại biến",
        p: [
          "Biến **value type** (`int`, `decimal`, `bool`, `DateTime`, mọi `struct`) chứa chính dữ liệu. Biến **reference type** (`string`, mảng, mọi `class`) chứa một tham chiếu, giống tờ giấy ghi địa chỉ nhà. Chép tờ giấy thì vẫn chỉ có một ngôi nhà.",
          "Phép gán `b = a` luôn chép thứ nằm trong biến. Với value type, thứ đó là dữ liệu. Với reference type, thứ đó là địa chỉ.",
        ],
      },
      {
        h: "Heap và GC",
        p: [
          "Object của `class` nằm trên heap. Khi không còn ai giữ tham chiếu tới nó, garbage collector (GC) sẽ thu hồi bộ nhớ vào một lúc nào đó mà bạn không điều khiển được.",
          "GC chỉ lo bộ nhớ. File, kết nối database và socket là tài nguyên của hệ điều hành, bạn phải tự trả lại. Bài cuối của module nói kỹ chuyện này.",
        ],
      },
    ],
    more: { t: "Chưa quen C#? Học qua phần nhập môn của Microsoft trước", u: "https://learn.microsoft.com/dotnet/csharp/tour-of-csharp/" },
  },

  lessons: {
    "f-struct-copy": {
      can: "Nhìn một phép gán và nói đúng đang chép dữ liệu hay chép tham chiếu, rồi sửa được lỗi “đã cập nhật mà không thấy đổi”.",
      master: ["M1"],
      minutes: 30,
      sections: [
        {
          h: "Phép gán chép cái gì",
          p: [
            "Biến kiểu struct chứa chính dữ liệu, nên `var b = a` chép toàn bộ các field. Sửa `b` không đụng tới `a`, vì vậy đoạn code in ra 1. Đổi sang `class` thì phép gán chỉ chép tham chiếu: `a` và `b` cùng trỏ một object, nên in ra 2.",
            "Truyền tham số cũng là một phép gán. Truyền struct vào method là đưa một bản sao; method có sửa thì người gọi cũng không thấy.",
          ],
        },
        {
          h: "Struct nằm ở nơi chứa nó",
          p: [
            "Câu “struct luôn nằm trên stack” sai. Struct là biến cục bộ thì thường nằm ở stack hoặc register. Struct là field của một class, là phần tử của mảng, hoặc bị lambda hay async method giữ lại, thì nằm trên heap cùng với thứ chứa nó.",
            "Gán struct vào biến kiểu `object` hoặc interface gây **boxing**: runtime tạo một object mới trên heap và chép dữ liệu vào đó. Từ đây bạn có hai bản dữ liệu độc lập.",
          ],
        },
        {
          h: "Bốn chỗ hay lấy nhầm bản sao",
          p: ["Đây là nơi lỗi thật xảy ra. Code trông như đang sửa dữ liệu gốc, còn thực tế đang sửa một bản sao sắp bị vứt đi."],
          table: {
            head: ["Bạn viết", "Thực tế"],
            rows: [
              ["`list[0].X = 5` với `List<Point>`", "Không biên dịch (CS1612), vì indexer của `List<T>` trả về bản sao"],
              ["`var p = list[0]; p.X = 5;`", "Biên dịch được, nhưng phần tử trong list không đổi"],
              ["`foreach (var p in list)`", "`p` là bản sao của từng phần tử"],
              ["`readonly Counter _c;` rồi gọi `_c.Increment()`", "Compiler gọi method trên một bản sao tạm, `_c` không bao giờ tăng"],
            ],
          },
          after: ["Mảng thì khác: `array[0].X = 5` sửa đúng phần tử, vì truy cập mảng cho bạn chính ô nhớ đó."],
        },
        {
          h: "Khi nào chọn struct",
          p: ["Mặc định dùng `class` hoặc `record`. Chọn struct khi thỏa cả ba: giá trị nhỏ (Microsoft gợi ý dưới khoảng 16 byte), không đổi sau khi tạo, và hai giá trị giống nhau thì coi là một. Tọa độ, khoảng thời gian, số tiền là ví dụ hợp lý."],
        },
      ],
      fix: {
        title: "Sửa phần tử struct trong List",
        code: cs`// Sai: p là bản sao, list không đổi
var p = points[0];
p.X = 5;

// Đúng: ghi bản sao đã sửa trở lại
points[0] = p;

// Gọn hơn: kiểu bất biến, muốn đổi thì tạo giá trị mới
readonly record struct Point(int X, int Y);
points[0] = points[0] with { X = 5 };`,
        why: ["`readonly record struct` khiến việc “sửa rồi quên ghi lại” không biên dịch được, nên cả một loại lỗi biến mất."],
      },
      mistakes: [
        { wrong: "Struct có property `set` công khai, đặt trong `List<T>` rồi sửa qua biến tạm.", right: "Dùng `readonly record struct` và thay cả phần tử, hoặc dùng class nếu đối tượng có danh tính và thay đổi theo thời gian." },
        { wrong: "Thấy lỗi cập nhật liền đổi struct thành class, rồi trả thẳng object nội bộ ra ngoài.", right: "Hỏi thêm một câu: ai được phép sửa dữ liệu này? Class đưa ra ngoài là cho người khác quyền sửa." },
      ],
      followUp: "Chọn struct khi giá trị nhỏ, bất biến và so sánh theo nội dung. `readonly struct` bảo compiler rằng không field nào đổi, nhờ vậy không sinh bản sao phòng thủ khi gọi method. `record struct` cho sẵn `Equals`, `GetHashCode` và `ToString`, nhưng property của nó vẫn sửa được; muốn bất biến phải viết `readonly record struct`. Đối tượng có vòng đời và danh tính riêng như đơn hàng hay khách hàng thì dùng class.",
      practice: [
        {
          type: "csharp",
          title: "Nạp tiền mà số dư không đổi",
          minutes: 15,
          brief: [
            "Một ví nội bộ bị báo lỗi: nhân viên nạp tiền cho khách, không có exception nào, nhưng số dư vẫn bằng 0.",
            "Sửa `Wallet` để:",
            "- `Deposit` làm số dư tăng thật, và không đụng tới ví của người khác.",
            "- Nạp cho người chưa mở ví thì ném `InvalidOperationException`, không im lặng bỏ qua.",
            "- `Snapshot` trả dữ liệu cho màn hình báo cáo. Màn hình có sửa gì trên đó thì số dư thật cũng không đổi.",
            "Được đổi kiểu `Account`, nhưng giữ nguyên chữ ký của bốn method trong `Wallet`.",
          ],
          starter: cs`public struct Account
{
    public string Owner;
    public decimal Balance;
}

public class Wallet
{
    private readonly List<Account> _accounts = new();

    public void Open(string owner) => _accounts.Add(new Account { Owner = owner });

    public void Deposit(string owner, decimal amount)
    {
        foreach (var account in _accounts)
        {
            if (account.Owner != owner) continue;
            var found = account;
            found.Balance += amount;
        }
    }

    public decimal BalanceOf(string owner) => _accounts.First(a => a.Owner == owner).Balance;

    public Account Snapshot(string owner) => _accounts.First(a => a.Owner == owner);
}
`,
          tests: cs`Wallet New()
{
    var w = new Wallet();
    w.Open("an");
    w.Open("binh");
    return w;
}

Lab.Check("Nạp 100 thì số dư là 100",
    "Biến của foreach là bản sao, và 'var found = account' lại chép thêm lần nữa. Cộng vào bản sao thì phần tử trong List không đổi.",
    () => { var w = New(); w.Deposit("an", 100m); Expect.Equal(100m, w.BalanceOf("an"), "số dư của an"); });

Lab.Check("Nạp nhiều lần thì cộng dồn",
    "Sau mỗi lần nạp, số dư mới phải được ghi lại vào List để lần sau cộng tiếp.",
    () => { var w = New(); w.Deposit("an", 100m); w.Deposit("an", 50.5m); Expect.Equal(150.5m, w.BalanceOf("an"), "số dư của an"); });

Lab.Check("Ví của người khác giữ nguyên",
    "Chỉ thay đúng phần tử tìm thấy. Nếu các tài khoản dùng chung một object thì sửa một ví sẽ đổi cả ví kia.",
    () => { var w = New(); w.Deposit("an", 100m); Expect.Equal(0m, w.BalanceOf("binh"), "số dư của binh"); });

Lab.Check("Nạp vào ví chưa mở thì báo lỗi",
    "Tiền đã nhận mà không ghi vào đâu là lỗi nặng hơn một exception. Không tìm thấy thì phải nói ngay.",
    () => { var w = New(); Expect.Throws<InvalidOperationException>(() => w.Deposit("chi", 10m), "nạp cho 'chi'"); });

Lab.Check("Sửa trên snapshot không làm đổi số dư thật",
    "Nếu Account là class và Snapshot trả về chính object đang nằm trong List, người nhận sửa được số dư thật. Hãy trả về bản sao hoặc một kiểu không sửa được.",
    () =>
    {
        var w = New();
        w.Deposit("an", 100m);
        object snapshot = w.Snapshot("an")!;
        Tamper(snapshot);
        Expect.Equal(100m, w.BalanceOf("an"), "số dư của an sau khi snapshot bị sửa");
    });

Lab.Done();

// Cố ghi đè mọi số decimal trên đối tượng nhận được, như một màn hình viết ẩu
static void Tamper(object target)
{
    var type = target.GetType();
    foreach (var f in type.GetFields()) if (f.FieldType == typeof(decimal) && !f.IsInitOnly) f.SetValue(target, -1m);
    foreach (var p in type.GetProperties()) if (p.PropertyType == typeof(decimal) && p.CanWrite) p.SetValue(target, -1m);
}
`,
          solution: cs`public readonly record struct Account(string Owner, decimal Balance);

public class Wallet
{
    private readonly List<Account> _accounts = new();

    public void Open(string owner) => _accounts.Add(new Account(owner, 0m));

    public void Deposit(string owner, decimal amount)
    {
        var i = IndexOf(owner);
        // Tạo giá trị mới rồi ghi lại vào đúng vị trí trong List
        _accounts[i] = _accounts[i] with { Balance = _accounts[i].Balance + amount };
    }

    public decimal BalanceOf(string owner) => _accounts[IndexOf(owner)].Balance;

    public Account Snapshot(string owner) => _accounts[IndexOf(owner)];

    private int IndexOf(string owner)
    {
        var i = _accounts.FindIndex(a => a.Owner == owner);
        return i >= 0 ? i : throw new InvalidOperationException($"Chưa có ví của {owner}.");
    }
}
`,
          hints: [
            "Trong `foreach (var account in _accounts)`, `account` là gì: phần tử trong List hay bản sao của nó?",
            "Tìm vị trí bằng `FindIndex`, sửa trên bản sao rồi gán ngược lại: `_accounts[i] = …`. `FindIndex` trả về -1 khi không tìm thấy.",
            "Nếu bạn đổi `Account` thành class, bốn tiêu chí đầu sẽ đạt nhưng `Snapshot` lại đưa object thật ra ngoài. Thử `readonly record struct` và biểu thức `with`.",
          ],
          debrief: "Có hai lời giải tốt. Giữ struct bất biến và ghi lại phần tử: `Snapshot` tự động an toàn vì trả về struct là trả về bản sao. Hoặc đổi `Account` thành class nội bộ và để `Snapshot` trả về một record riêng. Cách thứ hai hợp khi tài khoản có thêm nhiều trạng thái. Trong cả hai cách, bạn phải trả lời được câu hỏi: ai được sửa số dư.",
        },
      ],
      recall: [
        {
          q: "Đoạn code này in ra gì?",
          code: cs`struct Score { public int V; }

var scores = new Score[1];
scores[0].V = 9;
Console.WriteLine(scores[0].V);`,
          options: [
            { t: "9", ok: true, why: "Truy cập phần tử mảng cho bạn chính ô nhớ của phần tử, nên phép gán sửa đúng dữ liệu trong mảng." },
            { t: "0", why: "Điều này xảy ra khi bạn sửa một bản sao, ví dụ lấy phần tử ra biến tạm. Ở đây bạn sửa thẳng trên mảng." },
            { t: "Không biên dịch được", why: "Lỗi CS1612 xảy ra với `List<Score>`, vì indexer của List là một method trả về bản sao. Mảng không đi qua method nào." },
            { t: "Văng NullReferenceException", why: "Mảng struct có sẵn dữ liệu mặc định ở mọi ô. Chỉ mảng của class mới chứa toàn null lúc đầu." },
          ],
        },
        {
          q: "`Cart` là class. Sau khi gọi `Reset(cart)`, giỏ hàng của người gọi ra sao?",
          code: cs`static void Reset(Cart cart)
{
    cart = new Cart();
}`,
          options: [
            { t: "Không đổi", ok: true, why: "Tham số `cart` là bản sao của tham chiếu. Gán cho nó một object mới chỉ đổi bản sao đó, biến của người gọi vẫn trỏ object cũ." },
            { t: "Thành giỏ rỗng", why: "Muốn vậy phải sửa trên chính object, ví dụ `cart.Items.Clear()`, hoặc khai báo tham số là `ref`." },
            { t: "Thành null", why: "Không có chỗ nào gán null. Biến của người gọi không hề bị đụng tới." },
            { t: "Rỗng nếu Cart là class, giữ nguyên nếu là struct", why: "Với cả hai, tham số vẫn là một bản sao: bản sao của tham chiếu hoặc bản sao của dữ liệu. Gán lại nó không ảnh hưởng người gọi." },
          ],
        },
      ],
    },

    "f-hashcode": {
      can: "Viết được một kiểu làm key của Dictionary mà tra lần nào cũng ra, và giải thích được vì sao key cũ bị “mất”.",
      master: ["M1"],
      minutes: 30,
      sections: [
        {
          h: "Dictionary tìm key theo hai bước",
          p: [
            "`Dictionary` và `HashSet` không so sánh key của bạn với từng phần tử. Bước một, chúng gọi `GetHashCode` để biết phải nhìn vào ngăn (bucket) nào. Bước hai, chúng gọi `Equals` với những phần tử trong ngăn đó có cùng hash.",
            "Class `Money` có `Equals` đúng nhưng vẫn dùng `GetHashCode` mặc định của `object`, vốn dựa trên danh tính của từng object. Hai object cùng giá trị gần như chắc chắn có hash khác nhau, nên bước một đã dẫn tới sai ngăn. `Equals` không bao giờ được gọi.",
          ],
        },
        {
          h: "Hợp đồng giữa Equals và GetHashCode",
          p: [
            "Hai object `Equals` nhau thì **bắt buộc** cùng hash. Chiều ngược lại không cần: hai object khác nhau được phép trùng hash, chỉ làm tra cứu chậm hơn một chút.",
            "Vì vậy mọi thứ tham gia `GetHashCode` phải tham gia `Equals`, và phải được so theo cùng một cách. `Equals` không phân biệt hoa thường mà `GetHashCode` có phân biệt là vi phạm hợp đồng.",
          ],
        },
        {
          h: "Key phải đứng yên",
          p: [
            "Dictionary nhớ hash tại thời điểm bạn thêm vào. Sửa một field của key sau đó làm hash mới trỏ sang ngăn khác. Phần tử vẫn nằm trong dictionary, vẫn hiện khi `foreach`, nhưng `ContainsKey` trả về false kể cả khi bạn đưa đúng object đó vào.",
          ],
          code: cs`var key = new StockKey { Id = 1 };
var set = new HashSet<StockKey> { key };
key.Id = 2;                       // hash đổi theo
Console.WriteLine(set.Contains(key));   // False
Console.WriteLine(set.Count);           // 1`,
        },
        {
          h: "Chọn cách viết",
          table: {
            head: ["Tình huống", "Nên dùng"],
            rows: [
              ["Key gồm vài giá trị so sánh bình thường", "`record` hoặc `readonly record struct`, compiler sinh cả `Equals`, `GetHashCode` và `==`"],
              ["Cần so sánh đặc biệt, ví dụ không phân biệt hoa thường", "Tự viết cả hai method, dùng cùng một comparer"],
              ["Không sửa được class đó, hoặc chỉ cần khác luật ở một nơi", "Truyền `IEqualityComparer<T>` vào constructor của Dictionary"],
              ["Key chỉ là chuỗi, không phân biệt hoa thường", "`new Dictionary<string, T>(StringComparer.OrdinalIgnoreCase)`"],
            ],
          },
        },
      ],
      fix: {
        title: "Để compiler viết giúp",
        code: cs`// Compiler sinh Equals, GetHashCode, == và ToString khớp nhau
public record Money(decimal Amount, string Currency);

dict[new Money(10, "VND")] = "x";
dict.ContainsKey(new Money(10, "VND"));   // true

// Tự viết thì phải viết đủ cặp
public override bool Equals(object? o) =>
    o is Money m && m.Amount == Amount && m.Currency == Currency;
public override int GetHashCode() => HashCode.Combine(Amount, Currency);`,
        why: ["`record` với tham số vị trí có property `init`, nên key cũng không sửa được sau khi tạo."],
      },
      mistakes: [
        { wrong: "Đưa vào `GetHashCode` một field không tham gia `Equals`, hoặc một field thay đổi theo thời gian.", right: "Chỉ băm những gì `Equals` so sánh, và để chúng là `init` hoặc `readonly`." },
        { wrong: "Viết `return 1;` cho xong. Kết quả vẫn đúng nhưng mọi key dồn vào một ngăn.", right: "Dùng `HashCode.Combine`. Hash dồn cục biến tra cứu O(1) thành O(n)." },
        { wrong: "Lưu `GetHashCode()` của chuỗi vào database hay file.", right: "Hash của `string` được đổi hạt giống theo từng lần chạy process. Cần giá trị ổn định thì dùng SHA-256 hoặc tương tự." },
      ],
      followUp: "Đó là va chạm hash (collision). Dictionary giữ các phần tử cùng ngăn thành một chuỗi liên kết trong mảng nội bộ, rồi đi qua từng phần tử, so hash trước và gọi `Equals` sau. Kết quả vẫn đúng, chỉ tốn thêm vài phép so sánh. Khi rất nhiều key trùng hash, tra cứu chậm dần về O(n).",
      practice: [
        {
          type: "csharp",
          title: "Tồn kho đếm được mà tra không ra",
          minutes: 15,
          brief: [
            "Kho gộp số lượng theo cặp (mã SKU, tên kho). Người quét mã gõ SKU lúc hoa lúc thường, nên `ab-1` và `AB-1` là một. Tên kho thì phân biệt hoa thường.",
            "Có hai triệu chứng: quét `AB-1` không thấy số của `ab-1`, và có mặt hàng biến mất khỏi tra cứu sau khi kiểm kê lại.",
            "Sửa `StockKey` để cả hai hết hẳn. Giữ cú pháp tạo `new StockKey { Sku = …, Warehouse = … }`, và `LastCount` vẫn cập nhật được.",
          ],
          starter: cs`public class StockKey
{
    public string Sku { get; set; } = "";
    public string Warehouse { get; set; } = "";

    // Số đếm của lần kiểm kê gần nhất, cập nhật nhiều lần mỗi ngày
    public int LastCount { get; set; }

    public override bool Equals(object? obj) =>
        obj is StockKey other
        && string.Equals(Sku, other.Sku, StringComparison.OrdinalIgnoreCase)
        && Warehouse == other.Warehouse;

    public override int GetHashCode() => HashCode.Combine(Sku, Warehouse, LastCount);
}
`,
          tests: cs`StockKey Key(string sku, string warehouse) => new() { Sku = sku, Warehouse = warehouse };

Lab.Check("Tra bằng chữ hoa vẫn ra",
    "Equals coi 'ab-1' và 'AB-1' là một, nhưng HashCode.Combine(Sku) băm hai chuỗi này khác nhau. Bằng nhau thì phải cùng hash.",
    () =>
    {
        var stock = new Dictionary<StockKey, int> { [Key("ab-1", "HN")] = 7 };
        Expect.True(stock.TryGetValue(Key("AB-1", "HN"), out var n), "Không tìm thấy key AB-1 / HN");
        Expect.Equal(7, n, "số lượng");
    });

Lab.Check("Kiểm kê lại không làm mất key",
    "LastCount tham gia GetHashCode, nên cập nhật nó làm key trỏ sang ngăn khác. Phần tử vẫn còn trong Dictionary nhưng không tra được nữa.",
    () =>
    {
        var key = Key("ab-1", "HN");
        var stock = new Dictionary<StockKey, int> { [key] = 7 };
        key.LastCount = 99;
        Expect.True(stock.ContainsKey(key), "Không tìm thấy key sau khi đổi LastCount");
    });

Lab.Check("Bằng nhau thì cùng hash",
    "Đây là hợp đồng mà mọi collection dùng hash đều dựa vào.",
    () =>
    {
        foreach (var (a, b) in new[] { ("ab-1", "AB-1"), ("Quạt-9", "QUẠT-9"), ("x", "x") })
        {
            Expect.True(Key(a, "HN").Equals(Key(b, "HN")), $"{a} và {b} phải bằng nhau");
            Expect.Equal(Key(a, "HN").GetHashCode(), Key(b, "HN").GetHashCode(), $"hash của {a} và {b}");
        }
    });

Lab.Check("Kho khác nhau là key khác nhau",
    "Tên kho phân biệt hoa thường, nên không được gộp nhầm hai kho.",
    () =>
    {
        Expect.False(Key("ab-1", "HN").Equals(Key("ab-1", "SG")), "HN và SG không được bằng nhau");
        Expect.False(Key("ab-1", "HN").Equals(Key("ab-1", "hn")), "HN và hn không được bằng nhau");
    });

Lab.Check("Hash phân tán đủ tốt",
    "Trả về một hằng số thì các tiêu chí trên vẫn đạt, nhưng 2.000 mặt hàng dồn vào một ngăn và mỗi lần tra phải đi hết cả ngăn.",
    () => Expect.AtLeast(1900, Enumerable.Range(0, 2000).Select(i => Key($"sku-{i}", "HN").GetHashCode()).Distinct().Count(), "số hash khác nhau trên 2.000 key"));

Lab.Check("Không sửa được Sku và Warehouse sau khi tạo",
    "Khi key còn sửa được thì sớm muộn sẽ có người sửa nó lúc đang nằm trong Dictionary. Dùng init để compiler chặn giúp.",
    () =>
    {
        foreach (var name in new[] { "Sku", "Warehouse" })
        {
            var set = typeof(StockKey).GetProperty(name)!.SetMethod;
            var initOnly = set is null || set.ReturnParameter.GetRequiredCustomModifiers().Any(t => t.Name == "IsExternalInit");
            Expect.True(initOnly, $"{name} vẫn còn 'set' công khai");
        }
    });

Lab.Done();
`,
          solution: cs`public class StockKey
{
    public string Sku { get; init; } = "";
    public string Warehouse { get; init; } = "";

    // Dữ liệu thay đổi thì không được tham gia Equals hay GetHashCode
    public int LastCount { get; set; }

    public override bool Equals(object? obj) =>
        obj is StockKey other
        && string.Equals(Sku, other.Sku, StringComparison.OrdinalIgnoreCase)
        && Warehouse == other.Warehouse;

    // Băm SKU bằng đúng comparer mà Equals dùng
    public override int GetHashCode() =>
        HashCode.Combine(StringComparer.OrdinalIgnoreCase.GetHashCode(Sku), Warehouse);
}
`,
          hints: [
            "Lập danh sách: `Equals` đang so những gì, `GetHashCode` đang băm những gì. Hai danh sách phải khớp nhau, kể cả cách so.",
            "`HashCode.Combine(Sku)` phân biệt hoa thường. `StringComparer.OrdinalIgnoreCase` có method `GetHashCode(string)`.",
            "Đổi `set` thành `init` cho hai property là key. Cú pháp `new StockKey { Sku = … }` vẫn dùng được.",
          ],
          debrief: "Có người chọn `Sku.ToUpperInvariant()` trong cả `Equals` lẫn `GetHashCode`. Cách đó cũng đạt, chỉ tạo thêm một chuỗi mỗi lần tra. Thiết kế gọn hơn nữa là tách `LastCount` ra khỏi key và để nó trong value của Dictionary: key chỉ nên chứa thứ định danh.",
        },
      ],
      recall: [
        {
          q: "Một class override `Equals` nhưng quên `GetHashCode`. Dùng nó với `List<T>.Contains` và `HashSet<T>.Contains` thì sao?",
          options: [
            { t: "`List` tìm đúng, `HashSet` gần như không bao giờ thấy", ok: true, why: "`List.Contains` gọi `Equals` với từng phần tử nên không cần hash. `HashSet` chọn ngăn bằng hash trước, sai ngăn thì không tới lượt `Equals`." },
            { t: "Cả hai đều tìm đúng", why: "`HashSet` cần hash đúng để chọn ngăn. Hash mặc định dựa trên danh tính object, nên hai object cùng giá trị nằm ở hai ngăn." },
            { t: "Cả hai đều sai", why: "`List` không dùng hash. Nó đi lần lượt và gọi `Equals`, nên vẫn đúng." },
            { t: "Không biên dịch được", why: "Compiler chỉ cảnh báo CS0659. Code vẫn chạy, vì thế lỗi này dễ lọt." },
          ],
        },
        {
          q: "Phát biểu nào đúng về hash code?",
          options: [
            { t: "Hai object bằng nhau phải có cùng hash", ok: true, why: "Đây là chiều bắt buộc. Vi phạm nó thì Dictionary và HashSet tìm sai ngăn." },
            { t: "Hai object cùng hash thì bằng nhau", why: "Hash chỉ có 32 bit, nên trùng hash giữa các giá trị khác nhau là bình thường. Dictionary luôn gọi thêm `Equals`." },
            { t: "Hash của một chuỗi giống nhau ở mọi lần chạy", why: "Từ .NET Core, hash của `string` dùng hạt giống ngẫu nhiên theo từng process để chống tấn công dồn hash." },
            { t: "Key nên có hash càng giống nhau càng tốt để gom ngăn", why: "Ngược lại. Hash càng phân tán thì mỗi ngăn càng ít phần tử và tra cứu càng nhanh." },
          ],
        },
      ],
    },

    "f-string-concat": {
      can: "Xuất một file lớn mà không ngốn RAM, và nhận ra vòng lặp nào đang âm thầm tốn O(n²).",
      master: ["M1"],
      minutes: 30,
      sections: [
        {
          h: "Vì sao nối trong vòng lặp lại chậm",
          p: [
            "`string` trong .NET không sửa được sau khi tạo. `s += x` cấp phát một chuỗi mới, chép toàn bộ nội dung cũ sang rồi mới thêm `x`. Ở vòng thứ i, phần phải chép dài bằng tất cả những gì đã nối trước đó.",
            "Tổng công việc là 1 + 2 + … + n, tức O(n²). Tăng số dòng gấp 10 thì thời gian tăng khoảng 100 lần. Mỗi vòng còn bỏ lại một chuỗi tạm cho GC dọn.",
          ],
        },
        {
          h: "StringBuilder và khi nào nó chưa đủ",
          p: [
            "`StringBuilder` giữ một bộ đệm. `Append` chỉ ghi thêm vào cuối, nên tổng chi phí gần như tuyến tính. Biết trước kích thước thì truyền vào constructor để đỡ phải mở rộng.",
            "`StringBuilder` vẫn giữ cả kết quả trong RAM. Khi đích đến là file hoặc HTTP response, hãy ghi thẳng từng dòng vào `TextWriter`: bộ nhớ dùng gần như không đổi, dù có 1.000 hay 100 triệu dòng.",
          ],
          code: cs`// Mỗi lúc chỉ có một dòng nằm trong RAM
using var writer = new StreamWriter(path);
foreach (var row in rows)
    writer.WriteLine($"{row.Id},{row.Total}");`,
        },
        {
          h: "Không phải phép cộng chuỗi nào cũng xấu",
          p: ["`a + \",\" + b` trong một biểu thức được compiler gộp thành một lần `string.Concat`, hoàn toàn ổn. Vấn đề nằm ở việc nối lặp đi lặp lại vào cùng một biến qua nhiều vòng. Nối danh sách có sẵn thì `string.Join` là gọn nhất."],
        },
        {
          h: "Bẫy riêng của máy cài tiếng Việt",
          p: [
            "Số thập phân được in theo thiết lập vùng của máy. Trên máy đặt vi-VN, `12.5m.ToString()` ra `12,5`, và file CSV phân cách bằng dấu phẩy sẽ thừa một cột. Lỗi này hay lọt vì server chạy en-US còn máy của bạn thì không, hoặc ngược lại.",
            "File cho máy đọc thì luôn ghi rõ `CultureInfo.InvariantCulture`. Chỉ dùng định dạng theo vùng khi hiển thị cho người.",
          ],
          code: cs`var line = string.Create(CultureInfo.InvariantCulture, $"{id},{price}");
// hoặc
var text = price.ToString(CultureInfo.InvariantCulture);`,
        },
      ],
      fix: {
        title: "Hai cách sửa, tùy đích đến",
        code: cs`// Cần cả chuỗi trong RAM: StringBuilder
var sb = new StringBuilder(capacity: 700_000);
for (var i = 0; i < 100_000; i++)
    sb.Append(i).Append(',');
return sb.ToString();

// Ghi ra file: không giữ gì trong RAM
using var writer = new StreamWriter(path);
for (var i = 0; i < 100_000; i++) { writer.Write(i); writer.Write(','); }`,
        why: ["`Append(i)` ghi thẳng số vào bộ đệm. `Append(i + \",\")` lại tạo một chuỗi tạm cho mỗi vòng."],
      },
      mistakes: [
        { wrong: "Dùng `StringBuilder` nhưng vẫn viết `sb.Append(a + \",\" + b)` trong vòng lặp nóng.", right: "Tách thành nhiều `Append`, hoặc dùng `sb.Append($\"{a},{b}\")`, bản nội suy này ghi thẳng vào bộ đệm." },
        { wrong: "Method nhận `IEnumerable` nhưng gọi `ToList()` ngay dòng đầu, rồi mới ghi file.", right: "Duyệt tới đâu ghi tới đó. `ToList()` kéo toàn bộ dữ liệu vào RAM và xóa lợi ích của việc ghi theo luồng." },
      ],
      followUp: "Không đủ. 100 triệu dòng, mỗi dòng khoảng 20 ký tự là 2 tỷ ký tự, tức 4 GB, và một chuỗi .NET chỉ chứa được khoảng 1 tỷ ký tự nên `ToString()` sẽ lỗi. Phải ghi theo luồng: mở `StreamWriter` lên file hoặc `Response.Body`, duyệt nguồn dữ liệu và ghi từng dòng. Nguồn cũng phải theo luồng, ví dụ `await foreach` trên `AsAsyncEnumerable()` thay cho `ToListAsync()`.",
      practice: [
        {
          type: "csharp",
          title: "Xuất báo cáo bán hàng ra CSV",
          minutes: 20,
          brief: [
            "Báo cáo đêm bị quá giờ và server hết RAM khi dữ liệu tăng. Code hiện tại nối chuỗi trong vòng lặp.",
            "Viết lại hai method của `SalesCsv`:",
            "- `Export` trả về cả chuỗi, dùng khi báo cáo nhỏ.",
            "- `Write` ghi thẳng ra `TextWriter`, đọc tới đâu ghi tới đó, dùng khi dữ liệu lớn.",
            "Định dạng: dòng đầu `Id,Product,Price`, mỗi bản ghi một dòng, xuống dòng bằng `\\n`. Giá luôn dùng dấu chấm, trên máy nào cũng vậy.",
          ],
          given: cs`public record Sale(int Id, string Product, decimal Price);
`,
          starter: cs`using System.Globalization;
using System.Text;

public static class SalesCsv
{
    public static string Export(IReadOnlyList<Sale> sales)
    {
        var csv = "Id,Product,Price\n";
        foreach (var s in sales)
            csv += s.Id + "," + s.Product + "," + s.Price + "\n";
        return csv;
    }

    public static void Write(IEnumerable<Sale> sales, TextWriter output)
    {
        output.Write(Export(sales.ToList()));
    }
}
`,
          tests: cs`using System.Globalization;
using System.Text;

static IEnumerable<Sale> Rows(int n) => Enumerable.Range(1, n).Select(i => new Sale(i, "P" + i, i + 0.5m));

Lab.Check("Export ra đúng định dạng",
    "So từng ký tự: dòng tiêu đề, dấu phẩy, dấu chấm thập phân và ký tự xuống dòng ở cuối mỗi dòng.",
    () => Expect.Equal("Id,Product,Price\n1,P1,1.5\n2,P2,2.5\n", SalesCsv.Export(Rows(2).ToList()), "nội dung CSV"));

Lab.Check("Export 4.000 dòng cấp phát dưới 3 MB",
    "Kết quả chỉ khoảng 120 KB. Nối bằng += chép lại toàn bộ phần đã có ở mỗi vòng, nên tốn hàng trăm MB cho cùng một kết quả.",
    () =>
    {
        var rows = Rows(4000).ToList();
        var bytes = Measure.Allocated(() => SalesCsv.Export(rows), rounds: 1);
        Expect.AtMost(3_000_000L, bytes, "số byte cấp phát");
    });

Lab.Check("Write ra đúng nội dung",
    "Hai method phải cho cùng một định dạng.",
    () =>
    {
        var output = new StringWriter { NewLine = "\n" };
        SalesCsv.Write(Rows(3), output);
        Expect.Equal(SalesCsv.Export(Rows(3).ToList()), output.ToString(), "nội dung ghi ra");
    });

Lab.Check("Write đọc tới đâu ghi tới đó",
    "Gom hết vào List rồi mới ghi thì với 100 triệu dòng sẽ hết RAM. Duyệt trực tiếp trên IEnumerable và ghi ngay từng dòng.",
    () =>
    {
        var output = new CountingWriter();
        long writtenWhenLastRowRead = 0;
        IEnumerable<Sale> Source()
        {
            for (var i = 1; i <= 5000; i++)
            {
                if (i == 5000) writtenWhenLastRowRead = output.Chars;
                yield return new Sale(i, "P" + i, i);
            }
        }
        SalesCsv.Write(Source(), output);
        Expect.AtLeast(50_000L, writtenWhenLastRowRead, "số ký tự đã ghi khi mới đọc tới dòng cuối");
    });

Lab.Check("Máy đặt tiếng Việt vẫn ra dấu chấm",
    "Trên máy vi-VN, 1.5m.ToString() ra '1,5' và làm lệch cột CSV. Ghi rõ CultureInfo.InvariantCulture.",
    () =>
    {
        var old = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = new CultureInfo("vi-VN");
        try
        {
            Expect.Contains("\n1,P1,1.5\n", SalesCsv.Export(Rows(1).ToList()), "Export");
            var output = new StringWriter { NewLine = "\n" };
            SalesCsv.Write(Rows(1), output);
            Expect.Contains("\n1,P1,1.5\n", output.ToString(), "Write");
        }
        finally { CultureInfo.CurrentCulture = old; }
    });

Lab.Done();

sealed class CountingWriter : TextWriter
{
    public long Chars { get; private set; }
    public override Encoding Encoding => Encoding.UTF8;
    public override void Write(char value) => Chars++;
    public override void Write(char[] buffer, int index, int count) => Chars += count;
    public override void Write(string? value) => Chars += value?.Length ?? 0;
    public override void Write(ReadOnlySpan<char> buffer) => Chars += buffer.Length;
}
`,
          solution: cs`using System.Globalization;
using System.Text;

public static class SalesCsv
{
    public static string Export(IReadOnlyList<Sale> sales)
    {
        var buffer = new StringBuilder(sales.Count * 32);
        using var writer = new StringWriter(buffer, CultureInfo.InvariantCulture);
        Write(sales, writer);
        return buffer.ToString();
    }

    public static void Write(IEnumerable<Sale> sales, TextWriter output)
    {
        output.Write("Id,Product,Price\n");
        foreach (var s in sales)
        {
            output.Write(s.Id.ToString(CultureInfo.InvariantCulture));
            output.Write(',');
            output.Write(s.Product);
            output.Write(',');
            output.Write(s.Price.ToString(CultureInfo.InvariantCulture));
            output.Write('\n');
        }
    }
}
`,
          hints: [
            "Bắt đầu từ `Write`: ghi dòng tiêu đề, rồi `foreach` và gọi `output.Write(...)` cho từng cột. Không gọi `ToList()`.",
            "`Export` có thể gọi lại `Write` với một `StringWriter`. Như vậy định dạng chỉ nằm ở một chỗ.",
            "`s.Price.ToString(CultureInfo.InvariantCulture)` luôn ra dấu chấm. `WriteLine` dùng `\\r\\n` trên Windows, nên hãy ghi `'\\n'` trực tiếp.",
          ],
          debrief: "Lời giải để `Export` gọi `Write`, nên hai đường xuất không thể lệch định dạng nhau. Nếu tên sản phẩm có thể chứa dấu phẩy hoặc dấu nháy thì phải bọc trong dấu nháy kép; trong dự án thật hãy dùng thư viện như CsvHelper thay vì tự viết.",
        },
      ],
      recall: [
        {
          q: "Vòng lặp nào có tổng chi phí O(n²)?",
          options: [
            { t: "`foreach (var x in items) s += x;`", ok: true, why: "Mỗi vòng chép lại toàn bộ chuỗi đã có, nên chi phí tăng dần theo từng vòng." },
            { t: "`foreach (var x in items) sb.Append(x);`", why: "`Append` ghi vào cuối bộ đệm. Lúc mở rộng, StringBuilder thêm một khối mới chứ không chép lại phần cũ." },
            { t: "`foreach (var x in items) writer.Write(x);`", why: "Ghi ra luồng không phải chép lại những gì đã ghi." },
            { t: "`string.Join(\",\", items)`", why: "`Join` gom kết quả vào một bộ đệm rồi tạo chuỗi một lần." },
          ],
        },
        {
          q: "Server chạy en-US, máy kế toán chạy vi-VN. File CSV xuất từ máy kế toán bị lệch cột ở cột giá. Sửa ở đâu là đúng gốc?",
          options: [
            { t: "Khi ghi file, định dạng số bằng `CultureInfo.InvariantCulture`", ok: true, why: "File cho máy đọc cần một định dạng cố định, không phụ thuộc máy đang chạy." },
            { t: "Đổi thiết lập vùng của máy kế toán sang en-US", why: "Chỉ chữa được một máy, và làm đổi cách hiển thị ngày, số của mọi phần mềm khác trên máy đó." },
            { t: "Đổi dấu phân cách CSV sang dấu chấm phẩy", why: "Cột không lệch nữa, nhưng số vẫn là `12,5` trên máy này và `12.5` trên máy kia. Bên nhận vẫn đọc sai." },
            { t: "Dùng `StringBuilder` thay cho phép cộng chuỗi", why: "Việc đó giải quyết tốc độ. Cách in số không thay đổi." },
          ],
        },
      ],
    },

    "f-rethrow": {
      can: "Xử lý exception mà không làm mất dấu vết: biết khi nào để nó đi qua, khi nào bọc lại, và ghi log ở đúng một nơi.",
      master: ["M1", "M5"],
      minutes: 35,
      sections: [
        {
          h: "Stack trace được ghi khi nào",
          p: [
            "Exception ghi lại đường đi của nó khi lan qua từng method. `throw ex;` là một lần ném mới: runtime xóa dấu vết cũ và bắt đầu ghi lại từ dòng đó. Vì vậy log luôn chỉ vào dòng 42, còn chỗ hỏng thật trong `ProcessOrder` thì biến mất.",
            "`throw;` không kèm biến ném lại chính exception đang xử lý và giữ nguyên dấu vết. Analyzer CA2200 sẽ nhắc khi bạn viết `throw ex`.",
          ],
        },
        {
          h: "Ba lựa chọn khi bắt được exception",
          table: {
            head: ["Bạn có thể làm gì", "Viết thế nào"],
            rows: [
              ["Xử lý được thật (thử lại, trả giá trị thay thế)", "Bắt đúng kiểu, xử lý, không ném lại"],
              ["Bổ sung được ngữ cảnh nghiệp vụ (đơn nào, khách nào)", "Bọc: `throw new PaymentFailedException(..., ex)`, exception gốc nằm trong `InnerException`"],
              ["Không làm được gì", "Đừng bắt. Để nó đi lên"],
            ],
          },
          after: ["Bộ lọc `catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)` chỉ bắt đúng trường hợp bạn xử lý được, các lỗi khác đi qua như chưa có khối catch nào."],
        },
        {
          h: "Ghi log một lần, ở nơi xử lý cuối",
          p: [
            "Bắt, ghi log rồi ném lại ở ba tầng sẽ cho ba dòng log của cùng một lỗi. Lúc có sự cố, người trực đếm nhầm thành ba lỗi. Hãy để exception đi lên và ghi log ở nơi quyết định kết quả cuối cùng: middleware, job runner hoặc handler.",
            "Đưa cả object exception vào logger: `_log.LogError(ex, \"Thanh toán đơn {OrderId} thất bại\", id)`. Chỉ ghi `ex.Message` là mất kiểu lỗi, stack trace và nguyên nhân gốc.",
          ],
        },
        {
          h: "Hủy không phải là lỗi",
          p: ["Khi người dùng đóng tab hoặc request hết giờ, .NET báo bằng `OperationCanceledException`. Đó là kết quả bình thường. `catch (Exception)` gom luôn nó vào nhóm lỗi, làm log đầy cảnh báo giả. Hãy tách nó ra trước."],
        },
      ],
      fix: {
        title: "Tầng giữa bổ sung ngữ cảnh, tầng ngoài ghi log",
        code: cs`// Tầng nghiệp vụ: chỉ bắt lỗi mình hiểu, bọc lại và giữ nguyên gốc
try { ProcessOrder(order); }
catch (PaymentGatewayException ex)
{
    throw new OrderFailedException($"Đơn {order.Id} không thanh toán được", ex);
}

// Tầng ngoài cùng: ghi log đúng một lần, có cả exception
catch (OperationCanceledException) { throw; }
catch (Exception ex)
{
    _log.LogError(ex, "Xử lý đơn {OrderId} thất bại", order.Id);
    throw;
}`,
        why: ["Cần ném lại ở một chỗ khác, ví dụ exception lấy từ thread khác, thì dùng `ExceptionDispatchInfo.Capture(ex).Throw()` để vẫn giữ stack trace."],
      },
      mistakes: [
        { wrong: "`catch (Exception) { return null; }`: lỗi biến mất, rồi một `NullReferenceException` nổ ở nơi khác.", right: "Không xử lý được thì đừng bắt. Null không mang theo lý do." },
        { wrong: "Bọc exception nhưng quên truyền exception gốc: `throw new AppException(ex.Message)`.", right: "Luôn truyền `ex` vào tham số `innerException`." },
      ],
      followUp: "Bọc khi tầng của bạn biết thêm điều gì mà tầng dưới không biết, hoặc khi không muốn để lộ chi tiết công nghệ ra ngoài. Tầng thanh toán ném `HttpRequestException`, nhưng người gọi cần biết đơn nào thất bại và có thử lại được không, nên bọc thành `PaymentFailedException` kèm `OrderId`. Nếu chỉ chép lại message cũ, không thêm thông tin gì, thì đừng bọc.",
      practice: [
        {
          type: "csharp",
          title: "Lỗi thanh toán không để lại dấu vết",
          minutes: 20,
          brief: [
            "Bộ phận vận hành kêu: log chỉ có một câu “Timeout”, không biết của đơn nào, hỏng ở đâu. Mỗi lần khách bấm hủy, log cũng báo lỗi đỏ.",
            "Sửa `PaymentService` và `CheckoutHandler`:",
            "- Cổng từ chối (`GatewayException`) thì `Pay` ném `PaymentFailedException` có `OrderId`, giữ exception gốc bên trong.",
            "- Lỗi khác đi qua `Pay` nguyên vẹn, stack trace vẫn chỉ tới `GatewayClient`.",
            "- `Handle` ghi log **đúng một lần** cho mỗi lần thất bại, kèm cả exception, rồi trả về `Failed`.",
            "- Người dùng hủy (`OperationCanceledException`) thì `Handle` trả về `Canceled` và không ghi log lỗi.",
          ],
          given: cs`public enum CheckoutResult { Paid, Failed, Canceled }

public interface ILog { void Error(string message, Exception? ex = null); }

public class GatewayException(string code) : Exception("Cổng thanh toán từ chối, mã " + code)
{
    public string Code { get; } = code;
}

public class PaymentFailedException(string message, int orderId, Exception inner) : Exception(message, inner)
{
    public int OrderId { get; } = orderId;
}

// Cổng giả lập: số tiền quyết định kết quả
public class GatewayClient
{
    public virtual void Charge(decimal amount)
    {
        if (amount == 1) throw new GatewayException("DECLINED");
        if (amount == 2) throw new TimeoutException("Timeout");
        if (amount == 3) throw new OperationCanceledException();
    }
}
`,
          starter: cs`public class PaymentService(GatewayClient gateway, ILog log)
{
    public void Pay(int orderId, decimal amount)
    {
        try
        {
            gateway.Charge(amount);
        }
        catch (Exception ex)
        {
            log.Error(ex.Message);
            throw ex;
        }
    }
}

public class CheckoutHandler(PaymentService payments, ILog log)
{
    public CheckoutResult Handle(int orderId, decimal amount)
    {
        try
        {
            payments.Pay(orderId, amount);
            return CheckoutResult.Paid;
        }
        catch (Exception ex)
        {
            log.Error("Lỗi: " + ex.Message);
            return CheckoutResult.Failed;
        }
    }
}
`,
          tests: cs`(PaymentService pay, CheckoutHandler handler, ListLog log) New()
{
    var log = new ListLog();
    var pay = new PaymentService(new GatewayClient(), log);
    return (pay, new CheckoutHandler(pay, log), log);
}

Lab.Check("Thanh toán thành công",
    "Luồng bình thường không được ảnh hưởng bởi phần xử lý lỗi.",
    () =>
    {
        var (_, handler, log) = New();
        Expect.Equal(CheckoutResult.Paid, handler.Handle(7, 100m), "kết quả");
        Expect.Equal(0, log.Entries.Count, "số dòng log lỗi");
    });

Lab.Check("Cổng từ chối thì biết ngay là đơn nào",
    "Bọc GatewayException thành PaymentFailedException để thêm OrderId, và truyền exception gốc vào tham số inner.",
    () =>
    {
        var (pay, _, _) = New();
        var ex = Expect.Throws<PaymentFailedException>(() => pay.Pay(7, 1m), "Pay khi cổng từ chối");
        Expect.Equal(7, ex.OrderId, "OrderId");
        Expect.True(ex.InnerException is GatewayException, "InnerException phải là GatewayException gốc");
    });

Lab.Check("Lỗi lạ đi qua với stack trace gốc",
    "'throw ex' ghi đè stack trace nên không còn thấy GatewayClient.Charge. Đừng bắt lỗi mình không xử lý được, hoặc ném lại bằng 'throw;'.",
    () =>
    {
        var (pay, _, _) = New();
        var ex = Expect.Throws<TimeoutException>(() => pay.Pay(7, 2m), "Pay khi timeout");
        Expect.Contains("GatewayClient.Charge", ex.StackTrace, "stack trace");
    });

Lab.Check("Mỗi lần thất bại chỉ có một dòng log",
    "Cả PaymentService lẫn CheckoutHandler cùng ghi log thì một lỗi thành hai. Chỉ ghi ở nơi quyết định kết quả cuối cùng.",
    () =>
    {
        foreach (var amount in new[] { 1m, 2m })
        {
            var (_, handler, log) = New();
            Expect.Equal(CheckoutResult.Failed, handler.Handle(7, amount), "kết quả");
            Expect.Equal(1, log.Entries.Count, $"số dòng log khi amount = {amount}");
        }
    });

Lab.Check("Log có đủ exception, không chỉ message",
    "Chỉ ghi ex.Message là mất kiểu lỗi, stack trace và InnerException. Truyền cả ex vào logger.",
    () =>
    {
        var (_, handler, log) = New();
        handler.Handle(7, 2m);
        Expect.True(log.Entries.Count > 0 && log.Entries[^1].Ex is TimeoutException, "Dòng log phải kèm TimeoutException");
    });

Lab.Check("Khách hủy không phải là lỗi",
    "OperationCanceledException là kết quả bình thường khi người dùng bỏ ngang. Bắt nó trước khối catch chung và không ghi log lỗi.",
    () =>
    {
        var (_, handler, log) = New();
        Expect.Equal(CheckoutResult.Canceled, handler.Handle(7, 3m), "kết quả");
        Expect.Equal(0, log.Entries.Count, "số dòng log lỗi");
    });

Lab.Done();

sealed class ListLog : ILog
{
    public List<(string Message, Exception? Ex)> Entries { get; } = new();
    public void Error(string message, Exception? ex = null) => Entries.Add((message, ex));
}
`,
          solution: cs`public class PaymentService(GatewayClient gateway, ILog log)
{
    private readonly ILog _log = log;   // giữ lại cho các việc khác, tầng này không ghi log lỗi

    public void Pay(int orderId, decimal amount)
    {
        try
        {
            gateway.Charge(amount);
        }
        catch (GatewayException ex)
        {
            // Tầng này biết thêm OrderId nên mới bọc; mọi lỗi khác tự đi lên
            throw new PaymentFailedException($"Đơn {orderId} bị từ chối, mã {ex.Code}", orderId, ex);
        }
    }
}

public class CheckoutHandler(PaymentService payments, ILog log)
{
    public CheckoutResult Handle(int orderId, decimal amount)
    {
        try
        {
            payments.Pay(orderId, amount);
            return CheckoutResult.Paid;
        }
        catch (OperationCanceledException)
        {
            return CheckoutResult.Canceled;
        }
        catch (Exception ex)
        {
            log.Error($"Thanh toán đơn {orderId} thất bại", ex);
            return CheckoutResult.Failed;
        }
    }
}
`,
          hints: [
            "`PaymentService` hiểu được loại lỗi nào? Chỉ bắt đúng loại đó. Các loại còn lại không cần khối catch.",
            "Thứ tự các khối catch quan trọng: kiểu cụ thể đứng trước `catch (Exception)`.",
            "Bỏ hẳn lệnh ghi log trong `Pay`. Trong `Handle`, truyền `ex` làm tham số thứ hai của `log.Error`.",
          ],
          debrief: "Để ý `Pay` không còn `catch (Exception)`. Đó là phần lớn của lời giải: code xử lý lỗi tốt thường ngắn hơn code cũ. Trong ASP.NET Core, vai trò của `CheckoutHandler` thường do exception handler middleware đảm nhận, nên controller và service hầu như không cần try/catch.",
        },
      ],
      recall: [
        {
          q: "Hàm này được gọi khi `Load` ném `SqlException`. Người gọi nhận được gì?",
          code: cs`try { return Load(id); }
catch (Exception ex)
{
    throw new DataException("Không đọc được dữ liệu");
}`,
          options: [
            { t: "`DataException` không còn dấu vết của `SqlException`", ok: true, why: "Exception gốc không được truyền vào `innerException`, nên mất cả mã lỗi SQL lẫn stack trace." },
            { t: "`DataException` có `InnerException` là `SqlException`", why: "Runtime không tự gắn. Phải viết `new DataException(\"…\", ex)`." },
            { t: "`SqlException` với stack trace gốc", why: "Exception gốc đã bị khối catch giữ lại. Người gọi chỉ thấy exception mới." },
            { t: "null", why: "Hàm không trả về gì vì nó kết thúc bằng một exception." },
          ],
        },
        {
          q: "Service gọi API đối tác, API trả lỗi 503. Service không có cách xử lý nào. Nên làm gì trong service?",
          options: [
            { t: "Không bắt, để middleware ghi log và trả lỗi cho client", ok: true, why: "Không xử lý được và cũng không thêm được ngữ cảnh thì khối catch chỉ thêm nhiễu." },
            { t: "Bắt, ghi log rồi `throw;`", why: "Giữ được stack trace, nhưng middleware sẽ ghi log lần nữa. Một lỗi thành hai dòng." },
            { t: "Bắt và trả về danh sách rỗng", why: "Người dùng thấy “không có dữ liệu” trong khi thật ra hệ thống đang hỏng. Đây là kiểu lỗi khó tìm nhất." },
            { t: "Bắt rồi `throw ex;` để người gọi biết", why: "Người gọi vẫn biết nếu bạn không bắt, còn `throw ex` thì xóa mất stack trace." },
          ],
        },
      ],
    },

    "f-dispose": {
      can: "Dùng file, stream và mọi tài nguyên của hệ điều hành mà không rò rỉ, kể cả khi có exception giữa chừng.",
      master: ["M1"],
      minutes: 30,
      sections: [
        {
          h: "GC không đóng file giúp bạn",
          p: [
            "`FileStream` bọc một handle của hệ điều hành. Chừng nào handle chưa đóng, Windows còn coi file là đang được dùng, nên không ai xóa được. Handle chỉ được trả lại khi gọi `Dispose`.",
            "GC theo dõi bộ nhớ, không theo dõi handle. Finalizer rồi cũng đóng file, nhưng có thể là vài giây, vài phút, hoặc không bao giờ nếu process ít cấp phát bộ nhớ.",
          ],
        },
        {
          h: "Mất dữ liệu còn tệ hơn khóa file",
          p: ["`StreamWriter` giữ chữ trong bộ đệm và chỉ đẩy xuống file khi đầy, khi `Flush` hoặc khi `Dispose`. Nó không có finalizer. Quên `Dispose` thì phần cuối file không bao giờ được ghi: file mở ra được, thiếu vài dòng cuối, và không có lỗi nào."],
        },
        {
          h: "using làm gì",
          p: [
            "`using` là cách viết gọn của `try/finally`: ra khỏi khối là `Dispose` được gọi, dù kết thúc bình thường, `return` sớm hay có exception. Nhiều `using` thì đóng theo thứ tự ngược với lúc mở.",
          ],
          code: cs`using var reader = new StreamReader(source);
using var writer = new StreamWriter(target);
// … exception ở đây thì cả hai vẫn được đóng: writer trước, reader sau`,
        },
        {
          h: "Ai tạo ra thì người đó dọn",
          p: [
            "Class nào giữ một tài nguyên `IDisposable` trong field thì chính nó cũng phải là `IDisposable` và đóng field đó trong `Dispose`. Người dùng class mới có cách để trả tài nguyên.",
            "Ngược lại, tài nguyên do người khác đưa vào thì đừng tự ý đóng. Trong ASP.NET Core, object lấy từ DI container do container đóng khi hết scope, bạn không gọi `Dispose` cho nó.",
          ],
        },
      ],
      fix: {
        title: "Dispose writer là đủ",
        code: cs`// Dispose StreamWriter sẽ flush bộ đệm rồi đóng luôn stream bên dưới
using var writer = new StreamWriter(path);
writer.Write(csv);

// Trong code async, dùng await using để lần flush cuối không chặn thread
await using var log = new StreamWriter(path);
await log.WriteAsync(csv);`,
        why: ["Gọi `Close()` ở cuối hàm không thay được `using`: exception xảy ra trước đó thì dòng `Close()` không bao giờ chạy."],
      },
      mistakes: [
        { wrong: "Gọi `Close()` ở dòng cuối của hàm.", right: "Dùng `using` để việc đóng không phụ thuộc hàm có chạy tới cuối hay không." },
        { wrong: "`return new StreamReader(path)` bên trong một khối `using` của chính nó.", right: "Người gọi nhận một stream đã đóng. Ai nhận object thì người đó chịu trách nhiệm `Dispose`." },
      ],
      followUp: "`using` gọi `Dispose()`, còn `await using` gọi `DisposeAsync()` và chờ nó xong mà không chặn thread. Cần dùng khi việc đóng có thể phải làm I/O: `StreamWriter` flush phần còn lại xuống đĩa hoặc mạng, transaction của EF Core rollback qua kết nối database. Object phải implement `IAsyncDisposable`. Trong ASP.NET Core nên ưu tiên `await using` với stream và transaction.",
      practice: [
        {
          type: "csharp",
          title: "Nhật ký giao dịch thiếu dòng cuối",
          minutes: 15,
          brief: [
            "Hai lỗi từ ca trực đêm: nhật ký giao dịch luôn thiếu vài dòng cuối, và script sao lưu không xóa được file nguồn sau khi gặp dòng hỏng.",
            "- `AuditLog` phải trả được file. Gọi `Dispose` hai lần cũng không lỗi.",
            "- `Backup.Copy` đóng cả hai file trong mọi trường hợp, kể cả khi gặp dòng hỏng và ném `InvalidDataException`.",
            "- `Backup.Copy` gặp dòng hỏng thì không để lại file đích dở dang.",
          ],
          starter: cs`public class AuditLog
{
    private readonly StreamWriter _writer;

    public AuditLog(string path) => _writer = new StreamWriter(path, append: true);

    public void Write(string line) => _writer.WriteLine(line);
}

public static class Backup
{
    // Chép từng dòng, bỏ dòng trống. Trả về số dòng đã chép.
    public static int Copy(string source, string target)
    {
        var reader = new StreamReader(source);
        var writer = new StreamWriter(target);
        var count = 0;
        while (reader.ReadLine() is { } line)
        {
            if (line.StartsWith("#ERR")) throw new InvalidDataException("Dòng hỏng: " + line);
            if (line.Length == 0) continue;
            writer.WriteLine(line);
            count++;
        }
        reader.Close();
        writer.Close();
        return count;
    }
}
`,
          tests: cs`var dir = Directory.CreateTempSubdirectory("nf-dispose-").FullName;
string At(string name) => Path.Combine(dir, name);

// Mở độc quyền: chỉ thành công khi không còn ai giữ file
static void ExpectFree(string path, string what)
{
    try { using var _ = new FileStream(path, FileMode.Open, FileAccess.ReadWrite, FileShare.None); }
    catch (IOException) { Expect.Fail($"{what} vẫn đang bị giữ"); }
}

Lab.Check("Nhật ký đủ mọi dòng sau khi đóng",
    "StreamWriter giữ chữ trong bộ đệm. Chỉ Flush hoặc Dispose mới đẩy phần cuối xuống file. AuditLog giữ một StreamWriter nên chính nó phải là IDisposable.",
    () =>
    {
        var log = new AuditLog(At("audit.txt"));
        for (var i = 1; i <= 50; i++) log.Write("giao dịch " + i);
        if (log is not IDisposable d) { Expect.Fail("AuditLog chưa implement IDisposable, người dùng không có cách nào trả file"); return; }
        d.Dispose();
        Expect.Equal(50, File.ReadAllLines(At("audit.txt")).Length, "số dòng trong file");
        ExpectFree(At("audit.txt"), "File nhật ký");
    });

Lab.Check("Dispose hai lần không lỗi",
    "Người dùng có thể vừa gọi Dispose vừa đặt trong using. Quy ước của .NET là lần gọi thứ hai không làm gì.",
    () =>
    {
        var log = new AuditLog(At("twice.txt"));
        if (log is not IDisposable d) { Expect.Fail("AuditLog chưa implement IDisposable"); return; }
        d.Dispose();
        d.Dispose();
    });

Lab.Check("Copy chép đúng và trả cả hai file",
    "Sau khi hàm kết thúc, không file nào còn bị giữ.",
    () =>
    {
        File.WriteAllLines(At("a.txt"), ["một", "", "hai"]);
        Expect.Equal(2, Backup.Copy(At("a.txt"), At("b.txt")), "số dòng đã chép");
        Expect.Sequence(["một", "hai"], File.ReadAllLines(At("b.txt")), "nội dung file đích");
        ExpectFree(At("a.txt"), "File nguồn");
        ExpectFree(At("b.txt"), "File đích");
    });

Lab.Check("Gặp dòng hỏng vẫn trả file nguồn",
    "Exception nhảy qua hai dòng Close() ở cuối hàm. using đảm bảo Dispose chạy dù hàm kết thúc kiểu nào.",
    () =>
    {
        File.WriteAllLines(At("bad.txt"), ["một", "#ERR 17", "hai"]);
        Expect.Throws<InvalidDataException>(() => Backup.Copy(At("bad.txt"), At("bad-out.txt")), "Copy khi có dòng hỏng");
        ExpectFree(At("bad.txt"), "File nguồn");
    });

Lab.Check("Thất bại thì không để lại file đích dở dang",
    "Một bản sao lưu thiếu nửa sau nguy hiểm hơn là không có bản nào, vì người ta tưởng nó đầy đủ. Ghi ra file tạm rồi đổi tên khi xong, hoặc xóa file đích khi có lỗi.",
    () =>
    {
        File.WriteAllLines(At("bad2.txt"), ["một", "#ERR 17"]);
        try { Backup.Copy(At("bad2.txt"), At("out2.txt")); } catch (InvalidDataException) { }
        Expect.False(File.Exists(At("out2.txt")), "File đích dở dang vẫn còn");
    });

try { Directory.Delete(dir, true); } catch (IOException) { }
Lab.Done();
`,
          solution: cs`public sealed class AuditLog : IDisposable
{
    private readonly StreamWriter _writer;

    public AuditLog(string path) => _writer = new StreamWriter(path, append: true);

    public void Write(string line) => _writer.WriteLine(line);

    // StreamWriter.Dispose tự bỏ qua lần gọi thứ hai
    public void Dispose() => _writer.Dispose();
}

public static class Backup
{
    public static int Copy(string source, string target)
    {
        var temp = target + ".tmp";
        try
        {
            var count = CopyLines(source, temp);
            File.Move(temp, target, overwrite: true);   // chỉ lộ diện khi đã đủ
            return count;
        }
        catch
        {
            File.Delete(temp);
            throw;
        }
    }

    private static int CopyLines(string source, string target)
    {
        using var reader = new StreamReader(source);
        using var writer = new StreamWriter(target);
        var count = 0;
        while (reader.ReadLine() is { } line)
        {
            if (line.StartsWith("#ERR")) throw new InvalidDataException("Dòng hỏng: " + line);
            if (line.Length == 0) continue;
            writer.WriteLine(line);
            count++;
        }
        return count;
    }
}
`,
          hints: [
            "`AuditLog` giữ một `StreamWriter` trong field. Ai sẽ đóng nó? Thêm `: IDisposable` và một method `Dispose`.",
            "Trong `Copy`, đổi hai dòng `var` thành `using var` rồi bỏ hai dòng `Close()`.",
            "Muốn xóa file đích khi lỗi thì writer phải đóng trước. Tách phần chép ra một method riêng để `using` kết thúc xong rồi mới xóa hoặc đổi tên.",
          ],
          debrief: "Ghi ra file tạm rồi `File.Move` là cách làm quen thuộc khi file sẽ có người khác đọc: họ hoặc thấy bản cũ, hoặc thấy bản mới đầy đủ, không bao giờ thấy bản dở. Bạn sẽ gặp lại ý tưởng này ở transaction của database.",
        },
      ],
      recall: [
        {
          q: "File xuất ra mở được, nhưng luôn thiếu khoảng 2 KB cuối, không có exception nào. Nguyên nhân dễ gặp nhất?",
          options: [
            { t: "`StreamWriter` chưa được `Dispose` nên bộ đệm chưa ghi xuống", ok: true, why: "Bộ đệm chỉ được đẩy xuống khi đầy, khi `Flush` hoặc `Dispose`. Phần chưa đầy cuối cùng mất khi object bị bỏ rơi." },
            { t: "GC đã thu hồi chuỗi trước khi ghi", why: "Chuỗi đang được dùng thì GC không thu hồi. Dữ liệu đã nằm trong bộ đệm của writer, chỉ là chưa được đẩy đi." },
            { t: "Đĩa đầy", why: "Đĩa đầy thì có `IOException`, và phần thiếu không đều đặn như vậy." },
            { t: "File bị khóa bởi process khác", why: "Bị khóa thì lỗi xuất hiện ngay khi mở file." },
          ],
        },
        {
          q: "Class `ReportSender` nhận `HttpClient` từ DI qua constructor và giữ trong field. Nó có nên `Dispose` HttpClient đó không?",
          options: [
            { t: "Không, vì nó không phải bên tạo ra", ok: true, why: "Ai tạo thì người đó dọn. Object do DI đưa vào thì container hoặc factory quản lý vòng đời." },
            { t: "Có, vì HttpClient là IDisposable", why: "Là `IDisposable` chưa đủ. Đóng một object dùng chung sẽ làm hỏng những nơi khác đang dùng nó." },
            { t: "Có, nhưng chỉ trong finalizer", why: "Finalizer không dùng để đóng object managed khác, và bạn vẫn không phải chủ của nó." },
            { t: "Không, vì GC sẽ tự đóng kết nối", why: "Kết luận đúng nhưng lý do sai. GC không đảm bảo thời điểm đóng; ở đây lý do là quyền sở hữu." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-fresher-csharp",
    title: "Sổ quỹ nhóm",
    goal: "Tự viết một thư viện nhỏ đọc sổ thu chi, cộng tiền đúng, báo lỗi đúng chỗ và xuất báo cáo. Không có code mẫu để sửa.",
    master: ["M1", "M5"],
    minutes: 90,
    brief: [
      "Nhóm bạn ghi thu chi trong một file CSV. File do nhiều người sửa tay nên có dòng hỏng. Bạn viết phần đọc và tổng hợp.",
      "Project gồm hai phần: tự viết thư viện, rồi review bản do AI viết cho cùng yêu cầu.",
    ],
    parts: [
      {
        type: "csharp",
        title: "Viết thư viện Ledger",
        minutes: 65,
        brief: [
          "Mỗi dòng dữ liệu có dạng `ngày,danh mục,số tiền,đơn vị`, ví dụ `2026-12-01,Ăn uống,-250000,VND`. Dòng đầu là tiêu đề. Bỏ qua dòng trống.",
          "Bạn cần viết:",
          "- `Money`: cộng hai số tiền cùng đơn vị; khác đơn vị thì ném `InvalidOperationException`. Hai số tiền cùng giá trị và đơn vị là bằng nhau, kể cả khi dùng làm key.",
          "- `Ledger.Read(TextReader)`: trả về các dòng hợp lệ **và** danh sách lỗi có số dòng trong file (tiêu đề là dòng 1). Một dòng hỏng không làm mất các dòng khác.",
          "- `Ledger.Totals(...)`: tổng theo danh mục và đơn vị. Danh mục không phân biệt hoa thường, giữ cách viết gặp đầu tiên.",
          "- `Ledger.WriteReport(...)`: ghi `danh mục,tổng,đơn vị` mỗi dòng, sắp theo danh mục rồi đơn vị, xuống dòng bằng `\\n`. Số luôn dùng dấu chấm.",
          "`Read` và `WriteReport` không được đóng reader hay writer, vì đó là của người gọi.",
        ],
        starter: cs`using System.Globalization;

// Giữ nguyên tên kiểu, tên method và tham số. Phần thân do bạn viết.
public readonly record struct Money(decimal Amount, string Currency)
{
    public static Money operator +(Money a, Money b) => throw new NotImplementedException();
}

public record Entry(DateOnly Date, string Category, Money Amount);

public record LineError(int Line, string Reason);

public record LedgerFile(IReadOnlyList<Entry> Entries, IReadOnlyList<LineError> Errors);

public static class Ledger
{
    public static LedgerFile Read(TextReader reader) => throw new NotImplementedException();

    public static IReadOnlyList<(string Category, Money Total)> Totals(IEnumerable<Entry> entries) => throw new NotImplementedException();

    public static void WriteReport(IEnumerable<Entry> entries, TextWriter output) => throw new NotImplementedException();
}
`,
        tests: cs`using System.Globalization;

const string Sample = "Ngày,Danh mục,Số tiền,Đơn vị\n2026-12-01,Ăn uống,-250000,VND\n2026-12-02,Lương,30000000,VND\n\n2026-12-03,ăn uống,-49500.5,VND\n2026-12-04,Du lịch,-120.25,USD\n";
static LedgerFile Read(string text) => Ledger.Read(new StringReader(text));

Lab.Check("Money cộng đúng và từ chối khác đơn vị",
    "Cộng 100 USD với 100 VND ra 200 gì đó là lỗi âm thầm. Kiểu dữ liệu phải chặn được nó.",
    () =>
    {
        Expect.Equal(new Money(30m, "VND"), new Money(10m, "VND") + new Money(20m, "VND"), "tổng");
        Expect.Throws<InvalidOperationException>(() => { _ = new Money(1m, "USD") + new Money(1m, "VND"); }, "cộng khác đơn vị");
    });

Lab.Check("Money dùng làm key được",
    "10.0 và 10.00 là cùng số tiền, nên phải cùng hash. record struct lo việc này nếu bạn không tự viết lại Equals.",
    () =>
    {
        var set = new HashSet<Money> { new(10.0m, "VND") };
        Expect.True(set.Contains(new Money(10.00m, "VND")), "Không tìm thấy 10.00 VND");
    });

Lab.Check("Đọc đủ dòng hợp lệ, bỏ dòng trống",
    "Dòng trống ở giữa file là bình thường, không phải lỗi.",
    () =>
    {
        var file = Read(Sample);
        Expect.Equal(4, file.Entries.Count, "số dòng hợp lệ");
        Expect.Equal(0, file.Errors.Count, "số lỗi");
        Expect.Equal(new Entry(new DateOnly(2026, 12, 4), "Du lịch", new Money(-120.25m, "USD")), file.Entries[3], "dòng cuối");
    });

Lab.Check("Dòng hỏng được báo đúng số dòng",
    "Đếm số dòng theo file thật, tính cả tiêu đề và dòng trống, để người dùng mở file ra là thấy ngay.",
    () =>
    {
        var file = Read("h\n2026-12-01,A,1,VND\n\n2026-13-01,B,1,VND\n2026-12-02,C,abc,VND\n2026-12-03,D,1\n2026-12-04,E,5,VND\n");
        Expect.Sequence([4, 5, 6], file.Errors.Select(e => e.Line), "các dòng lỗi");
        Expect.Sequence(["A", "E"], file.Entries.Select(e => e.Category), "các dòng vẫn đọc được");
        Expect.True(file.Errors.All(e => !string.IsNullOrWhiteSpace(e.Reason)), "Lỗi nào cũng phải có lý do");
    });

Lab.Check("Tổng theo danh mục, không phân biệt hoa thường",
    "Người ghi sổ gõ 'Ăn uống' lúc hoa lúc thường. Gộp bằng comparer không phân biệt hoa thường và giữ tên gặp đầu tiên.",
    () =>
    {
        var totals = Ledger.Totals(Read(Sample).Entries);
        var food = totals.Single(t => string.Equals(t.Category, "Ăn uống", StringComparison.OrdinalIgnoreCase));
        Expect.Equal("Ăn uống", food.Category, "tên danh mục");
        Expect.Equal(new Money(-299500.5m, "VND"), food.Total, "tổng ăn uống");
    });

Lab.Check("Cùng danh mục, khác đơn vị thì tách riêng",
    "Gộp USD vào VND là sai số liệu. Khóa gộp phải gồm cả đơn vị.",
    () =>
    {
        var totals = Ledger.Totals(Read("h\n2026-12-01,Du lịch,-100,USD\n2026-12-02,Du lịch,-500000,VND\n").Entries);
        Expect.Equal(2, totals.Count, "số dòng tổng");
    });

Lab.Check("Báo cáo đúng định dạng, kể cả trên máy tiếng Việt",
    "File cho máy đọc phải dùng InvariantCulture. Kiểm luôn thứ tự sắp xếp và ký tự xuống dòng.",
    () =>
    {
        var old = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = new CultureInfo("vi-VN");
        try
        {
            var output = new StringWriter();
            Ledger.WriteReport(Read("h\n2026-12-01,B,1.5,VND\n2026-12-01,A,2.25,VND\n2026-12-01,A,1,USD\n").Entries, output);
            Expect.Equal("A,1,USD\nA,2.25,VND\nB,1.5,VND\n", output.ToString(), "báo cáo");
        }
        finally { CultureInfo.CurrentCulture = old; }
    });

Lab.Check("Không đóng reader và writer của người gọi",
    "Ai mở thì người đó đóng. Người gọi có thể còn đọc hoặc ghi tiếp sau khi hàm của bạn chạy xong.",
    () =>
    {
        var reader = new TrackingReader(Sample); var output = new TrackingWriter();
        Ledger.WriteReport(Ledger.Read(reader).Entries, output);
        Expect.False(reader.Disposed, "reader đã bị đóng");
        Expect.False(output.Disposed, "writer đã bị đóng");
    });

Lab.Done();

sealed class TrackingReader(string s) : StringReader(s) { public bool Disposed; protected override void Dispose(bool d) { Disposed = true; base.Dispose(d); } }
sealed class TrackingWriter : StringWriter { public bool Disposed; protected override void Dispose(bool d) { Disposed = true; base.Dispose(d); } }
`,
        solution: cs`using System.Globalization;

public readonly record struct Money(decimal Amount, string Currency)
{
    public static Money operator +(Money a, Money b) =>
        a.Currency == b.Currency
            ? a with { Amount = a.Amount + b.Amount }
            : throw new InvalidOperationException($"Không cộng được {a.Currency} với {b.Currency}.");
}

public record Entry(DateOnly Date, string Category, Money Amount);

public record LineError(int Line, string Reason);

public record LedgerFile(IReadOnlyList<Entry> Entries, IReadOnlyList<LineError> Errors);

public static class Ledger
{
    public static LedgerFile Read(TextReader reader)
    {
        var entries = new List<Entry>();
        var errors = new List<LineError>();
        var number = 0;
        while (reader.ReadLine() is { } line)
        {
            number++;
            if (number == 1 || string.IsNullOrWhiteSpace(line)) continue;
            if (TryParse(line, out var entry, out var reason)) entries.Add(entry!);
            else errors.Add(new LineError(number, reason));
        }
        return new LedgerFile(entries, errors);
    }

    private static bool TryParse(string line, out Entry? entry, out string reason)
    {
        entry = null;
        var cells = line.Split(',', StringSplitOptions.TrimEntries);
        if (cells.Length != 4) { reason = $"Cần 4 cột, có {cells.Length}"; return false; }
        if (!DateOnly.TryParseExact(cells[0], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date)) { reason = $"Ngày không hợp lệ: {cells[0]}"; return false; }
        if (!decimal.TryParse(cells[2], NumberStyles.Number, CultureInfo.InvariantCulture, out var amount)) { reason = $"Số tiền không hợp lệ: {cells[2]}"; return false; }
        entry = new Entry(date, cells[1], new Money(amount, cells[3]));
        reason = "";
        return true;
    }

    public static IReadOnlyList<(string Category, Money Total)> Totals(IEnumerable<Entry> entries)
    {
        // Tên gặp đầu tiên là tên hiển thị
        var names = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var totals = new Dictionary<(string Category, string Currency), Money>();
        foreach (var e in entries)
        {
            if (!names.TryGetValue(e.Category, out var name)) names[e.Category] = name = e.Category;
            var key = (name, e.Amount.Currency);
            totals[key] = totals.TryGetValue(key, out var sum) ? sum + e.Amount : e.Amount;
        }
        return totals.Select(t => (t.Key.Category, t.Value)).ToList();
    }

    public static void WriteReport(IEnumerable<Entry> entries, TextWriter output)
    {
        var rows = Totals(entries)
            .OrderBy(t => t.Category, StringComparer.Ordinal)
            .ThenBy(t => t.Total.Currency, StringComparer.Ordinal);
        foreach (var (category, total) in rows)
            output.Write($"{category},{total.Amount.ToString(CultureInfo.InvariantCulture)},{total.Currency}\n");
    }
}
`,
        hints: [
          "Làm theo thứ tự các tiêu chí: `Money` trước, rồi `Read`, rồi `Totals`. Chạy test sau mỗi bước.",
          "`DateOnly.TryParseExact` và `decimal.TryParse` nhận `CultureInfo.InvariantCulture`. Dùng `TryParse` thay cho try/catch vì dòng hỏng là chuyện bình thường ở đây.",
        ],
        debrief: "So bài của bạn với lời giải ở ba điểm: dòng hỏng có được coi là dữ liệu bình thường (trả về trong `Errors`) thay vì exception không, luật cộng tiền có nằm trong `Money` thay vì rải ở nhiều nơi không, và có chỗ nào bạn quên `InvariantCulture` không.",
      },
      {
        type: "steps",
        title: "Review bản do AI viết",
        minutes: 25,
        brief: [
          "Đồng nghiệp nhờ AI viết phần đọc và gộp số liệu cho cùng yêu cầu. Code biên dịch được và chạy đúng với file mẫu.",
          "Tìm mọi lỗi sẽ gây sai số liệu, mất dấu vết hoặc rò tài nguyên khi chạy với dữ liệu thật.",
        ],
        code: {
          lang: "csharp",
          text: cs`public class CategoryKey
{
    public string Name { get; set; } = "";
    public string Currency { get; set; } = "";
    public override bool Equals(object? o) =>
        o is CategoryKey k && k.Name.ToLower() == Name.ToLower() && k.Currency == Currency;
    public override int GetHashCode() => HashCode.Combine(Name, Currency);
}

public class LedgerImporter(ILogger log)
{
    public Dictionary<CategoryKey, decimal> Import(string path)
    {
        var totals = new Dictionary<CategoryKey, decimal>();
        var reader = new StreamReader(path);
        reader.ReadLine();
        while (reader.ReadLine() is { } line)
        {
            if (line.Length == 0) continue;
            try
            {
                var c = line.Split(',');
                var key = new CategoryKey { Name = c[1], Currency = c[3] };
                var amount = decimal.Parse(c[2]);
                totals[key] = totals.GetValueOrDefault(key) + amount;
            }
            catch (Exception ex)
            {
                log.LogWarning(ex.Message);
            }
        }
        reader.Close();
        return totals;
    }
}`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng có lỗi. Có bốn lỗi.",
            lines: [
              { at: "GetHashCode()", label: "Hash phân biệt hoa thường", why: "`Equals` không phân biệt hoa thường nhưng hash thì có. “Ăn uống” và “ăn uống” thành hai dòng tổng khác nhau." },
              { at: "new StreamReader(path)", label: "StreamReader không nằm trong using", why: "`Close()` ở cuối hàm chỉ chạy khi mọi thứ suôn sẻ. Lỗi đọc đĩa giữa chừng là file bị giữ." },
              { at: "decimal.Parse", label: "Parse số theo vùng của máy", why: "`decimal.Parse(\"49500.5\")` trên máy vi-VN hiểu dấu chấm là phân cách hàng nghìn và cho ra 495005. Không có exception, số liệu sai gấp 10 lần." },
              { at: ["catch (Exception ex)", "log.LogWarning"], label: "Nuốt lỗi, chỉ ghi message", why: "Dòng hỏng bị bỏ qua mà người dùng không biết. Log không có số dòng, không có exception, nên không tìm lại được dòng nào hỏng." },
            ],
            decoys: [
              { at: "        reader.ReadLine();", why: "Đọc bỏ dòng tiêu đề là đúng yêu cầu." },
              { at: "line.Length == 0", why: "Bỏ dòng trống là đúng yêu cầu." },
              { at: "GetValueOrDefault", why: "`GetValueOrDefault` trả về 0 khi chưa có key, nên phép cộng này đúng. Lỗi gộp sai nằm ở key." },
              { at: "reader.Close();", why: "Dòng này không sai, chỉ là không đủ. Lỗi nằm ở chỗ mở file mà không có `using`." },
              { at: ["string Name { get", "string Currency { get"], why: "`set` công khai trên key là thiết kế kém, nhưng trong hàm này không ai sửa key sau khi thêm. Ưu tiên lỗi gây sai số liệu trước." },
            ],
            maxWrong: 1,
          },
          {
            kind: "one",
            q: "Bạn chỉ kịp yêu cầu sửa một lỗi trước khi phát hành chiều nay. Chọn lỗi nào?",
            options: [
              { t: "Parse số theo vùng của máy", ok: true, why: "Nó làm sai số tiền mà không báo gì, và xảy ra trên mọi dòng có phần lẻ khi chạy ở máy vi-VN. Sai số liệu âm thầm nặng hơn lỗi dừng hẳn." },
              { t: "StreamReader không nằm trong using", why: "Chỉ gây rắc rối khi có lỗi đọc giữa chừng, và triệu chứng (file bị khóa) dễ nhận ra." },
              { t: "Hash phân biệt hoa thường", why: "Báo cáo bị tách dòng, nhưng cộng lại vẫn đúng tổng, và người đọc nhìn là thấy." },
              { t: "Nuốt lỗi, chỉ ghi message", why: "Đáng sửa sớm vì làm thiếu số liệu. Nhưng nó chỉ ảnh hưởng dòng hỏng, còn lỗi parse ảnh hưởng cả dòng đúng." },
            ],
          },
        ],
        hints: ["Chạy thầm trong đầu với ba dữ liệu: danh mục viết hoa thường lẫn lộn, số tiền có phần lẻ trên máy vi-VN, và một dòng thiếu cột."],
        debrief: "Khi review code do AI viết, chạy đúng với file mẫu không nói lên nhiều. Hãy tự đặt ra dữ liệu xấu: chữ hoa thường, số lẻ, máy khác vùng, dòng hỏng, và lỗi xảy ra giữa chừng.",
      },
    ],
  },
};
