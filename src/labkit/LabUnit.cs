// Bản rút gọn của xUnit để người học viết test ngay trong app.
// Cú pháp trùng với xUnit nên chép sang một project xUnit thật là chạy được.
#nullable enable
using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;

namespace Xunit
{
    [AttributeUsage(AttributeTargets.Method)] public class FactAttribute : Attribute { public string? DisplayName { get; set; } }
    [AttributeUsage(AttributeTargets.Method)] public sealed class TheoryAttribute : FactAttribute { }
    [AttributeUsage(AttributeTargets.Method, AllowMultiple = true)]
    public sealed class InlineDataAttribute(params object?[]? data) : Attribute { public object?[] Data { get; } = data ?? [null]; }

    public interface IClassFixture<TFixture> where TFixture : class { }
    public interface IAsyncLifetime { Task InitializeAsync(); Task DisposeAsync(); }

    public sealed class XunitException(string message) : Exception(message);

    public static class Assert
    {
        public static void True(bool condition, string? message = null) { if (!condition) throw new XunitException(message ?? "Assert.True() Failure"); }
        public static void False(bool condition, string? message = null) { if (condition) throw new XunitException(message ?? "Assert.False() Failure"); }
        public static void Equal<T>(T expected, T actual)
        {
            if (expected is IEnumerable e && actual is IEnumerable a && expected is not string)
            { if (e.Cast<object?>().SequenceEqual(a.Cast<object?>())) return; }
            else if (EqualityComparer<T>.Default.Equals(expected, actual)) return;
            throw new XunitException($"Assert.Equal() Failure: Expected: {expected} Actual: {actual}");
        }
        public static void Equal(double expected, double actual, int precision) => Equal(Math.Round(expected, precision), Math.Round(actual, precision));
        public static void NotEqual<T>(T expected, T actual) { if (EqualityComparer<T>.Default.Equals(expected, actual)) throw new XunitException($"Assert.NotEqual() Failure: {actual}"); }
        public static void Null(object? value) { if (value is not null) throw new XunitException("Assert.Null() Failure"); }
        public static void NotNull(object? value) { if (value is null) throw new XunitException("Assert.NotNull() Failure"); }
        public static void Same(object? expected, object? actual) { if (!ReferenceEquals(expected, actual)) throw new XunitException("Assert.Same() Failure"); }
        public static void Empty(IEnumerable values) { if (values.Cast<object?>().Any()) throw new XunitException("Assert.Empty() Failure"); }
        public static void NotEmpty(IEnumerable values) { if (!values.Cast<object?>().Any()) throw new XunitException("Assert.NotEmpty() Failure"); }
        public static T Single<T>(IEnumerable<T> values) { var l = values.ToList(); if (l.Count != 1) throw new XunitException($"Assert.Single() Failure: có {l.Count} phần tử"); return l[0]; }
        public static void Contains<T>(T expected, IEnumerable<T> values) { if (!values.Contains(expected)) throw new XunitException($"Assert.Contains() Failure: {expected}"); }
        public static void Contains(string expected, string? actual) { if (actual is null || !actual.Contains(expected, StringComparison.Ordinal)) throw new XunitException($"Assert.Contains() Failure: {expected}"); }
        public static void DoesNotContain<T>(T expected, IEnumerable<T> values) { if (values.Contains(expected)) throw new XunitException($"Assert.DoesNotContain() Failure: {expected}"); }
        public static void DoesNotContain(string expected, string? actual) { if (actual is not null && actual.Contains(expected, StringComparison.Ordinal)) throw new XunitException($"Assert.DoesNotContain() Failure: {expected}"); }
        public static void InRange<T>(T actual, T low, T high) where T : IComparable<T> { if (actual.CompareTo(low) < 0 || actual.CompareTo(high) > 0) throw new XunitException($"Assert.InRange() Failure: {actual} không nằm trong [{low}, {high}]"); }
        public static T IsType<T>(object? value) { if (value?.GetType() != typeof(T)) throw new XunitException($"Assert.IsType() Failure: {value?.GetType().Name ?? "null"}"); return (T)value!; }

        public static T Throws<T>(Action body) where T : Exception
        {
            try { body(); } catch (Exception ex) { return ex.GetType() == typeof(T) ? (T)ex : throw new XunitException($"Assert.Throws() Failure: cần {typeof(T).Name}, nhận được {ex.GetType().Name}"); }
            throw new XunitException($"Assert.Throws() Failure: không có {typeof(T).Name}");
        }
        public static async Task<T> ThrowsAsync<T>(Func<Task> body) where T : Exception
        {
            try { await body(); } catch (Exception ex) { return ex.GetType() == typeof(T) ? (T)ex : throw new XunitException($"Assert.ThrowsAsync() Failure: cần {typeof(T).Name}, nhận được {ex.GetType().Name}"); }
            throw new XunitException($"Assert.ThrowsAsync() Failure: không có {typeof(T).Name}");
        }
    }
}

/// <summary>Kết quả chạy một test mà người học viết.</summary>
public sealed record UnitResult(string Name, bool Passed, string? Error);

/// <summary>Chạy các class test của người học theo đúng vòng đời của xUnit: mỗi test một instance mới.</summary>
public static class MiniUnit
{
    /// <param name="fixtures">Đối tượng truyền vào constructor theo kiểu tham số (ví dụ lớp cần kiểm).</param>
    public static List<UnitResult> Run(Type testClass, params object[] fixtures)
    {
        var results = new List<UnitResult>();
        foreach (var method in testClass.GetMethods(BindingFlags.Public | BindingFlags.Instance).Where(m => m.GetCustomAttribute<Xunit.FactAttribute>() is not null))
        {
            var rows = method.GetCustomAttributes<Xunit.InlineDataAttribute>().Select(a => a.Data).ToList();
            if (rows.Count == 0) rows.Add([]);
            foreach (var row in rows)
            {
                var name = method.Name + (row.Length == 0 ? "" : $"({string.Join(", ", row.Select(v => v ?? "null"))})");
                try { RunOne(testClass, method, row, fixtures).GetAwaiter().GetResult(); results.Add(new(name, true, null)); }
                catch (Exception ex) { var e = ex is TargetInvocationException { InnerException: { } i } ? i : ex; results.Add(new(name, false, $"{e.GetType().Name}: {e.Message}")); }
            }
        }
        return results;
    }

    static async Task RunOne(Type testClass, MethodInfo method, object?[] row, object[] fixtures)
    {
        var ctor = testClass.GetConstructors().OrderByDescending(c => c.GetParameters().Length).First();
        var args = ctor.GetParameters().Select(p => fixtures.FirstOrDefault(p.ParameterType.IsInstanceOfType)
            ?? throw new InvalidOperationException($"Constructor của {testClass.Name} cần {p.ParameterType.Name} mà bài lab không cung cấp.")).ToArray();
        var instance = ctor.Invoke(args);
        try
        {
            if (instance is Xunit.IAsyncLifetime start) await start.InitializeAsync();
            var ps = method.GetParameters();
            var values = row.Select((v, i) => v is null || ps[i].ParameterType.IsInstanceOfType(v) ? v : Convert.ChangeType(v, Nullable.GetUnderlyingType(ps[i].ParameterType) ?? ps[i].ParameterType)).ToArray();
            if (method.Invoke(instance, values) is Task task) await task;
        }
        finally
        {
            if (instance is Xunit.IAsyncLifetime end) await end.DisposeAsync();
            if (instance is IAsyncDisposable a) await a.DisposeAsync(); else (instance as IDisposable)?.Dispose();
        }
    }
}
