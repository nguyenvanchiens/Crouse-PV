const cs = String.raw;
const raw = String.raw;

/* Bộ kiểm cấu trúc bài viết. Dòng bắt đầu bằng ">" là gợi ý của mẫu, không tính là nội dung. */
const written = (src) => src.normalize("NFC").split("\n").filter((l) => !l.trim().startsWith(">")).join("\n");
const words = (s) => (s.match(/[\p{L}\p{N}]+/gu) ?? []).length;
const numbers = (s) => (s.match(/\d+(?:[.,]\d+)*/g) ?? []).length;
const section = (src, name) => {
  const lines = written(src).split("\n");
  const from = lines.findIndex((l) => /^##\s/.test(l) && l.toLowerCase().includes(name));
  if (from < 0) return null;
  const rest = lines.slice(from + 1), to = rest.findIndex((l) => /^##\s/.test(l));
  return (to < 0 ? rest : rest.slice(0, to)).join("\n");
};
const bullets = (s, min = 10) => s.split("\n").filter((l) => /^\s*(?:[-*]|\d+[.)])\s+\S/.test(l) && words(l) >= min).length;
const needSections = (list, min) => (src) => {
  const bad = list.filter((n) => words(section(src, n) ?? "") < min);
  return bad.length ? `Chưa đủ nội dung ở mục: ${bad.join(", ")} (mỗi mục từ ${min} từ).` : true;
};
const needNumbers = (name, min) => (src) => {
  const n = numbers(section(src, name) ?? "");
  return n >= min || `Mục “${name}” mới có ${n} con số, cần ít nhất ${min}.`;
};
const needBullets = (name, min) => (src) => {
  const n = bullets(section(src, name) ?? "");
  return n >= min || `Mục “${name}” mới có ${n} gạch đầu dòng đủ dài, cần ít nhất ${min}.`;
};

export default {
  level: "lead",
  topic: "architecture",
  goal: "Biến một yêu cầu mơ hồ thành thiết kế có ước lượng, phương án đã loại, điểm hỏng và điều kiện xem lại. Bảo vệ được nó trước CTO và giám đốc kinh doanh bằng số, không bằng quan điểm.",
  before: [
    "Tính được thông lượng, số việc đồng thời và thời gian xả hàng tồn, học ở module Senior · Cloud.",
    "Hiểu outbox, idempotency và nhất quán cuối cùng, học ở module Senior · Hệ thống phân tán.",
    "Biết read replica, index và kế hoạch thực thi của SQL, học ở module Senior · EF Core.",
  ],
  primer: {
    title: "Nền cần có: từ yêu cầu tới quyết định",
    sections: [
      {
        h: "Bốn con số đầu tiên của mọi thiết kế",
        p: [
          "**Tải đỉnh** (không phải trung bình), **dữ liệu tích lũy** sau thời gian phải lưu, **độ trễ hoặc độ tươi** mà người dùng cần thật, và **mức lỗi chịu được** đổi ra phút mỗi tháng hoặc tiền mỗi tháng.",
          "Một ngày có 86.400 giây. Nhẩm nhanh: 1 triệu việc mỗi ngày là gần 12 việc mỗi giây, rồi nhân với hệ số cao điểm. Phần lớn hệ thống nội bộ nhỏ hơn người ta tưởng, và con số này đủ để loại các kiến trúc thừa.",
        ],
      },
      {
        h: "Các thành phần nối tiếp nhân độ sẵn sàng",
        p: [
          "Một request phải đi qua ba thành phần, mỗi cái sẵn sàng 99,9%, thì cả chuỗi còn 0,999 × 0,999 × 0,999 ≈ 99,7%, tức khoảng 130 phút hỏng mỗi tháng thay vì 43. Vì vậy câu hỏi đầu tiên của kiến trúc là: thứ gì **bắt buộc** phải nằm trên đường đồng bộ.",
        ],
      },
      {
        h: "ADR ghi lại lý do, không ghi lại kết quả",
        p: [
          "ADR (architecture decision record) dài một trang: bối cảnh có số, quyết định, phương án đã loại kèm lý do, hệ quả xấu mình chấp nhận, và điều kiện khiến ta xem lại. Người đọc sau một năm cần biết vì sao, để dám đổi khi lý do đã hết.",
          "Dấu hiệu của ADR sáo: thay tên công ty vào vẫn đúng. Nếu câu nào dùng được cho mọi hệ thống thì xóa nó đi.",
          "Giá tiền, công sức và số đo trong các bài tập đều là **số dựng**.",
        ],
      },
    ],
  },

  lessons: {
    "l-reporting-oltp": {
      can: "Tính được báo cáo đang ăn bao nhiêu năng lực của database bán hàng, chặn thiệt hại trong ngày, rồi chọn phương án rẻ nhất đạt độ tươi mà người dùng cần thật.",
      master: ["M3", "M5"],
      minutes: 45,
      sections: [
        {
          h: "Đổi báo cáo ra số nhân CPU",
          p: [
            "Tải của một dashboard = số màn hình đang mở / chu kỳ tự tải lại × CPU của một lần chạy. 100 màn hình, 60 giây một lần, mỗi lần 2 giây CPU là 100 / 60 × 2 = 3,3 nhân CPU chạy liên tục, chỉ để vẽ lại một con số gần như không đổi.",
            "Con số này nói ngay nên làm gì. Có ba thừa số thì có ba cách giảm: ít màn hình hơn, tải lại thưa hơn, hoặc mỗi lần chạy rẻ hơn. Chỉ khi cả ba không đủ mới cần thêm hạ tầng.",
            "Vì sao checkout chậm gấp 20 lần khi CPU chỉ tăng gấp rưỡi? Gần 100%, mọi câu lệnh phải xếp hàng, và thời gian chờ tăng rất nhanh. Giữ dưới khoảng 70–80% ở giờ cao điểm là để tránh đoạn dốc đó.",
          ],
        },
        {
          h: "Các bậc, từ rẻ tới đắt",
          table: {
            head: ["Bậc", "Độ tươi", "Cái giá", "Chọn khi"],
            rows: [
              ["Tải lại thưa hơn, cache kết quả, timeout cho câu báo cáo", "Phút", "Gần như bằng 0", "Luôn làm trước, trong ngày"],
              ["Bảng tổng hợp sẵn, job cập nhật mỗi vài phút", "Phút", "Vài tuần làm, một job phải theo dõi", "Biết trước các câu hỏi cần trả lời"],
              ["Bản sao chỉ đọc", "Giây, không có cam kết tối đa", "Gần bằng giá một database nữa", "Câu hỏi đa dạng, không viết sẵn được"],
              ["CDC sang kho phân tích", "Giây tới phút", "Một hệ thống mới và người nuôi nó", "Nhiều nguồn, lịch sử dài, có đội dữ liệu"],
            ],
          },
          after: ["Chọn bậc **thấp nhất** đạt độ tươi cần thiết. Bậc cao hơn không làm số liệu đúng hơn."],
        },
        {
          h: "Bẫy: ApplicationIntent=ReadOnly không phải lúc nào cũng có tác dụng",
          p: [
            "Trên Azure SQL Database, đọc từ bản sao bằng `ApplicationIntent=ReadOnly` chỉ có ở Premium, Business Critical và Hyperscale có thêm replica. Ở Standard và General Purpose, chuỗi kết nối đó vẫn chạy, không báo lỗi, và mọi câu lệnh vẫn vào primary. Kiểm bằng `SELECT DATABASEPROPERTYEX(DB_NAME(), 'Updateability')`: phải ra `READ_ONLY`.",
            "Ở các bậc thấp hơn, có thể tạo geo-replica để đọc, kể cả đặt cùng region. Đó là một database nữa trên hóa đơn.",
            "Resource Governor để giới hạn CPU của nhóm báo cáo có ở SQL Server và Managed Instance, không cấu hình được trên Azure SQL Database.",
          ],
        },
        {
          h: "Thương lượng chữ “real-time”",
          p: [
            "Đừng hỏi “anh cần real-time không”, ai cũng trả lời có. Hãy hỏi: **quyết định nào** sẽ khác đi nếu số liệu trễ 5 phút? Ai ra quyết định đó, bao lâu một lần?",
            "Ghi câu trả lời thành SLA độ tươi: “doanh thu theo cửa hàng trễ tối đa 5 phút trong giờ mở cửa, có hiện giờ cập nhật trên màn hình”. Dòng “cập nhật lúc 9:42” giải quyết phần lớn khiếu nại, vì người xem biết mình đang nhìn gì.",
          ],
        },
      ],
      fix: {
        title: "Bảng tổng hợp thay cho GROUP BY trên bảng giao dịch",
        lang: "sql",
        code: raw`-- Dashboard đọc bảng này: vài trăm dòng, vài ms
CREATE TABLE SalesByStoreDay (
    StoreId INT, SaleDate DATE, Orders INT, Revenue DECIMAL(18,2), RefreshedAt DATETIME2,
    PRIMARY KEY (SaleDate, StoreId));

-- Job chạy mỗi 2 phút: tính lại hôm nay và hôm qua, cần index Orders(CreatedDate) INCLUDE (StoreId, Total)
BEGIN TRANSACTION;
DELETE FROM SalesByStoreDay WHERE SaleDate >= @yesterday;
INSERT INTO SalesByStoreDay
SELECT StoreId, CreatedDate, COUNT(*), SUM(Total), SYSUTCDATETIME()
FROM Orders WHERE CreatedDate >= @yesterday
GROUP BY StoreId, CreatedDate;
COMMIT;`,
        why: [
          "Tính lại cả ngày thay vì cộng dồn từng đơn: đơn bị sửa hoặc hoàn tiền tự đúng ở lần chạy sau, và job chạy lại bao nhiêu lần cũng ra cùng kết quả.",
          "Chi phí cố định theo job. Có 60 hay 600 màn hình thì phần nặng vẫn chạy đúng một lần mỗi 2 phút.",
        ],
      },
      mistakes: [
        { wrong: "Nâng gấp đôi database vì CPU 100%, coi như xong.", right: "Tính xem ai dùng CPU. Nếu 40% là màn hình tự tải lại thì đổi một con số cấu hình rẻ hơn nhiều, và nâng cấp chỉ mua thêm vài tháng." },
        { wrong: "Dựng CDC, Kafka và kho phân tích để phục vụ ba biểu đồ.", right: "Mỗi thành phần cần người trực. Bắt đầu bằng bảng tổng hợp, và ghi rõ dấu hiệu nào cho biết đã tới lúc cần kho riêng." },
      ],
      followUp: "Đừng cho downstream đọc thẳng cấu trúc bảng OLTP. Đặt một lớp ở giữa do team bạn sở hữu: outbox ghi event nghiệp vụ như `OrderPaid`, hoặc nếu dùng CDC thì CDC trên một bảng/view công bố riêng, không phải trên bảng nội bộ. Hợp đồng dữ liệu gồm: schema có version nằm trong repo, người sở hữu, ý nghĩa từng trường, độ trễ cam kết, và luật thay đổi. Thêm trường có giá trị mặc định thì được làm tự do; đổi tên, đổi kiểu, bỏ trường thì phải ra version mới và chạy song song một thời gian đã hẹn. Biến luật đó thành kiểm tra trong CI của team bạn: pull request phá schema công bố thì đỏ ngay, trước khi team data phát hiện lúc nửa đêm. Đổi lại, team data biết đi hỏi ai. Bên trong, team bạn tự do đổi bảng miễn lớp công bố vẫn đúng.",
      sources: [
        { t: "Read scale-out của Azure SQL và bậc dịch vụ hỗ trợ", u: "https://learn.microsoft.com/azure/azure-sql/database/read-scale-out" },
        { t: "So sánh tính năng Azure SQL Database và Managed Instance", u: "https://learn.microsoft.com/azure/azure-sql/database/features-comparison" },
      ],
      practice: [
        {
          type: "steps",
          title: "Màn hình tồn kho làm quầy thu ngân đứng hình",
          minutes: 25,
          brief: [
            "Chuỗi cửa hàng tiện lợi dùng chung một Azure SQL Database 16 vCore cho quầy thu ngân và màn hình tồn kho của quản lý khu vực. Từ khi có màn hình mới, thu ngân chờ 5 giây mỗi hóa đơn vào giờ cao điểm.",
            "Giám đốc vận hành nói: “Tồn kho phải real-time”. Còn 8 tuần nữa là Tết. Ngân sách hạ tầng còn 500 USD mỗi tháng.",
            "Quy định của bạn: database thu ngân không quá 80% CPU ở giờ cao điểm. Bấm mở bằng chứng để lấy số.",
          ],
          evidence: [
            { id: "dash", title: "Màn hình tồn kho", key: true, body: "Giờ cao điểm: 60 màn hình mở cùng lúc, tự tải lại mỗi 30 giây.\nMỗi lần tải: một câu GROUP BY theo khu vực của người xem, tốn 3 giây CPU.\nMỗi khu vực một kết quả khác nhau." },
            { id: "pos", title: "Tải của thu ngân", key: true, body: "Giờ cao điểm hiện tại: dùng 9 vCore.\nTết năm ngoái: tải thu ngân cao hơn ngày thường khoảng một phần ba, tương ứng 12 vCore." },
            { id: "tier", title: "Cấu hình database", key: true, body: "Bậc dịch vụ: General Purpose, 16 vCore, không có geo-replica." },
            { id: "talk", title: "Ghi chép phỏng vấn người dùng", key: true, body: "Quản lý khu vực: “Tôi xem để quyết định điều hàng giữa các cửa hàng. Xe chạy hai chuyến, 10 giờ và 15 giờ.”\nThu mua: “Tôi xem một lần cuối ngày để đặt hàng.”\nGiám đốc vận hành: “Tôi muốn thấy con số nhúc nhích khi mở ra trước khách.”" },
            { id: "tet", title: "Kế hoạch Tết", key: true, body: "Sẽ mở màn hình cho cửa hàng trưởng: tối đa 240 màn hình cùng lúc." },
            { id: "opt", title: "Báo giá các phương án (dựng)", key: true, body: "A. Bảng tổng hợp, job mỗi 2 phút: 0 USD, 2 tuần làm. Mỗi lần job chạy tốn 45 giây CPU.\nB. Geo-replica cùng region để đọc: 1.900 USD/tháng, 1 tuần làm.\nC. CDC sang kho phân tích: 3.400 USD/tháng, 3 tháng làm." },
          ],
          steps: [
            {
              kind: "number", q: "Riêng màn hình tồn kho đang dùng bao nhiêu vCore ở giờ cao điểm?", unit: "vCore", answer: 6, tolerance: 0.05,
              why: "60 màn hình / 30 giây = 2 câu lệnh mỗi giây. Mỗi câu 3 giây CPU, nên cần 2 × 3 = 6 vCore chạy liên tục.",
              traps: [
                { value: 180, tolerance: 1, why: "Con số này giả định cả 60 màn hình tải cùng một khoảnh khắc. Chúng trải ra trong 30 giây." },
                { value: 2, tolerance: 0.05, why: "Đây là số câu lệnh mỗi giây. Mỗi câu tốn bao nhiêu CPU?" },
                { value: 0.1, tolerance: 0.02, why: "Bạn tính cho một màn hình." },
              ],
            },
            {
              kind: "number", q: "Tổng CPU của database ở giờ cao điểm hiện nay là bao nhiêu phần trăm?", unit: "%", answer: 93.75, tolerance: 0.5,
              why: "(9 + 6) / 16 = 93,75%. Chỉ có thu ngân thì 56%. Ở mức gần 94%, câu lệnh nào cũng phải xếp hàng, nên hóa đơn chậm hẳn dù câu lệnh của thu ngân không đổi.",
              traps: [
                { value: 56.25, tolerance: 0.5, why: "Đây là riêng phần thu ngân." },
                { value: 37.5, tolerance: 0.5, why: "Đây là riêng phần màn hình tồn kho." },
                { value: 15, tolerance: 0.1, why: "Đây là số vCore đang dùng. Đổi ra phần trăm của 16." },
              ],
            },
            {
              kind: "one", q: "Một bạn trong team thêm `ApplicationIntent=ReadOnly` vào chuỗi kết nối của màn hình tồn kho và báo “đã tách sang replica”. Với database này, kết quả là gì?",
              options: [
                { t: "Không có gì thay đổi, câu lệnh vẫn chạy trên primary", ok: true, why: "General Purpose không có bản sao để đọc. Chuỗi kết nối được chấp nhận, không lỗi, không tác dụng. Phải kiểm `Updateability` chứ không tin vào cấu hình." },
                { t: "Màn hình lỗi kết nối vì bậc này không hỗ trợ", why: "Đáng tiếc là không có lỗi nào. Nếu có lỗi thì đã phát hiện ngay." },
                { t: "Câu báo cáo chạy ở replica, thu ngân hết chậm", why: "Đúng với Premium, Business Critical hoặc Hyperscale có replica. Xem lại bậc dịch vụ trong bằng chứng." },
                { t: "Câu báo cáo vẫn ở primary nhưng được ưu tiên thấp hơn", why: "Tùy chọn này chỉ để định tuyến kết nối, không đặt mức ưu tiên CPU." },
              ],
            },
            {
              kind: "number", q: "Chiều nay bạn đổi chu kỳ tải lại từ 30 giây thành 5 phút. Tổng CPU giờ cao điểm còn bao nhiêu phần trăm?", unit: "%", answer: 60, tolerance: 0.5,
              why: "60 / 300 × 3 = 0,6 vCore. (9 + 0,6) / 16 = 60%. Một con số cấu hình, không cần mua gì, thu ngân bình thường trở lại trong ngày.",
              traps: [
                { value: 56.25, tolerance: 0.4, why: "Bạn cho màn hình về 0. Nó vẫn chạy, chỉ thưa hơn 10 lần." },
                { value: 75, tolerance: 0.5, why: "Từ 30 giây lên 5 phút là thưa hơn 10 lần, không phải 2 lần." },
              ],
            },
            {
              kind: "one", q: "Dựa trên phỏng vấn, bạn đề nghị SLA độ tươi nào?",
              options: [
                { t: "Trễ tối đa 5 phút, hiện rõ giờ cập nhật trên màn hình", ok: true, why: "Quyết định sớm nhất phụ thuộc số liệu là chuyến xe, hai lần mỗi ngày. 5 phút là quá đủ, và giờ cập nhật trả lời câu hỏi của giám đốc." },
                { t: "Dưới 1 giây, đúng chữ “real-time” giám đốc yêu cầu", why: "Không người nào được phỏng vấn ra quyết định theo giây. Bạn sẽ trả tiền hằng tháng cho một con số nhúc nhích." },
                { t: "Cập nhật một lần cuối ngày cho nhẹ hệ thống", why: "Đủ cho thu mua, nhưng quản lý khu vực cần số trước chuyến 10 giờ và 15 giờ." },
                { t: "Chưa chốt con số, chờ xem phản ứng rồi tính", why: "Không có số thì không chọn được phương án, và lần sau có người kêu chậm thì không ai biết đúng hay sai." },
              ],
            },
            {
              kind: "number", q: "Giữ nguyên thiết kế với chu kỳ 5 phút. Giờ cao điểm Tết, CPU sẽ là bao nhiêu phần trăm?", unit: "%", answer: 90, tolerance: 0.5,
              why: "240 / 300 × 3 = 2,4 vCore cho màn hình, cộng 12 của thu ngân là 14,4 / 16 = 90%. Vượt mức 80%. Cách chữa trong ngày mua được 8 tuần, chưa phải giải pháp cho Tết.",
              traps: [
                { value: 78.75, tolerance: 0.5, why: "Bạn dùng 60 màn hình. Kế hoạch Tết là 240." },
                { value: 71.25, tolerance: 0.5, why: "Bạn dùng 9 vCore của ngày thường. Tết, thu ngân cần 12." },
                { value: 225, tolerance: 1, why: "Bạn dùng lại chu kỳ 30 giây. Chu kỳ đã đổi thành 5 phút." },
              ],
            },
            {
              kind: "one", q: "Bạn chọn phương án nào cho Tết?",
              options: [
                { t: "A. Bảng tổng hợp, job mỗi 2 phút", ok: true, why: "45 giây CPU mỗi 120 giây là 0,375 vCore, tổng (12 + 0,375) / 16 ≈ 77%, đạt mức 80%. Trễ 2 phút, trong SLA. Xong trong 2 tuần, không tốn thêm tiền, và số màn hình tăng nữa cũng không đổi chi phí." },
                { t: "B. Geo-replica cùng region để đọc", why: "Kỹ thuật thì đạt: primary còn 75%. Nhưng 1.900 USD mỗi tháng vượt ngân sách 500, và mỗi lần mở màn hình vẫn chờ câu lệnh 3 giây." },
                { t: "C. CDC sang kho phân tích", why: "3 tháng làm trong khi còn 8 tuần, và 3.400 USD mỗi tháng cho hai câu hỏi đã biết trước." },
                { t: "Giữ chu kỳ 5 phút, theo dõi rồi tính sau Tết", why: "Dự báo 90% CPU ở tuần bán chạy nhất năm. Bạn đã có số nói rằng nó không đủ." },
              ],
            },
            {
              kind: "one", q: "Bạn trả lời giám đốc vận hành thế nào?",
              options: [
                { t: "“Số liệu trễ tối đa 5 phút, có giờ cập nhật. Chuyến xe sớm nhất là 10 giờ nên vẫn kịp. Nếu có quyết định nào cần nhanh hơn, anh cho em biết, em báo giá.”", ok: true, why: "Có con số, gắn với quyết định thật, và để ngỏ cửa kèm cái giá. Người nghe có thể đồng ý hoặc đưa thêm thông tin." },
                { t: "“Real-time sẽ làm sập quầy thu ngân nên không làm được. Bên em chỉ hỗ trợ được mức cập nhật 5 phút một lần, mong anh thông cảm cho đội kỹ thuật.”", why: "Không đúng sự thật: làm được, chỉ là tốn tiền. Nói “không làm được” khiến họ tìm người khác làm giúp." },
                { t: "“Vâng, bên em sẽ làm real-time. Trước mắt để 5 phút, sau Tết đội sẽ nghiên cứu giải pháp phù hợp để đáp ứng đúng yêu cầu của anh.”", why: "Bạn vừa hứa một dự án không ai cần và chưa có ngân sách." },
                { t: "“Theo best practice, OLTP và OLAP phải tách riêng, nên cần xây kho dữ liệu chuẩn. Đề nghị anh duyệt ngân sách 3.400 USD mỗi tháng cho giai đoạn đầu.”", why: "Dùng thuật ngữ thay cho lý do. Nhu cầu thật chỉ là hai chuyến xe và một lần đặt hàng." },
              ],
            },
          ],
          debrief: "Quyết định cuối cùng dựa trên ba con số: 94% hôm nay, 90% vào Tết nếu chỉ chữa tạm, 77% với bảng tổng hợp. Ghi thêm điều kiện xem lại: khi có trên ba loại câu hỏi mới mỗi tháng mà bảng tổng hợp không trả lời được, hãy tính lại phương án B hoặc C.",
        },
      ],
      recall: [
        {
          q: "Đọc từ bản sao chỉ đọc, dashboard thỉnh thoảng thiếu các đơn vừa bán. Đồng nghiệp bảo “chắc bản sao hỏng”. Giải thích nào hợp lý nhất?",
          options: [
            { t: "Bản sao luôn trễ hơn primary một khoảng không cố định", ok: true, why: "Thường là chục ms tới vài giây, nhưng tải nặng trên bản sao có thể kéo dài hơn. Báo cáo phải chấp nhận hoặc hiển thị độ trễ." },
            { t: "Bản sao mất dữ liệu khi tải cao, cần dựng lại từ đầu", why: "Dữ liệu tới muộn chứ không mất. Đợi thêm một chút rồi đọc lại là thấy." },
            { t: "Câu báo cáo thiếu `NOLOCK` nên bị khóa chặn", why: "Đọc trên bản sao dùng snapshot isolation, không bị lệnh ghi khóa." },
            { t: "Đơn hàng chưa được commit ở primary", why: "Thu ngân đã in hóa đơn nghĩa là giao dịch đã commit. Phần thiếu nằm ở khâu sao chép." },
          ],
        },
        {
          q: "Job tổng hợp cộng dồn: mỗi đơn mới thì `Revenue += Total`. Sau hai tuần, số liệu lệch với bảng đơn. Nguyên nhân dễ gặp nhất?",
          options: [
            { t: "Đơn bị hủy, bị sửa, hoặc job chạy lại nên cộng hai lần", ok: true, why: "Cộng dồn chỉ đúng khi mỗi thay đổi được tính đúng một lần. Tính lại cả khoảng ngày thì tự sửa được sai lệch." },
            { t: "`DECIMAL(18,2)` làm tròn mất tiền ở mỗi phép cộng", why: "`DECIMAL` cộng chính xác với tiền có hai chữ số. Đây là vấn đề của `FLOAT`." },
            { t: "Bảng tổng hợp thiếu index nên đọc sót dòng", why: "Thiếu index làm chậm, không làm sai kết quả." },
            { t: "Bản sao chỉ đọc bị trễ vài giây so với primary", why: "Trễ vài giây không tích lại thành sai lệch sau hai tuần." },
          ],
        },
      ],
    },

    "l-microservices": {
      can: "Tìm ra thời gian giao hàng đang mất ở đâu bằng số, tính được việc tách service có vừa sức đội không, và viết ADR cho CTO đọc trong ba phút.",
      master: ["M3", "M5"],
      minutes: 75,
      sections: [
        {
          h: "Microservices giải bài toán nào",
          p: [
            "Nó cho nhiều **đội** triển khai độc lập, và cho phép scale hoặc chọn công nghệ riêng từng phần. Đổi lại, mọi lời gọi hàm giữa hai phần thành lời gọi mạng: có độ trễ, có lỗi một nửa, không còn transaction chung.",
            "Tám người ngồi một phòng thì chưa có bài toán đầu tiên. Định luật Conway nói hệ thống sẽ mang hình của cách tổ chức giao tiếp: một đội chia ra tám service thì tám service đó vẫn được sửa cùng lúc bởi cùng một nhóm người.",
          ],
        },
        {
          h: "Đo trước khi kê đơn",
          p: [
            "Lấy 20 thay đổi gần nhất, ghi mốc: bắt đầu review, xong review, bắt đầu test, xong test, lên production. Thường phần lớn thời gian là **chờ**: chờ QA test tay, chờ cửa sổ phát hành. Tách service không làm hai khoảng chờ đó ngắn lại.",
            "Đo thêm mức dính nhau: bao nhiêu phần trăm pull request sửa từ hai module trở lên? Con số này chính là phần trăm thay đổi sẽ cần phối hợp triển khai nhiều service sau khi tách.",
          ],
        },
        {
          h: "Lộ trình ít hối tiếc",
          list: [
            "**Pipeline**: test tự động và phát hành hằng ngày. Có ích dù sau này tách hay không.",
            "**Modular monolith**: mỗi bounded context một project, gọi nhau qua contract, mỗi module sở hữu bảng của mình. Ép bằng kiểm tra phụ thuộc trong CI.",
            "**Tách có lý do**: chỉ những module có nhu cầu scale khác hẳn, nhịp thay đổi khác hẳn, hoặc yêu cầu cô lập riêng. Dùng strangler fig: chuyển dần từng luồng, bản cũ còn đó để quay lại.",
          ],
          p: ["Ranh giới sai trong monolith thì sửa bằng một lần refactor. Ranh giới sai giữa hai service thì sửa bằng một dự án di chuyển dữ liệu."],
        },
        {
          h: "Distributed monolith",
          p: ["Dấu hiệu: phải triển khai ba service cùng lúc, đổi một bảng làm vỡ service khác, một service chết là tất cả chết. Bạn trả đủ giá của hệ phân tán và không nhận được gì. Nguyên nhân gốc thường là tách theo tầng kỹ thuật hoặc dùng chung database."],
        },
      ],
      fix: {
        title: "Ép ranh giới module bằng test, chưa cần mạng",
        code: cs`// Quy ước: module A chỉ được tham chiếu Shop.B.Contracts, không được tham chiếu Shop.B
[Fact]
public void Module_chi_goi_nhau_qua_contracts()
{
    var modules = new[] { typeof(Orders.Module), typeof(Catalog.Module), typeof(Billing.Module) };

    var violations =
        from m in modules
        let self = m.Assembly.GetName().Name!
        from dep in m.Assembly.GetReferencedAssemblies()
        where dep.Name!.StartsWith("Shop.")
           && dep.Name != "Shop.Shared"
           && !dep.Name.EndsWith(".Contracts")
        select $"{self} -> {dep.Name}";

    Assert.Empty(violations);
}`,
        why: [
          "Test này đỏ ngay trong pull request phá ranh giới, khi sửa chỉ mất vài phút.",
          "Sau này tách một module ra service thì phần còn lại đã nói chuyện với nó qua contract. Bạn thay cách gọi, không phải gỡ dây.",
        ],
      },
      mistakes: [
        { wrong: "Phản đối CTO bằng câu “đội mình chưa đủ trưởng thành cho microservices”.", right: "Đưa số: thời gian mất ở đâu, tách xong thì con số nào đổi, tốn bao nhiêu tuần-người, và phương án khác đạt cùng mục tiêu." },
        { wrong: "Gật đầu với hạn 6 tháng rồi tách theo tầng: service API, service nghiệp vụ, service dữ liệu.", right: "Tách theo năng lực nghiệp vụ, mỗi phần sở hữu dữ liệu của mình. Tách theo tầng thì mọi tính năng đều đi qua cả ba service." },
      ],
      followUp: "Hỏi 6 tháng đến từ đâu: cam kết với nhà đầu tư, tuyển dụng, hay một sự cố cụ thể? Rồi giữ nguyên thời hạn và đổi phạm vi. Đề nghị: trong 6 tháng, tách **một** service có lý do rõ nhất và đưa nó lên production, kèm pipeline phát hành hằng ngày cho phần còn lại. Nói bằng số cái giá của phương án đầy đủ: cần bao nhiêu tuần-người, tính năng nào phải dừng. Đặt mốc kiểm tra ở tháng thứ hai với chỉ số đã thống nhất, ví dụ lead time, để quyết định đi tiếp hay dừng. Nếu CTO vẫn chọn làm hết, hãy ghi quyết định và rủi ro vào ADR có tên người quyết, rồi thực hiện nghiêm túc và báo số hằng tháng. Lead có quyền không đồng ý, nhưng không có quyền ngầm làm chậm.",
      practice: [
        {
          type: "steps",
          title: "Tám service trong sáu tháng: kiểm bằng số",
          minutes: 25,
          brief: [
            "Công ty giao vận, 11 lập trình viên, một monolith ASP.NET Core. CTO muốn tách thành 8 service trong 6 tháng (26 tuần). Lý do nêu ra: “Khách chờ tính năng quá lâu, và mỗi sáng 8 giờ cả hệ thống chậm”.",
            "Bạn có một tuần để lấy số. Dưới đây là kết quả.",
          ],
          code: {
            lang: "text",
            text: raw`Lead time trung bình của 20 thay đổi gần nhất (ngày làm việc)
  Chờ và làm review            1,4
  Chờ và chạy QA test tay      4,0
  Chờ cửa sổ phát hành         3,5
  Build và triển khai          0,6
  Tổng                         9,5

50 thay đổi mỗi tháng. 46% sửa từ 2 module trở lên.

Module          CPU giờ cao điểm   Thay đổi/tháng   Dùng chung bảng với
Tính tuyến             71%               1           không
Đơn hàng               12%              21           Khách hàng, Đối soát
Khách hàng              6%              12           Đơn hàng
Đối soát                5%              11           Đơn hàng, Khách hàng
4 module còn lại        6%               5           Đơn hàng

Ước lượng tách: 9 tuần-người mỗi module, cộng 20 tuần-người cho nền tảng
(pipeline, tracing, triển khai, bảo mật giữa các service).
Cam kết với khách hàng: 75% thời gian của đội dành cho tính năng.`,
          },
          steps: [
            {
              kind: "number", q: "Bao nhiêu phần trăm lead time là khâu QA test tay và chờ cửa sổ phát hành?", unit: "%", answer: 78.9, tolerance: 0.5,
              why: "(4,0 + 3,5) / 9,5 = 78,9%. Gần bốn phần năm thời gian khách chờ nằm ở hai khâu không liên quan tới việc code nằm trong mấy service.",
              traps: [
                { value: 7.5, tolerance: 0.05, why: "Đây là số ngày. Đổi ra phần trăm của 9,5." },
                { value: 42.1, tolerance: 0.5, why: "Đây mới là phần QA." },
                { value: 36.8, tolerance: 0.5, why: "Đây mới là phần chờ phát hành." },
              ],
            },
            {
              kind: "number", q: "Tách theo ranh giới module hiện tại. Mỗi tháng có bao nhiêu thay đổi phải phối hợp triển khai từ hai service trở lên?", unit: "thay đổi/tháng", answer: 23, tolerance: 0.5,
              why: "46% của 50 là 23. Gần một nửa công việc sẽ khó hơn hiện nay: hai pipeline, hai lần triển khai theo đúng thứ tự, tương thích ngược giữa các phiên bản.",
              traps: [
                { value: 27, tolerance: 0.5, why: "Đây là số thay đổi nằm gọn trong một module." },
                { value: 46, tolerance: 0.4, why: "46 là phần trăm. Có 50 thay đổi mỗi tháng." },
              ],
            },
            {
              kind: "number", q: "Giữ đúng cam kết với khách hàng thì tách cả 8 module mất bao nhiêu tuần?", unit: "tuần", answer: 33.5, tolerance: 0.6,
              why: "8 × 9 + 20 = 92 tuần-người. Đội có 11 × 25% = 2,75 người cho việc này. 92 / 2,75 = 33,5 tuần, vượt hạn 26 tuần, chưa tính trễ và chưa tính công vận hành 8 service.",
              traps: [
                { value: 8.4, tolerance: 0.3, why: "Con số này cần cả 11 người dừng mọi tính năng. Cam kết với khách là 75% cho tính năng." },
                { value: 26.2, tolerance: 0.4, why: "Bạn quên 20 tuần-người cho nền tảng. Con số này vừa khít hạn 6 tháng, nên rất dễ tin." },
                { value: 11.2, tolerance: 0.3, why: "Bạn dùng 75%. Đó là phần dành cho tính năng, phần còn lại mới dành cho việc tách." },
              ],
            },
            {
              kind: "one", q: "Nếu được tách đúng một module, bạn chọn module nào?",
              options: [
                { t: "Tính tuyến", ok: true, why: "Chiếm 71% CPU giờ cao điểm, không chung bảng với ai, mỗi tháng đổi một lần. Có lý do scale riêng và gỡ ra ít dây nhất. Nó cũng là thứ làm hệ thống chậm lúc 8 giờ." },
                { t: "Đơn hàng", why: "Thay đổi nhiều nhất nhưng chung bảng với gần như mọi module. Tách nó trước là chọn chỗ đau nhất và rủi ro nhất." },
                { t: "Khách hàng", why: "Trông gọn, nhưng chung bảng với Đơn hàng và chỉ chiếm 6% CPU. Tách xong không vấn đề nào của CTO được giải quyết." },
                { t: "Đối soát", why: "Liên quan tới tiền và chung bảng với hai module. Chưa có lý do scale hay đội riêng để trả giá đó." },
              ],
            },
            {
              kind: "number", q: "Phương án thay thế: test tự động đưa khâu QA còn 0,5 ngày, phát hành hằng ngày đưa khâu chờ còn 0,5 ngày. Hai khâu còn lại giữ nguyên. Lead time mới là bao nhiêu ngày?", unit: "ngày", answer: 3, tolerance: 0.05,
              why: "1,4 + 0,5 + 0,5 + 0,6 = 3,0 ngày, giảm hơn ba lần mà chưa tách gì. Đây là con số trả lời trực tiếp cho câu “khách chờ quá lâu”.",
              traps: [
                { value: 1, tolerance: 0.05, why: "Bạn quên review, build và triển khai." },
                { value: 6, tolerance: 0.05, why: "Bạn mới giảm một trong hai khâu." },
                { value: 8.5, tolerance: 0.05, why: "Bạn trừ 0,5 ở mỗi khâu. Đề nói mỗi khâu còn 0,5 ngày." },
              ],
            },
            {
              kind: "one", q: "Bạn mang đề xuất nào vào phòng CTO?",
              options: [
                { t: "Sửa pipeline trong 3 tháng, tách riêng Tính tuyến trong 6 tháng, xem lại các module khác bằng số đo mới", ok: true, why: "Cả hai lý do CTO nêu ra đều được giải trong hạn 6 tháng: lead time từ 9,5 xuống khoảng 3 ngày, và 8 giờ sáng hết nghẽn. Vẫn có một service thật để học vận hành." },
                { t: "Tách đủ 8 service đúng hạn 6 tháng, xin tạm dừng một phần tính năng đã hứa với khách", why: "Phá cam kết với khách để đạt một mục tiêu mà khách không hề đòi. Lead time vẫn 9,5 ngày vì QA và lịch phát hành không đổi." },
                { t: "Giữ nguyên monolith, vì 11 người là quá ít cho microservices, và tối ưu dần theo thời gian", why: "Kết luận gần đúng nhưng không giải quyết gì. CTO nêu hai vấn đề thật mà đề xuất này không có con số nào cho cả hai." },
                { t: "Tuyển thêm 8 người để mỗi service có một chủ, bắt đầu tách ngay khi đủ người", why: "Người mới cần nhiều tháng để hiểu hệ thống, và khâu nghẽn vẫn là QA với lịch phát hành." },
              ],
            },
            {
              kind: "one", q: "Sau 3 tháng, chỉ số nào cho biết đề xuất đang có kết quả?",
              options: [
                { t: "Lead time dưới 4 ngày, tỷ lệ thay đổi gây lỗi không tăng", ok: true, why: "Đo đúng vấn đề khách kêu, kèm một chỉ số giữ cho việc chạy nhanh không đánh đổi chất lượng." },
                { t: "Số module đã được tách thành service riêng", why: "Đo hoạt động, không đo kết quả. Tách đủ 8 cái mà lead time không đổi thì vẫn là thất bại." },
                { t: "Độ phủ test đạt 80% trên toàn bộ code", why: "Độ phủ cao không đảm bảo QA bớt test tay. Nó là phương tiện, và rất dễ làm đẹp số." },
                { t: "Số lần triển khai mỗi tuần tăng gấp đôi so với hiện nay", why: "Gần đúng, nhưng tăng được bằng cách chia nhỏ thay đổi mà khách vẫn chờ như cũ. Cần đo từ lúc xong code tới lúc khách dùng." },
              ],
            },
          ],
          debrief: "Con số 26,2 tuần là chi tiết đáng nhớ: quên chi phí nền tảng thì kế hoạch trông vừa khít hạn. Phần lớn dự án tách service trượt vì đúng dòng đó.",
        },
        {
          type: "write",
          title: "ADR gửi CTO",
          minutes: 25,
          brief: [
            "Viết ADR cho đúng tình huống vừa tính. Người đọc là CTO, có ba phút, và đang tin rằng cần 8 service.",
            "Dùng số của phần trước. Nêu cả cái giá của phương án bạn chọn, và điều kiện nào khiến bạn đổi ý.",
            "Xóa các dòng gợi ý bắt đầu bằng `>` hoặc để đó, chúng không được tính.",
          ],
          template: raw`# ADR-012: 

## Bối cảnh
> Vấn đề khách và CTO đang gặp, đo bằng số nào. Không viết điều đúng với mọi công ty.

## Quyết định
> Làm gì, trong bao lâu, ai làm. Một người đọc xong phải biết thứ Hai tới làm gì.

## Phương án đã loại
> Ít nhất hai gạch đầu dòng. Mỗi phương án: vì sao người thông minh có thể chọn nó, và số nào khiến ta không chọn.

## Hệ quả
> Cái được và cái mất. Cái mất phải là thứ thật sự gây khó chịu.

## Khi nào xem lại
> Điều kiện đo được, có ngưỡng.
`,
          rules: [
            { name: "Đủ năm mục, mục nào cũng có nội dung", why: "Thiếu mục nào thì người đọc phải hỏi lại mục đó. Mỗi mục cần vài câu thật, không phải một cụm từ.", test: needSections(["bối cảnh", "quyết định", "phương án đã loại", "hệ quả", "khi nào xem lại"], 25) },
            { name: "Bối cảnh có số đo", why: "Không có số thì bối cảnh là ý kiến. Lấy lead time, tỷ lệ thay đổi chạm nhiều module, phần CPU của module nặng nhất.", test: needNumbers("bối cảnh", 4) },
            { name: "Loại ít nhất hai phương án, có lý do", why: "Phương án đã loại cho thấy bạn đã cân nhắc. Mỗi gạch đầu dòng nên dài hơn 10 từ và có lý do riêng.", test: needBullets("phương án đã loại", 2) },
            { name: "Phương án bị loại vì một con số", why: "“Quá phức tạp” dùng được cho mọi phương án. Hãy chỉ ra con số làm nó không khả thi.", test: needNumbers("phương án đã loại", 2) },
            { name: "Điều kiện xem lại có ngưỡng", why: "“Khi cần thiết” nghĩa là không bao giờ. Viết một con số mà ai cũng kiểm được.", test: needNumbers("khi nào xem lại", 1) },
            { name: "Đọc xong trong ba phút", why: "CTO có ba phút, tức khoảng 700 từ. Dài hơn thì phần quan trọng bị đọc lướt.", test: (src) => { const n = words(written(src)); return n <= 700 || `Bài dài ${n} từ, cắt còn dưới 700.`; } },
          ],
          rubric: [
            { name: "Bối cảnh chỉ đúng nguyên nhân", levels: [
              { score: 0, text: "Mô tả monolith cũ và khó bảo trì. Thay tên công ty khác vào vẫn đúng." },
              { score: 1, text: "Có số đo nhưng chưa nối với hai điều CTO phàn nàn." },
              { score: 2, text: "Nối từng lời phàn nàn với một số đo: khách chờ lâu với 79% là QA và chờ phát hành, chậm lúc 8 giờ với 71% CPU của Tính tuyến." },
            ] },
            { name: "Phương án của CTO được đối xử công bằng", levels: [
              { score: 0, text: "Không nhắc tới, hoặc gạt đi bằng một câu như “chưa phù hợp”." },
              { score: 1, text: "Nêu được cái giá nhưng không nêu lợi ích thật của nó." },
              { score: 2, text: "Nói rõ 8 service cho cái gì, rồi cho thấy 33,5 tuần so với 26 và 23 thay đổi mỗi tháng phải phối hợp." },
            ] },
            { name: "Hệ quả xấu là thật", levels: [
              { score: 0, text: "Chỉ có lợi ích, hoặc cái mất kiểu “cần thời gian làm quen”." },
              { score: 1, text: "Nêu cái mất nhưng không nói ai chịu và chịu tới mức nào." },
              { score: 2, text: "Nêu cái mất cụ thể: QA phải đổi cách làm, Đơn hàng vẫn khó sửa thêm ít nhất nửa năm, đội phải trực thêm một service." },
            ] },
            { name: "Làm theo được", levels: [
              { score: 0, text: "Quyết định là một khẩu hiệu như “từng bước hiện đại hóa”." },
              { score: 1, text: "Có việc phải làm nhưng thiếu thời hạn hoặc người phụ trách." },
              { score: 2, text: "Có việc, người, mốc thời gian, chỉ số kiểm ở tháng thứ ba, và ngưỡng khiến ta đổi hướng." },
            ] },
          ],
          model: raw`# ADR-012: Sửa đường phát hành trước, tách riêng module Tính tuyến

## Bối cảnh
Có hai vấn đề: khách chờ tính năng quá lâu, và cả hệ thống chậm lúc 8 giờ sáng.

Đo trên 20 thay đổi gần nhất, từ lúc xong code tới lúc khách dùng mất trung bình 9,5 ngày. Trong đó 4,0 ngày là QA test tay và 3,5 ngày là chờ cửa sổ phát hành, cộng lại 79%. Build và triển khai chỉ mất 0,6 ngày.

Lúc 8 giờ, module Tính tuyến dùng 71% CPU. Bảy module còn lại cộng lại dùng 29%. Tính tuyến không chung bảng với module nào.

46% thay đổi hiện sửa từ hai module trở lên. Bốn module lớn đang dùng chung bảng.

## Quyết định
Trong 3 tháng đầu, hai người (An và Vy) tự động hóa bộ test hồi quy của luồng tạo đơn và đối soát, và chuyển sang phát hành hằng ngày. Mục tiêu lead time dưới 4 ngày; tính ra đạt được khoảng 3 ngày nếu QA còn 0,5 ngày và chờ phát hành còn 0,5 ngày.

Từ tháng thứ 2 tới tháng thứ 6, một người tách Tính tuyến thành service riêng, tự scale theo số tuyến đang chờ. Monolith gọi nó qua một interface đã có, và giữ bản tính cũ sau feature flag để quay lại trong 4 tuần đầu.

Bảy module còn lại ở trong monolith. Mỗi module sở hữu bảng của mình và chỉ gọi nhau qua contract, có test kiểm phụ thuộc chạy trong CI.

## Phương án đã loại
- Tách đủ 8 service trong 6 tháng. Nó cho mỗi phần nhịp phát hành riêng, hợp khi có nhiều đội. Nhưng cần 92 tuần-người, tức 33,5 tuần nếu vẫn giữ 75% thời gian cho tính năng, trong khi hạn là 26 tuần. Khoảng 23 thay đổi mỗi tháng sẽ phải triển khai nhiều service cùng lúc.
- Chỉ nâng máy chủ gấp đôi để hết chậm lúc 8 giờ. Rẻ và nhanh trong một tuần, nhưng phải trả cho 7 module không cần thêm máy, và khách vẫn chờ 9,5 ngày.
- Tách Đơn hàng trước vì nó thay đổi nhiều nhất, 21 lần mỗi tháng. Nó đang chung bảng với gần như mọi module, nên đây là chỗ dễ tạo ra hệ phân tán dính chặt nhất.

## Hệ quả
Được: khách nhận tính năng sớm hơn khoảng ba lần, 8 giờ sáng hết nghẽn, đội có một service thật để học cách vận hành.

Mất: QA phải đổi từ test tay sang viết và nuôi test tự động, tháng đầu sẽ chậm hơn hiện nay. Module Đơn hàng vẫn khó sửa trong ít nhất 6 tháng nữa. Đội phải trực thêm một service, dự tính nửa ngày công mỗi tuần. Nếu công ty tuyển nhanh, ta sẽ phải quay lại câu hỏi này sớm hơn.

## Khi nào xem lại
- Lead time vẫn trên 5 ngày sau tháng thứ 3: nguyên nhân ta xác định đã sai.
- Có từ 3 đội trở lên cùng sửa monolith, hoặc trên 20 lập trình viên.
- Tỷ lệ thay đổi chạm nhiều module xuống dưới 20%: ranh giới đã đủ sạch để tách tiếp với giá thấp.
`,
          debrief: "So bài của bạn với bài mẫu ở mục Phương án đã loại. Bài mẫu nói trước lợi ích thật của 8 service rồi mới đưa con số. CTO đọc tới đó sẽ thấy mình được lắng nghe, và tranh luận tiếp theo là về con số chứ không về quan điểm.",
        },
      ],
      recall: [
        {
          q: "Ba service Đơn hàng, Kho, Thanh toán dùng chung một database. Mỗi service có repo và pipeline riêng. Đánh giá nào đúng?",
          options: [
            { t: "Chúng vẫn dính nhau: đổi một cột có thể làm vỡ cả ba", ok: true, why: "Database chung là một contract ngầm không ai quản lý. Bạn có chi phí của ba service mà không có sự độc lập." },
            { t: "Ổn, vì mỗi service đã triển khai độc lập được", why: "Chạy được pipeline riêng chưa phải độc lập. Đổi schema vẫn phải phối hợp cả ba." },
            { t: "Ổn, miễn là mỗi service dùng một schema khác nhau và không đọc chéo", why: "Nếu thật sự không đọc chéo thì đó là tách dữ liệu, một bước tốt. Nhưng câu hỏi nói chúng dùng chung database, và đọc chéo là chuyện thường gặp nhất." },
            { t: "Sai, vì microservices bắt buộc phải có message broker", why: "Broker là một cách giao tiếp, không phải điều kiện. Vấn đề ở đây là quyền sở hữu dữ liệu." },
          ],
        },
        {
          q: "Tín hiệu nào là lý do **mạnh nhất** để tách một module ra service riêng?",
          options: [
            { t: "Nó cần 20 máy trong giờ cao điểm, phần còn lại chỉ cần 3", ok: true, why: "Nhu cầu scale khác hẳn là lợi ích đo được bằng tiền, và monolith không cho được." },
            { t: "Code của module đó cũ và khó đọc nhất", why: "Code khó đọc chuyển sang service khác vẫn khó đọc, thêm phần mạng. Refactor tại chỗ rẻ hơn." },
            { t: "Lập trình viên phụ trách muốn viết bằng ngôn ngữ khác", why: "Sở thích cá nhân là chi phí tuyển dụng và vận hành cho cả đội về sau." },
            { t: "Module đó có nhiều dòng code nhất", why: "Kích thước không nói gì về nhu cầu độc lập. Một module lớn và gắn kết có thể ở yên." },
          ],
        },
      ],
    },

    "l-upgrade": {
      can: "Xếp thứ tự nâng cấp theo đồ thị phụ thuộc, ước lượng phần phải viết lại, và chọn cách chạy song song mà nghiệp vụ không phải dừng.",
      master: ["M3", "M5"],
      minutes: 45,
      sections: [
        {
          h: "Chia hệ thống theo đường chuyển, không theo dòng code",
          table: {
            head: ["Phần", "Đường sang .NET 10", "Độ khó"],
            rows: [
              ["Thư viện nghiệp vụ thuần", "Chuyển sang .NET Standard 2.0 hoặc multi-target `net48;net10.0`", "Thấp"],
              ["Truy cập dữ liệu bằng EF6", "EF6 bản mới chạy được trên cả hai bên, đổi sang EF Core sau", "Thấp tới vừa"],
              ["Windows Service, job", "Worker Service", "Thấp"],
              ["WCF phía server", "CoreWCF nếu phải giữ nguyên SOAP; gRPC hoặc REST nếu sửa được cả hai đầu", "Vừa"],
              ["Web Forms", "Không có đường chuyển, phải viết lại giao diện", "Cao nhất"],
            ],
          },
          after: [".NET Standard 2.0 là bản cao nhất mà .NET Framework 4.8 dùng được. Chọn 2.1 là mất ngay khả năng dùng chung."],
        },
        {
          h: "Vì sao không viết lại một lần",
          p: [
            "Trong lúc viết lại, nghiệp vụ vẫn đổi. Mỗi thay đổi phải làm hai lần, ở bản cũ và bản mới. Hệ thống mới chỉ có giá trị vào ngày cuối cùng, và mọi rủi ro dồn vào đúng ngày đó.",
            "**Strangler fig**: đặt YARP (reverse proxy của .NET) phía trước. Mỗi lần chuyển một nhóm route sang app mới, phần còn lại vẫn đi về app cũ. Sai thì trỏ route về chỗ cũ trong một phút. Cái giá là phải chạy hai app song song và dùng chung trạng thái đăng nhập, session.",
          ],
        },
        {
          h: "Biên dịch được chưa chắc chạy giống",
          p: [
            "Có những thay đổi hành vi mà compiler không nói:",
          ],
          list: [
            "Bảng mã cũ: `Encoding.GetEncoding(1258)` ném `NotSupportedException`, cho tới khi bạn gọi `Encoding.RegisterProvider(CodePagesEncodingProvider.Instance)`.",
            "`BinaryFormatter`: từ .NET 9 gọi là ném `PlatformNotSupportedException`. Session, cache và file cũ lưu bằng nó phải đổi định dạng trước.",
            "Số thực: `(0.1 + 0.2).ToString()` ra `0.30000000000000004`, trên .NET Framework ra `0.3`. File xuất và chữ ký số tính trên chuỗi sẽ khác.",
            "So sánh chuỗi theo vùng: từ .NET 5 dùng ICU thay cho NLS trên Windows, thứ tự sắp xếp và `IndexOf` có thể khác.",
          ],
          after: ["Vì vậy test phải so **kết quả đầu ra** của hai bản trên cùng dữ liệu thật, gọi là characterization test: nó ghi lại hệ thống đang làm gì, kể cả những chỗ kỳ quặc."],
        },
        {
          h: "Công cụ",
          p: [
            ".NET Upgrade Assistant đã ngừng phát triển; Microsoft chuyển hướng sang agent hiện đại hóa của GitHub Copilot. Công cụ nào cũng chỉ giúp phần cơ học: đổi định dạng project, tìm API đã mất. Nó không biết route nào quan trọng với kinh doanh, và không viết lại Web Forms thay bạn.",
          ],
        },
      ],
      fix: {
        title: "App mới đứng trước, route chưa chuyển thì về app cũ",
        code: cs`var builder = WebApplication.CreateBuilder(args);
builder.Services.AddControllers();
builder.Services.AddReverseProxy().LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

// Đọc session của app Web Forms trong giai đoạn chạy song song
builder.Services.AddSystemWebAdapters()
    .AddJsonSessionSerializer(o => o.RegisterKey<int>("CustomerId"))   // chỉ những khóa thật sự cần
    .AddRemoteAppClient(o =>
    {
        o.RemoteAppUrl = new(builder.Configuration["LegacyUrl"]!);
        o.ApiKey = builder.Configuration["RemoteAppApiKey"]!;
    })
    .AddSessionClient();

var app = builder.Build();
app.UseSystemWebAdapters();
app.MapControllers();        // route đã chuyển được xử lý tại đây
app.MapReverseProxy();       // phần còn lại đi về app .NET Framework 4.8
app.Run();`,
        why: [
          "App cũ cần cấu hình đối ứng (`AddRemoteAppServer`, `AddSessionServer`) với cùng API key.",
          "Mỗi khóa session phải đăng ký kiểu. Đây là dịp để liệt kê xem ai đang nhét gì vào session.",
        ],
      },
      mistakes: [
        { wrong: "Bắt đầu từ Web Forms vì đó là phần cũ nhất và khó nhất.", right: "Bắt đầu từ thư viện dưới cùng và một job không có giao diện. Khi đụng tới UI thì phần lõi đã chạy ổn trên .NET 10." },
        { wrong: "Vừa nâng .NET, vừa đổi EF6 sang EF Core, vừa đổi giao diện trong một lần chuyển.", right: "Mỗi lần đổi một thứ. Khi kết quả lệch, bạn phải biết lệch vì cái gì." },
      ],
      followUp: "Cách ít sửa nhất là System.Web adapters với remote app session: app mới gọi về một endpoint trên app cũ để đọc và ghi session, app cũ vẫn là chủ. Phải khai kiểu cho từng khóa và dùng serializer JSON. Cái giá là thêm một lời gọi nội bộ mỗi request cần session, và session bị khóa trong lúc ghi, nên route nào chỉ đọc thì khai báo chỉ đọc. Trước khi làm, rà session: thường chỉ vài khóa là cần thật, phần còn lại là DataSet nhét vào cho tiện. Đăng nhập thì tách riêng: dùng chung cookie hoặc chuyển sang một nhà cung cấp OIDC mà cả hai app cùng tin. Không cho hai app cùng đọc một kho session nhị phân, vì định dạng `BinaryFormatter` không còn chạy trên .NET mới. Đích cuối là bỏ session: dữ liệu giỏ hàng, bước đang làm dở lưu vào database hoặc Redis với schema rõ ràng.",
      sources: [
        { t: "Chuyển session từ ASP.NET Framework sang ASP.NET Core", u: "https://learn.microsoft.com/aspnet/core/migration/fx-to-core/areas/session" },
        { t: ".NET Standard và phiên bản .NET Framework hỗ trợ", u: "https://learn.microsoft.com/dotnet/standard/net-standard" },
        { t: "ICU thay cho NLS từ .NET 5", u: "https://learn.microsoft.com/dotnet/core/compatibility/globalization/5.0/icu-globalization-api" },
      ],
      practice: [
        {
          type: "steps",
          title: "Lập kế hoạch nâng cấp hệ thống bảo hiểm 420.000 dòng",
          minutes: 25,
          brief: [
            "Công ty bảo hiểm chạy .NET Framework 4.8. Ban giám đốc hỏi: “Viết lại hết trong 14 tháng, hay làm dần?”. Bạn có danh sách project và vài số đo.",
            "Đội có 5 lập trình viên, 60% thời gian dành cho nâng cấp, mỗi tháng 20 ngày làm việc.",
          ],
          code: {
            lang: "text",
            text: raw`Project                  Dòng code   Phụ thuộc
Common.Utils                18.000   không
Domain                      95.000   Common.Utils
Data (EF6)                  60.000   Domain
Pricing.Wcf (WCF server)    25.000   Domain, Data
Jobs (Windows Service)      32.000   Domain, Data
Web (Web Forms)            190.000   Domain, Data, gọi Pricing.Wcf

Web: 180 trang. 60 trang không có lượt xem nào trong 12 tháng, phòng nghiệp vụ
xác nhận bỏ được. 35 trang nhận 80% lượt xem.
Viết lại một trang: trung bình 2,5 ngày công, đã gồm test.
Nghiệp vụ yêu cầu 12 thay đổi mỗi tháng trên phần Web.

Session: trung bình 180 KB mỗi người dùng, 90 request/giây ở giờ cao điểm.
Pricing.Wcf được Web gọi, và 2 đại lý bên ngoài gọi qua SOAP. Hợp đồng với đại lý
giữ nguyên giao diện SOAP tới hết năm sau.`,
          },
          steps: [
            {
              kind: "order", q: "Xếp thứ tự công việc.",
              items: [
                { t: "Viết characterization test cho Pricing và luồng phát hành hợp đồng", why: "Test phải ghi lại hành vi của bản cũ trước khi bất kỳ dòng nào bị đụng tới." },
                { t: "Chuyển Common.Utils sang .NET Standard 2.0", why: "Nó không phụ thuộc ai và mọi project khác phụ thuộc nó, nên phải đi trước các project đó." },
                { t: "Chuyển Domain sang .NET Standard 2.0", why: "Domain cần Common.Utils đã chuyển xong, và Data không chuyển được nếu Domain chưa chuyển." },
                { t: "Multi-target Data với EF6 cho net48 và net10.0", why: "Data tham chiếu Domain nên phải chờ Domain. Cả Jobs lẫn Web mới đều cần nó." },
                { t: "Đưa Jobs lên .NET 10 và chạy so kết quả với bản cũ", why: "Host đầu tiên trên .NET 10 nên là thứ không có giao diện và chạy lại được, để lộ lỗi hành vi trước khi khách nhìn thấy." },
                { t: "Đặt YARP trước Web và chuyển dần từng nhóm trang", why: "Khách sẽ đụng trực tiếp phần này, nên phần lõi phải chạy ổn trên .NET 10 trước đã." },
                { t: "Tắt app Web Forms", why: "Chỉ tắt được khi không còn route nào trỏ về nó." },
              ],
              why: "Đi từ dưới lên theo đồ thị phụ thuộc, từ ít người nhìn thấy tới nhiều người nhìn thấy. Mỗi bước tự có giá trị: dừng ở bất kỳ đâu hệ thống vẫn chạy.",
            },
            {
              kind: "number", q: "Phần lõi dùng lại được gồm Common.Utils, Domain và Data. Nó chiếm bao nhiêu phần trăm số dòng code?", unit: "%", answer: 41.2, tolerance: 0.4,
              why: "(18 + 95 + 60) / 420 = 173 / 420 = 41,2%. Phần lõi này được cả hai bản dùng chung trong suốt giai đoạn chuyển tiếp, nên luật nghiệp vụ chỉ sửa một lần.",
              traps: [
                { value: 45.2, tolerance: 0.4, why: "Đây là phần Web Forms, thứ phải viết lại." },
                { value: 54.8, tolerance: 0.4, why: "Bạn tính mọi thứ trừ Web. Pricing.Wcf và Jobs là host, cần cách chuyển riêng." },
                { value: 26.9, tolerance: 0.4, why: "Bạn quên Data. EF6 bản mới chạy được trên cả hai bên." },
              ],
            },
            {
              kind: "number", q: "Viết lại giao diện mất bao nhiêu tháng?", unit: "tháng", answer: 5, tolerance: 0.1,
              why: "Bỏ 60 trang chết còn 120 trang × 2,5 = 300 ngày công. Đội có 5 × 60% × 20 = 60 ngày công mỗi tháng. 300 / 60 = 5 tháng. Một câu hỏi cho phòng nghiệp vụ đã bớt được 2,5 tháng.",
              traps: [
                { value: 7.5, tolerance: 0.1, why: "Bạn viết lại cả 180 trang. Có trang nào không cần viết lại không?" },
                { value: 3, tolerance: 0.1, why: "Bạn dùng 100% thời gian của đội. Chỉ 60% dành cho nâng cấp." },
                { value: 1.46, tolerance: 0.05, why: "35 trang nhận 80% lượt xem nên làm trước, nhưng những trang còn dùng khác vẫn phải làm xong mới tắt được app cũ." },
              ],
            },
            {
              kind: "number", q: "Nếu viết lại toàn bộ trong 14 tháng rồi mới chuyển một lần, bao nhiêu thay đổi nghiệp vụ phải làm ở cả hai bản?", unit: "thay đổi", answer: 168, tolerance: 1,
              why: "12 thay đổi × 14 tháng = 168 thay đổi, mỗi cái làm hai lần và phải khớp nhau. Với cách chuyển từng nhóm trang, chỉ thay đổi rơi vào trang đang chuyển dở mới bị gấp đôi.",
              traps: [
                { value: 336, tolerance: 1, why: "Đây là tổng số lần sửa ở cả hai bản. Câu hỏi là số thay đổi phải làm hai lần." },
                { value: 60, tolerance: 1, why: "14 tháng là thời gian của phương án viết lại toàn bộ, không phải 5 tháng của phần giao diện." },
              ],
            },
            {
              kind: "number", q: "App mới đọc session từ app cũ ở mỗi request. Giờ cao điểm, hai app trao đổi bao nhiêu MB mỗi giây chỉ cho việc đọc?", unit: "MB/giây", answer: 16.2, tolerance: 0.3,
              why: "90 request/giây × 180 KB = 16.200 KB, tức 16,2 MB mỗi giây, chưa tính ghi lại. Mạng nội bộ chịu được, nhưng mỗi request phải serialize 180 KB hai lần. Rà session xuống còn vài khóa trước khi chia sẻ.",
              traps: [
                { value: 129.6, tolerance: 1, why: "Đây là megabit mỗi giây. Đề hỏi megabyte." },
                { value: 0.18, tolerance: 0.01, why: "Đây là một request." },
                { value: 2, tolerance: 0.05, why: "Bạn chia 180 cho 90. Mỗi request đọc 180 KB, có 90 request mỗi giây." },
              ],
            },
            {
              kind: "one", q: "Bạn chia sẻ session giữa hai app thế nào?",
              options: [
                { t: "App cũ giữ session, app mới đọc vài khóa cần qua System.Web adapters", ok: true, why: "Một chủ duy nhất, có kiểu rõ ràng, và danh sách khóa được khai nhỏ dần tới khi bỏ hẳn." },
                { t: "Cả hai app cùng đọc kho session trong SQL Server do ASP.NET cũ ghi", why: "Dữ liệu ở đó được serialize bằng `BinaryFormatter`, thứ đã ném lỗi khi gọi trên .NET 9 trở lên." },
                { t: "Đóng cả session vào JWT để app nào cũng đọc được", why: "180 KB trong mỗi request, vượt xa giới hạn header thông thường. Token cũng không thu hồi hay sửa giữa chừng được." },
                { t: "Bắt người dùng đăng nhập lại khi sang trang đã chuyển", why: "Dễ làm, nhưng trong nhiều tháng khách nhảy qua lại giữa trang cũ và mới liên tục. Mất luôn dữ liệu đang nhập dở." },
              ],
            },
            {
              kind: "one", q: "Pricing.Wcf chuyển sang gì?",
              options: [
                { t: "CoreWCF trên .NET 10, giữ nguyên contract SOAP", ok: true, why: "Hai đại lý không phải sửa gì, đúng hợp đồng. Web mới có thể gọi thẳng thư viện nghiệp vụ hoặc gRPC sau này." },
                { t: "gRPC cho nhanh, gửi file proto cho hai đại lý", why: "Hợp đồng giữ giao diện SOAP tới hết năm sau. Đây là lựa chọn tốt cho lời gọi nội bộ, không phải cho đối tác." },
                { t: "REST API có OpenAPI, đại lý tự chuyển đổi", why: "Cũng vướng hợp đồng. Bạn đang đẩy chi phí nâng cấp của mình sang đối tác." },
                { t: "Để lại trên .NET Framework 4.8 vô thời hạn", why: "Tạm được trong lúc chuyển, nhưng nó giữ Domain và Data ở trạng thái multi-target mãi, và luật tính giá là phần quan trọng nhất." },
              ],
            },
            {
              kind: "many", q: "Bộ test so sánh hai bản cần bắt được những khác biệt hành vi nào khi chuyển từ .NET Framework 4.8 sang .NET 10?",
              options: [
                { t: "File xuất bằng bảng mã Windows-1258 ném `NotSupportedException`", ok: true, why: "Phải đăng ký `CodePagesEncodingProvider`. Hệ thống Việt Nam lâu năm rất hay có loại file này." },
                { t: "Chuỗi của số `double` dài hơn, làm sai chữ ký tính trên chuỗi", ok: true, why: "Từ .NET Core 3.0, `ToString()` in đủ chữ số để đọc lại đúng giá trị." },
                { t: "Dữ liệu cache cũ lưu bằng `BinaryFormatter` không đọc lại được", ok: true, why: "Từ .NET 9, gọi `BinaryFormatter` là ném `PlatformNotSupportedException`." },
                { t: "Phép cộng trên `decimal` cho kết quả làm tròn khác", why: "`decimal` tính như nhau trên hai nền tảng. Tiền tính bằng `decimal` không phải chỗ lo." },
                { t: "`Math.Round(2.5)` đổi từ 2 thành 3", why: "Mặc định vẫn làm tròn về số chẵn, kết quả là 2 ở cả hai bên." },
              ],
            },
          ],
          debrief: "Trả lời ban giám đốc: khoảng 5 tháng cho giao diện, cộng thời gian chuyển phần lõi và Pricing, mỗi tháng đều có trang mới chạy thật. So với 14 tháng im lặng rồi chuyển một lần, kèm 168 thay đổi làm hai lần. Bạn không cần nói “big-bang rủi ro”, con số đã nói.",
        },
      ],
      recall: [
        {
          q: "Thư viện dùng chung cần chạy trên cả .NET Framework 4.8 và .NET 10, và ở bản .NET 10 muốn dùng `Span<T>` sẵn trong runtime để chạy nhanh hơn. Khai target thế nào?",
          options: [
            { t: "Multi-target `net48;net10.0`, dùng `#if` ở vài chỗ khác nhau", ok: true, why: "Mỗi bên được build riêng với API của mình. Phần lớn code vẫn chung." },
            { t: "Chỉ `netstandard2.1` để có API mới hơn", why: ".NET Framework không hỗ trợ .NET Standard 2.1, app cũ sẽ không tham chiếu được." },
            { t: "Chỉ `net10.0`, app cũ gọi qua HTTP", why: "Biến lời gọi hàm thành lời gọi mạng chỉ để né một dòng cấu hình." },
            { t: "Chép code thành hai project riêng, mỗi bên tự sửa cho hợp", why: "Hai bản sẽ lệch nhau từ tuần thứ hai. Multi-target tồn tại để tránh việc này." },
          ],
        },
        {
          q: "Sau khi chuyển nhóm trang tra cứu sang app mới, tỷ lệ lỗi tăng từ 0,1% lên 2%. Với kiến trúc có YARP phía trước, bạn làm gì trước?",
          options: [
            { t: "Trỏ route của nhóm trang đó về app cũ rồi mới tìm nguyên nhân", ok: true, why: "Đây chính là lý do chọn strangler fig: quay lại chỉ là đổi cấu hình route, khách hết lỗi trong vài phút." },
            { t: "Tìm và sửa nóng trên app mới, vì quay lại app cũ là bước lùi", why: "Khách đang chịu lỗi trong lúc bạn tìm. App cũ vẫn chạy tốt ngay bên cạnh." },
            { t: "Khôi phục database về trước lúc chuyển", why: "Chuyển trang tra cứu không đổi dữ liệu. Khôi phục database sẽ mất giao dịch thật." },
            { t: "Tăng số máy của app mới để giảm lỗi", why: "Chưa có bằng chứng lỗi do quá tải. Đoán sai thì lỗi vẫn còn và hóa đơn thì tăng." },
          ],
        },
      ],
    },

    "l-notification": {
      can: "Ước lượng tải, hàng đợi và lưu trữ của một hệ thống thông báo, giữ OTP không bị chiến dịch chặn đường, và viết bộ điều phối đúng khi nhà cung cấp hỏng.",
      master: ["M3", "M2"],
      minutes: 75,
      sections: [
        {
          h: "Nhận và gửi là hai hệ thống khác nhau",
          p: [
            "Phần nhận phải nhanh và không mất: ghi yêu cầu vào hàng đợi bền rồi trả lời. Phần gửi phụ thuộc nhà cung cấp SMS, email, FCM, APNs: họ có giới hạn tốc độ, có lúc chậm, có lúc sập. Hàng đợi ở giữa để cao điểm chỉ làm hàng dài ra.",
            "Kèm theo mỗi thông báo: mã duy nhất, loại, người nhận, và **hạn dùng**. Không có hạn dùng thì sau sự cố 2 giờ, hệ thống sẽ hăng hái gửi hàng trăm nghìn mã OTP đã chết.",
          ],
        },
        {
          h: "Chia hàng đợi theo mức chờ được",
          p: [
            "OTP chịu được vài giây. Xác nhận đơn hàng chịu được vài phút. Khuyến mãi chịu được vài giờ. Đặt chung một hàng là bắt OTP xếp sau 2 triệu tin khuyến mãi.",
            "Tách hàng thôi chưa đủ: chúng vẫn dùng chung hạn mức của nhà cung cấp. Phải **để dành** một phần hạn mức cho OTP, và khuyến mãi chỉ dùng phần còn lại.",
          ],
        },
        {
          h: "Khi nhà cung cấp trả lỗi",
          table: {
            head: ["Kết quả", "Tin đã đi chưa", "Nên làm"],
            rows: [
              ["Từ chối ngay (429, 503, không kết nối được)", "Chưa", "Thử lại sau, hoặc chuyển nhà cung cấp phụ"],
              ["Hết giờ chờ, không có trả lời", "**Không biết**", "Thử lại đúng nhà cung cấp đó với cùng idempotency key"],
              ["Số điện thoại sai, người dùng chặn", "Không bao giờ đi", "Dừng, đánh dấu địa chỉ hỏng"],
            ],
          },
          after: ["Hàng giữa là chỗ sinh ra tin trùng. Với OTP, gửi trùng tốt hơn không gửi, nên chuyển ngay sang nhà phụ. Với tin khuyến mãi, trùng là phiền khách và tốn tiền, nên chờ."],
        },
        {
          h: "Quyền từ chối và giờ yên lặng",
          p: [
            "Tin quảng cáo ở Việt Nam chịu Nghị định 91/2020/NĐ-CP: chỉ nhắn từ 7 giờ tới 22 giờ, tối đa 3 tin nhắn tới một số trong 24 giờ, trừ khi có thỏa thuận khác, và phải có cách từ chối. Cuối năm 2026 đã có dự thảo nghị định thay thế, nên hãy để các con số này trong cấu hình và hỏi pháp chế trước khi phát hành.",
            "Kiểm quyền từ chối **lúc gửi**, không phải lúc xếp hàng: khách có thể bấm từ chối trong 40 phút tin nằm chờ.",
          ],
        },
        {
          h: "Đo tới tay người nhận",
          p: ["“Đã gửi cho nhà cung cấp” không có nghĩa là tới nơi. Nhà cung cấp gửi lại báo cáo trạng thái qua webhook; đo tỷ lệ tới nơi theo kênh, theo nhà mạng, và thời gian từ lúc yêu cầu tới lúc nhận. Với OTP, đo thêm tỷ lệ người dùng nhập mã thành công."],
        },
      ],
      fix: {
        title: "Để dành hạn mức cho OTP",
        code: cs`// Trước: mọi loại tin dùng chung một giới hạn 200 tin/giây

// Sau: OTP có phần riêng, khuyến mãi dùng phần còn lại
var otpLimit = new TokenBucketRateLimiter(new()
{
    TokenLimit = 50, TokensPerPeriod = 50, ReplenishmentPeriod = TimeSpan.FromSeconds(1), QueueLimit = 500,
});
var bulkLimit = new TokenBucketRateLimiter(new()
{
    TokenLimit = 150, TokensPerPeriod = 150, ReplenishmentPeriod = TimeSpan.FromSeconds(1), QueueLimit = 0,
});

using var lease = await (n.Kind == Kind.Otp ? otpLimit : bulkLimit).AcquireAsync(1, ct);
if (!lease.IsAcquired) return Outcome.Retry;   // trả lại hàng đợi, không đứng chờ trong RAM`,
        why: [
          "50 + 150 đúng bằng hạn mức 200 của nhà cung cấp. Khuyến mãi chạy chậm hơn một chút, OTP không bao giờ chờ sau nó.",
          "Bộ giới hạn này nằm trong một process. Có nhiều worker thì chia hạn mức cho số worker, hoặc đặt bộ đếm chung ở Redis.",
        ],
      },
      mistakes: [
        { wrong: "Một hàng đợi có cột `Priority`, worker đọc theo thứ tự ưu tiên.", right: "Hàng đợi thông thường không sắp lại theo ưu tiên. Dùng hàng riêng cho từng mức, mỗi hàng có worker và hạn mức riêng." },
        { wrong: "Hết giờ chờ ở nhà cung cấp chính thì gửi ngay qua nhà phụ cho mọi loại tin.", right: "Hết giờ chờ là không biết đã gửi chưa. Chỉ chuyển nhà phụ khi gửi trùng chấp nhận được, như OTP." },
      ],
      followUp: "Chia phản ứng theo phút. Trong phút đầu, circuit breaker thấy tỷ lệ lỗi của nhà chính vượt ngưỡng thì mở, ngừng gọi để không đốt thời gian chờ. OTP tự chuyển sang nhà cung cấp phụ, đã ký hợp đồng và được gửi thử một ít tin mỗi ngày, vì nhà phụ chưa từng chạy thật thì không phải phương án. Kiểm hạn mức của nhà phụ có đủ cho OTP không; tin khác không được tranh chỗ. Tin đơn hàng chuyển sang push hoặc email nếu khách có. Khuyến mãi dừng hẳn và nằm chờ trong hàng. Tin nào hết hạn dùng thì bỏ, có đếm số. Màn hình đăng nhập báo khách có thể nhận mã qua email. Khi nhà chính sống lại, breaker cho vài tin thăm dò, rồi tăng dần; hàng khuyến mãi được xả trong giờ cho phép và dưới hạn mức. Sau đó đối soát báo cáo trạng thái để biết tin nào thật sự tới nơi.",
      sources: [
        { t: "Nghị định 91/2020/NĐ-CP về chống tin nhắn rác", u: "https://caselaw.vn/van-ban-phap-luat/375890-nghi-dinh-so-91-2020-nd-cp-ngay-14-08-2020-cua-chinh-phu-ve-chong-tin-nhan-rac-thu-dien-tu-rac-cuoc-goi-rac" },
        { t: "Hạn mức gửi của FCM HTTP v1", u: "https://firebase.google.com/docs/cloud-messaging/scale-fcm" },
      ],
      practice: [
        {
          type: "steps",
          title: "Sức chứa cho 8 triệu thông báo mỗi ngày",
          minutes: 22,
          brief: [
            "Sàn thương mại điện tử gửi 8 triệu thông báo mỗi ngày qua push, SMS và email. Lúc mở chương trình khuyến mãi, tốc độ gấp 15 lần trung bình.",
            "Hôm nay có chiến dịch lúc 10 giờ: 2,4 triệu push và 360.000 SMS. Cùng lúc đó hệ thống tạo 25 mã OTP mỗi giây.",
            "Nhà cung cấp SMS cho tối đa 200 tin/giây. OTP có hạn dùng 5 phút. Mọi con số là số dựng.",
          ],
          steps: [
            {
              kind: "number", q: "Tốc độ đỉnh là bao nhiêu thông báo mỗi giây?", unit: "thông báo/giây", answer: 1389, tolerance: 8,
              why: "8.000.000 / 86.400 = 92,6 mỗi giây trung bình. Nhân 15 được khoảng 1.389. Phần nhận phải chịu được con số này; phần gửi thì không, vì có hàng đợi.",
              traps: [
                { value: 92.6, tolerance: 0.6, why: "Đây là trung bình cả ngày. Còn hệ số cao điểm." },
                { value: 5000, tolerance: 20, why: "Bạn chia cho 24.000. Một ngày có 86.400 giây." },
              ],
            },
            {
              kind: "number", q: "SMS chiến dịch và OTP đang nằm chung một hàng đợi, vào trước gửi trước. Mã OTP được tạo ngay sau khi chiến dịch đổ vào sẽ chờ bao nhiêu phút?", unit: "phút", answer: 30, tolerance: 0.3,
              why: "360.000 tin đứng trước / 200 tin mỗi giây = 1.800 giây = 30 phút. Mã chỉ sống 5 phút, nên trong nửa giờ không ai đăng nhập được bằng SMS.",
              traps: [
                { value: 1800, tolerance: 5, why: "Đây là số giây. Đổi ra phút." },
                { value: 240, tolerance: 1, why: "Bạn dùng 25 tin/giây của OTP. Nhà cung cấp gửi được 200 tin/giây." },
                { value: 5, tolerance: 0.1, why: "5 phút là hạn dùng của mã. Câu hỏi là thời gian nó phải xếp hàng." },
              ],
            },
            {
              kind: "one", q: "Bạn sửa bằng cách nào?",
              options: [
                { t: "Hàng riêng cho OTP, kèm phần hạn mức chỉ OTP được dùng", ok: true, why: "Hàng riêng để không phải xếp sau, hạn mức riêng để không bị nhà cung cấp từ chối vì chiến dịch đã dùng hết." },
                { t: "Hàng riêng cho OTP, hai hàng dùng chung hạn mức 200", why: "Hết xếp hàng ở phía mình, nhưng worker khuyến mãi vẫn dùng cạn hạn mức và OTP nhận lỗi 429." },
                { t: "Tăng số worker SMS lên gấp mười", why: "Nút thắt là hạn mức 200 tin/giây của nhà cung cấp. Thêm worker chỉ thêm lỗi 429." },
                { t: "Kéo dài hạn dùng của OTP lên 45 phút", why: "Khách không chờ 30 phút để đăng nhập, và mã sống lâu làm yếu bảo mật." },
              ],
            },
            {
              kind: "number", q: "Để dành đúng 25 tin/giây cho OTP. Chiến dịch SMS giờ mất bao nhiêu phút?", unit: "phút", answer: 34.3, tolerance: 0.4,
              why: "360.000 / (200 − 25) = 2.057 giây = 34,3 phút. Chiến dịch chậm thêm hơn 4 phút để OTP tới ngay. Đây là một đánh đổi dễ trình bày với marketing. Thực tế nên để dành dư, ví dụ 50 tin/giây.",
              traps: [
                { value: 30, tolerance: 0.3, why: "Chiến dịch không còn được dùng cả 200 tin/giây." },
                { value: 26.7, tolerance: 0.3, why: "Bạn cộng 25 vào hạn mức. Phần để dành lấy ra từ 200." },
              ],
            },
            {
              kind: "number", q: "Marketing muốn 2,4 triệu push xong trong 20 phút. Mỗi worker chạy 50 lời gọi song song, mỗi lời gọi 200 ms. Cần bao nhiêu worker push?", unit: "worker", answer: 8, tolerance: 0,
              why: "2.400.000 / 1.200 giây = 2.000 push mỗi giây. Một worker làm 50 / 0,2 = 250 mỗi giây. 2.000 / 250 = 8. Cộng thêm một worker dự phòng khi triển khai thật.",
              traps: [
                { value: 400, why: "Bạn quên 50 lời gọi song song trong mỗi worker." },
                { value: 480, why: "Kiểm lại đơn vị: 20 phút là 1.200 giây." },
                { value: 40, why: "Một worker làm 250 lời gọi mỗi giây, không phải 50: mỗi lời gọi chỉ mất 0,2 giây." },
              ],
            },
            {
              kind: "number", q: "Lưu nhật ký gửi 90 ngày, mỗi thông báo 600 byte, index thêm 40%. Cần bao nhiêu GB (1 GB = 10⁹ byte)?", unit: "GB", answer: 605, tolerance: 4,
              why: "8 triệu × 90 × 600 byte = 432 GB, nhân 1,4 được 604,8 GB. Đủ lớn để chia bảng theo ngày: xóa dữ liệu cũ bằng cách bỏ cả phân vùng thay vì `DELETE` hàng triệu dòng.",
              traps: [
                { value: 432, tolerance: 3, why: "Đây là dữ liệu chưa tính index." },
                { value: 6.72, tolerance: 0.1, why: "Đây là một ngày." },
                { value: 6048, tolerance: 40, why: "Lệch 10 lần, kiểm lại số chữ số 0." },
              ],
            },
            {
              kind: "number", q: "Nhà cung cấp SMS sập đúng 2 giờ, không có nhà phụ. Khi họ sống lại, bao nhiêu mã OTP trong hàng còn dùng được?", unit: "mã", answer: 7500, tolerance: 20,
              why: "Chỉ những mã tạo trong 5 phút cuối: 25 × 300 = 7.500. Trong hàng có 25 × 7.200 = 180.000 mã. Không có hạn dùng thì hệ thống gửi 172.500 tin vô dụng, tốn tiền và làm chậm những mã còn sống.",
              traps: [
                { value: 180000, tolerance: 100, why: "Đây là tổng số mã đang nằm trong hàng. Phần lớn đã hết hạn." },
                { value: 172500, tolerance: 100, why: "Đây là số mã đã chết." },
                { value: 125, tolerance: 1, why: "25 mã mỗi giây, 5 phút là 300 giây." },
              ],
            },
            {
              kind: "one", q: "Bạn ký với nhà cung cấp phụ, hạn mức 60 tin/giây. Khi nhà chính sập giữa chiến dịch, loại tin nào được chuyển sang?",
              options: [
                { t: "Chỉ OTP; chiến dịch nằm chờ trong hàng tới khi nhà chính sống lại", ok: true, why: "OTP cần 25, nhà phụ có 60, còn chỗ để thử lại. 360.000 tin qua 60 tin/giây mất 100 phút và đè chết OTP." },
                { t: "Tất cả, chia đều theo thứ tự vào hàng", why: "OTP lại xếp sau chiến dịch, đúng lỗi vừa sửa, với hạn mức còn nhỏ hơn." },
                { t: "Chiến dịch, vì marketing đã trả tiền quảng cáo", why: "Khuyến mãi trễ hai giờ vẫn có giá trị. Khách không đăng nhập được thì khuyến mãi cũng vô nghĩa." },
                { t: "Không chuyển gì, chờ nhà chính sống lại để tránh gửi trùng", why: "Gửi trùng một mã OTP gần như vô hại. Không đăng nhập được trong 2 giờ thì không." },
              ],
            },
          ],
          debrief: "Hai con số quyết định thiết kế là 30 phút và 7.500. Con số thứ nhất buộc bạn chia hàng và để dành hạn mức. Con số thứ hai buộc mọi thông báo phải có hạn dùng. Phần còn lại của kiến trúc chỉ là hệ quả.",
        },
        {
          type: "csharp",
          title: "Bộ điều phối một tin SMS",
          minutes: 28,
          brief: [
            "Viết `SmsDispatcher.DispatchAsync`, quyết định số phận của một tin vừa lấy khỏi hàng đợi. Hàng đợi giao ít nhất một lần, và nhiều worker chạy song song.",
            "- Tin đã quá `ExpiresAt` thì trả `Expired`. Không gọi nhà cung cấp.",
            "- Tin `Marketing`: khách đã từ chối thì `Suppressed`; ngoài khung 7:00 tới trước 22:00 giờ Việt Nam thì `Deferred`. Tin `Otp` và `Order` không chịu hai luật này.",
            "- Mỗi `Id` chỉ được gửi thành công một lần, kể cả khi hai worker xử lý cùng lúc. Lần sau trả `Duplicate`.",
            "- Nhà chính ném `ProviderDownException` (chắc chắn chưa gửi): `Otp` và `Order` chuyển sang nhà phụ, `Marketing` trả `Retry`.",
            "- Nhà chính ném `TimeoutException` (không biết đã gửi chưa): `Otp` chuyển sang nhà phụ, các loại khác trả `Retry`.",
            "- Nhà phụ cũng lỗi thì trả `Retry`. Tin nhận `Retry` hoặc `Deferred` phải gửi lại được ở lần giao sau.",
          ],
          given: cs`public enum Kind { Otp, Order, Marketing }

public enum Outcome { Sent, Duplicate, Expired, Suppressed, Deferred, Retry }

public record Notification(string Id, string UserId, Kind Kind, string Text, DateTimeOffset ExpiresAt);

public class ProviderDownException() : Exception("Nhà cung cấp từ chối, tin chưa được gửi");

public interface ISmsProvider
{
    // idempotencyKey: gửi lại cùng khóa tới cùng nhà cung cấp thì khách chỉ nhận một tin
    Task SendAsync(string idempotencyKey, string userId, string text);
}

public interface IPreferences { bool AllowsMarketing(string userId); }

public interface ISendLog
{
    bool TryClaim(string id);   // giành quyền gửi; false nếu đã có người giành. An toàn khi gọi đồng thời.
    void Release(string id);    // trả lại quyền khi tin chưa được gửi
}
`,
          starter: cs`public class SmsDispatcher(ISmsProvider primary, ISmsProvider secondary, IPreferences preferences, ISendLog log)
{
    public async Task<Outcome> DispatchAsync(Notification n, DateTimeOffset now)
    {
        if (n.Kind == Kind.Marketing && (now.Hour < 7 || now.Hour >= 22)) return Outcome.Deferred;

        try
        {
            await primary.SendAsync(n.Id, n.UserId, n.Text);
        }
        catch (Exception)
        {
            await secondary.SendAsync(n.Id, n.UserId, n.Text);
        }
        log.TryClaim(n.Id);
        return Outcome.Sent;
    }
}
`,
          tests: cs`var noon = new DateTimeOffset(2026, 12, 12, 5, 0, 0, TimeSpan.Zero);   // 12:00 trưa giờ Việt Nam
Notification N(Kind kind, string id = "n1", DateTimeOffset? expires = null) => new(id, "u1", kind, "xin chào", expires ?? noon.AddDays(1));

Lab.Check("Gửi thành công qua nhà chính",
    "Luồng bình thường, nhà phụ không được đụng tới.",
    async () =>
    {
        var t = new Rig();
        Expect.Equal(Outcome.Sent, await t.Sms.DispatchAsync(N(Kind.Order), noon), "kết quả");
        Expect.Equal(1, t.Primary.Sent, "số tin qua nhà chính");
        Expect.Equal(0, t.Secondary.Calls, "số lần gọi nhà phụ");
    });

Lab.Check("Tin hết hạn thì bỏ",
    "Mã OTP tới sau khi hết hạn chỉ làm khách bối rối. Kiểm hạn dùng trước mọi việc khác.",
    async () =>
    {
        var t = new Rig();
        Expect.Equal(Outcome.Expired, await t.Sms.DispatchAsync(N(Kind.Otp, expires: noon.AddSeconds(-1)), noon), "kết quả");
        Expect.Equal(0, t.Primary.Calls + t.Secondary.Calls, "số lần gọi nhà cung cấp");
    });

Lab.Check("Tôn trọng khách đã từ chối quảng cáo",
    "Kiểm lúc gửi, và chỉ với tin Marketing. OTP và xác nhận đơn vẫn phải tới.",
    async () =>
    {
        var t = new Rig { Allows = false };
        Expect.Equal(Outcome.Suppressed, await t.Sms.DispatchAsync(N(Kind.Marketing, "a"), noon), "tin quảng cáo");
        Expect.Equal(Outcome.Sent, await t.Sms.DispatchAsync(N(Kind.Otp, "b"), noon), "OTP");
        Expect.Equal(Outcome.Sent, await t.Sms.DispatchAsync(N(Kind.Order, "c"), noon), "xác nhận đơn");
    });

Lab.Check("Giờ yên lặng tính theo giờ Việt Nam",
    "Server chạy giờ UTC. now.Hour là giờ của offset mà DateTimeOffset đang mang, nên phải đổi về UTC+7 trước khi so.",
    async () =>
    {
        foreach (var (utcHour, minute, expected) in new[] { (0, 0, Outcome.Sent), (14, 59, Outcome.Sent), (15, 0, Outcome.Deferred), (20, 0, Outcome.Deferred), (23, 59, Outcome.Deferred) })
        {
            var t = new Rig();
            var now = new DateTimeOffset(2026, 12, 12, utcHour, minute, 0, TimeSpan.Zero);
            Expect.Equal(expected, await t.Sms.DispatchAsync(N(Kind.Marketing), now), $"quảng cáo lúc {now.ToOffset(TimeSpan.FromHours(7)):HH:mm} giờ Việt Nam");
        }
        var night = new Rig();
        Expect.Equal(Outcome.Sent, await night.Sms.DispatchAsync(N(Kind.Otp), new DateTimeOffset(2026, 12, 12, 20, 0, 0, TimeSpan.Zero)), "OTP lúc 3 giờ sáng");
    });

Lab.Check("Hai worker cùng một tin chỉ gửi một lần",
    "Giành quyền bằng TryClaim TRƯỚC khi gửi. Kiểm tra rồi mới ghi sau khi gửi thì cả hai worker đều thấy là chưa gửi.",
    async () =>
    {
        var t = new Rig();
        t.Primary.Delay = 50;
        var all = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => Task.Run(() => t.Sms.DispatchAsync(N(Kind.Otp), noon))));
        Expect.Equal(1, t.Primary.Sent, "số tin đã gửi");
        Expect.Equal(1, all.Count(o => o == Outcome.Sent), "số worker báo Sent");
        Expect.Equal(7, all.Count(o => o == Outcome.Duplicate), "số worker báo Duplicate");
    });

Lab.Check("Nhà chính sập: OTP và đơn hàng qua nhà phụ, quảng cáo chờ",
    "ProviderDownException nghĩa là chắc chắn chưa gửi, nên chuyển nhà không sinh tin trùng. Quảng cáo thì không được chiếm hạn mức nhỏ của nhà phụ.",
    async () =>
    {
        foreach (var kind in new[] { Kind.Otp, Kind.Order })
        {
            var t = new Rig(); t.Primary.Fail = () => new ProviderDownException();
            Expect.Equal(Outcome.Sent, await t.Sms.DispatchAsync(N(kind), noon), $"kết quả của {kind}");
            Expect.Equal(1, t.Secondary.Sent, "số tin qua nhà phụ");
        }
        var m = new Rig(); m.Primary.Fail = () => new ProviderDownException();
        Expect.Equal(Outcome.Retry, await m.Sms.DispatchAsync(N(Kind.Marketing), noon), "kết quả của Marketing");
        Expect.Equal(0, m.Secondary.Calls, "số lần gọi nhà phụ");
    });

Lab.Check("Hết giờ chờ: chỉ OTP được liều gửi trùng",
    "Hết giờ chờ là không biết. Gửi qua nhà phụ có thể khiến khách nhận hai tin. Với OTP thì chấp nhận được, với đơn hàng và quảng cáo thì thử lại cùng nhà với cùng khóa.",
    async () =>
    {
        var otp = new Rig(); otp.Primary.Fail = () => new TimeoutException();
        Expect.Equal(Outcome.Sent, await otp.Sms.DispatchAsync(N(Kind.Otp), noon), "kết quả của Otp");
        foreach (var kind in new[] { Kind.Order, Kind.Marketing })
        {
            var t = new Rig(); t.Primary.Fail = () => new TimeoutException();
            Expect.Equal(Outcome.Retry, await t.Sms.DispatchAsync(N(kind), noon), $"kết quả của {kind}");
            Expect.Equal(0, t.Secondary.Calls, $"số lần gọi nhà phụ của {kind}");
        }
    });

Lab.Check("Tin phải thử lại thì lần sau gửi được",
    "Đã giành quyền mà không gửi được thì phải Release. Quên bước này, lần giao sau báo Duplicate và khách không bao giờ nhận được tin.",
    async () =>
    {
        var t = new Rig();
        t.Primary.Fail = () => new ProviderDownException(); t.Secondary.Fail = () => new TimeoutException();
        Expect.Equal(Outcome.Retry, await t.Sms.DispatchAsync(N(Kind.Otp), noon), "cả hai nhà cùng lỗi");
        t.Primary.Fail = null;
        Expect.Equal(Outcome.Sent, await t.Sms.DispatchAsync(N(Kind.Otp), noon), "lần giao sau khi nhà chính sống lại");

        var night = new DateTimeOffset(2026, 12, 12, 16, 0, 0, TimeSpan.Zero);
        var late = N(Kind.Marketing, "m9", noon.AddDays(3));
        Expect.Equal(Outcome.Deferred, await t.Sms.DispatchAsync(late, night), "quảng cáo lúc 23 giờ");
        Expect.Equal(Outcome.Sent, await t.Sms.DispatchAsync(late, night.AddHours(9)), "cùng tin đó lúc 8 giờ sáng hôm sau");
    });

Lab.Done();

sealed class Rig : IPreferences
{
    public FakeProvider Primary { get; } = new();
    public FakeProvider Secondary { get; } = new();
    public bool Allows = true;
    public SmsDispatcher Sms { get; }
    public Rig() => Sms = new SmsDispatcher(Primary, Secondary, this, new MemoryLog());
    public bool AllowsMarketing(string userId) => Allows;
}

sealed class MemoryLog : ISendLog
{
    readonly HashSet<string> _ids = new();
    public bool TryClaim(string id) { lock (_ids) return _ids.Add(id); }
    public void Release(string id) { lock (_ids) _ids.Remove(id); }
}

sealed class FakeProvider : ISmsProvider
{
    int _calls, _sent;
    public int Calls => _calls;
    public int Sent => _sent;
    public int Delay;
    public Func<Exception>? Fail;
    public async Task SendAsync(string idempotencyKey, string userId, string text)
    {
        Interlocked.Increment(ref _calls);
        if (Delay > 0) await Task.Delay(Delay); else await Task.Yield();
        if (Fail is { } fail) throw fail();
        Interlocked.Increment(ref _sent);
    }
}
`,
          solution: cs`public class SmsDispatcher(ISmsProvider primary, ISmsProvider secondary, IPreferences preferences, ISendLog log)
{
    private static readonly TimeSpan Vietnam = TimeSpan.FromHours(7);

    public async Task<Outcome> DispatchAsync(Notification n, DateTimeOffset now)
    {
        if (now >= n.ExpiresAt) return Outcome.Expired;

        if (n.Kind == Kind.Marketing)
        {
            if (!preferences.AllowsMarketing(n.UserId)) return Outcome.Suppressed;
            if (now.ToOffset(Vietnam).Hour is < 7 or >= 22) return Outcome.Deferred;
        }

        // Giành quyền trước khi gửi, để hai worker không cùng gửi một tin
        if (!log.TryClaim(n.Id)) return Outcome.Duplicate;

        var sent = false;
        try
        {
            sent = await TryPrimaryThenSecondaryAsync(n);
            return sent ? Outcome.Sent : Outcome.Retry;
        }
        finally
        {
            if (!sent) log.Release(n.Id);
        }
    }

    private async Task<bool> TryPrimaryThenSecondaryAsync(Notification n)
    {
        try
        {
            await primary.SendAsync(n.Id, n.UserId, n.Text);
            return true;
        }
        // Chắc chắn chưa gửi: chuyển nhà không sinh tin trùng
        catch (ProviderDownException) when (n.Kind != Kind.Marketing) { }
        // Không biết đã gửi chưa: chỉ OTP được phép liều
        catch (TimeoutException) when (n.Kind == Kind.Otp) { }
        catch (Exception ex) when (ex is ProviderDownException or TimeoutException) { return false; }

        try
        {
            await secondary.SendAsync(n.Id, n.UserId, n.Text);
            return true;
        }
        catch (Exception ex) when (ex is ProviderDownException or TimeoutException) { return false; }
    }
}
`,
          hints: [],
          debrief: "Còn một khe hở mà bài này không đóng: worker giành quyền rồi chết trước khi gửi, tin sẽ kẹt mãi ở trạng thái đã giành. Bản thật lưu thời điểm giành và cho phép giành lại sau vài phút, dựa vào idempotency key của nhà cung cấp để không gửi trùng. Khi review thiết kế loại này, hãy luôn hỏi: chết ở giữa hai dòng này thì sao?",
        },
      ],
      recall: [
        {
          q: "Dashboard báo 99,8% SMS “thành công”, nhưng chăm sóc khách hàng nhận nhiều cuộc gọi kêu không có OTP, chủ yếu từ một nhà mạng. Nhiều khả năng vì sao?",
          options: [
            { t: "Dashboard đo lúc nhà cung cấp nhận tin, chưa đo lúc tới máy", ok: true, why: "Nhận yêu cầu thành công chỉ là bước đầu. Phải lấy báo cáo trạng thái từ webhook và tách theo nhà mạng mới thấy." },
            { t: "Khách nhập sai số điện thoại khi đăng ký", why: "Sai số thì rải đều mọi nhà mạng, không dồn vào một nhà." },
            { t: "Hàng đợi OTP thiếu worker nên tin ra chậm vào giờ cao điểm", why: "Thiếu worker thì khách của mọi nhà mạng đều bị chậm như nhau." },
            { t: "Khách đã từ chối nhận tin quảng cáo", why: "Từ chối quảng cáo không chặn OTP. Nếu hệ thống chặn nhầm thì cũng không phân biệt nhà mạng." },
          ],
        },
        {
          q: "Tin “Đơn của bạn đã giao” bị gửi hai lần. Log cho thấy lần đầu hết giờ chờ ở nhà chính, sau đó gửi thành công qua nhà phụ. Sửa thế nào?",
          options: [
            { t: "Hết giờ chờ thì gửi lại nhà chính với cùng idempotency key", ok: true, why: "Khóa đó chỉ có nghĩa với nhà chính. Nếu lần đầu đã đi thì họ nhận ra và không gửi nữa." },
            { t: "Tăng thời gian chờ nhà chính lên 60 giây cho mọi loại tin", why: "Giảm số lần gặp nhưng không hết, và worker bị giữ chỗ lâu hơn." },
            { t: "Gửi cùng idempotency key sang nhà phụ", why: "Nhà phụ không biết nhà chính đã nhận khóa đó. Hai hệ thống độc lập." },
            { t: "Khóa theo mã tin trong database của mình", why: "Khóa đó chặn hai worker cùng làm. Ở đây chỉ có một worker, và nó tự gọi hai nhà." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-lead-architecture",
    title: "Thiết kế hệ thống điểm thưởng cho 900 cửa hàng",
    goal: "Từ một yêu cầu một dòng, tính các con số quyết định, chọn đường đồng bộ và bất đồng bộ, rồi viết tài liệu thiết kế mà người khác phản biện được.",
    master: ["M3", "M5"],
    minutes: 130,
    brief: [
      "Tổng giám đốc: “Tôi muốn khách tích điểm và tiêu điểm ở mọi cửa hàng, chạy trước Tết Đoan Ngọ.” Đó là toàn bộ yêu cầu.",
      "Phần một: tính và quyết định từng điểm. Phần hai: viết tài liệu thiết kế dùng những con số đó.",
    ],
    parts: [
      {
        type: "steps",
        title: "Những con số quyết định thiết kế",
        minutes: 45,
        brief: [
          "Bạn đã hỏi các bộ phận và có dữ liệu dưới đây. Mọi con số là số dựng.",
          "Mục tiêu bạn đặt ra với tổng giám đốc: tính năng tiêu điểm sẵn sàng 99,9%, tức hỏng không quá khoảng 43 phút trong 30 ngày.",
        ],
        code: {
          lang: "text",
          text: raw`Vận hành
  1.300.000 hóa đơn mỗi ngày. Giờ cao điểm chiếm 12% lượng cả ngày.
  Trong giờ cao điểm, phút đông nhất gấp 3 lần trung bình của giờ đó.
  Cửa hàng mất mạng trung bình 1,5% thời gian mở cửa.
  Quầy thu ngân không bao giờ được dừng bán hàng.

Kinh doanh
  Dự kiến 8% hóa đơn có tiêu điểm. Mọi hóa đơn đều cộng điểm.
  Điểm cộng xuất hiện trong ứng dụng sau tối đa 5 phút là được.
  Tiêu điểm: khách đứng chờ ở quầy, phải có kết quả trong 500 ms.

Tài chính
  Sổ điểm phải giữ 3 năm (tính 1.095 ngày), mỗi dòng 220 byte.
  Mỗi hóa đơn ghi 1 dòng cộng; hóa đơn có tiêu điểm ghi thêm 1 dòng trừ.
  Chấp nhận lỗ do gian lận tối đa 60 triệu đồng mỗi tháng.

Kỹ thuật
  API điểm: 99,95%.  Database: 99,99%.  ERP: 99,5%.
  Đề xuất ban đầu: khi tiêu điểm, API hỏi ERP để kiểm chương trình khuyến mãi.`,
        },
        steps: [
          {
            kind: "number", q: "Phút đông nhất có bao nhiêu hóa đơn mỗi giây?", unit: "hóa đơn/giây", answer: 130, tolerance: 1,
            why: "1.300.000 × 12% = 156.000 trong giờ cao điểm, chia 3.600 được 43,3 mỗi giây, nhân 3 được 130.",
            traps: [
              { value: 43.3, tolerance: 0.5, why: "Đây là trung bình của giờ cao điểm. Còn phút đông nhất." },
              { value: 45, tolerance: 0.5, why: "Bạn nhân 3 với trung bình cả ngày. Giờ cao điểm chiếm 12% lượng ngày, cao hơn trung bình." },
              { value: 15, tolerance: 0.5, why: "Đây là trung bình cả ngày." },
            ],
          },
          {
            kind: "number", q: "Trong đó, bao nhiêu lượt tiêu điểm mỗi giây?", unit: "lượt/giây", answer: 10.4, tolerance: 0.2,
            why: "130 × 8% = 10,4. Đây là toàn bộ tải bắt buộc phải trả lời ngay cho khách. Một API nhỏ và một database bình thường xử lý thừa sức.",
            traps: [
              { value: 130, tolerance: 1, why: "Đây là mọi hóa đơn. Chỉ 8% có tiêu điểm." },
              { value: 3.5, tolerance: 0.1, why: "Bạn quên hệ số 3 của phút đông nhất." },
            ],
          },
          {
            kind: "one", q: "Máy thu ngân giao tiếp với hệ thống điểm thế nào?",
            options: [
              { t: "Cộng điểm: ghi tại máy rồi gửi sau. Tiêu điểm: gọi API và chờ kết quả", ok: true, why: "Cộng điểm được trễ 5 phút nên không có lý do bắt quầy chờ. Chỉ 10 lượt mỗi giây cần trả lời ngay. Hệ thống điểm sập thì quầy vẫn bán được hàng." },
              { t: "Cả hai đều gọi API và chờ, để số điểm luôn đúng ngay lập tức", why: "130 hóa đơn mỗi giây phụ thuộc vào hệ thống điểm. API chậm 3 giây là 900 cửa hàng xếp hàng dài, trái yêu cầu “không bao giờ dừng bán”." },
              { t: "Cả hai đều ghi tại máy rồi gửi sau, để quầy không phụ thuộc mạng", why: "Hai quầy cách nhau 5 phút có thể tiêu cùng một số điểm. Tiêu điểm cần kiểm số dư ở một nơi duy nhất." },
              { t: "Máy thu ngân giữ bản sao số dư của mọi khách, đồng bộ mỗi đêm", why: "Số dư cũ một ngày, và dữ liệu khách hàng nằm trên hàng nghìn máy ở quầy." },
            ],
          },
          {
            kind: "number", q: "Nếu mỗi lần tiêu điểm phải đi qua API, database và ERP, cả chuỗi sẽ hỏng khoảng bao nhiêu phút trong 30 ngày?", unit: "phút", answer: 242, tolerance: 5,
            why: "0,9995 × 0,9999 × 0,995 = 99,44%. Phần hỏng 0,56% của 43.200 phút là khoảng 242 phút, gấp hơn 5 lần mục tiêu 43 phút.",
            traps: [
              { value: 216, tolerance: 3, why: "Đây mới là phần của ERP. API và database cũng có lúc hỏng." },
              { value: 26, tolerance: 1, why: "Đây là chuỗi không có ERP." },
              { value: 21.6, tolerance: 0.6, why: "Đây là riêng API. Khi các thành phần nối tiếp, phần hỏng của chúng cộng dồn gần đúng." },
              { value: 81, tolerance: 2, why: "Đây là phần hỏng trung bình của ba thành phần. Chuỗi nối tiếp thì cộng dồn, không lấy trung bình." },
            ],
          },
          {
            kind: "one", q: "Bạn xử lý ERP thế nào?",
            options: [
              { t: "ERP đẩy quy tắc sang định kỳ, lúc tiêu điểm chỉ đọc bản đã có", ok: true, why: "Chuỗi còn API và database: hỏng khoảng 26 phút, đạt mục tiêu. Quy tắc khuyến mãi đổi vài lần mỗi tuần nên bản sao vài phút tuổi là chấp nhận được." },
              { t: "Gọi ERP với timeout 200 ms và thử lại 3 lần", why: "Thử lại giúp với lỗi thoáng qua. ERP bảo trì 2 giờ thì thử 3 lần vẫn hỏng, và 600 ms đã vượt 500 ms khách chờ." },
              { t: "Yêu cầu đội ERP nâng độ sẵn sàng lên 99,99%", why: "Một dự án dài của đội khác, trong khi bạn có thể không cần tới họ lúc khách đang đứng ở quầy." },
              { t: "Cache câu trả lời của ERP theo từng khách, giữ trong 1 giờ", why: "Phần lớn khách mỗi giờ là khách khác nhau, nên cache hiếm khi có sẵn. Thứ nên sao chép là quy tắc, không phải câu trả lời." },
            ],
          },
          {
            kind: "number", q: "Sổ điểm sau 3 năm nặng bao nhiêu GB, chưa tính index (1 GB = 10⁹ byte)?", unit: "GB", answer: 338, tolerance: 3,
            why: "1.300.000 × 1,08 dòng × 220 byte × 1.095 ngày = 338 GB. Một database chứa được, chia bảng theo tháng. Không cần hệ phân tán nào cho con số này.",
            traps: [
              { value: 313, tolerance: 2, why: "Bạn quên dòng trừ điểm của 8% hóa đơn." },
              { value: 113, tolerance: 2, why: "Đây là một năm." },
              { value: 25, tolerance: 1, why: "Bạn chỉ tính dòng trừ điểm. Mọi hóa đơn đều ghi một dòng cộng." },
            ],
          },
          {
            kind: "number", q: "Bạn định cho tiêu điểm khi cửa hàng mất mạng, tối đa 50.000 đồng mỗi lần. Giả định 2% số lần đó là gian lận và mất trọn 50.000 đồng. Lỗ mỗi tháng (30 ngày) là bao nhiêu **triệu đồng**?", unit: "triệu đồng/tháng", answer: 46.8, tolerance: 0.5,
            why: "1.300.000 × 8% × 1,5% = 1.560 lượt mỗi ngày. 1.560 × 2% × 50.000 = 1,56 triệu mỗi ngày, 46,8 triệu mỗi tháng. Dưới mức 60 triệu mà tài chính chấp nhận, nên làm được, và bạn có con số để ký.",
            traps: [
              { value: 1.56, tolerance: 0.05, why: "Đây là một ngày." },
              { value: 2340, tolerance: 20, why: "Bạn quên tỷ lệ gian lận 2%. Phần lớn khách là người thật có điểm thật." },
              { value: 585, tolerance: 5, why: "Chỉ 8% hóa đơn có tiêu điểm." },
              { value: 3120, tolerance: 30, why: "Bạn quên rằng chỉ 1,5% thời gian là mất mạng." },
            ],
          },
          {
            kind: "one", q: "Một khách mở ứng dụng ở hai máy, tiêu cùng 500 điểm ở hai quầy trong cùng một giây. Thiết kế nào vừa đúng vừa đơn giản nhất với 10,4 lượt mỗi giây?",
            options: [
              { t: "Một transaction: trừ khi `Balance >= @points`, ghi sổ với khóa duy nhất theo mã yêu cầu", ok: true, why: "Database cho đúng một lệnh trừ thắng. Khóa theo mã yêu cầu chặn việc quầy gửi lại sau khi mất kết nối. Không thêm thành phần nào." },
              { t: "Khóa phân tán trên Redis theo mã khách, rồi đọc số dư, kiểm tra và ghi lại", why: "Thêm một thành phần phải sống và một loại lỗi mới: khóa hết hạn trong lúc đang ghi. Database đã làm được việc này." },
              { t: "Đưa mọi lệnh tiêu điểm vào Kafka, chia partition theo khách để xử lý lần lượt", why: "Đúng thứ tự, nhưng khách đang chờ 500 ms ở quầy và phải có đường trả kết quả về. Dựng cả một hệ thống cho 10 lượt mỗi giây." },
              { t: "Đọc số dư, so sánh trong code, rồi ghi số dư mới bằng `SaveChanges`", why: "Hai request cùng đọc 500, cùng thấy đủ, cùng ghi. Khách tiêu được 1.000 điểm từ 500." },
            ],
          },
          {
            kind: "many", q: "Trước Tết Đoan Ngọ chỉ kịp làm một phần. Những thứ nào **không** được bỏ khỏi bản đầu?",
            options: [
              { t: "Đối soát hằng ngày giữa số dư và tổng của sổ điểm", ok: true, why: "Điểm là nghĩa vụ tài chính. Không đối soát thì sai lệch chỉ lộ ra khi khách khiếu nại hoặc kiểm toán hỏi." },
              { t: "Công tắc tắt riêng tính năng tiêu điểm khi mất mạng", ok: true, why: "Giả định gian lận 2% là phỏng đoán. Phải tắt được trong vài phút nếu thực tế cao hơn." },
              { t: "Mã yêu cầu để gửi lại không cộng hay trừ hai lần", ok: true, why: "Quầy sẽ gửi lại khi mạng chập chờn, ngay từ ngày đầu tiên. Thêm vào sau khi đã có dữ liệu sai thì rất đắt." },
              { t: "Dashboard phân tích hành vi tiêu điểm theo khu vực", why: "Có ích, nhưng sổ điểm đã giữ đủ dữ liệu để làm sau." },
              { t: "Khả năng chia database theo vùng miền", why: "10,4 lượt mỗi giây và 338 GB sau 3 năm. Chưa có con số nào đòi việc này." },
            ],
          },
        ],
        debrief: "Yêu cầu nghe như một hệ thống lớn, tính ra là 10 lượt mỗi giây cần trả lời ngay và một database vài trăm GB. Phần khó không nằm ở tải mà ở ba chỗ: đường đồng bộ phải ngắn, gửi lại không được sai tiền, và mất mạng thì chấp nhận lỗ bao nhiêu.",
      },
      {
        type: "write",
        title: "Viết tài liệu thiết kế",
        minutes: 85,
        brief: [
          "Viết tài liệu thiết kế cho hệ thống điểm thưởng. Người đọc: tổng giám đốc (đọc phần đầu), hai lead khác (đọc hết và sẽ phản biện), và người trực đêm sau này.",
          "Dùng số của phần một. Mỗi lựa chọn phải kèm lý do riêng của hệ thống này. Dòng bắt đầu bằng `>` là gợi ý, không được tính.",
          "Viết xong, tự chấm theo rubric trước khi mở bài mẫu.",
        ],
        template: raw`# Hệ thống điểm thưởng: thiết kế bản đầu

## Bài toán và con số
> Ai cần gì, tải bao nhiêu, dữ liệu bao nhiêu, mức sẵn sàng nào. Con số nào quyết định thiết kế.

## Không làm trong bản này
> Những thứ người ta sẽ hỏi “sao không có”, và lý do.

## Kiến trúc và luồng chính
> Các thành phần. Luồng cộng điểm. Luồng tiêu điểm. Chỗ nào đồng bộ, chỗ nào không, vì sao.

## Phương án đã loại
> Ít nhất hai. Mỗi cái: nó tốt ở đâu, vì sao không hợp với con số của ta.

## Điểm hỏng
> Ít nhất bốn gạch đầu dòng: thứ gì hỏng, khách thấy gì, hệ thống phản ứng ra sao, ai xử lý.

## Vận hành
> Đo gì, cảnh báo khi nào, đối soát ra sao, chi phí.

## Triển khai và khi nào xem lại
> Mở dần thế nào, quay lại thế nào, ngưỡng nào khiến ta đổi thiết kế.
`,
        rules: [
          { name: "Đủ bảy mục, mục nào cũng có nội dung", why: "Tài liệu thiếu mục nào thì buổi phản biện sẽ mất thời gian ở mục đó.", test: needSections(["bài toán", "không làm", "kiến trúc", "phương án đã loại", "điểm hỏng", "vận hành", "triển khai"], 30) },
          { name: "Bài toán được mô tả bằng số", why: "Cần thấy tải đỉnh, lượt tiêu điểm mỗi giây, dung lượng và mục tiêu sẵn sàng ngay ở mục đầu.", test: needNumbers("bài toán", 6) },
          { name: "Luồng cộng và luồng tiêu điểm đủ chi tiết", why: "Người đọc phải lần theo được từng bước của một hóa đơn. Dưới 120 từ thì chắc chắn còn chỗ phải đoán.", test: (src) => { const n = words(section(src, "kiến trúc") ?? ""); return n >= 120 || `Mục “kiến trúc” mới có ${n} từ, cần từ 120.`; } },
          { name: "Loại ít nhất hai phương án", why: "Hai lead kia sẽ hỏi “sao không dùng X”. Trả lời trước trong tài liệu.", test: needBullets("phương án đã loại", 2) },
          { name: "Nêu ít nhất bốn điểm hỏng kèm phản ứng", why: "Mỗi điểm hỏng cần đủ dài để nói được khách thấy gì và hệ thống làm gì.", test: needBullets("điểm hỏng", 4) },
          { name: "Vận hành có ngưỡng đo được", why: "Cảnh báo không có ngưỡng thì không cài được. Ghi con số và khoảng thời gian.", test: needNumbers("vận hành", 3) },
          { name: "Có ngưỡng để xem lại thiết kế", why: "Thiết kế đúng với tải hôm nay. Ghi rõ con số nào khiến nó hết đúng.", test: needNumbers("triển khai", 2) },
        ],
        rubric: [
          { name: "Số dẫn tới quyết định", levels: [
            { score: 0, text: "Có số ở mục đầu nhưng các mục sau không nhắc lại. Bỏ số đi thì thiết kế không đổi." },
            { score: 1, text: "Vài lựa chọn dựa trên số, phần còn lại dựa trên thói quen hoặc “phổ biến”." },
            { score: 2, text: "Mỗi lựa chọn lớn trỏ về một con số: 10,4 lượt/giây nên một database là đủ, 242 phút nên bỏ ERP khỏi đường đồng bộ, 46,8 triệu nên cho tiêu khi mất mạng." },
          ] },
          { name: "Đúng khi có trục trặc", levels: [
            { score: 0, text: "Chỉ mô tả lúc mọi thứ chạy tốt. Điểm hỏng là danh sách chung như “server sập”." },
            { score: 1, text: "Có gửi lại và idempotency, nhưng chưa nói tới hai quầy tiêu cùng lúc hoặc mất mạng giữa chừng." },
            { score: 2, text: "Lần theo được từng trường hợp: gửi lại, tiêu trùng, mất mạng rồi có lại, số dư âm sau khi đồng bộ, và biết ai xử lý." },
          ] },
          { name: "Phương án bị loại được cân nhắc thật", levels: [
            { score: 0, text: "Phương án dựng lên để chê, không ai nghĩ tới việc chọn." },
            { score: 1, text: "Phương án thật nhưng lý do loại chung chung như “phức tạp”, “tốn kém”." },
            { score: 2, text: "Nói rõ phương án đó sẽ thắng trong điều kiện nào, và điều kiện đó không có ở đây." },
          ] },
          { name: "Giới hạn và rủi ro được nói thẳng", levels: [
            { score: 0, text: "Tài liệu đọc như bài quảng cáo, không có gì để phản biện." },
            { score: 1, text: "Có mục không làm, nhưng không nói hậu quả của việc không làm." },
            { score: 2, text: "Nêu giả định yếu nhất (tỷ lệ gian lận 2%), cách kiểm nó trong tháng đầu, và nút tắt nếu sai." },
          ] },
          { name: "Người khác làm tiếp được", levels: [
            { score: 0, text: "Đọc xong vẫn phải hỏi tác giả mới bắt đầu được." },
            { score: 1, text: "Biết phải xây gì, nhưng chưa rõ thứ tự mở và cách quay lại." },
            { score: 2, text: "Có thứ tự mở theo số cửa hàng, tiêu chí đi tiếp ở mỗi chặng, và cách tắt mà quầy vẫn bán được hàng." },
          ] },
        ],
        model: raw`# Hệ thống điểm thưởng: thiết kế bản đầu

## Bài toán và con số
Khách của 900 cửa hàng tích điểm trên mọi hóa đơn và tiêu điểm ngay tại quầy.

Mỗi ngày có 1.300.000 hóa đơn, phút đông nhất 130 hóa đơn mỗi giây. 8% có tiêu điểm, tức 10,4 lượt mỗi giây. Đây là phần duy nhất khách phải đứng chờ, trong 500 ms. Cộng điểm được phép trễ 5 phút.

Sổ điểm giữ 3 năm nặng khoảng 338 GB. Mục tiêu sẵn sàng của tiêu điểm là 99,9%, tức hỏng không quá 43 phút mỗi tháng. Cửa hàng mất mạng 1,5% thời gian. Quầy không bao giờ được dừng bán hàng vì hệ thống điểm.

Hai con số định hình thiết kế là 10,4 lượt mỗi giây (tải nhỏ, không cần hệ phân tán) và 1,5% mất mạng (không thể bỏ qua).

## Không làm trong bản này
- Không đổi điểm giữa hai khách. Chưa ai yêu cầu, và nó mở ra một loại gian lận mới.
- Không có dashboard phân tích. Sổ điểm giữ đủ dữ liệu để làm sau.
- Không hiện số dư trên hóa đơn giấy, vì điểm cộng có thể trễ 5 phút và con số in ra sẽ sai.

## Kiến trúc và luồng chính
Có bốn thành phần: máy thu ngân, API điểm, một hàng đợi, và một database SQL chứa bảng số dư và bảng sổ điểm. Quy tắc khuyến mãi từ ERP được đồng bộ sang mỗi 10 phút.

Cộng điểm. Máy thu ngân ghi hóa đơn và một dòng “cần cộng điểm” vào cùng một transaction trên máy. Một tiến trình nền gửi các dòng đó lên hàng đợi, gửi lại tới khi được xác nhận. Worker đọc, ghi dòng sổ có khóa duy nhất theo mã hóa đơn, và cộng số dư trong cùng transaction. Hệ thống điểm sập 2 giờ thì khoảng 312.000 hóa đơn nằm chờ ở quầy và hàng đợi, không mất, quầy không biết.

Tiêu điểm. Máy thu ngân tạo mã yêu cầu rồi gọi API. API chạy một transaction: trừ số dư với điều kiện còn đủ điểm, ghi dòng trừ có khóa duy nhất theo mã yêu cầu. Không đủ điểm thì trả lỗi rõ ràng. Mất kết nối giữa chừng thì quầy gọi lại với cùng mã và nhận đúng kết quả cũ.

Mất mạng. Quầy cho tiêu tối đa 50.000 đồng, ghi vào hàng gửi sau với cờ ngoại tuyến. Khi có mạng lại, số dư được phép âm và khách không tiêu tiếp được cho tới khi bù đủ.

## Phương án đã loại
- Gọi ERP để kiểm khuyến mãi lúc tiêu điểm. Luôn đúng quy tắc mới nhất, nhưng ERP chỉ sẵn sàng 99,5%, kéo cả chuỗi xuống 99,44%, tức 242 phút hỏng mỗi tháng. Khuyến mãi đổi vài lần mỗi tuần nên bản sao 10 phút tuổi là đủ.
- Kafka và event sourcing cho toàn bộ sổ điểm. Hợp khi có hàng nghìn lượt mỗi giây và nhiều hệ thống cùng đọc. Ở đây 10,4 lượt mỗi giây và một người đọc, trong khi đội 5 người chưa ai vận hành Kafka.
- Không cho tiêu điểm khi mất mạng. An toàn tuyệt đối, nhưng 1.560 lượt mỗi ngày bị từ chối trước mặt khách. Cho phép với trần 50.000 đồng thì lỗ dự tính 46,8 triệu mỗi tháng, dưới mức 60 triệu tài chính chấp nhận.

## Điểm hỏng
- API điểm sập: khách không tiêu được điểm, quầy vẫn bán và vẫn ghi điểm cộng. Quầy hiện “tạm thời chưa tiêu được điểm”. Người trực được gọi sau 5 phút.
- Hai quầy tiêu cùng một số điểm: lệnh trừ có điều kiện cho đúng một quầy thắng, quầy kia nhận “không đủ điểm”.
- Quầy gửi trùng vì mạng chập chờn: khóa duy nhất chặn dòng thứ hai, API trả lại kết quả của lần đầu.
- Tỷ lệ gian lận khi mất mạng cao hơn 2%: con số này là giả định yếu nhất. Theo dõi tổng số dư âm mỗi ngày, vượt 3 triệu thì tắt tiêu ngoại tuyến bằng công tắc cấu hình.
- Quy tắc khuyến mãi không đồng bộ được: dùng bản gần nhất, quá 6 giờ thì báo đội ERP. Tiêu điểm vẫn chạy.

## Vận hành
Đo tỷ lệ tiêu điểm thành công và p95 thời gian trả lời, tách theo cửa hàng. Gọi người trực khi tỷ lệ lỗi trên 1% trong 5 phút, hoặc p95 trên 500 ms trong 10 phút.

Tuổi của dòng cộng điểm cũ nhất trong hàng đợi: báo khi quá 5 phút.

Mỗi đêm lúc 2 giờ, đối soát số dư với tổng sổ điểm của từng khách. Lệch một khách cũng tạo phiếu cho đội điểm, không tự sửa.

Chi phí dự tính 700 USD mỗi tháng cho API hai máy, database có bản dự phòng và hàng đợi.

## Triển khai và khi nào xem lại
Mở 10 cửa hàng trong 2 tuần, chỉ cộng điểm. Đối soát sạch 7 ngày liên tiếp thì mở tiêu điểm cho 10 cửa hàng đó, rồi 100, rồi 900. Mỗi chặng có thể tắt tiêu điểm riêng bằng cấu hình; quầy vẫn bán hàng bình thường khi tắt.

Xem lại thiết kế khi lượt tiêu điểm vượt 200 mỗi giây, khi có thêm hệ thống thứ ba cần đọc sổ điểm theo thời gian thực, hoặc khi lỗ ngoại tuyến vượt 60 triệu trong một tháng.
`,
        debrief: "Hai chỗ người phản biện sẽ đánh vào bài mẫu: giả định gian lận 2% lấy từ đâu, và số dư âm thì ghi nhận kế toán thế nào. Bài mẫu trả lời được câu đầu bằng ngưỡng theo dõi và công tắc, còn câu sau vẫn bỏ ngỏ. Bài của bạn có trả lời được không?",
      },
    ],
  },
};
