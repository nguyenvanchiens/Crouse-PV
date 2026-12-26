// Lời giải tham khảo cho project tổng hợp. Gộp một file để dễ đọc; dự án thật nên tách theo feature.
using System.Diagnostics;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

// Giá trị mặc định chỉ để chạy trên máy học. Ở Production thiếu bí mật thì không được khởi động.
string Secret(string name, string dev) => cfg[name] ?? (builder.Environment.IsDevelopment() ? dev
    : throw new InvalidOperationException($"Thiếu cấu hình {name}"));
var adminKey = Secret("ADMIN_KEY", "capstone-admin");
var paymentSecret = Encoding.UTF8.GetBytes(Secret("PAYMENT_SECRET", "capstone-secret"));
var signingKey = new SymmetricSecurityKey(SHA256.HashData(Encoding.UTF8.GetBytes(Secret("TOKEN_SECRET", "capstone-token-secret"))));

builder.Services.AddDbContext<ShopDb>(o => o.UseSqlite(cfg["DB"] ?? "Data Source=shop.db;Default Timeout=30"));
builder.Services.AddProblemDetails();
builder.Services.Configure<RouteHandlerOptions>(o => o.ThrowOnBadRequest = false);
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new()
    {
        ValidIssuer = "capstone", ValidAudience = "shop", IssuerSigningKey = signingKey,
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256], ClockSkew = TimeSpan.FromSeconds(30),
    };
});
builder.Services.AddAuthorization();
builder.Services.AddHttpClient("sink", c => c.Timeout = TimeSpan.FromSeconds(5));
builder.Services.AddHostedService<OutboxDispatcher>();
builder.Services.AddHealthChecks().AddCheck<DbHealth>("db");
builder.Services.Configure<HostOptions>(o => o.ShutdownTimeout = TimeSpan.FromSeconds(20));

var app = builder.Build();
await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ShopDb>();
    await db.Database.EnsureCreatedAsync();
    await db.Database.ExecuteSqlRawAsync("PRAGMA journal_mode=WAL;");
}

app.Use(async (http, next) =>
{
    var id = http.Request.Headers["X-Correlation-Id"].ToString();
    // Giá trị từ client đi vào log, nên chỉ nhận chuỗi ngắn và ký tự an toàn
    if (id.Length is 0 or > 64 || !id.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_'))
        id = Activity.Current?.TraceId.ToString() ?? Guid.NewGuid().ToString("N");
    http.Response.OnStarting(() => { http.Response.Headers["X-Correlation-Id"] = id; return Task.CompletedTask; });
    using (app.Logger.BeginScope(new Dictionary<string, object> { ["CorrelationId"] = id })) await next();
});
app.UseExceptionHandler(new ExceptionHandlerOptions { StatusCodeSelector = e => e is BadHttpRequestException b ? b.StatusCode : 500 });
app.UseStatusCodePages();
app.UseAuthentication();
app.UseAuthorization();

var instance = Guid.NewGuid().ToString("N");
app.MapGet("/health/live", () => new { status = "ok", instance });
app.MapHealthChecks("/health/ready");

app.MapPost("/login", (Login body) =>
{
    if (string.IsNullOrWhiteSpace(body.CustomerId)) return Invalid("customerId", "Bắt buộc");
    var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
    {
        Issuer = "capstone", Audience = "shop", Expires = DateTime.UtcNow.AddMinutes(30),
        Subject = new ClaimsIdentity([new Claim("sub", body.CustomerId)]),
        SigningCredentials = new(signingKey, SecurityAlgorithms.HmacSha256),
    });
    return Results.Ok(new { token });
});

app.MapPost("/admin/products", async (Product body, HttpRequest http, ShopDb db, CancellationToken ct) =>
{
    var given = Encoding.UTF8.GetBytes(http.Headers["X-Admin-Key"].ToString());
    if (!CryptographicOperations.FixedTimeEquals(given, Encoding.UTF8.GetBytes(adminKey))) return Results.Problem(statusCode: 401);
    if (string.IsNullOrWhiteSpace(body.Sku) || body.Price < 0 || body.Stock < 0) return Invalid("product", "sku bắt buộc, price và stock không âm");
    if (await db.Products.AnyAsync(p => p.Sku == body.Sku, ct)) return Results.Problem("sku đã tồn tại", statusCode: 409);
    db.Products.Add(body);
    await db.SaveChangesAsync(ct);
    return Results.Created($"/products/{body.Sku}", body);
});

