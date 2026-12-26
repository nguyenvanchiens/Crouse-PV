// Hệ thống phân tán, chặng Senior. Trace, số đo và log trong các bài "steps" là dữ liệu dựng.
const cs = String.raw;
const raw = String.raw;

export default {
  level: "senior",
  topic: "distributed",
  goal: "Viết được luồng nghiệp vụ đi qua nhiều service mà process chết ở bất kỳ dòng nào cũng không mất event, không trừ tiền hai lần, không treo nửa chừng; và chặn được một đối tác chậm trước khi nó kéo sập hệ thống.",
  before: [
    "Viết được API idempotent: khóa, tiền và kết quả nằm trong một transaction (module Middle API).",
    "Dùng được transaction và unique constraint trong EF Core (module Middle EF Core & Database).",
    "Hiểu `CancellationToken`, `SemaphoreSlim` và giới hạn đồng thời (module Middle Đồng thời).",
  ],
  primer: {
    title: "Nền cần có: ba kết cục của một lời gọi qua mạng",
    sections: [
      {
        h: "Thành công, thất bại, và không biết",
        p: [
          "Gọi một hàm trong process thì có hai kết cục. Gọi qua mạng thì có ba: bên kia làm xong, bên kia từ chối, hoặc **bạn không nhận được trả lời**. Timeout thuộc loại thứ ba. Tiền có thể đã trừ, có thể chưa.",
          "Gần như mọi lỗi trong module này đến từ việc coi loại thứ ba là loại thứ hai. Cách xử lý duy nhất đúng là hỏi lại bằng cùng một khóa, và bên kia phải nhận ra khóa đó.",
        ],
      },
      {
        h: "At-least-once và idempotent là một cặp",
        p: [
          "Message broker như Kafka hay RabbitMQ chỉ xóa hoặc đánh dấu message sau khi consumer báo đã xong. Consumer làm xong mà chết trước khi báo thì message được giao lại. Đó là **at-least-once**: không mất, nhưng có thể trùng.",
          "Vì vậy việc xử lý phải **idempotent**: chạy hai lần cho kết quả như một lần. “Exactly-once” trong tài liệu Kafka chỉ đúng khi cả đọc lẫn ghi đều nằm trong Kafka. Có database của bạn ở giữa thì bạn tự lo phần chống trùng.",
        ],
      },
      {
        h: "Cách tìm khe hở: giết process ở từng dòng",
        p: [
          "Đọc code phân tán bằng một câu hỏi: **nếu process chết ngay sau dòng này thì hệ thống ở trạng thái nào, và ai sẽ làm nốt?** Hỏi cho từng dòng có ghi dữ liệu hoặc gọi ra ngoài. Dòng nào không trả lời được là nơi có lỗi.",
          "Các bài lab ở đây chấm đúng theo cách đó: test giết code của bạn ở từng điểm rồi chạy lại.",
        ],
      },
      {
        h: "Thứ tự chỉ có trong một partition",
        p: [
          "Kafka giữ thứ tự trong một partition, không giữ giữa các partition. Message cùng key vào cùng partition. Chọn key là mã đơn thì mọi event của đơn đó đến đúng thứ tự, còn hai đơn khác nhau thì không so được với nhau. Phần lớn nghiệp vụ chỉ cần tới mức đó.",
        ],
      },
    ],
  },

  lessons: {
    "s-outbox": {
      can: "Viết được outbox, relay và consumer mà process chết ở bất kỳ điểm nào cũng không mất event, không xử lý hai lần, và vẫn giữ thứ tự theo từng khách.",
      master: ["M2", "M1"],
      minutes: 85,
      sections: [
        {
          h: "Hai lần ghi, một khe hở",
          p: [
            "Ghi database rồi publish thì chết ở giữa là mất event. Publish rồi mới ghi thì chết ở giữa là có event cho một đơn không tồn tại. Đổi thứ tự chỉ đổi loại lỗi. Đây là **dual write**: hai hệ thống không chung transaction.",
            "Bọc `try/catch` rồi publish lại cũng không đủ. Process bị kill thì khối `catch` không chạy.",
          ],
        },
        {
          h: "Outbox: chỉ ghi vào một nơi",
          p: ["Event là một dòng trong bảng `Outbox`, ghi cùng transaction với đơn hàng. Có đơn là có event, không có trạng thái ở giữa. Một tiến trình riêng, gọi là **relay**, đọc bảng này và đẩy lên broker."],
          table: {
            head: ["Relay chết ở đâu", "Hậu quả", "Vì sao chấp nhận được"],
            rows: [
              ["Trước khi publish", "Dòng vẫn chưa đánh dấu, vòng sau gửi", "Chỉ trễ"],
              ["Sau publish, trước khi đánh dấu", "Vòng sau gửi lại lần nữa", "Consumer nhận ra `MessageId` cũ"],
              ["Đánh dấu trước rồi mới publish", "**Mất event vĩnh viễn**", "Không chấp nhận được, đây là lỗi hay gặp"],
            ],
          },
          after: ["`MessageId` phải sinh một lần, lúc ghi outbox. Sinh lúc publish thì mỗi lần gửi lại có một id mới và consumer không nhận ra bản trùng."],
        },
        {
          h: "Inbox: đánh dấu và tác dụng trong cùng transaction",
          p: [
            "Consumer lưu `MessageId` đã xử lý vào bảng `Inbox` có khóa duy nhất. Điểm quyết định: dòng inbox và thay đổi nghiệp vụ phải **commit cùng lúc**. Ghi inbox trước rồi mới trừ nợ, chết ở giữa là mất. Trừ nợ trước rồi mới ghi inbox, chết ở giữa là trừ hai lần.",
            "Kiểm tra “đã có trong inbox chưa” bằng `if` không chặn được hai bản trùng chạy cùng lúc. Unique constraint chặn được: bản đến sau nhận lỗi, transaction của nó bị hủy, và bạn coi đó là đã xử lý.",
          ],
        },
        {
          h: "Giữ thứ tự khi có message lỗi",
          p: [
            "Message A1 của khách A gửi lỗi. Bỏ qua nó và gửi tiếp A2 thì consumer thấy hai event ngược thứ tự. Dừng cả relay thì mọi khách khác chờ theo khách A. Cách đúng là **chặn theo key**: A1 lỗi thì A2 chờ, B1 vẫn đi.",
            "Chạy nhiều relay song song cũng phá thứ tự nếu hai relay cùng lấy message của một khách. Thường chỉ một relay hoạt động (leader), hoặc mỗi relay phụ trách một nhóm key. `SKIP LOCKED` (PostgreSQL) hay `READPAST` (SQL Server) giúp chia việc nhưng không tự giữ thứ tự.",
          ],
        },
        {
          h: "Tự viết hay dùng sẵn",
          p: [
            "CDC như Debezium đọc transaction log thay cho việc hỏi bảng liên tục: trễ thấp, đổi lại phải vận hành thêm Kafka Connect. MassTransit, NServiceBus, CAP, Wolverine có outbox sẵn. MassTransit từ v9 bán thương mại, nên kiểm giấy phép trước khi chọn.",
            "Dùng thư viện thì vẫn phải hiểu các khe hở trên, vì phần consumer là code của bạn. Bảng outbox và inbox lớn dần, cần job dọn dòng cũ; inbox phải giữ lâu hơn khoảng thời gian broker có thể giao lại.",
          ],
        },
      ],
      fix: {
        title: "Đơn hàng và event trong một lần SaveChanges",
        code: cs`db.Orders.Add(order);
db.Outbox.Add(new OutboxMessage
{
    MessageId = Guid.NewGuid(),          // sinh một lần, đi theo message mãi mãi
    Key       = order.Id.ToString(),     // cùng đơn thì cùng partition
    Type      = "OrderCreated",
    Payload   = JsonSerializer.Serialize(new { order.Id, order.Total }),
});
await db.SaveChangesAsync(ct);           // một transaction, cả hai hoặc không gì cả`,
        why: [
          "Một lần `SaveChanges` đã là một transaction. Không cần tự mở transaction nếu chỉ gọi một lần.",
          "Request trả về ngay sau khi commit. Broker sập thì khách vẫn đặt được hàng, event chờ trong bảng.",
        ],
      },
      mistakes: [
        { wrong: "Có outbox rồi nên coi như exactly-once.", right: "Outbox cho at-least-once. Không có inbox hoặc thao tác idempotent ở phía nhận thì vẫn xử lý trùng." },
        { wrong: "Đánh dấu đã gửi trước khi publish để khỏi gửi trùng.", right: "Trùng thì chống được, mất thì không lấy lại được. Publish xong mới đánh dấu." },
        { wrong: "Bắt mọi exception trong consumer rồi ack cho xong.", right: "Ack nghĩa là đã xử lý. Lỗi tạm thời phải để broker giao lại; lỗi vĩnh viễn thì chuyển sang dead letter và báo người." },
      ],
      followUp: "Có, nếu làm đủ ba điều. Thứ nhất, partition key là mã đơn hàng, để mọi event của một đơn vào cùng partition. Thứ hai, producer giữ thứ tự khi gửi lại: với Kafka là bật `enable.idempotence`; với relay là không vượt qua một event cùng key đang lỗi. Thứ ba, consumer xử lý tuần tự trong từng partition; xử lý song song trong partition là tự phá thứ tự. Chọn key quá thô, ví dụ mã cửa hàng, thì một cửa hàng lớn làm nóng một partition. Chọn quá mịn, ví dụ id ngẫu nhiên, thì mất thứ tự. Tăng số partition cũng đổi nơi key rơi vào, nên event cũ và mới của một đơn có thể nằm ở hai partition. Vì vậy hãy kèm số phiên bản tăng dần trong event để consumer tự phát hiện khi thứ tự sai.",
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Đã có outbox mà công nợ vẫn sai",
          minutes: 60,
          brief: [
            "Công ty điện nước ghi nhận khách trả tiền ở service Thu tiền, rồi báo cho service Công nợ để giảm nợ. Team đã làm outbox và inbox, nhưng mỗi tuần vẫn có vài khách trả tiền rồi mà nợ còn nguyên, và vài khách được giảm nợ hai lần.",
            "Sửa ba lớp để process chết ở bất kỳ điểm nào, chạy lại là đúng:",
            "- `PaymentService.RecordAsync`: có khoản thu là có event, và ngược lại. `Key` của event là mã khách.",
            "- `OutboxRelay.RunOnceAsync`: gửi các event chưa gửi theo thứ tự `Id`. Event gửi lỗi thì để vòng sau gửi lại. Event sau của **cùng khách** phải chờ, khách khác vẫn được gửi. Không ném exception ra ngoài khi bus lỗi.",
            "- `DebtConsumer.HandleAsync`: mỗi `MessageId` chỉ giảm nợ một lần, kể cả khi hai bản trùng được xử lý cùng lúc. Bản trùng thì kết thúc êm, không ném lỗi.",
            "Hai service dùng hai database khác nhau. Mỗi lần gọi `newDb()` cho một context mới.",
          ],
          given: cs`using Microsoft.EntityFrameworkCore;

public class Payment { public int Id { get; set; } public string CustomerId { get; set; } = ""; public long Amount { get; set; } }
public class OutboxMessage
{
    public long Id { get; set; }
    public Guid MessageId { get; set; }
    public string Key { get; set; } = "";
    public long Amount { get; set; }
    public bool Sent { get; set; }
}
public class BillingDb(DbContextOptions<BillingDb> o) : DbContext(o)
{
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<OutboxMessage> Outbox => Set<OutboxMessage>();
}

public class Debt { public string Id { get; set; } = ""; public long Amount { get; set; } }
public class InboxMessage { public Guid Id { get; set; } }   // khóa chính nên không thể có hai dòng trùng
public class DebtDb(DbContextOptions<DebtDb> o) : DbContext(o)
{
    public DbSet<Debt> Debts => Set<Debt>();
    public DbSet<InboxMessage> Inbox => Set<InboxMessage>();
}

public record PaymentRecorded(Guid MessageId, string Key, long Amount);
public interface IBus { Task PublishAsync(PaymentRecorded message); }`,
          starter: cs`using Microsoft.EntityFrameworkCore;

public class PaymentService(BillingDb db)
{
    public async Task RecordAsync(string customerId, long amount)
    {
        var payment = new Payment { CustomerId = customerId, Amount = amount };
        db.Payments.Add(payment);
        await db.SaveChangesAsync();

        db.Outbox.Add(new OutboxMessage { MessageId = Guid.NewGuid(), Key = payment.Id.ToString(), Amount = amount });
        await db.SaveChangesAsync();
    }
}

public class OutboxRelay(Func<BillingDb> newDb, IBus bus)
{
    public async Task RunOnceAsync()
    {
        await using var db = newDb();
        var pending = await db.Outbox.Where(m => !m.Sent).OrderBy(m => m.Id).ToListAsync();
        foreach (var m in pending)
        {
            m.Sent = true;
            await db.SaveChangesAsync();
            try { await bus.PublishAsync(new PaymentRecorded(m.MessageId, m.Key, m.Amount)); }
            catch (Exception) { /* bus lỗi thì bỏ qua, gửi cái tiếp theo */ }
        }
    }
}

public class DebtConsumer(Func<DebtDb> newDb)
{
    public async Task HandleAsync(PaymentRecorded message)
    {
        await using var db = newDb();
        if (await db.Inbox.AnyAsync(i => i.Id == message.MessageId)) return;
        db.Inbox.Add(new InboxMessage { Id = message.MessageId });
        await db.SaveChangesAsync();

        var debt = await db.Debts.SingleAsync(d => d.Id == message.Key);
        debt.Amount -= message.Amount;
        await db.SaveChangesAsync();
    }
}
`,
          tests: cs`using Microsoft.EntityFrameworkCore;

LabDb<BillingDb> Billing() => LabDb<BillingDb>.Memory(o => new BillingDb(o));
LabDb<DebtDb> Debts() => LabDb<DebtDb>.Memory(o => new DebtDb(o)).Seed(d => d.Debts.Add(new Debt { Id = "KH-A", Amount = 500 }));
long DebtOf(LabDb<DebtDb> lab) => lab.Read(d => d.Debts.AsNoTracking().Single(x => x.Id == "KH-A").Amount);

async Task Record(LabDb<BillingDb> lab, string customer, long amount)
{
    await using var db = lab.New();
    await new PaymentService(db).RecordAsync(customer, amount);
}
// Giết process ngay trước lần SaveChanges thứ n
T DieBeforeSave<T>(T db, int n) where T : DbContext
{
    var count = 0;
    db.SavingChanges += (_, _) => { if (++count == n) throw new ProcessKilled(); };
    return db;
}

Lab.Check("Có khoản thu là có event",
    "Hai lần SaveChanges là hai transaction, process chết ở giữa thì khoản thu không có event. Thêm cả hai vào context rồi lưu một lần.",
    async () =>
    {
        for (var n = 1; n <= 3; n++)
        {
            using var lab = Billing();
            try { await using var db = DieBeforeSave(lab.New(), n); await new PaymentService(db).RecordAsync("KH-A", 100); }
            catch (ProcessKilled) { }
            Expect.Equal(lab.Read(d => d.Payments.Count()), lab.Read(d => d.Outbox.Count()), $"số event so với số khoản thu, khi process chết trước lần lưu thứ {n}");
        }
        using var ok = Billing();
        await Record(ok, "KH-A", 100);
        var m = ok.Read(d => d.Outbox.Single());
        Expect.Equal("KH-A", m.Key, "Key của event");
        Expect.Equal(100L, m.Amount, "số tiền trong event");
        Expect.False(m.MessageId == Guid.Empty, "MessageId không được rỗng");
    });

Lab.Check("Bus sập thì event chờ, không mất",
    "Đánh dấu Sent trước khi publish thì publish lỗi là mất luôn. Publish xong mới đánh dấu và lưu.",
    async () =>
    {
        using var lab = Billing();
        await Record(lab, "KH-A", 100);
        var bus = new FakeBus { Fails = _ => true };
        var relay = new OutboxRelay(lab.New, bus);
        await relay.RunOnceAsync();
        Expect.Equal(0, bus.Delivered.Count, "số event tới nơi khi bus sập");
        bus.Fails = _ => false;
        await relay.RunOnceAsync();
        Expect.Equal(1, bus.Delivered.Count, "số event tới nơi sau khi bus sống lại");
        await relay.RunOnceAsync();
        Expect.Equal(1, bus.Delivered.Count, "vòng tiếp theo không gửi lại event đã gửi");
    });

Lab.Check("Process chết ngay lúc đang publish",
    "Đánh dấu Sent rồi mới publish thì chết giữa hai việc là mất event. Chết sau publish mà chưa kịp đánh dấu thì vòng sau gửi lại, với cùng MessageId.",
    async () =>
    {
        using var lab = Billing();
        await Record(lab, "KH-A", 100);
        // Broker đã nhận, nhưng process chết trước khi relay kịp ghi gì thêm
        var bus = new FakeBus();
        try { await new OutboxRelay(() => DieBeforeSave(lab.New(), 1), bus).RunOnceAsync(); } catch (ProcessKilled) { }
        await new OutboxRelay(lab.New, bus).RunOnceAsync();
        Expect.AtLeast(1, bus.Delivered.Count, "số lần event tới nơi");
        Expect.Equal(1, bus.Delivered.Select(m => m.MessageId).Distinct().Count(), "số MessageId khác nhau của một event");

        using var lab2 = Billing();
        await Record(lab2, "KH-A", 100);
        var bus2 = new FakeBus();
        try { await new OutboxRelay(() => DieBeforeSave(lab2.New(), 2), bus2).RunOnceAsync(); } catch (ProcessKilled) { }
        await new OutboxRelay(lab2.New, bus2).RunOnceAsync();
        Expect.AtLeast(1, bus2.Delivered.Count, "số lần event tới nơi khi chết trước lần lưu thứ hai");
    });

Lab.Check("Event lỗi chỉ chặn đúng khách của nó",
    "Bỏ qua event lỗi rồi gửi tiếp thì event sau của khách đó vượt lên trước. Dừng cả vòng thì khách khác chờ oan. Hãy nhớ các Key đã lỗi trong vòng này và bỏ qua event cùng Key.",
    async () =>
    {
        using var lab = Billing();
        await Record(lab, "KH-A", 1);
        await Record(lab, "KH-A", 2);
        await Record(lab, "KH-B", 3);
        var bus = new FakeBus { Fails = m => m.Amount == 1 };
        var relay = new OutboxRelay(lab.New, bus);
        await relay.RunOnceAsync();
        Expect.Sequence(new long[] { 3 }, bus.Delivered.Select(m => m.Amount), "event tới nơi ở vòng đầu");
        bus.Fails = _ => false;
        await relay.RunOnceAsync();
        Expect.Sequence(new long[] { 3, 1, 2 }, bus.Delivered.Select(m => m.Amount), "event tới nơi sau hai vòng");
    });

Lab.Check("Giao trùng thì chỉ giảm nợ một lần",
    "Broker giao at-least-once. Kiểm MessageId trong Inbox trước khi giảm nợ.",
    async () =>
    {
        using var lab = Debts();
        var m = new PaymentRecorded(Guid.NewGuid(), "KH-A", 200);
        var consumer = new DebtConsumer(lab.New);
        await consumer.HandleAsync(m);
        await consumer.HandleAsync(m);
        Expect.Equal(300L, DebtOf(lab), "nợ còn lại");
        await consumer.HandleAsync(m with { MessageId = Guid.NewGuid() });
        Expect.Equal(100L, DebtOf(lab), "nợ sau một khoản thu khác cùng số tiền");
    });

Lab.Check("Consumer chết giữa chừng rồi được giao lại",
    "Dòng inbox và phần giảm nợ phải commit cùng lúc. Ghi inbox trước rồi chết thì lần giao lại bị bỏ qua, khách trả tiền mà nợ còn nguyên.",
    async () =>
    {
        for (var n = 1; n <= 3; n++)
        {
            using var lab = Debts();
            var m = new PaymentRecorded(Guid.NewGuid(), "KH-A", 200);
            try { await new DebtConsumer(() => DieBeforeSave(lab.New(), n)).HandleAsync(m); } catch (ProcessKilled) { }
            await new DebtConsumer(lab.New).HandleAsync(m);
            Expect.Equal(300L, DebtOf(lab), $"nợ còn lại, khi process chết trước lần lưu thứ {n}");
        }
    });

Lab.Check("Hai bản trùng chạy cùng lúc",
    "Cả hai cùng thấy Inbox chưa có. Khóa chính của Inbox chặn bản đến sau: bắt DbUpdateException, kiểm lại Inbox, đã có thì kết thúc êm.",
    async () =>
    {
        using var lab = LabDb<DebtDb>.Concurrent(o => new DebtDb(o)).Seed(d => d.Debts.Add(new Debt { Id = "KH-A", Amount = 500 }));
        var m = new PaymentRecorded(Guid.NewGuid(), "KH-A", 200);
        var raced = false;
        DebtDb Racing()
        {
            var db = lab.New();
            db.SavingChanges += (_, _) =>
            {
                if (raced) return;
                raced = true;
                // Bản trùng chen vào và làm xong trước. Bạn đang giữ khóa ghi thì nó không chen được, vậy cũng an toàn.
                try { new DebtConsumer(lab.New).HandleAsync(m).GetAwaiter().GetResult(); }
                catch (Exception e) when (e.ToString().Contains("locked")) { }
            };
            return db;
        }
        await new DebtConsumer(Racing).HandleAsync(m);
        await new DebtConsumer(lab.New).HandleAsync(m);
        Expect.Equal(300L, DebtOf(lab), "nợ còn lại");
    }, 40000);

Lab.Done();

class ProcessKilled : Exception;
class FakeBus : IBus
{
    public List<PaymentRecorded> Delivered { get; } = [];
    public Func<PaymentRecorded, bool> Fails { get; set; } = _ => false;
    public Task PublishAsync(PaymentRecorded m)
    {
        if (Fails(m)) throw new IOException("Broker không trả lời");
        Delivered.Add(m);
        return Task.CompletedTask;
    }
}
`,
          solution: cs`using Microsoft.EntityFrameworkCore;

public class PaymentService(BillingDb db)
{
    public async Task RecordAsync(string customerId, long amount)
    {
        db.Payments.Add(new Payment { CustomerId = customerId, Amount = amount });
        db.Outbox.Add(new OutboxMessage { MessageId = Guid.NewGuid(), Key = customerId, Amount = amount });
        await db.SaveChangesAsync();
    }
}

public class OutboxRelay(Func<BillingDb> newDb, IBus bus)
{
    public async Task RunOnceAsync()
    {
        await using var db = newDb();
        var blocked = new HashSet<string>();
        foreach (var m in await db.Outbox.Where(m => !m.Sent).OrderBy(m => m.Id).ToListAsync())
        {
            if (blocked.Contains(m.Key)) continue;
            try { await bus.PublishAsync(new PaymentRecorded(m.MessageId, m.Key, m.Amount)); }
            catch (Exception)
            {
                blocked.Add(m.Key);
                continue;
            }
            // Chết ở đây thì vòng sau gửi lại cùng MessageId, consumer sẽ bỏ qua
            m.Sent = true;
            await db.SaveChangesAsync();
        }
    }
}

public class DebtConsumer(Func<DebtDb> newDb)
{
    public async Task HandleAsync(PaymentRecorded message)
    {
        await using var db = newDb();
        if (await db.Inbox.AnyAsync(i => i.Id == message.MessageId)) return;

        db.Inbox.Add(new InboxMessage { Id = message.MessageId });
        var debt = await db.Debts.SingleAsync(d => d.Id == message.Key);
        debt.Amount -= message.Amount;
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException)
        {
            // Chỉ nuốt lỗi khi đúng là bản trùng đã được xử lý, còn lại để broker giao lại
            await using var check = newDb();
            if (!await check.Inbox.AnyAsync(i => i.Id == message.MessageId)) throw;
        }
    }
}
`,
          hints: ["Với mỗi dòng `SaveChangesAsync` và `PublishAsync`, hỏi: process chết ngay sau dòng này thì dữ liệu đang ở đâu, và ai làm nốt? Mỗi lớp trong đề có đúng một chỗ không trả lời được, riêng relay có hai."],
          debrief: "Outbox đóng khe ở bên gửi, inbox đóng khe ở bên nhận, và cả hai đều nhờ cùng một cách: hai thứ phải đúng cùng nhau thì commit cùng nhau. Relay ở giữa không có transaction chung với broker, nên nó chọn gửi trùng thay vì gửi thiếu. Trong thực tế, event cùng khách bị chặn mãi vì một event hỏng cần cảnh báo: theo dõi tuổi của dòng chưa gửi cũ nhất, không chỉ số dòng.",
        },
      ],
      recall: [
        {
          q: "Relay publish thành công rồi process chết trước khi đánh dấu đã gửi. Điều gì xảy ra tiếp?",
          options: [
            { t: "Event được gửi lại với cùng `MessageId`, consumer bỏ qua", ok: true, why: "Đây là at-least-once hoạt động đúng thiết kế. Phần còn lại do inbox lo." },
            { t: "Event bị mất vì relay không biết nó đã gửi hay chưa", why: "Dòng outbox vẫn ở trạng thái chưa gửi, nên vòng sau relay lấy lại nó." },
            { t: "Broker tự nhận ra bản trùng và bỏ đi giúp bạn", why: "Producer idempotent của Kafka chỉ chống trùng do retry trong cùng một phiên producer. Process mới là phiên mới." },
            { t: "Transaction của đơn hàng bị rollback theo", why: "Đơn hàng đã commit từ trước, relay chạy độc lập với nó." },
          ],
        },
        {
          q: "Consumer ghi inbox và `SaveChanges`, sau đó gọi API kho bằng HTTP. Chỗ nào còn hở?",
          options: [
            { t: "Chết sau khi ghi inbox thì API kho không bao giờ được gọi", ok: true, why: "Lần giao lại thấy inbox nên bỏ qua. Lời gọi HTTP không nằm trong transaction, phải dùng khóa idempotency của bên kho và gọi trước khi đánh dấu, hoặc ghi một outbox mới." },
            { t: "Không còn hở, vì inbox đã bảo đảm mỗi message xử lý đúng một lần", why: "Inbox chỉ bảo đảm cho những gì commit cùng nó." },
            { t: "Bảng inbox sẽ lớn dần và làm chậm mọi lần kiểm tra trùng", why: "Đúng là cần dọn, nhưng đó là việc vận hành, không phải khe hở về tính đúng." },
            { t: "API kho có thể bị gọi hai lần khi message được giao lại", why: "Với thứ tự này thì ngược lại: lần giao lại bị bỏ qua nên kho không được gọi lần nào nữa." },
          ],
        },
        {
          q: "Consumer trừ nợ xong thì gặp lỗi mất kết nối database lúc commit. Nên làm gì với message?",
          options: [
            { t: "Không ack, để broker giao lại", ok: true, why: "Lỗi tạm thời và chưa biết commit có thành công không. Giao lại là an toàn vì đã có inbox." },
            { t: "Ack rồi ghi log lỗi để kiểm tra vào hôm sau", why: "Ack là nói đã xử lý xong. Message biến mất, chỉ còn một dòng log." },
            { t: "Chuyển thẳng vào dead letter queue", why: "Dead letter dành cho message không bao giờ xử lý được. Mất kết nối thì vài giây sau là hết." },
          ],
        },
      ],
    },

    "s-saga": {
      can: "Viết được bộ điều phối saga lưu trạng thái, chết ở bước nào cũng chạy tiếp được, bù trừ ngược thứ tự, và không bao giờ báo “đã hủy” khi tiền chưa hoàn.",
      master: ["M2", "M3"],
      minutes: 90,
      sections: [
        {
          h: "Đổi thứ tự bước trước khi viết code bù trừ",
          p: [
            "Bước bù trừ rẻ nhất là bước không cần chạy. Với luồng thu tiền rồi mới kiểm kho, mỗi lần hết hàng là một lần hoàn tiền: mất phí, mất vài ngày của khách, và có thể thất bại. **Giữ hàng trước, thu tiền sau** thì hết hàng chỉ là một câu xin lỗi.",
            "Quy tắc xếp bước: việc dễ thất bại và dễ hoàn tác đứng trước, việc khó hoàn tác đứng sau cùng. Gửi email hay xuất hóa đơn không thu lại được nên để cuối.",
          ],
        },
        {
          h: "Bù trừ không phải rollback",
          p: [
            "Rollback làm như chưa có gì xảy ra. Bù trừ là một giao dịch **mới**: khách thấy hai dòng trong sao kê, một trừ một cộng. Giữa hai dòng đó người khác đã nhìn thấy trạng thái trung gian. Vì vậy giao diện cần có “đang xử lý”, và hàng giữ chỗ cần có hạn.",
            "Mỗi bước và mỗi bước bù trừ phải idempotent, dùng khóa cố định như `DH-15:thu-tien`. Khóa sinh mới ở mỗi lần thử thì bên kia không nhận ra bạn đang hỏi lại.",
          ],
        },
        {
          h: "Timeout: không biết thì phải bù cả bước đó",
          p: [
            "Bên thanh toán từ chối thẻ thì chắc chắn chưa trừ tiền, chỉ bù các bước trước. Bên thanh toán **timeout** thì có thể đã trừ. Thử lại bằng cùng khóa vài lần; vẫn không rõ và quyết định hủy thì phải gửi yêu cầu hoàn cho **chính bước đó**.",
            "Từ đó có một yêu cầu cho bên nhận: hoàn một khoản chưa từng thu phải là việc vô hại, và lệnh thu đến muộn sau lệnh hoàn cùng khóa phải bị từ chối.",
          ],
        },
        {
          h: "Orchestration hay choreography",
          table: {
            head: ["", "Choreography", "Orchestration"],
            rows: [
              ["Cách chạy", "Mỗi service nghe event và tự làm phần mình", "Một bộ điều phối giữ trạng thái và ra lệnh"],
              ["Hợp khi", "Hai, ba bước, ít nhánh lỗi", "Nhiều bước, có timeout, có bù trừ"],
              ["Đơn đang ở đâu?", "Phải ghép event từ nhiều service", "Đọc một dòng trong bảng saga"],
              ["Cái giá", "Luồng nằm rải rác, dễ thành vòng", "Thêm một thành phần phải chạy bền"],
            ],
          },
          p: ["Luồng Order, Inventory, Payment có tiền và có bù trừ nên chọn orchestration. Bộ điều phối thường là một module trong Order service, không nhất thiết là service riêng."],
        },
        {
          h: "Trạng thái phải nằm trong database",
          p: [
            "Bộ điều phối chết là chuyện thường: deploy, scale in, hết bộ nhớ. Sau mỗi bước, lưu saga đang ở đâu. Một job quét các saga dở và gọi tiếp. Vì có thể chết sau khi bước đã làm mà chưa kịp lưu, bước đó sẽ chạy lại, và lại cần idempotent.",
            "Quyết định **chuyển sang bù trừ** cũng phải được lưu trước khi bù bước đầu tiên. Quên lưu thì sau khi khởi động lại, saga đi tiếp về phía trước trong khi một nửa đã bị hoàn.",
          ],
        },
      ],
      fix: {
        title: "Thứ tự bước và trạng thái được lưu",
        code: cs`// Trước: Payment rồi Inventory. Hết hàng là phải hoàn tiền.
// Sau:
//   1. Inventory.Reserve(orderId, hết hạn sau 15 phút)   bù trừ: Release
//   2. Payment.Charge(key: orderId + ":charge")          bù trừ: Refund
//   3. Inventory.Confirm(orderId)                        sau điểm này chỉ đi tới, không quay lui

saga.Status = SagaStatus.Compensating;   // lưu quyết định trước
await db.SaveChangesAsync(ct);
await inventory.ReleaseAsync(key, ct);   // rồi mới làm`,
        why: [
          "Bước thu tiền là **điểm không quay lại**: trước nó thì hủy, sau nó thì thử tới khi xong.",
          "Giữ hàng có hạn nên saga chết hẳn thì hàng cũng tự về kho.",
        ],
      },
      mistakes: [
        { wrong: "Timeout ở bước thu tiền thì coi là thất bại, chỉ trả lại hàng.", right: "Có thể tiền đã trừ. Phải hỏi lại bằng cùng khóa, hoặc hoàn cả bước thu tiền." },
        { wrong: "Hoàn tiền lỗi thì ghi log rồi vẫn đánh dấu đơn là đã hủy.", right: "Giữ saga ở trạng thái cần người xử lý, có cảnh báo và chạy lại được. Đã hủy nghĩa là mọi bước đã bù xong." },
        { wrong: "Giữ trạng thái saga trong biến của hàm vì luồng chỉ mất vài giây.", right: "Vài giây nhân với hàng nghìn đơn mỗi ngày là lần deploy nào cũng có đơn dở. Lưu xuống database sau mỗi bước." },
      ],
      followUp: "Coi hoàn tiền là việc chắc chắn phải làm xong, chỉ chưa biết khi nào. Thử lại với cùng khóa idempotency, khoảng cách tăng dần, trong nhiều giờ chứ không phải vài giây. Trong lúc đó saga ở trạng thái “đang hoàn tiền”, khách thấy đúng câu đó cùng thời hạn dự kiến. Quá số lần hoặc quá thời gian thì chuyển sang “cần người xử lý”, báo cho đội vận hành kèm mã giao dịch, và có nút chạy lại từ đúng bước đang kẹt. Song song, job đối soát hằng ngày so sao kê của cổng thanh toán với bảng đơn: có khoản thu mà đơn đã hủy thì tạo yêu cầu hoàn. Đối soát là lưới cuối cùng, bắt cả những lỗi mà code saga không nghĩ tới.",
      practice: [
        {
          type: "csharp",
          title: "Bộ điều phối đặt chuyến du lịch",
          minutes: 65,
          brief: [
            "Đặt một chuyến gồm ba bước theo thứ tự: giữ phòng, giữ vé tàu, thu tiền. Mỗi bước là một service riêng. Bản hiện tại chạy tốt khi demo; trên production có khách bị thu tiền mà không có phòng, và có chuyến kẹt mãi sau mỗi lần deploy.",
            "Viết lại `TripSaga.RunAsync(id)`. Job nền sẽ gọi lại hàm này cho mọi saga chưa kết thúc, kể cả sau khi process chết.",
            "- Khóa gửi cho mỗi bước là `{id}:{tên bước}`, giống nhau ở mọi lần thử. Các service nhận trùng khóa thì không làm lại.",
            "- `RejectedException`: chắc chắn chưa làm. Bù các bước trước, theo thứ tự ngược.",
            "- `TimeoutException`: không biết đã làm hay chưa. Thử lại, tổng cộng 3 lần. Vẫn timeout thì bù cả bước đó. Hoàn một việc chưa làm là vô hại.",
            "- Bù trừ timeout thì cũng thử tối đa 3 lần. Vẫn lỗi thì lưu và trả `NeedsAttention`; lần gọi sau tiếp tục đúng từ bước đang kẹt.",
            "- Kết thúc là `Completed` (đủ cả ba) hoặc `Cancelled` (đã bù hết). Gọi lại khi đã kết thúc thì không làm gì thêm.",
            "Process có thể chết trước hoặc sau bất kỳ lời gọi nào, kể cả `store.Save`. Khi thật cần chờ giữa các lần thử; ở đây bỏ qua phần chờ.",
          ],
          given: cs`public enum SagaStatus { Running, Compensating, Completed, Cancelled, NeedsAttention }

// Step: do bạn định nghĩa ý nghĩa, miễn là đọc lại biết phải làm gì tiếp
public record SagaState(string Id, SagaStatus Status, int Step);

public interface ISagaStore
{
    SagaState? Load(string id);
    void Save(SagaState state);
}

public interface ITripStep
{
    string Name { get; }
    Task DoAsync(string key);
    Task UndoAsync(string key);
}

public class RejectedException(string why) : Exception(why);`,
          starter: cs`public class TripSaga(ISagaStore store, IReadOnlyList<ITripStep> steps)
{
    public async Task<SagaStatus> RunAsync(string id)
    {
        var done = new List<ITripStep>();
        try
        {
            foreach (var step in steps)
            {
                await step.DoAsync($"{id}:{Guid.NewGuid()}");
                done.Add(step);
            }
            store.Save(new SagaState(id, SagaStatus.Completed, steps.Count));
            return SagaStatus.Completed;
        }
        catch (Exception e) when (e is RejectedException or TimeoutException)
        {
            foreach (var step in done)
            {
                try { await step.UndoAsync($"{id}:{step.Name}"); }
                catch (TimeoutException) { }
            }
            store.Save(new SagaState(id, SagaStatus.Cancelled, 0));
            return SagaStatus.Cancelled;
        }
    }
}
`,
          tests: cs`Lab.Check("Luồng thuận: đủ ba bước, chạy lại không làm thêm",
    "Khóa phải là {id}:{tên bước}. Đọc store trước: đã Completed thì trả về ngay.",
    async () =>
    {
        var w = new World();
        Expect.Equal(SagaStatus.Completed, await w.Run(), "kết quả");
        Expect.Sequence(new[] { "phong:T1:phong", "tau:T1:tau", "tien:T1:tien" }, w.Log, "các lời gọi");
        Expect.Equal(SagaStatus.Completed, await w.Run(), "kết quả khi gọi lại");
        Expect.Equal(3, w.Log.Count, "số lời gọi sau khi gọi lại");
    });

Lab.Check("Bị từ chối thì bù ngược thứ tự",
    "Thẻ bị từ chối nghĩa là chưa thu tiền. Bù vé tàu trước, rồi tới phòng: ngược với lúc làm.",
    async () =>
    {
        var w = new World();
        w.Money.Next(Fault.Reject);
        Expect.Equal(SagaStatus.Cancelled, await w.Run(), "kết quả");
        Expect.Sequence(new[] { "hoàn tau:T1:tau", "hoàn phong:T1:phong" }, w.Log.Where(l => l.StartsWith("hoàn") && !l.Contains("tien")), "thứ tự bù trừ");
        w.ExpectNothingLeft();
    });

Lab.Check("Timeout một lần thì hỏi lại, không thu hai lần",
    "Timeout là không biết. Thử lại bằng cùng một khóa để service nhận ra. Khóa mới mỗi lần là thu tiền hai lần.",
    async () =>
    {
        foreach (var fault in new[] { Fault.TimeoutBefore, Fault.TimeoutAfter })
        {
            var w = new World();
            w.Money.Next(fault);
            Expect.Equal(SagaStatus.Completed, await w.Run(), $"kết quả khi {fault}");
            w.ExpectAllOnce();
        }
    });

Lab.Check("Timeout mãi thì bù cả bước không rõ kết quả",
    "Tiền có thể đã trừ ở lần thử nào đó. Chỉ bù các bước trước là để khách mất tiền. Bù luôn bước đang timeout.",
    async () =>
    {
        foreach (var fault in new[] { Fault.TimeoutBefore, Fault.TimeoutAfter })
        {
            var w = new World();
            w.Money.Next(fault, fault, fault);
            Expect.Equal(SagaStatus.Cancelled, await w.Run(), $"kết quả khi {fault} ba lần");
            Expect.Equal(3, w.Log.Count(l => l == "tien:T1:tien"), "số lần thử thu tiền");
            w.ExpectNothingLeft();
        }
    });

Lab.Check("Hoàn không được thì không báo là đã hủy",
    "Nuốt lỗi của bước bù rồi trả Cancelled là giấu một khoản tiền của khách. Lưu NeedsAttention cùng bước đang kẹt, lần sau làm tiếp từ đó.",
    async () =>
    {
        var w = new World();
        w.Money.Next(Fault.Reject);
        w.Train.NextUndo(Fault.TimeoutBefore, Fault.TimeoutBefore, Fault.TimeoutBefore);
        Expect.Equal(SagaStatus.NeedsAttention, await w.Run(), "kết quả khi hoàn vé tàu lỗi ba lần");
        Expect.Equal(SagaStatus.NeedsAttention, w.Store.Load("T1")?.Status, "trạng thái đã lưu");
        Expect.Equal(SagaStatus.Cancelled, await w.Run(), "kết quả khi job gọi lại");
        w.ExpectNothingLeft();
        Expect.Equal(0, w.Log.SkipWhile(l => !l.StartsWith("hoàn")).Count(l => !l.StartsWith("hoàn")), "số bước đi tới sau khi đã bắt đầu bù");
    });

Lab.Check("Process chết ở bất kỳ điểm nào, chạy lại là đúng",
    "Test giết process ở từng lời gọi, trước và sau khi nó có tác dụng. Lưu trạng thái sau mỗi bước, và lưu quyết định chuyển sang bù trừ TRƯỚC khi bù bước đầu tiên.",
    async () =>
    {
        var scenarios = new (string Name, Action<World> Setup, SagaStatus[] Allowed)[]
        {
            ("mọi bước thành công", _ => { }, [SagaStatus.Completed]),
            ("thẻ bị từ chối", w => w.Money.AlwaysReject = true, [SagaStatus.Cancelled]),
            ("cổng thanh toán timeout", w => w.Money.Next(Fault.TimeoutAfter, Fault.TimeoutAfter, Fault.TimeoutAfter), [SagaStatus.Cancelled, SagaStatus.Completed]),
            ("hết vé tàu", w => w.Train.AlwaysReject = true, [SagaStatus.Cancelled]),
        };
        foreach (var (name, setup, allowed) in scenarios)
            for (var at = 1; at <= 40; at++)
            {
                var w = new World();
                setup(w);
                w.KillAt = at;
                var killed = false;
                SagaStatus result;
                try { result = await w.Run(); }
                catch (ProcessKilled) { killed = true; w.KillAt = 0; result = await w.Run(); }
                Expect.True(allowed.Contains(result), $"Khi {name}, chết ở điểm {at}: kết quả cuối là {result}");
                if (result == SagaStatus.Completed) w.ExpectAllOnce($"khi {name}, chết ở điểm {at}");
                else w.ExpectNothingLeft($"khi {name}, chết ở điểm {at}");
                Expect.Equal(result, w.Store.Load("T1")?.Status, $"trạng thái đã lưu, khi {name}, chết ở điểm {at}");
                if (!killed) break;
            }
    });

Lab.Check("Đang bù thì chết, chạy lại không quay đầu đi tới",
    "Nếu quyết định bù chưa được lưu, lần chạy lại sẽ thử thu tiền lần nữa trong khi vé đã trả. Lần này thẻ lại thành công, và khách mất tiền.",
    async () =>
    {
        var w = new World();
        w.Money.Next(Fault.Reject);
        w.KillAfterUndoOf = "tau";
        try { await w.Run(); } catch (ProcessKilled) { }
        w.KillAfterUndoOf = null;
        Expect.Equal(SagaStatus.Cancelled, await w.Run(), "kết quả sau khi chạy lại");
        w.ExpectNothingLeft();
    });

Lab.Done();

enum Fault { None, Reject, TimeoutBefore, TimeoutAfter }
class ProcessKilled : Exception;

class World
{
    public List<string> Log { get; } = [];
    public FakeStep Room, Train, Money;
    public Store Store;
    public int KillAt;
    public string? KillAfterUndoOf;
    int _point;

    public World()
    {
        Room = new(this, "phong"); Train = new(this, "tau"); Money = new(this, "tien");
        Store = new(this);
    }

    public Task<SagaStatus> Run() => new TripSaga(Store, [Room, Train, Money]).RunAsync("T1");
    public void Point() { if (++_point == KillAt) throw new ProcessKilled(); }

    public void ExpectAllOnce(string when = "")
    {
        foreach (var s in new[] { Room, Train, Money }) Expect.Equal(1, s.Active, $"số lần “{s.Name}” đang có hiệu lực {when}".TrimEnd());
    }
    public void ExpectNothingLeft(string when = "")
    {
        foreach (var s in new[] { Room, Train, Money }) Expect.Equal(0, s.Active, $"số lần “{s.Name}” còn hiệu lực sau khi hủy {when}".TrimEnd());
    }
}

class Store(World w) : ISagaStore
{
    readonly Dictionary<string, SagaState> _rows = [];
    public SagaState? Load(string id) => _rows.GetValueOrDefault(id);
    public void Save(SagaState s) { w.Point(); _rows[s.Id] = s; w.Point(); }
}

class FakeStep(World w, string name) : ITripStep
{
    readonly Dictionary<string, bool> _keys = [];   // true: đang có hiệu lực, false: đã hoàn
    readonly Queue<Fault> _do = new(), _undo = new();
    public string Name => name;
    public bool AlwaysReject;
    public int Active => _keys.Count(k => k.Value);
    public void Next(params Fault[] faults) { foreach (var f in faults) _do.Enqueue(f); }
    public void NextUndo(params Fault[] faults) { foreach (var f in faults) _undo.Enqueue(f); }

    public Task DoAsync(string key)
    {
        w.Point();
        w.Log.Add($"{name}:{key}");
        var fault = _do.TryDequeue(out var f) ? f : Fault.None;
        if (AlwaysReject || fault == Fault.Reject) throw new RejectedException($"{name} từ chối");
        if (fault == Fault.TimeoutBefore) throw new TimeoutException();
        if (_keys.TryGetValue(key, out var active) && !active) throw new RejectedException("khóa này đã bị hoàn");
        _keys[key] = true;
        w.Point();
        if (fault == Fault.TimeoutAfter) throw new TimeoutException();
        return Task.CompletedTask;
    }

    public Task UndoAsync(string key)
    {
        w.Point();
        w.Log.Add($"hoàn {name}:{key}");
        var fault = _undo.TryDequeue(out var f) ? f : Fault.None;
        if (fault == Fault.TimeoutBefore) throw new TimeoutException();
        _keys[key] = false;
        w.Point();
        if (w.KillAfterUndoOf == name) throw new ProcessKilled();
        if (fault == Fault.TimeoutAfter) throw new TimeoutException();
        return Task.CompletedTask;
    }
}
`,
          solution: cs`public class TripSaga(ISagaStore store, IReadOnlyList<ITripStep> steps)
{
    const int MaxAttempts = 3;
    enum Outcome { Done, Rejected, Unknown }

    // Running: Step là bước sắp làm. Compensating, NeedsAttention: Step là bước sắp bù.
    public async Task<SagaStatus> RunAsync(string id)
    {
        var s = store.Load(id) ?? new SagaState(id, SagaStatus.Running, 0);
        if (s.Status is SagaStatus.Completed or SagaStatus.Cancelled) return s.Status;

        while (s.Status == SagaStatus.Running)
        {
            if (s.Step == steps.Count)
            {
                store.Save(s with { Status = SagaStatus.Completed });
                return SagaStatus.Completed;
            }
            var step = steps[s.Step];
            s = await TryAsync(() => step.DoAsync(Key(id, step))) switch
            {
                Outcome.Done => s with { Step = s.Step + 1 },
                Outcome.Rejected => s with { Status = SagaStatus.Compensating, Step = s.Step - 1 },
                _ => s with { Status = SagaStatus.Compensating },   // không rõ kết quả nên bù cả bước này
            };
            store.Save(s);
        }

        while (s.Step >= 0)
        {
            var step = steps[s.Step];
            if (await TryAsync(() => step.UndoAsync(Key(id, step))) != Outcome.Done)
            {
                store.Save(s with { Status = SagaStatus.NeedsAttention });
                return SagaStatus.NeedsAttention;
            }
            s = s with { Status = SagaStatus.Compensating, Step = s.Step - 1 };
            store.Save(s);
        }
        store.Save(s with { Status = SagaStatus.Cancelled });
        return SagaStatus.Cancelled;
    }

    static string Key(string id, ITripStep step) => $"{id}:{step.Name}";

    static async Task<Outcome> TryAsync(Func<Task> call)
    {
        var timedOut = false;
        for (var attempt = 1; attempt <= MaxAttempts; attempt++)
        {
            try { await call(); return Outcome.Done; }
            // Từng timeout rồi mới bị từ chối thì lần trước vẫn có thể đã làm
            catch (RejectedException) { return timedOut ? Outcome.Unknown : Outcome.Rejected; }
            catch (TimeoutException) { timedOut = true; }
        }
        return Outcome.Unknown;
    }
}
`,
          hints: ["Tách thành hai vòng lặp: đi tới khi `Running`, đi lùi khi `Compensating`. Sau mỗi bước chỉ có một dòng `store.Save`, và trạng thái vừa lưu phải đủ để vòng lặp biết làm gì tiếp mà không cần biến nào trong bộ nhớ."],
          debrief: "Trạng thái nằm trong store chứ không nằm trong biến, nên chết ở đâu cũng chỉ làm lại một bước. Bước làm lại vô hại vì khóa cố định. `NeedsAttention` là một kết quả trung thực: hệ thống nói rõ còn việc phải làm. Với MassTransit state machine hay Durable Functions, bạn được cho sẵn phần lưu và chạy lại, còn ba quyết định ở bài này vẫn là của bạn: thứ tự bước, xử lý timeout, và khi nào gọi người.",
        },
      ],
      recall: [
        {
          q: "Saga gồm: giữ hàng, thu tiền, xuất hóa đơn điện tử. Vì sao xuất hóa đơn đứng cuối?",
          options: [
            { t: "Hóa đơn đã phát hành khó thu hồi nhất, nên chỉ làm khi mọi thứ khác đã chắc", ok: true, why: "Hủy hóa đơn điện tử phải làm thủ tục riêng. Việc khó hoàn tác đứng sau cùng." },
            { t: "Xuất hóa đơn chậm nhất nên để cuối cho khách đỡ phải chờ", why: "Tốc độ không quyết định thứ tự. Việc chậm có thể đẩy ra hàng đợi mà vẫn đứng ở vị trí khác." },
            { t: "Bù trừ chạy ngược thứ tự nên hóa đơn sẽ được hủy đầu tiên", why: "Đúng là chạy ngược, nhưng mục tiêu là để không bao giờ phải hủy nó." },
            { t: "Hóa đơn không cần idempotent nên đứng ở đâu cũng được", why: "Nó càng cần idempotent: xuất hai hóa đơn cho một đơn là sai sổ sách." },
          ],
        },
        {
          q: "Bước giữ phòng timeout cả ba lần và bạn quyết định hủy. Cần bù những gì?",
          options: [
            { t: "Bước giữ phòng và mọi bước đã xong trước nó", ok: true, why: "Timeout nghĩa là phòng có thể đã được giữ. Không trả thì phòng trống mà không ai đặt được." },
            { t: "Chỉ các bước đã xong trước nó, vì giữ phòng đã thất bại", why: "Timeout không phải thất bại. Bạn chỉ không nhận được trả lời." },
            { t: "Không bù gì, chờ phòng tự hết hạn giữ", why: "Hạn giữ là lưới dự phòng. Các bước trước, có thể gồm tiền, thì không tự hết hạn." },
          ],
        },
        {
          q: "Luồng có hai bước: tạo tài khoản, rồi gửi email chào mừng. Có cần orchestrator không?",
          options: [
            { t: "Không, một event `AccountCreated` qua outbox là đủ", ok: true, why: "Không có bù trừ, không có nhánh lỗi nghiệp vụ. Email lỗi thì consumer tự thử lại." },
            { t: "Có, vì mọi luồng qua hai service đều cần saga", why: "Saga giải quyết việc phải hoàn tác. Ở đây không có gì để hoàn tác." },
            { t: "Có, vì cần biết email đã gửi hay chưa", why: "Trạng thái gửi nằm ở service email. Theo dõi nó không cần một bộ điều phối." },
          ],
        },
      ],
    },

    "s-resilience": {
      can: "Tính được vì sao một đối tác chậm làm cạn tài nguyên, rồi viết lớp bảo vệ có timeout, giới hạn đồng thời, circuit breaker và phương án thay thế.",
      master: ["M1", "M2", "M3"],
      minutes: 85,
      sections: [
        {
          h: "Chậm nguy hiểm hơn chết",
          p: [
            "Số việc đang dở = số việc mỗi giây × thời gian mỗi việc (định luật Little). 200 lượt checkout mỗi giây, mỗi lượt gọi đối tác 0,2 giây là 40 lượt đang dở. Đối tác chậm lên 30 giây thì thành **6.000**, không tính retry.",
            "Mỗi lượt dở giữ bộ nhớ, một kết nối ra ngoài, và nếu code mở transaction trước khi gọi thì giữ luôn một kết nối database. Pool database mặc định 100, nên những màn hình không liên quan gì đến vận chuyển cũng chết theo. Đối tác trả lỗi ngay thì không có chuyện này.",
          ],
        },
        {
          h: "Bốn lớp, mỗi lớp chặn một thứ",
          table: {
            head: ["Lớp", "Chặn điều gì", "Đặt bao nhiêu"],
            rows: [
              ["Timeout mỗi lần gọi", "Một lần gọi giữ tài nguyên quá lâu", "Hơn p99 lúc bình thường một chút, không lấy 30 giây cho chắc"],
              ["Giới hạn đồng thời (bulkhead)", "Một phụ thuộc ăn hết tài nguyên chung", "Tải đỉnh × p99, cộng dư"],
              ["Circuit breaker", "Tiếp tục gọi vào chỗ đang hỏng", "Theo tỷ lệ lỗi trên một số lượt tối thiểu"],
              ["Fallback", "Người dùng nhận lỗi", "Phí ước tính, dữ liệu cũ, hoặc ẩn tính năng"],
            ],
          },
          p: ["Timeout một mình chưa đủ: 200 lượt mỗi giây × 2 giây timeout vẫn là 400 lượt dở."],
          after: ["Fallback là quyết định nghiệp vụ. Phí ship ước tính thì được; số dư tài khoản ước tính thì không. Hỏi người phụ trách sản phẩm trước khi có sự cố."],
        },
        {
          h: "Retry nhân tải lên đúng lúc hệ thống yếu nhất",
          p: [
            "Client thử 3 lần, gateway thử 3 lần, service thử 3 lần thì một lượt bấm thành tối đa 27 lần gọi. Chỉ retry ở **một** tầng, thường là tầng gần chỗ lỗi nhất, có khoảng cách tăng dần và **jitter** để các client không cùng thử lại một lúc.",
            "Chỉ retry thao tác idempotent. `AddStandardResilienceHandler()` mặc định gọi lại cả `POST`, tắt bằng `o.Retry.DisableForUnsafeHttpMethods()`.",
          ],
        },
        {
          h: "Ba trạng thái của circuit breaker",
          p: [
            "**Đóng**: gọi bình thường và đếm lỗi. Lỗi quá ngưỡng thì **mở**: trả kết quả thay thế ngay, không gọi. Hết thời gian nghỉ thì **nửa mở**: cho đúng một lượt đi thăm dò. Thành công thì đóng, thất bại thì mở lại.",
            "Bẫy hay gặp khi tự viết: hết giờ nghỉ thì thả hàng trăm lượt đang chờ vào cùng lúc, và đối tác vừa gượng dậy lại ngã. Bẫy thứ hai: tính cả lượt người dùng tự đóng trang vào số lỗi.",
          ],
        },
        {
          h: "Trong .NET dùng gì",
          p: [
            "`Microsoft.Extensions.Http.Resilience` dựng trên Polly 8, gói sẵn giới hạn đồng thời, tổng thời gian, retry, breaker và timeout mỗi lần. Trên production hãy dùng nó. Bài lab dưới cho bạn tự viết một lần để hiểu các ngưỡng đang làm gì, rồi sẽ chỉnh thư viện đúng.",
          ],
        },
      ],
      fix: {
        title: "Resilience cho đối tác vận chuyển",
        code: cs`builder.Services.AddHttpClient<ShippingClient>(c => c.BaseAddress = new("https://api.van-chuyen.example"))
    .AddStandardResilienceHandler(o =>
    {
        o.AttemptTimeout.Timeout = TimeSpan.FromSeconds(1);          // p99 bình thường 400 ms
        o.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(3);     // gồm cả các lần thử lại
        o.Retry.MaxRetryAttempts = 1;
        o.Retry.DisableForUnsafeHttpMethods();                       // không gọi lại POST tạo vận đơn
        o.RateLimiter.DefaultRateLimiterOptions.PermitLimit = 100;   // trần số lượt đang dở
        o.CircuitBreaker.SamplingDuration = TimeSpan.FromSeconds(10);
        o.CircuitBreaker.MinimumThroughput = 20;
        o.CircuitBreaker.FailureRatio = 0.5;
    });`,
        why: [
          "Tổng thời gian phải nhỏ hơn mức khách chịu chờ và nhỏ hơn timeout của tầng gọi bạn.",
          "`SamplingDuration` phải từ hai lần `AttemptTimeout` trở lên, thư viện kiểm điều này lúc khởi động.",
        ],
      },
      mistakes: [
        { wrong: "Tăng timeout lên 60 giây vì đối tác hay chậm.", right: "Số lượt dở tăng theo timeout. Đặt ngắn và có phương án thay thế." },
        { wrong: "Retry ở cả client, gateway và service cho chắc.", right: "Số lần gọi nhân với nhau. Chọn một tầng để retry." },
        { wrong: "Mở transaction, gọi đối tác, rồi commit.", right: "Kết nối database bị giữ suốt lời gọi. Gọi trước hoặc sau transaction, dùng khóa idempotency để nối hai phần." },
      ],
      followUp: "Đó là **retry storm**. Ba tầng, mỗi tầng tối đa 3 lần, là 3 × 3 × 3 = 27 lần gọi cho một thao tác của người dùng. Service vừa quá tải thì nhận gấp nhiều lần tải, nên không hồi phục được dù nguyên nhân ban đầu đã hết. Cách chặn: chỉ một tầng được retry; các tầng khác trả lỗi ngay. Thêm **retry budget**: tổng số lần thử lại không quá 10% số lượt bình thường, quá thì thôi. Truyền hạn chót xuống dưới để tầng trong không làm tiếp việc mà tầng ngoài đã bỏ. Server quá tải trả `503` kèm `Retry-After`, và client tôn trọng nó. Jitter giúp dàn đều các lần thử, nhưng không giảm tổng số lần, nên không thay được các cách trên.",
      practice: [
        {
          type: "steps",
          title: "Tính trước khi viết",
          minutes: 15,
          brief: [
            "Checkout nhận 150 lượt mỗi giây lúc cao điểm. Mỗi lượt gọi API phí vận chuyển một lần. Bình thường p99 là 400 ms.",
            "Service có 5 pod. Client, gateway và service của bạn đều được cấu hình thử tối đa 3 lần (tính cả lần đầu).",
          ],
          steps: [
            {
              kind: "number",
              q: "Đối tác chậm lên 20 giây, không có timeout. Khi ổn định, có bao nhiêu lượt gọi đang dở trên cả hệ thống, chưa tính retry?",
              unit: "lượt", answer: 3000, tolerance: 1,
              why: "150 lượt mỗi giây × 20 giây = 3.000 lượt, tức 600 lượt trên mỗi pod.",
              traps: [
                { value: 600, why: "Đó là số lượt trên mỗi pod. Đề hỏi cả hệ thống." },
                { value: 60, why: "Bạn dùng 400 ms của lúc bình thường. Đối tác giờ mất 20 giây." },
              ],
            },
            {
              kind: "number",
              q: "Đối tác trả lỗi mọi lượt. Một lần khách bấm nút tạo ra tối đa bao nhiêu lần gọi tới đối tác?",
              unit: "lần", answer: 27, tolerance: 0,
              why: "Mỗi tầng nhân lên: 3 × 3 × 3 = 27. Với 150 lượt mỗi giây, đối tác nhận tới 4.050 lần gọi mỗi giây đúng lúc họ đang hỏng.",
              traps: [
                { value: 9, why: "Bạn cộng ba tầng lại. Tầng ngoài thử lại thì tầng trong chạy lại từ đầu, nên phải nhân." },
                { value: 64, why: "Bạn tính 3 lần thử lại cộng lần đầu. Đề nói tối đa 3 lần gồm cả lần đầu." },
              ],
            },
            {
              kind: "number",
              q: "Mỗi pod nên cho tối đa khoảng bao nhiêu lượt gọi đồng thời, nếu lấy tải đỉnh × p99 bình thường rồi nhân 2 để dư?",
              unit: "lượt", answer: 24, tolerance: 1,
              why: "Mỗi pod nhận 150 / 5 = 30 lượt mỗi giây. 30 × 0,4 = 12 lượt đang dở, nhân 2 là 24. Vượt con số này là dấu hiệu đối tác đang chậm, không phải khách đông.",
              traps: [
                { value: 120, why: "Đó là cho cả 5 pod. Giới hạn đặt trong từng process." },
                { value: 12, why: "Bạn quên phần dư. Đúng 12 thì một nhịp đông bình thường cũng bị từ chối." },
              ],
            },
          ],
          debrief: "Ba con số này quyết định cấu hình: timeout bao nhiêu, trần bao nhiêu, và retry ở mấy tầng. Đoán chúng thì lớp bảo vệ hoặc vô dụng, hoặc tự chặn khách lúc bình thường.",
        },
        {
          type: "csharp",
          title: "Cổng gọi API tỷ lệ phí ship",
          minutes: 50,
          brief: [
            "Viết `QuoteGateway.QuoteAsync(parcel, ct)`, lớp duy nhất được gọi đối tác. Mọi trường hợp hỏng đều trả `Quote.Estimate` (phí ước tính) để khách vẫn đặt được hàng.",
            "- Mỗi lần gọi có tối đa `Timeout`. Hết giờ thì hủy lời gọi (qua token) và trả ước tính.",
            "- Tối đa `MaxConcurrent` lượt gọi đang dở. Lượt thừa nhận ước tính **ngay**, không xếp hàng.",
            "- `FailureThreshold` lần hỏng **liên tiếp** (lỗi hoặc timeout) thì mở mạch trong `BreakFor`: không gọi đối tác. Một lần thành công đưa bộ đếm về 0.",
            "- Hết `BreakFor` thì cho đúng **một** lượt thăm dò, các lượt khác vẫn nhận ước tính. Thăm dò thành công thì đóng mạch, hỏng thì mở thêm một kỳ `BreakFor`.",
            "- Khách tự hủy (`ct`) thì ném `OperationCanceledException`, không tính là lỗi của đối tác, và không được làm mạch kẹt.",
            "- Không retry. Lớp này được dùng chung bởi nhiều thread.",
            "Thời gian lấy từ `TimeProvider`: `time.GetUtcNow()` và `new CancellationTokenSource(delay, time)`.",
          ],
          given: cs`public record Quote(long Fee, bool IsEstimate)
{
    public static readonly Quote Estimate = new(35_000, true);
}

public interface ICarrier { Task<Quote> QuoteAsync(string parcel, CancellationToken ct); }

public record GatewayOptions(TimeSpan Timeout, int MaxConcurrent, int FailureThreshold, TimeSpan BreakFor);`,
          starter: cs`public class QuoteGateway(ICarrier carrier, GatewayOptions options, TimeProvider time)
{
    public async Task<Quote> QuoteAsync(string parcel, CancellationToken ct)
    {
        for (var attempt = 1; ; attempt++)
        {
            try { return await carrier.QuoteAsync(parcel, ct); }
            catch (Exception) when (attempt < 3) { }
        }
    }
}
`,
          tests: cs`GatewayOptions Opt(int max = 10, int fails = 3) => new(TimeSpan.FromSeconds(1), max, fails, TimeSpan.FromSeconds(30));
var none = CancellationToken.None;
async Task<T> Soon<T>(Task<T> task, string what)
{
    if (await Task.WhenAny(task, Task.Delay(3000)) != task) Expect.Fail($"{what}: chờ 3 giây chưa thấy trả lời");
    return await task;
}

Lab.Check("Bình thường thì trả giá thật",
    "Đừng để lớp bảo vệ chặn cả lúc đối tác khỏe. Một lần gọi, một kết quả.",
    async () =>
    {
        var c = new FakeCarrier(); var g = new QuoteGateway(c, Opt(), new ManualTime());
        Expect.Equal(new Quote(20_000, false), await Soon(g.QuoteAsync("P1", none), "gọi bình thường"), "báo giá");
        Expect.Equal(1, c.Calls, "số lần gọi đối tác");
    });

Lab.Check("Đối tác lỗi thì trả ước tính, không gọi lại",
    "Đề yêu cầu không retry: lúc đối tác hỏng, gọi lại chỉ thêm tải. Bắt lỗi và trả Quote.Estimate.",
    async () =>
    {
        var c = new FakeCarrier { Mode = Mode.Fail }; var g = new QuoteGateway(c, Opt(), new ManualTime());
        Expect.Equal(Quote.Estimate, await Soon(g.QuoteAsync("P1", none), "gọi khi lỗi"), "báo giá");
        Expect.Equal(1, c.Calls, "số lần gọi đối tác");
    });

Lab.Check("Đối tác treo thì hết giờ là cắt",
    "Tạo CancellationTokenSource(options.Timeout, time), nối với ct của khách, truyền token đã nối cho đối tác.",
    async () =>
    {
        var c = new FakeCarrier { Mode = Mode.Hang }; var t = new ManualTime(); var g = new QuoteGateway(c, Opt(), t);
        var call = g.QuoteAsync("P1", none);
        await c.WaitForCalls(1);
        t.Advance(TimeSpan.FromSeconds(1.1));
        Expect.Equal(Quote.Estimate, await Soon(call, "sau khi hết timeout"), "báo giá");
        Expect.Equal(0, c.InFlight, "số lời gọi còn treo ở đối tác");
    });

Lab.Check("Quá trần đồng thời thì trả ngay",
    "Dùng SemaphoreSlim.Wait(0) hoặc bộ đếm: không lấy được chỗ thì trả ước tính luôn. WaitAsync() không giới hạn là biến thành hàng đợi.",
    async () =>
    {
        var c = new FakeCarrier { Mode = Mode.Hang }; var t = new ManualTime(); var g = new QuoteGateway(c, Opt(max: 10, fails: 1000), t);
        var calls = Enumerable.Range(0, 50).Select(i => Task.Run(() => g.QuoteAsync($"P{i}", none))).ToList();
        await c.WaitForCalls(10);
        await Soon(Task.WhenAll(await WaitDone(calls, 40)), "40 lượt thừa");
        Expect.Equal(10, c.Calls, "số lượt tới được đối tác");
        t.Advance(TimeSpan.FromSeconds(1.1));
        await Soon(Task.WhenAll(calls), "10 lượt đang treo sau khi hết giờ");
        c.Mode = Mode.Ok;
        var again = await Soon(Task.WhenAll(Enumerable.Range(0, 10).Select(i => g.QuoteAsync($"Q{i}", none))), "10 lượt sau đó");
        Expect.Equal(10, again.Count(q => !q.IsEstimate), "số lượt có giá thật sau khi trả hết chỗ");
    });

Lab.Check("Bị chặn vì quá trần không tính là đối tác lỗi",
    "Lượt không gọi đối tác thì không nói gì về sức khỏe của họ. Chỉ đếm lỗi của lượt đã gọi thật.",
    async () =>
    {
        var c = new FakeCarrier { Mode = Mode.Hang }; var t = new ManualTime(); var g = new QuoteGateway(c, Opt(max: 1, fails: 3), t);
        var first = g.QuoteAsync("P0", none);
        await c.WaitForCalls(1);
        for (var i = 0; i < 10; i++) await Soon(g.QuoteAsync("X", none), "lượt bị chặn");
        t.Advance(TimeSpan.FromSeconds(1.1));
        await Soon(first, "lượt đầu");
        c.Mode = Mode.Ok;
        Expect.False((await Soon(g.QuoteAsync("P1", none), "lượt sau")).IsEstimate, "Mạch đã mở oan: chỉ có 1 lần hỏng thật");
    });

Lab.Check("Hỏng liên tiếp đủ số lần thì ngừng gọi",
    "Đếm số lần hỏng liên tiếp, một lần thành công đưa về 0. Đủ ngưỡng thì ghi lại thời điểm được gọi lại.",
    async () =>
    {
        var c = new FakeCarrier(); var t = new ManualTime(); var g = new QuoteGateway(c, Opt(fails: 3), t);
        async Task Call(Mode m) { c.Mode = m; await Soon(g.QuoteAsync("P", none), "gọi"); }
        await Call(Mode.Fail); await Call(Mode.Fail); await Call(Mode.Ok);
        await Call(Mode.Fail); await Call(Mode.Fail);
        Expect.Equal(5, c.Calls, "số lần gọi khi chưa có 3 lần hỏng liên tiếp");
        await Call(Mode.Fail);
        Expect.Equal(6, c.Calls, "lần hỏng thứ ba liên tiếp");
        c.Mode = Mode.Ok;
        for (var i = 0; i < 20; i++) Expect.True((await Soon(g.QuoteAsync("P", none), "gọi khi mạch mở")).IsEstimate, "Mạch đang mở phải trả ước tính");
        Expect.Equal(6, c.Calls, "số lần gọi trong lúc mạch mở");
    });

Lab.Check("Hết giờ nghỉ chỉ thả một lượt thăm dò",
    "Thả tất cả vào cùng lúc thì đối tác vừa dậy lại ngã. Cần một cờ “đang thăm dò”, đặt và đọc trong cùng một khóa.",
    async () =>
    {
        var c = new FakeCarrier { Mode = Mode.Fail }; var t = new ManualTime(); var g = new QuoteGateway(c, Opt(max: 50, fails: 3), t);
        for (var i = 0; i < 3; i++) await Soon(g.QuoteAsync("P", none), "làm hỏng");
        t.Advance(TimeSpan.FromSeconds(31));
        c.Mode = Mode.Hang;
        var calls = Enumerable.Range(0, 20).Select(_ => Task.Run(() => g.QuoteAsync("P", none))).ToList();
        await c.WaitForCalls(4);
        await Soon(Task.WhenAll(await WaitDone(calls, 19)), "19 lượt không thăm dò");
        Expect.Equal(4, c.Calls, "số lần gọi, gồm 3 lần đầu và 1 lượt thăm dò");
        t.Advance(TimeSpan.FromSeconds(1.1));
        await Soon(Task.WhenAll(calls), "lượt thăm dò hết giờ");
        c.Mode = Mode.Ok;
        await Soon(g.QuoteAsync("P", none), "ngay sau khi thăm dò hỏng");
        Expect.Equal(4, c.Calls, "thăm dò hỏng thì mạch phải mở thêm một kỳ, số lần gọi");
        t.Advance(TimeSpan.FromSeconds(31));
        Expect.False((await Soon(g.QuoteAsync("P", none), "thăm dò lần hai")).IsEstimate, "Thăm dò thành công phải trả giá thật");
        Expect.False((await Soon(g.QuoteAsync("P", none), "sau khi đóng mạch")).IsEstimate, "Mạch phải đóng lại sau khi thăm dò thành công");
    });

Lab.Check("Khách hủy thì không đổ lỗi cho đối tác",
    "Khách đóng trang không nói gì về đối tác. Phân biệt bằng ct.IsCancellationRequested, ném tiếp và đừng đếm.",
    async () =>
    {
        var c = new FakeCarrier { Mode = Mode.Hang }; var t = new ManualTime(); var g = new QuoteGateway(c, Opt(fails: 3), t);
        for (var i = 0; i < 5; i++)
        {
            using var user = new CancellationTokenSource();
            var call = g.QuoteAsync("P", user.Token);
            await c.WaitForCalls(i + 1);
            user.Cancel();
            await Expect.ThrowsAsync<OperationCanceledException>(() => Soon(call, "khách hủy"), "khi khách hủy");
        }
        c.Mode = Mode.Ok;
        Expect.False((await Soon(g.QuoteAsync("P", none), "lượt sau")).IsEstimate, "Khách hủy 5 lần không được làm mở mạch");
    });

Lab.Check("Khách hủy đúng lượt thăm dò, mạch không kẹt",
    "Cờ “đang thăm dò” phải được hạ trong mọi đường ra, kể cả khi khách hủy. Quên thì không ai được thăm dò nữa và mạch mở vĩnh viễn.",
    async () =>
    {
        var c = new FakeCarrier { Mode = Mode.Fail }; var t = new ManualTime(); var g = new QuoteGateway(c, Opt(fails: 3), t);
        for (var i = 0; i < 3; i++) await Soon(g.QuoteAsync("P", none), "làm hỏng");
        t.Advance(TimeSpan.FromSeconds(31));
        c.Mode = Mode.Hang;
        using var user = new CancellationTokenSource();
        var probe = g.QuoteAsync("P", user.Token);
        await c.WaitForCalls(4);
        user.Cancel();
        await Expect.ThrowsAsync<OperationCanceledException>(() => Soon(probe, "thăm dò bị khách hủy"), "khi khách hủy lượt thăm dò");
        c.Mode = Mode.Ok;
        t.Advance(TimeSpan.FromSeconds(31));
        Expect.False((await Soon(g.QuoteAsync("P", none), "lượt sau")).IsEstimate, "Mạch bị kẹt ở trạng thái mở");
    });

Lab.Done();

static async Task<List<Task<Quote>>> WaitDone(List<Task<Quote>> calls, int n)
{
    for (var i = 0; i < 300 && calls.Count(c => c.IsCompleted) < n; i++) await Task.Delay(10);
    var done = calls.Where(c => c.IsCompleted).ToList();
    Expect.AtLeast(n, done.Count, "số lượt được trả lời ngay trong khi đối tác treo");
    return done;
}

enum Mode { Ok, Fail, Hang }
class FakeCarrier : ICarrier
{
    int _calls, _inFlight;
    public volatile Mode Mode = Mode.Ok;
    public int Calls => Volatile.Read(ref _calls);
    public int InFlight => Volatile.Read(ref _inFlight);
    public async Task<Quote> QuoteAsync(string parcel, CancellationToken ct)
    {
        var mode = Mode;
        Interlocked.Increment(ref _inFlight);
        Interlocked.Increment(ref _calls);
        try
        {
            if (mode == Mode.Hang) await Task.Delay(Timeout.Infinite, ct);
            await Task.Yield();
            if (mode == Mode.Fail) throw new HttpRequestException("503");
            return new Quote(20_000, false);
        }
        finally { Interlocked.Decrement(ref _inFlight); }
    }
    public async Task WaitForCalls(int n)
    {
        for (var i = 0; i < 300 && Calls < n; i++) await Task.Delay(10);
        Expect.AtLeast(n, Calls, "số lần gọi tới đối tác");
    }
}

// Đồng hồ do test điều khiển
class ManualTime : TimeProvider
{
    readonly object _gate = new();
    readonly List<Timer> _timers = [];
    DateTimeOffset _now = new(2026, 12, 26, 0, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() { lock (_gate) return _now; }
    public override long TimestampFrequency => TimeSpan.TicksPerSecond;
    public override long GetTimestamp() => GetUtcNow().Ticks;
    public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan due, TimeSpan period)
    {
        var timer = new Timer(this, () => callback(state));
        timer.Change(due, period);
        lock (_gate) _timers.Add(timer);
        return timer;
    }
    public void Advance(TimeSpan by)
    {
        List<Timer> due;
        lock (_gate)
        {
            _now += by;
            due = _timers.Where(t => t.Due <= _now).ToList();
            foreach (var t in due) t.Due = DateTimeOffset.MaxValue;
        }
        foreach (var t in due) t.Fire();
    }
    sealed class Timer(ManualTime owner, Action fire) : ITimer
    {
        public DateTimeOffset Due = DateTimeOffset.MaxValue;
        public void Fire() => fire();
        public bool Change(TimeSpan due, TimeSpan period)
        {
            lock (owner._gate) Due = due < TimeSpan.Zero ? DateTimeOffset.MaxValue : owner._now + due;
            return true;
        }
        public void Dispose() { lock (owner._gate) owner._timers.Remove(this); }
        public ValueTask DisposeAsync() { Dispose(); return default; }
    }
}
`,
          solution: cs`public class QuoteGateway(ICarrier carrier, GatewayOptions options, TimeProvider time)
{
    readonly SemaphoreSlim _slots = new(options.MaxConcurrent);
    readonly Lock _gate = new();
    int _failures;
    bool _open, _probing;
    DateTimeOffset _retryAt;

    public async Task<Quote> QuoteAsync(string parcel, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        if (!_slots.Wait(0)) return Quote.Estimate;
        try
        {
            if (!TryEnter(out var probe)) return Quote.Estimate;
            bool? success = null;   // null: không kết luận được gì về đối tác
            try
            {
                using var timeout = new CancellationTokenSource(options.Timeout, time);
                using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct, timeout.Token);
                var quote = await carrier.QuoteAsync(parcel, linked.Token);
                success = true;
                return quote;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
            catch (Exception)
            {
                success = false;
                return Quote.Estimate;
            }
            finally { Report(success, probe); }
        }
        finally { _slots.Release(); }
    }

    bool TryEnter(out bool probe)
    {
        lock (_gate)
        {
            probe = false;
            if (!_open) return true;
            if (_probing || time.GetUtcNow() < _retryAt) return false;
            return probe = _probing = true;
        }
    }

    void Report(bool? success, bool probe)
    {
        lock (_gate)
        {
            if (probe) _probing = false;
            else if (_open) return;   // kết quả muộn của lượt đi trước khi mạch mở
            if (success is null) return;
            if (success.Value) { _failures = 0; _open = false; return; }
            if (!probe && ++_failures < options.FailureThreshold) return;
            _open = true;
            _failures = 0;
            _retryAt = time.GetUtcNow() + options.BreakFor;
        }
    }
}
`,
          hints: ["Tách hai hàm nhỏ chạy trong `lock`: một hàm hỏi “được gọi không, và có phải lượt thăm dò không”, một hàm báo kết quả với ba khả năng: thành công, hỏng, không kết luận được. Phần `await` nằm ngoài `lock`."],
          debrief: "Ba lớp bảo vệ có ba câu hỏi khác nhau: lượt này lâu quá chưa, đang có bao nhiêu lượt, và gần đây đối tác có khỏe không. Lỗi khó nhất ở breaker tự viết luôn nằm ở nửa mở: thả quá nhiều, hoặc quên hạ cờ. Đó là lý do nên dùng Polly trên production, và là thứ bạn cần nhìn vào khi đọc breaker của người khác.",
        },
      ],
      recall: [
        {
          q: "Đối tác trả lỗi 500 ngay trong 5 ms, tới 100% số lượt. Vì sao hệ thống của bạn ít gặp nguy hơn khi họ chậm 30 giây?",
          options: [
            { t: "Mỗi lượt chỉ giữ tài nguyên 5 ms nên không dồn lại", ok: true, why: "Số việc dở = tốc độ × thời gian. Thời gian ngắn thì không có gì để cạn." },
            { t: "Lỗi 500 được `HttpClient` tự động thử lại", why: "`HttpClient` không tự retry. Nếu có handler retry thì tải còn tăng thêm." },
            { t: "Lỗi 500 làm circuit breaker mở, còn chậm thì không", why: "Breaker đếm cả timeout. Nhưng ở đây chưa cần breaker thì cũng đã ít nguy hiểm hơn." },
          ],
        },
        {
          q: "Breaker hết giờ nghỉ. 300 lượt đang tới. Bao nhiêu lượt nên được gọi đối tác?",
          options: [
            { t: "Một hoặc vài lượt thăm dò, phần còn lại nhận phương án thay thế", ok: true, why: "Đối tác vừa hồi phục chưa chắc chịu được tải đầy. Thăm dò trước rồi mới mở." },
            { t: "Tất cả, vì thời gian nghỉ đã đủ để đối tác hồi phục", why: "Thời gian nghỉ là con số bạn đoán. Dồn 300 lượt vào là cách làm nó sập lại." },
            { t: "Không lượt nào, chờ người vận hành đóng mạch bằng tay", why: "Khi đó mỗi trục trặc vài giây thành một sự cố cần người trực." },
          ],
        },
        {
          q: "Đâu là phương án thay thế tệ khi API kiểm tra số dư ví không trả lời?",
          options: [
            { t: "Dùng số dư đọc được lần trước để cho khách thanh toán", ok: true, why: "Số dư cũ có thể đã tiêu hết. Thà báo khách thử lại còn hơn cho chi quá số dư." },
            { t: "Báo ví đang bận và mời khách chọn cách thanh toán khác", why: "Trung thực và khách vẫn mua được hàng. Đây là phương án tốt." },
            { t: "Nhận đơn ở trạng thái chờ thanh toán, giữ hàng 15 phút", why: "Không hứa điều chưa biết, có hạn rõ ràng. Đây là phương án tốt." },
          ],
        },
      ],
    },

    "s-grpc": {
      can: "Dùng trace để trả lời “chuyển sang gRPC thì nhanh hơn bao nhiêu”, chọn đúng chỗ đáng chuyển, và review được file `.proto` để không làm hỏng client cũ.",
      master: ["M3", "M5"],
      minutes: 45,
      sections: [
        {
          h: "Đo phần có thể tiết kiệm trước",
          p: [
            "gRPC dùng HTTP/2 và protobuf nhị phân. So với JSON, payload nhỏ hơn và parse nhanh hơn. Nhưng nó chỉ giảm được **phần thời gian dành cho serialization và truyền**. Nếu một lời gọi mất 18 ms mà serialization chiếm 0,6 ms, trần tiết kiệm là 3%.",
            "Lời gọi nội bộ chậm thường vì gọi nối tiếp nhiều lần, hoặc vì query phía sau. Gộp 14 lời gọi thành một lời gọi theo lô thì nhanh hơn mọi giao thức.",
          ],
        },
        {
          h: "Khi nào gRPC đáng",
          table: {
            head: ["Tình huống", "Chọn", "Lý do"],
            rows: [
              ["Rất nhiều message nhỏ, CPU đốt ở serialization", "gRPC", "Đúng phần nó giảm được"],
              ["Cần stream liên tục hai chiều", "gRPC", "Có sẵn streaming, có flow control"],
              ["Nhiều ngôn ngữ, cần contract chặt", "gRPC", "Sinh client từ một file `.proto`"],
              ["API công khai, trình duyệt gọi trực tiếp", "REST", "Trình duyệt cần gRPC-Web hoặc lớp chuyển JSON"],
              ["Dữ liệu cache được bằng HTTP", "REST", "CDN và proxy hiểu `GET`, không hiểu gRPC"],
            ],
          },
          p: ["Contract chặt không phải đặc quyền của gRPC: OpenAPI cũng sinh được client. Khác biệt là với gRPC bạn không thể bỏ qua contract."],
        },
        {
          h: "Cân bằng tải: kết nối sống lâu",
          p: [
            "Service của Kubernetes cân bằng theo **kết nối**, không theo request. HTTP/1.1 mở nhiều kết nối nên tải tự dàn. HTTP/2 dồn mọi request vào một kết nối sống lâu, nên client bám vào một pod. Pod mới thêm vào không nhận được gì.",
            "Hai cách chữa: để client tự chia bằng headless Service và `RoundRobinConfig` của `Grpc.Net.Client`, hoặc đặt một proxy tầng 7 hiểu HTTP/2 như Envoy hay Linkerd ở giữa.",
          ],
        },
        {
          h: "Protobuf nhận ra field bằng số, không bằng tên",
          p: ["Trên dây chỉ có số field và kiểu. Từ đó có luật tiến hóa schema:"],
          list: [
            "Thêm field với số mới: an toàn. Client cũ bỏ qua.",
            "Đổi số của một field, hoặc dùng lại số cũ cho ý nghĩa khác: dữ liệu bị đọc sai mà không có lỗi nào.",
            "Xóa field: phải `reserved` cả số và tên để không ai dùng lại.",
            "Đổi tên field: an toàn trên dây, nhưng hỏng nếu có nơi dùng JSON.",
            "Giá trị 0 và “không gửi” trông giống nhau với kiểu số của proto3. Cần phân biệt thì khai `optional`.",
          ],
          after: ["Luôn đặt **deadline** cho lời gọi. gRPC mặc định không có, nên một service treo là client chờ mãi. Deadline cũng có thể truyền tiếp xuống các service phía sau."],
        },
      ],
      fix: {
        title: "Client gRPC tự chia tải và có deadline",
        code: cs`// Headless Service: DNS trả về IP của từng pod
var channel = GrpcChannel.ForAddress("dns:///pricing-headless:8080", new GrpcChannelOptions
{
    Credentials = ChannelCredentials.Insecure,   // trong cluster, TLS do mesh lo; nếu không có mesh thì dùng TLS
    ServiceConfig = new() { LoadBalancingConfigs = { new RoundRobinConfig() } },
});
var reply = await new Pricing.PricingClient(channel).QuoteAsync(
    request, deadline: DateTime.UtcNow.AddMilliseconds(300), cancellationToken: ct);`,
        why: [
          "Tạo channel một lần và dùng chung. Mỗi channel là một nhóm kết nối, tạo mới cho mỗi request thì mất hết lợi ích.",
          "Deadline là thời điểm tuyệt đối, tính bằng UTC.",
        ],
      },
      mistakes: [
        { wrong: "Chuyển cả 40 service sang gRPC vì benchmark trên mạng nhanh gấp nhiều lần.", right: "Benchmark đo riêng serialization. Lấy trace của mình, xem serialization chiếm bao nhiêu phần trăm." },
        { wrong: "Xóa một field rồi dùng lại số của nó cho field mới.", right: "Client cũ đọc field mới bằng ý nghĩa cũ. Khai `reserved` và lấy số tiếp theo." },
        { wrong: "Thêm pod để giảm tải cho service gRPC sau một Service thường.", right: "Kết nối cũ không tự chuyển sang pod mới. Cần chia tải phía client hoặc proxy tầng 7." },
      ],
      followUp: "Khác ở đơn vị được chia. `ClusterIP` Service chọn pod lúc **mở kết nối**. REST trên HTTP/1.1 mở nhiều kết nối và hay mở lại, nên tải tự dàn khá đều. gRPC dồn mọi request vào một kết nối HTTP/2 sống hàng giờ, nên client nào bám pod nào thì ở đó; pod mới scale ra không có việc. Ba cách: headless Service (`clusterIP: None`) để DNS trả về từng pod và client dùng `RoundRobinConfig`; proxy tầng 7 như Envoy, Linkerd hay Istio chia theo từng request; hoặc phía server đặt tuổi tối đa cho kết nối để client phải kết nối lại định kỳ, cách này đơn giản nhưng chỉ dàn đều dần. Với headless Service, nhớ rằng client chỉ biết pod mới khi hỏi lại DNS.",
      sources: [
        { t: "gRPC client-side load balancing trong .NET", u: "https://learn.microsoft.com/aspnet/core/grpc/loadbalancing" },
      ],
      practice: [
        {
          type: "steps",
          title: "Đề xuất chuyển 40 service",
          minutes: 25,
          brief: [
            "Team muốn chuyển 40 service sang gRPC trong hai quý, lý do là “checkout đang chậm”. Bạn được mời cho ý kiến trong buổi họp chiều nay.",
            "Bên dưới là file `.proto` thử nghiệm bản 2, sẽ thay bản 1 đang có 3 client dùng. Dòng ghi chú cho biết bản 1 khác gì.",
          ],
          code: {
            lang: "protobuf",
            text: raw`syntax = "proto3";
package pricing;

message QuoteRequest {
  string sku = 1;
  int32 quantity = 2;
  string voucher_code = 5;        // mới thêm, bản 1 không có số 5
}

message QuoteReply {
  int64 price_vnd = 1;
  string currency = 2;            // bản 1: số 2 là "int64 discount_vnd", đã bỏ
  int64 shipping_fee = 4;         // bản 1: "shipping_fee" là số 3
  string note = 6;                // bản 1: tên là "message", vẫn số 6
  int32 stock_left = 7;           // mới. Client ẩn nút mua khi bằng 0. Kho lỗi thì không gán
}`,
          },
          evidence: [
            { id: "checkout", title: "Trace checkout, p50", key: true, body: "POST /checkout                       310 ms\n  14 lần GET /products/{id}, nối tiếp  252 ms   (mỗi lần 18 ms)\n     trong đó serialization JSON        0,6 ms mỗi lần\n     query database                      14 ms mỗi lần\n  POST /orders                           40 ms" },
            { id: "telemetry", title: "Service nhận dữ liệu cảm biến", key: true, body: "40.000 message mỗi giây, mỗi message khoảng 1,5 KB JSON\nDùng 40 nhân CPU, profiler: 45% ở System.Text.Json\nBản thử với protobuf: phần serialization còn 1/5 CPU" },
            { id: "browser", title: "Ai gọi service nào", body: "6 service được trình duyệt gọi trực tiếp\nCatalog có CDN phía trước, tỷ lệ trúng cache 82%\n31 service còn lại chỉ nhận dưới 50 lượt mỗi giây" },
            { id: "pods", title: "Thử nghiệm Pricing gRPC, sau khi tăng từ 4 lên 8 pod", key: true, body: "Pod 1 tới 4: CPU 85 tới 92%\nPod 5 tới 8: CPU 1%\nClient: 4 pod, mỗi pod giữ một kết nối\nKubernetes Service loại ClusterIP" },
          ],
          steps: [
            {
              kind: "number",
              q: "Chuyển 14 lời gọi sản phẩm sang gRPC, giả sử serialization về 0. Checkout nhanh hơn tối đa bao nhiêu mili giây?",
              unit: "ms", answer: 8.4, tolerance: 0.1,
              why: "14 × 0,6 = 8,4 ms trên tổng 310 ms, khoảng 2,7%. Khách không cảm nhận được.",
              traps: [
                { value: 0.6, why: "Đó là một lời gọi. Checkout có 14 lời gọi." },
                { value: 252, tolerance: 1, why: "Đó là toàn bộ thời gian của 14 lời gọi. gRPC không làm query database biến mất." },
              ],
            },
            {
              kind: "one",
              q: "Muốn checkout nhanh hẳn trong tuần này, làm gì?",
              options: [
                { t: "Thêm endpoint lấy nhiều sản phẩm một lần, checkout gọi đúng một lần", ok: true, why: "Một query `IN` thay cho 14 vòng gọi nối tiếp. 252 ms còn khoảng một phần mười, không đổi giao thức." },
                { t: "Chuyển riêng checkout và catalog sang gRPC trước, các service khác làm sau", why: "Trần tiết kiệm là 8,4 ms, và catalog mất luôn CDN đang gánh 82% lượt đọc." },
                { t: "Chạy 14 lời gọi song song bằng `Task.WhenAll` và giữ nguyên API", why: "Nhanh hơn nối tiếp nhiều, dùng tạm được. Nhưng vẫn 14 query cho mỗi lượt checkout, dồn vào cùng một lúc." },
                { t: "Tăng số pod của service catalog để mỗi lời gọi nhanh hơn", why: "Mỗi lời gọi mất 14 ms trong database. Thêm pod không làm một query nhanh hơn." },
              ],
            },
            {
              kind: "number",
              q: "Service cảm biến chuyển sang protobuf. Từ 40 nhân CPU còn cần khoảng bao nhiêu nhân?",
              unit: "nhân", answer: 25.6, tolerance: 0.5,
              why: "Serialization chiếm 45% × 40 = 18 nhân, còn 1/5 là 3,6. Phần khác giữ nguyên 22. Tổng 25,6 nhân, giảm 36%. Đây là chỗ đáng chuyển.",
              traps: [
                { value: 8, why: "Bạn chia cả 40 nhân cho 5. Chỉ 45% là serialization." },
                { value: 22, tolerance: 0.3, why: "Bạn bỏ hẳn phần serialization. Protobuf vẫn tốn 1/5 phần đó." },
              ],
            },
            {
              kind: "one",
              q: "Vì sao pod 5 tới 8 của Pricing gần như không có việc?",
              options: [
                { t: "Bốn kết nối HTTP/2 mở từ trước vẫn bám bốn pod cũ", ok: true, why: "ClusterIP chọn pod lúc mở kết nối. Bốn client, bốn kết nối sống lâu, nên tối đa bốn pod có việc." },
                { t: "Pod mới chưa qua readiness nên Service chưa đưa vào danh sách", why: "Chưa sẵn sàng thì không có dòng CPU ổn định 1%, và lý do này chỉ kéo dài vài phút." },
                { t: "HPA tính CPU trung bình nên dừng scale trước khi tải dàn đều", why: "HPA quyết định số pod, không quyết định request đi vào pod nào." },
                { t: "gRPC không chạy được với nhiều hơn bốn pod nếu thiếu service mesh", why: "Không có giới hạn như vậy. Client tự chia tải với headless Service là đủ." },
              ],
            },
            {
              kind: "lines",
              q: "Đánh dấu các dòng trong file `.proto` làm sai dữ liệu với client bản 1, hoặc khiến client không phân biệt được hai tình huống khác nhau.",
              lines: [
                { at: "string currency = 2;", label: "Dùng lại số 2 với kiểu khác", why: "Bản 1 đọc số 2 là số tiền giảm giá kiểu `int64`. Khác kiểu thì client cũ bỏ giá trị đi và thấy giảm giá bằng 0. Phải `reserved 2;` và lấy số mới." },
                { at: "int64 shipping_fee = 4;", label: "Đổi số của field đang dùng", why: "Client cũ đọc phí ship ở số 3, giờ không còn, nên luôn thấy 0 đồng mà không có lỗi nào." },
                { at: "int32 stock_left = 7;", label: "Không phân biệt được 0 và không gửi", why: "Kho lỗi thì không gán, client nhận 0 và ẩn nút mua của hàng vẫn còn. Khai `optional int32` để biết có gửi hay không." },
              ],
              decoys: [
                { at: "string voucher_code = 5;", why: "Thêm field với số chưa ai dùng là an toàn. Bỏ trống số 3 và 4 cũng không sao." },
                { at: "string note = 6;", why: "Trên dây chỉ có số 6 và kiểu, đổi tên không ảnh hưởng client nhị phân. Chỉ hỏng nếu có nơi dùng dạng JSON." },
              ],
              maxWrong: 1,
            },
            {
              kind: "one",
              q: "Bạn đề xuất gì trong buổi họp?",
              options: [
                { t: "Sửa checkout bằng API theo lô, chuyển service cảm biến sang gRPC, 38 service còn lại giữ nguyên", ok: true, why: "Mỗi việc gắn với một con số: 252 ms và 18 nhân CPU. Phần còn lại không có vấn đề nào mà gRPC giải quyết." },
                { t: "Chuyển đủ 40 service nhưng kéo ra bốn quý, để cả công ty dùng thống nhất một giao thức", why: "Thống nhất có giá trị, nhưng 31 service dưới 50 lượt mỗi giây không nhận lại gì, 6 service cho trình duyệt còn khó hơn trước." },
                { t: "Từ chối gRPC hoàn toàn vì khó debug và team chưa có ai từng vận hành", why: "Service cảm biến giảm 36% CPU là lợi ích thật. Từ chối hết cũng là quyết định không dùng số liệu." },
                { t: "Chuyển mọi service nội bộ, giữ REST cho 6 service mà trình duyệt gọi trực tiếp", why: "Nghe hợp lý vì đúng sách. Nhưng checkout vẫn chậm sau hai quý làm việc, vì nguyên nhân không nằm ở giao thức." },
              ],
            },
          ],
          debrief: "Đề xuất bắt đầu bằng một công nghệ, bạn đưa nó về hai con số: 8,4 ms và 14,4 nhân CPU. Một nơi gRPC vô ích, một nơi rất đáng. Khi thật sự chuyển, hai thứ dễ hỏng nhất là chia tải và số field, và cả hai đều hỏng trong im lặng.",
        },
      ],
      recall: [
        {
          q: "Cần bỏ field `discount = 4` khỏi message đang có nhiều client dùng. Cách đúng?",
          options: [
            { t: "Xóa field và thêm `reserved 4; reserved \"discount\";`", ok: true, why: "Trình biên dịch sẽ chặn người sau dùng lại số hoặc tên đó." },
            { t: "Xóa field, field mới sẽ lấy số 4 để khỏi hở", why: "Số bị hở không tốn gì. Dùng lại số là client cũ đọc sai ý nghĩa." },
            { t: "Giữ nguyên số 4 và đổi kiểu sang `string` cho ghi chú", why: "Đổi kiểu làm client cũ không đọc được, và không có thông báo nào." },
          ],
        },
        {
          q: "Service A gọi B bằng gRPC, không đặt deadline. B bị treo. Điều gì xảy ra với A?",
          options: [
            { t: "Lời gọi chờ vô hạn, request dồn lại trong A", ok: true, why: "gRPC trong .NET không có deadline mặc định. Phải tự đặt cho từng lời gọi." },
            { t: "Hết 100 giây thì lỗi, giống mặc định của `HttpClient`", why: "Client gRPC tắt timeout 100 giây của `HttpClient` để không cắt các stream dài." },
            { t: "HTTP/2 tự phát hiện và chuyển sang pod khác của B", why: "Kết nối vẫn sống, chỉ xử lý bị treo. Không có gì tự chuyển." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-senior-distributed",
    title: "Hành trình của một kiện hàng",
    goal: "Viết bộ xử lý event chịu được giao trùng, sai thứ tự và chết giữa chừng, rồi xử lý một đêm hàng đợi tồn đọng chỉ bằng số liệu.",
    master: ["M1", "M2", "M3"],
    minutes: 120,
    brief: [
      "Công ty giao hàng có trang theo dõi kiện. Event trạng thái đến từ máy quét ở 60 kho qua Kafka. Trang theo dõi đôi khi báo “đã giao” rồi quay lại “đang vận chuyển”.",
      "Phần một: viết lại bộ xử lý event. Phần hai: trực đêm khuyến mãi, hàng đợi tồn đọng nửa triệu event.",
    ],
    parts: [
      {
        type: "csharp",
        requires: "ef",
        title: "Bộ xử lý event theo phiên bản",
        minutes: 80,
        brief: [
          "Mỗi event có `Version` đếm từ 1 cho từng kiện, do hệ thống nguồn đánh. Event có thể đến trùng, đến sai thứ tự, và process có thể chết bất cứ lúc nào.",
          "Viết `TrackingProjector.HandleAsync(e)`:",
          "- Áp dụng event đúng thứ tự phiên bản 1, 2, 3… cho từng kiện. Mỗi lần áp dụng thì cập nhật dòng `Parcel` (trạng thái, `Version`) và thêm một dòng `History`.",
          "- Event đến sớm (thiếu phiên bản ở giữa) thì cất vào `Parked`, chưa đổi gì trên `Parcel`. Khi phiên bản còn thiếu tới, áp dụng luôn các event đang cất nối tiếp nó rồi xóa chúng khỏi `Parked`.",
          "- Event cũ hoặc trùng, kể cả trùng với event đang cất, thì bỏ qua êm.",
          "- Event có `Status` không nằm trong `Known` là event hỏng: ghi vào `DeadLetters` một lần, không ném lỗi, không đổi `Parcel`. Kiện khác vẫn chạy bình thường. Nguồn sẽ phát lại event đúng với cùng phiên bản.",
          "- Hàm trả về mà không ném lỗi nghĩa là đã xử lý xong, broker sẽ không giao lại.",
          "Event cùng kiện luôn vào cùng partition nên không có hai thread xử lý một kiện cùng lúc.",
        ],
        given: cs`using Microsoft.EntityFrameworkCore;

public record ParcelEvent(string ParcelId, int Version, string Status);

public class Parcel { public string Id { get; set; } = ""; public int Version { get; set; } public string Status { get; set; } = ""; }
public class History { public int Id { get; set; } public string ParcelId { get; set; } = ""; public int Version { get; set; } public string Status { get; set; } = ""; }
public class Parked { public string ParcelId { get; set; } = ""; public int Version { get; set; } public string Status { get; set; } = ""; }
public class DeadLetter { public string ParcelId { get; set; } = ""; public int Version { get; set; } public string Status { get; set; } = ""; }

public class TrackingDb(DbContextOptions<TrackingDb> o) : DbContext(o)
{
    public DbSet<Parcel> Parcels => Set<Parcel>();
    public DbSet<History> History => Set<History>();
    public DbSet<Parked> Parked => Set<Parked>();
    public DbSet<DeadLetter> DeadLetters => Set<DeadLetter>();
    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Parked>().HasKey(p => new { p.ParcelId, p.Version });
        b.Entity<DeadLetter>().HasKey(p => new { p.ParcelId, p.Version });
        b.Entity<History>().HasIndex(h => new { h.ParcelId, h.Version }).IsUnique();
    }
}

public static class Statuses
{
    public static readonly HashSet<string> Known = ["da-nhan", "roi-kho", "toi-kho", "dang-giao", "da-giao"];
}`,
        starter: cs`using Microsoft.EntityFrameworkCore;

public class TrackingProjector(Func<TrackingDb> newDb)
{
    public async Task HandleAsync(ParcelEvent e)
    {
        await using var db = newDb();
        var parcel = await db.Parcels.FindAsync(e.ParcelId);
        if (parcel is null) db.Parcels.Add(parcel = new Parcel { Id = e.ParcelId });

        parcel.Status = e.Status;
        parcel.Version = e.Version;
        await db.SaveChangesAsync();

        db.History.Add(new History { ParcelId = e.ParcelId, Version = e.Version, Status = e.Status });
        await db.SaveChangesAsync();
    }
}
`,
        tests: cs`using Microsoft.EntityFrameworkCore;

string[] flow = ["da-nhan", "roi-kho", "toi-kho", "dang-giao", "da-giao"];
ParcelEvent E(int v, string parcel = "K1") => new(parcel, v, flow[v - 1]);
LabDb<TrackingDb> Db() => LabDb<TrackingDb>.Memory(o => new TrackingDb(o));
async Task Send(LabDb<TrackingDb> lab, params ParcelEvent[] events) { foreach (var e in events) await new TrackingProjector(lab.New).HandleAsync(e); }

void ExpectState(LabDb<TrackingDb> lab, int version, string when, string parcel = "K1")
{
    using var db = lab.New();
    var row = db.Parcels.AsNoTracking().SingleOrDefault(p => p.Id == parcel);
    Expect.Equal(version, row?.Version ?? 0, $"phiên bản của kiện {parcel} {when}");
    if (version > 0) Expect.Equal(flow[version - 1], row!.Status, $"trạng thái của kiện {parcel} {when}");
    Expect.Sequence(Enumerable.Range(1, version), db.History.Where(h => h.ParcelId == parcel).OrderBy(h => h.Id).Select(h => h.Version).ToList(), $"thứ tự các dòng lịch sử {when}");
}

Lab.Check("Đúng thứ tự và giao trùng",
    "So e.Version với phiên bản hiện tại của kiện: nhỏ hơn hoặc bằng thì đã xử lý rồi, bỏ qua.",
    async () =>
    {
        using var lab = Db();
        await Send(lab, E(1), E(1), E(2), E(1), E(3), E(2));
        ExpectState(lab, 3, "sau khi có bản trùng");
    });

Lab.Check("Đến sớm thì chờ, đủ rồi thì áp dụng liền mạch",
    "Phiên bản lớn hơn hiện tại + 1 là đang thiếu. Cất vào Parked. Khi áp dụng xong một event, lặp để lấy tiếp event đang cất có phiên bản kế tiếp.",
    async () =>
    {
        using var lab = Db();
        await Send(lab, E(1), E(4), E(3));
        ExpectState(lab, 1, "khi còn thiếu phiên bản 2");
        Expect.Equal(2, lab.Read(d => d.Parked.Count()), "số event đang cất");
        await Send(lab, E(3), E(2));
        ExpectState(lab, 4, "sau khi phiên bản 2 tới");
        Expect.Equal(0, lab.Read(d => d.Parked.Count()), "số event còn cất");
    });

Lab.Check("Kiện chưa từng thấy mà event đầu tiên đến sớm",
    "Chưa có dòng Parcel thì phiên bản hiện tại là 0. Event 3 tới trước phải được cất, và trang theo dõi không được hiện trạng thái của nó.",
    async () =>
    {
        using var lab = Db();
        await Send(lab, E(3));
        ExpectState(lab, 0, "khi mới có phiên bản 3");
        await Send(lab, E(2), E(1));
        ExpectState(lab, 3, "sau khi đủ 1, 2, 3");
    });

Lab.Check("Mọi hoán vị, có trùng, đều ra cùng một kết quả",
    "Thử đủ 120 thứ tự của 5 event, mỗi event gửi hai lần. Kết quả sai ở một thứ tự nghĩa là còn phụ thuộc vào thứ tự đến.",
    async () =>
    {
        using var lab = Db();
        foreach (var order in Permute([1, 2, 3, 4, 5]))
        {
            var id = "K" + string.Concat(order);   // mỗi thứ tự là một kiện riêng
            await Send(lab, order.SelectMany((v, i) => new[] { E(v, id), E(order[i / 2], id) }).ToArray());
            ExpectState(lab, 5, $"khi event đến theo thứ tự {string.Join(",", order)}", id);
            Expect.Equal(0, lab.Read(d => d.Parked.Count()), "số event còn cất");
        }
    }, 60000);

Lab.Check("Event hỏng không chặn ai",
    "Ném lỗi thì broker giao lại mãi và cả partition đứng. Ghi vào DeadLetters rồi trả về bình thường. Ghi trùng thì bỏ qua.",
    async () =>
    {
        using var lab = Db();
        var bad = new ParcelEvent("K1", 2, "???");
        await Send(lab, E(1), bad, bad, E(3), E(1, "K2"), E(2, "K2"));
        Expect.Equal(1, lab.Read(d => d.DeadLetters.Count()), "số dòng trong DeadLetters");
        ExpectState(lab, 1, "sau event hỏng");
        ExpectState(lab, 2, "trong khi K1 có event hỏng", "K2");
        await Send(lab, E(2));
        ExpectState(lab, 3, "sau khi nguồn phát lại phiên bản 2 đúng");
    });

Lab.Check("Process chết ở bất kỳ lần lưu nào",
    "Parcel, History và Parked phải đổi trong cùng một SaveChanges. Lưu hai lần thì chết ở giữa là lịch sử thiếu dòng, mà lần giao lại thì bị coi là trùng.",
    async () =>
    {
        int[] order = [2, 1, 4, 5, 3];
        for (var kill = 1; kill <= 12; kill++)
        {
            using var lab = Db();
            var saves = 0;
            TrackingDb Dying()
            {
                var db = lab.New();
                db.SavingChanges += (_, _) => { if (++saves == kill) throw new ProcessKilled(); };
                return db;
            }
            foreach (var v in order)
                try { await new TrackingProjector(Dying).HandleAsync(E(v)); }
                catch (ProcessKilled) { await new TrackingProjector(Dying).HandleAsync(E(v)); }
            ExpectState(lab, 5, $"khi process chết ở lần lưu thứ {kill}");
        }
    });

Lab.Done();

static IEnumerable<int[]> Permute(int[] items)
{
    if (items.Length <= 1) { yield return items; yield break; }
    for (var i = 0; i < items.Length; i++)
        foreach (var rest in Permute([.. items[..i], .. items[(i + 1)..]]))
            yield return [items[i], .. rest];
}
class ProcessKilled : Exception;
`,
        solution: cs`using Microsoft.EntityFrameworkCore;

public class TrackingProjector(Func<TrackingDb> newDb)
{
    public async Task HandleAsync(ParcelEvent e)
    {
        await using var db = newDb();
        if (!Statuses.Known.Contains(e.Status))
        {
            if (await db.DeadLetters.FindAsync(e.ParcelId, e.Version) is not null) return;
            db.DeadLetters.Add(new DeadLetter { ParcelId = e.ParcelId, Version = e.Version, Status = e.Status });
            await db.SaveChangesAsync();
            return;
        }

        var parcel = await db.Parcels.FindAsync(e.ParcelId);
        var current = parcel?.Version ?? 0;
        if (e.Version <= current) return;

        if (e.Version > current + 1)
        {
            if (await db.Parked.FindAsync(e.ParcelId, e.Version) is not null) return;
            db.Parked.Add(new Parked { ParcelId = e.ParcelId, Version = e.Version, Status = e.Status });
            await db.SaveChangesAsync();
            return;
        }

        if (parcel is null) db.Parcels.Add(parcel = new Parcel { Id = e.ParcelId });
        var parked = await db.Parked.Where(p => p.ParcelId == e.ParcelId).ToDictionaryAsync(p => p.Version);
        Apply(e.Version, e.Status);
        while (parked.TryGetValue(parcel.Version + 1, out var next))
        {
            db.Parked.Remove(next);
            Apply(next.Version, next.Status);
        }
        await db.SaveChangesAsync();   // Parcel, History và Parked đổi cùng nhau

        void Apply(int version, string status)
        {
            parcel.Version = version;
            parcel.Status = status;
            db.History.Add(new History { ParcelId = e.ParcelId, Version = version, Status = status });
        }
    }
}
`,
        hints: ["Có đúng bốn trường hợp: hỏng, cũ, sớm, đúng lượt. Viết mỗi trường hợp thành một nhánh có một lần `SaveChanges` duy nhất."],
        debrief: "Số phiên bản do nguồn đánh làm được hai việc một lúc: chống trùng và giữ thứ tự, nên không cần bảng inbox riêng. Phần còn thiếu trong thực tế là hạn chờ: event cất quá lâu nghĩa là phiên bản ở giữa đã mất thật, cần cảnh báo và cách hỏi lại nguồn.",
      },
      {
        type: "steps",
        title: "Nửa triệu event tồn đọng",
        minutes: 40,
        brief: [
          "22:40, cảnh báo: trang theo dõi chậm 15 phút so với thực tế. Consumer `tracking` đang tụt lại.",
          "Bạn được mở tối đa **5** trong 9 bằng chứng.",
        ],
        budget: 5,
        evidence: [
          { id: "lag", title: "Độ tụt của consumer group", key: true, body: "Tổng tồn đọng lúc 22:40: 540.000 event\nEvent mới: 600 mỗi giây, đều từ 20:00\nTrước 22:20: tồn đọng gần 0, xử lý 600 mỗi giây" },
          { id: "consumer", title: "Tốc độ xử lý của consumer", key: true, body: "Topic có 12 partition, 12 consumer\nTrước 22:20: 4 ms mỗi event, tức tối đa 250 event mỗi giây mỗi consumer\nTừ 22:20: 80 ms mỗi event, tức tối đa 12,5 event mỗi giây mỗi consumer" },
          { id: "trace", title: "Trace một event lúc 22:30", key: true, body: "Handle ParcelEvent                 80 ms\n  UPDATE Parcels, INSERT History    3 ms\n  POST https://sms-gateway/send    76 ms   (trước 22:20 không có span này)" },
          { id: "changes", title: "Nhật ký thay đổi", key: true, body: "20:00  Bắt đầu khuyến mãi\n22:18  Bật cờ sms-on-delivery: gửi SMS ngay trong consumer tracking\n22:35  Người trực trước tăng consumer từ 12 lên 24" },
          { id: "db", title: "Database của service theo dõi", body: "CPU 18%, thời gian câu lệnh p99 5 ms, không đổi" },
          { id: "group", title: "Phân công partition sau 22:35", key: true, body: "24 consumer trong group\n12 consumer: mỗi cái một partition\n12 consumer: không được giao partition nào\nTốc độ xử lý chung không đổi" },
          { id: "broker", title: "Broker Kafka", body: "Ba broker khỏe, đĩa 41%, không có partition thiếu bản sao\nThời gian giữ message: 7 ngày" },
          { id: "sms", title: "Cổng SMS", body: "p50 75 ms, tỷ lệ lỗi 0,1%, như mọi ngày\nGiới hạn hợp đồng: 200 tin mỗi giây" },
          { id: "dlq", title: "Dead letter của tracking", body: "3 dòng trong ngày, đều từ một máy quét ở kho Long An, trước 18:00" },
        ],
        steps: [
          {
            kind: "one",
            q: "Nguyên nhân khiến consumer tụt lại là gì?",
            options: [
              { t: "Lời gọi SMS nằm trong consumer làm mỗi event lâu gấp 20 lần", ok: true, why: "Từ 4 ms lên 80 ms đúng lúc bật cờ, và trace cho thấy 76 ms nằm ở SMS." },
              { t: "Khuyến mãi làm số event tăng vượt khả năng xử lý", why: "600 event mỗi giây từ 20:00 mà tới 22:20 vẫn không tồn đọng." },
              { t: "Cổng SMS bị chậm trong giờ cao điểm", why: "SMS vẫn 75 ms như mọi ngày. Điều mới là bạn gọi nó ở đây." },
              { t: "Database không theo kịp số lần ghi", why: "CPU 18% và câu lệnh vẫn 5 ms." },
            ],
          },
          {
            kind: "one",
            q: "Vì sao tăng consumer từ 12 lên 24 không giúp gì?",
            options: [
              { t: "Mỗi partition chỉ có một consumer trong group, mà topic có 12 partition", ok: true, why: "12 consumer thừa ngồi không. Số partition là trần của việc chạy song song trong một group." },
              { t: "Consumer mới cần khoảng 30 phút để nạp lại dữ liệu trước khi nhận việc", why: "Consumer nhận partition ngay sau khi chia lại. Ở đây không có partition nào để nhận." },
              { t: "24 consumer cùng lúc làm chạm giới hạn 200 tin mỗi giây của cổng SMS", why: "Tổng xử lý mới khoảng 150 event mỗi giây, và chỉ 12 consumer có việc." },
              { t: "Database không cho thêm kết nối nên consumer mới không ghi được", why: "Không có dấu hiệu nào như vậy, và consumer mới còn chưa nhận event để ghi." },
            ],
          },
          {
            kind: "one",
            q: "Đang 22:45. Làm gì trước?",
            options: [
              { t: "Tắt cờ sms-on-delivery và nhìn tồn đọng giảm", ok: true, why: "Một công tắc, đảo lại được, đánh thẳng vào nguyên nhân. SMS báo giao hàng trễ một buổi không gây hại." },
              { t: "Tăng topic lên 48 partition rồi chạy 48 consumer", why: "Đổi số partition làm key rơi sang partition khác, event của một kiện mất thứ tự giữa lúc đang có sự cố." },
              { t: "Bỏ qua tồn đọng, cho consumer đọc từ event mới nhất", why: "540.000 lần cập nhật biến mất. Với bộ xử lý theo phiên bản, mọi kiện liên quan còn bị kẹt vì thiếu phiên bản." },
              { t: "Chạy `Task.WhenAll` cho 20 event trong mỗi consumer", why: "Phá thứ tự trong partition, và phải viết rồi phát hành code mới giữa đêm." },
            ],
          },
          {
            kind: "number",
            q: "Sau khi tắt cờ lúc 22:45, coi tồn đọng vẫn là 540.000 và mỗi consumer trở lại 4 ms mỗi event. Bao nhiêu phút thì hết tồn đọng?",
            unit: "phút", answer: 3.75, tolerance: 0.1,
            why: "12 × 250 = 3.000 event mỗi giây. Trừ 600 event mới mỗi giây còn 2.400. 540.000 / 2.400 = 225 giây = 3,75 phút.",
            traps: [
              { value: 3, tolerance: 0.05, why: "Bạn quên event mới vẫn đến trong lúc xả. Tốc độ xả là 3.000 trừ 600." },
              { value: 15, tolerance: 0.1, why: "Bạn chia cho 600. Đó là tốc độ event đến, không phải tốc độ xử lý." },
            ],
          },
          {
            kind: "one",
            q: "Sáng hôm sau, thiết kế lại phần SMS thế nào?",
            options: [
              { t: "Consumer riêng, group riêng, nhớ kiện nào đã gửi để không gửi trùng", ok: true, why: "SMS chậm hay chết thì trang theo dõi không bị ảnh hưởng. Giao lại vẫn chỉ một tin cho mỗi kiện." },
              { t: "Giữ trong consumer cũ nhưng gọi kiểu `_ = SendSmsAsync()` để khỏi chờ", why: "Lỗi biến mất trong im lặng, và process chết là mất tin. Lưu lượng cũng không còn giới hạn." },
              { t: "Giữ trong consumer cũ, đặt timeout 20 ms cho cổng SMS", why: "Cổng cần 75 ms ngay cả lúc khỏe, nên phần lớn lượt bị cắt mà tin có khi vẫn gửi đi." },
              { t: "Giữ trong consumer cũ và tăng topic lên 240 partition", why: "Trả giá vận hành cho 240 partition chỉ để một lời gọi HTTP có chỗ chờ. Hai việc vẫn dính vào nhau." },
            ],
          },
        ],
        debrief: "Tốc độ xử lý bằng số consumer có việc chia cho thời gian mỗi event. Người trực trước tăng thừa số thứ nhất mà không biết nó đã chạm trần; nguyên nhân nằm ở thừa số thứ hai. Phép tính 225 giây cũng giúp bạn hứa với bộ phận hỗ trợ một mốc cụ thể thay vì “đang xử lý”.",
      },
    ],
  },
};
