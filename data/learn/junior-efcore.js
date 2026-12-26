const cs = String.raw;

export default {
  level: "junior",
  topic: "efcore",
  goal: "Viết code EF Core mà bạn biết trước nó gửi mấy câu SQL, lấy cột nào, và chuyện gì xảy ra khi hai người cùng sửa một dòng. Chứng minh được bằng log SQL chứ không đoán.",
  before: [
    "Viết và đọc được `JOIN`, `GROUP BY`, `NOT EXISTS`, biết index giúp gì và cách đọc execution plan (module SQL, chặng Fresher).",
    "Phân biệt `IQueryable` với `IEnumerable`, và biết query chỉ chạy khi duyệt hoặc gọi `ToListAsync` (module LINQ & Collections, chặng Fresher).",
    "Dùng `await` và `Task.WhenAll` đúng cách (module Async / Threading, chặng Fresher).",
    "Biết `DbContext` là Scoped và vì sao không đưa nó vào Singleton (module ASP.NET Core, chặng Fresher).",
  ],
  primer: {
    title: "Nền cần có: DbContext làm gì giữa C# và SQL",
    sections: [
      {
        h: "Ba phần cần phân biệt",
        table: {
          head: ["Phần", "Việc nó làm", "Bài nào nói tới"],
          rows: [
            ["Dịch truy vấn", "Đọc biểu thức LINQ, tạo câu SQL", "Hàm Normalize ném exception"],
            ["Change tracker", "Nhớ giá trị gốc của entity để biết cột nào đổi", "SaveChanges mà dữ liệu không đổi"],
            ["Connection", "Mượn từ pool khi cần, mỗi lúc một thao tác", "Task.WhenAll lúc chạy lúc lỗi"],
          ],
        },
        after: ["Một `DbContext` là một phiên làm việc ngắn: mở ra, đọc, sửa, lưu, bỏ đi. Trong ASP.NET Core mỗi request có một cái."],
      },
      {
        h: "Câu SQL chạy lúc nào",
        p: [
          "`db.Products.Where(…).OrderBy(…)` chưa gửi gì cả, nó mới dựng câu hỏi. SQL chỉ được gửi khi bạn lấy kết quả: `ToListAsync`, `FirstAsync`, `CountAsync`, `await foreach`.",
          "Mọi thứ viết **trước** lệnh đó thành SQL. Mọi thứ viết **sau** đó chạy trong RAM của app. Đặt `Where` sau `ToListAsync` là kéo cả bảng về rồi mới lọc.",
        ],
        code: cs`// Lọc ở database: SELECT … WHERE Price > 100
var a = await db.Products.Where(p => p.Price > 100).ToListAsync();

// Lọc trong RAM: SELECT … (cả bảng)
var b = (await db.Products.ToListAsync()).Where(p => p.Price > 100);`,
      },
      {
        h: "Navigation: đi từ entity này sang entity kia",
        p: [
          "`order.Customer` là navigation property. Dùng nó **trong** query thì EF tạo `JOIN` giúp bạn, không cần nạp gì trước.",
          "Dùng nó **sau khi** query đã chạy thì phải có dữ liệu sẵn. Chưa `Include` thì `order.Customer` là null, hoặc nếu bật lazy loading thì EF âm thầm gửi thêm một câu SQL. Bài đầu về N+1 bắt đầu từ đây.",
        ],
      },
      {
        h: "Luôn nhìn SQL thật",
        p: [
          "Bật log SQL ở máy dev bằng một dòng trong `appsettings.Development.json`. Đọc một trang web mà thấy 50 câu gần giống nhau trôi qua là bạn đã tìm ra lỗi trước khi lên production.",
          "`query.ToQueryString()` trả về câu SQL của một query mà không chạy nó, tiện khi đang viết.",
        ],
        code: cs`"Logging": {
  "LogLevel": { "Microsoft.EntityFrameworkCore.Database.Command": "Information" }
}`,
        lang: "json",
        after: ["Trong bài lab, bộ chấm đếm và đọc câu SQL của bạn theo cách tương tự. Trượt ở tiêu chí về SQL thì thông báo sẽ kèm câu lệnh đã gửi."],
      },
    ],
  },

  lessons: {
    "j-tracking": {
      can: "Cập nhật đúng những cột cần sửa, và phát hiện được khi người khác vừa sửa cùng dòng đó.",
      master: ["M1", "M2"],
      minutes: 50,
      sections: [
        {
          h: "SaveChanges nhìn vào đâu",
          p: [
            "Khi bạn đọc entity bằng query bình thường, context giữ lại một bản chụp giá trị gốc. `SaveChanges` so giá trị hiện tại với bản chụp và chỉ tạo `UPDATE` cho cột khác nhau.",
            "`AsNoTracking` bỏ bước chụp. Entity trả về là một object C# bình thường, context không biết nó tồn tại. Bạn sửa `p.Name`, `SaveChanges` không thấy gì để lưu, trả về 0 và không báo lỗi. Số 0 đó là dấu hiệu duy nhất.",
          ],
        },
        {
          h: "Bốn cách cập nhật",
          table: {
            head: ["Cách", "SQL gửi đi", "Dùng khi"],
            rows: [
              ["Đọc có tracking, sửa, `SaveChanges`", "1 SELECT, 1 UPDATE chỉ cột đã đổi", "Mặc định. Cần kiểm quy tắc trước khi sửa"],
              ["`Attach` rồi đánh dấu từng cột", "1 UPDATE chỉ cột đã đánh dấu", "Biết chắc cột nào đổi, không cần đọc"],
              ["`db.Update(entity)`", "1 UPDATE **mọi** cột", "Hiếm khi. Entity từ ngoài vào thiếu cột nào là cột đó bị ghi đè"],
              ["`ExecuteUpdateAsync`", "1 UPDATE thẳng xuống database", "Sửa nhiều dòng theo điều kiện (EF Core 7 trở lên)"],
            ],
          },
          after: ["`db.Update` nguy hiểm vì nó ghi cả những cột bạn không định sửa. Form chỉ gửi tên sản phẩm thì giá, mô tả và tồn kho bị ghi về giá trị mặc định, hoặc về giá trị cũ mà người khác vừa thay."],
        },
        {
          h: "Hai người cùng sửa: người sau thắng, người trước mất",
          p: [
            "An và Bình cùng mở sản phẩm 5. An đổi giá và lưu. Bình vẫn nhìn giá cũ trên màn hình, sửa mô tả rồi lưu. Nếu code ghi cả form, thay đổi của An biến mất mà không ai biết. Lỗi này tên là **lost update**.",
            "Cách phòng là **concurrency token**: một cột đổi giá trị sau mỗi lần sửa. EF thêm nó vào `WHERE`: `UPDATE … WHERE Id = 5 AND Version = 3`. Ai đó đã sửa thì `Version` không còn là 3, `UPDATE` trúng 0 dòng, và EF ném `DbUpdateConcurrencyException`.",
          ],
        },
        {
          h: "Token phải đi cùng người dùng",
          p: [
            "Bẫy hay gặp nhất: khai báo token xong, lúc lưu thì đọc lại entity rồi `SaveChanges`. EF lấy `Version` **vừa đọc** làm giá trị gốc, nên chỉ phát hiện được xung đột trong vài mili giây giữa đọc và ghi. Thay đổi của An từ 5 phút trước vẫn bị ghi đè.",
            "`Version` phải theo form ra màn hình rồi quay về. Lúc lưu, báo cho EF biết người dùng đã nhìn thấy phiên bản nào bằng cách đặt `OriginalValue`.",
          ],
          code: cs`var product = await db.Products.FindAsync(form.Id);
product.Name = form.Name;
db.Entry(product).Property(p => p.Version).OriginalValue = form.Version;`,
          after: ["Chỉ so `if (product.Version != form.Version)` trong C# thì chưa đủ. Giữa lúc so và lúc ghi vẫn có người chen vào được. Điều kiện phải nằm trong câu `UPDATE`."],
        },
        {
          h: "Ai tăng Version",
          p: [
            "SQL Server có kiểu `rowversion` tự đổi mỗi lần dòng bị sửa: khai báo `[Timestamp] public byte[] RowVersion`. SQLite không có, nên bài lab dùng một số nguyên và code tự tăng.",
            "`ExecuteUpdateAsync` không qua change tracker. Nó không kiểm token, không tăng `Version` giúp bạn, và entity đã nạp sẵn trong context vẫn giữ giá trị cũ. Với `rowversion` thì database tự lo phần tăng; tự quản thì phải thêm một `SetProperty`.",
          ],
        },
      ],
      fix: {
        title: "Sửa đúng cột, và biết khi có người chen vào",
        code: cs`public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    [Timestamp] public byte[] RowVersion { get; set; } = [];   // SQL Server tự đổi
}

public async Task<bool> RenameAsync(int id, string newName, byte[] seenVersion)
{
    var p = await db.Products.FirstAsync(x => x.Id == id);     // có tracking
    p.Name = newName;
    db.Entry(p).Property(x => x.RowVersion).OriginalValue = seenVersion;
    try
    {
        await db.SaveChangesAsync();   // UPDATE … SET Name WHERE Id AND RowVersion
        return true;
    }
    catch (DbUpdateConcurrencyException)
    {
        return false;                  // có người sửa trước, mời người dùng xem lại
    }
}`,
        why: [
          "Trả về cho người dùng chọn là cách an toàn nhất. Tự thử lại rồi ghi đè thì token thành vô nghĩa.",
          "Ở API, `RowVersion` thường đi qua header `ETag` và `If-Match`, xung đột thì trả 409 hoặc 412.",
        ],
      },
      mistakes: [
        { wrong: "Thêm `db.Update(p)` cho hết lỗi “không lưu”.", right: "Bỏ `AsNoTracking` ở luồng cập nhật. `Update` ghi đè cả cột bạn không định sửa." },
        { wrong: "Đặt `QueryTrackingBehavior.NoTracking` cho cả context rồi quên.", right: "Luồng cập nhật phải ghi rõ `AsTracking()`. Hoặc để mặc định, và dùng `AsNoTracking` cho từng query chỉ đọc." },
        { wrong: "Gọi `ExecuteUpdateAsync` rồi đọc tiếp entity đã nạp trong cùng context.", right: "Giá trị cũ vẫn nằm trong bộ nhớ. Dùng context mới, hoặc gọi `ReloadAsync` cho entity đó." },
      ],
      followUp: "Mặc định người lưu sau thắng. Nếu EF chỉ ghi cột đã đổi và hai người sửa hai cột khác nhau thì cả hai thay đổi đều còn; cùng sửa một cột, hoặc dùng `Update()`, thì thay đổi của người trước mất mà không ai được báo. Với dữ liệu như giá bán, tồn kho hay hợp đồng, đó là điều không chấp nhận được. Thêm concurrency token (`rowversion` trên SQL Server, `xmin` trên PostgreSQL, hoặc cột `Version` tự tăng), gửi nó ra form và nhận lại lúc lưu, bắt `DbUpdateConcurrencyException` rồi mời người dùng xem bản mới. Với dữ liệu mà ghi đè không gây hại, như lần xem gần nhất, thì cứ để người sau thắng.",
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Hai quầy cùng sửa một hồ sơ khách",
          minutes: 28,
          brief: [
            "Quầy 1 sửa số điện thoại, quầy 2 sửa địa chỉ của cùng một khách. Hiện tại bấm Lưu thì báo thành công mà không có gì thay đổi. Bản vá hôm qua dùng `db.Update` thì quầy này xóa mất thay đổi của quầy kia.",
            "Sửa file để:",
            "- `SaveAsync` lưu thật. Câu `UPDATE` chỉ ghi cột có thay đổi (và `Version`).",
            "- Form mang theo `Version` lúc mở. Có người đã lưu sau thời điểm đó thì trả `SaveResult.Conflict` và giữ nguyên dữ liệu của họ, kể cả khi họ chen vào đúng lúc bạn đang lưu.",
            "- Mỗi lần lưu thành công, `Version` tăng 1. Khách không tồn tại thì trả `NotFound`.",
            "- `DeactivateAsync(before)` khóa mọi khách có `LastOrderAt` trước ngày đó bằng **một** câu SQL, trả về số khách. Form nào đang mở từ trước khi khóa thì lúc lưu phải nhận `Conflict`.",
            "Database là SQLite nên không có `rowversion`, bạn tự quản cột `Version`.",
          ],
          starter: cs`using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

public class Customer
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Address { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public DateTime LastOrderAt { get; set; }
    public int Version { get; set; } = 1;
}

public class CrmDb(DbContextOptions<CrmDb> options) : DbContext(options)
{
    public DbSet<Customer> Customers => Set<Customer>();
}

public record CustomerForm(int Id, string Phone, string Address, int Version);
public enum SaveResult { Saved, NotFound, Conflict }

public class CustomerService(CrmDb db)
{
    public Task<CustomerForm?> OpenAsync(int id) => db.Customers.AsNoTracking()
        .Where(c => c.Id == id)
        .Select(c => new CustomerForm(c.Id, c.Phone, c.Address, c.Version))
        .FirstOrDefaultAsync();

    public async Task<SaveResult> SaveAsync(CustomerForm form)
    {
        var customer = await db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.Id == form.Id);
        if (customer is null) return SaveResult.NotFound;
        customer.Phone = form.Phone;
        customer.Address = form.Address;
        await db.SaveChangesAsync();
        return SaveResult.Saved;
    }

    public async Task<int> DeactivateAsync(DateTime before)
    {
        var old = await db.Customers.Where(c => c.IsActive && c.LastOrderAt < before).ToListAsync();
        foreach (var c in old) c.IsActive = false;
        await db.SaveChangesAsync();
        return old.Count;
    }
}
`,
          tests: cs`LabDb<CrmDb> Crm() => LabDb<CrmDb>.Memory(o => new CrmDb(o)).Seed(d => d.Customers.AddRange(
    new Customer { Name = "An", Phone = "0901", Address = "Hà Nội", LastOrderAt = new(2026, 9, 1) },
    new Customer { Name = "Bình", Phone = "0902", Address = "Huế", LastOrderAt = new(2024, 1, 1) },
    new Customer { Name = "Chi", Phone = "0903", Address = "Đà Nẵng", LastOrderAt = new(2023, 5, 1) }));

// Mỗi thao tác là một request riêng nên dùng một context riêng
async Task<CustomerForm> Open(LabDb<CrmDb> lab, int id) { await using var db = lab.New(); return (await new CustomerService(db).OpenAsync(id))!; }
async Task<SaveResult> Save(LabDb<CrmDb> lab, CustomerForm form) { await using var db = lab.New(); return await new CustomerService(db).SaveAsync(form); }
Customer Row(LabDb<CrmDb> lab, int id) => lab.Read(d => d.Customers.AsNoTracking().Single(c => c.Id == id));

Lab.Check("Lưu là dữ liệu đổi thật",
    "Entity đọc bằng AsNoTracking thì SaveChanges không nhìn thấy. Bỏ AsNoTracking ở luồng cập nhật.",
    async () =>
    {
        using var lab = Crm();
        var form = await Open(lab, 1);
        Expect.Equal(SaveResult.Saved, await Save(lab, form with { Phone = "0999" }), "kết quả");
        Expect.Equal("0999", Row(lab, 1).Phone, "số điện thoại trong database");
        Expect.Equal(2, Row(lab, 1).Version, "Version sau một lần lưu");
        Expect.Equal(SaveResult.NotFound, await Save(lab, new CustomerForm(99, "", "", 1)), "khách không tồn tại");
    });

Lab.Check("UPDATE chỉ ghi cột có thay đổi",
    "db.Update(entity) đánh dấu mọi cột là đã sửa. Đọc có tracking rồi gán giá trị mới, EF tự biết cột nào khác.",
    async () =>
    {
        using var lab = Crm();
        var form = await Open(lab, 1);
        lab.Sql.Clear();
        await Save(lab, form with { Phone = "0999" });
        var update = lab.Sql.Commands.FirstOrDefault(c => c.Contains("UPDATE"));
        if (update is null) { Expect.Fail("Không có câu UPDATE nào được gửi"); return; }
        var set = update[..update.IndexOf("WHERE", StringComparison.Ordinal)];
        Expect.True(set.Contains("\"Phone\""), "Câu UPDATE không ghi cột Phone: " + set);
        foreach (var column in new[] { "Name", "Address", "IsActive", "LastOrderAt" })
            Expect.False(set.Contains($"\"{column}\""), $"Câu UPDATE ghi cả cột {column} dù không đổi: {set}");
    });

Lab.Check("Form cũ bị từ chối, dữ liệu của người trước còn nguyên",
    "Đọc lại entity rồi lưu thì EF lấy Version vừa đọc làm gốc, nên không thấy xung đột. Phải đặt OriginalValue của Version bằng form.Version, và khai báo Version là concurrency token.",
    async () =>
    {
        using var lab = Crm();
        var quay1 = await Open(lab, 1);
        var quay2 = await Open(lab, 1);
        Expect.Equal(SaveResult.Saved, await Save(lab, quay1 with { Phone = "0999" }), "quầy 1 lưu trước");
        Expect.Equal(SaveResult.Conflict, await Save(lab, quay2 with { Address = "Cần Thơ" }), "quầy 2 lưu bằng form cũ");
        Expect.Equal("0999", Row(lab, 1).Phone, "số điện thoại quầy 1 đã sửa");
        Expect.Equal("Hà Nội", Row(lab, 1).Address, "địa chỉ");
    });

Lab.Check("Mở lại form mới thì lưu được",
    "Sau khi lưu, Version phải tăng để người mở sau nhận đúng phiên bản hiện tại.",
    async () =>
    {
        using var lab = Crm();
        await Save(lab, (await Open(lab, 1)) with { Phone = "0999" });
        Expect.Equal(SaveResult.Saved, await Save(lab, (await Open(lab, 1)) with { Address = "Cần Thơ" }), "lần lưu thứ hai");
        Expect.Equal(3, Row(lab, 1).Version, "Version sau hai lần lưu");
    });

Lab.Check("Có người chen vào đúng lúc đang lưu vẫn phát hiện",
    "So Version bằng if trong C# để lại một khoảng hở giữa lúc so và lúc ghi. Điều kiện Version phải nằm trong WHERE của câu UPDATE: đánh dấu [ConcurrencyCheck] hoặc IsConcurrencyToken(), rồi bắt DbUpdateConcurrencyException.",
    async () =>
    {
        using var lab = Crm();
        var form = await Open(lab, 1);
        lab.Sql.Clear();
        await using var db = lab.New();
        var chen = false;
        db.SavingChanges += (_, _) =>
        {
            if (chen) return;
            chen = true;
            using var other = lab.New();
            other.Customers.Where(c => c.Id == 1).ExecuteUpdate(s => s.SetProperty(c => c.Phone, "0888").SetProperty(c => c.Version, c => c.Version + 1));
        };
        var result = await new CustomerService(db).SaveAsync(form with { Phone = "0999" });
        if (!chen)
        {
            // Không dùng SaveChanges thì điều kiện Version phải nằm ngay trong câu UPDATE
            var update = lab.Sql.Commands.FirstOrDefault(c => c.Contains("UPDATE")) ?? "";
            Expect.True(update.LastIndexOf("Version", StringComparison.Ordinal) > update.IndexOf("WHERE", StringComparison.Ordinal), "Câu UPDATE không kiểm Version trong WHERE: " + update);
            return;
        }
        Expect.Equal(SaveResult.Conflict, result, "kết quả khi có người chen vào");
        Expect.Equal("0888", Row(lab, 1).Phone, "số điện thoại của người chen vào");
    });

Lab.Check("Khóa hàng loạt bằng một câu SQL",
    "Đọc từng khách lên rồi sửa thì 100.000 khách là 100.000 entity trong RAM và ngần ấy câu UPDATE. Dùng ExecuteUpdateAsync trên query đã lọc.",
    async () =>
    {
        using var lab = Crm();
        await using var db = lab.New();
        Expect.Equal(2, await new CustomerService(db).DeactivateAsync(new DateTime(2025, 1, 1)), "số khách bị khóa");
        Expect.Equal(1, lab.Sql.Count, "số câu SQL");
        Expect.Sequence([true, false, false], lab.Read(d => d.Customers.OrderBy(c => c.Id).Select(c => c.IsActive).ToList()), "IsActive của ba khách");
    });

Lab.Check("Form mở trước khi khóa thì bị từ chối",
    "ExecuteUpdate đi thẳng xuống database, không tự tăng Version. Thêm một SetProperty cho Version trong cùng câu lệnh.",
    async () =>
    {
        using var lab = Crm();
        var form = await Open(lab, 2);
        await using (var db = lab.New()) await new CustomerService(db).DeactivateAsync(new DateTime(2025, 1, 1));
        Expect.Equal(SaveResult.Conflict, await Save(lab, form with { Phone = "0777" }), "lưu form mở trước khi khóa");
    });

Lab.Done();
`,
          solution: cs`using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

public class Customer
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Address { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public DateTime LastOrderAt { get; set; }

    // EF thêm cột này vào WHERE của mọi UPDATE và DELETE
    [ConcurrencyCheck] public int Version { get; set; } = 1;
}

public class CrmDb(DbContextOptions<CrmDb> options) : DbContext(options)
{
    public DbSet<Customer> Customers => Set<Customer>();
}

public record CustomerForm(int Id, string Phone, string Address, int Version);
public enum SaveResult { Saved, NotFound, Conflict }

public class CustomerService(CrmDb db)
{
    public Task<CustomerForm?> OpenAsync(int id) => db.Customers.AsNoTracking()
        .Where(c => c.Id == id)
        .Select(c => new CustomerForm(c.Id, c.Phone, c.Address, c.Version))
        .FirstOrDefaultAsync();

    public async Task<SaveResult> SaveAsync(CustomerForm form)
    {
        var customer = await db.Customers.FirstOrDefaultAsync(c => c.Id == form.Id);
        if (customer is null) return SaveResult.NotFound;

        customer.Phone = form.Phone;
        customer.Address = form.Address;
        customer.Version = form.Version + 1;
        // Giá trị gốc là thứ người dùng đã nhìn thấy, không phải thứ vừa đọc lại
        db.Entry(customer).Property(c => c.Version).OriginalValue = form.Version;

        try
        {
            await db.SaveChangesAsync();
            return SaveResult.Saved;
        }
        catch (DbUpdateConcurrencyException)
        {
            return SaveResult.Conflict;
        }
    }

    public Task<int> DeactivateAsync(DateTime before) => db.Customers
        .Where(c => c.IsActive && c.LastOrderAt < before)
        .ExecuteUpdateAsync(s => s
            .SetProperty(c => c.IsActive, false)
            .SetProperty(c => c.Version, c => c.Version + 1));
}
`,
          hints: [
            "Ba việc cho `SaveAsync`: đọc có tracking, đánh dấu `Version` là concurrency token, và cho EF biết `Version` gốc là của form chứ không phải của lần đọc vừa rồi.",
            "`db.Entry(customer).Property(c => c.Version).OriginalValue = form.Version;` rồi bắt `DbUpdateConcurrencyException`. Với `DeactivateAsync`, một lệnh `ExecuteUpdateAsync` đặt được nhiều cột bằng nhiều `SetProperty`.",
          ],
          debrief: "Khóa hàng loạt có tăng `Version` không là một quyết định. Tăng thì mọi form đang mở bị từ chối, an toàn nhưng gây phiền. Với cột không quan trọng như “lần xem cuối”, bạn cố ý không tăng để khỏi làm phiền người đang sửa. Trên SQL Server, `rowversion` tự đổi trong mọi trường hợp nên bạn không có lựa chọn này.",
        },
      ],
      recall: [
        {
          q: "`Price` hiện là 100. Đoạn này in ra gì?",
          code: cs`var p = await db.Products.FirstAsync(x => x.Id == 1);
await db.Products.Where(x => x.Id == 1)
    .ExecuteUpdateAsync(s => s.SetProperty(x => x.Price, 200));
var again = await db.Products.FirstAsync(x => x.Id == 1);
Console.WriteLine(again.Price);`,
          options: [
            { t: "100, vì context trả lại entity đã track", ok: true, why: "Query thứ hai có đọc database, nhưng EF thấy entity có Id 1 đã được theo dõi nên trả về đúng object cũ, giữ nguyên giá trị cũ. Dùng `AsNoTracking`, `ReloadAsync` hoặc context mới." },
            { t: "200, vì `ExecuteUpdate` đã ghi xuống database", why: "Database đúng là 200. Nhưng `again` và `p` là cùng một object, và object đó chưa được làm mới." },
            { t: "200, vì `ExecuteUpdate` cập nhật cả change tracker", why: "`ExecuteUpdate` đi thẳng xuống database và không đụng tới change tracker." },
            { t: "Ném exception vì entity đang được track", why: "Không có kiểm tra nào như vậy. Hai cơ chế chạy độc lập, và đó là lý do dễ nhầm." },
          ],
        },
        {
          q: "API nhận JSON `{ \"id\": 5, \"name\": \"Trà\" }`, đổi thành `Product` rồi gọi `db.Update(product); await db.SaveChangesAsync();`. Sản phẩm 5 đang có giá 30.000. Sau đó giá là bao nhiêu?",
          options: [
            { t: "0", ok: true, why: "JSON không có `price` nên property nhận giá trị mặc định 0, và `Update` ghi mọi cột. Dữ liệu bị xóa mà API vẫn trả 200." },
            { t: "30.000", why: "Điều này chỉ đúng nếu đọc entity lên rồi sửa tên. `Update` không biết cột nào bạn cố ý bỏ qua." },
            { t: "NULL", why: "`Price` là kiểu số không null, giá trị mặc định của nó là 0." },
            { t: "Không lưu được gì, vì entity chưa được đọc lên", why: "`Update` tự gắn entity vào context và đánh dấu là đã sửa, không cần đọc trước." },
          ],
        },
      ],
      sources: [
        { t: "Xử lý xung đột đồng thời trong EF Core", u: "https://learn.microsoft.com/en-us/ef/core/saving/concurrency" },
      ],
    },

    "j-n-plus-1": {
      can: "Nhìn log SQL nhận ra N+1, và viết lại thành một hoặc hai câu chỉ lấy đúng cột cần.",
      master: ["M1"],
      minutes: 45,
      sections: [
        {
          h: "51 câu từ đâu ra",
          p: [
            "Câu đầu lấy 50 đơn hàng. Sau đó vòng `Select` chạy trong RAM và chạm vào `o.Customer` 50 lần. App này bật lazy loading (`UseLazyLoadingProxies` cộng navigation `virtual`), nên mỗi lần chạm là một câu `SELECT` riêng. 1 + 50 = 51.",
            "Không bật lazy loading thì cùng đoạn code đó ném `NullReferenceException`, vì `Customer` là null. Lỗi ồn ào như vậy còn dễ chịu hơn. Nhiều đội tắt lazy loading vì lý do này.",
          ],
        },
        {
          h: "Vì sao nhiều câu nhỏ lại chậm",
          p: [
            "Mỗi câu nhanh, chỉ 1 mili giây ở database. Nhưng câu sau phải đợi câu trước đi và về qua mạng. App và database cách nhau 2 mili giây thì 51 câu mất hơn 150 mili giây, và con số tăng thẳng theo số dòng trên trang.",
            "Ở máy dev, database nằm ngay trên máy và bảng có 5 dòng, nên bạn không cảm thấy gì. Cách phát hiện đáng tin là đếm số câu SQL, không phải bấm giờ.",
          ],
        },
        {
          h: "Hai cách sửa, chọn theo mục đích",
          table: {
            head: ["", "`Select` ra DTO ngay trong query", "`Include`"],
            rows: [
              ["SQL", "JOIN, chỉ lấy cột đã chọn", "JOIN, lấy mọi cột của cả hai bảng"],
              ["Tracking", "Không, vì kết quả không phải entity", "Có, trừ khi thêm `AsNoTracking`"],
              ["Dùng khi", "Hiển thị, trả JSON", "Cần entity đầy đủ để sửa rồi lưu"],
            ],
          },
          after: ["Đã `Select` ra DTO thì **không cần** `Include`, EF tự tạo JOIN từ những gì bạn dùng trong `Select`. Đếm và lấy một dòng con cũng viết thẳng được: `o.Lines.Count`, `o.Notes.OrderByDescending(n => n.Id).Select(n => n.Text).FirstOrDefault()`."],
        },
        {
          h: "N+1 hay trốn ở đâu",
          list: [
            "Gọi một method của service hoặc repository bên trong `foreach`. Nhìn vòng lặp không thấy `db` nào cả.",
            "Thư viện map object chạy trên danh sách đã `ToList()`. Dùng `ProjectTo` hoặc `Select` để việc map diễn ra trong query.",
            "Serialize entity thẳng ra JSON khi đang bật lazy loading: bộ serialize chạm vào mọi navigation.",
          ],
        },
        {
          h: "Include nhiều danh sách: số dòng nhân lên",
          p: [
            "`Include` hai danh sách con trong một câu thì database trả về tích của chúng. Đơn có 10 dòng hàng và 5 lần thu tiền là 50 dòng, mỗi dòng lặp lại toàn bộ cột của đơn.",
            "`AsSplitQuery()` tách thành mỗi danh sách một câu, tổng cộng 1 + 10 + 5 dòng. Đổi lại là vài lượt đi về, và các câu chạy ở những thời điểm khác nhau nên dữ liệu có thể lệch nếu có người đang sửa. Với API đọc, hãy thử `Select` ra DTO trước.",
          ],
        },
      ],
      fix: {
        title: "Đưa phép chọn vào trong query",
        code: cs`// Hiển thị: một câu SQL, chỉ hai cột
return await db.Orders
    .OrderByDescending(o => o.Id)
    .Take(50)
    .Select(o => new { o.Id, CustomerName = o.Customer.Name })
    .ToListAsync();

// Cần entity để sửa: nạp kèm trong cùng câu
var orders = await db.Orders
    .Include(o => o.Customer)
    .OrderByDescending(o => o.Id)
    .Take(50)
    .ToListAsync();`,
        why: [
          "`Take` mà không có `OrderBy` thì database trả 50 dòng nào cũng được, và mỗi lần có thể khác nhau. EF Core ghi cảnh báo cho trường hợp này.",
          "Khác biệt giữa hai đoạn nằm ở vị trí của `Select`: trước `ToListAsync` thì thành SQL, sau đó thì chạy trong RAM.",
        ],
      },
      mistakes: [
        { wrong: "`Include` rồi vẫn `Select` ra DTO.", right: "Bỏ `Include`. EF bỏ qua nó khi kết quả không phải entity, để lại chỉ làm người đọc hiểu nhầm." },
        { wrong: "Thêm cache để giấu 51 câu query.", right: "Sửa query trước. Cache hết hạn là 51 câu quay lại, đúng lúc đông người nhất." },
        { wrong: "Chạy 50 câu bằng `Task.WhenAll` cho nhanh.", right: "`DbContext` không cho hai thao tác cùng lúc, và 50 câu vẫn là 50 câu. Gộp lại thành một." },
      ],
      followUp: "Số dòng trả về bằng tích số phần tử của các danh sách. Đơn có 10 dòng hàng, 5 phiếu thu và 4 lần giao là 10 × 5 × 4 = 200 dòng cho một đơn, mỗi dòng lặp lại toàn bộ cột của đơn; 50 đơn là 10.000 dòng. Hiện tượng này gọi là cartesian explosion, làm nghẽn mạng và tốn RAM để EF ghép lại thành object. Danh sách lồng nhau theo một nhánh (đơn, dòng hàng, tùy chọn của dòng hàng) thì chỉ lặp dữ liệu cha chứ không nhân chéo. Cách xử lý: `AsSplitQuery()` để mỗi danh sách một câu, hoặc `Select` chỉ những thứ màn hình cần, thường chỉ là số lượng và dòng mới nhất.",
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Danh sách phiếu hỗ trợ mở mất 6 giây",
          minutes: 22,
          brief: [
            "Trang danh sách phiếu hỗ trợ chậm dần theo số phiếu trên trang. App không bật lazy loading, nên người viết đã tự gọi database trong vòng lặp.",
            "Viết lại `TicketList.PageAsync(page, size)`:",
            "- Trả các phiếu có `Status = \"open\"`, mới nhất trước; cùng `CreatedAt` thì `Id` lớn đứng trước. `page` bắt đầu từ 1.",
            "- Mỗi dòng có tên khách, tên nhân viên phụ trách (null nếu chưa giao), số bình luận, và nội dung bình luận mới nhất (null nếu chưa có). Mới nhất tính theo `CreatedAt`.",
            "- Tối đa **2 câu SQL**, dù trang có bao nhiêu phiếu.",
            "- Không kéo cột `Body` về, nó chứa cả email gốc của khách.",
          ],
          given: cs`using Microsoft.EntityFrameworkCore;

public class Customer { public int Id { get; set; } public string Name { get; set; } = ""; }
public class Agent { public int Id { get; set; } public string Name { get; set; } = ""; }

public class Ticket
{
    public int Id { get; set; }
    public string Title { get; set; } = "";
    public string Body { get; set; } = "";
    public string Status { get; set; } = "open";
    public DateTime CreatedAt { get; set; }
    public int CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
    public int? AssigneeId { get; set; }
    public Agent? Assignee { get; set; }
    public List<Comment> Comments { get; set; } = [];
}

public class Comment
{
    public int Id { get; set; }
    public int TicketId { get; set; }
    public string Text { get; set; } = "";
    public DateTime CreatedAt { get; set; }
}

public class HelpDb(DbContextOptions<HelpDb> options) : DbContext(options)
{
    public DbSet<Ticket> Tickets => Set<Ticket>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Agent> Agents => Set<Agent>();
    public DbSet<Comment> Comments => Set<Comment>();
}

public record TicketRow(int Id, string Title, string Customer, string? Assignee, int CommentCount, string? LastComment);
`,
          starter: cs`using Microsoft.EntityFrameworkCore;

public class TicketList(HelpDb db)
{
    public async Task<List<TicketRow>> PageAsync(int page, int size)
    {
        var tickets = await db.Tickets.AsNoTracking().Where(t => t.Status == "open").ToListAsync();
        var rows = new List<TicketRow>();
        foreach (var t in tickets.OrderByDescending(t => t.CreatedAt).Skip((page - 1) * size).Take(size))
        {
            var customer = await db.Customers.FindAsync(t.CustomerId);
            var assignee = t.AssigneeId is null ? null : await db.Agents.FindAsync(t.AssigneeId);
            var comments = await db.Comments.AsNoTracking().Where(c => c.TicketId == t.Id).ToListAsync();
            rows.Add(new TicketRow(t.Id, t.Title, customer!.Name, assignee?.Name, comments.Count,
                comments.OrderBy(c => c.CreatedAt).LastOrDefault()?.Text));
        }
        return rows;
    }
}
`,
          tests: cs`LabDb<HelpDb> Help(int tickets) => LabDb<HelpDb>.Memory(o => new HelpDb(o)).Seed(d =>
{
    var customers = Enumerable.Range(1, tickets).Select(i => new Customer { Name = "Khách " + i }).ToList();
    var lan = new Agent { Name = "Lan" };
    for (var i = 1; i <= tickets; i++)
    {
        var t = new Ticket
        {
            Title = "Phiếu " + i,
            Body = "NOI-DUNG-DAI",
            CreatedAt = new DateTime(2026, 9, 1).AddHours(i),
            Customer = customers[i - 1],
            Assignee = i % 2 == 0 ? lan : null,
            Status = i % 5 == 0 ? "closed" : "open",
        };
        // Bình luận mới nhất được thêm vào trước, để không thể dựa vào thứ tự Id
        for (var k = i % 4; k > 0; k--) t.Comments.Add(new Comment { Text = $"bl {i}.{k}", CreatedAt = new DateTime(2026, 9, 2).AddMinutes(k) });
        d.Tickets.Add(t);
    }
});
async Task<List<TicketRow>> Page(LabDb<HelpDb> lab, int page, int size) { await using var db = lab.New(); return await new TicketList(db).PageAsync(page, size); }

Lab.Check("Nội dung từng dòng đúng",
    "Đối chiếu tên khách, người phụ trách có thể null, số bình luận và bình luận mới nhất theo CreatedAt (không theo Id).",
    async () =>
    {
        using var lab = Help(4);
        Expect.Sequence(
        [
            new TicketRow(4, "Phiếu 4", "Khách 4", "Lan", 0, null),
            new TicketRow(3, "Phiếu 3", "Khách 3", null, 3, "bl 3.3"),
            new TicketRow(2, "Phiếu 2", "Khách 2", "Lan", 2, "bl 2.2"),
            new TicketRow(1, "Phiếu 1", "Khách 1", null, 1, "bl 1.1"),
        ], await Page(lab, 1, 10), "trang 1");
    });

Lab.Check("Số câu SQL không tăng theo số phiếu",
    "Có lệnh await nào chạm tới db bên trong vòng lặp thì số câu tăng theo số dòng. Viết tất cả trong một Select trước ToListAsync: t.Customer.Name, t.Comments.Count…",
    async () =>
    {
        using var lab = Help(60);
        foreach (var size in new[] { 5, 40 })
        {
            lab.Sql.Clear();
            Expect.Equal(size, (await Page(lab, 1, size)).Count, "số dòng trên trang");
            Expect.AtMost(2, lab.Sql.Count, $"số câu SQL khi trang có {size} phiếu");
        }
    });

Lab.Check("Không kéo cột Body về",
    "Include hoặc đọc cả entity là lấy mọi cột. Select ra TicketRow ngay trong query thì SQL chỉ có cột bạn dùng.",
    async () =>
    {
        using var lab = Help(6);
        await Page(lab, 1, 5);
        Expect.False(lab.Sql.Commands.Any(c => c.Contains("\"Body\"")), "Câu SQL có cột Body: " + lab.Sql.Commands[0]);
    });

Lab.Check("Phân trang chạy ở database",
    "Skip và Take đặt sau ToListAsync là kéo mọi phiếu đang mở về RAM rồi mới cắt. Câu SQL phải có LIMIT.",
    async () =>
    {
        using var lab = Help(12);
        Expect.Sequence([8, 7, 6], (await Page(lab, 2, 3)).Select(r => r.Id), "Id trên trang 2, mỗi trang 3 phiếu");
        Expect.True(lab.Sql.Commands.Any(c => c.Contains("LIMIT")), "Không câu SQL nào có LIMIT");
    });

Lab.Check("Cùng thời điểm tạo thì thứ tự vẫn ổn định",
    "Nhiều phiếu nhập cùng lúc có CreatedAt bằng nhau. Thiếu khóa phụ thì thứ tự không được đảm bảo, một phiếu có thể nằm ở hai trang hoặc không trang nào. Thêm ThenByDescending(t => t.Id).",
    async () =>
    {
        using var lab = LabDb<HelpDb>.Memory(o => new HelpDb(o)).Seed(d =>
        {
            var c = new Customer { Name = "Khách" };
            for (var i = 0; i < 9; i++) d.Tickets.Add(new Ticket { Title = "t", CreatedAt = new DateTime(2026, 9, 1), Customer = c });
        });
        var ids = new List<int>();
        for (var page = 1; page <= 3; page++) ids.AddRange((await Page(lab, page, 3)).Select(r => r.Id));
        Expect.Sequence([9, 8, 7, 6, 5, 4, 3, 2, 1], ids, "Id qua ba trang");
    });

Lab.Done();
`,
          solution: cs`using Microsoft.EntityFrameworkCore;

public class TicketList(HelpDb db)
{
    public Task<List<TicketRow>> PageAsync(int page, int size) => db.Tickets
        .Where(t => t.Status == "open")
        .OrderByDescending(t => t.CreatedAt).ThenByDescending(t => t.Id)
        .Skip((page - 1) * size)
        .Take(size)
        .Select(t => new TicketRow(
            t.Id,
            t.Title,
            t.Customer.Name,
            t.Assignee!.Name,       // LEFT JOIN: chưa giao thì ra null
            t.Comments.Count,
            t.Comments.OrderByDescending(c => c.CreatedAt).ThenByDescending(c => c.Id)
                .Select(c => c.Text).FirstOrDefault()))
        .ToListAsync();
}
`,
          hints: [
            "Viết theo thứ tự `Where`, `OrderBy`, `Skip`, `Take`, `Select`, và `ToListAsync` ở cuối cùng. Mọi thứ trong vòng lặp cũ đều chuyển được vào `Select`.",
            "Navigation dùng thẳng trong `Select` được: `t.Customer.Name`, `t.Assignee!.Name`, `t.Comments.Count`. Bình luận mới nhất: sắp giảm dần, `Select` lấy `Text`, rồi `FirstOrDefault()`.",
          ],
          debrief: "`t.Assignee!.Name` không ném `NullReferenceException` dù `Assignee` là null: đoạn này được dịch thành `LEFT JOIN`, C# không chạy nó. Dấu `!` chỉ để compiler thôi cảnh báo. Với trang rất sâu, `Skip` vẫn bắt database đọc qua mọi dòng phía trước; chặng Senior có bài về phân trang theo khóa.",
        },
      ],
      recall: [
        {
          q: "Đoạn này gửi mấy câu SQL, biết bảng Orders có 3 đơn và không bật lazy loading?",
          code: cs`var orders = await db.Orders.Include(o => o.Customer).ToListAsync();
foreach (var o in orders)
    Console.WriteLine($"{o.Customer.Name}: {await db.Payments.CountAsync(p => p.OrderId == o.Id)}");`,
          options: [
            { t: "4", ok: true, why: "1 câu lấy đơn kèm khách, rồi mỗi đơn một câu đếm. `Include` chỉ chữa được phần `Customer`, phần `Payments` vẫn là N+1." },
            { t: "1", why: "Muốn vậy phải đưa phép đếm vào query: `Select(o => new { o.Customer.Name, Paid = o.Payments.Count })`." },
            { t: "2", why: "`CountAsync` nằm trong vòng lặp nên chạy một lần cho mỗi đơn, EF không gộp giúp bạn." },
            { t: "7", why: "Khách đã được nạp bằng `Include` trong câu đầu, không cần thêm câu nào cho từng khách." },
          ],
        },
        {
          q: "Cần hiển thị 20 bài viết kèm số lượt thích. Cách nào ít tốn nhất?",
          options: [
            { t: "`Select(p => new { p.Title, Likes = p.Likes.Count })`", ok: true, why: "Database đếm và trả về 20 dòng nhỏ. Không có lượt thích nào phải đi qua mạng." },
            { t: "`Include(p => p.Likes)` rồi đọc `p.Likes.Count`", why: "Chỉ một câu SQL, nhưng kéo về từng lượt thích. Bài có 50.000 lượt thích là 50.000 dòng để lấy một con số." },
            { t: "`Include(p => p.Likes).AsSplitQuery()`", why: "Tách câu giảm phần lặp cột của bài viết, còn các dòng lượt thích vẫn được kéo về đủ." },
            { t: "`Include(p => p.Likes).AsNoTracking()`", why: "Bớt được chi phí theo dõi entity, không bớt được dữ liệu phải đọc." },
          ],
        },
      ],
    },

    "j-untranslatable-query": {
      can: "Đoán được biểu thức LINQ nào dịch được sang SQL, và lưu dữ liệu sao cho việc tra cứu không phân biệt cách gõ vẫn dùng được index.",
      master: ["M1"],
      minutes: 45,
      sections: [
        {
          h: "EF đọc lambda, không chạy lambda",
          p: [
            "Trong `db.Customers.Where(c => …)`, lambda được biên dịch thành một cây biểu thức. EF duyệt cây đó và đổi từng phần sang SQL: `==` thành `=`, `ToLower()` thành `LOWER`. Gặp `Normalize`, EF chỉ thấy một cái tên lạ. Nó không đọc được thân hàm nên ném exception.",
            "Vế phải `Normalize(email)` không dính tới `c`. EF chạy nó một lần trong C#, rồi gửi kết quả xuống làm tham số. Vì vậy cùng một hàm mà bên này ổn, bên kia lỗi.",
          ],
        },
        {
          h: "AsEnumerable làm hết lỗi bằng cách tạo ra lỗi lớn hơn",
          p: [
            "Từ `AsEnumerable()` trở đi, mọi thứ chạy trong RAM của app. Hàm nào cũng dùng được, vì bạn vừa kéo 2 triệu khách về để tìm một người.",
            "EF Core trước bản 3.0 tự làm việc đó và chỉ ghi một cảnh báo. Từ 3.0 nó ném exception, để bạn biết ngay ở máy dev thay vì để production chết. Exception này đang giúp bạn, đừng tìm cách tắt nó.",
          ],
        },
        {
          h: "Dịch được chưa chắc đã nhanh",
          p: [
            "`c.Email.ToLower() == x` dịch được thành `LOWER(Email) = @x`. Nhưng cột nằm trong một hàm, nên index trên `Email` không dùng để nhảy tới chỗ cần tìm được. Database vẫn đọc hết 2 triệu dòng. Bạn đã gặp chuyện này ở bài về index của module SQL.",
          ],
          table: {
            head: ["Cách viết", "Chạy được?", "Dùng index?"],
            rows: [
              ["`Normalize(c.Email) == x`", "Không, ném exception", ""],
              ["`AsEnumerable()` rồi mới `Where`", "Có", "Không, kéo cả bảng về app"],
              ["`c.Email.ToLower() == x`", "Có", "Không, đọc cả bảng ở database"],
              ["`c.NormalizedEmail == x`", "Có", "Có"],
            ],
          },
        },
        {
          h: "Chuẩn hóa lúc ghi",
          p: [
            "Lưu thêm một cột `NormalizedEmail`, tính một lần khi ghi, và tạo index trên cột đó. Lúc tìm thì chuẩn hóa từ khóa bằng **cùng một hàm** rồi so bằng. ASP.NET Core Identity làm đúng như vậy với `NormalizedEmail` và `NormalizedUserName`.",
            "Chuẩn hóa ở một nơi mà không ai bỏ sót được: trong setter của property, hoặc trong `SaveChanges`. Nhờ từng màn hình tự nhớ gọi thì sớm muộn cũng có một chỗ quên. Đặt index `UNIQUE` thì database còn chặn luôn `An@x.vn` và `an@x.vn` đăng ký hai tài khoản.",
          ],
        },
        {
          h: "Khi chỉ cần không phân biệt hoa thường",
          p: [
            "Có thể không cần cột phụ. SQL Server thường được cài với collation không phân biệt hoa thường (`CI`), khi đó `c.Email == email` đã khớp cả hai cách viết và vẫn dùng được index. Trên database phân biệt hoa thường, đặt collation riêng cho cột bằng `UseCollation`, hoặc dùng kiểu `citext` của PostgreSQL.",
            "Đừng gọi `EF.Functions.Collate` trên cột trong `Where` rồi trông chờ index: đổi collation lúc truy vấn cũng là biến đổi cột.",
          ],
        },
      ],
      fix: {
        title: "Cột chuẩn hóa, không ai quên được",
        code: cs`public class Customer
{
    private string _email = "";
    public int Id { get; set; }

    public string Email
    {
        get => _email;
        set { _email = value; NormalizedEmail = Normalize(value); }
    }
    public string NormalizedEmail { get; private set; } = "";

    public static string Normalize(string s) => s.Trim().ToLowerInvariant();
}

// OnModelCreating
b.Entity<Customer>().HasIndex(c => c.NormalizedEmail).IsUnique();

// Tra cứu: chuẩn hóa từ khóa ở C#, so bằng ở SQL
var key = Customer.Normalize(email);
var customer = await db.Customers.FirstOrDefaultAsync(c => c.NormalizedEmail == key);`,
        why: [
          "Thêm cột vào bảng đã có dữ liệu thì phải tính giá trị cho các dòng cũ. Làm theo từng lô, xong rồi mới đặt `UNIQUE`, vì dữ liệu cũ có thể đang trùng.",
        ],
      },
      mistakes: [
        { wrong: "Thấy “could not be translated” là chèn `ToList()` hoặc `AsEnumerable()`.", right: "Tìm cách diễn đạt mà SQL hiểu được, hoặc lưu sẵn giá trị cần so. Chỉ chuyển sang RAM khi số dòng đã được lọc còn rất ít." },
        { wrong: "Chuẩn hóa lúc ghi bằng hàm này, lúc tìm bằng hàm khác.", right: "Dùng chung một hàm. Lệch một quy tắc nhỏ là có bản ghi không bao giờ tìm thấy." },
        { wrong: "Gán query vào biến `IEnumerable<T>` rồi `Where` tiếp.", right: "Khai báo `IQueryable<T>` hoặc `var`. Với `IEnumerable`, mọi phép lọc phía sau chạy trong RAM mà không có exception nào." },
      ],
      followUp: "Vì `Select` cuối cùng chỉ định hình kết quả, không quyết định dòng nào được chọn. EF lấy những cột mà hàm cần, rồi chạy hàm trong C# trên từng dòng đã trả về. Số dòng không tăng thêm nên không có rủi ro kéo cả bảng. Nhưng ngay khi bạn lọc hoặc sắp xếp theo kết quả của hàm đó (`Select(…).Where(x => x.Ten == …)`), EF lại phải dịch nó sang SQL và ném exception như cũ.",
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Tra biển số xe ở cổng bãi",
          minutes: 25,
          brief: [
            "Bãi xe lưu biển số do nhiều người nhập: `51G-123.45`, `51g 12345`, `51G12345` là cùng một xe. Bảo vệ gõ biển số ở cổng thì app ném exception, còn cùng một xe đăng ký được hai lần.",
            "Sửa `Vehicle`, `GarageDb` và `VehicleService`:",
            "- `FindAsync` tìm ra xe dù gõ kiểu nào, bằng **một** câu SQL có dùng index để nhảy thẳng tới dòng cần tìm.",
            "- `PlateNumber` vẫn giữ nguyên cách viết người dùng nhập, để in ra vé.",
            "- Database không cho hai xe trùng biển số, dù viết khác kiểu và dù ai đó thêm thẳng bằng `db.Vehicles.Add`.",
            "- `RegisterAsync` trả `false` khi biển số đã có, không ném exception.",
            "- Sửa biển số của xe đã có thì tìm theo biển mới phải ra, theo biển cũ thì không.",
            "Hàm `Plate.Normalize` cho sẵn, dùng nguyên.",
          ],
          given: cs`// Bỏ mọi thứ không phải chữ và số, viết hoa: "51g-123.45" thành "51G12345"
public static class Plate
{
    public static string Normalize(string text) =>
        new(text.Where(char.IsLetterOrDigit).Select(char.ToUpperInvariant).ToArray());
}
`,
          starter: cs`using Microsoft.EntityFrameworkCore;

public class Vehicle
{
    public int Id { get; set; }
    public string PlateNumber { get; set; } = "";
    public string Owner { get; set; } = "";
}

public class GarageDb(DbContextOptions<GarageDb> options) : DbContext(options)
{
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
}

public class VehicleService(GarageDb db)
{
    public Task<Vehicle?> FindAsync(string typed) =>
        db.Vehicles.FirstOrDefaultAsync(v => Plate.Normalize(v.PlateNumber) == Plate.Normalize(typed));

    public async Task<bool> RegisterAsync(string plate, string owner)
    {
        if (await FindAsync(plate) is not null) return false;
        db.Vehicles.Add(new Vehicle { PlateNumber = plate, Owner = owner });
        await db.SaveChangesAsync();
        return true;
    }
}
`,
          tests: cs`using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

LabDb<GarageDb> Garage() => LabDb<GarageDb>.Memory(o => new GarageDb(o)).Seed(d => d.Vehicles.AddRange(
    new Vehicle { PlateNumber = "51G-123.45", Owner = "An" },
    new Vehicle { PlateNumber = "30a 99999", Owner = "Bình" },
    new Vehicle { PlateNumber = "43C-1122", Owner = "Chi" }));
async Task<string?> OwnerOf(LabDb<GarageDb> lab, string typed) { await using var db = lab.New(); return (await new VehicleService(db).FindAsync(typed))?.Owner; }

Lab.Check("Gõ kiểu nào cũng tìm ra",
    "EF không dịch được Plate.Normalize(v.PlateNumber) sang SQL. Lưu sẵn biển số đã chuẩn hóa vào một cột khác, rồi so cột đó với từ khóa đã chuẩn hóa.",
    async () =>
    {
        using var lab = Garage();
        foreach (var typed in new[] { "51G-123.45", "51g12345", " 51G 123 45 " })
            Expect.Equal("An", await OwnerOf(lab, typed), $"chủ xe khi gõ '{typed}'");
        Expect.Equal("Bình", await OwnerOf(lab, "30A-999.99"), "chủ xe 30A-999.99");
        Expect.Equal(null, await OwnerOf(lab, "51G-123.46"), "biển số không tồn tại");
    });

Lab.Check("Tra cứu bằng một câu SQL có dùng index",
    "AsEnumerable kéo cả bảng về app. ToUpper hay Replace trên cột thì dịch được nhưng database vẫn đọc hết bảng. Cột chuẩn hóa cần có index, và phải đứng một mình ở một vế.",
    async () =>
    {
        using var lab = Garage();
        await OwnerOf(lab, "51g12345");
        Expect.Equal(1, lab.Sql.Count, "số câu SQL");
        var plan = Explain(lab, lab.Sql.Commands[0]);
        Expect.True(plan.Contains("SEARCH") && !plan.Contains("SCAN"), $"Database đang đọc hết bảng. Kế hoạch: {plan}. Câu lệnh: {lab.Sql.Commands[0]}");
    });

Lab.Check("Giữ nguyên cách viết ban đầu",
    "Ghi đè PlateNumber bằng bản chuẩn hóa thì vé in ra mất dấu gạch. Cột chuẩn hóa là cột thứ hai.",
    async () =>
    {
        using var lab = Garage();
        await using var db = lab.New();
        Expect.Equal("51G-123.45", (await new VehicleService(db).FindAsync("51g12345"))?.PlateNumber, "PlateNumber");
    });

Lab.Check("Đăng ký trùng thì trả false",
    "Hai cách viết của một biển số phải cho cùng một giá trị chuẩn hóa.",
    async () =>
    {
        using var lab = Garage();
        await using var db = lab.New();
        var service = new VehicleService(db);
        Expect.Equal(false, await service.RegisterAsync("51g 123 45", "Kẻ gian"), "đăng ký biển đã có");
        Expect.Equal(true, await service.RegisterAsync("60F-777.77", "Dũng"), "đăng ký biển mới");
        Expect.Equal("Dũng", await OwnerOf(lab, "60f77777"), "chủ xe vừa đăng ký");
        Expect.Equal(4, lab.Read(d => d.Vehicles.Count()), "số xe trong database");
    });

Lab.Check("Database tự chặn trùng, không dựa vào code kiểm trước",
    "Kiểm rồi mới thêm để lại khoảng hở: hai cổng đăng ký cùng lúc thì cả hai đều thấy chưa có. Đặt HasIndex(…).IsUnique() trên cột chuẩn hóa.",
    async () =>
    {
        using var lab = Garage();
        await using var db = lab.New();
        db.Vehicles.Add(new Vehicle { PlateNumber = "51g/12345", Owner = "Nhập tay" });
        await Expect.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync(), "thêm thẳng một biển số trùng");
    });

Lab.Check("Có người đăng ký chen vào thì vẫn trả false",
    "Kiểm trước không thấy trùng, nhưng tới lúc lưu thì cổng khác đã thêm xong. Index UNIQUE ném DbUpdateException, hãy bắt nó và trả false.",
    async () =>
    {
        using var lab = Garage();
        await using var db = lab.New();
        var chen = false;
        db.SavingChanges += (_, _) =>
        {
            if (chen) return;
            chen = true;
            using var other = lab.New();
            other.Vehicles.Add(new Vehicle { PlateNumber = "60F77777", Owner = "Cổng 2" });
            other.SaveChanges();
        };
        Expect.Equal(false, await new VehicleService(db).RegisterAsync("60F-777.77", "Cổng 1"), "cổng 1 đăng ký chậm hơn một chút");
        Expect.Equal("Cổng 2", await OwnerOf(lab, "60F77777"), "chủ xe");
    });

Lab.Check("Đổi biển số thì cột chuẩn hóa đổi theo",
    "Chỉ tính lúc đăng ký thì khi sửa PlateNumber, cột kia giữ giá trị cũ. Tính trong setter của PlateNumber, hoặc trong SaveChanges.",
    async () =>
    {
        using var lab = Garage();
        await using (var db = lab.New())
        {
            var v = await db.Vehicles.SingleAsync(x => x.Owner == "Chi");
            v.PlateNumber = "92H-555.55";
            await db.SaveChangesAsync();
        }
        Expect.Equal("Chi", await OwnerOf(lab, "92h55555"), "tìm theo biển mới");
        Expect.Equal(null, await OwnerOf(lab, "43C1122"), "tìm theo biển cũ");
    });

Lab.Done();

static string Explain(LabDb<GarageDb> lab, string sql)
{
    using var db = lab.New();
    db.Database.OpenConnection();
    using var command = db.Database.GetDbConnection().CreateCommand();
    command.CommandText = "EXPLAIN QUERY PLAN " + Regex.Replace(sql, @"@\w+", "1");
    using var reader = command.ExecuteReader();
    var lines = new List<string>();
    while (reader.Read()) lines.Add(reader.GetString(3));
    return string.Join("; ", lines);
}
`,
          solution: cs`using Microsoft.EntityFrameworkCore;

public class Vehicle
{
    private string _plateNumber = "";
    public int Id { get; set; }

    // Tính ngay khi gán, nên không nơi nào quên được
    public string PlateNumber
    {
        get => _plateNumber;
        set { _plateNumber = value; NormalizedPlate = Plate.Normalize(value); }
    }

    public string NormalizedPlate { get; private set; } = "";
    public string Owner { get; set; } = "";
}

public class GarageDb(DbContextOptions<GarageDb> options) : DbContext(options)
{
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();

    protected override void OnModelCreating(ModelBuilder model) =>
        model.Entity<Vehicle>().HasIndex(v => v.NormalizedPlate).IsUnique();
}

public class VehicleService(GarageDb db)
{
    public Task<Vehicle?> FindAsync(string typed)
    {
        var key = Plate.Normalize(typed);
        return db.Vehicles.FirstOrDefaultAsync(v => v.NormalizedPlate == key);
    }

    public async Task<bool> RegisterAsync(string plate, string owner)
    {
        if (await FindAsync(plate) is not null) return false;

        var vehicle = new Vehicle { PlateNumber = plate, Owner = owner };
        db.Vehicles.Add(vehicle);
        try
        {
            await db.SaveChangesAsync();
            return true;
        }
        catch (DbUpdateException) when (IsTaken(vehicle.NormalizedPlate))
        {
            // Cổng khác vừa thêm xong; index UNIQUE là nơi quyết định cuối cùng
            db.Entry(vehicle).State = EntityState.Detached;
            return false;
        }
    }

    private bool IsTaken(string key) => db.Vehicles.AsNoTracking().Any(v => v.NormalizedPlate == key);
}
`,
          hints: [
            "Thêm property `NormalizedPlate`, tính nó trong setter của `PlateNumber`. `FindAsync` chuẩn hóa từ khóa trước rồi so bằng với cột này.",
            "Trong `GarageDb`, override `OnModelCreating` và gọi `HasIndex(v => v.NormalizedPlate).IsUnique()`. Trong `RegisterAsync`, bắt `DbUpdateException` quanh `SaveChangesAsync`.",
          ],
          debrief: "Khối `catch` trong lời giải hỏi lại database xem có đúng là trùng biển số không, vì `DbUpdateException` còn do nhiều nguyên nhân khác gây ra. Trên SQL Server, cách gọn hơn là kiểm mã lỗi 2601 hoặc 2627 trong `SqlException`. Nếu bảng đã có dữ liệu, thứ tự triển khai là: thêm cột cho phép NULL, tính dần cho dòng cũ, xử lý các dòng trùng, rồi mới tạo index `UNIQUE`.",
        },
      ],
      recall: [
        {
          q: "Bảng Orders có 1 triệu dòng, 200 dòng của khách số 7. Đoạn này đọc bao nhiêu dòng từ database?",
          code: cs`IEnumerable<Order> mine = db.Orders.Where(o => o.CustomerId == 7);
var paid = mine.Where(o => o.Status == "paid").Count();`,
          options: [
            { t: "200", ok: true, why: "`Where` đầu tiên vẫn thành SQL. Từ khi gán vào `IEnumerable`, phép lọc `paid` và `Count` chạy trong RAM trên 200 dòng đã kéo về." },
            { t: "1, vì `Count` được dịch thành `COUNT(*)`", why: "Chỉ đúng khi biến là `IQueryable`. Kiểu của biến quyết định phép nào được gọi." },
            { t: "1 triệu", why: "Điều kiện `CustomerId == 7` được thêm trước khi đổi kiểu, nên vẫn nằm trong câu SQL." },
            { t: "0, vì query chưa chạy", why: "`Count()` buộc query chạy ngay." },
          ],
        },
        {
          q: "Query nào ném lỗi “could not be translated”? `Mask` là hàm C# tự viết.",
          options: [
            { t: "`db.Users.OrderBy(u => Mask(u.Phone)).Take(10)`", ok: true, why: "Database phải sắp xếp theo kết quả của `Mask` để chọn ra 10 dòng, mà nó không biết hàm này là gì." },
            { t: "`db.Users.Take(10).Select(u => Mask(u.Phone))`", why: "`Select` cuối cùng được phép chạy trong C#. EF lấy 10 số điện thoại rồi gọi `Mask` trên từng số." },
            { t: "`db.Users.Where(u => u.Phone == Mask(input))`", why: "`Mask(input)` không dính tới `u`, nên được tính trước trong C# và gửi thành tham số." },
            { t: "`db.Users.Where(u => u.Phone.StartsWith(\"090\"))`", why: "`StartsWith` là method EF biết cách dịch sang SQL." },
          ],
        },
      ],
    },

    "j-dbcontext-parallel": {
      can: "Quyết định khi nào đáng chạy query song song, và làm việc đó mà không dùng chung `DbContext` hay vét cạn connection pool.",
      master: ["M1", "M2"],
      minutes: 45,
      sections: [
        {
          h: "Một context, mỗi lúc một việc",
          p: [
            "`DbContext` giữ một connection và một change tracker, không có khóa bảo vệ. Gọi `CountAsync()` mà chưa `await` nghĩa là câu đầu còn đang chạy thì câu thứ hai đã bắt đầu trên cùng connection. EF phát hiện và ném `A second operation was started on this context instance…`.",
            "Lỗi phụ thuộc vào thời gian. Ở máy dev, database trả lời gần như tức thì nên câu đầu thường xong trước khi câu sau kịp bắt đầu. Lên staging có độ trễ mạng thì lỗi hiện ra ở gần như mọi request.",
          ],
        },
        {
          h: "Những thứ trông như giải pháp mà không phải",
          table: {
            head: ["Đề xuất", "Thực tế"],
            rows: [
              ["Bật MARS trong connection string", "Cho phép nhiều kết quả trên một connection ở tầng dưới. `DbContext` vẫn chỉ nhận một thao tác"],
              ["`AddDbContextPool`", "Tái sử dụng object để đỡ cấp phát. Mỗi request vẫn chỉ có một context"],
              ["Đăng ký `DbContext` là Transient", "Hai class nhận hai context, còn trong một class vẫn là một. Lại mất luôn việc lưu chung một transaction"],
              ["`lock` quanh từng câu", "Hết lỗi, và chạy tuần tự như ban đầu, chỉ rắc rối hơn"],
            ],
          },
        },
        {
          h: "Hỏi trước: có cần song song không",
          p: [
            "Ba câu đếm, mỗi câu 5 mili giây, chạy tuần tự hết 15 mili giây. Không ai nhận ra. Cứ `await` lần lượt.",
            "Các số liệu cùng một bảng thì gộp thành một câu: `GroupBy(_ => 1).Select(g => new { Count = g.Count(), Sum = g.Sum(…) })`. Một lượt đi về luôn rẻ hơn ba, và các con số khớp nhau vì đọc cùng một thời điểm.",
            "Chỉ khi các câu độc lập, mỗi câu mất hàng trăm mili giây trở lên và không gộp được, song song mới đáng.",
          ],
        },
        {
          h: "Song song đúng cách: mỗi việc một context",
          p: [
            "Đăng ký `AddDbContextFactory<ShopDb>(…)`, inject `IDbContextFactory<ShopDb>`, và mỗi việc tự tạo context của mình bằng `await using`. Không `Dispose` thì connection không về pool.",
          ],
          code: cs`async Task<T> Run<T>(Func<ShopDb, Task<T>> query)
{
    await using var db = await factory.CreateDbContextAsync(ct);
    return await query(db);
}

var orders = Run(db => db.Orders.CountAsync(ct));
var users  = Run(db => db.Users.CountAsync(ct));
await Task.WhenAll(orders, users);`,
          after: ["Các context này không chung transaction, cũng không thấy thay đổi chưa lưu của nhau. Vì vậy cách này chỉ hợp với việc đọc."],
        },
        {
          h: "Song song có giá của nó",
          p: [
            "Mỗi context đang chạy là một connection. SQL Server mặc định cho mỗi connection string tối đa 100 connection trong pool. Mở 30 việc cùng lúc trong một request thì chỉ cần 4 người dùng là pool cạn, và mọi request khác đứng chờ.",
            "Luôn đặt trần: `Parallel.ForEachAsync` với `MaxDegreeOfParallelism`, hoặc `SemaphoreSlim`. `Task.WhenAll` trên cả danh sách thì không có trần nào.",
          ],
        },
      ],
      fix: {
        title: "Hai bản đúng cho dashboard",
        code: cs`// Đủ tốt cho phần lớn trường hợp: tuần tự, gộp những gì cùng bảng
public async Task<DashboardDto> GetAsync(CancellationToken ct)
{
    var o = await db.Orders
        .GroupBy(_ => 1)
        .Select(g => new { Count = g.Count(), Revenue = g.Sum(x => x.Total) })
        .FirstOrDefaultAsync(ct);
    var users = await db.Users.CountAsync(ct);
    return new(o?.Count ?? 0, o?.Revenue ?? 0, users);
}

// Khi từng câu thật sự nặng: mỗi câu một context
builder.Services.AddDbContextFactory<ShopDb>(options => options.UseSqlServer(connectionString));`,
        why: [
          "Bảng rỗng thì `GroupBy` không tạo ra nhóm nào, nên kết quả là null chứ không phải 0. Đó là lý do có `?? 0`.",
          "Từ khi có `AddDbContextFactory`, bạn vẫn inject được `ShopDb` như bình thường cho phần code còn lại, vì nó đăng ký cả hai.",
        ],
      },
      mistakes: [
        { wrong: "`Parallel.ForEach(ids, id => _db…)` với `_db` inject từ constructor.", right: "Mỗi lượt tạo context riêng từ factory, và dùng `Parallel.ForEachAsync` để `await` được bên trong." },
        { wrong: "Quên `await` một lệnh `SaveChangesAsync()` rồi chạy câu tiếp theo.", right: "Cùng một lỗi “second operation” này. Bật cảnh báo CS4014 thành lỗi để compiler bắt giúp." },
        { wrong: "Tạo context từ factory mà không `await using`.", right: "Connection bị giữ tới khi GC dọn. Dưới tải cao, pool cạn trước khi điều đó xảy ra." },
      ],
      followUp: "Mỗi request chiếm 3 connection cùng lúc, trong khoảng thời gian của câu chậm nhất. Pool mặc định của SqlClient là 100, nên khoảng 33 request đồng thời là dùng hết; request thứ 34 đứng chờ và sau 15 giây thì nhận lỗi timeout khi xin connection. Trước khi song song hóa, pool đó phục vụ được khoảng 100 request cùng lúc. Vì vậy một trang nhanh hơn khi chỉ có một người dùng có thể làm cả hệ thống chậm hơn khi đông người. Hãy đo dưới tải thật, đặt trần cho số việc song song, và cân nhắc cache kết quả dashboard vài chục giây.",
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Kiểm toán cuối ngày cho nhiều chi nhánh",
          minutes: 23,
          brief: [
            "Cuối ngày hệ thống chạy kiểm toán từng chi nhánh bằng `BranchAuditor`, code của đội khác, nhận một `DbContext` và chạy hai câu nặng. Không gộp được, không sửa được. Chạy lần lượt thì quá giờ, nên ai đó đã đổi sang `Task.WhenAll` và từ đó đêm nào cũng lỗi.",
            "Sửa `AuditReport.BuildAsync(branchIds, ct)`:",
            "- Chạy song song thật, nhưng không bao giờ quá **4** context mở cùng lúc, vì database còn phục vụ việc khác.",
            "- Kết quả theo đúng thứ tự của `branchIds`.",
            "- Context nào tạo ra cũng được đóng, kể cả khi một chi nhánh bị lỗi. Lỗi đó phải tới được người gọi.",
            "- `ct` bị hủy thì dừng, ném `OperationCanceledException`.",
            "Database trong bài có độ trễ giả lập, nên hai thao tác cùng lúc trên một context sẽ luôn bị phát hiện.",
          ],
          given: cs`using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

public class Sale
{
    public int Id { get; set; }
    public int BranchId { get; set; }
    public long Amount { get; set; }
    public bool Refunded { get; set; }
}

public class ReportDb(DbContextOptions<ReportDb> options) : DbContext(options)
{
    public DbSet<Sale> Sales => Set<Sale>();
    protected override void OnConfiguring(DbContextOptionsBuilder b) => b.AddInterceptors(SlowNetwork.Instance);

    // Để bộ chấm biết context đã được đóng
    public Action? Closed;
    public override void Dispose() { base.Dispose(); Interlocked.Exchange(ref Closed, null)?.Invoke(); }
    public override async ValueTask DisposeAsync() { await base.DisposeAsync(); Interlocked.Exchange(ref Closed, null)?.Invoke(); }
}

// Mỗi câu truy vấn async mất thêm một chút, như khi database nằm ở máy khác
public sealed class SlowNetwork : DbCommandInterceptor
{
    public static readonly SlowNetwork Instance = new();
    public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r, CancellationToken ct = default)
    {
        await Task.Delay(40, ct);
        return r;
    }
}

public record BranchAudit(int BranchId, int Sales, long Net);

// Code của đội khác, không sửa
public class BranchAuditor
{
    public async Task<BranchAudit> AuditAsync(ReportDb db, int branchId, CancellationToken ct)
    {
        var count = await db.Sales.CountAsync(s => s.BranchId == branchId, ct);
        if (count == 0) throw new InvalidOperationException($"Chi nhánh {branchId} không có dữ liệu");
        var net = await db.Sales.Where(s => s.BranchId == branchId && !s.Refunded).SumAsync(s => s.Amount, ct);
        return new BranchAudit(branchId, count, net);
    }
}
`,
          starter: cs`using Microsoft.EntityFrameworkCore;

public class AuditReport(IDbContextFactory<ReportDb> factory, BranchAuditor auditor)
{
    public async Task<List<BranchAudit>> BuildAsync(IReadOnlyList<int> branchIds, CancellationToken ct = default)
    {
        await using var db = await factory.CreateDbContextAsync(ct);
        var audits = await Task.WhenAll(branchIds.Select(id => auditor.AuditAsync(db, id, ct)));
        return audits.ToList();
    }
}
`,
          tests: cs`using Microsoft.EntityFrameworkCore;

LabDb<ReportDb> Report(int branches) => LabDb<ReportDb>.Concurrent(o => new ReportDb(o)).Seed(d =>
{
    for (var b = 1; b <= branches; b++)
        d.Sales.AddRange(new Sale { BranchId = b, Amount = b * 100 }, new Sale { BranchId = b, Amount = 5 }, new Sale { BranchId = b, Amount = 7, Refunded = true });
});

Lab.Check("Số liệu đúng và theo thứ tự yêu cầu",
    "Hai thao tác trên cùng một DbContext thì EF ném 'A second operation was started…'. Mỗi chi nhánh cần context riêng. Kết quả gom vào List từ nhiều việc song song sẽ lộn thứ tự, hãy ghi vào mảng theo vị trí.",
    async () =>
    {
        using var lab = Report(12);
        int[] ids = [7, 2, 11, 1, 12, 5, 3, 9, 10, 4, 8, 6];
        var audits = await new AuditReport(new LabFactory(lab), new BranchAuditor()).BuildAsync(ids);
        Expect.Sequence(ids.Select(id => new BranchAudit(id, 3, id * 100 + 5)), audits, "kết quả kiểm toán");
    }, 20000);

Lab.Check("Không quá 4 context cùng lúc",
    "Task.WhenAll trên cả danh sách mở mỗi chi nhánh một connection. Đặt trần bằng Parallel.ForEachAsync với MaxDegreeOfParallelism, hoặc SemaphoreSlim bao cả lúc tạo context.",
    async () =>
    {
        using var lab = Report(16);
        var factory = new LabFactory(lab);
        await new AuditReport(factory, new BranchAuditor()).BuildAsync(Enumerable.Range(1, 16).ToList());
        Expect.AtMost(4, factory.Open.Peak, "số context mở cùng lúc");
    }, 20000);

Lab.Check("Chạy song song thật",
    "Chờ xong chi nhánh này mới tới chi nhánh kia thì đúng nhưng quá giờ. Trong lúc một chi nhánh chờ database, chi nhánh khác phải đang chạy.",
    async () =>
    {
        using var lab = Report(12);
        var factory = new LabFactory(lab);
        await new AuditReport(factory, new BranchAuditor()).BuildAsync(Enumerable.Range(1, 12).ToList());
        Expect.AtLeast(2, factory.Open.Peak, "số context mở cùng lúc");
    }, 20000);

Lab.Check("Một chi nhánh lỗi thì báo ra và vẫn đóng hết context",
    "Context phải nằm trong await using ngay trong từng việc, để dù thành công hay văng lỗi thì connection vẫn về pool.",
    async () =>
    {
        using var lab = Report(6);
        var factory = new LabFactory(lab);
        var ex = await Expect.ThrowsAsync<InvalidOperationException>(
            () => new AuditReport(factory, new BranchAuditor()).BuildAsync([1, 2, 99, 3, 4, 5, 6]), "báo cáo có chi nhánh 99 không có dữ liệu");
        Expect.Contains("99", ex.Message, "message của exception");
        Expect.AtLeast(1, factory.Open.Total, "số context đã tạo");
        Expect.Equal(0, factory.Open.Now, "số context chưa đóng");
    }, 20000);

Lab.Check("Hủy giữa chừng thì dừng",
    "Truyền ct cho Parallel.ForEachAsync hoặc WaitAsync, và cho cả AuditAsync. Người trực bấm dừng thì các chi nhánh còn lại không được chạy tiếp.",
    async () =>
    {
        using var lab = Report(40);
        using var cts = new CancellationTokenSource();
        var factory = new LabFactory(lab) { OnCreated = total => { if (total >= 3) cts.Cancel(); } };
        await Expect.ThrowsAsync<OperationCanceledException>(
            () => new AuditReport(factory, new BranchAuditor()).BuildAsync(Enumerable.Range(1, 40).ToList(), cts.Token), "báo cáo bị hủy");
        Expect.AtMost(10, factory.Open.Total, "số context đã tạo trên tổng 40 chi nhánh");
        Expect.Equal(0, factory.Open.Now, "số context chưa đóng");
    }, 20000);

Lab.Done();

sealed class LabFactory(LabDb<ReportDb> lab) : IDbContextFactory<ReportDb>
{
    public Gauge Open { get; } = new();
    public Action<int>? OnCreated { get; init; }

    public ReportDb CreateDbContext()
    {
        var lease = Open.Enter();
        var db = lab.New();
        db.Closed = lease.Dispose;
        OnCreated?.Invoke(Open.Total);
        return db;
    }
}
`,
          solution: cs`using Microsoft.EntityFrameworkCore;

public class AuditReport(IDbContextFactory<ReportDb> factory, BranchAuditor auditor)
{
    private const int MaxConnections = 4;

    public async Task<List<BranchAudit>> BuildAsync(IReadOnlyList<int> branchIds, CancellationToken ct = default)
    {
        // Mỗi việc ghi vào đúng ô của mình nên không cần lock, và giữ được thứ tự
        var results = new BranchAudit[branchIds.Count];
        var options = new ParallelOptions { MaxDegreeOfParallelism = MaxConnections, CancellationToken = ct };

        await Parallel.ForEachAsync(Enumerable.Range(0, branchIds.Count), options, async (i, token) =>
        {
            await using var db = await factory.CreateDbContextAsync(token);
            results[i] = await auditor.AuditAsync(db, branchIds[i], token);
        });

        return results.ToList();
    }
}
`,
          hints: [
            "Chuyển dòng `await using var db = …` vào bên trong từng việc, và thay `Task.WhenAll` bằng `Parallel.ForEachAsync` có `MaxDegreeOfParallelism = 4`.",
            "Để giữ thứ tự, duyệt theo chỉ số: `Enumerable.Range(0, branchIds.Count)`, và ghi `results[i] = …` vào một mảng tạo sẵn.",
          ],
          debrief: "`token` mà `Parallel.ForEachAsync` đưa vào bị hủy cả khi `ct` bị hủy lẫn khi một việc khác thất bại, nên truyền `token` chứ không truyền `ct` thì các việc còn lại dừng sớm hơn. Con số 4 không có gì đặc biệt: hãy chọn theo số connection mà database dành cho việc này. Và luôn thử gộp thành một câu `GROUP BY` trước; bài này không cho làm vậy vì phần kiểm toán là code của đội khác.",
        },
      ],
      recall: [
        {
          q: "Trang chủ cần: số đơn hôm nay, doanh thu hôm nay, đơn lớn nhất hôm nay. Mỗi câu khoảng 8 ms, cùng bảng Orders. Nên làm gì?",
          options: [
            { t: "Gộp thành một query tính cả ba số", ok: true, why: "Cùng bảng, cùng điều kiện lọc nên database chỉ đọc một lần. Ba con số cũng khớp nhau vì cùng một thời điểm." },
            { t: "Dùng `IDbContextFactory`, chạy ba context song song", why: "Tốn ba connection để tiết kiệm khoảng 16 ms. Ba số còn có thể lệch nhau khi có đơn mới chen vào giữa." },
            { t: "`Task.WhenAll` trên một context, có bật MARS", why: "MARS không làm `DbContext` nhận được hai thao tác cùng lúc. Vẫn ném exception." },
            { t: "Đổi `DbContext` sang Singleton để dùng chung", why: "Mọi request sẽ tranh nhau một context, lỗi còn nhiều hơn, và change tracker phình mãi." },
          ],
        },
        {
          q: "Lỗi “A second operation was started on this context instance” xuất hiện ở đoạn này. Nguyên nhân?",
          code: cs`public async Task PlaceAsync(Order order)
{
    db.Orders.Add(order);
    db.SaveChangesAsync();
    var points = await db.Points.FirstAsync(p => p.CustomerId == order.CustomerId);
}`,
          options: [
            { t: "Thiếu `await` trước `SaveChangesAsync`", ok: true, why: "Việc lưu còn đang chạy thì query `Points` đã bắt đầu trên cùng context. Không có `Task.WhenAll` nào mà vẫn là hai thao tác cùng lúc." },
            { t: "Dùng một context cho cả đọc và ghi", why: "Điều đó hoàn toàn bình thường, miễn là làm lần lượt." },
            { t: "`FirstAsync` cần `AsNoTracking`", why: "Tracking không liên quan tới việc hai thao tác chồng lên nhau." },
            { t: "Hai bảng khác nhau phải dùng hai context", why: "Một context làm việc với mọi bảng trong model của nó." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-junior-efcore",
    title: "Catalog service",
    goal: "Tự viết tầng dữ liệu cho danh mục sản phẩm: tìm kiếm không dấu, phân trang gọn, sửa không đè nhau, và giải thích được từng câu SQL nó gửi đi.",
    master: ["M1", "M2", "M5"],
    minutes: 120,
    brief: [
      "Bạn viết `CatalogService` cho một cửa hàng online: tìm kiếm, đổi tên, tăng giá hàng loạt, số liệu cho trang quản trị.",
      "Phần một chấm bằng dữ liệu trong database và số câu SQL. Phần hai cho bạn một service đang chậm và một ít bằng chứng, bạn tìm nguyên nhân.",
    ],
    parts: [
      {
        type: "csharp",
        requires: "ef",
        title: "Viết CatalogService",
        minutes: 85,
        brief: [
          "Được sửa cả entity và `CatalogDb`. Giữ nguyên tên và kiểu của những gì đang có, muốn thêm thì thêm.",
          "**`SearchAsync(SearchQuery q)`**",
          "- Lọc theo `Text` (tên có chứa, không phân biệt hoa thường và dấu: gõ `ao khoac` ra “Áo Khoác Gió”), `CategoryId`, `MinPrice`, `MaxPrice` (tính cả hai đầu). Điều kiện nào null thì bỏ qua.",
          "- Sắp theo giá tăng dần, cùng giá thì `Id` nhỏ trước. `Page` bắt đầu từ 1.",
          "- `Total` là tổng số sản phẩm khớp, không phải số dòng trên trang. `Rating` là điểm trung bình, null khi chưa có đánh giá.",
          "- Tối đa 2 câu SQL. Không kéo cột `Description`.",
          "**`RenameAsync(id, name, version)`**: trả `Saved`, `NotFound`, hoặc `Conflict` khi có người sửa sau phiên bản người dùng đã xem. Lưu xong thì `Version` tăng 1 và tìm theo tên mới phải ra.",
          "**`RaisePricesAsync(categoryId, percent)`**: tăng giá cả danh mục bằng một câu SQL, trả về số sản phẩm. Form mở trước đó phải bị `Conflict`.",
          "**`StatsAsync()`**: số sản phẩm, số đánh giá, giá cao nhất (0 khi chưa có sản phẩm). Service chỉ có một `DbContext`.",
        ],
        given: cs`using System.Data.Common;
using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore.Diagnostics;

public static class SearchText
{
    // "Áo Khoác Gió" thành "ao khoac gio"
    public static string Of(string text)
    {
        var s = new StringBuilder();
        foreach (var c in text.Trim().Replace('đ', 'd').Replace('Đ', 'D').Normalize(NormalizationForm.FormD))
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark) s.Append(char.ToLowerInvariant(c));
        return s.ToString();
    }
}

public record SearchQuery(string? Text = null, int? CategoryId = null, long? MinPrice = null, long? MaxPrice = null, int Page = 1, int Size = 20);
public record ProductRow(int Id, string Name, long Price, string Category, double? Rating, int Version);
public record SearchResult(int Total, IReadOnlyList<ProductRow> Items);
public record Stats(int Products, int Reviews, long MaxPrice);
public enum SaveResult { Saved, NotFound, Conflict }

// Mỗi câu truy vấn async mất thêm một chút, như khi database nằm ở máy khác
public sealed class SlowNetwork : DbCommandInterceptor
{
    public static readonly SlowNetwork Instance = new();
    public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand c, CommandEventData d, InterceptionResult<DbDataReader> r, CancellationToken ct = default)
    {
        await Task.Delay(20, ct);
        return r;
    }
}
`,
        starter: cs`using Microsoft.EntityFrameworkCore;

public class Category { public int Id { get; set; } public string Name { get; set; } = ""; }

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public long Price { get; set; }
    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;
    public List<Review> Reviews { get; set; } = [];
    public int Version { get; set; } = 1;
}

public class Review { public int Id { get; set; } public int ProductId { get; set; } public int Stars { get; set; } }

public class CatalogDb(DbContextOptions<CatalogDb> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Review> Reviews => Set<Review>();
    protected override void OnConfiguring(DbContextOptionsBuilder b) => b.AddInterceptors(SlowNetwork.Instance);
}

public class CatalogService(CatalogDb db)
{
    public Task<SearchResult> SearchAsync(SearchQuery q) => throw new NotImplementedException();

    public Task<SaveResult> RenameAsync(int id, string name, int version) => throw new NotImplementedException();

    public Task<int> RaisePricesAsync(int categoryId, int percent) => throw new NotImplementedException();

    public Task<Stats> StatsAsync() => throw new NotImplementedException();
}
`,
        tests: cs`using Microsoft.EntityFrameworkCore;

LabDb<CatalogDb> Shop() => LabDb<CatalogDb>.Memory(o => new CatalogDb(o)).Seed(d =>
{
    var clothes = new Category { Name = "Quần áo" };
    var tea = new Category { Name = "Đồ uống" };
    d.Products.AddRange(
        new Product { Name = "Áo Khoác Gió", Price = 500_000, Category = clothes, Description = "dài", Reviews = [new() { Stars = 5 }, new() { Stars = 4 }] },
        new Product { Name = "Áo khoác da", Price = 900_000, Category = clothes, Description = "dài" },
        new Product { Name = "Quần đùi", Price = 150_000, Category = clothes, Description = "dài", Reviews = [new() { Stars = 2 }] },
        new Product { Name = "Trà Đào", Price = 45_000, Category = tea, Description = "dài" },
        new Product { Name = "Áo thun", Price = 150_000, Category = clothes, Description = "dài" });
});
async Task<T> With<T>(LabDb<CatalogDb> lab, Func<CatalogService, Task<T>> run) { await using var db = lab.New(); return await run(new CatalogService(db)); }
Product Row(LabDb<CatalogDb> lab, int id) => lab.Read(d => d.Products.AsNoTracking().Single(p => p.Id == id));

Lab.Check("Tìm không dấu, không phân biệt hoa thường",
    "SearchText.Of là hàm C# nên không dùng được trên cột. Lưu tên đã chuẩn hóa vào một cột riêng, và chuẩn hóa từ khóa bằng cùng hàm đó.",
    async () =>
    {
        using var lab = Shop();
        foreach (var text in new[] { "ao khoac", "ÁO KHOÁC", " Khoác " })
            Expect.Sequence([1, 2], (await With(lab, s => s.SearchAsync(new(text)))).Items.Select(i => i.Id), $"Id khi tìm '{text}'");
        Expect.Sequence([4], (await With(lab, s => s.SearchAsync(new("dao")))).Items.Select(i => i.Id), "Id khi tìm 'dao'");
    });

Lab.Check("Kết hợp nhiều điều kiện và sắp xếp đúng",
    "Bắt đầu từ IQueryable rồi thêm Where cho từng điều kiện khác null. Hai sản phẩm cùng giá 150.000 cần khóa phụ là Id.",
    async () =>
    {
        using var lab = Shop();
        Expect.Sequence([4, 3, 5, 1, 2], (await With(lab, s => s.SearchAsync(new()))).Items.Select(i => i.Id), "không lọc gì");
        Expect.Sequence([3, 5, 1], (await With(lab, s => s.SearchAsync(new(CategoryId: 1, MinPrice: 150_000, MaxPrice: 500_000)))).Items.Select(i => i.Id), "lọc danh mục và giá");
        Expect.Sequence([4, 5, 1], (await With(lab, s => s.SearchAsync(new("ao", MaxPrice: 500_000)))).Items.Select(i => i.Id), "lọc chữ và giá");
    });

Lab.Check("Mỗi dòng đủ thông tin",
    "Average trên danh sách rỗng ném lỗi hoặc ra 0. Ép sang double? để SQL trả NULL khi chưa có đánh giá nào.",
    async () =>
    {
        using var lab = Shop();
        var r = await With(lab, s => s.SearchAsync(new("khoac")));
        Expect.Sequence([new ProductRow(1, "Áo Khoác Gió", 500_000, "Quần áo", 4.5, 1), new ProductRow(2, "Áo khoác da", 900_000, "Quần áo", null, 1)], r.Items, "kết quả");
    });

Lab.Check("Phân trang có tổng số, tối đa 2 câu SQL, không kéo Description",
    "Một câu đếm, một câu lấy trang, cả hai từ cùng một query đã lọc. Select ra ProductRow trước ToListAsync để chỉ lấy cột cần.",
    async () =>
    {
        using var lab = Shop();
        var r = await With(lab, s => s.SearchAsync(new(Page: 2, Size: 2)));
        Expect.Equal(5, r.Total, "Total");
        Expect.Sequence([5, 1], r.Items.Select(i => i.Id), "Id trên trang 2");
        Expect.AtMost(2, lab.Sql.Count, "số câu SQL");
        Expect.False(lab.Sql.Commands.Any(c => c.Contains("\"Description\"")), "Câu SQL có cột Description");
        Expect.True(lab.Sql.Commands.Any(c => c.Contains("LIMIT")), "Không câu nào có LIMIT, phân trang đang chạy trong RAM");
    });

Lab.Check("Đổi tên xong tìm theo tên mới",
    "Cột chuẩn hóa phải đổi cùng lúc với Name. Tính trong setter thì không quên được.",
    async () =>
    {
        using var lab = Shop();
        Expect.Equal(SaveResult.Saved, await With(lab, s => s.RenameAsync(4, "Trà Sữa Đường Đen", 1)), "kết quả");
        Expect.Equal(2, Row(lab, 4).Version, "Version");
        Expect.Sequence([4], (await With(lab, s => s.SearchAsync(new("duong den")))).Items.Select(i => i.Id), "tìm tên mới");
        Expect.Equal(0, (await With(lab, s => s.SearchAsync(new("tra dao")))).Total, "số kết quả của tên cũ");
        Expect.Equal(SaveResult.NotFound, await With(lab, s => s.RenameAsync(99, "x", 1)), "sản phẩm không tồn tại");
    });

Lab.Check("Phiên bản cũ thì Conflict, kể cả khi bị chen vào phút cuối",
    "Version phải là concurrency token, và OriginalValue của nó là phiên bản người dùng đã xem chứ không phải phiên bản vừa đọc lại.",
    async () =>
    {
        using var lab = Shop();
        await With(lab, s => s.RenameAsync(1, "Tên của An", 1));
        Expect.Equal(SaveResult.Conflict, await With(lab, s => s.RenameAsync(1, "Tên của Bình", 1)), "lưu bằng phiên bản cũ");
        Expect.Equal("Tên của An", Row(lab, 1).Name, "tên trong database");

        lab.Sql.Clear();
        await using var db = lab.New();
        var chen = false;
        db.SavingChanges += (_, _) =>
        {
            if (chen) return;
            chen = true;
            using var other = lab.New();
            other.Products.Where(p => p.Id == 1).ExecuteUpdate(s => s.SetProperty(p => p.Version, p => p.Version + 1));
        };
        var result = await new CatalogService(db).RenameAsync(1, "Tên của Chi", 2);
        if (chen) Expect.Equal(SaveResult.Conflict, result, "bị chen vào giữa lúc đọc và lúc ghi");
        else
        {
            var update = lab.Sql.Commands.First(c => c.Contains("UPDATE"));
            Expect.True(update.LastIndexOf("Version", StringComparison.Ordinal) > update.IndexOf("WHERE", StringComparison.Ordinal), "Câu UPDATE không kiểm Version trong WHERE: " + update);
        }
    });

Lab.Check("Tăng giá cả danh mục bằng một câu SQL",
    "ExecuteUpdateAsync tính giá mới ngay trong database. Nó không tự tăng Version, nên phải đặt thêm để form đang mở bị từ chối.",
    async () =>
    {
        using var lab = Shop();
        Expect.Equal(4, await With(lab, s => s.RaisePricesAsync(1, 10)), "số sản phẩm đã tăng giá");
        Expect.Equal(1, lab.Sql.Count, "số câu SQL");
        Expect.Equal(550_000L, Row(lab, 1).Price, "giá mới của sản phẩm 1");
        Expect.Equal(45_000L, Row(lab, 4).Price, "giá sản phẩm ở danh mục khác");
        Expect.Equal(SaveResult.Conflict, await With(lab, s => s.RenameAsync(1, "Tên mới", 1)), "form mở trước khi tăng giá");
    });

Lab.Check("Số liệu trang quản trị",
    "Chỉ có một DbContext nên không chạy hai câu cùng lúc được, await lần lượt là đủ. Max trên bảng rỗng thì ép sang long? rồi ?? 0.",
    async () =>
    {
        using var lab = Shop();
        Expect.Equal(new Stats(5, 3, 900_000), await With(lab, s => s.StatsAsync()), "số liệu");
        using var empty = LabDb<CatalogDb>.Memory(o => new CatalogDb(o));
        Expect.Equal(new Stats(0, 0, 0), await With(empty, s => s.StatsAsync()), "số liệu khi chưa có sản phẩm");
    });

Lab.Done();
`,
        solution: cs`using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

public class Category { public int Id { get; set; } public string Name { get; set; } = ""; }

public class Product
{
    private string _name = "";
    public int Id { get; set; }

    public string Name
    {
        get => _name;
        set { _name = value; SearchName = SearchText.Of(value); }
    }
    public string SearchName { get; private set; } = "";

    public string Description { get; set; } = "";
    public long Price { get; set; }
    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;
    public List<Review> Reviews { get; set; } = [];
    [ConcurrencyCheck] public int Version { get; set; } = 1;
}

public class Review { public int Id { get; set; } public int ProductId { get; set; } public int Stars { get; set; } }

public class CatalogDb(DbContextOptions<CatalogDb> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Review> Reviews => Set<Review>();
    protected override void OnConfiguring(DbContextOptionsBuilder b) => b.AddInterceptors(SlowNetwork.Instance);

    // Phục vụ câu lọc theo danh mục rồi sắp theo giá
    protected override void OnModelCreating(ModelBuilder b) =>
        b.Entity<Product>().HasIndex(p => new { p.CategoryId, p.Price });
}

public class CatalogService(CatalogDb db)
{
    public async Task<SearchResult> SearchAsync(SearchQuery q)
    {
        var products = db.Products.AsQueryable();
        if (!string.IsNullOrWhiteSpace(q.Text))
        {
            var text = SearchText.Of(q.Text);
            products = products.Where(p => p.SearchName.Contains(text));
        }
        if (q.CategoryId is { } category) products = products.Where(p => p.CategoryId == category);
        if (q.MinPrice is { } min) products = products.Where(p => p.Price >= min);
        if (q.MaxPrice is { } max) products = products.Where(p => p.Price <= max);

        var total = await products.CountAsync();
        var items = await products
            .OrderBy(p => p.Price).ThenBy(p => p.Id)
            .Skip((q.Page - 1) * q.Size)
            .Take(q.Size)
            .Select(p => new ProductRow(p.Id, p.Name, p.Price, p.Category.Name, p.Reviews.Average(r => (double?)r.Stars), p.Version))
            .ToListAsync();
        return new SearchResult(total, items);
    }

    public async Task<SaveResult> RenameAsync(int id, string name, int version)
    {
        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id);
        if (product is null) return SaveResult.NotFound;

        product.Name = name;
        product.Version = version + 1;
        db.Entry(product).Property(p => p.Version).OriginalValue = version;
        try
        {
            await db.SaveChangesAsync();
            return SaveResult.Saved;
        }
        catch (DbUpdateConcurrencyException)
        {
            return SaveResult.Conflict;
        }
    }

    public Task<int> RaisePricesAsync(int categoryId, int percent) => db.Products
        .Where(p => p.CategoryId == categoryId)
        .ExecuteUpdateAsync(s => s
            .SetProperty(p => p.Price, p => p.Price * (100 + percent) / 100)
            .SetProperty(p => p.Version, p => p.Version + 1));

    public async Task<Stats> StatsAsync()
    {
        var products = await db.Products.CountAsync();
        var reviews = await db.Reviews.CountAsync();
        var maxPrice = await db.Products.MaxAsync(p => (long?)p.Price) ?? 0;
        return new Stats(products, reviews, maxPrice);
    }
}
`,
        hints: ["Làm từng method một, chạy test sau mỗi method. Trượt ở tiêu chí về SQL thì đọc câu lệnh in trong thông báo trước khi sửa."],
        debrief: "So với lời giải ở ba điểm. Tên chuẩn hóa có được tính ở một chỗ duy nhất không. Hai câu trong `SearchAsync` có dùng chung một query đã lọc không, vì viết hai lần thì sẽ có ngày chúng lệch nhau. Và `Contains` trên cột chuẩn hóa vẫn đọc hết các dòng còn lại sau khi lọc danh mục, vì chữ nằm ở giữa tên. Với vài nghìn sản phẩm thì ổn; với vài triệu thì cần full-text search hoặc một search engine riêng.",
      },
      {
        type: "steps",
        title: "Trang chi tiết danh mục chậm",
        minutes: 35,
        brief: [
          "Trang danh mục của một dự án khác mất 2,4 giây. Mỗi trang hiện 20 sản phẩm: ảnh, đánh giá và tên nhà bán.",
          "Bạn được mở tối đa **3** bằng chứng trước khi kết luận. Chọn thứ giúp loại trừ được nhiều khả năng nhất.",
        ],
        code: {
          lang: "csharp",
          text: cs`public async Task<List<ProductCard>> PageAsync(int categoryId, int page)
{
    var products = await db.Products
        .Include(p => p.Images)
        .Include(p => p.Reviews)
        .Where(p => p.CategoryId == categoryId)
        .OrderBy(p => p.Price).ThenBy(p => p.Id)
        .Skip((page - 1) * 20).Take(20)
        .ToListAsync();

    var cards = new List<ProductCard>();
    foreach (var p in products)
    {
        var seller = await sellers.GetAsync(p.SellerId);
        cards.Add(new ProductCard(
            p.Name, p.Price, seller.Name,
            p.Images.OrderBy(i => i.Position).First().Url,
            p.Reviews.Count));
    }
    return cards;
}

// SellerRepository
public Task<Seller> GetAsync(int id) => db.Sellers.AsNoTracking().FirstAsync(s => s.Id == id);`,
        },
        evidence: [
          { id: "sql", title: "Log SQL của một request", key: true, body: "#1      SELECT … FROM Products LEFT JOIN Images … LEFT JOIN Reviews …   Rows: 3000   410 ms\n#2–#21  SELECT TOP(1) … FROM Sellers WHERE Id = @id                     Rows: 1      mỗi câu 1–2 ms ở database\n\nTổng: 21 câu" },
          { id: "trace", title: "Trace: thời gian của một request", key: true, body: "Tổng 2.400 ms\n├─ Câu #1                          410 ms\n├─ Câu #2 tới #21 (lần lượt)     1.720 ms   (mỗi câu khoảng 86 ms, tính từ lúc gửi tới lúc nhận)\n└─ C# ghép entity, tạo JSON        270 ms" },
          { id: "network", title: "Độ trễ mạng giữa app và database", body: "ping trung bình 84 ms\nApp vừa được chuyển sang region khác tháng trước, database vẫn ở region cũ" },
          { id: "dbcpu", title: "CPU của database", body: "Trung bình 18%, cao nhất 31% trong 24 giờ qua" },
          { id: "index", title: "Index đang có", body: "IX_Products_CategoryId_Price (CategoryId, Price)\nIX_Images_ProductId, IX_Reviews_ProductId\nPK_Sellers (Id)\n\nCâu #1 và các câu Sellers đều Index Seek" },
          { id: "pool", title: "Connection pool", body: "Đang dùng 9 trên 100, không có request nào phải chờ connection" },
        ],
        budget: 3,
        steps: [
          {
            kind: "one",
            q: "Khoản nào chiếm nhiều thời gian nhất, và vì sao?",
            options: [
              { t: "20 câu lấy nhà bán, vì mỗi câu phải đi về một lượt qua mạng", ok: true, why: "1.720 trên 2.400 ms. Database trả lời mỗi câu trong 1–2 ms, phần còn lại là quãng đường. Vòng lặp chờ từng câu nên 20 quãng đường cộng dồn." },
              { t: "Câu #1, vì phép JOIN ba bảng không dùng được index", why: "Câu #1 mất 410 ms và có Index Seek. Nó đáng sửa vì trả quá nhiều dòng, nhưng không phải khoản lớn nhất." },
              { t: "20 câu lấy nhà bán, vì bảng Sellers thiếu index", why: "Đúng khoản, sai lý do. Các câu này tìm theo khóa chính và chỉ mất 1–2 ms ở database." },
              { t: "Bước tạo JSON trong C#, vì phải ghép 3.000 dòng thành entity", why: "Khoản này 270 ms. Nó sẽ tự giảm khi câu #1 trả về ít dòng hơn." },
            ],
          },
          {
            kind: "number",
            q: "Trang có 20 sản phẩm, mỗi sản phẩm 5 ảnh và 30 đánh giá. Nếu thêm `AsSplitQuery()`, tổng số dòng database trả về cho sản phẩm, ảnh và đánh giá là bao nhiêu?",
            unit: "dòng",
            answer: 720,
            tolerance: 0,
            why: "20 dòng sản phẩm + 20 × 5 = 100 dòng ảnh + 20 × 30 = 600 dòng đánh giá = 720. Trong một câu JOIN thì ảnh và đánh giá nhân chéo: 20 × 5 × 30 = 3.000 dòng.",
            traps: [
              { value: 3000, why: "Đó là số dòng khi gộp một câu JOIN, đúng như log SQL. Tách câu thì ảnh và đánh giá không còn nhân với nhau." },
              { value: 700, why: "Bạn mới tính ảnh và đánh giá. Câu đầu tiên còn trả về 20 dòng sản phẩm." },
              { value: 1000, why: "Có thể bạn tính 20 cho mỗi loại rồi nhân. Hãy cộng riêng từng câu: 20, 100 và 600." },
            ],
          },
          {
            kind: "one",
            q: "Bạn được sửa một thứ trong code. Cách nào giảm nhiều nhất cho trang này?",
            options: [
              { t: "Viết lại thành một `Select` ra `ProductCard`, lấy tên nhà bán, ảnh đầu, số đánh giá", ok: true, why: "Còn 1 câu SQL và 20 dòng. Mất cả 20 lượt đi về lẫn việc nhân dòng. Trang chỉ cần một ảnh và một con số, không cần 5 ảnh và 30 đánh giá." },
              { t: "Thêm `AsSplitQuery()` và `AsNoTracking()` vào câu đầu tiên", why: "Số dòng giảm từ 3.000 còn 720, nhưng thêm hai lượt đi về và vẫn còn nguyên 20 câu lấy nhà bán." },
              { t: "Chạy 20 lệnh `GetAsync` bằng `Task.WhenAll` cho song song", why: "`SellerRepository` dùng chung một `DbContext`, nên EF ném “A second operation was started”." },
              { t: "Tạo thêm index `(CategoryId, Price)` kèm `INCLUDE (Name)`", why: "Câu #1 đã seek được. Index không rút ngắn quãng đường mạng của 20 câu còn lại." },
            ],
          },
          {
            kind: "many",
            q: "Sau khi sửa, cần làm gì để lỗi này không quay lại?",
            options: [
              { t: "Viết test đếm số câu SQL của `PageAsync`, với 5 và với 20 sản phẩm", ok: true, why: "Số câu phải như nhau ở cả hai lần. Test này bắt được N+1 trên máy dev, nơi không có độ trễ mạng." },
              { t: "Theo dõi số câu SQL mỗi request trên trace, cảnh báo khi vượt ngưỡng", ok: true, why: "Bắt được cả những trang không có test, và những vòng lặp nằm sâu trong service khác." },
              { t: "Đưa app và database về cùng một region", ok: true, why: "Mọi trang đều đang chịu 84 ms cho mỗi câu. N+1 làm nó lộ ra ở đây, nhưng những chỗ khác cũng đang trả giá." },
              { t: "Tăng `Max Pool Size` lên 500 để đề phòng tải cao", why: "Pool đang dùng 9 trên 100. Tăng lên không giải quyết gì, và có thể dồn thêm tải vào database." },
              { t: "Cấm dùng `Include` trong cả dự án", why: "`Include` đúng khi cần entity đầy đủ để sửa. Vấn đề là dùng nó cho trang chỉ đọc và chạm database trong vòng lặp." },
            ],
          },
        ],
        hints: ["Lấy tổng 2.400 ms chia cho từng phần trước khi nghĩ tới cách sửa."],
        debrief: "Log SQL và trace là hai bằng chứng quyết định: một cái cho biết bao nhiêu câu và bao nhiêu dòng, một cái cho biết thời gian đi đâu. Số liệu về CPU, pool và index ở đây đều bình thường. Chúng chỉ giúp loại trừ, và trace đã loại trừ phần lớn giúp bạn rồi.",
      },
    ],
  },
};