app.MapGet("/products/{sku}", async (string sku, ShopDb db, CancellationToken ct) =>
    await db.Products.AsNoTracking().SingleOrDefaultAsync(p => p.Sku == sku, ct) is { } p ? Results.Ok(p) : Results.Problem(statusCode: 404));

var orders = app.MapGroup("/orders").RequireAuthorization();

orders.MapPost("", async (CreateOrder body, HttpRequest http, ClaimsPrincipal user, ShopDb db, CancellationToken ct) =>
{
    var customer = user.FindFirstValue("sub")!;
    var key = http.Headers["Idempotency-Key"].ToString();
    if (key.Length is 0 or > 100) return Invalid("Idempotency-Key", "Bắt buộc, tối đa 100 ký tự");
    if (body.Items is not { Count: > 0 and <= 50 }) return Invalid("items", "Cần từ 1 tới 50 dòng");
    if (body.Items.Any(i => string.IsNullOrWhiteSpace(i.Sku) || i.Quantity is < 1 or > 100)) return Invalid("items", "Mỗi dòng cần sku và quantity từ 1 tới 100");

    // Gộp dòng trùng sku, và xếp cùng một thứ tự để hai đơn không khóa chéo nhau
    var lines = body.Items.GroupBy(i => i.Sku).Select(g => new Line(g.Key, g.Sum(i => i.Quantity))).OrderBy(l => l.Sku, StringComparer.Ordinal).ToList();
    var hash = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(lines)));

    async Task<IResult?> Replay()
    {
        var seen = await db.Orders.AsNoTracking().Include(o => o.Items).SingleOrDefaultAsync(o => o.CustomerId == customer && o.IdempotencyKey == key, ct);
        if (seen is null) return null;
        return seen.RequestHash == hash ? Results.Ok(View(seen)) : Results.Problem("Idempotency-Key này đã dùng cho một yêu cầu khác", statusCode: 422);
    }

    await using var tx = await db.Database.BeginTransactionAsync(ct);
    if (await Replay() is { } earlier) return earlier;

    var order = new Order { Id = Guid.CreateVersion7().ToString("N"), CustomerId = customer, IdempotencyKey = key, RequestHash = hash, CreatedAt = DateTime.UtcNow };
    foreach (var line in lines)
    {
        // Kiểm tra và trừ trong một câu lệnh. 0 dòng bị đổi nghĩa là không đủ hàng; rời hàm thì transaction rollback.
        var changed = await db.Products.Where(p => p.Sku == line.Sku && p.Stock >= line.Quantity)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock - line.Quantity), ct);
        var product = await db.Products.AsNoTracking().SingleOrDefaultAsync(p => p.Sku == line.Sku, ct);
        if (product is null) return Invalid("items", $"Không có sản phẩm {line.Sku}");
        if (changed == 0) return Results.Problem($"Không đủ hàng: {line.Sku}", statusCode: 409);
        order.Items.Add(new OrderItem { Sku = line.Sku, Quantity = line.Quantity, UnitPrice = product.Price });
    }
    order.Total = order.Items.Sum(i => i.UnitPrice * i.Quantity);
    db.Orders.Add(order);
    try { await db.SaveChangesAsync(ct); }
    catch (DbUpdateException)
    {
        // Database cho nhiều transaction ghi song song (PostgreSQL, SQL Server): ràng buộc unique bắt lần gửi trùng tới sát nhau
        await tx.RollbackAsync(ct);
        db.ChangeTracker.Clear();
        if (await Replay() is { } winner) return winner;
        throw;
    }
    await tx.CommitAsync(ct);
    return Results.Created($"/orders/{order.Id}", View(order));
});

orders.MapGet("/{id}", async (string id, ClaimsPrincipal user, ShopDb db, CancellationToken ct) =>
{
    var customer = user.FindFirstValue("sub");
    var order = await db.Orders.AsNoTracking().Include(o => o.Items).SingleOrDefaultAsync(o => o.Id == id && o.CustomerId == customer, ct);
    return order is null ? Results.Problem(statusCode: 404) : Results.Ok(View(order));
});

