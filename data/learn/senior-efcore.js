// EF Core & Database, chặng Senior. Deadlock graph, execution plan và số đo trong các bài "steps" là dữ liệu dựng.
const cs = String.raw;
const sql = String.raw;

export default {
  level: "senior",
  topic: "efcore",
  goal: "Giữ cho dữ liệu lớn vẫn nhanh và đúng: phân trang bằng keyset có index đi kèm, đọc deadlock graph rồi chọn đúng cách chữa, chọn cách EF Core gửi danh sách tham số, và định tuyến đọc qua replica mà người dùng vẫn thấy thứ mình vừa sửa.",
  before: [
    "Viết được query EF Core có projection, `AsNoTracking`, và biết N+1 là gì (module Junior EF Core).",
    "Biết transaction, isolation level và index gộp nhiều cột (module Middle EF Core & Database).",
    "Đọc được execution plan ở mức phân biệt seek và scan (module Fresher SQL và Middle).",
  ],
  primer: {
    title: "Nền cần có: index là một danh sách đã sắp",
    sections: [
      {
        h: "Seek, scan và lookup",
        p: [
          "Index gộp `(CustomerId, CreatedAt, Id)` là một danh sách sắp theo khách, trong mỗi khách sắp theo thời gian, cùng thời gian thì theo Id. **Seek** là nhảy thẳng tới một vị trí trong danh sách rồi đọc tiếp các dòng liền kề. **Scan** là đọc từ đầu danh sách.",
          "Cột bạn cần mà index không có thì database phải quay lại bảng cho từng dòng, gọi là **key lookup**. Index chứa đủ mọi cột của query gọi là covering index. Trong SQL Server, các cột chỉ để đọc kèm đặt ở phần `INCLUDE`.",
        ],
      },
      {
        h: "Khóa đi theo đường đọc",
        p: [
          "Câu lệnh đi qua index nào thì đặt khóa trên các dòng của index đó. Một câu `UPDATE` thiếu index phải quét, và khóa cả những dòng nó chỉ đi ngang qua. Vì thế index quyết định cả tốc độ lẫn việc ai chặn ai.",
        ],
      },
      {
        h: "Plan được nhớ theo chữ của câu lệnh",
        p: [
          "SQL Server lưu execution plan theo văn bản câu SQL. Khác một ký tự là một câu khác, phải biên dịch lại. Tham số hóa giúp nhiều giá trị dùng chung một plan; mặt trái là plan đó được chọn theo giá trị đầu tiên nó thấy, gọi là **parameter sniffing**.",
        ],
      },
    ],
    more: { t: "Use The Index, Luke: index giải thích cho lập trình viên", u: "https://use-the-index-luke.com/" },
  },

  lessons: {
    "s-pagination": {
      can: "Viết được phân trang keyset không sót, không trùng khi nhiều dòng cùng thời điểm, tạo index khớp với nó và chứng minh bằng plan.",
      master: ["M1", "M3"],
      minutes: 60,
      sections: [
        {
          h: "OFFSET phải đi bộ tới nơi",
          p: [
            "`Skip(1_000_000).Take(20)` dịch ra `OFFSET 1000000 ROWS FETCH NEXT 20`. Database không biết dòng thứ 1.000.001 nằm ở đâu, nên đọc và bỏ một triệu dòng trước đó. Có index đúng thứ tự thì cũng chỉ là đi bộ trên index. Trang càng sâu càng chậm.",
            "Nó còn sai. Trong lúc khách xem trang 2, một giao dịch mới chen vào đầu danh sách: dòng cuối trang 2 bị đẩy sang trang 3 và hiện lại lần nữa. Dòng bị xóa thì ngược lại, có dòng không bao giờ hiện.",
          ],
        },
        {
          h: "Keyset: nhớ dòng cuối, hỏi tiếp từ đó",
          p: ["Trang sau được định nghĩa bằng dữ liệu của dòng cuối trang trước, không bằng số thứ tự. Với danh sách mới nhất đứng đầu:"],
          lang: "sql",
          code: sql`SELECT TOP (20) Id, CreatedAt, Amount
FROM   Transactions
WHERE  AccountId = @account
  AND  (CreatedAt < @lastCreatedAt
        OR (CreatedAt = @lastCreatedAt AND Id < @lastId))
ORDER  BY CreatedAt DESC, Id DESC;`,
          after: [
            "`Id` là cột phá hòa. Bỏ nó đi thì các dòng trùng thời điểm ở ranh giới trang bị mất (`<`) hoặc lặp lại (`<=`). Dữ liệu nhập hàng loạt có hàng nghìn dòng cùng một giây là chuyện thường.",
            "PostgreSQL, MySQL và SQLite cho viết gọn `(CreatedAt, Id) < (@c, @id)`. SQL Server không có cú pháp này, và LINQ của EF Core cũng chưa diễn đạt được nó.",
          ],
        },
        {
          h: "Index phải khớp cả ba phần",
          list: [
            "Cột lọc bằng dấu `=` đứng trước: `AccountId`.",
            "Rồi tới các cột sắp xếp, đúng thứ tự trong `ORDER BY`: `CreatedAt`, `Id`.",
            "Cuối cùng là cột chỉ để hiển thị, đặt trong `INCLUDE` để khỏi quay lại bảng.",
          ],
          p: ["Index chỉ có `CreatedAt` khiến database đi qua giao dịch của mọi tài khoản để nhặt ra tài khoản cần tìm. Nhìn plan để biết: phải là seek trên cả `AccountId` lẫn `CreatedAt`, và không có bước Sort."],
          after: ["Điều kiện có `OR` đôi khi làm optimizer chỉ seek theo `AccountId` rồi lọc phần còn lại. Viết thêm một vế thừa về logic nhưng dễ seek: `CreatedAt <= @c AND (CreatedAt < @c OR Id < @id)`. Xem plan trên database thật rồi chọn cách viết."],
        },
        {
          h: "Con trỏ đưa cho client",
          p: [
            "Client nhận một chuỗi mờ, ví dụ base64 của `ticks:id`, và gửi lại nguyên vẹn. Nhờ vậy bạn đổi được cách sắp xếp bên trong mà không phá hợp đồng API. Giữ đủ độ chính xác của thời gian: cắt xuống mili giây là lại sót dòng.",
            "Con trỏ là dữ liệu từ client nên phải kiểm. Nó chỉ nói bắt đầu từ đâu; quyền xem tài khoản nào vẫn lấy từ danh tính đã xác thực.",
          ],
        },
      ],
      fix: {
        title: "Keyset trong EF Core",
        code: cs`// Index khai trong model
modelBuilder.Entity<Transaction>()
    .HasIndex(t => new { t.AccountId, t.CreatedAt, t.Id })
    .IncludeProperties(t => new { t.Amount });       // SQL Server, PostgreSQL

// Đọc dư một dòng để biết còn trang sau hay không, khỏi cần COUNT(*)
var rows = await db.Transactions
    .Where(t => t.AccountId == accountId)
    .Where(t => t.CreatedAt < c.At || (t.CreatedAt == c.At && t.Id < c.Id))
    .OrderByDescending(t => t.CreatedAt).ThenByDescending(t => t.Id)
    .Select(t => new Row(t.Id, t.CreatedAt, t.Amount))
    .Take(size + 1)
    .ToListAsync();`,
        why: [
          "Một index cho cả hai chiều sắp xếp: database đọc ngược danh sách được, miễn mọi cột cùng chiều.",
          "`Take(size + 1)` thay cho `COUNT(*)`. Đếm chính xác trên bảng 200 triệu dòng là quét cả một index.",
        ],
      },
      mistakes: [
        { wrong: "Keyset chỉ theo `CreatedAt`, vì hai giao dịch trùng thời điểm là hiếm.", right: "Nhập bù, chạy job và cột chỉ chính xác tới giây làm nó thành thường xuyên. Luôn thêm khóa chính làm cột phá hòa." },
        { wrong: "Keyset chỉ theo `Id` vì Id tăng dần.", right: "Chỉ đúng khi màn hình sắp theo Id. Giao dịch nhập bù có Id lớn mà thời gian cũ sẽ nằm sai chỗ." },
        { wrong: "Thêm index trên cột sắp xếp nhưng quên cột lọc.", right: "Cột lọc bằng `=` phải đứng đầu index, nếu không database đọc dữ liệu của mọi tài khoản." },
      ],
      followUp: "Bắt đầu bằng câu hỏi: người dùng nhảy tới trang 37 để làm gì? Gần như luôn là để tìm một thứ: giao dịch tháng trước, một mã đơn. Đưa cho họ bộ lọc theo ngày, ô tìm mã và nút “cũ hơn”, “mới hơn” thì nhanh hơn việc đoán số trang. Mang theo số liệu: tỷ lệ request quá trang 5 trong log thường rất nhỏ, trong khi trang 50.000 mất 12 giây và làm chậm cả database. Nhảy theo ngày làm được với keyset, vì ngày là một mốc trong index. Tổng số dòng thì đưa con số ước lượng, hoặc “hơn 1.000”. Nếu có màn hình nội bộ thật sự cần số trang, giữ OFFSET cho nó nhưng chặn độ sâu.",
      sources: [
        { t: "Pagination trong tài liệu EF Core", u: "https://learn.microsoft.com/ef/core/querying/pagination" },
      ],
      practice: [
        {
          type: "sql",
          title: "Trang kế của lịch sử ví",
          minutes: 35,
          brief: [
            "Ví điện tử hiện lịch sử giao dịch, mới nhất trước, cùng thời điểm thì `id` lớn trước. Mỗi trang 3 dòng.",
            "Khách của ví số 7 vừa xem xong một trang. Dòng cuối của trang đó là `id = 105`, `created_at = '2026-12-20 10:00:00'`.",
            "Viết hai câu, theo thứ tự:",
            "- Một câu `CREATE INDEX` để database nhảy thẳng tới đúng chỗ, không phải sắp xếp, và không phải quay lại bảng để lấy cột.",
            "- Một câu `SELECT` lấy trang kế với các cột `id, created_at, amount, status`.",
            "Giao dịch `VOID` không được hiện. `status` là NULL nghĩa là đang xử lý, vẫn phải hiện. Không dùng OFFSET.",
          ],
          schema: sql`CREATE TABLE transactions (
  id         INTEGER PRIMARY KEY,
  wallet_id  INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  amount     INTEGER NOT NULL,
  status     TEXT,
  note       TEXT
);`,
          datasets: [
            {
              name: "Nhiều giao dịch trùng thời điểm ở ranh giới trang",
              why: "Dòng 104 và 103 cùng thời điểm với dòng cuối trang trước. So `created_at <` thì mất chúng, so `<=` thì lặp lại dòng 105 và 106. Cần thêm id để phá hòa.",
              sql: sql`INSERT INTO transactions VALUES
 (108,7,'2026-12-21 09:00:00',-50,'DONE',NULL),
 (106,7,'2026-12-20 10:00:00',-10,'DONE',NULL),
 (105,7,'2026-12-20 10:00:00',-20,'DONE',NULL),
 (104,7,'2026-12-20 10:00:00',-30,'DONE',NULL),
 (103,7,'2026-12-20 10:00:00',-40,'DONE',NULL),
 (102,7,'2026-12-19 08:00:00',500,'DONE',NULL),
 (101,7,'2026-12-18 08:00:00',-5,'DONE',NULL);`,
            },
            {
              name: "Giao dịch nhập bù có id lớn mà thời gian cũ",
              why: "Dòng 300 được nhập bù sau, id lớn nhưng xảy ra ngày 19. Lọc chỉ bằng `id < 105` sẽ bỏ mất nó. Thứ tự của màn hình là thời gian trước, id sau.",
              sql: sql`INSERT INTO transactions VALUES
 (105,7,'2026-12-20 10:00:00',-20,'DONE',NULL),
 (300,7,'2026-12-19 07:00:00',900,'DONE','nhập bù'),
 (90,7,'2026-12-19 06:00:00',-1,'DONE',NULL),
 (60,7,'2026-12-22 06:00:00',-2,'DONE','đồng hồ lệch'),
 (89,7,'2026-12-17 06:00:00',-3,'DONE',NULL),
 (88,7,'2026-12-16 06:00:00',-4,'DONE',NULL);`,
            },
            {
              name: "Có giao dịch VOID và giao dịch đang xử lý",
              why: "`status <> 'VOID'` cho kết quả NULL khi status là NULL, và dòng đó bị loại. Phải nói rõ rằng NULL được giữ lại.",
              sql: sql`INSERT INTO transactions VALUES
 (105,7,'2026-12-20 10:00:00',-20,'DONE',NULL),
 (104,7,'2026-12-20 10:00:00',-30,'VOID',NULL),
 (103,7,'2026-12-20 09:00:00',-40,NULL,NULL),
 (102,7,'2026-12-19 08:00:00',500,'VOID',NULL),
 (101,7,'2026-12-18 08:00:00',-5,'DONE',NULL),
 (100,7,'2026-12-18 08:00:00',-6,NULL,NULL),
 (99,7,'2026-12-17 08:00:00',-7,'DONE',NULL);`,
            },
            {
              name: "Ví khác xen kẽ và trang cuối chỉ còn một dòng",
              why: "Điều kiện ví phải áp dụng cho cả hai vế của OR. Thiếu ngoặc quanh OR là lộ giao dịch của ví khác.",
              sql: sql`INSERT INTO transactions VALUES
 (105,7,'2026-12-20 10:00:00',-20,'DONE',NULL),
 (104,8,'2026-12-20 10:00:00',-999,'DONE','của người khác'),
 (103,8,'2026-12-19 10:00:00',-999,'DONE','của người khác'),
 (102,7,'2026-12-15 10:00:00',-8,'DONE',NULL);`,
            },
          ],
          starter: sql`CREATE INDEX ix_transactions_created ON transactions (created_at);

SELECT id, created_at, amount, status
FROM transactions
WHERE wallet_id = 7 AND status <> 'VOID'
ORDER BY created_at DESC
LIMIT 3 OFFSET 3;
`,
          solution: sql`-- Cột lọc bằng dấu = đứng đầu, rồi tới các cột sắp xếp, cuối cùng là cột chỉ để đọc
CREATE INDEX ix_transactions_wallet_time
    ON transactions (wallet_id, created_at DESC, id DESC, amount, status);

SELECT id, created_at, amount, status
FROM transactions
WHERE wallet_id = 7
  AND created_at <= '2026-12-20 10:00:00'
  AND (created_at < '2026-12-20 10:00:00' OR id < 105)
  AND (status IS NULL OR status <> 'VOID')
ORDER BY created_at DESC, id DESC
LIMIT 3;
`,
          ordered: true,
          plans: [
            { name: "Nhảy thẳng tới ví và mốc thời gian", why: "Plan phải seek trên cả `wallet_id` lẫn thời gian. Nếu chỉ thấy `created_at`, index đang thiếu cột lọc ở vị trí đầu.", must: ["wallet_id=? AND"], mustNot: ["SCAN transactions"] },
            { name: "Không phải sắp xếp lại", why: "`TEMP B-TREE` nghĩa là database gom hết dòng rồi mới sắp. Các cột sau `wallet_id` trong index phải đúng thứ tự của ORDER BY và cùng chiều.", mustNot: ["TEMP B-TREE"] },
            { name: "Không quay lại bảng để lấy cột", why: "Index chứa đủ cột mà câu SELECT cần thì plan ghi `COVERING INDEX`. Thiếu cột nào là mỗi dòng tốn thêm một lần tra bảng.", must: ["USING COVERING INDEX"] },
          ],
          rules: [
            { name: "Không dùng OFFSET", why: "OFFSET đếm số dòng nên vẫn trượt vị trí khi có giao dịch mới chen vào. Mốc phải là dữ liệu của dòng cuối trang trước.", test: (src) => !/\boffset\b/i.test(src.replace(/--.*$/gm, "")) || "Câu SQL vẫn còn OFFSET." },
          ],
          hints: [
            "Viết điều kiện “đứng sau dòng (10:00:00, 105) trong thứ tự giảm dần” thành hai vế: thời gian nhỏ hơn hẳn, hoặc cùng thời gian mà id nhỏ hơn. Bọc cả hai vế trong ngoặc. Index đi theo đúng trình tự: cột lọc, cột sắp xếp, cột chỉ đọc.",
          ],
          debrief: "Trên SQLite bạn cũng có thể viết `(created_at, id) < ('…', 105)`; SQL Server thì không. Trong SQL Server, `amount` và `status` đặt vào `INCLUDE` để phần khóa của index gọn hơn. Nếu giao dịch `VOID` chiếm phần lớn, cân nhắc index có điều kiện `WHERE status <> 'VOID'`, và nhớ rằng điều kiện đó cũng loại luôn các dòng NULL.",
        },
      ],
      recall: [
        {
          q: "Danh sách sắp `CreatedAt DESC, Id DESC`. Điều kiện trang kế nào đúng?",
          options: [
            { t: "`CreatedAt < c || (CreatedAt == c && Id < id)`", ok: true, why: "Đứng sau trong thứ tự giảm dần là cũ hơn, hoặc cùng thời điểm mà Id nhỏ hơn." },
            { t: "`CreatedAt < c && Id < id`, sắp theo cả hai cột", why: "Bỏ mất dòng cũ hơn nhưng có Id lớn, ví dụ dữ liệu nhập bù." },
            { t: "`CreatedAt <= c && Id != id`", why: "Các dòng cùng thời điểm đã hiện ở trang trước sẽ hiện lại, trừ đúng một dòng." },
            { t: "`CreatedAt < c || Id < id`", why: "Dòng mới hơn mà có Id nhỏ hơn cũng lọt vào, nên trang kế chứa dữ liệu của trang trước." },
          ],
        },
        {
          q: "Query lọc `TenantId = @t`, sắp theo `CreatedAt DESC, Id DESC`, chỉ đọc thêm `Total`. Index nào hợp nhất trên SQL Server?",
          options: [
            { t: "`(TenantId, CreatedAt, Id) INCLUDE (Total)`", ok: true, why: "Cột lọc trước, cột sắp xếp sau, cột chỉ đọc nằm trong INCLUDE. Database đọc ngược index để có thứ tự giảm dần." },
            { t: "`(CreatedAt, Id, TenantId) INCLUDE (Total)`", why: "Phải đi qua đơn của mọi tenant. Tenant nhỏ có khi phải đọc hàng triệu dòng mới đủ 20." },
            { t: "`(TenantId) INCLUDE (CreatedAt, Id, Total)`", why: "Seek được tenant, nhưng các dòng trong đó chưa sắp nên phải sort toàn bộ." },
            { t: "`(Total, TenantId, CreatedAt, Id)`", why: "`Total` đứng đầu mà query không lọc theo nó, nên index này chỉ dùng được để quét." },
          ],
        },
      ],
    },

    "s-plan-cache": {
      can: "Nói đúng EF Core bản bạn đang dùng gửi `Contains` xuống database dưới dạng nào, đo được số plan nó sinh ra, và chọn cách dịch cho từng query.",
      master: ["M1", "M3"],
      minutes: 65,
      sections: [
        {
          h: "Một dòng LINQ, ba kiểu SQL",
          table: {
            head: ["Kiểu", "SQL gửi đi", "Mặc định ở"],
            rows: [
              ["Hằng số", "`IN (1, 5, 9)`", "EF Core trước bản 8"],
              ["Một tham số JSON", "`IN (SELECT value FROM OPENJSON(@ids))`", "EF Core 8 và 9"],
              ["Nhiều tham số", "`IN (@ids1, @ids2, @ids3)`", "EF Core 10 trở đi"],
            ],
          },
          after: ["Nâng phiên bản EF Core vì vậy có thể đổi plan của một query mà bạn không sửa dòng nào. Danh sách các query có `Contains` nên nằm trong việc cần kiểm khi nâng cấp."],
        },
        {
          h: "Mỗi kiểu trả giá ở đâu",
          p: [
            "**Hằng số**: mỗi tập giá trị là một văn bản SQL khác, nên mỗi request một lần biên dịch và một plan nằm lại trong cache. Bù lại optimizer thấy đúng giá trị và chọn plan sát nhất.",
            "**Một tham số JSON**: đúng một câu SQL, đúng một plan. Nhưng optimizer không biết trong chuỗi JSON có 2 hay 5.000 phần tử, nó dùng một con số ước lượng cố định. Danh sách dài dễ gặp plan nested loop chậm.",
            "**Nhiều tham số**: optimizer biết có bao nhiêu giá trị, và số văn bản SQL có hạn. Đổi lại, vẫn có nhiều plan theo độ dài, và SQL Server giới hạn 2.100 tham số cho một câu lệnh.",
          ],
        },
        {
          h: "EF Core 10 đệm danh sách lên mức tròn",
          p: ["Để số văn bản SQL không bằng số độ dài có thể có, EF Core 10 thêm tham số cho đủ mức tròn. Các tham số thêm lặp lại giá trị cuối, nên kết quả không đổi. Danh sách 8 phần tử gửi 10 tham số. Quy tắc đọc từ mã nguồn bản 10.0:"],
          table: {
            head: ["Số phần tử", "Làm tròn lên bội số của"],
            rows: [["1 tới 5", "1 (không đệm)"], ["6 tới 150", "10"], ["151 tới 750", "50"], ["751 tới 2.000", "100"]],
          },
          after: ["Quá giới hạn tham số của SQL Server, provider tự chuyển câu đó sang OPENJSON. Đây là chi tiết bên trong, có thể đổi ở bản sau; điều cần nhớ là đo chứ đừng đoán."],
        },
        {
          h: "Chọn theo từng query",
          table: {
            head: ["Tình huống", "Viết"],
            rows: [
              ["Danh sách id theo request, dài ngắn khác nhau", "Để mặc định của EF Core 10"],
              ["Vài giá trị lấy từ một tập nhỏ cố định, dữ liệu lệch nhiều", "`EF.Constant(list).Contains(x)`, mỗi tổ hợp một plan riêng"],
              ["Danh sách hàng nghìn phần tử", "`EF.Parameter(list).Contains(x)`, hoặc nạp vào bảng tạm / TVP rồi join"],
              ["Muốn đổi cho cả ứng dụng", "`UseSqlServer(cs, o => o.UseParameterizedCollectionMode(ParameterTranslationMode.Parameter))`"],
            ],
          },
          after: ["`EF.Constant` có từ EF Core 8.0.2, `EF.Parameter` từ EF Core 9. OPENJSON cần compatibility level 130 trở lên; database cũ hơn thì khai `UseCompatibilityLevel(120)` để EF quay về `IN`. Riêng EF Core 6, cách thực tế là chia lô kích thước cố định hoặc dùng table-valued parameter."],
        },
        {
          h: "Đo trước và sau",
          p: ["Query Store cho biết một query có bao nhiêu văn bản và plan. `sys.dm_exec_cached_plans` cho số plan chỉ dùng một lần và dung lượng chúng chiếm. So thêm CPU biên dịch và p95 của chính query đó. Nâng lên EF Core 10 làm một query chậm đi thì đổi cách dịch cho riêng query ấy, đừng đổi cả ứng dụng."],
        },
      ],
      fix: {
        title: "Ba cách dịch trong EF Core 10",
        code: cs`// Mặc định: WHERE [o].[Id] IN (@ids1, @ids2, ..., @ids10)
await db.Orders.Where(o => ids.Contains(o.Id)).ToListAsync();

// Vài trạng thái cố định, phân bố rất lệch: mỗi tổ hợp một plan riêng
await db.Orders.Where(o => EF.Constant(statuses).Contains(o.Status)).ToListAsync();

// Danh sách rất dài: một tham số JSON
await db.Orders.Where(o => EF.Parameter(manyIds).Contains(o.Id)).ToListAsync();

// Đang ở EF Core 6: lô cố định 100 phần tử, lô cuối lặp giá trị cuối cho đủ
foreach (var chunk in ids.Distinct().Chunk(100))
{
    var padded = chunk.Concat(Enumerable.Repeat(chunk[^1], 100 - chunk.Length)).ToArray();
    // truyền padded[0]..padded[99] thành 100 tham số của FromSqlRaw
}`,
        why: ["EF Core 10 làm đúng việc đệm ở đoạn cuối giúp bạn. Hiểu nó giúp giải thích vì sao nhật ký SQL có 10 tham số cho danh sách 8 phần tử."],
      },
      mistakes: [
        { wrong: "Tự ghép `\"IN (\" + string.Join(\",\", ids) + \")\"` vào `FromSqlRaw`.", right: "Vừa quay lại đúng lỗi phình plan cache, vừa mở cửa cho SQL injection khi danh sách là chuỗi." },
        { wrong: "Dùng `EF.Constant` cho danh sách id của người dùng vì thấy plan nhanh hơn trong một lần thử.", right: "Hằng số chỉ hợp với tập giá trị nhỏ và cố định. Với id, mỗi request lại là một plan mới." },
        { wrong: "Nâng EF Core rồi chỉ chạy test chức năng.", right: "So Query Store trước và sau cho các query có `Contains`: số văn bản, CPU biên dịch, p95." },
      ],
      followUp: "Bọc danh sách bằng `EF.Constant`: `db.Orders.Where(o => EF.Constant(statuses).Contains(o.Status))`. EF viết thẳng giá trị vào SQL, nên mỗi tổ hợp có plan riêng, tối ưu theo thống kê của đúng các giá trị đó. Điều kiện là tập tổ hợp phải nhỏ và do bạn kiểm soát: kiểm giá trị theo danh sách cho phép, bỏ trùng và sắp xếp trước, để `[A, B]` và `[B, A]` không thành hai câu SQL. Có từ EF Core 8.0.2 và chạy như nhau tới bản 10. Các query khác giữ mặc định.",
      sources: [
        { t: "What's new in EF Core 10: parameterized collections", u: "https://learn.microsoft.com/ef/core/what-is-new/ef-core-10.0/whatsnew" },
        { t: "Mã nguồn EF Core 10: quy tắc đệm tham số của SQL Server", u: "https://github.com/dotnet/efcore/blob/release/10.0/src/EFCore.SqlServer/Query/Internal/SqlServerSqlNullabilityProcessor.cs" },
      ],
      practice: [
        {
          type: "steps",
          title: "Nâng cấp EF Core và ba lần plan đổi",
          minutes: 20,
          brief: [
            "API liệt kê vận đơn theo tuyến nhận danh sách từ 1 tới 500 mã tuyến. Phần lớn request gửi dưới 20 mã, khoảng 8% gửi trên 300 mã. Mỗi tuyến có chừng 19 vận đơn. Hệ thống đi từ EF Core 6 lên 8, rồi lên 10.",
            "Dùng số liệu bên dưới để giải thích từng lần thay đổi và chọn bước tiếp theo.",
          ],
          code: {
            lang: "text",
            text: `Cùng một query, cùng lượng request (120.000 lần gọi mỗi giờ)

                              EF Core 6     EF Core 8     EF Core 10
Số văn bản SQL trong 1 giờ       118.400             1            ?
CPU biên dịch                       31%          0,1%         0,3%
p50                                 9 ms          7 ms         7 ms
p95                                24 ms        410 ms        22 ms

Plan của EF Core 8 khi danh sách có 480 mã:
  OPENJSON      ước lượng 50 dòng, thực tế 480 dòng
  Nested Loops  ước lượng 50 lần lặp, thực tế 480 lần
  Key Lookup    chạy 9.120 lần`,
          },
          steps: [
            {
              kind: "one",
              q: "Vì sao EF Core 6 có tới 118.400 văn bản SQL?",
              options: [
                { t: "Từng mã được viết thẳng vào `IN (…)`, mỗi danh sách là một câu khác", ok: true, why: "120.000 lần gọi gần như không trùng danh sách, nên gần như mỗi lần gọi là một lần biên dịch." },
                { t: "Mỗi độ dài danh sách sinh một câu có số tham số khác nhau", why: "Nếu vậy tối đa chỉ có 500 văn bản, vì danh sách dài tối đa 500 phần tử." },
                { t: "Plan cache quá nhỏ nên cùng một câu bị biên dịch lại nhiều lần", why: "Biên dịch lại một câu không làm tăng số văn bản khác nhau." },
                { t: "Mỗi DbContext mới đặt tên tham số khác nhau", why: "Tên tham số được đặt theo query, không theo instance của context." },
              ],
            },
            {
              kind: "one",
              q: "Lên EF Core 8, CPU biên dịch hết nhưng p95 nhảy lên 410 ms. Nguyên nhân?",
              options: [
                { t: "Optimizer không biết độ dài JSON nên đoán là ngắn", ok: true, why: "Ước lượng 50 dòng cho mọi độ dài. Với 480 mã, nested loop kèm 9.120 lần key lookup là quá chậm." },
                { t: "OPENJSON tốn CPU để phân tích chuỗi JSON dài", why: "Phân tích vài KB JSON tốn chưa tới một mili giây. Plan cho thấy thời gian nằm ở key lookup." },
                { t: "Chuỗi JSON làm mất index trên cột mã tuyến", why: "Vẫn là nested loop với tra index cho từng mã. Vấn đề là số lần lặp, không phải mất index." },
                { t: "Chỉ còn một plan nên các request phải chờ nhau", why: "Nhiều request dùng chung một plan cùng lúc được, không có hàng đợi." },
              ],
            },
            {
              kind: "number",
              q: "Theo quy tắc đệm của EF Core 10, danh sách dài từ 1 tới 500 sinh ra tối đa bao nhiêu văn bản SQL khác nhau?",
              unit: "văn bản",
              answer: 27,
              tolerance: 0,
              why: "1 tới 5: 5 mức. 6 tới 150 làm tròn theo 10: 10, 20, …, 150 là 15 mức. 151 tới 500 làm tròn theo 50: 200, 250, …, 500 là 7 mức. Tổng 27. Chạy thử 500 độ dài trên EF Core 10 cũng ra đúng 27.",
              traps: [
                { value: 500, why: "Đó là khi không có đệm. EF Core 10 gộp các độ dài gần nhau vào một mức." },
                { value: 50, why: "Bạn làm tròn mọi độ dài theo 10. Dưới 6 phần tử không đệm, còn trên 150 thì mức nhảy là 50." },
                { value: 1, why: "Đó là cách của EF Core 8 với một tham số JSON." },
                { value: 28, why: "Mức 10 của đoạn 6 tới 150 bắt đầu từ 10, không có mức 0. Đếm lại: 10, 20, …, 150 là 15 mức." },
              ],
            },
            {
              kind: "one",
              q: "Trên EF Core 10, có một màn hình khác gửi 6.000 mã một lần. Cách nào hợp nhất?",
              options: [
                { t: "`EF.Parameter(codes)` cho riêng query đó, rồi xem lại plan", ok: true, why: "Vượt giới hạn 2.100 tham số của SQL Server nên đằng nào cũng cần JSON hoặc bảng tạm. Nói rõ ý định trong code thì người sau không phải đoán." },
                { t: "`EF.Constant(codes)` để optimizer thấy đủ 6.000 giá trị", why: "Mỗi lần mở màn hình là một câu SQL dài hàng chục KB và một plan mới. Quay lại vấn đề của EF Core 6." },
                { t: "Đổi `UseParameterizedCollectionMode` sang Parameter cho cả ứng dụng", why: "API theo tuyến sẽ quay lại p95 410 ms. Đổi ở mức query là đủ." },
                { t: "Tăng CommandTimeout vì query lớn thì phải chờ lâu", why: "Giới hạn 2.100 tham số là lỗi cứng của SQL Server, chờ thêm không giải quyết." },
              ],
            },
            {
              kind: "many",
              q: "Sau khi lên EF Core 10, bằng chứng nào đủ để nói việc nâng cấp ổn? Chọn mọi ý đúng.",
              options: [
                { t: "Số văn bản của query này trong Query Store", ok: true, why: "Cho biết plan cache không phình lại." },
                { t: "p95 theo từng nhóm độ dài danh sách", ok: true, why: "p95 gộp có thể giấu nhóm danh sách dài. Lỗi ở EF Core 8 chỉ lộ ở nhóm này." },
                { t: "CPU biên dịch của database trước và sau", ok: true, why: "Đây là chi phí DBA báo lúc đầu, nên phải đo lại chính nó." },
                { t: "Toàn bộ unit test xanh khi chạy trên SQLite", why: "Test chức năng không thấy được plan, và SQLite có optimizer khác hẳn SQL Server." },
                { t: "p50 không đổi so với trước", why: "p50 đứng ở 7 ms cả khi p95 lên 410 ms. Nó không phát hiện được lỗi loại này." },
              ],
            },
          ],
          debrief: "Mỗi phiên bản sửa một vấn đề và để lộ vấn đề kế tiếp. Không có kiểu dịch nào thắng ở mọi query, nên hãy giữ mặc định và chỉ đổi ở nơi có số đo. Bài sau cho bạn viết hai query cần hai cách dịch khác nhau.",
        },
        {
          type: "csharp",
          requires: "ef",
          title: "Hai query, hai cách dịch",
          minutes: 20,
          brief: [
            "Ai đó đã dùng ngược hai cách dịch. Sửa `ShipmentQueries`:",
            "- `FindAsync` nhận danh sách id từ request, 0 tới 5.000 phần tử, có thể trùng. Trả về id các vận đơn tìm thấy, tăng dần. Danh sách rỗng thì không gửi câu nào. Số văn bản SQL phải có hạn dù danh sách dài ngắn ra sao, và không câu nào dùng quá 2.000 tham số.",
            "- `CountAsync` nhận 1 tới 3 trạng thái trong `Shipment.Statuses`. Dữ liệu rất lệch (`LOST` chiếm 0,01%) nên mỗi tổ hợp cần plan riêng: giá trị phải nằm ngay trong SQL. Cùng một tổ hợp thì cùng một câu SQL, bất kể thứ tự. Trạng thái lạ thì ném `ArgumentException` trước khi chạm tới database.",
          ],
          given: cs`public class Shipment
{
    public static readonly string[] Statuses = ["CREATED", "SHIPPED", "DELIVERED", "RETURNED", "LOST"];
    public int Id { get; set; }
    public string Status { get; set; } = "";
}

public class ShipDb(DbContextOptions<ShipDb> options) : DbContext(options)
{
    public DbSet<Shipment> Shipments => Set<Shipment>();
}
`,
          starter: cs`public static class ShipmentQueries
{
    public static Task<List<int>> FindAsync(ShipDb db, IReadOnlyCollection<int> ids) =>
        db.Shipments
            .Where(s => EF.Constant(ids).Contains(s.Id))
            .OrderBy(s => s.Id)
            .Select(s => s.Id)
            .ToListAsync();

    public static Task<int> CountAsync(ShipDb db, IReadOnlyCollection<string> statuses) =>
        db.Shipments.CountAsync(s => statuses.Contains(s.Status));
}
`,
          tests: cs`using System.Text.RegularExpressions;

static LabDb<ShipDb> Open() => LabDb<ShipDb>.Memory(o => new ShipDb(o)).Seed(d =>
{
    for (var i = 1; i <= 60; i++) d.Add(new Shipment { Status = Shipment.Statuses[i % 5] });
});

Lab.Check("Tìm đúng, bỏ trùng, tăng dần",
    "Contains tự bỏ trùng ở kết quả vì mỗi vận đơn chỉ có một dòng. Nếu bạn chia lô, lô sau có thể trùng lô trước.",
    async () =>
    {
        using var lab = Open(); using var db = lab.New();
        Expect.Sequence([3, 7, 60], await ShipmentQueries.FindAsync(db, [60, 7, 3, 7, 999, 3]), "id tìm thấy");
        var many = Enumerable.Range(1, 5000).Reverse().Concat([1, 2, 3]).ToList();
        Expect.Sequence(Enumerable.Range(1, 60), await ShipmentQueries.FindAsync(db, many), "id tìm thấy với 5.003 phần tử");
    });

Lab.Check("Danh sách rỗng thì không gửi câu nào",
    "Kết quả đã biết trước là rỗng. Trả về ngay, khỏi tốn một vòng mạng.",
    async () =>
    {
        using var lab = Open(); using var db = lab.New();
        Expect.Equal(0, (await ShipmentQueries.FindAsync(db, [])).Count, "số kết quả");
        Expect.Equal(0, lab.Sql.Count, "số câu SQL");
    });

Lab.Check("200 danh sách khác nhau chỉ sinh vài chục văn bản SQL",
    "Hằng số trong IN biến mỗi danh sách thành một câu mới. Để mặc định của EF Core 10, hoặc dùng một tham số JSON.",
    async () =>
    {
        using var lab = Open(); using var db = lab.New();
        var random = new Random(7);
        for (var n = 1; n <= 200; n++) await ShipmentQueries.FindAsync(db, Enumerable.Range(0, n).Select(_ => random.Next(1, 100_000)).ToList());
        Expect.AtMost(40, lab.Sql.Commands.Distinct().Count(), "số văn bản SQL khác nhau");
    });

Lab.Check("Danh sách 5.000 id không vượt giới hạn tham số",
    "SQL Server chỉ nhận 2.100 tham số mỗi câu. Chia lô, hoặc gửi cả danh sách dài trong một tham số bằng EF.Parameter.",
    async () =>
    {
        using var lab = Open(); using var db = lab.New();
        await ShipmentQueries.FindAsync(db, Enumerable.Range(1, 5000).ToList());
        Expect.AtLeast(1, lab.Sql.Count, "số câu SQL");
        Expect.AtMost(10, lab.Sql.Count, "số câu SQL");
        foreach (var command in lab.Sql.Commands)
        {
            Expect.AtMost(2000, Regex.Matches(command, @"@\w+").Select(m => m.Value).Distinct().Count(), "số tham số trong một câu");
            Expect.AtMost(20_000, command.Length, "độ dài câu SQL (5.000 hằng số cũng không phải cách hay)");
        }
    });

Lab.Check("Trạng thái nằm ngay trong SQL và đếm đúng",
    "EF.Constant buộc EF viết giá trị vào câu lệnh, nhờ vậy optimizer biết bạn đang hỏi LOST hay DELIVERED.",
    async () =>
    {
        using var lab = Open(); using var db = lab.New();
        Expect.Equal(24, await ShipmentQueries.CountAsync(db, ["LOST", "CREATED"]), "số vận đơn");
        Expect.Contains("'LOST'", lab.Sql.Commands[^1], "câu SQL");
        Expect.Contains("'CREATED'", lab.Sql.Commands[^1], "câu SQL");
    });

Lab.Check("Cùng tổ hợp thì cùng câu SQL",
    "[A, B], [B, A] và [A, B, A] là một câu hỏi. Bỏ trùng và sắp xếp trước khi đưa vào query.",
    async () =>
    {
        using var lab = Open(); using var db = lab.New();
        await ShipmentQueries.CountAsync(db, ["LOST", "SHIPPED"]);
        await ShipmentQueries.CountAsync(db, ["SHIPPED", "LOST"]);
        await ShipmentQueries.CountAsync(db, ["LOST", "SHIPPED", "LOST"]);
        Expect.Equal(1, lab.Sql.Commands.Distinct().Count(), "số văn bản SQL");
    });

Lab.Check("Trạng thái lạ bị chặn trước database",
    "Đã viết giá trị vào SQL thì tập giá trị phải do bạn kiểm soát. Nếu không, client gửi chuỗi ngẫu nhiên là plan cache lại phình.",
    async () =>
    {
        using var lab = Open(); using var db = lab.New();
        await Expect.ThrowsAsync<ArgumentException>(() => ShipmentQueries.CountAsync(db, ["LOST", "abc-123"]), "trạng thái lạ");
        Expect.Equal(0, lab.Sql.Count, "số câu SQL");
    });

Lab.Done();
`,
          solution: cs`public static class ShipmentQueries
{
    private const int MaxParameters = 1_000;

    public static async Task<List<int>> FindAsync(ShipDb db, IReadOnlyCollection<int> ids)
    {
        if (ids.Count == 0) return [];
        var wanted = ids.Distinct().ToList();

        // Ngắn thì để mặc định của EF Core 10; dài thì gửi cả danh sách trong một tham số JSON
        var query = wanted.Count <= MaxParameters
            ? db.Shipments.Where(s => wanted.Contains(s.Id))
            : db.Shipments.Where(s => EF.Parameter(wanted).Contains(s.Id));
        return await query.OrderBy(s => s.Id).Select(s => s.Id).ToListAsync();
    }

    public static async Task<int> CountAsync(ShipDb db, IReadOnlyCollection<string> statuses)
    {
        var unknown = statuses.Except(Shipment.Statuses).FirstOrDefault();
        if (unknown is not null) throw new ArgumentException($"Không có trạng thái '{unknown}'.", nameof(statuses));

        // Chuẩn hóa để mỗi tổ hợp chỉ có đúng một văn bản SQL
        var set = statuses.Distinct().Order(StringComparer.Ordinal).ToArray();
        return await db.Shipments.CountAsync(s => EF.Constant(set).Contains(s.Status));
    }
}
`,
          hints: [
            "Hỏi với từng query: tập các danh sách có thể gửi lên là hữu hạn và nhỏ, hay là vô hạn? Hữu hạn thì `EF.Constant` cộng với chuẩn hóa. Vô hạn thì tham số, và danh sách quá dài thì `EF.Parameter`.",
          ],
          debrief: "Ngưỡng 1.000 ở lời giải là một lựa chọn, không phải con số chuẩn. Trên SQL Server hãy thử cả hai cách với danh sách dài thật của bạn rồi xem plan. Nếu một API nhận 5.000 id là chuyện thường, câu hỏi đáng đặt ra là vì sao client phải gửi từng id, thay vì gửi điều kiện sinh ra chúng.",
        },
      ],
      recall: [
        {
          q: "Nâng từ EF Core 9 lên 10, log cho thấy `ids` có 23 phần tử nhưng câu SQL có 30 tham số. Chuyện gì đang xảy ra?",
          options: [
            { t: "EF đệm thêm bằng giá trị cuối để gộp các độ dài gần nhau", ok: true, why: "Từ 6 tới 150 phần tử, số tham số được làm tròn lên bội của 10. Kết quả không đổi vì 7 tham số thêm lặp lại giá trị cuối." },
            { t: "Danh sách có 7 phần tử null được thêm vào", why: "EF xử lý null riêng bằng `IS NULL`. Các tham số thêm mang giá trị thật của phần tử cuối." },
            { t: "Hai query chạy chung một batch nên tham số cộng lại", why: "Mỗi query có câu lệnh riêng. Việc gộp batch chỉ có ở SaveChanges." },
            { t: "Lỗi của provider, nên quay lại EF Core 9", why: "Đây là hành vi có chủ đích và có trong tài liệu, nhằm giữ số plan ít." },
          ],
        },
        {
          q: "Query nào hợp với `EF.Constant` nhất?",
          options: [
            { t: "Lọc theo 1 tới 2 loại đơn trong 4 loại, phân bố rất lệch", ok: true, why: "Chỉ có 10 tổ hợp, và mỗi tổ hợp đáng có plan riêng vì số dòng chênh nhau hàng nghìn lần." },
            { t: "Lọc theo giỏ hàng của người đang đăng nhập", why: "Mỗi giỏ là một tập mã khác nhau. Mỗi request sẽ sinh một plan mới." },
            { t: "Lọc theo từ khóa người dùng gõ vào ô tìm kiếm", why: "Tập giá trị vô hạn và do người ngoài quyết định. Plan cache sẽ đầy các câu chỉ dùng một lần." },
            { t: "Lọc theo 3.000 mã trong file Excel vừa tải lên", why: "Câu SQL dài hàng chục KB và không bao giờ lặp lại. Dùng một tham số JSON hoặc bảng tạm." },
          ],
        },
      ],
    },

    "s-sql-deadlock": {
      can: "Đọc một deadlock graph và nói được ai giữ gì, ai chờ gì, rồi chọn cách chữa đúng loại deadlock đó, kèm retry không gây tác dụng phụ.",
      master: ["M1", "M2"],
      minutes: 85,
      sections: [
        {
          h: "Vòng chờ và nạn nhân",
          p: [
            "Deadlock là vòng chờ khép kín: A giữ thứ B cần, B giữ thứ A cần. Không ai tự thoát được. SQL Server quét tìm vòng chờ, mặc định 5 giây một lần và dày hơn khi vừa gặp deadlock, chọn một transaction làm nạn nhân, rollback nó và trả lỗi 1205.",
            "Nạn nhân là transaction có `DEADLOCK_PRIORITY` thấp hơn. Bằng nhau thì chọn bên rollback rẻ nhất, tức bên ghi ít log nhất. Vì vậy một câu SELECT thường thua một câu UPDATE.",
            "Deadlock khác với bị chặn lâu. Bị chặn thì chờ người kia xong là đi tiếp, và triệu chứng là timeout. Tăng `CommandTimeout` không giúp gì cho deadlock.",
          ],
        },
        {
          h: "Đọc deadlock graph theo bốn câu hỏi",
          list: [
            "Ai tham gia: `process-list`, xem `inputbuf` để biết câu lệnh và `clientapp` để biết service.",
            "Ai giữ gì: với mỗi tài nguyên trong `resource-list`, xem `owner-list`.",
            "Ai chờ gì: `waiter-list`, kèm chế độ khóa `S`, `U`, `X`.",
            "Tài nguyên là gì: `objectname` và nhất là `indexname`. Hai bên có thể đang tranh nhau **hai index của cùng một bảng**.",
          ],
          p: ["Bạn không cần bật gì trước: phiên Extended Events `system_health` chạy sẵn và ghi lại các deadlock gần đây."],
        },
        {
          h: "Hai loại hay gặp, hai cách chữa",
          table: {
            head: ["Loại", "Dấu hiệu", "Chữa gốc"],
            rows: [
              ["Khóa ngược thứ tự", "Hai bên đều ghi, hai bảng hoặc hai dòng khác nhau", "Mọi luồng khóa theo cùng một thứ tự, ví dụ sắp theo Id tăng dần"],
              ["Đọc đụng ghi trên hai index", "Một bên chờ `S`, một bên chờ `X`, cùng một bảng", "Covering index để bên đọc khỏi quay lại bảng, hoặc RCSI"],
              ["Quét rộng", "Khóa dày đặc, câu UPDATE thiếu index", "Index cho điều kiện WHERE để chỉ khóa đúng dòng"],
            ],
          },
          after: ["Cả ba đều nhẹ đi khi transaction ngắn: không gọi HTTP, không chờ người dùng, không gửi email bên trong transaction."],
        },
        {
          h: "Retry là lưới an toàn",
          p: [
            "Không ai hứa được là hết deadlock, nên code phải chịu được lỗi 1205. Đơn vị để thử lại là **cả transaction, gồm cả phần đọc**. Transaction của nạn nhân đã bị rollback: chạy tiếp từ câu bị lỗi là làm việc với một nửa dữ liệu.",
            "`EnableRetryOnFailure` của EF Core coi 1205 là lỗi tạm thời và thử lại từng lệnh. Khi bạn tự mở transaction, nó không biết phải chạy lại từ đâu và ném `InvalidOperationException`. Hãy đưa cả khối vào `CreateExecutionStrategy().ExecuteAsync(…)`.",
            "Việc có tác dụng bên ngoài như gửi email, gọi cổng thanh toán phải nằm sau commit. Đặt trong khối retry thì khách nhận ba email cho một đơn.",
          ],
        },
        {
          h: "RCSI: bên đọc không chờ bên ghi nữa",
          p: [
            "Bật `READ_COMMITTED_SNAPSHOT` thì câu SELECT ở mức READ COMMITTED đọc phiên bản đã commit gần nhất tính tới lúc câu lệnh bắt đầu, không đặt khóa dòng. Azure SQL Database bật sẵn, SQL Server cài đặt thường thì không. PostgreSQL vốn đã hoạt động kiểu này.",
            "Hai bên cùng ghi vẫn khóa nhau như cũ, nên RCSI không chữa được loại khóa ngược thứ tự. Đổi lại, mỗi lần ghi sinh thêm phiên bản dòng, và lệnh bật cần lúc không có kết nối nào khác vào database.",
          ],
        },
      ],
      fix: {
        title: "Khóa theo thứ tự, retry cả khối, email sau commit",
        code: cs`var strategy = db.Database.CreateExecutionStrategy();
await strategy.ExecuteAsync(async () =>
{
    db.ChangeTracker.Clear();   // lần thử trước để lại entity đã sửa dở
    await using var tx = await db.Database.BeginTransactionAsync(ct);

    // Mọi luồng đều đi theo ProductId tăng dần
    foreach (var line in lines.OrderBy(l => l.ProductId))
    {
        var changed = await db.Inventory
            .Where(i => i.ProductId == line.ProductId && i.Quantity >= line.Quantity)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.Quantity, i => i.Quantity - line.Quantity), ct);
        if (changed == 0) throw new OutOfStockException(line.ProductId);
    }
    db.Orders.Add(new Order(orderId, lines));
    await db.SaveChangesAsync(ct);
    await tx.CommitAsync(ct);
});
await mailer.SendAsync(orderId, ct);   // chỉ tới đây khi đã commit`,
        why: [
          "`UPDATE` có điều kiện `Quantity >= n` vừa kiểm vừa trừ trong một câu, nên không cần đọc trước rồi mới ghi.",
          "Hết hàng là kết quả nghiệp vụ, không phải lỗi tạm thời. `OutOfStockException` không nằm trong danh sách được thử lại.",
        ],
      },
      mistakes: [
        { wrong: "Tăng `CommandTimeout` để “chờ lâu hơn”.", right: "Vòng chờ không tự tan. Timeout dài hơn chỉ giữ khóa lâu hơn và làm nhiều request khác xếp hàng." },
        { wrong: "Thêm `WITH (NOLOCK)` vào mọi câu SELECT.", right: "Deadlock đọc và ghi biến mất, đổi lại là đọc dữ liệu chưa commit, sót hoặc lặp dòng. RCSI giải quyết cùng vấn đề mà vẫn đọc dữ liệu đã commit." },
        { wrong: "Retry ngay lập tức, không giới hạn số lần.", right: "Hai bên thử lại cùng lúc sẽ đụng nhau tiếp. Giới hạn số lần và chờ một khoảng ngẫu nhiên tăng dần." },
      ],
      followUp: "RCSI cho mỗi câu lệnh một ảnh chụp dữ liệu đã commit, nên code dựa vào việc “đọc sẽ chờ người đang ghi” không còn đúng. Ví dụ: đọc số dư, kiểm `>= 100`, rồi ghi số dư mới. Khi một transaction khác đang trừ tiền, trước đây câu đọc phải chờ; dưới RCSI nó đọc ngay số dư cũ và quyết định trên số đó. Cũng vậy với luật liên quan nhiều dòng, như “luôn còn ít nhất một người trực”. Cách giữ đúng: gộp kiểm và ghi vào một câu `UPDATE … WHERE Balance >= @n`, dùng `rowversion`, đọc với `UPDLOCK` khi định ghi, hoặc `READCOMMITTEDLOCK` cho riêng câu cần hành vi cũ. Ngoài ra, hai câu SELECT trong cùng một transaction vẫn có thể thấy hai trạng thái khác nhau; muốn một ảnh chung cho cả transaction thì phải là mức SNAPSHOT.",
      sources: [
        { t: "SQL Server Deadlocks Guide", u: "https://learn.microsoft.com/sql/relational-databases/sql-server-deadlocks-guide" },
        { t: "Transaction locking and row versioning guide", u: "https://learn.microsoft.com/sql/relational-databases/sql-server-transaction-locking-and-row-versioning-guide" },
      ],
      practice: [
        {
          type: "steps",
          title: "Deadlock trên một bảng duy nhất",
          minutes: 25,
          brief: [
            "Màn hình “hóa đơn chờ thu” báo lỗi 1205 vài chục lần mỗi giờ. Không luồng nào khóa hai bảng, và team đã thống nhất thứ tự truy cập từ năm ngoái.",
            "Đọc deadlock graph rút gọn rồi trả lời. `PK_Invoices` là clustered index, tức chính bảng dữ liệu. `IX_Invoices_Status` chỉ có cột `Status`.",
          ],
          code: {
            lang: "xml",
            text: `<deadlock>
  <victim-list><victimProcess id="P71" /></victim-list>
  <process-list>
    <process id="P71" spid="71" logused="0" lockMode="S" isolationlevel="read committed (2)">
      <inputbuf>SELECT Id, Number, Total FROM Invoices WHERE Status = @status</inputbuf>
    </process>
    <process id="P88" spid="88" logused="412" lockMode="X" isolationlevel="read committed (2)">
      <inputbuf>UPDATE Invoices SET Status = @p0, PaidAt = @p1 WHERE Id = @p2</inputbuf>
    </process>
  </process-list>
  <resource-list>
    <keylock objectname="Billing.dbo.Invoices" indexname="PK_Invoices" mode="X">
      <owner-list><owner id="P88" mode="X" /></owner-list>
      <waiter-list><waiter id="P71" mode="S" requestType="wait" /></waiter-list>
    </keylock>
    <keylock objectname="Billing.dbo.Invoices" indexname="IX_Invoices_Status" mode="S">
      <owner-list><owner id="P71" mode="S" /></owner-list>
      <waiter-list><waiter id="P88" mode="X" requestType="wait" /></waiter-list>
    </keylock>
  </resource-list>
</deadlock>`,
          },
          steps: [
            {
              kind: "one",
              q: "Mô tả nào đúng với graph này?",
              options: [
                { t: "71 giữ index Status và chờ bảng; 88 giữ bảng và chờ index Status", ok: true, why: "Đọc từ `owner-list` và `waiter-list` của hai keylock. Câu SELECT đi từ index phụ sang bảng, câu UPDATE đi từ bảng sang index phụ. Hai chiều ngược nhau trên cùng một dòng." },
                { t: "71 giữ bảng và chờ index Status; 88 giữ index Status và chờ bảng", why: "Bạn đọc ngược vai. Keylock trên `PK_Invoices` có owner là P88." },
                { t: "Cả hai cùng chờ một khóa X trên `PK_Invoices`", why: "Chỉ P71 chờ ở đó, và nó chờ khóa S." },
                { t: "88 tự khóa chính nó vì sửa hai cột có index", why: "Vòng chờ cần hai process. Một transaction không chờ khóa của chính mình." },
              ],
            },
            {
              kind: "one",
              q: "Vì sao câu SELECT phải đụng tới `PK_Invoices`?",
              options: [
                { t: "Index Status thiếu `Number` và `Total` mà câu này cần", ok: true, why: "Đó là key lookup. Chính lần quay lại này tạo ra khóa thứ hai và khép kín vòng chờ." },
                { t: "SELECT nào cũng khóa clustered index trước khi đọc", why: "Câu đọc mà index phụ đã đủ cột thì không cần chạm tới clustered index." },
                { t: "Vì mức read committed bắt đọc hai lần để kiểm tra", why: "Read committed không đọc lại. Đọc lần hai ở đây là để lấy cột còn thiếu." },
                { t: "Vì tham số `@status` làm optimizer chọn quét cả bảng", why: "P71 đang giữ khóa trên `IX_Invoices_Status`, nên nó có dùng index đó." },
              ],
            },
            {
              kind: "one",
              q: "Vì sao SQL Server chọn 71 làm nạn nhân?",
              options: [
                { t: "`logused` bằng 0 nên rollback rẻ nhất", ok: true, why: "Hai bên cùng mức ưu tiên thì bên ghi ít log hơn bị chọn. Vì vậy người dùng màn hình đọc là người thấy lỗi." },
                { t: "Nó bắt đầu sau 88 nên mất ít công hơn", why: "Thời điểm bắt đầu không phải tiêu chí. Graph cũng không cho thấy ai bắt đầu trước." },
                { t: "SELECT luôn bị chọn trước UPDATE", why: "Thường ra kết quả như vậy, nhưng luật là chi phí rollback và `DEADLOCK_PRIORITY`, không phải loại câu lệnh." },
                { t: "Số spid nhỏ hơn", why: "Số phiên không có vai trò gì ở đây." },
              ],
            },
            {
              kind: "many",
              q: "Cách nào loại bỏ được gốc của deadlock này mà vẫn đọc dữ liệu đã commit?",
              options: [
                { t: "Cho index Status `INCLUDE (Number, Total)`", ok: true, why: "SELECT lấy đủ cột từ index phụ, không còn chạm tới bảng, nên không khép được vòng chờ." },
                { t: "Bật `READ_COMMITTED_SNAPSHOT` cho database", ok: true, why: "SELECT không đặt khóa dòng nữa, nên không ai chờ ai giữa đọc và ghi." },
                { t: "Thống nhất thứ tự: mọi luồng đọc bảng rồi mới tới index", why: "Bạn không điều khiển được thứ tự index trong một câu lệnh. Việc này do plan quyết định." },
                { t: "Thêm `WITH (NOLOCK)` vào câu SELECT", why: "Hết deadlock nhưng đọc cả dữ liệu chưa commit, trái với điều kiện trong câu hỏi. Màn hình thu tiền không nên như vậy." },
                { t: "Tăng `CommandTimeout` của màn hình lên 60 giây", why: "Vòng chờ không tan theo thời gian. SQL Server vẫn chọn nạn nhân sau vài giây." },
              ],
              why: "Covering index sửa đúng một query và làm nó nhanh hơn, rủi ro thấp. RCSI sửa cả nhóm deadlock đọc và ghi, nhưng đổi hành vi của toàn database nên phải rà code trước.",
            },
            {
              kind: "one",
              q: "Team quyết định bật RCSI. Đoạn code nào phải sửa trước khi bật?",
              options: [
                { t: "Đọc số dư, kiểm đủ tiền trong C#, rồi `UPDATE` số dư mới", ok: true, why: "Câu đọc không còn chờ transaction đang trừ tiền, nên quyết định trên số dư cũ. Gộp thành `UPDATE … WHERE Balance >= @n` hoặc dùng `rowversion`." },
                { t: "`UPDATE Stock SET Qty = Qty - 1 WHERE Id = @id AND Qty > 0`", why: "Kiểm và ghi nằm trong một câu, và câu ghi vẫn lấy khóa trên dòng mới nhất. An toàn ở cả hai chế độ." },
                { t: "Báo cáo doanh thu cộng dồn hóa đơn của tháng trước", why: "Đọc phiên bản đã commit là đúng thứ báo cáo cần, lại còn không bị chặn." },
                { t: "`INSERT` đơn hàng có unique index trên khóa idempotency", why: "Unique index do database ép khi ghi, không phụ thuộc cách câu SELECT đọc." },
              ],
            },
            {
              kind: "order",
              q: "Sắp xếp các bước để bật RCSI trên production.",
              items: [
                { t: "Rà code tìm chỗ đọc rồi quyết định ghi", why: "Đây là phần quyết định có bật được hay không, nên phải làm trước tiên." },
                { t: "Sửa các chỗ đó bằng UPDATE có điều kiện hoặc rowversion", why: "Phải có danh sách từ bước rà code. Các cách sửa này đúng cả khi RCSI còn tắt, nên lên production trước được." },
                { t: "Chạy tải thật trên staging đã bật RCSI, đo tempdb", why: "Staging phải chạy bản code đã sửa thì kết quả mới nói lên điều gì." },
                { t: "Bật trên production trong khung giờ có thể ngắt kết nối", why: "Chỉ làm khi đã có số đo tempdb. Lệnh này cần lúc không còn kết nối nào khác." },
                { t: "Theo dõi số deadlock và dung lượng phiên bản dòng", why: "Chỉ có ý nghĩa sau khi đã bật." },
              ],
              why: "Code sửa trước vì nó đúng ở cả hai chế độ. Cấu hình đổi sau cùng, khi mọi thứ dựa vào nó đã sẵn sàng.",
            },
          ],
          debrief: "Lời khuyên “thống nhất thứ tự truy cập” chỉ chữa một loại deadlock. Graph cho biết bạn đang gặp loại nào, và ở đây chìa khóa là `indexname`: hai index của cùng một bảng. Luôn đọc graph trước khi áp công thức.",
        },
        {
          type: "csharp",
          title: "Trừ kho cho đơn nhiều dòng",
          minutes: 35,
          brief: [
            "`StockDb` giả lập khóa dòng của database: transaction giữ khóa tới khi commit hoặc rollback, vòng chờ bị phát hiện, và nạn nhân nhận `DeadlockException`. Sau đó transaction ấy không dùng được nữa.",
            "Viết lại `OrderService.PlaceAsync`:",
            "- Trừ kho mọi dòng của đơn, hoặc không dòng nào. Kho không được âm. Thiếu hàng thì trả `false`, không thử lại.",
            "- Một đơn có thể có hai dòng cùng sản phẩm.",
            "- Các đơn chạy cùng lúc không tự gây deadlock với nhau.",
            "- Deadlock do nơi khác gây ra thì thử lại, tối đa 3 lần tính cả lần đầu. Hết lượt thì để `DeadlockException` đi ra ngoài.",
            "- Email xác nhận gửi đúng một lần, và chỉ khi đơn đã được ghi.",
          ],
          given: cs`public sealed class DeadlockException() : Exception("Transaction was deadlocked and has been chosen as the deadlock victim (1205).");

public interface IMailer { Task SendAsync(int orderId); }

public sealed class StockDb(params (int ProductId, int Quantity)[] rows)
{
    private readonly object _gate = new();
    private readonly Dictionary<int, int> _stock = rows.ToDictionary(r => r.ProductId, r => r.Quantity);
    private readonly Dictionary<int, Tx> _owners = new();
    private readonly List<(int Key, Tx Tx, TaskCompletionSource Ready)> _waiters = new();
    private int _injected;

    public int Deadlocks { get; private set; }
    public int Begun { get; private set; }
    public int Commits { get; private set; }

    /// <summary>Bộ chấm dùng để ép thứ tự: chạy ngay sau khi một transaction lấy được khóa.</summary>
    public Func<Task>? AfterLock { get; set; }

    public int QuantityOf(int productId) { lock (_gate) return _stock[productId]; }

    /// <summary>Khiến n lần khóa thứ hai kế tiếp gặp deadlock do một hệ thống khác gây ra.</summary>
    public void InjectDeadlocks(int count) => _injected = count;

    public Tx Begin() { lock (_gate) { Begun++; return new Tx(this); } }

    public sealed class Tx(StockDb db) : IDisposable
    {
        private readonly Dictionary<int, int> _undo = new();
        private readonly HashSet<int> _held = new();
        private bool _dead;

        /// <summary>Khóa dòng của sản phẩm rồi trả về số tồn. Chờ nếu transaction khác đang giữ.</summary>
        public async Task<int> LockAndReadAsync(int productId)
        {
            TaskCompletionSource? wait = null;
            lock (db._gate)
            {
                Check();
                if (_held.Count == 1 && !_held.Contains(productId) && db._injected > 0) { db._injected--; Kill(); throw new DeadlockException(); }
                if (!db._owners.TryGetValue(productId, out var owner) || owner == this) { db._owners[productId] = this; _held.Add(productId); }
                else if (Closes(owner)) { db.Deadlocks++; Kill(); throw new DeadlockException(); }
                else db._waiters.Add((productId, this, wait = new(TaskCreationOptions.RunContinuationsAsynchronously)));
            }
            if (wait is not null) await wait.Task;
            if (db.AfterLock is { } pause) await pause();
            lock (db._gate) { Check(); return db._stock[productId]; }
        }

        /// <summary>Ghi số tồn mới. Phải đang giữ khóa của sản phẩm đó.</summary>
        public void Write(int productId, int quantity)
        {
            lock (db._gate)
            {
                Check();
                if (!_held.Contains(productId)) throw new InvalidOperationException("Chưa khóa sản phẩm " + productId);
                _undo.TryAdd(productId, db._stock[productId]);
                db._stock[productId] = quantity;
            }
        }

        public void Commit() { lock (db._gate) { Check(); _undo.Clear(); db.Commits++; Kill(); } }

        /// <summary>Chưa commit thì rollback.</summary>
        public void Dispose() { lock (db._gate) if (!_dead) Kill(); }

        private void Check() { if (_dead) throw new InvalidOperationException("Transaction này đã kết thúc, phải mở transaction mới."); }

        private bool Closes(Tx owner)
        {
            for (var next = owner; ;)
            {
                var waiting = db._waiters.FindIndex(w => w.Tx == next);
                if (waiting < 0) return false;
                next = db._owners[db._waiters[waiting].Key];
                if (next == this) return true;
            }
        }

        private void Kill()
        {
            _dead = true;
            foreach (var (id, old) in _undo) db._stock[id] = old;
            foreach (var id in _held)
            {
                db._owners.Remove(id);
                var i = db._waiters.FindIndex(w => w.Key == id);
                if (i < 0) continue;
                var (_, tx, ready) = db._waiters[i];
                db._waiters.RemoveAt(i);
                db._owners[id] = tx; tx._held.Add(id);
                ready.SetResult();
            }
            _held.Clear();
        }
    }
}
`,
          starter: cs`public sealed class OrderService(StockDb db, IMailer mailer)
{
    public async Task<bool> PlaceAsync(int orderId, IReadOnlyList<(int ProductId, int Quantity)> lines)
    {
        using var tx = db.Begin();
        foreach (var (productId, quantity) in lines)
        {
            int stock;
            try { stock = await tx.LockAndReadAsync(productId); }
            catch (DeadlockException) { stock = await tx.LockAndReadAsync(productId); }

            if (stock < quantity) return false;
            tx.Write(productId, stock - quantity);
        }
        await mailer.SendAsync(orderId);
        tx.Commit();
        return true;
    }
}
`,
          tests: cs`Lab.Check("Trừ đủ mọi dòng, gửi một email",
    "Luồng thuận lợi: khóa, trừ, commit, rồi mới gửi email.",
    async () =>
    {
        var db = new StockDb((1, 10), (2, 10)); var mail = new Mail(db);
        Expect.True(await new OrderService(db, mail).PlaceAsync(7, [(2, 3), (1, 4)]), "Đơn phải thành công");
        Expect.Equal(6, db.QuantityOf(1), "tồn kho sản phẩm 1");
        Expect.Equal(7, db.QuantityOf(2), "tồn kho sản phẩm 2");
        Expect.Sequence([7], mail.Sent, "email đã gửi");
        Expect.True(mail.SentAfterCommit, "Email được gửi khi đơn chưa commit. Commit lỗi là khách nhận xác nhận cho một đơn không tồn tại");
    });

Lab.Check("Thiếu hàng ở dòng cuối thì không trừ dòng nào",
    "Thoát khỏi hàm mà chưa commit thì Dispose rollback. Thiếu hàng là kết quả nghiệp vụ, thử lại cũng vẫn thiếu.",
    async () =>
    {
        var db = new StockDb((1, 10), (2, 1)); var mail = new Mail(db);
        Expect.False(await new OrderService(db, mail).PlaceAsync(7, [(1, 4), (2, 5)]), "Đơn phải thất bại");
        Expect.Equal(10, db.QuantityOf(1), "tồn kho sản phẩm 1");
        Expect.Equal(0, mail.Sent.Count, "số email");
        Expect.Equal(1, db.Begun, "số transaction đã mở");
    });

Lab.Check("Hai dòng cùng sản phẩm được cộng lại",
    "Gộp theo sản phẩm trước khi khóa. Kiểm từng dòng riêng thì mỗi dòng đều đủ hàng nhưng tổng thì không.",
    async () =>
    {
        var db = new StockDb((1, 10), (2, 10)); var mail = new Mail(db);
        Expect.True(await new OrderService(db, mail).PlaceAsync(1, [(1, 4), (2, 1), (1, 5)]), "4 + 5 vẫn đủ");
        Expect.Equal(1, db.QuantityOf(1), "tồn kho sản phẩm 1");
        Expect.False(await new OrderService(db, mail).PlaceAsync(2, [(2, 5), (2, 5)]), "5 + 5 vượt quá 9 còn lại");
        Expect.Equal(9, db.QuantityOf(2), "tồn kho sản phẩm 2");
    });

Lab.Check("Hai đơn ngược thứ tự không khóa chéo nhau",
    "Đơn A khóa 1 rồi 2, đơn B khóa 2 rồi 1. Retry che được lỗi nhưng deadlock vẫn xảy ra. Mọi đơn phải khóa theo cùng một thứ tự.",
    async () =>
    {
        var db = new StockDb((1, 100), (2, 100)); var mail = new Mail(db);
        // Ai lấy được khóa đầu tiên thì đợi người kia một chút, để hai bên chắc chắn chồng lên nhau
        var arrived = 0; var both = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        db.AfterLock = async () => { if (Interlocked.Increment(ref arrived) == 2) both.TrySetResult(); await Task.WhenAny(both.Task, Task.Delay(300)); };
        var service = new OrderService(db, mail);
        var done = await Task.WhenAll(Task.Run(() => service.PlaceAsync(1, [(1, 1), (2, 1)])), Task.Run(() => service.PlaceAsync(2, [(2, 1), (1, 1)])));
        Expect.True(done.All(x => x), "Cả hai đơn phải thành công");
        Expect.Equal(0, db.Deadlocks, "số deadlock giữa hai đơn");
        Expect.Equal(98, db.QuantityOf(1), "tồn kho sản phẩm 1");
        Expect.Equal(98, db.QuantityOf(2), "tồn kho sản phẩm 2");
    });

Lab.Check("Gặp deadlock từ nơi khác thì chạy lại cả đơn",
    "Transaction của nạn nhân đã bị rollback, kể cả dòng đã trừ. Mở transaction mới và làm lại từ dòng đầu, gồm cả phần đọc số tồn.",
    async () =>
    {
        var db = new StockDb((1, 10), (2, 10)); var mail = new Mail(db);
        db.InjectDeadlocks(2);
        Expect.True(await new OrderService(db, mail).PlaceAsync(9, [(1, 4), (2, 3)]), "Đơn phải thành công ở lần thứ ba");
        Expect.Equal(6, db.QuantityOf(1), "tồn kho sản phẩm 1");
        Expect.Equal(7, db.QuantityOf(2), "tồn kho sản phẩm 2");
        Expect.Equal(3, db.Begun, "số transaction đã mở");
        Expect.Sequence([9], mail.Sent, "email đã gửi");
    });

Lab.Check("Hết ba lần thì báo lỗi ra ngoài",
    "Thử mãi là giữ request và kết nối vô hạn. Trả false cũng sai, vì người gọi sẽ tưởng là hết hàng.",
    async () =>
    {
        var db = new StockDb((1, 10), (2, 10)); var mail = new Mail(db);
        db.InjectDeadlocks(99);
        await Expect.ThrowsAsync<DeadlockException>(() => new OrderService(db, mail).PlaceAsync(9, [(1, 4), (2, 3)]), "deadlock liên tục");
        Expect.Equal(3, db.Begun, "số transaction đã mở");
        Expect.Equal(10, db.QuantityOf(1), "tồn kho sản phẩm 1");
        Expect.Equal(0, mail.Sent.Count, "số email");
    });

Lab.Check("Email lỗi không làm đơn chạy lại",
    "Khi email nằm trong khối thử lại, một lỗi mạng của máy chủ mail có thể trừ kho hai lần. Gửi sau khi đã ra khỏi khối đó.",
    async () =>
    {
        var db = new StockDb((1, 10), (2, 10)); var mail = new Mail(db) { Fail = true };
        try { await new OrderService(db, mail).PlaceAsync(9, [(1, 4), (2, 3)]); } catch (IOException) { }
        Expect.Equal(6, db.QuantityOf(1), "tồn kho sản phẩm 1");
        Expect.Equal(1, db.Commits, "số lần commit");
    });

Lab.Done();

sealed class Mail(StockDb db) : IMailer
{
    public List<int> Sent { get; } = new();
    public bool Fail { get; init; }
    public bool SentAfterCommit { get; private set; }
    public Task SendAsync(int orderId)
    {
        if (Fail) throw new IOException("máy chủ mail không trả lời");
        SentAfterCommit = db.Commits > 0;
        Sent.Add(orderId);
        return Task.CompletedTask;
    }
}
`,
          solution: cs`public sealed class OrderService(StockDb db, IMailer mailer)
{
    private const int MaxAttempts = 3;

    public async Task<bool> PlaceAsync(int orderId, IReadOnlyList<(int ProductId, int Quantity)> lines)
    {
        // Gộp dòng trùng, và mọi đơn đều khóa theo ProductId tăng dần
        var wanted = lines.GroupBy(l => l.ProductId)
            .Select(g => (ProductId: g.Key, Quantity: g.Sum(l => l.Quantity)))
            .OrderBy(l => l.ProductId)
            .ToList();

        if (!await ReserveWithRetryAsync(wanted)) return false;
        await mailer.SendAsync(orderId);   // đã commit, và nằm ngoài khối thử lại
        return true;
    }

    private async Task<bool> ReserveWithRetryAsync(List<(int ProductId, int Quantity)> wanted)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                return await ReserveAsync(wanted);
            }
            catch (DeadlockException) when (attempt < MaxAttempts)
            {
                // Chờ ngẫu nhiên để hai bên không đụng nhau lần nữa
                await Task.Delay(Random.Shared.Next(5, 20) * attempt);
            }
        }
    }

    private async Task<bool> ReserveAsync(List<(int ProductId, int Quantity)> wanted)
    {
        using var tx = db.Begin();
        foreach (var (productId, quantity) in wanted)
        {
            var stock = await tx.LockAndReadAsync(productId);
            if (stock < quantity) return false;   // Dispose sẽ rollback
            tx.Write(productId, stock - quantity);
        }
        tx.Commit();
        return true;
    }
}
`,
          hints: [
            "Tách ba tầng: một hàm chạy đúng một transaction từ đầu tới cuối, một hàm bọc nó để thử lại, và hàm ngoài cùng gửi email. Khi đã tách, câu hỏi “cái gì được chạy lại” tự có câu trả lời.",
          ],
          debrief: "Nếu process chết giữa commit và gửi email thì khách không nhận được thư. Muốn chắc chắn, ghi một dòng outbox trong cùng transaction rồi để job khác gửi. Trong EF Core, vòng lặp thử lại chính là `CreateExecutionStrategy().ExecuteAsync(…)`; phần còn lại, gồm sắp thứ tự và để email ra ngoài, vẫn là việc của bạn.",
        },
      ],
      recall: [
        {
          q: "Log có lỗi `Execution Timeout Expired`, không có lỗi 1205 nào. Khả năng cao nhất là gì?",
          options: [
            { t: "Một transaction giữ khóa quá lâu, hoặc query chậm", ok: true, why: "Deadlock thì SQL Server xử lý trong vài giây bằng lỗi 1205. Timeout nghĩa là chờ mà không có vòng khép kín." },
            { t: "Deadlock, nhưng bên thắng nên không thấy lỗi 1205", why: "Bên thắng chỉ chờ tới khi nạn nhân bị rollback, thường vài giây, rồi chạy tiếp." },
            { t: "Deadlock mà SQL Server không phát hiện được", why: "Vòng chờ khóa trong một database luôn được phát hiện. Hãy tìm transaction đang giữ khóa lâu." },
            { t: "RCSI đang tắt nên mọi câu SELECT đều hết giờ", why: "RCSI tắt làm đọc phải chờ ghi, nhưng chỉ hết giờ khi có ai đó giữ khóa quá lâu." },
          ],
        },
        {
          q: "Bật `EnableRetryOnFailure()`, code sau ném `InvalidOperationException`. Sửa thế nào?",
          code: cs`await using var tx = await db.Database.BeginTransactionAsync();
await TransferAsync(db);
await tx.CommitAsync();`,
          options: [
            { t: "Đưa cả khối vào `CreateExecutionStrategy().ExecuteAsync(…)`", ok: true, why: "Strategy cần biết đơn vị phải chạy lại là gì. Bạn đưa cho nó một lambda gồm cả mở và commit transaction." },
            { t: "Bọc `CommitAsync` trong try/catch rồi gọi lại", why: "Transaction đã bị rollback thì commit lại không có gì để ghi. Phải chạy lại từ đầu." },
            { t: "Bỏ `BeginTransactionAsync`, để từng lệnh tự thử lại", why: "Hết exception nhưng mất tính nguyên vẹn: có thể trừ bên này mà chưa cộng bên kia." },
            { t: "Tăng `maxRetryCount` cho strategy", why: "Lỗi xảy ra trước khi có lần thử lại nào: EF từ chối transaction tự mở khi có retry." },
          ],
        },
      ],
    },

    "s-read-replica": {
      can: "Viết bộ định tuyến đọc qua replica mà người vừa sửa luôn thấy thứ mình sửa, chạy đúng khi có nhiều instance và khi replica trễ hoặc chết.",
      master: ["M2", "M3"],
      minutes: 60,
      sections: [
        {
          h: "Replica luôn ở quá khứ",
          p: [
            "Primary ghi mọi thay đổi vào WAL rồi gửi sang replica để phát lại. Bất đồng bộ nghĩa là primary trả lời khách trước khi replica có dữ liệu. Độ trễ thường vài mili giây, và lên hàng giây khi có transaction lớn, đợt nhập dữ liệu, hoặc một query dài trên replica giữ việc phát lại phải chờ.",
            "Chờ replica xác nhận mỗi lần ghi (synchronous) thì mỗi lần ghi chậm thêm, và replica chết là ghi cũng kẹt theo. Vì vậy hầu hết hệ thống chọn bất đồng bộ và xử lý độ trễ ở ứng dụng.",
          ],
        },
        {
          h: "Phân loại câu đọc theo hậu quả",
          table: {
            head: ["Loại đọc", "Đọc ở đâu", "Vì sao"],
            rows: [
              ["Danh mục, báo cáo, bài viết", "Replica", "Trễ vài giây không ai bị hại"],
              ["Chính người dùng vừa sửa dữ liệu đó", "Primary, tới khi replica theo kịp", "Họ biết mình vừa sửa gì"],
              ["Đọc để rồi ghi: đặt hàng, thanh toán, kiểm tồn", "Primary, luôn luôn", "Quyết định trên dữ liệu cũ là sai tiền, sai hàng"],
            ],
          },
          after: ["Dòng cuối không phụ thuộc ai vừa ghi. Vì vậy định tuyến tự động kiểu “SELECT nào cũng sang replica” là sai từ thiết kế: SELECT nằm giữa nghiệp vụ đặt hàng cũng bị đưa sang."],
        },
        {
          h: "Hai cách biết replica đã theo kịp",
          p: [
            "**Theo thời gian**: sau khi ghi, đọc ở primary trong 5 giây. Dễ làm, nhưng đoán. Trễ 8 giây thì khách lại thấy dữ liệu cũ, còn trễ 5 mili giây thì primary chịu tải thừa gần 5 giây.",
            "**Theo vị trí WAL**: sau khi commit, lấy `pg_current_wal_lsn()` trên primary và ghi nhớ cho người dùng đó. Khi đọc, so với `pg_last_wal_replay_lsn()` của replica. Replica đã phát lại qua vị trí đó thì đọc replica được. Cách này đúng với mọi độ trễ.",
          ],
        },
        {
          h: "Nhớ ở đâu khi có nhiều instance",
          p: [
            "Biến trong RAM của một instance là không đủ: request sau có thể rơi vào instance khác. Hai chỗ hợp lý là store chung như Redis, hoặc chính client giữ (cookie hay header mang theo vị trí WAL).",
            "Hai lần ghi gần nhau của cùng một người có thể được ghi nhớ không đúng thứ tự. Luôn giữ giá trị **lớn hơn**, bằng một thao tác nguyên tử ở store, thay vì ghi đè.",
          ],
        },
        {
          h: "Khi replica trễ quá hoặc chết",
          p: [
            "Đặt ngưỡng: trễ quá 10 giây hoặc mất kết nối thì mọi câu đọc về primary. Nhưng primary phải chịu nổi toàn bộ tải đọc lúc đó. Nếu không, việc dự phòng này sẽ kéo sập nốt primary. Đo trước, hoặc cho màn hình ít quan trọng trả dữ liệu cũ kèm dòng “cập nhật lúc 10:02”.",
            "Giám sát độ trễ theo byte lẫn theo giây. `now() - pg_last_xact_replay_timestamp()` tăng cả khi primary không có gì mới để ghi, nên nhìn một mình nó dễ báo động nhầm.",
          ],
        },
      ],
      fix: {
        title: "Hai context, chọn có chủ đích",
        code: cs`builder.Services.AddDbContext<ShopDb>(o => o.UseNpgsql(primary));        // đọc và ghi
builder.Services.AddDbContext<ShopReadDb>(o => o.UseNpgsql(replica)
    .UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking));         // chỉ đọc

public class ShopReadDb(DbContextOptions<ShopReadDb> o) : DbContext(o)
{
    // Ai lỡ ghi vào đây sẽ biết ngay lúc phát triển, không phải lúc chạy thật
    public override int SaveChanges(bool acceptAll) => throw new InvalidOperationException("Context chỉ đọc.");
    public override Task<int> SaveChangesAsync(bool acceptAll, CancellationToken ct = default) =>
        throw new InvalidOperationException("Context chỉ đọc.");
}

// Đặt hàng: đọc và ghi cùng ở primary. Báo cáo: ShopReadDb.
// Trang hồ sơ: hỏi bộ định tuyến như trong bài thực hành.`,
        why: ["Kiểu của tham số constructor cho người review thấy ngay luồng này đọc từ đâu. Một `DbContext` tự đổi connection string theo loại câu lệnh thì không."],
      },
      mistakes: [
        { wrong: "Chờ 200 ms sau khi ghi rồi mới trả lời, cho chắc là replica đã có.", right: "Lần trễ 3 giây vẫn sai, còn mọi lần khác bị chậm 200 ms. So vị trí WAL thay vì đoán thời gian." },
        { wrong: "Lưu “người này vừa ghi” trong `IMemoryCache` rồi bật sticky session.", right: "Sticky session gãy khi deploy hoặc co giãn, và không giúp khi cùng một người dùng cả web lẫn app. Dùng store chung hoặc để client mang theo." },
        { wrong: "Đọc tồn kho từ replica trong luồng đặt hàng vì “chỉ là một câu SELECT”.", right: "Đọc để quyết định ghi thì phải ở primary, cùng transaction với câu ghi." },
      ],
      followUp: "Có hai chỗ. **Store chung** như Redis: khóa `last-write:{userId}`, giá trị là vị trí WAL, có hạn dùng dài hơn độ trễ tối đa bạn chấp nhận. Mọi instance và mọi thiết bị của người đó đều thấy; đổi lại thêm một lần gọi mạng, và khi Redis chết thì phải đọc primary cho an toàn. **Client giữ**: trả vị trí WAL trong cookie hoặc header, client gửi lại ở request sau. Không cần store, chịu được mọi số instance, nhưng chỉ đúng trên đúng trình duyệt đó, và phải ký để client không gửi giá trị bừa. Nhiều hệ thống dùng cookie cho web, và thêm store chung khi người dùng hay chuyển giữa web với app.",
      practice: [
        {
          type: "csharp",
          title: "Đổi địa chỉ xong phải thấy địa chỉ mới",
          minutes: 35,
          brief: [
            "Bộ định tuyến hiện nhớ trong RAM và dùng cửa sổ 5 giây. Từ khi chạy 4 instance và replica có lúc trễ 8 giây, khách lại thấy địa chỉ cũ.",
            "Viết lại `ReadRouter`. Bạn có `ISharedStore` (giống Redis, dùng chung giữa các instance) và `IReplicaMonitor` (vị trí WAL mà replica đã phát lại, độ trễ, còn sống hay không).",
            "- `RecordWriteAsync(userId, lsn)`: gọi ngay sau khi commit, `lsn` là vị trí WAL của lần ghi đó. Hai lần ghi có thể được báo về không đúng thứ tự.",
            "- `ChooseAsync(userId, kind)`: trả về nơi đọc. `Critical` luôn là primary.",
            "- Người vừa ghi đọc primary tới đúng lúc replica theo kịp lần ghi của họ. Người khác vẫn đọc replica.",
            "- Replica mất kết nối, hoặc trễ quá `MaxLag` (10 giây), thì mọi người đọc primary.",
            "- Store chung lỗi: việc ghi của khách không được hỏng theo, và việc đọc chọn phía an toàn.",
            "- Dữ liệu trong store phải tự hết hạn, nhưng không sớm hơn lúc còn cần tới.",
          ],
          given: cs`public enum Target { Primary, Replica }
public enum ReadKind { Normal, Critical }

public interface ISharedStore
{
    Task<long?> GetAsync(string key);
    /// <summary>Ghi đè giá trị cũ.</summary>
    Task SetAsync(string key, long value, TimeSpan timeToLive);
    /// <summary>Chỉ ghi khi giá trị mới lớn hơn giá trị đang có. Nguyên tử, giống một script Lua trong Redis.</summary>
    Task SetMaxAsync(string key, long value, TimeSpan timeToLive);
}

public sealed record ReplicaStatus(bool Online, long ReplayedLsn, TimeSpan Lag);

public interface IReplicaMonitor { ReplicaStatus Current { get; } }
`,
          starter: cs`public sealed class ReadRouter(ISharedStore store, IReplicaMonitor replica)
{
    public static readonly TimeSpan MaxLag = TimeSpan.FromSeconds(10);

    private readonly Dictionary<string, DateTime> _lastWrite = new();

    public Task RecordWriteAsync(string userId, long lsn)
    {
        _lastWrite[userId] = DateTime.UtcNow;
        return Task.CompletedTask;
    }

    public Task<Target> ChooseAsync(string? userId, ReadKind kind)
    {
        var recent = userId is not null && _lastWrite.TryGetValue(userId, out var at) && DateTime.UtcNow - at < TimeSpan.FromSeconds(5);
        return Task.FromResult(recent ? Target.Primary : Target.Replica);
    }
}
`,
          tests: cs`var healthy = TimeSpan.FromMilliseconds(20);

Lab.Check("Sửa ở instance A, đọc ở instance B vẫn thấy bản mới",
    "Dictionary trong RAM chỉ instance đó biết. Load balancer đưa request sau sang máy khác là mất dấu. Ghi vào store dùng chung.",
    async () =>
    {
        var c = new Cluster();
        var a = new ReadRouter(c.Store, c); var b = new ReadRouter(c.Store, c);
        await c.WriteAsync(a, "an", "12 Lê Lợi"); c.ReplicateAll();
        await c.WriteAsync(a, "an", "99 Trần Phú");
        Expect.Equal("99 Trần Phú", await c.ReadAsync(b, "an", "an"), "địa chỉ an đọc được ở instance B");
    });

Lab.Check("Replica theo kịp thì trả tải về replica",
    "So vị trí WAL chính xác hơn đồng hồ: trễ 5 ms thì chỉ giữ ở primary 5 ms. Bằng đúng vị trí cũng là đã theo kịp.",
    async () =>
    {
        var c = new Cluster(); var r = new ReadRouter(c.Store, c);
        await c.WriteAsync(r, "an", "12 Lê Lợi");
        Expect.Equal(Target.Primary, await r.ChooseAsync("an", ReadKind.Normal), "khi replica chưa phát lại tới lần ghi");
        c.ReplicateAll();
        Expect.Equal(Target.Replica, await r.ChooseAsync("an", ReadKind.Normal), "khi replica đã phát lại tới đúng lần ghi");
    });

Lab.Check("Người khác vẫn đọc replica",
    "Đưa mọi người về primary vì một người vừa ghi thì replica không còn tác dụng gì.",
    async () =>
    {
        var c = new Cluster(); var r = new ReadRouter(c.Store, c);
        await c.WriteAsync(r, "an", "12 Lê Lợi");
        for (var i = 0; i < 200; i++) Expect.Equal(Target.Replica, await r.ChooseAsync("khach-" + i, ReadKind.Normal), "khách " + i);
        Expect.Equal(Target.Replica, await r.ChooseAsync(null, ReadKind.Normal), "khách chưa đăng nhập");
    });

Lab.Check("Luồng đặt hàng luôn đọc primary",
    "Đọc để rồi ghi thì không được dựa vào dữ liệu có thể cũ, bất kể ai vừa sửa gì.",
    async () =>
    {
        var c = new Cluster(); var r = new ReadRouter(c.Store, c);
        c.ReplicateAll();
        Expect.Equal(Target.Primary, await r.ChooseAsync("an", ReadKind.Critical), "đọc Critical");
        c.Store.Down = true;
        Expect.Equal(Target.Primary, await r.ChooseAsync(null, ReadKind.Critical), "đọc Critical khi store lỗi");
    });

Lab.Check("Hai lần ghi báo về ngược thứ tự",
    "Hai instance cùng ghi nhớ cho một người, lần ghi cũ tới store sau cùng. Ghi đè làm vị trí lùi lại và khách thấy dữ liệu cũ. Phải giữ giá trị lớn hơn.",
    async () =>
    {
        var c = new Cluster(); var a = new ReadRouter(c.Store, c); var b = new ReadRouter(c.Store, c);
        await b.RecordWriteAsync("an", 2_000);
        await a.RecordWriteAsync("an", 1_000);
        c.Set(new(true, 1_500, healthy));
        Expect.Equal(Target.Primary, await a.ChooseAsync("an", ReadKind.Normal), "replica mới tới 1.500, lần ghi cuối ở 2.000");
    });

Lab.Check("Replica chết hoặc trễ quá 10 giây thì về primary",
    "Không ai vừa ghi thì vẫn không nên đọc dữ liệu cũ nửa phút, và càng không nên gửi query tới một máy đã chết.",
    async () =>
    {
        var c = new Cluster(); var r = new ReadRouter(c.Store, c);
        c.Set(new(false, 9_999, healthy));
        Expect.Equal(Target.Primary, await r.ChooseAsync("binh", ReadKind.Normal), "replica mất kết nối");
        c.Set(new(true, 9_999, TimeSpan.FromSeconds(11)));
        Expect.Equal(Target.Primary, await r.ChooseAsync(null, ReadKind.Normal), "replica trễ 11 giây");
        c.Set(new(true, 9_999, TimeSpan.FromSeconds(9)));
        Expect.Equal(Target.Replica, await r.ChooseAsync("binh", ReadKind.Normal), "replica trễ 9 giây, người này không vừa ghi");
    });

Lab.Check("Store lỗi: ghi vẫn xong, đọc chọn phía an toàn",
    "Khách đã đổi địa chỉ thành công, không thể báo lỗi vì Redis chết. Còn khi không biết ai vừa ghi thì đọc primary.",
    async () =>
    {
        var c = new Cluster(); var r = new ReadRouter(c.Store, c);
        c.Store.Down = true;
        await r.RecordWriteAsync("an", 5_000);
        Expect.Equal(Target.Primary, await r.ChooseAsync("an", ReadKind.Normal), "đọc khi store lỗi");
    });

Lab.Check("Có hạn dùng, và hạn dài hơn MaxLag",
    "Không có hạn thì store phình theo số người dùng. Hạn ngắn hơn MaxLag thì dấu vết biến mất trong khi replica còn được phép trễ như vậy.",
    async () =>
    {
        var c = new Cluster(); var r = new ReadRouter(c.Store, c);
        await r.RecordWriteAsync("an", 5_000);
        Expect.True(c.Store.LastTtl is not null, "Chưa ghi gì vào store");
        Expect.True(c.Store.LastTtl > ReadRouter.MaxLag, $"Hạn dùng {c.Store.LastTtl} không dài hơn MaxLag");
        Expect.True(c.Store.LastTtl <= TimeSpan.FromHours(1), $"Hạn dùng {c.Store.LastTtl} quá dài cho một dấu vết tạm");
    });

Lab.Done();

sealed class FakeStore : ISharedStore
{
    readonly Dictionary<string, long> _data = new();
    public bool Down { get; set; }
    public TimeSpan? LastTtl { get; private set; }
    void Check() { if (Down) throw new IOException("không kết nối được store"); }
    public Task<long?> GetAsync(string key) { Check(); return Task.FromResult(_data.TryGetValue(key, out var v) ? v : (long?)null); }
    public Task SetAsync(string key, long value, TimeSpan ttl) { Check(); _data[key] = value; LastTtl = ttl; return Task.CompletedTask; }
    public Task SetMaxAsync(string key, long value, TimeSpan ttl) { Check(); _data[key] = Math.Max(value, _data.GetValueOrDefault(key, long.MinValue)); LastTtl = ttl; return Task.CompletedTask; }
}

// Primary và replica thật tới mức đủ dùng: replica chỉ có dữ liệu khi được phát lại
sealed class Cluster : IReplicaMonitor
{
    readonly Dictionary<string, string> _primary = new(), _replica = new();
    long _lsn = 1_000;
    public FakeStore Store { get; } = new();
    public ReplicaStatus Current { get; private set; } = new(true, 1_000, TimeSpan.FromMilliseconds(20));
    public void Set(ReplicaStatus s) => Current = s;
    public async Task WriteAsync(ReadRouter router, string user, string address) { _primary[user] = address; _lsn += 100; await router.RecordWriteAsync(user, _lsn); }
    public void ReplicateAll() { foreach (var (k, v) in _primary) _replica[k] = v; Current = new(true, _lsn, TimeSpan.FromMilliseconds(20)); }
    public async Task<string?> ReadAsync(ReadRouter router, string who, string profile) =>
        (await router.ChooseAsync(who, ReadKind.Normal) == Target.Primary ? _primary : _replica).GetValueOrDefault(profile);
}
`,
          solution: cs`public sealed class ReadRouter(ISharedStore store, IReplicaMonitor replica)
{
    public static readonly TimeSpan MaxLag = TimeSpan.FromSeconds(10);

    // Quá MaxLag thì ai cũng đọc primary, nên dấu vết chỉ cần sống lâu hơn mức đó
    private static readonly TimeSpan MarkLifetime = MaxLag * 6;

    public async Task RecordWriteAsync(string userId, long lsn)
    {
        try
        {
            await store.SetMaxAsync(Key(userId), lsn, MarkLifetime);
        }
        catch (Exception)
        {
            // Lần ghi của khách đã commit. Chỗ này nên tăng một metric để biết store đang lỗi.
        }
    }

    public async Task<Target> ChooseAsync(string? userId, ReadKind kind)
    {
        if (kind == ReadKind.Critical) return Target.Primary;

        var status = replica.Current;
        if (!status.Online || status.Lag > MaxLag) return Target.Primary;
        if (userId is null) return Target.Replica;

        long? lastWrite;
        try { lastWrite = await store.GetAsync(Key(userId)); }
        catch (Exception) { return Target.Primary; }

        return lastWrite is null || status.ReplayedLsn >= lastWrite ? Target.Replica : Target.Primary;
    }

    private static string Key(string userId) => "last-write:" + userId;
}
`,
          hints: [
            "Giá trị cần nhớ là `lsn` của lần ghi, không phải giờ. Điều kiện đọc replica: `ReplayedLsn >= lsn đã nhớ`. Xếp các luật theo thứ tự: Critical, tình trạng replica, chưa đăng nhập, rồi mới hỏi store.",
          ],
          debrief: "Còn một khe hở: store lỗi lúc ghi nhớ rồi hồi phục ngay trước lúc đọc, khi đó không ai biết khách vừa ghi. Để client mang `lsn` trong cookie thì khe này đóng lại. Cũng nên tính trước: khi replica chết, primary có chịu nổi toàn bộ tải đọc không? Nếu không, luật “về primary hết” cần kèm giới hạn tải cho các màn hình phụ.",
        },
      ],
      recall: [
        {
          q: "Sau khi ghi, hệ thống cho người đó đọc primary trong 5 giây. Hôm nay có đợt nhập dữ liệu, replica trễ 40 giây. Người dùng thấy gì?",
          options: [
            { t: "Dữ liệu mới trong 5 giây đầu, rồi quay về dữ liệu cũ", ok: true, why: "Đây là kiểu lỗi khó hiểu nhất với người dùng: thứ vừa lưu xong hiện ra rồi biến mất. So vị trí WAL thì không bị." },
            { t: "Dữ liệu cũ ngay từ đầu cho tới khi replica theo kịp", why: "Trong 5 giây đầu họ đọc primary nên thấy bản mới. Rắc rối đến sau đó." },
            { t: "Dữ liệu mới liên tục, vì cửa sổ được gia hạn mỗi lần đọc", why: "Cửa sổ tính từ lần ghi. Đọc không kéo dài nó." },
            { t: "Lỗi vì replica từ chối query khi đang trễ", why: "Replica trễ vẫn trả lời bình thường, chỉ là bằng dữ liệu cũ." },
          ],
        },
        {
          q: "Câu đọc nào **không** nên đưa sang replica, dù người dùng chưa ghi gì?",
          options: [
            { t: "Đọc số lượt còn lại của mã giảm giá trước khi áp dụng", ok: true, why: "Đọc để quyết định ghi. Dữ liệu trễ vài trăm mili giây là đủ để phát vượt số lượt." },
            { t: "Đếm số bài viết trong từng chuyên mục", why: "Lệch vài giây không ai nhận ra." },
            { t: "Danh sách sản phẩm trang chủ cho khách chưa đăng nhập", why: "Thường còn được cache vài phút. Độ trễ của replica nhỏ hơn nhiều." },
            { t: "Báo cáo doanh thu của tháng trước", why: "Dữ liệu đã đóng, và query nặng thì càng nên tránh primary." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-senior-efcore",
    title: "API lịch sử đơn hàng lớn",
    goal: "Đưa trang lịch sử đơn hàng từ OFFSET và N+1 về một câu SQL dùng keyset, có index đi kèm, và triển khai được trên bảng lớn đang chạy.",
    master: ["M1", "M2", "M3"],
    minutes: 60,
    brief: ["Bảng `Orders` có 200 triệu dòng. Khách mua nhiều mở lịch sử đơn thì mỗi trang mất vài giây, và đôi khi thấy một đơn hai lần.", "Phần 1 viết câu SQL cho một trang. Phần 2 đọc số đo và lên kế hoạch triển khai."],
    parts: [
      {
        type: "sql",
        title: "Một trang lịch sử bằng một câu SQL",
        minutes: 30,
        brief: [
          "Khách 7 vừa xem tới đơn `Id = 205`, đặt lúc `2026-09-10 10:00:00.120`. Viết câu lấy **3 đơn kế tiếp**, cũ hơn, theo thứ tự mới nhất trước.",
          "- Trả về `Id`, `CreatedAt`, `Total`, `ItemCount` (số dòng hàng của đơn, có thể bằng 0).",
          "- Các đơn trùng thời điểm sắp theo `Id` giảm dần, không sót và không lặp.",
          "- Không dùng `OFFSET`, không đọc hết bảng, không phải sắp xếp lại kết quả.",
        ],
        schema: sql`CREATE TABLE Orders (
    Id         INTEGER PRIMARY KEY,
    CustomerId INTEGER NOT NULL,
    CreatedAt  TEXT NOT NULL,
    Total      INTEGER NOT NULL
);
CREATE TABLE OrderLines (
    Id      INTEGER PRIMARY KEY,
    OrderId INTEGER NOT NULL,
    Name    TEXT NOT NULL
);
CREATE INDEX IX_Orders_Customer ON Orders (CustomerId, CreatedAt DESC, Id DESC);
CREATE INDEX IX_OrderLines_Order ON OrderLines (OrderId);`,
        datasets: [
          {
            name: "Vừa có đơn mới chen vào",
            why: "Trang trước hiển thị 3 đơn, sau đó khách đặt thêm đơn 300. `OFFSET 3` lấy lại đơn 205. Keyset bắt đầu từ đơn cuối đã xem nên không lệch. Đơn 201 không có dòng hàng nào vẫn phải hiện, với `ItemCount` bằng 0.",
            sql: sql`INSERT INTO Orders VALUES
 (300,7,'2026-09-12 09:00:00.000',10),(207,7,'2026-09-11 08:00:00.000',20),(206,7,'2026-09-10 12:00:00.000',30),
 (205,7,'2026-09-10 10:00:00.120',40),(203,7,'2026-09-09 10:00:00.000',50),(201,7,'2026-09-08 10:00:00.000',60),
 (200,7,'2026-09-07 10:00:00.000',70),(199,7,'2026-09-06 10:00:00.000',80),(204,8,'2026-09-09 11:00:00.000',90);
INSERT INTO OrderLines VALUES (1,203,'Bút'),(2,203,'Vở'),(3,200,'Thước'),(4,204,'Cặp'),(5,205,'Kéo');`,
          },
          {
            name: "Nhiều đơn trùng thời điểm",
            why: "Đơn nhập hàng loạt có cùng `CreatedAt`. Chỉ so `CreatedAt <` thì mất đơn 204 và 202. Đơn 210 cũ hơn nhưng Id lớn hơn, nên lọc theo `Id < 205` một mình cũng sai.",
            sql: sql`INSERT INTO Orders VALUES
 (206,7,'2026-09-10 10:00:00.120',10),(205,7,'2026-09-10 10:00:00.120',20),(204,7,'2026-09-10 10:00:00.120',30),
 (202,7,'2026-09-10 10:00:00.120',40),(210,7,'2026-09-10 10:00:00.110',50),(201,7,'2026-09-01 10:00:00.000',60);
INSERT INTO OrderLines VALUES (1,204,'Bút'),(2,210,'Vở'),(3,210,'Thước'),(4,210,'Cặp');`,
          },
          {
            name: "Đã hết đơn cũ",
            why: "Không còn đơn nào cũ hơn thì trả về rỗng, không lấy nhầm đơn của khách khác.",
            sql: sql`INSERT INTO Orders VALUES (205,7,'2026-09-10 10:00:00.120',10),(100,8,'2026-09-01 10:00:00.000',20);`,
          },
        ],
        ordered: true,
        plans: [
          {
            name: "Đi thẳng theo index, không sắp xếp lại",
            why: "Index đã có thứ tự khách, thời điểm, Id. Plan còn `TEMP B-TREE` nghĩa là database phải gom rồi sắp xếp. Đếm dòng hàng bằng truy vấn con cho từng đơn trong trang thì không cần `GROUP BY` trên cả lịch sử.",
            must: ["USING INDEX IX_Orders_Customer"],
            mustNot: ["SCAN Orders", "SCAN OrderLines", "TEMP B-TREE"],
          },
        ],
        rules: [
          { name: "Không dùng OFFSET", why: "OFFSET vẫn phải đi qua mọi dòng bị bỏ, và lệch trang khi có đơn mới.", test: (a) => !/\boffset\b/i.test(a) || "Câu SQL còn OFFSET" },
        ],
        starter: sql`SELECT o.Id, o.CreatedAt, o.Total, COUNT(*) AS ItemCount
FROM Orders o
JOIN OrderLines l ON l.OrderId = o.Id
WHERE o.CustomerId = 7
GROUP BY o.Id, o.CreatedAt, o.Total
ORDER BY o.CreatedAt DESC
LIMIT 3 OFFSET 3;
`,
        solution: sql`SELECT o.Id, o.CreatedAt, o.Total,
       (SELECT COUNT(*) FROM OrderLines l WHERE l.OrderId = o.Id) AS ItemCount
FROM Orders o
WHERE o.CustomerId = 7
  AND (o.CreatedAt, o.Id) < ('2026-09-10 10:00:00.120', 205)
ORDER BY o.CreatedAt DESC, o.Id DESC
LIMIT 3;
`,
        hints: ["So cả cặp `(CreatedAt, Id)` với đơn cuối đã xem. Số dòng hàng đếm bằng truy vấn con trong SELECT, để `LIMIT` chỉ phải đụng 3 đơn."],
        debrief: "SQL Server không có phép so sánh cặp cột, nên viết `CreatedAt < @c OR (CreatedAt = @c AND Id < @id)`, thêm `CreatedAt <= @c` để plan seek được. API nên đọc dư một dòng để biết còn trang sau hay không.",
      },
      {
        type: "steps",
        title: "Đọc số đo và lên kế hoạch triển khai",
        minutes: 30,
        brief: ["Đây là số đo dựng của endpoint cũ trên SQL Server, trang 2.001 của một khách bán sỉ, mỗi trang 20 đơn."],
        code: {
          lang: "text",
          text: `ORDER BY CreatedAt DESC OFFSET 40000 ROWS FETCH NEXT 20 ROWS ONLY
Index Seek IX_Orders_CustomerId   Actual Rows: 40020
Key Lookup PK_Orders              Actual Executions: 40020
Sort                              Actual Rows: 20
logical reads: 160000   số câu SQL cho mỗi request: 21`,
        },
        steps: [
          { kind: "number", q: "Request này đọc bao nhiêu MB từ buffer pool? Mỗi trang 8 KB, 1 MB = 1.024 KB.", answer: 1250, unit: "MB", traps: [{ value: 160000, why: "Đó là số trang. Nhân 8 KB rồi đổi sang MB." }, { value: 1280000, why: "Đó là KB. Chia thêm 1.024 để ra MB." }], why: "160.000 × 8 KB = 1.280.000 KB, chia 1.024 được 1.250 MB, chỉ để hiện 20 đơn." },
          {
            kind: "one",
            q: "21 câu SQL cho mỗi request đến từ đâu?",
            options: [
              { t: "Một câu lấy trang, rồi mỗi đơn thêm một câu đếm dòng hàng", ok: true, why: "1 + 20 = 21, đúng dấu hiệu N+1. Đưa phép đếm vào `Select` để EF Core sinh một câu." },
              { t: "Mỗi lần Key Lookup được tính là một câu SQL riêng biệt", why: "Key Lookup là bước bên trong một câu. Nếu tính vậy thì phải là hơn 40.000." },
              { t: "EF Core tự chia câu OFFSET lớn thành nhiều câu nhỏ hơn", why: "EF Core không chia OFFSET. Một `Skip/Take` sinh một câu." },
            ],
          },
          {
            kind: "order",
            q: "Sắp xếp các bước đưa keyset lên production mà client cũ không hỏng.",
            items: [
              { t: "Tạo index (CustomerId, CreatedAt DESC, Id DESC) ở chế độ online", why: "Query mới dựa vào index này, nên nó phải có trước." },
              { t: "Thêm tham số cursor, vẫn giữ tham số page cũ", why: "Cần index đã sẵn sàng. Client cũ vẫn chạy như trước." },
              { t: "Chuyển web và app sang dùng cursor", why: "Chỉ chuyển được khi API đã nhận cursor." },
              { t: "Đo tới khi không còn ai gọi tham số page", why: "App cũ trên điện thoại có thể còn gọi nhiều tuần sau." },
              { t: "Gỡ tham số page và index cũ không còn dùng", why: "Bước khó quay lại nhất, nên làm sau khi có số đo." },
            ],
            why: "Thêm trước, chuyển sau, gỡ cuối cùng. Mỗi bước đều quay lui được mà không làm hỏng client đang chạy.",
          },
          {
            kind: "one",
            q: "PM muốn vẫn nhảy được tới “trang 37”. Đề xuất nào hợp lý nhất?",
            options: [
              { t: "Hỏi nhu cầu thật, rồi cho lọc theo tháng kết hợp keyset", ok: true, why: "Người ta nhảy trang để tìm một đơn cũ. Lọc theo thời gian đưa họ tới nơi nhanh hơn và vẫn dùng index." },
              { t: "Giữ OFFSET cho mọi khách và tăng thêm CPU cho database", why: "Chi phí tăng theo số trang, nên CPU chỉ dời ngày sập lại." },
              { t: "Để client gọi cursor liên tiếp 36 lần rồi hiện trang 37", why: "Vẫn đọc đủ 36 trang, lại thêm 36 lượt gọi mạng." },
            ],
          },
        ],
        debrief: "Ba lỗi cộng dồn: OFFSET sâu, index thiếu cột gây Key Lookup, và N+1. Sửa một lỗi thì hai lỗi kia vẫn còn. Sau khi triển khai, đo lại logical reads và số câu SQL của đúng khách bán sỉ này.",
      },
    ],
  },
};
