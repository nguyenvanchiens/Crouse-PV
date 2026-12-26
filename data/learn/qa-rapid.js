// Đáp án và câu kiểm tra cho 62 câu "hỏi nhanh". Cách soạn: docs/AUTHORING.md.
const cs = String.raw;

export default {
  qa: {
    "r-abstract-interface": {
      answer: [
        "Interface là hợp đồng, nói kiểu này làm được việc gì. Abstract class là lớp cha viết dở: có field, constructor, code dùng chung, và chừa vài method cho lớp con điền vào. Một class chỉ kế thừa được một lớp cha, nhưng implement được nhiều interface.",
        "Từ C# 8, method trong interface có thể có thân mặc định. Interface vẫn không có field instance, nên không giữ được trạng thái cho từng object.",
        "Tôi chọn interface cho thứ cần thay thế, ví dụ `IEmailSender`: DI tiêm bản thật, test dùng bản giả. Tôi chọn abstract class khi các lớp con chia sẻ cả trạng thái lẫn trình tự. Ví dụ `ImportJob` đếm số dòng lỗi và chạy ba bước đọc, kiểm, ghi; lớp cho CSV và Excel chỉ viết bước đọc.",
      ],
      code: cs`public abstract class ImportJob
{
    protected int Errors;                       // trạng thái dùng chung
    public void Run() { foreach (var row in Read()) Save(row); }
    protected abstract IEnumerable<string> Read();  // lớp con điền vào
    private void Save(string row) { /* kiểm rồi ghi */ }
}`,
      trap: "“Từ C# 8 interface có code rồi nên hai thứ như nhau.” Câu này mất điểm vì bỏ qua trạng thái và constructor, đúng hai thứ khiến abstract class còn lý do tồn tại.",
      followUp: "Thêm một method không có thân vào interface thì mọi class đang implement nó đều gãy build. Tệ hơn là khi interface nằm trong thư viện và bên dùng chưa build lại: chương trình có thể ném `TypeLoadException` lúc chạy. Có ba cách làm nhẹ hơn. Một là tạo interface mới, ví dụ `IEmailSenderV2`, ai cần thì implement thêm. Hai là cho method một thân mặc định, nếu có mặc định hợp lý. Ba là coi đây là thay đổi phá vỡ: tăng phiên bản major, báo trước và cho các team thời gian chuyển.",
      check: {
        q: "Thư viện thêm `Preview` có thân mặc định vào `INotifier`. Class `SmsNotifier` cũ không sửa gì. Đoạn gọi này ra sao?",
        code: cs`interface INotifier
{
    void Send(string text);
    string Preview(string text) => "[" + text + "]";
}
class SmsNotifier : INotifier { public void Send(string text) { } }

var sms = new SmsNotifier();
Console.WriteLine(sms.Preview("hi"));`,
        options: [
          { t: "Không biên dịch, vì `sms` có kiểu class", ok: true, why: "Method mặc định chỉ thấy được qua biến kiểu interface. Đổi thành `INotifier sms = new SmsNotifier();` thì in ra `[hi]`. Với kiểu class, compiler báo CS1061." },
          { t: "In ra `[hi]`, vì class thừa hưởng thân mặc định", why: "Class không thừa hưởng method mặc định như thừa hưởng từ lớp cha. Method đó vẫn thuộc về interface." },
          { t: "Không biên dịch, vì class chưa implement `Preview`", why: "Có thân mặc định thì class không bắt buộc phải implement. Phần khai báo class vẫn hợp lệ, lỗi nằm ở dòng gọi." },
          { t: "Ném `NotImplementedException` khi chạy", why: "Runtime không tự ném exception này. Nó chỉ xuất hiện khi có người viết `throw new NotImplementedException()`." },
        ],
      },
    },

    "r-ref-out-in": {
      answer: [
        "Cả ba đều truyền chính biến của người gọi thay vì bản sao. Khác nhau ở chỗ ai phải gán và ai được sửa.",
        "`ref`: biến phải có giá trị trước khi truyền, method đọc và gán lại được. `out`: không cần gán trước, nhưng method bắt buộc gán trước khi return. `in`: truyền tham chiếu chỉ đọc, method gán vào là lỗi biên dịch.",
        "Tôi gặp `out` nhiều nhất, trong mẫu `TryParse` và `TryGetValue`: vừa trả về có hay không, vừa trả giá trị. `in` chỉ đáng dùng với struct lớn, ví dụ ma trận 64 byte gọi hàng triệu lần. `ref` thì hiếm trong code nghiệp vụ. Khi cần trả về hai giá trị, tôi dùng tuple hoặc record vì dễ đọc hơn và dùng được với async.",
      ],
      code: cs`if (int.TryParse(input, out var quantity)) Order(quantity);   // out
static void Swap(ref int a, ref int b) => (a, b) = (b, a);      // ref
static double Trace(in Matrix4x4 m) => m.M11 + m.M22 + m.M33 + m.M44; // in`,
      trap: "“Class truyền kiểu tham chiếu nên khỏi cần `ref`.” Sai một nửa: sửa property thì người gọi thấy, còn gán tham số sang object mới thì không. Muốn thay cả object của người gọi vẫn phải có `ref`.",
      followUp: "“`in` có luôn nhanh hơn truyền thường không?” Không. Với `int` hay struct nhỏ, chép giá trị rẻ hơn đi qua tham chiếu. Với struct không khai báo `readonly`, compiler còn phải tạo bản sao phòng thủ mỗi khi gọi method của nó, vì không chắc method đó có sửa dữ liệu hay không. Vì vậy chỉ dùng `in` với struct lớn và là `readonly struct`, sau khi đã đo. Ngoài ra method `async` không nhận tham số `ref`, `out` hay `in`.",
      check: {
        q: "Bạn viết method đọc cấu hình: có thì trả giá trị, không có thì báo là không có, và không ném exception. Method này không gọi I/O. Chữ ký nào đúng tập quán .NET và người gọi khó dùng sai nhất?",
        options: [
          { t: "`bool TryGet(string key, out string? value)`", ok: true, why: "Đúng mẫu `Try…` như `TryParse`. Người gọi phải kiểm tra kết quả bool mới vào nhánh dùng giá trị, và compiler ép method gán `value` ở mọi nhánh." },
          { t: "`void Get(string key, ref string? value)`", why: "Người gọi phải gán trước một giá trị vô nghĩa, và khi biến không đổi thì không biết là không tìm thấy hay giá trị vốn như vậy." },
          { t: "`bool TryGet(string key, in string? value)`", why: "`in` là chỉ đọc. Method không gán được vào `value`, nên không trả được gì ra ngoài." },
          { t: "`string Get(string key)` và trả về chuỗi rỗng", why: "Chuỗi rỗng có thể là một giá trị cấu hình hợp lệ. Người gọi không phân biệt được hai trường hợp." },
        ],
      },
    },

    "r-const-readonly": {
      answer: [
        "`const` là hằng số lúc biên dịch, `readonly` là field chỉ gán được một lần lúc chạy. Khác biệt đó kéo theo mọi thứ còn lại.",
        "Compiler chép thẳng giá trị `const` vào assembly gọi nó. `readonly` được đọc từ field thật, gán ở chỗ khai báo hoặc trong constructor, nên mỗi object có thể mang giá trị khác nhau. `static readonly` là một bản cho cả kiểu, gán khi khai báo hoặc trong static constructor.",
        "Tôi dùng `const` cho thứ không bao giờ đổi, như số giây trong một phút. Giá trị `DateTime`, `TimeSpan` hay object thì phải là `static readonly`, vì `const` không nhận. Riêng hằng `public` trong thư viện dùng chung, tôi chọn `static readonly`: đổi `const` từ 5 thành 8 mà bên gọi không build lại thì bên gọi vẫn chạy với số 5.",
      ],
      code: cs`public const int SecondsPerMinute = 60;                 // không bao giờ đổi
public static readonly TimeSpan Timeout = TimeSpan.FromSeconds(30);
private readonly string _connection;                    // mỗi object một giá trị`,
      trap: "“`static readonly List<string>` thì không ai sửa được.” Sai: chỉ field là không gán lại được, còn danh sách vẫn `Add` thoải mái. Nói vậy cho thấy bạn nhầm tham chiếu cố định với dữ liệu cố định.",
      followUp: "“Muốn một danh sách hằng thật sự không ai sửa được thì viết thế nào?” Dùng kiểu bất biến: `static readonly ImmutableArray<string>` hoặc `FrozenSet<string>` khi cần tra cứu nhanh. Để lộ ra ngoài dưới dạng `IReadOnlyList<string>` chưa đủ, vì người gọi có thể ép kiểu về `List<string>` rồi sửa. Bọc bằng `AsReadOnly()` thì chặn được việc ép kiểu đó.",
      check: {
        q: "`libA` có `public const int Rate = 5` và `public static readonly int RateRo = 5`. Bạn đổi cả hai thành 8, build riêng `libA.dll` rồi chép đè lên server. App gọi `libA` không build lại. App thấy gì?",
        options: [
          { t: "`Rate` là 5, `RateRo` là 8", ok: true, why: "Số 5 đã được chép vào IL của app lúc biên dịch. `RateRo` thì được đọc từ `libA.dll` lúc chạy nên thấy giá trị mới." },
          { t: "Cả hai đều là 8", why: "Chỉ đúng khi app được build lại với `libA` mới. `const` không được đọc từ DLL lúc chạy." },
          { t: "`Rate` là 8, `RateRo` là 5", why: "Ngược lại. `const` mới là thứ bị chép cứng vào bên gọi." },
          { t: "App ném `MissingFieldException`", why: "Field vẫn còn đủ. App thậm chí không tìm tới field `Rate`, vì giá trị đã nằm sẵn trong IL của nó." },
        ],
      },
    },

    "r-value-reference": {
      answer: [
        "Biến value type chứa chính dữ liệu, biến reference type chứa một tham chiếu tới object trên heap. Vì vậy cùng một phép gán `b = a` nhưng kết quả khác nhau.",
        "Với `int`, `DateTime`, `enum` hay `struct`, phép gán chép dữ liệu: sửa `b` không đụng tới `a`. Với `class`, mảng hay `string`, phép gán chép tham chiếu: hai biến cùng trỏ một object. `string` là reference type nhưng không sửa được sau khi tạo, nên dùng có cảm giác như value type.",
        "Value type không phải lúc nào cũng nằm trên stack. Field `int Age` của class `Customer` nằm trên heap, bên trong object `Customer`. Hiểu điều này giúp tránh lỗi rất hay gặp: lấy struct ra khỏi `List`, sửa, rồi thắc mắc vì sao danh sách không đổi.",
      ],
      trap: "“Value type nằm trên stack, reference type nằm trên heap.” Interviewer thường hỏi vặn ngay: vậy `int` trong một class nằm đâu? Khác biệt cốt lõi là phép gán chép cái gì.",
      followUp: "“`string` là reference type, sao truyền vào method rồi đổi mà bên ngoài không thấy?” Vì `string` bất biến. `s += \"x\"` tạo chuỗi mới rồi gán cho tham số `s`, mà tham số chỉ là bản sao của tham chiếu. Biến bên ngoài vẫn trỏ chuỗi cũ. Muốn trả chuỗi mới ra ngoài thì return nó, hoặc khai báo tham số `ref`.",
      check: {
        q: "`Point` là struct, `Box` là class có field `Point P`. Đoạn code in ra gì?",
        code: cs`struct Point { public int X; }
class Box { public Point P; }

var a = new Box();
var b = a;
b.P.X = 7;
Console.WriteLine(a.P.X);`,
        options: [
          { t: "7", ok: true, why: "`Box` là class nên `a` và `b` trỏ cùng một object. `b.P.X` sửa thẳng vào field nằm trong object đó, nên nhìn từ `a` cũng thấy." },
          { t: "0", why: "Chỉ ra 0 nếu `Box` cũng là struct, khi đó `b = a` chép toàn bộ dữ liệu. Ở đây phép gán chỉ chép tham chiếu." },
          { t: "Lỗi biên dịch CS1612", why: "CS1612 xảy ra khi `P` là property, vì getter trả về bản sao. Ở đây `P` là field nên sửa được trực tiếp." },
          { t: "Ném `NullReferenceException`", why: "`P` là struct nên luôn có dữ liệu mặc định, không bao giờ null." },
        ],
      },
    },

    "r-boxing": {
      answer: [
        "Boxing là bọc một value type vào object trên heap, xảy ra khi bạn gán nó cho biến kiểu `object` hoặc interface. Unboxing là lấy giá trị đó ra bằng phép ép kiểu.",
        "Mỗi lần boxing là một lần cấp phát và một lần chép. Làm một lần thì không sao. Làm trong vòng lặp hàng triệu lần thì GC phải chạy liên tục. Unboxing đòi đúng kiểu gốc: hộp chứa `int` mà ép sang `long` sẽ ném `InvalidCastException`.",
        "Cách tránh chính là generic. `List<int>` giữ thẳng các số, còn `ArrayList` bọc từng số vào object. Những chỗ hay dính mà khó thấy: truyền struct vào tham số `object`, hoặc gọi struct qua interface. Tôi chỉ đi săn boxing khi profiler cho thấy đoạn đó cấp phát nhiều.",
      ],
      code: cs`object o = 5;            // boxing: tạo object mới trên heap
int ok = (int)o;         // unboxing đúng kiểu
long bad = (long)o;      // InvalidCastException
long fine = (int)o;      // lấy ra int trước, rồi mới đổi sang long`,
      trap: "“Ép `int` sang `long` luôn được nên unbox sang `long` cũng được.” Phép đổi số và phép unbox là hai việc khác nhau. Trả lời vậy là chưa từng gặp lỗi này trong thực tế.",
      followUp: "“Gọi method của struct qua biến interface có bị boxing không?” Gán struct vào biến interface là boxing, và từ đó bạn làm việc với bản trong hộp, không phải bản gốc. Nếu viết method generic có ràng buộc, `void Run<T>(T x) where T : IShape`, thì lời gọi không boxing, vì JIT sinh code riêng cho từng value type.",
      check: {
        q: "Đoạn code này in ra gì?",
        code: cs`interface ICounter { void Inc(); }
struct Counter : ICounter { public int N; public void Inc() => N++; }

var c = new Counter();
ICounter i = c;
i.Inc();
i.Inc();
Console.WriteLine(c.N);`,
        options: [
          { t: "0", ok: true, why: "Phép gán `i = c` bọc một bản sao của `c` vào object mới. Hai lần `Inc` tăng bản sao trong hộp lên 2, còn `c` không ai đụng tới." },
          { t: "2", why: "Sẽ là 2 nếu `Counter` là class. Với struct, `i` trỏ tới bản sao trong hộp chứ không trỏ tới `c`." },
          { t: "1", why: "Hộp chỉ được tạo một lần ở phép gán, và cả hai lời gọi đều tác động lên hộp đó. Không có trường hợp nào ra 1." },
          { t: "Không biên dịch, struct không gán được cho interface", why: "Struct implement được interface và gán được cho biến interface. Cái giá là một lần boxing." },
        ],
      },
    },

    "r-overload-override": {
      answer: [
        "Overload là nhiều method cùng tên nhưng khác tham số. Override là lớp con viết lại method `virtual` hoặc `abstract` của lớp cha. Khác nhau quan trọng nhất là thời điểm chọn method.",
        "Overload được compiler chọn, dựa trên kiểu khai báo của đối số. Override được chọn lúc chạy, dựa trên kiểu thật của object. Vì thế `Shape s = new Circle(); s.Draw()` gọi `Draw` của `Circle`.",
        "`new` đứng trước method thì che method của lớp cha chứ không thay nó. Gọi qua biến kiểu lớp cha vẫn chạy bản của lớp cha. Tôi gần như không dùng `new`, trừ khi lớp cha nằm ở thư viện ngoài và phiên bản mới của nó thêm một method trùng tên với method có sẵn của tôi.",
      ],
      code: cs`class Base { public virtual string V() => "cha"; public string N() => "cha"; }
class Child : Base { public override string V() => "con"; public new string N() => "con"; }

Base b = new Child();
b.V();   // "con": chọn theo kiểu thật
b.N();   // "cha": chọn theo kiểu của biến`,
      trap: "“`new` cũng là override, chỉ khác cách viết.” Đoạn code trên cho thấy kết quả khác hẳn. Nhầm chỗ này dẫn tới lỗi “đã sửa ở lớp con mà không chạy”.",
      followUp: "“Hai method chỉ khác kiểu trả về thì có là overload không?” Không, code đó không biên dịch được. Chữ ký dùng để phân biệt overload gồm tên, số lượng, kiểu và cách truyền tham số, không tính kiểu trả về. Lý do là lời gọi `Get();` không cho compiler biết bạn muốn bản nào.",
      check: {
        q: "Kết quả in ra là gì?",
        code: cs`static class Printer
{
    public static string Show(object o) => "object";
    public static string Show(string s) => "string";
}

object x = "xin chào";
Console.WriteLine(Printer.Show(x));`,
        options: [
          { t: "object", ok: true, why: "Overload được chọn lúc biên dịch theo kiểu khai báo của `x`, là `object`. Giá trị thật bên trong là chuỗi không ảnh hưởng tới lựa chọn." },
          { t: "string", why: "Đây là cách nghĩ của override, chọn theo kiểu thật lúc chạy. Overload không làm vậy, trừ khi bạn ép `x` sang `dynamic`." },
          { t: "Lỗi biên dịch vì lời gọi mơ hồ", why: "Chỉ có `Show(object)` nhận được biến kiểu `object`, nên không có gì mơ hồ. `Show(string)` cần phép ép kiểu tường minh." },
          { t: "Ném `InvalidCastException` khi chạy", why: "Không có phép ép kiểu nào diễn ra. `x` được truyền thẳng vào tham số kiểu `object`." },
        ],
      },
    },

    "r-oop-pillars": {
      answer: [
        "Bốn tính chất là đóng gói, kế thừa, đa hình và trừu tượng. Tôi giải thích bằng module thanh toán.",
        "**Đóng gói**: `Order.Total` có `private set`, muốn đổi phải gọi `AddItem`, nên không ai đặt được tổng tiền âm. **Trừu tượng**: phần còn lại của hệ thống chỉ thấy `IPaymentGateway.ChargeAsync`, không biết bên trong gọi HTTP hay ký HMAC.",
        "**Kế thừa**: `MomoGateway` và `VnpayGateway` cùng kế thừa `HttpGatewayBase` để dùng lại phần ghi log và timeout. **Đa hình**: code gọi `gateway.ChargeAsync(...)` giống nhau, còn hành vi tùy object thật là cổng nào.",
        "Trong bốn cái, tôi cẩn thận nhất với kế thừa, vì lớp con dính chặt vào chi tiết của lớp cha. Khi chỉ cần dùng lại code, tôi ưu tiên chứa object khác bên trong.",
      ],
      trap: "Đọc thuộc bốn định nghĩa rồi lấy ví dụ `Animal`, `Dog`, `Cat`. Interviewer không biết được bạn có dùng OOP thật hay không, nên thường hỏi lại “trong dự án của bạn thì sao”.",
      followUp: "“Đóng gói và trừu tượng khác nhau chỗ nào?” Đóng gói bảo vệ trạng thái: dữ liệu để private và chỉ đổi qua method có kiểm tra. Trừu tượng giảm thứ người dùng phải biết: chỉ lộ ra thao tác cần thiết. Một class có thể trừu tượng tốt mà đóng gói tệ, ví dụ interface gọn nhưng lại trả ra `List<OrderItem>` nội bộ cho ai cũng `Add` được.",
      check: {
        q: "Class này cho phép tổng tiền lệch với danh sách hàng. Nguyên nhân là vi phạm tính chất nào, và sửa ở đâu?",
        code: cs`public class Cart
{
    public List<Item> Items { get; } = new();
    public decimal Total { get; private set; }
    public void Add(Item i) { Items.Add(i); Total += i.Price; }
}`,
        options: [
          { t: "Đóng gói: lộ `List`, nên trả ra danh sách chỉ đọc", ok: true, why: "`Items` không có setter nhưng danh sách bên trong vẫn sửa được. Ai đó gọi `cart.Items.Add(x)` là `Total` sai. Giữ `List` làm field private và trả ra `IReadOnlyList<Item>`." },
          { t: "Đóng gói: `Total` cần chuyển sang `public set`", why: "Làm vậy còn hở thêm: bên ngoài gán được tổng tiền tùy ý. `private set` hiện tại là đúng." },
          { t: "Đa hình: `Add` cần khai báo là `virtual`", why: "Cho lớp con viết lại `Add` không ngăn được ai sửa thẳng `Items`. Lỗi nằm ở quyền truy cập dữ liệu." },
          { t: "Trừu tượng: `Cart` cần một interface `ICart`", why: "Thêm interface mà vẫn trả ra `List<Item>` thì lỗ hổng còn nguyên." },
        ],
      },
    },

    "r-multiple-inheritance": {
      answer: [
        "Không. Một class C# chỉ kế thừa được một class, viết hai lớp cha là lỗi biên dịch. Lý do là tránh nhập nhằng: hai lớp cha cùng có `Save()` và cùng có trạng thái thì lớp con dùng bản nào.",
        "Để có hành vi từ nhiều nguồn, tôi có hai cách. Implement nhiều interface khi cần nhiều vai trò, ví dụ `class Report : IPrintable, IExportable`. Interface cho hợp đồng, phần code vẫn phải viết hoặc mượn từ chỗ khác.",
        "Cách thứ hai là composition: class chứa các object khác và giao việc cho chúng. `OrderService` nhận `IPricing` và `INotifier` qua constructor, thay vì kế thừa cả hai. Tôi ưu tiên cách này, vì đổi cách tính giá chỉ là đổi object truyền vào, và test từng phần riêng được.",
      ],
      code: cs`public class OrderService(IPricing pricing, INotifier notifier) : IOrderService
{
    public decimal Checkout(Cart cart)
    {
        var total = pricing.Calculate(cart);   // giao việc cho object khác
        notifier.Send("Tổng tiền: " + total);
        return total;
    }
}`,
      trap: "“C# có đa kế thừa nhờ interface.” Implement interface không phải kế thừa code hay trạng thái. Nói đúng là một class, nhiều interface.",
      followUp: "“Hai interface có method trùng tên và trùng chữ ký thì sao?” Một method public phục vụ cả hai nếu ý nghĩa giống nhau. Nếu khác nghĩa thì dùng explicit implementation: viết `void IPrintable.Run()` và `void IExportable.Run()` riêng. Method khai báo kiểu này chỉ gọi được qua biến kiểu interface tương ứng.",
      check: {
        q: "`EmailSender` và `AuditLogger` là hai class có sẵn. Bạn cần `InvoiceService` vừa gửi mail vừa ghi audit, và phải test được mà không gửi mail thật. Cách nào hợp nhất?",
        options: [
          { t: "Nhận `IEmailSender` và `IAuditLogger` qua constructor", ok: true, why: "Đây là composition. Test truyền bản giả vào, còn `InvoiceService` không dính tới chi tiết của hai class kia." },
          { t: "Cho `InvoiceService` kế thừa cả hai class", why: "Lỗi CS1721: một class không có hai lớp cha." },
          { t: "Cho `AuditLogger` kế thừa `EmailSender`, rồi kế thừa tiếp", why: "Biên dịch được nhưng sai nghĩa: ghi audit không phải một kiểu gửi mail. Test cũng không tách được phần gửi mail ra." },
          { t: "Đổi cả hai thành static class rồi gọi thẳng", why: "Gọi được, nhưng test không thay được bản giả, nên test sẽ gửi mail thật." },
        ],
      },
    },

    "r-delegate-event": {
      answer: [
        "Delegate là một kiểu mà biến của nó giữ tham chiếu tới method, nhờ vậy truyền method đi như dữ liệu. Event là delegate được khóa bớt: bên ngoài chỉ `+=` và `-=`, chỉ class sở hữu mới gọi được.",
        "Nếu để delegate dạng field public, bất kỳ ai cũng gán `= null` làm mất hết người đăng ký, hoặc tự kích hoạt nó. `event` chặn cả hai việc đó ngay lúc biên dịch.",
        "Tôi hiếm khi tự khai báo delegate. `Func<int, bool>` cho hàm có trả về, `Action<string>` cho hàm không trả về là đủ. LINQ dùng chính chúng: `Where` nhận `Func<T, bool>`.",
        "Lỗi hay gặp là quên `-=`. Publisher sống lâu giữ tham chiếu tới subscriber, nên GC không dọn được. Ví dụ singleton `PriceFeed` giữ mọi màn hình từng mở.",
      ],
      code: cs`public class PriceFeed
{
    public event Action<decimal>? Changed;
    public void Publish(decimal price) => Changed?.Invoke(price); // chỉ class này gọi được
}`,
      trap: "“Event và delegate giống nhau, event chỉ là tên khác.” Mất điểm vì bỏ qua đúng lý do event tồn tại: người ngoài không được kích hoạt và không xóa được người đăng ký khác.",
      followUp: "“Ba người đăng ký một event, người thứ nhất ném exception thì hai người sau có chạy không?” Không. Các handler được gọi lần lượt, exception thoát ra ngoài và những handler còn lại bị bỏ qua. Muốn cô lập thì duyệt `Changed.GetInvocationList()` và bọc từng lời gọi trong `try/catch`.",
      check: {
        q: "Đoạn code đăng ký rồi hủy đăng ký. `Publish()` được gọi một lần sau đó. `count` bằng bao nhiêu?",
        code: cs`int count = 0;
feed.Changed += p => count++;
feed.Changed -= p => count++;
feed.Publish(100m);
Console.WriteLine(count);`,
        options: [
          { t: "1", ok: true, why: "Hai lambda viết giống nhau vẫn là hai delegate khác nhau, nên `-=` không gỡ được gì và cũng không báo lỗi. Muốn gỡ thì phải giữ lambda trong biến, hoặc dùng method có tên." },
          { t: "0", why: "Đây là điều người viết mong đợi. Nhưng `-=` cần đúng delegate đã đăng ký, không so theo nội dung lambda." },
          { t: "2", why: "Chỉ có một lần `+=`, nên handler chỉ có một. Dòng `-=` không thêm gì vào danh sách." },
          { t: "Ném exception ở dòng `-=`", why: "Gỡ một delegate không có trong danh sách là thao tác hợp lệ và im lặng. Vì im lặng nên lỗi này khó thấy." },
        ],
      },
    },

    "r-equals": {
      answer: [
        "Với class, mặc định cả `==` lẫn `Equals` đều so tham chiếu, tức hỏi có phải cùng một object không. `string` thì viết lại cả hai để so nội dung.",
        "Với struct, `Equals` mặc định so từng field, nhưng nhiều trường hợp phải dùng reflection nên chậm. Struct không có sẵn `==`, viết ra là lỗi biên dịch cho tới khi bạn tự overload. `record` và `record struct` được compiler sinh đủ cả hai.",
        "Khác biệt nữa: `==` được chọn lúc biên dịch theo kiểu của biến, còn `Equals` là method virtual nên chạy theo kiểu thật. Hai chuỗi giống nhau nằm trong hai biến `object` có thể cho `==` là false mà `Equals` là true.",
        "Cần so theo giá trị, ví dụ `Money`, tôi dùng `record`. Tự override `Equals` thì phải override cả `GetHashCode`, nếu không `Dictionary` và `HashSet` tìm sai.",
      ],
      trap: "“`==` so giá trị, `Equals` so tham chiếu” hoặc ngược lại. Không có quy tắc chung như vậy: phải hỏi kiểu nào, và kiểu đó có viết lại chúng không.",
      followUp: "“Vì sao override `Equals` phải kèm `GetHashCode`?” Vì `Dictionary` và `HashSet` dùng hash để chọn ngăn trước, rồi mới gọi `Equals` trong ngăn đó. Hai object bằng nhau mà khác hash thì rơi vào hai ngăn, `Equals` không bao giờ được gọi tới. Quy tắc: hai object bằng nhau phải có cùng hash, chiều ngược lại thì không bắt buộc.",
      check: {
        q: "Kết quả in ra là gì?",
        code: cs`object a = new string("hi");
object b = new string("hi");
Console.WriteLine((a == b) + " " + a.Equals(b));`,
        options: [
          { t: "False True", ok: true, why: "Hai biến có kiểu `object` nên compiler chọn `==` so tham chiếu, mà đây là hai object khác nhau. `Equals` là virtual nên chạy bản của `string`, so nội dung." },
          { t: "True True", why: "Đúng nếu hai biến được khai báo là `string`. Với kiểu khai báo `object`, compiler không dùng toán tử `==` của `string`." },
          { t: "False False", why: "`Equals` không bị ảnh hưởng bởi kiểu của biến. Nó chạy theo kiểu thật là `string` và so nội dung." },
          { t: "True False", why: "Không có trường hợp nào ra kết quả này với `string`: cùng tham chiếu thì `Equals` chắc chắn là true." },
        ],
      },
    },

    "r-record": {
      answer: [
        "Tôi chọn theo câu hỏi: hai object có cùng dữ liệu thì có phải là một không? Có thì `record`, không thì `class`. `struct` là chuyện tối ưu bộ nhớ, xét sau.",
        "`record` cho sẵn so sánh theo giá trị và cú pháp `with`. Record class dạng `record Money(decimal Amount, string Currency)` có property `init` nên không sửa được sau khi tạo. Cẩn thận: `record struct` cùng dạng đó lại sửa được, muốn bất biến phải viết `readonly record struct`.",
        "`class` cho thứ có danh tính và vòng đời như `Order`. Hai đơn hàng giống hệt nhau vẫn là hai đơn. `struct` cho dữ liệu nhỏ, sống ngắn, như tọa độ; lớn quá thì mỗi lần truyền là một lần chép tốn kém.",
        "Record hợp làm DTO, message, value object. Tôi không dùng nó làm entity EF Core, vì EF theo dõi theo tham chiếu, còn `with` lại tạo object mới.",
      ],
      trap: "“Record luôn bất biến.” Sai với positional `record struct`, sai khi bạn tự khai báo `set`, và sai với `List` nằm bên trong record. Nói thêm được một trong ba ý này là ghi điểm.",
      followUp: "“`with` chép sâu hay chép nông?” Chép nông. `b = a with { Name = \"x\" }` tạo object mới, nhưng nếu `a` có một `List` thì `a` và `b` dùng chung list đó; thêm phần tử ở `b` là `a` cũng thấy. Muốn an toàn thì dùng kiểu bất biến như `ImmutableArray<T>` cho field tập hợp.",
      check: {
        q: "Kết quả in ra là gì?",
        code: cs`record Tag(string Name, List<int> Ids);

var a = new Tag("sale", new List<int> { 1 });
var b = new Tag("sale", new List<int> { 1 });
Console.WriteLine(a == b);`,
        options: [
          { t: "False", ok: true, why: "Record so từng thành phần bằng `Equals` của thành phần đó. `List<int>` là class không override `Equals`, nên hai list khác object là khác nhau, dù nội dung giống." },
          { t: "True", why: "Record so theo giá trị, nhưng “giá trị” của field `List` là tham chiếu. Nội dung list không được duyệt qua." },
          { t: "Không biên dịch, record chưa có toán tử `==`", why: "Compiler tự sinh `==` và `!=` cho mọi record. Struct thường mới không có." },
          { t: "Không biên dịch, record không chứa được `List`", why: "Record chứa kiểu nào cũng được. Chính vì được phép nên người dùng mới bất ngờ với kết quả so sánh." },
        ],
      },
    },

    "r-nullable": {
      answer: [
        "Nó giúp phát hiện khả năng null ngay lúc biên dịch, nhưng không ngăn được `NullReferenceException` lúc chạy. Bật `<Nullable>enable</Nullable>` thì `string` nghĩa là không mong null, `string?` nghĩa là có thể null, và compiler cảnh báo khi bạn dùng biến có thể null mà chưa kiểm tra.",
        "Đây chỉ là phân tích tĩnh. Lúc chạy, `string` và `string?` là cùng một kiểu. Dữ liệu từ JSON, database hay code chưa bật tính năng này vẫn đưa null vào một `string` bình thường. Toán tử `!` chỉ tắt cảnh báo, không kiểm tra gì.",
        "Vì vậy tôi bật nullable cho toàn project, coi cảnh báo là lỗi với code mới, và vẫn kiểm tra ở biên: validate request, đọc cấu hình, nhận response từ bên ngoài. Bên trong biên thì tin vào kiểu.",
      ],
      code: cs`public record CreateUser(string Name);

var u = JsonSerializer.Deserialize<CreateUser>("{}")!;
var n = u.Name.Length;   // không có cảnh báo, chạy thì NullReferenceException`,
      trap: "“Bật nullable là hết null.” Câu này mất điểm ngay, vì phần khó nhất là dữ liệu từ ngoài vào, nơi compiler không nhìn thấy gì.",
      followUp: "“`string?` và `int?` có giống nhau không?” Không. `int?` là `Nullable<int>`, một kiểu thật khác `int`, có `HasValue` và `Value`. `string?` chỉ là chú thích cho compiler, lúc chạy vẫn là `string`. Nếu muốn System.Text.Json tôn trọng chú thích này, từ .NET 9 có tùy chọn `RespectNullableAnnotations`; nó chặn giá trị null tường minh, còn trường bị thiếu thì vẫn cần `required`.",
      check: {
        q: "Project đã bật nullable và không có cảnh báo nào. Client gửi `{}` lên endpoint nhận DTO dưới đây, cấu hình JSON mặc định. Chuyện gì xảy ra ở dòng `Trim()`?",
        code: cs`public class SignupDto { public string Email { get; set; } = null!; }

app.MapPost("/signup", (SignupDto dto) => dto.Email.Trim());`,
        options: [
          { t: "Ném `NullReferenceException`, trả 500", ok: true, why: "JSON thiếu `Email` nên property giữ giá trị khởi tạo là null. Compiler im lặng vì bạn đã hứa bằng `!`. Dùng `required` hoặc validate request thì chặn được." },
          { t: "Trả 400, vì `string` không nhận null", why: "Minimal API không tự kiểm tra điều này. Bạn cần `required`, hoặc validation được bật rõ ràng." },
          { t: "`Email` là chuỗi rỗng nên trả về chuỗi rỗng", why: "Giá trị mặc định của `string` là null, không phải chuỗi rỗng. Muốn rỗng thì khởi tạo bằng `\"\"`." },
          { t: "Runtime đã chặn khi gán null cho `string`", why: "Runtime không biết gì về nullable reference types. Phép gán null cho `string` luôn thành công." },
        ],
      },
    },

    "r-collections": {
      answer: [
        "Mảng có kích thước cố định. `List<T>` là mảng tự nới rộng. `Dictionary<TKey, TValue>` tra theo key bằng hash. Tôi chọn theo thao tác làm nhiều nhất.",
        "Truy cập theo vị trí ở mảng và `List` là O(1). Tìm theo giá trị thì phải duyệt, O(n). `Dictionary` tra key trung bình O(1), nhờ tính hash để nhảy thẳng tới ngăn chứa. Đổi lại, key phải có `GetHashCode` không đổi trong lúc nằm trong dictionary.",
        "Khi đầy, `List` tạo mảng gấp đôi rồi chép sang: 4, 8, 16. Biết trước số phần tử thì truyền capacity để khỏi chép nhiều lần.",
        "Ví dụ thật: đối chiếu 50.000 đơn với danh sách 20.000 mã đã hủy. `List.Contains` tốn tới một tỷ phép so. Đổi sang `HashSet` thì chỉ còn 50.000 lần tra.",
      ],
      trap: "“`Dictionary` luôn nhanh hơn `List`.” Với vài phần tử, duyệt list có khi nhanh hơn, và `Dictionary` tốn thêm bộ nhớ. Câu trả lời tốt gắn với kiểu truy cập và số lượng.",
      followUp: "“Khi nào tra `Dictionary` không còn là O(1)?” Khi nhiều key rơi vào cùng một ngăn, tệ nhất là O(n). Hay gặp khi tự viết `GetHashCode` trả về hằng số hoặc giá trị ít phân tán. Một lỗi nặng hơn là sửa field tham gia vào hash sau khi thêm key: phần tử vẫn còn trong dictionary nhưng tra không ra nữa.",
      check: {
        q: "Đoạn code chạy mất 40 giây với 100.000 đơn và 30.000 mã đã hủy. Sửa thế nào hiệu quả nhất?",
        code: cs`List<string> cancelled = LoadCancelledCodes();
var active = orders.Where(o => !cancelled.Contains(o.Code)).ToList();`,
        options: [
          { t: "Đổi `cancelled` thành `HashSet<string>`", ok: true, why: "`List.Contains` duyệt tới 30.000 phần tử cho mỗi đơn, tổng cộng khoảng 3 tỷ phép so. `HashSet` tra một lần cho mỗi đơn." },
          { t: "Truyền sẵn capacity 30.000 khi tạo `cancelled`", why: "Capacity chỉ bớt vài lần chép mảng lúc nạp. Chi phí nằm ở việc duyệt trong `Contains`." },
          { t: "Sắp xếp `cancelled` rồi vẫn dùng `Contains`", why: "`List.Contains` luôn duyệt tuần tự, không biết danh sách đã sắp xếp. Muốn tận dụng thứ tự phải gọi `BinarySearch`." },
          { t: "Đổi `cancelled` thành mảng `string[]`", why: "Mảng vẫn phải duyệt O(n) cho mỗi lần tìm. Độ phức tạp không đổi." },
        ],
      },
    },

    "r-clr-gc": {
      answer: [
        "CLR là môi trường chạy của .NET. Nó biên dịch IL thành mã máy bằng JIT, quản lý bộ nhớ, xử lý exception và đảm bảo an toàn kiểu.",
        "GC chia heap thành Gen0, Gen1, Gen2. Object mới nằm ở Gen0, sống sót qua một lần dọn thì được đẩy lên thế hệ trên. Lý do là đa số object chết rất sớm: biến tạm của một request gần như chết hết khi request xong. Dọn riêng Gen0 vừa nhanh vừa thu được nhiều, còn Gen2 lớn nên dọn thưa.",
        "Object từ 85.000 byte vào thẳng Large Object Heap và chỉ được dọn cùng Gen2. Vì vậy API tạo `byte[]` vài trăm KB cho mỗi request sẽ ép Gen2 chạy liên tục. Khi gặp trường hợp đó, tôi dùng `ArrayPool<byte>` hoặc xử lý theo stream.",
      ],
      trap: "“GC lo hết nên .NET không bị rò rỉ bộ nhớ.” GC chỉ dọn thứ không còn ai giữ. Một `static List` hay event quên hủy đăng ký vẫn giữ object mãi.",
      followUp: "“Có nên gọi `GC.Collect()` không?” Trong code ứng dụng thì gần như không. Nó ép dọn cả Gen2, dừng thread, và đẩy những object đang sống lên thế hệ cao hơn, khiến chúng khó được dọn về sau. GC tự điều chỉnh tốt hơn. Trường hợp hợp lý hiếm hoi là trong benchmark, hoặc ngay sau khi giải phóng một khối dữ liệu lớn mà bạn biết sẽ không dùng lại.",
      check: {
        q: "API đọc ảnh tải lên vào `byte[]` khoảng 300 KB mỗi request. Khi tải cao, Gen2 chạy liên tục và p99 tăng. Giải thích nào khớp nhất?",
        options: [
          { t: "Mảng vào LOH, mà LOH chỉ được dọn cùng Gen2", ok: true, why: "300 KB vượt ngưỡng 85.000 byte nên vào thẳng Large Object Heap. LOH đầy nhanh thì Gen2 bị kích hoạt liên tục. Thuê mảng từ `ArrayPool` hoặc đọc theo stream là hết." },
          { t: "Mảng ở Gen0 quá lâu nên bị đẩy dần lên Gen2", why: "Mảng cỡ này không hề đi qua Gen0. Nó được tính là Gen2 ngay từ lúc tạo." },
          { t: "Code thiếu `GC.Collect()` ở cuối mỗi request", why: "Gọi `GC.Collect()` càng làm Gen2 chạy dày hơn, đúng thứ đang gây chậm." },
          { t: "`byte[]` cần `Dispose()` mà code quên gọi", why: "Mảng không implement `IDisposable`. Bộ nhớ của nó do GC quản lý, không có gì để dispose." },
        ],
      },
    },

    "r-dispose-finalizer": {
      answer: [
        "`Dispose` trả tài nguyên ngay lúc bạn gọi, thường qua `using`. Finalizer do GC gọi vào một lúc không biết trước, nên chỉ là lưới an toàn.",
        "Finalizer còn đắt: object có finalizer sống thêm ít nhất một vòng GC, vì GC phải xếp nó vào hàng chờ, chạy finalizer, rồi lần sau mới thu hồi được. Vì vậy trong dispose pattern, `Dispose` gọi `GC.SuppressFinalize(this)` để báo là đã dọn xong, khỏi chạy finalizer.",
        "Class chỉ cần finalizer khi trực tiếp giữ tài nguyên unmanaged, ví dụ một handle lấy từ P/Invoke. Ngay cả lúc đó, tôi bọc handle bằng `SafeHandle` để khỏi tự viết. Class thông thường giữ `FileStream` hay `DbConnection` thì chỉ cần implement `IDisposable` và gọi `Dispose` của chúng.",
      ],
      code: cs`public sealed class ReportWriter(string path) : IDisposable
{
    private readonly StreamWriter _writer = new(path);
    public void Write(string line) => _writer.WriteLine(line);
    public void Dispose() => _writer.Dispose();   // không cần finalizer
}`,
      trap: "“Quên `Dispose` cũng không sao, GC sẽ dọn.” GC dọn bộ nhớ, còn connection và file handle thì phải chờ finalizer, có khi rất lâu. Pool connection cạn trước khi GC kịp chạy.",
      followUp: "“`using` có chạy `Dispose` khi có exception không?” Có. `using` được dịch thành `try/finally`. Nếu object giữ tài nguyên cần đóng bất đồng bộ, dùng `await using` với `IAsyncDisposable`. Trường hợp `Dispose` không được gọi là khi process bị kill hẳn, lúc đó hệ điều hành tự thu lại handle.",
      check: {
        q: "Một class chỉ giữ một `HttpResponseMessage` và một `FileStream`. Đồng đội thêm finalizer `~Exporter()` để “chắc ăn”. Bạn nhận xét gì khi review?",
        options: [
          { t: "Bỏ finalizer, chỉ cần `Dispose` hai thứ đó", ok: true, why: "Class này không trực tiếp giữ handle unmanaged. `FileStream` đã có cơ chế an toàn riêng qua `SafeFileHandle`. Finalizer thêm vào chỉ làm object sống lâu hơn một vòng GC." },
          { t: "Giữ finalizer, và gọi `_file.Dispose()` bên trong nó", why: "Khi finalizer chạy, các object managed khác có thể đã bị finalize trước. Đụng vào chúng ở đó là không an toàn." },
          { t: "Giữ finalizer, và bỏ `IDisposable` cho đỡ trùng", why: "Như vậy file chỉ được đóng khi GC chạy, có thể rất lâu. Trong lúc đó file bị khóa." },
          { t: "Bỏ cả hai, vì GC sẽ tự đóng file và response", why: "GC không biết phải đóng file vào lúc nào. Chủ sở hữu tài nguyên phải trả nó một cách chủ động." },
        ],
      },
    },

    "r-async-thread": {
      answer: [
        "Không có thread nào bị chiếm trong lúc chờ, và `async/await` không tự tạo thread mới.",
        "Compiler biến method `async` thành một state machine. Gặp `await` một lời gọi HTTP chưa xong, method ghi lại chỗ đang dừng rồi trả thread về thread pool. Hệ điều hành lo phần chờ mạng. Khi có kết quả, phần code phía sau được xếp hàng chạy tiếp, trong ASP.NET Core và console là trên một thread bất kỳ của pool. Ứng dụng UI có `SynchronizationContext` nên quay về đúng UI thread.",
        "Lợi ích là chịu tải, không phải tốc độ. Một request chờ API ngoài 200 ms thì vẫn mất 200 ms. Nhưng 1.000 request cùng chờ không cần 1.000 thread. Việc nặng CPU thì khác: `await` không giúp gì, phải đưa sang `Task.Run` hoặc worker riêng.",
      ],
      trap: "“`await` chạy việc đó trên một thread khác.” Nói vậy là nhầm bất đồng bộ với đa luồng. Interviewer sẽ hỏi: thread đó làm gì trong 200 ms chờ mạng?",
      followUp: "“Gọi `.Result` thay cho `await` thì sao?” Thread hiện tại bị chặn cho tới khi có kết quả. Trong ASP.NET Core, tải cao sẽ làm cạn thread pool: thread đang bị chặn hết, không còn thread nào chạy phần tiếp theo. Trong ứng dụng UI hay ASP.NET cũ còn có thể deadlock, vì phần tiếp theo cần đúng thread đang bị chặn. Cách sửa là `await` xuyên suốt từ dưới lên.",
      check: {
        q: "Kết quả in ra theo thứ tự nào?",
        code: cs`async Task LoadAsync()
{
    Console.Write("1 ");
    await Task.Delay(100);
    Console.Write("2 ");
}

var t = LoadAsync();
Console.Write("3 ");
await t;`,
        options: [
          { t: "1 3 2", ok: true, why: "Method async chạy đồng bộ tới `await` đầu tiên chưa xong, nên in 1 trước. Sau đó nó trả task về cho người gọi, in 3, rồi 100 ms sau mới in 2." },
          { t: "3 1 2", why: "Đây là cách nghĩ “gọi async là đẩy sang thread khác”. Thật ra phần trước `await` chạy ngay trên thread gọi." },
          { t: "1 2 3", why: "Chỉ đúng nếu viết `await LoadAsync()` ở dòng gọi. Ở đây task được giữ lại và `await` sau." },
          { t: "Thứ tự ngẫu nhiên mỗi lần chạy", why: "Phần trước `await` luôn chạy trước, và số 2 phải đợi 100 ms. Thứ tự ở đây ổn định." },
        ],
      },
    },

    "r-task-thread": {
      answer: [
        "`Thread` là một luồng thật của hệ điều hành. `Task` là lời hứa về một công việc sẽ xong, có kết quả, exception và nối tiếp được bằng `await`.",
        "Tạo `Thread` tốn kém: mỗi luồng có stack riêng, thường 1 MB hoặc hơn, và cần hệ điều hành lập lịch. `Task.Run` mượn thread có sẵn trong thread pool rồi trả lại. Còn task của I/O, như `HttpClient.GetAsync`, không giữ thread nào trong lúc chờ.",
        "Tôi gần như luôn dùng `Task`. Chỉ tạo thread riêng cho việc chạy suốt vòng đời ứng dụng và chặn liên tục, ví dụ vòng lặp đọc cổng serial bằng API đồng bộ. Để việc đó trong pool là lấy mất một thread của mọi request. `TaskCreationOptions.LongRunning` là cách gọn hơn để có thread chuyên dụng.",
      ],
      trap: "“Mỗi `Task` là một thread nhẹ hơn.” Task cho I/O không có thread nào cả. Vì vậy mở 5.000 task gọi HTTP không tạo 5.000 thread.",
      followUp: "“`LongRunning` với lambda `async` có ý nghĩa không?” Gần như không. Thread riêng chỉ sống tới `await` đầu tiên chưa xong, phần sau chạy tiếp trên thread pool. `LongRunning` chỉ hợp với code đồng bộ chặn thread. Với vòng lặp async chạy nền, dùng `BackgroundService` là đủ.",
      check: {
        q: "Service cần đọc message từ một thư viện cũ, chỉ có `Read()` đồng bộ và chặn tới khi có dữ liệu. Vòng lặp chạy suốt đời ứng dụng. Chọn cách nào?",
        options: [
          { t: "Chạy cả vòng lặp trong một task `LongRunning`", ok: true, why: "Vòng lặp chặn liên tục nên cần thread chuyên dụng. `LongRunning` tạo thread riêng, không lấy mất chỗ của request trong thread pool." },
          { t: "Mỗi lần đọc gọi `await Task.Run(() => Read())`", why: "Lúc nào cũng có một thread của pool bị chặn trong `Read()`. Chạy được, nhưng là bọc đồng bộ thành bất đồng bộ cho có." },
          { t: "Đánh dấu method `async` rồi gọi thẳng `Read()`", why: "Từ khóa `async` không biến lời gọi đồng bộ thành bất đồng bộ. `Read()` vẫn chặn thread đang gọi." },
          { t: "Dùng `Parallel.ForEach` để nhiều thread cùng đọc", why: "Nhiều thread cùng bị chặn thì tốn hơn, và thư viện cũ có thể không thread-safe." },
        ],
      },
    },

    "r-configureawait": {
      answer: [
        "`ConfigureAwait(false)` báo rằng phần code sau `await` không cần quay về `SynchronizationContext` ban đầu, chạy tiếp ở thread nào của pool cũng được.",
        "Trong WPF hay WinForms, context đó là UI thread. Quay về UI thread vừa tốn, vừa có thể deadlock nếu UI thread đang bị chặn bởi `.Result`. ASP.NET Core không có `SynchronizationContext`, nên trong code của ứng dụng web, thêm vào gần như không thay đổi gì. Tôi không viết nó trong controller hay service của app.",
        "Tôi vẫn viết khi làm thư viện dùng chung, vì không biết ai sẽ gọi: hôm nay là API, mai là ứng dụng WPF. Khi đã dùng thì phải dùng ở mọi `await` trong thư viện, vì chỉ sót một chỗ là phần sau lại chạy trên context của người gọi.",
      ],
      trap: "“Luôn thêm `ConfigureAwait(false)` cho nhanh hơn.” Trong ASP.NET Core không nhanh hơn, còn trong code UI thì sai: dòng cập nhật giao diện phía sau sẽ ném exception vì không còn ở UI thread.",
      followUp: "“Vậy `ConfigureAwait(false)` có phải cách chữa deadlock không?” Nó chỉ che triệu chứng, và chỉ hiệu quả khi mọi `await` bên dưới đều có, kể cả trong thư viện của người khác. Nguyên nhân gốc là chặn đồng bộ bằng `.Result` hoặc `.Wait()`. Cách chữa đúng là `await` xuyên suốt. Từ .NET 8 còn có `ConfigureAwaitOptions` với các lựa chọn như `ForceYielding`, `SuppressThrowing`.",
      check: {
        q: "Đây là handler nút bấm trong WPF. Chạy thì ném exception ở dòng gán `Label`. Vì sao?",
        code: cs`private async void Load_Click(object sender, RoutedEventArgs e)
{
    var text = await _client.GetStringAsync(url).ConfigureAwait(false);
    ResultLabel.Content = text;
}`,
        options: [
          { t: "Phần sau `await` không còn chạy trên UI thread", ok: true, why: "`ConfigureAwait(false)` bỏ việc quay về context của UI. Control của WPF chỉ được sửa từ UI thread, nên phải bỏ `ConfigureAwait(false)` ở đây." },
          { t: "`async void` không được dùng trong event handler", why: "Event handler chính là chỗ `async void` được chấp nhận. Chữ ký này hợp lệ." },
          { t: "`GetStringAsync` đã chặn UI thread nên bị timeout", why: "Lời gọi này bất đồng bộ, UI thread được thả ra trong lúc chờ." },
          { t: "Thiếu `Task.Run` bao quanh lời gọi HTTP", why: "I/O không cần `Task.Run`. Thêm vào chỉ mượn thêm một thread mà lỗi vẫn còn." },
        ],
      },
    },

    "r-thread-safety": {
      answer: [
        "`Dictionary` thường không chịu được ghi đồng thời: có thể mất lượt đếm, ném exception hoặc hỏng cấu trúc bên trong. Tôi chọn theo thứ cần bảo vệ.",
        "Đếm theo nhiều key thì dùng `ConcurrentDictionary` với `AddOrUpdate(key, 1, (_, old) => old + 1)`. Chỉ có một bộ đếm thì `Interlocked.Increment` gọn và nhanh nhất. Cần sửa nhiều biến cùng lúc cho khớp nhau thì `lock` quanh một đoạn ngắn.",
        "Trong `lock` không được `await`, compiler chặn luôn. Cần giữ khóa qua một lời gọi bất đồng bộ thì dùng `SemaphoreSlim(1, 1)` với `WaitAsync` và `Release` trong `finally`.",
        "Tất cả chỉ có tác dụng trong một process. Chạy nhiều instance thì bộ đếm phải nằm ở chỗ chung, ví dụ `INCR` của Redis.",
      ],
      code: cs`private readonly ConcurrentDictionary<string, long> _hits = new();

public void Hit(string page) =>
    _hits.AddOrUpdate(page, 1, (_, old) => old + 1);`,
      trap: "“Đổi sang `ConcurrentDictionary` là xong.” Từng thao tác thì an toàn, nhưng `_hits[page]++` là đọc rồi ghi, hai thao tác. Vẫn mất lượt đếm.",
      followUp: "“Hàm truyền vào `GetOrAdd` có chắc chỉ chạy một lần không?” Không. Nhiều thread cùng hỏi một key chưa có thì hàm có thể chạy nhiều lần, chỉ một kết quả được giữ. Nếu hàm đó đắt hoặc có tác dụng phụ, hãy lưu `Lazy<T>`: `GetOrAdd(key, k => new Lazy<T>(() => Create(k))).Value`. Cache thật thì dùng `HybridCache`, nó gộp các lời gọi trùng giúp bạn.",
      check: {
        q: "`_hits` là `ConcurrentDictionary<string, int>`, `_hits[\"home\"]` đang là 0. Tám thread, mỗi thread chạy dòng dưới 100.000 lần. Kết quả cuối thường là bao nhiêu?",
        code: cs`_hits["home"]++;`,
        options: [
          { t: "Nhỏ hơn 800.000", ok: true, why: "`++` qua indexer là đọc, cộng, rồi ghi. Hai thread cùng đọc số 5 thì cùng ghi số 6, mất một lượt. Dùng `AddOrUpdate` mới đủ 800.000." },
          { t: "Đúng 800.000", why: "`ConcurrentDictionary` chỉ đảm bảo từng lần đọc và từng lần ghi là an toàn. Nó không gộp hai bước đó thành một." },
          { t: "Lớn hơn 800.000", why: "Đua nhau ở đây làm ghi đè lên nhau, tức mất lượt. Không có cách nào sinh thêm lượt." },
          { t: "Ném `InvalidOperationException`", why: "Exception đó thuộc về `Dictionary` thường khi phát hiện ghi đồng thời. `ConcurrentDictionary` không ném, nên lỗi này càng âm thầm." },
        ],
      },
    },

    "r-di-lifetimes": {
      answer: [
        "Lifetime quyết định container giữ object bao lâu. Singleton: một object cho cả ứng dụng. Scoped: một object cho mỗi request. Transient: mỗi lần inject là một object mới.",
        "Singleton hợp với thứ dùng chung và thread-safe: bộ nhớ cache, cấu hình, client Redis. Scoped hợp với `DbContext`, vì mọi repository trong một request cần dùng chung một context để lưu cùng nhau. Transient hợp với service nhẹ, không giữ trạng thái.",
        "Lỗi kinh điển là đưa scoped vào singleton, gọi là captive dependency. `DbContext` bị singleton giữ sẽ sống mãi, nhiều request dùng chung và dữ liệu cũ dần. Development phát hiện lúc khởi động, còn Production mặc định thì chạy và sai âm thầm. Singleton cần DB thì inject `IServiceScopeFactory` hoặc `IDbContextFactory`, tạo scope cho từng lần làm việc.",
      ],
      code: cs`builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddDbContext<ShopDb>();              // scoped
builder.Services.AddTransient<IPriceFormatter, PriceFormatter>();`,
      trap: "“Không chắc thì cứ để singleton cho đỡ tốn.” Singleton bị mọi request gọi đồng thời, nên một field tạm trong đó là đủ để dữ liệu của khách này lẫn sang khách khác.",
      followUp: "“`BackgroundService` cần `DbContext` thì lấy thế nào?” `BackgroundService` được đăng ký như singleton nên không inject thẳng được. Inject `IServiceScopeFactory`, và ở mỗi vòng lặp gọi `await using var scope = factory.CreateAsyncScope()` rồi lấy context từ `scope.ServiceProvider`. Đừng tạo một scope cho cả vòng đời, vì context sẽ tích entity mãi.",
      check: {
        q: "Trong một request, `OrderService` và `StockService` cùng nhận object `RequestId` (bên trong là một Guid) qua constructor, và phải thấy cùng một giá trị. Request khác phải có giá trị khác. Đăng ký `RequestId` thế nào?",
        options: [
          { t: "`AddScoped<RequestId>()`", ok: true, why: "Trong cùng một request, mọi nơi nhận cùng một object. Request sau có scope mới nên có object mới." },
          { t: "`AddTransient<RequestId>()`", why: "Mỗi service nhận một object riêng, nên hai service trong cùng request thấy hai giá trị khác nhau." },
          { t: "`AddSingleton<RequestId>()`", why: "Mọi request dùng chung một giá trị suốt đời ứng dụng." },
          { t: "Biến `static` khởi tạo ở `Program.cs`", why: "Giống singleton, lại còn khó test và bị ghi đè khi nhiều request chạy đồng thời." },
        ],
      },
    },

    "r-middleware": {
      answer: [
        "Middleware là một mắt xích trong chuỗi xử lý request. Mỗi mắt xích làm việc trước, gọi bước sau, rồi làm việc tiếp khi response quay về. Thứ tự đăng ký là thứ tự chạy.",
        "`Use` nhận `next`: gọi thì đi tiếp, không gọi thì ngắt mạch, ví dụ trả 401 ngay. `Run` là điểm cuối, không có `next`. `Map(\"/admin\", ...)` tách một nhánh riêng cho đường dẫn đó, vào nhánh rồi thì không quay lại pipeline chính.",
        "Thứ tự là nguồn lỗi thật. Middleware bắt lỗi phải đứng gần đầu để bao được mọi thứ phía sau. Middleware đọc user phải đứng sau authentication, nếu không user luôn là ẩn danh. Tôi viết middleware cho việc áp dụng với mọi request, như correlation id hoặc đo thời gian.",
      ],
      code: cs`app.Use(async (ctx, next) =>
{
    var start = Stopwatch.GetTimestamp();
    await next(ctx);                                   // các bước phía sau
    app.Logger.LogInformation("{Path} mất {Ms} ms", ctx.Request.Path,
        Stopwatch.GetElapsedTime(start).TotalMilliseconds);
});`,
      trap: "Kể đúng `Use`, `Run`, `Map` nhưng nói middleware chỉ chạy lúc request đi vào. Phần sau `next` chạy lúc response đi ra, và nhiều bài toán như đo thời gian sống nhờ nửa sau đó.",
      followUp: "“Thêm header vào response sau khi gọi `next` có được không?” Thường là quá muộn. Khi endpoint đã bắt đầu ghi body, header đã được gửi đi và việc sửa sẽ ném `InvalidOperationException`. Hãy đặt header trước `next`, hoặc đăng ký bằng `ctx.Response.OnStarting(...)` để nó chạy ngay trước khi gửi.",
      check: {
        q: "Gọi `GET /x` thì client nhận được gì?",
        code: cs`app.Run(async ctx => await ctx.Response.WriteAsync("chào"));
app.MapGet("/x", () => "x");
app.Run();`,
        options: [
          { t: "`chào`, vì `Run` ngắt trước khi tới endpoint", ok: true, why: "`WebApplication` chạy endpoint ở cuối pipeline. `Run` có delegate không gọi bước sau, nên mọi request đều dừng ở đó." },
          { t: "`x`, vì route khớp được ưu tiên hơn middleware", why: "Routing chỉ chọn endpoint chứ chưa chạy nó. Endpoint được chạy ở cuối, mà pipeline đã bị ngắt trước đó." },
          { t: "`chàox`, vì cả hai cùng ghi vào response", why: "Muốn vậy middleware phải gọi `next`. `Run` không có `next` để gọi." },
          { t: "404, vì hai lệnh `Run` xung đột nhau", why: "`app.Run(delegate)` thêm middleware, `app.Run()` khởi động server. Tên giống nhau nhưng không xung đột." },
        ],
      },
    },

    "r-filters": {
      answer: [
        "Middleware bao quanh toàn bộ pipeline, chạy cho mọi request. Filter nằm bên trong MVC, chỉ chạy khi request đã vào một action, và biết action đó là gì.",
        "Nhờ vậy action filter đọc được `ActionArguments` đã bind, `ModelState` và kết quả trả về. MVC có năm loại chính, theo thứ tự: authorization, resource, action, exception, result.",
        "Tôi dùng filter khi logic cần hiểu action, ví dụ `[AuditLog]` ghi lại mã đơn hàng từ tham số `orderId`, chỉ gắn lên vài action. Tôi dùng middleware cho việc chung như nén response, correlation id.",
        "Xử lý lỗi toàn cục thì chọn `UseExceptionHandler`. Exception filter chỉ bắt lỗi trong MVC, còn lỗi ở middleware hay minimal API thì lọt qua nó.",
      ],
      trap: "“Filter với middleware như nhau, dùng cái nào cũng được.” Hỏi thêm một câu “lấy `orderId` đã bind ở middleware thế nào” là lộ ra người trả lời chưa phân biệt được.",
      followUp: "“Minimal API có filter không?” Có endpoint filter: `app.MapPost(...).AddEndpointFilter(...)`, hoặc gắn cho cả nhóm qua `MapGroup`. Nó đọc được đối số đã bind qua `context.Arguments`, và trả kết quả sớm được. Filter của MVC như `IActionFilter` không chạy cho minimal API.",
      check: {
        q: "App chỉ dùng một `IExceptionFilter` đăng ký global để trả ProblemDetails khi có lỗi. Lỗi nào vẫn lọt ra ngoài?",
        options: [
          { t: "Exception ném trong middleware xác thực tự viết", ok: true, why: "Middleware chạy trước khi vào MVC, nên exception filter không thấy. `UseExceptionHandler` đặt đầu pipeline mới bao được." },
          { t: "Exception ném trong thân của action", why: "Đây đúng là phạm vi của exception filter, nên nó bắt được." },
          { t: "Exception ném trong service mà action gọi tới", why: "Exception nổi lên qua action, vẫn nằm trong MVC, nên filter bắt được." },
          { t: "Exception ném trong một action filter khác", why: "Exception filter bao cả action filter, nên lỗi này cũng được bắt." },
        ],
      },
    },

    "r-options-pattern": {
      answer: [
        "Cả ba đều đưa cấu hình thành object có kiểu, khác nhau ở chỗ có thấy thay đổi hay không.",
        "`IOptions<T>` là singleton, đọc một lần rồi giữ mãi. `IOptionsSnapshot<T>` là scoped, mỗi request tính lại một lần, và trong một request giá trị không đổi. `IOptionsMonitor<T>` là singleton nhưng `CurrentValue` luôn là giá trị mới, kèm `OnChange` để phản ứng khi file đổi.",
        "Mặc định tôi dùng `IOptions`. Cần đổi giới hạn upload mà không restart thì dùng `IOptionsSnapshot` trong service scoped. Trong singleton hay `BackgroundService` thì dùng `IOptionsMonitor`, vì `IOptionsSnapshot` là scoped nên không inject vào đó được.",
        "Tôi luôn thêm `ValidateDataAnnotations().ValidateOnStart()`, để thiếu cấu hình thì app hỏng ngay lúc deploy.",
      ],
      code: cs`builder.Services.AddOptions<UploadOptions>()
    .BindConfiguration("Upload")
    .ValidateDataAnnotations()
    .ValidateOnStart();   // thiếu cấu hình thì không khởi động được`,
      trap: "Nói `IOptionsSnapshot` “tự cập nhật” mà không nói nó là scoped. Interviewer sẽ hỏi tiếp cách dùng trong singleton, và đó là chỗ câu trả lời này gãy.",
      followUp: "“Không có `ValidateOnStart` thì validate chạy lúc nào?” Lúc ai đó đọc `.Value` lần đầu. App khởi động bình thường, health check xanh, rồi request đầu tiên đụng tới cấu hình đó mới ném `OptionsValidationException` và trả 500. Có `ValidateOnStart` thì pod mới không lên được và bản cũ vẫn phục vụ.",
      check: {
        q: "Một request đọc cả ba, thấy giới hạn đều là 1. Ngay sau đó file cấu hình đổi thành 2 và được nạp lại, request vẫn chưa kết thúc. Đọc lại lần nữa, `IOptions`, `IOptionsSnapshot`, `IOptionsMonitor` lần lượt cho gì?",
        options: [
          { t: "1, 1, 2", ok: true, why: "`IOptions` không bao giờ đổi. `IOptionsSnapshot` giữ nguyên trong một scope để request không thấy hai giá trị khác nhau. Chỉ `IOptionsMonitor` thấy ngay." },
          { t: "1, 2, 2", why: "`IOptionsSnapshot` chỉ cho giá trị mới ở request sau. Trong request này nó vẫn là 1." },
          { t: "2, 2, 2", why: "`IOptions` tính một lần cho cả vòng đời app. Phải restart mới thấy 2." },
          { t: "1, 1, 1", why: "`IOptionsMonitor` theo dõi thay đổi của nguồn cấu hình, nên `CurrentValue` đã là 2." },
        ],
      },
    },

    "r-minimal-api": {
      answer: [
        "Cả hai chạy trên cùng routing, DI và middleware. Khác nhau ở cách khai báo và thứ có sẵn.",
        "Minimal API khai báo endpoint bằng lambda, ít nghi thức, khởi động nhanh hơn và chạy được với Native AOT. Chia file bằng `MapGroup`, logic chung đặt ở endpoint filter, kiểu trả về rõ ràng bằng `TypedResults`.",
        "Controller cho sẵn nhiều quy ước: filter đủ loại, và `[ApiController]` tự trả 400 khi model sai. Minimal API không tự kiểm tra DataAnnotations; từ .NET 10 phải bật bằng `AddValidation()`.",
        "Dự án mới, tôi chọn minimal API, chia theo tính năng. Team đang có hàng trăm controller và quen filter của MVC thì tôi giữ controller. Hai cách sống chung được trong một app, nên endpoint mới dùng minimal API mà không phải viết lại cái cũ.",
      ],
      code: cs`var orders = app.MapGroup("/orders").RequireAuthorization();

orders.MapGet("/{id:int}", async Task<Results<Ok<OrderDto>, NotFound>>
    (int id, OrderService svc) =>
    await svc.FindAsync(id) is { } o ? TypedResults.Ok(o) : TypedResults.NotFound());`,
      trap: "“Minimal API chỉ dành cho demo hay service nhỏ.” Quy mô phụ thuộc cách chia file, không phụ thuộc kiểu khai báo. Trả lời vậy cho thấy chưa biết `MapGroup`.",
      followUp: "“Nhồi hết endpoint vào `Program.cs` thì xử lý sao?” Mỗi tính năng có một extension method, ví dụ `app.MapOrderEndpoints()`, đặt trong file riêng cạnh handler và DTO của nó. `Program.cs` chỉ còn các dòng gọi. Handler là method có tên thay vì lambda dài, nhờ vậy gọi thẳng được trong unit test.",
      check: {
        q: "Team chuyển endpoint này từ controller có `[ApiController]` sang minimal API .NET 10, giữ nguyên DTO và chưa bật thêm gì. Client gửi `Qty = -1`. Kết quả?",
        code: cs`public class AddItem { [Range(1, 10)] public int Qty { get; set; } }

app.MapPost("/cart", (AddItem item) => TypedResults.Ok(item.Qty));`,
        options: [
          { t: "200, vì attribute chưa được kiểm tra", ok: true, why: "`[ApiController]` mới tự kiểm tra model. Với minimal API phải gọi `builder.Services.AddValidation()`, hoặc tự viết endpoint filter." },
          { t: "400 kèm ProblemDetails như trước", why: "Đó là hành vi của `[ApiController]`. Đây chính là thứ âm thầm mất đi khi chuyển đổi." },
          { t: "500 vì `[Range]` ném exception", why: "Attribute không tự làm gì. Phải có code đọc và chạy nó." },
          { t: "422 vì dữ liệu đúng định dạng nhưng sai quy tắc", why: "Framework không tự trả 422. Muốn mã này thì handler phải trả về rõ ràng." },
        ],
      },
    },

    "r-reverse-proxy": {
      answer: [
        "Vì proxy kết thúc TLS rồi gọi vào Kestrel bằng HTTP. App thấy kết nối đến từ IP của proxy và scheme là `http`. `UseHttpsRedirection` thấy `http` nên redirect, client gọi lại bằng HTTPS, proxy lại gửi vào bằng HTTP, thế là lặp mãi.",
        "Proxy ghi thông tin gốc vào `X-Forwarded-For` và `X-Forwarded-Proto`. Tôi bật `UseForwardedHeaders` để app đọc hai header đó và sửa lại `RemoteIpAddress`, `Scheme`. Nó phải đứng trước mọi middleware dùng IP hay scheme: HTTPS redirect, rate limiting, authentication.",
        "Header này ai cũng gửi được, nên chỉ tin khi đến từ proxy đã biết. Tôi khai báo dải IP của load balancer trong `KnownIPNetworks`, trước .NET 10 là `KnownNetworks`. Bỏ giới hạn đó thì client giả được IP để né rate limit.",
      ],
      code: cs`builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("10.0.0.0/16"));
});
var app = builder.Build();
app.UseForwardedHeaders();   // đứng đầu
app.UseHttpsRedirection();`,
      trap: "“Tắt `UseHttpsRedirection` đi là hết.” Vòng lặp hết thật, nhưng app vẫn nghĩ mình chạy HTTP: link trong email và redirect của OAuth ra `http://`, còn log vẫn toàn IP proxy.",
      followUp: "“Đã bật `UseForwardedHeaders` mà IP vẫn là của proxy thì xem gì?” Mặc định middleware chỉ tin loopback, nên proxy ở máy khác bị bỏ qua. Kiểm tra IP proxy đã nằm trong `KnownProxies` hoặc `KnownIPNetworks` chưa. Nếu có hai lớp proxy thì `ForwardLimit` mặc định là 1, chỉ bóc được một lớp. Cuối cùng xem proxy có thật sự gửi header không, bằng cách log header nhận được.",
      check: {
        q: "Sau khi lên production, mọi khách đều bị rate limit cùng lúc dù mỗi người chỉ gọi vài lần. Rate limit tính theo `RemoteIpAddress`. App chạy sau load balancer và có `UseForwardedHeaders` đặt sau `UseRateLimiter`. Sửa gì?",
        options: [
          { t: "Đưa `UseForwardedHeaders` lên trước, khai báo dải IP của proxy", ok: true, why: "Lúc rate limiter chạy, IP vẫn là của load balancer nên mọi khách bị gộp thành một. Sửa IP trước thì mỗi khách có hạn mức riêng." },
          { t: "Tăng hạn mức lên gấp nhiều lần để đủ cho mọi khách", why: "Mọi khách vẫn chung một hạn mức. Một client gọi dồn vẫn làm nghẽn tất cả." },
          { t: "Tự đọc `X-Forwarded-For` và tin mọi giá trị nhận được", why: "Client tự gửi header này được. Đổi giá trị mỗi lần gọi là né được rate limit." },
          { t: "Chuyển `UseRateLimiter` xuống cuối pipeline sau endpoint", why: "Đặt sau endpoint thì không còn chặn được gì, vì việc đã làm xong rồi." },
        ],
      },
    },

    "r-health-checks": {
      answer: [
        "Tôi tách hai endpoint vì Kubernetes phản ứng khác nhau. Liveness hỏng thì container bị restart. Readiness hỏng thì pod bị gỡ khỏi Service, không nhận traffic, nhưng vẫn sống.",
        "Vì vậy liveness chỉ trả lời câu “tiến trình có bị treo không”, không đụng tới phụ thuộc ngoài. Readiness kiểm tra thứ cần để phục vụ, như database hay Redis. Khai báo bằng `AddHealthChecks`, gắn tag, rồi `MapHealthChecks` hai đường dẫn lọc theo tag.",
        "Đưa database vào liveness là lỗi nặng: DB chậm 30 giây thì mọi pod cùng bị restart, khởi động lại cùng lúc và dồn thêm tải lên DB đang yếu. App khởi động lâu thì thêm startup probe, để liveness chưa tính trong lúc đó.",
      ],
      code: cs`builder.Services.AddHealthChecks()
    .AddDbContextCheck<ShopDb>(tags: ["ready"]);

app.MapHealthChecks("/live",  new() { Predicate = _ => false });
app.MapHealthChecks("/ready", new() { Predicate = c => c.Tags.Contains("ready") });`,
      trap: "Một endpoint `/health` kiểm tra mọi thứ rồi dùng cho cả hai probe. Chạy ổn tới ngày database chậm, và lúc đó nó biến sự cố nhỏ thành sập toàn bộ.",
      followUp: "“Readiness có check DB, DB chết thì mọi pod đều bị gỡ. Vậy có tốt hơn không?” Khách nhận 503 từ load balancer thay vì lỗi từ app, và khi DB về lại thì pod tự nhận traffic, không phải khởi động lại. Nếu app còn phục vụ được một phần, ví dụ đọc từ cache, thì đừng để DB quyết định readiness. Khi đó trả `Degraded`, mặc định vẫn là mã 200.",
      check: {
        q: "Redis chỉ dùng làm cache, mất Redis thì API chậm hơn nhưng vẫn trả đúng dữ liệu. Đặt check của Redis ở đâu?",
        options: [
          { t: "Không cho vào probe nào, chỉ đo và cảnh báo", ok: true, why: "Pod vẫn phục vụ được thì không có lý do gỡ hay restart nó. Mất Redis cần người biết, và đó là việc của cảnh báo." },
          { t: "Cho vào liveness để pod tự khởi động lại", why: "Restart không sửa được Redis. Mọi pod cùng restart còn làm mất luôn dịch vụ đang chạy được." },
          { t: "Cho vào readiness, vì Redis là một phụ thuộc", why: "Redis chết thì mọi pod bị gỡ, API ngừng hẳn, trong khi nó vẫn trả lời được bằng database." },
          { t: "Cho vào cả liveness lẫn readiness cho chắc", why: "Gộp cả hai hậu quả xấu: vừa bị gỡ vừa bị restart vì một thứ không bắt buộc." },
        ],
      },
    },

    "r-background-jobs": {
      answer: [
        "Câu hỏi tôi đặt ra đầu tiên: mất một job thì có sao không? Trả lời được là gần như chọn xong.",
        "`BackgroundService` có sẵn, chạy trong tiến trình. Hợp với việc lặp lại và chịu mất được, như làm mới cache mỗi phút. Việc đang nằm trong bộ nhớ sẽ mất khi app restart.",
        "Hangfire lưu job vào database, tự retry, có dashboard, restart xong chạy tiếp. Hợp với việc sinh ra từ hành động của người dùng, như gửi hóa đơn sau khi đặt hàng. Quartz.NET mạnh về lịch: cron phức tạp, ngày nghỉ, chạy cluster.",
        "Khi có nhiều instance, `BackgroundService` chạy trên tất cả. Ba pod là ba email giống nhau. Cần khóa phân tán, hoặc scheduler dùng chung storage. Dù chọn gì, job vẫn phải idempotent, vì retry có thể chạy nó hai lần.",
      ],
      trap: "“Dùng `Task.Run` trong controller rồi trả response ngay.” Job mất khi deploy, exception không ai thấy, và `DbContext` của request đã bị dispose giữa chừng.",
      followUp: "“`BackgroundService` ném exception thì chuyện gì xảy ra?” Từ .NET 6, exception thoát ra khỏi `ExecuteAsync` mặc định làm dừng cả host. Vì vậy trong vòng lặp phải bắt lỗi của từng lượt, ghi log rồi chờ lượt sau, và để `OperationCanceledException` khi tắt app đi qua bình thường.",
      check: {
        q: "Khách đặt hàng xong thì hệ thống phải gửi hóa đơn PDF, không được sót. API deploy khoảng 5 lần mỗi ngày, chạy 3 instance. Chọn gì?",
        options: [
          { t: "Ghi job vào Hangfire, job kiểm tra đã gửi chưa trước khi gửi", ok: true, why: "Job nằm trong database nên deploy không làm mất, một job chỉ một server lấy, lỗi thì retry. Kiểm tra trước khi gửi tránh gửi hai lần." },
          { t: "Đẩy vào `Channel` trong bộ nhớ, `BackgroundService` đọc ra", why: "Hàng đợi nằm trong RAM. Mỗi lần deploy là mất các hóa đơn chưa gửi." },
          { t: "`Task.Run` ngay trong controller sau khi lưu đơn", why: "Không ai chờ hay bắt lỗi cho task đó. App tắt giữa chừng là mất." },
          { t: "`BackgroundService` quét đơn mới mỗi phút trên cả 3 instance", why: "Không mất đơn, nhưng ba instance cùng thấy một đơn và gửi ba hóa đơn, trừ khi thêm cơ chế khóa." },
        ],
      },
    },

    "r-caching-options": {
      answer: [
        "Ba cái đầu cache dữ liệu, `Output Caching` cache nguyên response HTTP.",
        "`IMemoryCache` nằm trong RAM của tiến trình, nhanh nhất, nhưng mỗi instance một bản. `IDistributedCache` dùng chung, thường là Redis, lưu `byte[]` nên phải tự serialize và mất một lượt đi mạng.",
        "`HybridCache` là gói riêng, GA từ 3/2025. Nó gộp hai tầng trên, chống stampede: 500 request cùng hỏi một key đã hết hạn thì trong mỗi instance chỉ một lời gọi xuống database. Nó còn xóa được theo tag.",
        "Dự án mới tôi chọn `HybridCache`. `Output Caching` hợp với trang công khai giống nhau cho mọi người, như danh mục sản phẩm. Một instance và dữ liệu nhỏ thì `IMemoryCache` là đủ.",
      ],
      code: cs`public ValueTask<ProductDto> GetAsync(int id, CancellationToken ct) =>
    cache.GetOrCreateAsync("product:" + id,
        async token => await LoadFromDbAsync(id, token),
        tags: ["products"], cancellationToken: ct);`,
      trap: "Chỉ so tốc độ RAM với Redis mà quên câu hỏi quan trọng nhất: dữ liệu đổi thì xóa cache ở đâu. Với `IMemoryCache` trên ba instance, xóa ở một nơi thì hai nơi kia vẫn trả dữ liệu cũ.",
      followUp: "“Sửa giá sản phẩm xong, làm sao mọi instance thấy giá mới?” Xóa key hoặc tag ở tầng phân tán ngay sau khi lưu database. Tầng RAM của instance khác không tự biết, nên đặt thời gian sống ngắn cho nó, ví dụ `LocalCacheExpiration` 30 giây, và chấp nhận cũ tối đa chừng đó. Cần nhanh hơn thì phát thông báo qua Redis pub/sub để các instance tự xóa. Lúc thanh toán thì đọc giá từ database, không tin cache.",
      check: {
        q: "Endpoint `/me/orders` trả đơn hàng của người đang đăng nhập và hơi chậm. Đồng đội muốn cache nguyên response bằng Output Caching, key chỉ gồm đường dẫn. Nhận xét nào đúng nhất?",
        options: [
          { t: "Lộ đơn của người khác, vì key thiếu user id", ok: true, why: "Mọi người dùng cùng một đường dẫn. Chính sách mặc định của Output Caching bỏ qua request đã xác thực vì lý do này; tự viết policy bỏ kiểm tra đó là lộ dữ liệu." },
          { t: "Ổn, vì Output Caching luôn tách theo người dùng", why: "Nó không tách theo user. Mặc định nó từ chối cache request có xác thực, và policy tự viết có thể làm mất lớp bảo vệ đó." },
          { t: "Ổn nếu đổi nơi lưu của Output Caching sang Redis", why: "Đổi nơi lưu không đổi key. Dùng chung Redis còn làm sai lan ra mọi instance." },
          { t: "Không được, vì Output Caching chỉ cache file tĩnh", why: "Nó cache response của endpoint bất kỳ. Vấn đề ở đây là key, không phải khả năng." },
        ],
      },
    },

    "r-http-status": {
      answer: [
        "Nhóm 4xx nghĩa là client phải sửa gì đó rồi mới gọi lại, nhóm 5xx nghĩa là lỗi của server. Chọn mã đúng để client biết phải làm gì tiếp.",
        "400: request sai định dạng hoặc dữ liệu không hợp lệ. 422: đúng định dạng nhưng vi phạm quy tắc nghiệp vụ, ví dụ ngày trả phòng trước ngày nhận. 401: chưa xác thực, token thiếu hoặc sai. 403: biết bạn là ai nhưng bạn không có quyền. 404: không tìm thấy. 409: xung đột trạng thái, như email đã tồn tại hoặc bản ghi vừa bị người khác sửa. 500: lỗi server.",
        "Nhiều team gộp 422 vào 400. Tôi theo quy ước có sẵn của dự án, miễn là nhất quán. Mọi lỗi trả về ProblemDetails, kèm mã lỗi để client xử lý. Stack trace chỉ nằm trong log.",
      ],
      trap: "Trả 200 với body `{ \"success\": false }`. Retry, cảnh báo và gateway đều dựa vào status code, nên lỗi kiểu này không ai phát hiện được từ bên ngoài.",
      followUp: "“User A gọi đơn hàng của user B thì trả 403 hay 404?” Trả 404 khi chính việc đơn hàng tồn tại cũng là thông tin cần giấu, vì 403 xác nhận là có đơn đó. Trả 403 khi người dùng vốn biết tài nguyên có thật, ví dụ nhân viên mở báo cáo vượt quyền, để họ biết cần xin quyền. Chọn một quy ước rồi áp dụng cho toàn API.",
      check: {
        q: "Hai admin cùng mở một sản phẩm. Người thứ nhất lưu xong. Người thứ hai lưu bản cũ, EF Core ném `DbUpdateConcurrencyException`. API nên trả gì?",
        options: [
          { t: "409, kèm gợi ý tải lại bản mới", ok: true, why: "Request hợp lệ và người dùng có quyền, chỉ là trạng thái trên server đã khác. Client biết cần tải lại rồi cho người dùng quyết định." },
          { t: "500, vì EF Core đã ném exception", why: "Đây là tình huống đã lường trước, không phải server hỏng. Trả 500 còn kích hoạt cảnh báo và retry vô ích." },
          { t: "400, vì dữ liệu gửi lên không hợp lệ", why: "Dữ liệu đúng định dạng và đúng quy tắc. Gửi lại y hệt một phút trước thì đã thành công." },
          { t: "403, vì người thứ hai không được ghi đè", why: "403 nói về quyền. Người này có quyền sửa, họ chỉ đang cầm bản cũ." },
        ],
      },
    },

    "r-rest-methods": {
      answer: [
        "POST tạo mới hoặc thực hiện một thao tác, PUT thay toàn bộ tài nguyên, PATCH sửa một phần. GET, PUT, DELETE là idempotent; POST thì không, PATCH thì không được đảm bảo.",
        "Idempotent nghĩa là gọi một lần hay năm lần thì server vẫn ở cùng một trạng thái. Điều này quan trọng vì mạng hay đứt sau khi server đã xử lý xong. Client gọi lại PUT thì yên tâm, gọi lại POST tạo đơn thì có thể ra hai đơn.",
        "GET không được thay đổi dữ liệu: trình duyệt, crawler và cache gọi nó lúc nào cũng được. Tôi dùng PUT khi client có đủ dữ liệu của form, PATCH khi chỉ đổi một trường như trạng thái. POST quan trọng như thanh toán thì yêu cầu header `Idempotency-Key`.",
      ],
      trap: "“DELETE lần hai trả 404 nên không idempotent.” Idempotent nói về trạng thái trên server, không nói về status code. Sau hai lần gọi, bản ghi vẫn là đã xóa.",
      followUp: "“Client gửi PUT thiếu một trường thì sao?” Theo nghĩa của PUT, trường đó bị thay bằng rỗng hoặc mặc định, vì PUT thay cả tài nguyên. Đây là nguồn mất dữ liệu hay gặp khi ứng dụng mobile bản cũ không biết trường mới. Nếu client chỉ biết một phần thì dùng PATCH, hoặc đánh dấu trường `required` để request thiếu bị từ chối.",
      check: {
        q: "Client bị timeout khi gọi API rồi tự gọi lại. Endpoint nào có nguy cơ làm sai dữ liệu nhất?",
        options: [
          { t: "`POST /wallets/5/deposits` với `{ \"amount\": 100 }`", ok: true, why: "Lần đầu có thể đã thành công trước khi timeout. Gọi lại là nạp thêm 100 nữa. Cần `Idempotency-Key` để server nhận ra lệnh cũ." },
          { t: "`PUT /users/5` với toàn bộ hồ sơ người dùng", why: "Ghi đè cùng một nội dung hai lần vẫn ra một trạng thái." },
          { t: "`DELETE /carts/5/items/9` để bỏ một món hàng", why: "Món hàng đã bị xóa thì xóa lần nữa cũng không đổi gì." },
          { t: "`PATCH /orders/5` với `{ \"status\": \"cancelled\" }`", why: "PATCH này gán một giá trị cụ thể nên lặp lại vẫn như cũ. PATCH dạng “cộng thêm 1” mới nguy hiểm." },
        ],
      },
    },

    "r-authn-authz": {
      answer: [
        "Authentication trả lời “bạn là ai”, authorization trả lời “bạn được làm gì”. Cái đầu hỏng thì trả 401, cái sau hỏng thì trả 403.",
        "Trong ASP.NET Core, `AddAuthentication().AddJwtBearer(...)` khai báo cách đọc danh tính từ token hay cookie, rồi dựng `HttpContext.User`. `AddAuthorization` khai báo policy. Trong pipeline, `UseAuthentication` đứng trước `UseAuthorization`, vì phải biết là ai rồi mới xét quyền.",
        "Trên endpoint dùng `[Authorize]`, theo role, hoặc theo policy khi điều kiện phức tạp hơn, như “thuộc phòng kế toán và đã bật 2FA”.",
        "Phần hay thiếu là quyền trên từng object. Có role `Customer` không có nghĩa là xem được mọi đơn hàng. Truy vấn phải kèm điều kiện chủ sở hữu, hoặc dùng `IAuthorizationService` với chính đơn đó.",
      ],
      code: cs`app.MapGet("/orders/{id:int}", async (int id, ShopDb db, ClaimsPrincipal user) =>
{
    var userId = user.FindFirstValue(ClaimTypes.NameIdentifier);
    var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id && o.UserId == userId);
    return order is null ? Results.NotFound() : Results.Ok(new { order.Id, order.Total });
}).RequireAuthorization();`,
      trap: "“Có `[Authorize]` là an toàn.” Nó chỉ chặn người chưa đăng nhập. Đổi số id trên URL để xem đơn của người khác là lỗ hổng rất phổ biến, và interviewer chờ bạn tự nhắc tới.",
      followUp: "“Role khác policy thế nào?” Role là một nhãn gắn cho người dùng, kiểm tra bằng `[Authorize(Roles = \"Admin\")]`. Policy là một quy tắc có tên, bên trong có thể kiểm tra role, claim, hoặc chạy code của bạn. Dùng policy thì khi quy tắc đổi chỉ sửa một chỗ, thay vì đi tìm mọi attribute có chữ `Admin`.",
      check: {
        q: "Endpoint `GET /invoices/{id}` có `[Authorize(Roles = \"Customer\")]` và tìm hóa đơn bằng `db.Invoices.FindAsync(id)`. Tester đăng nhập là khách A, đổi id trên URL và xem được hóa đơn của khách B. Sửa thế nào?",
        options: [
          { t: "Thêm điều kiện hóa đơn thuộc về người gọi vào truy vấn", ok: true, why: "Lỗi nằm ở quyền trên từng object. Lấy user id từ token rồi lọc theo chủ sở hữu thì A không thấy được hóa đơn của B." },
          { t: "Đổi `id` từ số tăng dần sang GUID cho khó đoán", why: "Giảm khả năng dò, nhưng ai có link vẫn xem được. Khó đoán không phải là kiểm tra quyền." },
          { t: "Đưa `UseAuthentication` lên trước `UseAuthorization`", why: "Tester đã đăng nhập thành công, nên thứ tự middleware đang đúng." },
          { t: "Tạo role riêng cho từng khách, ví dụ `Customer-5`", why: "Số role tăng theo số khách và endpoint không thể khai báo hết. Quyền theo dữ liệu thì phải kiểm tra bằng dữ liệu." },
        ],
      },
    },

    "r-jwt-structure": {
      answer: [
        "JWT có ba phần cách nhau bằng dấu chấm: header, payload, signature. Payload chỉ được encode base64url chứ không mã hóa, ai cầm token cũng đọc được.",
        "Header ghi thuật toán ký. Payload chứa claim như `sub`, `exp`, `role`. Signature được tính từ hai phần đầu cộng với khóa, nên sửa một ký tự trong payload là chữ ký không khớp. Nói gọn: chữ ký chống sửa, không chống đọc.",
        "Vì vậy tôi không để số điện thoại hay quyền chi tiết trong token. Server phải kiểm tra đủ chữ ký, `exp`, `iss`, `aud`. Bỏ qua `aud` thì token cấp cho app khác cũng vào được app của mình.",
        "Token đã phát thì khó thu hồi, nên access token chỉ sống vài phút, đi kèm refresh token lưu ở server.",
      ],
      trap: "“JWT được mã hóa nên an toàn.” Interviewer chỉ cần dán token vào jwt.io là đọc được hết. Nhầm giữa ký và mã hóa là lỗi nặng ở câu này.",
      followUp: "“Người dùng bị khóa tài khoản, token còn hạn 15 phút thì sao?” Với JWT thuần thì họ vẫn gọi được tới khi hết hạn. Cách chấp nhận được cho đa số hệ thống: access token ngắn và chặn ở bước refresh. Thao tác nhạy cảm thì kiểm tra trạng thái user trong cache hoặc database, hoặc so `security stamp`. Cần thu hồi tức thì cho mọi thứ thì session lưu ở server hợp hơn JWT.",
      check: {
        q: "Người dùng giải mã payload của token, đổi `\"role\":\"user\"` thành `\"role\":\"admin\"`, encode lại rồi gửi lên API cấu hình đúng chuẩn. Kết quả?",
        options: [
          { t: "401, vì chữ ký không còn khớp với payload", ok: true, why: "Chữ ký được tính trên header và payload gốc. Không có khóa thì không tạo được chữ ký mới, nên bước xác thực thất bại." },
          { t: "403, vì hệ thống biết họ không phải admin", why: "403 cần danh tính đã được xác nhận. Token sai chữ ký thì chưa có danh tính nào, nên dừng ở 401." },
          { t: "Vào được với quyền admin, vì payload không mã hóa", why: "Không mã hóa nghĩa là đọc được, không có nghĩa là sửa được. Chữ ký chặn việc sửa." },
          { t: "Vào được với quyền user, vì role lấy từ database", why: "Token sai chữ ký bị từ chối toàn bộ, không phần nào trong đó được dùng." },
        ],
      },
    },

    "r-cors": {
      answer: [
        "CORS là cơ chế để server cho phép JavaScript từ origin khác đọc response của mình. Mặc định trình duyệt chặn; server nới bằng header `Access-Control-Allow-Origin`. Nó bảo vệ người dùng trong trình duyệt, không bảo vệ server.",
        "Curl hay Postman không quan tâm CORS, nên nó không thay được xác thực. Với request không đơn giản, như gửi JSON hoặc có header `Authorization`, trình duyệt gửi `OPTIONS` hỏi trước, gọi là preflight.",
        "`AllowAnyOrigin` cùng `AllowCredentials` thì không được: ASP.NET Core ném exception, và trình duyệt cũng từ chối. Nếu được phép, mọi trang web đều đọc được dữ liệu của người đang đăng nhập. Tôi liệt kê origin cụ thể theo môi trường bằng `WithOrigins`.",
      ],
      code: cs`builder.Services.AddCors(o => o.AddPolicy("web", p => p
    .WithOrigins("https://app.shop.vn")
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
app.UseCors("web");`,
      trap: "“Bật CORS để API an toàn hơn.” Ngược lại: cấu hình CORS là nới lỏng một giới hạn có sẵn của trình duyệt. Không cấu hình gì mới là chặt nhất.",
      followUp: "“Dùng `SetIsOriginAllowed(_ => true)` kèm `AllowCredentials` thì chạy, có ổn không?” Chạy được vì server trả lại đúng origin đang gọi, nhưng tác dụng y như mở cho cả thế giới, chỉ là không còn exception cảnh báo. Trang lạ nào cũng gọi được API bằng cookie của nạn nhân nếu cookie được gửi kèm. Chỉ nên dùng nó để kiểm tra theo danh sách, ví dụ các subdomain của công ty.",
      check: {
        q: "Frontend ở `https://app.shop.vn` gọi API, console báo lỗi CORS. Gọi bằng Postman thì 200. Log server cho thấy request `OPTIONS` trả 401. Nguyên nhân hợp lý nhất?",
        options: [
          { t: "Preflight bị chặn ở bước xác thực trước khi tới CORS", ok: true, why: "Trình duyệt không gửi token trong preflight. Nếu xác thực chạy trước middleware CORS, hoặc gateway đòi token cho `OPTIONS`, preflight nhận 401 và request thật không được gửi." },
          { t: "Token của frontend hết hạn, cần đăng nhập lại", why: "Token hết hạn thì request thật trả 401. Ở đây trình duyệt dừng ngay từ `OPTIONS`, vốn không mang token." },
          { t: "Postman có quyền cao hơn trình duyệt trên API", why: "Postman chỉ là không kiểm tra CORS. Nó gọi thẳng, không có preflight, nên không gặp lỗi này." },
          { t: "Frontend thiếu header `Access-Control-Allow-Origin`", why: "Đây là header của response, do server đặt. Thêm ở phía client không có tác dụng." },
        ],
      },
    },

    "r-xss-csrf": {
      answer: [
        "XSS là chạy được script của kẻ xấu trong trang của mình. CSRF là lừa trình duyệt của nạn nhân gửi request kèm cookie đăng nhập, dù nạn nhân không hề muốn.",
        "Chống XSS: encode mọi thứ khi in ra. Razor làm sẵn, lỗ hổng thường đến từ `@Html.Raw` hoặc `innerHTML` ở frontend. Thêm Content-Security-Policy để lỡ lọt thì script cũng khó chạy.",
        "Chống CSRF: antiforgery token cho form, cookie đặt `SameSite=Lax` hoặc `Strict`. API nhận Bearer token trong header thì ít bị CSRF, vì trình duyệt không tự gửi header đó.",
        "Đổi lại, token để trong `localStorage` thì XSS đọc được. Với web, tôi thường chọn cookie `HttpOnly` kèm antiforgery.",
      ],
      trap: "“Dùng HTTPS là chống được cả hai.” HTTPS chỉ chống nghe lén và sửa trên đường truyền. Script độc và request giả đều đi qua HTTPS bình thường.",
      followUp: "“`HttpOnly` cookie có chặn được XSS không?” Không chặn, chỉ giảm thiệt hại. Script không đọc được cookie để mang đi, nhưng nó đang chạy trong trang nên vẫn gửi được request thay người dùng, và cookie tự đi kèm. Vì vậy phải ngăn XSS ngay từ đầu bằng encode và CSP. Antiforgery token cũng không cứu được, vì script trong trang đọc được token đó.",
      check: {
        q: "Trang admin dùng cookie đăng nhập, cookie đặt `SameSite=None`, không có antiforgery. Admin đang đăng nhập và mở một trang lạ có form tự submit tới `POST /admin/users/5/delete`. Chuyện gì xảy ra, chặn bằng cách nào?",
        options: [
          { t: "User bị xóa; thêm antiforgery token và đặt lại `SameSite`", ok: true, why: "Trình duyệt tự gửi cookie kèm form, server thấy một admin hợp lệ. Trang lạ không biết antiforgery token nên request giả sẽ bị từ chối." },
          { t: "User bị xóa; thêm encode output cho trang admin", why: "Encode output chống XSS. Ở đây không có script nào chạy trong trang admin." },
          { t: "Không sao, CORS chặn request từ trang lạ", why: "Form submit thông thường không bị CORS chặn. CORS chỉ ngăn JavaScript đọc response, còn lệnh xóa đã chạy xong." },
          { t: "Không sao, trình duyệt chỉ gửi cookie cho đúng trang gốc", why: "`SameSite=None` nghĩa là cookie được gửi cả khi request đến từ trang khác." },
        ],
      },
    },

    "r-api-versioning": {
      answer: [
        "Nguyên tắc của tôi: tránh phải tạo version mới, và khi buộc phải tạo thì bản cũ vẫn chạy trong một thời hạn đã công bố.",
        "Thêm endpoint hay thêm trường vào response là tương thích ngược, không cần version. Đổi tên, xóa trường, đổi kiểu, hoặc thêm trường bắt buộc vào request là phá vỡ.",
        "Version đặt ở URL (`/v1/orders`), header hoặc query string. API công khai tôi chọn URL vì dễ thấy trong log và dễ gọi thử; điều quan trọng là cả API dùng một kiểu. Trong .NET có thư viện Asp.Versioning, sinh được tài liệu OpenAPI riêng cho từng version.",
        "Bản cũ cần có ngày tắt: gửi header `Deprecation` và `Sunset`, đo xem client nào còn gọi, liên hệ họ, rồi mới tắt.",
      ],
      trap: "Chỉ kể ba chỗ đặt version rồi dừng. Phần khó là biết thay đổi nào phá vỡ client, và tắt bản cũ thế nào khi vẫn còn người gọi.",
      followUp: "“Thêm một giá trị enum vào response có phải breaking không?” Có thể có. Client sinh code từ OpenAPI hay dùng `switch` không có nhánh mặc định sẽ lỗi khi gặp giá trị lạ. Cách phòng là ghi rõ trong tài liệu từ đầu rằng danh sách có thể mở rộng và client phải xử lý giá trị chưa biết. Nếu chưa ghi thì báo trước như một thay đổi phá vỡ.",
      check: {
        q: "API công khai v1 có hàng trăm client. Thay đổi nào làm được ngay trong v1 mà không phá client nào viết đúng chuẩn?",
        options: [
          { t: "Thêm trường `discount` vào response của đơn hàng", ok: true, why: "Client đọc JSON bỏ qua trường không biết. Đây là thay đổi tương thích ngược điển hình." },
          { t: "Thêm trường bắt buộc `channel` vào request tạo đơn", why: "Mọi client cũ không gửi trường này nên sẽ nhận 400. Thêm ở dạng tùy chọn có mặc định thì được." },
          { t: "Đổi `total` từ số sang chuỗi để tránh sai số", why: "Client đang đọc số sẽ lỗi khi parse. Cách an toàn là thêm trường mới bên cạnh trường cũ." },
          { t: "Đổi tên `custName` thành `customerName` cho rõ nghĩa", why: "Client đang đọc tên cũ sẽ nhận null mà có khi không báo lỗi gì." },
        ],
      },
    },

    "r-sql-index": {
      answer: [
        "Clustered index chính là bảng, được sắp theo key của index, nên mỗi bảng chỉ có một. Non-clustered index là một cấu trúc riêng chứa vài cột cùng con trỏ về dòng dữ liệu, tạo được nhiều cái.",
        "Tìm qua non-clustered index mà cần thêm cột khác thì database phải tra ngược về bảng cho từng dòng, gọi là key lookup. Vài dòng thì rẻ, vài chục nghìn dòng thì optimizer thường bỏ index để quét cả bảng. Covering index giải quyết bằng `INCLUDE`: đưa sẵn cột cần đọc vào index.",
        "Không index mọi cột vì mỗi INSERT, UPDATE, DELETE phải cập nhật từng index, tốn thêm dung lượng và log. Tôi tạo index theo câu truy vấn thật, xem execution plan trước và sau, rồi định kỳ xóa index không ai dùng.",
      ],
      code: `CREATE INDEX IX_Orders_Customer_Date
ON Orders (CustomerId, CreatedAt DESC)
INCLUDE (Total, Status);   -- đủ cột cho màn hình danh sách, khỏi key lookup`,
      trap: "“Thêm index là truy vấn nhanh hơn.” Index `(CustomerId, CreatedAt)` không giúp gì cho câu chỉ lọc `CreatedAt`. Không nhắc tới thứ tự cột là thiếu ý quan trọng nhất khi thiết kế index.",
      followUp: "“Vì sao dùng GUID ngẫu nhiên làm clustered key lại chậm khi ghi?” Dòng mới rơi vào vị trí bất kỳ trong bảng, làm tách trang liên tục và phân mảnh. Ngoài ra key 16 byte bị chép vào mọi non-clustered index. Dùng `bigint` tăng dần, hoặc GUID có thứ tự: `NEWSEQUENTIALID()` của SQL Server. `Guid.CreateVersion7()` có thứ tự theo thời gian và hợp với PostgreSQL, còn SQL Server so sánh `uniqueidentifier` theo thứ tự byte khác nên không hưởng lợi như vậy.",
      check: {
        q: "Bảng `Orders` có index `(Status, CreatedAt)`. Câu nào tận dụng index này kém nhất?",
        options: [
          { t: "`WHERE CreatedAt >= '2026-12-01'`", ok: true, why: "Cột đầu của index là `Status`. Không có điều kiện trên `Status` thì các dòng cùng ngày nằm rải rác khắp index, database không nhảy thẳng tới được." },
          { t: "`WHERE Status = 'New'`", why: "Lọc đúng cột đầu tiên của index nên tìm thẳng được tới nhóm `New`." },
          { t: "`WHERE Status = 'New' AND CreatedAt >= '2026-12-01'`", why: "Đây là trường hợp lý tưởng: bằng ở cột đầu, khoảng ở cột sau." },
          { t: "`WHERE Status = 'New' ORDER BY CreatedAt`", why: "Trong nhóm `New`, dữ liệu đã sắp theo `CreatedAt`, nên khỏi cần bước sắp xếp." },
        ],
      },
    },

    "r-sql-join": {
      answer: [
        "`INNER JOIN` chỉ giữ dòng khớp ở cả hai bảng. `LEFT JOIN` giữ mọi dòng của bảng trái, bên phải không khớp thì điền NULL.",
        "`WHERE` lọc từng dòng trước khi gom nhóm. `HAVING` lọc nhóm sau khi đã tính `COUNT`, `SUM`. Ví dụ: đơn đã thanh toán thì lọc ở `WHERE`, khách có từ 5 đơn trở lên thì lọc ở `HAVING`.",
        "Bẫy lớn nhất là điều kiện của bảng bên phải. Muốn danh sách mọi khách kèm số đơn đã trả tiền, viết `o.Status = 'Paid'` ở `WHERE` thì khách chưa có đơn bị loại, vì NULL không bằng `'Paid'`. `LEFT JOIN` lúc này thành `INNER JOIN`. Điều kiện đó phải nằm trong `ON`.",
      ],
      code: `SELECT c.Name, COUNT(o.Id) AS PaidOrders
FROM Customers c
LEFT JOIN Orders o ON o.CustomerId = c.Id AND o.Status = 'Paid'
GROUP BY c.Id, c.Name;`,
      trap: "Dùng `COUNT(*)` với `LEFT JOIN` để đếm đơn. Khách không có đơn vẫn có một dòng toàn NULL, nên `COUNT(*)` ra 1 thay vì 0. Phải đếm `COUNT(o.Id)`.",
      followUp: "“Tìm khách chưa từng đặt đơn thì viết thế nào?” Dùng `WHERE NOT EXISTS (SELECT 1 FROM Orders o WHERE o.CustomerId = c.Id)`, hoặc `LEFT JOIN` rồi `WHERE o.Id IS NULL`. Tránh `NOT IN (SELECT CustomerId FROM Orders)`: chỉ cần một dòng có `CustomerId` là NULL thì câu lệnh không trả về dòng nào.",
      check: {
        q: "Có 3 khách: An có 2 đơn `Paid`, Bình có 1 đơn `New`, Chi không có đơn. Câu này trả về mấy dòng?",
        code: `SELECT c.Name, COUNT(o.Id) AS N
FROM Customers c
LEFT JOIN Orders o ON o.CustomerId = c.Id
WHERE o.Status = 'Paid'
GROUP BY c.Id, c.Name;`,
        options: [
          { t: "1 dòng: An với 2", ok: true, why: "`WHERE` chạy sau khi join. Đơn của Bình là `New`, dòng của Chi có `Status` là NULL, nên cả hai bị loại." },
          { t: "3 dòng: An 2, Bình 0, Chi 0", why: "Đây là kết quả khi điều kiện nằm trong `ON`. Đặt ở `WHERE` thì `LEFT JOIN` mất tác dụng." },
          { t: "2 dòng: An 2, Chi 0", why: "Với Chi, `Status` là NULL và `NULL = 'Paid'` không đúng, nên dòng của Chi cũng bị loại." },
          { t: "3 dòng: An 2, Bình 1, Chi 1", why: "Kết quả này đến từ `COUNT(*)` với điều kiện nằm trong `ON`, hai điểm khác với câu đang xét." },
        ],
      },
    },

    "r-acid-isolation": {
      answer: [
        "ACID là bốn cam kết của transaction. Atomicity: tất cả hoặc không gì cả. Consistency: không vi phạm ràng buộc. Isolation: các transaction chạy cùng lúc không làm rối nhau. Durability: đã commit thì mất điện cũng còn.",
        "Isolation có nhiều mức trong SQL Server. Read Uncommitted đọc cả dữ liệu chưa commit. Read Committed, mức mặc định, chặn dirty read. Repeatable Read đảm bảo đọc lại một dòng vẫn thấy như cũ. Serializable chặn cả phantom, tức dòng mới chen vào khoảng đang đọc.",
        "Mức cao thì giữ khóa lâu hơn, dễ chờ và deadlock hơn. Snapshot và RCSI đi đường khác: giữ phiên bản cũ của dòng, nên đọc không chặn ghi. Tôi thường bật RCSI cho hệ thống web, và chỉ dùng Serializable cho đoạn ngắn như giữ chỗ cuối cùng.",
      ],
      trap: "“Transaction thì tự động an toàn khi chạy song song.” Ở Read Committed, hai người cùng đọc tồn kho là 1 rồi cùng trừ vẫn bán lố. Transaction chỉ lo phần tất cả hoặc không gì cả.",
      followUp: "“Dùng `NOLOCK` để báo cáo khỏi bị chờ có được không?” `NOLOCK` chính là Read Uncommitted: có thể đọc số liệu sắp bị rollback, thậm chí đọc sót hoặc đọc trùng dòng khi trang dữ liệu di chuyển. Báo cáo tiền mà dùng nó thì số không đáng tin. Bật RCSI hoặc chạy báo cáo ở mức Snapshot sẽ hết chờ mà vẫn đọc dữ liệu đã commit.",
      check: {
        q: "Hai request cùng chạy ở mức Read Committed: đọc `Stock`, thấy 1, kiểm tra lớn hơn 0, rồi ghi `Stock = 0` và tạo đơn. Kết quả bán 2 món trong khi chỉ còn 1. Sửa gọn nhất?",
        options: [
          { t: "Trừ bằng một câu `UPDATE` có `WHERE Stock > 0`, rồi xem số dòng", ok: true, why: "Viết `SET Stock = Stock - 1 WHERE Id = @id AND Stock > 0` thì kiểm tra và trừ nằm trong một câu lệnh. Request sau chờ khóa, đánh giá lại điều kiện, thấy hết hàng và cập nhật 0 dòng." },
          { t: "Bọc cả đoạn trong `BEGIN TRAN` và `COMMIT`, giữ nguyên các câu lệnh", why: "Ở Read Committed, khóa đọc được nhả ngay sau khi đọc. Hai transaction vẫn cùng thấy 1." },
          { t: "Đổi sang Read Uncommitted để thấy ngay thay đổi của request kia", why: "Vẫn có khoảng hở giữa đọc và ghi, lại thêm nguy cơ đọc dữ liệu sắp bị rollback." },
          { t: "Đọc `Stock` thêm một lần nữa ngay trước khi ghi", why: "Khoảng hở nhỏ lại nhưng vẫn còn. Tải cao thì lỗi vẫn xảy ra." },
        ],
      },
    },

    "r-ef-tracking": {
      answer: [
        "Change tracking là việc `DbContext` nhớ entity đã load cùng giá trị ban đầu của nó. Khi gọi `SaveChanges`, EF so sánh rồi chỉ sinh `UPDATE` cho cột thật sự đổi.",
        "Việc nhớ này tốn bộ nhớ và CPU. Đọc 10.000 dòng để hiển thị là giữ thêm 10.000 bản chụp không dùng tới. `AsNoTracking` bỏ phần đó, hợp với mọi truy vấn chỉ đọc.",
        "Đổi lại, sửa một entity no-tracking rồi `SaveChanges` thì không có gì được lưu và cũng không báo lỗi. Muốn lưu phải `Attach` hoặc `Update`, mà `Update` sẽ ghi mọi cột. Với màn hình danh sách, tôi `Select` thẳng sang DTO: vừa không track, vừa chỉ lấy cột cần dùng.",
      ],
      code: cs`var order = await db.Orders.FirstAsync(o => o.Id == id);  // tracked
order.Status = "Paid";
await db.SaveChangesAsync();   // UPDATE Orders SET Status = @p0 WHERE Id = @p1`,
      trap: "“Cứ thêm `AsNoTracking` cho mọi truy vấn.” Vài tuần sau sẽ có người sửa entity đó, gọi `SaveChanges`, trả 200, và dữ liệu không đổi.",
      followUp: "“`Select` sang kiểu ẩn danh có luôn không bị track không?” Không hẳn. Nếu bên trong chứa nguyên entity, như `Select(o => new { Order = o, o.Total })`, thì entity đó vẫn bị track. Chỉ khi lấy ra các giá trị rời thì mới không. Đây là lý do nên chọn từng cột thay vì nhét cả entity vào DTO.",
      check: {
        q: "Đoạn code chạy không lỗi. Trong database, `Status` của đơn 1 và biến `n` là gì? Trước đó `Status` là `New`.",
        code: cs`var order = await db.Orders.AsNoTracking().FirstAsync(o => o.Id == 1);
order.Status = "Paid";
var n = await db.SaveChangesAsync();`,
        options: [
          { t: "`New`, `n` là 0", ok: true, why: "Context không biết gì về object này nên không thấy thay đổi nào. `SaveChanges` không gửi câu lệnh nào và trả về 0." },
          { t: "`Paid`, `n` là 1", why: "Đúng khi bỏ `AsNoTracking`. Ở đây không ai theo dõi object `order`." },
          { t: "`Paid`, `n` là 0", why: "`n` là số dòng đã ghi. Không thể vừa có thay đổi trong database vừa báo 0." },
          { t: "`New`, vì ném `InvalidOperationException`", why: "Không có exception nào cả. Sự im lặng này mới làm lỗi khó tìm." },
        ],
      },
    },

    "r-ef-loading": {
      answer: [
        "EF Core có ba cách. Eager: `Include` và `ThenInclude`, lấy cùng truy vấn. Explicit: gọi `Entry(order).Collection(o => o.Items).LoadAsync()` khi thật sự cần. Lazy: tự query khi code chạm vào navigation, mặc định tắt và phải bật bằng proxies.",
        "Lazy nguy hiểm trong Web API vì câu SQL không hiện ra trong code. Vòng lặp 100 đơn, mỗi đơn chạm `order.Customer.Name`, có thể thành 101 câu truy vấn. Trả thẳng entity ra JSON còn tệ hơn: serializer chạm vào mọi navigation và kéo về cả đồ thị.",
        "Với API chỉ đọc, tôi dùng `Select` sang DTO, EF tự join đúng phần cần. `Include` để dành cho lúc cần nguyên entity để sửa.",
      ],
      code: cs`var rows = await db.Orders
    .Select(o => new OrderRow(o.Id, o.Customer.Name, o.Items.Count))
    .ToListAsync();          // một câu SQL, không cần Include`,
      trap: "“Lazy loading tiện vì chỉ lấy khi cần.” Tiện trên máy dev có 10 dòng. Mất điểm nếu không nhắc tới N+1 và cách phát hiện, ví dụ bật log SQL.",
      followUp: "“`Include` hai collection cùng lúc có vấn đề gì?” Một câu join hai collection sinh ra tích của chúng: đơn có 10 món và 5 lần giao hàng thành 50 dòng, dữ liệu đơn lặp 50 lần. Dùng `AsSplitQuery()` để tách thành nhiều câu. Đổi lại là thêm lượt đi database, và các câu có thể thấy dữ liệu ở hai thời điểm khác nhau nếu không nằm trong transaction phù hợp.",
      check: {
        q: "Lazy loading đang tắt. Bảng có 3 khách, mỗi khách vài đơn. Đoạn code gửi mấy câu SQL và in ra gì?",
        code: cs`var customers = await db.Customers.ToListAsync();
foreach (var c in customers)
    Console.WriteLine(c.Orders.Count);   // Orders được khởi tạo là list rỗng`,
        options: [
          { t: "1 câu, in ra toàn 0", ok: true, why: "Không có `Include` và lazy loading tắt thì navigation không được nạp. Code không báo lỗi mà cho số sai, nên phải `Include` hoặc `Select` số đếm." },
          { t: "4 câu, in ra đúng số đơn", why: "Đây là N+1 khi lazy loading bật. Ở đây nó đang tắt nên không có truy vấn ngầm." },
          { t: "1 câu, in ra đúng số đơn", why: "EF không tự join bảng đơn. Bạn phải yêu cầu bằng `Include` hoặc `Select`." },
          { t: "Ném exception vì `Orders` chưa được load", why: "EF không biết bạn đang đọc một navigation chưa nạp. Nó chỉ là một list rỗng bình thường." },
        ],
      },
    },

    "r-ef-migrations": {
      answer: [
        "Tôi chạy migration như một bước riêng trong pipeline, trước khi deploy code, và có người đọc SQL trước khi chạy.",
        "Cách làm: `dotnet ef migrations script --idempotent` sinh ra SQL để review, hoặc đóng gói thành migration bundle rồi chạy trong pipeline. Không gọi `Database.Migrate()` lúc app khởi động khi có nhiều instance. EF Core 9 đã thêm khóa để các instance không chạy đè nhau, nhưng app vẫn phải có quyền sửa schema, migration lỗi là app không lên, và không ai duyệt trước SQL.",
        "Khi rolling deploy, code cũ và mới chạy cùng lúc, nên thay đổi phá vỡ phải chia bước. Đổi tên cột: thêm cột mới, ghi cả hai, chép dữ liệu, chuyển đọc, lần sau mới xóa cột cũ. Trước khi chạy có sao lưu và kế hoạch quay lui.",
      ],
      trap: "“Lỗi thì chạy `Down` để quay lui.” `Down` của lệnh xóa cột tạo lại được cột nhưng không tạo lại được dữ liệu. Trên production, quay lui thường là sửa tiếp bằng migration mới.",
      followUp: "“Thêm cột NOT NULL vào bảng 50 triệu dòng thì cần chú ý gì?” SQL Server bản Enterprise và Azure SQL thêm cột NOT NULL có mặc định là hằng số gần như tức thì, vì chỉ ghi metadata. Mặc định không phải hằng số, hoặc bản khác, thì lệnh có thể phải ghi mọi dòng và giữ khóa lâu. Cách an toàn: thêm cột cho phép NULL, cập nhật theo lô nhỏ, rồi đổi sang NOT NULL sau. Luôn chạy thử trên bản sao có kích thước thật để biết mất bao lâu.",
      check: {
        q: "API chạy 6 pod, rolling deploy. Bạn cần đổi tên cột `Phone` thành `PhoneNumber`. Lần deploy đầu tiên nên làm gì?",
        options: [
          { t: "Thêm cột mới, code ghi cả hai cột và vẫn đọc `Phone`", ok: true, why: "Pod cũ và pod mới cùng chạy được. Sau khi chép xong dữ liệu cũ mới chuyển sang đọc cột mới, và lần deploy sau cùng mới xóa `Phone`." },
          { t: "Chạy `sp_rename` ngay trước khi deploy code mới", why: "Từ lúc đổi tên tới khi pod cuối cùng được thay, mọi pod cũ đều lỗi vì không còn cột `Phone`." },
          { t: "Deploy code mới trước rồi chạy `sp_rename` sau", why: "Pod mới tìm cột `PhoneNumber` chưa tồn tại nên lỗi ngay khi khởi động phục vụ." },
          { t: "Thêm cột mới và xóa cột cũ trong cùng một migration", why: "Xóa `Phone` làm pod cũ hỏng. Tách hai việc ra hai lần deploy chính là điểm cốt lõi." },
        ],
      },
    },

    "r-lock-strategy": {
      answer: [
        "Pessimistic khóa dữ liệu trước rồi mới sửa, người khác phải chờ. Optimistic không khóa, tới lúc lưu mới kiểm tra xem có ai sửa trước mình không.",
        "EF Core hỗ trợ sẵn optimistic: đánh dấu `[Timestamp]` cho cột `rowversion`, hoặc `IsConcurrencyToken()`. Câu `UPDATE` kèm điều kiện phiên bản cũ; cập nhật 0 dòng thì ném `DbUpdateConcurrencyException`. Pessimistic thì phải tự viết SQL, ví dụ `UPDLOCK` của SQL Server, trong một transaction.",
        "Tôi chọn optimistic cho màn hình chỉnh sửa, vì xung đột hiếm và không thể giữ khóa trong lúc người dùng đi uống cà phê. Chọn pessimistic khi tranh chấp cao và việc bên trong rất ngắn, ví dụ trừ số ghế cuối cùng, vì thử lại liên tục còn tốn hơn chờ.",
      ],
      code: cs`public class Product
{
    public int Id { get; set; }
    public decimal Price { get; set; }
    [Timestamp] public byte[] Version { get; set; } = null!;
}`,
      trap: "Bắt `DbUpdateConcurrencyException` rồi tự nạp lại và ghi đè luôn. Như vậy là vứt thay đổi của người kia, đúng thứ optimistic locking sinh ra để ngăn.",
      followUp: "“Với Web API, phiên bản đi qua client thế nào?” Trả `rowversion` về trong response hoặc header `ETag`. Khi sửa, client gửi lại, thường qua `If-Match`. Server phải gán giá trị đó làm giá trị gốc: `db.Entry(p).Property(x => x.Version).OriginalValue = clientVersion`. Bỏ bước này thì EF so với phiên bản vừa đọc ở server, luôn khớp, và kiểm tra trở thành vô nghĩa.",
      check: {
        q: "Trang sửa sản phẩm có cột `rowversion`. Hai admin mở cùng lúc, cả hai lưu thành công và mất thay đổi của người đầu. Handler đang làm như dưới đây. Thiếu gì?",
        code: cs`var p = await db.Products.FirstAsync(x => x.Id == dto.Id);
p.Price = dto.Price;
await db.SaveChangesAsync();`,
        options: [
          { t: "Phiên bản mà client đã xem, gán làm giá trị gốc", ok: true, why: "Handler đọc lại dòng mới nhất nên phiên bản luôn khớp. Phải so với phiên bản lúc admin mở trang thì mới phát hiện được người kia đã sửa." },
          { t: "Một transaction bao quanh hai câu lệnh", why: "Hai lần lưu cách nhau vài phút, không chồng lên nhau. Transaction ngắn trong từng request không thấy được chuyện đó." },
          { t: "`AsNoTracking` ở câu đọc", why: "Thêm vào thì `SaveChanges` không lưu gì cả, thay vì phát hiện xung đột." },
          { t: "Khối `catch (DbUpdateConcurrencyException)`", why: "Exception không hề được ném ra trong tình huống này, nên có bắt cũng không tới." },
        ],
      },
    },

    "r-repository-ef": {
      answer: [
        "Mặc định tôi không bọc. `DbContext` đã là Unit of Work: gom thay đổi rồi lưu một lần. `DbSet` đã giống repository.",
        "Repository chung kiểu `GetAll`, `GetById`, `Update` thường làm mọi thứ tệ đi. Mất `Include`, mất `Select` sang DTO, và hay kéo cả bảng về rồi lọc. Lý do “để sau này đổi database” hiếm khi xảy ra, và interface chung cũng không che được khác biệt của từng loại.",
        "Tôi viết repository khi nó có nghĩa nghiệp vụ: trong DDD, `IOrderRepository` nạp trọn aggregate `Order` kèm các dòng hàng, hoặc giấu một truy vấn phức tạp dùng ở nhiều nơi. Để test, tôi chạy database thật bằng Testcontainers thay vì mock repository, vì mock không phát hiện được LINQ không dịch được sang SQL.",
      ],
      code: cs`// Có nghĩa nghiệp vụ: trả về aggregate đầy đủ, không lộ IQueryable
public interface IOrderRepository
{
    Task<Order?> FindWithLinesAsync(int id, CancellationToken ct);
    void Add(Order order);
}`,
      trap: "“Phải có Repository vì đó là best practice.” Interviewer muốn nghe bạn được gì và mất gì. Trả lời theo khẩu hiệu là mất điểm ở mức middle trở lên.",
      followUp: "“Dự án đang có sẵn `GenericRepository` khắp nơi thì làm gì?” Không viết lại hàng loạt. Tính năng mới dùng thẳng `DbContext` hoặc query service riêng, chỗ nào chậm vì repository chung thì thay ở chỗ đó. Thống nhất hướng này với team và ghi lại, để không có hai trường phái cãi nhau trong từng pull request.",
      check: {
        q: "`IRepository<T>.GetAllAsync()` trả về `Task<List<T>>`. Màn hình cần 20 đơn mới nhất trong bảng 2 triệu đơn và được viết như dưới. Vấn đề chính là gì?",
        code: cs`var latest = (await _orders.GetAllAsync())
    .OrderByDescending(o => o.CreatedAt).Take(20);`,
        options: [
          { t: "Kéo cả 2 triệu dòng về RAM rồi mới sắp xếp và lấy 20", ok: true, why: "`GetAllAsync` đã chạy truy vấn trước khi có `OrderBy` và `Take`. Dùng thẳng `db.Orders` thì hai phép đó nằm trong SQL." },
          { t: "Thiếu index trên `CreatedAt` nên database sắp xếp chậm", why: "Database không hề nhận lệnh sắp xếp. Thêm index cũng không giảm số dòng bị kéo về." },
          { t: "Thiếu `AsNoTracking` nên change tracker bị chậm", why: "Bỏ tracking giúp nhẹ hơn một phần, nhưng vẫn là 2 triệu dòng đi qua mạng cho 20 dòng cần dùng." },
          { t: "`Take(20)` chưa chạy vì LINQ là deferred execution", why: "`Take` sẽ chạy khi được duyệt. Dữ liệu thì đã về hết từ trước đó." },
        ],
      },
    },

    "r-solid": {
      answer: [
        "SOLID là năm nguyên tắc để code dễ đổi: Single Responsibility, mỗi class một lý do để sửa; Open/Closed, thêm tính năng bằng code mới thay vì sửa code cũ; Liskov, lớp con thay được lớp cha mà không gây bất ngờ; Interface Segregation, interface nhỏ; Dependency Inversion, phụ thuộc vào abstraction.",
        "Ví dụ mẫu, bạn thay bằng chuyện thật của mình: `OrderService` có một `switch` tính phí theo sáu hãng vận chuyển, thêm hãng nào cũng phải sửa và hay làm hỏng hãng khác. Tôi tách `IShippingFee`, mỗi hãng một class. Hãng thứ bảy chỉ là một file mới, code cũ không đụng tới.",
        "Tôi không áp dụng máy móc. Class chỉ có một cách cài đặt và không cần thay khi test thì chưa cần interface. Tách quá sớm khiến người đọc phải mở mười file mới hiểu một luồng.",
      ],
      trap: "Đọc trôi chảy năm định nghĩa rồi im lặng khi được hỏi ví dụ. Câu này có yêu cầu kể chuyện thật, nên thiếu ví dụ là mất phần lớn điểm.",
      followUp: "“Cho một ví dụ vi phạm Liskov mà bạn từng gặp?” Ví dụ hay gặp: `ReadOnlyRepository` kế thừa `Repository` rồi ném `NotSupportedException` ở `Save`. Code nhận `Repository` tin rằng `Save` chạy được, nên hỏng lúc chạy. Sửa bằng cách tách hợp đồng: `IReadRepository` chỉ có đọc, `IRepository` kế thừa và thêm ghi. Dấu hiệu nhận ra: lớp con ném “không hỗ trợ”, hoặc người gọi phải kiểm tra kiểu bằng `is`.",
      check: {
        q: "`IReportStore` có 12 method. `EmailReportStore` chỉ dùng được 2, còn lại đều `throw new NotSupportedException()`. Sửa theo hướng nào?",
        options: [
          { t: "Tách thành các interface nhỏ theo nhóm việc người gọi cần", ok: true, why: "Vi phạm Interface Segregation kéo theo vi phạm Liskov. Class chỉ nhận hợp đồng mà nó thực hiện được, và người gọi không còn đụng method sẽ ném lỗi." },
          { t: "Đổi các method đó sang trả null thay vì ném exception", why: "Lỗi chuyển từ rõ ràng sang âm thầm. Người gọi tưởng là không có dữ liệu." },
          { t: "Đổi interface thành abstract class có sẵn thân rỗng", why: "Class vẫn hứa những việc nó không làm. Thân rỗng còn khiến lệnh lưu trông như đã thành công." },
          { t: "Người gọi kiểm tra `if (store is EmailReportStore)` trước", why: "Mỗi class mới lại thêm một nhánh `if` ở mọi nơi gọi. Hợp đồng sai thì nên sửa hợp đồng." },
        ],
      },
    },

    "r-singleton-pattern": {
      answer: [
        "Cách gọn nhất là `static readonly` instance với constructor private: CLR đảm bảo phần khởi tạo static chỉ chạy một lần, kể cả khi nhiều thread cùng vào. Muốn chỉ tạo khi cần đến thì dùng `Lazy<T>`, mặc định đã an toàn đa luồng.",
        "Double-check locking tự viết thì dễ sai: quên `volatile`, hoặc quên kiểm tra lần hai bên trong `lock`. `Lazy<T>` làm hộ phần đó rồi.",
        "Trong ASP.NET Core tôi không tự viết singleton. Tôi đăng ký `AddSingleton<IRateTable, RateTable>()`. Vẫn một object cho cả ứng dụng, nhưng phụ thuộc hiện rõ ở constructor, test thay được bản giả, và container tự gọi `Dispose` khi tắt app. Dù tạo bằng cách nào, bên trong singleton vẫn phải tự lo thread-safe.",
      ],
      code: cs`public sealed class RateTable
{
    private static readonly Lazy<RateTable> _instance = new(() => new RateTable());
    public static RateTable Instance => _instance.Value;
    private RateTable() { }
}`,
      trap: "“Singleton tạo bằng `Lazy<T>` là thread-safe.” Chỉ việc tạo là an toàn. Bên trong có `Dictionary` cho nhiều thread cùng ghi thì vẫn hỏng.",
      followUp: "“`Lazy<T>` ném exception ở lần tạo đầu thì lần sau có thử lại không?” Với chế độ mặc định thì không. Exception được nhớ lại và ném ra mỗi lần đọc `.Value`, nên database chớp một giây lúc khởi tạo có thể làm hỏng tới khi restart. Việc có thể lỗi tạm thời thì đừng đặt trong đó; hoặc dùng `LazyThreadSafetyMode.PublicationOnly`, chế độ này cho thử lại nhưng hàm tạo có thể chạy đồng thời nhiều lần.",
      check: {
        q: "Hàm tạo gọi API lấy tỷ giá. Lần đọc `.Value` đầu tiên API đang lỗi nên ném exception. Một phút sau API bình thường trở lại. Đọc `.Value` lần nữa thì sao?",
        code: cs`static readonly Lazy<Rates> _rates = new(() => LoadRatesFromApi());`,
        options: [
          { t: "Vẫn ném exception cũ, không gọi API lần nào nữa", ok: true, why: "Chế độ mặc định `ExecutionAndPublication` nhớ cả exception của hàm tạo. Chỉ restart, hoặc tạo `Lazy` mới, mới thoát được." },
          { t: "Gọi lại API, lấy được tỷ giá và nhớ từ đó", why: "Đây là hành vi của chế độ `PublicationOnly`, phải khai báo rõ." },
          { t: "Trả về null vì lần khởi tạo đầu không thành công", why: "`Lazy<T>` không bao giờ biến lỗi thành null. Hoặc có giá trị, hoặc ném exception." },
          { t: "Gọi lại API ở mỗi lần đọc `.Value`, kể cả khi đã có", why: "Có giá trị rồi thì `Lazy<T>` trả thẳng giá trị đó, không chạy lại hàm tạo." },
        ],
      },
    },

    "r-design-patterns": {
      answer: [
        "Tôi kể theo bài toán, không theo tên. Ba cái dùng nhiều nhất, bạn thay bằng dự án của mình.",
        "**Strategy**: phí vận chuyển mỗi hãng một công thức. Mỗi công thức là một class cài `IShippingFee`, chọn theo mã hãng, bỏ được chuỗi `if/else`. **Decorator**: thêm cache cho `IProductCatalog` bằng `CachedProductCatalog` bọc bản gốc, không sửa bản gốc. **Factory**: tạo đúng client cho từng cổng thanh toán từ cấu hình.",
        "Nhiều pattern có sẵn trong .NET: `WebApplicationBuilder` là builder, middleware là chain of responsibility, `IHttpClientFactory` là factory, `event` là observer. Tôi chỉ đưa pattern vào khi đã có ít nhất hai biến thể thật. Chỉ có một cách làm mà vẫn dựng Strategy là thêm tầng cho người đọc.",
      ],
      code: cs`public class CachedProductCatalog(IProductCatalog inner, HybridCache cache) : IProductCatalog
{
    public async Task<ProductDto> GetAsync(int id, CancellationToken ct) =>
        await cache.GetOrCreateAsync("p:" + id,
            async token => await inner.GetAsync(id, token), cancellationToken: ct);
}`,
      trap: "Chọn Singleton, Factory, Repository rồi tả định nghĩa trong sách. Interviewer hỏi “nếu không dùng thì code trông ra sao” là bí, vì chưa từng gắn với bài toán nào.",
      followUp: "“Decorator khác kế thừa ở đâu?” Decorator bọc bất kỳ cài đặt nào của interface và xếp chồng được: log bọc cache, cache bọc bản gốc. Kế thừa gắn chết vào một lớp cha, muốn có cả log và cache cho hai lớp gốc thì số lớp con tăng theo tích. Decorator cũng test riêng được với một bản `inner` giả.",
      check: {
        q: "Bạn cần thêm retry và ghi log cho `ISmsSender`, hiện có 3 nhà cung cấp cài interface này. Không muốn sửa ba class đó. Pattern nào hợp nhất?",
        options: [
          { t: "Decorator: một class bọc `ISmsSender` bất kỳ", ok: true, why: "Viết phần retry và log một lần, bọc được cả ba nhà cung cấp, và đăng ký ở DI. Class gốc không đổi." },
          { t: "Strategy: thêm một cách gửi có retry cho mỗi hãng", why: "Strategy để chọn giữa các cách làm khác nhau. Làm vậy là chép phần retry ra ba nơi." },
          { t: "Observer: phát event mỗi khi gửi xong một tin nhắn", why: "Observer báo cho người khác biết sự kiện, không can thiệp được vào lời gọi để thử lại." },
          { t: "Singleton: giữ một `SmsSender` dùng chung toàn app", why: "Số lượng object không liên quan tới việc thêm hành vi retry và log." },
        ],
      },
    },

    "r-clean-architecture": {
      answer: [
        "Clean Architecture đặt nghiệp vụ ở giữa và bắt mọi phụ thuộc hướng vào trong. Thường có bốn phần: Domain, Application, Infrastructure, Presentation.",
        "Domain chứa entity và quy tắc, không tham chiếu EF Core hay ASP.NET Core. Application chứa use case và khai báo interface nó cần, ví dụ `IInvoiceSender`. Infrastructure cài các interface đó bằng SMTP, EF Core. API chỉ nhận request và gọi use case. Lúc biên dịch, Infrastructure biết Application, còn chiều ngược lại thì không.",
        "Nó đáng giá khi nghiệp vụ phức tạp và sống lâu: tính phí bảo hiểm có hàng chục quy tắc, test được mà không cần database. CRUD mười bảng thì một trường mới phải sửa năm file, là chi phí thừa. Khi đó tôi dùng vertical slice: gom mọi thứ của một tính năng vào một chỗ.",
      ],
      trap: "Vẽ được bốn vòng tròn nhưng Domain lại có attribute `[Table]`, hoặc `Application` tham chiếu project `Infrastructure`. Chia thư mục đúng tên mà phụ thuộc sai hướng thì không được lợi gì.",
      followUp: "“Application dùng thẳng `DbContext` có được không?” Nhiều team chấp nhận, và đó là một đánh đổi rõ ràng: bớt một tầng trừu tượng, đổi lấy việc Application phụ thuộc vào EF Core. Tôi giữ Domain sạch tuyệt đối, còn ở Application thì tùy quy mô. Đã chọn thì ghi vào ADR và chặn bằng test kiến trúc, để không mỗi người làm một kiểu.",
      check: {
        q: "Use case `ApproveLoan` ở tầng Application cần gửi email. Class `SmtpEmailSender` nằm ở Infrastructure. Sắp xếp thế nào để đúng quy tắc phụ thuộc?",
        options: [
          { t: "`IEmailSender` khai báo ở Application, `SmtpEmailSender` cài đặt nó", ok: true, why: "Infrastructure tham chiếu vào Application, đúng hướng. DI ghép hai bên lại ở chỗ khởi động app." },
          { t: "Application tham chiếu Infrastructure để gọi `SmtpEmailSender`", why: "Phụ thuộc hướng ra ngoài. Đổi nhà cung cấp email là phải sửa use case." },
          { t: "`IEmailSender` khai báo ở Infrastructure, cạnh `SmtpEmailSender`", why: "Application vẫn phải tham chiếu Infrastructure để thấy interface. Có interface mà hướng phụ thuộc vẫn sai." },
          { t: "Chuyển `SmtpEmailSender` vào Domain để tầng nào cũng gọi được", why: "Domain sẽ dính chi tiết SMTP, đúng thứ mà kiến trúc này muốn đẩy ra ngoài cùng." },
        ],
      },
    },

    "r-cqrs": {
      answer: [
        "CQRS là tách mô hình để ghi và mô hình để đọc. Không bắt buộc hai database; tách code trong cùng một database đã là CQRS.",
        "Lý do tách: ghi cần quy tắc nghiệp vụ và nhất quán, đọc cần nhanh và đúng hình dạng màn hình. Bên ghi nạp aggregate `Order` rồi gọi `order.Cancel()`. Bên đọc viết thẳng một truy vấn trả DTO, không đi qua aggregate.",
        "Chỉ tách kho đọc khi có số liệu buộc phải tách, ví dụ màn hình tìm kiếm cần Elasticsearch. Khi đó dữ liệu đọc trễ hơn dữ liệu ghi, và giao diện phải xử lý chuyện vừa lưu xong mà chưa thấy.",
        "CRUD đơn giản thì tôi không dùng: hai mô hình giống hệt nhau là viết mọi thứ hai lần.",
      ],
      trap: "“CQRS là dùng MediatR” hoặc “CQRS thì phải có event sourcing”. Cả hai chỉ là thứ hay đi kèm. Nhầm vậy cho thấy bạn biết thư viện mà chưa biết ý tưởng.",
      followUp: "“Người dùng vừa sửa tên xong, tải lại trang vẫn thấy tên cũ thì xử lý sao?” Có vài cách tùy mức cần thiết. Giao diện hiển thị luôn giá trị vừa gửi. Hoặc trong vài giây sau khi ghi, request của chính người đó đọc từ kho ghi. Hoặc lệnh ghi trả về số phiên bản, và trang đọc chờ tới khi kho đọc đạt phiên bản đó. Trang của người khác thì trễ vài giây thường chấp nhận được, nhưng nên hỏi nghiệp vụ.",
      check: {
        q: "Hệ thống bán hàng một database. Trang danh sách đơn chậm vì phải nạp aggregate đầy đủ rồi mới map sang DTO. Phần ghi chạy tốt. Bước đi hợp lý đầu tiên?",
        options: [
          { t: "Viết truy vấn đọc riêng, `Select` thẳng ra DTO trên cùng database", ok: true, why: "Đây là CQRS ở mức nhẹ nhất. Sửa đúng chỗ chậm mà không thêm hạ tầng và không có độ trễ dữ liệu." },
          { t: "Dựng database đọc riêng, đồng bộ bằng event từ database ghi", why: "Có thể cần về sau, nhưng thêm đồng bộ, độ trễ và vận hành khi chưa thử cách rẻ hơn." },
          { t: "Chuyển toàn bộ hệ thống sang event sourcing để dựng lại read model", why: "Thay đổi nền tảng để chữa một trang chậm. Rủi ro lớn hơn lợi ích rất nhiều." },
          { t: "Cho aggregate thêm nhiều `Include` để nạp hết trong một lần", why: "Càng nạp nhiều hơn mức màn hình cần, trong khi vấn đề chính là nạp thừa." },
        ],
      },
    },

    "r-ddd-aggregate": {
      answer: [
        "Aggregate là một cụm object phải luôn đúng cùng nhau. Aggregate root là cửa vào duy nhất: bên ngoài chỉ gọi method của root, không sửa object con.",
        "Ví dụ `Order` và các `OrderLine`. Quy tắc “tổng tiền không vượt hạn mức” chỉ giữ được nếu mọi thay đổi đi qua `order.AddLine(...)`. Cho sửa thẳng `OrderLine.Quantity` là quy tắc bị bỏ qua.",
        "Một transaction chỉ sửa một aggregate, vì sửa nhiều cái là khóa nhiều thứ, request khác phải chờ và dễ deadlock. Việc liên quan tới aggregate khác, như trừ kho sau khi đặt hàng, đi qua domain event và chấp nhận trễ một chút.",
        "Tôi giữ aggregate nhỏ, tham chiếu aggregate khác bằng Id. `Customer` không chứa danh sách `Orders`, nếu không thì mỗi lần đổi địa chỉ là nạp cả nghìn đơn.",
      ],
      code: cs`public class Order
{
    private readonly List<OrderLine> _lines = [];
    public int CustomerId { get; private set; }              // tham chiếu bằng Id
    public IReadOnlyList<OrderLine> Lines => _lines.AsReadOnly();

    public void AddLine(int productId, int qty, decimal price)
    {
        if (_lines.Sum(l => l.Total) + qty * price > 50_000_000m)
            throw new DomainException("Vượt hạn mức đơn hàng.");
        _lines.Add(new OrderLine(productId, qty, price));
    }
}`,
      trap: "Vẽ aggregate theo quan hệ khóa ngoại, gom `Customer`, `Order`, `Product` thành một cục. Ranh giới phải theo quy tắc cần đúng ngay lập tức, không theo sơ đồ bảng.",
      followUp: "“Nghiệp vụ nói tồn kho phải đúng ngay khi đặt hàng thì sao?” Hỏi kỹ xem “đúng ngay” nghĩa là gì. Thường điều họ cần là không bán quá số lượng, và giữ chỗ trước với thời hạn 10 phút đáp ứng được. Nếu thật sự phải cùng lúc, cập nhật hai aggregate trong một transaction là ngoại lệ chấp nhận được khi cùng database và tranh chấp thấp. Nên ghi lại lý do để người sau không coi đó là mẫu.",
      check: {
        q: "`Warehouse` là aggregate chứa tồn kho của 20.000 sản phẩm, có một cột phiên bản. Giờ cao điểm, hầu hết đơn hàng gặp `DbUpdateConcurrencyException` dù mua sản phẩm khác nhau. Sửa thế nào?",
        options: [
          { t: "Tách mỗi sản phẩm thành một aggregate riêng", ok: true, why: "Quy tắc “không âm” chỉ cần đúng cho từng sản phẩm. Aggregate nhỏ thì hai đơn mua hai món khác nhau không còn tranh nhau một phiên bản." },
          { t: "Tăng số lần retry khi gặp xung đột lên 20 lần", why: "Mọi đơn vẫn tranh một phiên bản duy nhất. Retry nhiều chỉ thêm tải và độ trễ." },
          { t: "Bỏ cột phiên bản để không còn exception", why: "Hết báo lỗi nhưng các đơn ghi đè lên nhau, tồn kho sai âm thầm." },
          { t: "Đưa cả `Order` vào `Warehouse` để cập nhật cùng lúc", why: "Aggregate càng lớn thì tranh chấp càng nặng. Hướng này làm vấn đề tệ hơn." },
        ],
      },
    },

    "r-monolith-microservices": {
      answer: [
        "Mặc định tôi bắt đầu bằng monolith, tốt nhất là modular monolith. Tôi chuyển sang microservices khi có lý do về tổ chức hoặc tải mà monolith không đáp ứng được.",
        "Lý do chính đáng: nhiều team chờ nhau mỗi lần deploy, hoặc một phần cần scale rất khác, như xử lý ảnh so với quản lý đơn. Giá phải trả là lời gọi hàm thành lời gọi mạng, transaction thành saga, thêm tracing, thêm pipeline, thêm người trực.",
        "Modular monolith là một lần deploy, nhưng chia module có ranh giới rõ: mỗi module có schema riêng, gọi nhau qua interface công khai, không join chéo bảng. Team 6 người làm vậy vẫn đi nhanh. Sau này module nào cần thì tách ra, vì ranh giới đã có sẵn.",
      ],
      trap: "“Microservices để hệ thống nhanh hơn.” Thêm lời gọi mạng thì từng request thường chậm đi. Cái được là deploy độc lập và scale từng phần.",
      followUp: "“Dấu hiệu nào cho thấy đã chia microservices sai?” Muốn ra một tính năng phải deploy ba service cùng lúc. Các service đọc chung một database. Một service chết kéo theo tất cả. Đó là distributed monolith: chịu đủ chi phí của phân tán mà không được deploy độc lập. Cách sửa thường là gộp lại những service luôn thay đổi cùng nhau.",
      check: {
        q: "Startup 5 lập trình viên, sản phẩm chưa có khách trả tiền, yêu cầu đổi mỗi tuần. CTO muốn chia 12 microservices “để sau này dễ scale”. Bạn đề xuất gì?",
        options: [
          { t: "Modular monolith, module có ranh giới và dữ liệu riêng", ok: true, why: "Ranh giới nghiệp vụ còn thay đổi hằng tuần. Dời ranh giới trong một codebase rẻ hơn nhiều so với giữa 12 service. Khi có tải thật thì tách module cần tách." },
          { t: "12 service như CTO muốn, dùng chung một database cho dễ", why: "Dùng chung database khiến các service dính nhau qua schema. Chịu đủ chi phí phân tán mà mất phần độc lập." },
          { t: "Monolith một project, chưa cần chia module cho nhanh", why: "Nhanh lúc đầu, nhưng vài tháng sau mọi thứ gọi lẫn nhau và rất khó tách. Chia module từ đầu gần như không tốn thêm." },
          { t: "3 microservices thay vì 12, mỗi người giữ khoảng một cái", why: "Vẫn trả giá mạng và vận hành khi chưa có vấn đề nào cần tới, và mỗi service chỉ còn một người hiểu." },
        ],
      },
    },

    "r-cap": {
      answer: [
        "CAP nói rằng khi mạng giữa các node bị đứt, hệ thống phải chọn: từ chối phục vụ để giữ nhất quán, hoặc vẫn phục vụ và chấp nhận dữ liệu có thể lệch. Mạng sớm muộn cũng đứt, nên thực chất câu hỏi là chọn C hay A trong lúc đó.",
        "Giỏ hàng: tôi ưu tiên sẵn sàng. Khách thêm món mà báo lỗi là mất đơn, còn hai bản giỏ lệch nhau thì gộp lại được. Số dư tài khoản: tôi ưu tiên nhất quán. Thà báo “thử lại sau” còn hơn cho rút hai lần cùng một số tiền.",
        "PACELC bổ sung phần lúc bình thường: không đứt mạng thì vẫn phải đánh đổi giữa độ trễ và nhất quán. Đọc từ replica gần thì nhanh nhưng có thể cũ.",
      ],
      trap: "“Chọn hai trong ba, hệ thống của em chọn CA.” Trên nhiều node thì không có lựa chọn CA, vì mạng sẽ đứt vào lúc nào đó. Cũng đừng gọi cả hệ thống là CP hay AP: mỗi thao tác có thể chọn khác nhau.",
      followUp: "“Chữ C trong CAP có giống chữ C trong ACID không?” Không. C của CAP là linearizability: mọi node cho cùng một câu trả lời mới nhất. C của ACID là transaction không phá vỡ ràng buộc dữ liệu, như khóa ngoại hay số dư không âm. Hai khái niệm chỉ trùng tên.",
      check: {
        q: "Hai trung tâm dữ liệu mất liên lạc với nhau trong 10 phút. Chức năng nào nên từ chối yêu cầu ở phía bị tách ra, thay vì cứ nhận rồi đồng bộ sau?",
        options: [
          { t: "Rút tiền từ ví", ok: true, why: "Hai nơi cùng cho rút dựa trên số dư cũ thì tổng tiền rút có thể vượt số dư. Hậu quả khó sửa, nên thà báo lỗi tạm thời." },
          { t: "Thêm hàng vào giỏ", why: "Khi mạng nối lại thì gộp hai giỏ được. Báo lỗi ở đây chỉ làm mất khách." },
          { t: "Đếm lượt xem bài viết", why: "Mỗi bên đếm riêng rồi cộng lại sau. Lệch vài phút không ảnh hưởng ai." },
          { t: "Lưu bản nháp bình luận", why: "Bản nháp chỉ một người sửa, xung đột hiếm và giữ cả hai bản cũng được." },
        ],
      },
    },

    "r-broker": {
      answer: [
        "RabbitMQ là hàng đợi: giao việc cho một người xử lý, xong thì xóa. Kafka là cuốn nhật ký: ghi nối tiếp, giữ lại theo thời hạn, ai cũng đọc được theo tốc độ của mình.",
        "RabbitMQ mạnh ở định tuyến qua exchange, xác nhận từng message, dead-letter queue. Kafka mạnh ở thông lượng, đọc lại từ đầu, và giữ thứ tự trong từng partition.",
        "Gửi email, sinh PDF, xử lý từng việc: tôi chọn RabbitMQ. Dòng sự kiện đơn hàng mà kho, báo cáo và chống gian lận cùng đọc, thêm một bên mới vẫn đọc lại được từ đầu tháng: tôi chọn Kafka.",
        "Cả hai trong thực tế đều có thể giao một message nhiều lần, nên consumer phải idempotent, ví dụ lưu lại id của message đã xử lý.",
      ],
      trap: "“Chọn Kafka vì nhanh hơn.” Hệ thống 50 message mỗi giây thì cả hai đều dư sức. Kafka còn đòi lên kế hoạch partition và vận hành nhiều hơn; chọn vì tốc độ mà không nêu tải là mất điểm.",
      followUp: "“Kafka có exactly-once, sao consumer vẫn cần idempotent?” Exactly-once của Kafka áp dụng cho chuỗi đọc từ Kafka, xử lý, rồi ghi lại vào Kafka. Khi consumer ghi vào SQL Server hay gọi API thanh toán, việc đó nằm ngoài transaction của Kafka. Consumer ghi xong nhưng chết trước khi commit offset thì message sẽ được đọc lại.",
      check: {
        q: "Các sự kiện `Created`, `Paid`, `Shipped` của cùng một đơn phải được xử lý đúng thứ tự. Topic Kafka có 12 partition và 12 consumer trong một group. Làm gì?",
        options: [
          { t: "Dùng mã đơn hàng làm message key", ok: true, why: "Cùng key thì vào cùng partition, và mỗi partition chỉ một consumer trong group đọc. Thứ tự của từng đơn được giữ mà vẫn chạy song song giữa các đơn." },
          { t: "Giảm topic xuống còn 1 partition", why: "Giữ được thứ tự toàn bộ, nhưng chỉ còn một consumer làm việc. Bài toán chỉ cần thứ tự trong từng đơn." },
          { t: "Để message không có key cho đều tải", why: "Ba sự kiện của một đơn rơi vào các partition khác nhau, `Shipped` có thể được xử lý trước `Paid`." },
          { t: "Tăng số consumer lên 24 để xử lý kịp", why: "Trong một group, mỗi partition chỉ một consumer đọc, nên 12 consumer thừa ngồi không. Thứ tự vẫn chưa được giải quyết." },
        ],
      },
    },

    "r-aot": {
      answer: [
        "Native AOT biên dịch ứng dụng thẳng thành mã máy lúc publish. Lúc chạy không có JIT, và máy đích không cần cài .NET.",
        "Được: khởi động nhanh, ít RAM, một file nhỏ gọn. Hợp với serverless, công cụ dòng lệnh, container scale lên xuống liên tục. Mất: không nạp được assembly lúc chạy, không sinh code bằng `Reflection.Emit`, và phần không ai tham chiếu tĩnh bị cắt bỏ nên reflection có thể không tìm thấy kiểu.",
        "Vì vậy phải dùng source generator: `JsonSerializerContext` cho JSON, `[LoggerMessage]` cho log. Minimal API chạy được một phần lớn, MVC controller thì chưa hỗ trợ. API chạy liên tục cả ngày thì tôi thường không cần AOT: khởi động vài giây không ai thấy, còn JIT có dữ liệu lúc chạy để tối ưu code nóng.",
      ],
      code: cs`[JsonSerializable(typeof(OrderDto))]
internal partial class AppJson : JsonSerializerContext { }

builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.TypeInfoResolverChain.Insert(0, AppJson.Default));`,
      trap: "“AOT làm app chạy nhanh hơn.” Nhanh hơn lúc khởi động. Thông lượng khi chạy lâu có thể ngang hoặc thấp hơn JIT, vì mất phần tối ưu dựa trên dữ liệu thực tế.",
      followUp: "“Làm sao biết code của mình có chạy được AOT không?” Đặt `<PublishAot>true</PublishAot>`, build và đọc cảnh báo dạng `IL2xxx` (trimming) và `IL3xxx` (AOT). Không được tắt cảnh báo cho xong, vì mỗi cảnh báo là một chỗ có thể hỏng lúc chạy. Sau đó phải test trên chính bản đã publish: `dotnet run` vẫn dùng JIT nên không lộ lỗi.",
      check: {
        q: "Một công cụ dòng lệnh nội bộ chạy tốt với `dotnet run`. Publish Native AOT xong thì tính năng plugin, vốn dùng `Assembly.LoadFrom` để nạp DLL, bị hỏng. Hướng nào đúng?",
        options: [
          { t: "Bỏ AOT, hoặc đổi plugin sang dạng chạy tiến trình riêng", ok: true, why: "Native AOT không có JIT nên không nạp và chạy được IL lúc chạy. Đây là giới hạn thiết kế, không phải thiếu cấu hình." },
          { t: "Thêm source generator cho JSON để plugin nạp được", why: "Source generator thay reflection ở những chỗ biết trước lúc build. Plugin là code chưa tồn tại lúc build." },
          { t: "Chép kèm .NET runtime cạnh file chạy để nó nạp DLL", why: "File AOT không dùng runtime cài ngoài. Có đặt cạnh cũng không được gọi tới." },
          { t: "Tắt trimming để giữ lại code của các plugin", why: "Trimming chỉ quyết định phần nào của app được giữ. Nó không cho app khả năng chạy IL mới." },
        ],
      },
    },

    "r-span": {
      answer: [
        "`Span<T>` là một cửa sổ nhìn vào vùng nhớ liên tục có sẵn: mảng, `stackalloc`, hoặc chuỗi qua `ReadOnlySpan<char>`. Cắt span chỉ đổi vị trí và độ dài, không chép dữ liệu.",
        "Đổi lại, nó là `ref struct` nên chỉ sống trên stack: không làm field của class, không boxing, không cho lambda giữ lại. Từ C# 13, khai báo `Span` trong method async được, nhưng không được dùng nó qua `await`, vì lúc đó biến phải được cất lên heap. Cần giữ qua `await` thì dùng `Memory<T>`.",
        "Tôi dùng khi phân tích chuỗi ở đường nóng: tách một file log vài GB bằng `AsSpan` và `IndexOf` thay cho `Split`, tránh tạo hàng triệu chuỗi con. Code nghiệp vụ thường thì `Substring` là đủ.",
      ],
      code: cs`ReadOnlySpan<char> line = "2026-12-26;OK;153";
var ms = int.Parse(line[(line.LastIndexOf(';') + 1)..]);  // không tạo chuỗi con`,
      trap: "“Không dùng `Span` trong async method được.” Câu này đúng tới C# 12. Từ C# 13 thì được, miễn là không vắt qua `await`. Trả lời theo bản cũ là lộ kiến thức chưa cập nhật.",
      followUp: "“Sửa qua span có ảnh hưởng mảng gốc không?” Có, vì span trỏ vào chính vùng nhớ đó. `arr.AsSpan(1, 2)[0] = 99` đổi `arr[1]` thành 99. Ngược lại, `arr[1..3]` trên mảng tạo ra mảng mới. Hai cách viết gần giống nhau mà một bên dùng chung dữ liệu, một bên chép.",
      check: {
        q: "Với C# 14, method nào không biên dịch được?",
        options: [
          { t: "Tạo `Span`, `await` một việc, rồi đọc tiếp chính `Span` đó", ok: true, why: "Lỗi CS4007: span không thể được giữ qua `await`, vì state machine phải cất biến lên heap." },
          { t: "Tạo `Span` trong khối `{ }`, dùng xong trong khối rồi mới `await`", why: "Từ C# 13 thì hợp lệ, vì span không còn sống lúc `await`." },
          { t: "Nhận `Memory<byte>`, `await`, rồi gọi `.Span` để đọc", why: "`Memory<T>` cất được trên heap. Lấy `.Span` sau `await` là cách làm chuẩn." },
          { t: "Method đồng bộ nhận `ReadOnlySpan<char>` và trả về `int`", why: "Đây là cách dùng thường gặp nhất của span, không có `await` nào xen vào." },
        ],
      },
    },

    "r-containers": {
      answer: [
        "Container dùng chung kernel với máy chủ, chỉ cô lập tiến trình và hệ thống file. Máy ảo mang theo cả hệ điều hành riêng. Vì vậy container nhẹ vài chục đến vài trăm MB và lên trong vài giây, còn máy ảo cô lập mạnh hơn nhưng nặng hơn.",
        "Trong Kubernetes, Pod là đơn vị chạy nhỏ nhất, chứa một hoặc vài container dùng chung mạng. Pod có thể chết và được thay bất cứ lúc nào, IP cũng đổi theo.",
        "Deployment giữ đúng số bản sao và thay dần pod cũ bằng pod mới khi lên phiên bản. Service cho một địa chỉ cố định và chia traffic tới các pod sẵn sàng.",
        "Ví dụ: API chạy Deployment 3 bản sao, web gọi tới `http://orders-api` là tên Service, không cần biết pod nào đang sống.",
      ],
      trap: "“Container là máy ảo thu nhỏ.” Nói vậy là bỏ qua kernel dùng chung, thứ quyết định cả ưu điểm về tốc độ lẫn giới hạn về cô lập.",
      followUp: "“Ghi file upload vào ổ đĩa của container có sao không?” Mất khi pod bị thay, vì hệ thống file của container là tạm. Ba bản sao còn khiến file chỉ có ở một pod, hai pod kia trả 404. Lưu vào object storage như S3 hoặc Azure Blob, hoặc gắn volume nếu buộc phải là file. Session và khóa Data Protection cũng gặp đúng vấn đề này.",
      check: {
        q: "API gọi service kia bằng IP của pod, ghi trong cấu hình. Sau lần deploy mới, mọi lời gọi đều lỗi kết nối. Sửa thế nào cho đúng?",
        options: [
          { t: "Tạo Service cho đích và gọi bằng tên của Service", ok: true, why: "Pod mới có IP mới. Service giữ tên và địa chỉ ổn định, tự cập nhật danh sách pod sẵn sàng phía sau." },
          { t: "Cập nhật lại IP mới trong cấu hình rồi deploy lại API", why: "Lần deploy kế tiếp, hoặc khi pod bị dời sang node khác, lỗi sẽ quay lại." },
          { t: "Giảm Deployment xuống 1 bản sao để IP không đổi", why: "Dù chỉ một pod, thay pod là đổi IP. Lại còn mất khả năng chịu lỗi." },
          { t: "Gộp cả hai ứng dụng vào chung một Pod để gọi `localhost`", why: "Gọi được, nhưng hai ứng dụng phải deploy và scale cùng nhau. Pod chỉ nên chứa container thật sự gắn liền." },
        ],
      },
    },

    "r-git-flow": {
      answer: [
        "Cả hai đều đưa thay đổi của hai nhánh về một chỗ. Merge tạo một commit nối hai nhánh, giữ nguyên lịch sử. Rebase lấy commit của bạn đặt lại lên đầu nhánh kia, tạo commit mới có mã mới, nên lịch sử thẳng hàng.",
        "Không rebase nhánh đã push mà người khác đang làm trên đó. Commit cũ của họ không còn khớp, lần pull sau sẽ ra commit trùng và xung đột khó hiểu.",
        "Cách tôi làm: nhánh tính năng của riêng mình thì `git rebase origin/main` trước khi mở pull request, để reviewer chỉ thấy thay đổi của mình. Đưa vào `main` bằng merge hoặc squash merge, tùy quy ước của team. Push lại sau khi rebase thì dùng `--force-with-lease`, không dùng `--force`.",
      ],
      code: `git fetch origin main
git rebase origin/main          # đặt commit của mình lên đầu main
git push --force-with-lease     # từ chối nếu nhánh trên server có commit bạn chưa thấy`,
      trap: "“Rebase tốt hơn vì lịch sử đẹp.” Đẹp nhưng là lịch sử viết lại. Không nói điều kiện “chỉ trên nhánh của riêng mình” là thiếu ý quan trọng nhất.",
      followUp: "“Lỡ rebase hỏng, mất commit thì cứu thế nào?” Commit cũ chưa bị xóa ngay. `git reflog` liệt kê các vị trí HEAD từng đứng; tìm dòng trước khi rebase rồi `git reset --hard <mã commit>`. Đang rebase giữa chừng thì `git rebase --abort` là đủ. Nếu đã push đè, bản sao trên máy đồng đội cũng cứu được.",
      check: {
        q: "Bạn và một đồng đội cùng làm trên nhánh `feature/pay`, cả hai đã push. `main` vừa có thay đổi mà bạn cần. Bạn làm gì?",
        options: [
          { t: "Merge `main` vào `feature/pay` rồi push bình thường", ok: true, why: "Merge chỉ thêm commit, không viết lại commit có sẵn, nên đồng đội pull về là chạy tiếp." },
          { t: "Rebase `feature/pay` lên `main` rồi push `--force`", why: "Mọi commit chung đổi mã, và `--force` có thể xóa luôn commit đồng đội vừa push." },
          { t: "Rebase `main` lên `feature/pay` rồi push `main`", why: "Viết lại lịch sử của nhánh cả công ty đang dùng. Đây là trường hợp tệ nhất." },
          { t: "Chép tay các file cần thiết từ `main` sang rồi commit", why: "Git không biết đó là cùng một thay đổi, nên lúc merge sau này dễ xung đột và mất dấu nguồn gốc." },
        ],
      },
    },

    "r-test-pyramid": {
      answer: [
        "Unit test kiểm một phần logic tách khỏi database và mạng, chạy trong vài mili giây. Integration test chạy nhiều phần thật cùng nhau: routing, DI, EF Core, database.",
        "Hai loại bắt hai kiểu lỗi. Unit test hợp với quy tắc có nhiều nhánh, như tính giảm giá. Integration test bắt lỗi mà mock che mất: LINQ không dịch được, quên đăng ký DI, thiếu `[Authorize]`.",
        "Với Web API, tôi dùng `WebApplicationFactory` dựng app trong bộ nhớ, thay chuỗi kết nối bằng database chạy qua Testcontainers, rồi gọi bằng `HttpClient` như client thật.",
        "Tôi test hành vi: gửi đơn hết hàng thì nhận 409 và kho không đổi. Không test chi tiết như “method X được gọi đúng một lần”, vì refactor là gãy.",
      ],
      code: cs`public class OrderApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Chua_dang_nhap_thi_401()
    {
        var res = await factory.CreateClient().GetAsync("/orders/1");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }
}`,
      trap: "“Dùng EF InMemory cho integration test.” Nó không kiểm ràng buộc như unique hay khóa ngoại, không chạy SQL thật. Test xanh mà production lỗi.",
      followUp: "“Integration test chạy chậm và hay phá dữ liệu của nhau thì sao?” Dựng một container cho cả đợt chạy thay vì cho từng test. Giữa các test thì xóa sạch dữ liệu bằng Respawn, hoặc cho mỗi test một tenant hay một mã riêng để không đụng nhau. Test nào phụ thuộc thứ tự chạy là lỗi cần sửa, không phải lý do tắt chạy song song.",
      check: {
        q: "Repository có đoạn LINQ gọi một hàm C# tự viết trong `Where`. Unit test mock repository đều xanh, lên staging thì ném `InvalidOperationException` vì không dịch được. Loại test nào bắt được lỗi này sớm nhất?",
        options: [
          { t: "Integration test chạy truy vấn đó trên database thật", ok: true, why: "Lỗi xảy ra lúc EF dịch LINQ sang SQL. Phải để EF thật chạy với provider thật thì mới lộ ra." },
          { t: "Thêm unit test cho service với mock trả nhiều dữ liệu hơn", why: "Mock thay luôn repository, nên đoạn LINQ sai không hề được chạy." },
          { t: "Unit test chạy đoạn LINQ đó trên một `List<T>`", why: "Trên `List`, hàm C# chạy bình thường trong RAM. Test xanh và cho cảm giác an toàn giả." },
          { t: "Test giao diện end-to-end trên trình duyệt trước khi release", why: "Bắt được, nhưng muộn, chậm và khó biết lỗi từ đâu. Bài toán hỏi cách sớm nhất." },
        ],
      },
    },

    "r-sli-slo": {
      answer: [
        "SLI là số đo được, SLO là mục tiêu nội bộ cho số đó, SLA là lời hứa với khách có kèm hậu quả.",
        "Ví dụ: SLI là tỷ lệ request thành công. SLO là 99,9% trong 30 ngày. SLA hứa với khách 99,5%, vi phạm thì hoàn tiền. SLO phải chặt hơn SLA, để đội biết mình đang xuống dốc trước khi phải đền.",
        "Error budget là phần được phép lỗi: 99,9% trong 30 ngày tương ứng khoảng 43 phút ngừng hoàn toàn. Còn budget thì cứ ra tính năng. Tiêu hết thì dừng thay đổi rủi ro và lo ổn định. Nhờ vậy, tranh luận “ra tính năng hay sửa nợ kỹ thuật” có một con số chung thay vì ai nói to hơn.",
      ],
      trap: "Đặt SLO 100%. Không ai đạt được, error budget bằng 0 nên không được deploy gì. Mỗi số 9 thêm vào còn làm chi phí tăng mạnh, mà người dùng qua mạng di động không nhận ra.",
      followUp: "“Cảnh báo theo SLO thế nào để không bị làm phiền liên tục?” Cảnh báo theo tốc độ tiêu budget thay vì theo từng lỗi. Tiêu nhanh gấp 14 lần mức bình thường trong một giờ thì gọi người dậy, vì cứ đà đó khoảng hai ngày là hết budget của 30 ngày. Tiêu nhanh gấp 1 đến 3 lần trong vài ngày thì chỉ cần mở ticket.",
      check: {
        q: "SLO là 99,9% request thành công trong 30 ngày, hệ thống nhận 20 triệu request. Mười ngày đầu đã có 18.000 request lỗi. Quyết định nào hợp lý?",
        options: [
          { t: "Hoãn thay đổi rủi ro, ưu tiên tìm nguồn gây lỗi", ok: true, why: "Budget là 0,1% của 20 triệu, tức 20.000 lỗi. Đã tiêu 90% khi mới qua một phần ba thời gian." },
          { t: "Tiếp tục như kế hoạch, vì vẫn chưa vượt budget", why: "Còn 2.000 lỗi cho 20 ngày, trong khi đang tiêu 1.800 lỗi mỗi ngày. Hơn một ngày nữa là hết." },
          { t: "Hạ SLO xuống 99,5% để có thêm budget", why: "Đổi mục tiêu giữa chừng để khỏi vi phạm thì SLO mất ý nghĩa. Chỉ xem lại SLO khi nó không phản ánh cảm nhận của người dùng." },
          { t: "Báo khách hàng rằng đã vi phạm SLA", why: "SLO là mục tiêu nội bộ và còn chưa vượt. SLA là cam kết riêng, thường lỏng hơn." },
        ],
      },
    },

    "r-dora": {
      answer: [
        "Tôi bắt đầu từ bộ chỉ số DORA, hiện có năm: thời gian từ commit tới production, tần suất deploy, thời gian khôi phục khi deploy lỗi, tỷ lệ deploy lỗi, và tỷ lệ deploy phải làm lại.",
        "Chúng cân nhau: nhanh mà hay hỏng thì lộ ngay, ổn định mà ba tháng mới ra một bản cũng lộ. Tôi nhìn xu hướng của chính đội đó theo quý, không xếp hạng giữa các đội.",
        "Số dòng code và số ticket thì dễ lách. Đo dòng code là được code dài. Đo ticket là được ticket bị xé nhỏ, và không ai muốn nhận việc khó.",
        "Số liệu chỉ cho biết chỗ cần hỏi. Tôi kết hợp với retro, 1:1, khảo sát ngắn để biết vì sao, và không bao giờ dùng để chấm điểm cá nhân.",
      ],
      trap: "Đề xuất dùng story point hoàn thành để so sánh các đội. Point là đơn vị riêng của từng đội; đem ra so thì tháng sau point tự tăng mà sản phẩm không khác gì.",
      followUp: "“Sếp vẫn muốn bảng xếp hạng từng lập trình viên thì bạn nói gì?” Hỏi sếp cần quyết định gì từ bảng đó. Nếu là đánh giá cuối năm thì đưa bằng chứng phù hợp hơn: kết quả việc được giao, phản hồi của đồng đội, mức độ tự chủ. Nêu hậu quả cụ thể: người giỏi nhất thường dành thời gian review và gỡ rối cho người khác, nên sẽ đứng cuối bảng, và chỉ một quý là không ai giúp ai nữa.",
      check: {
        q: "Sau một quý, tần suất deploy tăng từ 2 lên 10 lần mỗi tuần, tỷ lệ deploy lỗi tăng từ 5% lên 30%, thời gian khôi phục vẫn khoảng 3 giờ. Bạn kết luận gì?",
        options: [
          { t: "Nhanh hơn nhưng hỏng nhiều hơn, cần xem lại test", ok: true, why: "Số lần deploy lỗi từ 0,1 lên 3 lần mỗi tuần, tức khoảng 9 giờ sự cố. Năm chỉ số phải đọc cùng nhau." },
          { t: "Đội tiến bộ rõ rệt, vì tần suất deploy tăng gấp năm lần", why: "Chỉ nhìn một chỉ số tốc độ. Người dùng đang chịu sự cố gấp khoảng 30 lần." },
          { t: "Đội đi xuống, nên quay lại nhịp 2 lần mỗi tuần như cũ", why: "Deploy nhỏ và thường xuyên là hướng tốt. Phần cần sửa là lưới an toàn, không phải nhịp." },
          { t: "Chưa kết luận được, cần thêm số dòng code và số ticket", why: "Hai số đó không giải thích được gì về lỗi khi deploy, lại dễ bị lách." },
        ],
      },
    },

    "r-adr": {
      answer: [
        "Đội tôi dùng ADR, mỗi quyết định lớn một file Markdown ngắn, nằm trong cùng repo với code. Đội bạn dùng công cụ khác thì kể đúng công cụ đó, miễn là trả lời được câu “vì sao”.",
        "Một ADR gồm: bối cảnh lúc đó, quyết định, các phương án đã cân nhắc và lý do loại, hệ quả phải chịu. Phần hệ quả hay bị bỏ qua mà lại có ích nhất cho người đến sau.",
        "Đã chốt thì không sửa nội dung. Đổi ý thì viết ADR mới, ghi “thay thế ADR-007”, để người mới thấy được cả quá trình.",
        "Thay đổi lớn thì viết bản nháp trước, đưa ra review như một RFC, thống nhất xong mới làm. Tiêu chí để viết: quyết định tốn kém nếu phải đảo ngược, hoặc sẽ có người hỏi “sao lại làm thế này”.",
      ],
      code: `# ADR-012: Dùng PostgreSQL cho dịch vụ đơn hàng
Trạng thái: Đã chấp nhận, 2026-03-10
Bối cảnh: cần transaction, truy vấn theo thuộc tính động; đội đã vận hành PostgreSQL.
Phương án: SQL Server (chi phí giấy phép), MongoDB (đội chưa có kinh nghiệm vận hành).
Quyết định: PostgreSQL, thuộc tính động lưu bằng jsonb.
Hệ quả: phải viết lại hai báo cáo đang dùng T-SQL.`,
      trap: "“Bên em ghi trên wiki.” Rồi không nói ai cập nhật và tìm thế nào. Tài liệu xa code thì lỗi thời sau vài tháng, và interviewer sẽ hỏi đúng chỗ đó.",
      followUp: "“Làm sao để đội thật sự viết ADR chứ không chỉ hai tuần đầu?” Giữ mẫu dưới một trang. Gắn vào việc có sẵn: pull request đổi kiến trúc phải kèm link ADR, reviewer hỏi nếu thiếu. Dùng ADR khi onboard người mới, để cả đội thấy nó có ích. Và đừng bắt viết cho chuyện nhỏ, vì đó là cách nhanh nhất để mọi người chán.",
      check: {
        q: "ADR-004 chọn RabbitMQ. Một năm sau đội chuyển sang Kafka vì cần đọc lại sự kiện. Xử lý ADR-004 thế nào?",
        options: [
          { t: "Viết ADR mới nêu lý do, đánh dấu ADR-004 là đã bị thay thế", ok: true, why: "Người mới thấy được cả lý do ban đầu lẫn điều gì đã thay đổi, nên không lặp lại tranh luận cũ." },
          { t: "Sửa nội dung ADR-004 từ RabbitMQ thành Kafka cho đúng hiện tại", why: "Mất lý do ban đầu. Ai đọc commit cũ sẽ không hiểu vì sao từng có RabbitMQ." },
          { t: "Xóa ADR-004 vì quyết định đó không còn hiệu lực", why: "Lịch sử quyết định chính là giá trị của ADR. Xóa đi thì chỉ còn kết quả, không còn lý do." },
          { t: "Giữ nguyên ADR-004, ghi chuyện đổi sang Kafka trong chat của đội", why: "Vài tháng sau không ai tìm lại được. Người đọc repo vẫn tưởng hệ thống dùng RabbitMQ." },
        ],
      },
    },

    "r-estimation": {
      answer: [
        "Tôi không trả lời một con số ngay tại chỗ. Tôi hẹn lúc có câu trả lời, ví dụ chiều mai, rồi đưa một khoảng kèm giả định.",
        "Cách làm: chia tính năng thành việc nhỏ cỡ một hai ngày, tính cả test, review, migration và deploy, những phần hay bị quên. Phần nào không chia nhỏ được nghĩa là chưa hiểu, tôi làm thử một hai ngày rồi mới ước lượng.",
        "Câu trả lời mẫu: “Từ 8 tới 12 ngày làm việc, nếu đối tác có sandbox trong tuần này. Rủi ro lớn nhất là phần đối soát. Thứ Năm em làm thử xong sẽ báo lại con số chắc hơn.”",
        "Giả định vỡ thì báo ngay, đừng đợi tới hạn. Tôi cũng so với các việc tương tự lần trước để biết mình hay thiếu bao nhiêu.",
      ],
      trap: "“Khoảng một tuần ạ” để làm vừa lòng PO. Con số nói vội thành cam kết trong kế hoạch của người khác, và bạn là người giải thích khi trễ.",
      followUp: "“PO nói 12 ngày quá lâu, phải xong trong 6 ngày thì sao?” Không cắt con số, mà cắt phạm vi. Đưa ra lựa chọn: 6 ngày có luồng chính, chưa có xuất Excel và phân quyền chi tiết; hoặc 12 ngày đủ hết. PO chọn vì họ biết phần nào có giá trị. Bỏ test để kịp hạn không phải lựa chọn nên đưa ra, vì thời gian đó sẽ quay lại dưới dạng sửa lỗi.",
      check: {
        q: "Tính năng cần tích hợp API của một ngân hàng mà đội chưa từng làm, tài liệu sơ sài. PO cần con số để lên kế hoạch quý. Câu trả lời nào tốt nhất?",
        options: [
          { t: "“Cho em 2 ngày thử gọi API, rồi em đưa khoảng ước lượng kèm rủi ro”", ok: true, why: "Phần bất định lớn nhất là API lạ. Bỏ hai ngày để biến điều chưa biết thành điều đã biết, rồi mới cam kết." },
          { t: "“Khoảng 3 tuần”, sau khi đã nhân đôi con số trong đầu cho an toàn", why: "PO không biết trong đó có bao nhiêu là phần đệm và rủi ro nằm đâu. Nếu API tệ hơn dự kiến thì vẫn trễ mà không ai được báo trước." },
          { t: "“Không ước lượng được, vì ngân hàng chưa có tài liệu rõ ràng”", why: "Đúng một phần nhưng đẩy hết vấn đề sang PO. Họ vẫn cần một bước tiếp theo cụ thể." },
          { t: "“Để em bắt đầu làm luôn, tuần sau sẽ rõ tiến độ hơn”", why: "Làm mà không có điểm dừng để quyết định. Tới tuần sau PO vẫn chưa có thông tin để lên kế hoạch." },
        ],
      },
    },

    "r-tech-selection": {
      answer: [
        "Câu đầu tiên tôi hỏi là: đang có vấn đề gì mà SQL Server không giải quyết được, số liệu đâu? Nếu câu trả lời là “đang hot” thì chưa có gì để đánh giá.",
        "Nếu có vấn đề thật, ví dụ tìm kiếm toàn văn mất 4 giây, tôi thử cách rẻ trước: index, viết lại truy vấn, cache. Chưa đủ mới xét công nghệ mới, và xét cả chi phí: học, vận hành, sao lưu, tuyển người, hỗ trợ khi có sự cố lúc 2 giờ sáng, khả năng rời đi sau này.",
        "Sau đó làm thử nhỏ trong hai tuần, tiêu chí viết trước: p95 dưới 300 ms trên dữ liệu thật, khôi phục được từ bản sao lưu. Kết quả ghi vào ADR kèm cách quay lui. Tôi cũng cảm ơn người đề xuất, và giao họ dẫn phần thử.",
      ],
      trap: "Gạt đi ngay với “công nghệ mới rủi ro lắm”. Interviewer đang xem bạn có quy trình đánh giá không. Từ chối theo cảm tính cũng yếu như đồng ý theo trào lưu.",
      followUp: "“Thử nghiệm đạt tiêu chí, bạn chuyển hẳn luôn không?” Chưa. Bắt đầu bằng một phần ít rủi ro, chạy song song và so kết quả, ví dụ cho tìm kiếm sản phẩm đọc từ database mới còn dữ liệu gốc vẫn ở SQL Server. Chạy đủ lâu để gặp một lần nâng cấp và một lần khôi phục sao lưu. Đặt điều kiện dừng rõ ràng, và chỉ mở rộng khi ít nhất hai người trong đội vận hành được nó.",
      check: {
        q: "Thành viên đưa benchmark trên blog của hãng: database X ghi nhanh gấp 10 lần SQL Server. Hệ thống của bạn đang chậm ở trang báo cáo. Bước tiếp theo nào hợp lý nhất?",
        options: [
          { t: "Xem execution plan của báo cáo để biết đang chậm ở đâu", ok: true, why: "Vấn đề là đọc, benchmark nói về ghi, lại do chính hãng đo. Chưa biết nguyên nhân thì chưa biết cần công nghệ gì." },
          { t: "Tự chạy lại benchmark ghi đó trên máy chủ của mình", why: "Xác nhận được con số thì vẫn là con số cho bài toán khác. Trang báo cáo không chậm vì ghi." },
          { t: "Làm thử hai tuần với X, cho báo cáo chạy trên đó", why: "Tốn hai tuần khi chưa thử việc mất một giờ. Có thể chỉ thiếu một index." },
          { t: "Từ chối, vì đội chưa có kinh nghiệm vận hành X", why: "Lý do hợp lệ để cân nhắc, nhưng dừng ở đó thì trang báo cáo vẫn chậm." },
        ],
      },
    },
  },
};
