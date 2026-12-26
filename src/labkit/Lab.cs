// Khung chấm bài thực hành của NetForge.
// Mỗi lần Check in ra một dòng JSON để src/runner.js đọc; mọi dòng khác là output của người học.
#nullable enable
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

/// <summary>Chạy từng tiêu chí của bài lab và báo kết quả.</summary>
public static class Lab
{
    static readonly string Tag = "##LAB:" + (Environment.GetEnvironmentVariable("NF_LAB_TOKEN") ?? "") + " ";
    static readonly object Gate = new();
    static int _count;

    /// <summary>Việc khởi động nặng (Kestrel, EF Core) chạy trước tiêu chí đầu tiên để không bị tính vào thời gian chấm.</summary>
    internal static Action? WarmUp;

    /// <summary>Chạy một tiêu chí. <paramref name="why"/> là lời giải thích hiện ra khi chưa đạt.</summary>
    public static void Check(string name, string why, Action body, int timeoutMs = 10000)
        => Run(name, why, () => { body(); return Task.CompletedTask; }, timeoutMs);

    public static void Check(string name, string why, Func<Task> body, int timeoutMs = 10000)
        => Run(name, why, body, timeoutMs);

    static void Run(string name, string why, Func<Task> body, int timeoutMs)
    {
        if (Interlocked.Exchange(ref WarmUp, null) is { } warm) warm();
        _count++;
        var clock = Stopwatch.StartNew();
        string? detail = null;
        // Thread riêng để một bài bị treo không kéo theo các tiêu chí sau
        var task = Task.Factory.StartNew(body, CancellationToken.None, TaskCreationOptions.LongRunning, TaskScheduler.Default).Unwrap();
        try
        {
            if (!task.Wait(timeoutMs)) detail = $"Chưa xong sau {timeoutMs / 1000.0:0.#} giây. Kiểm tra vòng lặp vô hạn, deadlock hoặc task không bao giờ hoàn thành.";
        }
        catch (AggregateException ex)
        {
            detail = Describe(ex.InnerExceptions.Count == 1 ? ex.InnerException! : ex);
        }
        Emit(new { t = "check", name, why, ok = detail is null, detail, ms = clock.ElapsedMilliseconds });
    }

    /// <summary>Bắt buộc gọi ở cuối phần test để biết chương trình đã chạy hết.</summary>
    public static void Done()
    {
        Emit(new { t = "done", count = _count });
        Console.Out.Flush();
        Environment.Exit(0);
    }

    static string Describe(Exception ex)
    {
        if (ex is ExpectException) return ex.Message;
        if (ex is TargetInvocationException { InnerException: { } inner }) return Describe(inner);
        var where = ex.StackTrace?.Split('\n').Select(l => l.Trim())
            .FirstOrDefault(l => l.StartsWith("at ") && !l.Contains(" System.") && !l.Contains("at Lab.") && !l.Contains("Program.<"));
        return $"Văng {ex.GetType().Name}: {ex.Message}" + (where is null ? "" : $"\n{where}");
    }

    static void Emit(object payload)
    {
        var line = Tag + JsonSerializer.Serialize(payload, Options);
        lock (Gate) { Console.Out.Flush(); Console.Out.WriteLine(line); Console.Out.Flush(); }
    }

    static readonly JsonSerializerOptions Options = new() { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
}

/// <summary>Một điều kiện trong bài test không đúng.</summary>
public sealed class ExpectException(string message) : Exception(message);

/// <summary>Các phép so sánh dùng trong test của bài lab.</summary>
public static class Expect
{
    public static void True(bool condition, string message) { if (!condition) throw new ExpectException(message); }
    public static void False(bool condition, string message) => True(!condition, message);

