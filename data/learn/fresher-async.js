// Fresher · Async / Threading
const cs = String.raw;

export default {
  level: "fresher",
  topic: "async",
  goal: "Viết code async mà lỗi không biến mất, nhiều lời gọi chạy cùng lúc nhưng có giới hạn, và công việc dừng lại khi không còn ai cần kết quả.",
  before: [
    "Dùng được try/catch/finally và biết exception đi lên theo đường nào: bài rethrow trong module C# & CLR.",
    "Viết được lambda và hiểu `Select(...).ToList()` chạy lúc nào: module LINQ & Collections.",
    "Biết gọi một API HTTP từ C#, hoặc ít nhất hiểu rằng gọi mạng là phải chờ.",
  ],
  primer: {
    title: "Nền cần có: Task và await là gì",
    sections: [
      {
        h: "Vì sao phải có async",
        p: [
          "Server có một nhóm thread dùng chung, gọi là thread pool. Mỗi request cần một thread để chạy code. Khi code gọi database hoặc API khác, phần lớn thời gian là **ngồi chờ** câu trả lời.",
          "Viết kiểu đồng bộ thì thread đứng chờ cùng bạn, không làm việc gì khác. 200 request cùng chờ là 200 thread đứng yên. Viết kiểu async thì trong lúc chờ, thread được trả về để phục vụ request khác.",
        ],
      },
      {
        h: "Task là phiếu hẹn",
        p: ["Gọi một method async, bạn nhận ngay một `Task<T>`. Đó chưa phải kết quả, mà là phiếu hẹn lấy kết quả. Phiếu này rồi sẽ rơi vào một trong ba trạng thái."],
        table: {
          head: ["Task kết thúc kiểu gì", "Khi bạn `await` nó"],
          rows: [
            ["Thành công", "Bạn nhận giá trị kiểu `T`"],
            ["Có lỗi", "Exception được ném lại ngay tại dòng `await`"],
            ["Bị hủy", "Ném `OperationCanceledException`"],
          ],
        },
        after: ["`Task` không có `<T>` là phiếu hẹn của việc không trả về giá trị. Nó vẫn báo được lúc nào xong và có lỗi hay không."],
      },
      {
        h: "await làm gì",
        p: ["`await` tạm dừng **method đang chạy** cho tới khi Task xong, và trả thread về trong lúc đó. Method async chạy bình thường cho tới `await` đầu tiên chưa xong, rồi người gọi được chạy tiếp. Đoạn dưới in ra đúng thứ tự 1, 2, 3, 4, 5."],
        code: cs`async Task<string> BrewAsync()
{
    Console.WriteLine("2. đun nước");
    await Task.Delay(100);               // chờ mà không giữ thread
    Console.WriteLine("4. pha xong");
    return "trà";
}

Console.WriteLine("1. gọi món");
Task<string> cup = BrewAsync();          // đã bắt đầu, chưa xong
Console.WriteLine("3. ngồi đọc báo");
string tea = await cup;                  // chờ lấy kết quả
Console.WriteLine("5. uống " + tea);`,
      },
      {
        h: "Ba điều hay bị hiểu nhầm",
        list: [
          "Chữ `async` không làm code chạy trên thread khác. Nó chỉ cho phép bạn viết `await` bên trong method.",
          "Gọi method async là việc đã bắt đầu, kể cả khi bạn chưa `await`. `await` là chờ, không phải ra lệnh chạy.",
          "Sau `await`, phần còn lại có thể chạy trên một thread khác. Ở ASP.NET Core và console, đừng giả định vẫn là thread cũ.",
        ],
      },
    ],
    more: { t: "Hướng dẫn async từng bước của Microsoft, ví dụ nấu bữa sáng", u: "https://learn.microsoft.com/dotnet/csharp/asynchronous-programming/" },
  },

  lessons: {
    "f-async-void": {
      can: "Nhận ra mọi chỗ đang là `async void`, kể cả khi nó trốn trong lambda, và sửa để lỗi luôn quay về đúng người gọi.",
      master: ["M1"],
      minutes: 35,
      sections: [
        {
          h: "Lỗi cần một nơi để quay về",
          p: [
            "Method `async Task` cất exception vào Task nó trả về. Người gọi `await` Task đó thì exception được ném lại đúng chỗ, và try/catch bắt được.",
            "`async void` không trả về Task nào. Khi có lỗi, không còn chỗ để cất, nên runtime ném nó lên `SynchronizationContext` hiện có. Console và ASP.NET Core không có context này, nên lỗi bị ném thẳng trên thread pool, không ai bắt, và **cả process tắt**.",
          ],
        },
        {
          h: "Vì sao try/catch bên ngoài vô dụng",
          p: ["`SaveAsync()` chạy tới `await` đầu tiên thì trả quyền về cho người gọi. Khối `try` thấy lời gọi đã xong, không có gì sai, và đi tiếp. Vài mili giây sau repository mới báo lỗi, lúc đó khối `try` đã kết thúc từ lâu."],
          code: cs`try { SaveAsync(); }          // trả về ngay ở await đầu tiên
catch (Exception ex) { … }    // không bao giờ chạy
// … 50 ms sau: exception nổ trên thread pool → process tắt`,
        },
        {
          h: "async void trốn trong lambda",
          p: ["Bạn sẽ ít khi tự tay viết `async void`. Nó thường xuất hiện khi đưa lambda async vào một tham số kiểu `Action`, vì `Action` trả về void."],
          table: {
            head: ["Bạn viết", "Compiler hiểu là"],
            rows: [
              ["`list.ForEach(async x => await SendAsync(x))`", "`async void`. `ForEach` trả về khi chưa gửi xong cái nào"],
              ["`timer = new Timer(async _ => await RunAsync())`", "`async void`. Lỗi trong đó làm tắt process"],
              ["`Task.Run(async () => await RunAsync())`", "`async Task`, vì `Task.Run` có bản nhận `Func<Task>`"],
              ["`items.Select(async x => await SendAsync(x))`", "`async Task`. Bạn nhận được các Task, nhớ `await Task.WhenAll(...)`"],
            ],
          },
        },
        {
          h: "Chỗ duy nhất được dùng",
          p: ["Event handler của WinForms, WPF, MAUI có chữ ký cố định trả về void, nên `async void` là bắt buộc. Khi đó bạn là người cuối cùng thấy được exception: đặt try/catch bọc **toàn bộ** thân method, và báo lỗi ra màn hình."],
        },
        {
          h: "async Task mà quên await cũng mất lỗi",
          p: ["`_ = SaveAsync();` với `async Task` thì process không tắt, nhưng exception nằm lại trong Task mà không ai đọc. Compiler nhắc bằng cảnh báo CS4014 khi bạn quên `await` trong một method async. Đừng tắt cảnh báo này."],
        },
      ],
      fix: {
        title: "Trả về Task và chờ nó",
        code: cs`// Trước
public async void SaveAsync() { await _repo.SaveAsync(); }
try { SaveAsync(); } catch (Exception ex) { _log.Error(ex); }

// Sau: lỗi đi theo Task về tới người gọi
public async Task SaveAsync() { await _repo.SaveAsync(); }
try { await SaveAsync(); } catch (Exception ex) { _log.Error(ex); }

// Event handler: buộc phải void thì tự bắt hết bên trong
private async void SaveButton_Click(object? sender, EventArgs e)
{
    try { await SaveAsync(); }
    catch (Exception ex) { _log.Error(ex); statusLabel.Text = "Lưu thất bại"; }
}`,
        why: ["Người gọi `SaveAsync` cũng phải thành `async Task`, và cứ thế lên tới controller hoặc `Main`. Đó là chuyện bình thường, không phải dấu hiệu làm sai."],
      },
      mistakes: [
        { wrong: "Đổi `async void` thành `async Task` nhưng không thêm `await` ở nơi gọi.", right: "Process hết sập, còn lỗi thì im lặng biến mất. Phải sửa cả hai đầu." },
        { wrong: "`list.ForEach(async x => …)` để “gửi song song cho nhanh”.", right: "Dùng `foreach` có `await`, hoặc `await Task.WhenAll(list.Select(SendAsync))` nếu muốn chạy cùng lúc." },
        { wrong: "Đăng ký `AppDomain.UnhandledException` để giữ cho process sống.", right: "Sự kiện đó chỉ cho bạn ghi log lần cuối, không ngăn được process tắt. Sửa ở chỗ `async void`." },
      ],
      followUp: "Trước hết hỏi lại xem có thật sự được phép mất việc đó không. Việc quan trọng như gửi hóa đơn thì đưa vào hàng đợi (Channel với `BackgroundService`, hoặc message queue) để có nơi thử lại và theo dõi. Nếu chỉ là việc phụ, bọc nó trong một method `async Task` tự try/catch và ghi log, rồi gọi `_ = RunSafelyAsync(...)` để nói rõ là cố ý không chờ. Đừng dùng dịch vụ scoped của request bên trong, vì request kết thúc thì DbContext bị dispose: tự tạo scope mới. Và nhận `IHostApplicationLifetime.ApplicationStopping` để dừng gọn khi app tắt.",
      practice: [
        {
          type: "csharp",
          title: "Email nhắc lịch hẹn: báo đã gửi 0, rồi app tắt",
          minutes: 20,
          brief: [
            "Phần mềm phòng khám gửi email nhắc lịch mỗi chiều. Nhân viên bấm nút thì luôn thấy “Đã gửi 0”, và hôm nào có địa chỉ hỏng thì cả phần mềm tắt.",
            "- `SendAllAsync` chỉ trả kết quả khi đã xử lý hết danh sách. Địa chỉ nào gửi lỗi thì vào `Failed` theo thứ tự danh sách, các địa chỉ còn lại vẫn được gửi.",
            "- `OnClick` phải giữ `async void` vì chữ ký của sự kiện không đổi được. Không exception nào được thoát ra khỏi nó.",
            "- Gửi xong, `Status` là `Đã gửi 2, lỗi 1` (thay bằng số thật). Không tải được danh sách thì `Status` bắt đầu bằng `Không gửi được`.",
            "Bộ chấm chạy code của bạn trong một môi trường bẫy được lỗi của `async void`, nên app không bị tắt khi bạn làm sai.",
          ],
          given: cs`public interface IMailer
{
    Task SendAsync(string email);
}

public record SendResult(int Sent, IReadOnlyList<string> Failed);
`,
          starter: cs`public class ReminderService(IMailer mailer)
{
    public Task<SendResult> SendAllAsync(IReadOnlyList<string> emails)
    {
        var sent = 0;
        var failed = new List<string>();
        emails.ToList().ForEach(async email =>
        {
            await mailer.SendAsync(email);
            sent++;
        });
        return Task.FromResult(new SendResult(sent, failed));
    }
}

public class ReminderScreen(ReminderService service, Func<Task<IReadOnlyList<string>>> loadEmails)
{
    public string Status { get; private set; } = "";

    // Gắn vào sự kiện Click của nút, chữ ký này không đổi được
    public async void OnClick(object? sender, EventArgs e)
    {
        Status = "Đang gửi…";
        var emails = await loadEmails();
        var result = await service.SendAllAsync(emails);
        Status = $"Đã gửi {result.Sent}, lỗi {result.Failed.Count}";
    }
}
`,
          tests: cs`Lab.Check("Gửi xong hết mới trả kết quả",
    "List.ForEach nhận Action, nên lambda async bên trong là async void: ForEach kết thúc khi chưa email nào gửi xong, và biến đếm vẫn là 0. Dùng foreach có await.",
    async () =>
    {
        var mailer = new FakeMailer();
        SendResult? result = null;
        await Trap.RunAsync(async () => result = await new ReminderService(mailer).SendAllAsync(["an@x.vn", "binh@x.vn", "chi@x.vn"]));
        Expect.Equal(3, result!.Sent, "số email báo đã gửi");
        Expect.Equal(3, mailer.Delivered.Count, "số email đã gửi thật");
    });

Lab.Check("Một địa chỉ hỏng không làm hỏng cả loạt",
    "Đặt try/catch quanh từng lần gửi, bên trong vòng lặp. Đặt ngoài vòng lặp thì lỗi đầu tiên sẽ dừng tất cả.",
    async () =>
    {
        var mailer = new FakeMailer();
        SendResult? result = null;
        await Trap.RunAsync(async () => result = await new ReminderService(mailer).SendAllAsync(["an@x.vn", "hong-1", "binh@x.vn", "", "chi@x.vn"]));
        Expect.Sequence(["hong-1", ""], result!.Failed, "địa chỉ lỗi, theo thứ tự danh sách");
        Expect.Equal(3, result.Sent, "số email đã gửi");
        Expect.Equal(3, mailer.Delivered.Count, "số email đã gửi thật");
    });

Lab.Check("Không còn async void nào khi gửi",
    "Bộ chấm đếm số method async void được khởi động trong lúc SendAllAsync chạy. Lambda async đưa vào tham số kiểu Action cũng bị tính.",
    async () =>
    {
        var trap = await Trap.RunAsync(() => new ReminderService(new FakeMailer()).SendAllAsync(["an@x.vn", "binh@x.vn"]));
        Expect.Equal(0, trap.VoidsStarted, "số lần async void được khởi động");
    });

Lab.Check("Bấm nút thì thấy đúng số đã gửi",
    "Màn hình chỉ đúng khi SendAllAsync trả kết quả thật.",
    async () =>
    {
        var screen = new ReminderScreen(new ReminderService(new FakeMailer()), () => Load("an@x.vn", "hong", "chi@x.vn"));
        await Trap.RunAsync(() => { screen.OnClick(null, EventArgs.Empty); return Task.CompletedTask; });
        Expect.Equal("Đã gửi 2, lỗi 1", screen.Status, "Status");
    });

Lab.Check("Không tải được danh sách thì báo lên màn hình",
    "OnClick là async void nên lỗi thoát ra khỏi nó sẽ làm tắt phần mềm. Bọc toàn bộ thân method bằng try/catch.",
    async () =>
    {
        async Task<IReadOnlyList<string>> Broken() { await Task.Delay(10); throw new IOException("Mất kết nối"); }
        var screen = new ReminderScreen(new ReminderService(new FakeMailer()), Broken);
        var trap = await Trap.RunAsync(() => { screen.OnClick(null, EventArgs.Empty); return Task.CompletedTask; });
        Expect.True(trap.Errors.IsEmpty, "Có exception thoát ra khỏi async void: " + string.Join("; ", trap.Errors.Select(x => x.Message)));
        Expect.True(screen.Status.StartsWith("Không gửi được"), "Status phải bắt đầu bằng 'Không gửi được', đang là '" + screen.Status + "'");
    });

Lab.Done();

static async Task<IReadOnlyList<string>> Load(params string[] emails) { await Task.Delay(10); return emails; }

// Địa chỉ không có @ thì gửi lỗi. Địa chỉ rỗng lỗi ngay khi gọi, trước cả khi có Task.
sealed class FakeMailer : IMailer
{
    public System.Collections.Concurrent.ConcurrentQueue<string> Delivered { get; } = new();
    public Task SendAsync(string email) => email.Length == 0 ? throw new ArgumentException("Thiếu địa chỉ") : DeliverAsync(email);
    async Task DeliverAsync(string email)
    {
        await Task.Delay(15);
        if (!email.Contains('@')) throw new FormatException("Địa chỉ hỏng: " + email);
        Delivered.Enqueue(email);
    }
}

// Đóng vai SynchronizationContext của app giao diện: async void báo cho nó khi bắt đầu, khi xong và khi có lỗi
sealed class Trap : SynchronizationContext
{
    int _started, _finished, _posted, _ran;
    public int VoidsStarted => Volatile.Read(ref _started);
    public System.Collections.Concurrent.ConcurrentQueue<Exception> Errors { get; } = new();

    public override void OperationStarted() => Interlocked.Increment(ref _started);
    public override void OperationCompleted() => Interlocked.Increment(ref _finished);
    public override SynchronizationContext CreateCopy() => this;
    public override void Post(SendOrPostCallback callback, object? state)
    {
        Interlocked.Increment(ref _posted);
        ThreadPool.QueueUserWorkItem(_ =>
        {
            SetSynchronizationContext(this);
            try { callback(state); }
            catch (Exception ex) { Errors.Enqueue(ex); }
            finally { SetSynchronizationContext(null); Interlocked.Increment(ref _ran); }
        });
    }

    public static async Task<Trap> RunAsync(Func<Task> body)
    {
        var trap = new Trap();
        SetSynchronizationContext(trap);
        Task task;
        try { task = body(); } finally { SetSynchronizationContext(null); }
        await task;
        // Chờ mọi async void còn dở chạy nốt rồi mới kết luận
        for (var i = 0; i < 400 && (Volatile.Read(ref trap._started) != Volatile.Read(ref trap._finished) || Volatile.Read(ref trap._posted) != Volatile.Read(ref trap._ran)); i++) await Task.Delay(10);
        return trap;
    }
}
`,
          solution: cs`public class ReminderService(IMailer mailer)
{
    public async Task<SendResult> SendAllAsync(IReadOnlyList<string> emails)
    {
        var sent = 0;
        var failed = new List<string>();
        foreach (var email in emails)
        {
            try
            {
                await mailer.SendAsync(email);
                sent++;
            }
            catch (Exception)
            {
                failed.Add(email);   // ghi nhận rồi gửi tiếp địa chỉ sau
            }
        }
        return new SendResult(sent, failed);
    }
}

public class ReminderScreen(ReminderService service, Func<Task<IReadOnlyList<string>>> loadEmails)
{
    public string Status { get; private set; } = "";

    // Người cuối cùng thấy được exception, nên bắt hết ở đây
    public async void OnClick(object? sender, EventArgs e)
    {
        try
        {
            Status = "Đang gửi…";
            var emails = await loadEmails();
            var result = await service.SendAllAsync(emails);
            Status = $"Đã gửi {result.Sent}, lỗi {result.Failed.Count}";
        }
        catch (Exception ex)
        {
            Status = "Không gửi được: " + ex.Message;
        }
    }
}
`,
          hints: [
            "`List<T>.ForEach` nhận tham số kiểu gì? Tra chữ ký của nó, rồi tự hỏi lambda `async` của bạn trả về cái gì cho nó.",
            "Đổi `SendAllAsync` thành `async Task<SendResult>` và dùng `foreach` thường. Bên trong vòng lặp: `try { await …; sent++; } catch { failed.Add(email); }`.",
            "Trong `OnClick`, cả lời gọi `loadEmails()` cũng phải nằm trong `try`.",
          ],
          debrief: "`SendAllAsync` gửi lần lượt nên chậm với danh sách dài. Bài tiếp theo dạy cách chạy cùng lúc mà vẫn có giới hạn. Ở đây `catch (Exception)` là hợp lý vì mỗi email là một việc độc lập và lỗi được trả về trong `Failed`, không bị nuốt. Trong dự án thật, nên ghi log cả exception để biết vì sao gửi hỏng.",
        },
      ],
      recall: [
        {
          q: "Trong một console app, đoạn này chạy và `RunAsync` ném lỗi sau 1 giây. Kết quả là gì?",
          code: cs`var timer = new Timer(async _ => await RunAsync(), null, 0, 60_000);
Console.ReadLine();`,
          options: [
            { t: "Process tắt vì exception không ai bắt", ok: true, why: "`TimerCallback` trả về void nên lambda là `async void`. Lỗi được ném trên thread pool và kết thúc process." },
            { t: "Timer bỏ qua lỗi, phút sau chạy lại", why: "Đây là điều nhiều người mong đợi. `System.Timers.Timer` nuốt lỗi của handler đồng bộ, nhưng ở đây là `async void` trên `System.Threading.Timer`." },
            { t: "Lỗi hiện ra ở dòng `Console.ReadLine()`", why: "Không có gì nối callback với luồng chính. Exception không tự nhảy sang thread khác." },
            { t: "Lỗi nằm trong Task, không ai thấy", why: "Đúng nếu lambda trả về Task. `TimerCallback` không nhận Task nào." },
          ],
        },
        {
          q: "Bạn thấy dòng `_ = _audit.WriteAsync(entry);` trong code review. `WriteAsync` là `async Task`. Rủi ro là gì?",
          options: [
            { t: "Ghi hỏng mà không ai biết, không log, không exception", ok: true, why: "Lỗi nằm trong Task bị bỏ đi. Nếu cố ý không chờ thì bên trong phải tự bắt và ghi log." },
            { t: "Process tắt khi ghi hỏng", why: "Đó là hành vi của `async void`. Task bị bỏ rơi thì không làm tắt process." },
            { t: "Không biên dịch được vì thiếu `await`", why: "Gán vào `_` là cách nói với compiler rằng bạn cố ý bỏ qua kết quả, nên còn không có cả cảnh báo." },
            { t: "Dòng này chặn thread cho tới khi ghi xong", why: "Không có `.Wait()` hay `.Result` nên không chặn. Lời gọi trả về ở `await` đầu tiên bên trong." },
          ],
        },
      ],
    },

    "f-sequential-await": {
      can: "Chạy nhiều lời gọi độc lập cùng lúc, đặt được giới hạn khi số lượng lớn, và giữ kết quả đúng thứ tự.",
      master: ["M1", "M2"],
      minutes: 45,
      sections: [
        {
          h: "await là chờ, không phải chạy song song",
          p: [
            "Ba dòng `await` liên tiếp chạy lần lượt: lời gọi thứ hai chỉ bắt đầu khi lời gọi thứ nhất đã trả về. 1 + 1 + 1 = 3 giây. Async ở đây chỉ giúp không giữ thread trong 3 giây đó.",
            "Muốn chạy cùng lúc thì **bắt đầu** cả ba trước, rồi mới chờ. Gọi method async là việc đã bắt đầu. Ba phiếu hẹn cùng chạy thì tổng thời gian bằng lời gọi chậm nhất, khoảng 1 giây.",
          ],
          code: cs`Tuần tự   |--đơn hàng--||--tồn kho--||--khuyến mãi--|   3 giây

Cùng lúc  |--đơn hàng--|
          |--tồn kho--|
          |--khuyến mãi--|                               1 giây`,
          lang: "text",
        },
        {
          h: "Lấy kết quả ra thế nào",
          p: [
            "`Task.WhenAll(a, b, c)` cho bạn một Task xong khi cả ba xong. Sau đó `await` từng Task để lấy giá trị; Task đã xong nên `await` trả về ngay. `.Result` lúc này cũng không chặn, nhưng `await` an toàn hơn vì ai đó xóa mất dòng `WhenAll` thì code vẫn đúng.",
            "Các Task cùng kiểu thì gọn hơn: `string[] pages = await Task.WhenAll(urls.Select(LoadAsync));`. Mảng kết quả theo đúng thứ tự của `urls`, không theo thứ tự xong trước.",
          ],
        },
        {
          h: "Khi một lời gọi lỗi",
          p: ["`WhenAll` chờ **tất cả** kết thúc rồi mới báo lỗi, và `await` chỉ ném một exception dù có nhiều Task cùng hỏng. Đừng dựa vào việc đó là lỗi nào. Muốn giữ kết quả của những lời gọi thành công thì bắt lỗi trong từng lời gọi; project cuối module sẽ làm đúng việc này."],
        },
        {
          h: "500 lời gọi thì phải có giới hạn",
          p: [
            "Bắn 500 request cùng lúc thì bên nhận trả 429, hoặc quá tải thật và kéo theo cả hệ thống của họ. Bên bạn cũng tốn 500 kết nối và giữ 500 phản hồi trong RAM.",
            "`SemaphoreSlim(8)` giống 8 cái thẻ. Muốn gọi thì lấy thẻ bằng `WaitAsync()`, xong thì trả thẻ bằng `Release()`. Hết thẻ thì chờ, và chờ kiểu async nên không giữ thread.",
          ],
          table: {
            head: ["Công cụ", "Hợp khi", "Lưu ý"],
            rows: [
              ["`SemaphoreSlim` + `Task.WhenAll`", "Cần kết quả theo thứ tự", "Release trong `finally`"],
              ["`Parallel.ForEachAsync`", "Chỉ cần làm, tự ghi kết quả đi đâu đó", "Đặt `MaxDegreeOfParallelism`. Không đặt thì bằng số nhân CPU, và một lỗi làm dừng phần còn lại"],
              ["`Chunk(8)` rồi `WhenAll` từng lô", "Việc đều nhau, code ngắn", "Một lời gọi chậm bắt cả lô phải đợi"],
            ],
          },
        },
        {
          h: "Hai thứ không cần và không được",
          list: [
            "Không cần `Task.Run` để gọi API hay database. Nó chỉ mượn thêm một thread cho việc vốn không cần thread.",
            "Không chạy hai truy vấn cùng lúc trên một `DbContext`. EF Core ném `InvalidOperationException`. Mỗi truy vấn đồng thời cần một context riêng.",
          ],
        },
      ],
      fix: {
        title: "Bắt đầu cả ba, rồi chờ",
        code: cs`// Trước: 3 giây
var orders = await _orderApi.GetAsync(id);
var stock  = await _stockApi.GetAsync(id);
var promos = await _promoApi.GetAsync(id);

// Sau: khoảng 1 giây
var ordersTask = _orderApi.GetAsync(id);
var stockTask  = _stockApi.GetAsync(id);
var promosTask = _promoApi.GetAsync(id);
await Task.WhenAll(ordersTask, stockTask, promosTask);
return new Dashboard(await ordersTask, await stockTask, await promosTask);

// Nhiều lời gọi: có giới hạn
using var gate = new SemaphoreSlim(8);
async Task<Item> LoadOne(int id)
{
    await gate.WaitAsync();
    try { return await _api.GetAsync(id); }
    finally { gate.Release(); }
}
Item[] items = await Task.WhenAll(ids.Select(LoadOne));`,
        why: ["`WaitAsync` đứng **trước** `try`. Nếu nó ném lỗi thì bạn chưa lấy được thẻ, và không được trả thẻ mình không có."],
      },
      mistakes: [
        { wrong: "`foreach (var id in ids) results.Add(await LoadAsync(id));` rồi thắc mắc vì sao dùng async vẫn chậm.", right: "Đây vẫn là tuần tự. Tạo các Task bằng `Select`, rồi `await Task.WhenAll`." },
        { wrong: "Nhiều Task cùng gọi `results.Add(...)` vào một `List<T>`.", right: "`List<T>` không chịu được nhiều thread ghi cùng lúc, sẽ mất phần tử. Cho mỗi Task trả về giá trị, để `WhenAll` gom lại." },
        { wrong: "Tạo `new SemaphoreSlim(8)` bên trong method xử lý từng phần tử.", right: "Mỗi phần tử có một bộ thẻ riêng thì không giới hạn được gì. Tạo một lần, dùng chung cho cả loạt." },
      ],
      followUp: "Bắn 500 lời gọi cùng lúc thì API đích dễ trả 429 hoặc quá tải, còn phía bạn mở hàng trăm kết nối và giữ mọi phản hồi trong RAM. Những request xếp sau có thể hết giờ trước khi được phục vụ. Giới hạn bằng `SemaphoreSlim(n)` kết hợp `Task.WhenAll`, hoặc `Parallel.ForEachAsync` với `MaxDegreeOfParallelism = n`. Bắt đầu với n khoảng 5 tới 20, xem tài liệu giới hạn của API đích, rồi đo. Nếu API có endpoint nhận nhiều id một lần thì một request lấy 100 món luôn tốt hơn 100 request.",
      practice: [
        {
          type: "csharp",
          title: "Màn hình tài xế chờ từng thứ một",
          minutes: 25,
          brief: [
            "App giao hàng mở màn hình tài xế mất 6 giây, vì ba thông tin không liên quan nhau được tải lần lượt. Màn hình tra 500 mã vận đơn còn tệ hơn: mất vài phút.",
            "- `OverviewAsync` tải lộ trình, số đơn chờ và thời tiết **cùng lúc**.",
            "- `TrackAllAsync` tra mọi mã, không lúc nào có quá `maxConcurrent` lời gọi đang chạy, nhưng phải tận dụng hết giới hạn đó.",
            "- Kết quả theo đúng thứ tự của `codes`. Một lời gọi lỗi thì exception gốc đi thẳng tới người gọi.",
            "App chấm bằng cách đếm số lời gọi đang chạy cùng lúc, không bấm giờ.",
          ],
          given: cs`public record Parcel(string Code, string Status);
public record Overview(string Route, int Pending, string Weather);

public interface ICarrierApi
{
    Task<string> RouteAsync(int driverId);
    Task<int> PendingAsync(int driverId);
    Task<string> WeatherAsync(int driverId);
    Task<Parcel> TrackAsync(string code);
}
`,
          starter: cs`public class DriverBoard(ICarrierApi api)
{
    public async Task<Overview> OverviewAsync(int driverId)
    {
        var route = await api.RouteAsync(driverId);
        var pending = await api.PendingAsync(driverId);
        var weather = await api.WeatherAsync(driverId);
        return new Overview(route, pending, weather);
    }

    public async Task<IReadOnlyList<Parcel>> TrackAllAsync(IReadOnlyList<string> codes, int maxConcurrent)
    {
        var parcels = new List<Parcel>();
        foreach (var code in codes)
            parcels.Add(await api.TrackAsync(code));
        return parcels;
    }
}
`,
          tests: cs`static string[] Codes(int n) => Enumerable.Range(1, n).Select(i => "VD" + i.ToString("000")).ToArray();

Lab.Check("Ba thông tin được tải cùng lúc",
    "Mỗi await đứng chờ xong mới tới dòng sau. Gọi cả ba method trước và giữ lại ba Task, sau đó mới await.",
    async () =>
    {
        var api = new FakeCarrier(party: 3);
        var o = await new DriverBoard(api).OverviewAsync(7);
        Expect.Equal(new Overview("Tuyến 7", 7, "Nắng"), o, "nội dung màn hình");
        Expect.Equal(3, api.Calls.Peak, "số lời gọi chạy cùng lúc");
    });

Lab.Check("500 mã, không lúc nào quá 8 lời gọi",
    "Task.WhenAll(codes.Select(api.TrackAsync)) bắn hết 500 cùng lúc. Dùng một SemaphoreSlim(maxConcurrent) chung cho cả loạt.",
    async () =>
    {
        var api = new FakeCarrier(party: 8);
        await new DriverBoard(api).TrackAllAsync(Codes(500), 8);
        Expect.Equal(500, api.Calls.Total, "tổng số lời gọi");
        Expect.AtMost(8, api.Calls.Peak, "số lời gọi chạy cùng lúc");
    }, 20000);

Lab.Check("Tận dụng hết giới hạn được phép",
    "Cho phép 8 mà chỉ chạy một lời gọi mỗi lúc thì vẫn là tuần tự. Kiểm tra xem có await nào nằm trong vòng lặp, chặn lời gọi sau bắt đầu.",
    async () =>
    {
        var api = new FakeCarrier(party: 8);
        await new DriverBoard(api).TrackAllAsync(Codes(24), 8);
        Expect.Equal(8, api.Calls.Peak, "số lời gọi chạy cùng lúc");
    });

Lab.Check("Kết quả đúng thứ tự, không mất mã nào",
    "Các lời gọi xong không theo thứ tự. Thêm vào List từ nhiều Task sẽ lẫn thứ tự và có thể mất phần tử. Cho mỗi Task trả về một Parcel, Task.WhenAll trả mảng đúng thứ tự đầu vào.",
    async () =>
    {
        var codes = Codes(60);
        var parcels = await new DriverBoard(new FakeCarrier(party: 1)).TrackAllAsync(codes, 6);
        Expect.Sequence(codes, parcels.Select(p => p.Code), "mã vận đơn");
    });

Lab.Check("Giới hạn là 1 thì chạy từng cái",
    "Giới hạn phải lấy từ tham số maxConcurrent, không viết cứng một con số.",
    async () =>
    {
        var api = new FakeCarrier(party: 1);
        await new DriverBoard(api).TrackAllAsync(Codes(10), 1);
        Expect.Equal(1, api.Calls.Peak, "số lời gọi chạy cùng lúc");
    });

Lab.Check("Danh sách rỗng trả về rỗng",
    "Task.WhenAll với không Task nào hoàn thành ngay, nên thường bạn không cần viết gì thêm.",
    async () => Expect.Equal(0, (await new DriverBoard(new FakeCarrier(party: 1)).TrackAllAsync([], 8)).Count, "số kết quả"));

Lab.Check("Lỗi gốc đi tới người gọi",
    "Dùng .Result hoặc .Wait() sẽ bọc lỗi trong AggregateException. Dùng await ở mọi chỗ thì người gọi nhận đúng HttpRequestException.",
    async () => await Expect.ThrowsAsync<HttpRequestException>(() => new DriverBoard(new FakeCarrier(party: 1)).TrackAllAsync(["VD001", "LOI", "VD003"], 2), "tra một mã bị lỗi"));

Lab.Done();

// Hãng vận chuyển giả lập. Các lời gọi đầu tiên đợi nhau cho đủ "party" lời gọi rồi mới trả lời,
// nên số chạy cùng lúc đo được không phụ thuộc máy nhanh hay chậm.
sealed class FakeCarrier(int party) : ICarrierApi
{
    readonly TaskCompletionSource _full = new(TaskCreationOptions.RunContinuationsAsynchronously);
    int _arrived;
    public Gauge Calls { get; } = new();

    async Task<T> Reply<T>(T value)
    {
        using (Calls.Enter())
        {
            var order = Interlocked.Increment(ref _arrived);
            if (order >= party) _full.TrySetResult();
            await Task.WhenAny(_full.Task, Task.Delay(300));
            if (order <= 60) await Task.Delay(5 + order * 7 % 20); else await Task.Yield();
            return value;
        }
    }

    public Task<string> RouteAsync(int id) => Reply("Tuyến " + id);
    public Task<int> PendingAsync(int id) => Reply(id);
    public Task<string> WeatherAsync(int id) => Reply("Nắng");
    public async Task<Parcel> TrackAsync(string code)
    {
        await Reply(0);
        return code == "LOI" ? throw new HttpRequestException("503") : new Parcel(code, "Đang giao");
    }
}
`,
          solution: cs`public class DriverBoard(ICarrierApi api)
{
    public async Task<Overview> OverviewAsync(int driverId)
    {
        // Gọi trước cả ba, việc đã bắt đầu
        var route = api.RouteAsync(driverId);
        var pending = api.PendingAsync(driverId);
        var weather = api.WeatherAsync(driverId);
        await Task.WhenAll(route, pending, weather);
        return new Overview(await route, await pending, await weather);
    }

    public async Task<IReadOnlyList<Parcel>> TrackAllAsync(IReadOnlyList<string> codes, int maxConcurrent)
    {
        using var gate = new SemaphoreSlim(maxConcurrent);

        async Task<Parcel> TrackOne(string code)
        {
            await gate.WaitAsync();
            try { return await api.TrackAsync(code); }
            finally { gate.Release(); }
        }

        return await Task.WhenAll(codes.Select(TrackOne));
    }
}
`,
          hints: [
            "Trong `OverviewAsync`, bỏ chữ `await` ở ba dòng gọi API. Bạn sẽ có ba biến kiểu `Task`. Chờ chúng ở dòng sau.",
            "Tách phần xử lý một mã ra method riêng `TrackOne(string code)`: lấy thẻ, `try` gọi API, `finally` trả thẻ. Rồi `await Task.WhenAll(codes.Select(TrackOne))`.",
            "`SemaphoreSlim` tạo một lần trong `TrackAllAsync`, trước khi tạo các Task.",
          ],
          debrief: "Lời giải tạo sẵn 500 Task nhưng chỉ 8 Task được gọi API, số còn lại đứng chờ thẻ mà không giữ thread nào. Với `Chunk(8)` bạn cũng đạt mọi tiêu chí ở đây, nhưng ngoài thực tế một lời gọi mất 30 giây sẽ bắt bảy lời gọi kia đứng đợi. Để ý thêm: một mã lỗi làm mất luôn 499 kết quả còn lại. Có lúc đó là điều bạn muốn, có lúc không, và project cuối module cho bạn xử lý trường hợp thứ hai.",
        },
      ],
      recall: [
        {
          q: "`LoadAsync` mất 200 ms. Đoạn code này chạy khoảng bao lâu?",
          code: cs`var a = LoadAsync(1);
var b = LoadAsync(2);
var x = await a;
var y = await b;
var z = await LoadAsync(3);`,
          options: [
            { t: "400 ms", ok: true, why: "Hai lời gọi đầu đã cùng chạy từ lúc được gọi nên hết 200 ms. Lời gọi thứ ba chỉ bắt đầu sau đó, thêm 200 ms." },
            { t: "600 ms", why: "Đúng nếu cả ba đều viết `await LoadAsync(...)`. Ở đây `a` và `b` được bắt đầu trước khi có `await` nào." },
            { t: "200 ms", why: "Lời gọi thứ ba nằm sau `await b`, nên nó chưa bắt đầu trong lúc hai lời gọi kia chạy." },
            { t: "0 ms, vì Task chạy nền", why: "Mỗi `await` vẫn chờ kết quả thật. Nó chỉ không giữ thread trong lúc chờ." },
          ],
        },
        {
          q: "Cần gửi 10.000 thông báo, mỗi cái một lời gọi API, không cần kết quả trả về. API cho phép tối đa 20 kết nối. Chọn cách nào?",
          options: [
            { t: "`Parallel.ForEachAsync` với `MaxDegreeOfParallelism = 20`", ok: true, why: "Đúng công cụ: không cần gom kết quả, chỉ cần giới hạn. Nhớ bắt lỗi trong thân, vì một lỗi thoát ra sẽ dừng phần còn lại." },
            { t: "`await Task.WhenAll(items.Select(SendAsync))`", why: "Cả 10.000 lời gọi bắt đầu cùng lúc, vượt giới hạn 20 của API." },
            { t: "`Parallel.ForEach(items, async x => await SendAsync(x))`", why: "`Parallel.ForEach` nhận `Action`, nên lambda là `async void`. Vòng lặp kết thúc khi chưa gửi xong cái nào, và lỗi làm tắt process." },
            { t: "`foreach` với `await SendAsync(x)` từng cái", why: "An toàn nhưng chỉ dùng 1 trong 20 kết nối được phép, chậm hơn khoảng 20 lần." },
          ],
        },
      ],
    },

    "f-lock-await": {
      can: "Bảo vệ một đoạn code có `await` để mỗi lúc chỉ một người vào, và khóa luôn được trả dù bên trong có lỗi.",
      master: ["M1", "M2"],
      minutes: 40,
      sections: [
        {
          h: "Vì sao C# cấm await trong lock",
          p: [
            "`lock` dùng `Monitor`, và `Monitor` nhớ **thread nào** đang giữ khóa. Chỉ thread đó mới được mở. Sau `await`, phần còn lại có thể chạy trên thread khác, và thread đó không có quyền mở khóa.",
            "Compiler biết trước chuyện này nên chặn bằng lỗi CS1996. Kiểu `System.Threading.Lock` từ C# 13 cũng gắn với thread, nên vẫn không `await` được bên trong.",
          ],
        },
        {
          h: ".Result biên dịch được, nhưng trả giá bằng thread",
          p: [
            "`_auth.FetchAsync().Result` bắt thread đứng yên suốt lúc gọi mạng. Tệ hơn, 100 request khác đang chờ `lock` cũng là 100 thread đứng yên. Thread pool cạn, và những request không liên quan gì tới token cũng treo theo.",
            "Nó còn đổi luôn kiểu lỗi: `.Result` bọc exception trong `AggregateException`, nên `catch (HttpRequestException)` ở ngoài không bắt được nữa.",
          ],
        },
        {
          h: "SemaphoreSlim(1, 1): một tấm thẻ duy nhất",
          p: ["Bạn đã dùng `SemaphoreSlim(8)` để cho 8 người vào cùng lúc. Với một thẻ, nó thành khóa. Nó không gắn với thread nào, nên lấy thẻ ở thread này và trả ở thread khác đều được, và `WaitAsync()` chờ mà không giữ thread."],
          code: cs`private readonly SemaphoreSlim _gate = new(1, 1);   // một field, dùng chung

await _gate.WaitAsync();
try
{
    // chỉ một người ở đây mỗi lúc, await thoải mái
}
finally
{
    _gate.Release();        // có lỗi vẫn trả thẻ
}`,
          after: ["Số `1` thứ hai là giới hạn tối đa. Có nó, lỡ gọi `Release()` thừa thì bị `SemaphoreFullException` ngay. Thiếu nó, số thẻ lặng lẽ thành 2 và khóa không còn là khóa."],
        },
        {
          h: "Vào được rồi thì kiểm tra lại",
          p: ["50 request cùng thấy token hết hạn. Một request vào làm mới, 49 request xếp hàng. Khi tới lượt, token đã mới rồi. Nếu không kiểm tra lại **bên trong** vùng khóa, cả 49 request sẽ lần lượt lấy token thêm 49 lần."],
        },
        {
          h: "Khi nào dùng cái nào",
          table: {
            head: ["Bên trong vùng khóa", "Dùng"],
            rows: [
              ["Chỉ đọc ghi biến trong RAM, không `await`", "`lock`: nhanh và khó dùng sai"],
              ["Có gọi mạng, file, database", "`SemaphoreSlim(1, 1)` với `WaitAsync`"],
              ["Chỉ tăng một số đếm", "`Interlocked.Increment`"],
              ["Nhiều instance của app cùng tranh nhau", "Không cái nào ở trên. Các khóa này chỉ có tác dụng trong một process"],
            ],
          },
        },
      ],
      fix: {
        title: "Lấy token đúng một lần",
        code: cs`private readonly SemaphoreSlim _gate = new(1, 1);
private Token? _token;

public async Task<string> GetTokenAsync()
{
    // Đường nhanh: token còn hạn thì không cần xếp hàng
    if (_token is { IsExpired: false } fresh) return fresh.Value;

    await _gate.WaitAsync();
    try
    {
        // Kiểm tra lại: người vào trước có thể đã làm mới
        if (_token is null || _token.IsExpired)
            _token = await _auth.FetchAsync();
        return _token.Value;
    }
    finally { _gate.Release(); }
}`,
        why: ["`Token` là object không đổi sau khi tạo, và ta thay cả object một lần. Người đọc ở đường nhanh hoặc thấy token cũ, hoặc thấy token mới, không bao giờ thấy nửa này nửa kia."],
      },
      mistakes: [
        { wrong: "Tạo `new SemaphoreSlim(1, 1)` trong thân method.", right: "Mỗi lời gọi có khóa riêng thì chẳng ai chờ ai. Khóa phải là field dùng chung." },
        { wrong: "Đặt `await _gate.WaitAsync(ct)` bên trong `try`.", right: "Bị hủy lúc đang chờ thì `finally` vẫn chạy và trả một thẻ chưa từng lấy, cho hai người vào cùng lúc. Đặt `WaitAsync` ngay trước `try`." },
        { wrong: "Đăng ký class giữ token là Scoped hoặc Transient.", right: "Mỗi request có một instance, tức một khóa và một token riêng. Cache dùng chung phải là Singleton." },
      ],
      followUp: "Không. `SemaphoreSlim` không biết ai đang giữ thẻ, nên nó không nhận ra “chính tôi đang ở bên trong”. Gọi `GetTokenAsync()` từ trong vùng khóa thì lời gọi bên trong chờ một tấm thẻ mà chính lời gọi bên ngoài đang giữ: treo mãi, không có exception. Cách tránh là tách phần việc thật ra một method riêng không lấy khóa, ví dụ `RefreshCoreAsync()`, và chỉ method công khai mới lấy khóa. `lock` thì khác: cùng một thread được vào lại nhiều lần.",
      practice: [
        {
          type: "csharp",
          title: "Bảng tỷ giá bị tải 50 lần lúc 9 giờ sáng",
          minutes: 25,
          brief: [
            "Quầy đổi ngoại tệ lấy bảng tỷ giá từ ngân hàng, mỗi bảng có hạn dùng. Ngân hàng tính tiền theo lượt tải. Bản hiện tại dùng `lock` với `.Result` nên đúng số lượt, nhưng giờ mở cửa cả hệ thống đứng hình vì hết thread.",
            "Viết lại `RateCache`:",
            "- 50 người hỏi cùng lúc khi chưa có bảng, hoặc bảng vừa hết hạn, thì chỉ tải **một lần**.",
            "- Trong lúc chờ tải, không người gọi nào giữ thread.",
            "- Tải lỗi thì người gọi nhận đúng exception gốc, và lần hỏi sau tải lại được. Lỗi không được nhớ lại, khóa không được kẹt.",
            "- Bảng còn hạn khi `clock.Now` nhỏ hơn `ExpiresAt`.",
          ],
          given: cs`public record RateTable(decimal UsdVnd, DateTime ExpiresAt);

public interface IRateApi
{
    Task<RateTable> DownloadAsync();
}

public interface IClock
{
    DateTime Now { get; }
}
`,
          starter: cs`public class RateCache(IRateApi api, IClock clock)
{
    private readonly object _gate = new();
    private RateTable? _table;

    public Task<decimal> UsdAsync()
    {
        lock (_gate)
        {
            if (_table is null || _table.ExpiresAt <= clock.Now)
                _table = api.DownloadAsync().Result;
            return Task.FromResult(_table.UsdVnd);
        }
    }
}
`,
          tests: cs`Lab.Check("Chờ tải mà không giữ thread",
    ".Result và .Wait() bắt thread đứng yên tới khi tải xong. Method async đúng nghĩa trả về một Task ngay, dù ngân hàng chưa trả lời.",
    async () =>
    {
        var (cache, bank, _) = New();
        Task<decimal>? first = null, second = null;
        var called = Task.Run(() => { first = cache.UsdAsync(); second = cache.UsdAsync(); });
        var returned = await Task.WhenAny(called, Task.Delay(2000)) == called;
        bank.Answer();
        Expect.True(returned, "UsdAsync() giữ luôn thread của người gọi trong lúc chờ ngân hàng");
        Expect.Equal(25_000m, await Soon(first!), "tỷ giá của người gọi thứ nhất");
        Expect.Equal(25_000m, await Soon(second!), "tỷ giá của người gọi thứ hai");
    });

Lab.Check("50 người hỏi cùng lúc, chỉ tải một lần",
    "Người vào sau phải kiểm tra lại bảng khi đã ở trong vùng khóa, vì người vào trước vừa tải xong. Nếu ra 50 lượt mà bạn đã có khóa: xem khóa là field dùng chung hay được tạo mới trong mỗi lần gọi.",
    async () =>
    {
        var (cache, bank, _) = New();
        var calls = Ask(cache, 50);
        await Task.Delay(100);
        bank.Answer();
        var rates = await Soon(Task.WhenAll(calls));
        Expect.True(rates.All(r => r == 25_000m), "Mọi người phải nhận cùng một tỷ giá");
        Expect.Equal(1, bank.Downloads.Total, "số lượt tải");
    });

Lab.Check("Còn hạn thì dùng lại, hết hạn thì tải mới",
    "So ExpiresAt với clock.Now. Đúng thời điểm ExpiresAt là đã hết hạn.",
    async () =>
    {
        var (cache, bank, clock) = New(answered: true);
        await Soon(cache.UsdAsync());
        clock.Now = clock.Now.AddMinutes(9);
        await Soon(cache.UsdAsync());
        Expect.Equal(1, bank.Downloads.Total, "số lượt tải khi còn hạn");
        clock.Now = clock.Now.AddMinutes(1);
        await Soon(Task.WhenAll(Ask(cache, 50)));
        Expect.Equal(2, bank.Downloads.Total, "số lượt tải sau khi 50 người cùng gặp bảng hết hạn");
    });

Lab.Check("Tải lỗi thì người gọi thấy đúng lỗi gốc",
    ".Result bọc lỗi trong AggregateException. Dùng await thì HttpRequestException đi thẳng ra ngoài.",
    async () =>
    {
        var (cache, bank, _) = New(answered: true);
        bank.FailNext = 1;
        await Expect.ThrowsAsync<HttpRequestException>(() => Soon(cache.UsdAsync()), "hỏi tỷ giá khi ngân hàng lỗi");
    });

Lab.Check("Sau khi lỗi, lần hỏi kế tiếp vẫn chạy",
    "Exception nhảy qua dòng Release() nếu dòng đó không nằm trong finally, và từ đó về sau ai gọi cũng chờ mãi. Cũng có thể bạn đang nhớ lại Task đã lỗi thay vì nhớ kết quả.",
    async () =>
    {
        var (cache, bank, _) = New(answered: true);
        bank.FailNext = 1;
        try { await Soon(cache.UsdAsync()); } catch (Exception ex) when (ex is not ExpectException) { }
        Expect.Equal(25_000m, await Soon(cache.UsdAsync()), "tỷ giá ở lần hỏi sau");
    });

Lab.Check("Người đang xếp hàng tự tải khi người trước gặp lỗi",
    "Người đầu tiên lỗi thì chỉ người đó nhận lỗi. Người kế tiếp vào vùng khóa, thấy vẫn chưa có bảng, và tải lại.",
    async () =>
    {
        var (cache, bank, _) = New();
        bank.FailNext = 1;
        var calls = Ask(cache, 10);
        await Task.Delay(100);
        bank.Answer();
        await SoonDone(Task.WhenAll(calls.Select(c => c.ContinueWith(_ => { }))));
        Expect.Equal(1, calls.Count(c => c.IsFaulted), "số người nhận lỗi");
        Expect.Equal(2, bank.Downloads.Total, "số lượt tải");
        Expect.Equal(1, bank.Downloads.Peak, "số lượt tải chạy cùng lúc");
    });

Lab.Done();

static (RateCache, FakeBank, FakeClock) New(bool answered = false)
{
    var clock = new FakeClock();
    var bank = new FakeBank(clock);
    if (answered) bank.Answer();
    return (new RateCache(bank, clock), bank, clock);
}

static Task<decimal>[] Ask(RateCache cache, int people) => Enumerable.Range(0, people).Select(_ => Task.Run(() => cache.UsdAsync())).ToArray();

// Chờ có hạn, để khóa bị kẹt thì báo lỗi rõ ràng thay vì treo
static async Task<T> Soon<T>(Task<T> task) { await SoonDone(task); return await task; }
static async Task SoonDone(Task task) { if (await Task.WhenAny(task, Task.Delay(4000)) != task) Expect.Fail("Chờ 4 giây chưa có kết quả, có vẻ khóa chưa được trả"); }

sealed class FakeClock : IClock { public DateTime Now { get; set; } = new(2026, 12, 26, 9, 0, 0); }

// Ngân hàng chỉ trả lời sau khi test gọi Answer(). Bảng có hạn 10 phút.
sealed class FakeBank(FakeClock clock) : IRateApi
{
    readonly TaskCompletionSource _answer = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public Gauge Downloads { get; } = new();
    public int FailNext;
    public void Answer() => _answer.TrySetResult();
    public async Task<RateTable> DownloadAsync()
    {
        using (Downloads.Enter())
        {
            await _answer.Task;
            await Task.Delay(5);
            if (Interlocked.Decrement(ref FailNext) >= 0) throw new HttpRequestException("Ngân hàng trả 503");
            return new RateTable(25_000m, clock.Now.AddMinutes(10));
        }
    }
}
`,
          solution: cs`public class RateCache(IRateApi api, IClock clock)
{
    private readonly SemaphoreSlim _gate = new(1, 1);
    private RateTable? _table;

    public async Task<decimal> UsdAsync()
    {
        // Đường nhanh: còn hạn thì không cần xếp hàng
        if (_table is { } known && clock.Now < known.ExpiresAt) return known.UsdVnd;

        await _gate.WaitAsync();
        try
        {
            // Người vào trước có thể đã tải xong trong lúc mình xếp hàng
            if (_table is null || clock.Now >= _table.ExpiresAt)
                _table = await api.DownloadAsync();
            return _table.UsdVnd;
        }
        finally
        {
            _gate.Release();
        }
    }
}
`,
          hints: [
            "Thay `object _gate` bằng `SemaphoreSlim _gate = new(1, 1)`, và đổi method thành `async Task<decimal>`.",
            "Khung cần có: `await _gate.WaitAsync();` rồi `try { … } finally { _gate.Release(); }`. Việc kiểm tra hạn nằm bên trong `try`.",
            "Tải lỗi thì `_table` giữ nguyên giá trị cũ, vì phép gán chưa kịp chạy. Bạn không cần `catch` gì cả.",
          ],
          debrief: "Để ý đường nhanh đọc `_table` vào biến `known` rồi mới dùng: người khác có thể thay bảng mới đúng lúc đó, và đọc field hai lần có thể ra hai bảng khác nhau. Bạn không có đường nhanh thì vẫn đạt mọi tiêu chí, chỉ là ai cũng phải xếp hàng qua khóa. Trong dự án thật, `HybridCache` làm sẵn việc gộp nhiều người hỏi thành một lượt tải; tự viết được một lần thì bạn sẽ hiểu nó đang làm gì.",
        },
      ],
      recall: [
        {
          q: "Service chạy tốt vài giờ rồi treo hẳn: mọi request vào method có khóa đều không trả lời, CPU gần 0. Code như dưới. Nguyên nhân?",
          code: cs`await _gate.WaitAsync();
var data = await _http.GetStringAsync(url);
_cache = Parse(data);
_gate.Release();`,
          options: [
            { t: "Một lần `GetStringAsync` hoặc `Parse` ném lỗi, thẻ không được trả", ok: true, why: "Exception nhảy qua `Release()`. Từ đó mọi người chờ một tấm thẻ không ai trả. Đưa `Release()` vào `finally`." },
            { t: "`WaitAsync` giữ thread nên thread pool đã cạn", why: "`WaitAsync` không giữ thread. CPU gần 0 và mọi request đứng ở đúng một method cho thấy khóa bị kẹt." },
            { t: "`SemaphoreSlim` tự hết hạn sau một thời gian dùng", why: "Nó không có hạn dùng. Trạng thái của nó chỉ đổi khi có người lấy hoặc trả thẻ." },
            { t: "Sau `await`, thread khác gọi `Release()` nên thất bại", why: "Đó là giới hạn của `lock`. `SemaphoreSlim` cho phép trả thẻ từ thread bất kỳ." },
          ],
        },
        {
          q: "Hai method cùng tăng `_count++` và ghi vào một `Dictionary`, không có `await` nào. Chọn cách bảo vệ nào?",
          options: [
            { t: "`lock` quanh cả hai thao tác", ok: true, why: "Đoạn code ngắn, chỉ đụng RAM, không `await`. `lock` nhanh, tự mở khi có exception, và một thread vào lại được." },
            { t: "`SemaphoreSlim(1, 1)` với `WaitAsync`", why: "Chạy đúng nhưng thừa: phải viết `try/finally`, và cả chuỗi người gọi phải thành async chỉ để bảo vệ vài dòng." },
            { t: "`Interlocked.Increment` cho `_count`, còn Dictionary để nguyên", why: "Số đếm an toàn, nhưng `Dictionary` không chịu được nhiều thread ghi cùng lúc." },
            { t: "Đánh dấu cả hai field là `volatile`", why: "`volatile` không biến `_count++` thành một thao tác liền mạch, và không bảo vệ gì bên trong Dictionary." },
          ],
        },
      ],
    },

    "f-cancellation-token": {
      can: "Dừng được công việc tới tận database khi người dùng bỏ đi, phân biệt hủy với lỗi trong log, và biết việc nào không được hủy.",
      master: ["M1", "M2"],
      minutes: 45,
      sections: [
        {
          h: "Token là tín hiệu, không phải nút tắt",
          p: [
            "Trình duyệt đóng tab thì kết nối bị đóng. Kestrel thấy vậy và bật tín hiệu `HttpContext.RequestAborted`. Chỉ vậy thôi: không có code nào tự dừng. Method nào muốn dừng thì phải nhận `CancellationToken` và tự nhìn vào nó.",
            "Người bấm nút hủy giữ `CancellationTokenSource`. Người làm việc chỉ nhận `CancellationToken`, tức chỉ nhìn được tín hiệu, không bật được.",
          ],
        },
        {
          h: "Truyền token đi hết chuỗi",
          p: [
            "Khai báo tham số `CancellationToken ct` trong action hoặc minimal API, ASP.NET Core tự gắn nó với `RequestAborted`. Từ đó bạn truyền tiếp xuống service, repository, `ToListAsync(ct)`, `GetAsync(url, ct)`, `Task.Delay(ms, ct)`.",
            "Đứt một mắt xích là phần dưới chạy như chưa từng có token. Tới được `ToListAsync(ct)` thì SqlClient gửi lệnh hủy, và SQL Server dừng truy vấn thay vì chạy hết 40 giây.",
          ],
          code: cs`Trình duyệt đóng → RequestAborted → action(ct) → service(ct) → ToListAsync(ct) → SQL Server dừng`,
          lang: "text",
          after: ["Nhiều API để `ct` là tham số có giá trị mặc định, nên quên truyền vẫn biên dịch được. Analyzer CA2016 nhắc khi bạn có sẵn token mà không đưa vào."],
        },
        {
          h: "Vòng lặp tính toán phải tự kiểm tra",
          p: ["Code thuần CPU không có chỗ nào nhận token. Gọi `ct.ThrowIfCancellationRequested()` theo nhịp, ví dụ mỗi trang dữ liệu hoặc mỗi 1.000 dòng."],
        },
        {
          h: "Hủy không phải là lỗi",
          p: [
            "Việc bị hủy ném `OperationCanceledException`, hoặc lớp con `TaskCanceledException`. Ghi nó thành Error thì log đỏ mỗi lần có người bấm F5, và đội trực dần bỏ qua cả lỗi thật.",
            "Có một cái bẫy: `HttpClient` hết giờ (timeout) cũng ném `TaskCanceledException`. Người dùng không hủy gì cả, đó là lỗi thật. Cách phân biệt là nhìn vào token của request.",
          ],
          code: cs`catch (OperationCanceledException) when (ct.IsCancellationRequested)
{
    // người dùng bỏ đi: không phải lỗi
}
catch (Exception ex)
{
    // mọi thứ còn lại, kể cả timeout: ghi Error
}`,
        },
        {
          h: "Việc nào không nên hủy",
          p: [
            "Đọc báo cáo thì hủy thoải mái. Nhưng đã trừ tiền xong mà bỏ dở bước ghi nhận thì khách mất tiền và không có biên nhận. Khi đã qua điểm không quay lại, truyền `CancellationToken.None` cho các bước còn lại.",
            "Bản thân việc này vẫn chưa an toàn tuyệt đối, vì process có thể tắt giữa hai bước. Chặng Middle sẽ học cách xử lý trường hợp đó.",
          ],
        },
      ],
      fix: {
        title: "Thêm một tham số, truyền tới đáy",
        code: cs`[HttpGet("report")]
public async Task<IActionResult> Report(int year, CancellationToken ct)
{
    var rows = await _db.Sales
        .Where(s => s.Year == year)
        .GroupBy(s => s.Region)
        .Select(g => new { Region = g.Key, Total = g.Sum(x => x.Amount) })
        .ToListAsync(ct);
    return Ok(rows);
}`,
        why: ["Không cần try/catch ở đây. Khi client đã ngắt, exception hủy đi lên tới Kestrel, và trên .NET 10 nó không bị ghi thành Error. Chỉ cần lọc riêng khi bạn có khối `catch (Exception)` của mình."],
      },
      mistakes: [
        { wrong: "Nhận `ct` ở controller nhưng gọi `_service.BuildAsync(year)` không truyền tiếp.", right: "Thêm `ct` vào mọi method async trong chuỗi, và nên để nó là tham số bắt buộc ở code của bạn để compiler nhắc hộ." },
        { wrong: "`catch (OperationCanceledException) { }` nuốt mọi trường hợp.", right: "Thêm `when (ct.IsCancellationRequested)`. Không có nó, timeout của `HttpClient` cũng bị coi là người dùng hủy và không ai biết đối tác đang chậm." },
        { wrong: "Tạo `CancellationTokenSource` có `CancelAfter` mà không `Dispose`.", right: "Bên trong nó có timer. Viết `using var cts = …`." },
      ],
      followUp: "Hủy query cũ giúp không chạy chồng, nhưng mỗi lần F5 vẫn tính lại từ đầu. Để tính một lần: lưu kết quả vào cache với key là tham số báo cáo (năm), và gộp các request cùng lúc bằng khóa như bài trước, người đầu tính còn người sau chờ kết quả. `HybridCache` làm sẵn cả hai việc. Lưu ý khi gộp: việc tính chung không nên dùng token của riêng một request, vì người đó bỏ đi sẽ làm hỏng kết quả của những người còn chờ. Ở giao diện, khóa nút trong lúc tải. Báo cáo quá nặng thì tính sẵn theo lịch hoặc chuyển thành job nền.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "Sao kê chạy tiếp dù khách đã đóng tab",
          minutes: 25,
          brief: [
            "Ngân hàng nội bộ có trang sao kê. Sao kê được cộng từ nhiều trang dữ liệu, mỗi trang là một query nặng. Khách đóng tab thì query vẫn chạy tới trang cuối. App chấm bằng cách gọi HTTP thật rồi ngắt kết nối giữa chừng.",
            "- Khách ngắt kết nối thì query đang chạy nhận được tín hiệu hủy, và không trang nào được đọc thêm.",
            "- Khách tự bỏ đi thì không ghi log mức Error. Database tự hết giờ (cũng ném `TaskCanceledException`) thì vẫn là lỗi: ghi Error và trả 500.",
            "- `POST …/pdf` trừ phí rồi ghi biên nhận. Đã trừ phí thì **phải** ghi được biên nhận, kể cả khi khách đóng tab ngay sau lúc trừ.",
            "`ILedgerStore` để `ct` là tham số có mặc định, giống nhiều thư viện thật: quên truyền thì vẫn biên dịch.",
          ],
          given: cs`public interface ILedgerStore
{
    // Số tiền các giao dịch ở trang này. Mảng rỗng nghĩa là hết dữ liệu.
    Task<decimal[]> PageAsync(int accountId, int page, CancellationToken ct = default);

    Task ChargeFeeAsync(int accountId, CancellationToken ct = default);
    Task SaveReceiptAsync(int accountId, CancellationToken ct = default);
}
`,
          starter: cs`public class StatementService(ILedgerStore store)
{
    public async Task<decimal> TotalAsync(int accountId)
    {
        var total = 0m;
        for (var page = 1; ; page++)
        {
            var amounts = await store.PageAsync(accountId, page);
            if (amounts.Length == 0) return total;
            total += amounts.Sum();
        }
    }

    public async Task BuyPdfAsync(int accountId)
    {
        await store.ChargeFeeAsync(accountId);
        await store.SaveReceiptAsync(accountId);
    }
}

public static class StatementApi
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/statement/{accountId:int}", async (int accountId, StatementService service, ILogger<StatementService> log) =>
        {
            try
            {
                return Results.Ok(new { total = await service.TotalAsync(accountId) });
            }
            catch (Exception ex)
            {
                log.LogError(ex, "Không lập được sao kê cho tài khoản {AccountId}", accountId);
                return Results.StatusCode(500);
            }
        });

        app.MapPost("/statement/{accountId:int}/pdf", async (int accountId, StatementService service, CancellationToken ct) =>
        {
            await service.BuyPdfAsync(accountId);
            return Results.Ok();
        });
    }
}
`,
          tests: cs`Lab.Check("Sao kê bình thường vẫn cộng đủ",
    "Thêm token không được làm đổi kết quả khi không ai hủy.",
    async () =>
    {
        var store = new FakeStore();
        await using var web = await Start(store);
        var r = await web.GetAsync("/statement/7");
        Expect.Equal(200, r.Status, "mã trả về");
        Expect.Equal(60m, r.Json().GetProperty("total").GetDecimal(), "tổng của 3 trang");
    });

Lab.Check("Khách đóng tab thì query đang chạy bị hủy",
    "Token phải đi đủ chặng: tham số CancellationToken của endpoint, rồi TotalAsync, rồi PageAsync. Đứt một chỗ là query không biết gì.",
    async () =>
    {
        var store = new FakeStore { HangAtPage = 2 };
        await using var web = await Start(store);
        await LeaveWhen(web, HttpMethod.Get, "/statement/7", store.Hanging.Task);
        Expect.True(await store.Finished.Task.WaitAsync(TimeSpan.FromSeconds(8)), "Query ở trang 2 không nhận được tín hiệu hủy");
    }, 15000);

Lab.Check("Bỏ đi rồi thì không đọc trang nào nữa, không ghi Error",
    "catch (Exception) gom cả việc hủy vào nhóm lỗi. Bắt riêng OperationCanceledException khi ct.IsCancellationRequested, hoặc thêm điều kiện when cho khối catch chung.",
    async () =>
    {
        var store = new FakeStore { HangAtPage = 2 };
        await using var web = await Start(store);
        await LeaveWhen(web, HttpMethod.Get, "/statement/7", store.Hanging.Task);
        await store.Finished.Task.WaitAsync(TimeSpan.FromSeconds(8));
        await Task.Delay(300);
        Expect.Equal(2, store.PagesRead, "số trang đã đọc");
        Expect.Equal(0, Errors(web), "số dòng log mức Error trở lên");
    }, 15000);

Lab.Check("Database hết giờ vẫn là lỗi",
    "TaskCanceledException không phải lúc nào cũng do khách hủy. Ở đây khách vẫn đang chờ, nên phải trả 500 và ghi Error kèm exception. Hãy nhìn vào ct.IsCancellationRequested để phân biệt.",
    async () =>
    {
        var store = new FakeStore { TimeoutAtPage = 2 };
        await using var web = await Start(store);
        var r = await web.GetAsync("/statement/7");
        Expect.Equal(500, r.Status, "mã trả về");
        Expect.True(web.Logs.Entries.Any(e => e.Level == LogLevel.Error && e.Exception is TaskCanceledException), "Phải có một dòng log Error kèm TaskCanceledException");
    });

Lab.Check("Đã trừ phí thì luôn có biên nhận",
    "Sau khi trừ phí là không quay lại được nữa. Truyền ct vào SaveReceiptAsync nghĩa là khách đóng tab đúng lúc đó thì mất tiền mà không có biên nhận. Dùng CancellationToken.None cho bước này.",
    async () =>
    {
        var store = new FakeStore();
        var aborted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        await using var web = await Start(store, aborted);
        store.AfterCharge = aborted.Task;          // chỉ đi tiếp khi server đã biết khách bỏ đi
        await LeaveWhen(web, HttpMethod.Post, "/statement/7/pdf", store.Charged.Task);
        await Task.WhenAny(store.ReceiptSaved.Task, Task.Delay(3000));
        Expect.True(store.ReceiptSaved.Task.IsCompleted, "Đã trừ phí nhưng không có biên nhận");
    }, 15000);

Lab.Done();

static int Errors(LabWeb web) => web.Logs.Entries.Count(e => e.Level >= LogLevel.Error);

static Task<LabWeb> Start(FakeStore store, TaskCompletionSource? aborted = null) => LabWeb.StartAsync(
    b => { b.Services.AddSingleton<ILedgerStore>(store); b.Services.AddScoped<StatementService>(); },
    app =>
    {
        app.Use((ctx, next) => { ctx.RequestAborted.Register(() => aborted?.TrySetResult()); return next(ctx); });
        StatementApi.Map(app);
    });

// Gửi request, đợi tới đúng thời điểm rồi ngắt kết nối như khi khách đóng tab
static async Task LeaveWhen(LabWeb web, HttpMethod method, string path, Task moment)
{
    using var tab = new CancellationTokenSource();
    using var request = new HttpRequestMessage(method, path);
    var call = web.Client.SendAsync(request, tab.Token);
    await moment.WaitAsync(TimeSpan.FromSeconds(5));
    tab.Cancel();
    try { await call; } catch (OperationCanceledException) { }
}

sealed class FakeStore : ILedgerStore
{
    static TaskCompletionSource Signal() => new(TaskCreationOptions.RunContinuationsAsynchronously);
    int _pages;
    public int HangAtPage, TimeoutAtPage;
    public int PagesRead => Volatile.Read(ref _pages);
    public TaskCompletionSource Hanging { get; } = Signal();
    public TaskCompletionSource<bool> Finished { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public TaskCompletionSource Charged { get; } = Signal();
    public TaskCompletionSource ReceiptSaved { get; } = Signal();
    public Task AfterCharge = Task.CompletedTask;

    public async Task<decimal[]> PageAsync(int accountId, int page, CancellationToken ct = default)
    {
        Interlocked.Increment(ref _pages);
        if (page == TimeoutAtPage) throw new TaskCanceledException("Database không trả lời trong 30 giây");
        if (page == HangAtPage)
        {
            Hanging.TrySetResult();
            try { await Task.Delay(2500, ct); Finished.TrySetResult(false); }
            catch (OperationCanceledException) { Finished.TrySetResult(true); throw; }
        }
        return page <= 3 ? [page * 10m] : [];
    }

    public async Task ChargeFeeAsync(int accountId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        Charged.TrySetResult();
        await Task.WhenAny(AfterCharge, Task.Delay(5000));
    }

    public Task SaveReceiptAsync(int accountId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        ReceiptSaved.TrySetResult();
        return Task.CompletedTask;
    }
}
`,
          solution: cs`public class StatementService(ILedgerStore store)
{
    // ct là tham số bắt buộc, quên truyền là không biên dịch được
    public async Task<decimal> TotalAsync(int accountId, CancellationToken ct)
    {
        var total = 0m;
        for (var page = 1; ; page++)
        {
            var amounts = await store.PageAsync(accountId, page, ct);
            if (amounts.Length == 0) return total;
            total += amounts.Sum();
        }
    }

    public async Task BuyPdfAsync(int accountId, CancellationToken ct)
    {
        await store.ChargeFeeAsync(accountId, ct);
        // Đã trừ phí: từ đây không hủy nữa
        await store.SaveReceiptAsync(accountId, CancellationToken.None);
    }
}

public static class StatementApi
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/statement/{accountId:int}", async (int accountId, StatementService service, ILogger<StatementService> log, CancellationToken ct) =>
        {
            try
            {
                return Results.Ok(new { total = await service.TotalAsync(accountId, ct) });
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                // Không ai đọc phản hồi này nữa. 499 là quy ước của nginx cho "client đã đóng".
                return Results.StatusCode(499);
            }
            catch (Exception ex)
            {
                log.LogError(ex, "Không lập được sao kê cho tài khoản {AccountId}", accountId);
                return Results.StatusCode(500);
            }
        });

        app.MapPost("/statement/{accountId:int}/pdf", async (int accountId, StatementService service, CancellationToken ct) =>
        {
            await service.BuyPdfAsync(accountId, ct);
            return Results.Ok();
        });
    }
}
`,
          hints: [
            "Lần theo từng lời gọi từ endpoint xuống `PageAsync` và thêm `CancellationToken ct` vào mỗi chặng. ASP.NET Core tự đưa token vào tham số kiểu `CancellationToken` của lambda.",
            "Đặt khối `catch (OperationCanceledException) when (ct.IsCancellationRequested)` trước `catch (Exception ex)`. Điều kiện `when` là chỗ phân biệt khách hủy với database hết giờ.",
            "Trong `BuyPdfAsync`, bước nào là điểm không quay lại? Bước đứng sau nó nhận `CancellationToken.None`.",
          ],
          debrief: "Ghi biên nhận với `CancellationToken.None` chỉ chống được việc khách đóng tab. Server tắt đúng giữa hai bước thì vẫn mất biên nhận, và chặng Middle có bài về transaction và idempotency cho chuyện này. Một quy tắc dễ nhớ khi review: việc đọc thì truyền token tới đáy, việc ghi thì hỏi “dừng ở đây có để lại dữ liệu dở dang không”.",
        },
      ],
      recall: [
        {
          q: "Service gọi API đối tác bằng `HttpClient` có Timeout 10 giây. Đối tác treo, log hiện `TaskCanceledException`. Người dùng vẫn đang chờ. Nên xử lý thế nào?",
          options: [
            { t: "Coi là lỗi: ghi log, trả 502 hoặc 504 cho người dùng", ok: true, why: "Token của request chưa bị hủy, nghĩa là người dùng còn đó và đối tác mới là bên có vấn đề." },
            { t: "Bỏ qua, vì hủy là kết quả bình thường", why: "Chỉ đúng khi chính người dùng hủy. Bỏ qua ở đây thì không ai biết đối tác đang treo." },
            { t: "Tăng Timeout lên 100 giây cho hết exception", why: "Request sẽ treo lâu hơn và giữ tài nguyên nhiều hơn. Đối tác vẫn hỏng." },
            { t: "Truyền `CancellationToken.None` để không bị hủy", why: "Timeout là của `HttpClient`, không đến từ token bạn truyền. Đổi token không có tác dụng." },
          ],
        },
        {
          q: "Method dưới đây nhận `ct` nhưng hủy vẫn không có tác dụng: nó chạy hết 2 phút. Vì sao?",
          code: cs`public async Task<Stats> BuildAsync(CancellationToken ct)
{
    var rows = await _db.Sales.ToListAsync(ct);   // 1 giây
    return Crunch(rows);                          // 2 phút tính toán
}`,
          options: [
            { t: "`Crunch` là vòng lặp CPU và không hề nhìn vào `ct`", ok: true, why: "Token chỉ có tác dụng ở nơi có người kiểm tra. Truyền `ct` vào `Crunch` và gọi `ThrowIfCancellationRequested()` theo nhịp." },
            { t: "`ToListAsync` không hỗ trợ hủy", why: "Nó có hỗ trợ. Nhưng tới lúc người dùng hủy, có thể nó đã xong từ lâu." },
            { t: "Thiếu `Task.Run` bao quanh `Crunch`", why: "`Task.Run` chỉ chuyển việc sang thread khác. Đưa `ct` vào `Task.Run` cũng chỉ ngăn việc bắt đầu, không dừng được vòng lặp đang chạy." },
            { t: "Phải gọi `ct.Cancel()` trong method", why: "`CancellationToken` không có method đó. Chỉ `CancellationTokenSource` bật được tín hiệu, và người bật là bên gọi." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-fresher-async",
    title: "Bộ so giá từ nhiều nguồn",
    goal: "Tự viết phần lấy giá từ nhiều nhà cung cấp cùng lúc: có giới hạn, nguồn chậm bị cắt, nguồn hỏng không kéo sập cả bảng, và dừng ngay khi người dùng bỏ đi.",
    master: ["M1", "M2", "M5"],
    minutes: 95,
    brief: [
      "Trang so giá hỏi hàng chục nhà cung cấp cho một sản phẩm. Nguồn nào cũng có ngày chậm, ngày hỏng. Người dùng cần thấy những giá lấy được, kèm danh sách nguồn không trả lời.",
      "Phần một bạn tự viết bộ lấy giá. Phần hai là tìm nguyên nhân một job giá bị treo, từ log và code.",
    ],
    parts: [
      {
        type: "csharp",
        title: "Viết PriceCollector",
        minutes: 65,
        brief: [
          "`CollectAsync` hỏi mọi nguồn trong `sources` và trả về `PriceReport`.",
          "- Các nguồn chạy cùng lúc, tối đa `MaxConcurrent` lời gọi mỗi lúc.",
          "- Mỗi nguồn có tối đa `Timeout` để trả lời, **tính từ lúc nguồn đó được gọi**, không tính thời gian xếp hàng. Quá hạn thì hủy lời gọi (nguồn phải nhận được tín hiệu qua token) và ghi vào `Failures` với lý do đúng bằng `timeout`.",
          "- Nguồn ném lỗi thì ghi vào `Failures` với lý do là `Message` của exception. Các nguồn khác không bị ảnh hưởng.",
          "- `Quotes` và `Failures` đều theo thứ tự của `sources`.",
          "- Người dùng hủy qua `ct` thì ném `OperationCanceledException` thay vì trả báo cáo, và nguồn còn đang xếp hàng không được gọi nữa.",
          "- Có nguồn viết ẩu, không hề nhìn vào token. Báo cáo vẫn phải trả về khi hết hạn, không đợi nó.",
        ],
        given: cs`public interface IPriceSource
{
    string Name { get; }
    Task<decimal> GetPriceAsync(string sku, CancellationToken ct);
}

public record CollectOptions(int MaxConcurrent, TimeSpan Timeout);

public record PriceQuote(string Source, decimal Price);
public record SourceFailure(string Source, string Reason);
public record PriceReport(IReadOnlyList<PriceQuote> Quotes, IReadOnlyList<SourceFailure> Failures);
`,
        starter: cs`// Giữ nguyên constructor và chữ ký của CollectAsync. Phần còn lại do bạn viết.
public class PriceCollector(IReadOnlyList<IPriceSource> sources, CollectOptions options)
{
    public Task<PriceReport> CollectAsync(string sku, CancellationToken ct) =>
        throw new NotImplementedException();
}
`,
        tests: cs`static TimeSpan Ms(int ms) => TimeSpan.FromMilliseconds(ms);
static Task<PriceReport> Collect(CollectOptions o, CancellationToken ct, params IPriceSource[] sources) => new PriceCollector(sources, o).CollectAsync("TRA-01", ct);
var relaxed = new CollectOptions(4, Ms(5000));

Lab.Check("Lấy đủ giá, đúng thứ tự nguồn",
    "Nguồn xong trước không được chen lên trước. Để mỗi Task trả về kết quả của nó rồi gom bằng Task.WhenAll.",
    async () =>
    {
        var r = await Collect(relaxed, default, Source.Ok("A", 10, delay: 80), Source.Ok("B", 20), Source.Ok("C", 30, delay: 40));
        Expect.Sequence([new("A", 10), new("B", 20), new("C", 30)], r.Quotes, "giá");
        Expect.Equal(0, r.Failures.Count, "số nguồn lỗi");
    });

Lab.Check("Chạy cùng lúc, không vượt giới hạn",
    "Dùng một SemaphoreSlim(MaxConcurrent) chung cho cả lần lấy giá. Peak nhỏ hơn 4 là chưa tận dụng, lớn hơn 4 là giới hạn chưa có tác dụng.",
    async () =>
    {
        var gauge = new Gauge(); var meet = new Meeting(4);
        var sources = Enumerable.Range(0, 30).Select(i => new Source("S" + i, async ct => { using (gauge.Enter()) { await meet.ArriveAsync(); await Task.Delay(10, ct); return i; } })).ToArray();
        var r = await Collect(relaxed, default, sources);
        Expect.Equal(30, r.Quotes.Count, "số giá lấy được");
        Expect.Equal(4, gauge.Peak, "số lời gọi chạy cùng lúc");
    });

Lab.Check("Nguồn hỏng không kéo sập cả bảng",
    "Bắt lỗi bên trong phần xử lý từng nguồn, để Task của nguồn đó kết thúc bình thường với kết quả là một SourceFailure. Nguồn có thể ném lỗi ngay khi gọi, trước cả khi trả về Task.",
    async () =>
    {
        var r = await Collect(relaxed, default,
            new Source("A", _ => throw new InvalidOperationException("sai cấu hình")), Source.Ok("B", 20),
            new Source("C", async _ => { await Task.Delay(5); throw new HttpRequestException("503"); }), Source.Ok("D", 40));
        Expect.Sequence([new("B", 20), new("D", 40)], r.Quotes, "giá");
        Expect.Sequence([new("A", "sai cấu hình"), new("C", "503")], r.Failures, "nguồn lỗi");
    });

Lab.Check("Có lỗi thì lượt vẫn được trả lại",
    "Mỗi nguồn lỗi làm mất một thẻ của SemaphoreSlim thì sau vài lỗi, các nguồn còn lại chờ mãi. Release phải nằm trong finally.",
    async () =>
    {
        var sources = Enumerable.Range(0, 12).Select(i => i < 8 ? new Source("X" + i, _ => throw new Exception("hỏng")) : Source.Ok("OK" + i, i)).ToArray();
        var r = await Collect(new(2, Ms(5000)), default, sources);
        Expect.Equal(4, r.Quotes.Count, "số giá lấy được");
    }, 6000);

Lab.Check("Nguồn chậm bị cắt và nhận được tín hiệu hủy",
    "Tạo CancellationTokenSource.CreateLinkedTokenSource(ct), gọi CancelAfter(Timeout), và truyền token của nó cho nguồn.",
    async () =>
    {
        var told = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        var slow = new Source("Chậm", async ct => { try { await Task.Delay(8000, ct); return 1; } catch (OperationCanceledException) { told.TrySetResult(true); throw; } });
        var r = await Collect(new(4, Ms(200)), default, Source.Ok("A", 10), slow);
        Expect.Sequence([new("A", 10)], r.Quotes, "giá");
        Expect.Sequence([new("Chậm", "timeout")], r.Failures, "nguồn lỗi");
        Expect.True(await Task.WhenAny(told.Task, Task.Delay(2000)) == told.Task, "Nguồn chậm không nhận được tín hiệu hủy");
    });

Lab.Check("Thời gian xếp hàng không tính vào hạn",
    "Gọi CancelAfter sau khi đã qua được semaphore. Đặt trước thì nguồn đứng cuối hàng hết giờ khi còn chưa được gọi.",
    async () =>
    {
        var sources = Enumerable.Range(0, 12).Select(i => (IPriceSource)Source.Ok("S" + i, i, delay: 100)).ToArray();
        var r = await Collect(new(1, Ms(800)), default, sources);
        Expect.Equal(12, r.Quotes.Count, "số giá lấy được khi chỉ chạy từng nguồn một");
    }, 15000);

Lab.Check("Nguồn không đọc token cũng không giữ được báo cáo",
    "Truyền token thôi là chưa đủ khi nguồn không nhìn vào nó. Task có method WaitAsync(token): thôi chờ khi token bị hủy, dù việc bên dưới chưa dừng.",
    async () =>
    {
        var rogue = new Source("Ẩu", async _ => { await Task.Delay(20000); return 1; });
        var r = await Collect(new(4, Ms(200)), default, rogue, Source.Ok("B", 20));
        Expect.Sequence([new("Ẩu", "timeout")], r.Failures, "nguồn lỗi");
        Expect.Sequence([new("B", 20)], r.Quotes, "giá");
    }, 6000);

Lab.Check("Nguồn tự báo hủy là lỗi của nguồn, không phải người dùng hủy",
    "HttpClient bên trong nguồn hết giờ cũng ném TaskCanceledException. Chỉ coi là người dùng hủy khi ct.IsCancellationRequested, chỉ coi là timeout khi token hạn giờ của bạn đã bật.",
    async () =>
    {
        var r = await Collect(relaxed, default, new Source("A", _ => throw new TaskCanceledException("đối tác ngắt")), Source.Ok("B", 20));
        Expect.Sequence([new("A", "đối tác ngắt")], r.Failures, "nguồn lỗi");
    });

Lab.Check("Người dùng bỏ đi thì dừng hết",
    "Người dùng hủy thì ném OperationCanceledException, đừng biến nó thành báo cáo toàn lỗi. Truyền ct vào cả WaitAsync của semaphore. Vẫn còn một khe hở: việc đang chạy bị hủy sẽ trả thẻ, và thẻ có thể tới tay người xếp hàng trước khi người đó thấy tín hiệu. Vì vậy hãy gọi ct.ThrowIfCancellationRequested() ngay sau khi lấy được thẻ, bên trong try.",
    async () =>
    {
        using var user = new CancellationTokenSource();
        var gauge = new Gauge(); var running = new Meeting(2);
        var sources = Enumerable.Range(0, 10).Select(i => new Source("S" + i, async ct => { using (gauge.Enter()) { await running.ArriveAsync(); await Task.Delay(8000, ct); return i; } })).ToArray();
        var call = Collect(new(2, Ms(30000)), user.Token, sources);
        await running.Full.WaitAsync(TimeSpan.FromSeconds(3));
        user.Cancel();
        await Expect.ThrowsAsync<OperationCanceledException>(() => call, "lấy giá khi người dùng hủy");
        Expect.Equal(2, gauge.Total, "số nguồn đã được gọi");
    }, 6000);

Lab.Done();

sealed class Source(string name, Func<CancellationToken, Task<decimal>> get) : IPriceSource
{
    public string Name => name;
    public Task<decimal> GetPriceAsync(string sku, CancellationToken ct) => get(ct);
    public static Source Ok(string name, decimal price, int delay = 1) => new(name, async ct => { await Task.Delay(delay, ct); return price; });
}

// Đợi cho đủ người rồi mới đi tiếp, tối đa nửa giây mỗi người
sealed class Meeting(int size)
{
    readonly TaskCompletionSource _full = new(TaskCreationOptions.RunContinuationsAsynchronously);
    int _arrived;
    public Task Full => _full.Task;
    public Task ArriveAsync() { if (Interlocked.Increment(ref _arrived) >= size) _full.TrySetResult(); return Task.WhenAny(_full.Task, Task.Delay(500)); }
}
`,
        solution: cs`public class PriceCollector(IReadOnlyList<IPriceSource> sources, CollectOptions options)
{
    public async Task<PriceReport> CollectAsync(string sku, CancellationToken ct)
    {
        using var gate = new SemaphoreSlim(options.MaxConcurrent);
        var results = await Task.WhenAll(sources.Select(s => AskAsync(s, sku, gate, ct)));

        return new PriceReport(
            results.Where(r => r.Failure is null).Select(r => r.Quote!).ToList(),
            results.Where(r => r.Failure is not null).Select(r => r.Failure!).ToList());
    }

    // Luôn kết thúc bằng một kết quả, trừ khi người dùng hủy
    private async Task<(PriceQuote? Quote, SourceFailure? Failure)> AskAsync(IPriceSource source, string sku, SemaphoreSlim gate, CancellationToken ct)
    {
        await gate.WaitAsync(ct);
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
        try
        {
            // Thẻ có thể do một việc vừa bị hủy trả lại, nên kiểm tra trước khi gọi nguồn
            ct.ThrowIfCancellationRequested();
            deadline.CancelAfter(options.Timeout);   // đồng hồ chạy từ lúc tới lượt
            // WaitAsync: thôi chờ khi hết hạn, kể cả khi nguồn không nhìn vào token
            var price = await source.GetPriceAsync(sku, deadline.Token).WaitAsync(deadline.Token);
            return (new PriceQuote(source.Name, price), null);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (OperationCanceledException) when (deadline.IsCancellationRequested)
        {
            return (null, new SourceFailure(source.Name, "timeout"));
        }
        catch (Exception ex)
        {
            return (null, new SourceFailure(source.Name, ex.Message));
        }
        finally
        {
            gate.Release();
        }
    }
}
`,
        hints: [
          "Viết một method xử lý **một** nguồn, luôn trả về hoặc giá hoặc lý do lỗi. `CollectAsync` chỉ còn `Task.WhenAll` và chia kết quả ra hai danh sách.",
          "Thứ tự ba khối catch: người dùng hủy (`when ct.IsCancellationRequested`), hết hạn (`when` token hạn giờ đã bật), rồi mới tới lỗi khác.",
        ],
        debrief: "Nguồn viết ẩu vẫn còn chạy ngầm sau khi bạn thôi chờ: `WaitAsync` chỉ bỏ việc chờ, không dừng được việc bên dưới. Vì vậy số việc thật sự đang chạy có thể vượt `MaxConcurrent`. Không có cách nào ép một Task dừng từ bên ngoài; cách sửa thật là bắt nguồn đó tôn trọng token. Hãy xem lại code của bạn có phân biệt được bốn kết cục không: có giá, nguồn lỗi, hết hạn, người dùng bỏ đi.",
      },
      {
        type: "steps",
        title: "Job giá đêm treo giữa chừng",
        minutes: 30,
        brief: [
          "Job cập nhật giá ban đêm phải xử lý 5.000 mã. Từ tuần này nó dừng giữa chừng và không bao giờ báo xong. Khởi động lại thì chạy được một đoạn rồi lại dừng.",
          "Đọc code và mở các bằng chứng cần thiết để kết luận. Bạn được mở tối đa 3 bằng chứng.",
        ],
        budget: 3,
        evidence: [
          { id: "log", title: "Log của job đêm qua", key: true, body: "01:00:00 INF [Job] Bắt đầu cập nhật 5000 mã\n01:00:06 INF [PriceTable] Tổng đã lưu: 200\n01:00:13 INF [PriceTable] Tổng đã lưu: 400\n…\n01:01:27 INF [PriceTable] Tổng đã lưu: 1600\n01:01:58 INF [PriceTable] Tổng đã lưu: 1800\n(không còn dòng nào nữa, process vẫn sống tới 08:00)" },
          { id: "partner", title: "Nhật ký phía đối tác giá", key: true, body: "Tổng request nhận được: 2000\nTrả 200: 1990\nTrả 500: 10 (các mã bị xóa khỏi danh mục từ thứ Hai)\nRequest cuối cùng: 01:02:56\nTrong danh sách mã gửi sang, cứ 200 mã lại có một mã đã bị xóa." },
          { id: "cpu", title: "CPU, RAM và thread của process lúc 03:00", body: "CPU: 0,1%\nRAM: 210 MB, không tăng\nThread pool: 4 thread, hàng đợi 0" },
          { id: "db", title: "Trạng thái database lúc 03:00", body: "Không có query nào đang chạy từ job\nKhông có khóa nào đang giữ\nBảng Prices: 1990 dòng có UpdatedAt từ 01:00" },
          { id: "deploy", title: "Lịch sử triển khai", body: "Tháng 10: bản hiện tại của job lên production\nThứ Hai tuần này: đối tác xóa 25 mã ngừng bán khỏi danh mục của họ\nKhông có lần triển khai nào trong tháng 12" },
        ],
        code: {
          lang: "csharp",
          text: cs`public class NightlyPriceJob(IPriceApi api, IPriceTable table, ILogger<NightlyPriceJob> log)
{
    private readonly SemaphoreSlim _gate = new(10, 10);

    public async void Run(IReadOnlyList<string> skus, CancellationToken ct)
    {
        log.LogInformation("Bắt đầu cập nhật {Count} mã", skus.Count);
        var tasks = skus.Select(sku => UpdateAsync(sku, ct)).ToList();
        await Task.WhenAll(tasks);
        log.LogInformation("Cập nhật xong {Count} mã", skus.Count);
    }

    private async Task UpdateAsync(string sku, CancellationToken ct)
    {
        await _gate.WaitAsync(ct);
        var price = await api.GetPriceAsync(sku);
        await table.SaveAsync(sku, price, ct);
        _gate.Release();
    }

    public decimal Preview(string sku, CancellationToken ct)
    {
        return api.GetPriceAsync(sku, ct).Result;
    }

    public async Task<bool> PingAsync(CancellationToken ct)
    {
        try { await api.PingAsync(ct); return true; }
        catch (HttpRequestException ex) { log.LogWarning(ex, "Đối tác không trả lời"); return false; }
    }
}`,
        },
        steps: [
          {
            kind: "one",
            q: "Điều gì làm job đứng im ở mã thứ 2.000?",
            options: [
              { t: "Mười lần gọi lỗi làm mất cả mười thẻ của `_gate`", ok: true, why: "Đối tác trả 500 đúng 10 lần, và `Release()` không nằm trong `finally`. Mỗi lỗi mất một thẻ, nên job chậm dần (200 mã đầu mất 6 giây, về sau mất 31 giây). Hết thẻ thì 3.000 mã còn lại chờ mãi, không tốn CPU." },
              { t: "Thread pool cạn vì có quá nhiều Task được tạo", why: "Số đo cho thấy chỉ có 4 thread và hàng đợi bằng 0. Task đang chờ `WaitAsync` không giữ thread nào." },
              { t: "Đối tác chặn vì nhận quá nhiều request cùng lúc", why: "Nhật ký đối tác không có mã 429, và request cuối cùng tới lúc 01:02:56. Chính job đã ngừng gửi." },
              { t: "Bản triển khai mới làm hỏng câu lệnh lưu giá", why: "Tháng 12 không có lần triển khai nào. Thứ thay đổi là dữ liệu của đối tác, và nó làm lộ lỗi có sẵn trong code." },
            ],
          },
          {
            kind: "one",
            q: "Mười request đã thất bại với mã 500. Vì sao log của job không có dòng lỗi nào?",
            options: [
              { t: "`WhenAll` chỉ báo lỗi khi mọi Task đã kết thúc, mà 3.000 Task không bao giờ kết thúc", ok: true, why: "Exception nằm sẵn trong 10 Task đã hỏng. `await Task.WhenAll` còn đợi những Task đang kẹt ở `WaitAsync`, nên không bao giờ ném ra." },
              { t: "`async void` luôn nuốt mọi exception phát sinh bên trong nó", why: "Ngược lại: exception thoát ra khỏi `async void` làm tắt cả process. Ở đây nó chưa kịp thoát ra vì `WhenAll` còn đang đợi." },
              { t: "`HttpClient` không ném exception khi nhận mã 500", why: "`IPriceApi` có ném: nếu không, mã đó đã được lưu và `Release()` đã chạy. Đúng 10 mã không được lưu." },
              { t: "Mức log của production đang tắt các dòng Error", why: "Các dòng INF vẫn hiện, và Error cao hơn INF nên không thể bị tắt riêng như vậy. Code cũng không có dòng nào ghi lỗi trong `UpdateAsync`." },
            ],
          },
          {
            kind: "lines",
            q: "Đánh dấu bốn dòng cần sửa trong class này, kể cả lỗi chưa gây ra sự cố đêm qua.",
            lines: [
              { at: "_gate.Release();", label: "Release không nằm trong finally", why: "Nguyên nhân trực tiếp của sự cố. Đưa phần gọi API và lưu vào `try`, `Release()` vào `finally`." },
              { at: "public async void Run", label: "async void", why: "Người gọi không biết khi nào job xong. Sửa xong lỗi khóa, `WhenAll` sẽ ném được exception, và `async void` sẽ làm tắt cả process. Đổi thành `async Task`." },
              { at: "await api.GetPriceAsync(sku);", label: "Không truyền ct", why: "Tắt service thì các lời gọi đang chạy không dừng. Có sẵn `ct` trong tay mà quên đưa vào." },
              { at: ".Result", label: "Chặn thread bằng .Result", why: "Giữ thread suốt lúc gọi mạng, và bọc lỗi trong `AggregateException`. Đổi `Preview` thành `async Task<decimal>`." },
            ],
            decoys: [
              { at: "new(10, 10)", why: "Một semaphore dùng chung cho cả job, có giới hạn tối đa. Đây là cách khai báo đúng." },
              { at: "await _gate.WaitAsync(ct);", why: "Đứng đúng chỗ, trước phần cần bảo vệ và ngoài `try`. Thiếu là thiếu `try/finally` ở phía dưới." },
              { at: "skus.Select(sku => UpdateAsync(sku, ct)).ToList()", why: "Tạo 5.000 Task là chấp nhận được, vì chỉ 10 Task được gọi API mỗi lúc. `ToList()` làm chúng bắt đầu đúng một lần." },
              { at: "catch (HttpRequestException ex)", why: "Bắt đúng loại lỗi xử lý được, có ghi exception, và trả về giá trị có nghĩa." },
            ],
            maxWrong: 1,
          },
          {
            kind: "number",
            q: "Sau khi sửa, giả sử mỗi mã mất 0,3 giây cho cả gọi API và lưu, luôn có đủ 10 việc chạy cùng lúc. Xử lý 5.000 mã mất khoảng bao nhiêu giây?",
            unit: "giây",
            answer: 150,
            tolerance: 5,
            why: "10 việc cùng lúc, mỗi việc 0,3 giây, tức mỗi giây xong 10 / 0,3 ≈ 33 mã. 5.000 / 33,3 = 150 giây. Hoặc tính theo lượt: 5.000 / 10 = 500 lượt, mỗi lượt 0,3 giây.",
            traps: [
              { value: 1500, tolerance: 20, why: "Đây là thời gian chạy tuần tự: 5.000 × 0,3. Bạn chưa chia cho 10 việc chạy cùng lúc." },
              { value: 0.3, tolerance: 0.1, why: "Chỉ đúng nếu cả 5.000 mã chạy cùng lúc. Semaphore chỉ cho 10." },
              { value: 500, tolerance: 5, why: "Đây là số lượt, mỗi lượt 10 mã. Còn phải nhân với 0,3 giây." },
            ],
          },
        ],
        hints: ["CPU gần 0 mà việc không tiến: có ai đó đang chờ thứ không bao giờ tới. Tìm xem code chờ ở những dòng nào."],
        debrief: "Code này chạy ổn hai tháng vì chưa có lời gọi nào lỗi. Thứ làm nó hỏng là dữ liệu bên đối tác, không phải bản triển khai. Khi gặp job treo mà CPU rảnh, hãy đếm: bao nhiêu việc đã lỗi, bao nhiêu thẻ có trong semaphore. Hai con số trùng nhau, cộng với tốc độ giảm dần trước khi đứng hẳn, gần như chỉ thẳng vào thẻ bị mất.",
      },
    ],
  },
};
