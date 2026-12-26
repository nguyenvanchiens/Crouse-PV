// Hiệu năng & bộ nhớ, chặng Senior. Số đo trong các bài "steps" là dữ liệu dựng.
const cs = String.raw;

export default {
  level: "senior",
  topic: "performance",
  goal: "Nhận một service .NET chậm hoặc ngốn bộ nhớ, đo để biết tiền đang tốn ở đâu, bỏ cấp phát ở đúng đường nóng, giảm số byte gửi đi, và chỉnh GC cho container bằng số liệu.",
  before: [
    "Đọc được stack, heap, boxing và vòng đời object (module Fresher C# & CLR).",
    "Biết dùng `dotnet-counters`, `dotnet-trace` và phân biệt gen0, gen1, gen2, LOH (module Middle Hiệu năng).",
    "Viết được minimal API và hiểu header HTTP cơ bản (module Junior ASP.NET Core).",
  ],
  primer: {
    title: "Nền cần có: chi phí của một lần cấp phát",
    sections: [
      {
        h: "Cấp phát thì rẻ, dọn thì không",
        p: [
          "Tạo một object nhỏ chỉ là dịch con trỏ, tốn vài chục nano giây. Chi phí đến sau: cấp phát càng nhanh thì gen0 càng nhanh đầy, GC chạy càng dày, và object nào còn sống lúc đó bị đẩy lên thế hệ cao hơn.",
          "Vì vậy con số cần nhìn là **byte cấp phát mỗi giây**, bằng byte mỗi thao tác nhân số thao tác mỗi giây. 200 byte cho một request là vô hình ở 50 request/giây và là 200 MB/giây ở một triệu lần gọi.",
        ],
      },
      {
        h: "Bốn công cụ, bốn câu hỏi",
        table: {
          head: ["Câu hỏi", "Công cụ"],
          rows: [
            ["Service có đang khổ vì GC không?", "`dotnet-counters`, hoặc metric `dotnet.gc.pause.time`, `dotnet.gc.heap.total_allocated` (từ .NET 9)"],
            ["Dòng code nào cấp phát nhiều nhất?", "`dotnet-trace` với profile `gc-verbose`, hoặc profiler trong IDE"],
            ["Bản mới có hơn bản cũ không?", "BenchmarkDotNet với `[MemoryDiagnoser]`, chạy Release"],
            ["Bản sau có làm cấp phát tăng lại không?", "Một test đặt ngân sách byte, như các bài lab trong module này"],
          ],
        },
      },
      {
        h: "Span trong ba câu",
        p: [
          "`ReadOnlySpan<char>` là một cửa sổ nhìn vào vùng nhớ có sẵn: chuỗi, mảng hoặc stack. Cắt span chỉ đổi vị trí và độ dài của cửa sổ, không chép ký tự nào.",
          "Đổi lại, span không được sống lâu hơn vùng nhớ nó nhìn vào. Vì thế compiler cấm đặt nó trong field của class hoặc giữ nó qua một lệnh `await`. Cần giữ lâu thì dùng `Memory<T>`, hoặc chép phần cần giữ ra.",
        ],
      },
    ],
    more: { t: "Hướng dẫn dùng Memory<T> và Span<T> của Microsoft", u: "https://learn.microsoft.com/dotnet/standard/memory-and-spans/memory-t-usage-guidelines" },
  },

  lessons: {
    "s-hotpath": {
      can: "Viết lại một vòng lặp parse chạy hàng triệu lần sao cho gần như không cấp phát, và đưa ra số đo để nói nó có đáng làm hay không.",
      master: ["M1"],
      minutes: 75,
      sections: [
        {
          h: "Tiền tốn ở đâu trong ba dòng code",
          p: [
            "`line.Split('|')` tạo một mảng và mỗi phần một chuỗi mới. Với dòng `ts|level|msg` dài khoảng 55 ký tự, đo trên .NET 10 được 232 byte cho mỗi dòng. Một triệu dòng mỗi giây là 232 MB rác mỗi giây, trong khi thứ bạn cần chỉ là một mốc thời gian và vài con số.",
            "`DateTime.Parse` và `int.Parse` tự nó không cấp phát. Chúng nhận thẳng `ReadOnlySpan<char>`, nên chuỗi con chỉ tồn tại vì người viết đã cắt ra trước khi parse.",
          ],
        },
        {
          h: "Bốn chỗ hay cấp phát và cách thay",
          table: {
            head: ["Đang viết", "Thay bằng", "Ghi chú"],
            rows: [
              ["`line.Split('|')`", "`span.IndexOf('|')` rồi cắt, hoặc `span.Split(dest, '|')` với `Span<Range>`", "Bản có `Span<Range>` từ .NET 8, đo được 0 byte"],
              ["`Substring` rồi `long.Parse`", "`long.TryParse(span, …)`", "Luôn ghi rõ `NumberStyles` và `InvariantCulture`"],
              ["`dict[part.ToString()]`", "`dict.GetAlternateLookup<ReadOnlySpan<char>>()`", "Từ .NET 9: tra key `string` bằng span, chỉ tạo chuỗi khi thêm key mới"],
              ["`new byte[64 * 1024]` mỗi lần đọc", "`ArrayPool<byte>.Shared.Rent`, trả lại trong `finally`", "Mảng mượn có thể dài hơn số bạn xin, và còn dữ liệu cũ"],
            ],
          },
          after: ["Dòng thứ ba là chỗ nhiều người bỏ sót. Parse bằng span rất gọn, rồi gọi `ToString()` để tra dictionary, thế là mỗi dòng vẫn tốn một chuỗi."],
        },
        {
          h: "Dữ liệu không đến theo từng dòng",
          p: [
            "Từ file hay socket, bạn nhận từng khối byte. Ranh giới khối rơi vào bất cứ đâu, kể cả giữa một con số. Code parse phải giữ phần dở dang của dòng cuối và ghép với khối sau.",
            "`System.IO.Pipelines` làm đúng việc đó: `PipeReader` giữ lại phần bạn chưa tiêu thụ, bạn chỉ báo đã đọc tới đâu bằng `AdvanceTo`. Với log UTF-8, parse thẳng trên byte bằng `Utf8Parser` còn bỏ được bước chuyển sang `char`.",
            "Phần dở dang phải có trần. Một client gửi dữ liệu không bao giờ xuống dòng sẽ làm bộ đệm phình tới khi hết RAM.",
          ],
        },
        {
          h: "Chứng minh, rồi mới giữ lại",
          p: [
            "BenchmarkDotNet lo phần khó của đo vi mô: chạy nháp để JIT tối ưu xong, lặp đủ nhiều, trừ chi phí khung đo. Bấm `Stopwatch` quanh một lần chạy ở bản Debug thì con số gần như vô nghĩa.",
            "Benchmark chỉ nói về một hàm. Kết luận phải đứng trên số của cả service: hàm đó chiếm bao nhiêu phần trăm CPU, `dotnet.gc.pause.time` và p99 đổi thế nào sau khi deploy. Hàm nhanh gấp bốn mà chỉ chiếm 2% CPU thì service nhanh hơn 1,5%.",
          ],
        },
      ],
      fix: {
        title: "Đọc một dòng mà không tạo chuỗi nào",
        code: cs`// Trước: 1 mảng + 3 chuỗi cho mỗi dòng
var parts = line.Split('|');
var ts = DateTime.Parse(parts[0]);

// Sau: chỉ di chuyển cửa sổ nhìn vào chuỗi gốc
static bool TryParse(ReadOnlySpan<char> line, out DateTime ts, out ReadOnlySpan<char> level)
{
    ts = default; level = default;
    var bar = line.IndexOf('|');
    if (bar < 0) return false;
    if (!DateTime.TryParse(line[..bar], CultureInfo.InvariantCulture,
            DateTimeStyles.AdjustToUniversal, out ts)) return false;

    line = line[(bar + 1)..];
    bar = line.IndexOf('|');
    if (bar < 0) return false;
    level = line[..bar];
    return true;
}`,
        why: [
          "Dòng hỏng là chuyện bình thường khi đọc log, nên dùng `TryParse`. Một exception tốn hàng micro giây và cấp phát nhiều hơn cả dòng log.",
          "`level` vẫn nhìn vào `line`. Người gọi muốn giữ nó lâu hơn dòng hiện tại thì phải tự `ToString()`.",
        ],
      },
      mistakes: [
        { wrong: "Mượn mảng từ `ArrayPool` rồi dùng `buffer.Length` làm số byte đã đọc.", right: "`Rent(1000)` có thể trả mảng 1024. Luôn mang theo số byte thật mà lần đọc trả về." },
        { wrong: "Trả mảng về pool trong khi nơi khác còn giữ `Memory` nhìn vào nó.", right: "Người mượn cuối cùng mới được trả. Lỗi này làm dữ liệu của request này lẫn sang request khác và rất khó tái hiện." },
        { wrong: "Viết `stackalloc` bên trong vòng lặp.", right: "Vùng nhớ đó chỉ được trả khi method kết thúc, nên vòng lặp dài sẽ tràn stack. Khai báo một lần ở ngoài vòng lặp." },
      ],
      followUp: "Không đáng làm khi hàm đó không nằm trong nhóm tốn nhiều nhất của profiler, khi service đang chờ I/O là chính, hoặc khi số lần gọi thấp. Phép tính nhanh: byte mỗi lần nhân số lần mỗi giây; dưới vài MB/giây thì GC hầu như không để ý. Code dùng span và pool khó đọc và dễ sai hơn, nên nó phải mua được một thứ đo được: p99 giảm, bớt máy, hoặc theo kịp tốc độ dữ liệu vào. Nếu làm, gom phần khó vào một hàm nhỏ có test, để phần còn lại của service vẫn viết bình thường.",
      sources: [
        { t: "What's new in .NET 9: tra cứu collection bằng span", u: "https://learn.microsoft.com/dotnet/core/whats-new/dotnet-9/libraries" },
      ],
      practice: [
        {
          type: "csharp",
          title: "Đồng hồ đo băng thông cho hàng tỷ dòng",
          minutes: 45,
          brief: [
            "Bộ phận tính cước cộng số byte mỗi khách đã dùng từ log của cổng tải file. Mỗi dòng: `thời điểm|tài khoản|thao tác|số byte`, ví dụ `2026-12-26T08:30:15.123Z|acct-17|upload|52133`.",
            "Bản hiện tại đúng với file nhỏ, nhưng trên dữ liệu thật GC chạy liên tục. Viết lại phần thân của `UsageMeter`, giữ nguyên các thành viên public.",
            "- `Append` nhận từng khối ký tự như lúc đọc từ socket. Khối bị cắt ở bất cứ đâu, kể cả giữa một con số.",
            "- `Complete` xử lý dòng cuối nếu nó không có ký tự xuống dòng.",
            "- Dòng hợp lệ có đúng bốn cột, thời điểm đọc được, tài khoản không rỗng, số byte chỉ gồm chữ số. Dòng khác thì tăng `Malformed`, không ném exception. Bỏ qua dòng trống. Xuống dòng là `\\n` hoặc `\\r\\n`.",
            "- Dòng dài hơn 1.024 ký tự là dòng hỏng, và bộ nhớ không được phình theo độ dài của nó.",
            "- 20.000 dòng của các tài khoản đã gặp: tổng cấp phát không quá 4 KB.",
          ],
          starter: cs`using System.Globalization;

public sealed class UsageMeter
{
    private readonly Dictionary<string, long> _bytes = new();
    private string _rest = "";

    public int Lines { get; private set; }
    public int Malformed { get; private set; }

    public long BytesOf(string account) => _bytes.GetValueOrDefault(account);

    public void Append(ReadOnlySpan<char> chunk)
    {
        _rest += chunk.ToString();
        var lines = _rest.Split('\n');
        for (var i = 0; i < lines.Length - 1; i++) Read(lines[i].TrimEnd('\r'));
        _rest = lines[^1];
    }

    public void Complete()
    {
        Read(_rest);
        _rest = "";
    }

    private void Read(string line)
    {
        if (line.Length == 0) return;
        try
        {
            var parts = line.Split('|');
            DateTime.Parse(parts[0], CultureInfo.InvariantCulture);
            var count = long.Parse(parts[3], CultureInfo.InvariantCulture);
            _bytes[parts[1]] = _bytes.GetValueOrDefault(parts[1]) + count;
            Lines++;
        }
        catch (Exception)
        {
            Malformed++;
        }
    }
}
`,
          tests: cs`using System.Text;

const string Ts = "2026-12-26T08:30:15.123Z";
static UsageMeter Feed(string text, int chunk)
{
    var meter = new UsageMeter();
    for (var i = 0; i < text.Length; i += chunk) meter.Append(text.AsSpan(i, Math.Min(chunk, text.Length - i)));
    meter.Complete();
    return meter;
}

Lab.Check("Cộng đúng theo tài khoản",
    "Kiểm luồng đơn giản nhất trước: đủ dòng, một khối, cộng dồn theo cột thứ hai.",
    () =>
    {
        var m = Feed($"{Ts}|a|upload|10\n{Ts}|b|download|5\n{Ts}|a|download|7\n", 4096);
        Expect.Equal(17L, m.BytesOf("a"), "byte của a");
        Expect.Equal(5L, m.BytesOf("b"), "byte của b");
        Expect.Equal(3, m.Lines, "số dòng hợp lệ");
        Expect.Equal(0L, m.BytesOf("khong-co"), "tài khoản chưa gặp");
    });

Lab.Check("Khối bị cắt ở vị trí nào cũng ra cùng kết quả",
    "Phần cuối khối chưa có '\\n' phải được giữ lại và ghép với khối sau. Thử cắt từ 1 ký tự tới cả dòng để lộ mọi chỗ sai.",
    () =>
    {
        var text = $"{Ts}|a|upload|1234\r\n\r\n{Ts}|bb|upload|5\n{Ts}|a|upload|6";
        for (var size = 1; size <= text.Length; size++)
        {
            var m = Feed(text, size);
            Expect.Equal(1240L, m.BytesOf("a"), $"byte của a khi cắt mỗi khối {size} ký tự");
            Expect.Equal(5L, m.BytesOf("bb"), $"byte của bb khi cắt mỗi khối {size} ký tự");
            Expect.Equal(3, m.Lines, $"số dòng khi cắt mỗi khối {size} ký tự");
            Expect.Equal(0, m.Malformed, $"số dòng hỏng khi cắt mỗi khối {size} ký tự");
        }
    });

Lab.Check("Dòng hỏng được đếm, không làm bẩn tổng",
    "Kiểm hết các cột rồi mới cộng. long.Parse mặc định nhận cả dấu trừ và khoảng trắng, nên phải nói rõ chỉ nhận chữ số.",
    () =>
    {
        var bad = new[] { "x", $"{Ts}|a|upload", $"{Ts}|a|upload|1|thừa", $"hôm qua|a|upload|1", $"{Ts}||upload|1", $"{Ts}|a|upload|-50", $"{Ts}|a|upload| 5", $"{Ts}|a|upload|", $"{Ts}|a|upload|99999999999999999999" };
        foreach (var line in bad)
        {
            var m = Feed(line + "\n" + $"{Ts}|a|upload|3\n", 4096);
            Expect.Equal(1, m.Malformed, $"số dòng hỏng với \"{line}\"");
            Expect.Equal(3L, m.BytesOf("a"), $"byte của a khi có dòng hỏng \"{line}\"");
        }
    });

Lab.Check("20.000 dòng của tài khoản đã gặp tốn không quá 4 KB",
    "Còn cấp phát theo số dòng nghĩa là vẫn có một chuỗi hoặc mảng cho mỗi dòng. Nghi phạm cuối cùng thường là key của Dictionary: tra bằng span qua GetAlternateLookup, đừng ToString().",
    () =>
    {
        var sb = new StringBuilder();
        for (var i = 0; i < 20_000; i++) sb.Append(Ts).Append("|acct-").Append(i % 50).Append("|upload|").Append(i).Append('\n');
        var data = sb.ToString().ToCharArray();
        var meter = new UsageMeter();
        var bytes = Measure.Allocated(() =>
        {
            for (var i = 0; i < data.Length; i += 4000) meter.Append(data.AsSpan(i, Math.Min(4000, data.Length - i)));
        });
        Expect.AtMost(4_096L, bytes, "số byte cấp phát cho 20.000 dòng");
    });

Lab.Check("Đúng 1.024 ký tự thì nhận, hơn thì là dòng hỏng",
    "Trần phải áp dụng như nhau cho dòng nằm gọn trong một khối và dòng bị cắt qua nhiều khối.",
    () =>
    {
        string Line(int length) { var tail = "|upload|7"; return Ts + "|" + new string('k', length - Ts.Length - 1 - tail.Length) + tail; }
        foreach (var chunk in new[] { 100, 1024, 5000 })
        {
            var ok = Feed(Line(1024) + "\n", chunk);
            Expect.Equal(1, ok.Lines, $"dòng 1.024 ký tự, khối {chunk}");
            var tooLong = Feed(Line(1025) + "\n" + $"{Ts}|a|upload|3\n", chunk);
            Expect.Equal(1, tooLong.Malformed, $"dòng 1.025 ký tự, khối {chunk}");
            Expect.Equal(3L, tooLong.BytesOf("a"), $"dòng ngay sau dòng quá dài, khối {chunk}");
        }
    });

Lab.Check("Không xuống dòng mãi cũng không ngốn RAM",
    "Khi đã biết dòng quá dài thì ngừng giữ lại, chỉ cần nhớ là đang bỏ qua tới ký tự xuống dòng kế tiếp.",
    () =>
    {
        var junk = new char[8_000]; Array.Fill(junk, 'x');
        var meter = new UsageMeter();
        meter.Append(junk);
        var bytes = Measure.Allocated(() => { for (var i = 0; i < 200; i++) meter.Append(junk); }, rounds: 1);
        Expect.AtMost(4_096L, bytes, "số byte cấp phát khi nhận 1,6 triệu ký tự không xuống dòng");
        meter.Append(("\n" + Ts + "|a|upload|9\n").AsSpan());
        meter.Complete();
        Expect.Equal(1, meter.Malformed, "cả đoạn rác là một dòng hỏng");
        Expect.Equal(9L, meter.BytesOf("a"), "dòng tốt ngay sau đoạn rác");
    });

Lab.Done();
`,
          solution: cs`using System.Globalization;

public sealed class UsageMeter
{
    private const int MaxLine = 1024;

    private readonly Dictionary<string, long> _bytes = new();
    private readonly Dictionary<string, long>.AlternateLookup<ReadOnlySpan<char>> _byAccount;

    // Phần dở dang của dòng cuối khối trước. +1 để chứa '\r' của một dòng đúng 1.024 ký tự
    private readonly char[] _tail = new char[MaxLine + 1];
    private int _tailLength;
    private bool _skipping;

    public UsageMeter() => _byAccount = _bytes.GetAlternateLookup<ReadOnlySpan<char>>();

    public int Lines { get; private set; }
    public int Malformed { get; private set; }

    public long BytesOf(string account) => _bytes.GetValueOrDefault(account);

    public void Append(ReadOnlySpan<char> chunk)
    {
        int end;
        while ((end = chunk.IndexOf('\n')) >= 0)
        {
            var part = chunk[..end];
            if (_tailLength == 0 && !_skipping) Read(part);   // đa số dòng đi đường này, không chép gì
            else { Keep(part); Flush(); }
            chunk = chunk[(end + 1)..];
        }
        Keep(chunk);
    }

    public void Complete() => Flush();

    private void Keep(ReadOnlySpan<char> part)
    {
        if (_skipping || part.Length == 0) return;
        if (_tailLength + part.Length > _tail.Length) { _skipping = true; return; }
        part.CopyTo(_tail.AsSpan(_tailLength));
        _tailLength += part.Length;
    }

    private void Flush()
    {
        if (_skipping) Malformed++;
        else Read(_tail.AsSpan(0, _tailLength));
        _skipping = false;
        _tailLength = 0;
    }

    private void Read(ReadOnlySpan<char> line)
    {
        if (line.EndsWith("\r")) line = line[..^1];
        if (line.IsEmpty) return;
        if (line.Length > MaxLine || !TryRead(line)) { Malformed++; return; }
        Lines++;
    }

    private bool TryRead(ReadOnlySpan<char> line)
    {
        // 5 ô để nhận ra dòng thừa cột
        Span<Range> cells = stackalloc Range[5];
        if (line.Split(cells, '|') != 4) return false;
        if (!DateTime.TryParse(line[cells[0]], CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal, out _)) return false;
        var account = line[cells[1]];
        if (account.IsEmpty) return false;
        if (!long.TryParse(line[cells[3]], NumberStyles.None, CultureInfo.InvariantCulture, out var count)) return false;

        _byAccount.TryGetValue(account, out var sum);
        _byAccount[account] = sum + count;   // chỉ tạo string khi gặp tài khoản lần đầu
        return true;
    }
}
`,
          hints: [
            "Tách ba việc: tìm hết dòng trong khối, giữ phần thừa vào một `char[]` cố định, và đọc một dòng từ `ReadOnlySpan<char>`. Còn cấp phát theo số dòng thì xem lại chỗ tra Dictionary: `GetAlternateLookup<ReadOnlySpan<char>>()` cho phép tra và gán bằng span.",
          ],
          debrief: "Đường đi thường gặp nhất không chép ký tự nào: dòng nằm gọn trong khối thì đọc thẳng trên khối. Chỉ dòng bị cắt mới đi qua bộ đệm. So bài của bạn ở ba điểm: có chỗ nào `ToString()` theo từng dòng không, bộ đệm có trần không, và kiểm cột xong rồi mới cộng tiền chưa. Trong service thật, `PipeReader` thay phần ghép khối, còn phần đọc một dòng giữ nguyên.",
        },
        {
          type: "steps",
          title: "Đọc benchmark rồi quyết định có merge không",
          minutes: 12,
          brief: [
            "Một đồng nghiệp gửi ba phiên bản của hàm parse log, kèm bảng BenchmarkDotNet. Lúc cao điểm mỗi instance xử lý 250.000 dòng mỗi giây.",
            "Tính ảnh hưởng thật lên service rồi chọn.",
          ],
          code: {
            lang: "text",
            text: `| Method          | Mean     | Allocated | Ghi chú                          |
|---------------- |---------:|----------:|--------------------------------- |
| SplitAndParse   | 640.0 ns |     312 B | bản đang chạy                    |
| SpanParse       | 180.0 ns |       0 B | 35 dòng code, không unsafe       |
| SpanUnsafeSimd  | 150.0 ns |       0 B | 220 dòng, unsafe, cần AVX2       |

Profiler lúc cao điểm: hàm parse chiếm 16% CPU, GC chiếm 11% CPU.
Hàm ReadSettings: 5 KB mỗi lần gọi, chạy 40 lần lúc khởi động.`,
          },
          steps: [
            {
              kind: "number",
              q: "Bản đang chạy cấp phát bao nhiêu MB mỗi giây ở một instance lúc cao điểm? (1 MB = 1.000.000 byte)",
              unit: "MB/giây",
              answer: 78,
              tolerance: 1,
              why: "312 byte × 250.000 dòng/giây = 78.000.000 byte/giây, tức 78 MB mỗi giây. Đó là lượng rác GC phải dọn mỗi giây chỉ vì cách parse.",
              traps: [
                { value: 0.312, tolerance: 0.01, why: "Bạn mới tính cho 1.000 dòng. Nhân với 250.000 dòng mỗi giây." },
                { value: 160, tolerance: 1, why: "640 là thời gian chạy tính bằng ns. Số byte nằm ở cột Allocated." },
              ],
            },
            {
              kind: "number",
              q: "Đổi sang SpanParse thì mỗi giây tiết kiệm bao nhiêu ms CPU ở phần parse, chưa tính GC?",
              unit: "ms CPU mỗi giây",
              answer: 115,
              tolerance: 1,
              why: "(640 − 180) ns × 250.000 = 115.000.000 ns = 115 ms CPU mỗi giây, khoảng 11,5% của một core. Phần GC giảm theo là khoản cộng thêm.",
              traps: [
                { value: 45, tolerance: 1, why: "Đó là chi phí còn lại của SpanParse (180 ns × 250.000). Câu hỏi là phần tiết kiệm được." },
                { value: 160, tolerance: 1, why: "Đó là toàn bộ chi phí của bản cũ. Bản mới vẫn tốn 180 ns mỗi dòng." },
              ],
            },
            {
              kind: "one",
              q: "Bạn duyệt bản nào?",
              options: [
                { t: "SpanParse", ok: true, why: "Nó lấy được gần hết lợi ích: 0 byte và bớt 115 ms CPU mỗi giây, với 35 dòng ai cũng đọc được." },
                { t: "SpanUnsafeSimd", why: "So với SpanParse chỉ bớt thêm 30 ns × 250.000 = 7,5 ms CPU mỗi giây, đổi lấy 220 dòng unsafe và phụ thuộc loại CPU." },
                { t: "Giữ bản cũ, thêm một instance", why: "16% CPU cho parse và 11% cho GC là khoản thật. Thêm máy trả tiền mãi cho một việc sửa được trong 35 dòng." },
                { t: "SpanParse trước, tuần sau thay bằng SIMD", why: "Bước hai vẫn chỉ mua được 7,5 ms CPU mỗi giây. Lên lịch cho nó là chưa nhìn vào số." },
              ],
            },
            {
              kind: "one",
              q: "Cùng PR đó còn sửa `ReadSettings` để không cấp phát. Bạn nói gì?",
              options: [
                { t: "Bỏ phần đó: 200 KB lúc khởi động không ảnh hưởng gì", ok: true, why: "40 × 5 KB = 200 KB, một lần trong đời process. Code khó đọc hơn mà không số đo nào thay đổi." },
                { t: "Giữ: đã tối ưu thì tối ưu cho đồng bộ", why: "Đồng bộ kiểu này làm mọi chỗ khó đọc hơn. Tối ưu chỉ đáng ở nơi profiler chỉ ra." },
                { t: "Giữ: 5 KB mỗi lần còn nhiều hơn 312 byte", why: "So byte mỗi lần gọi là chưa đủ. Phải nhân với số lần gọi: 200 KB một lần so với 78 MB mỗi giây." },
                { t: "Tách ra PR riêng rồi merge sau", why: "Tách PR đúng về quy trình, nhưng bản thân thay đổi vẫn không mua được gì." },
              ],
            },
          ],
          debrief: "Hai phép nhân (byte × tần suất, ns × tần suất) biến một bảng benchmark thành quyết định. Hãy ghi hai con số đó vào mô tả PR, kèm `dotnet.gc.pause.time` và p99 trước và sau khi lên production.",
        },
      ],
      recall: [
        {
          q: "Đoạn này đã parse bằng span nhưng profiler vẫn báo một chuỗi mới cho mỗi dòng. Chuỗi đó sinh ra ở đâu?",
          code: cs`var span = line.AsSpan();
var bar = span.IndexOf('|');
var status = int.Parse(span[(bar + 1)..]);
counts[span[..bar].ToString()] += status;`,
          options: [
            { t: "`span[..bar].ToString()` dùng làm key", ok: true, why: "`ToString()` trên span luôn chép ký tự ra một chuỗi mới. Tra bằng `GetAlternateLookup<ReadOnlySpan<char>>()` thì không cần." },
            { t: "`int.Parse` tự chuyển span thành chuỗi", why: "Bản nhận `ReadOnlySpan<char>` đọc thẳng trên span và không cấp phát." },
            { t: "`line.AsSpan()` chép cả dòng ra vùng nhớ mới", why: "`AsSpan` chỉ tạo một cửa sổ nhìn vào chuỗi có sẵn." },
            { t: "Phép `+=` trên Dictionary tạo entry mới", why: "Key đã có thì chỉ ghi đè value tại chỗ, không tạo entry." },
          ],
        },
        {
          q: "`ArrayPool<byte>.Shared.Rent(1000)` trả về mảng dài 1.024. Đọc 300 byte vào đó rồi gửi `buffer` nguyên vẹn cho client. Chuyện gì xảy ra?",
          options: [
            { t: "Client nhận thêm 724 byte còn sót của lần dùng trước", ok: true, why: "Pool không xóa nội dung cũ. Đây là lỗi lộ dữ liệu giữa các request, không chỉ là thừa byte." },
            { t: "Client nhận 300 byte rồi tới các byte 0", why: "Chỉ đúng khi mảng mới tinh. Mảng từ pool giữ nguyên nội dung của lần mượn trước." },
            { t: "Ném exception vì độ dài không khớp", why: "`Rent` được phép trả mảng dài hơn yêu cầu, và không ai kiểm giúp bạn." },
            { t: "Không sao, HTTP tự cắt theo số byte đã đọc", why: "Server gửi đúng những gì bạn đưa. Phải cắt bằng `buffer.AsMemory(0, read)`." },
          ],
        },
      ],
    },

    "s-valuetask": {
      can: "Bỏ cấp phát trên đường cache hit của một method async, và nhìn ra chỗ gọi nào đang dùng sai `ValueTask`.",
      master: ["M1", "M2"],
      minutes: 55,
      sections: [
        {
          h: "Vì sao có kết quả ngay mà vẫn cấp phát",
          p: [
            "Chữ ký `Task<decimal>` hứa trả về một object `Task`. Method `async` chạy xong ngay thì vẫn phải tạo object đó để chứa kết quả: 80 byte cho `Task<decimal>` trên .NET 10. Nhân 5 triệu lần mỗi giây là 400 MB/giây.",
            "Runtime giữ sẵn vài Task dùng chung: `Task.CompletedTask`, `true`, `false`, và số nguyên nhỏ. Đo trên .NET 10: `Task<int>` trả 5 tốn 0 byte, trả 500 tốn 72 byte. Benchmark với giá trị nhỏ vì thế dễ đánh lừa.",
          ],
        },
        {
          h: "ValueTask chứa một trong ba thứ",
          p: [
            "`ValueTask<T>` là struct. Bên trong nó là kết quả có sẵn, hoặc một `Task<T>`, hoặc một `IValueTaskSource<T>`, tức object có thể được dùng lại cho thao tác sau. Trường hợp đầu không cấp phát gì.",
            "Trường hợp thứ ba là lý do của mọi quy tắc bên dưới. Sau khi bạn `await` xong, object phía sau có thể đã được giao cho một thao tác khác. Đọc lần hai là đọc kết quả của người khác, hoặc nhận `InvalidOperationException` nếu nguồn có kiểm tra.",
          ],
        },
        {
          h: "Quy tắc khi nhận một ValueTask",
          list: [
            "`await` đúng một lần, ngay tại chỗ gọi. Đây là cách dùng cho 95% trường hợp.",
            "Cần chờ nhiều việc cùng lúc, chờ hai lần, hoặc cất đi: gọi `.AsTask()` **một lần**, từ đó chỉ dùng Task nhận được.",
            "Không gọi `.Result` hay `.GetAwaiter().GetResult()` khi chưa chắc nó đã xong. Với Task, lệnh đó chặn tới khi xong; với `IValueTaskSource` thì kết quả không xác định.",
            "Không cất `ValueTask` vào field hay dictionary. Muốn cho nhiều người cùng chờ một lần tải thì chia sẻ `Task`.",
          ],
          p: ["Analyzer CA2012 bắt được phần lớn các lỗi này. Bật nó thành error trước khi đổi chữ ký hàng loạt."],
        },
        {
          h: "Khi nào chọn gì",
          table: {
            head: ["Tình huống", "Chọn"],
            rows: [
              ["Hầu như lần nào cũng phải chờ I/O", "`Task<T>`. ValueTask không tiết kiệm được gì mà dễ dùng sai"],
              ["Đa số lần gọi xong ngay, tần suất rất cao, đã đo thấy", "`ValueTask<T>`"],
              ["Kết quả lặp lại và sống lâu", "Cất chính `Task<T>` đã xong vào cache rồi trả lại nó, cũng 0 byte"],
              ["Interface public cho nhiều team", "`Task<T>`, trừ khi có số đo buộc phải đổi"],
            ],
          },
        },
        {
          h: "Còn runtime async của .NET 11",
          p: [
            ".NET 11 đưa việc tạm dừng và chạy tiếp của `async` vào runtime, không còn máy trạng thái do compiler sinh ra. Thư viện chuẩn đã được build theo cách này. Code của bạn thì phải tự bật bằng `<Features>runtime-async=on</Features>` trong project nhắm `net11.0`, và tài liệu của Microsoft (12/2026) còn gọi đây là tính năng preview.",
            "Nó giảm chi phí ở nhiều đường async, nhưng chữ ký `Task<T>` và quy tắc chỉ await `ValueTask` một lần vẫn giữ nguyên. Nâng phiên bản rồi thì đo lại trước khi giữ hoặc bỏ một tối ưu cũ. Khóa này chạy trên .NET 10 nên lab đo theo cách cũ.",
          ],
        },
      ],
      fix: {
        title: "Tách đường nhanh khỏi đường chậm",
        code: cs`// Đường nhanh không có từ khóa async, trả thẳng giá trị
public ValueTask<decimal> GetPriceAsync(string sku) =>
    _local.TryGetValue(sku, out var price)
        ? new ValueTask<decimal>(price)
        : new ValueTask<decimal>(LoadAsync(sku));

// Đường chậm: đã phải gọi Redis thì 80 byte không còn đáng kể
private async Task<decimal> LoadAsync(string sku)
{
    var price = await _redis.GetPriceAsync(sku);
    _local[sku] = price;
    return price;
}`,
        why: [
          "Viết `async ValueTask<decimal>` trong một method cũng đạt 0 byte khi cache hit. Tách đôi giúp JIT inline được đường nhanh và làm rõ phần nào là nóng.",
          "Bản này chưa chặn nhiều request cùng tải một mã. Bài thực hành sẽ yêu cầu điều đó.",
        ],
      },
      mistakes: [
        { wrong: "Đổi mọi `Task` trong solution thành `ValueTask` vì nghe nói nhanh hơn.", right: "Chỉ đổi nơi vừa có tần suất cao vừa xong ngay ở đa số lần gọi. Chỗ khác giữ Task cho an toàn." },
        { wrong: "`await Task.WhenAll(a.AsTask(), b.AsTask()); return await a + await b;`", right: "`AsTask()` đã tiêu thụ `a`. Giữ Task nó trả về trong biến và đọc kết quả từ biến đó." },
        { wrong: "Cache luôn `ValueTask` trong `ConcurrentDictionary` để nhiều người cùng chờ.", right: "Cất `Task<T>` hoặc `Lazy<Task<T>>`, rồi bọc `new ValueTask<T>(task)` cho từng người gọi." },
      ],
      followUp: "Có, ở hai mức. Về nhị phân, đổi kiểu trả về là breaking change: DLL cũ gọi vào bản mới sẽ ném `MissingMethodException` cho tới khi build lại. Về mã nguồn, `await x.GetAsync()` vẫn biên dịch, nhưng `Task.WhenAll(...)`, biến kiểu `Task<T>`, mock trong test và `ContinueWith` thì gãy. Nguy hiểm nhất là chỗ biên dịch được mà sai: code cũ cất kết quả vào biến rồi await hai lần. Cách đi êm là giữ method cũ, thêm method mới trả `ValueTask`, bật CA2012 ở các repo đang dùng, rồi mới bỏ method cũ ở bản major.",
      sources: [
        { t: "What's new in .NET 11 runtime: Runtime Async", u: "https://learn.microsoft.com/dotnet/core/whats-new/dotnet-11/runtime" },
        { t: "Runtime async trong tài liệu C#", u: "https://learn.microsoft.com/dotnet/csharp/asynchronous-programming/runtime-async" },
      ],
      practice: [
        {
          type: "csharp",
          title: "Cache tỷ giá và hai chỗ await sai",
          minutes: 35,
          brief: [
            "Hệ thống báo giá đọc tỷ giá hàng triệu lần mỗi giây. Có ba phàn nàn: GC bận dù 98% là cache hit; lúc mới khởi động, một mã bị tải hàng chục lần cùng lúc; màn hình chênh lệch giá thỉnh thoảng văng `InvalidOperationException`.",
            "Sửa `RateCache`:",
            "- Cache hit không cấp phát. Được đổi kiểu trả về của `GetAsync`.",
            "- Nhiều người cùng hỏi một mã chưa có thì chỉ gọi nguồn một lần, ai cũng nhận kết quả đó.",
            "- Lần tải lỗi không được giữ lại. Người hỏi sau phải được tải lại.",
            "Sửa `SpreadReport.SpreadAsync`: trả về giá bán trừ giá mua. Hai lần hỏi giá vẫn phải chạy song song. `IQuoteFeed` dùng lại object phía sau `ValueTask`, giống socket của .NET.",
          ],
          given: cs`using System.Threading.Tasks.Sources;

public interface IRateSource { Task<decimal> LoadAsync(string code); }

public interface IQuoteFeed
{
    ValueTask<decimal> BuyAsync(string code);
    ValueTask<decimal> SellAsync(string code);
}

// Một object dùng lại cho nhiều lần hỏi giá. Đọc xong là nó sẵn sàng cho lần khác,
// nên đọc lần hai bằng ValueTask cũ sẽ bị từ chối.
public sealed class PooledQuote : IValueTaskSource<decimal>
{
    private ManualResetValueTaskSourceCore<decimal> _core = new() { RunContinuationsAsynchronously = true };
    public ValueTask<decimal> Start() => new(this, _core.Version);
    public void Finish(decimal price) => _core.SetResult(price);
    public decimal GetResult(short token) { try { return _core.GetResult(token); } finally { _core.Reset(); } }
    public ValueTaskSourceStatus GetStatus(short token) => _core.GetStatus(token);
    public void OnCompleted(Action<object?> next, object? state, short token, ValueTaskSourceOnCompletedFlags flags) => _core.OnCompleted(next, state, token, flags);
}
`,
          starter: cs`using System.Collections.Concurrent;

public sealed class RateCache(IRateSource source)
{
    private readonly ConcurrentDictionary<string, decimal> _local = new();

    public async Task<decimal> GetAsync(string code)
    {
        if (_local.TryGetValue(code, out var rate)) return rate;
        rate = await source.LoadAsync(code);
        _local[code] = rate;
        return rate;
    }
}

public static class SpreadReport
{
    public static async Task<decimal> SpreadAsync(IQuoteFeed feed, string code)
    {
        var buy = feed.BuyAsync(code);
        var sell = feed.SellAsync(code);
        await Task.WhenAll(buy.AsTask(), sell.AsTask());
        return await sell - await buy;
    }
}
`,
          tests: cs`static async Task<decimal> Ask(RateCache cache, string code) => await cache.GetAsync(code);

Lab.Check("Tải một lần rồi dùng lại",
    "Luồng cơ bản: lần đầu gọi nguồn, lần sau lấy từ cache.",
    async () =>
    {
        var source = new FakeSource(_ => Task.FromResult(25_410.5m));
        var cache = new RateCache(source);
        Expect.Equal(25_410.5m, await Ask(cache, "USD"), "lần đầu");
        Expect.Equal(25_410.5m, await Ask(cache, "USD"), "lần hai");
        Expect.Equal(1, source.Calls, "số lần gọi nguồn");
    });

Lab.Check("10.000 lần cache hit không cấp phát",
    "Task<decimal> tạo một object 80 byte mỗi lần gọi, dù kết quả có ngay. Trả ValueTask chứa sẵn giá trị, hoặc trả lại chính Task đã xong đang nằm trong cache.",
    async () =>
    {
        var cache = new RateCache(new FakeSource(_ => Task.FromResult(25_410.5m)));
        await Ask(cache, "USD");
        var bytes = Measure.Allocated(() => { for (var i = 0; i < 10_000; i++) cache.GetAsync("USD").GetAwaiter().GetResult(); });
        Expect.AtMost(1_000L, bytes, "số byte cho 10.000 lần hit");
    });

Lab.Check("40 người cùng hỏi một mã chỉ tải một lần",
    "Kiểm tra rồi mới tải là hai bước rời nhau, nên ai tới trước khi có kết quả cũng tự đi tải. Hãy cho họ cùng chờ một Task. GetOrAdd có thể chạy hàm tạo nhiều lần, bọc Lazy để chỉ một lần có hiệu lực.",
    async () =>
    {
        var gate = new TaskCompletionSource<decimal>(TaskCreationOptions.RunContinuationsAsynchronously);
        var source = new FakeSource(_ => gate.Task);
        var cache = new RateCache(source);
        using var barrier = new Barrier(8);
        var starters = Enumerable.Range(0, 8).Select(_ => Task.Factory.StartNew(() =>
        {
            barrier.SignalAndWait();
            return Task.WhenAll(Enumerable.Range(0, 5).Select(_ => Ask(cache, "EUR")));
        }, TaskCreationOptions.LongRunning).Unwrap()).ToArray();
        await Task.Delay(100);
        gate.SetResult(27_900m);
        var all = (await Task.WhenAll(starters)).SelectMany(x => x).ToList();
        Expect.Equal(40, all.Count(x => x == 27_900m), "số người nhận đúng kết quả");
        Expect.Equal(1, source.Calls, "số lần gọi nguồn");
    });

Lab.Check("Tải lỗi thì người đang chờ biết, người sau được thử lại",
    "Cache cả Task là cache luôn thất bại của nó. Khi lần tải lỗi, gỡ đúng mục đó ra khỏi cache rồi mới ném lại.",
    async () =>
    {
        var calls = 0;
        var source = new FakeSource(async _ => { await Task.Yield(); return ++calls == 1 ? throw new TimeoutException("nguồn chậm") : 180m; });
        var cache = new RateCache(source);
        await Expect.ThrowsAsync<TimeoutException>(() => Ask(cache, "JPY"), "lần tải đầu");
        Expect.Equal(180m, await Ask(cache, "JPY"), "lần sau");
        Expect.Equal(2, source.Calls, "số lần gọi nguồn");
    });

Lab.Check("Nguồn ném lỗi ngay khi gọi cũng được thử lại",
    "LoadAsync có thể ném trước khi trả về Task, ví dụ khi kiểm tham số. Lazy sẽ nhớ luôn exception đó nếu bạn không gỡ mục ra.",
    async () =>
    {
        var first = true;
        var source = new FakeSource(_ => { if (first) { first = false; throw new InvalidOperationException("chưa kết nối"); } return Task.FromResult(16_500m); });
        var cache = new RateCache(source);
        await Expect.ThrowsAsync<InvalidOperationException>(() => Ask(cache, "AUD"), "lần tải đầu");
        Expect.Equal(16_500m, await Ask(cache, "AUD"), "lần sau");
    });

Lab.Check("Chênh lệch tính đúng với nguồn dùng lại object",
    "AsTask() đã tiêu thụ ValueTask. Await chính ValueTask đó lần nữa là lần đọc thứ hai. Giữ Task mà AsTask trả về rồi chỉ dùng nó.",
    async () =>
    {
        var feed = new StrictFeed();
        for (var i = 0; i < 3; i++) Expect.Equal(120m, await SpreadReport.SpreadAsync(feed, "USD"), $"chênh lệch lần {i + 1}");
    });

Lab.Check("Hai lần hỏi giá vẫn chạy song song",
    "Await giá mua xong mới hỏi giá bán thì hết lỗi nhưng thời gian cộng dồn. Bắt đầu cả hai rồi mới chờ.",
    async () =>
    {
        var feed = new StrictFeed { BuyWaitsForSell = true };
        var work = SpreadReport.SpreadAsync(feed, "USD");
        Expect.True(await Task.WhenAny(work, Task.Delay(3000)) == work, "Giá bán chưa được hỏi khi giá mua còn đang chờ");
        Expect.Equal(120m, await work, "chênh lệch");
    });

Lab.Done();

sealed class FakeSource(Func<string, Task<decimal>> load) : IRateSource
{
    int _calls;
    public int Calls => Volatile.Read(ref _calls);
    public Task<decimal> LoadAsync(string code) { Interlocked.Increment(ref _calls); return load(code); }
}

sealed class StrictFeed : IQuoteFeed
{
    readonly PooledQuote _buy = new(), _sell = new();
    TaskCompletionSource _sellAsked = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public bool BuyWaitsForSell { get; init; }
    public ValueTask<decimal> BuyAsync(string code)
    {
        var asked = _sellAsked.Task;
        var pending = _buy.Start();
        _ = Task.Run(async () => { if (BuyWaitsForSell) await asked; else await Task.Delay(5); _buy.Finish(25_300m); });
        return pending;
    }
    public ValueTask<decimal> SellAsync(string code)
    {
        var pending = _sell.Start();
        _sellAsked.TrySetResult();
        _ = Task.Run(async () => { await Task.Delay(5); _sell.Finish(25_420m); });
        return pending;
    }
}
`,
          solution: cs`using System.Collections.Concurrent;

public sealed class RateCache(IRateSource source)
{
    // Giữ Task chứ không giữ ValueTask: Task được phép có nhiều người chờ
    private readonly ConcurrentDictionary<string, Lazy<Task<decimal>>> _entries = new();

    public ValueTask<decimal> GetAsync(string code)
    {
        if (_entries.TryGetValue(code, out var entry) && entry is { IsValueCreated: true, Value.IsCompletedSuccessfully: true })
            return new ValueTask<decimal>(entry.Value.Result);   // đã xong nên đọc Result là an toàn
        return new ValueTask<decimal>(LoadAsync(code));
    }

    private async Task<decimal> LoadAsync(string code)
    {
        var entry = _entries.GetOrAdd(code, c => new Lazy<Task<decimal>>(() => source.LoadAsync(c)));
        try
        {
            return await entry.Value;
        }
        catch
        {
            // Chỉ gỡ đúng mục đã hỏng, không gỡ nhầm mục mới mà người khác vừa đưa vào
            _entries.TryRemove(KeyValuePair.Create(code, entry));
            throw;
        }
    }
}

public static class SpreadReport
{
    public static async Task<decimal> SpreadAsync(IQuoteFeed feed, string code)
    {
        var buy = feed.BuyAsync(code).AsTask();
        var sell = feed.SellAsync(code).AsTask();
        await Task.WhenAll(buy, sell);
        return await sell - await buy;
    }
}
`,
          hints: [
            "Thứ được chia sẻ giữa nhiều người chờ phải là `Task`, nên cất `Lazy<Task<decimal>>` vào `ConcurrentDictionary`. Đường nhanh không dùng từ khóa `async`: Task đã xong thì trả thẳng giá trị. Nhớ gỡ mục khi nó thất bại, bằng `TryRemove` có so cả value.",
          ],
          debrief: "Vì cache giữ `Task` đã hoàn thành, trả lại chính Task đó với chữ ký `Task<decimal>` cũng đạt 0 byte và không phải lo quy tắc await một lần. `ValueTask` bắt buộc khi bạn chỉ giữ `decimal`, ví dụ lấy từ `MemoryCache`. Cache này chưa có hạn dùng: tỷ giá thật cần thời gian sống, và HybridCache đã có sẵn phần gộp lần tải. Hãy tự viết chỉ khi số đo cho thấy cần.",
        },
      ],
      recall: [
        {
          q: "Method này được gọi 3 triệu lần mỗi giây và gần như luôn trả về số từ 0 tới 5. Đổi sang `ValueTask<int>` giảm được bao nhiêu cấp phát?",
          code: cs`public async Task<int> RetryCountAsync(string key)
{
    if (_counts.TryGetValue(key, out var n)) return n;
    return await _redis.GetIntAsync(key);
}`,
          options: [
            { t: "Gần như không, vì Task của số nhỏ đã được dùng chung", ok: true, why: "Runtime giữ sẵn Task cho vài số nguyên nhỏ. Đo trước khi sửa sẽ thấy đường này vốn đã 0 byte." },
            { t: "Khoảng 72 byte mỗi lần, tức hơn 200 MB mỗi giây", why: "Đúng với số lớn như 500. Với 0 tới 5, runtime trả lại Task có sẵn." },
            { t: "Khoảng 24 byte mỗi lần do bớt được boxing", why: "Không có boxing ở đây. `Task<int>` giữ int trực tiếp trong field." },
            { t: "Tăng lên, vì ValueTask là struct lớn hơn", why: "Struct trả về qua stack hoặc register, không tính là cấp phát trên heap." },
          ],
        },
        {
          q: "Dòng nào dùng `ValueTask<int> pending = reader.ReadAsync(buffer)` đúng cách?",
          options: [
            { t: "`var n = await pending;` rồi không đụng tới `pending` nữa", ok: true, why: "Một lần await, một nơi tiêu thụ. Đây là cách dùng mặc định." },
            { t: "`_last = pending;` để lần sau await lại nếu cần", why: "Object phía sau có thể đã phục vụ lần đọc khác. Cất đi thì phải `AsTask()` trước." },
            { t: "`if (pending.Result > 0) …` ngay sau khi gọi", why: "`Result` khi chưa xong không chờ như Task. Với nguồn dùng lại object, nó ném exception hoặc cho kết quả sai." },
            { t: "`await Task.WhenAny(pending.AsTask(), timeout); await pending;`", why: "`AsTask()` đã tiêu thụ nó. Phải giữ Task đó trong biến và await biến đó." },
          ],
        },
      ],
    },

    "s-json-payload": {
      can: "Cắt một endpoint từ vài MB xuống vài KB, trả 304 mà không đụng tới dữ liệu, và không để client giữ giá cũ.",
      master: ["M1"],
      minutes: 75,
      sections: [
        {
          h: "Ba tầng, làm từ trên xuống",
          p: ["Với endpoint 5 MB, phản xạ đầu tiên là tìm serializer nhanh hơn. Đó là tầng cuối. Byte không gửi thì không phải serialize, không phải nén, không phải truyền, không phải parse trên điện thoại."],
          table: {
            head: ["Tầng", "Việc làm", "Đổi lại"],
            rows: [
              ["1. Gửi ít hơn", "Phân trang, chỉ lấy trường màn hình cần, chỉ lấy phần đổi từ lần trước", "Phải sửa client, và thống nhất với màn hình cần gì"],
              ["2. Không tính lại", "ETag và 304, Output Caching, CDN", "Phải biết khi nào dữ liệu đổi"],
              ["3. Tính rẻ hơn", "Source generator của System.Text.Json, stream từng phần, mức nén vừa phải", "Lợi ích nhỏ nhất, code phức tạp hơn một chút"],
            ],
          },
        },
        {
          h: "Projection ở đâu mới có tác dụng",
          p: [
            "Projection phải nằm trong query: `Select(p => new ProductRow(p.Id, p.Name, p.Price))`. Đọc cả entity rồi mới map sang DTO thì response nhỏ đi, nhưng database vẫn đọc và gửi về cột mô tả dài.",
            "Tạo kiểu riêng cho response thay cho trả thẳng entity. Entity trả ra ngoài sẽ kéo theo cột mới thêm vào sau này, có khi là ghi chú nội bộ hay giá vốn.",
          ],
        },
        {
          h: "ETag: hỏi “còn dùng được không” thay vì tải lại",
          p: [
            "Server gửi kèm `ETag: \"v42\"`. Lần sau client gửi `If-None-Match: \"v42\"`. Còn khớp thì server trả 304 không có thân. Lợi nhất là khi server biết còn khớp mà không cần đọc dữ liệu, ví dụ nhờ một số phiên bản tăng mỗi lần danh mục đổi.",
            "`If-None-Match` có thể chứa nhiều giá trị cách nhau bằng dấu phẩy, dấu `*`, hoặc dạng yếu `W/\"v42\"`. Proxy nén response thường đổi ETag mạnh thành yếu. So chuỗi bằng `==` vì thế sẽ trượt trên production dù chạy đúng ở máy bạn. Hãy parse và so theo kiểu yếu.",
          ],
        },
        {
          h: "Đọc phiên bản trước hay đọc dữ liệu trước",
          p: [
            "Giữa hai lần đọc, người khác có thể đổi giá. Đọc dữ liệu trước rồi mới lấy phiên bản: client nhận **giá cũ kèm phiên bản mới**. Từ đó mỗi lần hỏi lại đều nhận 304, và giá cũ nằm đó tới lần đổi kế tiếp.",
            "Đọc phiên bản trước rồi mới đọc dữ liệu: cùng lắm client nhận giá mới kèm phiên bản cũ. Lần sau nó tải thừa một lần rồi đúng. Khi hai thứ không đọc được cùng một lúc, hãy chọn thứ tự có hậu quả nhẹ hơn.",
          ],
        },
        {
          h: "Serialize và nén",
          p: [
            "Source generator (`[JsonSerializable(typeof(Page))]` trên một `JsonSerializerContext`) sinh code lúc build, bỏ phần reflection lúc khởi động và chạy được với Native AOT. Với tập dữ liệu lớn buộc phải trả hết, trả `IAsyncEnumerable<T>` để ghi từng phần thay vì dựng cả danh sách.",
            "Nén đổi CPU lấy băng thông. Brotli mức cao trên vài MB có thể tốn CPU hơn cả serialize. Nén động thì dùng mức nhanh; mức cao để dành cho nội dung nén một lần rồi cache lại.",
          ],
        },
      ],
      fix: {
        title: "Trang 50 dòng, có ETag",
        code: cs`app.MapGet("/catalog", async (HttpContext http, ShopDb db, int after = 0) =>
{
    // 1. Phiên bản đọc trước dữ liệu
    var version = await db.CatalogInfo.Select(c => c.Version).SingleAsync();
    var etag = new EntityTagHeaderValue($"\"catalog-{version}\"");
    http.Response.GetTypedHeaders().ETag = etag;
    http.Response.Headers.CacheControl = "no-cache";   // được lưu, nhưng phải hỏi lại

    var known = http.Request.GetTypedHeaders().IfNoneMatch;
    if (known.Any(k => k.Compare(etag, useStrongComparison: false)))
        return Results.StatusCode(StatusCodes.Status304NotModified);

    // 2. Chỉ đọc cột cần dùng, và chỉ một trang
    var rows = await db.Products.Where(p => p.Id > after).OrderBy(p => p.Id)
        .Select(p => new ProductRow(p.Id, p.Name, p.Price)).Take(50).ToListAsync();
    return Results.Ok(rows);
});`,
        why: [
          "`no-cache` nghĩa là được lưu nhưng phải hỏi lại trước khi dùng. Muốn cấm lưu thì là `no-store`.",
          "Một câu đọc phiên bản rẻ hơn nhiều so với đọc, serialize và nén 40.000 sản phẩm. Phiên bản có thể đặt trong cache để bỏ luôn câu này.",
        ],
      },
      mistakes: [
        { wrong: "Tính ETag bằng cách serialize cả response rồi băm.", right: "Vẫn tiết kiệm băng thông nhưng tốn đủ CPU như cũ. Ưu tiên số phiên bản hoặc `rowversion` lớn nhất, đọc được mà không cần dựng response." },
        { wrong: "Tạo ETag từ `GetHashCode()` của chuỗi.", right: "Hash của `string` khác nhau ở mỗi process, nên hai instance cho hai ETag và client không bao giờ nhận 304. Dùng phiên bản hoặc SHA-256." },
        { wrong: "Cho client tự chọn `limit` mà không có trần.", right: "Ai đó sẽ gửi `limit=1000000`. Kẹp giá trị ở server." },
      ],
      followUp: "Tách hai việc: trình duyệt hỏi CDN, và CDN hỏi server. Đặt `Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=30` cùng ETag. App luôn hỏi lại CDN và thường nhận 304 rất nhanh; CDN giữ bản của nó tối đa 60 giây rồi hỏi server bằng `If-None-Match`. Khi đổi giá, gọi API purge của CDN theo URL hoặc tag, để khách thấy giá mới sau vài giây thay vì một phút. 60 giây là lưới an toàn nếu lệnh purge thất bại. Dù cache ra sao, giá lúc đặt hàng luôn do server tính lại; giá trên màn hình chỉ để xem.",
      sources: [
        { t: "RFC 9110 HTTP Semantics: If-None-Match và so sánh ETag", u: "https://www.rfc-editor.org/rfc/rfc9110.html#name-if-none-match" },
      ],
      practice: [
        {
          type: "steps",
          title: "Tính trước khi sửa",
          minutes: 10,
          brief: [
            "Endpoint danh mục nhận 10 request mỗi giây. Mỗi lần trả đủ 40.000 sản phẩm.",
            "Đo một request: đọc dữ liệu 20 ms CPU, serialize 45 ms, nén Brotli 110 ms. Kích thước 5 MB, sau nén còn 600 KB. Log cho thấy 92% request đến khi danh mục chưa đổi gì so với lần trước của chính máy đó.",
          ],
          steps: [
            {
              kind: "number",
              q: "Endpoint này đang tốn bao nhiêu core CPU?",
              unit: "core",
              answer: 1.75,
              tolerance: 0.02,
              why: "(20 + 45 + 110) ms × 10 request/giây = 1.750 ms CPU mỗi giây, tức 1,75 core.",
              traps: [
                { value: 0.45, tolerance: 0.01, why: "Đó mới là phần serialize. Nén và đọc dữ liệu cũng tốn CPU, và nén là phần lớn nhất." },
                { value: 175, tolerance: 1, why: "175 ms là chi phí của một request. Nhân với 10 request mỗi giây rồi đổi ra core." },
              ],
            },
            {
              kind: "number",
              q: "Chỉ thêm ETag dựa trên số phiên bản (chưa phân trang), CPU còn khoảng bao nhiêu core? Coi 304 là miễn phí.",
              unit: "core",
              answer: 0.14,
              tolerance: 0.01,
              why: "Chỉ 8% request phải dựng response: 10 × 0,08 = 0,8 request/giây × 175 ms = 140 ms/giây = 0,14 core. Giảm hơn 90% mà serializer vẫn như cũ.",
              traps: [
                { value: 1.61, tolerance: 0.02, why: "Đó là phần tiết kiệm được (92%). Câu hỏi là phần còn lại." },
                { value: 0.036, tolerance: 0.004, why: "Bạn chỉ tính serialize. Các request còn lại vẫn phải đọc và nén." },
              ],
            },
            {
              kind: "one",
              q: "Team mobile chỉ sửa app được sau hai tháng. Tuần này bạn làm gì trước?",
              options: [
                { t: "ETag ở server: thư viện HTTP của app phần lớn tự xử lý 304", ok: true, why: "Không cần đổi hợp đồng API. Kiểm lại rằng app có bật bộ đệm HTTP, rồi đo tỷ lệ 304 trên production." },
                { t: "Phân trang ngay, app cũ nhận trang đầu là đủ dùng tạm", why: "App đang bản cũ sẽ mất 39.950 sản phẩm khỏi màn hình. Phân trang phải là endpoint mới, app mới chuyển sang." },
                { t: "Đổi sang source generator vì không ảnh hưởng tới client", why: "An toàn, nhưng chỉ đụng tới một phần của 45 ms. 110 ms nén và việc gửi dữ liệu thừa vẫn còn." },
                { t: "Tăng mức nén Brotli để giảm băng thông cho mobile", why: "Nén đang là phần tốn CPU nhất. Tăng mức nén đẩy CPU lên cao hơn nữa." },
              ],
            },
          ],
          debrief: "Hai con số đầu đủ để chốt thứ tự: ETag trước vì không cần client đổi, rồi endpoint phân trang mới, cuối cùng mới tới serializer. Tỷ lệ 304 thật phải đo lại sau khi lên, vì nó phụ thuộc client có giữ bộ đệm hay không.",
        },
        {
          type: "csharp",
          requires: "web",
          title: "Danh sách sản phẩm cho mobile",
          minutes: 40,
          brief: [
            "Viết lại `GET /products` cho app mobile. Kho dữ liệu `CatalogStore` cho sẵn; nó đếm số dòng bị đọc.",
            "- Tham số `limit` (mặc định 50, luôn kẹp trong 1 tới 100) và `after` (id cuối của trang trước, mặc định 0).",
            "- Trả `{ \"items\": [...], \"next\": 50 }`. Mỗi item chỉ có `id`, `name`, `price`, `thumbnail`. `next` là giá trị `after` cho trang kế, hoặc `null` khi hết.",
            "- Một trang không đọc quá `limit + 1` dòng từ kho. 50 sản phẩm không quá 8.000 byte.",
            "- Có ETag. Client đã có bản mới nhất thì nhận 304, không thân, và server **không đọc dòng nào**. Chấp nhận mọi dạng hợp lệ của `If-None-Match`.",
            "- Client được lưu response nhưng phải hỏi lại trước mỗi lần dùng.",
            "- Giá có thể đổi vào bất cứ lúc nào, kể cả khi bạn đang đọc. Client không được giữ giá cũ mãi.",
          ],
          given: cs`public sealed record Product(int Id, string Name, decimal Price, string Thumbnail, string Description,
    Dictionary<string, string> Attributes, string SupplierNote);

public sealed class CatalogStore
{
    private readonly List<Product> _items;
    private readonly object _gate = new();
    private long _version = 1;
    private int _rowsRead;

    public CatalogStore(int count) => _items = Enumerable.Range(1, count).Select(i => new Product(i, $"Sản phẩm {i}", 1000m * i,
        $"/img/{i}.webp", new string('m', 1500), new() { ["color"] = "đen", ["weight"] = "250g" }, "giá vốn nội bộ")).ToList();

    /// <summary>Tăng mỗi lần danh mục có thay đổi. Đọc rất rẻ.</summary>
    public long Version { get { lock (_gate) return _version; } }

    /// <summary>Tổng số dòng đã bị đọc, để đo chi phí.</summary>
    public int RowsRead => Volatile.Read(ref _rowsRead);

    /// <summary>Đọc lần lượt các sản phẩm có Id lớn hơn afterId, theo thứ tự Id. Duyệt tới đâu đọc tới đó.</summary>
    public IEnumerable<Product> ReadAfter(int afterId)
    {
        try
        {
            for (var i = Math.Max(afterId, 0); ; i++)
            {
                Product row;
                lock (_gate) { if (i >= _items.Count) yield break; row = _items[i]; }
                Interlocked.Increment(ref _rowsRead);
                yield return row;
            }
        }
        finally { AfterRead?.Invoke(); }
    }

    public void ChangePrice(int id, decimal price)
    {
        lock (_gate) { _items[id - 1] = _items[id - 1] with { Price = price }; _version++; }
    }

    /// <summary>Chạy ngay sau khi một lần đọc kết thúc. Bộ chấm dùng nó để giả lập người khác đổi giá.</summary>
    public Action? AfterRead { get; set; }
}
`,
          starter: cs`public static class CatalogApi
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/products", (CatalogStore store) => Results.Ok(store.ReadAfter(0).ToList()));
    }
}
`,
          tests: cs`using System.Text;
using System.Text.Json;

static Task<LabWeb> Start(CatalogStore store) =>
    LabWeb.StartAsync(b => b.Services.AddSingleton(store), app => CatalogApi.Map(app));

static (List<int> Ids, int? Next) Page(LabResponse r)
{
    Expect.Equal(200, r.Status, "mã trả về");
    var root = r.Json();
    if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("items", out var items) || !root.TryGetProperty("next", out var next))
        throw new ExpectException("Response phải là object có items và next");
    return (items.EnumerateArray().Select(x => x.GetProperty("id").GetInt32()).ToList(), next.ValueKind == JsonValueKind.Null ? null : next.GetInt32());
}

Lab.Check("Đi hết các trang, đủ và không trùng",
    "Đọc dư một dòng để biết còn trang sau hay không. Dựa vào 'trang này đủ limit dòng' sẽ sinh một trang rỗng khi tổng số chia hết cho limit.",
    async () =>
    {
        await using var web = await Start(new CatalogStore(120));
        var seen = new List<int>(); int? next = 0; var pages = 0;
        while (next is not null && pages++ < 10) { var p = Page(await web.GetAsync($"/products?limit=40&after={next}")); seen.AddRange(p.Ids); next = p.Next; }
        Expect.Sequence(Enumerable.Range(1, 120), seen, "các id nhận được");
        Expect.Equal(3, pages, "số trang");
    });

Lab.Check("Mỗi item chỉ có bốn trường, 50 sản phẩm dưới 8.000 byte",
    "Trả thẳng Product là gửi cả mô tả dài lẫn ghi chú nội bộ về nhà cung cấp. Tạo một kiểu riêng cho response.",
    async () =>
    {
        await using var web = await Start(new CatalogStore(200));
        var r = await web.GetAsync("/products");
        Expect.Equal(50, Page(r).Ids.Count, "số item mặc định");
        var names = r.Json().GetProperty("items")[0].EnumerateObject().Select(p => p.Name).Order();
        Expect.Sequence(["id", "name", "price", "thumbnail"], names, "các trường của item");
        Expect.AtMost(8_000, Encoding.UTF8.GetByteCount(r.Body), "số byte của trang đầu");
    });

Lab.Check("Một trang không đọc quá limit + 1 dòng",
    "ToList() trước Take() là đọc hết kho rồi mới cắt. Với database thật, đó là kéo cả bảng về RAM.",
    async () =>
    {
        var store = new CatalogStore(5_000);
        await using var web = await Start(store);
        await web.GetAsync("/products?limit=20&after=100");
        Expect.AtMost(21, store.RowsRead, "số dòng đã đọc");
        Expect.AtLeast(20, store.RowsRead, "số dòng đã đọc");
    });

Lab.Check("limit vô lý được kẹp lại",
    "Tham số từ client là dữ liệu không tin được. limit=1000000 mở lại đúng vấn đề bạn vừa sửa.",
    async () =>
    {
        await using var web = await Start(new CatalogStore(500));
        Expect.Equal(100, Page(await web.GetAsync("/products?limit=1000000")).Ids.Count, "limit=1000000");
        Expect.Equal(1, Page(await web.GetAsync("/products?limit=0")).Ids.Count, "limit=0");
        Expect.Equal(1, Page(await web.GetAsync("/products?limit=-7")).Ids.Count, "limit=-7");
    });

Lab.Check("Có bản mới nhất thì nhận 304, không đọc dòng nào",
    "So ETag trước khi chạm vào dữ liệu. 304 vẫn phải kèm ETag. Cache-Control: no-cache cho phép lưu nhưng bắt hỏi lại.",
    async () =>
    {
        var store = new CatalogStore(200);
        await using var web = await Start(store);
        var first = await web.GetAsync("/products");
        var etag = first.Header("ETag");
        Expect.True(etag is { Length: > 2 }, "Response đầu thiếu ETag");
        Expect.Contains("no-cache", first.Header("Cache-Control"), "Cache-Control");
        var before = store.RowsRead;
        var again = await web.GetAsync("/products", "If-None-Match: " + etag);
        Expect.Equal(304, again.Status, "mã trả về khi chưa có gì đổi");
        Expect.Equal("", again.Body, "thân của 304");
        Expect.Equal(etag, again.Header("ETag"), "ETag trên 304");
        Expect.Equal(before, store.RowsRead, "số dòng đọc thêm");
    });

Lab.Check("Hiểu mọi dạng If-None-Match",
    "Proxy nén thường đổi \"x\" thành W/\"x\", và client có thể gửi nhiều ETag một lúc. Dùng Request.GetTypedHeaders().IfNoneMatch rồi so kiểu yếu.",
    async () =>
    {
        await using var web = await Start(new CatalogStore(60));
        var etag = (await web.GetAsync("/products")).Header("ETag") ?? "\"thieu\"";
        var strong = etag.StartsWith("W/") ? etag[2..] : etag;
        foreach (var value in new[] { "W/" + strong, $"\"cu-1\", {strong}", $"\"cu-1\",W/{strong}", "*" })
            Expect.Equal(304, (await web.GetAsync("/products", "If-None-Match: " + value)).Status, $"If-None-Match: {value}");
        Expect.Equal(200, (await web.GetAsync("/products", "If-None-Match: \"cu-1\"")).Status, "ETag cũ");
    });

Lab.Check("Đổi giá là client thấy ngay ở lần hỏi sau",
    "ETag phải đổi theo dữ liệu. Dùng số phiên bản của kho.",
    async () =>
    {
        var store = new CatalogStore(60);
        await using var web = await Start(store);
        var etag = (await web.GetAsync("/products")).Header("ETag");
        store.ChangePrice(1, 777m);
        var r = await web.GetAsync("/products", "If-None-Match: " + etag);
        Expect.Equal(200, r.Status, "mã trả về sau khi đổi giá");
        Expect.Equal(777m, r.Json().GetProperty("items")[0].GetProperty("price").GetDecimal(), "giá mới");
    });

Lab.Check("Giá đổi đúng lúc đang đọc thì client không bị kẹt giá cũ",
    "Đọc dữ liệu xong mới lấy Version thì giá cũ mang nhãn phiên bản mới, và mọi lần hỏi lại đều nhận 304. Lấy Version trước, đọc dữ liệu sau.",
    async () =>
    {
        var store = new CatalogStore(60);
        await using var web = await Start(store);
        store.AfterRead = () => { store.AfterRead = null; store.ChangePrice(1, 555m); };
        var first = await web.GetAsync("/products");
        Expect.Equal(1000m, first.Json().GetProperty("items")[0].GetProperty("price").GetDecimal(), "giá ở lần đọc đầu");
        var second = await web.GetAsync("/products", "If-None-Match: " + first.Header("ETag"));
        Expect.Equal(200, second.Status, "lần hỏi lại sau khi giá đổi");
        Expect.Equal(555m, second.Json().GetProperty("items")[0].GetProperty("price").GetDecimal(), "giá mới");
    });

Lab.Done();
`,
          solution: cs`using Microsoft.Net.Http.Headers;

public sealed record ProductRow(int Id, string Name, decimal Price, string Thumbnail);
public sealed record ProductPage(IReadOnlyList<ProductRow> Items, int? Next);

public static class CatalogApi
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/products", (HttpContext http, CatalogStore store, int limit = 50, int after = 0) =>
        {
            // Lấy phiên bản TRƯỚC khi đọc. Dữ liệu đổi giữa chừng thì cùng lắm client tải thừa một lần.
            var etag = new EntityTagHeaderValue($"\"products-v1-{store.Version}\"");
            http.Response.GetTypedHeaders().ETag = etag;
            http.Response.Headers.CacheControl = "no-cache";
            if (Matches(http.Request, etag)) return Results.StatusCode(StatusCodes.Status304NotModified);

            limit = Math.Clamp(limit, 1, 100);
            var rows = store.ReadAfter(after)
                .Take(limit + 1)
                .Select(p => new ProductRow(p.Id, p.Name, p.Price, p.Thumbnail))
                .ToList();
            var more = rows.Count > limit;
            if (more) rows.RemoveAt(limit);
            return Results.Ok(new ProductPage(rows, more ? rows[^1].Id : null));
        });
    }

    private static bool Matches(HttpRequest request, EntityTagHeaderValue current) =>
        request.GetTypedHeaders().IfNoneMatch.Any(known =>
            known.Equals(EntityTagHeaderValue.Any) || known.Compare(current, useStrongComparison: false));
}
`,
          hints: [
            "Thứ tự trong handler quyết định phần lớn điểm: lấy `Version`, gắn header, so `If-None-Match`, rồi mới đọc `limit + 1` dòng. `request.GetTypedHeaders().IfNoneMatch` cho bạn danh sách ETag đã parse, `Compare(…, useStrongComparison: false)` so kiểu yếu.",
          ],
          debrief: "ETag trong lời giải có chữ `v1`: khi bạn thêm trường vào response, dữ liệu không đổi nhưng hình dạng đổi, nên phải tăng số này để client không giữ bản thiếu trường. Danh sách này phân trang theo `Id` vì sản phẩm sắp theo id. Sắp theo thời gian thì cần thêm cột phá hòa, bài keyset ở module EF Core làm kỹ chuyện đó.",
        },
      ],
      recall: [
        {
          q: "Hai instance sau load balancer cùng trả ETag băm bằng `string.GetHashCode()`. Client thấy gì?",
          options: [
            { t: "Lúc 304, lúc 200 tùy rơi vào instance nào", ok: true, why: "Hash của string có hạt giống ngẫu nhiên theo process. Cùng nội dung, hai instance cho hai ETag, nên chỉ khớp khi tình cờ gặp lại đúng máy." },
            { t: "Luôn 304 vì nội dung giống nhau", why: "Đúng nếu ETag tính bằng SHA-256 hoặc số phiên bản. `GetHashCode` của string thì mỗi process một khác." },
            { t: "Lỗi 412 vì ETag không khớp", why: "412 dành cho `If-Match` khi ghi. Với `If-None-Match` trên GET, không khớp chỉ đơn giản là nhận 200." },
            { t: "Nhận dữ liệu của instance khác", why: "ETag chỉ quyết định có tải lại hay không. Dữ liệu trả về vẫn đúng, chỉ tốn thêm." },
          ],
        },
        {
          q: "Endpoint nội bộ trả 200 MB báo cáo, không phân trang được vì bên nhận cần đủ. RAM server tăng vọt mỗi lần gọi. Thay đổi nào đúng nhất?",
          options: [
            { t: "Trả `IAsyncEnumerable<Row>` đọc từ query không tracking", ok: true, why: "Dữ liệu đi từ database ra response từng phần, RAM không phụ thuộc số dòng." },
            { t: "Bật nén Brotli mức cao cho endpoint đó", why: "Giảm băng thông nhưng danh sách 200 MB vẫn nằm trong RAM trước khi nén, và CPU tăng mạnh." },
            { t: "Dùng source generator của System.Text.Json", why: "Serialize rẻ hơn, còn danh sách trong bộ nhớ vẫn lớn như cũ." },
            { t: "Gắn ETag để lần sau trả 304", why: "Có ích khi báo cáo được hỏi lại nhiều lần mà không đổi. Lần dựng đầu tiên vẫn ngốn RAM như cũ." },
          ],
        },
      ],
    },

    "s-gc-container": {
      can: "Từ metric và GC log của một pod, nói đúng cú giật latency và vụ OOMKilled do đâu, và chỉnh cấu hình mà không làm nặng thêm.",
      master: ["M1", "M4"],
      minutes: 60,
      sections: [
        {
          h: ".NET nhìn container thế nào",
          p: [
            ".NET đọc giới hạn cgroup. Giới hạn bộ nhớ của container được coi là toàn bộ RAM của máy. Nếu bạn không đặt gì, GC heap có trần cứng là 75% giới hạn đó (tối thiểu 20 MB). Với 1 GiB, trần là 768 MiB.",
            "Trần này chỉ tính bộ nhớ của GC. Thread stack, code đã JIT, buffer native, thư viện native nằm ngoài. Kernel thì tính tổng. Vượt tổng là process bị giết ngay, không có exception, không có log .NET. Đó là OOMKilled.",
          ],
        },
        {
          h: "Hai kiểu hết bộ nhớ",
          table: {
            head: ["Dấu hiệu", "Ai ra tay", "Đi tìm ở đâu"],
            rows: [
              ["`OutOfMemoryException` trong log", "GC, vì heap chạm trần cứng", "Object managed: `dotnet-gcdump`"],
              ["Pod chết, exit code 137, `OOMKilled`", "Kernel, vì tổng vượt limit", "So working set với GC committed. Phần chênh là native"],
              ["Pod chậm dần, gen2 dày lên", "Chưa ai, nhưng sắp", "Memory load gần 90%: GC chuyển sang dọn mạnh tay hơn"],
            ],
          },
          after: ["Dòng cuối giải thích được nhiều cú giật. Mặc định khi bộ nhớ dùng tới khoảng 90% giới hạn, GC ưu tiên gen2 đầy đủ có dồn nén, loại dừng toàn bộ thread. Trong container, bộ nhớ native cũng đẩy con số 90% này lên."],
        },
        {
          h: "Server GC, Workstation GC và DATAS",
          p: [
            "Project ASP.NET Core mặc định bật Server GC: mỗi CPU logic một heap và một thread GC, throughput cao, đổi lại dùng nhiều bộ nhớ hơn. Máy hoặc container chỉ có 1 CPU logic thì runtime luôn dùng Workstation GC, bất kể cấu hình.",
            "DATAS có từ .NET 8 và bật mặc định với Server GC từ .NET 9. Nó bắt đầu với một heap rồi thêm bớt theo tải, để kích thước heap đi theo lượng dữ liệu sống. Nhờ vậy nhiều lời khuyên cũ kiểu “pod nhỏ thì đổi sang Workstation” phải đo lại trước khi áp dụng.",
          ],
        },
        {
          h: "Các nút chỉnh và cái bẫy hệ 16",
          table: {
            head: ["Cấu hình", "Dùng khi"],
            rows: [
              ["`DOTNET_GCHeapHardLimitPercent`", "Thư viện native cần nhiều hơn 25% còn lại"],
              ["`DOTNET_gcServer=0`", "Đã đo và Workstation cho p99 hoặc bộ nhớ tốt hơn"],
              ["`DOTNET_GCHeapCount`", "Muốn cố định số heap của Server GC"],
              ["`DOTNET_GCConserveMemory`", "Heap phân mảnh, chấp nhận GC dày hơn để gọn hơn"],
            ],
          },
          after: ["Giá trị số trong **biến môi trường được đọc theo hệ 16**. `DOTNET_GCHeapHardLimitPercent=50` là 0x50, tức 80%. Muốn 50% phải ghi `32`. Trong `runtimeconfig.json` thì ngược lại, số là hệ 10. Kiểm giá trị thật bằng `GC.GetConfigurationVariables()`."],
        },
        {
          h: "CPU limit cũng làm GC chậm",
          p: [
            "CPU limit hoạt động theo quota: mỗi 100 ms container được dùng một số mili giây CPU. Hết quota thì mọi thread dừng tới chu kỳ sau. Nếu GC đang giữ các thread ở điểm dừng mà bị cắt quota, một lần dừng 40 ms kéo thành hơn 100 ms.",
            "Vì vậy xem kèm `container_cpu_cfs_throttled_periods_total` khi điều tra cú giật. Tỷ lệ chu kỳ bị cắt gần 0 thì loại được giả thuyết này.",
          ],
        },
      ],
      fix: {
        title: "Đo và khai báo rõ ràng",
        lang: "yaml",
        code: `# Đo trong pod đang chạy
#   dotnet-counters monitor -p 1 --counters System.Runtime
#   dotnet-trace collect -p 1 --profile gc-collect --duration 00:02:00
#   dotnet-gcdump collect -p 1

resources:
  requests: { cpu: "1", memory: 1Gi }
  limits:   { cpu: "2", memory: 1Gi }
env:
  # Hệ 16: 0x3C = 60. Chừa 40% cho native, thread stack và code đã JIT
  - name: DOTNET_GCHeapHardLimitPercent
    value: "3C"`,
        why: [
          "Đặt request bằng limit cho bộ nhớ để pod không bị lấy lại RAM khi node chật.",
          "Hạ trần heap khiến GC dọn sớm hơn, và nếu heap thật sự phình thì bạn nhận `OutOfMemoryException` có stack trace thay cho một pod biến mất.",
        ],
      },
      mistakes: [
        { wrong: "Thấy OOMKilled thì tăng limit gấp đôi rồi đóng ticket.", right: "Nếu có rò rỉ native, limit gấp đôi chỉ đổi giờ chết. So working set với GC committed theo thời gian trước đã." },
        { wrong: "Gọi `GC.Collect()` định kỳ để giữ bộ nhớ thấp.", right: "Mỗi lần gọi là một gen2 do bạn tự tạo. Tìm chỗ cấp phát mảng lớn và chỗ quên `Dispose`." },
        { wrong: "Kết luận từ trung bình: thời gian dừng vì GC chỉ 0,6%, vậy GC vô can.", right: "Trung bình thấp vẫn có thể gồm vài lần dừng 270 ms. Đối chiếu từng cú giật p99 với từng lần dừng." },
      ],
      followUp: "Working set gồm GC heap cộng mọi thứ còn lại. Phần 400 MB nằm ở: thread stack của vài trăm thread, code đã JIT và metadata, buffer của socket và TLS, bộ nhớ cấp phát bởi thư viện native (ảnh, PDF, nén, driver), và phần arena của glibc malloc chưa trả về hệ điều hành. Cách tìm: lấy `dotnet.process.memory.working_set` trừ GC committed theo thời gian. Phần chênh đứng yên là chi phí nền, phần chênh tăng đều là rò rỉ. Tăng đều thì xem số thread, rồi xem `/proc/1/smaps_rollup`, rồi rà các kiểu bọc handle native mà code quên `Dispose`. `dotnet-gcdump` không thấy bộ nhớ native, nhưng cho thấy số lượng object managed bọc nó.",
      sources: [
        { t: "Cấu hình GC của .NET: heap hard limit, DATAS, quy tắc hệ 16", u: "https://learn.microsoft.com/dotnet/core/runtime-config/garbage-collector" },
        { t: "Workstation và Server GC", u: "https://learn.microsoft.com/dotnet/standard/garbage-collection/workstation-server-gc" },
      ],
      practice: [
        {
          type: "steps",
          title: "Pod ảnh sản phẩm chết lúc 12:20",
          minutes: 30,
          brief: [
            "Service ảnh sản phẩm chạy .NET 10 trên Kubernetes. Trung bình ổn, nhưng từ khoảng 10 giờ sáng p99 giật lên 300 ms vài phút một lần. 12:20 pod bị OOMKilled, trong log .NET không có exception nào.",
            "Bạn được mở tối đa 5 trong 6 bằng chứng. Ghi lại các con số, các câu sau cần tới.",
          ],
          budget: 5,
          evidence: [
            {
              id: "pod",
              title: "Cấu hình pod và GC lúc khởi động",
              key: true,
              body: `resources.limits: cpu "2", memory 1Gi (1.024 MiB)
Biến môi trường DOTNET_*: không có
GC.GetConfigurationVariables():
  ServerGC = True
  GCDynamicAdaptationMode = 1
  GCHeapHardLimit: không ai đặt`,
            },
            {
              id: "timeline",
              title: "Metric theo phút, 10:01 tới 10:05",
              key: true,
              body: `phút    p99      dừng vì GC   gen2   cấp phát LOH
10:01    42 ms     180 ms      0        4 MB
10:02   318 ms     610 ms      2      236 MB
10:03    45 ms     170 ms      0        2 MB
10:04   301 ms     590 ms      2      228 MB
10:05    44 ms     175 ms      0        3 MB`,
            },
            {
              id: "memory",
              title: "Bộ nhớ của process theo thời gian (MiB)",
              key: true,
              body: `                         08:00   10:00   12:19
GC committed               410     545     598
code đã JIT, assembly       88      92      92
thread stack                14      16      17
thư viện ảnh native         40     288     314
tổng (working set)         552     941   1.021`,
            },
            {
              id: "gclog",
              title: "GC trace quanh 10:02 và 10:04",
              key: true,
              body: `10:02:14.220  gen2  chặn toàn bộ, có dồn nén  lý do: cấp phát LOH   memory load 92%  dừng 271 ms
10:02:41.905  gen2  chặn toàn bộ, có dồn nén  lý do: cấp phát LOH   memory load 92%  dừng 264 ms
10:04:08.110  gen2  chặn toàn bộ, có dồn nén  lý do: cấp phát LOH   memory load 92%  dừng 259 ms
10:04:39.310  gen2  chặn toàn bộ, có dồn nén  lý do: cấp phát LOH   memory load 92%  dừng 256 ms
Các lần gen0 và gen1: dừng 2 tới 6 ms
Nơi cấp phát LOH nhiều nhất: ThumbnailService.RenderAsync, MemoryStream.ToArray()
Số object SKBitmap còn sống: 08:00 có 12, 10:00 có 1.460`,
            },
            {
              id: "cpu",
              title: "CPU và throttling của container",
              body: `CPU trung bình: 0,6 core trên limit 2
Chu kỳ bị cắt quota 10:00 tới 10:05: 3 trên 3.000 (0,1%)
Các lần bị cắt: 10:00:12, 10:03:30, 10:04:55`,
            },
            {
              id: "deps",
              title: "Latency của Redis và blob storage",
              body: `Redis p99: 1,8 đến 2,3 ms, phẳng suốt buổi sáng
Blob storage p99: 38 đến 44 ms, phẳng suốt buổi sáng`,
            },
          ],
          steps: [
            {
              kind: "number",
              q: "GC heap của pod này có trần cứng bao nhiêu MiB?",
              unit: "MiB",
              answer: 768,
              tolerance: 1,
              why: "Không ai đặt gì nên trần mặc định là 75% giới hạn container: 1.024 × 0,75 = 768 MiB.",
              traps: [
                { value: 1024, tolerance: 1, why: "Đó là giới hạn của kernel cho cả process. GC tự chừa lại một phần cho bộ nhớ ngoài heap." },
                { value: 598, tolerance: 1, why: "Đó là phần heap đã dùng lúc 12:19, chưa phải trần." },
              ],
            },
            {
              kind: "number",
              q: "Ngay trước khi pod chết, bao nhiêu MiB nằm ngoài GC heap?",
              unit: "MiB",
              answer: 423,
              tolerance: 2,
              why: "1.021 − 598 = 423 MiB, gồm 92 code, 17 thread stack và 314 của thư viện ảnh native.",
              traps: [
                { value: 253, tolerance: 2, why: "1.021 − 768 lấy trần của heap thay cho phần heap thật sự đã dùng." },
                { value: 314, tolerance: 1, why: "Đó mới là phần của thư viện ảnh. Code đã JIT và thread stack cũng nằm ngoài heap." },
              ],
            },
            {
              kind: "one",
              q: "Vì sao log .NET không có `OutOfMemoryException`?",
              options: [
                { t: "Heap chưa chạm trần 768 MiB; kernel giết process vì tổng chạm 1.024", ok: true, why: "GC mới dùng 598 MiB nên nó vẫn thấy còn chỗ. Tổng của cả process mới là thứ kernel tính." },
                { t: "Có `OutOfMemoryException`, nhưng logger không kịp ghi ra trước khi chết", why: "Exception này chỉ sinh ra khi GC không cấp thêm được. Heap còn cách trần 170 MiB." },
                { t: "Server GC không ném exception này, chỉ Workstation GC mới ném", why: "Cả hai đều ném khi chạm trần cứng. Loại GC không liên quan." },
                { t: "Middleware bắt exception đó rồi trả 500 cho client", why: "Nếu vậy process vẫn sống và log vẫn có dòng lỗi. Ở đây pod biến mất." },
              ],
            },
            {
              kind: "number",
              q: "Từ 10:01 tới hết 10:05, thời gian dừng vì GC chiếm bao nhiêu phần trăm?",
              unit: "%",
              answer: 0.575,
              tolerance: 0.03,
              why: "180 + 610 + 170 + 590 + 175 = 1.725 ms trên 5 phút = 300.000 ms, tức 0,575%. Trung bình rất đẹp trong khi p99 giật 300 ms: tỷ lệ trung bình không thấy được vài lần dừng dài.",
              traps: [
                { value: 2.875, tolerance: 0.1, why: "Bạn chia cho 60.000 ms. Năm phút là 300.000 ms." },
                { value: 1.02, tolerance: 0.03, why: "Đó là tỷ lệ của riêng phút 10:02 (610 trên 60.000)." },
              ],
            },
            {
              kind: "one",
              q: "Chuỗi nguyên nhân nào giải thích được cả cú giật lẫn vụ OOMKilled?",
              options: [
                { t: "Bitmap native không được giải phóng, bộ nhớ chạm 90%, GC phải dồn nén", ok: true, why: "1.460 SKBitmap còn sống giữ 288 MiB native, đẩy memory load lên 92%. Từ đó mỗi lần cấp phát mảng LOH kéo theo một gen2 chặn toàn bộ khoảng 270 ms. Phần native tiếp tục tăng tới khi kernel ra tay." },
                { t: "CPU limit 2 core quá thấp, container bị cắt quota giữa lúc GC đang chạy", why: "Chỉ 0,1% chu kỳ bị cắt, và giờ bị cắt không trùng với hai cú giật." },
                { t: "DATAS giảm số heap xuống còn một nên GC không theo kịp tốc độ cấp phát", why: "Các lần gen0 và gen1 chỉ dừng 2 tới 6 ms. Vấn đề nằm ở gen2 có dồn nén khi bộ nhớ gần đầy." },
                { t: "Blob storage chậm theo đợt, request dồn lại làm heap và số thread tăng", why: "Latency của blob phẳng cả buổi sáng, và thread stack chỉ tăng 3 MiB." },
              ],
            },
            {
              kind: "number",
              q: "Một đồng nghiệp muốn chừa chỗ cho native nên đặt biến môi trường `DOTNET_GCHeapHardLimitPercent=50`. Trần heap thật sự thành bao nhiêu MiB?",
              unit: "MiB",
              answer: 819,
              tolerance: 1,
              why: "Biến môi trường được đọc theo hệ 16: 0x50 = 80, nên trần là 1.024 × 0,8 = 819 MiB. Trần cao hơn cả mặc định, ngược với ý định. Muốn 50% phải ghi `32`.",
              traps: [
                { value: 512, tolerance: 1, why: "Đúng nếu số được đọc theo hệ 10, như trong `runtimeconfig.json`. Biến môi trường thì khác." },
                { value: 768, tolerance: 1, why: "Đó là mặc định khi không đặt gì. Biến này có hiệu lực, chỉ là không ra giá trị bạn nghĩ." },
              ],
            },
            {
              kind: "many",
              q: "Chọn những việc cần làm trong tuần này.",
              options: [
                { t: "Bọc `SKBitmap` bằng `using` trên mọi đường ra, kể cả khi lỗi", ok: true, why: "Đây là nguồn của 274 MiB native tăng thêm. GC không biết một object managed nhỏ đang giữ vài trăm KB native." },
                { t: "Ghi ảnh thẳng ra response stream thay cho `ToArray()`", ok: true, why: "Bỏ được khoảng 230 MB LOH trong các phút cao điểm, là thứ kích hoạt gen2." },
                { t: "Cảnh báo khi working set trừ GC committed tăng đều", ok: true, why: "Đây là tín hiệu sớm của rò rỉ native, thấy được từ 10 giờ, trước khi pod chết hơn hai tiếng." },
                { t: "Tăng limit bộ nhớ lên 2 GiB để khỏi chết", why: "Phần native tăng đều. Limit gấp đôi chỉ dời giờ chết, và trần heap cũng tăng theo." },
                { t: "Tắt DATAS vì nó gây ra các lần gen2", why: "Trace ghi rõ lý do là cấp phát LOH khi memory load 92%. Không có bằng chứng nào chỉ vào DATAS." },
              ],
              why: "Hai việc đầu bỏ nguyên nhân, việc thứ ba để lần sau biết trước. Cấu hình GC chưa cần đổi gì.",
            },
          ],
          debrief: "Hai triệu chứng tưởng như riêng rẽ có chung một gốc: quên `Dispose` một object native. Thứ tự điều tra nên nhớ: so working set với GC committed để biết đi về phía managed hay native, đối chiếu từng cú giật với từng lần dừng, đọc lý do của lần GC đó, rồi mới nghĩ tới cấu hình.",
        },
      ],
      recall: [
        {
          q: "Pod limit 1 CPU, project web bật `ServerGarbageCollection=true`. Runtime dùng loại GC nào?",
          options: [
            { t: "Workstation GC, vì chỉ có một CPU logic", ok: true, why: "Server GC cần nhiều CPU để dọn song song. Với một CPU, runtime luôn dùng Workstation bất kể cấu hình." },
            { t: "Server GC với đúng một heap", why: "Nghe hợp lý, nhưng tài liệu nói rõ một CPU logic thì luôn là Workstation." },
            { t: "Server GC, số heap theo số core của node", why: ".NET nhìn CPU limit của container chứ không phải số core của máy chủ bên dưới." },
            { t: "Không khởi động được vì cấu hình mâu thuẫn", why: "Cấu hình đó chỉ bị bỏ qua, không có lỗi nào." },
          ],
        },
        {
          q: "Working set tăng đều 40 MiB mỗi giờ, GC committed đứng yên ở 300 MiB, số thread không đổi. Bước tiếp theo hợp lý nhất?",
          options: [
            { t: "Tìm object bọc tài nguyên native mà không ai `Dispose`", ok: true, why: "Heap đứng yên và thread đứng yên thì phần tăng nằm ở bộ nhớ native. Đếm các kiểu bọc handle trong gcdump để tìm manh mối." },
            { t: "Lấy `dotnet-gcdump` tìm collection tĩnh phình to", why: "Collection tĩnh phình thì GC committed phải tăng theo. Ở đây nó không đổi." },
            { t: "Hạ `GCHeapHardLimitPercent` để ép GC dọn sớm", why: "GC không đang giữ phần tăng thêm. Ép heap nhỏ lại không giải phóng được bộ nhớ native." },
            { t: "Chuyển sang Workstation GC cho gọn bộ nhớ", why: "Có thể giảm phần nền vài chục MiB, nhưng tốc độ rò rỉ 40 MiB mỗi giờ vẫn như cũ." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-senior-performance",
    title: "Báo cáo doanh thu trong ngân sách",
    goal: "Đưa một endpoint báo cáo từ hàng chục MB cấp phát mỗi lần gọi về dưới một ngân sách ghi rõ, rồi review một PR tối ưu do AI viết và chặn được lỗi nguy hiểm trong đó.",
    master: ["M1", "M5"],
    minutes: 110,
    brief: [
      "Mỗi cửa hàng ghi giao dịch vào log tháng. Ban giám đốc mở báo cáo doanh thu theo cửa hàng, và mỗi lần mở là service giật.",
      "Phần 1 viết lại endpoint với ngân sách cấp phát và số byte. Phần 2 review code tối ưu của người khác.",
    ],
    parts: [
      {
        type: "csharp",
        requires: "web",
        title: "Viết lại GET /reports/{month}",
        minutes: 80,
        brief: [
          "`SaleLog.Open(month)` trả về một stream UTF-8. Mỗi dòng: `thời điểm,cửa hàng,đơn giá,số lượng`, ví dụ `2026-11-03T08:15:00Z,Huế-01,125000.50,4`, kết thúc bằng `\\n`. Mỗi lần đọc stream trả về một đoạn dài ngắn tùy ý.",
          "Trả về `{ \"month\": \"2026-11\", \"rows\": [{ \"store\", \"orders\", \"revenue\" }], \"skipped\": 0 }`. `rows` sắp theo tên cửa hàng, so sánh Ordinal. `orders` là số dòng, `revenue` là tổng đơn giá nhân số lượng.",
          "- Dòng không đọc được thì cộng vào `skipped`, báo cáo vẫn trả về. Dòng hợp lệ có đúng bốn cột, thời điểm đọc được, tên cửa hàng từ 1 tới 64 ký tự, đơn giá và số lượng không âm.",
          "- `month` sai dạng `yyyy-MM` thì 400. Tháng không có log thì 404.",
          "- Có ETag. Log chưa đổi thì trả 304 mà không mở log. Log có thể được ghi thêm trong lúc bạn đang đọc.",
          "- Stream luôn được đóng.",
          "- Ngân sách với 30.000 dòng, 40 cửa hàng: mỗi request cấp phát không quá 256 KB trên toàn process, response không quá 4 KB.",
        ],
        given: cs`using System.Collections.Concurrent;

public sealed class SaleLog
{
    private readonly ConcurrentDictionary<string, (byte[] Data, long Version)> _months = new();
    private int _opened, _closed;

    /// <summary>Số lần Open đã được gọi, và số stream đã được đóng.</summary>
    public int Opened => Volatile.Read(ref _opened);
    public int Closed => Volatile.Read(ref _closed);

    /// <summary>Chạy ngay sau khi một stream được đọc hết. Bộ chấm dùng nó để giả lập log được ghi thêm.</summary>
    public Action? AfterRead { get; set; }

    /// <summary>Phiên bản của log tháng, tăng mỗi lần có ghi thêm. Null khi tháng đó chưa có log.</summary>
    public long? Version(string month) => _months.TryGetValue(month, out var m) ? m.Version : null;

    public void Append(string month, string text) => _months.AddOrUpdate(month,
        _ => (System.Text.Encoding.UTF8.GetBytes(text), 1),
        (_, old) => ([.. old.Data, .. System.Text.Encoding.UTF8.GetBytes(text)], old.Version + 1));

    /// <summary>Mở log để đọc từ đầu. Người gọi phải đóng stream.</summary>
    public Stream Open(string month)
    {
        Interlocked.Increment(ref _opened);
        return new Source(_months[month].Data, this);
    }

    // Giống socket: mỗi lần đọc trả về một đoạn dài ngắn khác nhau, không cho tua lại
    private sealed class Source(byte[] data, SaleLog owner) : Stream
    {
        private int _at, _turn; private bool _done, _closed;
        public override int Read(Span<byte> buffer)
        {
            var size = Math.Min(Math.Min(700 + _turn++ % 13 * 97, buffer.Length), data.Length - _at);
            data.AsSpan(_at, size).CopyTo(buffer);
            _at += size;
            if (size == 0 && buffer.Length > 0 && !_done) { _done = true; owner.AfterRead?.Invoke(); }
            return size;
        }
        public override int Read(byte[] buffer, int offset, int count) => Read(buffer.AsSpan(offset, count));
        public override ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken ct = default) { ct.ThrowIfCancellationRequested(); return new(Read(buffer.Span)); }
        public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken ct) => Task.FromResult(Read(buffer.AsSpan(offset, count)));
        protected override void Dispose(bool disposing) { if (!_closed) { _closed = true; Interlocked.Increment(ref owner._closed); } base.Dispose(disposing); }
        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override void Flush() { }
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }
}
`,
        starter: cs`using System.Globalization;

public static class ReportApi
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/reports/{month}", async (string month, SaleLog log) =>
        {
            var reader = new StreamReader(log.Open(month));
            var text = await reader.ReadToEndAsync();
            var sales = text.Split('\n').Where(l => l != "").Select(l => l.Split(',')).ToList();
            var rows = sales.GroupBy(c => c[1]).OrderBy(g => g.Key).Select(g => new
            {
                store = g.Key,
                orders = g.Count(),
                revenue = g.Sum(c => decimal.Parse(c[2], CultureInfo.InvariantCulture) * int.Parse(c[3])),
            });
            return Results.Ok(new { month, rows, skipped = 0 });
        });
    }
}
`,
        tests: cs`using System.Text;
using System.Text.Json;

const string Nov = "2026-11";
static Task<LabWeb> Start(SaleLog log) => LabWeb.StartAsync(b => b.Services.AddSingleton(log), app => ReportApi.Map(app));
static List<(string Store, int Orders, decimal Revenue)> Rows(LabResponse r)
{
    Expect.Equal(200, r.Status, "mã trả về");
    return r.Json().GetProperty("rows").EnumerateArray().Select(x => (x.GetProperty("store").GetString()!, x.GetProperty("orders").GetInt32(), x.GetProperty("revenue").GetDecimal())).ToList();
}

Lab.Check("Tổng đúng, sắp đúng, tên có dấu vẫn nguyên",
    "Tìm ký tự xuống dòng trên byte rồi mới đổi sang chữ. Đổi từng đoạn byte sang chuỗi sẽ làm hỏng chữ có dấu bị cắt đôi.",
    async () =>
    {
        var log = new SaleLog();
        log.Append(Nov, "2026-11-03T08:15:00Z,Huế-01,125000.50,4\n2026-11-03T09:00:00Z,HN-02,10000,1\n2026-11-04T09:00:00Z,Huế-01,1000,2\n");
        await using var web = await Start(log);
        var r = await web.GetAsync("/reports/2026-11");
        Expect.Sequence([("HN-02", 1, 10_000m), ("Huế-01", 2, 502_002m)], Rows(r), "các dòng báo cáo");
        Expect.Equal(Nov, r.Json().GetProperty("month").GetString(), "month");
    });

Lab.Check("Khối đọc cắt ngang ở đâu cũng không sai số",
    "Stream trả về đoạn dài ngắn tùy ý. Phần dở dang phải được ghép với lần đọc sau.",
    async () =>
    {
        var log = new SaleLog();
        var sb = new StringBuilder();
        for (var i = 1; i <= 5_000; i++) sb.Append($"2026-11-03T08:15:00Z,Cần Thơ-{i % 7},{i},2\n");
        log.Append(Nov, sb.ToString());
        await using var web = await Start(log);
        var rows = Rows(await web.GetAsync("/reports/2026-11"));
        Expect.Equal(7, rows.Count, "số cửa hàng");
        Expect.Equal(5_000, rows.Sum(x => x.Orders), "tổng số đơn");
        Expect.Equal(25_005_000m, rows.Sum(x => x.Revenue), "tổng doanh thu");
    });

Lab.Check("Dòng hỏng được đếm, báo cáo vẫn trả về",
    "Dùng TryParse và kiểm xong cả dòng rồi mới cộng. Một dòng hỏng mà làm cả báo cáo trả 500 là lỗi nặng hơn chính dòng đó.",
    async () =>
    {
        var log = new SaleLog();
        log.Append(Nov, "2026-11-03T08:15:00Z,A,100,1\nrác\n2026-11-03T08:15:00Z,A,abc,1\n2026-11-03T08:15:00Z,A,100\n2026-11-03T08:15:00Z,A,100,1,thừa\nhôm qua,A,100,1\n2026-11-03T08:15:00Z,,100,1\n2026-11-03T08:15:00Z,A,-5,1\n2026-11-03T08:15:00Z,A,100,-1\n2026-11-03T08:15:00Z," + new string('x', 65) + ",1,1\n2026-11-03T08:15:00Z,A,100,1");
        await using var web = await Start(log);
        var r = await web.GetAsync("/reports/2026-11");
        Expect.Sequence([("A", 2, 200m)], Rows(r), "các dòng báo cáo");
        Expect.Equal(9, r.Json().GetProperty("skipped").GetInt32(), "skipped");
    });

Lab.Check("Tháng sai dạng là 400, tháng chưa có log là 404",
    "Kiểm tham số trước khi mở log. Exception từ kho dữ liệu không được biến thành 500 cho lỗi của người gọi.",
    async () =>
    {
        await using var web = await Start(new SaleLog());
        foreach (var bad in new[] { "abc", "2026-13", "2026-1", "202611" }) Expect.Equal(400, (await web.GetAsync("/reports/" + bad)).Status, bad);
        Expect.Equal(404, (await web.GetAsync("/reports/2020-01")).Status, "tháng chưa có log");
    });

Lab.Check("Log chưa đổi thì 304 và không mở log",
    "Hỏi Version trước, so ETag, khớp thì dừng luôn ở đó.",
    async () =>
    {
        var log = new SaleLog();
        log.Append(Nov, "2026-11-03T08:15:00Z,A,100,1\n");
        await using var web = await Start(log);
        var etag = (await web.GetAsync("/reports/2026-11")).Header("ETag");
        Expect.True(etag is { Length: > 2 }, "Thiếu ETag");
        var opened = log.Opened;
        var again = await web.GetAsync("/reports/2026-11", "If-None-Match: W/" + (etag!.StartsWith("W/") ? etag[2..] : etag));
        Expect.Equal(304, again.Status, "mã trả về");
        Expect.Equal(opened, log.Opened, "số lần mở log");
    });

Lab.Check("Log được ghi thêm lúc đang đọc thì lần sau vẫn nhận số mới",
    "Lấy phiên bản sau khi đọc xong là gắn nhãn mới cho số liệu cũ. Người xem sẽ kẹt ở báo cáo thiếu.",
    async () =>
    {
        var log = new SaleLog();
        log.Append(Nov, "2026-11-03T08:15:00Z,A,100,1\n");
        log.AfterRead = () => { log.AfterRead = null; log.Append(Nov, "2026-11-03T08:16:00Z,A,50,1\n"); };
        await using var web = await Start(log);
        var first = await web.GetAsync("/reports/2026-11");
        var second = await web.GetAsync("/reports/2026-11", "If-None-Match: " + first.Header("ETag"));
        Expect.Sequence([("A", 2, 150m)], Rows(second), "báo cáo ở lần hỏi sau");
    });

Lab.Check("Stream nào mở ra cũng được đóng",
    "Với log thật, mỗi stream là một file handle hoặc một kết nối. Dùng await using.",
    async () =>
    {
        var log = new SaleLog();
        log.Append(Nov, "2026-11-03T08:15:00Z,A,100,1\nrác\n");
        await using var web = await Start(log);
        for (var i = 0; i < 3; i++) await web.GetAsync("/reports/2026-11");
        Expect.AtLeast(3, log.Opened, "số stream đã mở");
        Expect.Equal(log.Opened, log.Closed, "số stream đã đóng");
    });

Lab.Check("30.000 dòng: mỗi request cấp phát không quá 256 KB, response không quá 4 KB",
    "Ngân sách này chỉ vừa khi không có object nào sinh ra theo từng dòng: không Split, không ReadLine, không ToString cho tên cửa hàng. PipeReader giữ hộ bộ đệm và phần dở dang.",
    async () =>
    {
        var log = new SaleLog();
        var sb = new StringBuilder();
        for (var i = 0; i < 30_000; i++) sb.Append($"2026-11-{i % 28 + 1:00}T08:15:00Z,Đà Nẵng-{i % 40:00},{i % 900 + 100}.50,{i % 5 + 1}\n");
        log.Append(Nov, sb.ToString());
        await using var web = await Start(log);
        for (var i = 0; i < 5; i++) Expect.Equal(40, Rows(await web.GetAsync("/reports/2026-11")).Count, "số cửa hàng");
        var best = long.MaxValue; var size = 0;
        for (var i = 0; i < 5; i++)
        {
            var before = GC.GetTotalAllocatedBytes(precise: true);
            var r = await web.GetAsync("/reports/2026-11");
            best = Math.Min(best, GC.GetTotalAllocatedBytes(precise: true) - before);
            size = Encoding.UTF8.GetByteCount(r.Body);
        }
        Expect.AtMost(256 * 1024L, best, "số byte cấp phát cho một request");
        Expect.AtMost(4 * 1024, size, "số byte của response");
    }, 30000);

Lab.Done();
`,
        solution: cs`using System.Buffers;
using System.Buffers.Text;
using System.Globalization;
using System.IO.Pipelines;
using System.Text;
using Microsoft.Net.Http.Headers;

public sealed record StoreRow(string Store, int Orders, decimal Revenue);
public sealed record SalesReport(string Month, IReadOnlyList<StoreRow> Rows, int Skipped);

public static class ReportApi
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/reports/{month}", async (string month, HttpContext http, SaleLog log) =>
        {
            if (!DateOnly.TryParseExact(month, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
                return Results.BadRequest(new { error = "month phải có dạng yyyy-MM" });
            if (log.Version(month) is not { } version) return Results.NotFound();

            // Phiên bản lấy trước khi đọc: có ghi thêm giữa chừng thì lần sau người xem tải lại
            var etag = new EntityTagHeaderValue($"\"sales-v1-{version}\"");
            http.Response.GetTypedHeaders().ETag = etag;
            http.Response.Headers.CacheControl = "private, no-cache";
            if (http.Request.GetTypedHeaders().IfNoneMatch.Any(k => k.Equals(EntityTagHeaderValue.Any) || k.Compare(etag, useStrongComparison: false)))
                return Results.StatusCode(StatusCodes.Status304NotModified);

            await using var stream = log.Open(month);
            var totals = new SalesTotals();
            await totals.ReadAsync(stream, http.RequestAborted);
            return Results.Ok(totals.ToReport(month));
        });
    }
}

public sealed class SalesTotals
{
    private const int MaxName = 64;
    private readonly Dictionary<string, (int Orders, decimal Revenue)> _stores = new();
    private int _skipped;

    public async Task ReadAsync(Stream stream, CancellationToken ct)
    {
        var reader = PipeReader.Create(stream, new StreamPipeReaderOptions(leaveOpen: true));
        while (true)
        {
            var result = await reader.ReadAsync(ct);
            var buffer = result.Buffer;
            AddLines(ref buffer, result.IsCompleted);
            reader.AdvanceTo(buffer.Start, buffer.End);   // phần còn lại là dòng dở dang, pipe giữ hộ
            if (result.IsCompleted) break;
        }
        await reader.CompleteAsync();
    }

    private void AddLines(ref ReadOnlySequence<byte> buffer, bool last)
    {
        var reader = new SequenceReader<byte>(buffer);
        while (reader.TryReadTo(out ReadOnlySequence<byte> line, (byte)'\n')) Add(line);
        if (last && !reader.End) { Add(reader.UnreadSequence); reader.AdvanceToEnd(); }
        buffer = buffer.Slice(reader.Position);
    }

    private void Add(ReadOnlySequence<byte> line)
    {
        if (line.IsEmpty) return;
        if (line.IsSingleSegment) { if (!TryAdd(line.FirstSpan)) _skipped++; return; }
        if (line.Length > 512) { _skipped++; return; }
        Span<byte> copy = stackalloc byte[512];   // chỉ dòng nằm vắt qua hai đoạn mới phải chép
        line.CopyTo(copy);
        if (!TryAdd(copy[..(int)line.Length])) _skipped++;
    }

    private bool TryAdd(ReadOnlySpan<byte> line)
    {
        Span<Range> cells = stackalloc Range[5];
        var count = 0;
        foreach (var cell in line.Split((byte)',')) { if (count == 5) return false; cells[count++] = cell; }
        if (count != 4) return false;

        // Dạng 2026-11-03T08:15:00Z
        Span<char> time = stackalloc char[32];
        if (line[cells[0]].Length > time.Length) return false;
        var timeLength = Encoding.UTF8.GetChars(line[cells[0]], time);
        if (!DateTime.TryParse(time[..timeLength], CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal, out _)) return false;

        var rawName = line[cells[1]];
        Span<char> name = stackalloc char[MaxName];
        if (rawName.IsEmpty || !Encoding.UTF8.TryGetChars(rawName, name, out var nameLength)) return false;

        var rawPrice = line[cells[2]];
        if (!Utf8Parser.TryParse(rawPrice, out decimal price, out var used) || used != rawPrice.Length || price < 0) return false;
        var rawQuantity = line[cells[3]];
        if (!Utf8Parser.TryParse(rawQuantity, out int quantity, out used) || used != rawQuantity.Length || quantity < 0) return false;

        var stores = _stores.GetAlternateLookup<ReadOnlySpan<char>>();
        stores.TryGetValue(name[..nameLength], out var sum);
        stores[name[..nameLength]] = (sum.Orders + 1, sum.Revenue + price * quantity);
        return true;
    }

    public SalesReport ToReport(string month) => new(month,
        _stores.OrderBy(s => s.Key, StringComparer.Ordinal).Select(s => new StoreRow(s.Key, s.Value.Orders, s.Value.Revenue)).ToList(), _skipped);
}
`,
        hints: [
          "Làm đúng trước, đo sau: viết một hàm `TryAdd(ReadOnlySpan<byte> line)` và thử nó với dòng hỏng. Sau đó dùng `PipeReader.Create(stream)` cùng `SequenceReader<byte>.TryReadTo` để tách dòng, và `AdvanceTo(đã dùng, đã xem)` để pipe giữ phần dở dang.",
        ],
        debrief: "Lượng cấp phát không còn phụ thuộc số dòng, nên log dài gấp mười cũng chỉ tốn thêm CPU. Bước tiếp theo khi báo cáo được mở nhiều: cache kết quả theo cặp (tháng, phiên bản), vì tháng đã đóng sổ thì không bao giờ đổi nữa. Đặt chính test ngân sách này vào CI: nó sẽ đỏ vào ngày có người thêm một `ToString()` trong vòng lặp.",
      },
      {
        type: "steps",
        title: "Review PR “giảm cấp phát”",
        minutes: 25,
        brief: [
          "Một đồng nghiệp nhờ AI tối ưu phần xuất sao kê. PR ghi: “Cấp phát giảm 97%, benchmark đính kèm”. Test đơn luồng đều xanh.",
          "Tìm các lỗi sẽ lộ ra khi nhiều request chạy cùng lúc, chạy lâu hoặc chạy trên nhiều instance.",
        ],
        code: {
          lang: "csharp",
          text: cs`public sealed class StatementExporter(IStatementStore store)
{
    private readonly ConcurrentDictionary<string, ValueTask<Statement>> _loading = new();

    public async Task<ReadOnlyMemory<byte>> ReadPageAsync(Stream source, CancellationToken ct)
    {
        var buffer = ArrayPool<byte>.Shared.Rent(64 * 1024);
        try
        {
            var read = await source.ReadAtLeastAsync(buffer, 64 * 1024, throwOnEndOfStream: false, ct);
            return buffer.AsMemory(0, read);
        }
        finally
        {
            ArrayPool<byte>.Shared.Return(buffer);
        }
    }

    public ValueTask<Statement> GetAsync(string id) =>
        _loading.GetOrAdd(id, key => store.LoadAsync(key));

    public string ETagOf(Statement statement) => $"\"{statement.Body.GetHashCode()}\"";

    public int CountRejected(ReadOnlySpan<char> text)
    {
        var rejected = 0;
        foreach (var line in text.Split('\n'))
        {
            Span<Range> cells = stackalloc Range[4];
            var row = text[line];
            if (row.Split(cells, '|') >= 2 && row[cells[1]] is "REJECTED") rejected++;
        }
        return rejected;
    }
}`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng có lỗi. Có bốn lỗi.",
            lines: [
              { at: ["return buffer.AsMemory(0, read);", "ArrayPool<byte>.Shared.Return(buffer);"], label: "Trả mảng về pool khi người gọi còn giữ nó", why: "`finally` chạy trước khi người gọi kịp đọc. Request khác mượn đúng mảng đó và ghi đè, nên khách A có thể nhận sao kê của khách B." },
              { at: ["ConcurrentDictionary<string, ValueTask<Statement>>", "_loading.GetOrAdd(id"], label: "Chia sẻ một ValueTask cho nhiều người chờ", why: "ValueTask chỉ được await một lần. Người thứ hai có thể nhận exception hoặc kết quả của thao tác khác. Ngoài ra mục hỏng không bao giờ được gỡ, và dictionary chỉ có phình." },
              { at: "statement.Body.GetHashCode()", label: "ETag khác nhau ở mỗi instance", why: "Hash của string có hạt giống theo process. Hai instance cho hai ETag, và mỗi lần deploy ETag đổi hết. Dùng số phiên bản hoặc SHA-256." },
              { at: "stackalloc Range[4]", label: "stackalloc trong vòng lặp", why: "Vùng nhớ chỉ được trả khi method kết thúc. Mỗi vòng thêm 32 byte, nên file vài chục nghìn dòng làm tràn stack và giết cả process." },
            ],
            decoys: [
              { at: "Shared.Rent(64 * 1024)", why: "Mượn mảng 64 KB từ pool là đúng. Lỗi nằm ở lúc trả." },
              { at: "ReadAtLeastAsync", why: "Đây là cách đúng để đọc đủ một trang. Nó trả về số byte thật, và code có dùng số đó." },
              { at: "foreach (var line in text.Split('\\n'))", why: "Trên `ReadOnlySpan<char>`, `Split` trả về enumerator dạng struct cho ra `Range`, không cấp phát." },
              { at: "is \"REJECTED\"", why: "So `ReadOnlySpan<char>` với hằng chuỗi bằng pattern là hợp lệ từ C# 11 và không tạo chuỗi." },
            ],
            maxWrong: 1,
          },
          {
            kind: "one",
            q: "Lỗi nào khiến bạn chặn PR ngay, kể cả khi ba lỗi kia được hẹn sửa sau?",
            options: [
              { t: "Trả mảng về pool quá sớm", ok: true, why: "Hậu quả là sao kê của khách này sang tay khách khác. Không có exception, không có log, và không lấy lại được." },
              { t: "Chia sẻ `ValueTask`", why: "Nặng, nhưng `LoadAsync` dựa trên Task thì phần lớn vẫn chạy được, và khi hỏng thường có exception để thấy." },
              { t: "ETag theo `GetHashCode`", why: "Chỉ làm client tải lại nhiều hơn. Dữ liệu vẫn đúng." },
              { t: "`stackalloc` trong vòng lặp", why: "Process sập là rất tệ, nhưng lộ ngay khi thử file lớn. Lộ dữ liệu chéo thì âm thầm." },
            ],
          },
          {
            kind: "one",
            q: "Bạn muốn PR kèm một test chứng minh lỗi pool đã hết. Test nào bắt được nó?",
            options: [
              { t: "Đọc trang của A, đọc trang của B, rồi so lại nội dung trang A", ok: true, why: "Pool thường giao lại ngay mảng vừa trả trên cùng thread. Giữ kết quả A qua lần đọc B là đúng tình huống làm nó hỏng." },
              { t: "Đọc trang của A một nghìn lần và so kích thước mỗi lần", why: "Kích thước luôn đúng. Nội dung mới là thứ bị ghi đè, và ở đây dữ liệu nào cũng giống nhau." },
              { t: "Chạy lại benchmark, xác nhận cấp phát vẫn giảm 97%", why: "Benchmark đo chi phí. Bản lỗi cũng cấp phát ít như bản đúng." },
              { t: "Mock `Stream` và kiểm `ReadAtLeastAsync` được gọi một lần", why: "Test này kiểm cách viết, không kiểm dữ liệu người gọi nhận được." },
            ],
          },
        ],
        debrief: "Ba trong bốn lỗi chỉ lộ khi có người thứ hai: request thứ hai, người chờ thứ hai, instance thứ hai. Khi review code tối ưu, hỏi trước hết: vùng nhớ này đang do ai giữ, và ai còn nhìn vào nó. Con số giảm 97% có thể hoàn toàn đúng mà PR vẫn phải bị chặn.",
      },
    ],
  },
};