    public static void Equal<T>(T expected, T actual, string what)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual))
            throw new ExpectException($"{what}: cần {Show(expected)}, nhận được {Show(actual)}.");
    }

    public static void Sequence<T>(IEnumerable<T> expected, IEnumerable<T>? actual, string what)
    {
        var e = expected.ToList(); var a = actual?.ToList();
        if (a is null || !e.SequenceEqual(a)) throw new ExpectException($"{what}: cần {Show(e)}, nhận được {Show(a)}.");
    }

    public static void AtMost<T>(T limit, T actual, string what) where T : IComparable<T>
        => True(actual.CompareTo(limit) <= 0, $"{what}: tối đa {Show(limit)}, nhận được {Show(actual)}.");

    public static void AtLeast<T>(T minimum, T actual, string what) where T : IComparable<T>
        => True(actual.CompareTo(minimum) >= 0, $"{what}: tối thiểu {Show(minimum)}, nhận được {Show(actual)}.");

    public static void Contains(string part, string? text, string what)
        => True(text is not null && text.Contains(part, StringComparison.Ordinal), $"{what}: cần chứa {Show(part)}, nhận được {Show(text)}.");

    public static T Throws<T>(Action body, string what) where T : Exception
    {
        try { body(); }
        catch (T ex) { return ex; }
        catch (Exception ex) { throw new ExpectException($"{what}: cần {typeof(T).Name}, nhận được {ex.GetType().Name}: {ex.Message}"); }
        throw new ExpectException($"{what}: cần ném {typeof(T).Name} nhưng không có exception nào.");
    }

    public static async Task<T> ThrowsAsync<T>(Func<Task> body, string what) where T : Exception
    {
        try { await body(); }
        catch (T ex) { return ex; }
        catch (Exception ex) { throw new ExpectException($"{what}: cần {typeof(T).Name}, nhận được {ex.GetType().Name}: {ex.Message}"); }
        throw new ExpectException($"{what}: cần ném {typeof(T).Name} nhưng không có exception nào.");
    }

    public static void Fail(string message) => throw new ExpectException(message);

    static string Show(object? value) => value switch
    {
        null => "null",
        string s => "\"" + (s.Length > 160 ? s[..160] + "…" : s) + "\"",
        bool b => b ? "true" : "false",
        IFormattable f => f.ToString(null, CultureInfo.InvariantCulture),
        IEnumerable list => "[" + string.Join(", ", list.Cast<object?>().Take(12).Select(Show)) + (list.Cast<object?>().Skip(12).Any() ? ", …" : "") + "]",
        _ => value.ToString() ?? "",
    };
}

/// <summary>Đo cấp phát và thời gian trong bài lab.</summary>
public static class Measure
{
    /// <summary>Số byte cấp phát trên thread hiện tại, lấy lần nhỏ nhất sau khi đã chạy nháp.</summary>
    public static long Allocated(Action body, int rounds = 3)
    {
        body();
        var best = long.MaxValue;
        for (var i = 0; i < rounds; i++)
        {
            var before = GC.GetAllocatedBytesForCurrentThread();
            body();
            best = Math.Min(best, GC.GetAllocatedBytesForCurrentThread() - before);
        }
        return best;
    }

    public static async Task<TimeSpan> TimeAsync(Func<Task> body)
    {
        var clock = Stopwatch.StartNew();
        await body();
        return clock.Elapsed;
    }

    public static TimeSpan Time(Action body)
    {
        var clock = Stopwatch.StartNew();
        body();
        return clock.Elapsed;
    }
}

/// <summary>Đếm số việc đang chạy cùng lúc, dùng để kiểm giới hạn đồng thời.</summary>
public sealed class Gauge
{
    int _now, _peak, _total;
    public int Peak => Volatile.Read(ref _peak);
    public int Total => Volatile.Read(ref _total);
    public int Now => Volatile.Read(ref _now);

    public IDisposable Enter()
    {
        Interlocked.Increment(ref _total);
        var now = Interlocked.Increment(ref _now);
        int seen;
        while (now > (seen = Volatile.Read(ref _peak)) && Interlocked.CompareExchange(ref _peak, now, seen) != seen) { }
        return new Leave(this);
    }

    sealed class Leave(Gauge owner) : IDisposable
    {
        int _done;
        public void Dispose() { if (Interlocked.Exchange(ref _done, 1) == 0) Interlocked.Decrement(ref owner._now); }
    }
}

static class LabStartup
{
    [System.Runtime.CompilerServices.ModuleInitializer]
    internal static void Init()
    {
        // stdout bị chuyển hướng trên Windows mặc định không phải UTF-8
        Console.OutputEncoding = new UTF8Encoding(false);
        // Tắt dò proxy tự động của Windows: nó làm request đầu tiên tới localhost chậm vài giây
        System.Net.Http.HttpClient.DefaultProxy = new System.Net.WebProxy();
        // Kết quả chấm không phụ thuộc thiết lập vùng của máy (vi-VN in 1,5 thay vì 1.5)
        CultureInfo.CurrentCulture = CultureInfo.DefaultThreadCurrentCulture = CultureInfo.InvariantCulture;
    }
}
