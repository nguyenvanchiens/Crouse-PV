const cs = String.raw;

export default {
  level: "junior",
  topic: "async",
  goal: "Viết code async không giữ thread vô ích, gọi nhiều nguồn song song mà không mất lỗi nào, và nhìn vào số đo để kết luận một API chậm có phải do cạn thread pool hay không.",
  before: [
    "Phân biệt được exception được ném lại bằng `throw;` và `throw ex;` (module Fresher C#).",
    "Biết `using` và `Dispose` làm gì (module Fresher C#).",
    "Viết được một controller hoặc minimal API có inject service, biết vòng đời Scoped và Singleton (module Junior ASP.NET Core).",
  ],
  primer: {
    title: "Nền cần có: Task, await và thread pool",
    sections: [
      {
        h: "Thread pool là đội phục vụ có số lượng giới hạn",
        p: [
          "ASP.NET Core không tạo thread mới cho mỗi request. Nó lấy một thread từ **thread pool**, chạy code của bạn, rồi trả lại. Lúc đầu pool có khoảng một thread cho mỗi nhân CPU. Khi thiếu, pool bơm thêm từ từ, không bơm một lúc hàng trăm thread.",
          "Phần lớn thời gian của một request web là chờ: chờ database, chờ API khác. Câu hỏi của cả module này là trong lúc chờ, thread đang làm gì.",
        ],
      },
      {
        h: "await trả thread lại trong lúc chờ",
        p: [
          "`Task` là một lời hứa: việc này sẽ xong, sau này có kết quả hoặc có lỗi. Method `async` chạy như method thường cho tới khi gặp `await` một task **chưa xong**. Lúc đó nó trả quyền điều khiển về cho người gọi, và thread được tự do đi phục vụ việc khác.",
          "Khi task xong, phần code sau `await` được chạy tiếp, thường trên một thread khác của pool. Không có thread nào ngồi chờ ở giữa.",
        ],
        code: cs`Console.WriteLine($"trước: thread {Environment.CurrentManagedThreadId}");
await Task.Delay(1000);   // không thread nào bị giữ trong 1 giây này
Console.WriteLine($"sau: thread {Environment.CurrentManagedThreadId}");`,
      },
      {
        h: "Chờ theo kiểu giữ thread",
        p: ["Bốn cách viết dưới đây đều làm thread đứng yên cho tới khi có kết quả. Gặp chúng trong code web thì phải dừng lại xem."],
        list: ["`task.Result`", "`task.Wait()` hoặc `Task.WaitAll(...)`", "`task.GetAwaiter().GetResult()`", "`Thread.Sleep(...)`, và mọi hàm I/O đồng bộ như `File.ReadAllText`, `SaveChanges()`"],
      },
    ],
    more: { t: "Tài liệu nhập môn async của Microsoft", u: "https://learn.microsoft.com/dotnet/csharp/asynchronous-programming/" },
  },

  lessons: {
    "j-sync-over-async": {
      can: "Tìm mọi chỗ code async bị chặn bằng `.Result`, `.Wait()` hay `Thread.Sleep`, đổi sang `await` xuyên suốt, và đọc được dấu hiệu cạn thread pool từ số đo.",
      master: ["M1"],
      minutes: 50,
      sections: [
        {
          h: "Vì sao ASP.NET cũ bị deadlock",
          p: [
            "ASP.NET Framework gắn mỗi request với một `SynchronizationContext`, và context đó chỉ cho một thread chạy tại một thời điểm. Dòng `.Result` khiến thread đang giữ context đứng yên chờ.",
            "Bên trong, `GetAsync` xong việc và muốn chạy tiếp phần sau `await`. Phần đó phải quay về đúng context cũ, mà context đang bị thread kia chiếm. Hai bên chờ nhau mãi. Đó là deadlock.",
          ],
        },
        {
          h: "ASP.NET Core không deadlock, nhưng vẫn nghẽn",
          p: [
            "ASP.NET Core không có `SynchronizationContext`. Phần sau `await` chạy trên thread nào của pool cũng được, nên kiểu deadlock trên không xảy ra.",
            "Thread gọi `.Result` thì vẫn đứng yên suốt thời gian chờ I/O. 160 request mỗi giây, mỗi request chờ 500 ms, là lúc nào cũng có khoảng 80 thread đứng chờ. Pool chưa có đủ 80 thread thì request mới phải xếp hàng, kể cả những request không gọi API nào. Tình trạng này gọi là **thread pool starvation**: latency tăng vọt trong khi CPU rất thấp.",
            "Từ .NET 6, pool bơm thread nhanh hơn khi thấy thread bị chặn bởi `.Result` hoặc `.Wait()`. Nghẽn ngắn hơn trước, không phải hết nghẽn. Với I/O đồng bộ hay `Thread.Sleep`, pool vẫn chỉ thêm khoảng 1–2 thread mỗi giây.",
          ],
        },
        {
          h: "Async phải đi từ trên xuống dưới",
          p: [
            "Chỉ cần một tầng chặn là lợi ích mất hết. Controller, service, repository đều trả `Task` và đều `await`. Đổi từ dưới lên thường dễ nhất: repository trước, rồi tới người gọi nó, compiler sẽ chỉ cho bạn chỗ tiếp theo.",
            "Khi đổi, để ý phần bắt lỗi. `.Result` ném `AggregateException` bọc lỗi thật bên trong, còn `await` ném thẳng lỗi thật. Khối `catch (AggregateException)` cũ sẽ không bắt được gì nữa.",
          ],
          table: {
            head: ["Đang viết", "Đổi thành"],
            rows: [
              ["`x.GetAsync().Result`", "`await x.GetAsync(ct)`"],
              ["`Thread.Sleep(200)`", "`await Task.Delay(200, ct)`"],
              ["`Task.WaitAll(a, b)`", "`await Task.WhenAll(a, b)`"],
              ["`async void Save()`", "`async Task SaveAsync()`, để người gọi chờ được và bắt được lỗi"],
            ],
          },
        },
        {
          h: "ConfigureAwait(false) dùng khi nào",
          p: ["`ConfigureAwait(false)` nói rằng phần sau `await` không cần quay về context cũ. Trong code ứng dụng ASP.NET Core nó không thay đổi gì vì vốn không có context. Nó có ích khi bạn viết thư viện, vì thư viện có thể được gọi từ WPF, WinForms hay ASP.NET cũ."],
        },
      ],
      fix: {
        title: "Đổi cả chuỗi gọi, không chỉ một dòng",
        code: cs`// Trước: thread đứng yên suốt thời gian chờ mạng
public IActionResult Get(string url)
{
    var response = _client.GetAsync(url).Result;
    return Ok(response.Content.ReadAsStringAsync().Result);
}

// Sau: thread được trả lại ở mỗi lần await, và request bị hủy thì việc chờ cũng dừng
public async Task<IActionResult> Get(string url, CancellationToken ct)
{
    using var response = await _client.GetAsync(url, ct);
    return Ok(await response.Content.ReadAsStringAsync(ct));
}`,
        why: ["ASP.NET Core tự đưa token của request vào tham số `CancellationToken`. Người dùng đóng tab thì token bị hủy, và bạn không tiếp tục chờ một kết quả không ai nhận."],
      },
      mistakes: [
        { wrong: "Viết `Task.Run(() => GetAsync()).Result` để tránh deadlock.", right: "Deadlock hết nhưng giờ tốn hai thread: một thread chờ, một thread chạy. Hãy `await` thẳng." },
        { wrong: "Nâng `ThreadPool.SetMinThreads` lên 500 rồi coi như xong.", right: "Đó là cách cầm máu trong lúc chờ bản sửa. Mỗi thread vẫn tốn bộ nhớ, và tải tăng gấp đôi thì lại nghẽn." },
        { wrong: "Gọi một method async mà quên `await`. Code chạy tiếp như đã xong, còn lỗi thì biến mất.", right: "Để ý cảnh báo CS4014. Mọi `Task` trả về đều phải được `await` hoặc giữ lại để chờ sau." },
      ],
      followUp: "Theo dõi metric của runtime. Từ .NET 9, meter `System.Runtime` có `dotnet.thread_pool.thread.count` và `dotnet.thread_pool.queue.length`; bản cũ hơn xem `threadpool-thread-count` và `threadpool-queue-length` bằng `dotnet-counters`. Dấu hiệu điển hình: số thread tăng đều đặn, hàng đợi dài, latency cao, còn CPU thấp hơn nhiều so với 100%. Muốn biết thread đang đứng ở dòng code nào thì chạy `dotnet-stack report -p <pid>` và tìm nhiều thread cùng dừng ở `Task.GetResultCore`, `Task.Wait` hoặc một lời gọi I/O đồng bộ. Cả hai công cụ đều không cần attach debugger và không dừng process.",
      sources: [{ t: "Microsoft Learn: Debug ThreadPool starvation", u: "https://learn.microsoft.com/en-us/dotnet/core/diagnostics/debug-threadpool-starvation" }],
      practice: [
        {
          type: "csharp",
          title: "Cập nhật vận đơn mà không giữ thread",
          minutes: 20,
          brief: [
            "Service cập nhật trạng thái vận đơn gọi API của hãng vận chuyển. Hãng hay chậm, và mỗi lần hãng chậm thì cả website chậm theo.",
            "Viết lại `TrackingService`, giữ nguyên chữ ký của `RefreshAsync`:",
            "- Không giữ thread nào trong lúc chờ hãng, chờ lưu, hay chờ giữa hai lần thử lại.",
            "- Gặp `HttpRequestException` thì thử lại, tối đa 3 lần gọi, nghỉ 200 ms giữa hai lần. Lần thứ 3 vẫn lỗi thì chính `HttpRequestException` đó đi ra ngoài. Lỗi loại khác thì không thử lại.",
            "- Người gọi hủy thì dừng ngay, kể cả khi đang nghỉ giữa hai lần thử, và không gọi hãng thêm lần nào.",
            "- `RefreshAsync` chỉ hoàn thành khi trạng thái đã lưu xong.",
          ],
          given: cs`public interface ICarrierApi
{
    Task<string> GetStatusAsync(string code, CancellationToken ct);
}

public interface ITrackingStore
{
    Task SaveAsync(string code, string status, CancellationToken ct);
}
`,
          starter: cs`public class TrackingService(ICarrierApi carrier, ITrackingStore store)
{
    public Task<string> RefreshAsync(string code, CancellationToken ct)
    {
        var status = Load(code);
        store.SaveAsync(code, status, ct).Wait();
        return Task.FromResult(status);
    }

    private string Load(string code)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                return carrier.GetStatusAsync(code, CancellationToken.None).Result;
            }
            catch (AggregateException ex) when (attempt < 3 && ex.InnerException is HttpRequestException)
            {
                Thread.Sleep(200);
            }
        }
    }
}
`,
          tests: cs`// Pool đủ rộng để mọi cách viết giữ thread đều lộ ra ngay, không phải đợi pool lớn dần
ThreadPool.SetMinThreads(100, 100);

// Gọi trên một thread riêng. Code async đúng nghĩa trả về một Task ngay, dù việc bên trong chưa xong
static Task<string> Begin(Func<Task<string>> call)
{
    var result = Task.FromResult("");
    var thread = new Thread(() => { try { result = call(); } catch (Exception ex) { result = Task.FromException<string>(ex); } }) { IsBackground = true };
    thread.Start();
    if (!thread.Join(3000)) Expect.Fail("RefreshAsync chưa trả về Task sau 3 giây, thread gọi nó đang bị giữ");
    return result;
}

static int BusyThreads()
{
    ThreadPool.GetMaxThreads(out var max, out _);
    ThreadPool.GetAvailableThreads(out var free, out _);
    return max - free;
}

Lab.Check("Trả về đúng trạng thái và đã lưu",
    "Luồng bình thường: hỏi hãng, lưu, trả kết quả.",
    async () =>
    {
        var store = new Store();
        var status = await Begin(() => new TrackingService(new Carrier(), store).RefreshAsync("VN1", default));
        Expect.Equal("Đang giao", status, "trạng thái");
        Expect.Equal("VN1=Đang giao", store.Saved, "dữ liệu đã lưu");
    });

Lab.Check("Hãng chưa trả lời thì thread vẫn được trả lại",
    "Lời gọi phải trả về một Task chưa xong ngay lập tức. .Result, .Wait() và GetAwaiter().GetResult() đều giữ thread tại chỗ cho tới khi có kết quả.",
    async () =>
    {
        var carrier = new Carrier { Gate = NewGate() };
        try
        {
            var task = Begin(() => new TrackingService(carrier, new Store()).RefreshAsync("VN1", default));
            Expect.False(task.IsCompleted, "Task đã hoàn thành trong khi hãng chưa trả lời");
            carrier.Gate.SetResult();
            Expect.Equal("Đang giao", await task.WaitAsync(TimeSpan.FromSeconds(5)), "trạng thái");
        }
        finally { carrier.Gate.TrySetResult(); }
    });

Lab.Check("50 vận đơn cùng chờ mà không giữ thread nào của pool",
    "Bọc .Result trong Task.Run làm người gọi thấy nhanh, nhưng mỗi vận đơn vẫn giữ một thread của pool. Cần await thật từ trên xuống dưới.",
    async () =>
    {
        var carrier = new Carrier { Gate = NewGate() };
        try
        {
            var tasks = Enumerable.Range(0, 50).Select(i => Begin(() => new TrackingService(carrier, new Store()).RefreshAsync("VN" + i, default))).ToList();
            Expect.True(SpinWait.SpinUntil(() => carrier.Waiting.Now == 50, 5000), $"Chỉ có {carrier.Waiting.Now}/50 lời gọi tới được hãng");
            Expect.AtMost(5, BusyThreads(), "số thread của pool đang bận khi cả 50 vận đơn cùng chờ");
            carrier.Gate.SetResult();
            await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(5));
        }
        finally { carrier.Gate.TrySetResult(); }
    });

Lab.Check("Chỉ hoàn thành khi đã lưu xong",
    "Bỏ .Wait() mà không thay bằng await thì việc lưu chạy trôi nổi: lỗi lưu không ai biết, và người gọi đọc lại có thể thấy dữ liệu cũ.",
    async () =>
    {
        var store = new Store { Gate = NewGate() };
        try
        {
            var task = Begin(() => new TrackingService(new Carrier(), store).RefreshAsync("VN1", default));
            Expect.True(SpinWait.SpinUntil(() => store.Calls == 1, 5000), "SaveAsync chưa được gọi");
            await Task.Delay(100);
            Expect.False(task.IsCompleted, "RefreshAsync đã xong trong khi việc lưu chưa xong");
            store.Gate.SetResult();
            await task.WaitAsync(TimeSpan.FromSeconds(5));
        }
        finally { store.Gate.TrySetResult(); }
    });

Lab.Check("Lỗi mạng tạm thời thì thử lại",
    "await ném thẳng HttpRequestException, không bọc trong AggregateException như .Result. Khối catch cũ sẽ không bắt được nữa.",
    async () =>
    {
        var carrier = new Carrier { FailFirst = 2 };
        Expect.Equal("Đang giao", await Begin(() => new TrackingService(carrier, new Store()).RefreshAsync("VN1", default)), "trạng thái");
        Expect.Equal(3, carrier.Calls, "số lần gọi hãng");
    });

Lab.Check("Lỗi không phải lỗi mạng thì không thử lại",
    "Mã vận đơn sai thì gọi lại mấy lần cũng sai. Bắt đúng HttpRequestException, đừng bắt mọi Exception.",
    async () =>
    {
        var carrier = new Carrier { FailFirst = 99, Error = new ArgumentException("Mã vận đơn không hợp lệ") };
        await Expect.ThrowsAsync<ArgumentException>(() => Begin(() => new TrackingService(carrier, new Store()).RefreshAsync("??", default)), "khi mã vận đơn sai");
        Expect.Equal(1, carrier.Calls, "số lần gọi hãng");
    });

Lab.Check("Nghỉ giữa hai lần thử mà không giữ thread",
    "Thread.Sleep giữ nguyên thread trong lúc nghỉ, nên lần thử sau vẫn chạy trên chính thread đó. await Task.Delay trả thread lại, lần thử sau chạy trên một thread của pool.",
    async () =>
    {
        var carrier = new Carrier { FailFirst = 1 };
        await Begin(() => new TrackingService(carrier, new Store()).RefreshAsync("VN1", default));
        Expect.Equal(2, carrier.CalledFromPool.Count, "số lần gọi hãng");
        Expect.True(carrier.CalledFromPool[1], "Lần thử thứ hai vẫn chạy trên thread của người gọi: chưa nghỉ, hoặc nghỉ bằng cách giữ thread");
    });

Lab.Check("Hết lượt thì trả đúng lỗi gốc",
    "Người gọi cần HttpRequestException để biết là lỗi mạng. Đừng bọc thêm, đừng nuốt.",
    async () =>
    {
        var carrier = new Carrier { FailFirst = 99 };
        await Expect.ThrowsAsync<HttpRequestException>(() => Begin(() => new TrackingService(carrier, new Store()).RefreshAsync("VN1", default)), "khi hãng lỗi liên tục");
        Expect.Equal(3, carrier.Calls, "số lần gọi hãng");
    });

Lab.Check("Hủy khi đang chờ hãng",
    "Token của người gọi phải tới được GetStatusAsync. Hủy không phải lỗi mạng nên không được thử lại.",
    async () =>
    {
        var carrier = new Carrier { Gate = NewGate() };
        using var cts = new CancellationTokenSource();
        try
        {
            var task = Begin(() => new TrackingService(carrier, new Store()).RefreshAsync("VN1", cts.Token));
            Expect.True(carrier.Token.CanBeCanceled, "GetStatusAsync không nhận được token của người gọi");
            cts.Cancel();
            await Expect.ThrowsAsync<OperationCanceledException>(() => task.WaitAsync(TimeSpan.FromSeconds(5)), "sau khi hủy");
            Expect.Equal(1, carrier.Calls, "số lần gọi hãng");
        }
        finally { carrier.Gate.TrySetResult(); }
    });

Lab.Check("Hủy khi đang nghỉ giữa hai lần thử",
    "Task.Delay cũng nhận CancellationToken. Không truyền thì người dùng đã bỏ đi mà bạn vẫn gọi hãng thêm lần nữa.",
    async () =>
    {
        using var cts = new CancellationTokenSource();
        var carrier = new Carrier { FailFirst = 99, OnCall = cts.Cancel };
        await Expect.ThrowsAsync<OperationCanceledException>(() => Begin(() => new TrackingService(carrier, new Store()).RefreshAsync("VN1", cts.Token)), "sau khi hủy");
        Expect.Equal(1, carrier.Calls, "số lần gọi hãng");
    });

Lab.Done();

static TaskCompletionSource NewGate() => new(TaskCreationOptions.RunContinuationsAsynchronously);

// Hãng giả lập: có thể lỗi vài lần đầu, hoặc giữ câu trả lời cho tới khi mở Gate
sealed class Carrier : ICarrierApi
{
    public TaskCompletionSource? Gate;
    public int FailFirst, Calls;
    public Exception Error = new HttpRequestException("Hãng trả 503");
    public Action? OnCall;
    public CancellationToken Token;
    public readonly Gauge Waiting = new();
    public readonly List<bool> CalledFromPool = new();

    public Task<string> GetStatusAsync(string code, CancellationToken ct)
    {
        var n = Interlocked.Increment(ref Calls);
        lock (CalledFromPool) { CalledFromPool.Add(Thread.CurrentThread.IsThreadPoolThread); Token = ct; }
        OnCall?.Invoke();
        if (n <= FailFirst) return Task.FromException<string>(Error);
        return Gate is null ? Task.FromResult("Đang giao") : WaitGate(ct);
    }

    async Task<string> WaitGate(CancellationToken ct)
    {
        using var _ = Waiting.Enter();
        await Gate!.Task.WaitAsync(ct).ConfigureAwait(false);
        return "Đang giao";
    }
}

sealed class Store : ITrackingStore
{
    public TaskCompletionSource? Gate;
    public int Calls;
    public string? Saved;
    public async Task SaveAsync(string code, string status, CancellationToken ct)
    {
        Interlocked.Increment(ref Calls);
        if (Gate is not null) await Gate.Task.WaitAsync(ct).ConfigureAwait(false);
        Saved = $"{code}={status}";
    }
}
`,
          solution: cs`public class TrackingService(ICarrierApi carrier, ITrackingStore store)
{
    private const int MaxAttempts = 3;
    private static readonly TimeSpan Pause = TimeSpan.FromMilliseconds(200);

    public async Task<string> RefreshAsync(string code, CancellationToken ct)
    {
        var status = await LoadAsync(code, ct);
        await store.SaveAsync(code, status, ct);
        return status;
    }

    private async Task<string> LoadAsync(string code, CancellationToken ct)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                return await carrier.GetStatusAsync(code, ct);
            }
            catch (HttpRequestException) when (attempt < MaxAttempts)
            {
                await Task.Delay(Pause, ct);
            }
        }
    }
}
`,
          hints: [
            "Có ba chỗ giữ thread trong code cũ: `.Result`, `.Wait()` và `Thread.Sleep`. Mỗi chỗ có một cách viết `await` tương ứng, và cả ba đều nhận `ct`.",
            "`Load` phải thành `async Task<string>`. Sau khi đổi, lỗi ném ra là `HttpRequestException` chứ không còn là `AggregateException`, nên bộ lọc `when` chỉ cần kiểm số lần thử.",
          ],
          debrief: "Bộ lọc `catch (HttpRequestException) when (attempt < MaxAttempts)` lo ba việc cùng lúc: không thử lại khi bị hủy, không thử lại lỗi lập trình, và lần cuối thì để lỗi gốc đi thẳng ra ngoài. Trong dự án thật bạn thường dùng `AddStandardResilienceHandler()` thay vì tự viết vòng lặp, nhưng vẫn phải biết nó làm gì.",
        },
        {
          type: "steps",
          title: "Sáng nào API cũng chậm ba phút",
          minutes: 10,
          brief: [
            "API giá chạy .NET 10 trên máy 8 nhân. Sáng nào khoảng 8 giờ, khi các cửa hàng mở phần mềm cùng lúc, API chậm hẳn rồi tự hết. Nhóm vận hành định mua máy to gấp đôi.",
            "Mở tối đa 4 bằng chứng rồi trả lời.",
          ],
          budget: 4,
          evidence: [
            { id: "traffic", title: "Lượng request và latency", body: "Giờ     req/s   p95\n07:59     10    0,55 s\n08:00    160    4,1 s\n08:01    160    2,3 s\n08:03    160    0,6 s\nMọi endpoint đều chậm, kể cả /ping không gọi gì bên ngoài." },
            { id: "cpu", title: "CPU, RAM và GC", body: "CPU cao nhất 16% trong cả khoảng 07:55 đến 08:10.\nRAM ổn định 410 MB.\nGC pause tổng cộng 0,03 giây trong 10 phút." },
            { id: "pool", title: "Metric thread pool", key: true, body: "Giờ     dotnet.thread_pool.thread.count   dotnet.thread_pool.queue.length\n07:59      11                                0\n08:00      38                              310\n08:01      74                              120\n08:03      95                                0" },
            { id: "sql", title: "Database", body: "Thời gian truy vấn p95: 12 ms, không đổi trong cả buổi sáng.\nKhông có blocking, không có deadlock.\nSố kết nối đang dùng cao nhất: 9 trên 100." },
            { id: "partner", title: "API tỷ giá của đối tác", body: "p95 500 ms, không đổi suốt ngày.\nKhông có lỗi 5xx." },
            { id: "stack", title: "dotnet-stack lúc 08:02", key: true, body: "80 trên 95 thread của pool có cùng đoạn này:\n  System.Threading.Tasks.Task.InternalWaitCore(...)\n  System.Threading.Tasks.Task`1.GetResultCore(bool)\n  PriceApi.RateClient.GetRate(string)\n  PriceApi.PriceController.Get(int)" },
          ],
          steps: [
            {
              kind: "one",
              q: "Nguyên nhân nào khớp với toàn bộ bằng chứng?",
              options: [
                { t: "`RateClient.GetRate` giữ thread trong lúc chờ, pool thiếu thread khi tải tăng vọt", ok: true, why: "Stack cho thấy 80 thread đứng ở `GetResultCore`. Hàng đợi dài trong lúc số thread đang leo lên, và `/ping` cũng chậm vì phải chờ thread." },
                { t: "API tỷ giá của đối tác quá tải lúc 8 giờ, mọi request của ta phải chờ theo nó", why: "Đối tác giữ đều 500 ms cả ngày. Và nếu chỉ đối tác chậm thì `/ping` không bị ảnh hưởng." },
                { t: "Máy 8 nhân không đủ sức tính toán cho 160 request mỗi giây, cần thêm CPU", why: "CPU cao nhất 16%. Mua máy to gấp đôi thì phần lớn CPU vẫn ngồi không." },
                { t: "Database nghẽn do mọi cửa hàng cùng đăng nhập và truy vấn một lúc", why: "Truy vấn vẫn 12 ms, mới dùng 9 trên 100 kết nối, không có blocking." },
              ],
            },
            {
              kind: "number",
              q: "Lúc tải ổn định ở 160 request mỗi giây, mỗi request chờ đối tác 0,5 giây bằng `.Result`. Trung bình có bao nhiêu thread đang đứng chờ?",
              unit: "thread",
              answer: 80,
              tolerance: 1,
              why: "Số việc đang dở cùng lúc = số việc đến mỗi giây × thời gian mỗi việc = 160 × 0,5 = 80. Con số này khớp với 80 thread trong dotnet-stack. Đổi sang `await` thì vẫn có 80 request đang chờ, nhưng số thread đứng chờ là 0.",
              traps: [
                { value: 320, tolerance: 1, why: "Bạn đã chia 160 cho 0,5. Mỗi request chiếm thread nửa giây, nên phải nhân." },
                { value: 160, tolerance: 1, why: "160 là số request đến trong một giây. Mỗi thread chỉ bị giữ nửa giây nên phục vụ được hai request mỗi giây." },
                { value: 20, tolerance: 1, why: "Chia cho 8 nhân là không đúng ở đây. Thread đứng chờ không cần nhân CPU, và số thread không bị giới hạn bởi số nhân." },
              ],
            },
            {
              kind: "one",
              q: "Có người nói: sự cố tự hết sau ba phút nên không cần sửa. Trả lời thế nào?",
              options: [
                { t: "Vẫn phải bỏ `.Result`. Pool mới chỉ bù tạm, deploy lại là nghẽn lại", ok: true, why: "Pool đang bù cho code giữ thread. Mỗi lần deploy hay tải nhảy lên, người dùng lại trả giá trong lúc pool leo." },
                { t: "Đồng ý, .NET từ bản 6 tự xử lý được `.Result`, chỉ cần báo trước cho các cửa hàng", why: "Bản 6 bơm thread nhanh hơn, vì vậy mới chỉ nghẽn ba phút. Người dùng vẫn chờ 4 giây mỗi sáng." },
                { t: "Đặt `SetMinThreads(95)` là hết hẳn, không cần sửa code", why: "Dùng tạm được trong hôm nay. Nhưng số 95 chỉ đúng với tải hôm nay và độ trễ hiện tại của đối tác. Đối tác chậm lên 2 giây là cần 320 thread." },
                { t: "Chuyển `RateClient` sang Singleton để các request dùng chung một kết quả", why: "Vòng đời của object không liên quan tới việc thread bị giữ. Muốn dùng chung kết quả thì phải cache, và lúc cache trống vẫn chặn như cũ." },
              ],
            },
          ],
          debrief: "Bộ ba dấu hiệu cần nhớ: latency cao, CPU thấp, số thread leo đều. Endpoint không làm gì như `/ping` mà cũng chậm là manh mối rất mạnh, vì nó nói rằng thứ đang thiếu là thread chứ không phải database hay đối tác.",
        },
      ],
      recall: [
        {
          q: "Đoạn code này chạy trong ASP.NET Core. Phát biểu nào đúng?",
          code: cs`public async Task<decimal> TotalAsync(int id)
{
    var order = await _orders.GetAsync(id);
    var rate = _rates.GetAsync(order.Currency).Result;
    return order.Amount * rate;
}`,
          options: [
            { t: "Vẫn có một thread bị giữ trong lúc chờ tỷ giá", ok: true, why: "Từ khóa `async` không làm `.Result` hết chặn. Chỉ lần chờ đơn hàng là được trả thread." },
            { t: "Sẽ deadlock vì trộn `await` với `.Result`", why: "Deadlock kiểu đó cần một SynchronizationContext. ASP.NET Core không có." },
            { t: "Compiler báo lỗi vì dùng `.Result` trong method async", why: "Compiler cho qua, chỉ một số analyzer cảnh báo. Vì vậy lỗi này dễ lọt khi review." },
            { t: "Không giữ thread nào vì cả method đã đánh dấu async", why: "`async` chỉ cho phép dùng `await`. Thread chỉ được trả lại ở chỗ có `await` thật." },
          ],
        },
        {
          q: "Bạn đổi `client.GetAsync(url).Result` thành `await client.GetAsync(url)`. Khối `catch (AggregateException ex)` bao quanh nó sẽ ra sao?",
          options: [
            { t: "Không bắt được lỗi mạng nữa, vì await ném thẳng `HttpRequestException`", ok: true, why: "`.Result` bọc lỗi trong AggregateException, `await` thì lấy lỗi gốc ra. Phải đổi luôn kiểu trong catch." },
            { t: "Vẫn bắt được như cũ, vì mọi lỗi của Task đều nằm trong AggregateException", why: "Lỗi được cất trong `Task.Exception` dưới dạng đó, nhưng `await` lấy exception bên trong ra và ném lại." },
            { t: "Không biên dịch được, vì await không dùng được trong khối try", why: "`await` dùng được trong try, catch và finally." },
            { t: "Bắt được, nhưng `InnerException` luôn là null", why: "Khối này không được chạy tới, nên không có exception nào để đọc." },
          ],
        },
      ],
    },

    "j-task-run-wrap": {
      can: "Nói được khi nào `Task.Run` có ích, khi nào nó chỉ chuyển chỗ nghẽn, và giới hạn được một thư viện đồng bộ không thay được.",
      master: ["M1", "M2"],
      minutes: 35,
      sections: [
        {
          h: "Task.Run chỉ đổi thread bị giữ",
          p: [
            "Với I/O bất đồng bộ thật như `ToListAsync`, trong lúc chờ database không có thread nào làm việc cho request đó. Hệ điều hành báo về khi có kết quả, lúc đó mới cần một thread. Nhờ vậy vài chục thread phục vụ được hàng nghìn request đang chờ.",
            "`Task.Run(() => _repo.GetReport())` lấy một thread khác, cũng từ thread pool, để chạy code đồng bộ. Thread đó đứng chờ SQL suốt. Request thì “await”, nhưng tổng số thread bị chiếm không giảm, còn tốn thêm công lên lịch.",
          ],
          table: {
            head: ["300 request, mỗi request chờ SQL 1 giây", "Thread bị giữ trong lúc chờ"],
            rows: [
              ["Gọi đồng bộ `_repo.GetReport()`", "300"],
              ["`await Task.Run(() => _repo.GetReport())`", "300, là những thread khác"],
              ["`await _repo.GetReportAsync(ct)` dùng `ToListAsync`", "0"],
            ],
          },
        },
        {
          h: "Khi nào Task.Run đáng dùng",
          list: [
            "Ứng dụng desktop: đẩy việc tính toán nặng khỏi UI thread để cửa sổ không đơ.",
            "Chia một việc tính toán nặng ra nhiều nhân CPU cùng lúc.",
            "Trong web API: gần như không. Request đã chạy trên thread pool sẵn rồi, chuyển sang thread khác của cùng pool không được gì.",
          ],
          after: ["Method tên có đuôi `Async` mà bên trong chỉ là `Task.Run` quanh code đồng bộ là một cái bẫy cho người dùng sau: họ tin rằng nó không giữ thread."],
        },
        {
          h: "Khi thư viện chỉ có API đồng bộ",
          p: [
            "Bạn không làm nó thành async được, nhưng giới hạn được số thread nó chiếm. Đặt một `SemaphoreSlim` trước cửa: tối đa N lời gọi cùng lúc, những request còn lại chờ bằng `await WaitAsync(ct)`, tức là chờ mà không giữ thread.",
            "Hai điều kiện để cách này đúng. Semaphore phải **dùng chung cho cả process**; đặt nó làm field thường của một service Scoped thì mỗi request có một semaphore riêng và chẳng giới hạn được gì. Và phải `Release` trong `finally`, nếu không mỗi exception làm mất vĩnh viễn một suất.",
          ],
          code: cs`private static readonly SemaphoreSlim Slots = new(initialCount: 4, maxCount: 4);

await Slots.WaitAsync(ct);      // đặt ngoài try: bị hủy lúc đang chờ thì chưa có suất để trả
try { return sdk.Convert(input); }
finally { Slots.Release(); }`,
        },
      ],
      fix: {
        title: "Async thật từ repository",
        code: cs`// Trước: vẫn một thread đứng chờ SQL cho mỗi request
var rows = await Task.Run(() => _repo.GetReport());

// Sau: repository dùng API async của EF Core
public Task<List<ReportRow>> GetReportAsync(CancellationToken ct) =>
    _db.ReportRows.AsNoTracking().OrderBy(r => r.Day).ToListAsync(ct);

[HttpGet]
public async Task<IActionResult> Report(CancellationToken ct) =>
    Ok(await _repo.GetReportAsync(ct));`,
        why: ["Với ADO.NET thuần, các method tương ứng là `OpenAsync`, `ExecuteReaderAsync` và `ReadAsync`."],
      },
      mistakes: [
        { wrong: "Bọc mọi repository đồng bộ bằng `Task.Run` để “chuyển sang async” cho kịp hạn.", right: "Để nguyên bản đồng bộ còn trung thực hơn. Đổi dần sang async thật, bắt đầu từ những truy vấn chạy nhiều nhất." },
        { wrong: "Dùng `lock` hoặc `semaphore.Wait()` để giới hạn số lời gọi đồng thời.", right: "Những request đứng chờ cũng giữ thread. Dùng `await semaphore.WaitAsync(ct)`." },
        { wrong: "Đặt `await Slots.WaitAsync(ct)` bên trong khối `try` có `finally { Slots.Release(); }`.", right: "Bị hủy lúc đang chờ thì `finally` vẫn trả một suất chưa từng nhận. Giới hạn âm thầm nới ra, hoặc ném `SemaphoreFullException` nếu có `maxCount`." },
      ],
      followUp: "Giới hạn số lời gọi đồng thời bằng một `SemaphoreSlim` dùng chung cho cả process, request nào chưa tới lượt thì `await WaitAsync(ct)`. Khi quá đông thì từ chối sớm bằng 503 hoặc 429 thay vì cho xếp hàng dài vô hạn. Nếu mỗi việc chạy lâu, đẩy ra ngoài request: ghi vào hàng đợi, một worker riêng xử lý, client hỏi lại kết quả sau. Tách hẳn thành process khác là mức mạnh nhất: thư viện có treo hay rò bộ nhớ thì API chính vẫn sống.",
      practice: [
        {
          type: "csharp",
          title: "Xuất PDF làm nghẽn cả website",
          minutes: 20,
          brief: [
            "Chức năng xuất PDF gồm hai bước: đọc dữ liệu từ database, rồi gọi `IPdfSdk`, một thư viện mua ngoài **chỉ có API đồng bộ**. Cuối tháng kế toán xuất nhiều, thread pool cạn và cả website đứng.",
            "Sửa `ReportService`:",
            "- Chờ database không giữ thread nào.",
            "- Trên toàn server, tối đa **4** lời gọi `Render` chạy cùng lúc. Phải dùng được cả 4 suất.",
            "- Request đang chờ tới lượt thì không giữ thread, và hủy được.",
            "- `Render` ném lỗi hay request bị hủy thì số suất vẫn đúng là 4.",
            "`ReportService` được đăng ký **Scoped**: mỗi request có một instance mới. Bài chấm cũng tạo instance mới cho mỗi lời gọi.",
          ],
          given: cs`public interface IReportDb
{
    string[] LoadRows(int id);                                     // giữ thread tới khi có dữ liệu
    Task<string[]> LoadRowsAsync(int id, CancellationToken ct);    // I/O bất đồng bộ thật
}

// Thư viện mua ngoài, không sửa được
public interface IPdfSdk
{
    byte[] Render(string[] rows);
}
`,
          starter: cs`// Đăng ký Scoped
public class ReportService(IReportDb db, IPdfSdk pdf)
{
    public async Task<byte[]> ExportAsync(int id, CancellationToken ct)
    {
        var rows = await Task.Run(() => db.LoadRows(id));
        return await Task.Run(() => pdf.Render(rows));
    }
}
`,
          tests: cs`ThreadPool.SetMinThreads(100, 100);

static int BusyThreads()
{
    ThreadPool.GetMaxThreads(out var max, out _);
    ThreadPool.GetAvailableThreads(out var free, out _);
    return max - free;
}

// Giống Kestrel: mỗi request bắt đầu trên một thread của pool và có ReportService riêng
static Task<byte[]> Request(Db db, Pdf pdf, int id = 1, CancellationToken ct = default) =>
    Task.Run(() => new ReportService(db, pdf).ExportAsync(id, ct));

static Task<byte[][]> Finish(IEnumerable<Task<byte[]>> tasks) => Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(8));

Lab.Check("Xuất đúng nội dung",
    "Dữ liệu của báo cáo nào phải vào đúng file của báo cáo đó.",
    async () => Expect.Sequence(new byte[] { 7 }, await Request(new Db(), new Pdf(), 7), "nội dung PDF"));

Lab.Check("40 request chờ database mà không giữ thread",
    "Task.Run(() => db.LoadRows(id)) chỉ chuyển việc đứng chờ sang một thread khác của cùng pool. IReportDb đã có bản async thật.",
    async () =>
    {
        var db = new Db(); db.Close();
        var tasks = Enumerable.Range(0, 40).Select(i => Request(db, new Pdf())).ToList();
        try
        {
            Expect.True(SpinWait.SpinUntil(() => db.Waiting.Now == 40, 5000), $"Mới có {db.Waiting.Now}/40 request tới được database");
            Thread.Sleep(50);
            Expect.AtMost(5, BusyThreads(), "số thread bận khi 40 request cùng chờ database");
        }
        finally { db.Open(); }
        await Finish(tasks);
    });

Lab.Check("Cả server chỉ có tối đa 4 lần Render cùng lúc",
    "ReportService là Scoped. Semaphore đặt làm field thường thì mỗi request có một cái riêng, và 40 request vẫn vào cùng lúc. Giới hạn phải dùng chung cho cả process.",
    async () =>
    {
        var pdf = new Pdf(); pdf.Close();
        var tasks = Enumerable.Range(0, 40).Select(i => Request(new Db(), pdf)).ToList();
        try
        {
            Expect.True(SpinWait.SpinUntil(() => pdf.Running.Now >= 4, 5000), $"Chỉ có {pdf.Running.Now} lần Render chạy cùng lúc, cần dùng được cả 4 suất");
            SpinWait.SpinUntil(() => pdf.Running.Now > 4, 500);
            Expect.Equal(4, pdf.Running.Now, "số lần Render đang chạy");
        }
        finally { pdf.Open(); }
        await Finish(tasks);
        Expect.Equal(4, pdf.Running.Peak, "số lần Render cùng lúc nhiều nhất");
        Expect.Equal(40, pdf.Running.Total, "tổng số lần Render");
    });

Lab.Check("Request đang xếp hàng không giữ thread",
    "lock và semaphore.Wait() bắt người xếp hàng đứng giữ thread. await WaitAsync(ct) cho họ chờ mà không tốn thread nào. Lúc này chỉ 4 thread chạy Render là bận.",
    async () =>
    {
        var db = new Db(); var pdf = new Pdf(); pdf.Close();
        var tasks = Enumerable.Range(0, 40).Select(i => Request(db, pdf)).ToList();
        try
        {
            Expect.True(SpinWait.SpinUntil(() => db.Waiting.Total == 40 && pdf.Running.Now >= 4, 5000), "Chưa đủ 40 request qua được bước đọc database");
            Thread.Sleep(300);
            SpinWait.SpinUntil(() => BusyThreads() <= 9, 1500);
            Expect.AtMost(9, BusyThreads(), "số thread bận khi 4 request đang Render và 36 request xếp hàng");
        }
        finally { pdf.Open(); }
        await Finish(tasks);
    });

Lab.Check("Render lỗi thì vẫn trả lại suất",
    "Quên finally thì mỗi exception làm mất một suất. Sau 4 lần lỗi, chức năng xuất PDF treo cho tới khi khởi động lại.",
    async () =>
    {
        for (var i = 0; i < 8; i++)
            await Expect.ThrowsAsync<InvalidDataException>(() => Request(new Db(), new Pdf { Broken = true }).WaitAsync(TimeSpan.FromSeconds(3)), $"lần lỗi thứ {i + 1}");
        await Request(new Db(), new Pdf()).WaitAsync(TimeSpan.FromSeconds(3));
    });

Lab.Check("Hủy khi đang xếp hàng, và số suất vẫn là 4",
    "Bị hủy trong lúc chờ nghĩa là chưa nhận suất. Đặt WaitAsync bên trong try thì finally trả thừa một suất, giới hạn không còn đúng nữa.",
    async () =>
    {
        var pdf = new Pdf(); pdf.Close();
        var running = Enumerable.Range(0, 4).Select(i => Request(new Db(), pdf)).ToList();
        try
        {
            Expect.True(SpinWait.SpinUntil(() => pdf.Running.Now == 4, 5000), "Chưa đủ 4 lần Render cùng chạy");
            for (var i = 0; i < 3; i++)
            {
                using var cts = new CancellationTokenSource();
                var waiting = Request(new Db(), pdf, ct: cts.Token);
                await Task.Delay(50);
                cts.Cancel();
                await Expect.ThrowsAsync<OperationCanceledException>(() => waiting.WaitAsync(TimeSpan.FromSeconds(3)), "request bị hủy lúc xếp hàng");
            }
            var more = Enumerable.Range(0, 12).Select(i => Request(new Db(), pdf)).ToList();
            SpinWait.SpinUntil(() => pdf.Running.Now > 4, 500);
            Expect.Equal(4, pdf.Running.Now, "số lần Render đang chạy sau khi có 3 request bị hủy");
            running.AddRange(more);
        }
        finally { pdf.Open(); }
        await Finish(running);
    });

Lab.Done();

sealed class Db : IReportDb
{
    readonly ManualResetEventSlim _sync = new(true);
    TaskCompletionSource _async = Done();
    public readonly Gauge Waiting = new();
    static TaskCompletionSource Done() { var t = new TaskCompletionSource(); t.SetResult(); return t; }
    public void Close() { _sync.Reset(); _async = new(TaskCreationOptions.RunContinuationsAsynchronously); }
    public void Open() { _sync.Set(); _async.TrySetResult(); }
    public string[] LoadRows(int id) { using var _ = Waiting.Enter(); _sync.Wait(); return [id.ToString()]; }
    public async Task<string[]> LoadRowsAsync(int id, CancellationToken ct) { using var _ = Waiting.Enter(); await _async.Task.WaitAsync(ct); return [id.ToString()]; }
}

sealed class Pdf : IPdfSdk
{
    readonly ManualResetEventSlim _gate = new(true);
    public readonly Gauge Running = new();
    public bool Broken;
    public void Close() => _gate.Reset();
    public void Open() => _gate.Set();
    public byte[] Render(string[] rows)
    {
        using var _ = Running.Enter();
        _gate.Wait();
        if (Broken) throw new InvalidDataException("Font hỏng");
        return rows.Select(byte.Parse).ToArray();
    }
}
`,
          solution: cs`// Đăng ký Scoped, nên giới hạn phải là static để cả server dùng chung
public class ReportService(IReportDb db, IPdfSdk pdf)
{
    private const int MaxRenders = 4;
    private static readonly SemaphoreSlim RenderSlots = new(MaxRenders, MaxRenders);

    public async Task<byte[]> ExportAsync(int id, CancellationToken ct)
    {
        var rows = await db.LoadRowsAsync(id, ct);

        await RenderSlots.WaitAsync(ct);   // ngoài try: bị hủy ở đây thì chưa giữ suất nào
        try
        {
            return pdf.Render(rows);       // giữ một thread, nhưng không bao giờ quá 4
        }
        finally
        {
            RenderSlots.Release();
        }
    }
}
`,
          hints: [
            "Bước đọc database chỉ cần đổi sang method async có sẵn. Bước `Render` không thể thành async, nên câu hỏi là: ai được vào, và người chưa được vào thì chờ bằng cách nào.",
            "`private static readonly SemaphoreSlim` với `await WaitAsync(ct)` trước `try` và `Release()` trong `finally`. Chữ `static` là phần quan trọng vì mỗi request có một `ReportService` mới.",
          ],
          debrief: "Lời giải gọi thẳng `pdf.Render(rows)`, không bọc `Task.Run`. Trong web API hai cách tốn số thread như nhau, bọc thêm chỉ mất công chuyển thread. Thay cho `static`, bạn có thể đăng ký một class `PdfLimiter` kiểu Singleton rồi inject vào: dễ test hơn và đọc được con số 4 từ cấu hình. Con số này phải chọn bằng cách đo, thường bắt đầu từ số nhân CPU nếu việc render tốn CPU.",
        },
      ],
      recall: [
        {
          q: "Chỗ nào dùng `Task.Run` là hợp lý?",
          options: [
            { t: "App WPF, bấm nút thì nén một ảnh 200 MB mà cửa sổ không được đơ", ok: true, why: "Đây là việc tính toán nặng cần rời khỏi UI thread. Thread của pool chạy việc đó, UI thread rảnh để vẽ." },
            { t: "Controller bọc `SaveChanges()` để request trả lời nhanh hơn", why: "Request vẫn phải chờ lưu xong, và vẫn có một thread bị giữ. Dùng `SaveChangesAsync`." },
            { t: "Repository bọc truy vấn đồng bộ để đặt được tên có đuôi Async", why: "Tên đổi, bản chất không đổi: vẫn giữ một thread. Người dùng method bị hiểu nhầm." },
            { t: "API gọi `File.ReadAllText` trong Task.Run để chịu được nhiều người dùng", why: "Đã có `File.ReadAllTextAsync`. Bọc Task.Run vẫn giữ một thread của cùng pool." },
          ],
        },
        {
          q: "Service Scoped có `private readonly SemaphoreSlim _gate = new(2);` để giới hạn số lời gọi tới một SDK. 50 request đến cùng lúc thì có bao nhiêu lời gọi SDK chạy cùng lúc?",
          options: [
            { t: "Tới 50", ok: true, why: "Mỗi request có một instance, mỗi instance có một semaphore riêng còn nguyên 2 suất. Không ai phải chờ ai." },
            { t: "Đúng 2", why: "Chỉ đúng khi semaphore dùng chung, ví dụ `static` hoặc nằm trong một service Singleton." },
            { t: "1, vì service Scoped được khóa theo từng request", why: "Scoped chỉ nói một request dùng chung một instance. Container không khóa gì cả." },
            { t: "100", why: "Hai suất là mức tối đa trong một instance, nhưng mỗi request ở đây chỉ gọi SDK một lần." },
          ],
        },
      ],
    },

    "j-whenall-exceptions": {
      can: "Gọi nhiều nguồn song song, ghi đủ lỗi của từng nguồn, dùng tiếp kết quả của nguồn thành công, và đặt thời gian chờ cho nguồn chậm.",
      master: ["M1", "M2"],
      minutes: 45,
      sections: [
        {
          h: "Lỗi thứ hai nằm ở đâu",
          p: [
            "`Task.WhenAll` trả về một task tổng, chỉ xong khi **mọi** task con đã xong. Task tổng giữ đủ các lỗi trong `Exception.InnerExceptions`. Nhưng `await` chỉ ném ra **một** exception trong số đó, nên log của bạn thiếu.",
            "Đừng dựa vào việc lỗi nào được ném ra. Trên .NET 10, với các `Task` không có kết quả thì đó là lỗi xảy ra sớm nhất theo thời gian; với `Task<T>` thì lại là lỗi của task đứng trước trong danh sách. Đổi kiểu trả về là đổi luôn lỗi bạn thấy trong log.",
          ],
          code: cs`var all = Task.WhenAll(a, b, c);
try { await all; }
catch (Exception ex)
{
    // ex chỉ là một lỗi. all.Exception mới có đủ
    foreach (var e in all.Exception?.InnerExceptions ?? [ex])
        log.LogError(e, "Đồng bộ lỗi");
}`,
          after: ["Dấu `?.` ở `all.Exception` là cần thiết: khi không có task nào lỗi mà chỉ có task bị hủy, `Exception` là null. Task bị hủy cũng không xuất hiện trong `InnerExceptions`."],
        },
        {
          h: "Một task lỗi không làm các task khác dừng",
          p: [
            "Các task còn lại vẫn chạy tới khi xong và vẫn tốn tài nguyên. `WhenAll` chờ hết cả nhóm rồi mới báo lỗi.",
            "Muốn dừng sớm, tạo một `CancellationTokenSource`, truyền chung `Token` cho mọi task và gọi `Cancel()` khi có lỗi. Task chỉ dừng nếu code bên trong thật sự dùng token đó.",
          ],
        },
        {
          h: "Bắt lỗi ở từng task để biết lỗi của ai",
          p: [
            "`InnerExceptions` cho bạn danh sách lỗi, nhưng không cho biết lỗi thuộc nguồn nào. Khi muốn dùng tiếp kết quả của nguồn thành công, hãy bọc từng nguồn bằng một method nhỏ có `try/catch` riêng, trả về kết quả hoặc lỗi. `WhenAll` khi đó không bao giờ ném.",
            "Cách bọc này còn chữa được một bẫy khác. Method trả `Task` nhưng không có từ khóa `async` có thể ném exception **ngay lúc gọi**, trước khi có task nào. Lỗi đó văng ra giữa câu `Select`, những nguồn đứng sau không được gọi, và những nguồn đã gọi thì không ai chờ.",
          ],
          code: cs`async Task<(string Name, string? Data, Exception? Error)> TryLoad(ISource s, CancellationToken ct)
{
    try { return (s.Name, await s.LoadAsync(ct), null); }
    catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
    catch (Exception ex) { return (s.Name, null, ex); }
}`,
        },
        {
          h: "Hủy và hết giờ trông giống nhau",
          p: [
            "`HttpClient` hết giờ thì ném `TaskCanceledException`, một lớp con của `OperationCanceledException`. Người dùng bấm hủy cũng ra đúng kiểu đó. Phân biệt bằng câu hỏi: token **của người gọi** đã bị hủy chưa? Chưa thì đây là nguồn bị chậm, và đó là lỗi cần ghi.",
            "Đặt thời gian chờ cho một việc bằng token liên kết: hủy khi người gọi hủy, hoặc khi hết giờ. Nếu việc đó không tôn trọng token thì thêm `.WaitAsync(token)`: bạn ngừng chờ, dù việc bên trong có thể vẫn chạy ngầm.",
          ],
          code: cs`using var limit = CancellationTokenSource.CreateLinkedTokenSource(ct);
limit.CancelAfter(TimeSpan.FromSeconds(2));
var data = await source.LoadAsync(limit.Token).WaitAsync(limit.Token);`,
        },
      ],
      fix: {
        title: "Ghi đủ lỗi, có tên nguồn",
        code: cs`var jobs = new (string Name, Task Work)[]
{
    ("Kho", SyncStockAsync(ct)),
    ("CRM", SyncCrmAsync(ct)),
    ("Giá", SyncPriceAsync(ct)),
};

// Chờ tất cả xong, chưa ném lỗi vội (có từ .NET 8)
await Task.WhenAll(jobs.Select(j => j.Work)).ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing);

foreach (var (name, work) in jobs)
    if (work.IsFaulted) _log.LogError(work.Exception, "Đồng bộ {Source} lỗi", name);
    else if (work.IsCanceled) _log.LogWarning("Đồng bộ {Source} bị hủy", name);`,
        why: [
          "`SuppressThrowing` chỉ dùng được với `Task` không có kết quả. Dùng với `Task<T>` thì ném `ArgumentOutOfRangeException` khi chạy.",
          "Đoạn này ghi log rồi chạy tiếp. Nếu người gọi cần biết việc đồng bộ thất bại, hãy trả về danh sách nguồn lỗi hoặc ném lại.",
        ],
      },
      mistakes: [
        { wrong: "Dùng `Task.WaitAll` hoặc `.Wait()` để lấy đủ lỗi trong `AggregateException`.", right: "Đủ lỗi thật, nhưng giữ thread trong lúc chờ. Giữ biến task tổng rồi đọc `Exception` sau khi `await`." },
        { wrong: "Viết `catch (OperationCanceledException) { throw; }` khi gọi HTTP.", right: "Nguồn hết giờ bị coi như người dùng hủy và kéo sập cả trang. Thêm `when (ct.IsCancellationRequested)`." },
        { wrong: "Cho 5.000 mã hàng vào `Task.WhenAll` một lúc.", right: "Giới hạn bằng `SemaphoreSlim` hoặc `Parallel.ForEachAsync` với `MaxDegreeOfParallelism`. Hệ thống đối tác không chịu được 5.000 lời gọi cùng lúc." },
      ],
      followUp: "Bọc từng nguồn trong một method có `try/catch` riêng, trả về kết quả hoặc lỗi. `Task.WhenAll` lúc này không ném, và bạn nhận đủ danh sách: nguồn nào có dữ liệu thì dùng, nguồn nào lỗi thì ghi log kèm tên. Trả ra ngoài cả phần thiếu, ví dụ `Missing = [\"CRM\"]`, để màn hình nói rõ là chưa có dữ liệu thay vì hiển thị số 0. Nhớ hai ngoại lệ: người dùng hủy thì vẫn để hủy đi ra ngoài, và nếu mọi nguồn đều lỗi thì phải báo lỗi chứ không trả trang rỗng.",
      practice: [
        {
          type: "csharp",
          title: "Bảng so sánh giá từ nhiều nhà cung cấp",
          minutes: 25,
          brief: [
            "Bộ phận mua hàng hỏi giá mọi nhà cung cấp cùng lúc. Hiện chỉ cần một nơi lỗi là cả bảng trống, và log chỉ có một dòng không nói lỗi của ai.",
            "Viết lại `CollectAsync`:",
            "- Hỏi mọi nhà cung cấp **song song**.",
            "- `Quotes` gồm giá của những nơi thành công, theo đúng thứ tự trong danh sách `suppliers`. `Failed` gồm tên những nơi lỗi, cùng thứ tự đó.",
            "- Mỗi nơi lỗi có đúng một dòng log, trong đó có tên nhà cung cấp và exception gốc.",
            "- Nhà cung cấp hết giờ (ném `TaskCanceledException` trong khi người gọi không hủy) cũng tính là lỗi của nơi đó.",
            "- Mọi nơi đều lỗi thì ném `AggregateException` chứa đủ các lỗi, không trả bảng trống.",
            "- Người gọi hủy thì ném `OperationCanceledException` và không ghi log lỗi.",
          ],
          given: cs`public record Quote(string Supplier, decimal Price);

public record PriceBoard(IReadOnlyList<Quote> Quotes, IReadOnlyList<string> Failed);

public interface ISupplier
{
    string Name { get; }
    Task<Quote> GetQuoteAsync(string sku, CancellationToken ct);
}

public interface ILog
{
    void Error(string message, Exception ex);
}
`,
          starter: cs`public class PriceCollector(IReadOnlyList<ISupplier> suppliers, ILog log)
{
    public async Task<PriceBoard> CollectAsync(string sku, CancellationToken ct)
    {
        try
        {
            var quotes = await Task.WhenAll(suppliers.Select(s => s.GetQuoteAsync(sku, ct)));
            return new PriceBoard(quotes, []);
        }
        catch (Exception ex)
        {
            log.Error("Lấy giá thất bại", ex);
            return new PriceBoard([], []);
        }
    }
}
`,
          tests: cs`static Supplier Ok(string name, decimal price, int delay = 0) => new(name, async ct => { await Task.Delay(delay, ct); return new Quote(name, price); });
static Supplier Bad(string name, Exception ex) => new(name, async ct => { await Task.Yield(); throw ex; });

static async Task<(PriceBoard Board, Log Log)> Collect(params ISupplier[] suppliers)
{
    var log = new Log();
    return (await new PriceCollector(suppliers, log).CollectAsync("SKU-1", default).WaitAsync(TimeSpan.FromSeconds(5)), log);
}

Lab.Check("Mọi nơi trả lời thì đủ giá, đúng thứ tự",
    "Thứ tự theo danh sách suppliers, không theo ai trả lời trước. Task.WhenAll giữ thứ tự đầu vào.",
    async () =>
    {
        var (board, log) = await Collect(Ok("An", 10, delay: 60), Ok("Bình", 20), Ok("Chi", 30));
        Expect.Sequence(["An", "Bình", "Chi"], board.Quotes.Select(q => q.Supplier), "thứ tự giá");
        Expect.Equal(0, board.Failed.Count, "số nơi lỗi");
        Expect.Equal(0, log.Entries.Count, "số dòng log lỗi");
    });

Lab.Check("Hỏi mọi nơi cùng lúc",
    "Mỗi nhà cung cấp trong tiêu chí này chỉ trả lời khi cả ba đã được hỏi. Viết foreach rồi await từng cái thì người thứ hai không bao giờ được hỏi.",
    async () =>
    {
        var asked = 0;
        var everyone = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        Supplier Waits(string name) => new(name, async ct => { if (Interlocked.Increment(ref asked) == 3) everyone.SetResult(); await everyone.Task; return new Quote(name, 1); });
        var (board, _) = await Collect(Waits("An"), Waits("Bình"), Waits("Chi"));
        Expect.Equal(3, board.Quotes.Count, "số giá nhận được");
    });

Lab.Check("Một nơi lỗi, vẫn dùng được giá của nơi khác",
    "Exception của một task không được phép xóa kết quả của các task khác. Hãy bắt lỗi ở từng nhà cung cấp.",
    async () =>
    {
        var (board, _) = await Collect(Ok("An", 10), Bad("Bình", new HttpRequestException("503")), Ok("Chi", 30));
        Expect.Sequence([10m, 30m], board.Quotes.Select(q => q.Price), "giá của nơi thành công");
        Expect.Sequence(["Bình"], board.Failed, "nơi lỗi");
    });

Lab.Check("Hai nơi cùng lỗi thì có đủ hai dòng log",
    "await Task.WhenAll chỉ ném một lỗi. Mỗi nơi lỗi cần một dòng riêng, có tên nhà cung cấp và exception gốc của chính nó.",
    async () =>
    {
        var e1 = new HttpRequestException("503"); var e2 = new InvalidDataException("giá âm");
        var (board, log) = await Collect(Bad("An", e1), Ok("Bình", 20), Bad("Chi", e2));
        Expect.Sequence(["An", "Chi"], board.Failed, "nơi lỗi");
        Expect.Equal(2, log.Entries.Count, "số dòng log lỗi");
        foreach (var (name, ex) in new (string, Exception)[] { ("An", e1), ("Chi", e2) })
            Expect.True(log.Entries.Any(l => l.Message.Contains(name) && ReferenceEquals(l.Ex, ex)), $"Không có dòng log nào có tên {name} kèm exception gốc của nó");
    });

Lab.Check("Lỗi ném ngay lúc gọi cũng chỉ hỏng một nơi",
    "Có nhà cung cấp kiểm tra tham số rồi ném lỗi trước khi trả về Task. Lỗi đó văng ra giữa câu Select, nơi đứng sau không được hỏi. Lời gọi GetQuoteAsync phải nằm bên trong try.",
    async () =>
    {
        var (board, log) = await Collect(Ok("An", 10), new Supplier("Bình", _ => throw new ArgumentException("SKU không hợp lệ")), Ok("Chi", 30));
        Expect.Sequence(["An", "Chi"], board.Quotes.Select(q => q.Supplier), "nơi thành công");
        Expect.Sequence(["Bình"], board.Failed, "nơi lỗi");
        Expect.Equal(1, log.Entries.Count, "số dòng log lỗi");
    });

Lab.Check("Nhà cung cấp hết giờ là lỗi của nơi đó",
    "HttpClient hết giờ thì ném TaskCanceledException dù người gọi không hủy. Đừng coi mọi OperationCanceledException là người dùng hủy, hãy hỏi token của người gọi.",
    async () =>
    {
        var (board, log) = await Collect(Ok("An", 10), Bad("Bình", new TaskCanceledException("HttpClient.Timeout")));
        Expect.Sequence(["An"], board.Quotes.Select(q => q.Supplier), "nơi thành công");
        Expect.Sequence(["Bình"], board.Failed, "nơi lỗi");
        Expect.Equal(1, log.Entries.Count, "số dòng log lỗi");
    });

Lab.Check("Mọi nơi đều lỗi thì báo lỗi, không trả bảng trống",
    "Bảng trống bị hiểu là không ai bán món này. Ném AggregateException chứa đủ các lỗi.",
    async () =>
    {
        var ex = await Expect.ThrowsAsync<AggregateException>(() => Collect(Bad("An", new HttpRequestException("503")), Bad("Bình", new InvalidDataException("x"))), "khi mọi nơi đều lỗi");
        Expect.Sequence(["HttpRequestException", "InvalidDataException"], ex.InnerExceptions.Select(e => e.GetType().Name).Order(), "các lỗi bên trong");
    });

Lab.Check("Người gọi hủy thì dừng, không ghi log lỗi",
    "Hủy là ý của người dùng, không phải sự cố. Để OperationCanceledException đi ra ngoài.",
    async () =>
    {
        var log = new Log();
        using var cts = new CancellationTokenSource();
        var slow = new Supplier("An", async ct => { await Task.Delay(Timeout.Infinite, ct); return new Quote("An", 1); });
        var task = new PriceCollector([slow, slow], log).CollectAsync("SKU-1", cts.Token);
        cts.Cancel();
        await Expect.ThrowsAsync<OperationCanceledException>(() => task.WaitAsync(TimeSpan.FromSeconds(5)), "sau khi hủy");
        Expect.Equal(0, log.Entries.Count, "số dòng log lỗi");
    });

Lab.Done();

sealed class Supplier(string name, Func<CancellationToken, Task<Quote>> get) : ISupplier
{
    public string Name => name;
    public Task<Quote> GetQuoteAsync(string sku, CancellationToken ct) => get(ct);
}

sealed class Log : ILog
{
    readonly List<(string Message, Exception Ex)> _entries = new();
    public IReadOnlyList<(string Message, Exception Ex)> Entries { get { lock (_entries) return _entries.ToList(); } }
    public void Error(string message, Exception ex) { lock (_entries) _entries.Add((message, ex)); }
}
`,
          solution: cs`public class PriceCollector(IReadOnlyList<ISupplier> suppliers, ILog log)
{
    private record Outcome(string Supplier, Quote? Quote, Exception? Error);

    public async Task<PriceBoard> CollectAsync(string sku, CancellationToken ct)
    {
        var outcomes = await Task.WhenAll(suppliers.Select(s => AskAsync(s, sku, ct)));

        var failed = outcomes.Where(o => o.Error is not null).ToList();
        foreach (var f in failed) log.Error($"Không lấy được giá từ {f.Supplier}", f.Error!);

        if (failed.Count > 0 && failed.Count == outcomes.Length)
            throw new AggregateException("Không nhà cung cấp nào trả lời", failed.Select(f => f.Error!));

        return new PriceBoard(
            outcomes.Where(o => o.Quote is not null).Select(o => o.Quote!).ToList(),
            failed.Select(f => f.Supplier).ToList());
    }

    // Mỗi nhà cung cấp tự chịu lỗi của mình, nên WhenAll chỉ ném khi người gọi hủy
    private static async Task<Outcome> AskAsync(ISupplier supplier, string sku, CancellationToken ct)
    {
        try
        {
            return new Outcome(supplier.Name, await supplier.GetQuoteAsync(sku, ct), null);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            return new Outcome(supplier.Name, null, ex);
        }
    }
}
`,
          hints: [
            "Viết một method `AskAsync(supplier, sku, ct)` có `try/catch` riêng, trả về hoặc giá hoặc lỗi. Sau đó `Task.WhenAll` trên các `AskAsync`.",
            "Chỉ có một trường hợp được ném ra khỏi `AskAsync`: `catch (OperationCanceledException) when (ct.IsCancellationRequested)`. Hết giờ của nhà cung cấp rơi vào khối catch chung.",
          ],
          debrief: "So với cách đọc `all.Exception.InnerExceptions`, cách bọc từng nguồn giữ được cặp (nhà cung cấp, lỗi) và chữa luôn lỗi ném ngay lúc gọi. Ghi log sau khi `WhenAll` xong còn cho thứ tự log ổn định. Bài này không giới hạn số lời gọi song song vì chỉ có vài nhà cung cấp. Với hàng trăm mã hàng thì phải giới hạn.",
        },
      ],
      recall: [
        {
          q: "Task A lỗi sau 1 giây, task B cần 10 giây mới xong và không nhận token nào. `await Task.WhenAll(a, b)` ném lỗi vào lúc nào?",
          options: [
            { t: "Khoảng giây thứ 10", ok: true, why: "`WhenAll` chờ mọi task kết thúc rồi mới báo. Lỗi của A không làm B dừng." },
            { t: "Khoảng giây thứ 1, B bị hủy theo", why: "`WhenAll` không hủy ai cả. Muốn vậy bạn phải tự truyền token và gọi `Cancel()`." },
            { t: "Khoảng giây thứ 1, B vẫn chạy ngầm", why: "Đây là cách `Task.WhenAny` hoạt động nếu bạn tự dừng chờ sau task đầu tiên. `WhenAll` thì chờ đủ." },
            { t: "Không ném, lỗi chỉ nằm trong `a.Exception`", why: "`await` trên task tổng luôn ném nếu có task con lỗi, trừ khi dùng `SuppressThrowing`." },
          ],
        },
        {
          q: "Trong khối catch, bạn duyệt `all.Exception.InnerExceptions` và thỉnh thoảng gặp `NullReferenceException`. Vì sao?",
          options: [
            { t: "Chỉ có task bị hủy, nên `all.Exception` là null", ok: true, why: "Task tổng lúc đó ở trạng thái Canceled. `await` ném `TaskCanceledException` nhưng không có lỗi nào được cất trong `Exception`." },
            { t: "GC đã thu hồi AggregateException trước khi bạn đọc", why: "Biến `all` còn giữ task, task giữ exception. GC không thu hồi thứ đang được giữ." },
            { t: "`await` lấy exception ra khỏi task nên lần đọc sau là null", why: "`await` không xóa gì. Đọc `all.Exception` bao nhiêu lần cũng được." },
            { t: "Có hai task lỗi cùng lúc nên AggregateException bị ghi đè", why: "`WhenAll` gom đủ mọi lỗi. Lỗi trùng thời điểm vẫn được giữ cả." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-junior-async",
    title: "Trang tổng quan không sập vì một ô",
    goal: "Viết bộ tải dữ liệu cho một trang ghép từ nhiều nguồn: chạy song song có giới hạn, nguồn phụ hỏng thì bỏ qua có ghi nhận, nguồn bắt buộc hỏng thì dừng sớm.",
    master: ["M1", "M2", "M5"],
    minutes: 100,
    brief: [
      "Trang tổng quan của cửa hàng ghép từ nhiều ô: đơn hàng, doanh thu, đánh giá, gợi ý nhập hàng. Mỗi ô lấy dữ liệu từ một service khác nhau. Service gợi ý hay treo, và mỗi lần nó treo là cả trang không mở được.",
      "Phần đầu bạn viết bộ tải. Phần hai bạn review một job đồng bộ do AI viết.",
    ],
    parts: [
      {
        type: "csharp",
        title: "Viết PageLoader",
        minutes: 75,
        brief: [
          "`LoadAsync` nhận danh sách ô và trả về `PageData`:",
          "- Các ô tải song song, nhưng không bao giờ quá `maxParallel` ô cùng lúc.",
          "- Mỗi ô có `timeout` riêng, tính từ lúc ô **bắt đầu tải**, không tính lúc chờ tới lượt. Hết giờ thì token đưa vào `Load` phải bị hủy. Ô nào phớt lờ token thì trang vẫn không được chờ nó.",
          "- Ô phụ lỗi hoặc hết giờ: tên nằm trong `Missing`, theo thứ tự danh sách, và có đúng một dòng log kèm tên ô. Hết giờ thì exception trong log là `TimeoutException`.",
          "- Ô bắt buộc (`Required`) lỗi hoặc hết giờ: hủy ngay các ô còn lại và ném `PageUnavailableException` có tên ô và exception gốc. Không ghi log gì, vì exception đã mang đủ thông tin.",
          "- Người gọi hủy: ném `OperationCanceledException`, không ghi log lỗi.",
        ],
        given: cs`public record Widget(string Name, Func<CancellationToken, Task<string>> Load, bool Required = false);

public record PageData(IReadOnlyDictionary<string, string> Values, IReadOnlyList<string> Missing);

public class PageUnavailableException(string widget, Exception inner)
    : Exception($"Không tải được phần bắt buộc: {widget}", inner)
{
    public string Widget { get; } = widget;
}

public interface ILog
{
    void Error(string message, Exception ex);
}
`,
        starter: cs`// Giữ nguyên constructor và chữ ký của LoadAsync. Phần thân do bạn viết.
public class PageLoader(TimeSpan timeout, int maxParallel, ILog log)
{
    public async Task<PageData> LoadAsync(IReadOnlyList<Widget> widgets, CancellationToken ct)
    {
        var values = new Dictionary<string, string>();
        foreach (var w in widgets) values[w.Name] = await w.Load(ct);
        return new PageData(values, []);
    }
}
`,
        tests: cs`static Widget Ok(string name, int delay = 0) => new(name, async ct => { await Task.Delay(delay, ct); return name + "!"; });
static Widget Bad(string name, bool required = false) => new(name, async ct => { await Task.Yield(); throw new HttpRequestException("503 " + name); }, required);
static Widget Hangs(string name, bool required = false) => new(name, async ct => { await Task.Delay(Timeout.Infinite, ct); return ""; }, required);

var second = TimeSpan.FromSeconds(1);
var minute = TimeSpan.FromMinutes(1);

static Task<PageData> Load(Log log, TimeSpan timeout, int max, params Widget[] widgets) =>
    new PageLoader(timeout, max, log).LoadAsync(widgets, default).WaitAsync(TimeSpan.FromSeconds(7));

Lab.Check("Mọi ô tải được",
    "Values có đủ mọi ô, Missing rỗng.",
    async () =>
    {
        var page = await Load(new Log(), minute, 4, Ok("Đơn hàng", 30), Ok("Doanh thu"), Ok("Đánh giá"));
        Expect.Equal(3, page.Values.Count, "số ô có dữ liệu");
        Expect.Equal("Doanh thu!", page.Values["Doanh thu"], "nội dung ô Doanh thu");
        Expect.Equal(0, page.Missing.Count, "số ô thiếu");
    });

Lab.Check("Chạy song song, không quá giới hạn",
    "12 ô với giới hạn 3: phải có lúc đúng 3 ô cùng tải, và không lúc nào quá 3. Chờ tới lượt bằng SemaphoreSlim.WaitAsync.",
    async () =>
    {
        var gauge = new Gauge();
        var widgets = Enumerable.Range(0, 12).Select(i => new Widget("Ô " + i, async ct => { using var _ = gauge.Enter(); await Task.Delay(60, ct); return "x"; })).ToArray();
        var page = await Load(new Log(), minute, 3, widgets);
        Expect.Equal(3, gauge.Peak, "số ô tải cùng lúc nhiều nhất");
        Expect.Equal(12, page.Values.Count, "số ô có dữ liệu");
    });

Lab.Check("Ô phụ lỗi thì bỏ qua, có ghi nhận",
    "Bắt lỗi ở từng ô. Trang vẫn mở, người dùng biết thiếu ô nào, log biết vì sao.",
    async () =>
    {
        var log = new Log();
        var page = await Load(log, minute, 4, Bad("Gợi ý"), Ok("Đơn hàng"), Bad("Đánh giá"));
        Expect.Sequence(["Đơn hàng"], page.Values.Keys, "ô có dữ liệu");
        Expect.Sequence(["Gợi ý", "Đánh giá"], page.Missing, "ô thiếu");
        Expect.Equal(2, log.Entries.Count, "số dòng log lỗi");
        foreach (var name in page.Missing)
            Expect.True(log.Entries.Any(e => e.Message.Contains(name) && e.Ex.Message == "503 " + name), $"Không có dòng log nào có tên ô {name} kèm exception gốc");
    });

Lab.Check("Lỗi ném ngay lúc gọi Load cũng chỉ hỏng một ô",
    "Load có thể ném trước khi trả về Task. Lời gọi widget.Load(...) phải nằm trong try của riêng ô đó.",
    async () =>
    {
        var page = await Load(new Log(), minute, 4, new Widget("Gợi ý", _ => throw new InvalidOperationException("chưa cấu hình")), Ok("Đơn hàng"));
        Expect.Sequence(["Gợi ý"], page.Missing, "ô thiếu");
        Expect.Equal(1, page.Values.Count, "số ô có dữ liệu");
    });

Lab.Check("Ô phụ treo thì hết giờ, và token bị hủy",
    "Tạo token liên kết rồi CancelAfter. Trong log phải là TimeoutException để người trực phân biệt nguồn chậm với người dùng hủy.",
    async () =>
    {
        var log = new Log(); var seen = CancellationToken.None;
        var hang = new Widget("Gợi ý", async ct => { seen = ct; await Task.Delay(Timeout.Infinite, ct); return ""; });
        var page = await Load(log, TimeSpan.FromMilliseconds(200), 4, Ok("Đơn hàng"), hang);
        Expect.Sequence(["Gợi ý"], page.Missing, "ô thiếu");
        Expect.True(seen.IsCancellationRequested, "Token của ô bị treo chưa bị hủy, việc bên trong vẫn chạy tiếp");
        Expect.Equal(1, log.Entries.Count, "số dòng log lỗi");
        Expect.True(log.Entries[0].Ex is TimeoutException && log.Entries[0].Message.Contains("Gợi ý"), $"Log cần TimeoutException và tên ô, đang có {log.Entries[0].Ex.GetType().Name}: {log.Entries[0].Message}");
    });

Lab.Check("Ô phớt lờ token cũng không giữ được trang",
    "Hủy trong .NET là tự nguyện. Code bên trong không nhìn token thì CancelAfter không có tác dụng, bạn phải tự ngừng chờ bằng WaitAsync.",
    async () =>
    {
        var deaf = new Widget("Gợi ý", async _ => { await Task.Delay(Timeout.Infinite); return ""; });
        var page = await Load(new Log(), TimeSpan.FromMilliseconds(200), 1, deaf, Ok("Đơn hàng"));
        Expect.Sequence(["Gợi ý"], page.Missing, "ô thiếu");
        Expect.Equal(1, page.Values.Count, "số ô có dữ liệu");
    });

Lab.Check("Thời gian xếp hàng không tính vào timeout",
    "Với maxParallel = 1, ô cuối phải đợi 14 ô trước. Đặt giờ trước khi có lượt thì những ô cuối hết giờ dù chưa chạy giây nào.",
    async () =>
    {
        var page = await Load(new Log(), second, 1, Enumerable.Range(0, 15).Select(i => Ok("Ô " + i, 100)).ToArray());
        Expect.Equal(0, page.Missing.Count, "số ô thiếu");
    });

Lab.Check("Ô bắt buộc lỗi thì dừng cả trang",
    "Ném PageUnavailableException có tên ô và exception gốc. Các ô khác phải bị hủy ngay, không chờ chúng hết giờ.",
    async () =>
    {
        var log = new Log(); var others = CancellationToken.None;
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var slow = new Widget("Đánh giá", async ct => { others = ct; started.SetResult(); await Task.Delay(Timeout.Infinite, ct); return ""; });
        var orders = new Widget("Đơn hàng", async ct => { await started.Task; throw new HttpRequestException("503"); }, Required: true);
        var ex = await Expect.ThrowsAsync<PageUnavailableException>(() => Load(log, minute, 4, slow, orders), "khi ô bắt buộc lỗi");
        Expect.Equal("Đơn hàng", ex.Widget, "tên ô");
        Expect.True(ex.InnerException is HttpRequestException, "InnerException phải là lỗi gốc");
        Expect.True(others.IsCancellationRequested, "Ô khác chưa bị hủy");
        Expect.Equal(0, log.Entries.Count, "số dòng log lỗi, ô bị hủy theo không phải là lỗi");
    });

Lab.Check("Ô bắt buộc hết giờ cũng dừng cả trang",
    "Hết giờ là một dạng lỗi. InnerException là TimeoutException.",
    async () =>
    {
        var ex = await Expect.ThrowsAsync<PageUnavailableException>(() => Load(new Log(), TimeSpan.FromMilliseconds(200), 4, Ok("Doanh thu"), Hangs("Đơn hàng", true)), "khi ô bắt buộc hết giờ");
        Expect.True(ex.InnerException is TimeoutException, $"InnerException cần là TimeoutException, đang là {ex.InnerException?.GetType().Name}");
    });

Lab.Check("Người dùng hủy thì không phải lỗi",
    "Phân biệt ba lý do một token bị hủy: người gọi hủy, ô khác hỏng, hoặc hết giờ. Chỉ lý do cuối là lỗi của ô này.",
    async () =>
    {
        var log = new Log(); using var cts = new CancellationTokenSource();
        var task = new PageLoader(minute, 4, log).LoadAsync([Hangs("Đơn hàng", true), Hangs("Đánh giá")], cts.Token);
        await Task.Delay(50);
        cts.Cancel();
        await Expect.ThrowsAsync<OperationCanceledException>(() => task.WaitAsync(TimeSpan.FromSeconds(5)), "sau khi hủy");
        Expect.Equal(0, log.Entries.Count, "số dòng log lỗi");
    });

Lab.Done();

sealed class Log : ILog
{
    readonly List<(string Message, Exception Ex)> _entries = new();
    public IReadOnlyList<(string Message, Exception Ex)> Entries { get { lock (_entries) return _entries.ToList(); } }
    public void Error(string message, Exception ex) { lock (_entries) _entries.Add((message, ex)); }
}
`,
        solution: cs`public class PageLoader(TimeSpan timeout, int maxParallel, ILog log)
{
    public async Task<PageData> LoadAsync(IReadOnlyList<Widget> widgets, CancellationToken ct)
    {
        // stop bị hủy khi người gọi hủy, hoặc khi một ô bắt buộc hỏng
        using var stop = CancellationTokenSource.CreateLinkedTokenSource(ct);
        using var slots = new SemaphoreSlim(maxParallel);

        // Chỉ ném trong hai trường hợp: ô bắt buộc hỏng, hoặc người gọi hủy.
        // Có task lỗi thì WhenAll ném lỗi đó, các task bị hủy theo không che mất nó.
        var loaded = await Task.WhenAll(widgets.Select(w => LoadOneAsync(w, slots, stop)));

        var values = new Dictionary<string, string>();
        var missing = new List<string>();
        for (var i = 0; i < widgets.Count; i++)
        {
            if (loaded[i] is { } value) values[widgets[i].Name] = value;
            else missing.Add(widgets[i].Name);
        }
        return new PageData(values, missing);
    }

    // Trả về null khi ô phụ không có dữ liệu
    private async Task<string?> LoadOneAsync(Widget widget, SemaphoreSlim slots, CancellationTokenSource stop)
    {
        await slots.WaitAsync(stop.Token);
        try
        {
            using var limit = CancellationTokenSource.CreateLinkedTokenSource(stop.Token);
            limit.CancelAfter(timeout);   // bắt đầu tính giờ sau khi đã có lượt
            try
            {
                return await widget.Load(limit.Token).WaitAsync(limit.Token);
            }
            catch (OperationCanceledException) when (stop.IsCancellationRequested)
            {
                throw;   // người gọi hủy hoặc ô khác hỏng, không phải lỗi của ô này
            }
            catch (Exception ex)
            {
                var error = ex is OperationCanceledException && limit.IsCancellationRequested
                    ? new TimeoutException($"{widget.Name} không trả lời trong {timeout.TotalSeconds:0.#} giây", ex)
                    : ex;
                if (widget.Required)
                {
                    stop.Cancel();
                    throw new PageUnavailableException(widget.Name, error);
                }
                log.Error($"Bỏ qua ô {widget.Name}", error);
                return null;
            }
        }
        finally
        {
            slots.Release();
        }
    }
}
`,
        hints: [
          "Bạn cần hai tầng token: một token chung cho cả trang (hủy khi người gọi hủy hoặc ô bắt buộc hỏng), và một token riêng cho từng ô (liên kết với token chung, cộng thêm hết giờ).",
        ],
        debrief: "Phần khó nhất là trả lời câu hỏi “vì sao token này bị hủy”. Lời giải hỏi lần lượt từ ngoài vào trong: cả trang bị hủy chưa, nếu chưa thì mới là hết giờ. Có một giới hạn nên biết: khi ô phớt lờ token, trang ngừng chờ nhưng việc đó vẫn chạy ngầm và không còn được tính vào `maxParallel`. Cách chữa thật là sửa chính nguồn đó để nó nhận token.",
      },
      {
        type: "steps",
        title: "Review job đồng bộ giá do AI viết",
        minutes: 25,
        brief: [
          "Job chạy nền trong ASP.NET Core, 5 phút một lần, lấy giá của mọi mã hàng từ API đối tác rồi lưu lại. Trên máy lập trình viên với 5 mã hàng thì chạy đúng. Production có 2.000 mã.",
          "Tìm các lỗi sẽ gây sập, mất dữ liệu hoặc mất dấu vết.",
        ],
        code: {
          lang: "csharp",
          text: cs`public class PriceSyncJob(IPriceApi api, IPriceRepository repo, ILogger<PriceSyncJob> log)
{
    public async void Start(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            await RunOnceAsync(ct);
            await Task.Delay(TimeSpan.FromMinutes(5), ct);
        }
    }

    public async Task<int> RunOnceAsync(CancellationToken ct)
    {
        var skus = await repo.GetSkusAsync(ct);
        var prices = new List<Price>();

        var tasks = skus.Select(async sku =>
        {
            var price = await api.GetPriceAsync(sku, ct);
            prices.Add(price);
        });

        try
        {
            await Task.WhenAll(tasks);
        }
        catch (Exception ex)
        {
            log.LogError(ex, "Đồng bộ giá lỗi");
        }

        repo.SaveAsync(prices, ct);
        return prices.Count;
    }
}`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng có lỗi. Có năm lỗi.",
            lines: [
              { at: "async void Start", label: "async void", why: "Exception thoát ra khỏi `async void` không ai bắt được và làm **sập cả process**. Chỉ cần `GetSkusAsync` lỗi một lần là API chết. Dùng `BackgroundService` với `ExecuteAsync` trả `Task`." },
              { at: "skus.Select(async sku", label: "Không giới hạn số lời gọi song song", why: "2.000 mã hàng là 2.000 lời gọi tới đối tác cùng lúc. Đối tác trả 429 hoặc chặn luôn. Dùng `Parallel.ForEachAsync` hoặc `SemaphoreSlim`." },
              { at: "prices.Add(price)", label: "Nhiều thread cùng ghi vào List", why: "Phần sau `await` chạy trên nhiều thread cùng lúc, còn `List<T>.Add` không an toàn khi chạy song song. Mất phần tử mà không có exception. Hãy cho lambda trả về giá rồi lấy mảng từ `WhenAll`." },
              { at: ["catch (Exception ex)", "log.LogError"], label: "Chỉ ghi một lỗi, không có mã hàng", why: "300 mã lỗi thì log vẫn có một dòng, không biết của mã nào." },
              { at: "repo.SaveAsync(prices, ct);", label: "Quên await khi lưu", why: "Lưu lỗi thì không ai biết. Method trả về trước khi dữ liệu nằm trong database, và DbContext có thể bị dispose giữa chừng." },
            ],
            decoys: [
              { at: "Task.Delay(TimeSpan.FromMinutes(5), ct)", why: "Nghỉ bằng `Task.Delay` có token là đúng, không giữ thread nào." },
              { at: "await repo.GetSkusAsync(ct)", why: "Dòng này đúng: có `await` và có token. Chuyện lỗi của nó làm sập process là do `async void` ở trên." },
              { at: "await Task.WhenAll(tasks);", why: "`WhenAll` ở đây không sai. Vấn đề là số task đã tạo ra quá nhiều và cách ghi lỗi ở khối catch." },
              { at: "while (!ct.IsCancellationRequested)", why: "Vòng lặp dừng theo token là cách viết đúng." },
            ],
            maxWrong: 1,
          },
          {
            kind: "one",
            q: "Chỉ được sửa một lỗi trước khi phát hành tối nay. Chọn lỗi nào?",
            options: [
              { t: "`async void`, vì một lỗi mạng thoáng qua làm sập cả API", ok: true, why: "Đây là lỗi duy nhất đánh sập mọi chức năng khác đang chạy chung process, và chỉ cần một lần mất kết nối database là xảy ra." },
              { t: "`prices.Add`, vì mất dữ liệu mà không có lỗi nào", why: "Nặng và phải sửa ngay sau đó. Nhưng lần chạy sau 5 phút lấy lại giá, còn process sập thì cả hệ thống dừng." },
              { t: "Giới hạn số lời gọi, vì đối tác có thể chặn mình", why: "Rất đáng lo, nhưng hậu quả giới hạn ở chức năng giá. API của bạn vẫn sống." },
              { t: "Quên `await` khi lưu, vì dữ liệu có thể không được ghi", why: "Lỗi thật, nhưng phạm vi vẫn là một lần đồng bộ, và chạy lại được." },
            ],
          },
          {
            kind: "number",
            q: "Bạn giới hạn 20 lời gọi cùng lúc. Mỗi lời gọi mất 300 ms. Đồng bộ 2.000 mã mất khoảng bao nhiêu giây?",
            unit: "giây",
            answer: 30,
            tolerance: 1,
            why: "2.000 mã chia cho 20 làn là 100 lượt, mỗi lượt 0,3 giây: 100 × 0,3 = 30 giây. Còn rất xa mốc 5 phút, nên không cần tăng giới hạn. Đi từng cái một thì mất 600 giây, quá 5 phút.",
            traps: [
              { value: 600, tolerance: 5, why: "Đó là thời gian chạy tuần tự: 2.000 × 0,3. Bạn quên chia cho 20 làn chạy song song." },
              { value: 0.3, tolerance: 0.05, why: "Con số này chỉ đúng khi 2.000 lời gọi chạy cùng lúc và đối tác chịu được hết." },
              { value: 6, tolerance: 0.5, why: "6 là 20 × 0,3. Phải tính số lượt trước: 2.000 / 20 = 100 lượt." },
            ],
          },
        ],
        debrief: "Năm lỗi này có chung một kiểu: với 5 mã hàng trên máy cá nhân thì không lỗi nào lộ ra. Khi review code async, hãy tự hỏi ba câu: có 2.000 phần tử thì sao, một nửa bị lỗi thì sao, và exception này đi về đâu.",
      },
    ],
  },
};