orders.MapGet("", async (ClaimsPrincipal user, ShopDb db, CancellationToken ct, int limit = 20, string? cursor = null) =>
{
    if (limit is < 1 or > 100) return Invalid("limit", "Từ 1 tới 100");
    var customer = user.FindFirstValue("sub");
    var query = db.Orders.AsNoTracking().Where(o => o.CustomerId == customer);
    // Id là GUID v7, tăng theo thời gian, nên vừa là khóa vừa là con trỏ trang
    if (cursor is not null) query = query.Where(o => string.Compare(o.Id, cursor) < 0);
    var page = await query.OrderByDescending(o => o.Id).Take(limit + 1).Include(o => o.Items).ToListAsync(ct);
    var more = page.Count > limit;
    return Results.Ok(new { items = page.Take(limit).Select(View), nextCursor = more ? page[limit - 1].Id : null });
});

orders.MapPost("/{id}/cancel", async (string id, ClaimsPrincipal user, ShopDb db, CancellationToken ct) =>
{
    var customer = user.FindFirstValue("sub");
    await using var tx = await db.Database.BeginTransactionAsync(ct);
    // Chỉ người đổi được trạng thái mới trả hàng về kho, nên hủy hai lần cùng lúc vẫn chỉ cộng một lần
    var won = await db.Orders.Where(o => o.Id == id && o.CustomerId == customer && o.Status == "pending")
        .ExecuteUpdateAsync(s => s.SetProperty(o => o.Status, "cancelled"), ct);
    var order = await db.Orders.AsNoTracking().Include(o => o.Items).SingleOrDefaultAsync(o => o.Id == id && o.CustomerId == customer, ct);
    if (order is null) return Results.Problem(statusCode: 404);
    if (order.Status != "cancelled") return Results.Problem("Đơn đã thanh toán, không hủy được", statusCode: 409);
    if (won == 1)
        foreach (var i in order.Items.OrderBy(i => i.Sku, StringComparer.Ordinal))
            await db.Products.Where(p => p.Sku == i.Sku).ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock + i.Quantity), ct);
    await tx.CommitAsync(ct);
    return Results.Ok(View(order));
});

app.MapPost("/webhooks/payments", async (HttpRequest http, ShopDb db, CancellationToken ct) =>
{
    // Chữ ký tính trên byte gốc. Đọc thành object rồi ghi lại JSON sẽ ra chuỗi khác.
    using var buffer = new MemoryStream();
    await http.Body.CopyToAsync(buffer, ct);
    var raw = buffer.ToArray();
    var expected = "sha256=" + Convert.ToHexStringLower(HMACSHA256.HashData(paymentSecret, raw));
    if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(http.Headers["X-Signature"].ToString()))) return Results.Problem(statusCode: 401);

    Payment? body;
    try { body = JsonSerializer.Deserialize<Payment>(raw, JsonSerializerOptions.Web); } catch (JsonException) { return Invalid("body", "JSON không hợp lệ"); }
    if (body is null || string.IsNullOrEmpty(body.EventId) || string.IsNullOrEmpty(body.OrderId)) return Invalid("body", "Cần eventId và orderId");

    await using var tx = await db.Database.BeginTransactionAsync(ct);
    if (await db.PaymentEvents.AnyAsync(e => e.EventId == body.EventId, ct)) return Results.Ok(new { duplicate = true });
    var order = await db.Orders.SingleOrDefaultAsync(o => o.Id == body.OrderId, ct);
    if (order is null) return Results.Problem(statusCode: 404);
    if (order.Total != body.Amount) return Results.Problem("Số tiền không khớp đơn hàng", statusCode: 422);

    var (status, type) = order.Status switch
    {
        "pending" => ("paid", "OrderPaid"),
        "cancelled" => ("refund_required", "RefundRequired"),
        _ => (order.Status, null),
    };
    order.Status = status;
    db.PaymentEvents.Add(new PaymentEvent { EventId = body.EventId, OrderId = order.Id });
    // Event nằm cùng transaction với trạng thái đơn: hoặc cả hai được lưu, hoặc không gì cả
    if (type is not null) db.Outbox.Add(new OutboxMessage { Id = Guid.CreateVersion7().ToString("N"), Type = type, OrderId = order.Id, OccurredAt = DateTime.UtcNow, NextAttemptAt = DateTime.UtcNow });
    await db.SaveChangesAsync(ct);
    await tx.CommitAsync(ct);
    return Results.Ok(new { duplicate = false });
});

app.Run();

static IResult Invalid(string field, string message) => Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
static object View(Order o) => new { id = o.Id, status = o.Status, total = o.Total, createdAt = o.CreatedAt, items = o.Items.Select(i => new { sku = i.Sku, quantity = i.Quantity, unitPrice = i.UnitPrice }) };

