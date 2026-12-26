const sql = String.raw;
const cs = String.raw;

// Schema dùng chung cho cả bốn báo cáo của mini project
const SALES = sql`CREATE TABLE Customers (Id INTEGER PRIMARY KEY, Name TEXT NOT NULL);
CREATE TABLE Products (Id INTEGER PRIMARY KEY, Name TEXT NOT NULL, Stock INTEGER NOT NULL);

-- CustomerId là NULL khi khách mua tại quầy. Status: 'new', 'paid', 'cancelled'
CREATE TABLE Orders (
    Id         INTEGER PRIMARY KEY,
    CustomerId INTEGER NULL,
    Status     TEXT NOT NULL,
    CreatedAt  TEXT NOT NULL      -- dạng 2026-07-15 09:30:00
);

-- ProductId là NULL với dòng phí (ship, gói quà)
CREATE TABLE OrderLines (
    Id        INTEGER PRIMARY KEY,
    OrderId   INTEGER NOT NULL,
    ProductId INTEGER NULL,
    Quantity  INTEGER NOT NULL,
    UnitPrice INTEGER NOT NULL
);

-- Một đơn có thể thu nhiều lần. Hoàn tiền là một dòng có Amount âm
CREATE TABLE Payments (Id INTEGER PRIMARY KEY, OrderId INTEGER NOT NULL, Amount INTEGER NOT NULL);`;

