// Bảo mật, chặng Senior. Log, token và số đo trong các bài "steps" là dữ liệu dựng.
const cs = String.raw;
const raw = String.raw;

export default {
  level: "senior",
  topic: "security",
  goal: "Dựng được các ranh giới mà lập trình viên khác không thể quên: tenant không đọc chéo nhau, token chỉ mở đúng cửa của nó, khóa ký xoay được mà không ai bị đăng xuất, và phiên đăng nhập sống qua nhiều instance.",
  before: [
    "Phân biệt authentication với authorization, 401 với 403, và chặn được truy cập bản ghi của người khác (module Junior Bảo mật).",
    "Viết được entity, `OnModelCreating` và query EF Core có projection (module Junior và Middle EF Core).",
    "Biết middleware pipeline và Dependency Injection theo scope (module Fresher và Junior ASP.NET Core).",
  ],
  primer: {
    title: "Nền cần có: token, khóa và ranh giới",
    sections: [
      {
        h: "Trong JWT có gì",
        p: [
          "JWT có ba phần nối bằng dấu chấm: header, claims, chữ ký. Hai phần đầu chỉ là base64url, **ai cũng đọc được**. Chữ ký chứng minh không ai sửa nội dung, không che giấu nội dung.",
          "Header có `alg` (thuật toán) và `kid` (mã khóa). Claims hay gặp: `iss` ai phát hành, `aud` dành cho API nào, `sub` là ai, `exp` hết hạn lúc nào, `scope` được phép làm gì.",
        ],
      },
      {
        h: "Khóa đối xứng và bất đối xứng",
        p: [
          "Khóa đối xứng (HS256): cùng một khóa để ký và để kiểm. Service nào kiểm được thì cũng **ký được**. Khóa bất đối xứng (RS256, ES256): ký bằng private key, kiểm bằng public key. Lộ public key không sao cả.",
        ],
      },
      {
        h: "Mặc định phải là đóng",
        p: [
          "Lập trình viên sẽ quên. Hãy thiết kế để quên thì bị chặn, không phải bị hở: endpoint chưa khai quyền thì đòi đăng nhập, query chưa biết tenant thì không ra dòng nào, token thiếu claim thì bị từ chối. Cách nghĩ này có tên là **fail closed**.",
        ],
      },
    ],
    more: { t: "RFC 9700: Best Current Practice for OAuth 2.0 Security", u: "https://www.rfc-editor.org/rfc/rfc9700" },
  },

  lessons: {
    "s-multitenant": {
      can: "Dựng được lớp cô lập tenant trong EF Core mà thêm bảng mới hay quên điều kiện cũng không hở, và chỉ ra được những đường đi vòng qua nó.",
      master: ["M2", "M5"],
      minutes: 80,
      sections: [
        {
          h: "Lỗi đến từ một query bị quên",
          p: [
            "Hệ thống có 300 query, 299 cái có `Where(x => x.TenantId == ...)`. Một cái quên là một khách hàng thấy hóa đơn của công ty khác. Review kỹ hơn không giải quyết được, vì lần sau vẫn là con người đọc.",
            "**Global query filter** gắn điều kiện vào model, nên mọi query LINQ trên entity đó đều có nó. Gắn bằng vòng lặp cho mọi entity cài `ITenantOwned` thì bảng thêm sau này cũng được bảo vệ.",
          ],
        },
        {
          h: "Hai filter trên một entity: cái sau xóa cái trước",
          p: [
            "Gọi `HasQueryFilter` không tên hai lần, một cho tenant, một cho xóa mềm, thì chỉ cái cuối có hiệu lực. Không có cảnh báo nào. Trước EF Core 10 phải gộp bằng `&&`.",
            "EF Core 10 cho đặt tên: `HasQueryFilter(\"tenant\", ...)`. Nhờ vậy màn hình thùng rác gọi `IgnoreQueryFilters([\"archived\"])` để bỏ đúng một filter. Bản không tham số bỏ **tất cả**, gồm cả tenant.",
          ],
        },
        {
          h: "Filter đọc giá trị từ instance của context",
          p: [
            "EF dựng model một lần rồi dùng cho mọi context. Nếu bạn chép tenant ra biến cục bộ trong `OnModelCreating`, tenant của request đầu tiên bị đóng băng cho cả app. Viết filter qua property của chính DbContext thì EF đọc lại nó ở mỗi query.",
          ],
        },
        {
          h: "Những đường không đi qua filter",
          table: {
            head: ["Đường", "Có filter không", "Cách bịt"],
            rows: [
              ["LINQ, `ExecuteUpdate`, `ExecuteDelete`", "Có", ""],
              ["`FromSql` rồi ghép LINQ", "Có", ""],
              ["`Database.SqlQuery`, `ExecuteSql`, Dapper", "**Không**", "Cấm bằng analyzer, hoặc Row-Level Security"],
              ["`Find` khi entity đã nằm trong context", "**Không**", "Mỗi request một context, một tenant"],
              ["`Add`, `Update`, `Attach` rồi `SaveChanges`", "**Không**", "Kiểm trong `SaveChanges`"],
              ["Cache dùng khóa thiếu tenant", "**Không**", "Đưa tenant vào khóa cache"],
            ],
          },
          p: ["Query filter chỉ lo chiều đọc. Chiều ghi phải tự kiểm:"],
        },
        {
          h: "Lớp thứ hai và mức cô lập",
          p: [
            "**Row-Level Security** của SQL Server và PostgreSQL để database tự lọc theo một giá trị phiên. Code sai hoặc SQL viết tay cũng không vượt được. Bẫy: connection pool dùng lại kết nối, nên phải đặt lại giá trị phiên mỗi lần mở.",
            "Mỗi tenant một database thì cô lập mạnh nhất, khôi phục riêng được từng khách. Đổi lại là chạy migration hàng trăm lần và tốn tiền hơn. Nhiều hệ thống để khách nhỏ chung bảng, khách lớn riêng database.",
          ],
        },
        {
          h: "Tenant lấy từ đâu",
          p: ["Từ claim trong token đã xác thực. Lấy từ header, query string hay body là để client tự khai. Tên miền con dùng để hiện giao diện được, nhưng phải so với claim trước khi đọc dữ liệu."],
        },
      ],
      fix: {
        title: "Filter tự gắn cho mọi bảng có tenant",
        code: cs`protected override void OnModelCreating(ModelBuilder b)
{
    foreach (var type in b.Model.GetEntityTypes()
                 .Where(t => typeof(ITenantOwned).IsAssignableFrom(t.ClrType)).ToList())
        ProtectMethod.MakeGenericMethod(type.ClrType).Invoke(this, [b]);
}

string? TenantId => tenant.Id;           // đọc lại ở mỗi query, null thì không ra dòng nào

void Protect<T>(ModelBuilder b) where T : class, ITenantOwned =>
    b.Entity<T>().HasQueryFilter("tenant", e => e.TenantId == TenantId);`,
        why: [
          "Lập trình viên thêm bảng mới chỉ cần cài `ITenantOwned`. Thêm một test quét model để bắt entity có cột `TenantId` mà quên cài interface.",
          "Tenant null cho kết quả rỗng thay vì trả hết. Quên đặt tenant là lỗi thấy ngay, không phải rò dữ liệu.",
        ],
      },
      mistakes: [
        { wrong: "Gọi `IgnoreQueryFilters()` để hiện các hóa đơn đã lưu trữ.", right: "Nó bỏ cả filter tenant. Đặt tên cho filter và chỉ bỏ `archived`." },
        { wrong: "Nhận `TenantId` từ body khi tạo bản ghi.", right: "Gán từ danh tính trong `SaveChanges`. Client không có quyền chọn tenant." },
        { wrong: "Viết `SELECT` bằng Dapper cho nhanh và nhớ thêm điều kiện.", right: "“Nhớ thêm” chính là lỗi ban đầu. Có SQL viết tay thì cần Row-Level Security phía sau." },
      ],
      followUp: "Tenant phải đi cùng công việc. Lúc đưa việc vào hàng đợi, ghi `TenantId` vào message, lấy từ danh tính của request đang chạy. Lúc xử lý, worker tạo một DI scope cho **từng** message, đặt tenant cho scope đó trước khi lấy `DbContext`, và không cho đổi giữa chừng. Message thiếu tenant thì từ chối, không chạy với quyền xem hết. Job quét mọi tenant, ví dụ tính cước cuối tháng, thì đọc danh sách tenant trước rồi mở một scope cho mỗi tenant; lỗi của một tenant không dừng những tenant khác. Vài việc quản trị thật sự cần nhìn xuyên tenant thì đi qua một context riêng, đăng nhập database bằng tài khoản riêng và có ghi nhật ký.",
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Phần mềm phòng khám cho nhiều cơ sở",
          minutes: 55,
          brief: [
            "Phần mềm quản lý phòng khám phục vụ 200 cơ sở trên cùng một database. Một cơ sở vừa báo thấy tên bệnh nhân lạ. Sửa `ClinicDb` và `InvoiceService`:",
            "- Mọi entity cài `ITenantOwned` đều được lọc theo `ITenant.Id`, **kể cả entity mà người khác thêm sau này**. Test sẽ kế thừa `ClinicDb` và thêm một bảng.",
            "- `ITenant.Id` là null thì không đọc được dòng nào, và ghi thì ném `TenantViolationException`.",
            "- Bản ghi mới luôn mang tenant hiện tại, bất kể code gán gì. Sửa hoặc xóa bản ghi của tenant khác, hoặc chuyển bản ghi sang tenant khác, thì ném `TenantViolationException` và không ghi gì.",
            "- Hóa đơn đã lưu trữ (`Archived`) mặc định bị ẩn. `SearchAsync(..., includeArchived: true)` hiện cả chúng, vẫn trong tenant của mình.",
            "- `ArchiveAsync(ids)` chỉ lưu trữ hóa đơn của tenant mình, trả về số hóa đơn đã đổi.",
            "Giữ nguyên chữ ký các hàm.",
          ],
          given: cs`using Microsoft.EntityFrameworkCore;

public interface ITenant { string? Id { get; } }
public interface ITenantOwned { string TenantId { get; set; } }
public class TenantViolationException(string message) : Exception(message);

public class Patient : ITenantOwned { public int Id { get; set; } public string TenantId { get; set; } = ""; public string Name { get; set; } = ""; }
public class Invoice : ITenantOwned
{
    public int Id { get; set; }
    public string TenantId { get; set; } = "";
    public string Number { get; set; } = "";
    public long Total { get; set; }
    public bool Archived { get; set; }
}`,
          starter: cs`using Microsoft.EntityFrameworkCore;

public class ClinicDb(DbContextOptions options, ITenant tenant) : DbContext(options)
{
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<Invoice> Invoices => Set<Invoice>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        var tenantId = tenant.Id;
        b.Entity<Patient>().HasQueryFilter(p => p.TenantId == tenantId);
        b.Entity<Invoice>().HasQueryFilter(i => i.TenantId == tenantId);
        b.Entity<Invoice>().HasQueryFilter(i => !i.Archived);
    }
}

public class InvoiceService(ClinicDb db)
{
    public Task<List<Invoice>> SearchAsync(string number, bool includeArchived)
    {
        var query = includeArchived ? db.Invoices.IgnoreQueryFilters() : db.Invoices;
        return query.Where(i => i.Number.Contains(number)).OrderBy(i => i.Id).ToListAsync();
    }

    public async Task<int> ArchiveAsync(int[] ids)
    {
        var count = 0;
        foreach (var id in ids)
            count += await db.Database.ExecuteSqlAsync($"UPDATE Invoices SET Archived = 1 WHERE Id = {id}");
        return count;
    }
}
`,
          tests: cs`using Microsoft.EntityFrameworkCore;

var who = new Who();
// Kế thừa để thêm một bảng, như khi đồng nghiệp làm tính năng mới
LabDb<MoreDb> Lab2()
{
    who.Id = "A";
    var lab = LabDb<MoreDb>.Memory(o => new MoreDb(o, who));
    using var db = lab.New();
    db.Database.ExecuteSqlRaw("""
        INSERT INTO Patients (Id, TenantId, Name) VALUES (1,'A','An'),(2,'B','Bình');
        INSERT INTO Invoices (Id, TenantId, Number, Total, Archived) VALUES (1,'A','HD-1',100,0),(2,'A','HD-2',200,1),(3,'B','HD-3',300,0),(4,'B','HD-4',400,1);
        INSERT INTO LabResults (Id, TenantId, Value) VALUES (1,'A','ok'),(2,'B','bí mật');
        """);
    return lab;
}
T As<T>(string? tenant, LabDb<MoreDb> lab, Func<MoreDb, T> read) { who.Id = tenant; using var db = lab.New(); return read(db); }
string Raw(LabDb<MoreDb> lab, string sql) { using var db = lab.New(); return db.Database.SqlQueryRaw<string>($"SELECT ({sql}) AS Value").AsEnumerable().Single(); }

Lab.Check("Mỗi tenant chỉ thấy dữ liệu của mình",
    "Hai HasQueryFilter không tên trên cùng entity thì cái sau xóa cái trước. Đặt tên cho từng filter, hoặc gộp bằng &&.",
    () =>
    {
        using var lab = Lab2();
        Expect.Sequence(new[] { "HD-1" }, As("A", lab, d => d.Invoices.OrderBy(i => i.Id).Select(i => i.Number).ToList()), "hóa đơn tenant A thấy");
        Expect.Sequence(new[] { "An" }, As("A", lab, d => d.Patients.Select(p => p.Name).ToList()), "bệnh nhân tenant A thấy");
    });

Lab.Check("Đổi tenant thì kết quả đổi theo",
    "EF dựng model một lần cho mọi context. Chép tenant.Id ra biến cục bộ là đóng băng tenant của request đầu tiên. Đọc qua property của DbContext.",
    () =>
    {
        using var lab = Lab2();
        As("A", lab, d => d.Patients.Count());
        Expect.Sequence(new[] { "Bình" }, As("B", lab, d => d.Patients.Select(p => p.Name).ToList()), "bệnh nhân tenant B thấy");
        Expect.Sequence(new[] { "HD-3" }, As("B", lab, d => d.Invoices.Select(i => i.Number).ToList()), "hóa đơn tenant B thấy");
    });

Lab.Check("Bảng thêm sau này cũng được bảo vệ",
    "Khai filter từng bảng thì người thêm bảng sẽ quên. Lặp qua b.Model.GetEntityTypes(), gắn filter cho mọi kiểu cài ITenantOwned.",
    () =>
    {
        using var lab = Lab2();
        Expect.Sequence(new[] { "ok" }, As("A", lab, d => d.LabResults.Select(r => r.Value).ToList()), "kết quả xét nghiệm tenant A thấy");
    });

Lab.Check("Chưa biết tenant thì không đọc, không ghi được gì",
    "Tenant null phải là đóng. Filter so bằng với null thì không ra dòng nào; SaveChanges phải ném TenantViolationException.",
    async () =>
    {
        using var lab = Lab2();
        Expect.Equal(0, As(null, lab, d => d.Patients.Count() + d.Invoices.Count() + d.LabResults.Count()), "số dòng đọc được khi chưa biết tenant");
        who.Id = null;
        await using var db = lab.New();
        db.Patients.Add(new Patient { Name = "Lạ", TenantId = "A" });
        await Expect.ThrowsAsync<TenantViolationException>(() => db.SaveChangesAsync(), "khi ghi mà chưa biết tenant");
    });

Lab.Check("Bản ghi mới luôn thuộc tenant hiện tại",
    "Đừng tin TenantId mà code hoặc client gán. Trong SaveChanges, ghi đè nó cho mọi entity ở trạng thái Added. Nhớ cả SaveChanges đồng bộ lẫn bất đồng bộ.",
    async () =>
    {
        using var lab = Lab2();
        who.Id = "A";
        await using (var db = lab.New()) { db.Patients.Add(new Patient { Name = "Chi", TenantId = "B" }); await db.SaveChangesAsync(); }
        using (var db = lab.New()) { db.LabResults.Add(new LabResult { Value = "mới" }); db.SaveChanges(); }
        Expect.Equal("A", Raw(lab, "SELECT TenantId FROM Patients WHERE Name = 'Chi'"), "tenant của bệnh nhân mới");
        Expect.Equal("A", Raw(lab, "SELECT TenantId FROM LabResults WHERE Value = 'mới'"), "tenant của kết quả mới, lưu bằng SaveChanges đồng bộ");
    });

Lab.Check("Không sửa, xóa hay chuyển được bản ghi sang tenant khác",
    "Update và Attach không đi qua query filter. Với entity Modified và Deleted, so cả giá trị gốc lẫn giá trị hiện tại của TenantId với tenant đang chạy.",
    async () =>
    {
        using var lab = Lab2();
        who.Id = "A";
        var attempts = new (string Name, Action<MoreDb> Act)[]
        {
            ("sửa bệnh nhân của B", d => d.Update(new Patient { Id = 2, TenantId = "B", Name = "hack" })),
            ("xóa hóa đơn của B", d => d.Remove(new Invoice { Id = 3, TenantId = "B" })),
            ("chuyển bệnh nhân của mình sang B", d => d.Patients.Single(p => p.Id == 1).TenantId = "B"),
        };
        foreach (var (name, act) in attempts)
        {
            await using var db = lab.New();
            act(db);
            await Expect.ThrowsAsync<TenantViolationException>(() => db.SaveChangesAsync(), $"khi {name}");
        }
        Expect.Equal("Bình", Raw(lab, "SELECT Name FROM Patients WHERE Id = 2"), "tên bệnh nhân của B");
        await using var ok = lab.New();
        ok.Patients.Single(p => p.Id == 1).Name = "An Nguyễn";
        await ok.SaveChangesAsync();
        Expect.Equal("An Nguyễn", Raw(lab, "SELECT Name FROM Patients WHERE Id = 1"), "sửa bệnh nhân của mình");
    });

Lab.Check("Xem hóa đơn đã lưu trữ mà không thấy của người khác",
    "IgnoreQueryFilters() không tham số bỏ luôn filter tenant. EF Core 10 cho bỏ theo tên: IgnoreQueryFilters([\"archived\"]).",
    async () =>
    {
        using var lab = Lab2();
        who.Id = "A";
        await using var db = lab.New();
        var service = new InvoiceService(db);
        Expect.Sequence(new[] { "HD-1", "HD-2" }, (await service.SearchAsync("HD", true)).Select(i => i.Number), "kể cả đã lưu trữ");
        Expect.Sequence(new[] { "HD-1" }, (await service.SearchAsync("HD", false)).Select(i => i.Number), "không gồm đã lưu trữ");
    });

Lab.Check("Lưu trữ hàng loạt chỉ chạm hóa đơn của mình",
    "SQL viết tay không đi qua filter. ExecuteUpdateAsync trên db.Invoices thì có.",
    async () =>
    {
        using var lab = Lab2();
        who.Id = "A";
        await using var db = lab.New();
        Expect.Equal(1, await new InvoiceService(db).ArchiveAsync([1, 3]), "số hóa đơn đã lưu trữ");
        Expect.Equal("0", Raw(lab, "SELECT CAST(Archived AS TEXT) FROM Invoices WHERE Id = 3"), "Archived của hóa đơn tenant B");
        Expect.Equal("1", Raw(lab, "SELECT CAST(Archived AS TEXT) FROM Invoices WHERE Id = 1"), "Archived của hóa đơn tenant A");
    });

Lab.Done();

class Who : ITenant { public string? Id { get; set; } }
public class LabResult : ITenantOwned { public int Id { get; set; } public string TenantId { get; set; } = ""; public string Value { get; set; } = ""; }
public class MoreDb(DbContextOptions<MoreDb> o, ITenant t) : ClinicDb(o, t) { public DbSet<LabResult> LabResults => Set<LabResult>(); }
`,
          solution: cs`using System.Reflection;
using Microsoft.EntityFrameworkCore;

public class ClinicDb(DbContextOptions options, ITenant tenant) : DbContext(options)
{
    static readonly MethodInfo ProtectMethod = typeof(ClinicDb).GetMethod(nameof(Protect), BindingFlags.NonPublic | BindingFlags.Instance)!;

    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<Invoice> Invoices => Set<Invoice>();

    string? TenantId => tenant.Id;

    protected override void OnModelCreating(ModelBuilder b)
    {
        foreach (var type in b.Model.GetEntityTypes().Where(t => typeof(ITenantOwned).IsAssignableFrom(t.ClrType)).ToList())
            ProtectMethod.MakeGenericMethod(type.ClrType).Invoke(this, [b]);
        b.Entity<Invoice>().HasQueryFilter("archived", i => !i.Archived);
    }

    void Protect<T>(ModelBuilder b) where T : class, ITenantOwned =>
        b.Entity<T>().HasQueryFilter("tenant", e => e.TenantId == TenantId);

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        GuardTenant();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken ct = default)
    {
        GuardTenant();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, ct);
    }

    void GuardTenant()
    {
        foreach (var entry in ChangeTracker.Entries<ITenantOwned>())
        {
            if (entry.State is EntityState.Unchanged or EntityState.Detached) continue;
            var current = TenantId ?? throw new TenantViolationException("Chưa xác định tenant");
            if (entry.State == EntityState.Added) { entry.Entity.TenantId = current; continue; }
            var owner = entry.Property(e => e.TenantId);
            if (owner.OriginalValue != current || owner.CurrentValue != current)
                throw new TenantViolationException($"{entry.Metadata.ClrType.Name} không thuộc tenant hiện tại");
        }
    }
}

public class InvoiceService(ClinicDb db)
{
    public Task<List<Invoice>> SearchAsync(string number, bool includeArchived)
    {
        var query = includeArchived ? db.Invoices.IgnoreQueryFilters(["archived"]) : db.Invoices;
        return query.Where(i => i.Number.Contains(number)).OrderBy(i => i.Id).ToListAsync();
    }

    public Task<int> ArchiveAsync(int[] ids) =>
        db.Invoices.Where(i => ids.Contains(i.Id)).ExecuteUpdateAsync(s => s.SetProperty(i => i.Archived, true));
}
`,
          hints: ["Chiều đọc giải quyết trong `OnModelCreating`, chiều ghi giải quyết trong hai hàm `SaveChanges(bool)` và `SaveChangesAsync(bool, CancellationToken)`, vì mọi biến thể khác đều gọi vào hai hàm đó."],
          debrief: "Còn một lỗ mà lab này không bịt được: `Attach` một entity với `TenantId = \"A\"` tự khai và `Id` của tenant B. Giá trị gốc lúc đó do chính code gán, nên phép so bị qua mặt. Cách chữa là đọc bản ghi qua filter rồi mới sửa, hoặc đưa `TenantId` vào khóa chính, hoặc Row-Level Security. Lớp trong ứng dụng chặn quên, lớp trong database chặn cả sai.",
        },
      ],
      recall: [
        {
          q: "Cache danh mục dùng khóa `products:page1`. Hệ thống có query filter đầy đủ. Còn hở ở đâu?",
          options: [
            { t: "Tenant đầu tiên nạp cache, tenant sau nhận dữ liệu của họ", ok: true, why: "Filter chạy lúc đọc database. Lần sau dữ liệu lấy từ cache, không ai lọc nữa. Khóa phải có tenant." },
            { t: "Không hở, vì dữ liệu đã được lọc trước khi vào cache", why: "Đã lọc theo tenant của người nạp, không phải của người đọc sau." },
            { t: "Chỉ hở nếu cache nằm ở Redis dùng chung nhiều service", why: "Cache trong bộ nhớ của một process cũng phục vụ mọi tenant." },
          ],
        },
        {
          q: "Hai lần `HasQueryFilter` không tên trên cùng một entity. EF Core làm gì?",
          options: [
            { t: "Chỉ giữ filter gọi sau, không báo gì", ok: true, why: "Chạy thử trên EF Core 10 thấy câu SQL chỉ còn điều kiện của lần gọi sau." },
            { t: "Ghép hai filter lại bằng `AND`", why: "Chỉ filter có tên mới sống cùng nhau. Không tên thì cái sau thay cái trước." },
            { t: "Ném lỗi lúc dựng model khi khởi động", why: "Nếu vậy thì đã không có ai bị rò dữ liệu vì lỗi này." },
          ],
        },
        {
          q: "Công cụ báo cáo dùng Dapper đọc thẳng database chung. Lớp nào bảo vệ được tenant ở đây?",
          options: [
            { t: "Row-Level Security trong database", ok: true, why: "Nó áp dụng cho mọi câu SQL, dù viết từ đâu. Nhớ đặt giá trị phiên mỗi lần mở kết nối." },
            { t: "Global query filter của EF Core", why: "Dapper không biết gì về model của EF." },
            { t: "Kiểm tra trong `SaveChanges`", why: "Báo cáo chỉ đọc, và cũng không đi qua `SaveChanges`." },
          ],
        },
      ],
    },

    "s-oauth": {
      can: "Chọn đúng flow cho SPA, mobile và service, đọc cấu hình JwtBearer và chỉ ra chỗ hở, rồi viết phân quyền theo scope mà không nhầm service với người dùng.",
      master: ["M3", "M5"],
      minutes: 75,
      sections: [
        {
          h: "Hỏi hai câu để chọn flow",
          p: ["**Có người dùng không?** Không có thì Client Credentials. **Client giữ được bí mật không?** Trình duyệt và app mobile thì không, vì ai cũng mở ra đọc được."],
          table: {
            head: ["Client", "Flow", "Token nằm ở đâu"],
            rows: [
              ["React SPA", "Authorization Code + PKCE, qua một BFF", "Trong server của BFF; trình duyệt chỉ có cookie HttpOnly"],
              ["App mobile", "Authorization Code + PKCE, mở trình duyệt hệ thống", "Keychain hoặc Keystore"],
              ["Service gọi service", "Client Credentials, tốt nhất là managed identity", "Trong bộ nhớ, tự xin lại khi hết hạn"],
              ["Service gọi thay người dùng", "Token exchange (RFC 8693) hoặc on-behalf-of", "Trong bộ nhớ, theo từng người dùng"],
            ],
          },
          after: ["RFC 9700 cấm password grant và khuyên bỏ implicit. Password grant bắt app cầm mật khẩu, nên không làm được MFA hay đăng nhập qua nhà cung cấp khác."],
        },
        {
          h: "PKCE bảo vệ cái gì",
          p: [
            "Mã `code` quay về app qua URL, nên app khác trên máy có thể chặn được. Với PKCE, client tự sinh một chuỗi ngẫu nhiên, gửi **bản băm** lúc bắt đầu và **bản gốc** lúc đổi code. Kẻ chặn được code không có bản gốc nên không đổi được token.",
            "PKCE không thay cho tham số `state` hay việc kiểm `redirect_uri` khớp chính xác.",
          ],
        },
        {
          h: "Vì sao nên có BFF",
          p: [
            "Token trong `localStorage` thì một đoạn script lạ là đọc được và mang đi nơi khác dùng. BFF (backend for frontend) giữ token ở server, trình duyệt chỉ có cookie `HttpOnly; Secure; SameSite`. XSS vẫn gọi được API trong lúc trang đang mở, nhưng không lấy được token.",
            "Đổi lại, cookie tự gửi kèm nên phải chống CSRF, và bạn có thêm một service phải chạy.",
          ],
        },
        {
          h: "API phải kiểm những gì",
          list: [
            "Chữ ký, `iss`, `exp`: có phải nơi phát hành của mình, còn hạn không.",
            "`aud`: token này có dành cho API **này** không. Bỏ qua thì token xin cho API thời tiết mở được API thanh toán.",
            "`scope` hoặc vai trò: được làm việc này không.",
            "Quyền trên đúng bản ghi: scope `orders.read` không có nghĩa là đọc được đơn của mọi người.",
          ],
          p: ["Bốn lớp, thiếu lớp nào cũng hở:"],
          after: ["`scope` theo chuẩn là **một chuỗi** ngăn cách bằng dấu cách. `RequireClaim(\"scope\", \"orders.read\")` so cả chuỗi nên hỏng khi có hai scope; `Contains` thì lại nhận nhầm `orders.read.all`. Phải tách ra rồi so từng cái."],
        },
        {
          h: "Token của service không có người dùng",
          p: ["Token Client Credentials đại diện cho một ứng dụng. Coi `sub` của nó là mã người dùng, hoặc để nó đi qua đường dành cho người, là lỗi hay gặp. Tách policy: một loại đòi có người dùng, một loại đòi vai trò của ứng dụng."],
        },
      ],
      fix: {
        title: "Cấu hình API và policy theo scope",
        code: cs`builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.Authority = "https://login.cong-ty.example";   // tự tải metadata và khóa công khai
    o.Audience = "orders-api";                       // chỉ nhận token dành cho API này
    o.MapInboundClaims = false;                      // giữ tên claim gốc: sub, scope
});
builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
    .AddPolicy("orders.read", p => p.RequireAssertion(c =>
        c.User.HasClaim(x => x.Type == "sub") &&
        (c.User.FindFirst("scope")?.Value.Split(' ').Contains("orders.read") ?? false)));`,
        why: [
          "`FallbackPolicy` áp cho endpoint chưa khai gì. Quên khai thì bị chặn.",
          "`MapInboundClaims` mặc định đổi `sub` thành một URI dài, nên `FindFirst(\"sub\")` trả về null và nhiều người tắt luôn việc kiểm tra.",
        ],
      },
      mistakes: [
        { wrong: "Đặt `ValidateAudience = false` vì token của mobile cứ báo sai audience.", right: "Cho IdP phát token đúng audience của API, hoặc khai rõ danh sách `ValidAudiences`." },
        { wrong: "Để `client_secret` trong app mobile.", right: "Giải nén file cài là thấy. Mobile là public client: dùng PKCE, không có secret." },
        { wrong: "Dùng ID token để gọi API.", right: "ID token dành cho client biết ai vừa đăng nhập. API nhận access token." },
      ],
      followUp: "Đừng chuyển nguyên token của người dùng xuống B: token đó có `aud` là A, và nếu B chấp nhận thì B đã bỏ kiểm audience. Cách đúng là A đổi token: gửi token người dùng cùng danh tính của chính A cho nơi phát hành, nhận về token mới có `aud` là B, `sub` vẫn là người dùng, và có claim cho biết A đang làm thay (theo RFC 8693 là `act`). Với Microsoft Entra ID, luồng này tên là on-behalf-of. B kiểm người dùng có quyền trên bản ghi, và cũng kiểm A có được phép làm thay không. Token mới nên có scope hẹp hơn token gốc. Nếu việc chạy nền sau khi người dùng đã đi, token có thể hết hạn; khi đó A gọi bằng danh tính của mình, gửi mã người dùng như dữ liệu, và B phải tin A cho đúng một loại việc đó.",
      sources: [{ t: "RFC 9700: Best Current Practice for OAuth 2.0 Security", u: "https://www.rfc-editor.org/rfc/rfc9700" }],
      practice: [
        {
          type: "steps",
          title: "Review bản thiết kế đăng nhập mới",
          minutes: 20,
          brief: [
            "Đồng nghiệp gửi cấu hình API đơn hàng để bạn duyệt trước khi lên production. Hệ thống gồm web React, app mobile, và 10 service gọi nhau. Mọi token do cùng một nơi phát hành, mỗi API một audience.",
          ],
          code: {
            lang: "csharp",
            text: cs`builder.Services.AddAuthentication("Bearer").AddJwtBearer(o =>
{
    o.Authority = "https://login.cong-ty.example";
    o.TokenValidationParameters.ValidateAudience = false;
    o.TokenValidationParameters.ClockSkew = TimeSpan.FromMinutes(1);
    o.TokenValidationParameters.ValidateLifetime = builder.Environment.IsProduction();
    o.MapInboundClaims = false;
});
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("write", p => p.RequireClaim("scope", "orders.write"))
    .AddPolicy("internal", p => p.RequireAuthenticatedUser());

app.MapGet("/health", () => "ok").AllowAnonymous();
app.MapGet("/orders/{id}", GetOrder);
app.MapPost("/orders", CreateOrder).RequireAuthorization("write");
app.MapPost("/internal/reprice", RepriceAll).RequireAuthorization("internal");`,
          },
          steps: [
            {
              kind: "lines",
              q: "Đánh dấu các dòng có lỗi bảo mật hoặc sẽ chặn nhầm người dùng hợp lệ.",
              lines: [
                { at: "ValidateAudience = false", label: "Không kiểm audience", why: "Token xin cho bất kỳ API nào trong công ty cũng vào được API đơn hàng." },
                { at: "RequireClaim(\"scope\", \"orders.write\")", label: "So cả chuỗi scope", why: "Token có `scope` là `orders.read orders.write` bị từ chối. Người ta sẽ “chữa” bằng cách bỏ luôn kiểm tra." },
                { at: "app.MapGet(\"/orders/{id}\", GetOrder);", label: "Endpoint quên khai quyền", why: "Không có `RequireAuthorization` và cũng không có `FallbackPolicy`, nên ai cũng đọc được đơn." },
                { at: "AddPolicy(\"internal\"", label: "Đăng nhập là coi như nội bộ", why: "Mọi khách hàng đã đăng nhập đều gọi được `/internal/reprice`. Phải đòi vai trò của ứng dụng." },
              ],
              decoys: [
                { at: "ClockSkew = TimeSpan.FromMinutes(1)", why: "Mặc định là 5 phút. Rút còn 1 phút là hợp lý khi đồng hồ các máy được đồng bộ." },
                { at: "ValidateLifetime = builder.Environment.IsProduction()", why: "Trên production vẫn kiểm hạn. Không nên khác nhau giữa các môi trường, nhưng dòng này không mở lỗ hổng trên production." },
                { at: "MapInboundClaims = false", why: "Giữ tên claim gốc, giúp đọc `sub` và `scope` đúng. Đây là lựa chọn tốt." },
                { at: "AllowAnonymous()", why: "Health check không trả dữ liệu nhạy cảm và cần cho load balancer." },
              ],
              maxWrong: 1,
            },
            {
              kind: "one",
              q: "Web React hiện giữ access token trong `localStorage`. Bạn đề nghị gì cho hệ thống có thanh toán này?",
              options: [
                { t: "Thêm BFF: token ở server, trình duyệt giữ cookie HttpOnly, có chống CSRF", ok: true, why: "Script lạ không đọc được token. Cái giá là một service nữa và phải lo CSRF." },
                { t: "Giữ token trong `sessionStorage`, vì nó tự xóa khi người dùng đóng tab trình duyệt", why: "Script chạy trong trang vẫn đọc được `sessionStorage` y như `localStorage`." },
                { t: "Mã hóa token trước khi lưu, khóa giải mã nằm trong mã JavaScript của trang", why: "Script lạ chạy trong cùng trang nên cũng gọi được hàm giải mã." },
                { t: "Rút hạn access token xuống 5 phút và giữ nguyên chỗ lưu trữ hiện nay", why: "Giảm thời gian dùng lại, nhưng refresh token cũng nằm cùng chỗ thì kẻ tấn công cứ xin tiếp." },
              ],
            },
            {
              kind: "one",
              q: "Service báo cáo chạy hằng đêm cần đọc mọi đơn hàng. Nó nên lấy token thế nào?",
              options: [
                { t: "Client Credentials bằng danh tính riêng của service, vai trò chỉ đọc", ok: true, why: "Không có người dùng nào ở đây. Nhật ký ghi đúng là service báo cáo, thu quyền riêng được." },
                { t: "Tạo một tài khoản người dùng `report-bot` và đăng nhập bằng mật khẩu lưu trong Key Vault", why: "Đó lại là password grant, và tài khoản người dùng thường có quyền rộng, không áp MFA được." },
                { t: "Dùng lại token của quản trị viên gần nhất đăng nhập, lưu trong database", why: "Mọi việc của máy bị ghi là của một người, và quyền rộng hơn mức cần." },
              ],
            },
          ],
          debrief: "Bốn lỗi, bốn lớp khác nhau: đúng API chưa, đúng việc chưa, có quên cửa nào không, và người hay máy. Khi review cấu hình xác thực, đi lần lượt bốn câu đó thay vì đọc từ trên xuống.",
        },
        {
          type: "csharp",
          requires: "web",
          title: "Phân quyền API đơn hàng",
          minutes: 35,
          brief: [
            "Việc kiểm chữ ký và audience đã xong ở phía trước. Token hợp lệ đã thành `ClaimsPrincipal` với các claim gốc. Viết phần phân quyền trong `OrdersApi`:",
            "- Token người dùng có `sub` (mã người dùng) và `scope` (một chuỗi, các scope cách nhau bằng dấu cách).",
            "- Token ứng dụng (Client Credentials) có `client_id`, có thể có nhiều claim `roles`, và **không có** `sub`.",
            "- `GET /orders/{id}`: cần người dùng có scope `orders.read`, và chỉ đơn của chính họ. Đơn của người khác trả 404 như đơn không tồn tại.",
            "- `POST /orders/{id}/cancel`: cần scope `orders.write`, chỉ đơn của mình. Thành công trả 204.",
            "- `GET /export`: chỉ dành cho ứng dụng có vai trò `Orders.Export`. Người dùng không vào được, kể cả khi token của họ có claim giống vậy.",
            "- `GET /health` ai cũng gọi được. Endpoint nào người khác thêm mà quên khai quyền thì phải đòi đăng nhập.",
            "Chưa đăng nhập trả 401, thiếu quyền trả 403.",
          ],
          given: cs`using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

public class Order(int id, string ownerId) { public int Id => id; public string OwnerId => ownerId; public bool Cancelled { get; set; } }
public class OrderStore { public Dictionary<int, Order> Orders { get; } = new() { [1] = new(1, "an"), [2] = new(2, "binh") }; }

// Thay cho JwtBearer: header "Token" chứa các claim dạng  sub=an;scope=orders.read orders.write
public class LabTokenHandler(IOptionsMonitor<AuthenticationSchemeOptions> o, ILoggerFactory l, UrlEncoder e) : AuthenticationHandler<AuthenticationSchemeOptions>(o, l, e)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        string? token = Request.Headers["Token"];
        if (string.IsNullOrEmpty(token)) return Task.FromResult(AuthenticateResult.NoResult());
        var claims = token.Split(';').Select(p => p.Split('=', 2)).Select(p => new Claim(p[0], p[1]));
        var user = new ClaimsPrincipal(new ClaimsIdentity(claims, "Lab"));
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(user, "Lab")));
    }
}`,
          starter: cs`public static class OrdersApi
{
    public static void AddServices(IServiceCollection services)
    {
        services.AddSingleton<OrderStore>();
        services.AddAuthentication("Lab").AddScheme<Microsoft.AspNetCore.Authentication.AuthenticationSchemeOptions, LabTokenHandler>("Lab", null);
        services.AddAuthorizationBuilder()
            .AddPolicy("read", p => p.RequireAssertion(c => c.User.FindFirst("scope")?.Value.Contains("orders.read") == true))
            .AddPolicy("write", p => p.RequireClaim("scope", "orders.write"))
            .AddPolicy("export", p => p.RequireClaim("roles", "Orders.Export"));
    }

    public static void Map(WebApplication app)
    {
        app.MapGet("/health", () => "ok");
        app.MapGet("/orders/{id:int}", (int id, OrderStore store) =>
            store.Orders.TryGetValue(id, out var o) ? Results.Ok(new { o.Id, o.Cancelled }) : Results.NotFound())
            .RequireAuthorization("read");
        app.MapPost("/orders/{id:int}/cancel", (int id, OrderStore store) =>
        {
            if (!store.Orders.TryGetValue(id, out var o)) return Results.NotFound();
            o.Cancelled = true;
            return Results.NoContent();
        }).RequireAuthorization("write");
        app.MapGet("/export", (OrderStore store) => store.Orders.Keys).RequireAuthorization("export");
    }
}
`,
          tests: cs`Task<LabWeb> Start() => LabWeb.StartAsync(b => OrdersApi.AddServices(b.Services), app =>
{
    OrdersApi.Map(app);
    app.MapGet("/moi-them", () => "đồng nghiệp quên khai quyền");
});
async Task Status(LabWeb web, int expected, string method, string path, string? token, string what)
{
    var r = await web.SendAsync(method, path, null, token is null ? [] : [$"Token: {token}"]);
    Expect.Equal(expected, r.Status, $"{what} ({method} {path})");
}

Lab.Check("Token có nhiều scope vẫn dùng được",
    "scope là một chuỗi ngăn cách bằng dấu cách. RequireClaim so cả chuỗi. Tách bằng Split(' ') rồi tìm đúng phần tử.",
    async () =>
    {
        await using var web = await Start();
        await Status(web, 200, "GET", "/orders/1", "sub=an;scope=profile orders.read orders.write", "đọc đơn của mình");
        await Status(web, 204, "POST", "/orders/1/cancel", "sub=an;scope=profile orders.read orders.write", "hủy đơn của mình");
    });

Lab.Check("Scope gần giống thì không được tính",
    "Contains trên chuỗi nhận nhầm orders.read-stats thành orders.read. So bằng từng scope sau khi tách.",
    async () =>
    {
        await using var web = await Start();
        await Status(web, 403, "GET", "/orders/1", "sub=an;scope=orders.read-stats", "scope khác tên");
        await Status(web, 403, "POST", "/orders/1/cancel", "sub=an;scope=orders.read", "chỉ có quyền đọc mà hủy");
        await Status(web, 403, "GET", "/orders/1", "sub=an", "không có scope nào");
    });

Lab.Check("Đơn của người khác trông như không tồn tại",
    "Scope cho phép loại việc, không cho phép mọi bản ghi. So OwnerId với claim sub, sai thì trả 404 để không lộ đơn nào có thật.",
    async () =>
    {
        await using var web = await Start();
        const string an = "sub=an;scope=orders.read orders.write";
        await Status(web, 404, "GET", "/orders/2", an, "đọc đơn của Bình");
        await Status(web, 404, "POST", "/orders/2/cancel", an, "hủy đơn của Bình");
        await Status(web, 404, "GET", "/orders/99", an, "đơn không có thật");
        var r = await web.GetAsync("/orders/2", "Token: sub=binh;scope=orders.read");
        Expect.Equal(200, r.Status, "Bình đọc đơn của mình");
        Expect.False(r.Json().GetProperty("cancelled").GetBoolean(), "Đơn của Bình đã bị An hủy");
    });

Lab.Check("Ứng dụng và người dùng đi hai cửa khác nhau",
    "Token ứng dụng không có sub. Cửa của người phải đòi sub; cửa của ứng dụng phải đòi client_id, vai trò, và không có sub.",
    async () =>
    {
        await using var web = await Start();
        await Status(web, 200, "GET", "/export", "client_id=bao-cao;roles=Orders.Read;roles=Orders.Export", "ứng dụng đúng vai trò");
        await Status(web, 403, "GET", "/export", "client_id=bao-cao;roles=Orders.Read", "ứng dụng thiếu vai trò");
        await Status(web, 403, "GET", "/export", "sub=an;client_id=web;roles=Orders.Export", "người dùng có claim giống vai trò");
        await Status(web, 403, "GET", "/orders/1", "client_id=bao-cao;scope=orders.read", "ứng dụng vào cửa của người dùng");
    });

Lab.Check("Quên khai quyền thì bị chặn, health vẫn mở",
    "Đặt FallbackPolicy đòi đăng nhập. Khi đó /health phải khai AllowAnonymous.",
    async () =>
    {
        await using var web = await Start();
        await Status(web, 401, "GET", "/moi-them", null, "endpoint quên khai quyền, chưa đăng nhập");
        await Status(web, 200, "GET", "/health", null, "health check");
        await Status(web, 401, "GET", "/orders/1", null, "đọc đơn khi chưa đăng nhập");
        await Status(web, 401, "GET", "/export", null, "export khi chưa đăng nhập");
    });

Lab.Done();
`,
          solution: cs`using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;

public static class OrdersApi
{
    public static void AddServices(IServiceCollection services)
    {
        services.AddSingleton<OrderStore>();
        services.AddAuthentication("Lab").AddScheme<AuthenticationSchemeOptions, LabTokenHandler>("Lab", null);
        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy("read", p => p.RequireAuthenticatedUser().RequireAssertion(c => UserHasScope(c.User, "orders.read")))
            .AddPolicy("write", p => p.RequireAuthenticatedUser().RequireAssertion(c => UserHasScope(c.User, "orders.write")))
            .AddPolicy("export", p => p.RequireAuthenticatedUser().RequireAssertion(c => AppHasRole(c.User, "Orders.Export")));
    }

    static string? UserId(ClaimsPrincipal user) => user.FindFirst("sub")?.Value;

    static bool UserHasScope(ClaimsPrincipal user, string scope) =>
        UserId(user) is not null &&
        user.FindAll("scope").SelectMany(c => c.Value.Split(' ', StringSplitOptions.RemoveEmptyEntries)).Contains(scope);

    static bool AppHasRole(ClaimsPrincipal user, string role) =>
        UserId(user) is null && user.HasClaim(c => c.Type == "client_id") && user.HasClaim("roles", role);

    static Order? Mine(OrderStore store, int id, ClaimsPrincipal user) =>
        store.Orders.TryGetValue(id, out var o) && o.OwnerId == UserId(user) ? o : null;

    public static void Map(WebApplication app)
    {
        app.MapGet("/health", () => "ok").AllowAnonymous();
        app.MapGet("/orders/{id:int}", (int id, OrderStore store, ClaimsPrincipal user) =>
            Mine(store, id, user) is { } o ? Results.Ok(new { o.Id, o.Cancelled }) : Results.NotFound())
            .RequireAuthorization("read");
        app.MapPost("/orders/{id:int}/cancel", (int id, OrderStore store, ClaimsPrincipal user) =>
        {
            if (Mine(store, id, user) is not { } o) return Results.NotFound();
            o.Cancelled = true;
            return Results.NoContent();
        }).RequireAuthorization("write");
        app.MapGet("/export", (OrderStore store) => store.Orders.Keys).RequireAuthorization("export");
    }
}
`,
          hints: ["Viết hai hàm nhỏ có tên rõ: “người dùng có scope này” và “ứng dụng có vai trò này”. Mỗi hàm tự đòi hoặc cấm `sub`. Quyền trên bản ghi là việc của endpoint, không phải của policy."],
          debrief: "Scope nói token được dùng cho loại việc nào, không nói bản ghi nào. Hai lớp đó nằm ở hai chỗ và người ta hay chỉ làm một. Trong thư viện thật, `sub` của token ứng dụng khác nhau tùy nơi phát hành, có nơi đặt bằng mã ứng dụng, nên hãy mở một token thật ra xem trước khi viết điều kiện.",
        },
      ],
      recall: [
        {
          q: "App mobile dùng Authorization Code + PKCE. Kẻ tấn công chặn được `code` trên đường về. Vì sao vẫn không lấy được token?",
          options: [
            { t: "Đổi code cần chuỗi gốc mà chỉ app thật có", ok: true, why: "Lúc bắt đầu app chỉ gửi bản băm. Từ bản băm không suy ngược ra chuỗi gốc." },
            { t: "Code đã được mã hóa bằng client secret của app", why: "App mobile không giữ được secret, và code không được mã hóa." },
            { t: "Code chỉ dùng được từ địa chỉ IP đã xin nó", why: "OAuth không ràng buộc code với IP." },
          ],
        },
        {
          q: "API A nhận token hợp lệ, đúng chữ ký, đúng `iss`, còn hạn, nhưng `aud` là API B. Nên làm gì?",
          options: [
            { t: "Từ chối 401, vì token không được phát hành cho mình", ok: true, why: "Nhận nó nghĩa là ai có token cho dịch vụ kém nhạy cảm nhất cũng vào được dịch vụ nhạy cảm nhất." },
            { t: "Chấp nhận, vì cùng một nơi phát hành trong công ty", why: "Cùng nơi phát hành chỉ chứng minh token là thật, không chứng minh nó dành cho bạn." },
            { t: "Chấp nhận nếu scope trong token có tên phù hợp", why: "Scope có nghĩa trong phạm vi audience. Hai API có thể trùng tên scope mà khác ý nghĩa." },
          ],
        },
      ],
    },

    "s-jwt-rotation": {
      can: "Viết được bên ký và bên kiểm token theo khóa bất đối xứng, xoay khóa mà không token hợp lệ nào bị từ chối, và thu hồi ngay được một khóa bị lộ.",
      master: ["M2", "M4"],
      minutes: 80,
      sections: [
        {
          h: "Vì sao lần đổi khóa trước làm mọi người rớt",
          p: [
            "Mười hai service giữ cùng một khóa HS256. Đổi khóa là đổi ở 12 nơi, không thể cùng một tích tắc. Token vừa phát hành bằng khóa cũ thì service đã đổi khóa không nhận, và ngược lại.",
            "Còn một vấn đề nặng hơn: service nào kiểm được token thì cũng ký được. Lộ cấu hình của service ít quan trọng nhất là đủ để giả làm quản trị viên.",
          ],
        },
        {
          h: "Một khóa ký, nhiều khóa được công bố",
          p: [
            "Bên phát hành giữ private key, công bố các public key tại một địa chỉ, gọi là **JWKS**. Mỗi khóa có `kid`, mỗi token ghi `kid` của khóa đã ký nó. API nhận token thì tra `kid` trong danh sách.",
            "Khi đó khóa cũ và khóa mới sống cùng nhau, và việc xoay thành ba thời điểm:",
          ],
          table: {
            head: ["Lúc", "Làm gì", "Phải chờ bao lâu, vì sao"],
            rows: [
              ["1", "Công bố khóa mới, vẫn ký bằng khóa cũ", "Lâu hơn thời gian API cache JWKS, để mọi API kịp biết khóa mới"],
              ["2", "Chuyển sang ký bằng khóa mới, vẫn công bố khóa cũ", "Bằng thời hạn token cộng độ lệch đồng hồ, để token cũ hết hạn hẳn"],
              ["3", "Gỡ khóa cũ", ""],
            ],
          },
        },
        {
          h: "Bên kiểm: đừng tin header",
          p: [
            "Header do người gửi viết. `alg: none` nghĩa là “tôi không ký, hãy tin tôi”. `alg: HS256` kèm chữ ký tính từ **public key** đánh lừa được thư viện nào dùng chung một hàm kiểm cho cả hai loại khóa. Cách chặn: API tự ấn định thuật toán, token ghi khác thì từ chối.",
            "Gặp `kid` lạ thì tải lại JWKS, vì có thể vừa xoay khóa. Nhưng kẻ xấu gửi `kid` ngẫu nhiên liên tục sẽ biến API thành công cụ dội tải vào nơi phát hành. Giới hạn: mỗi khoảng thời gian chỉ tải lại một lần.",
          ],
        },
        {
          h: "Nơi phát hành sập thì sao",
          p: [
            "API đã có khóa trong bộ nhớ thì tiếp tục dùng khi tải lại không được. Từ chối hết là biến sự cố của một service thành sự cố của cả công ty. Đổi lại, trong lúc đó khóa vừa bị thu hồi vẫn được nhận, nên cần cảnh báo khi JWKS cũ quá lâu.",
          ],
        },
        {
          h: "Trong ASP.NET Core",
          p: [
            "Trên production **không tự viết** phần này: đặt `Authority` là `JwtBearer` tự tải metadata và JWKS, tự làm mới định kỳ và khi gặp khóa lạ. Bên phát hành thì dùng IdP có sẵn, private key nằm trong Key Vault hoặc HSM. Bài lab cho bạn tự viết để thấy ba khoảng chờ ở đâu ra, vì đó là thứ bạn phải tự tính khi cấu hình.",
          ],
        },
      ],
      fix: {
        title: "API chỉ cần biết địa chỉ nơi phát hành",
        code: cs`builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.Authority = "https://login.cong-ty.example";
    o.Audience = "orders-api";
    o.TokenValidationParameters.ValidAlgorithms = ["ES256"];
    // Không còn khóa nào trong appsettings của 12 service
});

// Bên phát hành: private key không rời Key Vault
var crypto = new CryptographyClient(currentKeyId, new DefaultAzureCredential());
SignResult signed = await crypto.SignDataAsync(SignatureAlgorithm.ES256, signingInput, ct);`,
        why: [
          "Xoay khóa giờ chỉ là việc của một service. 12 API không phải deploy lại.",
          "Gọi Key Vault cho từng chữ ký có giới hạn tần suất và cộng độ trễ. Nơi phát hành nhiều token thường ký bằng khóa nạp vào bộ nhớ, và ghi nhận rủi ro đó.",
        ],
      },
      mistakes: [
        { wrong: "Công bố khóa mới và ký bằng nó ngay trong cùng một lần deploy.", right: "API còn cache JWKS cũ sẽ gặp `kid` lạ. Công bố trước, chờ hết thời gian cache, rồi mới ký." },
        { wrong: "Gỡ khóa cũ ngay khi khóa mới bắt đầu ký.", right: "Token ký một phút trước còn hạn. Chờ hết thời hạn token cộng độ lệch đồng hồ." },
        { wrong: "Chuyển sang RS256 nhưng chép public key vào appsettings từng service.", right: "Vẫn phải deploy 12 nơi mỗi lần xoay. Để API tự tải JWKS." },
      ],
      followUp: "Gỡ public key đó khỏi JWKS ngay, không chờ chồng lấn, và ký bằng khóa mới. Rồi ép API tải lại: mặc định chúng cache nhiều giờ, nên cần một kênh báo, ví dụ khởi động lại dần các API hoặc một message “làm mới khóa”. Tới lúc API cuối cùng làm mới, token giả vẫn dùng được, nên đo và ghi lại thời điểm đó. Hậu quả với người dùng: mọi access token ký bằng khóa bị lộ mất hiệu lực. Nếu refresh token là chuỗi ngẫu nhiên lưu ở database thì client xin lại token âm thầm, người dùng gần như không thấy gì. Nếu refresh token cũng là JWT ký bằng khóa đó thì mọi người phải đăng nhập lại. Song song, tìm các token giả đã dùng: `jti` hoặc `sub` không có trong nhật ký phát hành. Cuối cùng là hỏi vì sao private key ra được khỏi nơi cất.",
      practice: [
        {
          type: "csharp",
          title: "Xoay khóa ký thẻ ra vào",
          minutes: 60,
          brief: [
            "Hệ thống kiểm soát ra vào phát thẻ điện tử là JWT ký ES256. Viết hai lớp. `Jws` đã lo phần mã hóa và chữ ký.",
            "`Issuer` (nơi phát hành):",
            "- `Issue(sub)`: ký bằng khóa đang dùng, có `iss`, `aud`, `sub`, `exp` (giây Unix).",
            "- `Jwks()`: các public key đang công bố.",
            "- `Rotate()`: tạo khóa mới và công bố **ngay**, nhưng chỉ ký bằng nó sau `PublishAhead`. Khóa cũ được gỡ khi đã thôi ký được `TokenLifetime + ClockSkew`.",
            "- `Revoke(kid)`: khóa bị lộ. Gỡ ngay lập tức. Nếu nó đang ký thì khóa khác phải ký thay ngay, tạo mới nếu cần.",
            "`Verifier.ValidateAsync(token)` trả về `sub`, hoặc null nếu không hợp lệ:",
            "- Chỉ nhận ES256. Kiểm chữ ký theo `kid`, `iss`, `aud`, và `exp` (cho lệch `ClockSkew`).",
            "- Cache JWKS trong `CacheFor`. Gặp `kid` lạ thì tải lại, nhưng không quá một lần mỗi `MinRefresh`.",
            "- Tải lại mà lỗi thì dùng bản đang có. Chuỗi rác thì trả null, không ném lỗi.",
          ],
          given: cs`using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

public record Jwk(string Kid, byte[] PublicKey);
public record KeyOptions(string Issuer, string Audience, TimeSpan TokenLifetime, TimeSpan PublishAhead, TimeSpan CacheFor, TimeSpan MinRefresh, TimeSpan ClockSkew);
public record ParsedToken(string Alg, string? Kid, JsonElement Claims, byte[] Signed, byte[] Signature);

public static class Jws
{
    public static string Create(ECDsa key, string kid, object claims)
    {
        var head = B64(JsonSerializer.SerializeToUtf8Bytes(new { alg = "ES256", typ = "JWT", kid }));
        var signed = $"{head}.{B64(JsonSerializer.SerializeToUtf8Bytes(claims))}";
        return $"{signed}.{B64(key.SignData(Encoding.ASCII.GetBytes(signed), HashAlgorithmName.SHA256))}";
    }

    /// <summary>Tách token. Ném lỗi nếu chuỗi không đúng dạng. CHƯA kiểm chữ ký.</summary>
    public static ParsedToken Parse(string token)
    {
        var p = token.Split('.');
        if (p.Length != 3) throw new FormatException("JWT phải có ba phần");
        var head = JsonDocument.Parse(Bytes(p[0])).RootElement;
        return new(head.GetProperty("alg").GetString()!, head.TryGetProperty("kid", out var k) ? k.GetString() : null,
            JsonDocument.Parse(Bytes(p[1])).RootElement, Encoding.ASCII.GetBytes($"{p[0]}.{p[1]}"), Bytes(p[2]));
    }

    public static bool SignatureOk(ParsedToken t, Jwk key)
    {
        using var ec = ECDsa.Create();
        ec.ImportSubjectPublicKeyInfo(key.PublicKey, out _);
        return ec.VerifyData(t.Signed, t.Signature, HashAlgorithmName.SHA256);
    }

    public static string B64(byte[] b) => Convert.ToBase64String(b).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    static byte[] Bytes(string s) { s = s.Replace('-', '+').Replace('_', '/'); return Convert.FromBase64String(s.PadRight((s.Length + 3) / 4 * 4, '=')); }
}`,
          starter: cs`using System.Security.Cryptography;

public class Issuer(KeyOptions options, TimeProvider time)
{
    ECDsa _key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
    string _kid = Guid.NewGuid().ToString("N");

    public IReadOnlyList<Jwk> Jwks() => [new(_kid, _key.ExportSubjectPublicKeyInfo())];

    public string Issue(string sub) => Jws.Create(_key, _kid, new
    {
        iss = options.Issuer, aud = options.Audience, sub,
        exp = (time.GetUtcNow() + options.TokenLifetime).ToUnixTimeSeconds(),
    });

    public void Rotate()
    {
        _key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        _kid = Guid.NewGuid().ToString("N");
    }

    public void Revoke(string kid) => Rotate();
}

public class Verifier(Func<Task<IReadOnlyList<Jwk>>> fetchJwks, KeyOptions options, TimeProvider time)
{
    IReadOnlyList<Jwk>? _keys;

    public async Task<string?> ValidateAsync(string token)
    {
        _keys ??= await fetchJwks();
        var t = Jws.Parse(token);
        if (t.Alg == "none") return t.Claims.GetProperty("sub").GetString();
        if (!Jws.SignatureOk(t, _keys[0])) return null;
        var expires = DateTimeOffset.FromUnixTimeSeconds(t.Claims.GetProperty("exp").GetInt64());
        return expires < time.GetUtcNow() ? null : t.Claims.GetProperty("sub").GetString();
    }
}
`,
          tests: cs`using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

var o = new KeyOptions("https://cong", "cua-kho", TokenLifetime: TimeSpan.FromMinutes(30), PublishAhead: TimeSpan.FromMinutes(20),
    CacheFor: TimeSpan.FromMinutes(10), MinRefresh: TimeSpan.FromMinutes(1), ClockSkew: TimeSpan.FromMinutes(1));
string KidOf(string token) => Jws.Parse(token).Kid!;

Lab.Check("Token vừa phát hành thì được nhận",
    "Đủ iss, aud, sub, exp và ký đúng khóa có trong Jwks().",
    async () =>
    {
        var w = new World(o);
        Expect.Equal("an", await w.Verifier.ValidateAsync(w.Issuer.Issue("an")), "sub");
        w.Time.Advance(TimeSpan.FromMinutes(32));
        var w2 = new World(o);
        var old = w2.Issuer.Issue("an");
        w2.Time.Advance(TimeSpan.FromMinutes(32));
        Expect.Equal(null, await w2.Verifier.ValidateAsync(old), "token quá hạn hơn ClockSkew");
    });

Lab.Check("Xoay khóa mà không token hợp lệ nào bị từ chối",
    "Ba khoảng chờ: công bố trước khi ký, và giữ khóa cũ tới khi token cuối cùng của nó hết hạn. Tính từng thời điểm rồi lọc khóa theo thời gian hiện tại.",
    async () =>
    {
        var w = new World(o);
        var first = KidOf(w.Issuer.Issue("x"));
        var live = new List<(string Token, DateTimeOffset Exp)>();
        for (var minute = 0; minute <= 120; minute++)
        {
            if (minute == 5) w.Issuer.Rotate();
            live.Add((w.Issuer.Issue($"u{minute}"), w.Time.GetUtcNow() + o.TokenLifetime));
            foreach (var (token, exp) in live.Where(t => t.Exp > w.Time.GetUtcNow()))
                if (await w.Verifier.ValidateAsync(token) is null)
                    Expect.Fail($"Phút {minute}: token còn hạn tới {exp:HH:mm} bị từ chối. Xoay khóa lúc phút 5.");
            w.Time.Advance(TimeSpan.FromMinutes(1));
        }
        Expect.False(KidOf(w.Issuer.Issue("x")) == first, "Sau hai giờ vẫn ký bằng khóa cũ");
        Expect.Equal(1, w.Issuer.Jwks().Count, "số khóa còn công bố sau hai giờ");
    });

Lab.Check("Khóa mới được công bố trước khi dùng để ký",
    "Ký ngay bằng khóa mới thì API đang cache danh sách cũ gặp kid lạ. Không phải API nào cũng tự tải lại.",
    () =>
    {
        var w = new World(o);
        var before = KidOf(w.Issuer.Issue("x"));
        w.Issuer.Rotate();
        Expect.Equal(2, w.Issuer.Jwks().Count, "số khóa công bố ngay sau khi xoay");
        Expect.Equal(before, KidOf(w.Issuer.Issue("x")), "khóa đang ký ngay sau khi xoay");
        w.Time.Advance(o.PublishAhead + TimeSpan.FromSeconds(1));
        Expect.False(KidOf(w.Issuer.Issue("x")) == before, "Hết PublishAhead mà chưa chuyển sang khóa mới");
        Expect.Equal(2, w.Issuer.Jwks().Count, "số khóa công bố khi token cũ còn hạn");
        w.Time.Advance(o.TokenLifetime + o.ClockSkew + TimeSpan.FromSeconds(1));
        Expect.Equal(1, w.Issuer.Jwks().Count, "số khóa công bố khi token cũ đã hết hạn");
    });

Lab.Check("Không tin alg trong header",
    "alg do người gửi viết. API tự ấn định ES256, khác thì từ chối trước khi làm bất cứ việc gì.",
    async () =>
    {
        var w = new World(o);
        var good = w.Issuer.Issue("an");
        var kid = KidOf(good);
        string Forge(string alg, Func<byte[], byte[]> sign)
        {
            var head = Jws.B64(JsonSerializer.SerializeToUtf8Bytes(new { alg, kid }));
            var body = Jws.B64(JsonSerializer.SerializeToUtf8Bytes(new { iss = o.Issuer, aud = o.Audience, sub = "admin", exp = w.Time.GetUtcNow().AddHours(1).ToUnixTimeSeconds() }));
            return $"{head}.{body}.{Jws.B64(sign(Encoding.ASCII.GetBytes($"{head}.{body}")))}";
        }
        Expect.Equal(null, await w.Verifier.ValidateAsync(Forge("none", _ => [])), "token alg none");
        Expect.Equal(null, await w.Verifier.ValidateAsync(Forge("HS256", b => HMACSHA256.HashData(w.Issuer.Jwks()[0].PublicKey, b))), "token HS256 ký bằng public key");
        Expect.Equal(null, await w.Verifier.ValidateAsync(Forge("ES256", _ => new byte[64])), "chữ ký giả");
        var parts = good.Split('.');
        Expect.Equal(null, await w.Verifier.ValidateAsync($"{parts[0]}.{Forge("ES256", _ => []).Split('.')[1]}.{parts[2]}"), "đổi nội dung, giữ chữ ký");
    });

Lab.Check("Sai nơi phát hành, sai audience, hoặc rác",
    "Chữ ký đúng chưa đủ: token của cửa khác không mở được cửa này. Parse ném lỗi với chuỗi rác, phải bắt và trả null.",
    async () =>
    {
        var w = new World(o);
        foreach (var bad in new[] { o with { Audience = "cua-kho-lanh" }, o with { Issuer = "https://la" } })
        {
            var other = new Issuer(bad, w.Time);
            var v = new Verifier(() => Task.FromResult(other.Jwks()), o, w.Time);
            Expect.Equal(null, await v.ValidateAsync(other.Issue("an")), $"token có iss {bad.Issuer}, aud {bad.Audience}");
        }
        foreach (var junk in new[] { "", "abc", "a.b.c", "....", w.Issuer.Issue("an")[..40], Jws.B64("{}"u8.ToArray()) + "." + Jws.B64("{}"u8.ToArray()) + ".AA" })
            Expect.Equal(null, await w.Verifier.ValidateAsync(junk), $"chuỗi rác “{junk}”");
    });

Lab.Check("Gặp kid lạ thì tải lại, nhưng không để bị lợi dụng",
    "Nhớ lần tải gần nhất. Kid lạ mà vừa tải chưa đủ MinRefresh thì trả null luôn. Khóa quen thì dùng cache, không tải mỗi request.",
    async () =>
    {
        var w = new World(o);
        for (var i = 0; i < 50; i++) await w.Verifier.ValidateAsync(w.Issuer.Issue("an"));
        Expect.Equal(1, w.Fetches, "số lần tải JWKS cho 50 token quen");
        using var evil = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        for (var i = 0; i < 200; i++)
            Expect.Equal(null, await w.Verifier.ValidateAsync(Jws.Create(evil, $"la-{i}", new { iss = o.Issuer, aud = o.Audience, sub = "x", exp = 9999999999 })), "token ký bằng khóa lạ");
        Expect.AtMost(2, w.Fetches, "số lần tải JWKS sau 200 token có kid ngẫu nhiên");
        // Khóa đổi đột ngột: API phải tự tìm ra khóa mới sau MinRefresh
        w.Issuer.Revoke(w.Issuer.Jwks()[0].Kid);
        w.Time.Advance(o.MinRefresh + TimeSpan.FromSeconds(1));
        Expect.Equal("an", await w.Verifier.ValidateAsync(w.Issuer.Issue("an")), "token ký bằng khóa thay thế");
    });

Lab.Check("Khóa bị lộ: gỡ ngay, khóa khác ký thay",
    "Thu hồi không có chồng lấn. Sau khi API tải lại, token ký bằng khóa đó bị từ chối dù còn hạn.",
    async () =>
    {
        var w = new World(o);
        var stolen = w.Issuer.Issue("an");
        await w.Verifier.ValidateAsync(stolen);
        w.Issuer.Revoke(KidOf(stolen));
        Expect.False(w.Issuer.Jwks().Any(k => k.Kid == KidOf(stolen)), "Khóa bị lộ vẫn còn trong Jwks()");
        var fresh = w.Issuer.Issue("an");
        Expect.True(w.Issuer.Jwks().Any(k => k.Kid == KidOf(fresh)), "Khóa đang ký phải có trong Jwks()");
        w.Time.Advance(o.CacheFor + TimeSpan.FromSeconds(1));
        Expect.Equal(null, await w.Verifier.ValidateAsync(stolen), "token ký bằng khóa bị lộ, sau khi hết CacheFor");
        Expect.Equal("an", await w.Verifier.ValidateAsync(fresh), "token ký bằng khóa thay thế");
        // Lộ giữa lúc đang xoay: khóa đã công bố phải lên thay
        w.Issuer.Rotate();
        w.Issuer.Revoke(KidOf(w.Issuer.Issue("x")));
        Expect.Equal(1, w.Issuer.Jwks().Count, "số khóa còn lại khi thu hồi lúc đang xoay");
        Expect.True(w.Issuer.Jwks().Any(k => k.Kid == KidOf(w.Issuer.Issue("x"))), "Khóa đang ký phải có trong Jwks()");
    });

Lab.Check("Nơi phát hành sập thì API vẫn chạy",
    "Hết CacheFor mà tải lại lỗi thì dùng tiếp bản đang có. Và đừng thử lại ở mỗi request: tôn trọng MinRefresh.",
    async () =>
    {
        var w = new World(o);
        var token = w.Issuer.Issue("an");
        await w.Verifier.ValidateAsync(token);
        w.Down = true;
        w.Time.Advance(o.CacheFor + TimeSpan.FromSeconds(1));
        for (var i = 0; i < 20; i++) Expect.Equal("an", await w.Verifier.ValidateAsync(token), "token hợp lệ khi nơi phát hành sập");
        Expect.AtMost(2, w.Fetches, "số lần tải JWKS khi nơi phát hành sập");
    });

Lab.Done();

class World
{
    public ManualTime Time { get; } = new();
    public Issuer Issuer { get; }
    public Verifier Verifier { get; }
    public int Fetches;
    public bool Down;
    public World(KeyOptions o)
    {
        Issuer = new(o, Time);
        Verifier = new(() => { Fetches++; return Down ? throw new HttpRequestException("503") : Task.FromResult(Issuer.Jwks()); }, o, Time);
    }
}
class ManualTime : TimeProvider
{
    DateTimeOffset _now = new(2026, 12, 26, 8, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => _now;
    public void Advance(TimeSpan by) => _now += by;
}
`,
          solution: cs`using System.Security.Cryptography;

public class Issuer
{
    sealed record Key(string Kid, ECDsa Private, DateTimeOffset SignsFrom);

    readonly KeyOptions _options;
    readonly TimeProvider _time;
    readonly Lock _gate = new();
    List<Key> _keys = [];

    public Issuer(KeyOptions options, TimeProvider time)
    {
        (_options, _time) = (options, time);
        _keys.Add(NewKey(time.GetUtcNow()));
    }

    static Key NewKey(DateTimeOffset signsFrom) => new(Guid.NewGuid().ToString("N"), ECDsa.Create(ECCurve.NamedCurves.nistP256), signsFrom);

    // Khóa đang ký: khóa mới nhất đã tới giờ. Khóa thôi ký khi khóa kế tiếp bắt đầu.
    Key Current() => _keys.Last(k => k.SignsFrom <= _time.GetUtcNow());

    void DropExpired()
    {
        var now = _time.GetUtcNow();
        _keys = _keys.Where((k, i) => i == _keys.Count - 1 || now <= _keys[i + 1].SignsFrom + _options.TokenLifetime + _options.ClockSkew).ToList();
    }

    public IReadOnlyList<Jwk> Jwks()
    {
        lock (_gate)
        {
            DropExpired();
            return _keys.Select(k => new Jwk(k.Kid, k.Private.ExportSubjectPublicKeyInfo())).ToList();
        }
    }

    public string Issue(string sub)
    {
        lock (_gate)
        {
            var key = Current();
            return Jws.Create(key.Private, key.Kid, new
            {
                iss = _options.Issuer, aud = _options.Audience, sub,
                exp = (_time.GetUtcNow() + _options.TokenLifetime).ToUnixTimeSeconds(),
            });
        }
    }

    public void Rotate()
    {
        lock (_gate) _keys.Add(NewKey(_time.GetUtcNow() + _options.PublishAhead));
    }

    public void Revoke(string kid)
    {
        lock (_gate)
        {
            var now = _time.GetUtcNow();
            _keys.RemoveAll(k => k.Kid == kid);
            if (_keys.Any(k => k.SignsFrom <= now)) return;
            // Không còn khóa nào ký được: đưa khóa đã công bố lên ngay, không có thì tạo mới
            if (_keys.Count > 0) _keys[0] = _keys[0] with { SignsFrom = now };
            else _keys.Add(NewKey(now));
        }
    }
}

public class Verifier(Func<Task<IReadOnlyList<Jwk>>> fetchJwks, KeyOptions options, TimeProvider time)
{
    readonly SemaphoreSlim _refresh = new(1);
    volatile IReadOnlyList<Jwk> _keys = [];
    DateTimeOffset _fetchedAt = DateTimeOffset.MinValue, _triedAt = DateTimeOffset.MinValue;

    public async Task<string?> ValidateAsync(string token)
    {
        ParsedToken t;
        try { t = Jws.Parse(token); }
        catch (Exception e) when (e is FormatException or System.Text.Json.JsonException or KeyNotFoundException or InvalidOperationException) { return null; }
        if (t.Alg != "ES256" || t.Kid is null) return null;

        if (time.GetUtcNow() - _fetchedAt > options.CacheFor) await RefreshAsync();
        var key = _keys.FirstOrDefault(k => k.Kid == t.Kid);
        if (key is null)
        {
            await RefreshAsync();
            key = _keys.FirstOrDefault(k => k.Kid == t.Kid);
        }
        if (key is null || !Jws.SignatureOk(t, key)) return null;

        if (Text(t, "iss") != options.Issuer || Text(t, "aud") != options.Audience) return null;
        if (!t.Claims.TryGetProperty("exp", out var exp) || !exp.TryGetInt64(out var seconds)) return null;
        if (DateTimeOffset.FromUnixTimeSeconds(seconds) + options.ClockSkew < time.GetUtcNow()) return null;
        return Text(t, "sub");
    }

    static string? Text(ParsedToken t, string name) =>
        t.Claims.TryGetProperty(name, out var v) && v.ValueKind == System.Text.Json.JsonValueKind.String ? v.GetString() : null;

    async Task RefreshAsync()
    {
        await _refresh.WaitAsync();
        try
        {
            var now = time.GetUtcNow();
            if (now - _triedAt < options.MinRefresh) return;
            _triedAt = now;
            _keys = await fetchJwks();
            _fetchedAt = now;
        }
        catch (Exception) { /* dùng tiếp khóa đang có; trên production phải đo và cảnh báo tuổi của JWKS */ }
        finally { _refresh.Release(); }
    }
}
`,
          hints: ["Giữ một danh sách khóa theo thứ tự, mỗi khóa chỉ cần biết “ký được từ lúc nào”. Khóa đang ký, khóa hết hạn công bố đều suy ra từ danh sách đó và giờ hiện tại, không cần hẹn giờ nào."],
          debrief: "Ba con số ràng buộc nhau: `PublishAhead` phải dài hơn `CacheFor`, khóa cũ phải sống thêm `TokenLifetime + ClockSkew`. Token hạn 30 phút thì xoay khóa xong trong khoảng một giờ. Token hạn 30 ngày thì khóa bị lộ cũng đáng sợ trong 30 ngày, nên access token ngắn hạn giúp cả việc này.",
        },
      ],
      recall: [
        {
          q: "API cache JWKS 24 giờ. Token sống 1 giờ. Từ lúc công bố khóa mới phải chờ ít nhất bao lâu mới được ký bằng nó?",
          options: [
            { t: "24 giờ, để mọi API đều đã tải lại danh sách khóa", ok: true, why: "Chờ theo thời gian cache. Tải lại khi gặp `kid` lạ là lưới dự phòng, không nên dựa hẳn vào nó." },
            { t: "1 giờ, để mọi token ký bằng khóa cũ kịp hết hạn", why: "Đó là khoảng chờ trước khi gỡ khóa cũ, không phải trước khi ký bằng khóa mới." },
            { t: "Không cần chờ, vì token đã ghi `kid` trong header", why: "API biết `kid` nhưng chưa có public key tương ứng thì vẫn không kiểm được." },
          ],
        },
        {
          q: "Vì sao API phải tự ấn định thuật toán thay vì đọc `alg` trong token?",
          options: [
            { t: "Header do người gửi viết, họ có thể chọn thuật toán có lợi cho mình", ok: true, why: "`none` bỏ luôn chữ ký, còn HS256 biến public key thành khóa bí mật mà ai cũng biết." },
            { t: "Đọc `alg` ở mỗi request làm việc kiểm chữ ký chậm đi", why: "Thời gian đọc một trường JSON không đáng kể." },
            { t: "`alg` không bắt buộc có nên nhiều token hợp lệ thiếu nó", why: "`alg` là trường bắt buộc trong header của JWS." },
          ],
        },
      ],
    },

    "s-dataprotection": {
      can: "Cấu hình Data Protection để cookie đăng nhập và antiforgery sống qua nhiều instance, qua lần deploy và qua lần đổi certificate, mà khóa trên đĩa không đọc được.",
      master: ["M1", "M4"],
      minutes: 55,
      sections: [
        {
          h: "Ai mã hóa cookie của bạn",
          p: [
            "Cookie đăng nhập, antiforgery token, TempData đều được mã hóa bằng **Data Protection**. Khóa nằm trong một **key ring**. Không cấu hình gì thì mỗi máy tự sinh key ring, lưu ở thư mục người dùng; trong container thì mất cùng container.",
            "Instance A mã hóa, instance B không có khóa nên coi cookie là rác và bắt đăng nhập lại. Ngẫu nhiên, vì tùy load balancer đẩy bạn vào đâu.",
          ],
        },
        {
          h: "Cần đủ ba thứ, thiếu một là hỏng",
          table: {
            head: ["Cấu hình", "Thiếu thì sao"],
            rows: [
              ["Nơi lưu chung: blob, database, Redis, thư mục mạng", "Mỗi instance một key ring"],
              ["`SetApplicationName` giống nhau", "Cùng key ring vẫn không đọc được của nhau, vì tên mặc định suy từ đường dẫn thư mục app"],
              ["Mã hóa khóa khi lưu: Key Vault hoặc certificate", "Khóa nằm dạng rõ. Ai đọc được nơi lưu thì tự làm được cookie quản trị"],
            ],
          },
          p: ["Dòng thứ hai là bẫy: hai bản deploy ở hai thư mục khác nhau trên cùng một máy cũng không dùng chung được cookie."],
          after: ["Gọi `PersistKeysTo…` là tắt luôn cơ chế mã hóa mặc định của Windows. Vì vậy phải tự thêm `ProtectKeysWith…`."],
        },
        {
          h: "Khóa hết hạn không làm hỏng cookie cũ",
          p: [
            "Mỗi khóa dùng để mã hóa trong 90 ngày, rồi khóa mới thay. Khóa cũ **vẫn nằm trong key ring để giải mã**. Đừng dọn các file khóa cũ: xóa là mọi thứ từng mã hóa bằng nó mất theo, kể cả dữ liệu bạn lưu lâu dài.",
            "Vì vậy đừng dùng Data Protection cho dữ liệu phải giữ nhiều năm. Nó được thiết kế cho dữ liệu ngắn hạn như cookie và token.",
          ],
        },
        {
          h: "Đổi certificate bảo vệ khóa",
          p: ["Certificate mới không giải mã được khóa do certificate cũ bọc. Khai certificate mới bằng `ProtectKeysWithCertificate`, và giữ certificate cũ trong `UnprotectKeysWithAnyCertificate` cho tới khi không còn khóa nào do nó bọc. Quên bước hai thì app vẫn khởi động, lặng lẽ sinh khóa mới, và mọi người bị đăng xuất."],
        },
        {
          h: "Sticky session chỉ che triệu chứng",
          p: ["Ghim người dùng vào một instance thì hết bị đăng xuất ngẫu nhiên, tới lần deploy hoặc scale in kế tiếp. Nó còn làm tải lệch. Có key ring chung rồi thì không cần sticky session cho đăng nhập nữa."],
        },
      ],
      fix: {
        title: "Key ring chung trên Azure",
        code: cs`builder.Services.AddDataProtection()
    .SetApplicationName("cong-khach-hang")
    .PersistKeysToAzureBlobStorage(new Uri(blobUri), new DefaultAzureCredential())
    .ProtectKeysWithAzureKeyVault(new Uri(keyId), new DefaultAzureCredential());`,
        why: [
          "`keyId` không kèm phiên bản thì Key Vault xoay khóa được mà app không phải đổi cấu hình.",
          "Tên ứng dụng là một phần của việc cô lập: hai app khác nhau dùng chung nơi lưu vẫn không đọc được cookie của nhau.",
        ],
      },
      mistakes: [
        { wrong: "Dùng chung thư mục khóa nhưng quên `SetApplicationName`.", right: "Tên mặc định lấy từ đường dẫn app, nên mỗi bản deploy là một ứng dụng khác. Luôn đặt tên." },
        { wrong: "Commit thư mục khóa vào repo hoặc đóng vào image để instance nào cũng có.", right: "Ai kéo được image là tự ký được cookie. Lưu ở kho riêng, có mã hóa và phân quyền." },
        { wrong: "Dọn các file `key-*.xml` cũ hơn 90 ngày.", right: "Hết hạn nghĩa là thôi dùng để mã hóa. Vẫn cần để giải mã." },
      ],
      followUp: "Không. Hết hạn chỉ có nghĩa là khóa đó không dùng để mã hóa dữ liệu mới. Nó vẫn nằm trong key ring và vẫn giải mã được cookie cũ. Cookie hết hiệu lực theo thời hạn của chính nó, không theo khóa. Data Protection tạo khóa kế tiếp trước khi khóa hiện tại hết hạn khoảng hai ngày, để mọi instance kịp nạp. Cookie mất hiệu lực trong ba trường hợp: file khóa bị xóa, khóa bị thu hồi bằng `IKeyManager.RevokeKey`, hoặc app không giải mã được khóa vì mất certificate hay quyền vào Key Vault. Muốn chủ động đăng xuất mọi người thì thu hồi khóa, đó là việc có chủ đích.",
      practice: [
        {
          type: "csharp",
          requires: "web",
          title: "Cổng nhân viên chạy ba instance",
          minutes: 35,
          brief: [
            "Cổng nhân viên vừa chuyển sang chạy nhiều instance. Đã có thư mục mạng dùng chung và certificate. Người dùng vẫn bị đăng xuất ngẫu nhiên, và kiểm toán vừa mở được file khóa bằng Notepad.",
            "Viết lại `Sessions.Add(builder, options)`:",
            "- Cookie và antiforgery token do instance này tạo dùng được ở instance khác, và ở bản deploy sau. Mỗi instance có `ContentRootPath` khác nhau.",
            "- File khóa trong `SharedKeyFolder` phải được mã hóa bằng `Certificate`.",
            "- Khi đổi certificate, `PreviousCertificates` chứa các certificate cũ. Cookie tạo trước lúc đổi vẫn dùng được.",
            "- Giữ nguyên phần cookie authentication: API trả 401 thay vì chuyển hướng.",
          ],
          given: cs`using System.Security.Cryptography.X509Certificates;

public record SessionOptions(string SharedKeyFolder, X509Certificate2 Certificate, X509Certificate2[] PreviousCertificates);`,
          starter: cs`using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;

public static class Sessions
{
    public static void Add(WebApplicationBuilder builder, SessionOptions options)
    {
        builder.Services.AddDataProtection()
            .PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(builder.Environment.ContentRootPath, "keys")));

        builder.Services.AddAntiforgery();
        builder.Services.AddAuthorization();
        builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
        {
            o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
        });
    }
}
`,
          tests: cs`using System.Security.Claims;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;

var root = Directory.CreateTempSubdirectory("nf-dp-");
var one = Cert("cert-1"); var two = Cert("cert-2");
string Folder(string name) => Directory.CreateDirectory(Path.Combine(root.FullName, name)).FullName;

// Mỗi lần gọi là một instance mới, ở một thư mục riêng, dùng chung SharedKeyFolder
Task<LabWeb> Instance(string shared, X509Certificate2 cert, params X509Certificate2[] previous) => LabWeb.StartAsync(b =>
{
    b.Environment.ContentRootPath = Folder("app-" + Guid.NewGuid().ToString("N"));
    Sessions.Add(b, new SessionOptions(Folder(shared), cert, previous));
}, app =>
{
    app.UseAuthentication();
    app.UseAuthorization();
    app.MapPost("/login", (HttpContext c) => c.SignInAsync(new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Name, "an")], "cookie"))));
    app.MapGet("/me", (HttpContext c) => c.User.Identity!.Name).RequireAuthorization();
    app.MapGet("/form", (HttpContext c, IAntiforgery a) => a.GetAndStoreTokens(c).RequestToken);
    app.MapPost("/pay", async (HttpContext c, IAntiforgery a) => await a.IsRequestValidAsync(c) ? Results.Ok() : Results.BadRequest());
});
async Task<string> Login(LabWeb web)
{
    var r = await web.PostAsync("/login", "{}");
    var cookie = r.Header("Set-Cookie");
    if (r.Status != 200 || cookie is null) Expect.Fail($"Đăng nhập trả {r.Status}, không có cookie");
    return cookie!.Split(';')[0];
}
async Task<int> Me(LabWeb web, string cookie) => (await web.GetAsync("/me", $"Cookie: {cookie}")).Status;

Lab.Check("Chưa đăng nhập thì nhận 401",
    "Giữ sự kiện OnRedirectToLogin như cũ, nếu không API trả về trang chuyển hướng.",
    async () =>
    {
        await using var a = await Instance("s0", one);
        Expect.Equal(401, (await a.GetAsync("/me")).Status, "khi chưa đăng nhập");
        Expect.Equal(200, await Me(a, await Login(a)), "khi đã đăng nhập");
    });

Lab.Check("Đăng nhập ở instance này, dùng được ở instance kia",
    "Cần cả hai: thư mục khóa dùng chung, và SetApplicationName giống nhau. Tên mặc định suy từ ContentRootPath nên mỗi instance một tên.",
    async () =>
    {
        await using var a = await Instance("s1", one);
        var cookie = await Login(a);
        await using var b = await Instance("s1", one);
        Expect.Equal(200, await Me(b, cookie), "instance B đọc cookie của instance A");
    });

Lab.Check("Antiforgery token cũng đi được giữa các instance",
    "Antiforgery dùng chung Data Protection, và tên cookie của nó suy từ tên ứng dụng.",
    async () =>
    {
        await using var a = await Instance("s2", one);
        await using var b = await Instance("s2", one);
        var form = await a.GetAsync("/form");
        var cookie = form.Header("Set-Cookie")!.Split(';')[0];
        var pay = await b.PostAsync("/pay", "{}", $"Cookie: {cookie}", $"RequestVerificationToken: {form.Body}");
        Expect.Equal(200, pay.Status, "gửi form tới instance B");
    });

Lab.Check("Deploy lại không đăng xuất ai",
    "Khóa phải nằm ngoài thư mục của app, vì thư mục đó bị thay ở mỗi lần deploy.",
    async () =>
    {
        string cookie;
        await using (var before = await Instance("s3", one)) cookie = await Login(before);
        await using var after = await Instance("s3", one);
        Expect.Equal(200, await Me(after, cookie), "bản deploy mới đọc cookie cũ");
    });

Lab.Check("Mở file khóa ra không đọc được",
    "PersistKeysTo… tắt cơ chế mã hóa mặc định. Thêm ProtectKeysWithCertificate(options.Certificate).",
    async () =>
    {
        await using (var a = await Instance("s4", one)) await Login(a);
        var files = Directory.GetFiles(Folder("s4"), "key-*.xml");
        Expect.AtLeast(1, files.Length, "số file khóa trong SharedKeyFolder");
        foreach (var f in files)
        {
            var xml = File.ReadAllText(f);
            Expect.True(xml.Contains("encryptedSecret") && !xml.Contains("<value>"), "File khóa còn chứa khóa ở dạng rõ");
        }
    });

Lab.Check("Đổi certificate mà không ai bị đăng xuất",
    "Khóa cũ do certificate cũ bọc. Truyền các certificate cũ vào UnprotectKeysWithAnyCertificate, và khóa mới vẫn phải bọc bằng certificate mới.",
    async () =>
    {
        string cookie;
        await using (var before = await Instance("s5", one)) cookie = await Login(before);
        await using var after = await Instance("s5", two, one);
        Expect.Equal(200, await Me(after, cookie), "cookie tạo trước khi đổi certificate");
        await using (var fresh = await Instance("s6", two, one)) await Login(fresh);
        await using var onlyNew = await Instance("s6", two);
        Expect.True(Directory.GetFiles(Folder("s6")).All(f => File.ReadAllText(f).Contains("encryptedSecret")), "Khóa mới phải được mã hóa");
        await using var again = await Instance("s6", two);
        Expect.Equal(200, await Me(again, await Login(onlyNew)), "instance chỉ có certificate mới");
        Expect.Equal(1, Directory.GetFiles(Folder("s6"), "key-*.xml").Length, "số khóa: nhiều hơn 1 nghĩa là khóa đầu bị bọc bằng certificate cũ");
    });

try { root.Delete(true); } catch (IOException) { }
Lab.Done();

static X509Certificate2 Cert(string name)
{
    using var rsa = RSA.Create(2048);
    return new CertificateRequest($"CN={name}", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1)
        .CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddYears(1));
}
`,
          solution: cs`using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;

public static class Sessions
{
    public static void Add(WebApplicationBuilder builder, SessionOptions options)
    {
        var protection = builder.Services.AddDataProtection()
            .SetApplicationName("cong-nhan-vien")
            .PersistKeysToFileSystem(new DirectoryInfo(options.SharedKeyFolder))
            .ProtectKeysWithCertificate(options.Certificate);
        if (options.PreviousCertificates.Length > 0)
            protection.UnprotectKeysWithAnyCertificate(options.PreviousCertificates);

        builder.Services.AddAntiforgery();
        builder.Services.AddAuthorization();
        builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
        {
            o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
        });
    }
}
`,
          hints: ["Có bốn dòng cấu hình, mỗi dòng ứng với một dòng trong đề. Nếu đã dùng chung thư mục mà vẫn 401, hãy nghĩ xem Data Protection phân biệt hai ứng dụng dùng chung một key ring bằng gì."],
          debrief: "Lỗi này lộ ra khi scale, nhưng nguyên nhân có từ ngày đầu: khóa nằm trong thư mục của app. Một phép kiểm rẻ nên có trong pipeline: đăng nhập ở bản cũ, deploy, rồi gọi lại bằng cookie cũ.",
        },
      ],
      recall: [
        {
          q: "Hai instance cùng dùng một container blob để lưu khóa, app deploy ở `/app-v1` và `/app-v2`. Cookie vẫn không dùng chung được. Thiếu gì?",
          options: [
            { t: "`SetApplicationName` giống nhau ở cả hai", ok: true, why: "Tên mặc định suy từ đường dẫn, và nó tham gia vào việc dẫn xuất khóa." },
            { t: "Quyền ghi vào blob cho instance thứ hai", why: "Thiếu quyền ghi thì chỉ không tạo được khóa mới. Khóa có sẵn vẫn đọc được." },
            { t: "Sticky session trên load balancer", why: "Nó chỉ tránh việc phải dùng chung cookie, và hỏng ở lần deploy sau." },
          ],
        },
        {
          q: "Sau khi đổi certificate bảo vệ khóa, app khởi động bình thường nhưng mọi người bị đăng xuất. Chuyện gì đã xảy ra?",
          options: [
            { t: "App không giải mã được khóa cũ nên tự sinh khóa mới", ok: true, why: "Không có lỗi lúc khởi động, chỉ có cảnh báo trong log. Khai certificate cũ bằng `UnprotectKeysWithAnyCertificate`." },
            { t: "Certificate mới làm mọi cookie hết hạn ngay", why: "Cookie không gắn với certificate. Nó gắn với khóa, và khóa thì bị certificate cũ bọc." },
            { t: "Data Protection tự thu hồi mọi khóa khi certificate đổi", why: "Không có việc thu hồi tự động. Khóa cũ vẫn còn đó, chỉ là không mở được." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-senior-security",
    title: "Kỳ xuất báo cáo cho 200 phòng khám",
    goal: "Viết job nền chạy đúng tenant cho từng việc, rồi xử lý một vụ rò dữ liệu chéo tenant: khoanh vùng, xếp thứ tự và bịt lỗ bằng bằng chứng.",
    master: ["M1", "M2", "M5"],
    minutes: 105,
    brief: [
      "Đầu tháng, hệ thống xuất báo cáo doanh thu cho từng phòng khám rồi gửi link tải. Job nền không có `HttpContext`, nên không có token để biết tenant.",
      "Phần một: viết bộ chạy job. Phần hai: một phòng khám nhận được báo cáo của nơi khác, và bạn phụ trách xử lý.",
    ],
    parts: [
      {
        type: "csharp",
        requires: "ef",
        title: "Bộ chạy job theo tenant",
        minutes: 60,
        brief: [
          "Viết `TenantContext` và `ReportRunner`. `ReportDb` trong phần cho sẵn đã lọc theo `ITenant.Id`.",
          "- `TenantContext` đăng ký theo scope. `Set(id)` chỉ gọi được **một lần** cho mỗi scope; gọi lần hai, hoặc với chuỗi rỗng, thì ném `InvalidOperationException`.",
          "- `ReportRunner.RunAsync(jobs)` xử lý từng `ReportJob` trong một DI scope riêng, đặt tenant trước khi lấy `ReportDb`, tính tổng `Sale.Amount` của tenant đó và đưa cho `IReportSink`.",
          "- Tối đa 4 job chạy cùng lúc.",
          "- Job thiếu `TenantId` thì tính là lỗi, không được chạy với quyền xem hết hay với tenant của job khác.",
          "- Một job lỗi không dừng các job còn lại. Trả về danh sách `JobResult` theo đúng thứ tự đầu vào, có `Error` khi lỗi.",
          "- Link tải (`FileKey`) không đoán được: hai lần chạy cùng một job cho hai khóa khác nhau, dài ít nhất 22 ký tự, và không chứa mã tenant.",
          "`Startup.Add(services)` đăng ký những gì bạn cần. `ReportDb` và `IReportSink` do test đăng ký.",
        ],
        given: cs`using Microsoft.EntityFrameworkCore;

public interface ITenant { string? Id { get; } }
public class Sale { public int Id { get; set; } public string TenantId { get; set; } = ""; public long Amount { get; set; } }

public class ReportDb(DbContextOptions<ReportDb> options, ITenant tenant) : DbContext(options)
{
    string? TenantId => tenant.Id;
    public DbSet<Sale> Sales => Set<Sale>();
    protected override void OnModelCreating(ModelBuilder b) => b.Entity<Sale>().HasQueryFilter("tenant", s => s.TenantId == TenantId);
}

public record ReportJob(string? TenantId);
public record JobResult(string? TenantId, string? FileKey, string? Error);
public interface IReportSink { Task SaveAsync(string tenantId, string fileKey, long total); }`,
        starter: cs`using Microsoft.EntityFrameworkCore;

public class TenantContext : ITenant
{
    public string? Id { get; private set; }
    public void Set(string id) => Id = id;
}

public static class Startup
{
    public static void Add(IServiceCollection services)
    {
        services.AddSingleton<TenantContext>();
        services.AddSingleton<ITenant>(s => s.GetRequiredService<TenantContext>());
        services.AddSingleton<ReportRunner>();
    }
}

public class ReportRunner(IServiceProvider services)
{
    public async Task<IReadOnlyList<JobResult>> RunAsync(IReadOnlyList<ReportJob> jobs)
    {
        var results = await Task.WhenAll(jobs.Select(async job =>
        {
            services.GetRequiredService<TenantContext>().Set(job.TenantId!);
            using var scope = services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ReportDb>();
            var total = await db.Sales.IgnoreQueryFilters().Where(s => job.TenantId == null || s.TenantId == job.TenantId).SumAsync(s => s.Amount);
            var key = $"{job.TenantId}-{DateTime.UtcNow:yyyyMM}";
            await scope.ServiceProvider.GetRequiredService<IReportSink>().SaveAsync(job.TenantId!, key, total);
            return new JobResult(job.TenantId, key, null);
        }));
        return results;
    }
}
`,
        tests: cs`using Microsoft.EntityFrameworkCore;

const int Tenants = 30;
string T(int i) => $"pk-{i:00}";
async Task WithApp(Func<ReportRunner, Sink, IServiceProvider, Task> body)
{
    using var lab = LabDb<ReportDb>.Concurrent(o => new ReportDb(o, new Fixed(null)));
    await using (var db = lab.New())
    {
        foreach (var i in Enumerable.Range(1, Tenants)) { db.Sales.Add(new Sale { TenantId = T(i), Amount = i * 1000 }); db.Sales.Add(new Sale { TenantId = T(i), Amount = i }); }
        await db.SaveChangesAsync();
    }
    var sink = new Sink();
    var services = new ServiceCollection();
    services.AddSingleton<IReportSink>(sink);
    services.AddScoped(s => new ReportDb(lab.Options, s.GetRequiredService<ITenant>()));
    Startup.Add(services);
    await using var provider = services.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
    await body(provider.GetRequiredService<ReportRunner>(), sink, provider);
}

Lab.Check("Mỗi báo cáo đúng số của phòng khám đó",
    "TenantContext dạng singleton bị các job chạy song song ghi đè lên nhau. Đăng ký scoped, và mỗi job một scope.",
    () => WithApp(async (runner, sink, _) =>
    {
        var results = await runner.RunAsync(Enumerable.Range(1, Tenants).Select(i => new ReportJob(T(i))).ToList());
        Expect.Sequence(Enumerable.Range(1, Tenants).Select(T), results.Select(r => r.TenantId), "thứ tự kết quả");
        Expect.True(results.All(r => r.Error is null), "Có job lỗi: " + results.FirstOrDefault(r => r.Error is not null)?.Error);
        foreach (var i in Enumerable.Range(1, Tenants))
            Expect.Equal(i * 1001L, sink.Saved.Single(s => s.Tenant == T(i)).Total, $"tổng của {T(i)}");
    }), 30000);

Lab.Check("Tenant đặt một lần, không đổi giữa chừng",
    "Cho đổi thì một hàm ở sâu bên trong đổi được tenant của cả luồng. Set lần hai phải ném InvalidOperationException.",
    () => WithApp(async (_, _, provider) =>
    {
        await using var scope = provider.CreateAsyncScope();
        var t = scope.ServiceProvider.GetRequiredService<TenantContext>();
        Expect.Throws<InvalidOperationException>(() => t.Set(""), "khi đặt tenant rỗng");
        t.Set("pk-01");
        Expect.Equal("pk-01", scope.ServiceProvider.GetRequiredService<ITenant>().Id, "ITenant trong cùng scope");
        Expect.Throws<InvalidOperationException>(() => t.Set("pk-02"), "khi đặt tenant lần hai");
        await using var other = provider.CreateAsyncScope();
        Expect.Equal(null, other.ServiceProvider.GetRequiredService<ITenant>().Id, "tenant của một scope mới");
    }), 20000);

Lab.Check("Job thiếu tenant là lỗi, không phải là xem hết",
    "Thiếu tenant thì dừng job đó và ghi Error. Đừng rơi về trường hợp không lọc.",
    () => WithApp(async (runner, sink, _) =>
    {
        var results = await runner.RunAsync([new("pk-01"), new(null), new(""), new("pk-02")]);
        Expect.Sequence(new[] { true, false, false, true }, results.Select(r => r.Error is null), "job nào thành công");
        Expect.Equal(2, sink.Saved.Count, "số báo cáo đã lưu");
        Expect.True(results.Where(r => r.Error is not null).All(r => r.FileKey is null), "Job lỗi không được có FileKey");
    }), 20000);

Lab.Check("Một job hỏng không kéo theo job khác",
    "Bắt lỗi bên trong từng job. Để lỗi thoát ra Task.WhenAll là mất kết quả của tất cả.",
    () => WithApp(async (runner, sink, _) =>
    {
        sink.FailFor = "pk-03";
        var results = await runner.RunAsync(Enumerable.Range(1, 10).Select(i => new ReportJob(T(i))).ToList());
        Expect.Equal(9, results.Count(r => r.Error is null), "số job thành công");
        Expect.True(results[2].Error is not null, "Job pk-03 phải có Error");
    }), 20000);

Lab.Check("Không quá 4 job cùng lúc",
    "Task.WhenAll trên cả danh sách mở mọi job cùng lúc. Dùng Parallel.ForEachAsync với MaxDegreeOfParallelism, hoặc SemaphoreSlim.",
    () => WithApp(async (runner, sink, _) =>
    {
        sink.Delay = 30;
        await runner.RunAsync(Enumerable.Range(1, 20).Select(i => new ReportJob(T(i))).ToList());
        Expect.AtMost(4, sink.Gauge.Peak, "số job lưu báo cáo cùng lúc");
        Expect.AtLeast(2, sink.Gauge.Peak, "có chạy song song");
    }), 20000);

Lab.Check("Link tải không đoán được",
    "Khóa ghép từ mã tenant và tháng thì ai cũng đoán ra của nhà bên cạnh. Lấy từ RandomNumberGenerator, ít nhất 128 bit.",
    () => WithApp(async (runner, _, _) =>
    {
        var jobs = Enumerable.Range(1, 5).Select(i => new ReportJob(T(i))).ToList();
        var keys = (await runner.RunAsync(jobs)).Concat(await runner.RunAsync(jobs)).Select(r => r.FileKey!).ToList();
        Expect.Equal(10, keys.Distinct().Count(), "số khóa khác nhau sau hai lần chạy 5 job");
        Expect.True(keys.All(k => k.Length >= 22), "Khóa quá ngắn: " + keys.MinBy(k => k.Length));
        Expect.False(keys.Any(k => k.Contains("pk-")), "Khóa chứa mã tenant");
    }), 20000);

Lab.Done();

class Fixed(string? id) : ITenant { public string? Id => id; }
class Sink : IReportSink
{
    readonly Lock _gate = new();
    public List<(string Tenant, string Key, long Total)> Saved { get; } = [];
    public Gauge Gauge { get; } = new();
    public string? FailFor; public int Delay;
    public async Task SaveAsync(string tenantId, string fileKey, long total)
    {
        using (Gauge.Enter())
        {
            await Task.Delay(Delay);
            if (tenantId == FailFor) throw new IOException("Kho file từ chối");
            lock (_gate) Saved.Add((tenantId, fileKey, total));
        }
    }
}
`,
        solution: cs`using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;

public class TenantContext : ITenant
{
    public string? Id { get; private set; }
    public void Set(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) throw new InvalidOperationException("Thiếu tenant");
        if (Id is not null) throw new InvalidOperationException("Tenant của scope này đã được đặt");
        Id = id;
    }
}

public static class Startup
{
    public static void Add(IServiceCollection services)
    {
        services.AddScoped<TenantContext>();
        services.AddScoped<ITenant>(s => s.GetRequiredService<TenantContext>());
        services.AddSingleton<ReportRunner>();
    }
}

public class ReportRunner(IServiceScopeFactory scopes)
{
    public async Task<IReadOnlyList<JobResult>> RunAsync(IReadOnlyList<ReportJob> jobs)
    {
        var results = new JobResult[jobs.Count];
        await Parallel.ForEachAsync(Enumerable.Range(0, jobs.Count), new ParallelOptions { MaxDegreeOfParallelism = 4 }, async (i, ct) =>
        {
            try { results[i] = new(jobs[i].TenantId, await RunOneAsync(jobs[i], ct), null); }
            catch (Exception e) { results[i] = new(jobs[i].TenantId, null, e.Message); }
        });
        return results;
    }

    async Task<string> RunOneAsync(ReportJob job, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(job.TenantId ?? "");
        var db = scope.ServiceProvider.GetRequiredService<ReportDb>();
        var total = await db.Sales.SumAsync(s => s.Amount, ct);
        var key = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
        await scope.ServiceProvider.GetRequiredService<IReportSink>().SaveAsync(job.TenantId!, key, total);
        return key;
    }
}
`,
        hints: ["Một job là một scope, một scope là một tenant. Khi câu đó đúng thì query không cần điều kiện tenant nào nữa."],
        debrief: "Tenant đi cùng message, đặt một lần ở cửa vào của scope, và không ai bên trong đổi được. Khóa tải ngẫu nhiên chặn việc đoán link, nhưng ai có link vẫn mở được: endpoint tải phải kiểm tenant của người tải nữa. Phần hai là chuyện xảy ra khi thiếu bước đó.",
      },
      {
        type: "steps",
        title: "Phòng khám Hoa Sen thấy doanh thu của nơi khác",
        minutes: 40,
        brief: [
          "08:20, phòng khám Hoa Sen (pk-17) gọi: file báo cáo tháng 11 họ vừa tải là của phòng khám khác. Họ gửi ảnh chụp, trên đó có tên bệnh nhân.",
          "Bản đang chạy là bản cũ, chưa có phần một của bạn. Bạn được mở tối đa **6** trong 9 bằng chứng.",
        ],
        budget: 6,
        code: {
          lang: "csharp",
          text: cs`app.MapGet("/reports/{key}", async (string key, IMemoryCache cache, BlobStore blobs, ReportDb db) =>
{
    var month = key[^6..];
    var file = await cache.GetOrCreateAsync($"report:{month}", async e =>
    {
        e.AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(6);
        return await blobs.ReadAsync(key);
    });
    db.Downloads.Add(new Download(key, DateTime.UtcNow));
    await db.SaveChangesAsync();
    return Results.File(file!, "application/pdf");
}).RequireAuthorization();`,
        },
        evidence: [
          { id: "deploy", title: "Lịch sử phát hành", key: true, body: "01/12 07:55  Bản 88: “thêm cache cho endpoint tải báo cáo, giảm chi phí đọc blob”\n28/11       Bản 87: đổi màu nút tải" },
          { id: "downloads", title: "Bảng Downloads từ 07:55 tới 08:25", key: true, body: "Thời điểm   Key              Người tải\n07:58       pk-04-202611     pk-04\n08:03       pk-22-202611     pk-22\n08:09       pk-17-202611     pk-17\n08:15       pk-31-202611     pk-31\n08:19       pk-17-202611     pk-17\n\n2 pod đang chạy, sticky session tắt. Cả 5 lượt đều vào pod 1." },
          { id: "blob", title: "Nội dung file trên kho", key: true, body: "Mở trực tiếp pk-17-202611.pdf: đúng dữ liệu của Hoa Sen\nMở trực tiếp pk-04-202611.pdf: đúng dữ liệu của pk-04\nMọi file tạo lúc 02:00, không file nào bị ghi lại" },
          { id: "photo", title: "Ảnh chụp Hoa Sen gửi", key: true, body: "Tiêu đề trên file: “Phòng khám pk-04, tháng 11/2026”\nCó tên 12 bệnh nhân kèm số tiền" },
          { id: "job", title: "Log của job xuất báo cáo", body: "02:00 tới 02:14: 200 báo cáo, 0 lỗi\nTổng doanh thu mỗi báo cáo khớp với bảng Sales" },
          { id: "auth", title: "Log đăng nhập", body: "pk-17 đăng nhập từ địa chỉ quen, có MFA\nKhông có đăng nhập lạ nào trong 7 ngày" },
          { id: "access", title: "Log truy cập trước bản 88", body: "Từ 01/11 tới 30/11: 412 lượt tải /reports/{key}\n9 lượt có key không thuộc tenant của người tải, đều trả 200\n9 lượt đó đến từ một tài khoản pk-31, thử lần lượt pk-32 tới pk-40" },
          { id: "cost", title: "Chi phí đọc blob", body: "Tháng 11: 1,2 USD" },
          { id: "law", title: "Ghi chú của bộ phận pháp chế", body: "Dữ liệu khám bệnh là dữ liệu cá nhân nhạy cảm.\nNghi có vi phạm: báo pháp chế ngay, họ quyết định việc thông báo cho cơ quan chức năng và khách hàng cùng thời hạn." },
        ],
        steps: [
          {
            kind: "one",
            q: "Vì sao Hoa Sen nhận file của pk-04?",
            options: [
              { t: "Khóa cache chỉ có tháng, nên người tải đầu tiên quyết định file cho mọi người", ok: true, why: "pk-04 tải lúc 07:58, sau khi lên bản 88. Từ đó pod 1 trả file của pk-04 cho mọi key tháng 11." },
              { t: "Job xuất báo cáo ghi nhầm dữ liệu của pk-04 vào file của pk-17", why: "File trên kho của pk-17 đúng dữ liệu, và tổng doanh thu khớp." },
              { t: "Tài khoản pk-17 bị người khác chiếm rồi dùng để tải file", why: "Đăng nhập từ địa chỉ quen, có MFA. Và chính Hoa Sen là người báo." },
              { t: "`DbContext` bị hai request dùng chung nên lẫn dữ liệu của nhau", why: "Endpoint không đọc báo cáo từ database, chỉ ghi nhật ký tải." },
            ],
          },
          {
            kind: "number",
            q: "Theo bảng Downloads, có bao nhiêu phòng khám đã nhận nhầm file của pk-04?",
            unit: "phòng khám", answer: 3, tolerance: 0,
            why: "Sau pk-04 lúc 07:58, mọi lượt vào pod 1 đều nhận file của pk-04: pk-22, pk-17 (hai lần) và pk-31. Ba phòng khám, bốn lượt. Hai nơi kia chưa gọi vì có thể chưa mở file.",
            traps: [
              { value: 1, why: "Chỉ một nơi gọi điện, không có nghĩa chỉ một nơi bị. Hãy đếm theo nhật ký." },
              { value: 4, why: "Đó là số lượt tải. pk-17 tải hai lần." },
              { value: 5, why: "Bạn tính cả pk-04 và đếm theo lượt. pk-04 nhận đúng file của mình." },
            ],
          },
          {
            kind: "order",
            q: "Xếp thứ tự việc phải làm từ 08:30.",
            items: [
              { t: "Quay về bản 87, hoặc tắt hẳn endpoint tải", why: "Mỗi phút còn mở là thêm phòng khám nhận nhầm. Cầm máu trước." },
              { t: "Giữ lại log truy cập và bảng Downloads, không cho ghi đè", why: "Log có hạn lưu, và mọi bước sau đều dựa vào nó. Làm ngay khi đã ngừng thiệt hại." },
              { t: "Báo pháp chế và quản lý, kèm phạm vi đã biết", why: "Có dữ liệu khám bệnh nên có nghĩa vụ và thời hạn. Báo khi đã có con số ban đầu, không chờ điều tra xong." },
              { t: "Liên hệ các phòng khám nhận nhầm, đề nghị xóa file", why: "Nội dung thông báo cần pháp chế thống nhất trước, nếu không sẽ phải đính chính." },
              { t: "Sửa code, thêm test đọc chéo tenant, phát hành lại", why: "Bản 87 đang chạy tạm nên có thời gian sửa đàng hoàng." },
            ],
            why: "Cầm máu, giữ bằng chứng, báo người có trách nhiệm, thông báo, rồi mới sửa. Sửa code trước là việc quen tay nhất và cũng là việc ít gấp nhất, vì đã có bản cũ để quay về.",
          },
          {
            kind: "one",
            q: "Quay về bản 87 là hết lỗ hổng chưa?",
            options: [
              { t: "Chưa: endpoint không kiểm key thuộc tenant nào, và key đoán được", ok: true, why: "Log tháng 11 có 9 lượt pk-31 tải file của nơi khác, đều trả 200. Đây là vụ rò thứ hai, có từ trước và nặng hơn, vì có người cố ý." },
              { t: "Rồi, vì cache là thay đổi duy nhất trong bản 88 và nguyên nhân nằm ở đó", why: "Đúng cho sự cố sáng nay. Nhưng bằng chứng về tháng 11 cho thấy còn một lỗ khác." },
              { t: "Rồi, nhưng nên thêm Redis để hai pod dùng chung cache", why: "Khóa cache sai mà dùng chung thì sai ở cả hai pod." },
              { t: "Chưa: `RequireAuthorization` không có tác dụng với file trả về từ cache", why: "Nó vẫn đòi đăng nhập. Vấn đề là đăng nhập rồi thì tải được của bất kỳ ai." },
            ],
          },
          {
            kind: "lines",
            q: "Đánh dấu các dòng code phải sửa để cả hai lỗ hổng không quay lại.",
            lines: [
              { at: "app.MapGet(\"/reports/{key}\"", label: "Không đối chiếu key với tenant", why: "Hàm không nhận `ITenant` hay người dùng nào. Phải tra key trong bảng báo cáo đã lọc theo tenant, không thấy thì 404." },
              { at: "cache.GetOrCreateAsync($\"report:{month}\"", label: "Khóa cache thiếu tenant", why: "Khóa phải là toàn bộ key của file. Với 1,2 USD mỗi tháng thì bỏ hẳn cache còn tốt hơn." },
            ],
            decoys: [
              { at: "RequireAuthorization()", why: "Dòng này đúng và cần, chỉ là chưa đủ." },
              { at: "AbsoluteExpirationRelativeToNow", why: "Rút ngắn thời gian cache làm lỗi hiếm hơn, không làm nó đúng." },
              { at: "db.Downloads.Add", why: "Chính dòng này giúp bạn đếm được ai bị ảnh hưởng." },
            ],
            maxWrong: 1,
          },
          {
            kind: "one",
            q: "Test nào đáng thêm nhất để loại lỗi này không quay lại, kể cả ở endpoint người khác viết?",
            options: [
              { t: "Test chạy qua mọi endpoint nhận mã bản ghi, đăng nhập tenant A, gọi bằng mã của tenant B, đòi 404", ok: true, why: "Kiểm đúng điều cần giữ, và danh sách endpoint lấy từ `EndpointDataSource` nên endpoint mới tự vào danh sách." },
              { t: "Unit test cho hàm tạo khóa cache, kiểm khóa có chứa mã phòng khám và tháng của báo cáo", why: "Chỉ giữ được một chỗ. Lần sau lỗi nằm ở endpoint khác, với cách sai khác." },
              { t: "Load test endpoint tải báo cáo với 200 phòng khám cùng lúc rồi so thời gian trả lời", why: "Đo tốc độ, không ai nhìn vào nội dung file trả về." },
              { t: "Quy định trong checklist review: mọi thay đổi về cache phải có hai người duyệt", why: "Con người lại là lớp chặn duy nhất, đúng cách đã để lọt bản 88." },
            ],
          },
        ],
        debrief: "Sự cố bạn được gọi đến và lỗ hổng nặng nhất là hai thứ khác nhau. Dừng ở việc hoàn tác bản 88 thì khách hết phàn nàn, còn pk-31 vẫn tải tiếp. Và mọi việc bắt đầu từ một tối ưu tiết kiệm 1,2 USD mỗi tháng mà không ai đo trước.",
      },
    ],
  },
};
