const cs = String.raw;

export default {
  level: "middle",
  topic: "efcore",
  goal: "Viết phần lưu dữ liệu vẫn đúng khi lỗi chen vào giữa, khi hai người ghi cùng lúc, khi file có nửa triệu dòng, và không giữ connection lâu hơn mức cần thiết.",
  before: [
    "Biết change tracker theo dõi entity thế nào và `AsNoTracking` để làm gì (module EF Core của chặng Junior).",
    "Biết một `DbContext` không dùng được cho hai việc song song (module EF Core của chặng Junior, bài cuối).",
    "Đọc được câu SQL có `WHERE`, `JOIN` và hiểu unique index (module SQL của chặng Fresher).",
  ],
  primer: {
    title: "Nền cần có: transaction, connection và nguồn sự thật",
    sections: [
      {
        h: "Transaction: tất cả hoặc không gì cả",
        p: [
          "Transaction gom nhiều câu lệnh thành một khối. `COMMIT` thì mọi thay đổi cùng có hiệu lực. `ROLLBACK`, mất kết nối hay process chết trước khi commit thì coi như chưa có gì xảy ra.",
          "Trong lúc mở, transaction giữ **khóa** trên những dòng nó đã sửa và giữ luôn một **connection**. Người khác muốn sửa đúng dòng đó phải chờ. Vì vậy transaction phải ngắn, tính bằng mili giây.",
        ],
      },
      {
        h: "SaveChanges đã có sẵn transaction",
        p: ["Mỗi lần gọi `SaveChanges` là một transaction riêng, trừ khi bạn đã tự mở transaction trước đó. Mọi thay đổi trong **một** lần gọi cùng thành công hoặc cùng thất bại. Hai lần gọi là hai transaction không liên quan gì nhau."],
      },
      {
        h: "Connection đi mượn từ pool",
        p: [
          "Mở một kết nối thật tới database tốn vài lượt đi về trên mạng và bước đăng nhập, nên ADO.NET giữ sẵn một pool. Mở connection là mượn, `Dispose` là trả lại, kết nối thật vẫn còn đó cho người sau.",
          "EF Core tự mượn ngay trước khi chạy câu lệnh và trả ngay sau đó. Khi bạn mở transaction, nó phải giữ connection từ `BeginTransaction` tới lúc commit hoặc rollback.",
        ],
      },
      {
        h: "Ba trạng thái entity cần nhớ",
        table: {
          head: ["Trạng thái", "Nghĩa là", "SaveChanges làm gì"],
          rows: [
            ["`Added`", "Mới, chưa có trong database", "`INSERT`, xong thì chuyển sang `Unchanged`"],
            ["`Modified` / `Deleted`", "Đã có, đang chờ sửa hoặc xóa", "`UPDATE` hoặc `DELETE`"],
            ["`Unchanged`", "Khớp với database, **vẫn đang bị theo dõi**", "Không làm gì, nhưng vẫn tốn RAM và công so sánh"],
          ],
        },
      },
      {
        h: "Ràng buộc trong database mới là nguồn sự thật",
        p: ["Kiểm tra trong C# rồi mới ghi luôn có một khoảng hở: giữa lúc kiểm và lúc ghi, người khác kịp ghi trước. Unique index, foreign key và check constraint không có khoảng hở đó, vì database kiểm ngay trong lúc ghi. Code C# kiểm tra để báo lỗi đẹp, database kiểm tra để dữ liệu đúng."],
      },
    ],
    more: { t: "Transaction trong EF Core", u: "https://learn.microsoft.com/ef/core/saving/transactions" },
  },

  lessons: {
    "m-transaction": {
      can: "Gom nhiều bước ghi thành một khối tất cả hoặc không gì cả, và chạy lại được khối đó khi mất kết nối mà không ghi thiếu hay ghi đôi.",
      master: ["M1", "M2"],
      minutes: 60,
      sections: [
        {
          h: "Vì sao có đơn mà không có chi tiết",
          p: [
            "Đoạn code gọi `SaveChangesAsync` hai lần, tức là hai transaction. Lần đầu commit xong đơn hàng. Lần sau lỗi thì chỉ phần chi tiết bị rollback, đơn hàng đã nằm trong database rồi.",
            "Lỗi này hiếm khi thấy lúc phát triển vì lần lưu thứ hai gần như luôn thành công. Trên production, timeout, deadlock hay pod bị tắt đúng khe giữa hai lần lưu là đủ.",
          ],
        },
        {
          h: "Chọn cách gom",
          table: {
            head: ["Tình huống", "Cách làm"],
            rows: [
              ["Chỉ thêm, sửa, xóa entity", "Gắn qua navigation, gọi `SaveChangesAsync` **một** lần. EF tự chèn đơn trước, lấy Id, gán khóa ngoại cho chi tiết"],
              ["Có `ExecuteUpdateAsync`, `ExecuteDeleteAsync` hoặc SQL viết tay", "Mở transaction. Các lệnh này chạy ngay lập tức, không chờ `SaveChanges`"],
              ["Cần gọi sang hệ thống khác", "Đừng gom. Ghi vào database trước, gửi đi sau khi commit"],
            ],
          },
        },
        {
          h: "Bật retry thì phải gói lại cả khối",
          p: [
            "`EnableRetryOnFailure` cho EF chạy lại khi gặp lỗi tạm thời như mất kết nối. Với một lần `SaveChanges`, EF tự lo được. Với transaction do bạn mở, EF không biết phải chạy lại từ đâu, nên nó ném `InvalidOperationException`: “does not support user-initiated transactions”.",
            "Cách đúng là đưa **cả khối**, từ mở transaction tới commit, vào `CreateExecutionStrategy().ExecuteAsync(...)`. Lỗi tạm thời ở bất kỳ câu lệnh nào thì chạy lại từ đầu khối.",
          ],
        },
        {
          h: "Bẫy: chạy lại lần hai mà không ghi gì",
          p: [
            "Lần chạy đầu gọi `SaveChanges` xong rồi mới lỗi. Database rollback, nhưng change tracker không rollback theo: entity đã chuyển sang `Unchanged`. Lần chạy lại, `SaveChanges` thấy không có gì để lưu. Commit thành công, không có exception, và đơn hàng **không tồn tại**.",
            "Vì vậy trong khối retry: gọi `db.ChangeTracker.Clear()` ở đầu và tạo entity mới bên trong khối, không mang entity từ ngoài vào.",
          ],
          code: cs`await strategy.ExecuteAsync(async () =>
{
    db.ChangeTracker.Clear();            // bỏ trạng thái của lần chạy trước
    await using var tx = await db.Database.BeginTransactionAsync(ct);
    db.Orders.Add(BuildOrder(input));    // entity mới cho mỗi lần chạy
    await db.SaveChangesAsync(ct);
    await tx.CommitAsync(ct);
});`,
        },
        {
          h: "Việc ở ngoài database",
          p: [
            "Email, tin nhắn, lời gọi HTTP không rollback được. Đặt trong khối retry thì chúng chạy nhiều lần. Đặt trước commit thì khách nhận email của một đơn không tồn tại. Đặt trong transaction thì khóa và connection bị giữ suốt thời gian chờ mạng.",
            "Chỗ đúng là **sau** khi commit. Khi đó còn một khe nhỏ: commit xong, chưa kịp gửi thì process chết. Muốn kín khe này cần outbox, bài đầu của module Distributed ở chặng Senior.",
          ],
        },
      ],
      fix: {
        title: "Một lần lưu là đủ cho đơn hàng và chi tiết",
        code: cs`// Trước: hai transaction rời nhau
db.Orders.Add(order);
await db.SaveChangesAsync();
foreach (var i in items) db.OrderItems.Add(new OrderItem(order.Id, i));
await db.SaveChangesAsync();

// Sau: một transaction, EF tự điền OrderId
foreach (var i in items) order.Items.Add(new OrderItem(i));
db.Orders.Add(order);
await db.SaveChangesAsync();`,
        why: ["Không cần `BeginTransaction`, không cần `CreateExecutionStrategy`. EF tự mở transaction và tự chạy lại khi bật retry. Chỉ mở transaction bằng tay khi cách này không đủ."],
      },
      mistakes: [
        { wrong: "Bọc `try/catch` quanh lần lưu thứ hai rồi tự xóa đơn hàng khi lỗi.", right: "Lệnh xóa cũng có thể lỗi, và process chết thì không có `catch` nào chạy. Để database rollback giúp bạn." },
        { wrong: "Mở transaction rồi gọi API thanh toán, xong mới commit.", right: "Lưu trạng thái “chờ thanh toán”, commit, gọi API, rồi mở transaction ngắn thứ hai để ghi kết quả." },
        { wrong: "Gặp lỗi “does not support user-initiated transactions” liền tắt retry.", right: "Đưa cả khối vào `CreateExecutionStrategy().ExecuteAsync`. Tắt retry là trả lại lỗi 500 mỗi lần database chuyển máy." },
      ],
      followUp: "Không. Transaction của database chỉ quản được dữ liệu trong database đó; service kia có dữ liệu riêng và không rollback theo bạn. Giữ transaction trong lúc gọi HTTP còn giữ khóa và connection suốt thời gian chờ. Hãy tách thành các bước có trạng thái: lưu đơn “chờ xử lý” rồi commit, gọi service kia kèm một idempotency key để gọi lại không bị tính hai lần, rồi lưu kết quả bằng transaction thứ hai. Bước nào thất bại thì có hành động bù, ví dụ hoàn tiền hay trả lại tồn kho. Mẫu này gọi là saga, và outbox giúp bước gửi đi không bị mất; cả hai có ở chặng Senior.",
      practice: [
        {
          type: "csharp",
          title: "Phiếu nhập kho nửa vời",
          minutes: 35,
          requires: "ef",
          brief: [
            "Thủ kho lập phiếu nhập: tạo phiếu, thêm các dòng hàng, cộng tồn kho, rồi báo cho kế toán. Thỉnh thoảng tồn kho đã cộng mà phiếu không có dòng nào, hoặc kế toán nhận thông báo của một phiếu không tồn tại.",
            "Production bật retry. Lab mô phỏng bằng `RetryOnTransient`: gặp `TransientDbException` thì chạy lại.",
            "Sửa `PostAsync` để:",
            "- Lỗi ở **bất kỳ câu lệnh nào** cũng không để lại phiếu, dòng hàng hay tồn kho dở dang.",
            "- Lỗi tạm thời thì tự chạy lại, kết quả đúng như chạy một lần.",
            "- Chỉ báo kế toán khi phiếu đã nằm chắc trong database, đúng một lần cho mỗi phiếu.",
            "- Vẫn cộng tồn bằng `ExecuteUpdateAsync`, vì nhiều thủ kho cùng nhập một mặt hàng.",
          ],
          given: cs`using Microsoft.EntityFrameworkCore.Storage;

public class StockItem { public string Sku { get; set; } = ""; public int OnHand { get; set; } }

public class Receipt
{
    public int Id { get; set; }
    public string Supplier { get; set; } = "";
    public List<ReceiptLine> Lines { get; } = new();
}

public class ReceiptLine
{
    public int Id { get; set; }
    public int ReceiptId { get; set; }
    public string Sku { get; set; } = "";
    public int Qty { get; set; }
}

public record LineInput(string Sku, int Qty);

public interface INotifier { void ReceiptPosted(int receiptId); }

public class WarehouseDb(DbContextOptions<WarehouseDb> options) : DbContext(options)
{
    public DbSet<StockItem> Stock => Set<StockItem>();
    public DbSet<Receipt> Receipts => Set<Receipt>();
    public DbSet<ReceiptLine> ReceiptLines => Set<ReceiptLine>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<StockItem>().HasKey(s => s.Sku);
        model.Entity<ReceiptLine>().HasOne<StockItem>().WithMany().HasForeignKey(l => l.Sku);
    }

    // Tương đương EnableRetryOnFailure của SQL Server
    protected override void OnConfiguring(DbContextOptionsBuilder builder) =>
        builder.UseSqlite(o => o.ExecutionStrategy(d => new RetryOnTransient(d)));
}

public class TransientDbException() : Exception("Mất kết nối tạm thời");

public class RetryOnTransient(ExecutionStrategyDependencies d) : ExecutionStrategy(d, maxRetryCount: 3, maxRetryDelay: TimeSpan.FromMilliseconds(1))
{
    protected override bool ShouldRetryOn(Exception ex) => ex is TransientDbException;
}
`,
          starter: cs`public class ReceivingService(WarehouseDb db, INotifier notifier)
{
    public async Task<int> PostAsync(string supplier, IReadOnlyList<LineInput> lines)
    {
        var receipt = new Receipt { Supplier = supplier };
        db.Receipts.Add(receipt);
        await db.SaveChangesAsync();

        foreach (var line in lines)
        {
            db.ReceiptLines.Add(new ReceiptLine { ReceiptId = receipt.Id, Sku = line.Sku, Qty = line.Qty });
            await db.Stock.Where(s => s.Sku == line.Sku)
                .ExecuteUpdateAsync(set => set.SetProperty(s => s.OnHand, s => s.OnHand + line.Qty));
        }

        notifier.ReceiptPosted(receipt.Id);
        await db.SaveChangesAsync();
        return receipt.Id;
    }
}
`,
          tests: cs`using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

LineInput[] lines = [new("GAO", 10), new("MUOI", 5)];

// Chạy PostAsync một lần trên database sạch, có thể kèm một lỗi ở câu lệnh thứ failAt (0 là không lỗi, -1 là lỗi lúc commit)
async Task<Outcome> Post(int failAt, Exception? error, LineInput[]? input = null)
{
    var fault = new Fault(failAt, error);
    using var lab = LabDb<WarehouseDb>.Memory(o => new FaultyDb(o, fault))
        .Seed(d => d.AddRange(new StockItem { Sku = "GAO", OnHand = 100 }, new StockItem { Sku = "MUOI", OnHand = 100 }));
    var notifier = new CountingNotifier();
    Exception? thrown = null;
    var id = 0;
    using (var db = lab.New())
    {
        fault.Arm();
        try { id = await new ReceivingService(db, notifier).PostAsync("NCC Miền Nam", input ?? lines); }
        catch (Exception ex) { thrown = ex; }
        fault.Disarm();
    }
    var sql = lab.Sql.Commands.ToList();
    return lab.Read(d => new Outcome(thrown, id, d.Receipts.Count(), d.ReceiptLines.Count(),
        d.Stock.Single(s => s.Sku == "GAO").OnHand, d.Stock.Single(s => s.Sku == "MUOI").OnHand, notifier.Ids, fault.Fired, sql));
}

void ExpectAll(Outcome o, string when)
{
    if (o.Thrown is not null) Expect.Fail($"{when}: văng {o.Thrown.GetType().Name}: {o.Thrown.Message}");
    Expect.Equal(1, o.Receipts, $"{when}, số phiếu");
    Expect.Equal(2, o.Lines, $"{when}, số dòng hàng");
    Expect.Equal(110, o.Rice, $"{when}, tồn GAO");
    Expect.Equal(105, o.Salt, $"{when}, tồn MUOI");
    Expect.Sequence([o.Id], o.Notified, $"{when}, các phiếu đã báo kế toán");
}

void ExpectNothing(Outcome o, string when)
{
    Expect.True(o.Thrown is not null, $"{when}: người gọi phải biết là đã thất bại");
    Expect.Equal(0, o.Receipts, $"{when}, số phiếu");
    Expect.Equal(0, o.Lines, $"{when}, số dòng hàng");
    Expect.Equal(100, o.Rice, $"{when}, tồn GAO");
    Expect.Equal(100, o.Salt, $"{when}, tồn MUOI");
    Expect.Equal(0, o.Notified.Count, $"{when}, số thông báo cho kế toán");
}

Lab.Check("Không có lỗi thì đủ phiếu, dòng hàng, tồn kho và một thông báo",
    "Luồng bình thường. Nếu tiêu chí này văng 'does not support user-initiated transactions' thì transaction của bạn đang nằm ngoài CreateExecutionStrategy().ExecuteAsync.",
    async () => ExpectAll(await Post(0, null), "chạy bình thường"));

Lab.Check("Mặt hàng không tồn tại thì không để lại gì",
    "GAO được cộng tồn trước khi database phát hiện mã lạ. ExecuteUpdateAsync chạy ngay, không chờ SaveChanges, nên phải nằm chung một transaction với phần còn lại.",
    async () => ExpectNothing(await Post(0, null, [new("GAO", 10), new("KHONG-CO", 1)]), "mã lạ"));

Lab.Check("Lỗi ở bất kỳ câu lệnh nào cũng không để lại gì",
    "Test này làm hỏng lần lượt câu lệnh thứ 1, thứ 2, thứ 3… Có một câu nằm ngoài transaction là sẽ lộ.",
    async () =>
    {
        for (var n = 1; n < 30; n++)
        {
            var o = await Post(n, new IOException("đứt cáp"));
            if (!o.Fired) { Expect.AtLeast(3, n, "số câu lệnh đã thử làm hỏng"); ExpectAll(o, "không còn câu nào để hỏng"); return; }
            ExpectNothing(o, $"hỏng ở câu lệnh thứ {n}");
        }
    });

Lab.Check("Lỗi đúng lúc commit thì không báo kế toán",
    "Trước khi CommitAsync trả về thì chưa có gì là chắc chắn. Thông báo phải nằm sau commit.",
    async () =>
    {
        var o = await Post(-1, new IOException("đứt cáp lúc commit"));
        ExpectNothing(o, "hỏng lúc commit");
    });

Lab.Check("Lỗi tạm thời ở bất kỳ đâu thì tự chạy lại, kết quả đúng một lần",
    "Nếu số phiếu là 0 mà không có exception: sau lần chạy đầu, entity đã thành Unchanged nên lần sau SaveChanges không lưu gì. Gọi ChangeTracker.Clear() và tạo Receipt mới bên trong khối. Nếu thông báo bị gửi hai lần: nó đang nằm trong khối được chạy lại.",
    async () =>
    {
        for (var n = 1; n < 30; n++)
        {
            var o = await Post(n, new TransientDbException());
            ExpectAll(o, $"lỗi tạm thời ở câu lệnh thứ {n}");
            if (!o.Fired) break;
        }
        ExpectAll(await Post(-1, new TransientDbException()), "lỗi tạm thời lúc commit");
    });

Lab.Check("Tồn kho được cộng ngay trong câu UPDATE",
    "Đọc tồn lên, cộng trong C# rồi ghi lại thì hai thủ kho cùng nhập sẽ có một người mất số. Để database tự cộng: OnHand = OnHand + số nhập.",
    async () => Expect.True((await Post(0, null)).Sql.Any(c => c.Contains("UPDATE") && c.Contains("\"OnHand\" + ")), "Không thấy câu UPDATE nào cộng trực tiếp trên OnHand"));

Lab.Done();

record Outcome(Exception? Thrown, int Id, int Receipts, int Lines, int Rice, int Salt, List<int> Notified, bool Fired, List<string> Sql);

sealed class CountingNotifier : INotifier { public List<int> Ids { get; } = new(); public void ReceiptPosted(int id) => Ids.Add(id); }

// Chen một lỗi duy nhất vào câu lệnh thứ failAt, hoặc vào lúc commit khi failAt = -1
sealed class Fault(int failAt, Exception? error) : DbCommandInterceptor, IDbTransactionInterceptor
{
    bool _armed; int _seen;
    public bool Fired { get; private set; }
    public void Arm() => _armed = true;
    public void Disarm() => _armed = false;
    void Hit() { if (_armed && !Fired && ++_seen == failAt) { Fired = true; throw error!; } }
    void HitCommit() { if (_armed && !Fired && failAt == -1) { Fired = true; throw error!; } }

    public override InterceptionResult<DbDataReader> ReaderExecuting(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r) { Hit(); return r; }
    public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r, CancellationToken t = default) { Hit(); return new(r); }
    public override InterceptionResult<int> NonQueryExecuting(DbCommand c, CommandEventData d, InterceptionResult<int> r) { Hit(); return r; }
    public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<int> r, CancellationToken t = default) { Hit(); return new(r); }
    public InterceptionResult TransactionCommitting(DbTransaction x, TransactionEventData d, InterceptionResult r) { HitCommit(); return r; }
    public ValueTask<InterceptionResult> TransactionCommittingAsync(DbTransaction x, TransactionEventData d, InterceptionResult r, CancellationToken t = default) { HitCommit(); return new(r); }
}

sealed class FaultyDb(DbContextOptions<WarehouseDb> o, Fault fault) : WarehouseDb(o)
{
    protected override void OnConfiguring(DbContextOptionsBuilder b) { base.OnConfiguring(b); b.AddInterceptors(fault); }
}
`,
          solution: cs`public class ReceivingService(WarehouseDb db, INotifier notifier)
{
    public async Task<int> PostAsync(string supplier, IReadOnlyList<LineInput> lines)
    {
        var strategy = db.Database.CreateExecutionStrategy();
        var id = await strategy.ExecuteAsync(async () =>
        {
            // Mỗi lần chạy bắt đầu từ trạng thái sạch
            db.ChangeTracker.Clear();
            await using var tx = await db.Database.BeginTransactionAsync();

            var receipt = new Receipt { Supplier = supplier };
            foreach (var line in lines)
                receipt.Lines.Add(new ReceiptLine { Sku = line.Sku, Qty = line.Qty });
            db.Receipts.Add(receipt);
            await db.SaveChangesAsync();

            foreach (var line in lines)
                await db.Stock.Where(s => s.Sku == line.Sku)
                    .ExecuteUpdateAsync(set => set.SetProperty(s => s.OnHand, s => s.OnHand + line.Qty));

            await tx.CommitAsync();
            return receipt.Id;
        });

        // Đã commit: từ đây phiếu chắc chắn tồn tại, và đoạn này không bị chạy lại
        notifier.ReceiptPosted(id);
        return id;
    }
}
`,
          hints: [
            "Có hai loại lệnh ghi ở đây: `SaveChangesAsync` và `ExecuteUpdateAsync`. Lệnh thứ hai không chờ lệnh thứ nhất, nên cần một transaction do bạn mở.",
            "Khung cần viết: `strategy.ExecuteAsync(async () => { Clear; BeginTransaction; tạo mới Receipt; SaveChanges; ExecuteUpdate; Commit; return id; })`, rồi báo kế toán ở **ngoài** khung đó.",
          ],
          debrief: "Còn một trường hợp hiếm mà lab không thử: database đã commit xong nhưng kết nối đứt trước khi câu trả lời về tới bạn. Strategy tưởng là lỗi và chạy lại, tạo ra phiếu thứ hai. Cách chặn là cho mỗi phiếu một mã do phía gọi tạo và đặt unique index trên mã đó. Bài idempotency ở module API nói kỹ chuyện này.",
        },
      ],
      recall: [
        {
          q: "Đoạn này chạy trên database không bật retry. `SaveChangesAsync` ném lỗi. Kết quả trong database?",
          code: cs`await db.Carts.Where(c => c.UserId == id).ExecuteDeleteAsync();
db.Orders.Add(order);
await db.SaveChangesAsync();`,
          options: [
            { t: "Giỏ hàng đã mất, đơn hàng không có", ok: true, why: "`ExecuteDeleteAsync` gửi lệnh `DELETE` và commit ngay. `SaveChanges` là một transaction khác, lỗi của nó không kéo lệnh xóa quay lại." },
            { t: "Giỏ hàng còn, đơn hàng không có", why: "Chỉ đúng nếu cả hai nằm trong một transaction do bạn mở." },
            { t: "Cả hai lệnh cùng được hoãn tới SaveChanges", why: "`ExecuteDeleteAsync` không đi qua change tracker và không chờ `SaveChanges`." },
            { t: "Đơn hàng có, giỏ hàng còn nguyên", why: "`SaveChanges` lỗi thì đơn hàng không được ghi." },
          ],
        },
        {
          q: "Bật retry xong, một API thỉnh thoảng trả 200 nhưng dữ liệu không có trong database. Nguyên nhân dễ gặp nhất?",
          options: [
            { t: "Entity được `Add` ở ngoài khối retry", ok: true, why: "Sau lần chạy đầu, entity đã là `Unchanged`. Transaction rollback nhưng tracker thì không, nên lần sau `SaveChanges` không thấy việc gì để làm." },
            { t: "Strategy hết số lần thử nên bỏ qua lỗi", why: "Hết số lần thử thì nó ném `RetryLimitExceededException`, API sẽ trả lỗi chứ không phải 200." },
            { t: "`CommitAsync` chạy nền nên chưa kịp ghi", why: "`await CommitAsync()` chỉ xong khi database đã xác nhận." },
            { t: "Database tự rollback sau khi đã commit", why: "Commit xong là bền vững. Database không tự rút lại." },
          ],
        },
      ],
    },

    "m-soft-delete": {
      can: "Thiết kế xóa mềm mà ràng buộc trong database hiểu cùng nghĩa với code, và xử lý đúng khi hai người đăng ký cùng một giá trị cùng lúc.",
      master: ["M1", "M2"],
      minutes: 55,
      sections: [
        {
          h: "EF và database nhìn thấy hai bảng khác nhau",
          p: [
            "`HasQueryFilter` là lớp lọc chỉ có trong EF: mỗi query LINQ tới `User` được thêm `WHERE IsDeleted = 0`. Unique index thì nằm trong database và tính **mọi** dòng, kể cả dòng đã xóa mềm.",
            "Vì vậy `AnyAsync` nói “chưa có”, còn `INSERT` báo trùng. Cả hai đều đúng theo dữ liệu mà mình thấy.",
          ],
        },
        {
          h: "Unique chỉ trên dòng còn hiệu lực",
          p: ["Nói cho database cùng một luật: chỉ cấm trùng giữa các dòng chưa xóa. Đây là **filtered index** (SQL Server) hay **partial index** (PostgreSQL, SQLite)."],
          code: cs`model.Entity<User>()
    .HasIndex(u => u.Email)
    .IsUnique()
    .HasFilter("[IsDeleted] = 0");        // SQL Server
    // .HasFilter("\"IsDeleted\" = false") // PostgreSQL`,
          after: ["Chuỗi trong `HasFilter` là SQL thật của từng database, EF không dịch giúp bạn. MySQL không có loại index này."],
        },
        {
          h: "Kiểm tra trùng vẫn còn hở",
          p: [
            "Hai request đăng ký cùng email tới cùng lúc: cả hai cùng `AnyAsync`, cùng thấy chưa có, cùng `INSERT`. Unique index chặn được người thứ hai, nhưng nếu bạn không bắt lỗi thì người đó nhận 500.",
            "Bắt `DbUpdateException`, kiểm tra **đúng mã lỗi trùng khóa**, rồi trả 409. Các lỗi khác như cột bắt buộc bị null phải để đi tiếp. SQL Server dùng mã 2601 và 2627, PostgreSQL dùng `23505`, SQLite dùng mã mở rộng 2067.",
          ],
        },
        {
          h: "Gom việc xóa mềm về một chỗ",
          p: ["Viết `IsDeleted = true` ở hai mươi service thì sớm muộn có người gọi `Remove` thật. Để `SaveChanges` đổi trạng thái `Deleted` thành `Modified`: mọi lệnh `Remove` trong hệ thống tự thành xóa mềm."],
          code: cs`foreach (var e in ChangeTracker.Entries<User>().Where(e => e.State == EntityState.Deleted))
{
    e.State = EntityState.Modified;
    e.Entity.IsDeleted = true;
}`,
          after: ["Đoạn này nằm trong `SaveChangesInterceptor` hoặc trong override của `SaveChanges`. `ExecuteDeleteAsync` không đi qua đây và sẽ xóa thật."],
        },
        {
          h: "Ba bẫy của query filter",
          list: [
            "**`IgnoreQueryFilters()` bỏ mọi filter**, kể cả filter theo khách thuê (tenant). EF Core 10 cho đặt tên: `HasQueryFilter(\"SoftDelete\", …)` rồi `IgnoreQueryFilters([\"SoftDelete\"])` chỉ bỏ đúng cái đó. Trước bản 10, gọi `HasQueryFilter` lần hai là ghi đè lần đầu.",
            "**Navigation bắt buộc.** `Order.User` là bắt buộc và user đã xóa mềm thì `Include(o => o.User)` dùng `INNER JOIN`: đơn hàng biến mất khỏi báo cáo doanh thu.",
            "**Context còn giữ entity lỗi.** Sau `DbUpdateException`, entity vẫn ở trạng thái `Added`. Lần `SaveChanges` sau trên cùng context sẽ thử lại nó và lỗi tiếp.",
          ],
          p: ["Ba lỗi này không hiện ra trong test chỉ có vài dòng dữ liệu đẹp."],
        },
      ],
      fix: {
        title: "Để database quyết định, code chỉ dịch lỗi ra câu trả lời",
        code: cs`db.Users.Add(user);
try
{
    await db.SaveChangesAsync(ct);
    return Results.Created($"/users/{user.Id}", null);
}
catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 2601 or 2627 })
{
    return Results.Conflict("Email này đã được đăng ký.");
}`,
        why: [
          "Mệnh đề `when` chỉ bắt đúng lỗi trùng khóa. Lỗi khác đi tiếp lên middleware và vào log.",
          "Có thể giữ `AnyAsync` ở trước để báo lỗi sớm, nhưng tính đúng đắn không được dựa vào nó.",
        ],
      },
      mistakes: [
        { wrong: "Bỏ unique index cho đỡ lỗi, chỉ kiểm tra bằng `AnyAsync`.", right: "Giữ index, thêm điều kiện lọc. Không có index thì hai request cùng lúc tạo ra hai tài khoản trùng email." },
        { wrong: "`catch (DbUpdateException) { return Conflict(); }`", right: "Chỉ bắt mã lỗi trùng khóa. Nếu không, lỗi thiếu cột bắt buộc cũng bị báo là “đã tồn tại” và không ai biết mà sửa." },
        { wrong: "Đổi email của dòng đã xóa thành `an@x.com_deleted_1` để né index.", right: "Cách này làm hỏng dữ liệu gốc và khó khôi phục. Partial index giải quyết đúng gốc mà không đụng tới dữ liệu." },
      ],
      followUp: "Soft delete một mình không đáp ứng được: dữ liệu vẫn còn nguyên, chỉ bị ẩn đi. Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 cho người dùng quyền yêu cầu xóa, và Nghị định 356/2025/NĐ-CP (Điều 5) đặt thời hạn thực hiện là 20 ngày, 30 ngày khi phải phối hợp với bên xử lý hoặc bên thứ ba. Thiết kế hai giai đoạn: xóa mềm ngay để ẩn khỏi hệ thống và cho khôi phục, rồi một job định kỳ xóa hẳn hoặc khử nhận dạng (thay tên, email, số điện thoại) trước hạn. Dữ liệu phải giữ theo luật khác như hóa đơn thì tách khỏi thông tin cá nhân. Nhớ cả bản sao: log, cache, kho phân tích, file backup, bên thứ ba. Ghi lại lúc nhận yêu cầu và lúc xóa xong để chứng minh. Con số cụ thể cho từng loại dữ liệu cần phòng pháp chế xác nhận.",
      sources: [
        { t: "Nghị định 356/2025/NĐ-CP (bản đăng lại)", u: "https://ketoananpha.vn/nghi-dinh-356-2025-nd-cp" },
      ],
      practice: [
        {
          type: "csharp",
          title: "Vé gửi xe tháng: hủy rồi không mua lại được",
          minutes: 30,
          requires: "ef",
          brief: [
            "Bãi xe bán vé tháng theo biển số. Mỗi biển số chỉ có **một** vé còn hiệu lực. Khách hủy vé rồi mua lại thì gặp lỗi 500, và đôi khi hai quầy cùng bán cho một xe thì một quầy cũng gặp lỗi 500.",
            "Sửa `ParkingDb` và `PassService`:",
            "- `Remove` một vé ở bất kỳ đâu trong hệ thống đều là xóa mềm: dòng dữ liệu còn, `DeletedAt` được ghi giờ UTC.",
            "- Hủy rồi thì mua lại được, bao nhiêu lần cũng được.",
            "- Hai quầy bán cùng lúc: một quầy nhận `Created`, quầy kia nhận `AlreadyExists`. Quầy kia bán tiếp cho xe khác bằng chính context đó vẫn bình thường.",
            "- Lỗi khác, ví dụ thiếu tên chủ xe, không được báo thành `AlreadyExists`.",
            "- `HistoryAsync` trả về mọi vé của biển số, kể cả vé đã hủy, vé cũ đứng trước.",
          ],
          given: cs`using Microsoft.Data.Sqlite;

public class MonthlyPass
{
    public int Id { get; set; }
    public string Plate { get; set; } = "";
    public string Owner { get; set; } = "";
    public DateTime? DeletedAt { get; set; }
}

public enum RegisterResult { Created, AlreadyExists }

public static class DbErrors
{
    // SQL Server: SqlException.Number 2601, 2627. PostgreSQL: SqlState 23505.
    public static bool IsUniqueViolation(DbUpdateException ex) =>
        ex.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 };
}
`,
          starter: cs`public class ParkingDb(DbContextOptions<ParkingDb> options) : DbContext(options)
{
    public DbSet<MonthlyPass> Passes => Set<MonthlyPass>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<MonthlyPass>().HasQueryFilter(p => p.DeletedAt == null);
        model.Entity<MonthlyPass>().HasIndex(p => p.Plate).IsUnique();
    }
}

public class PassService(ParkingDb db)
{
    public async Task<RegisterResult> RegisterAsync(string plate, string owner)
    {
        if (await db.Passes.AnyAsync(p => p.Plate == plate)) return RegisterResult.AlreadyExists;
        db.Passes.Add(new MonthlyPass { Plate = plate, Owner = owner });
        await db.SaveChangesAsync();
        return RegisterResult.Created;
    }

    public async Task<bool> CancelAsync(string plate)
    {
        var pass = await db.Passes.FirstOrDefaultAsync(p => p.Plate == plate);
        if (pass is null) return false;
        pass.DeletedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return true;
    }

    public Task<List<MonthlyPass>> HistoryAsync(string plate) =>
        db.Passes.Where(p => p.Plate == plate).ToListAsync();
}
`,
          tests: cs`static async Task<RegisterResult> Register(LabDb<ParkingDb> lab, string plate, string owner = "An")
{
    await using var db = lab.New();
    return await new PassService(db).RegisterAsync(plate, owner);
}

static async Task<bool> Cancel(LabDb<ParkingDb> lab, string plate)
{
    await using var db = lab.New();
    return await new PassService(db).CancelAsync(plate);
}

Lab.Check("Mỗi biển số chỉ có một vé còn hiệu lực",
    "Bán vé thứ hai cho xe đang có vé phải trả về AlreadyExists, không ném lỗi.",
    async () =>
    {
        using var lab = LabDb<ParkingDb>.Memory(o => new ParkingDb(o));
        Expect.Equal(RegisterResult.Created, await Register(lab, "59A-123.45"), "lần đầu");
        Expect.Equal(RegisterResult.AlreadyExists, await Register(lab, "59A-123.45"), "lần hai");
        Expect.Equal(RegisterResult.Created, await Register(lab, "51B-678.90"), "xe khác");
    });

Lab.Check("Hủy rồi mua lại được nhiều lần",
    "Unique index đang tính cả dòng đã xóa mềm. Thêm HasFilter để index chỉ tính dòng có DeletedAt là null.",
    async () =>
    {
        using var lab = LabDb<ParkingDb>.Memory(o => new ParkingDb(o));
        for (var i = 1; i <= 3; i++)
        {
            Expect.Equal(RegisterResult.Created, await Register(lab, "59A-123.45"), $"lần mua thứ {i}");
            Expect.True(await Cancel(lab, "59A-123.45"), $"lần hủy thứ {i} phải thành công");
        }
        Expect.False(await Cancel(lab, "59A-123.45"), "Không còn vé để hủy");
        Expect.Equal(3, lab.Read(d => d.Passes.IgnoreQueryFilters().Count()), "số dòng còn trong bảng");
    });

Lab.Check("Remove ở bất kỳ đâu cũng là xóa mềm",
    "Trang quản trị gọi thẳng db.Passes.Remove(...). Đổi trạng thái Deleted thành Modified ở một chỗ chung: override SaveChanges (cả bản đồng bộ lẫn bất đồng bộ) hoặc dùng SaveChangesInterceptor.",
    async () =>
    {
        using var lab = LabDb<ParkingDb>.Memory(o => new ParkingDb(o)).Seed(d => d.AddRange(
            new MonthlyPass { Plate = "A", Owner = "An" }, new MonthlyPass { Plate = "B", Owner = "Bình" }));
        await using (var db = lab.New()) { db.Remove(db.Passes.Single(p => p.Plate == "A")); await db.SaveChangesAsync(); }
        using (var db = lab.New()) { db.Remove(db.Passes.Single(p => p.Plate == "B")); db.SaveChanges(); }
        var rows = lab.Read(d => d.Passes.IgnoreQueryFilters().ToList());
        Expect.Equal(2, rows.Count, "số dòng còn trong bảng");
        Expect.True(rows.All(r => r.DeletedAt is { } at && Math.Abs((DateTime.UtcNow - at).TotalMinutes) < 5), "DeletedAt phải là giờ UTC lúc xóa");
        Expect.Equal(0, lab.Read(d => d.Passes.Count()), "số vé còn hiệu lực");
    });

Lab.Check("Hai quầy bán cùng lúc: một Created, một AlreadyExists",
    "Test giữ cả hai quầy lại sau bước AnyAsync, nên cả hai đều thấy chưa có vé. Chỉ unique index chặn được. Bắt DbUpdateException đúng loại trùng khóa rồi trả về AlreadyExists.",
    async () =>
    {
        for (var round = 0; round < 5; round++)
        {
            var meet = new Meeting(2);
            using var lab = LabDb<ParkingDb>.Concurrent(o => new RacingDb(o, meet));
            meet.Open = true;
            var results = await Task.WhenAll(Task.Run(() => Register(lab, "59A-1")), Task.Run(() => Register(lab, "59A-1")));
            Expect.Sequence([RegisterResult.Created, RegisterResult.AlreadyExists], results.Order(), "kết quả của hai quầy");
            Expect.Equal(1, lab.Read(d => d.Passes.Count(p => p.Plate == "59A-1")), "số vé còn hiệu lực");
        }
    });

Lab.Check("Quầy bị trùng bán tiếp cho xe khác được",
    "Sau DbUpdateException, vé lỗi vẫn ở trạng thái Added trong context. Lần SaveChanges sau sẽ thử lưu lại nó và lỗi tiếp. Gỡ nó khỏi context trước khi trả về.",
    async () =>
    {
        var meet = new Meeting(2);
        using var lab = LabDb<ParkingDb>.Concurrent(o => new RacingDb(o, meet));
        meet.Open = true;
        async Task<RegisterResult> Counter(string next)
        {
            await using var db = lab.New();
            var service = new PassService(db);
            await service.RegisterAsync("59A-1", "An");
            return await service.RegisterAsync(next, "Bình");
        }
        var second = await Task.WhenAll(Task.Run(() => Counter("X")), Task.Run(() => Counter("Y")));
        Expect.Sequence([RegisterResult.Created, RegisterResult.Created], second, "kết quả bán vé cho xe tiếp theo");
    });

Lab.Check("Lỗi khác không bị báo là trùng",
    "Bắt mọi DbUpdateException rồi trả về AlreadyExists sẽ giấu luôn lỗi thiếu dữ liệu. Thêm điều kiện when.",
    async () =>
    {
        using var lab = LabDb<ParkingDb>.Memory(o => new ParkingDb(o));
        await Expect.ThrowsAsync<DbUpdateException>(() => Register(lab, "59A-9", null!), "đăng ký thiếu tên chủ xe");
    });

Lab.Check("Lịch sử có cả vé đã hủy",
    "Query filter đang ẩn vé đã hủy. Chỗ này cần nhìn thấy chúng, nên bỏ filter một cách có chủ đích và sắp theo thứ tự tạo.",
    async () =>
    {
        using var lab = LabDb<ParkingDb>.Memory(o => new ParkingDb(o));
        await Register(lab, "59A-1", "An"); await Cancel(lab, "59A-1"); await Register(lab, "59A-1", "Bình"); await Register(lab, "Z", "Chi");
        await using var db = lab.New();
        var history = await new PassService(db).HistoryAsync("59A-1");
        Expect.Sequence(["An", "Bình"], history.Select(p => p.Owner), "chủ xe theo thứ tự");
        Expect.True(history[0].DeletedAt is not null && history[1].DeletedAt is null, "Vé đầu đã hủy, vé sau còn hiệu lực");
    });

Lab.Done();

// Giữ n người lại cho tới khi đủ mặt, tối đa 3 giây. Chỉ giữ ở lần gặp đầu tiên.
sealed class Meeting(int n)
{
    readonly TaskCompletionSource _all = new(TaskCreationOptions.RunContinuationsAsynchronously);
    int _here;
    public bool Open;
    public async Task ArriveAsync()
    {
        if (!Open) return;
        if (Interlocked.Increment(ref _here) >= n) _all.TrySetResult();
        await Task.WhenAny(_all.Task, Task.Delay(3000));
        _all.TrySetResult();
    }
}

sealed class RacingDb(DbContextOptions<ParkingDb> o, Meeting meet) : ParkingDb(o)
{
    public override async Task<int> SaveChangesAsync(bool accept, CancellationToken ct = default)
    {
        await meet.ArriveAsync();
        return await base.SaveChangesAsync(accept, ct);
    }
}
`,
          solution: cs`public class ParkingDb(DbContextOptions<ParkingDb> options) : DbContext(options)
{
    public DbSet<MonthlyPass> Passes => Set<MonthlyPass>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<MonthlyPass>().HasQueryFilter(p => p.DeletedAt == null);
        // Chỉ cấm trùng giữa các vé còn hiệu lực
        model.Entity<MonthlyPass>().HasIndex(p => p.Plate).IsUnique().HasFilter("\"DeletedAt\" IS NULL");
    }

    // Mọi bản SaveChanges khác đều đi qua hai method này
    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        TurnDeletesIntoSoftDeletes();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        TurnDeletesIntoSoftDeletes();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    private void TurnDeletesIntoSoftDeletes()
    {
        foreach (var entry in ChangeTracker.Entries<MonthlyPass>().Where(e => e.State == EntityState.Deleted))
        {
            entry.State = EntityState.Modified;
            entry.Entity.DeletedAt = DateTime.UtcNow;
        }
    }
}

public class PassService(ParkingDb db)
{
    public async Task<RegisterResult> RegisterAsync(string plate, string owner)
    {
        // Kiểm tra sớm cho nhẹ, không dựa vào nó để đảm bảo đúng
        if (await db.Passes.AnyAsync(p => p.Plate == plate)) return RegisterResult.AlreadyExists;

        var pass = new MonthlyPass { Plate = plate, Owner = owner };
        db.Passes.Add(pass);
        try
        {
            await db.SaveChangesAsync();
            return RegisterResult.Created;
        }
        catch (DbUpdateException ex) when (DbErrors.IsUniqueViolation(ex))
        {
            db.Entry(pass).State = EntityState.Detached;   // để context dùng tiếp được
            return RegisterResult.AlreadyExists;
        }
    }

    public async Task<bool> CancelAsync(string plate)
    {
        var pass = await db.Passes.FirstOrDefaultAsync(p => p.Plate == plate);
        if (pass is null) return false;
        db.Passes.Remove(pass);
        await db.SaveChangesAsync();
        return true;
    }

    public Task<List<MonthlyPass>> HistoryAsync(string plate) =>
        db.Passes.IgnoreQueryFilters().Where(p => p.Plate == plate).OrderBy(p => p.Id).ToListAsync();
}
`,
          hints: [
            "Bắt đầu từ index: `HasFilter` nhận một điều kiện SQL, ở đây là `\"DeletedAt\" IS NULL`. Sau đó override `SaveChanges(bool)` và `SaveChangesAsync(bool, CancellationToken)`, các bản khác đều gọi về hai bản này.",
            "`catch (DbUpdateException ex) when (DbErrors.IsUniqueViolation(ex))`, và trước khi trả về hãy đặt `db.Entry(pass).State = EntityState.Detached`.",
          ],
          debrief: "`AnyAsync` ở đầu hàm giờ chỉ để tiết kiệm một lần ghi hỏng. Thử xóa nó đi: mọi tiêu chí vẫn đạt. Đó là cách kiểm tra xem tính đúng đắn của bạn đang dựa vào database hay dựa vào may mắn.",
        },
      ],
      recall: [
        {
          q: "Báo cáo doanh thu thiếu đơn của những khách đã xóa tài khoản. `Order.Customer` là bắt buộc, `Customer` có query filter xóa mềm. Vì sao?",
          options: [
            { t: "`Include` khách bắt buộc sinh `INNER JOIN` với phần khách chưa xóa", ok: true, why: "Khách bị lọc mất thì đơn không ghép được với ai, và `INNER JOIN` bỏ luôn dòng đơn." },
            { t: "Query filter của `Customer` tự áp dụng cho cả bảng `Order`", why: "Filter chỉ gắn với đúng kiểu đã khai báo. Đơn mất là do phép join." },
            { t: "Xóa mềm khách đã kéo theo xóa đơn bằng cascade", why: "Xóa mềm là một lệnh `UPDATE`. Database không chạy cascade delete." },
            { t: "Change tracker còn giữ bản cũ của khách hàng", why: "Query báo cáo đọc từ database. Dữ liệu cũ trong tracker không làm mất dòng." },
          ],
        },
        {
          q: "Bảng `Coupons` có partial unique index trên `Code` với điều kiện chưa xóa. Service vẫn cần làm gì khi tạo coupon?",
          options: [
            { t: "Bắt lỗi trùng khóa từ database và trả 409", ok: true, why: "Index đảm bảo dữ liệu đúng, còn phần dịch lỗi thành câu trả lời dễ hiểu là việc của bạn." },
            { t: "Mở transaction rồi `AnyAsync` trước khi thêm", why: "Ở mức cô lập mặc định của SQL Server, hai transaction vẫn cùng đọc thấy “chưa có”. Vẫn phải xử lý lỗi trùng." },
            { t: "Không cần gì, EF tự chuyển lỗi trùng thành 409", why: "EF ném `DbUpdateException`. Không ai xử lý thì API trả 500." },
            { t: "Gọi `IgnoreQueryFilters` để tìm cả coupon đã xóa", why: "Coupon đã xóa không còn chặn việc tạo mới, nên tìm chúng không giúp gì." },
          ],
        },
      ],
    },

    "m-bulk-import": {
      can: "Nhập hàng trăm nghìn dòng với bộ nhớ và tốc độ đi ngang từ đầu tới cuối, và chạy lại được khi job chết giữa chừng.",
      master: ["M1", "M2"],
      minutes: 50,
      sections: [
        {
          h: "Lưu xong, EF vẫn nhớ",
          p: [
            "Sau `SaveChanges`, entity chuyển từ `Added` sang `Unchanged` và **vẫn nằm trong change tracker**, kèm một bản chụp giá trị gốc để so sánh. Một `DbContext` sống suốt job giữ cả 500.000 entity trong RAM.",
            "Tệ hơn, mỗi lần `SaveChanges` gọi `DetectChanges`, tức là đi so từng entity đang theo dõi với bản chụp của nó. Lô thứ 200 phải soi 200.000 entity chỉ để lưu 1.000 dòng mới. Mỗi lô chậm hơn lô trước, tổng chi phí tăng theo bình phương.",
          ],
          table: {
            head: ["Entity đang theo dõi sẵn", "Lưu thêm 1.000 dòng, đo thử trên SQLite trong RAM"],
            rows: [["0", "khoảng 130 ms"], ["20.000", "khoảng 180 ms"], ["100.000", "khoảng 320 ms"]],
          },
          after: ["Con số cụ thể tùy máy và tùy số cột. Điều cần nhìn là chi phí tăng trong khi lượng dữ liệu mới không đổi."],
        },
        {
          h: "Chia lô chỉ có ích khi xả tracker",
          p: [
            "Tạo `DbContext` mới cho mỗi lô (qua `IDbContextFactory`) hoặc gọi `ChangeTracker.Clear()` sau mỗi lô. Cách đầu sạch hơn: lô này lỗi không để lại rác cho lô sau.",
            "Nguồn dữ liệu cũng phải đọc theo luồng. `File.ReadAllLines` hay `ToList()` kéo cả file vào RAM trước khi lô đầu tiên được lưu. `rows.Chunk(1000)` trên một `IEnumerable` đọc từng dòng chỉ giữ một lô.",
          ],
        },
        {
          h: "Job sẽ chết giữa chừng",
          p: [
            "Job chạy 40 phút thì sớm muộn cũng gặp deploy, mất kết nối hoặc hết bộ nhớ. Câu hỏi là chạy lại thì sao: chèn đôi, hay bắt đầu lại từ dòng đang dở?",
            "Lưu **tiến độ cùng transaction với dữ liệu**. Bản ghi “file X đã xong 12.000 dòng” nằm trong cùng lần `SaveChanges` với 1.000 dòng cuối. Hoặc cả hai cùng có, hoặc cả hai cùng không, nên tiến độ không bao giờ nói dối. Lưu tiến độ riêng, trước hay sau, đều có một khe để sai.",
          ],
        },
        {
          h: "Khi nào bỏ EF",
          table: {
            head: ["Lượng dữ liệu", "Nên dùng"],
            rows: [
              ["Vài nghìn tới vài chục nghìn dòng", "EF Core, chia lô, xả tracker. EF tự gộp nhiều lệnh vào một lượt gửi (SQL Server tối đa 42 lệnh mỗi lượt)"],
              ["Hàng trăm nghìn dòng trở lên", "`SqlBulkCopy` (SQL Server), `COPY` (PostgreSQL) vào bảng tạm, rồi một câu `INSERT … SELECT` hoặc `MERGE` sang bảng chính"],
              ["Sửa hàng loạt theo cùng một công thức", "`ExecuteUpdateAsync`, không kéo dữ liệu về"],
            ],
          },
          after: ["Đưa qua bảng tạm còn cho bạn một chỗ để kiểm tra dữ liệu bằng SQL trước khi đụng tới bảng thật."],
        },
      ],
      fix: {
        title: "Mỗi lô một context",
        code: cs`foreach (var batch in ReadCsv(file).Chunk(1000))   // ReadCsv dùng yield return, đọc tới đâu trả tới đó
{
    await using var db = await _factory.CreateDbContextAsync(ct);
    db.Customers.AddRange(batch.Select(Map));
    await db.SaveChangesAsync(ct);
}`,
        why: [
          "Context cũ bị bỏ sau mỗi lô nên RAM và thời gian mỗi lô đi ngang.",
          "`ChangeTracker.AutoDetectChangesEnabled = false` giúp bỏ bước so sánh, nhưng 500.000 entity vẫn nằm trong RAM. Nó không thay được việc xả tracker.",
        ],
      },
      mistakes: [
        { wrong: "Gọi `SaveChangesAsync` sau từng dòng cho chắc.", right: "Mỗi lần gọi là một transaction và một lượt đi về database. 500.000 lượt, mỗi lượt 2 ms, đã là gần 17 phút chỉ để chờ mạng." },
        { wrong: "Bọc cả file 500.000 dòng trong một transaction cho an toàn.", right: "Khóa bị giữ hàng chục phút, log của database phình to, lỗi ở dòng cuối là mất hết. Transaction theo lô cộng với tiến độ lưu cùng lô." },
        { wrong: "Job chết thì xóa hết dữ liệu vừa nhập rồi chạy lại từ đầu.", right: "Thiết kế để chạy lại lúc nào cũng an toàn. Lúc 3 giờ sáng không ai nhớ chắc phải xóa những dòng nào." },
      ],
      followUp: "Có ba cách. Một là chép vào bảng tạm kèm một khóa tạm do bạn đánh số, rồi dùng `MERGE … OUTPUT inserted.Id, src.TempKey` để lấy bảng ánh xạ từ khóa tạm sang Id thật, sau đó chèn bảng con qua ánh xạ đó. `INSERT … OUTPUT` thường không trả được cột của nguồn nên người ta dùng `MERGE`. Hai là xin trước một dải số từ `SEQUENCE` rồi tự gán Id trước khi chép, bảng cha và con chép độc lập. Ba là để ứng dụng tự tạo khóa, ví dụ `Guid.CreateVersion7()` từ .NET 9; giá trị tăng dần theo thời gian, nhưng SQL Server sắp xếp `uniqueidentifier` theo thứ tự byte riêng nên hãy đo độ phân mảnh index trước khi chọn.",
      practice: [
        {
          type: "csharp",
          title: "Nhập khách hàng, chết lúc nào cũng chạy tiếp được",
          minutes: 25,
          requires: "ef",
          brief: [
            "Job đêm nhập khách hàng từ file. Code đã chia lô 500 nhưng RAM vẫn tăng dần. Tệ hơn, hôm qua server khởi động lại giữa chừng, chạy lại thì hàng nghìn khách bị chèn đôi.",
            "Sửa `CustomerImporter.RunAsync` để:",
            "- Lúc nào cũng chỉ theo dõi tối đa 600 entity, dù file dài bao nhiêu.",
            "- Đọc file tới đâu lưu tới đó, mỗi lô 500 dòng. Không kéo cả file vào RAM, cũng không lưu từng dòng.",
            "- Job chết ở bất kỳ lúc nào, chạy lại với cùng tên file và cùng nội dung thì kết quả cuối cùng đủ và không trùng. Bảng `ImportProgress` có sẵn để bạn dùng.",
            "- Trả về số dòng đã thêm **trong lần chạy này**.",
            "Email có thể trùng một cách hợp lệ (hai người dùng chung), nên không dựa vào email để chống trùng.",
          ],
          given: cs`using System.ComponentModel.DataAnnotations;

public class Customer { public int Id { get; set; } public string Email { get; set; } = ""; public string Name { get; set; } = ""; }

public class ImportProgress
{
    [Key] public string FileName { get; set; } = "";
    public int LinesDone { get; set; }
}

public record CustomerRow(string Email, string Name);

public class CrmDb(DbContextOptions<CrmDb> options) : DbContext(options)
{
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<ImportProgress> Progress => Set<ImportProgress>();
}
`,
          starter: cs`public class CustomerImporter(Func<CrmDb> newDb)
{
    private const int BatchSize = 500;

    public async Task<int> RunAsync(string fileName, IEnumerable<CustomerRow> rows)
    {
        await using var db = newDb();
        var added = 0;
        foreach (var row in rows)
        {
            db.Customers.Add(new Customer { Email = row.Email, Name = row.Name });
            if (++added % BatchSize == 0) await db.SaveChangesAsync();
        }
        await db.SaveChangesAsync();
        return added;
    }
}
`,
          tests: cs`static IEnumerable<CustomerRow> CsvOf(int n) { for (var i = 1; i <= n; i++) yield return new($"khach{i % 1000}@x.vn", "Khách " + i); }

static LabDb<CrmDb> NewLab(Watch watch) => LabDb<CrmDb>.Memory(o => new WatchedDb(o, watch));

static void ExpectExact(LabDb<CrmDb> lab, int n, string when)
{
    var names = lab.Read(d => d.Customers.Select(c => c.Name).ToList());
    Expect.Equal(n, names.Count, $"{when}, số khách trong bảng");
    Expect.Equal(n, names.Distinct().Count(), $"{when}, số khách khác nhau");
}

Lab.Check("Nhập đủ, kể cả lô cuối không tròn",
    "1.234 dòng là hai lô đầy và một lô 234 dòng. Email trùng nhau là hợp lệ trong bài này.",
    async () =>
    {
        using var lab = NewLab(new Watch());
        Expect.Equal(1234, await new CustomerImporter(lab.New).RunAsync("a.csv", CsvOf(1234)), "số dòng trả về");
        ExpectExact(lab, 1234, "sau khi nhập");
    });

Lab.Check("Không bao giờ theo dõi quá 600 entity",
    "SaveChanges xong, entity chuyển sang Unchanged nhưng vẫn bị theo dõi. Tạo DbContext mới cho mỗi lô hoặc gọi ChangeTracker.Clear().",
    async () =>
    {
        var watch = new Watch();
        using var lab = NewLab(watch);
        await new CustomerImporter(lab.New).RunAsync("a.csv", CsvOf(4000));
        Expect.AtMost(600, watch.PeakTracked, "số entity đang theo dõi, lúc cao nhất");
    });

Lab.Check("Lưu theo lô, đọc tới đâu lưu tới đó",
    "Lưu từng dòng là hàng nghìn transaction. Còn ToList() cả file thì với 5 triệu dòng sẽ hết RAM trước khi lưu được dòng đầu tiên.",
    async () =>
    {
        var watch = new Watch();
        using var lab = NewLab(watch);
        var read = 0;
        var readAtFirstSave = 0;
        watch.OnSave = () => { if (readAtFirstSave == 0) readAtFirstSave = read; };
        IEnumerable<CustomerRow> Source() { foreach (var r in CsvOf(4000)) { read++; yield return r; } }
        await new CustomerImporter(lab.New).RunAsync("a.csv", Source());
        Expect.AtMost(20, watch.Saves, "số lần SaveChanges cho 4.000 dòng");
        Expect.AtMost(1000, readAtFirstSave, "số dòng đã đọc khi lưu lần đầu");
    });

Lab.Check("Chết ngay trước hoặc ngay sau bất kỳ lần lưu nào, chạy lại vẫn đủ và không trùng",
    "Test cho job chết ở lần SaveChanges thứ 1, thứ 2… rồi chạy lại. Nếu bạn lưu tiến độ và dữ liệu bằng hai lần SaveChanges, sẽ có một chỗ chết làm hai thứ lệch nhau. Lưu cả hai trong cùng một lần.",
    async () =>
    {
        const int n = 1300;
        foreach (var after in new[] { false, true })
            for (var at = 1; at <= 8; at++)
            {
                var watch = new Watch { DieAtSave = at, DieAfterSaving = after };
                using var lab = NewLab(watch);
                var died = false;
                try { await new CustomerImporter(lab.New).RunAsync("a.csv", CsvOf(n)); }
                catch (IOException) { died = true; }
                watch.DieAtSave = 0;
                await new CustomerImporter(lab.New).RunAsync("a.csv", CsvOf(n));
                ExpectExact(lab, n, $"chết {(after ? "sau" : "trước")} lần lưu thứ {at}{(died ? "" : " (không tới)")} rồi chạy lại");
            }
    }, timeoutMs: 40000);

Lab.Check("Số trả về là của lần chạy này, và mỗi file có tiến độ riêng",
    "Chạy lại một file đã xong thì không thêm gì. File khác tên thì phải nhập từ đầu.",
    async () =>
    {
        using var lab = NewLab(new Watch());
        var importer = new CustomerImporter(lab.New);
        Expect.Equal(700, await importer.RunAsync("a.csv", CsvOf(700)), "lần đầu của a.csv");
        Expect.Equal(0, await importer.RunAsync("a.csv", CsvOf(700)), "chạy lại a.csv");
        Expect.Equal(300, await importer.RunAsync("b.csv", CsvOf(300)), "lần đầu của b.csv");
        Expect.Equal(1000, lab.Read(d => d.Customers.Count()), "tổng số khách");
    });

Lab.Done();

sealed class Watch
{
    public int PeakTracked, Saves, DieAtSave;
    public bool DieAfterSaving;
    public Action? OnSave;
}

sealed class WatchedDb(DbContextOptions<CrmDb> o, Watch watch) : CrmDb(o)
{
    public override async Task<int> SaveChangesAsync(bool accept, CancellationToken ct = default)
    {
        watch.PeakTracked = Math.Max(watch.PeakTracked, ChangeTracker.Entries().Count());
        watch.Saves++;
        watch.OnSave?.Invoke();
        var die = watch.DieAtSave > 0 && watch.Saves == watch.DieAtSave;
        if (die && !watch.DieAfterSaving) throw new IOException("server khởi động lại");
        var saved = await base.SaveChangesAsync(accept, ct);
        if (die) throw new IOException("server khởi động lại");
        return saved;
    }
}
`,
          solution: cs`public class CustomerImporter(Func<CrmDb> newDb)
{
    private const int BatchSize = 500;

    public async Task<int> RunAsync(string fileName, IEnumerable<CustomerRow> rows)
    {
        var added = 0;
        foreach (var batch in rows.Skip(await LinesDoneAsync(fileName)).Chunk(BatchSize))
        {
            await using var db = newDb();
            var progress = await db.Progress.FindAsync(fileName);
            if (progress is null) db.Progress.Add(progress = new ImportProgress { FileName = fileName });

            // Dữ liệu và tiến độ nằm chung một transaction nên không bao giờ lệch nhau
            db.Customers.AddRange(batch.Select(r => new Customer { Email = r.Email, Name = r.Name }));
            progress.LinesDone += batch.Length;
            await db.SaveChangesAsync();
            added += batch.Length;
        }
        return added;
    }

    private async Task<int> LinesDoneAsync(string fileName)
    {
        await using var db = newDb();
        return (await db.Progress.FindAsync(fileName))?.LinesDone ?? 0;
    }
}
`,
          hints: [
            "`rows.Chunk(500)` cho bạn từng lô mà không đọc cả file. Đưa `newDb()` vào trong vòng lặp lô.",
            "Đầu job đọc `LinesDone` rồi `rows.Skip(LinesDone)`. Trong mỗi lô, sửa `progress.LinesDone` và thêm khách trên **cùng một** context, rồi gọi `SaveChangesAsync` đúng một lần.",
          ],
          debrief: "Cách này đúng khi nội dung file không đổi giữa hai lần chạy và chỉ có một job chạy cho mỗi file. File bị sửa thì `Skip` bỏ nhầm dòng, nên trong thực tế hãy lưu thêm mã băm của file và từ chối chạy tiếp khi mã khác. Hai job cùng chạy một file là bài toán đồng thời, bạn sẽ gặp ở project cuối module.",
        },
      ],
      recall: [
        {
          q: "Job nhập dữ liệu tắt `AutoDetectChangesEnabled` và dùng một `DbContext` cho cả 500.000 dòng, lưu mỗi 1.000 dòng. Điều gì xảy ra?",
          options: [
            { t: "Mỗi lô nhanh hơn, nhưng RAM vẫn tăng dần", ok: true, why: "Tắt dò thay đổi bỏ được bước so sánh. Entity đã lưu vẫn nằm trong tracker nên bộ nhớ vẫn tăng." },
            { t: "RAM và tốc độ đều đi ngang tới cuối job", why: "Muốn vậy phải gỡ entity khỏi tracker: `Clear()` hoặc context mới." },
            { t: "Không dòng nào được lưu vì EF không thấy gì", why: "Entity gọi qua `Add` đã được đánh dấu `Added` trực tiếp, không cần dò. Chỉ thay đổi trên property của entity có sẵn mới bị bỏ sót." },
            { t: "EF tự chuyển sang gửi bằng `SqlBulkCopy`", why: "EF Core không tự dùng `SqlBulkCopy`. Bạn phải gọi nó, hoặc dùng thư viện riêng." },
          ],
        },
        {
          q: "Job lưu dữ liệu lô bằng một lần `SaveChanges`, rồi lưu tiến độ bằng lần `SaveChanges` tiếp theo. Process chết giữa hai lần. Chạy lại thì sao?",
          options: [
            { t: "Lô cuối bị chèn hai lần", ok: true, why: "Dữ liệu đã có nhưng tiến độ chưa ghi, nên lần chạy lại tưởng lô đó chưa làm." },
            { t: "Lô cuối bị mất", why: "Điều này xảy ra khi lưu tiến độ **trước** dữ liệu. Ở đây thứ tự ngược lại." },
            { t: "Không sao, vì database tự ghép hai lần lưu", why: "Mỗi `SaveChanges` là một transaction riêng. Database không biết chúng liên quan." },
            { t: "Job báo lỗi trùng khóa chính", why: "Id do database sinh nên các dòng chèn lại nhận Id mới và lọt qua êm ru." },
          ],
        },
      ],
      sources: [
        { t: "Gộp lệnh khi lưu và ExecuteUpdate trong EF Core", u: "https://learn.microsoft.com/en-us/ef/core/performance/efficient-updating" },
      ],
    },

    "m-pool-exhaustion": {
      can: "Tính được một service cần bao nhiêu connection, chỉ ra chỗ giữ connection quá lâu, và viết lại để đối tác chậm không kéo sập cả API.",
      master: ["M1", "M3"],
      minutes: 55,
      sections: [
        {
          h: "Database rảnh mà vẫn hết connection",
          p: [
            "Pool của SqlClient mặc định tối đa **100** connection cho mỗi connection string trong mỗi process. Khi cả 100 đang được mượn, người tới sau đứng chờ. Chờ quá `Connect Timeout` (mặc định 15 giây) thì có lỗi “Timeout expired… prior to obtaining a connection from the pool”.",
            "Lỗi này nói về **thời gian giữ**, không nói về tốc độ query. Database chỉ 20% CPU vì phần lớn connection đang được giữ mà không chạy câu lệnh nào.",
          ],
        },
        {
          h: "Một phép tính giải thích được gần hết",
          p: [
            "Số connection đang bận ≈ số request mỗi giây × thời gian mỗi request giữ connection.",
            "200 request/giây, mỗi request giữ 20 ms: chỉ cần khoảng 4 connection. Cũng 200 request/giây nhưng transaction bao luôn một lời gọi HTTP 500 ms: cần khoảng 104. Query không chậm đi chút nào, pool đã cạn.",
          ],
          after: ["Đây là định luật Little. Bạn sẽ dùng lại nó cho thread, hàng đợi và số pod."],
        },
        {
          h: "Ai giữ connection lâu",
          table: {
            head: ["Kiểu code", "Vì sao giữ lâu", "Sửa"],
            rows: [
              ["Transaction bao lời gọi HTTP", "Connection bị giữ từ `BeginTransaction` tới commit", "Đọc, đóng, gọi HTTP, rồi mở transaction ngắn để ghi"],
              ["`await foreach` trên query rồi làm việc chậm trong vòng lặp", "Đang đọc dở kết quả thì connection chưa trả", "Đọc từng trang bằng `ToListAsync`, xử lý sau"],
              ["`DbContext` nhét vào singleton hoặc `BackgroundService`", "Mở transaction là giữ mãi, lại còn dùng chung giữa nhiều luồng", "`IDbContextFactory` hoặc `IServiceScopeFactory`, mỗi việc một context"],
              ["`SqlConnection` không nằm trong `using`", "Có exception là không trả lại, tới khi GC dọn", "`await using`"],
              ["Thread pool cạn", "Phần code trả connection đang nằm chờ thread", "Gỡ `.Result`, `.Wait()` trước"],
            ],
          },
        },
        {
          h: "Vì sao tăng Max Pool Size hiếm khi là lời giải",
          p: [
            "Pool là cái van. Mở van to hơn thì người giữ lâu vẫn giữ lâu, chỉ có thêm người được giữ. Lỗi biến mất vài tuần, rồi database nhận hàng nghìn kết nối từ mọi instance cộng lại.",
            "`AddDbContextPool` cũng không giúp: nó tái dùng object `DbContext` để đỡ cấp phát, không tạo thêm connection nào.",
            "Chỉ chỉnh số này sau khi đã biết thời gian giữ là hợp lý, và chỉnh theo phép tính trên tổng số instance.",
          ],
        },
        {
          h: "Đo trước khi sửa",
          list: [
            "Counter của Microsoft.Data.SqlClient: `dotnet-counters monitor -p <pid> --counters Microsoft.Data.SqlClient.EventSource`, xem số connection đang dùng và số connection bị bỏ quên không dispose.",
            "Phía SQL Server: `sys.dm_exec_sessions` cho biết phiên nào đang mở transaction mà không chạy gì. Nhiều phiên “sleeping” có `open_transaction_count > 0` là dấu hiệu transaction bao việc khác.",
          ],
          p: ["Trạng thái “đang mở transaction nhưng ngủ” là bằng chứng mạnh nhất: connection đang bị giữ để chờ một thứ không phải database."],
        },
      ],
      fix: {
        title: "Đọc, trả connection, gọi HTTP, rồi mới ghi",
        code: cs`protected override async Task ExecuteAsync(CancellationToken ct)
{
    List<Shop> shops;
    await using (var db = await _factory.CreateDbContextAsync(ct))
        shops = await db.Shops.AsNoTracking().ToListAsync(ct);   // connection đã trả ngay ở đây

    foreach (var shop in shops)
    {
        var report = await BuildReport(shop, ct);
        await _http.PostAsJsonAsync(shop.Url, report, ct);        // không giữ connection nào

        await using var db = await _factory.CreateDbContextAsync(ct);
        await db.Shops.Where(s => s.Id == shop.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.ReportedAt, DateTime.UtcNow), ct);
    }
}`,
        why: [
          "`IDbContextFactory` tạo context riêng cho mỗi đoạn việc, nên không còn context sống suốt đời service.",
          "Đánh dấu từng shop ngay sau khi gửi: job chết giữa chừng thì chạy lại chỉ gửi phần còn thiếu, cùng lắm gửi lặp một shop.",
        ],
      },
      mistakes: [
        { wrong: "Đặt `Max Pool Size=1000` để hết lỗi timeout.", right: "Tính số connection thật sự cần, tìm chỗ giữ lâu và cắt ngắn. Con số lớn chỉ đẩy sự cố sang database." },
        { wrong: "Đổi sang `AddDbContextPool` vì thấy có chữ pool.", right: "Đó là pool của object `DbContext`. Pool connection là chuyện của SqlClient và không đổi." },
        { wrong: "Kết luận “database yếu” và nâng cấu hình server.", right: "CPU 20% và query dưới 50 ms cho thấy database không phải chỗ nghẽn." },
      ],
      followUp: "6 instance × 100 = 600, gấp đôi giới hạn 300. Bình thường không sao vì hiếm khi pool nào cũng đầy, nhưng lúc sự cố thì tất cả cùng đầy, và vài instance sẽ bị database từ chối. Chia ngân sách: chừa khoảng 30 cho job, migration và người trực; còn 270. Khi deploy cuốn chiếu có thể có 7 hoặc 8 instance cùng chạy, nên chia cho 8, được khoảng 33 mỗi instance. Sau đó kiểm ngược bằng phép tính: mỗi instance nhận bao nhiêu request mỗi giây, giữ bao lâu; nếu cần nhiều hơn 33 thì phải rút ngắn thời gian giữ hoặc giảm số instance, không phải tăng pool. PostgreSQL thường đặt thêm PgBouncer ở giữa để nhiều instance dùng chung một số ít kết nối thật.",
      practice: [
        {
          type: "steps",
          title: "Đối tác thanh toán chậm, trang tìm kiếm cũng chết",
          minutes: 15,
          brief: [
            "API bán hàng chạy 8 pod, mỗi pod để `Max Pool Size` mặc định. Gói database cho tối đa 1.000 connection.",
            "20:05 cổng thanh toán chậm từ 0,3 giây lên 8 giây. Vài giây sau, mọi endpoint có đọc database đều lỗi “obtaining a connection from the pool”, kể cả tìm kiếm.",
          ],
          code: {
            lang: "csharp",
            text: cs`public async Task<IResult> Checkout(CheckoutDto dto, CancellationToken ct)
{
    await using var tx = await _db.Database.BeginTransactionAsync(ct);
    var order = await _orders.ReserveAsync(dto, ct);
    var charge = await _payment.ChargeAsync(order.Id, order.Total, ct);
    order.MarkPaid(charge.Reference);
    await _db.SaveChangesAsync(ct);
    await tx.CommitAsync(ct);
    return Results.Ok(order.Id);
}`,
          },
          evidence: [
            {
              id: "traffic", key: true, title: "Tải của cả cụm lúc 20:05",
              body: `Endpoint            Request/giây    Thời gian giữ connection
/search                      700    25 ms
/checkout                    100    thời gian gọi cổng thanh toán, cộng 20 ms cho các câu SQL`,
            },
            {
              id: "sessions", key: true, title: "Phiên kết nối trên database lúc 20:06",
              body: `Tổng số phiên từ API                      800
  đang chạy câu lệnh                       14
  ngủ, có transaction đang mở             786
CPU database                              12%`,
            },
          ],
          steps: [
            {
              kind: "number",
              q: "Khi cổng thanh toán mất 8 giây, riêng `/checkout` cần khoảng bao nhiêu connection trên cả cụm?",
              unit: "connection",
              answer: 802,
              tolerance: 6,
              why: "100 request/giây × (8 + 0,02) giây ≈ 802. Cả cụm chỉ có 8 × 100 = 800. Một endpoint chiếm 1/8 lượng request đã ăn hết pool của mọi endpoint. Lúc bình thường nó chỉ cần 100 × 0,32 = 32.",
              traps: [
                { value: 32, tolerance: 3, why: "Đó là lúc cổng thanh toán còn nhanh, 0,3 giây." },
                { value: 100, tolerance: 1, why: "100 là số request mỗi giây. Nhân thêm thời gian mỗi request giữ connection." },
                { value: 6416, tolerance: 60, why: "100 request/giây đã là của cả cụm, đừng nhân thêm 8 pod." },
              ],
            },
            {
              kind: "lines",
              q: "Đánh dấu hai dòng quyết định connection bị giữ từ đâu và vì sao lâu.",
              lines: [
                { at: "BeginTransactionAsync", label: "Bắt đầu giữ connection", why: "Từ dòng này tới lúc commit, connection thuộc về request này. Ngắn hay dài tùy vào mọi thứ nằm ở giữa." },
                { at: "ChargeAsync", label: "Chờ mạng trong lúc transaction đang mở", why: "8 giây chờ HTTP cũng là 8 giây giữ connection và giữ khóa trên các dòng vừa đặt chỗ." },
              ],
              decoys: [
                { at: "ReserveAsync", why: "Đây là câu lệnh database, chỉ mất vài mili giây." },
                { at: "SaveChangesAsync", why: "Ghi trong transaction là đúng chỗ, và rất nhanh." },
                { at: "CommitAsync", why: "Commit là lúc connection được trả. Vấn đề là nó tới quá muộn." },
                { at: "MarkPaid", why: "Chỉ đổi giá trị trong bộ nhớ." },
              ],
              maxWrong: 0,
            },
            {
              kind: "one",
              q: "Chọn cách sửa để lần sau cổng thanh toán chậm thì tìm kiếm vẫn sống.",
              options: [
                { t: "Commit đơn ở trạng thái chờ, gọi cổng ngoài transaction, rồi ghi kết quả bằng transaction thứ hai", ok: true, why: "`/checkout` chỉ còn giữ connection vài chục mili giây, cần khoảng 2 connection cho cả cụm. Cổng có chậm 30 giây cũng không đổi con số này." },
                { t: "Tăng `Max Pool Size` lên 125 cho mỗi pod, vừa khít giới hạn 1.000 của gói database", why: "Thêm 200 chỗ, tức mua thêm 2 giây chậm nữa của đối tác. Và không còn chỗ nào cho job hay người trực." },
                { t: "Tăng `Connect Timeout` lên 60 giây để request chịu khó chờ tới lượt lấy connection", why: "Người dùng chờ lâu hơn rồi vẫn lỗi, trong lúc đó request dồn lại nhiều hơn." },
                { t: "Đổi transaction sang `READ UNCOMMITTED` để giảm khóa trong lúc chờ cổng thanh toán", why: "Mức cô lập không liên quan tới việc giữ connection. Bạn còn rước thêm dữ liệu bẩn vào đơn hàng." },
              ],
            },
            {
              kind: "number",
              q: "Sau khi sửa code, bạn muốn đặt trần pool cho an toàn. Chừa 100 connection cho job và người trực, và lúc deploy có thể có 10 pod cùng chạy. `Max Pool Size` mỗi pod tối đa bao nhiêu?",
              unit: "connection",
              answer: 90,
              tolerance: 1,
              why: "(1.000 − 100) / 10 = 90. Phải chia cho số pod lớn nhất có thể cùng tồn tại, không phải số pod lúc bình thường, vì deploy cuốn chiếu tạo pod mới trước khi tắt pod cũ.",
              traps: [
                { value: 112, tolerance: 1, why: "Bạn chia cho 8 pod. Lúc deploy có tới 10 pod cùng giữ pool." },
                { value: 100, tolerance: 1, why: "Bạn quên chừa phần cho job và người trực. Lúc sự cố, người trực sẽ không vào được database." },
                { value: 125, tolerance: 1, why: "Phép chia này bỏ qua cả hai điều kiện: phần chừa lại và số pod lúc deploy." },
              ],
            },
          ],
          debrief: "786 phiên ngủ mà có transaction đang mở: bằng chứng này một mình đã đủ kết luận. Hãy nhớ hình dạng đó. Còn việc gọi cổng ngoài transaction sinh ra câu hỏi mới: trừ tiền xong mà process chết trước khi ghi kết quả thì sao? Module Concurrency ngay sau đây trả lời câu này trong project cuối.",
        },
        {
          type: "csharp",
          title: "Nhắc nợ mà không ôm connection",
          minutes: 20,
          brief: [
            "Job nhắc nợ đọc hóa đơn chưa trả, gửi SMS từng cái rồi đánh dấu. Khi nhà mạng chậm, API lỗi hàng loạt vì hết connection. Pool và database trong bài là bản giả lập, chạy cùng luật với SqlClient.",
            "Sửa `ReminderJob.RunAsync` để:",
            "- Không giữ connection nào trong lúc gửi SMS.",
            "- Một SMS lỗi (`HttpRequestException`) thì bỏ qua hóa đơn đó và gửi tiếp. Hóa đơn lỗi không bị đánh dấu.",
            "- Có exception ở bất kỳ đâu thì connection vẫn được trả lại pool.",
            "- Trả về số SMS gửi thành công. Mỗi hóa đơn gửi xong được đánh dấu ngay, không đợi tới cuối job.",
          ],
          given: cs`public record Invoice(int Id, string Phone, decimal Amount);

public interface ISmsGateway { Task SendAsync(Invoice invoice); }

// Hết chỗ thì chờ, chờ quá lâu thì ném lỗi, giống SqlClient
public sealed class ConnectionPool(int size, TimeSpan connectTimeout)
{
    private readonly SemaphoreSlim _free = new(size, size);
    private int _inUse;
    public int InUse => Volatile.Read(ref _inUse);

    public async Task<PooledConnection> OpenAsync()
    {
        if (!await _free.WaitAsync(connectTimeout))
            throw new TimeoutException("Timeout expired prior to obtaining a connection from the pool.");
        Interlocked.Increment(ref _inUse);
        return new PooledConnection(this);
    }

    internal void Return() { Interlocked.Decrement(ref _inUse); _free.Release(); }
}

public sealed class PooledConnection(ConnectionPool pool) : IAsyncDisposable
{
    private int _closed;
    public bool IsOpen => Volatile.Read(ref _closed) == 0;
    public ValueTask DisposeAsync()
    {
        if (Interlocked.Exchange(ref _closed, 1) == 0) pool.Return();
        return ValueTask.CompletedTask;
    }
}

// Bảng hóa đơn. Mọi thao tác cần một connection đang mở.
public class InvoiceStore(IEnumerable<Invoice> invoices)
{
    private readonly List<Invoice> _all = invoices.ToList();
    private readonly HashSet<int> _reminded = new();
    public int? FailWhenMarking { get; set; }
    public IReadOnlyCollection<int> Reminded { get { lock (_reminded) return _reminded.Order().ToList(); } }

    public async Task<IReadOnlyList<Invoice>> ListUnremindedAsync(PooledConnection connection)
    {
        Require(connection);
        await Task.Yield();
        lock (_reminded) return _all.Where(i => !_reminded.Contains(i.Id)).ToList();
    }

    public async Task MarkRemindedAsync(PooledConnection connection, int invoiceId)
    {
        Require(connection);
        await Task.Yield();
        if (invoiceId == FailWhenMarking) throw new InvalidOperationException("Lỗi khi ghi vào database");
        lock (_reminded) _reminded.Add(invoiceId);
    }

    private static void Require(PooledConnection c)
    {
        if (!c.IsOpen) throw new InvalidOperationException("Connection đã đóng.");
    }
}
`,
          starter: cs`public class ReminderJob(ConnectionPool pool, InvoiceStore store, ISmsGateway sms)
{
    public async Task<int> RunAsync()
    {
        var connection = await pool.OpenAsync();
        var sent = 0;
        foreach (var invoice in await store.ListUnremindedAsync(connection))
        {
            await sms.SendAsync(invoice);
            await store.MarkRemindedAsync(connection, invoice.Id);
            sent++;
        }
        await connection.DisposeAsync();
        return sent;
    }
}
`,
          tests: cs`static InvoiceStore Store(int n) => new(Enumerable.Range(1, n).Select(i => new Invoice(i, "09" + i, i * 1000m)));
static ConnectionPool Pool(int size) => new(size, TimeSpan.FromSeconds(1));

Lab.Check("Gửi đủ và đánh dấu đủ",
    "Luồng bình thường: mỗi hóa đơn một SMS, rồi được đánh dấu.",
    async () =>
    {
        var store = Store(5); var sms = new Sms();
        Expect.Equal(5, await new ReminderJob(Pool(2), store, sms).RunAsync(), "số trả về");
        Expect.Sequence([1, 2, 3, 4, 5], sms.Sent.Order(), "các hóa đơn đã gửi SMS");
        Expect.Sequence([1, 2, 3, 4, 5], store.Reminded, "các hóa đơn đã đánh dấu");
    });

Lab.Check("Lúc gửi SMS không giữ connection nào",
    "Đọc danh sách xong thì trả connection ngay. Gửi SMS xong mới mượn lại một connection để đánh dấu.",
    async () =>
    {
        var pool = Pool(2); var held = new List<int>();
        var sms = new Sms { Before = _ => { held.Add(pool.InUse); return Task.CompletedTask; } };
        await new ReminderJob(pool, Store(3), sms).RunAsync();
        Expect.Sequence([0, 0, 0], held, "số connection đang giữ ở mỗi lần gửi SMS");
    });

Lab.Check("20 job cùng chờ nhà mạng, pool chỉ có 2 connection",
    "Nhà mạng chỉ trả lời khi cả 20 job đã gọi tới. Job nào ôm connection trong lúc chờ thì job thứ ba không bao giờ tới lượt.",
    async () =>
    {
        var pool = Pool(2); var waiting = 0;
        var all = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var sms = new Sms { Before = _ => { if (Interlocked.Increment(ref waiting) == 20) all.TrySetResult(); return all.Task.WaitAsync(TimeSpan.FromSeconds(6)); } };
        try
        {
            var sent = await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => Task.Run(() => new ReminderJob(pool, Store(1), sms).RunAsync())));
            Expect.Equal(20, sent.Sum(), "tổng số SMS gửi được");
        }
        catch (TimeoutException ex) { Expect.Fail($"Có job không lấy được connection: {ex.Message}"); }
    }, timeoutMs: 20000);

Lab.Check("Một SMS lỗi không chặn các SMS sau",
    "Bắt HttpRequestException quanh đúng lời gọi SMS của từng hóa đơn. Hóa đơn lỗi để nguyên cho lần chạy sau.",
    async () =>
    {
        var store = Store(4); var pool = Pool(2);
        var sms = new Sms { Before = i => i.Id == 2 ? throw new HttpRequestException("nhà mạng lỗi") : Task.CompletedTask };
        Expect.Equal(3, await new ReminderJob(pool, store, sms).RunAsync(), "số trả về");
        Expect.Sequence([1, 3, 4], store.Reminded, "các hóa đơn đã đánh dấu");
        Expect.Equal(0, pool.InUse, "số connection chưa trả");
    });

Lab.Check("Lỗi database vẫn trả lại connection, việc đã xong vẫn còn",
    "Exception nhảy qua dòng DisposeAsync ở cuối hàm. 'await using' trả connection dù hàm kết thúc kiểu nào. Lỗi database không phải HttpRequestException nên phải để nó đi lên.",
    async () =>
    {
        var store = Store(4); store.FailWhenMarking = 3; var pool = Pool(2);
        await Expect.ThrowsAsync<InvalidOperationException>(() => new ReminderJob(pool, store, new Sms()).RunAsync(), "job khi database lỗi");
        Expect.Equal(0, pool.InUse, "số connection chưa trả");
        Expect.Sequence([1, 2], store.Reminded, "các hóa đơn đã đánh dấu trước khi lỗi");
    });

Lab.Done();

sealed class Sms : ISmsGateway
{
    readonly System.Collections.Concurrent.ConcurrentQueue<int> _sent = new();
    public IReadOnlyCollection<int> Sent => _sent;
    public Func<Invoice, Task> Before = _ => Task.CompletedTask;
    public async Task SendAsync(Invoice invoice) { await Before(invoice); _sent.Enqueue(invoice.Id); }
}
`,
          solution: cs`public class ReminderJob(ConnectionPool pool, InvoiceStore store, ISmsGateway sms)
{
    public async Task<int> RunAsync()
    {
        var sent = 0;
        foreach (var invoice in await LoadAsync())
        {
            try
            {
                await sms.SendAsync(invoice);
            }
            catch (HttpRequestException)
            {
                continue;   // chưa đánh dấu nên lần chạy sau sẽ gửi lại
            }

            await MarkAsync(invoice.Id);
            sent++;
        }
        return sent;
    }

    // Mỗi method mượn connection, làm một việc với database rồi trả ngay
    private async Task<IReadOnlyList<Invoice>> LoadAsync()
    {
        await using var connection = await pool.OpenAsync();
        return await store.ListUnremindedAsync(connection);
    }

    private async Task MarkAsync(int invoiceId)
    {
        await using var connection = await pool.OpenAsync();
        await store.MarkRemindedAsync(connection, invoiceId);
    }
}
`,
          hints: [
            "Tách phần đụng tới database thành hai method nhỏ, mỗi method tự mở và tự đóng connection bằng `await using`.",
            "Khối `try/catch` chỉ nên bọc đúng một dòng `sms.SendAsync(...)`. Bọc rộng hơn thì lỗi database cũng bị nuốt.",
          ],
          debrief: "Còn một khe: SMS gửi xong, process chết trước khi đánh dấu, lần sau khách nhận hai tin. Với tin nhắc nợ, gửi lặp hiếm khi chấp nhận được hơn là không gửi. Với việc trừ tiền thì không. Khi đó phải ghi ý định trước khi gọi và dùng idempotency key phía đối tác.",
        },
      ],
      recall: [
        {
          q: "Một endpoint nhận 50 request/giây, mỗi request giữ connection 40 ms. Trung bình có bao nhiêu connection đang bận?",
          options: [
            { t: "2", ok: true, why: "50 × 0,04 giây = 2. Pool 100 dư rất nhiều, nên nếu pool cạn thì phải có chỗ khác giữ lâu." },
            { t: "50", why: "50 là số request tới trong một giây. Phần lớn đã xong và trả connection trước khi giây đó hết." },
            { t: "20", why: "Kiểm lại đơn vị: 40 ms là 0,04 giây, không phải 0,4 giây." },
            { t: "100, vì pool luôn mở đủ", why: "Pool mở thêm connection khi có nhu cầu. 100 chỉ là trần." },
          ],
        },
        {
          q: "Code nào giữ connection lâu nhất?",
          options: [
            { t: "`await foreach` trên query, mỗi vòng gọi HTTP", ok: true, why: "Kết quả đang được đọc dở nên connection bị giữ suốt vòng lặp, kể cả lúc chờ HTTP." },
            { t: "`ToListAsync()`, rồi `foreach` và mỗi vòng gọi HTTP", why: "`ToListAsync` đọc hết rồi trả connection trước khi vòng lặp bắt đầu." },
            { t: "Tạo `DbContext` ở đầu request, cuối request mới query", why: "`DbContext` chưa chạy câu lệnh nào thì chưa mượn connection." },
            { t: "Hai lần `SaveChangesAsync` cách nhau một lời gọi HTTP", why: "Không có transaction bao ngoài thì connection được trả sau mỗi lần lưu. Cách này có vấn đề khác, nhưng không phải vấn đề connection." },
          ],
        },
      ],
      sources: [
        { t: "Connection pooling của Microsoft.Data.SqlClient", u: "https://learn.microsoft.com/en-us/sql/connect/ado-net/sql-server-connection-pooling" },
      ],
    },
  },

  project: {
    id: "p-middle-efcore",
    title: "Đường ống nhập đơn hàng chịu lỗi",
    goal: "Tự viết phần nhập đơn hàng từ sàn thương mại điện tử: chạy lại được, một đơn hỏng không làm hỏng đơn khác, hai tiến trình cùng chạy không sinh đơn trùng. Rồi review một bản do AI viết.",
    master: ["M1", "M2", "M5"],
    minutes: 130,
    brief: [
      "Mỗi 5 phút, sàn gửi một file đơn hàng. File có thể gửi lặp, có đơn sai dữ liệu, và server có thể tắt giữa chừng. Kế toán chỉ chấp nhận một điều: đơn nào hợp lệ thì có đúng một lần trong hệ thống, đủ mọi dòng hàng.",
      "Project gồm hai phần: viết `OrderImporter`, rồi review bản AI viết cho cùng yêu cầu.",
    ],
    parts: [
      {
        type: "csharp",
        title: "Viết OrderImporter",
        minutes: 100,
        requires: "ef",
        brief: [
          "`RunAsync` nhận các đơn theo luồng và trả về `ImportSummary(Imported, Skipped, Failed)`.",
          "- Đơn đã có trong database, hoặc lặp lại trong cùng file, thì bỏ qua và tính vào `Skipped`.",
          "- Đơn vi phạm ràng buộc của database (ví dụ số lượng bằng 0) thì tính vào `Failed` và ghi một dòng vào `ImportErrors`. Chạy lại file đó vẫn chỉ có một dòng lỗi cho mỗi đơn. Các đơn khác không bị ảnh hưởng.",
          "- Không bao giờ có đơn thiếu dòng hàng.",
          "- File sạch 2.000 đơn thì tối đa 60 lần `SaveChanges`, và không lúc nào theo dõi quá 1.000 entity.",
          "- Lỗi hạ tầng như mất kết nối phải ném ra cho người gọi, không được coi là đơn hỏng. Chạy lại sau đó phải ra kết quả đủ và không trùng.",
          "- Hai tiến trình cùng nhập một file tại cùng thời điểm: không trùng đơn, không tiến trình nào văng lỗi.",
          "Mỗi đơn có từ 1 tới 5 dòng hàng. `newDb()` cho bạn một context mới.",
        ],
        given: cs`using System.ComponentModel.DataAnnotations;
using Microsoft.Data.Sqlite;

public class Order
{
    public int Id { get; set; }
    public string ExternalId { get; set; } = "";
    public string Customer { get; set; } = "";
    public List<OrderItem> Items { get; } = new();
}

public class OrderItem { public int Id { get; set; } public int OrderId { get; set; } public string Sku { get; set; } = ""; public int Qty { get; set; } }

public class ImportError { [Key] public string ExternalId { get; set; } = ""; public string Reason { get; set; } = ""; }

public class ShopDb(DbContextOptions<ShopDb> options) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<ImportError> ImportErrors => Set<ImportError>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Order>().HasIndex(o => o.ExternalId).IsUnique();
        model.Entity<OrderItem>().ToTable(t => t.HasCheckConstraint("CK_Qty", "\"Qty\" > 0"));
    }
}

public record ItemMessage(string Sku, int Qty);
public record OrderMessage(string ExternalId, string Customer, IReadOnlyList<ItemMessage> Items);
public record ImportSummary(int Imported, int Skipped, int Failed);

public static class DbErrors
{
    // Trùng giá trị trong unique index hoặc trùng khóa chính
    public static bool IsDuplicate(DbUpdateException ex) => ex.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 or 1555 };
    // Mọi loại vi phạm ràng buộc: trùng, check, not null, foreign key
    public static bool IsConstraint(DbUpdateException ex) => ex.InnerException is SqliteException { SqliteErrorCode: 19 };
}
`,
        starter: cs`public class OrderImporter(Func<ShopDb> newDb)
{
    public async Task<ImportSummary> RunAsync(IEnumerable<OrderMessage> messages)
    {
        await using var db = newDb();
        throw new NotImplementedException();
    }
}
`,
        tests: cs`static OrderMessage Msg(int i, int qty = 1) => new("DH-" + i, "Khách " + i, Enumerable.Range(1, 1 + i % 5).Select(k => new ItemMessage("SP" + k, qty)).ToList());
static IEnumerable<OrderMessage> Clean(int n) => Enumerable.Range(1, n).Select(i => Msg(i));
static LabDb<ShopDb> NewLab(Watch? watch = null) => LabDb<ShopDb>.Memory(o => new WatchedDb(o, watch ?? new Watch()));

static void ExpectOrders(LabDb<ShopDb> lab, IEnumerable<OrderMessage> expected, string when)
{
    var want = expected.ToDictionary(m => m.ExternalId, m => m.Items.Count);
    var rows = lab.Read(d => d.Orders.Select(o => new { o.ExternalId, Items = o.Items.Count }).ToList());
    Expect.Equal(want.Count, rows.Count, $"{when}, số đơn trong bảng");
    Expect.Equal(want.Count, rows.Select(r => r.ExternalId).Distinct().Count(), $"{when}, số mã đơn khác nhau");
    var broken = rows.Where(r => !want.TryGetValue(r.ExternalId, out var n) || n != r.Items).Select(r => r.ExternalId).ToList();
    Expect.Equal(0, broken.Count, $"{when}, số đơn thừa hoặc thiếu dòng hàng ({string.Join(", ", broken.Take(3))})");
}

Lab.Check("File sạch: đủ đơn, đủ dòng hàng",
    "Gắn dòng hàng qua order.Items rồi lưu một lần, EF tự điền OrderId.",
    async () =>
    {
        using var lab = NewLab();
        Expect.Equal(new ImportSummary(230, 0, 0), await new OrderImporter(lab.New).RunAsync(Clean(230)), "tổng kết");
        ExpectOrders(lab, Clean(230), "sau khi nhập");
    });

Lab.Check("Gửi lại file cũ và đơn lặp trong file",
    "Phải kiểm cả hai nơi: mã đã có trong database, và mã đã gặp trước đó trong chính file này (có thể nằm ở lô khác).",
    async () =>
    {
        using var lab = NewLab();
        var importer = new OrderImporter(lab.New);
        await importer.RunAsync(Clean(150));
        Expect.Equal(new ImportSummary(50, 150, 0), await importer.RunAsync(Clean(200)), "gửi lại kèm 50 đơn mới");
        Expect.Equal(new ImportSummary(1, 2, 0), await importer.RunAsync([Msg(999), Msg(999), Msg(1)]), "đơn lặp trong file");
        ExpectOrders(lab, Clean(200).Append(Msg(999)), "sau ba lần nhập");
    });

Lab.Check("Đơn hỏng không kéo đơn khác theo",
    "Một đơn vi phạm ràng buộc làm cả lần SaveChanges thất bại. Khi lô lỗi, hãy lưu lại từng đơn của lô đó bằng context mới để tách đơn hỏng ra.",
    async () =>
    {
        using var lab = NewLab();
        var messages = Enumerable.Range(1, 320).Select(i => Msg(i, qty: i % 100 == 7 ? 0 : 1)).ToList();
        Expect.Equal(new ImportSummary(316, 0, 4), await new OrderImporter(lab.New).RunAsync(messages), "tổng kết");
        ExpectOrders(lab, messages.Where(m => m.Items[0].Qty > 0), "sau khi nhập");
        Expect.Sequence(["DH-107", "DH-207", "DH-307", "DH-7"], lab.Read(d => d.ImportErrors.Select(e => e.ExternalId).ToList()).Order(StringComparer.Ordinal), "các đơn trong ImportErrors");
        Expect.True(lab.Read(d => d.ImportErrors.ToList()).All(e => e.Reason.Length > 0), "Dòng lỗi phải có lý do");
        Expect.Equal(new ImportSummary(0, 316, 4), await new OrderImporter(lab.New).RunAsync(messages), "chạy lại file có đơn hỏng");
        Expect.Equal(4, lab.Read(d => d.ImportErrors.Count()), "số dòng lỗi sau khi chạy lại");
    });

Lab.Check("Lưu theo lô, bộ nhớ đi ngang",
    "Lưu từng đơn thì đúng nhưng chậm: 2.000 transaction. Dùng một context cho cả file thì tracker giữ hết mọi entity. Chia lô và dùng context mới cho mỗi lô.",
    async () =>
    {
        var watch = new Watch();
        using var lab = NewLab(watch);
        await new OrderImporter(lab.New).RunAsync(Clean(2000));
        Expect.AtMost(60, watch.Saves, "số lần SaveChanges cho 2.000 đơn sạch");
        Expect.AtMost(1000, watch.PeakTracked, "số entity đang theo dõi, lúc cao nhất");
        ExpectOrders(lab, Clean(2000), "sau khi nhập");
    }, timeoutMs: 30000);

Lab.Check("Mất kết nối thì báo lỗi, chạy lại thì đủ và không trùng",
    "Mất kết nối không phải lỗi của đơn hàng. Nếu bạn catch (Exception) và ghi vào ImportErrors, đơn hợp lệ sẽ bị loại oan. Chỉ bắt DbUpdateException do vi phạm ràng buộc.",
    async () =>
    {
        foreach (var after in new[] { false, true })
            for (var at = 1; at <= 3; at++)
            {
                var watch = new Watch { DieAtSave = at, DieAfterSaving = after };
                using var lab = NewLab(watch);
                await Expect.ThrowsAsync<IOException>(() => new OrderImporter(lab.New).RunAsync(Clean(600)), $"mất kết nối ở lần lưu thứ {at}");
                Expect.Equal(0, lab.Read(d => d.ImportErrors.Count()), "số đơn bị ghi nhầm là hỏng");
                watch.DieAtSave = 0;
                await new OrderImporter(lab.New).RunAsync(Clean(600));
                ExpectOrders(lab, Clean(600), $"mất kết nối {(after ? "sau" : "trước")} lần lưu thứ {at} rồi chạy lại");
            }
    }, timeoutMs: 40000);

Lab.Check("Hai tiến trình cùng nhập một file",
    "Test giữ hai tiến trình lại ngay trước lần lưu đầu, nên cả hai đều thấy database trống. Unique index chặn được đơn trùng, còn bạn phải coi lỗi trùng là 'đã có rồi' chứ không phải đơn hỏng.",
    async () =>
    {
        var watch = new Watch { Meet = new Barrier(2) };
        using var lab = LabDb<ShopDb>.Concurrent(o => new WatchedDb(o, watch));
        watch.Racing = true;
        var file = Enumerable.Range(1, 120).Select(i => Msg(i, qty: i == 50 ? 0 : 1)).ToList();
        var results = await Task.WhenAll(Enumerable.Range(0, 2).Select(_ => Task.Factory.StartNew(() => new OrderImporter(lab.New).RunAsync(file), TaskCreationOptions.LongRunning).Unwrap()));
        Expect.Equal(119, results.Sum(r => r.Imported), "tổng số đơn hai tiến trình báo đã nhập");
        Expect.True(results.All(r => r.Imported + r.Skipped + r.Failed == 120), "Mỗi tiến trình phải tính đủ 120 đơn vào một trong ba nhóm");
        ExpectOrders(lab, file.Where(m => m.Items[0].Qty > 0), "sau khi cả hai xong");
        Expect.Sequence(["DH-50"], lab.Read(d => d.ImportErrors.Select(e => e.ExternalId).ToList()), "các đơn trong ImportErrors");
    }, timeoutMs: 40000);

Lab.Done();

sealed class Watch
{
    public int PeakTracked, Saves, DieAtSave;
    public bool DieAfterSaving, Racing;
    public Barrier? Meet;
    int _met;
    // Chỉ hai lần lưu đầu tiên phải chờ nhau
    public void Rendezvous() { if (Racing && Interlocked.Increment(ref _met) <= 2) Meet!.SignalAndWait(3000); }
}

sealed class WatchedDb(DbContextOptions<ShopDb> o, Watch watch) : ShopDb(o)
{
    public override async Task<int> SaveChangesAsync(bool accept, CancellationToken ct = default)
    {
        var tracked = ChangeTracker.Entries().Count();
        lock (watch) watch.PeakTracked = Math.Max(watch.PeakTracked, tracked);
        var n = Interlocked.Increment(ref watch.Saves);
        watch.Rendezvous();
        if (n == watch.DieAtSave && !watch.DieAfterSaving) throw new IOException("mất kết nối");
        var saved = await base.SaveChangesAsync(accept, ct);
        if (n == watch.DieAtSave) throw new IOException("mất kết nối");
        return saved;
    }
}
`,
        solution: cs`public class OrderImporter(Func<ShopDb> newDb)
{
    private const int BatchSize = 100;
    private enum Result { Imported, Skipped, Failed }

    public async Task<ImportSummary> RunAsync(IEnumerable<OrderMessage> messages)
    {
        int imported = 0, skipped = 0, failed = 0;
        foreach (var batch in messages.Chunk(BatchSize))
        {
            var fresh = await WithoutExistingAsync(batch);
            skipped += batch.Length - fresh.Count;
            if (fresh.Count == 0) continue;

            // Đường nhanh: cả lô trong một transaction
            if (await TrySaveAllAsync(fresh)) { imported += fresh.Count; continue; }

            // Đường chậm: lưu từng đơn để tách đơn hỏng và đơn vừa bị tiến trình khác nhập
            foreach (var message in fresh)
                switch (await SaveOneAsync(message))
                {
                    case Result.Imported: imported++; break;
                    case Result.Skipped: skipped++; break;
                    default: failed++; break;
                }
        }
        return new ImportSummary(imported, skipped, failed);
    }

    private async Task<List<OrderMessage>> WithoutExistingAsync(OrderMessage[] batch)
    {
        await using var db = newDb();
        var ids = batch.Select(m => m.ExternalId).ToList();
        var seen = await db.Orders.Where(o => ids.Contains(o.ExternalId)).Select(o => o.ExternalId).ToHashSetAsync();
        return batch.Where(m => seen.Add(m.ExternalId)).ToList();   // Add trả về false khi đã gặp
    }

    private async Task<bool> TrySaveAllAsync(List<OrderMessage> messages)
    {
        await using var db = newDb();
        db.Orders.AddRange(messages.Select(Map));
        try { await db.SaveChangesAsync(); return true; }
        catch (DbUpdateException ex) when (DbErrors.IsConstraint(ex)) { return false; }
    }

    private async Task<Result> SaveOneAsync(OrderMessage message)
    {
        await using var db = newDb();
        db.Orders.Add(Map(message));
        try
        {
            await db.SaveChangesAsync();
            return Result.Imported;
        }
        catch (DbUpdateException ex) when (DbErrors.IsDuplicate(ex))
        {
            return Result.Skipped;
        }
        catch (DbUpdateException ex) when (DbErrors.IsConstraint(ex))
        {
            await RecordErrorAsync(message.ExternalId, ex.InnerException!.Message);
            return Result.Failed;
        }
    }

    private async Task RecordErrorAsync(string externalId, string reason)
    {
        await using var db = newDb();
        if (await db.ImportErrors.AnyAsync(e => e.ExternalId == externalId)) return;
        db.ImportErrors.Add(new ImportError { ExternalId = externalId, Reason = reason });
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException ex) when (DbErrors.IsDuplicate(ex)) { }   // tiến trình kia vừa ghi rồi
    }

    private static Order Map(OrderMessage m)
    {
        var order = new Order { ExternalId = m.ExternalId, Customer = m.Customer };
        order.Items.AddRange(m.Items.Select(i => new OrderItem { Sku = i.Sku, Qty = i.Qty }));
        return order;
    }
}
`,
        hints: [
          "Viết bản đơn giản nhất trước: mỗi đơn một context, một lần lưu, bắt đúng hai loại lỗi. Bản này đạt gần hết, trừ tiêu chí số lần lưu. Sau đó mới thêm đường nhanh theo lô, và giữ bản đơn giản làm đường lùi khi lô lỗi.",
          "Sau một lần `SaveChanges` thất bại, context đó còn giữ các entity lỗi. Lấy context mới cho lần thử tiếp theo.",
        ],
        debrief: "Ý chính là “lô nhanh, lùi về từng đơn khi lô lỗi”. File sạch chạy với tốc độ của lô, file bẩn chỉ chậm ở đúng lô có đơn hỏng. So bài của bạn ở ba điểm: có dựa vào unique index thay vì chỉ kiểm tra trước không, có phân biệt lỗi dữ liệu với lỗi hạ tầng không, và có dùng lại context đã lỗi ở đâu không.",
      },
      {
        type: "steps",
        title: "Review bản do AI viết",
        minutes: 30,
        brief: [
          "Đồng nghiệp nhờ AI viết job nhập đơn cho một sàn khác, 200.000 đơn mỗi đêm. Code chạy đúng với file mẫu 50 đơn. Production dùng SQL Server, `Orders.ExternalId` có unique index.",
          "Tìm các lỗi sẽ gây mất dữ liệu, nghẽn database hoặc hết bộ nhớ khi chạy thật.",
        ],
        code: {
          lang: "csharp",
          text: cs`public async Task ImportAsync(Stream file, CancellationToken ct)
{
    await using var db = await _factory.CreateDbContextAsync(ct);
    await using var tx = await db.Database.BeginTransactionAsync(ct);
    var count = 0;
    await foreach (var m in ReadAsync(file, ct))
    {
        if (await db.Orders.AnyAsync(o => o.ExternalId == m.ExternalId, ct)) continue;
        var customer = await _crm.FindCustomerAsync(m.Phone, ct);
        db.Orders.Add(Map(m, customer));
        if (++count % 500 != 0) continue;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            _log.LogWarning(ex, "Bỏ qua một lô, đã đọc {Count} đơn", count);
        }
    }
    await tx.CommitAsync(ct);
}`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng có lỗi. Có năm lỗi.",
            lines: [
              { at: "CreateDbContextAsync", label: "Một context cho cả 200.000 đơn", why: "Tracker giữ mọi đơn đã lưu. RAM tăng dần và mỗi lần lưu chậm hơn lần trước. Cần context mới cho mỗi lô." },
              { at: "BeginTransactionAsync", label: "Một transaction bao cả file", why: "Khóa và connection bị giữ suốt đêm, và lỗi ở đơn cuối là mất hết. Transaction nên theo từng lô." },
              { at: "_crm.FindCustomerAsync", label: "Gọi HTTP trong transaction", why: "200.000 lời gọi, mỗi lời gọi 50 ms là gần 3 giờ giữ khóa. Lấy thông tin khách theo lô, trước khi mở transaction." },
              { at: "catch (Exception ex)", label: "Bỏ cả lô khi có một đơn hỏng", why: "499 đơn hợp lệ mất theo, chỉ còn một dòng cảnh báo trong log. Bắt cả lỗi mất kết nối, thứ không phải lỗi dữ liệu." },
              { at: "tx.CommitAsync", label: "Lô cuối không được lưu", why: "Số đơn không chia hết cho 500 thì phần dư mới chỉ `Add` mà chưa `SaveChanges`. Commit không tự lưu giúp. File mẫu 50 đơn phải không có đơn nào được lưu, tức là chưa ai kiểm kết quả trong database." },
            ],
            decoys: [
              { at: "AnyAsync", why: "200.000 câu query nhỏ là chậm, đáng cải thiện, nhưng không gây sai dữ liệu: unique index vẫn chặn đơn trùng. Ưu tiên các lỗi kia trước." },
              { at: "await foreach", why: "Đọc file theo luồng là đúng." },
              { at: "% 500", why: "Kích thước lô 500 là hợp lý." },
              { at: "db.Orders.Add", why: "Thêm qua navigation rồi lưu theo lô là đúng cách." },
            ],
            maxWrong: 1,
          },
          {
            kind: "one",
            q: "Lô thứ 3 có một đơn sai ràng buộc. Chuyện gì xảy ra với lô thứ 4 trong code này?",
            options: [
              { t: "Cũng lỗi, vì đơn sai vẫn còn `Added` trong context", ok: true, why: "`SaveChanges` thất bại không gỡ entity ra. Lần sau EF thử lưu lại cả lô 3 lẫn lô 4, và đơn sai làm hỏng tất cả. Từ đó tới cuối file không lưu được gì nữa." },
              { t: "Lưu bình thường, chỉ có lô thứ 3 là bị mất", why: "Đó là điều người viết mong đợi. Tracker không tự xóa các entity của lần lưu thất bại." },
              { t: "Lưu bình thường, và lô thứ 3 được lưu bù", why: "Lô 3 đúng là được thử lại cùng lô 4, nhưng đơn sai vẫn nằm trong đó nên cả hai cùng thất bại." },
              { t: "Bị bỏ qua, vì transaction đã tự rollback", why: "Trong transaction do bạn mở, EF đặt savepoint trước mỗi lần lưu và chỉ lùi về đó. Transaction vẫn dùng tiếp được." },
            ],
          },
          {
            kind: "one",
            q: "Câu hỏi nào nên hỏi đồng nghiệp trước tiên khi trả lại bản review?",
            options: [
              { t: "“Chạy file mẫu xong, database có mấy đơn?”", ok: true, why: "Với 50 đơn, bản này không lưu đơn nào. Câu hỏi này chỉ ra lỗi nặng nhất bằng một bằng chứng mà đồng nghiệp tự kiểm được trong một phút." },
              { t: "“Sao không dùng `SqlBulkCopy` cho nhanh?”", why: "Tối ưu tốc độ cho code chưa lưu đúng dữ liệu là sai thứ tự." },
              { t: "“Sao không viết test cho phần `Map`?”", why: "Nên có, nhưng lỗi nằm ở cách lưu. Test cho `Map` xanh hết vẫn không cứu được dữ liệu." },
              { t: "“Prompt bạn đưa cho AI viết thế nào?”", why: "Câu này kéo cuộc nói chuyện khỏi code. Người chịu trách nhiệm cho đoạn code là người gửi nó đi review." },
            ],
          },
        ],
        debrief: "Năm lỗi, không lỗi nào hiện ra lúc biên dịch, và “chạy đúng với file mẫu” hóa ra chỉ có nghĩa là “không văng exception”. Với code ghi dữ liệu, bước kiểm đầu tiên luôn là đếm lại trong database rồi so với đầu vào.",
      },
    ],
  },
};