export default {
  level: "fresher",
  topic: "sql",
  goal: "Viết câu truy vấn nhiều bảng cho ra số liệu đúng cả khi dữ liệu có NULL, bị trùng hoặc rỗng. Đọc execution plan để biết index có được dùng không, và không để input của người dùng chạy như SQL.",
  before: [
    "Viết được `SELECT … FROM … WHERE … ORDER BY` trên một bảng. Chưa quen thì làm bài 1 đến 4 của SQLBolt, link ở cuối phần nền.",
    "Đọc được `Where`, `Select`, `OrderBy` của LINQ và biết `IQueryable` được dịch thành SQL (module LINQ & Collections).",
    "Chạy được một method `async` có `await` (module Async / Threading).",
  ],
  primer: {
    title: "Nền cần có: JOIN, GROUP BY, NULL, index và transaction",
    sections: [
      {
        h: "JOIN ghép dòng, không ghép bảng",
        p: [
          "`JOIN` lấy từng dòng của bảng trái, tìm **mọi** dòng bên phải thỏa điều kiện `ON`, rồi tạo một dòng kết quả cho mỗi cặp. Một khách có 3 đơn thì khách đó xuất hiện 3 lần.",
          "`INNER JOIN` bỏ dòng bên trái không ghép được với ai. `LEFT JOIN` giữ lại dòng đó và điền NULL vào mọi cột của bảng phải.",
        ],
        table: {
          head: ["Khách An có 2 đơn, Bình có 0 đơn", "Số dòng của An", "Số dòng của Bình"],
          rows: [
            ["`Customers INNER JOIN Orders`", "2", "0"],
            ["`Customers LEFT JOIN Orders`", "2", "1, cột của Orders là NULL"],
          ],
        },
        after: ["Lỗi hay gặp: nối đơn hàng với cả dòng hàng lẫn phiếu thu. Đơn có 2 dòng hàng và 3 phiếu thu sinh ra 6 dòng, nên `SUM` tiền thu bị cộng gấp đôi. Hãy cộng riêng từng bảng con trong một CTE (`WITH ten AS (SELECT …)`) rồi mới nối."],
      },
      {
        h: "Database tính theo thứ tự nào",
        p: [
          "Bạn viết `SELECT` trước nhưng về logic nó chạy gần cuối: `FROM` và `JOIN`, `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `ORDER BY`. Nhiều lỗi trong module này đến từ việc quên thứ tự đó.",
          "`GROUP BY` gộp các dòng cùng khóa thành một dòng. `WHERE` lọc từng dòng trước khi gộp, `HAVING` lọc nhóm sau khi gộp. Vì vậy “khách có từ 2 đơn” phải viết bằng `HAVING COUNT(*) >= 2`.",
        ],
        code: sql`SELECT c.Id, c.Name, COUNT(*) AS OrderCount
FROM Customers c
JOIN Orders o ON o.CustomerId = c.Id
WHERE o.Status = 'paid'        -- lọc từng đơn
GROUP BY c.Id, c.Name
HAVING COUNT(*) >= 2;          -- lọc từng khách`,
        lang: "sql",
        after: ["Gộp theo `Id`, đừng chỉ gộp theo tên. Hai khách cùng tên sẽ bị cộng chung thành một người."],
      },
      {
        h: "NULL nghĩa là không biết",
        p: [
          "NULL không phải số 0, cũng không phải chuỗi rỗng. So sánh bất cứ thứ gì với NULL cho kết quả UNKNOWN, và `WHERE` chỉ giữ dòng TRUE. Muốn tìm NULL phải viết `IS NULL`.",
          "Các hàm gộp bỏ qua NULL: `SUM`, `AVG`, `COUNT(cot)`. Riêng `COUNT(*)` đếm dòng nên không quan tâm cột nào NULL. `COALESCE(x, 0)` trả về giá trị đầu tiên khác NULL, dùng để đổi NULL thành 0.",
        ],
      },
      {
        h: "Index là danh sách đã sắp sẵn",
        p: [
          "Index trên `CreatedAt` giống mục lục cuối sách: các giá trị được sắp theo thứ tự, kèm chỗ tìm ra dòng gốc. Database nhảy thẳng tới đoạn cần đọc (**seek**, SQLite ghi là `SEARCH`) thay vì đọc hết bảng (**scan**, SQLite ghi là `SCAN`).",
          "Index nhiều cột sắp theo cột đầu trước, rồi tới cột sau, giống danh bạ sắp theo họ rồi tới tên. Index `(CustomerId, CreatedAt)` tìm nhanh “đơn của khách 7 trong quý 3” và trả ra sẵn thứ tự thời gian. Nó không giúp gì nhiều cho câu chỉ lọc theo `CreatedAt`.",
          "Mỗi index làm `INSERT`, `UPDATE`, `DELETE` chậm hơn một chút vì phải cập nhật thêm một danh sách. Tạo index cho câu truy vấn có thật, đừng tạo để phòng xa.",
        ],
      },
      {
        h: "Transaction: tất cả hoặc không gì cả",
        p: [
          "Chuyển tiền gồm hai lệnh: trừ bên này, cộng bên kia. Mất điện ở giữa thì tiền biến mất. Đặt cả hai trong một transaction: `COMMIT` ghi nhận tất cả, `ROLLBACK` hoặc sự cố trước đó thì coi như chưa làm gì.",
        ],
        code: sql`BEGIN TRANSACTION;
UPDATE Accounts SET Balance = Balance - 100 WHERE Id = 1 AND Balance >= 100;
-- Kiểm số dòng bị ảnh hưởng: 0 dòng nghĩa là không đủ tiền, phải ROLLBACK
UPDATE Accounts SET Balance = Balance + 100 WHERE Id = 2;
COMMIT;`,
        lang: "sql",
      },
      {
        h: "Transaction không tự chống hai người cùng sửa",
        p: [
          "Mức cách ly mặc định của SQL Server và PostgreSQL là **READ COMMITTED**: bạn chỉ thấy dữ liệu người khác đã commit. Nhưng giữa hai câu lệnh của bạn, người khác vẫn có thể commit thay đổi.",
          "Ví dụ kho còn 1 cái. Hai transaction cùng `SELECT Stock`, cùng thấy 1, cùng trừ, và bạn bán ra 2 cái. Cách tránh đơn giản nhất là để điều kiện nằm ngay trong lệnh ghi: `UPDATE Products SET Stock = Stock - 1 WHERE Id = 5 AND Stock >= 1`, rồi xem có bao nhiêu dòng bị ảnh hưởng.",
          "Lệnh ghi khóa dòng cho tới khi transaction kết thúc. Giữ transaction ngắn, không gọi API bên ngoài khi nó đang mở. Chặng Middle đi tiếp từ đúng chỗ này.",
        ],
      },
      {
        h: "SQLite trong bài lab khác SQL Server chỗ nào",
        p: ["Câu bạn viết chạy trên SQLite. Phần lớn cú pháp giống nhau, vài chỗ khác cần nhớ khi mang về dự án:"],
        table: {
          head: ["Việc", "SQLite", "SQL Server"],
          rows: [
            ["Kiểu ngày giờ", "Lưu dạng chữ `2026-09-30 08:00:00`, so sánh như chuỗi", "`datetime2`, `date`"],
            ["Lấy 10 dòng đầu", "`LIMIT 10`", "`TOP (10)` hoặc `OFFSET … FETCH`"],
            ["Xem cách chạy", "`EXPLAIN QUERY PLAN`", "Execution plan trong SSMS, `SET STATISTICS IO ON`"],
            ["Cắt 4 ký tự cuối", "`substr(s, -4)`", "`RIGHT(s, 4)`"],
          ],
        },
      },
    ],
    more: { t: "Luyện SELECT và JOIN cơ bản ngay trên trình duyệt (SQLBolt, tiếng Anh)", u: "https://sqlbolt.com/lesson/select_queries_with_joins" },
  },

  lessons: {
    "f-left-join-where": {
      can: "Viết báo cáo “kể cả người chưa có dữ liệu” mà không mất dòng nào, và chỉ ra được điều kiện nào phải nằm trong `ON`.",
      master: ["M1"],
      minutes: 35,
      sections: [
        {
          h: "Khách biến mất ở bước nào",
          p: [
            "Đi theo thứ tự logic. `LEFT JOIN` chạy trước và giữ đủ 1.200 khách; khách không có đơn nhận một dòng với mọi cột của Orders là NULL. Sau đó `WHERE` xét `NULL >= '2025-01-01'`, kết quả là UNKNOWN, nên dòng bị loại.",
            "Tức là `LEFT JOIN` đã làm đúng việc, rồi `WHERE` xóa đi thứ nó vừa giữ lại. Kết quả giống hệt `INNER JOIN`, và không có lỗi nào được báo.",
          ],
        },
        {
          h: "ON quyết định ghép ai, WHERE quyết định giữ ai",
          table: {
            head: ["Điều kiện về", "Đặt ở", "Ý nghĩa"],
            rows: [
              ["Bảng phải, ví dụ `o.CreatedAt`, `o.Status`", "`ON`", "Chỉ ghép những đơn thỏa điều kiện, khách vẫn còn"],
              ["Bảng trái, ví dụ `c.IsActive = 1`", "`WHERE`", "Bỏ hẳn khách không cần báo cáo"],
              ["“Không ghép được với ai”", "`WHERE o.Id IS NULL`", "Cố ý tìm khách chưa có đơn (anti-join)"],
            ],
          },
          after: ["Đặt nhầm chiều ngược lại cũng sai: để `c.IsActive = 1` trong `ON` thì khách đã nghỉ vẫn hiện ra, chỉ là không có đơn nào đi kèm."],
        },
        {
          h: "Bản vá trông đúng mà vẫn sai",
          p: [
            "Nhiều người chữa bằng `WHERE (o.CreatedAt >= … AND o.CreatedAt < …) OR o.Id IS NULL`. Khách chưa từng mua hiện ra, nên tưởng là xong.",
            "Khách chỉ mua năm 2024 vẫn mất. `LEFT JOIN` ghép được đơn 2024 nên `o.Id` không NULL, mà ngày thì không thỏa. Đưa điều kiện vào `ON` là cách duy nhất ở đây không cần vá thêm. Cách tương đương là lọc Orders trong một CTE trước rồi mới `LEFT JOIN`.",
          ],
        },
        {
          h: "Đếm và cộng trên dòng toàn NULL",
          p: [
            "Khách chưa mua có một dòng, với các cột của Orders là NULL. `SUM(o.Total)` không có gì để cộng nên trả NULL; bọc bằng `COALESCE(SUM(o.Total), 0)`.",
            "`COUNT(*)` đếm dòng nên cho 1. `COUNT(o.Id)` bỏ qua NULL nên cho 0. Sau `LEFT JOIN`, hãy đếm một cột không bao giờ NULL của bảng phải, thường là khóa chính.",
          ],
        },
      ],
      fix: {
        title: "Đưa điều kiện của bảng phải vào ON",
        lang: "sql",
        code: sql`SELECT c.Id, c.Name,
       COALESCE(SUM(o.Total), 0) AS Revenue,
       COUNT(o.Id)               AS OrderCount
FROM Customers c
LEFT JOIN Orders o
       ON o.CustomerId = c.Id
      AND o.CreatedAt >= '2025-01-01'
      AND o.CreatedAt <  '2026-01-01'
GROUP BY c.Id, c.Name;`,
        why: [
          "Tự kiểm rất rẻ: số dòng của báo cáo phải bằng `SELECT COUNT(*) FROM Customers`. Lệch là có chỗ đang lọc mất hoặc nhân đôi khách.",
          "`COALESCE` bọc ngoài `SUM`. Viết `SUM(COALESCE(o.Total, 0))` cũng ra 0 ở đây, vì `LEFT JOIN` luôn để lại ít nhất một dòng cho mỗi khách.",
        ],
      },
      mistakes: [
        { wrong: "Thêm `OR o.Id IS NULL` vào `WHERE` để kéo khách chưa mua trở lại.", right: "Chuyển cả điều kiện vào `ON`. Bản vá vẫn làm mất khách chỉ có đơn ngoài khoảng thời gian." },
        { wrong: "`LEFT JOIN Orders` rồi `INNER JOIN Payments ON p.OrderId = o.Id`.", right: "`INNER JOIN` phía sau cũng loại dòng có `o.Id` NULL. Đã `LEFT JOIN` thì các bảng nối tiếp từ nó thường cũng phải `LEFT JOIN`." },
        { wrong: "`COUNT(*)` để đếm đơn sau `LEFT JOIN`.", right: "`COUNT(o.Id)`. Dòng NULL vẫn là một dòng nên `COUNT(*)` cho 1." },
      ],
      followUp: "Sau `LEFT JOIN`, khách chưa mua vẫn có đúng một dòng, chỉ là mọi cột của Orders đều NULL. `COUNT(*)` đếm số dòng trong nhóm nên ra 1. Sửa thành `COUNT(o.Id)`: `COUNT` trên một cột bỏ qua NULL, nên khách chưa mua ra 0 và khách có 3 đơn vẫn ra 3. Phải chọn cột không bao giờ NULL ở dòng thật, vì vậy khóa chính là lựa chọn an toàn; `COUNT(o.Note)` sẽ đếm thiếu những đơn không có ghi chú.",
      practice: [
        {
          type: "sql",
          title: "Bảng công shipper tháng 9",
          minutes: 18,
          brief: [
            "Kế toán trả lương theo bảng công tháng 9/2026. Vài shipper gọi lên hỏi vì sao không có tên, và có người thiếu chuyến cuối tháng.",
            "Sửa câu truy vấn để trả về đúng bốn cột `Id`, `Name`, `Trips`, `Fees`:",
            "- Mỗi shipper đang làm (`IsActive = 1`) có đúng một dòng, kể cả người không có chuyến nào.",
            "- `Trips` là số chuyến có `Status = 'done'` hoàn thành trong tháng 9/2026, tính theo `DoneAt`.",
            "- `Fees` là tổng `Fee` của các chuyến đó. Phí chưa đối soát thì `Fee` là NULL, tính là 0. Không có chuyến nào thì `Fees` là 0.",
            "Thứ tự dòng không quan trọng. Ngày giờ lưu dạng chữ `2026-09-05 14:20:00` nên so sánh được bằng `<`, `>=`.",
          ],
          schema: sql`CREATE TABLE Shippers (
    Id       INTEGER PRIMARY KEY,
    Name     TEXT NOT NULL,
    IsActive INTEGER NOT NULL
);
CREATE TABLE Deliveries (
    Id        INTEGER PRIMARY KEY,
    ShipperId INTEGER NOT NULL,
    Status    TEXT NOT NULL,       -- 'done', 'failed', 'shipping'
    DoneAt    TEXT NULL,
    Fee       INTEGER NULL
);`,
          datasets: [
            {
              name: "Tháng bình thường, có người không chạy chuyến nào",
              why: "Điều kiện trên `d.Status` và `d.DoneAt` nằm trong `WHERE` sẽ loại mọi shipper không ghép được chuyến nào, vì so sánh với NULL không bao giờ TRUE.",
              sql: sql`INSERT INTO Shippers VALUES (1,'An',1),(2,'Bình',1),(3,'Chi',0),(4,'Dũng',1);
INSERT INTO Deliveries VALUES
 (1,1,'done','2026-09-03 09:10:00',25000),
 (2,1,'done','2026-09-12 16:45:00',30000),
 (3,1,'failed','2026-09-13 10:00:00',25000),
 (4,2,'done','2026-09-20 11:30:00',40000),
 (5,3,'done','2026-09-02 08:00:00',25000);`,
            },
            {
              name: "Người chỉ có chuyến ở tháng khác hoặc chỉ có chuyến hỏng",
              why: "Vá bằng `OR d.Id IS NULL` vẫn mất người này: họ ghép được một chuyến, chỉ là chuyến đó không thỏa điều kiện. Điều kiện phải nằm trong `ON`.",
              sql: sql`INSERT INTO Shippers VALUES (1,'An',1),(2,'Bình',1),(3,'Hà',1);
INSERT INTO Deliveries VALUES
 (1,1,'done','2026-08-31 22:00:00',25000),
 (2,2,'failed','2026-09-10 10:00:00',30000),
 (3,2,'shipping',NULL,30000),
 (4,3,'done','2026-09-10 10:00:00',20000),
 (5,3,'done','2026-10-01 00:00:00',20000);`,
            },
            {
              name: "Chuyến tối 30/9 và phí chưa đối soát",
              why: "`'2026-09-30 21:15:00'` lớn hơn `'2026-09-30'`, nên `<= '2026-09-30'` bỏ mất cả ngày cuối tháng. Dùng khoảng nửa mở: từ đầu tháng 9 tới trước đầu tháng 10.",
              sql: sql`INSERT INTO Shippers VALUES (1,'An',1),(2,'Bình',1);
INSERT INTO Deliveries VALUES
 (1,1,'done','2026-09-01 00:00:00',10000),
 (2,1,'done','2026-09-30 21:15:00',35000),
 (3,2,'done','2026-09-30 08:00:00',NULL);`,
            },
            {
              name: "Hai shipper trùng tên",
              why: "Gộp theo `Name` sẽ cộng chung công của hai người. Gộp theo `Id`.",
              sql: sql`INSERT INTO Shippers VALUES (1,'Tuấn',1),(2,'Tuấn',1);
INSERT INTO Deliveries VALUES
 (1,1,'done','2026-09-05 09:00:00',20000),
 (2,2,'done','2026-09-06 09:00:00',50000),
 (3,2,'done','2026-09-07 09:00:00',50000);`,
            },
            {
              name: "Tháng chưa có chuyến nào",
              why: "Bảng Deliveries rỗng thì báo cáo vẫn phải đủ người, với `Trips` và `Fees` đều là 0. Kiểm lại `COUNT(*)` và `SUM` trên dòng toàn NULL.",
              sql: sql`INSERT INTO Shippers VALUES (1,'An',1),(2,'Bình',1),(3,'Chi',0);`,
            },
          ],
          starter: sql`SELECT s.Id, s.Name, COUNT(*) AS Trips, SUM(d.Fee) AS Fees
FROM Shippers s
LEFT JOIN Deliveries d ON d.ShipperId = s.Id
WHERE s.IsActive = 1
  AND d.Status = 'done'
  AND d.DoneAt >= '2026-09-01' AND d.DoneAt <= '2026-09-30'
GROUP BY s.Id, s.Name;
`,
          solution: sql`SELECT s.Id, s.Name,
       COUNT(d.Id)              AS Trips,
       COALESCE(SUM(d.Fee), 0)  AS Fees
FROM Shippers s
LEFT JOIN Deliveries d
       ON d.ShipperId = s.Id
      AND d.Status = 'done'
      AND d.DoneAt >= '2026-09-01'
      AND d.DoneAt <  '2026-10-01'
WHERE s.IsActive = 1
GROUP BY s.Id, s.Name;
`,
          hints: [
            "Với từng điều kiện trong `WHERE`, hỏi: nó nói về shipper hay về chuyến giao? Điều kiện về chuyến giao đi đâu?",
            "Người không có chuyến nào vẫn có một dòng toàn NULL. `COUNT(*)` và `SUM` cho gì trên dòng đó?",
            "`'2026-09-30 21:15:00' <= '2026-09-30'` là sai. Viết cận trên là `< '2026-10-01'`.",
          ],
          debrief: "Ba lỗi trong câu gốc đều không báo gì, chỉ cho số sai. Thói quen đáng giữ: trước khi gửi một báo cáo, so số dòng với bảng gốc, và chọn một người bạn biết chắc số liệu để đối chiếu tay. Trên SQL Server, câu này chạy nguyên như vậy với cột `datetime2`.",
        },
      ],
      recall: [
        {
          q: "Bảng Customers có 100 khách, trong đó 20 khách có `IsActive = 0`. Câu này trả về bao nhiêu khách khác nhau?",
          code: sql`SELECT DISTINCT c.Id
FROM Customers c
LEFT JOIN Orders o ON o.CustomerId = c.Id AND c.IsActive = 1;`,
          options: [
            { t: "100", ok: true, why: "`LEFT JOIN` giữ mọi dòng bảng trái dù `ON` có thỏa hay không. Điều kiện `c.IsActive = 1` trong `ON` chỉ làm 20 khách kia không ghép được đơn nào." },
            { t: "80", why: "Muốn vậy phải đặt `c.IsActive = 1` trong `WHERE`. `ON` của `LEFT JOIN` không loại được dòng bảng trái." },
            { t: "Chỉ những khách có đơn", why: "Đó là kết quả của `INNER JOIN`." },
            { t: "Lỗi cú pháp", why: "`ON` nhận mọi biểu thức điều kiện, kể cả chỉ nói về bảng trái." },
          ],
        },
        {
          q: "Báo cáo cần mọi khách, kèm tổng tiền đã thu nếu có. Câu sau bị thiếu khách. Vì sao?",
          code: sql`SELECT c.Id, SUM(p.Amount) AS Paid
FROM Customers c
LEFT JOIN Orders o ON o.CustomerId = c.Id
JOIN Payments p ON p.OrderId = o.Id
GROUP BY c.Id;`,
          options: [
            { t: "`JOIN Payments` loại dòng có `o.Id` là NULL, nên khách chưa có đơn bị mất", ok: true, why: "`JOIN` không ghi gì là `INNER JOIN`. Nó đòi `p.OrderId = o.Id` phải TRUE, mà `o.Id` của khách chưa mua là NULL." },
            { t: "`GROUP BY c.Id` gộp các khách không có đơn vào chung một nhóm NULL", why: "Gộp theo `c.Id`, cột này của bảng trái nên không bao giờ NULL. Mỗi khách một nhóm." },
            { t: "`SUM(p.Amount)` trả NULL nên dòng của khách chưa mua bị ẩn đi", why: "`SUM` ra NULL thì dòng vẫn còn, chỉ có ô đó là NULL." },
            { t: "`LEFT JOIN Orders` cần thêm điều kiện `o.Id IS NOT NULL` trong `ON`", why: "`LEFT JOIN` này không có vấn đề gì. Thêm điều kiện đó không thay đổi kết quả." },
          ],
        },
      ],
    },

    "f-not-in-null": {
      can: "Viết câu “những ai không có trong danh sách kia” cho kết quả đúng kể cả khi dữ liệu có NULL và có dòng trùng.",
      master: ["M1"],
      minutes: 35,
      sections: [
        {
          h: "Ba giá trị, không phải hai",
          p: [
            "Điều kiện trong SQL có ba kết quả: TRUE, FALSE và UNKNOWN. So sánh với NULL luôn cho UNKNOWN, kể cả `NULL = NULL`. `WHERE` chỉ giữ dòng TRUE.",
            "Vì vậy `WHERE ManagerId = NULL` không bao giờ trả dòng nào, dù bảng đầy NULL. Tìm CEO phải viết `WHERE ManagerId IS NULL`.",
          ],
        },
        {
          h: "Một NULL làm hỏng cả NOT IN",
          p: [
            "Database hiểu `Id NOT IN (1, 2, NULL)` là `Id <> 1 AND Id <> 2 AND Id <> NULL`. Vế cuối luôn UNKNOWN. `TRUE AND UNKNOWN` là UNKNOWN, `FALSE AND UNKNOWN` là FALSE, nên cả biểu thức không bao giờ TRUE.",
            "Đó là lý do thêm một CEO có `ManagerId` NULL thì 460 nhân viên biến mất khỏi kết quả. Dữ liệu mẫu của bạn thường không có NULL, nên lỗi chỉ lộ ra trên production.",
          ],
          table: {
            head: ["Biểu thức", "Khi danh sách có NULL", "Hậu quả"],
            rows: [
              ["`x IN (1, NULL)`", "TRUE nếu x = 1, còn lại UNKNOWN", "Vẫn ra đúng dòng cần"],
              ["`x NOT IN (1, NULL)`", "FALSE nếu x = 1, còn lại UNKNOWN", "Luôn rỗng"],
              ["`NOT EXISTS (… WHERE m.ManagerId = e.Id)`", "Dòng NULL đơn giản là không khớp", "Đúng"],
            ],
          },
        },
        {
          h: "Cùng một bẫy ở phép khác",
          p: [
            "`WHERE Status <> 'closed'` cũng bỏ mất mọi dòng có `Status` là NULL, vì `NULL <> 'closed'` là UNKNOWN. Nếu “chưa có trạng thái” vẫn tính là chưa đóng, phải nói ra: `WHERE Status <> 'closed' OR Status IS NULL`.",
            "Mỗi lần dùng `<>` hay `NOT` trên một cột cho phép NULL, hãy hỏi: dòng NULL nên được giữ hay bỏ? Đây là câu hỏi nghiệp vụ, database không trả lời thay bạn được.",
          ],
        },
        {
          h: "Có tồn tại hay không thì dùng EXISTS",
          p: [
            "“Khách đã từng mua” viết bằng `JOIN Orders` sẽ lặp khách theo số đơn. `EXISTS` chỉ trả lời có hoặc không, dừng ngay khi thấy dòng đầu tiên, và không nhân dòng.",
            "Thêm `DISTINCT` cũng hết trùng, nhưng database đã ghép và phải khử trùng cả đống dòng thừa. Nếu bạn không lấy cột nào của bảng kia, câu hỏi thật của bạn là `EXISTS`.",
          ],
        },
      ],
      fix: {
        title: "Ba cách viết đúng cho “không quản lý ai”",
        lang: "sql",
        code: sql`-- Nên dùng: đọc đúng như câu hỏi, không sợ NULL
SELECT e.Id, e.Name
FROM Employees e
WHERE NOT EXISTS (SELECT 1 FROM Employees m WHERE m.ManagerId = e.Id);

-- Giữ NOT IN thì phải tự lọc NULL
WHERE Id NOT IN (SELECT ManagerId FROM Employees WHERE ManagerId IS NOT NULL)

-- Anti-join: giữ dòng không ghép được với ai
FROM Employees e
LEFT JOIN Employees m ON m.ManagerId = e.Id
WHERE m.Id IS NULL`,
        why: ["`SELECT 1` trong `EXISTS` chỉ là quy ước. Database không đọc cột nào, nó chỉ xem có dòng khớp hay không."],
      },
      mistakes: [
        { wrong: "Thêm `DISTINCT` mỗi khi thấy kết quả bị trùng.", right: "Tìm xem phép JOIN nào nhân dòng. Chỉ cần biết có hay không thì đổi sang `EXISTS`." },
        { wrong: "Kiểm thử câu truy vấn bằng dữ liệu mẫu đẹp, cột nào cũng có giá trị.", right: "Xem cột nào trong schema cho phép NULL rồi thêm ít nhất một dòng NULL cho mỗi cột mà câu của bạn dùng tới." },
      ],
      followUp: "Khi cả hai cột đều không có NULL thì `NOT IN` và `NOT EXISTS` cho cùng kết quả, và SQL Server thường chạy chúng theo cùng một cách. Khác biệt chỉ lộ ra khi có NULL, nên chọn `NOT EXISTS` làm thói quen để không phải nhớ cột nào cho phép NULL. Về đếm: `COUNT(*)` đếm mọi nhân viên, còn `COUNT(ManagerId)` bỏ qua dòng NULL nên ít hơn đúng bằng số người không có quản lý, ở đây là 1 (CEO). Muốn đếm có bao nhiêu người đang làm quản lý thì viết `COUNT(DISTINCT ManagerId)`.",
      practice: [
        {
          type: "sql",
          title: "Danh sách khách cũ cần gọi lại",
          minutes: 18,
          brief: [
            "Phòng kinh doanh gọi lại khách đã mua năm 2025 mà năm nay chưa quay lại. Câu truy vấn đang dùng chạy đúng ở máy dev, nhưng lên production lúc thì rỗng, lúc thì một khách bị gọi ba lần.",
            "Trả về hai cột `Id`, `Name` của những khách thỏa cả ba điều kiện:",
            "- Có ít nhất một đơn trong năm 2025.",
            "- Không có đơn nào từ `2026-01-01` trở đi.",
            "- Không phải khách nội bộ (`Segment = 'internal'`). `Segment` là NULL nghĩa là chưa phân loại, vẫn phải gọi.",
            "Mỗi khách đúng một dòng. Đơn mua tại quầy của khách vãng lai có `CustomerId` là NULL.",
          ],
          schema: sql`CREATE TABLE Customers (
    Id      INTEGER PRIMARY KEY,
    Name    TEXT NOT NULL,
    Segment TEXT NULL          -- 'retail', 'vip', 'internal' hoặc NULL
);
CREATE TABLE Orders (
    Id         INTEGER PRIMARY KEY,
    CustomerId INTEGER NULL,   -- NULL: khách vãng lai
    CreatedAt  TEXT NOT NULL
);`,
          datasets: [
            {
              name: "Dữ liệu ở máy dev",
              why: "Bộ dữ liệu sạch: không NULL, không ai có hai đơn trong năm 2025. Trượt ở đây nghĩa là điều kiện chính bị viết sai.",
              sql: sql`INSERT INTO Customers VALUES (1,'An','retail'),(2,'Bình','vip'),(3,'Chi','retail'),(4,'Nội bộ','internal');
INSERT INTO Orders VALUES
 (1,1,'2025-03-10 09:00:00'),
 (2,2,'2025-05-01 10:00:00'),
 (3,2,'2026-02-11 10:00:00'),
 (4,3,'2024-12-31 23:00:00'),
 (5,4,'2025-06-01 08:00:00');`,
            },
            {
              name: "Có khách vãng lai mua trong năm 2026",
              why: "Đơn của khách vãng lai có `CustomerId` NULL lọt vào danh sách của `NOT IN`, nên điều kiện không bao giờ TRUE và kết quả rỗng.",
              sql: sql`INSERT INTO Customers VALUES (1,'An','retail'),(2,'Bình','vip');
INSERT INTO Orders VALUES
 (1,1,'2025-03-10 09:00:00'),
 (2,2,'2025-05-01 10:00:00'),
 (3,2,'2026-02-11 10:00:00'),
 (4,NULL,'2026-03-01 12:00:00');`,
            },
            {
              name: "Khách mua nhiều đơn trong năm 2025",
              why: "`JOIN Orders` tạo một dòng cho mỗi đơn, nên khách có 3 đơn bị gọi 3 lần. Bạn chỉ cần biết họ có mua hay không.",
              sql: sql`INSERT INTO Customers VALUES (1,'An','retail'),(2,'An','retail');
INSERT INTO Orders VALUES
 (1,1,'2025-01-01 00:00:00'),
 (2,1,'2025-07-10 09:00:00'),
 (3,1,'2025-12-31 23:59:00'),
 (4,2,'2025-08-10 09:00:00');`,
            },
            {
              name: "Khách chưa phân loại",
              why: "`NULL <> 'internal'` là UNKNOWN, nên khách có `Segment` NULL bị loại âm thầm. Đề bài nói họ vẫn phải được gọi.",
              sql: sql`INSERT INTO Customers VALUES (1,'An',NULL),(2,'Bình','internal'),(3,'Chi','vip');
INSERT INTO Orders VALUES
 (1,1,'2025-03-10 09:00:00'),
 (2,2,'2025-03-10 09:00:00'),
 (3,3,'2025-03-10 09:00:00');`,
            },
            {
              name: "Chỉ có đơn của khách vãng lai",
              why: "Không khách nào có tên trong Orders thì danh sách phải rỗng.",
              sql: sql`INSERT INTO Customers VALUES (1,'An','retail'),(2,'Bình',NULL);
INSERT INTO Orders VALUES (1,NULL,'2025-03-10 09:00:00'),(2,NULL,'2026-03-10 09:00:00');`,
            },
          ],
          starter: sql`SELECT c.Id, c.Name
FROM Customers c
JOIN Orders o ON o.CustomerId = c.Id
WHERE o.CreatedAt >= '2025-01-01' AND o.CreatedAt < '2026-01-01'
  AND c.Segment <> 'internal'
  AND c.Id NOT IN (SELECT CustomerId FROM Orders WHERE CreatedAt >= '2026-01-01');
`,
          solution: sql`SELECT c.Id, c.Name
FROM Customers c
WHERE (c.Segment <> 'internal' OR c.Segment IS NULL)
  AND EXISTS (SELECT 1 FROM Orders o
              WHERE o.CustomerId = c.Id
                AND o.CreatedAt >= '2025-01-01' AND o.CreatedAt < '2026-01-01')
  AND NOT EXISTS (SELECT 1 FROM Orders o
                  WHERE o.CustomerId = c.Id
                    AND o.CreatedAt >= '2026-01-01');
`,
          hints: [
            "Có ba lỗi độc lập. Tìm trong schema xem cột nào cho phép NULL, rồi xem câu truy vấn dùng cột đó ở đâu.",
            "Bạn không lấy cột nào của Orders ra ngoài. Vậy “có đơn năm 2025” là câu hỏi có hay không, viết bằng `EXISTS (SELECT 1 FROM Orders o WHERE o.CustomerId = c.Id AND …)`.",
            "Khi kết hợp `OR` với `AND`, nhớ đặt ngoặc: `(c.Segment <> 'internal' OR c.Segment IS NULL) AND …`.",
          ],
          debrief: "Câu dùng `DISTINCT` cộng với `NOT IN (… WHERE CustomerId IS NOT NULL)` cũng cho kết quả đúng. Bản dùng `EXISTS` có lợi thế là đọc gần như đề bài và không có chỗ nào để quên. PostgreSQL, SQLite và SQL Server 2022 còn có `c.Segment IS DISTINCT FROM 'internal'`, coi NULL là một giá trị khác hẳn nên không cần vế `OR`.",
        },
      ],
      recall: [
        {
          q: "Cột `Rating` có bốn dòng: 5, 3, NULL, 1. `AVG(Rating)` trên SQL Server, cột kiểu `decimal`, cho kết quả nào?",
          options: [
            { t: "3", ok: true, why: "Hàm gộp bỏ qua NULL: (5 + 3 + 1) / 3 = 3. Dòng NULL không tham gia cả tử lẫn mẫu." },
            { t: "2,25", why: "Đó là khi coi NULL là 0 và chia cho 4, tức `AVG(COALESCE(Rating, 0))`. Hai cách trả lời hai câu hỏi khác nhau." },
            { t: "NULL", why: "Phép cộng `5 + NULL` cho NULL, nhưng `AVG` và `SUM` bỏ qua dòng NULL chứ không cộng nó vào." },
            { t: "0", why: "`AVG` không bao giờ đổi NULL thành 0. Nó chỉ trả NULL khi không có giá trị nào để tính." },
          ],
        },
        {
          q: "Bảng có `CHECK (Quantity > 0)` và cột `Quantity` cho phép NULL. `INSERT` một dòng với `Quantity` là NULL thì sao?",
          options: [
            { t: "Thêm được, vì CHECK chỉ từ chối khi điều kiện là FALSE", ok: true, why: "`NULL > 0` là UNKNOWN. `WHERE` chỉ giữ TRUE, còn `CHECK` chỉ chặn FALSE. Muốn chặn cả NULL phải khai báo `NOT NULL`." },
            { t: "Bị từ chối, vì NULL không lớn hơn 0", why: "Cách nghĩ này đúng với `WHERE`. `CHECK` xử lý UNKNOWN theo chiều ngược lại." },
            { t: "Thêm được, và `Quantity` được đổi thành 0", why: "Database không tự đổi NULL thành 0. Giá trị lưu xuống vẫn là NULL." },
            { t: "Bị từ chối, vì CHECK ngầm bao gồm NOT NULL", why: "Hai ràng buộc này độc lập. Cột cho phép NULL thì phải ghi thêm `NOT NULL` nếu không muốn." },
          ],
        },
      ],
    },

    "f-non-sargable": {
      can: "Nhìn một điều kiện `WHERE` và nói được index có dùng được không, viết lại nó, rồi chứng minh bằng execution plan.",
      master: ["M1"],
      minutes: 45,
      sections: [
        {
          h: "Index sắp theo giá trị của cột",
          p: [
            "Index trên `CreatedAt` là một danh sách sắp theo chính `CreatedAt`. Hỏi “từ 01/09 tới trước 01/10” thì database nhảy tới điểm đầu và đọc tới điểm cuối.",
            "Hỏi `YEAR(CreatedAt) = 2025 AND MONTH(CreatedAt) = 9` thì khác. Danh sách không sắp theo kết quả của `YEAR(…)`, nên database phải tính hàm cho cả 20 triệu dòng rồi mới so. Điều kiện để cột đứng một mình, so với một giá trị hay một khoảng, gọi là **sargable**.",
          ],
        },
        {
          h: "Nhận ra và viết lại",
          table: {
            head: ["Không seek được", "Viết lại"],
            rows: [
              ["`YEAR(CreatedAt) = 2025 AND MONTH(CreatedAt) = 9`", "`CreatedAt >= '2025-09-01' AND CreatedAt < '2025-10-01'`"],
              ["`Price * 1.1 > 500000`", "`Price > 500000 / 1.1`: chuyển phép tính sang phía giá trị"],
              ["`COALESCE(Status, 'new') = 'new'`", "`Status = 'new' OR Status IS NULL`"],
              ["`LIKE '%@gmail.com'`", "Lưu sẵn phần cần tìm vào một cột riêng có index"],
            ],
          },
          after: ["`LIKE 'nguyen%'` vẫn seek được trên SQL Server vì biết điểm bắt đầu. Dấu `%` ở đầu làm mất điểm bắt đầu, giống tìm trong từ điển mọi từ có đuôi “ing”."],
        },
        {
          h: "Khoảng thời gian: luôn dùng nửa mở",
          p: [
            "`BETWEEN '2025-09-01' AND '2025-09-30'` trên cột có giờ sẽ bỏ sót mọi đơn sau 00:00 ngày 30, vì `'2025-09-30'` được hiểu là đúng nửa đêm. Đổi cận trên thành `23:59:59` vẫn sót các đơn trong giây cuối, khi cột lưu tới phần nghìn giây.",
            "Khoảng nửa mở `>= đầu kỳ` và `< đầu kỳ sau` đúng với mọi độ chính xác, và ghép các kỳ liền nhau không bị trùng hay hở.",
          ],
        },
        {
          h: "Khi phải tìm theo phần cuối hoặc phần giữa",
          p: [
            "Không cách viết `WHERE` nào cứu được `LIKE '%@gmail.com'`. Phải đổi dữ liệu: thêm cột chứa đúng thứ cần tìm, rồi tạo index trên cột đó. **Computed column** để database tự tính nên không bao giờ lệch với cột gốc. Tìm chữ ở giữa một đoạn văn dài thì dùng full-text search.",
          ],
          code: sql`-- SQL Server
ALTER TABLE Orders ADD EmailDomain AS
    SUBSTRING(Email, CHARINDEX('@', Email) + 1, 256) PERSISTED;
CREATE INDEX IX_Orders_EmailDomain ON Orders (EmailDomain);

SELECT Id, Email FROM Orders WHERE EmailDomain = 'gmail.com';`,
          lang: "sql",
        },
        {
          h: "Đo, đừng đoán",
          p: [
            "SQL Server: bật execution plan trong SSMS và `SET STATISTICS IO ON`. Bạn cần thấy **Index Seek** thay cho Scan, và số logical reads giảm hẳn, vì chỉ đọc phần của một tháng. Đừng chỉ nhìn thời gian: lần chạy thứ hai nhanh hơn vì dữ liệu đã nằm trong RAM.",
            "SQLite: thêm `EXPLAIN QUERY PLAN` trước câu lệnh. `SCAN` là đọc hết, `SEARCH … USING INDEX` là nhảy thẳng tới chỗ cần. `SCAN … USING INDEX` vẫn là đọc hết, chỉ là đọc hết index thay vì đọc bảng.",
            "Scan không phải lúc nào cũng xấu. Bảng vài trăm dòng, hoặc câu lấy 60% số dòng, thì đọc hết lại nhanh hơn nhảy từng chỗ.",
          ],
        },
      ],
      fix: {
        title: "Cùng kết quả, đọc 1 tháng thay vì cả bảng",
        lang: "sql",
        code: sql`-- Trước: Clustered Index Scan, tính YEAR và MONTH cho 20 triệu dòng
WHERE YEAR(CreatedAt) = 2025 AND MONTH(CreatedAt) = 9

-- Sau: Index Seek trên IX_Orders_CreatedAt
WHERE CreatedAt >= '2025-09-01' AND CreatedAt < '2025-10-01'

-- Câu này đọc thêm Total. Đưa Total vào index để khỏi quay lại bảng cho từng dòng
CREATE INDEX IX_Orders_CreatedAt_Total ON Orders (CreatedAt) INCLUDE (Total);`,
        why: [
          "Index chỉ có `CreatedAt` thì sau khi tìm ra dòng, SQL Server còn phải quay về bảng lấy `Total` (Key Lookup). Khoảng thời gian quá rộng thì nó có thể chọn scan vì quay về quá nhiều lần. Index chứa đủ cột mà câu cần gọi là **covering index**.",
        ],
      },
      mistakes: [
        { wrong: "Thấy chậm là tạo thêm index, không sửa điều kiện.", right: "Xem execution plan trước. Điều kiện bọc cột trong hàm thì thêm index cùng cột cũng không giúp gì." },
        { wrong: "`WHERE CONVERT(date, CreatedAt) = @day` vì ngắn gọn.", right: "SQL Server xử lý được riêng trường hợp này, nhiều database khác thì không. Khoảng nửa mở chạy tốt ở mọi nơi." },
        { wrong: "Thử trên bảng 100 dòng ở máy dev thấy nhanh nên cho qua.", right: "Đọc execution plan. Scan trên 100 dòng và trên 20 triệu dòng trông giống nhau, chỉ khác thời gian." },
      ],
      followUp: "SQL Server phải đưa hai vế về cùng kiểu, và `nvarchar` có độ ưu tiên cao hơn `varchar`. Vậy nên nó đổi **cột** Email sang `nvarchar`, tức là bọc cột trong một hàm chuyển kiểu. Với collation kiểu cũ có tiền tố `SQL_`, Index Seek biến thành Index Scan; với collation Windows thì thường vẫn seek được nhưng tốn CPU hơn. Trong execution plan, mở phần Predicate của toán tử đọc index và tìm `CONVERT_IMPLICIT`; toán tử SELECT thường có dấu cảnh báo màu vàng. Cách sửa là gửi đúng kiểu: trong EF Core khai báo `.IsUnicode(false)` cho cột, trong Dapper dùng `new DbString { Value = email, IsAnsi = true }`, với ADO.NET thì đặt `SqlDbType.VarChar`.",
      practice: [
        {
          type: "sql",
          title: "Đối soát thẻ theo ngày",
          minutes: 12,
          brief: [
            "Mỗi sáng kế toán lấy giao dịch của một ngày để đối soát với ngân hàng. Bảng đã có index trên `PaidAt`, vậy mà câu này vẫn đọc hết bảng.",
            "Viết lại để trả về `Id`, `Amount`, `PaidAt` của mọi giao dịch trong ngày **30/09/2026**, sắp theo `PaidAt` tăng dần:",
            "- Kết quả giữ nguyên, tính cả giao dịch ở mili giây cuối cùng của ngày.",
            "- Database phải tìm bằng index (`SEARCH`), không được đọc hết (`SCAN`).",
          ],
          schema: sql`CREATE TABLE Payments (
    Id      INTEGER PRIMARY KEY,
    BankRef TEXT NOT NULL,
    Amount  INTEGER NOT NULL,
    PaidAt  TEXT NOT NULL        -- dạng 2026-09-30 14:05:22.417
);
CREATE INDEX IX_Payments_PaidAt  ON Payments (PaidAt);
CREATE INDEX IX_Payments_BankRef ON Payments (BankRef);`,
          datasets: [
            {
              name: "Ngày bình thường",
              why: "Lấy đúng ngày 30/09, bỏ các ngày khác, và sắp theo giờ thanh toán.",
              sql: sql`INSERT INTO Payments VALUES
 (1,'VCB-0929-1200',150000,'2026-09-29 18:20:11.030'),
 (2,'VCB-0930-8841',90000,'2026-09-30 14:05:22.417'),
 (3,'TCB-0930-1377',420000,'2026-09-30 08:12:00.000'),
 (4,'TCB-1001-8841',75000,'2026-10-01 09:00:41.900');`,
            },
            {
              name: "Giao dịch sát nửa đêm",
              why: "Cận trên `23:59:59` bỏ sót `23:59:59.870`, còn `BETWEEN … AND '2026-10-01 00:00:00.000'` lại lấy thừa giao dịch đúng 0 giờ. Dùng `>=` cho cận dưới và `<` cho cận trên.",
              sql: sql`INSERT INTO Payments VALUES
 (1,'A-1',10000,'2026-09-30 23:59:59.870'),
 (2,'A-2',20000,'2026-10-01 00:00:00.000'),
 (3,'A-3',30000,'2026-09-30 00:00:00.000'),
 (4,'A-4',40000,'2026-09-29 23:59:59.999');`,
            },
            {
              name: "Ngày không có giao dịch",
              why: "Không có giao dịch nào thì trả về rỗng, không lấy nhầm ngày bên cạnh.",
              sql: sql`INSERT INTO Payments VALUES (1,'A-1',10000,'2026-09-28 10:00:00.000'),(2,'A-2',20000,'2026-10-02 10:00:00.000');`,
            },
          ],
          ordered: true,
          plans: [
            {
              name: "Tìm bằng index, không đọc hết bảng",
              why: "Kế hoạch chạy còn `SCAN` nghĩa là `PaidAt` vẫn đang nằm trong một hàm hoặc phép biến đổi. Để cột đứng một mình ở một vế. `LIKE '2026-09-30%'` cho kết quả đúng nhưng ở đây SQLite vẫn đọc hết index.",
              must: ["SEARCH Payments USING INDEX IX_Payments_PaidAt"],
              mustNot: ["SCAN"],
            },
          ],
          starter: sql`SELECT Id, Amount, PaidAt
FROM Payments
WHERE date(PaidAt) = '2026-09-30'
ORDER BY PaidAt;
`,
          solution: sql`SELECT Id, Amount, PaidAt
FROM Payments
WHERE PaidAt >= '2026-09-30' AND PaidAt < '2026-10-01'
ORDER BY PaidAt;
`,
          hints: [
            "Index sắp theo `PaidAt`, không sắp theo `date(PaidAt)`. Ngày 30/09 tương ứng với đoạn nào trong danh sách `PaidAt`?",
            "Chuỗi `'2026-09-30'` đứng trước mọi chuỗi bắt đầu bằng nó, kể cả `'2026-09-30 00:00:00.000'`. Cận trên là đầu ngày hôm sau, không lấy dấu bằng.",
          ],
          debrief: "Để ý execution plan không có bước sắp xếp nào, dù bạn viết `ORDER BY PaidAt`. Đọc từ index đã có sẵn thứ tự đó. Đây là lý do một index đúng có thể vừa lọc nhanh vừa bỏ được bước sắp xếp. Nếu bạn viết `BETWEEN '2026-09-30' AND '2026-10-01'` thì ở đây vẫn đạt, chỉ vì SQLite so chuỗi. Trên cột `datetime2` của SQL Server, câu đó lấy thừa giao dịch lúc đúng 0 giờ ngày 01/10.",
        },
        {
          type: "sql",
          title: "Tra giao dịch theo 4 số cuối",
          minutes: 13,
          brief: [
            "Khách gọi lên chỉ đọc được 4 ký tự cuối của mã ngân hàng. Tổng đài tra bằng `LIKE '%8841'` và mỗi lần chờ vài giây.",
            "Làm cho việc tra cứu dùng được index. Kết quả trả về `Id`, `BankRef` của giao dịch có `BankRef` kết thúc bằng `8841`.",
            "- Bạn được viết nhiều câu: thêm cột, tạo index… Câu **cuối cùng** phải là `SELECT` tra cứu.",
            "- Kế hoạch chạy của câu cuối phải là `SEARCH`.",
            "Cú pháp SQLite cho cột tính sẵn: `ALTER TABLE t ADD COLUMN ten TEXT GENERATED ALWAYS AS (bieu_thuc) VIRTUAL;`. Lấy n ký tự cuối: `substr(s, -n)`.",
          ],
          schema: sql`CREATE TABLE Payments (
    Id      INTEGER PRIMARY KEY,
    BankRef TEXT NOT NULL,
    Amount  INTEGER NOT NULL,
    PaidAt  TEXT NOT NULL
);
CREATE INDEX IX_Payments_BankRef ON Payments (BankRef);`,
          datasets: [
            {
              name: "Nhiều giao dịch cùng đuôi",
              why: "Hai ngân hàng khác nhau vẫn có thể trùng 4 số cuối, nên phải trả về tất cả.",
              sql: sql`INSERT INTO Payments VALUES
 (1,'VCB-0929-1200',150000,'2026-09-29 18:20:11.030'),
 (2,'VCB-0930-8841',90000,'2026-09-30 14:05:22.417'),
 (3,'TCB-0930-1377',420000,'2026-09-30 08:12:00.000'),
 (4,'TCB-1001-8841',75000,'2026-10-01 09:00:41.900');`,
            },
            {
              name: "Số 8841 nằm ở giữa mã",
              why: "Chỉ tính khi `8841` nằm ở cuối. `LIKE '%8841%'` lấy thừa những mã chỉ chứa nó ở giữa.",
              sql: sql`INSERT INTO Payments VALUES
 (1,'VCB-8841-0001',10000,'2026-09-30 10:00:00.000'),
 (2,'VCB-0930-88410',20000,'2026-09-30 10:00:01.000'),
 (3,'VCB-0930-18841',30000,'2026-09-30 10:00:02.000'),
 (4,'841',40000,'2026-09-30 10:00:03.000');`,
            },
            {
              name: "Không có giao dịch nào khớp",
              why: "Không khớp thì trả về rỗng.",
              sql: sql`INSERT INTO Payments VALUES (1,'VCB-0930-0001',10000,'2026-09-30 10:00:00.000');`,
            },
          ],
          plans: [
            {
              name: "Câu tra cứu dùng được index",
              why: "Index trên `BankRef` sắp theo đầu chuỗi nên không giúp tìm theo đuôi. Cần một danh sách sắp theo 4 ký tự cuối, và câu `SELECT` phải lọc bằng đúng cột hoặc đúng biểu thức đã được đánh index.",
              must: ["SEARCH Payments"],
              mustNot: ["SCAN"],
            },
          ],
          starter: sql`SELECT Id, BankRef
FROM Payments
WHERE BankRef LIKE '%8841';
`,
          solution: sql`ALTER TABLE Payments ADD COLUMN RefTail TEXT
    GENERATED ALWAYS AS (substr(BankRef, -4)) VIRTUAL;
CREATE INDEX IX_Payments_RefTail ON Payments (RefTail);

SELECT Id, BankRef
FROM Payments
WHERE RefTail = '8841';
`,
          hints: [
            "Không cách viết `LIKE` nào có `%` ở đầu mà seek được. Thứ bạn cần tìm phải trở thành một giá trị đứng riêng.",
            "Ba câu: thêm cột tính sẵn chứa 4 ký tự cuối, tạo index trên cột đó, rồi `SELECT … WHERE cot_moi = '8841'`.",
          ],
          debrief: "SQLite và PostgreSQL còn cho đánh index thẳng trên biểu thức: `CREATE INDEX … ON Payments (substr(BankRef, -4))`, miễn là `WHERE` viết đúng biểu thức đó. Trên SQL Server thì dùng computed column `RIGHT(BankRef, 4)` rồi tạo index. Cái giá là mỗi lần ghi phải cập nhật thêm một index, nên chỉ làm khi việc tra cứu này diễn ra thường xuyên.",
        },
      ],
      recall: [
        {
          q: "Có index trên từng cột được nhắc tới. Điều kiện nào seek được?",
          options: [
            { t: "`CreatedAt >= DATEADD(day, -7, @now)`", ok: true, why: "Hàm nằm ở phía giá trị, được tính một lần trước khi tìm. Cột đứng một mình nên index dùng được." },
            { t: "`DATEADD(day, 7, CreatedAt) >= @now`", why: "Cùng ý nghĩa nhưng cột nằm trong hàm, nên phải tính `DATEADD` cho từng dòng." },
            { t: "`UPPER(Sku) = 'AB-12'`", why: "Index sắp theo `Sku` gốc, không sắp theo `UPPER(Sku)`. Lưu sẵn mã đã viết hoa rồi so trực tiếp." },
            { t: "`Name LIKE '%thọ'`", why: "Không biết chữ bắt đầu thì không có điểm nào để nhảy tới trong danh sách." },
          ],
        },
        {
          q: "Bảng có một index duy nhất ngoài khóa chính: `(CustomerId, CreatedAt)`. Câu nào **không** tận dụng tốt index này?",
          options: [
            { t: "`WHERE CreatedAt >= '2026-09-01'`", ok: true, why: "Danh sách sắp theo khách trước. Các đơn tháng 9 nằm rải rác ở mọi khách, nên không có một đoạn liền nhau để đọc." },
            { t: "`WHERE CustomerId = 7`", why: "Mọi đơn của khách 7 nằm liền nhau. Dùng riêng cột đầu của index là được." },
            { t: "`WHERE CustomerId = 7 AND CreatedAt >= '2026-09-01'`", why: "Đây là trường hợp lý tưởng: nhảy tới khách 7, tới tháng 9, rồi đọc tiếp." },
            { t: "`WHERE CustomerId = 7 ORDER BY CreatedAt DESC`", why: "Trong phạm vi một khách, index đã sắp theo `CreatedAt`. Đọc ngược là xong, không cần sắp lại." },
          ],
        },
      ],
    },

    "f-sql-injection": {
      can: "Viết ô tìm kiếm có sắp xếp mà không chuỗi nhập nào biến được thành lệnh SQL, và chỉ ra lỗi này khi review code.",
      master: ["M1", "M5"],
      minutes: 40,
      sections: [
        {
          h: "Input trở thành cú pháp",
          p: [
            "Nối chuỗi nghĩa là database nhận một câu lệnh đã trộn sẵn, không cách nào biết phần nào do bạn viết, phần nào do người dùng gõ. Nhập `' OR 1=1 --` thì dấu nháy đầu đóng chuỗi, `OR 1=1` luôn đúng, còn `--` biến phần sau thành comment.",
            "Trả thừa dòng mới là mức nhẹ. Kẻ tấn công thêm được `UNION SELECT` để đọc bảng khác, và tùy quyền của tài khoản database, có thể sửa hoặc xóa dữ liệu.",
          ],
          code: sql`-- Người dùng gõ:  ' UNION SELECT Id, PasswordHash FROM Users --
SELECT Id, Name FROM Products WHERE Name = ''
UNION SELECT Id, PasswordHash FROM Users --'`,
          lang: "sql",
        },
        {
          h: "Tham số hóa sửa tận gốc",
          p: [
            "Với tham số, câu lệnh và giá trị đi riêng. Database phân tích cú pháp câu lệnh có chỗ trống `@p0` trước, rồi mới điền giá trị. Giá trị là gì cũng chỉ được đem so sánh, không bao giờ được đọc như lệnh.",
            "Tự thay dấu `'` thành `''` không phải là cách tương đương. Bạn sẽ quên ở một chỗ nào đó, và nó không giúp gì khi input nằm ở vị trí không có dấu nháy, như số hoặc tên cột.",
          ],
        },
        {
          h: "Trong EF Core, cách nào an toàn",
          table: {
            head: ["Cách viết", "An toàn?", "Vì sao"],
            rows: [
              ["`db.Users.Where(u => u.Name == name)`", "Có", "EF tự tạo tham số. Nên dùng khi LINQ diễn đạt được"],
              ["`db.Users.FromSql($\"… WHERE Name = {name}\")`", "Có", "Nhận `FormattableString`: mỗi `{…}` thành một tham số (EF Core 7 trở lên)"],
              ["`FromSqlRaw(\"… WHERE Name = {0}\", name)`", "Có", "Giá trị truyền riêng, `{0}` được đổi thành tham số"],
              ["`FromSqlRaw($\"… WHERE Name = '{name}'\")`", "**Không**", "C# ghép chuỗi xong rồi mới gọi method, EF không còn thấy tham số nào"],
            ],
          },
          after: ["Dòng cuối là bẫy hay lọt nhất khi review, vì nó trông gần giống dòng thứ hai. Analyzer EF1002 của EF Core có cảnh báo. `FromSql` thì không nhận biến `string`, nên dựng chuỗi trước rồi truyền vào sẽ không biên dịch được."],
        },
        {
          h: "Thứ không tham số hóa được",
          p: [
            "Tham số chỉ thay được **giá trị**. Tên bảng, tên cột, `ASC`/`DESC` là một phần của câu lệnh. `ORDER BY @p0` không sắp theo cột: SQLite coi đó là một hằng số nên thứ tự không đổi, SQL Server báo lỗi.",
            "Cách làm là danh sách cho phép (whitelist): người dùng gửi một từ khóa, code của bạn đổi nó thành cột do bạn viết sẵn. Từ khóa lạ thì từ chối. Chuỗi của người dùng không bao giờ đi vào câu lệnh.",
          ],
        },
        {
          h: "Dấu % trong LIKE vẫn là ký tự đặc biệt",
          p: [
            "Tham số hóa chặn được injection, nhưng `%` và `_` trong từ khóa vẫn được `LIKE` hiểu là ký tự đại diện. Người dùng gõ `100%` để tìm “Áo 100% cotton” sẽ ra cả “Pin 1000 mAh”. Đây là lỗi kết quả sai, và gõ một dấu `%` là lấy được cả bảng.",
            "Dùng LINQ `Contains(keyword)` thì EF lo việc này. Tự viết `LIKE` thì phải thêm dấu thoát và ghi `ESCAPE '\\'`.",
          ],
        },
        {
          h: "Lớp phòng thủ phía sau",
          p: ["Tham số hóa là lớp chính. Các lớp sau giảm thiệt hại khi có chỗ lọt:"],
          list: [
            "Tài khoản database của app chỉ có quyền đọc ghi những bảng nó cần, không phải `sa` hay `db_owner`.",
            "Chỉ `SELECT` cột cần trả về. Không để `PasswordHash` đi cùng danh sách người dùng.",
            "Không trả nguyên thông báo lỗi SQL ra ngoài. Tên bảng, tên cột trong đó là bản đồ cho kẻ tấn công.",
          ],
        },
      ],
      fix: {
        title: "Ba cách viết an toàn cho cùng một câu",
        code: cs`// Tốt nhất khi LINQ diễn đạt được, và chỉ lấy cột cần
var users = await db.Users
    .Where(u => u.Name == name)
    .Select(u => new { u.Id, u.Name })
    .ToListAsync();

// Cần SQL thuần: {name} thành tham số @p0, không phải nối chuỗi
var users2 = await db.Users
    .FromSql($"SELECT * FROM Users WHERE Name = {name}")
    .ToListAsync();

// Tên cột: người dùng chọn từ khóa, code chọn cột
query = sort switch
{
    "name"   => query.OrderBy(u => u.Name),
    "newest" => query.OrderByDescending(u => u.CreatedAt),
    _        => throw new ArgumentException($"Không sắp xếp được theo '{sort}'."),
};`,
        why: ["Không viết dấu nháy quanh `{name}` trong `FromSql`. Viết `'{name}'` thì câu lệnh thành `'@p0'`, tức là so với đúng chuỗi ký tự “@p0” và không bao giờ ra kết quả."],
      },
      mistakes: [
        { wrong: "Dựng `var sql = $\"… {name}\"` rồi gọi `FromSqlRaw(sql)`.", right: "Truyền thẳng chuỗi nội suy vào `FromSql(…)`, hoặc dùng `{0}` kèm tham số với `FromSqlRaw`." },
        { wrong: "Chặn bằng danh sách từ cấm như `DROP`, `UNION`, `--`.", right: "Danh sách cấm luôn thiếu, lại chặn nhầm khách tên “Union Coffee”. Tham số hóa thì không cần quan tâm nội dung." },
        { wrong: "Tin rằng stored procedure thì tự an toàn.", right: "Procedure có `EXEC('… ' + @name)` bên trong vẫn bị tấn công y như vậy. Dùng `sp_executesql` với tham số." },
      ],
      followUp: "Không. Tham số chỉ đại diện cho một giá trị, còn tên cột là một phần của câu lệnh. `ORDER BY @cot` hoặc báo lỗi (SQL Server) hoặc sắp theo một hằng số, tức là không sắp gì cả (SQLite). Cách xử lý là danh sách cho phép: nhận một từ khóa như `price` hay `newest`, dùng `switch` để chọn `OrderBy` tương ứng, và trả 400 khi từ khóa không có trong danh sách. Chiều sắp xếp cũng vậy, chỉ nhận đúng hai giá trị. Nhớ thêm một khóa phụ như `Id` để thứ tự ổn định khi hai dòng có cùng giá.",
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Ô tìm kiếm sản phẩm bị pentest",
          minutes: 20,
          brief: [
            "Báo cáo pentest: ô tìm kiếm sản phẩm đọc được bảng `AppUsers`. Bộ phận bán hàng cũng kêu là tìm `Levi's` thì trang bị lỗi.",
            "Sửa `ProductSearch.SearchAsync(keyword, sort)`:",
            "- Tìm sản phẩm có tên chứa `keyword`, hiểu đúng từng ký tự người dùng gõ, kể cả `'`, `%` và `_`.",
            "- `sort` nhận đúng ba giá trị: `name` (tên A tới Z), `price` (rẻ trước), `newest` (mới trước). Giá trị khác thì ném `ArgumentException` và không gửi câu SQL nào.",
            "- Không chuỗi nhập nào được xuất hiện trong câu lệnh gửi xuống database.",
            "Dùng LINQ hay `FromSql` đều được. Phân biệt hoa thường khi tìm không nằm trong phần chấm.",
          ],
          given: cs`using Microsoft.EntityFrameworkCore;

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public long Price { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AppUser
{
    public int Id { get; set; }
    public string UserName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
}

public class ShopDb(DbContextOptions<ShopDb> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<AppUser> AppUsers => Set<AppUser>();
}

public record ProductRow(int Id, string Name, long Price);
`,
          starter: cs`using Microsoft.EntityFrameworkCore;

public class ProductSearch(ShopDb db)
{
    public async Task<List<ProductRow>> SearchAsync(string keyword, string sort)
    {
        var column = sort == "newest" ? "CreatedAt DESC" : sort;
        var sql = $"SELECT Id, Name, Price, CreatedAt FROM Products WHERE Name LIKE '%{keyword}%' ORDER BY {column}";
        var products = await db.Products.FromSqlRaw(sql).AsNoTracking().ToListAsync();
        return products.Select(p => new ProductRow(p.Id, p.Name, p.Price)).ToList();
    }
}
`,
          tests: cs`LabDb<ShopDb> Shop() => LabDb<ShopDb>.Memory(o => new ShopDb(o)).Seed(d =>
{
    d.Products.AddRange(
        new Product { Name = "Quần Levi's 501", Price = 1_500_000, CreatedAt = new(2026, 9, 1) },
        new Product { Name = "Áo 100% cotton", Price = 200_000, CreatedAt = new(2026, 9, 3) },
        new Product { Name = "Pin 1000 mAh", Price = 90_000, CreatedAt = new(2026, 9, 2) },
        new Product { Name = "Áo khoác", Price = 700_000, CreatedAt = new(2026, 8, 1) });
    d.AppUsers.Add(new AppUser { UserName = "admin", PasswordHash = "HASH-BI-MAT" });
});

async Task<List<ProductRow>> Search(LabDb<ShopDb> lab, string keyword, string sort = "name")
{
    await using var db = lab.New();
    return await new ProductSearch(db).SearchAsync(keyword, sort);
}

Lab.Check("Tìm bình thường và sắp đúng ba kiểu",
    "Ba từ khóa name, price, newest phải ứng với ba cột do bạn viết sẵn trong code. Kiểm lại chiều sắp xếp của newest.",
    async () =>
    {
        using var lab = Shop();
        Expect.Sequence(["Áo 100% cotton", "Áo khoác"], (await Search(lab, "Áo", "name")).Select(p => p.Name), "tìm 'Áo', sắp theo tên");
        Expect.Sequence([90_000L, 200_000L, 700_000L, 1_500_000L], (await Search(lab, "", "price")).Select(p => p.Price), "sắp theo giá");
        Expect.Sequence([2, 3, 1, 4], (await Search(lab, "", "newest")).Select(p => p.Id), "sắp mới trước, cột Id");
    });

Lab.Check("Tên có dấu nháy vẫn tìm được",
    "Dấu ' đóng chuỗi SQL giữa chừng nên câu lệnh sai cú pháp. Lỗi này và SQL injection là cùng một nguyên nhân: giá trị bị nối vào câu lệnh.",
    async () =>
    {
        using var lab = Shop();
        Expect.Sequence(["Quần Levi's 501"], (await Search(lab, "Levi's")).Select(p => p.Name), "kết quả tìm Levi's");
    });

Lab.Check("Chuỗi ' OR 1=1 -- không trả về gì",
    "Không sản phẩm nào có tên chứa chuỗi này, nên kết quả phải rỗng. Trả về cả bảng nghĩa là chuỗi nhập đã chạy như một phần của câu lệnh.",
    async () =>
    {
        using var lab = Shop();
        Expect.Equal(0, (await Search(lab, "zzz' OR 1=1 --")).Count, "số dòng trả về");
    });

Lab.Check("UNION không đọc được bảng người dùng",
    "Kẻ tấn công ghép kết quả của bảng khác vào danh sách sản phẩm. Khi từ khóa là tham số, cả chuỗi này chỉ là một cái tên không tồn tại.",
    async () =>
    {
        using var lab = Shop();
        var rows = await Search(lab, "zzz' UNION SELECT Id, UserName || ':' || PasswordHash, 0, '2026-01-01' FROM AppUsers --");
        Expect.False(rows.Any(r => r.Name.Contains("HASH-BI-MAT")), "Mật khẩu đã băm của admin nằm trong kết quả tìm kiếm");
        Expect.Equal(0, rows.Count, "số dòng trả về");
    });

Lab.Check("Từ khóa không nằm trong câu lệnh SQL",
    "Mở câu SQL ra mà thấy chữ người dùng gõ là còn nối chuỗi. Dùng LINQ Where, hoặc truyền thẳng chuỗi nội suy vào FromSql để mỗi chỗ {…} thành tham số.",
    async () =>
    {
        using var lab = Shop();
        await Search(lab, "tukhoa9f2");
        Expect.AtLeast(1, lab.Sql.Count, "số câu SQL đã gửi");
        Expect.False(lab.Sql.Commands.Any(c => c.Contains("tukhoa9f2")), "Câu lệnh chứa nguyên từ khóa: " + lab.Sql.Commands[^1]);
    });

Lab.Check("Dấu % và _ được hiểu đúng nghĩa đen",
    "Trong LIKE, % là một chuỗi bất kỳ và _ là một ký tự bất kỳ. Tham số hóa không đổi điều đó. Dùng Contains của LINQ, hoặc thêm dấu thoát rồi ghi ESCAPE.",
    async () =>
    {
        using var lab = Shop();
        Expect.Sequence(["Áo 100% cotton"], (await Search(lab, "100%")).Select(p => p.Name), "kết quả tìm 100%");
        Expect.Equal(0, (await Search(lab, "_")).Count, "số sản phẩm có tên chứa dấu gạch dưới");
    });

Lab.Check("Kiểu sắp xếp lạ bị từ chối trước khi chạm database",
    "Tên cột không tham số hóa được nên phải so với danh sách cho phép. Kiểm sort trước khi gửi câu lệnh, và ném ArgumentException khi không có trong danh sách.",
    async () =>
    {
        foreach (var sort in new[] { "Price; DROP TABLE Products", "(CASE WHEN 1=1 THEN Name ELSE Price END)", "CreatedAt", "" })
        {
            using var lab = Shop();
            await Expect.ThrowsAsync<ArgumentException>(() => Search(lab, "Áo", sort), $"sort = '{sort}'");
            Expect.Equal(0, lab.Sql.Count, $"số câu SQL đã gửi khi sort = '{sort}'");
        }
    });

Lab.Done();
`,
          solution: cs`using Microsoft.EntityFrameworkCore;

public class ProductSearch(ShopDb db)
{
    public async Task<List<ProductRow>> SearchAsync(string keyword, string sort)
    {
        // Contains: từ khóa thành tham số, và % hay _ không có nghĩa đặc biệt
        var matches = db.Products.Where(p => p.Name.Contains(keyword));

        // Người dùng gửi từ khóa, code chọn cột. Id giữ thứ tự ổn định khi bằng nhau
        var sorted = sort switch
        {
            "name" => matches.OrderBy(p => p.Name).ThenBy(p => p.Id),
            "price" => matches.OrderBy(p => p.Price).ThenBy(p => p.Id),
            "newest" => matches.OrderByDescending(p => p.CreatedAt).ThenBy(p => p.Id),
            _ => throw new ArgumentException($"Không sắp xếp được theo '{sort}'.", nameof(sort)),
        };

        return await sorted.Select(p => new ProductRow(p.Id, p.Name, p.Price)).ToListAsync();
    }
}
`,
          hints: [
            "Có hai chỗ nối chuỗi, và chúng cần hai cách sửa khác nhau. Chỗ nào là giá trị, chỗ nào là một phần của câu lệnh?",
            "`db.Products.Where(p => p.Name.Contains(keyword))` lo được cả tham số lẫn dấu `%`. Nếu giữ `FromSql` thì phải tự thêm dấu thoát cho `%`, `_` và ghi `ESCAPE`.",
            "Phần sắp xếp: `sort switch { \"name\" => q.OrderBy(…), …, _ => throw new ArgumentException(…) }`. EF chỉ gửi SQL khi gọi `ToListAsync`, nên ném lỗi ở đây là kịp.",
          ],
          debrief: "Lời giải còn ngắn hơn code cũ và không có dòng SQL nào. Đó là lý do nên bắt đầu bằng LINQ, chỉ dùng SQL thuần khi LINQ không diễn đạt được. Khi review, hãy tìm trong cả dự án các từ `FromSqlRaw`, `ExecuteSqlRaw`, `SqlQueryRaw`, `CommandText` và xem có biến nào được nối vào không.",
        },
      ],
      recall: [
        {
          q: "Bạn review bốn đoạn code. `city` do người dùng nhập. Đoạn nào phải yêu cầu sửa?",
          options: [
            { t: "`var q = $\"SELECT * FROM Shops WHERE City = '{city}'\"; db.Shops.FromSqlRaw(q)`", ok: true, why: "`q` đã là một `string` ghép xong trước khi tới EF. Không còn tham số nào, chuỗi nhập chạy như lệnh." },
            { t: "`db.Shops.FromSql($\"SELECT * FROM Shops WHERE City = {city}\")`", why: "Chuỗi nội suy truyền thẳng vào `FromSql` là `FormattableString`. `{city}` thành tham số `@p0`." },
            { t: "`db.Shops.FromSqlRaw(\"SELECT * FROM Shops WHERE City = {0}\", city)`", why: "`{0}` ở đây do EF xử lý, không phải `string.Format`. Giá trị được gửi riêng." },
            { t: "`db.Shops.Where(s => EF.Functions.Like(s.City, city + \"%\"))`", why: "Phép cộng này chỉ tạo giá trị cho tham số, không đụng tới câu lệnh. Người dùng gõ `%` sẽ ra nhiều kết quả hơn, nhưng không chạy được lệnh nào." },
          ],
        },
        {
          q: "Endpoint nhận `id` kiểu `int` qua route rồi nối vào câu SQL. Đánh giá nào đúng nhất?",
          code: cs`app.MapGet("/orders/{id:int}", (int id, ShopDb db) =>
    db.Orders.FromSqlRaw("SELECT * FROM Orders WHERE Id = " + id).ToListAsync());`,
          options: [
            { t: "Chưa khai thác được, nhưng vẫn nên đổi sang tham số", ok: true, why: "Số nguyên không chứa được cú pháp SQL. Nhưng khi ai đó đổi `id` thành `string`, lỗ hổng mở ra mà không ai để ý. Thói quen đúng là luôn tham số hóa." },
            { t: "Khai thác được ngay bằng `/orders/1 OR 1=1`", why: "Route `{id:int}` chỉ nhận số nguyên, chuỗi kia trả 404 trước khi vào endpoint." },
            { t: "An toàn hoàn toàn vì EF Core tự tham số hóa mọi thứ", why: "`FromSqlRaw` không tự làm gì với chuỗi đã nối. An toàn ở đây đến từ kiểu `int`, không phải từ EF." },
            { t: "Chỉ nguy hiểm nếu tài khoản database có quyền ghi", why: "Quyền của tài khoản quyết định thiệt hại lớn hay nhỏ. Có lỗ hổng hay không do cách ghép câu lệnh." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-fresher-sql",
    title: "Bốn báo cáo cho cửa hàng",
    goal: "Tự viết bốn câu truy vấn mà quản lý cửa hàng hỏi thật, trên cùng một database có khách vãng lai, đơn hủy, dòng phí và hoàn tiền.",
    master: ["M1"],
    minutes: 90,
    brief: [
      "Bạn được giao phần báo cáo quý 3/2026 của một cửa hàng. Bốn câu hỏi, dùng chung một schema.",
      "Đọc kỹ schema trước khi viết: cột nào cho phép NULL, bảng nào có thể có nhiều dòng cho một đơn. Mỗi câu được chấm trên nhiều bộ dữ liệu, có cả dữ liệu xấu.",
      "Ngày giờ lưu dạng chữ nên so sánh được bằng `<` và `>=`. Quý 3 là từ `2026-07-01` tới trước `2026-10-01`.",
    ],
    parts: [
      {
        type: "sql",
        title: "Doanh thu từng tháng",
        minutes: 20,
        brief: [
          "Quản lý muốn một dòng cho **mỗi tháng** có trong bảng `Months`, kể cả tháng không bán được gì.",
          "Trả về theo thứ tự tháng tăng dần: `Month`, `OrderCount`, `Revenue`.",
          "- `OrderCount`: số đơn tạo trong tháng, không tính đơn `cancelled`.",
          "- `Revenue`: tổng `Quantity * UnitPrice` của các đơn đó, tính cả dòng phí. Không có gì thì 0.",
          "`EndsAt` là đầu tháng sau, không thuộc tháng này.",
        ],
        schema: `${SALES}
CREATE TABLE Months (Month TEXT PRIMARY KEY, StartsAt TEXT NOT NULL, EndsAt TEXT NOT NULL);
INSERT INTO Months VALUES
 ('2026-07','2026-07-01','2026-08-01'),
 ('2026-08','2026-08-01','2026-09-01'),
 ('2026-09','2026-09-01','2026-10-01');`,
        datasets: [
          {
            name: "Tháng 8 không có đơn",
            why: "Tháng trống vẫn phải hiện với 0 đơn và 0 đồng. Bắt đầu `FROM Months` rồi `LEFT JOIN` các bảng còn lại.",
            sql: sql`INSERT INTO Customers VALUES (1,'An'),(2,'Bình');
INSERT INTO Products VALUES (1,'Trà',50),(2,'Bánh',20);
INSERT INTO Orders VALUES
 (1,1,'paid','2026-07-03 10:00:00'),
 (2,NULL,'paid','2026-07-20 18:00:00'),
 (3,2,'new','2026-09-08 09:00:00');
INSERT INTO OrderLines VALUES (1,1,1,2,30000),(2,2,2,1,45000),(3,3,1,1,30000);
INSERT INTO Payments VALUES (1,1,60000),(2,2,45000);`,
          },
          {
            name: "Đơn có nhiều dòng hàng",
            why: "Nối sang OrderLines thì một đơn thành nhiều dòng, nên đếm thẳng sẽ ra số dòng hàng chứ không ra số đơn. `COUNT(DISTINCT …)` hoặc gộp trước trong CTE.",
            sql: sql`INSERT INTO Products VALUES (1,'Trà',50),(2,'Bánh',20);
INSERT INTO Orders VALUES (1,1,'paid','2026-08-03 10:00:00'),(2,1,'paid','2026-08-04 10:00:00');
INSERT INTO OrderLines VALUES (1,1,1,2,30000),(2,1,2,1,45000),(3,1,NULL,1,15000),(4,2,2,2,45000);`,
          },
          {
            name: "Đơn hủy và đơn ở ranh giới tháng",
            why: "Đơn hủy không tính. Tháng chỉ có đơn hủy vẫn phải hiện dòng 0, nên điều kiện về trạng thái nằm trong `ON`. Đơn lúc 0 giờ ngày 01/08 thuộc tháng 8.",
            sql: sql`INSERT INTO Orders VALUES
 (1,1,'cancelled','2026-07-10 10:00:00'),
 (2,1,'paid','2026-08-01 00:00:00'),
 (3,1,'paid','2026-08-31 23:59:59'),
 (4,1,'paid','2026-10-01 00:00:00'),
 (5,1,'paid','2026-06-30 23:59:59');
INSERT INTO OrderLines VALUES (1,1,1,1,99000),(2,2,1,1,10000),(3,3,1,1,20000),(4,4,1,1,40000),(5,5,1,1,80000);`,
          },
          {
            name: "Đơn chưa có dòng hàng nào",
            why: "Đơn vừa tạo chưa thêm hàng vẫn là một đơn. `JOIN OrderLines` không có `LEFT` sẽ làm mất nó.",
            sql: sql`INSERT INTO Orders VALUES (1,1,'new','2026-09-10 10:00:00'),(2,2,'paid','2026-09-11 10:00:00');
INSERT INTO OrderLines VALUES (1,2,1,1,30000);`,
          },
        ],
        ordered: true,
        starter: sql`-- Trả về: Month, OrderCount, Revenue
`,
        solution: sql`SELECT m.Month,
       COUNT(DISTINCT o.Id)                         AS OrderCount,
       COALESCE(SUM(l.Quantity * l.UnitPrice), 0)   AS Revenue
FROM Months m
LEFT JOIN Orders o
       ON o.CreatedAt >= m.StartsAt AND o.CreatedAt < m.EndsAt
      AND o.Status <> 'cancelled'
LEFT JOIN OrderLines l ON l.OrderId = o.Id
GROUP BY m.Month
ORDER BY m.Month;
`,
        hints: ["Bảng nào phải giữ đủ dòng? Bảng đó đứng ngay sau `FROM`, mọi bảng khác `LEFT JOIN` vào nó."],
        debrief: "Nối bằng một khoảng thời gian (`o.CreatedAt >= m.StartsAt AND …`) là kỹ thuật hay dùng cho báo cáo theo kỳ. Dự án thật thường có sẵn một bảng lịch như `Months`, vì database không tự sinh ra những tháng không có dữ liệu.",
      },
      {
        type: "sql",
        title: "Đơn còn thiếu tiền",
        minutes: 25,
        brief: [
          "Kế toán cần danh sách đơn **chưa thu đủ**, không tính đơn `cancelled`.",
          "Trả về: `OrderId`, `Total`, `Paid`, `Debt`.",
          "- `Total`: tổng `Quantity * UnitPrice` các dòng của đơn. `Paid`: tổng `Payments`, hoàn tiền là số âm, chưa thu lần nào thì 0. `Debt = Total - Paid`.",
          "- Chỉ lấy đơn có `Debt > 0`. Thứ tự dòng không quan trọng.",
        ],
        schema: SALES,
        datasets: [
          {
            name: "Thu một lần, thu thiếu, chưa thu",
            why: "Đơn chưa có dòng nào trong Payments vẫn phải hiện với `Paid` là 0. `Total - NULL` là NULL, và `NULL > 0` không giữ dòng nào.",
            sql: sql`INSERT INTO Customers VALUES (1,'An'),(2,'Bình');
INSERT INTO Products VALUES (1,'Trà',50),(2,'Bánh',20);
INSERT INTO Orders VALUES
 (1,1,'paid','2026-07-03 10:00:00'),
 (2,2,'new','2026-07-20 18:00:00'),
 (3,NULL,'new','2026-08-08 09:00:00');
INSERT INTO OrderLines VALUES (1,1,1,2,30000),(2,2,2,2,45000),(3,3,1,1,30000);
INSERT INTO Payments VALUES (1,1,60000),(2,2,50000);`,
          },
          {
            name: "Nhiều dòng hàng và thu nhiều lần",
            why: "Đơn có 2 dòng hàng và 3 lần thu, nối thẳng ra 6 dòng, nên cả hai tổng đều bị nhân lên. Cộng riêng từng bảng trong hai CTE rồi mới nối.",
            sql: sql`INSERT INTO Orders VALUES (1,1,'new','2026-08-03 10:00:00'),(2,1,'paid','2026-08-04 10:00:00');
INSERT INTO OrderLines VALUES (1,1,1,2,50000),(2,1,2,1,100000),(3,2,1,1,60000),(4,2,2,1,40000);
INSERT INTO Payments VALUES (1,1,50000),(2,1,50000),(3,1,30000),(4,2,60000),(5,2,40000);`,
          },
          {
            name: "Có hoàn tiền và đơn hủy",
            why: "Hoàn tiền là dòng âm, cộng vào thì đơn lại thiếu. Đơn hủy thì không đòi nữa.",
            sql: sql`INSERT INTO Orders VALUES (1,1,'paid','2026-08-03 10:00:00'),(2,1,'cancelled','2026-08-04 10:00:00'),(3,1,'paid','2026-08-05 10:00:00');
INSERT INTO OrderLines VALUES (1,1,1,1,80000),(2,2,1,1,70000),(3,3,1,1,30000);
INSERT INTO Payments VALUES (1,1,80000),(2,1,-20000),(3,3,35000);`,
          },
          {
            name: "Hai lần thu cùng số tiền",
            why: "Dùng `SUM(DISTINCT Amount)` để chữa việc nhân dòng sẽ làm mất một lần thu thật khi hai lần thu bằng nhau.",
            sql: sql`INSERT INTO Orders VALUES (1,1,'new','2026-08-03 10:00:00');
INSERT INTO OrderLines VALUES (1,1,1,1,60000),(2,1,2,1,60000);
INSERT INTO Payments VALUES (1,1,40000),(2,1,40000);`,
          },
        ],
        starter: sql`-- Trả về: OrderId, Total, Paid, Debt
`,
        solution: sql`WITH LineTotal AS (
    SELECT OrderId, SUM(Quantity * UnitPrice) AS Total
    FROM OrderLines
    GROUP BY OrderId
),
PaidTotal AS (
    SELECT OrderId, SUM(Amount) AS Paid
    FROM Payments
    GROUP BY OrderId
)
SELECT o.Id AS OrderId,
       t.Total,
       COALESCE(p.Paid, 0)           AS Paid,
       t.Total - COALESCE(p.Paid, 0) AS Debt
FROM Orders o
JOIN LineTotal t      ON t.OrderId = o.Id
LEFT JOIN PaidTotal p ON p.OrderId = o.Id
WHERE o.Status <> 'cancelled'
  AND t.Total - COALESCE(p.Paid, 0) > 0;
`,
        hints: ["Sau khi gộp, mỗi CTE chỉ còn tối đa một dòng cho mỗi đơn. Nối các bảng như vậy với nhau thì không có gì để nhân lên."],
        debrief: "Quy tắc dùng lại được: khi cần tổng từ hai bảng con của cùng một bảng cha, gộp từng bảng con trước, nối sau. Lỗi nhân dòng rất khó thấy vì phần lớn đơn chỉ có một dòng hàng và một lần thu, nên số liệu chỉ sai ở vài đơn.",
      },
      {
        type: "sql",
        title: "Hàng nằm kho cả quý",
        minutes: 20,
        brief: [
          "Thủ kho muốn xả những sản phẩm **còn tồn** (`Stock > 0`) mà **không bán được cái nào trong quý 3/2026**.",
          "Trả về: `Id`, `Name`, `Stock`. Mỗi sản phẩm một dòng.",
          "Nằm trong đơn `cancelled` không tính là bán được. Bán ở quý khác cũng không tính.",
        ],
        schema: SALES,
        datasets: [
          {
            name: "Quý bình thường",
            why: "Sản phẩm hết hàng (`Stock = 0`) không cần xả, sản phẩm đã bán trong quý cũng không.",
            sql: sql`INSERT INTO Customers VALUES (1,'An');
INSERT INTO Products VALUES (1,'Trà',50),(2,'Bánh',20),(3,'Kẹo',0),(4,'Cà phê',15);
INSERT INTO Orders VALUES (1,1,'paid','2026-07-03 10:00:00'),(2,1,'paid','2026-09-30 21:00:00');
INSERT INTO OrderLines VALUES (1,1,1,2,30000),(2,2,4,1,80000);`,
          },
          {
            name: "Đơn có dòng phí ship",
            why: "Dòng phí có `ProductId` NULL. Danh sách của `NOT IN` chứa NULL thì kết quả luôn rỗng. Dùng `NOT EXISTS`.",
            sql: sql`INSERT INTO Products VALUES (1,'Trà',50),(2,'Bánh',20);
INSERT INTO Orders VALUES (1,1,'paid','2026-07-03 10:00:00');
INSERT INTO OrderLines VALUES (1,1,1,2,30000),(2,1,NULL,1,15000);`,
          },
          {
            name: "Chỉ nằm trong đơn hủy hoặc bán ở quý khác",
            why: "Hai sản phẩm này vẫn là hàng nằm kho. Điều kiện về trạng thái và ngày của đơn phải nằm bên trong phần “đã bán”.",
            sql: sql`INSERT INTO Products VALUES (1,'Trà',50),(2,'Bánh',20),(3,'Kẹo',5);
INSERT INTO Orders VALUES
 (1,1,'cancelled','2026-08-03 10:00:00'),
 (2,1,'paid','2026-06-30 23:59:59'),
 (3,1,'paid','2026-10-01 00:00:00'),
 (4,1,'paid','2026-08-05 10:00:00'),
 (5,1,'cancelled','2026-08-06 10:00:00');
INSERT INTO OrderLines VALUES (1,1,1,1,30000),(2,2,2,1,45000),(3,3,2,1,45000),(4,4,3,1,5000),(5,5,3,1,5000);`,
          },
          {
            name: "Cả quý không có đơn nào",
            why: "Không có đơn thì mọi sản phẩm còn tồn đều phải hiện ra.",
            sql: sql`INSERT INTO Products VALUES (1,'Trà',50),(2,'Bánh',20),(3,'Kẹo',0);`,
          },
        ],
        starter: sql`-- Trả về: Id, Name, Stock
`,
        solution: sql`SELECT p.Id, p.Name, p.Stock
FROM Products p
WHERE p.Stock > 0
  AND NOT EXISTS (
      SELECT 1
      FROM OrderLines l
      JOIN Orders o ON o.Id = l.OrderId
      WHERE l.ProductId = p.Id
        AND o.Status <> 'cancelled'
        AND o.CreatedAt >= '2026-07-01' AND o.CreatedAt < '2026-10-01');
`,
        hints: ["Viết trước câu “sản phẩm X đã bán trong quý” thành một `SELECT` đứng riêng, chạy thử cho đúng, rồi đặt nó vào `NOT EXISTS`."],
        debrief: "Viết phần “đã bán” trước rồi mới phủ định là cách an toàn cho mọi câu hỏi dạng “chưa từng”, “không có”. Phủ định từng điều kiện riêng lẻ (`Status = 'cancelled' OR CreatedAt < …`) trả lời một câu hỏi khác: sản phẩm có ít nhất một dòng không thỏa.",
      },
      {
        type: "sql",
        title: "Lịch sử mua của một khách, chạy nhanh",
        minutes: 25,
        brief: [
          "Màn hình chăm sóc khách hiện các đơn quý 3/2026 của khách số 7, **mới nhất trước**. Trả về `Id`, `Status`, `CreatedAt`.",
          "Câu đang dùng cho kết quả đúng nhưng chậm dần theo số đơn. Bảng đã có hai index, mỗi index một cột.",
          "- Sửa câu truy vấn và tạo thêm **một** index để database nhảy thẳng tới các đơn của khách 7 trong quý 3.",
          "- Execution plan không được còn bước sắp xếp riêng (`USE TEMP B-TREE`).",
          "Viết lệnh tạo index trước, câu `SELECT` để cuối cùng.",
        ],
        schema: `${SALES}
CREATE INDEX IX_Orders_CustomerId ON Orders (CustomerId);
CREATE INDEX IX_Orders_CreatedAt  ON Orders (CreatedAt);`,
        datasets: [
          {
            name: "Khách có đơn ở nhiều quý",
            why: "Chỉ lấy quý 3, sắp mới nhất trước.",
            sql: sql`INSERT INTO Customers VALUES (7,'Hà'),(8,'Long');
INSERT INTO Orders VALUES
 (1,7,'paid','2026-06-28 10:00:00'),
 (2,7,'paid','2026-07-03 10:00:00'),
 (3,8,'paid','2026-08-01 10:00:00'),
 (4,7,'cancelled','2026-08-15 10:00:00'),
 (5,NULL,'paid','2026-08-16 10:00:00'),
 (6,7,'new','2026-09-20 10:00:00'),
 (7,7,'new','2026-10-02 10:00:00');`,
          },
          {
            name: "Đơn ở hai đầu quý",
            why: "Đơn lúc 0 giờ ngày 01/07 thuộc quý 3, đơn lúc 0 giờ ngày 01/10 thì không. Đơn tối 30/09 vẫn thuộc quý 3.",
            sql: sql`INSERT INTO Orders VALUES
 (1,7,'paid','2026-07-01 00:00:00'),
 (2,7,'paid','2026-09-30 23:59:59'),
 (3,7,'paid','2026-10-01 00:00:00'),
 (4,7,'paid','2026-06-30 23:59:59');`,
          },
          {
            name: "Khách chưa mua trong quý",
            why: "Không có đơn thì trả về rỗng.",
            sql: sql`INSERT INTO Orders VALUES (1,8,'paid','2026-08-01 10:00:00'),(2,7,'paid','2026-01-01 10:00:00');`,
          },
        ],
        ordered: true,
        plans: [
          {
            name: "Tìm bằng cả khách lẫn khoảng ngày",
            why: "Execution plan phải ghi `(CustomerId=? AND CreatedAt>? AND CreatedAt<?)`. Thiếu phần ngày nghĩa là `CreatedAt` còn nằm trong hàm, hoặc index chưa có cả hai cột. Đặt `CreatedAt` trước `CustomerId` thì index sắp theo ngày trước, khách 7 nằm rải rác.",
            must: ["(CustomerId=? AND CreatedAt>? AND CreatedAt<?)"],
            mustNot: ["SCAN"],
          },
          {
            name: "Không phải sắp xếp thêm",
            why: "Trong phạm vi một khách, index `(CustomerId, CreatedAt)` đã sắp theo ngày. Còn thấy `USE TEMP B-TREE` là database đang lấy dữ liệu về rồi mới sắp.",
            mustNot: ["TEMP B-TREE"],
          },
        ],
        starter: sql`SELECT Id, Status, CreatedAt
FROM Orders
WHERE CustomerId = 7
  AND strftime('%Y', CreatedAt) = '2026'
  AND strftime('%m', CreatedAt) IN ('07', '08', '09')
ORDER BY CreatedAt DESC;
`,
        solution: sql`CREATE INDEX IX_Orders_Customer_Created ON Orders (CustomerId, CreatedAt);

SELECT Id, Status, CreatedAt
FROM Orders
WHERE CustomerId = 7
  AND CreatedAt >= '2026-07-01' AND CreatedAt < '2026-10-01'
ORDER BY CreatedAt DESC;
`,
        hints: ["Index nhiều cột: đặt cột so sánh bằng (`=`) trước, cột so sánh theo khoảng hoặc dùng để sắp xếp đặt sau."],
        debrief: "Khi có `(CustomerId, CreatedAt)` thì index một cột `(CustomerId)` thành thừa: mọi câu dùng được nó đều dùng được index mới. Trong dự án thật bạn nên đề xuất xóa nó để giảm chi phí ghi, sau khi kiểm xem nó còn được dùng ở đâu. Trên SQL Server, thêm `INCLUDE (Status)` thì câu này không cần quay lại bảng.",
      },
    ],
  },
};