record Login(string? CustomerId);
record Line(string Sku, int Quantity);
record CreateOrder(List<Line>? Items);
record Payment(string EventId, string OrderId, long Amount);

class Product { public string Sku { get; set; } = ""; public string Name { get; set; } = ""; public long Price { get; set; } public int Stock { get; set; } }
class Order
{
    public string Id { get; set; } = ""; public string CustomerId { get; set; } = ""; public string Status { get; set; } = "pending";
    public long Total { get; set; } public string IdempotencyKey { get; set; } = ""; public string RequestHash { get; set; } = "";
    public DateTime CreatedAt { get; set; } public List<OrderItem> Items { get; set; } = [];
}
class OrderItem { public int Id { get; set; } public string Sku { get; set; } = ""; public int Quantity { get; set; } public long UnitPrice { get; set; } }
class PaymentEvent { public string EventId { get; set; } = ""; public string OrderId { get; set; } = ""; }
class OutboxMessage
{
    public string Id { get; set; } = ""; public string Type { get; set; } = ""; public string OrderId { get; set; } = "";
    public DateTime OccurredAt { get; set; } public DateTime? SentAt { get; set; } public int Attempts { get; set; } public DateTime NextAttemptAt { get; set; }
}

class ShopDb(DbContextOptions<ShopDb> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<PaymentEvent> PaymentEvents => Set<PaymentEvent>();
    public DbSet<OutboxMessage> Outbox => Set<OutboxMessage>();

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<Product>(e => { e.HasKey(p => p.Sku); e.ToTable(t => t.HasCheckConstraint("CK_Stock", "Stock >= 0")); });
        m.Entity<Order>(e => { e.HasIndex(o => new { o.CustomerId, o.IdempotencyKey }).IsUnique(); e.HasIndex(o => new { o.CustomerId, o.Id }); });
        m.Entity<PaymentEvent>().HasKey(p => p.EventId);
        m.Entity<OutboxMessage>().HasIndex(o => new { o.SentAt, o.NextAttemptAt });
    }
}

class DbHealth(ShopDb db) : Microsoft.Extensions.Diagnostics.HealthChecks.IHealthCheck
{
    public async Task<Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult> CheckHealthAsync(Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckContext context, CancellationToken ct = default) =>
        await db.Database.CanConnectAsync(ct) ? new(Microsoft.Extensions.Diagnostics.HealthChecks.HealthStatus.Healthy) : new(Microsoft.Extensions.Diagnostics.HealthChecks.HealthStatus.Unhealthy);
}

/// <summary>Gửi event từ outbox. Chết giữa chừng thì lần khởi động sau gửi tiếp; nơi nhận có thể thấy trùng nên dùng id để loại.</summary>
class OutboxDispatcher(IServiceScopeFactory scopes, IHttpClientFactory clients, IConfiguration cfg, ILogger<OutboxDispatcher> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        var url = cfg["EVENT_SINK_URL"] ?? "http://localhost:5099/events";
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(500));
        while (await timer.WaitForNextTickAsync(stop))
        {
            try { await SendBatch(url, stop); }
            catch (Exception e) when (e is not OperationCanceledException) { log.LogError(e, "Outbox dispatch failed"); }
        }
    }

    async Task SendBatch(string url, CancellationToken stop)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ShopDb>();
        var now = DateTime.UtcNow;
        var batch = await db.Outbox.Where(m => m.SentAt == null && m.NextAttemptAt <= now).OrderBy(m => m.Id).Take(20).ToListAsync(stop);
        foreach (var m in batch)
        {
            var ok = false;
            try
            {
                using var response = await clients.CreateClient("sink").PostAsJsonAsync(url, new { id = m.Id, type = m.Type, orderId = m.OrderId, occurredAt = m.OccurredAt }, stop);
                ok = response.IsSuccessStatusCode;
            }
            catch (Exception e) when (e is HttpRequestException or TaskCanceledException && !stop.IsCancellationRequested) { }
            m.Attempts++;
            if (ok) m.SentAt = DateTime.UtcNow;
            else
            {
                m.NextAttemptAt = DateTime.UtcNow.AddSeconds(Math.Min(10, Math.Pow(2, Math.Min(m.Attempts - 1, 6))));
                log.LogWarning("Event {EventId} not delivered, attempt {Attempt}", m.Id, m.Attempts);
            }
            await db.SaveChangesAsync(stop);
        }
    }
}
