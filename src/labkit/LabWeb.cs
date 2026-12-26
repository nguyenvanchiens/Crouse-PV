// Dựng một app ASP.NET Core thật trên cổng ngẫu nhiên để bài lab gọi bằng HTTP.
#nullable enable
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

public sealed record LogEntry(string Category, LogLevel Level, string Message, Exception? Exception, IReadOnlyDictionary<string, object?> State, IReadOnlyDictionary<string, object?> Scope);

/// <summary>Nơi giữ log trong bộ nhớ để test đọc lại.</summary>
public sealed class LogSink : ILoggerProvider, ISupportExternalScope
{
    public ConcurrentQueue<LogEntry> Entries { get; } = new();
    IExternalScopeProvider _scopes = new LoggerExternalScopeProvider();
    public ILogger CreateLogger(string category) => new Sink(this, category);
    public void SetScopeProvider(IExternalScopeProvider scopes) => _scopes = scopes;
    public void Dispose() { }

    sealed class Sink(LogSink owner, string category) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => owner._scopes.Push(state);
        public bool IsEnabled(LogLevel level) => level != LogLevel.None;
        public void Log<TState>(LogLevel level, EventId id, TState state, Exception? ex, Func<TState, Exception?, string> format)
        {
            var scope = new Dictionary<string, object?>();
            owner._scopes.ForEachScope((s, d) => { foreach (var kv in Pairs(s)) d[kv.Key] = kv.Value; }, scope);
            owner.Entries.Enqueue(new(category, level, format(state, ex), ex, Pairs(state), scope));
        }
        static Dictionary<string, object?> Pairs(object? state) => state is IEnumerable<KeyValuePair<string, object?>> kv
            ? kv.GroupBy(x => x.Key).ToDictionary(g => g.Key, g => g.Last().Value) : [];
    }
}

/// <summary>App đang chạy trong bài lab.</summary>
public sealed class LabWeb : IAsyncDisposable
{
    public WebApplication App { get; }
    public HttpClient Client { get; }
    public LogSink Logs { get; }
    public string Url => Client.BaseAddress!.ToString().TrimEnd('/');

    LabWeb(WebApplication app, HttpClient client, LogSink logs) { App = app; Client = client; Logs = logs; }

    public static async Task<LabWeb> StartAsync(Action<WebApplicationBuilder> services, Action<WebApplication> pipeline, string environment = "Production")
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = environment });
        var logs = new LogSink();
        builder.Logging.ClearProviders();
        builder.Logging.AddProvider(logs);
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        services(builder);
        var app = builder.Build();
        pipeline(app);
        await app.StartAsync();
        var client = new HttpClient(new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false }) { BaseAddress = new Uri(app.Urls.First()) };
        return new(app, client, logs);
    }

    /// <summary>Gửi request và đọc hết phần thân. <paramref name="headers"/> viết dạng "Tên: giá trị".</summary>
    public async Task<LabResponse> SendAsync(string method, string path, string? json = null, params string[] headers)
    {
        using var request = new HttpRequestMessage(new HttpMethod(method), path);
        if (json is not null) request.Content = new StringContent(json, Encoding.UTF8, "application/json");
        foreach (var h in headers) { var i = h.IndexOf(':'); request.Headers.TryAddWithoutValidation(h[..i].Trim(), h[(i + 1)..].Trim()); }
        using var response = await Client.SendAsync(request);
        var all = response.Headers.Concat(response.Content.Headers).ToDictionary(h => h.Key, h => string.Join(", ", h.Value), StringComparer.OrdinalIgnoreCase);
        return new((int)response.StatusCode, await response.Content.ReadAsStringAsync(), all);
    }

    public Task<LabResponse> GetAsync(string path, params string[] headers) => SendAsync("GET", path, null, headers);
    public Task<LabResponse> PostAsync(string path, string json, params string[] headers) => SendAsync("POST", path, json, headers);

    public async ValueTask DisposeAsync()
    {
        Client.Dispose();
        using var stop = new System.Threading.CancellationTokenSource(TimeSpan.FromSeconds(2));
        try { await App.StopAsync(stop.Token); } catch (OperationCanceledException) { }
        await App.DisposeAsync();
    }
}

public sealed record LabResponse(int Status, string Body, IReadOnlyDictionary<string, string> Headers)
{
    public string? Header(string name) => Headers.TryGetValue(name, out var v) ? v : null;
    public System.Text.Json.JsonElement Json() => System.Text.Json.JsonDocument.Parse(Body).RootElement;
}

static class LabWebStartup
{
    [System.Runtime.CompilerServices.ModuleInitializer]
    internal static void Init() => Lab.WarmUp += () => Task.Run(async () =>
    {
        await using var web = await LabWeb.StartAsync(_ => { }, app => app.MapPost("/", (LabWarm body) => body));
        await web.PostAsync("/", "{\"name\":\"x\"}");
    }).GetAwaiter().GetResult();

    sealed record LabWarm(string Name);
}
