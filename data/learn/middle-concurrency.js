const cs = String.raw;

export default {
  level: "middle",
  topic: "concurrency",
  goal: "Viết được luồng đặt hàng vẫn đúng khi nhiều request tới cùng lúc, khi process chết giữa chừng và khi client gửi lại, rồi chứng minh bằng test bắn đồng thời.",
  before: [
    "Mở được transaction với EF Core và biết mỗi lần `SaveChanges` là một transaction (module EF Core của chặng Middle, bài đầu).",
    "Biết unique index là thứ cuối cùng chặn dữ liệu trùng (module EF Core của chặng Middle, bài soft delete).",
    "Dùng được `Lazy<Task<T>>` để nhiều người chờ chung một lời gọi (module Hiệu năng của chặng Middle, bài cache stampede).",
  ],
  primer: {
    title: "Nền cần có: cuộc đua xảy ra ở đâu",
    sections: [
      {
        h: "Race condition là gì",
        p: [
          "Code đúng khi chạy một mình, sai khi hai luồng chạy xen kẽ. Lỗi không nằm ở dòng nào cả. Nó nằm ở **khoảng hở** giữa hai dòng, nơi người khác kịp chen vào.",
          "`count++` trông như một việc nhưng là ba: đọc, cộng, ghi. Hai thread cùng đọc 5, cùng ghi 6. Một lần đếm biến mất mà không có exception nào.",
        ],
      },
      {
        h: "Ba hình dạng hay gặp",
        table: {
          head: ["Hình dạng", "Ví dụ", "Cách đóng khoảng hở"],
          rows: [
            ["Kiểm tra rồi mới làm", "Còn hàng thì trừ; chưa có email thì thêm", "Gộp kiểm tra và hành động vào một thao tác nguyên tử"],
            ["Đọc, sửa, ghi lại", "`count++`, đọc tồn kho lên rồi ghi số mới xuống", "`Interlocked`, hoặc để database tự cộng trừ"],
            ["Làm hai việc phải đi cùng nhau", "Trừ kho xong chết trước khi tạo đơn", "Transaction, hoặc trạng thái cho phép làm tiếp"],
          ],
        },
      },
      {
        h: "Khóa có phạm vi",
        p: [
          "`lock`, `SemaphoreSlim`, `ConcurrentDictionary` chỉ có tác dụng **trong một process**. Chạy hai pod thì có hai ổ khóa khác nhau, và chúng không biết gì về nhau.",
          "Dữ liệu dùng chung nằm ở đâu thì phải bảo vệ ở đó. Tồn kho nằm trong database thì database phải là bên quyết định.",
        ],
      },
      {
        h: "Nguyên tử, và ai là người thắng",
        p: ["Mọi lời giải trong module này đều quay về một ý: có **một** thao tác không ai chen vào được, và nó **trả về cho bạn biết bạn thắng hay thua**. `Interlocked.Exchange` trả giá trị cũ. `TryUpdate` trả true hoặc false. `UPDATE … WHERE` trả số dòng đã sửa. Người thua phải có cách xử lý riêng."],
      },
      {
        h: "Test cho cuộc đua",
        p: [
          "Chạy 50 task rồi hy vọng chúng va nhau là test chập chờn. Hãy **ép** chúng va nhau: dùng `Barrier` cho mọi thread cùng xuất phát, hoặc dùng `TaskCompletionSource` giữ mọi người lại đúng trong khoảng hở rồi mới thả.",
          "Các bài lab ở đây làm đúng như vậy. Đọc phần test của chúng, bạn sẽ dùng lại được cho dự án của mình.",
        ],
      },
    ],
    more: { t: "Xử lý xung đột đồng thời trong EF Core", u: "https://learn.microsoft.com/ef/core/saving/concurrency" },
  },

  lessons: {
    "m-dictionary-cpu": {
      can: "Chia sẻ dữ liệu giữa nhiều thread mà không hỏng, gọi nguồn chậm đúng một lần, và để lỗi hay việc hủy của một người không lây sang người khác.",
      master: ["M1", "M2"],
      minutes: 50,
      sections: [
        {
          h: "Dictionary hỏng thế nào",
          p: [
            "`Dictionary` giữ hai mảng: ngăn và phần tử, nối với nhau bằng chỉ số. Thêm một key là sửa nhiều chỗ liên tiếp, có lúc phải chép sang mảng lớn hơn. Hai thread cùng thêm thì một thread thấy cấu trúc đang sửa dở của thread kia.",
            "Trên .NET hiện nay bạn thấy `IndexOutOfRangeException`, `InvalidOperationException` với câu “Operations that change non-concurrent collections must have exclusive access”, hoặc không thấy gì ngoài việc **mất dữ liệu vừa ghi**. Trên .NET Framework, các phần tử có thể nối thành vòng tròn và `FindValue` chạy mãi: CPU 100% cho tới khi restart.",
          ],
          after: ["Nhiều thread cùng **đọc** mà không ai ghi thì `Dictionary` thường vẫn an toàn."],
        },
        {
          h: "Chọn cấu trúc nào",
          table: {
            head: ["Tình huống", "Dùng"],
            rows: [
              ["Đọc và ghi lẫn lộn, từng key độc lập", "`ConcurrentDictionary`"],
              ["Phải sửa hai cấu trúc cùng lúc cho khớp nhau", "`Dictionary` thường và một `lock` ngắn"],
              ["Nạp một lần, đọc rất nhiều, thỉnh thoảng nạp lại cả bảng", "`FrozenDictionary`, dựng bảng mới xong thì gán lại field"],
              ["Chỉ đếm hoặc đổi một giá trị", "`Interlocked`"],
            ],
          },
          after: ["Gán một tham chiếu là nguyên tử: người đọc thấy bảng cũ trọn vẹn hoặc bảng mới trọn vẹn. Đánh dấu field là `volatile` để thread khác thấy bảng mới sớm."],
        },
        {
          h: "GetOrAdd không hứa gọi factory một lần",
          p: [
            "`ConcurrentDictionary.GetOrAdd(key, factory)` chạy `factory` **ngoài khóa**. Tám thread cùng thấy trống thì factory chạy tám lần, bảy kết quả bị vứt. Với phép tính rẻ thì không sao. Với lời gọi HTTP có tính phí thì đó là tám lần trả tiền.",
            "Lưu `Lazy<Task<T>>` thay cho giá trị. Có thể tạo ra tám cái `Lazy`, nhưng dictionary chỉ giữ một, và chỉ cái đó được hỏi `.Value`.",
          ],
        },
        {
          h: "Ba câu hỏi phải trả lời khi nhiều người chờ chung",
          list: [
            "**Lời gọi lỗi thì sao?** Task lỗi nằm lại là mọi người sau này nhận lại lỗi cũ. Phải gỡ ra. Gỡ bằng `TryRemove(KeyValuePair)`, chỉ gỡ khi đó còn đúng là mục của mình. `TryRemove(key)` có thể xóa nhầm lời gọi mới mà người khác vừa bắt đầu.",
            "**Một người hủy thì sao?** Đừng đưa token của người đầu tiên vào lời gọi chung: họ đóng tab là 50 người khác nhận lỗi. Cho mỗi người tự thôi chờ bằng `task.WaitAsync(ct)`.",
            "**Dữ liệu bị làm mới giữa chừng thì sao?** Kết quả của lời gọi cũ về muộn không được ghi đè dữ liệu mới.",
          ],
          p: ["Đây là chỗ code “đã dùng ConcurrentDictionary rồi” vẫn sai."],
        },
      ],
      fix: {
        title: "Cache tỷ giá an toàn với nhiều thread",
        code: cs`private readonly ConcurrentDictionary<string, Lazy<Task<decimal>>> _rates = new();

public Task<decimal> GetAsync(string ccy, CancellationToken ct) =>
    _rates.GetOrAdd(ccy, NewFlight).Value.WaitAsync(ct);   // mỗi người tự thôi chờ

private Lazy<Task<decimal>> NewFlight(string ccy)
{
    Lazy<Task<decimal>> flight = null!;
    flight = new(async () =>
    {
        try { return await _api.FetchAsync(ccy, CancellationToken.None); }
        catch
        {
            // Chỉ gỡ đúng lời gọi này
            _rates.TryRemove(KeyValuePair.Create(ccy, flight));
            throw;
        }
    });
    return flight;
}`,
        why: [
          "Việc gỡ mục lỗi nằm trong chính lời gọi nên luôn chạy, kể cả khi mọi người chờ đã bỏ đi.",
          "Lời gọi chung không mang token của ai, vì vậy nó phải có timeout riêng, thường đặt ở `HttpClient`.",
        ],
      },
      mistakes: [
        { wrong: "Đổi `Dictionary` thành `ConcurrentDictionary`, giữ nguyên `if (!TryGetValue) { …; dict[key] = … }`.", right: "Từng thao tác an toàn, nhưng khoảng hở giữa hai thao tác vẫn còn. Dùng `GetOrAdd`, `AddOrUpdate` hoặc `TryUpdate`." },
        { wrong: "`lock` quanh cả lời gọi HTTP.", right: "Mọi key đứng chờ một lời gọi chậm. Khóa chỉ bao thao tác trong bộ nhớ." },
        { wrong: "Đọc `dict.Count` rồi quyết định thêm hay không.", right: "Giữa lúc đếm và lúc thêm, người khác đã thêm. Cần giới hạn chính xác thì dùng `lock` quanh cả hai." },
      ],
      followUp: "Mọi request sau nhận lại đúng exception đó, dù API đã khỏe lại, cho tới khi restart. Lý do: `Lazy` giữ Task, Task đã ở trạng thái Faulted, và `await` một Task lỗi luôn ném lại lỗi cũ. Nếu factory ném lỗi đồng bộ thì `Lazy` ở chế độ mặc định cũng nhớ luôn exception. Cách xử lý: bọc lời gọi trong lambda `async` để mọi lỗi đều nằm trong Task, khi lỗi thì gỡ mục bằng `TryRemove(KeyValuePair.Create(key, lazy))`. API hỏng kéo dài thì thêm một khoảng nghỉ ngắn trước khi gọi lại, nếu không mỗi request sẽ là một lời gọi mới vào API đang hỏng.",
      practice: [
        {
          type: "csharp",
          title: "Phí vận chuyển dùng chung cho cả server",
          minutes: 25,
          brief: [
            "Trang giỏ hàng hỏi phí vận chuyển theo tỉnh. Hãng vận chuyển tính tiền theo mỗi lời gọi API. `ShippingFees` là singleton, hàng trăm request dùng chung.",
            "Viết lại `ShippingFees` để:",
            "- Ghi đồng thời không mất dữ liệu, không văng lỗi.",
            "- Mỗi tỉnh chỉ gọi API một lần, dù bao nhiêu người hỏi cùng lúc.",
            "- API lỗi thì người đang chờ nhận lỗi, ai hỏi sau đó được gọi lại. 30 người cùng thử lại cũng chỉ sinh **một** lời gọi mới.",
            "- Người nào hủy (`ct`) thì người đó thôi chờ ngay. Những người khác vẫn nhận được kết quả của lời gọi đang chạy.",
            "- Sau `Invalidate(tỉnh)`, người hỏi tiếp theo nhận phí mới. Lời gọi cũ có về muộn cũng không ghi đè phí mới.",
          ],
          given: cs`public interface ICarrierApi
{
    // Mỗi lời gọi đều bị tính tiền
    Task<decimal> FetchFeeAsync(string province, CancellationToken ct);
}
`,
          starter: cs`public class ShippingFees(ICarrierApi api)
{
    private readonly Dictionary<string, decimal> _fees = new();

    public async Task<decimal> GetAsync(string province, CancellationToken ct = default)
    {
        if (_fees.TryGetValue(province, out var fee)) return fee;
        fee = await api.FetchFeeAsync(province, ct);
        _fees[province] = fee;
        return fee;
    }

    public void Invalidate(string province) => _fees.Remove(province);
}
`,
          tests: cs`static TaskCompletionSource<decimal> Gate() => new(TaskCreationOptions.RunContinuationsAsynchronously);

Lab.Check("8 thread ghi 16.000 tỉnh khác nhau, không mất cái nào",
    "Dictionary không chịu được ghi đồng thời: có lúc ném InvalidOperationException, có lúc im lặng làm mất phần tử. Dùng ConcurrentDictionary.",
    async () =>
    {
        var api = new FakeApi((p, _, _) => Task.FromResult((decimal)p.Length));
        var fees = new ShippingFees(api);
        await Together(8, async w => { for (var i = 0; i < 2000; i++) await fees.GetAsync($"{w}-{i}"); return 0m; });
        var before = api.Calls;
        for (var w = 0; w < 8; w++) for (var i = 0; i < 2000; i++) await fees.GetAsync($"{w}-{i}");
        Expect.Equal(16000, before, "số lần gọi API khi nạp");
        Expect.Equal(16000, api.Calls, "số lần gọi API sau khi đọc lại hết một lượt");
    }, timeoutMs: 20000);

Lab.Check("16 người cùng hỏi một tỉnh, API nhận một lời gọi",
    "GetOrAdd chạy factory ngoài khóa nên factory có thể chạy nhiều lần. Lưu Lazy<Task<decimal>> để chỉ một lời gọi thật sự được bắt đầu.",
    async () =>
    {
        for (var round = 0; round < 10; round++)
        {
            var api = new FakeApi(async (_, _, _) => { Thread.Sleep(5); await Task.Yield(); return 25_000m; });
            var fees = new ShippingFees(api);
            var results = await Together(16, _ => fees.GetAsync("HN"));
            Expect.True(results.All(r => r == 25_000m), "Ai cũng phải nhận đúng phí");
            Expect.Equal(1, api.Calls, $"số lần gọi API ở lượt {round + 1}");
        }
    });

Lab.Check("API lỗi thì lần hỏi sau được gọi lại",
    "Task lỗi còn nằm trong dictionary thì tỉnh đó hỏng tới khi restart. Để ý cả trường hợp API ném lỗi ngay lập tức, chưa kịp trả về Task: Lazy nhớ luôn exception đó.",
    async () =>
    {
        foreach (var immediate in new[] { false, true })
        {
            var api = new FakeApi((_, n, _) => n > 1 ? Task.FromResult(30_000m) : immediate ? throw new HttpRequestException("503") : Task.FromException<decimal>(new HttpRequestException("503")));
            var fees = new ShippingFees(api);
            await Expect.ThrowsAsync<HttpRequestException>(() => fees.GetAsync("SG"), "lần hỏi đầu");
            Expect.Equal(30_000m, await fees.GetAsync("SG"), "lần hỏi sau");
            Expect.Equal(30_000m, await fees.GetAsync("SG"), "lần hỏi thứ ba");
            Expect.Equal(2, api.Calls, "số lần gọi API");
        }
    });

Lab.Check("30 người cùng gặp lỗi rồi cùng thử lại, chỉ thêm một lời gọi",
    "TryRemove(key) xóa cả lời gọi mới mà người khác vừa bắt đầu, nên người tiếp theo lại gọi API thêm lần nữa. Hãy gỡ bằng TryRemove(KeyValuePair.Create(key, mục_của_mình)).",
    async () =>
    {
        for (var round = 0; round < 10; round++)
        {
            var first = Gate(); var second = Gate(); var retried = 0;
            var api = new FakeApi((_, n, _) => n == 1 ? first.Task : second.Task);
            var fees = new ShippingFees(api);
            async Task<decimal> AskTwice()
            {
                try { return await fees.GetAsync("DN"); }
                catch (HttpRequestException)
                {
                    var again = fees.GetAsync("DN");
                    if (Interlocked.Increment(ref retried) == 30) second.TrySetResult(18_000m);
                    return await again;
                }
            }
            var all = Enumerable.Range(0, 30).Select(_ => AskTwice()).ToList();
            first.SetException(new HttpRequestException("503"));
            var results = await Task.WhenAll(all);
            Expect.True(results.All(r => r == 18_000m), "Lần thử lại phải nhận đúng phí");
            Expect.Equal(2, api.Calls, $"số lần gọi API ở lượt {round + 1}");
        }
    });

Lab.Check("Một người hủy không làm hỏng người khác",
    "Nếu token của người đầu tiên đi vào lời gọi API chung thì họ hủy là mọi người cùng nhận lỗi. Gọi API không kèm token của ai, và để từng người thôi chờ bằng WaitAsync(ct).",
    async () =>
    {
        var gate = Gate();
        var api = new FakeApi((_, _, ct) => gate.Task.WaitAsync(ct));
        var fees = new ShippingFees(api);
        using var cts = new CancellationTokenSource();
        var quitter = fees.GetAsync("HP", cts.Token);
        var patient = fees.GetAsync("HP");
        cts.Cancel();
        try { await quitter.WaitAsync(TimeSpan.FromSeconds(3)); Expect.Fail("Người hủy phải nhận OperationCanceledException"); }
        catch (TimeoutException) { Expect.Fail("Người hủy vẫn phải chờ API"); }
        catch (OperationCanceledException) { }
        gate.SetResult(22_000m);
        Expect.Equal(22_000m, await patient, "phí của người không hủy");
        Expect.Equal(1, api.Calls, "số lần gọi API");
    });

Lab.Check("Kết quả cũ về muộn không ghi đè phí mới",
    "Lời gọi thứ nhất còn đang chạy thì hãng đổi giá và Invalidate được gọi. Nếu mỗi lời gọi tự ghi kết quả vào dictionary khi xong, kết quả cũ sẽ đè lên phí mới.",
    async () =>
    {
        var old = Gate();
        var api = new FakeApi((_, n, _) => n == 1 ? old.Task : Task.FromResult(20_000m));
        var fees = new ShippingFees(api);
        var early = fees.GetAsync("CT");
        fees.Invalidate("CT");
        Expect.Equal(20_000m, await fees.GetAsync("CT"), "phí ngay sau Invalidate");
        old.SetResult(10_000m);
        await early;
        Expect.Equal(20_000m, await fees.GetAsync("CT"), "phí sau khi lời gọi cũ về muộn");
        Expect.Equal(2, api.Calls, "số lần gọi API");
    });

Lab.Done();

// n thread chờ nhau ở vạch xuất phát rồi cùng chạy
static async Task<decimal[]> Together(int n, Func<int, Task<decimal>> call)
{
    using var start = new Barrier(n);
    var tasks = new Task<decimal>[n];
    var threads = Enumerable.Range(0, n).Select(i => new Thread(() => { start.SignalAndWait(); tasks[i] = call(i); })).ToList();
    threads.ForEach(t => t.Start());
    threads.ForEach(t => t.Join());
    return await Task.WhenAll(tasks);
}

sealed class FakeApi(Func<string, int, CancellationToken, Task<decimal>> reply) : ICarrierApi
{
    int _calls;
    public int Calls => Volatile.Read(ref _calls);
    public Task<decimal> FetchFeeAsync(string province, CancellationToken ct) => reply(province, Interlocked.Increment(ref _calls), ct);
}
`,
          solution: cs`using System.Collections.Concurrent;

public class ShippingFees(ICarrierApi api)
{
    private readonly ConcurrentDictionary<string, Lazy<Task<decimal>>> _fees = new();

    public Task<decimal> GetAsync(string province, CancellationToken ct = default) =>
        _fees.GetOrAdd(province, NewFlight).Value.WaitAsync(ct);

    // Lời gọi cũ chỉ ghi kết quả vào Task của chính nó, nên gỡ ra là hết ảnh hưởng
    public void Invalidate(string province) => _fees.TryRemove(province, out _);

    private Lazy<Task<decimal>> NewFlight(string province)
    {
        Lazy<Task<decimal>> flight = null!;
        flight = new(async () =>
        {
            try
            {
                return await api.FetchFeeAsync(province, CancellationToken.None);
            }
            catch
            {
                _fees.TryRemove(KeyValuePair.Create(province, flight));   // chỉ gỡ đúng lời gọi này
                throw;
            }
        });
        return flight;
    }
}
`,
          hints: [
            "Đổi giá trị trong dictionary từ `decimal` sang `Lazy<Task<decimal>>`. Khi đó dictionary giữ “lời gọi đang chạy”, và bốn trong sáu tiêu chí trở nên dễ hơn hẳn.",
            "Factory nên là lambda `async` có `try/catch` bên trong, để cả lỗi ném ngay lập tức cũng nằm trong Task. Việc hủy của từng người là `.WaitAsync(ct)` ở bên ngoài.",
          ],
          debrief: "Lời giải chỉ hơn hai mươi dòng, và mỗi dòng trả lời một câu hỏi về đồng thời. Cache này chưa có thời hạn, đúng như đề bài; muốn có thì ghép với bài cache stampede. Với nhiều pod, mỗi pod vẫn tự gọi API một lần cho mỗi tỉnh. Nếu tiền gọi API đáng kể, đặt thêm Redis phía sau hoặc dùng `HybridCache`.",
        },
      ],
      recall: [
        {
          q: "Hai thread chạy đoạn này trên cùng một `ConcurrentDictionary`, mỗi thread 1.000 lần. Kết quả cuối?",
          code: cs`if (counts.TryGetValue("x", out var n)) counts["x"] = n + 1;
else counts["x"] = 1;`,
          options: [
            { t: "Thường nhỏ hơn 2.000", ok: true, why: "Từng thao tác an toàn, nhưng giữa lúc đọc `n` và lúc ghi `n + 1`, thread kia đã kịp ghi. Dùng `AddOrUpdate`." },
            { t: "Luôn đúng 2.000", why: "`ConcurrentDictionary` không gộp hai thao tác của bạn thành một." },
            { t: "Văng `InvalidOperationException`", why: "Đó là hành vi của `Dictionary` thường khi bị ghi đồng thời." },
            { t: "Đôi khi lớn hơn 2.000", why: "Mỗi lần ghi nhiều nhất chỉ tăng thêm 1 so với giá trị đã đọc, nên không thể vượt." },
          ],
        },
        {
          q: "Bảng cấu hình 5.000 dòng, đọc hàng nghìn lần mỗi giây, nạp lại cả bảng mỗi 10 phút. Cách nào hợp nhất?",
          options: [
            { t: "Dựng `FrozenDictionary` mới rồi gán lại field `volatile`", ok: true, why: "Người đọc không cần khóa, và luôn thấy trọn một phiên bản, không bao giờ thấy bảng nạp dở." },
            { t: "`ConcurrentDictionary`, xóa hết rồi thêm lại từng dòng", why: "Trong lúc nạp, người đọc thấy bảng thiếu dòng." },
            { t: "`Dictionary` với `lock` quanh mỗi lần đọc", why: "Đúng kết quả, nhưng mọi người đọc phải xếp hàng dù gần như không ai ghi." },
            { t: "`Dictionary` thường, sửa trực tiếp khi nạp lại", why: "Ghi trong lúc người khác đọc là đúng lỗi của bài này." },
          ],
        },
      ],
    },

    "m-oversell": {
      can: "Viết được bước giữ hàng trong database mà 50 người bấm cùng lúc cũng không bán vượt, không mất hàng khi lỗi, và khách bấm lại không bị tính hai lần.",
      master: ["M2"],
      minutes: 60,
      sections: [
        {
          h: "Khoảng hở giữa đọc và ghi",
          p: [
            "Hai request cùng đọc `Stock = 1`. Cả hai cùng thấy đủ hàng, cùng tính ra 0, cùng ghi 0. Kho nói còn 0, nhưng đã bán hai cái. Cả hai lệnh ghi đều hợp lệ nên không có lỗi nào.",
            "`lock` trong C# không cứu được khi chạy từ hai pod trở lên. Tồn kho nằm trong database thì việc quyết định cũng phải nằm trong đó.",
          ],
        },
        {
          h: "Bọc transaction chưa đủ",
          p: [
            "Nhiều người bọc đoạn code cũ trong transaction rồi yên tâm. Ở mức cô lập mặc định của SQL Server và PostgreSQL (`READ COMMITTED`), hai transaction vẫn đọc cùng `Stock = 1` rồi lần lượt ghi 0. Transaction hứa “tất cả hoặc không gì cả”, không hứa “không ai chen vào giữa lúc tôi đọc và lúc tôi ghi”.",
          ],
          after: ["SQLite trong lab khóa cả database khi có transaction ghi, nên cách sai này **trông như đúng** ở đây. Vì vậy bài thực hành kiểm cả câu SQL của bạn, không chỉ kiểm kết quả."],
        },
        {
          h: "Ba cách đúng",
          table: {
            head: ["Cách", "Hoạt động thế nào", "Hợp khi", "Giá phải trả"],
            rows: [
              ["`UPDATE` có điều kiện", "`SET Stock = Stock - 1 WHERE Id = @id AND Stock >= 1`. Database khóa dòng, kiểm tra và trừ trong một câu. Sửa được 0 dòng là hết hàng", "Trừ kho, trừ hạn mức, đổi trạng thái", "Logic phải diễn đạt được bằng một điều kiện"],
              ["Optimistic concurrency", "Cột `rowversion`. EF thêm giá trị cũ vào `WHERE`, sửa được 0 dòng thì ném `DbUpdateConcurrencyException`", "Form sửa dữ liệu, xung đột hiếm", "Phải đọc lại và thử lại. Dòng nóng thì thử lại liên tục"],
              ["Khóa trước khi đọc", "`SELECT … WITH (UPDLOCK, ROWLOCK)` hoặc `FOR UPDATE`", "Logic phức tạp, cần đọc nhiều thứ rồi mới quyết định", "Mọi người xếp hàng sau khóa, dễ deadlock nếu khóa nhiều dòng khác thứ tự"],
            ],
          },
          after: ["Flash sale gần như luôn chọn cách đầu: không phải thử lại, khóa giữ rất ngắn, và kết quả rõ ràng."],
        },
        {
          h: "Trừ kho và tạo đơn phải đi cùng nhau",
          p: [
            "`ExecuteUpdateAsync` commit ngay nếu không có transaction. Trừ kho xong mà tạo đơn lỗi thì một món hàng biến mất khỏi kho, không ai mua cả. Đặt hai việc trong một transaction, và `ExecuteUpdateAsync` chạy trước để khóa dòng tồn kho.",
            "Transaction ở đây ngắn: hai câu lệnh, không gọi HTTP. Dòng nóng chỉ bị giữ vài mili giây.",
          ],
        },
        {
          h: "Khách bấm hai lần",
          p: [
            "Mạng chậm, khách bấm lại, hoặc app tự gửi lại khi timeout. Hai request giống nhau tới cùng lúc và cả hai đều hợp lệ. Cần một ràng buộc nói “việc này chỉ xảy ra một lần”: unique index trên mã yêu cầu, hoặc trên (sản phẩm, khách) nếu mỗi người chỉ được mua một lần.",
            "Request thứ hai không phải lỗi. Trả lời “bạn đã mua rồi”, kể cả khi lúc đó đã hết hàng. Nếu trả “hết hàng”, khách tưởng mình mua hụt trong khi thẻ đã bị trừ tiền.",
          ],
        },
      ],
      fix: {
        title: "Để database kiểm tra và trừ trong một câu",
        code: cs`await using var tx = await db.Database.BeginTransactionAsync(ct);

var updated = await db.Products
    .Where(p => p.Id == id && p.Stock >= qty)
    .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock - qty), ct);
if (updated == 0) return Results.Conflict("Hết hàng");   // thoát ra là rollback

db.Orders.Add(new Order(id, qty, requestId));
await db.SaveChangesAsync(ct);
await tx.CommitAsync(ct);
return Results.Ok();`,
        why: [
          "Người thua biết mình thua nhờ `updated == 0`. Không cần đọc lại, không cần thử lại.",
          "Bật retry thì cả khối này phải nằm trong `CreateExecutionStrategy().ExecuteAsync`, như bài transaction đã nói.",
        ],
      },
      mistakes: [
        { wrong: "Trừ kho rồi kiểm tra `if (stock < 0)` để cộng trả lại.", right: "Trong khoảng giữa, người khác thấy số âm hoặc bị từ chối oan. Đặt điều kiện trong `WHERE`, và thêm check constraint `Stock >= 0` làm lưới đỡ." },
        { wrong: "Thêm `rowversion` rồi bắt `DbUpdateConcurrencyException` và trả luôn “hết hàng”.", right: "Xung đột nghĩa là có người vừa sửa dòng này, không phải hết hàng. Đọc lại và thử lại, có giới hạn số lần." },
        { wrong: "Kiểm bằng cách mở hai tab trình duyệt bấm thật nhanh.", right: "Viết test ép mọi request cùng đứng trong khoảng hở. Thử tay 100 lần không va nhau không chứng minh được gì." },
      ],
      followUp: "Một dòng trong database chỉ cho một transaction sửa tại một thời điểm. Nếu mỗi lần giữ khóa 2 ms thì dòng đó chịu được tối đa khoảng 500 đơn mỗi giây, dù server mạnh cỡ nào. 50.000 request/giây vào một SKU thì phải chặn phần lớn **trước** khi tới database. Cách thường dùng: để số vé trong Redis và trừ bằng một lệnh nguyên tử (`DECR` hoặc script Lua), ai trừ được mới đi tiếp vào hàng đợi, rồi worker ghi vào database bằng `UPDATE` có điều kiện. Redis là bộ lọc, database vẫn là nguồn sự thật. Đổi lại bạn phải xử lý lúc hai bên lệch nhau: Redis đã trừ mà ghi database thất bại thì trả lại vé. Trước khi thêm Redis hãy hỏi: kho có 500 món thì thật ra chỉ cần 500 lần ghi, vậy trang “đã hết hàng” trả từ cache có đủ chặn phần còn lại không?",
      practice: [
        {
          type: "csharp",
          title: "50 người giành 10 vé",
          minutes: 30,
          requires: "ef",
          brief: [
            "Web bán vé hòa nhạc mở bán 10 vé cuối. Hôm qua họ bán ra 13. Có khách bấm hai lần bị tính hai vé, và có lần tồn vé giảm mà không ai có vé.",
            "Viết lại `TicketShop.BuyAsync` để:",
            "- Tổng số vé bán ra không bao giờ vượt số còn lại, dù bao nhiêu người mua cùng lúc. Còn vé thì phải bán được, không từ chối oan.",
            "- Mỗi khách chỉ mua được một lần cho mỗi loại vé. Khách gửi lại nhận `AlreadyBought`, kể cả khi vé đã hết.",
            "- Lỗi ở bước tạo vé thì số vé còn lại không đổi.",
            "- Đúng cả khi chạy trên nhiều server với SQL Server: việc kiểm tra còn vé phải nằm **trong câu `UPDATE`**.",
          ],
          given: cs`using Microsoft.Data.Sqlite;

public class TicketType { public int Id { get; set; } public string Name { get; set; } = ""; public int Remaining { get; set; } }

public class Ticket
{
    public int Id { get; set; }
    public int TicketTypeId { get; set; }
    public string Buyer { get; set; } = "";
    public int Qty { get; set; }
}

public class TicketDb(DbContextOptions<TicketDb> options) : DbContext(options)
{
    public DbSet<TicketType> TicketTypes => Set<TicketType>();
    public DbSet<Ticket> Tickets => Set<Ticket>();

    protected override void OnModelCreating(ModelBuilder model) =>
        model.Entity<Ticket>().HasIndex(t => new { t.TicketTypeId, t.Buyer }).IsUnique();
}

public enum BuyResult { Sold, SoldOut, AlreadyBought }

public static class DbErrors
{
    public static bool IsDuplicate(DbUpdateException ex) => ex.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 };
}
`,
          starter: cs`public class TicketShop(TicketDb db)
{
    public async Task<BuyResult> BuyAsync(int typeId, string buyer, int qty)
    {
        var type = await db.TicketTypes.SingleAsync(t => t.Id == typeId);
        if (type.Remaining < qty) return BuyResult.SoldOut;

        type.Remaining -= qty;
        db.Tickets.Add(new Ticket { TicketTypeId = typeId, Buyer = buyer, Qty = qty });
        await db.SaveChangesAsync();
        return BuyResult.Sold;
    }
}
`,
          tests: cs`using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

// Database thật trên đĩa, mỗi người mua một connection. people là số người bị giữ lại sau khi đọc số vé.
static LabDb<TicketDb> NewLab(int remaining, int people = 0)
{
    var gate = new ReadGate(people);
    var lab = LabDb<TicketDb>.Concurrent(o => new GatedDb(o, gate)).Seed(d => d.Add(new TicketType { Id = 1, Name = "Khán đài A", Remaining = remaining }));
    gate.Open = people > 0;
    return lab;
}

static async Task<BuyResult[]> Rush(LabDb<TicketDb> lab, IEnumerable<string> buyers, int qty = 1)
{
    var list = buyers.ToList();
    using var start = new Barrier(list.Count);
    return await Task.WhenAll(list.Select(b => Task.Factory.StartNew(async () =>
    {
        await using var db = lab.New();
        start.SignalAndWait();
        return await new TicketShop(db).BuyAsync(1, b, qty);
    }, TaskCreationOptions.LongRunning).Unwrap()));
}

static void ExpectBooks(LabDb<TicketDb> lab, int remaining, int tickets, string when)
{
    Expect.Equal(remaining, lab.Read(d => d.TicketTypes.Single().Remaining), $"{when}, số vé còn lại");
    Expect.Equal(tickets, lab.Read(d => d.Tickets.Sum(t => t.Qty)), $"{when}, tổng số vé đã phát");
}

Lab.Check("Một người mua khi còn vé, rồi khi hết vé",
    "Luồng bình thường phải còn nguyên trước khi nghĩ tới đồng thời.",
    async () =>
    {
        using var lab = NewLab(3);
        await using var db = lab.New();
        var shop = new TicketShop(db);
        Expect.Equal(BuyResult.Sold, await shop.BuyAsync(1, "an", 2), "an mua 2 vé");
        await using var db2 = lab.New();
        Expect.Equal(BuyResult.SoldOut, await new TicketShop(db2).BuyAsync(1, "binh", 2), "bình mua 2 vé khi còn 1");
        ExpectBooks(lab, 1, 2, "sau hai lượt mua");
    });

Lab.Check("50 người cùng bấm, bán đúng 10 vé",
    "Mọi người cùng đọc thấy còn vé rồi mới lần lượt ghi. Đưa điều kiện Remaining >= qty vào câu UPDATE bằng ExecuteUpdateAsync, rồi nhìn số dòng sửa được để biết mình thắng hay thua.",
    async () =>
    {
        using var lab = NewLab(10, people: 50);
        var results = await Rush(lab, Enumerable.Range(1, 50).Select(i => "khách " + i));
        Expect.Equal(10, results.Count(r => r == BuyResult.Sold), "số người mua được");
        Expect.Equal(40, results.Count(r => r == BuyResult.SoldOut), "số người nhận tin hết vé");
        ExpectBooks(lab, 0, 10, "sau khi mở bán");
    }, timeoutMs: 40000);

Lab.Check("Mỗi người 3 vé, còn 10 vé: đúng 3 người mua được",
    "Kiểm tra 'còn vé không' phải so với số lượng khách muốn mua, không phải so với 0. Một vé dư ở cuối là đúng.",
    async () =>
    {
        using var lab = NewLab(10, people: 12);
        var results = await Rush(lab, Enumerable.Range(1, 12).Select(i => "khách " + i), qty: 3);
        Expect.Equal(3, results.Count(r => r == BuyResult.Sold), "số người mua được");
        ExpectBooks(lab, 1, 9, "sau khi mở bán");
    }, timeoutMs: 40000);

Lab.Check("Một khách bấm 8 lần cùng lúc, chỉ có một vé",
    "Unique index chặn được vé thứ hai, nhưng lúc đó số vé đã bị trừ. Trừ vé và tạo vé phải nằm trong một transaction để lỗi trùng kéo theo việc trả lại số vé. Lỗi trùng thì trả về AlreadyBought.",
    async () =>
    {
        using var lab = NewLab(10, people: 8);
        var results = await Rush(lab, Enumerable.Repeat("an", 8));
        Expect.Equal(1, results.Count(r => r == BuyResult.Sold), "số lần mua thành công");
        Expect.Equal(7, results.Count(r => r == BuyResult.AlreadyBought), "số lần nhận tin đã mua");
        ExpectBooks(lab, 9, 1, "sau khi bấm 8 lần");
    }, timeoutMs: 40000);

Lab.Check("Khách gửi lại sau khi đã hết vé vẫn nhận AlreadyBought",
    "App của khách bị timeout nên gửi lại, lúc này vé đã hết. Trả 'hết vé' là khách tưởng mình mua hụt. Khi UPDATE không sửa được dòng nào, hãy xem khách này đã có vé chưa.",
    async () =>
    {
        using var lab = NewLab(1);
        await Rush(lab, ["an"]);
        Expect.Equal(BuyResult.AlreadyBought, (await Rush(lab, ["an"]))[0], "an gửi lại");
        Expect.Equal(BuyResult.SoldOut, (await Rush(lab, ["binh"]))[0], "bình tới sau");
        ExpectBooks(lab, 0, 1, "sau ba lượt");
    });

Lab.Check("Tạo vé lỗi thì số vé còn lại không đổi",
    "ExecuteUpdateAsync commit ngay nếu không có transaction bao ngoài. Lỗi này không phải lỗi trùng nên phải ném ra cho người gọi.",
    async () =>
    {
        using var lab = NewLab(5);
        await using (var db = lab.New())
            await Expect.ThrowsAsync<DbUpdateException>(() => new TicketShop(db).BuyAsync(1, null!, 1), "mua khi thiếu tên khách");
        ExpectBooks(lab, 5, 0, "sau khi lỗi");
    });

Lab.Check("Câu UPDATE tự kiểm số vé còn lại",
    "SQLite khóa cả database khi ghi, nên chỉ bọc transaction quanh code cũ cũng qua được các tiêu chí trên. Trên SQL Server với READ COMMITTED thì cách đó vẫn bán vượt. Mệnh đề WHERE của UPDATE phải nhắc tới cột Remaining.",
    async () =>
    {
        using var lab = NewLab(5);
        await Rush(lab, ["an"]);
        var updates = lab.Sql.Commands.Where(c => c.Contains("UPDATE") && c.Contains("Remaining")).ToList();
        Expect.AtLeast(1, updates.Count, "số câu UPDATE trên cột Remaining");
        Expect.True(updates.All(u => u.Contains("WHERE") && u[u.LastIndexOf("WHERE", StringComparison.Ordinal)..].Contains("Remaining")), "Câu UPDATE chỉ lọc theo Id, không kiểm số vé:\n" + updates[0]);
    });

Lab.Done();

// Giữ mọi người lại ngay sau khi đọc bảng vé, để ai cũng quyết định dựa trên cùng một con số
sealed class ReadGate(int people) : DbCommandInterceptor
{
    readonly TaskCompletionSource _all = new(TaskCreationOptions.RunContinuationsAsynchronously);
    int _here;
    public bool Open;
    public override async ValueTask<DbDataReader> ReaderExecutedAsync(DbCommand c, CommandExecutedEventData d, DbDataReader reader, CancellationToken t = default)
    {
        if (!Open || !c.CommandText.Contains("FROM \"TicketTypes\"")) return reader;
        if (Interlocked.Increment(ref _here) >= people) _all.TrySetResult();
        await Task.WhenAny(_all.Task, Task.Delay(1500, t));
        _all.TrySetResult();
        return reader;
    }
}

sealed class GatedDb(DbContextOptions<TicketDb> o, ReadGate gate) : TicketDb(o)
{
    protected override void OnConfiguring(DbContextOptionsBuilder b) => b.AddInterceptors(gate);
}
`,
          solution: cs`public class TicketShop(TicketDb db)
{
    public async Task<BuyResult> BuyAsync(int typeId, string buyer, int qty)
    {
        await using var tx = await db.Database.BeginTransactionAsync();

        // Kiểm tra và trừ trong một câu: không ai chen vào giữa được
        var updated = await db.TicketTypes
            .Where(t => t.Id == typeId && t.Remaining >= qty)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.Remaining, t => t.Remaining - qty));

        if (updated == 0)
        {
            var mine = await db.Tickets.AnyAsync(t => t.TicketTypeId == typeId && t.Buyer == buyer);
            return mine ? BuyResult.AlreadyBought : BuyResult.SoldOut;
        }

        db.Tickets.Add(new Ticket { TicketTypeId = typeId, Buyer = buyer, Qty = qty });
        try
        {
            await db.SaveChangesAsync();
            await tx.CommitAsync();
            return BuyResult.Sold;
        }
        catch (DbUpdateException ex) when (DbErrors.IsDuplicate(ex))
        {
            return BuyResult.AlreadyBought;   // chưa commit nên số vé vừa trừ được trả lại
        }
    }
}
`,
          hints: [
            "`ExecuteUpdateAsync` trả về số dòng đã sửa. Với điều kiện `Remaining >= qty` nằm trong `Where`, kết quả 1 là giữ được vé, 0 là không.",
            "Trình tự: mở transaction, `UPDATE` có điều kiện, thêm `Ticket`, lưu, commit. Thoát ra trước khi commit thì `await using` tự rollback, số vé trở lại như cũ.",
          ],
          debrief: "Nhìn lại ba loại người thua: thua vì hết vé, thua vì đã mua rồi, và thua vì lỗi hệ thống. Mỗi loại cần một câu trả lời khác nhau, và phần lớn code của bạn là để phân biệt chúng. Trên production, thêm check constraint `Remaining >= 0`: nếu một ngày ai đó viết đường mua vé thứ hai mà quên điều kiện, database vẫn từ chối.",
        },
      ],
      recall: [
        {
          q: "Tồn kho là 5. Hai request chạy đoạn này cùng lúc trên SQL Server, mỗi request mua 3. Điều gì xảy ra?",
          code: cs`var n = await db.Products
    .Where(p => p.Id == id && p.Stock >= 3)
    .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock - 3));`,
          options: [
            { t: "Một request nhận `n = 1`, request kia nhận `n = 0`", ok: true, why: "Câu `UPDATE` thứ hai chờ khóa của câu đầu, rồi đánh giá lại điều kiện trên giá trị mới là 2 và không khớp." },
            { t: "Cả hai nhận `n = 1`, tồn kho thành −1", why: "Điều kiện được kiểm trong lúc giữ khóa trên dòng, nên không ai dựa vào số cũ." },
            { t: "Request thứ hai văng `DbUpdateConcurrencyException`", why: "Exception đó của `SaveChanges` khi dùng concurrency token. `ExecuteUpdate` chỉ báo số dòng." },
            { t: "Hai request khóa nhau và một bên bị deadlock", why: "Deadlock cần hai bên giữ khóa chéo nhau. Ở đây chỉ có một dòng." },
          ],
        },
        {
          q: "Hai nhân viên cùng mở form sửa mô tả sản phẩm, sửa hai đoạn khác nhau, rồi cùng bấm Lưu. Cách nào hợp nhất?",
          options: [
            { t: "Cột `rowversion`, người lưu sau được báo là dữ liệu đã đổi", ok: true, why: "Xung đột hiếm, và cần con người quyết định gộp thế nào. Đây đúng là chỗ của optimistic concurrency." },
            { t: "Giữ khóa trên dòng từ lúc mở form tới lúc bấm Lưu", why: "Nhân viên đi ăn trưa thì sản phẩm bị khóa cả tiếng, và connection cũng bị giữ theo." },
            { t: "`UPDATE` có điều kiện trên tồn kho", why: "Mô tả không phải một con số để so sánh. Không có điều kiện tự nhiên nào để đặt." },
            { t: "Không cần gì, người lưu sau thắng", why: "Phần sửa của người đầu biến mất mà không ai biết. Đó là lost update." },
          ],
        },
      ],
    },

    "m-parallel-async": {
      can: "Xử lý hàng chục nghìn việc I/O song song có giới hạn, biết chắc khi nào xong, và báo cáo đúng việc nào lỗi.",
      master: ["M1", "M2"],
      minutes: 50,
      sections: [
        {
          h: "Ba triệu chứng, một nguyên nhân",
          p: [
            "`Parallel.ForEach` nhận `Action<T>`. Đưa lambda `async` vào đó, compiler tạo ra **async void**: chạy tới `await` đầu tiên là trả về, và không có Task nào để chờ.",
          ],
          list: [
            "**Báo xong sau 2 giây:** `ForEach` thấy mọi delegate đã trả về nên kết thúc. Phần việc thật còn trôi nổi phía sau.",
            "**Sập process:** exception trong async void không có ai nhận, bị ném thẳng lên thread pool.",
            "**Lỗi “A second operation was started on this context instance”:** hàng chục việc cùng dùng một `DbContext`.",
          ],
        },
        {
          h: "Parallel.ForEachAsync",
          p: [
            "Có từ .NET 6, nhận lambda trả về `ValueTask`, chờ thật, và có `MaxDegreeOfParallelism`. Không đặt thì mặc định bằng số core. Con số đó nói về CPU của bạn, không nói gì về sức chịu của đối tác. Luôn tự đặt.",
            "Mỗi vòng tạo tài nguyên riêng: `await using var db = await factory.CreateDbContextAsync(ct)`. Biến đếm chung thì `Interlocked.Increment`, danh sách chung thì `ConcurrentBag` hoặc `ConcurrentQueue`.",
          ],
        },
        {
          h: "Một vòng ném lỗi thì cả job dừng",
          p: [
            "Vòng đầu tiên ném exception thì `ForEachAsync` **không phát thêm việc mới**, hủy token `ct` đưa vào các vòng đang chạy, rồi ném lỗi ra. Chạy thử 100 việc với 4 luồng, việc số 3 ném lỗi: chỉ 5 việc hoàn thành.",
            "Muốn chạy hết rồi tổng hợp lỗi thì phải **bắt lỗi bên trong** từng vòng và tự ghi lại. Chọn kiểu nào là quyết định nghiệp vụ: đồng bộ 50.000 khách thì chạy tiếp, chuyển tiền theo lô có khi nên dừng.",
          ],
        },
        {
          h: "Hủy thật và timeout trông giống nhau",
          p: [
            "Người vận hành bấm dừng job sinh ra `OperationCanceledException`. `HttpClient` hết giờ cũng ném `TaskCanceledException`, một lớp con của nó. Nếu bạn viết `catch (OperationCanceledException) { throw; }`, một lời gọi quá giờ sẽ làm dừng cả job 50.000 việc.",
            "Phân biệt bằng token, không phân biệt bằng kiểu exception: `catch (Exception ex) when (!ct.IsCancellationRequested)`.",
          ],
        },
        {
          h: "Chọn mức đồng thời",
          table: {
            head: ["Cách", "Hợp khi"],
            rows: [
              ["`Parallel.ForEachAsync`", "Có sẵn danh sách việc, chạy một mạch"],
              ["`SemaphoreSlim` + `Task.WhenAll`", "Cần giữ kết quả theo thứ tự, số việc vừa phải. Mỗi việc là một Task nằm sẵn trong RAM"],
              ["`Channel` + vài consumer", "Việc tới liên tục, không có điểm kết thúc. Là bài tiếp theo"],
            ],
          },
          after: ["Số lời gọi mỗi giây ≈ mức đồng thời ÷ thời gian mỗi lời gọi. Đối tác cho 100 lời gọi/giây, mỗi lời gọi 200 ms, thì mức đồng thời khoảng 20."],
        },
      ],
      fix: {
        title: "Chờ thật, có giới hạn, mỗi việc một DbContext",
        code: cs`var failures = new ConcurrentQueue<(int Id, string Error)>();

await Parallel.ForEachAsync(customerIds,
    new ParallelOptions { MaxDegreeOfParallelism = 10, CancellationToken = stopping },
    async (id, ct) =>
    {
        try
        {
            var c = await _crm.GetAsync(id, ct);
            await using var db = await _factory.CreateDbContextAsync(ct);
            db.Customers.Update(Map(c));
            await db.SaveChangesAsync(ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            failures.Enqueue((id, ex.Message));
        }
    });

_log.LogInformation("Sync xong, {Failed} khách lỗi", failures.Count);`,
        why: [
          "Dòng log chỉ chạy khi mọi việc đã xong thật.",
          "Token `ct` trong lambda khác token bạn đưa vào: nó bị hủy cả khi có vòng khác ném lỗi. Hãy dùng nó cho mọi lời gọi bên trong.",
        ],
      },
      mistakes: [
        { wrong: "`await Task.WhenAll(ids.Select(SyncAsync))` với 50.000 id.", right: "50.000 lời gọi khởi động cùng lúc: cạn cổng mạng, cạn pool, và đối tác chặn IP của bạn. Đặt giới hạn." },
        { wrong: "`count++` và `list.Add(...)` trong lambda chạy song song.", right: "`Interlocked.Increment` và `ConcurrentQueue`. Kết quả sai lệch vài đơn vị là loại lỗi rất khó tìm về sau." },
        { wrong: "Bắt mọi lỗi trong vòng lặp rồi chỉ log, cuối job báo “thành công”.", right: "Job phải trả về danh sách lỗi. Có lỗi thì trạng thái cuối phải khác “thành công”." },
      ],
      followUp: "Với đồng bộ khách hàng, nên chạy tiếp và tổng hợp: 300 lỗi trong 50.000 không đáng để bỏ 49.700 khách còn lại. `Parallel.ForEachAsync` thì mặc định làm ngược lại: một vòng ném lỗi là nó thôi phát việc mới, hủy token của các vòng đang chạy, và `await` ném ra một lỗi (Task của nó giữ đủ danh sách trong `Exception.InnerExceptions`). Vì vậy phải bắt lỗi bên trong từng vòng, cất id và lý do, cuối job lưu lại để chạy lại đúng 300 khách đó. Thêm một cầu dao: nếu tỷ lệ lỗi vượt ngưỡng, ví dụ 200 lỗi liên tiếp, thì dừng hẳn, vì lúc đó CRM đang hỏng chứ không phải dữ liệu từng khách hỏng.",
      practice: [
        {
          type: "csharp",
          title: "Phát hành hóa đơn điện tử cuối tháng",
          minutes: 25,
          brief: [
            "Cuối tháng phải phát hành hàng nghìn hóa đơn điện tử qua API của nhà cung cấp. Họ cho tối đa **8** lời gọi đồng thời, quá là khóa tài khoản. Bản hiện tại gọi tất cả cùng lúc, và một hóa đơn lỗi là mất luôn báo cáo của những cái còn lại.",
            "Viết lại `InvoiceIssuer.RunAsync` để:",
            "- Luôn có tới 8 lời gọi chạy song song khi còn việc, không bao giờ quá 8.",
            "- Mỗi mã nhận về được lưu qua `IInvoiceSession`. Session giống `DbContext`: một lúc chỉ một thao tác, dùng xong phải dispose.",
            "- Hóa đơn nào lỗi thì ghi vào `Failures`, sắp theo Id, các hóa đơn khác vẫn chạy. Một lời gọi quá giờ (`TaskCanceledException` từ HttpClient) cũng chỉ là lỗi của hóa đơn đó.",
            "- Người vận hành hủy qua `ct` thì thôi nhận việc mới và ném `OperationCanceledException`.",
          ],
          given: cs`public record IssueReport(int Issued, IReadOnlyList<(int Id, string Error)> Failures);

public interface IEInvoiceApi
{
    // Trả về mã tra cứu của hóa đơn
    Task<string> IssueAsync(int invoiceId, CancellationToken ct);
}

public interface IInvoiceSession : IAsyncDisposable
{
    Task SaveCodeAsync(int invoiceId, string code, CancellationToken ct);
}
`,
          starter: cs`public class InvoiceIssuer(IEInvoiceApi api, Func<IInvoiceSession> openSession)
{
    public const int MaxConcurrency = 8;

    public async Task<IssueReport> RunAsync(IReadOnlyList<int> invoiceIds, CancellationToken ct)
    {
        await using var session = openSession();
        var issued = 0;
        await Task.WhenAll(invoiceIds.Select(async id =>
        {
            var code = await api.IssueAsync(id, ct);
            await session.SaveCodeAsync(id, code, ct);
            issued++;
        }));
        return new IssueReport(issued, []);
    }
}
`,
          tests: cs`using System.Collections.Concurrent;

static int[] Ids(int n) => Enumerable.Range(1, n).ToArray();

Lab.Check("Phát hành hết, lưu đủ mã",
    "Mỗi hóa đơn một lần gọi API và một lần lưu. RunAsync chỉ được trả về khi mọi thứ đã xong. Số Issued sai lệch thường do issued++ chạy song song: dùng Interlocked.Increment.",
    async () =>
    {
        var world = new World();
        var report = await world.Issuer.RunAsync(Ids(300), CancellationToken.None);
        Expect.Equal(300, world.Saved.Count, "số mã đã lưu lúc RunAsync trả về");
        Expect.Equal(300, report.Issued, "Issued");
        Expect.Equal(0, report.Failures.Count, "số lỗi");
        Expect.True(world.Saved.All(s => s.Value == "MA-" + s.Key), "Mỗi hóa đơn phải lưu đúng mã của mình");
    });

Lab.Check("Không bao giờ quá 8 lời gọi cùng lúc",
    "Task.WhenAll trên cả danh sách khởi động mọi lời gọi ngay lập tức. Dùng Parallel.ForEachAsync với MaxDegreeOfParallelism, hoặc SemaphoreSlim.",
    async () =>
    {
        var world = new World();
        await world.Issuer.RunAsync(Ids(200), CancellationToken.None);
        Expect.AtMost(8, world.Calls.Peak, "số lời gọi API cùng lúc, lúc cao nhất");
    });

Lab.Check("Tận dụng đủ 8 luồng",
    "API giả lập chỉ trả lời khi đã có 8 lời gọi cùng đứng chờ. Gọi tuần tự, hoặc giữ một khóa quanh lời gọi API, thì không bao giờ đủ 8.",
    async () =>
    {
        var world = new World();
        var eight = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously); var here = 0;
        world.OnCall = async (_, _) =>
        {
            if (Interlocked.Increment(ref here) == 8) eight.TrySetResult();
            await Task.WhenAny(eight.Task, Task.Delay(3000));
        };
        await world.Issuer.RunAsync(Ids(8), CancellationToken.None);
        Expect.Equal(8, world.Calls.Peak, "số lời gọi API cùng lúc, lúc cao nhất");
    });

Lab.Check("Session không bị dùng chung và luôn được đóng",
    "Session như DbContext: hai thao tác cùng lúc là lỗi. Mỗi hóa đơn mở một session riêng bằng await using.",
    async () =>
    {
        var world = new World();
        var report = await world.Issuer.RunAsync(Ids(200), CancellationToken.None);
        Expect.Equal(0, world.SharedUse, "số lần hai thao tác cùng chạy trên một session");
        Expect.Equal(0, report.Failures.Count, "số lỗi");
        Expect.Equal(0, world.OpenSessions, "số session chưa đóng");
    });

Lab.Check("Hóa đơn lỗi không kéo hóa đơn khác theo",
    "Một vòng ném lỗi ra ngoài thì ForEachAsync thôi phát việc mới. Bắt lỗi ngay trong từng vòng, cất Id và lý do vào một collection an toàn với đa luồng, cuối cùng sắp theo Id.",
    async () =>
    {
        var world = new World { OnCall = (id, _) => id % 25 == 0 ? throw new HttpRequestException("MST không hợp lệ " + id) : Task.CompletedTask };
        var report = await world.Issuer.RunAsync(Ids(200), CancellationToken.None);
        Expect.Equal(192, report.Issued, "Issued");
        Expect.Sequence([25, 50, 75, 100, 125, 150, 175, 200], report.Failures.Select(f => f.Id), "Id của các hóa đơn lỗi");
        Expect.Contains("MST không hợp lệ 25", report.Failures[0].Error, "lý do lỗi");
        Expect.Equal(0, world.OpenSessions, "số session chưa đóng");
    });

Lab.Check("Một lời gọi quá giờ không dừng cả job",
    "HttpClient hết giờ ném TaskCanceledException, là con của OperationCanceledException. Đừng phân biệt bằng kiểu exception, hãy nhìn ct.IsCancellationRequested.",
    async () =>
    {
        var world = new World { OnCall = (id, _) => id == 5 ? throw new TaskCanceledException("HttpClient.Timeout 100 giây") : Task.CompletedTask };
        IssueReport report;
        try { report = await world.Issuer.RunAsync(Ids(100), CancellationToken.None); }
        catch (OperationCanceledException) { Expect.Fail("Một hóa đơn quá giờ đã làm dừng cả job"); return; }
        Expect.Equal(99, report.Issued, "Issued");
        Expect.Sequence([5], report.Failures.Select(f => f.Id), "Id của các hóa đơn lỗi");
    });

Lab.Check("Người vận hành hủy thì dừng sớm và báo là đã hủy",
    "Truyền ct vào ParallelOptions.CancellationToken và vào từng lời gọi. Khi ct đã hủy thì đừng ghi việc đó thành lỗi, hãy để OperationCanceledException đi ra ngoài.",
    async () =>
    {
        using var cts = new CancellationTokenSource();
        var world = new World();
        world.OnCall = async (id, ct) => { if (world.Calls.Total >= 40) cts.Cancel(); await Task.Delay(5, ct); };
        await Expect.ThrowsAsync<OperationCanceledException>(() => world.Issuer.RunAsync(Ids(2000), cts.Token), "RunAsync khi bị hủy");
        Expect.AtMost(100, world.Calls.Total, "số lời gọi API đã bắt đầu");
        Expect.Equal(0, world.OpenSessions, "số session chưa đóng");
    });

Lab.Done();

sealed class World : IEInvoiceApi
{
    int _open, _shared;
    public Gauge Calls { get; } = new();
    public ConcurrentDictionary<int, string> Saved { get; } = new();
    public int OpenSessions => Volatile.Read(ref _open);
    public int SharedUse => Volatile.Read(ref _shared);
    public Func<int, CancellationToken, Task> OnCall = (_, _) => Task.CompletedTask;
    public InvoiceIssuer Issuer => new(this, () => new Session(this));

    public async Task<string> IssueAsync(int id, CancellationToken ct)
    {
        using var _ = Calls.Enter();
        await Task.Delay(1, ct);
        await OnCall(id, ct);
        return "MA-" + id;
    }

    sealed class Session : IInvoiceSession
    {
        readonly World _world; int _busy, _closed;
        public Session(World world) { _world = world; Interlocked.Increment(ref world._open); }
        public async Task SaveCodeAsync(int id, string code, CancellationToken ct)
        {
            if (Interlocked.Exchange(ref _busy, 1) == 1)
            {
                Interlocked.Increment(ref _world._shared);
                throw new InvalidOperationException("A second operation was started on this context instance before a previous operation completed.");
            }
            await Task.Delay(1, ct);
            _world.Saved[id] = code;
            Volatile.Write(ref _busy, 0);
        }
        public ValueTask DisposeAsync() { if (Interlocked.Exchange(ref _closed, 1) == 0) Interlocked.Decrement(ref _world._open); return ValueTask.CompletedTask; }
    }
}
`,
          solution: cs`using System.Collections.Concurrent;

public class InvoiceIssuer(IEInvoiceApi api, Func<IInvoiceSession> openSession)
{
    public const int MaxConcurrency = 8;

    public async Task<IssueReport> RunAsync(IReadOnlyList<int> invoiceIds, CancellationToken ct)
    {
        var issued = 0;
        var failures = new ConcurrentQueue<(int Id, string Error)>();
        var options = new ParallelOptions { MaxDegreeOfParallelism = MaxConcurrency, CancellationToken = ct };

        await Parallel.ForEachAsync(invoiceIds, options, async (id, token) =>
        {
            try
            {
                var code = await api.IssueAsync(id, token);
                await using var session = openSession();
                await session.SaveCodeAsync(id, code, token);
                Interlocked.Increment(ref issued);
            }
            catch (Exception ex) when (!token.IsCancellationRequested)
            {
                // Không ai yêu cầu hủy, nên đây là lỗi của riêng hóa đơn này, kể cả khi là quá giờ
                failures.Enqueue((id, ex.Message));
            }
        });

        return new IssueReport(issued, failures.OrderBy(f => f.Id).ToList());
    }
}
`,
          hints: [
            "`Parallel.ForEachAsync(ids, options, async (id, token) => { … })`. Mọi thứ của riêng một hóa đơn, kể cả session, nằm bên trong lambda.",
            "Đặt `try/catch` bên trong lambda với bộ lọc `when (!token.IsCancellationRequested)`. Có người hủy thì bộ lọc cho exception đi qua và job dừng lại.",
          ],
          debrief: "Còn một khe đáng sợ: API đã phát hành hóa đơn nhưng lưu mã thất bại. Chạy lại là phát hành lần hai, và hóa đơn đã phát hành thì không xóa được. Vì vậy với việc không hoàn tác được, hãy ghi trạng thái “đang phát hành” trước khi gọi, và khi chạy lại thì hỏi nhà cung cấp xem hóa đơn đó đã có chưa. Project cuối module làm đúng việc này với thanh toán.",
        },
      ],
      recall: [
        {
          q: "Đoạn này in ra gì trước tiên?",
          code: cs`Parallel.ForEach(new[] { 1, 2, 3 }, async i =>
{
    await Task.Delay(1000);
    Console.WriteLine(i);
});
Console.WriteLine("Xong");`,
          options: [
            { t: "Xong", ok: true, why: "Lambda là async void nên `ForEach` chỉ chờ tới `await` đầu tiên của mỗi vòng. Một giây sau các số mới hiện ra, nếu process còn sống." },
            { t: "1, 2, 3 theo thứ tự nào đó", why: "Điều này đúng với `await Parallel.ForEachAsync(...)`, vốn chờ từng Task." },
            { t: "Không biên dịch được", why: "Lambda `async` khớp với `Action<int>` nên compiler chấp nhận. Vì vậy lỗi này rất dễ lọt." },
            { t: "Văng exception vì trộn hai kiểu song song", why: "Không có gì ném lỗi ở đây. Chỉ khi bên trong lambda có exception thì process mới sập." },
          ],
        },
        {
          q: "Đối tác cho tối đa 50 lời gọi mỗi giây, mỗi lời gọi mất khoảng 400 ms. Đặt mức đồng thời bao nhiêu để dùng gần hết hạn mức?",
          options: [
            { t: "20", ok: true, why: "50 lời gọi/giây × 0,4 giây = 20 lời gọi đang chạy tại mỗi thời điểm." },
            { t: "50", why: "50 luồng, mỗi luồng 2,5 lời gọi mỗi giây, thành 125 lời gọi/giây. Bạn sẽ nhận 429." },
            { t: "125", why: "Đó là 50 ÷ 0,4. Phép tính đúng là nhân, không phải chia." },
            { t: "8, bằng số core của máy", why: "Các luồng chỉ đứng chờ mạng nên số core không liên quan. 8 luồng chỉ được 20 lời gọi/giây." },
          ],
        },
      ],
    },

    "m-channel-backpressure": {
      can: "Dựng hàng đợi trong bộ nhớ biết nói “tôi đầy rồi”, gom lô để ghi nhanh, và tắt service mà không mất việc đã nhận.",
      master: ["M1", "M2", "M4"],
      minutes: 55,
      sections: [
        {
          h: "Hàng đợi không giới hạn chỉ dời lúc chết",
          p: [
            "Sự kiện tới 5.000 cái mỗi giây, database ghi được 3.000. Mỗi giây dư 2.000 cái nằm lại trong RAM. Mỗi cái 1 KB thì một giờ là khoảng 7 GB. `Channel.CreateUnbounded` không bao giờ từ chối ai, nên RAM là thứ duy nhất dừng nó lại.",
            "**Backpressure** là khả năng nói ngược về phía gửi: tôi đang quá tải, chậm lại. Hệ thống không có nó thì vẫn chịu được giờ thường, và chết đúng giờ cao điểm.",
          ],
        },
        {
          h: "Bounded channel và một cái bẫy trong TryWrite",
          p: ["`Channel.CreateBounded<T>(capacity)` đặt trần. `FullMode` quyết định chuyện gì xảy ra khi đầy. Kết quả chạy thử với sức chứa 2, gọi `TryWrite` lần lượt 1, 2, 3, 4:"],
          table: {
            head: ["FullMode", "`TryWrite` trả về", "Còn lại trong channel"],
            rows: [
              ["`Wait` (mặc định)", "true, true, **false, false**", "1, 2"],
              ["`DropWrite`", "true, true, true, true", "1, 2"],
              ["`DropOldest`", "true, true, true, true", "3, 4"],
              ["`DropNewest`", "true, true, true, true", "1, 4"],
            ],
          },
          after: ["Với ba chế độ Drop, `TryWrite` trả về true **cả khi dữ liệu bị vứt**. Dùng `DropWrite` rồi trả 202 cho client là nói dối. Muốn biết mà từ chối thì giữ `Wait` và dùng `TryWrite`. Muốn vứt có chủ đích thì truyền thêm callback `itemDropped` để đếm."],
        },
        {
          h: "Từ chối hay bắt chờ",
          p: [
            "`TryWrite` trả false thì trả 429 hoặc 503 kèm `Retry-After`. Client biết ngay và tự lùi lại.",
            "`WriteAsync` thì bắt request đứng chờ chỗ trống. Nó không giữ thread, nhưng giữ request, bộ nhớ và kết nối của client. Client chờ quá hạn sẽ gửi lại, thành ra tải tăng thêm đúng lúc đang nghẽn. Dùng cách này thì phải có giới hạn thời gian ngắn.",
          ],
        },
        {
          h: "Gom lô mà không bắt ai chờ",
          p: ["Chờ đủ 500 cái mới ghi thì lúc vắng khách, 37 sự kiện cuối nằm lại vô thời hạn. Cách tự nhiên: chờ có ít nhất một cái, rồi lấy hết những gì đang có sẵn, tối đa một lô. Tải thấp thì lô nhỏ và ghi ngay. Tải cao thì lô tự đầy lên."],
          code: cs`while (await reader.WaitToReadAsync())
{
    var batch = new List<TrackingEvent>(500);
    while (batch.Count < 500 && reader.TryRead(out var e)) batch.Add(e);
    await SaveAsync(batch);
}`,
        },
        {
          h: "Tắt êm và giới hạn của RAM",
          p: [
            "Lúc tắt, gọi `Writer.Complete()`: không ai ghi thêm được, người đọc đọc nốt phần còn lại rồi `WaitToReadAsync` trả về false. Đừng hủy vòng đọc bằng token ngay, vì như thế là bỏ những gì đã nhận. Host mặc định cho 30 giây để tắt; Kubernetes cũng có đồng hồ riêng.",
            "Process bị giết đột ngột thì mọi thứ trong RAM mất, không cách nào khác. Sự kiện tracking mất vài giây dữ liệu thường chấp nhận được. Đơn hàng thì không: chúng phải nằm trong database hoặc message broker **trước** khi bạn trả lời khách.",
          ],
        },
      ],
      fix: {
        title: "Có trần, có câu trả lời khi đầy",
        code: cs`var channel = Channel.CreateBounded<TrackingEvent>(new BoundedChannelOptions(10_000)
{
    FullMode = BoundedChannelFullMode.Wait,   // TryWrite trả false khi đầy
    SingleReader = true,
});

app.MapPost("/track", (TrackingEvent e, HttpContext http) =>
{
    if (channel.Writer.TryWrite(e)) return Results.Accepted();
    http.Response.Headers.RetryAfter = "2";
    return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
});`,
        why: [
          "Chọn sức chứa theo thời gian: 10.000 sự kiện khi ghi được 3.000 cái mỗi giây là khoảng 3 giây dự trữ. Hàng đợi dài hơn chỉ làm dữ liệu cũ hơn.",
          "Theo dõi hai con số: số phần tử đang chờ và số lần từ chối. Cái đầu tăng dần là báo trước, cái sau khác 0 là đang mất khách.",
        ],
      },
      mistakes: [
        { wrong: "Tăng RAM của pod từ 6 GB lên 12 GB.", right: "Chênh lệch tốc độ vẫn còn, nên chỉ dời lúc chết. Đặt trần, tăng tốc phía ghi, và cho phía gửi biết khi đầy." },
        { wrong: "Vòng đọc không bắt lỗi: một lần ghi thất bại là `BackgroundService` dừng hẳn.", right: "Mặc định host sẽ tắt theo. Thử lại lô bị lỗi có khoảng nghỉ, ghi log, và giữ vòng đọc sống." },
        { wrong: "Trả 202 cho đơn hàng rồi để nó trong channel.", right: "202 là lời hứa. Chỉ hứa khi dữ liệu đã nằm ở nơi sống sót qua restart." },
      ],
      followUp: "Request chờ `WriteAsync` không giữ thread, nên thread pool vẫn ổn. Thứ bị giữ là request đang mở: bộ nhớ cho body, kết nối, và chỗ trong giới hạn của reverse proxy. Hàng nghìn request treo cùng lúc sẽ thành một hàng đợi thứ hai, không ai đếm và không có trần. Client hết kiên nhẫn sẽ gửi lại, tải tăng thêm. Đặt timeout ở ba nơi, ngắn dần từ ngoài vào trong: client 5 giây, proxy 4 giây, còn lời gọi `WriteAsync` thì khoảng 1 giây bằng `CancellationTokenSource.CreateLinkedTokenSource(ct)` và `CancelAfter`. Hết 1 giây thì trả 503 kèm `Retry-After`. Với đường dẫn cần phản hồi nhanh, dùng `TryWrite` và từ chối ngay thường tốt hơn.",
      practice: [
        {
          type: "csharp",
          title: "Bộ đệm sự kiện không mất việc",
          minutes: 30,
          brief: [
            "Service nhận sự kiện quét mã ở cổng soát vé và ghi xuống kho dữ liệu theo lô. Bản hiện tại ngốn RAM lúc đông, mất sự kiện mỗi lần deploy, và một lần ghi lỗi là ngừng ghi luôn.",
            "Viết lại `EventBuffer`:",
            "- `TryAccept` trả về true khi đã nhận, false khi đang có `capacity` sự kiện chờ. Trả lời ngay, không chờ. Đã trả true thì sự kiện đó **phải** được ghi.",
            "- Ghi theo lô tối đa `batchSize`. Đang có nhiều sự kiện chờ thì phải gom đầy lô. Chỉ có một sự kiện thì cũng ghi ngay, không chờ đủ lô.",
            "- `SaveAsync` lỗi thì nghỉ `retryDelay` rồi thử lại **chính lô đó**, không mất, không làm dừng vòng ghi.",
            "- `StopAsync` thôi nhận sự kiện mới, và chỉ trả về khi mọi sự kiện đã nhận đều được ghi.",
          ],
          given: cs`public record ScanEvent(int Id);

public interface IEventStore { Task SaveAsync(IReadOnlyList<ScanEvent> batch); }
`,
          starter: cs`using System.Threading.Channels;

public class EventBuffer(IEventStore store, int capacity, int batchSize, TimeSpan retryDelay)
{
    private readonly Channel<ScanEvent> _channel = Channel.CreateUnbounded<ScanEvent>();
    private readonly CancellationTokenSource _stop = new();
    private Task _loop = Task.CompletedTask;

    public bool TryAccept(ScanEvent e) => _channel.Writer.TryWrite(e);

    public void Start() => _loop = Task.Run(LoopAsync);

    public async Task StopAsync()
    {
        _stop.Cancel();
        try { await _loop; } catch (OperationCanceledException) { }
    }

    private async Task LoopAsync()
    {
        var batch = new List<ScanEvent>();
        await foreach (var e in _channel.Reader.ReadAllAsync(_stop.Token))
        {
            batch.Add(e);
            if (batch.Count < batchSize) continue;
            await store.SaveAsync(batch);
            batch.Clear();
        }
    }
}
`,
          tests: cs`using System.Collections.Concurrent;

static EventBuffer New(IEventStore store, int capacity, int batchSize) => new(store, capacity, batchSize, TimeSpan.FromMilliseconds(5));

static async Task Stop(EventBuffer buffer)
{
    try { await buffer.StopAsync().WaitAsync(TimeSpan.FromSeconds(8)); }
    catch (TimeoutException) { Expect.Fail("StopAsync không trả về sau 8 giây"); }
}

Lab.Check("Đầy thì từ chối, và đã nhận thì phải ghi",
    "Channel không giới hạn nhận mãi cho tới khi hết RAM. Dùng CreateBounded. Nếu TryAccept vẫn luôn trả true thì bạn đang dùng một chế độ Drop: TryWrite trả true cả khi vứt dữ liệu.",
    async () =>
    {
        var store = new Store();
        var buffer = New(store, capacity: 100, batchSize: 30);
        var accepted = Enumerable.Range(1, 150).Where(i => buffer.TryAccept(new ScanEvent(i))).ToList();
        Expect.Equal(100, accepted.Count, "số sự kiện được nhận khi chưa ai ghi");
        buffer.Start();
        await Stop(buffer);
        Expect.Sequence(accepted, store.Ids.Order(), "các sự kiện đã ghi");
    }, timeoutMs: 15000);

Lab.Check("Nhiều sự kiện đang chờ thì gom đầy lô",
    "Ghi từng sự kiện là một lượt đi về database cho mỗi cái. Lấy hết những gì đang có sẵn bằng TryRead, tối đa batchSize, rồi mới ghi.",
    async () =>
    {
        var store = new Store();
        var buffer = New(store, capacity: 1000, batchSize: 200);
        for (var i = 1; i <= 1000; i++) buffer.TryAccept(new ScanEvent(i));
        buffer.Start();
        await Stop(buffer);
        Expect.Equal(1000, store.Ids.Count, "số sự kiện đã ghi");
        Expect.AtMost(6, store.Batches.Count, "số lần ghi");
        Expect.AtMost(200, store.Batches.Max(), "lô lớn nhất");
    }, timeoutMs: 15000);

Lab.Check("Một sự kiện lẻ cũng được ghi ngay",
    "Chờ đủ lô thì lúc vắng khách, vài sự kiện cuối nằm lại mãi. Có gì ghi nấy: WaitToReadAsync chờ có ít nhất một cái, rồi ghi luôn những gì lấy được.",
    async () =>
    {
        var store = new Store();
        var buffer = New(store, capacity: 100, batchSize: 50);
        buffer.Start();
        buffer.TryAccept(new ScanEvent(1));
        await Until(() => store.Ids.Count == 1, "Sự kiện lẻ chưa được ghi sau 5 giây");
        await Stop(buffer);
    }, timeoutMs: 15000);

Lab.Check("Stop ghi nốt mọi thứ rồi mới trả về",
    "Hủy vòng đọc bằng token là bỏ lại phần đang chờ. Gọi Writer.Complete() rồi chờ vòng đọc tự kết thúc.",
    async () =>
    {
        var store = new Store { DelayMs = 10 };
        var buffer = New(store, capacity: 1000, batchSize: 20);
        buffer.Start();
        for (var i = 1; i <= 500; i++) Expect.True(buffer.TryAccept(new ScanEvent(i)), $"sự kiện {i} phải được nhận");
        await Stop(buffer);
        Expect.Equal(500, store.Ids.Count, "số sự kiện đã ghi lúc StopAsync trả về");
        Expect.False(buffer.TryAccept(new ScanEvent(999)), "Đã dừng thì không được nhận thêm");
    }, timeoutMs: 20000);

Lab.Check("Ghi lỗi thì thử lại đúng lô đó",
    "Exception thoát ra khỏi vòng đọc là vòng đọc chết, mọi sự kiện sau đó nằm lại. Bắt lỗi quanh SaveAsync và thử lại cùng một lô trước khi đọc lô mới.",
    async () =>
    {
        var store = new Store { Failures = 3 };
        var buffer = New(store, capacity: 500, batchSize: 50);
        for (var i = 1; i <= 200; i++) buffer.TryAccept(new ScanEvent(i));
        buffer.Start();
        await Until(() => store.Ids.Count == 200, "Vòng ghi không hồi phục sau 3 lần lỗi");
        await Stop(buffer);
        Expect.Sequence(Enumerable.Range(1, 200), store.Ids.Order(), "các sự kiện đã ghi, không thiếu, không trùng");
    }, timeoutMs: 15000);

Lab.Check("8 cổng cùng gửi, nhận bao nhiêu ghi đủ bấy nhiêu",
    "So tập sự kiện mà TryAccept trả true với tập đã ghi. Lệch nhau nghĩa là có lúc bạn hứa đã nhận mà không giữ lời.",
    async () =>
    {
        var store = new Store { DelayMs = 1 };
        var buffer = New(store, capacity: 200, batchSize: 50);
        buffer.Start();
        var accepted = new ConcurrentQueue<int>(); var rejected = 0;
        using var start = new Barrier(8);
        var threads = Enumerable.Range(0, 8).Select(w => new Thread(() =>
        {
            start.SignalAndWait();
            for (var i = 0; i < 1000; i++)
                if (buffer.TryAccept(new ScanEvent(w * 1000 + i))) accepted.Enqueue(w * 1000 + i); else { Interlocked.Increment(ref rejected); Thread.Yield(); }
        })).ToList();
        threads.ForEach(t => t.Start());
        threads.ForEach(t => t.Join());
        await Stop(buffer);
        Expect.Equal(8000, accepted.Count + rejected, "tổng số lần gửi");
        Expect.Equal(accepted.Count, store.Ids.Count, "số sự kiện đã ghi");
        Expect.Sequence(accepted.Order(), store.Ids.Order(), "các sự kiện đã ghi");
    }, timeoutMs: 20000);

Lab.Done();

static async Task Until(Func<bool> ready, string otherwise)
{
    for (var i = 0; i < 500 && !ready(); i++) await Task.Delay(10);
    Expect.True(ready(), otherwise);
}

sealed class Store : IEventStore
{
    readonly ConcurrentQueue<int> _ids = new(); readonly ConcurrentQueue<int> _batches = new();
    public int DelayMs, Failures;
    public IReadOnlyCollection<int> Ids => _ids;
    public IReadOnlyCollection<int> Batches => _batches;
    public async Task SaveAsync(IReadOnlyList<ScanEvent> batch)
    {
        if (DelayMs > 0) await Task.Delay(DelayMs);
        if (Interlocked.Decrement(ref Failures) >= 0) throw new IOException("kho dữ liệu không trả lời");
        foreach (var e in batch) _ids.Enqueue(e.Id);
        _batches.Enqueue(batch.Count);
    }
}
`,
          solution: cs`using System.Threading.Channels;

public class EventBuffer(IEventStore store, int capacity, int batchSize, TimeSpan retryDelay)
{
    // Chế độ Wait: TryWrite trả false khi đầy. Các chế độ Drop trả true cả khi vứt dữ liệu.
    private readonly Channel<ScanEvent> _channel = Channel.CreateBounded<ScanEvent>(
        new BoundedChannelOptions(capacity) { FullMode = BoundedChannelFullMode.Wait, SingleReader = true });

    private Task _loop = Task.CompletedTask;

    public bool TryAccept(ScanEvent e) => _channel.Writer.TryWrite(e);

    public void Start() => _loop = Task.Run(LoopAsync);

    public async Task StopAsync()
    {
        _channel.Writer.TryComplete();   // không nhận thêm, nhưng phần đã nhận vẫn đọc được
        await _loop;
    }

    private async Task LoopAsync()
    {
        // Trả về false khi channel đã đóng và đã đọc hết
        while (await _channel.Reader.WaitToReadAsync())
        {
            var batch = new List<ScanEvent>(batchSize);
            while (batch.Count < batchSize && _channel.Reader.TryRead(out var e)) batch.Add(e);
            await SaveWithRetryAsync(batch);
        }
    }

    private async Task SaveWithRetryAsync(IReadOnlyList<ScanEvent> batch)
    {
        while (true)
        {
            try
            {
                await store.SaveAsync(batch);
                return;
            }
            catch (Exception)
            {
                await Task.Delay(retryDelay);
            }
        }
    }
}
`,
          hints: [
            "Thay `ReadAllAsync` bằng hai vòng lồng nhau: vòng ngoài `WaitToReadAsync`, vòng trong `TryRead` tới khi hết hoặc đủ lô.",
            "Để dừng êm, đừng hủy vòng đọc. `Writer.TryComplete()` khiến `TryWrite` trả false và `WaitToReadAsync` trả false sau khi đã đọc hết.",
          ],
          debrief: "Lời giải thử lại mãi mãi, đúng như đề bài. Trong thực tế hãy thêm hai thứ. Khoảng nghỉ tăng dần để không dội vào một kho dữ liệu đang hỏng. Và một hạn cho lúc tắt: quá 25 giây mà kho vẫn hỏng thì ghi phần còn lại ra file, vì hệ điều hành sẽ không chờ bạn. Lưu ý thêm: nếu kho đã ghi xong mà vẫn báo lỗi, thử lại sẽ ghi trùng, nên phía kho cần khóa duy nhất theo mã sự kiện.",
        },
      ],
      recall: [
        {
          q: "Endpoint dùng channel `DropOldest` sức chứa 1.000 và trả 202 khi `TryWrite` trả true. Nhận xét nào đúng?",
          options: [
            { t: "Client luôn nhận 202, kể cả lúc dữ liệu đang bị vứt", ok: true, why: "`DropOldest` luôn nhận cái mới và vứt cái cũ nhất, `TryWrite` trả true. Cần callback `itemDropped` để biết đã vứt bao nhiêu." },
            { t: "Khi đầy, client nhận 503 vì `TryWrite` trả false", why: "Chỉ chế độ `Wait` mới trả false khi đầy." },
            { t: "Khi đầy, request đứng chờ tới lúc có chỗ trống", why: "`TryWrite` không bao giờ chờ. Chờ là hành vi của `WriteAsync` ở chế độ `Wait`." },
            { t: "RAM vẫn tăng mãi vì channel giữ cả phần đã vứt", why: "Phần bị vứt không còn ai giữ nên GC thu hồi được. RAM có trần." },
          ],
        },
        {
          q: "Khách đặt hàng, API trả 202 rồi đưa đơn vào channel trong bộ nhớ. Pod bị OOMKilled. Đơn đó ra sao, và sửa thế nào?",
          options: [
            { t: "Mất. Lưu đơn vào database hoặc broker trước khi trả 202", ok: true, why: "Bộ nhớ biến mất cùng process. Chỉ được hứa sau khi dữ liệu nằm ở nơi sống sót qua restart." },
            { t: "Mất. Đổi sang bounded channel để tránh OOM", why: "Giảm được một lý do chết, nhưng deploy, lỗi phần cứng, hay bị giết đột ngột vẫn làm mất đơn." },
            { t: "Còn. `Writer.Complete()` được gọi khi process tắt", why: "OOMKilled là bị giết ngay lập tức. Không dòng code nào của bạn được chạy nữa." },
            { t: "Còn. Kubernetes chuyển bộ nhớ sang pod mới", why: "Pod mới bắt đầu từ con số không. Kubernetes không chép bộ nhớ của process." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-middle-concurrency",
    title: "Bộ xử lý đơn hàng dưới tải đồng thời",
    goal: "Tự viết hàng đợi đơn hàng trong database và worker xử lý nó: nhiều worker chạy song song, worker chết lúc nào cũng được, client gửi lại bao nhiêu lần cũng được, mà không bán vượt, không trừ tiền hai lần, không mất đơn.",
    master: ["M2", "M5"],
    minutes: 150,
    brief: [
      "Đây là bài khó nhất của chặng Middle và là lõi của tiêu chí M2. Hãy vẽ sơ đồ trạng thái ra giấy trước khi viết code.",
      "Project gồm hai phần: viết `OrderQueue` và `OrderWorker`, rồi review một bản khác và giải thích con số đối soát.",
    ],
    parts: [
      {
        type: "csharp",
        title: "Viết OrderQueue và OrderWorker",
        minutes: 120,
        requires: "ef",
        brief: [
          "Đơn được ghi vào bảng `OrderJobs` rồi mới trả lời khách. Nhiều worker trên nhiều server cùng lấy việc từ bảng này.",
          "`OrderQueue.EnqueueAsync`: lưu đơn, trả về Id. Cùng `requestId` gửi lại, kể cả cùng lúc, thì trả về Id của đơn đã có.",
          "`OrderWorker.RunOnceAsync`: lấy **một** đơn, xử lý tới trạng thái cuối, trả về true. Không có đơn nào lấy được thì trả về false.",
          "- Lấy đơn bằng cách giữ chỗ có hạn: ghi `LockedUntil` = bây giờ + `Lease`. Đơn đang có worker giữ thì worker khác bỏ qua. Quá hạn mà chưa xong thì worker khác được lấy lại và **làm tiếp** từ chỗ dở.",
          "- Hết hàng: đơn thành `Rejected`, không gọi cổng thanh toán.",
          "- Đủ hàng: giữ hàng trước (`Reserved`), rồi mới trừ tiền. Trừ được thì `Done`. Bị từ chối thì trả hàng lại kho và `Rejected`.",
          "- Worker chết ở **bất kỳ** điểm nào rồi worker khác làm tiếp: kho chỉ trừ một lần, khách chỉ bị trừ tiền một lần.",
          "- Không mở transaction trong lúc gọi cổng thanh toán.",
          "- Worker chậm quá hạn giữ chỗ rồi tỉnh dậy cũng không được làm sai kết quả của worker đã làm thay nó.",
          "Lấy giờ từ `clock`. Cổng thanh toán nhận idempotency key: cùng key thì trả lại kết quả cũ, không trừ tiền thêm.",
        ],
        given: cs`using System.ComponentModel.DataAnnotations;
using Microsoft.Data.Sqlite;

public enum JobStatus { Pending, Reserved, Done, Rejected }

public class Product { [Key] public string Sku { get; set; } = ""; public int Stock { get; set; } }

public class OrderJob
{
    public int Id { get; set; }
    public string RequestId { get; set; } = "";
    public string Sku { get; set; } = "";
    public int Qty { get; set; }
    public decimal Amount { get; set; }
    public JobStatus Status { get; set; }
    // Worker đang giữ đơn tới thời điểm này (giờ UTC). Đã qua thì ai cũng lấy được.
    public DateTime LockedUntil { get; set; } = DateTime.UnixEpoch;
}

public class ShopDb(DbContextOptions<ShopDb> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<OrderJob> OrderJobs => Set<OrderJob>();

    protected override void OnModelCreating(ModelBuilder model) =>
        model.Entity<OrderJob>().HasIndex(j => j.RequestId).IsUnique();
}

public interface IPaymentGateway
{
    // true: đã trừ tiền. false: thẻ bị từ chối. Cùng key thì trả lại đúng kết quả cũ.
    Task<bool> ChargeAsync(string idempotencyKey, decimal amount);
}

public static class DbErrors
{
    public static bool IsDuplicate(DbUpdateException ex) => ex.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 };
}
`,
        starter: cs`public class OrderQueue(ShopDb db)
{
    public Task<int> EnqueueAsync(string requestId, string sku, int qty, decimal amount) => throw new NotImplementedException();
}

// newDb tạo một DbContext mới. Mỗi bước nên dùng context riêng.
public class OrderWorker(Func<ShopDb> newDb, IPaymentGateway payments, TimeProvider clock)
{
    public static readonly TimeSpan Lease = TimeSpan.FromSeconds(30);

    public Task<bool> RunOnceAsync() => throw new NotImplementedException();
}
`,
        tests: cs`using System.Collections.Concurrent;
using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

static OrderJob Job(int i, int qty = 1) => new() { RequestId = "R" + i, Sku = "AO", Qty = qty, Amount = 100_000m * qty };
static Action<ShopDb> Shop(int stock, int jobs) => d => { d.Add(new Product { Sku = "AO", Stock = stock }); d.AddRange(Enumerable.Range(1, jobs).Select(i => Job(i))); };
static int Count(LabDb<ShopDb> lab, JobStatus s) => lab.Read(d => d.OrderJobs.Count(j => j.Status == s));
static int Stock(LabDb<ShopDb> lab) => lab.Read(d => d.Products.Single().Stock);

// n worker chạy trên n thread riêng tới khi không còn đơn nào lấy được
static Task Workers(int n, Func<OrderWorker> create) => Task.WhenAll(Enumerable.Range(0, n).Select(_ => Task.Factory.StartNew(async () =>
{
    var worker = create();
    while (await worker.RunOnceAsync()) { }
}, TaskCreationOptions.LongRunning).Unwrap()));

Lab.Check("Client gửi lại 12 lần cùng lúc, chỉ có một đơn",
    "Kiểm tra rồi mới thêm luôn có khoảng hở. Cứ thêm, để unique index chặn, gặp lỗi trùng thì đọc lại đơn đã có và trả về Id của nó.",
    async () =>
    {
        using var lab = LabDb<ShopDb>.Concurrent(o => new ShopDb(o)).Seed(Shop(100, 0));
        using var start = new Barrier(12);
        var ids = await Task.WhenAll(Enumerable.Range(0, 12).Select(_ => Task.Factory.StartNew(async () =>
        {
            await using var db = lab.New();
            start.SignalAndWait();
            return await new OrderQueue(db).EnqueueAsync("R-1", "AO", 2, 200_000m);
        }, TaskCreationOptions.LongRunning).Unwrap()));
        Expect.Equal(1, lab.Read(d => d.OrderJobs.Count()), "số đơn trong bảng");
        Expect.Equal(1, ids.Distinct().Count(), "số Id khác nhau trả về");
        Expect.Equal(lab.Read(d => d.OrderJobs.Single().Id), ids[0], "Id trả về");
        await using var again = lab.New();
        Expect.True(await new OrderQueue(again).EnqueueAsync("R-2", "AO", 1, 100_000m) != ids[0], "Đơn khác phải có Id khác");
    }, timeoutMs: 30000);

Lab.Check("Một worker: đủ hàng, hết hàng, thẻ bị từ chối",
    "Ba kết cục cơ bản. Hết hàng thì không được gọi cổng thanh toán. Thẻ bị từ chối thì trả hàng lại kho.",
    async () =>
    {
        using var lab = LabDb<ShopDb>.Memory(o => new ShopDb(o)).Seed(d => { d.Add(new Product { Sku = "AO", Stock = 5 }); d.AddRange(Job(1, 3), Job(2, 4), Job(3, 2)); });
        var bank = new Bank { Declined = { "R3" } };
        var worker = new OrderWorker(lab.New, bank, new ManualClock());
        for (var i = 1; i <= 3; i++) Expect.True(await worker.RunOnceAsync(), $"lần chạy {i} phải lấy được đơn");
        Expect.False(await worker.RunOnceAsync(), "Hết đơn thì phải trả về false");
        Expect.Sequence([JobStatus.Done, JobStatus.Rejected, JobStatus.Rejected], lab.Read(d => d.OrderJobs.OrderBy(j => j.Id).Select(j => j.Status).ToList()), "trạng thái ba đơn");
        Expect.Equal(2, Stock(lab), "tồn kho");
        Expect.Equal(1, bank.Charged.Count, "số khách bị trừ tiền");
        Expect.False(bank.Asked.Contains("R2"), "Đơn hết hàng không được gọi cổng thanh toán");
    });

Lab.Check("6 worker, 30 đơn, còn 10 món",
    "Hai worker cùng đọc thấy một đơn rảnh thì chỉ một được giữ: giữ chỗ bằng UPDATE có điều kiện rồi nhìn số dòng sửa được. Kho cũng trừ bằng UPDATE có điều kiện.",
    async () =>
    {
        using var lab = LabDb<ShopDb>.Concurrent(o => new ShopDb(o)).Seed(Shop(10, 30));
        var bank = new Bank();
        await Workers(6, () => new OrderWorker(lab.New, bank, TimeProvider.System));
        Expect.Equal(10, Count(lab, JobStatus.Done), "số đơn Done");
        Expect.Equal(20, Count(lab, JobStatus.Rejected), "số đơn Rejected");
        Expect.Equal(0, Stock(lab), "tồn kho");
        Expect.Equal(10, bank.Charged.Count, "số khách bị trừ tiền");
        Expect.Equal(10, bank.Asked.Count, "số lần gọi cổng thanh toán");
    }, timeoutMs: 60000);

Lab.Check("Đơn đang có người giữ thì bỏ qua, quá hạn thì làm tiếp",
    "Worker đầu treo ở cổng thanh toán. Trước khi hết hạn giữ chỗ, worker khác không được đụng vào. Sau khi hết hạn thì phải lấy lại được, và làm tiếp chứ không giữ hàng thêm lần nữa.",
    async () =>
    {
        using var lab = LabDb<ShopDb>.Concurrent(o => new ShopDb(o)).Seed(Shop(5, 1));
        var clock = new ManualClock(); var hang = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously); var reached = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var stuck = Task.Run(() => new OrderWorker(lab.New, new HangingBank(reached, hang), clock).RunOnceAsync());
        await reached.Task.WaitAsync(TimeSpan.FromSeconds(5));
        var bank = new Bank();
        var other = new OrderWorker(lab.New, bank, clock);
        Expect.False(await other.RunOnceAsync(), "Đơn đang có người giữ mà vẫn bị lấy");
        clock.Advance(OrderWorker.Lease + TimeSpan.FromSeconds(1));
        Expect.True(await other.RunOnceAsync(), "Đơn quá hạn giữ chỗ phải lấy lại được");
        Expect.Equal(1, Count(lab, JobStatus.Done), "số đơn Done");
        Expect.Equal(4, Stock(lab), "tồn kho");
        hang.SetResult(true);
        await stuck;
        Expect.Equal(4, Stock(lab), "tồn kho sau khi worker chậm tỉnh dậy");
    }, timeoutMs: 20000);

Lab.Check("Worker chậm tỉnh dậy không trả hàng lần thứ hai",
    "Thẻ bị từ chối. Worker thay thế đã trả hàng về kho và đóng đơn. Worker chậm tỉnh dậy cũng định trả hàng. Chuyển trạng thái bằng UPDATE có điều kiện 'chỉ khi đơn còn Reserved', và chỉ người chuyển được mới trả hàng.",
    async () =>
    {
        using var lab = LabDb<ShopDb>.Concurrent(o => new ShopDb(o)).Seed(Shop(5, 1));
        var clock = new ManualClock(); var hang = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously); var reached = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var stuck = Task.Run(() => new OrderWorker(lab.New, new HangingBank(reached, hang), clock).RunOnceAsync());
        await reached.Task.WaitAsync(TimeSpan.FromSeconds(5));
        clock.Advance(OrderWorker.Lease + TimeSpan.FromSeconds(1));
        await new OrderWorker(lab.New, new Bank { Declined = { "R1" } }, clock).RunOnceAsync();
        hang.SetResult(false);
        await stuck;
        Expect.Equal(1, Count(lab, JobStatus.Rejected), "số đơn Rejected");
        Expect.Equal(5, Stock(lab), "tồn kho");
    }, timeoutMs: 20000);

Lab.Check("Worker chết ở bất kỳ câu lệnh nào, worker khác làm tiếp vẫn đúng",
    "Test làm worker chết lần lượt ở câu lệnh thứ 1, 2, 3… và lúc commit, rồi cho worker mới chạy tiếp. Tồn kho lệch: trừ kho và đổi sang Reserved chưa nằm chung một transaction. Khách bị trừ hai lần: idempotency key phải là RequestId, không phải Guid mới.",
    async () =>
    {
        foreach (var declined in new[] { false, true })
            for (var at = -4; at <= 25; at++)   // số âm: chết ở lần commit thứ |at|
            {
                if (at == 0) continue;
                var fault = new Fault(at);
                using var lab = LabDb<ShopDb>.Memory(o => new FaultyDb(o, fault)).Seed(Shop(5, 1));
                var bank = new Bank(); if (declined) bank.Declined.Add("R1");
                var clock = new ManualClock();
                fault.Arm();
                try { await new OrderWorker(lab.New, bank, clock).RunOnceAsync(); }
                catch (Exception) when (fault.Fired) { }
                fault.Disarm();
                clock.Advance(OrderWorker.Lease + TimeSpan.FromSeconds(1));
                var next = new OrderWorker(lab.New, bank, clock);
                while (await next.RunOnceAsync()) { }
                var when = $"chết ở {(at < 0 ? "lần commit thứ " + -at : "câu lệnh thứ " + at)}{(declined ? ", thẻ bị từ chối" : "")}";
                Expect.Equal(1, Count(lab, declined ? JobStatus.Rejected : JobStatus.Done), $"{when}, số đơn {(declined ? "Rejected" : "Done")}");
                Expect.Equal(declined ? 5 : 4, Stock(lab), $"{when}, tồn kho");
                Expect.Equal(declined ? 0 : 1, bank.Charged.Count, $"{when}, số lần khách bị trừ tiền");
                if (!fault.Fired && at > 0) break;
            }
    }, timeoutMs: 60000);

Lab.Check("Trừ tiền xong thì chết, làm lại không trừ lần hai",
    "Cổng đã trừ tiền nhưng câu trả lời không về tới worker. Worker sau phải gọi lại với đúng key cũ để cổng nhận ra. Dùng RequestId làm key.",
    async () =>
    {
        using var lab = LabDb<ShopDb>.Memory(o => new ShopDb(o)).Seed(Shop(5, 1));
        var bank = new Bank { DieAfterCharging = 1 }; var clock = new ManualClock();
        try { await new OrderWorker(lab.New, bank, clock).RunOnceAsync(); } catch (HttpRequestException) { }
        clock.Advance(OrderWorker.Lease + TimeSpan.FromSeconds(1));
        var next = new OrderWorker(lab.New, bank, clock);
        while (await next.RunOnceAsync()) { }
        Expect.Equal(1, bank.Charged.Count, "số lần khách bị trừ tiền");
        Expect.Equal(1, Count(lab, JobStatus.Done), "số đơn Done");
        Expect.Equal(4, Stock(lab), "tồn kho");
    });

Lab.Check("Không giữ transaction khi gọi cổng thanh toán",
    "Trong lúc cổng đang xử lý, test thử ghi vào database bằng một connection khác. Bị khóa nghĩa là transaction của bạn còn mở. Commit bước giữ hàng trước, rồi mới gọi cổng.",
    async () =>
    {
        using var lab = LabDb<ShopDb>.Concurrent(o => new ShopDb(o)).Seed(Shop(5, 1));
        var blocked = false;
        var bank = new Bank { OnCharge = () =>
        {
            using var db = lab.New();
            db.Database.SetCommandTimeout(1);
            try { db.Products.ExecuteUpdate(s => s.SetProperty(p => p.Stock, p => p.Stock)); } catch (Exception) { blocked = true; }
        } };
        await new OrderWorker(lab.New, bank, TimeProvider.System).RunOnceAsync();
        Expect.Equal(1, bank.Asked.Count, "số lần gọi cổng thanh toán");
        Expect.False(blocked, "Database đang bị khóa trong lúc gọi cổng thanh toán");
    }, timeoutMs: 20000);

Lab.Done();

// Cổng thanh toán giả: cùng key thì trả lại kết quả cũ
sealed class Bank : IPaymentGateway
{
    readonly ConcurrentDictionary<string, bool> _results = new();
    readonly ConcurrentQueue<string> _asked = new();
    public HashSet<string> Declined { get; } = new();
    public int DieAfterCharging;
    public Action? OnCharge;
    public IReadOnlyCollection<string> Asked => _asked;
    public IReadOnlyCollection<string> Charged => _results.Where(r => r.Value).Select(r => r.Key).ToList();
    public async Task<bool> ChargeAsync(string key, decimal amount)
    {
        _asked.Enqueue(key);
        OnCharge?.Invoke();
        await Task.Yield();
        var ok = _results.GetOrAdd(key, k => !Declined.Contains(k));
        if (Interlocked.Decrement(ref DieAfterCharging) >= 0) throw new HttpRequestException("mất kết nối sau khi cổng đã trừ tiền");
        return ok;
    }
}

sealed class HangingBank(TaskCompletionSource reached, TaskCompletionSource<bool> answer) : IPaymentGateway
{
    public Task<bool> ChargeAsync(string key, decimal amount) { reached.TrySetResult(); return answer.Task; }
}

sealed class ManualClock : TimeProvider
{
    DateTimeOffset _now = new(2026, 12, 12, 20, 0, 0, TimeSpan.Zero);
    public void Advance(TimeSpan by) => _now += by;
    public override DateTimeOffset GetUtcNow() => _now;
}

// Làm hỏng câu lệnh thứ at, hoặc lần commit thứ |at| khi at âm. Đã hỏng thì mọi lệnh sau cũng hỏng, như process đã chết.
sealed class Fault(int at) : DbCommandInterceptor, IDbTransactionInterceptor
{
    bool _armed; int _commands, _commits;
    public bool Fired { get; private set; }
    public void Arm() => _armed = true;
    public void Disarm() => _armed = false;
    void Die() { Fired = true; throw new IOException("process chết"); }
    void Command() { if (_armed && (Fired || ++_commands == at)) Die(); }
    void Commit() { if (_armed && (Fired || ++_commits == -at)) Die(); }

    public override InterceptionResult<DbDataReader> ReaderExecuting(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r) { Command(); return r; }
    public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r, CancellationToken t = default) { Command(); return new(r); }
    public override InterceptionResult<int> NonQueryExecuting(DbCommand c, CommandEventData d, InterceptionResult<int> r) { Command(); return r; }
    public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<int> r, CancellationToken t = default) { Command(); return new(r); }
    public InterceptionResult TransactionCommitting(DbTransaction x, TransactionEventData d, InterceptionResult r) { Commit(); return r; }
    public ValueTask<InterceptionResult> TransactionCommittingAsync(DbTransaction x, TransactionEventData d, InterceptionResult r, CancellationToken t = default) { Commit(); return new(r); }
}

sealed class FaultyDb(DbContextOptions<ShopDb> o, Fault fault) : ShopDb(o)
{
    protected override void OnConfiguring(DbContextOptionsBuilder b) => b.AddInterceptors(fault);
}
`,
        solution: cs`public class OrderQueue(ShopDb db)
{
    public async Task<int> EnqueueAsync(string requestId, string sku, int qty, decimal amount)
    {
        var job = new OrderJob { RequestId = requestId, Sku = sku, Qty = qty, Amount = amount };
        db.OrderJobs.Add(job);
        try
        {
            await db.SaveChangesAsync();
            return job.Id;
        }
        catch (DbUpdateException ex) when (DbErrors.IsDuplicate(ex))
        {
            db.Entry(job).State = EntityState.Detached;
            return await db.OrderJobs.Where(j => j.RequestId == requestId).Select(j => j.Id).SingleAsync();
        }
    }
}

public class OrderWorker(Func<ShopDb> newDb, IPaymentGateway payments, TimeProvider clock)
{
    public static readonly TimeSpan Lease = TimeSpan.FromSeconds(30);

    public async Task<bool> RunOnceAsync()
    {
        if (await ClaimAsync() is not { } job) return false;

        // Đơn Reserved là đơn dở của worker trước: hàng đã giữ rồi, làm tiếp từ bước trừ tiền
        if (job.Status == JobStatus.Pending && !await ReserveAsync(job)) return true;

        // Không có transaction nào đang mở ở đây. RequestId là key nên gọi lại không bị trừ lần hai.
        var paid = await payments.ChargeAsync(job.RequestId, job.Amount);
        await FinishAsync(job, paid);
        return true;
    }

    // Giữ chỗ: ai sửa được dòng thì người đó thắng
    private async Task<OrderJob?> ClaimAsync()
    {
        await using var db = newDb();
        while (true)
        {
            var now = clock.GetUtcNow().UtcDateTime;
            var job = await db.OrderJobs.AsNoTracking()
                .Where(j => (j.Status == JobStatus.Pending || j.Status == JobStatus.Reserved) && j.LockedUntil <= now)
                .OrderBy(j => j.Id)
                .FirstOrDefaultAsync();
            if (job is null) return null;

            var won = await db.OrderJobs
                .Where(j => j.Id == job.Id && j.Status == job.Status && j.LockedUntil == job.LockedUntil)
                .ExecuteUpdateAsync(s => s.SetProperty(j => j.LockedUntil, now + Lease));
            if (won == 1) return job;
        }
    }

    // Trừ kho và đổi trạng thái trong một transaction, nên không bao giờ trừ kho mà quên ghi là đã trừ
    private async Task<bool> ReserveAsync(OrderJob job)
    {
        await using var db = newDb();
        await using var tx = await db.Database.BeginTransactionAsync();
        var taken = await db.Products
            .Where(p => p.Sku == job.Sku && p.Stock >= job.Qty)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock - job.Qty));

        var moved = await MoveAsync(db, job, JobStatus.Pending, taken == 1 ? JobStatus.Reserved : JobStatus.Rejected);
        if (!moved) return false;   // worker khác đã làm thay; chưa commit nên kho được trả lại
        await tx.CommitAsync();
        return taken == 1;
    }

    private async Task FinishAsync(OrderJob job, bool paid)
    {
        await using var db = newDb();
        await using var tx = await db.Database.BeginTransactionAsync();
        var moved = await MoveAsync(db, job, JobStatus.Reserved, paid ? JobStatus.Done : JobStatus.Rejected);
        if (moved && !paid)
            await db.Products.Where(p => p.Sku == job.Sku)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock + job.Qty));
        await tx.CommitAsync();
    }

    // Chỉ một người chuyển được từ trạng thái cũ sang trạng thái mới
    private static async Task<bool> MoveAsync(ShopDb db, OrderJob job, JobStatus from, JobStatus to) =>
        await db.OrderJobs.Where(j => j.Id == job.Id && j.Status == from)
            .ExecuteUpdateAsync(s => s.SetProperty(j => j.Status, to)) == 1;
}
`,
        hints: [
          "Vẽ các trạng thái: `Pending` → `Reserved` → `Done`, và hai đường tới `Rejected`. Mỗi mũi tên là một transaction ngắn, bên trong có một câu `UPDATE OrderJobs … WHERE Status = <trạng thái cũ>`. Sửa được 0 dòng nghĩa là người khác đã đi qua mũi tên đó.",
          "Với mỗi điểm giữa hai bước, tự hỏi: “chết ở đây thì worker sau đọc được gì trong database, và nó làm gì tiếp?”. Lấy được đơn `Reserved` thì bỏ qua bước giữ hàng.",
        ],
        debrief: "Đây là khung của hầu hết hệ thống xử lý đơn: ghi việc trước khi hứa, giữ chỗ có hạn, chuyển trạng thái có điều kiện, và idempotency key cho việc bên ngoài. Bốn thứ đó cộng lại cho kết quả “đúng một lần”, dù từng bước có thể chạy nhiều lần. Một trường hợp còn hở: cổng trả lỗi mãi thì đơn quay vòng vô hạn. Thực tế cần đếm số lần thử và chuyển đơn sang một trạng thái chờ người xử lý.",
      },
      {
        type: "steps",
        title: "Đối soát sau flash sale",
        minutes: 30,
        brief: [
          "Một đội khác bán 1.000 tai nghe bằng đoạn code dưới đây, chạy trên 4 pod. Sáng hôm sau kế toán gửi bảng đối soát không khớp.",
          "Đọc code và bảng số liệu, rồi chỉ ra từng con số sai đến từ đâu.",
        ],
        code: {
          lang: "csharp",
          text: cs`private static readonly ConcurrentDictionary<string, SemaphoreSlim> Locks = new();

public async Task<IResult> Buy(BuyDto dto, CancellationToken ct)
{
    var gate = Locks.GetOrAdd(dto.Sku, _ => new SemaphoreSlim(1, 1));
    await gate.WaitAsync(ct);
    try
    {
        var product = await _db.Products.SingleAsync(p => p.Sku == dto.Sku, ct);
        if (product.Stock < 1) return Results.Conflict("Hết hàng");
        var paymentKey = Guid.NewGuid().ToString();
        await _payments.ChargeAsync(paymentKey, product.Price, ct);
        product.Stock -= 1;
        _db.Orders.Add(new Order(dto.RequestId, dto.Sku, dto.Email));
        await _db.SaveChangesAsync(ct);
        return Results.Ok();
    }
    finally
    {
        gate.Release();
    }
}`,
        },
        evidence: [
          {
            id: "recon", key: true, title: "Bảng đối soát",
            body: `Hàng trong kho trước giờ bán                    1.000
Đơn trong bảng Orders                           1.037
Lần trừ tiền thành công ở cổng thanh toán       1.052
Số RequestId khác nhau trong các lần trừ tiền   1.041
Tồn kho cuối cùng trong database                    0`,
          },
          {
            id: "log", title: "Log lỗi trong giờ bán",
            body: `15 lần  TaskCanceledException tại SaveChangesAsync hoặc ChargeAsync (client ngắt kết nối)
 0 lần  DbUpdateException
 0 lần  DbUpdateConcurrencyException`,
          },
          {
            id: "infra", title: "Triển khai",
            body: `4 pod, load balancer chia vòng tròn. SQL Server, READ COMMITTED.
App di động tự gửi lại request với cùng RequestId nếu quá 10 giây chưa có trả lời.
Bảng Orders không có unique index trên RequestId.`,
          },
        ],
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu bốn dòng là gốc của các con số sai.",
            lines: [
              { at: "SemaphoreSlim> Locks", label: "Khóa chỉ có tác dụng trong một pod", why: "4 pod có 4 bộ khóa riêng. Bốn request ở bốn pod vẫn cùng đọc một con số tồn kho." },
              { at: "Guid.NewGuid()", label: "Mỗi lần thử một key thanh toán mới", why: "App gửi lại cùng `RequestId`, nhưng cổng nhận key mới nên trừ tiền lần nữa. Key phải suy ra từ `RequestId`." },
              { at: "_payments.ChargeAsync", label: "Trừ tiền trước khi giữ được hàng", why: "Client ngắt kết nối sau dòng này thì tiền đã trừ mà đơn chưa có. Giữ hàng và ghi trạng thái trước, trừ tiền sau." },
              { at: "product.Stock -= 1", label: "Ghi đè tồn kho bằng số đã đọc từ trước", why: "`UPDATE` sinh ra là `SET Stock = <số cũ − 1> WHERE Sku = …`. Các pod ghi đè lên nhau nên bán nhiều hơn số bị trừ." },
            ],
            decoys: [
              { at: "gate.WaitAsync", why: "Chờ không chặn thread là đúng. Vấn đề là phạm vi của khóa, không phải cách chờ." },
              { at: "gate.Release", why: "Nhả khóa trong `finally` là đúng." },
              { at: "product.Stock < 1", why: "Bản thân phép so sánh đúng. Nó sai vì con số có thể đã cũ khi tới lúc ghi, và lỗi đó nằm ở dòng trừ kho." },
              { at: "_db.Orders.Add", why: "Tạo đơn trong cùng `SaveChanges` với trừ kho là đúng. Chỗ thiếu là unique index trên `RequestId`, nằm ở model." },
            ],
            maxWrong: 1,
          },
          {
            kind: "number",
            q: "Bao nhiêu lần trừ tiền là do gửi lại với key mới (cùng một `RequestId` bị trừ hơn một lần)?",
            unit: "lần",
            answer: 11,
            tolerance: 0,
            why: "1.052 lần trừ tiền thành công nhưng chỉ có 1.041 `RequestId` khác nhau. 1.052 − 1.041 = 11 lần trừ thừa. Đây là 11 khoản phải hoàn tiền ngay, vì khách bị trừ hai lần cho một lần mua.",
            traps: [
              { value: 15, tolerance: 0, why: "15 là 1.052 − 1.037, tức số lần trừ tiền không khớp với đơn nào. Trong đó có cả khách bị trừ một lần mà không có đơn, là một loại lỗi khác." },
              { value: 52, tolerance: 0, why: "52 so với số hàng trong kho, trộn cả bán vượt lẫn trừ trùng." },
              { value: 37, tolerance: 0, why: "37 là số đơn bán vượt so với kho." },
            ],
          },
          {
            kind: "one",
            q: "Còn đúng 1 cái trong kho và rất nhiều người bấm. Với code này, tối đa bao nhiêu đơn thành công cho cái cuối cùng đó?",
            options: [
              { t: "4, mỗi pod một đơn", ok: true, why: "Trong một pod, khóa bắt mọi người xếp hàng nên người thứ hai đọc thấy 0. Giữa các pod thì không có gì chặn, và mỗi pod có một người đang ở trong khóa." },
              { t: "1, vì khóa bắt mọi người xếp hàng", why: "Đúng khi chỉ chạy một pod. Đó là lý do lỗi không lộ ra ở môi trường test." },
              { t: "Không giới hạn, tùy số người bấm", why: "Khóa trong mỗi pod vẫn có tác dụng, nên mỗi pod chỉ có một người lọt vào mỗi lúc." },
              { t: "2, vì database chỉ cho hai lệnh ghi", why: "Database không có giới hạn đó. Mọi lệnh ghi đều hợp lệ và chạy lần lượt." },
            ],
          },
          {
            kind: "order",
            q: "Xếp các bước của luồng mua hàng đúng, chịu được crash và gửi lại.",
            items: [
              { t: "Lưu yêu cầu với unique index trên `RequestId`", why: "Đây là chỗ nhận ra request gửi lại. Đứng sau bước nào thì bước đó có thể chạy hai lần." },
              { t: "Trừ kho bằng `UPDATE` có điều kiện, đổi trạng thái sang đã giữ hàng, commit", why: "Phải biết chắc có hàng trước khi đụng tới tiền, và phải commit trước khi gọi ra ngoài." },
              { t: "Gọi cổng thanh toán với key là `RequestId`, không mở transaction", why: "Chỉ gọi khi hàng đã giữ. Key cố định để lần làm lại không trừ thêm." },
              { t: "Ghi kết quả bằng `UPDATE` có điều kiện trên trạng thái cũ", why: "Cần câu trả lời của cổng. Điều kiện trên trạng thái cũ chặn hai worker cùng kết thúc một đơn." },
              { t: "Gửi email xác nhận cho khách", why: "Chỉ gửi khi đơn đã chắc chắn. Email không rút lại được." },
            ],
            why: "Nguyên tắc: ghi ý định trước khi làm, việc dễ hoàn tác (giữ hàng) đứng trước việc khó hoàn tác (trừ tiền), và việc không hoàn tác được (gửi email) đứng cuối.",
          },
        ],
        debrief: "Con số đối soát là bằng chứng tốt nhất trong các lỗi đồng thời, vì log không có gì: 0 exception về dữ liệu mà lệch 37 đơn và 11 lần trừ tiền. Với mọi luồng có tiền, hãy viết sẵn câu truy vấn đối soát và chạy hằng ngày, trước khi kế toán phải hỏi bạn.",
      },
    ],
  },
};
