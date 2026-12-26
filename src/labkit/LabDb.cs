// EF Core + SQLite thật cho bài lab: đếm câu SQL, dựng database sạch cho từng tiêu chí.
#nullable enable
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Data.Common;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

/// <summary>Ghi lại mọi câu SQL mà EF Core gửi đi.</summary>
public sealed class SqlLog : DbCommandInterceptor
{
    readonly ConcurrentQueue<string> _commands = new();
    public IReadOnlyList<string> Commands => _commands.ToArray();
    public int Count => _commands.Count;
    public void Clear() { _commands.Clear(); }
    void Add(DbCommand c) { _commands.Enqueue(c.CommandText); }
    public override InterceptionResult<DbDataReader> ReaderExecuting(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r) { Add(c); return r; }
    public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r, CancellationToken t = default) { Add(c); return new(r); }
    public override InterceptionResult<int> NonQueryExecuting(DbCommand c, CommandEventData d, InterceptionResult<int> r) { Add(c); return r; }
    public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<int> r, CancellationToken t = default) { Add(c); return new(r); }
    public override InterceptionResult<object> ScalarExecuting(DbCommand c, CommandEventData d, InterceptionResult<object> r) { Add(c); return r; }
    public override ValueTask<InterceptionResult<object>> ScalarExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<object> r, CancellationToken t = default) { Add(c); return new(r); }
}

/// <summary>Một database SQLite dùng riêng cho một tiêu chí chấm.</summary>
public sealed class LabDb<TContext> : IDisposable where TContext : DbContext
{
    readonly Func<DbContextOptions<TContext>, TContext> _factory;
    readonly DbContextOptions<TContext> _options;
    readonly SqliteConnection? _keepAlive;
    readonly string? _file;
    public SqlLog Sql { get; } = new();

    LabDb(Func<DbContextOptions<TContext>, TContext> factory, bool concurrent)
    {
        _factory = factory;
        var options = new DbContextOptionsBuilder<TContext>().AddInterceptors(Sql).EnableSensitiveDataLogging();
        if (concurrent)
        {
            _file = Path.Combine(Path.GetTempPath(), $"nf-{Guid.NewGuid():N}.db");
            options.UseSqlite($"Data Source={_file};Default Timeout=10;Pooling=False");
        }
        else
        {
            _keepAlive = new SqliteConnection("Data Source=:memory:");
            _keepAlive.Open();
            options.UseSqlite(_keepAlive);
        }
        _options = options.Options;
        using var db = New();
        db.Database.EnsureCreated();
        if (concurrent) db.Database.ExecuteSqlRaw("PRAGMA journal_mode=WAL;");
        Sql.Clear();
    }

    /// <summary>Database trong bộ nhớ, mọi context dùng chung một connection. Dùng khi không cần chạy song song.</summary>
    public static LabDb<TContext> Memory(Func<DbContextOptions<TContext>, TContext> factory) => new(factory, false);

    /// <summary>Database trong file tạm, mỗi context một connection. Dùng cho bài có request đồng thời.</summary>
    public static LabDb<TContext> Concurrent(Func<DbContextOptions<TContext>, TContext> factory) => new(factory, true);

    public DbContextOptions<TContext> Options => _options;
    public TContext New() => _factory(_options);

    /// <summary>Nạp dữ liệu mẫu rồi xóa log SQL để chỉ đếm câu lệnh của người học.</summary>
    public LabDb<TContext> Seed(Action<TContext> seed)
    {
        using (var db = New()) { seed(db); db.SaveChanges(); }
        Sql.Clear();
        return this;
    }

    public T Read<T>(Func<TContext, T> read)
    {
        using var db = New();
        return read(db);
    }

    public void Dispose()
    {
        _keepAlive?.Dispose();
        if (_file is null) return;
        SqliteConnection.ClearAllPools();
        foreach (var f in new[] { _file, _file + "-wal", _file + "-shm" }) try { File.Delete(f); } catch (IOException) { }
    }
}

static class LabDbStartup
{
    [System.Runtime.CompilerServices.ModuleInitializer]
    internal static void Init() => Lab.WarmUp = () => Task.Run(async () =>
    {
        using var lab = LabDb<WarmDb>.Memory(o => new WarmDb(o)).Seed(d => d.Add(new WarmRow { Name = "x" }));
        await using var db = lab.New();
        var row = await db.Rows.Where(r => r.Id > 0).OrderBy(r => r.Id).FirstAsync();
        row.Name = "y";
        await db.SaveChangesAsync();
    }).GetAwaiter().GetResult();

    sealed class WarmRow { public int Id { get; set; } public string Name { get; set; } = ""; }
    sealed class WarmDb(DbContextOptions<WarmDb> o) : DbContext(o) { public DbSet<WarmRow> Rows => Set<WarmRow>(); }
}
