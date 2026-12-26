// Cloud, chặng Lead. Giá tiền, số đo và nhật ký trong các bài tập là dữ liệu dựng.
import { needSections, needNumbers, needItems, needDates, atMostWords } from "../writing.js";
const cs = String.raw;
const sql = String.raw;
const raw = String.raw;

/** Đọc số từ YAML của bài HPA. */
const num = (src, re) => { const m = src.match(re); return m ? Number(m[1]) : null; };
const hpa = (src) => {
  const code = src.split("\n").map((l) => l.replace(/\s+#.*$/, "")).join("\n");
  const max = num(code, /maxReplicas:\s*(\d+)/), min = num(code, /minReplicas:\s*(\d+)/), pool = num(code, /Max Pool Size\s*=\s*(\d+)/i);
  const surge = code.match(/maxSurge:\s*"?(\d+)(%?)"?/);
  const extra = surge && max ? (surge[2] ? Math.ceil((max * Number(surge[1])) / 100) : Number(surge[1])) : null;
  return { code, max, min, pool, extra };
};

export default {
  level: "lead",
  topic: "cloud",
  goal: "Ra quyết định hạ tầng bằng phép tính: đặt trần autoscale theo database, chọn nền tảng theo sức của team, lập kế hoạch rời data center đúng hạn, và chứng minh được RTO, RPO bằng diễn tập.",
  before: [
    "Viết được manifest Kubernetes có probe, giới hạn tài nguyên và tắt êm (module Middle DevOps và Senior Cloud).",
    "Tính được số việc đồng thời bằng định luật Little và đọc được số đo connection pool (module Senior Hệ thống phân tán).",
    "Viết được ADR có số, phương án đã loại và điều kiện xem lại (module Lead Kiến trúc).",
  ],
  primer: {
    title: "Nền cần có: đọc hạ tầng bằng con số",
    sections: [
      {
        h: "Tài nguyên dùng chung quyết định trần",
        p: [
          "Tầng API thêm bao nhiêu pod cũng được. Database, cổng thanh toán, hạn mức của đối tác thì không. Năng lực của cả hệ thống bằng năng lực của **tài nguyên dùng chung hẹp nhất**. Tìm nó trước, rồi mọi con số khác suy ra từ đó.",
        ],
      },
      {
        h: "RPO và RTO",
        p: [
          "**RPO**: khi sập, chấp nhận mất dữ liệu của bao nhiêu phút cuối. Nó phụ thuộc cách sao chép dữ liệu. **RTO**: bao lâu thì phục vụ lại được. Nó phụ thuộc cả con người: thời gian phát hiện, quyết định, bấm nút và kiểm tra.",
          "Hai con số này là quyết định kinh doanh. Kỹ thuật đưa ra vài mức kèm giá, người chịu trách nhiệm kinh doanh chọn.",
        ],
      },
      {
        h: "Chi phí thật gồm cả người",
        p: [
          "Hóa đơn cloud là phần dễ thấy. Phần còn lại là giờ công: nâng cấp, vá lỗi, trực đêm, đào tạo người mới. Một nền tảng rẻ hơn 500 USD mỗi tháng mà ngốn thêm nửa người là đắt hơn.",
          "Khi so phương án, luôn cộng hai cột: tiền trả nhà cung cấp và phần thời gian của team.",
        ],
      },
      {
        h: "Độ trễ mạng nhân với số lần gọi",
        p: [
          "Trong cùng một phòng máy, một lượt đi về mất dưới 1 ms nên không ai để ý code gọi database 400 lần. Đặt hai đầu ở hai nơi cách nhau 12 ms thì 400 lần thành gần 5 giây. Di chuyển hệ thống là lúc loại lỗi này lộ ra.",
        ],
      },
    ],
  },

  lessons: {
    "l-autoscale-db": {
      can: "Tính được trần số pod từ năng lực database, viết cấu hình autoscale khớp với nó, và đưa cho marketing một con số đã đo thay vì một lời hứa.",
      master: ["M1", "M3", "M4"],
      minutes: 70,
      sections: [
        {
          h: "Thêm pod là thêm người đứng trước cùng một cửa",
          p: [
            "Mỗi pod có connection pool riêng, `Max Pool Size` mặc định là 100. 8 pod là tối đa 800 kết nối, 40 pod là 4.000. Database không lớn lên theo. Quá số session hoặc worker thì nó từ chối, API báo timeout, client thử lại, và tải tăng thêm.",
            "HPA nhìn CPU của pod. Khi pod ngồi chờ database, CPU lại **thấp**; khi vô số request bị lỗi và thử lại, CPU cao. Cả hai trường hợp HPA đều phản ứng sai vì nó không nhìn thấy nút thắt.",
          ],
        },
        {
          h: "Tính ngược từ database",
          p: ["Đi từ tài nguyên hẹp nhất ra ngoài:"],
          list: [
            "Load test để biết database chịu bao nhiêu query mỗi giây trước khi p99 gãy.",
            "Chia cho số query của mỗi thao tác nghiệp vụ. Đó là số thao tác mỗi giây tối đa.",
            "Chia cho năng lực một pod. Đó là số pod tối đa **có ích**.",
            "Số session còn dành được chia cho số pod, tính cả pod dư khi rolling update, ra `Max Pool Size`.",
          ],
          after: ["Pool nhỏ hơn thường nhanh hơn: database có 16 nhân thì chỉ chạy thật sự vài chục query cùng lúc, phần còn lại đứng chờ và giữ khóa."],
        },
        {
          h: "Giảm số query trước khi mua thêm máy",
          table: {
            head: ["Cách", "Giảm gì", "Cái giá"],
            rows: [
              ["Cache trang sản phẩm, giá, cấu hình", "Phần lớn lượt đọc", "Dữ liệu cũ vài giây tới vài phút"],
              ["Read replica cho báo cáo và lịch sử", "Đọc không cần mới nhất", "Độ trễ sao chép, code phải biết đọc ở đâu"],
              ["Nhận đơn vào hàng đợi rồi ghi dần", "Đỉnh ghi", "Khách thấy “đang xử lý”, phải có trạng thái trung gian"],
              ["Sharding", "Trần ghi của một máy", "Đắt nhất, khó quay lại, để sau cùng"],
            ],
          },
          p: ["Xếp theo giá tăng dần, và dừng khi đủ:"],
        },
        {
          h: "Khi nhu cầu vẫn vượt năng lực",
          p: [
            "Từ chối có kiểm soát tốt hơn sập cho tất cả. **Phòng chờ** cho khách biết mình đứng thứ mấy. **Load shedding** trả 503 ngay cho phần vượt. Tắt tính năng phụ như gợi ý, đánh giá, để dành query cho thanh toán.",
            "Với marketing, đừng nhận con số “gấp ba” như một mệnh lệnh. Đưa con số đo được, các phương án nâng nó lên kèm giá, và cách chia đợt để không phải nâng.",
          ],
        },
      ],
      fix: {
        title: "Giới hạn ở đúng chỗ hẹp",
        code: cs`// Tối đa 20 lượt cùng lúc vào phần nặng nhất, chờ thêm tối đa 40, còn lại trả 503 ngay
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status503ServiceUnavailable;
    o.AddConcurrencyLimiter("checkout", l => { l.PermitLimit = 20; l.QueueLimit = 40; });
});
app.MapPost("/checkout", Checkout).RequireRateLimiting("checkout");`,
        why: [
          "Giới hạn này nằm trong từng pod, nên tổng là 20 × số pod. Tính nó cùng lúc với trần autoscale.",
          "Khách nhận 503 trong vài mili giây và thử lại được, thay vì chờ 30 giây rồi cũng lỗi.",
        ],
      },
      mistakes: [
        { wrong: "Tăng `Max Pool Size` lên 500 vì log báo hết kết nối trong pool.", right: "Pool cạn thường do query chậm hoặc giữ kết nối lâu. Tăng pool chỉ chuyển hàng chờ vào trong database." },
        { wrong: "Đặt `maxReplicas: 100` cho thoải mái, database lo sau.", right: "Trần autoscale là một lớp bảo vệ. Đặt theo số mà database chịu được." },
        { wrong: "Load test bằng một sản phẩm và một tài khoản.", right: "Mọi thứ nằm trong cache hoặc cùng tranh một dòng, số đo sai cả hai chiều. Dùng dữ liệu phân bố như thật." },
      ],
      followUp: "Bắt đầu bằng câu: 40% còn lại là đọc hay ghi? Nếu phần lớn là đọc, tách đọc sang replica và cache là đủ, vài tuần làm được, đảo lại được. Nếu là ghi thì replica không giúp gì; sharding mới tăng được trần ghi, nhưng mất nhiều tháng, thay đổi mọi query xuyên shard, và gần như không quay lại được, nên không phải câu trả lời cho đợt sale ba tuần nữa. Vì vậy cho đợt này: cache và replica để lấy phần dễ, phòng chờ cho phần vượt, và chia khung giờ với marketing. Trình bày với ban giám đốc bằng ba dòng: phương án, bao nhiêu phần trăm nhu cầu được phục vụ ngay, tiền và thời gian. Kèm một câu về rủi ro nếu không giới hạn: sập là mất 100% doanh thu trong lúc đó, không phải 40%. Sharding đưa vào lộ trình năm, với điều kiện kích hoạt là lượng ghi vượt một ngưỡng cụ thể.",
      practice: [
        {
          type: "steps",
          title: "Đợt sale gấp ba trong ba tuần nữa",
          minutes: 30,
          brief: [
            "Đợt trước, nhu cầu đỉnh là 800 lượt checkout mỗi giây, HPA tăng từ 8 lên 40 pod và hệ thống sập. Marketing muốn đợt tới gấp ba.",
            "Bạn được mở tối đa **5** trong 8 bằng chứng.",
          ],
          budget: 5,
          evidence: [
            { id: "db", title: "Load test riêng database, tuần trước", key: true, body: "Truy vấn mỗi giây   p99\n1.000               6 ms\n2.000               8 ms\n3.000               14 ms\n3.500               420 ms, bắt đầu có timeout\n\nChọn 3.000 truy vấn mỗi giây làm mức an toàn." },
            { id: "limits", title: "Giới hạn của database hiện tại", key: true, body: "Session tối đa: 1.000\nDành cho quản trị, báo cáo và job: 200\nĐã ở tier cao nhất của dòng này" },
            { id: "trace", title: "Trace một lượt checkout", key: true, body: "6 câu truy vấn:\n  3 câu đọc sản phẩm, giá, cấu hình khuyến mãi (đổi vài lần mỗi ngày)\n  1 câu đọc địa chỉ khách\n  2 câu ghi: trừ tồn, tạo đơn" },
            { id: "pod", title: "Load test một pod, database không phải nút thắt", key: true, body: "Một pod xử lý ổn định 25 lượt checkout mỗi giây ở CPU 65%" },
            { id: "last", title: "Số đo của đợt trước", body: "20:00  8 pod, 460 lượt mỗi giây, lỗi 0,1%\n20:04  22 pod, 510 lượt mỗi giây, lỗi 9%\n20:07  40 pod, 210 lượt mỗi giây thành công, lỗi 71%\nLog: Timeout expired... obtaining a connection from the pool" },
            { id: "mkt", title: "Kế hoạch của marketing", key: true, body: "Gửi thông báo cho 3 triệu người cùng lúc 20:00\nMục tiêu: gấp ba đợt trước\nNgân sách còn dư, chưa chốt khung giờ" },
            { id: "cost", title: "Chi phí hạ tầng", body: "Mỗi pod API: 45 USD mỗi tháng\nDatabase: 3.900 USD mỗi tháng" },
            { id: "cdn", title: "Ảnh sản phẩm", body: "98% phục vụ từ CDN, không tới API" },
          ],
          steps: [
            {
              kind: "number",
              q: "Với code hiện tại, database chịu được tối đa bao nhiêu lượt checkout mỗi giây?",
              unit: "lượt/giây", answer: 500, tolerance: 1,
              why: "3.000 truy vấn mỗi giây / 6 truy vấn mỗi lượt = 500. Khớp với đợt trước: vừa qua 510 là lỗi tăng vọt.",
              traps: [
                { value: 3000, why: "Đó là số truy vấn. Mỗi lượt checkout tốn 6 truy vấn." },
                { value: 1000, why: "Đó là năng lực của 40 pod (40 × 25). Database hẹp hơn nên mới là trần." },
                { value: 583, tolerance: 2, why: "Bạn dùng 3.500, mức mà p99 đã là 420 ms và bắt đầu timeout." },
              ],
            },
            {
              kind: "number",
              q: "Bạn cache ba câu đọc sản phẩm, giá, khuyến mãi trong bộ nhớ của pod. Coi như các câu đó không còn tới database. Trần mới là bao nhiêu lượt mỗi giây?",
              unit: "lượt/giây", answer: 1000, tolerance: 2,
              why: "Còn 3 truy vấn mỗi lượt: 3.000 / 3 = 1.000. Một thay đổi vài ngày công làm tăng gấp đôi năng lực.",
              traps: [
                { value: 1500, why: "Bạn bỏ luôn câu đọc địa chỉ khách. Nó khác nhau theo từng người nên cache kiểu này không giúp." },
                { value: 750, why: "Bạn chỉ bỏ 2 câu. Có 3 câu đọc dữ liệu dùng chung." },
              ],
            },
            {
              kind: "number",
              q: "Để phục vụ đúng 1.000 lượt mỗi giây, cần bao nhiêu pod?",
              unit: "pod", answer: 40, tolerance: 0,
              why: "1.000 / 25 = 40 pod. Pod thứ 41 không phục vụ thêm được ai, chỉ thêm kết nối vào database.",
              traps: [
                { value: 96, why: "Đó là số pod cho 2.400 lượt mỗi giây. Database không theo được tới đó." },
                { value: 20, why: "Đó là cho 500 lượt mỗi giây, trước khi có cache." },
              ],
            },
            {
              kind: "one",
              q: "Vì sao đợt trước 40 pod phục vụ được ít hơn 8 pod?",
              options: [
                { t: "Database quá tải nên phần lớn công sức dồn vào các lượt chờ rồi lỗi", ok: true, why: "Từ 460 xuống 210 lượt thành công. Qua điểm gãy, thêm tải làm thông lượng **giảm**, không đứng yên." },
                { t: "Pod mới chưa nạp xong nên chạy chậm trong vài phút đầu", why: "Có thể đúng trong một phút, không giải thích được 71% lỗi hết kết nối." },
                { t: "HPA chia tải không đều giữa pod cũ và pod mới", why: "HPA không chia tải. Và log cho thấy lỗi nằm ở việc lấy kết nối database." },
                { t: "CDN không kịp phục vụ ảnh nên request dồn vào API", why: "98% ảnh vẫn từ CDN và không đi qua API." },
              ],
            },
            {
              kind: "number",
              q: "Marketing muốn 2.400 lượt mỗi giây lúc 20:00, giữ trong 5 phút. Hệ thống xử lý 1.000 lượt mỗi giây. Khi hết 5 phút, có bao nhiêu lượt đang đứng trong phòng chờ?",
              unit: "lượt", answer: 420000, tolerance: 100,
              why: "Mỗi giây dư 2.400 − 1.000 = 1.400. Sau 300 giây là 420.000. Muốn xả hết cần thêm 420 giây, tức người cuối chờ khoảng 7 phút.",
              traps: [
                { value: 720000, why: "Đó là tổng số lượt đến. Phải trừ 300.000 lượt đã xử lý." },
                { value: 7000, why: "Bạn nhân 1.400 với 5. Tốc độ tính theo giây, 5 phút là 300 giây." },
              ],
            },
            {
              kind: "one",
              q: "Bạn đề nghị gì với marketing?",
              options: [
                { t: "Chia thông báo thành ba nhóm cách nhau 10 phút, cam kết 1.000 lượt mỗi giây, có phòng chờ", ok: true, why: "Mỗi đợt khoảng 800 lượt mỗi giây, nằm trong mức đã đo. Marketing vẫn tới đủ 3 triệu người." },
                { t: "Nhận 2.400 lượt mỗi giây và tăng `maxReplicas` lên 96 để đủ năng lực tính toán", why: "Lặp lại đúng sự cố lần trước ở quy mô lớn hơn." },
                { t: "Từ chối đợt sale cho tới khi sharding xong, dự kiến sáu tháng", why: "Đúng về năng lực ghi dài hạn, nhưng bỏ qua hai cách rẻ làm được trong ba tuần." },
                { t: "Nhận con số, và nhờ marketing giảm nếu load test tuần cuối không đạt", why: "Thông báo lúc đó đã lên lịch. Con số hôm nay đã đủ để nói chuyện." },
              ],
            },
          ],
          debrief: "Mọi con số đi ra từ một phép đo: 3.000 truy vấn mỗi giây. Từ đó có trần của code cũ, giá trị của cache, số pod có ích, và cả kích thước phòng chờ. Cuộc nói chuyện với marketing đổi từ “có chịu được không” thành “chia đợt thế nào”.",
        },
        {
          type: "text",
          title: "Cấu hình autoscale có trần thật",
          minutes: 20,
          lang: "yaml",
          brief: [
            "Viết cấu hình cho đợt sale, theo các con số vừa tính: tối đa 40 pod, database còn 800 session cho API.",
            "- Trong lúc rolling update có thêm pod dư, và chúng cũng mở kết nối. Tổng kết nối tối đa, tính cả pod dư, không được quá 800.",
            "- Đợt sale bắt đầu đột ngột lúc 20:00. HPA cần vài phút mới kịp, nên phải có sẵn ít nhất 20 pod từ trước.",
            "- Sau đỉnh, đừng giảm pod quá nhanh: lượt mua thứ hai thường tới sau vài phút.",
            "- Một lần cập nhật hay bảo trì node không được làm mất quá nhiều pod cùng lúc.",
          ],
          starter: raw`apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
spec:
  strategy:
    rollingUpdate:
      maxSurge: 25%
      maxUnavailable: 25%
  template:
    spec:
      containers:
        - name: api
          env:
            - name: ConnectionStrings__Shop
              value: "Server=sql;Database=shop;Authentication=Active Directory Default;Max Pool Size=100"
          resources:
            requests: { cpu: 500m, memory: 512Mi }
            limits: { memory: 512Mi }
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: checkout
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: checkout }
  minReplicas: 2
  maxReplicas: 100
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 65 }
`,
          rules: [
            { name: "Trần 40 pod", why: "Quá 40 pod thì database không phục vụ thêm được, chỉ thêm kết nối. Ít hơn 40 thì không đạt 1.000 lượt mỗi giây.", test: (s) => { const { max } = hpa(s); return max === 40 || `maxReplicas đang là ${max ?? "chưa có"}. Tính lại: 1.000 lượt mỗi giây / 25 lượt mỗi pod.`; } },
            { name: "Tổng kết nối không quá 800, kể cả pod dư", why: "Khi rolling update, số pod lên tới maxReplicas + maxSurge. Nhân với Max Pool Size mới là số kết nối tệ nhất.", test: (s) => { const { max, pool, extra } = hpa(s); if (!max || !pool || extra === null) return "Cần có maxReplicas, maxSurge và Max Pool Size ghi bằng số."; const total = (max + extra) * pool; return total <= 800 || `(${max} + ${extra} pod dư) × ${pool} = ${total} kết nối.`; } },
            { name: "Pool đủ dùng cho một pod", why: "Một pod xử lý 25 lượt mỗi giây. Pool dưới 10 thì chỉ một nhịp chậm là phải xếp hàng trong pod.", test: (s) => { const { pool } = hpa(s); return (pool ?? 0) >= 10 || `Max Pool Size đang là ${pool ?? "chưa có"}, thấp hơn 10.`; } },
            { name: "Có sẵn pod trước giờ mở bán", why: "HPA phải thấy tải rồi mới tăng, và pod mới cần thời gian khởi động. Đỉnh lúc 20:00 không chờ được.", test: (s) => { const { min } = hpa(s); return (min ?? 0) >= 20 || `minReplicas đang là ${min ?? "chưa có"}, cần ít nhất 20 cho đợt sale.`; } },
            { name: "Giảm pod chậm rãi", why: "Khai behavior.scaleDown với stabilizationWindowSeconds từ 300 trở lên, để một nhịp lắng không làm mất năng lực ngay trước đợt tiếp theo.", test: (s) => { const m = hpa(s).code.match(/scaleDown:[\s\S]*?stabilizationWindowSeconds:\s*(\d+)/); return m ? Number(m[1]) >= 300 || `stabilizationWindowSeconds của scaleDown đang là ${m[1]}.` : "Chưa có behavior.scaleDown.stabilizationWindowSeconds."; } },
            { name: "Không mất nhiều pod cùng lúc", why: "maxUnavailable: 25% của 40 là 10 pod biến mất giữa lúc cao điểm. PodDisruptionBudget giữ số pod khi bảo trì node.", test: (s) => { const { code } = hpa(s); const u = code.match(/maxUnavailable:\s*"?(\d+)(%?)/); if (!/kind:\s*PodDisruptionBudget/.test(code)) return "Chưa có PodDisruptionBudget cho checkout."; const deployPart = code.split(/^---$/m).find((d) => /kind:\s*Deployment/.test(d)) ?? ""; const d = deployPart.match(/maxUnavailable:\s*"?(\d+)(%?)/); if (!u || !d) return "Deployment cần ghi rõ maxUnavailable."; const n = d[2] ? Math.floor((40 * Number(d[1])) / 100) : Number(d[1]); return n <= 2 || `maxUnavailable của Deployment cho phép mất ${n} pod cùng lúc.`; } },
          ],
          solution: raw`apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
spec:
  strategy:
    rollingUpdate:
      maxSurge: 4
      maxUnavailable: 0
  template:
    spec:
      containers:
        - name: api
          env:
            - name: ConnectionStrings__Shop
              # (40 + 4) pod x 18 = 792 kết nối, dưới mức 800
              value: "Server=sql;Database=shop;Authentication=Active Directory Default;Max Pool Size=18"
          resources:
            requests: { cpu: 500m, memory: 512Mi }
            limits: { memory: 512Mi }
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: checkout
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: checkout }
  minReplicas: 24
  maxReplicas: 40
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 65 }
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 600
      policies:
        - { type: Pods, value: 2, periodSeconds: 60 }
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: checkout
spec:
  maxUnavailable: 1
  selector:
    matchLabels: { app: checkout }
`,
          hints: [],
          debrief: "Hai con số ở hai file khác nhau, `maxReplicas` và `Max Pool Size`, nhân với nhau thành một giới hạn của database. Đó là lý do sự cố lần trước không ai thấy trước: người sửa HPA không nhìn chuỗi kết nối. Ghi phép nhân thành comment ngay tại chỗ, như trong lời giải mẫu.",
        },
      ],
      recall: [
        {
          q: "CPU của các pod chỉ 20% nhưng p99 tăng mười lần. Tăng số pod có giúp không?",
          options: [
            { t: "Không, pod đang chờ một thứ khác; phải tìm xem chờ gì", ok: true, why: "CPU thấp mà chậm nghĩa là thời gian nằm ở chỗ chờ: database, khóa, đối tác. Thêm pod làm hàng chờ đó dài hơn." },
            { t: "Có, vì mỗi pod sẽ nhận ít request hơn nên nhanh hơn", why: "Đúng khi pod là nút thắt. CPU 20% cho thấy nó không phải." },
            { t: "Có, nhưng phải tăng cả giới hạn CPU của từng pod", why: "Pod còn dùng chưa hết 20% CPU đang có." },
          ],
        },
        {
          q: "Rolling update một service 40 pod, `maxSurge: 25%`, mỗi pod pool 20. Database cho 800 kết nối. Có vấn đề gì?",
          options: [
            { t: "Lúc cập nhật có tới 50 pod, cần 1.000 kết nối", ok: true, why: "Pod dư cũng mở pool. Ngày thường không sao, deploy lúc cao điểm thì vượt giới hạn." },
            { t: "Không vấn đề gì, vì 40 × 20 đúng bằng 800", why: "Bạn quên 10 pod dư trong lúc cập nhật." },
            { t: "Không vấn đề gì, vì pod mới dùng lại kết nối của pod cũ", why: "Pool nằm trong từng process, không chuyển giao được." },
          ],
        },
      ],
    },

    "l-platform-choice": {
      can: "Chọn nền tảng chạy container bằng cách cộng cả tiền lẫn giờ công, loại phương án bằng ràng buộc thật, và viết ra điều kiện khiến mình đổi ý.",
      master: ["M3", "M5"],
      minutes: 45,
      sections: [
        {
          h: "Ai trực lúc 3 giờ sáng",
          p: [
            "Kubernetes cho nhiều quyền kiểm soát nhất, và mỗi quyền đó là một việc phải làm. Riêng AKS: mỗi phiên bản được hỗ trợ khoảng 12 tháng, chỉ ba phiên bản gần nhất nằm trong diện hỗ trợ. Quá hạn thì cluster bị tự động nâng cấp. Bản LTS kéo dài hai năm nhưng cần tier cao hơn.",
            "Nghĩa là ít nhất mỗi năm một lần, có người phải kiểm tra API nào bị bỏ, thử trên môi trường khác, rồi nâng cấp. Nền tảng quản lý sẵn thì nhà cung cấp làm phần đó.",
          ],
        },
        {
          h: "Bậc thang trừu tượng",
          table: {
            head: ["Nền tảng", "Bạn lo", "Hợp khi"],
            rows: [
              ["App Service", "Code và cấu hình", "Vài web app, API; không cần nhiều service nhỏ"],
              ["Azure Container Apps, ECS Fargate", "Container, quy tắc scale", "Nhiều service nhỏ, scale theo hàng đợi, không có người chuyên nền tảng"],
              ["AKS, EKS", "Thêm node, mạng, nâng cấp, ingress, chính sách", "Cần operator, DaemonSet, GPU, mạng tùy biến, và **có người** lo"],
            ],
          },
          p: ["Chọn bậc cao nhất (ít việc nhất) mà vẫn đáp ứng được **yêu cầu đang có**. Yêu cầu tưởng tượng thì ghi vào điều kiện xem lại."],
        },
        {
          h: "Lock-in: trả tiền cho chỗ rẻ",
          p: [
            "Tránh lock-in cũng tốn tiền. Làm những việc rẻ: image OCI chuẩn, cấu hình qua biến môi trường, hạ tầng bằng Terraform hoặc Bicep, không gọi SDK của nền tảng từ tầng nghiệp vụ. Đừng viết lớp trừu tượng bọc mọi dịch vụ cloud để “sau này đổi cho dễ”.",
            "Container Apps chạy trên Kubernetes và dùng KEDA để scale, nên chuyển sang AKS sau này chủ yếu là viết lại phần triển khai. Dữ liệu mới là thứ khó chuyển nhất, không phải container.",
          ],
        },
        {
          h: "Bẫy: một người biết tất cả",
          p: ["Một thành viên hào hứng dựng cluster, cấu hình service mesh, ArgoCD. Sáu tháng sau người đó nghỉ phép và không ai dám nâng cấp. Phép thử đơn giản: **hai người khác** trong team có tự khôi phục được cluster từ con số không trong một ngày không? Không thì đó là điểm lỗi duy nhất."],
        },
      ],
      fix: {
        title: "Quy tắc scale theo hàng đợi, không cần cluster",
        lang: "bicep",
        code: raw`resource worker 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'order-worker'
  location: location
  properties: {
    managedEnvironmentId: env.id
    template: {
      containers: [ { name: 'worker', image: image, resources: { cpu: json('0.5'), memory: '1Gi' } } ]
      scale: {
        minReplicas: 0          // không có việc thì không trả tiền
        maxReplicas: 10         // trần theo sức của database
        rules: [ { name: 'queue', custom: { type: 'azure-servicebus', metadata: { queueName: 'orders', messageCount: '50' } } } ]
      }
    }
  }
}`,
        why: [
          "Image này chạy được nguyên vẹn trên AKS hay ECS. Chỉ file triển khai là riêng của nền tảng.",
          "Đoạn trên lược bớt phần danh tính và kết nối tới Service Bus. Chưa chạy thử trên Azure trong khóa học này.",
        ],
      },
      mistakes: [
        { wrong: "So sánh AKS và Container Apps chỉ bằng hóa đơn hằng tháng.", right: "Cộng giờ công nâng cấp, trực, đào tạo. Với team nhỏ, phần này lớn hơn hóa đơn." },
        { wrong: "Chọn Kubernetes để sau này khỏi phải chuyển.", right: "Bạn trả chi phí vận hành ngay hôm nay cho một nhu cầu chưa có. Ghi điều kiện chuyển, và giữ image chuẩn." },
        { wrong: "Thêm service mesh ngay từ đầu cho 12 service.", right: "Mỗi thành phần là một thứ để hỏng và nâng cấp. Thêm khi có vấn đề mà nó giải quyết, ví dụ bắt buộc mTLS nội bộ." },
      ],
      followUp: "Trước hết kiểm lại nhu cầu: tính năng mạng đó cần cho mấy service? Nếu ba trong 40 thì chỉ ba service đó sang AKS, phần còn lại ở nguyên. Kế hoạch: tháng đầu dựng cluster nhỏ bằng IaC, chưa có tải thật, hai người cùng làm để không phụ thuộc một người. Chuyển một service ít rủi ro, chạy song song, chia dần lưu lượng qua gateway: 5%, 50%, 100%, quay lại được ở mỗi mức. Đo chi phí vận hành thật trong sáu tuần trước khi chuyển tiếp. Các team tính năng không phải dừng vì image và pipeline build không đổi, chỉ bước triển khai khác. Dành một nhóm nhỏ cố định, khoảng hai người, và không bắt mọi team tự học Kubernetes cùng lúc. Đặt điểm dừng: nếu sau ba service mà giờ công vận hành vượt mức dự kiến, xem lại phương án giữ phần lớn ở Container Apps.",
      sources: [
        { t: "Các phiên bản Kubernetes được AKS hỗ trợ", u: "https://learn.microsoft.com/azure/aks/supported-kubernetes-versions" },
      ],
      practice: [
        {
          type: "steps",
          title: "Năm tuần-người hay mười tám",
          minutes: 30,
          brief: [
            "Startup giao đồ ăn: 6 dev .NET, không có SRE. 12 service, go-live sau 13 tuần. Ngân sách hạ tầng tối đa 4.000 USD mỗi tháng.",
            "Một thành viên đề xuất AKS kèm Helm, Istio, ArgoCD. Bạn lập bảng so sánh. Giá và công sức là ước lượng của team, đã thống nhất với nhau.",
          ],
          evidence: [
            { id: "work", title: "Khối lượng tính năng trước go-live", key: true, body: "Tính năng bắt buộc: 62 tuần-người\nMỗi dev có 13 tuần, trừ 10% cho họp và nghỉ" },
            { id: "aks", title: "Ước lượng cho AKS", key: true, body: "Dựng ban đầu, gồm Istio, ArgoCD, giám sát: 18 tuần-người\nHóa đơn: 2.300 USD mỗi tháng\nVận hành sau đó: 60 giờ công mỗi tháng" },
            { id: "aca", title: "Ước lượng cho Container Apps", key: true, body: "Dựng ban đầu: 5 tuần-người\nHóa đơn: 2.900 USD mỗi tháng\nVận hành sau đó: 12 giờ công mỗi tháng" },
            { id: "rate", title: "Chi phí nhân sự", key: true, body: "Một giờ công của dev, tính cả chi phí chung: 20 USD" },
            { id: "need", title: "Yêu cầu kỹ thuật đã chốt", key: true, body: "HTTP API, 3 worker đọc hàng đợi, scale về 0 ban đêm\nPostgreSQL và Redis dùng dịch vụ quản lý sẵn\nKhông có yêu cầu mTLS nội bộ, GPU, hay operator riêng" },
            { id: "wish", title: "Ghi chú trong buổi họp", body: "“Các công ty lớn đều dùng Kubernetes.”\n“Có Istio thì sau này muốn làm gì cũng được.”\n“CV của team sẽ đẹp hơn.”" },
          ],
          steps: [
            {
              kind: "number",
              q: "Team có tổng cộng bao nhiêu tuần-người trước go-live?",
              unit: "tuần-người", answer: 70.2, tolerance: 0.5,
              why: "6 × 13 = 78, trừ 10% còn 70,2.",
              traps: [
                { value: 78, tolerance: 0.1, why: "Bạn chưa trừ 10% cho họp và nghỉ." },
                { value: 13, why: "Đó là số tuần theo lịch, của một người." },
              ],
            },
            {
              kind: "one",
              q: "So khối lượng việc với sức của team, kết luận nào đúng?",
              options: [
                { t: "AKS cần 80 tuần-người nên trễ hạn; Container Apps cần 67 nên vừa kịp", ok: true, why: "62 + 18 = 80 so với 70,2: thiếu gần 10. 62 + 5 = 67: còn dư khoảng 3, rất mỏng nhưng khả thi." },
                { t: "Cả hai đều kịp, vì 18 tuần-người chia cho 6 dev chỉ là 3 tuần", why: "3 tuần đó lấy từ thời gian làm tính năng. Tổng vẫn vượt 70,2." },
                { t: "Cả hai đều trễ, nên phải xin lùi ngày go-live trước khi chọn", why: "Container Apps cần 67 trên 70,2, chưa vượt." },
                { t: "AKS trễ, nhưng bỏ Istio và ArgoCD thì chắc chắn kịp", why: "Không có số nào cho phương án rút gọn đó. Hỏi lại ước lượng thì được, kết luận thì chưa." },
              ],
            },
            {
              kind: "number",
              q: "Sau go-live, AKS đắt hơn Container Apps bao nhiêu mỗi tháng, tính cả giờ công?",
              unit: "USD", answer: 360, tolerance: 1,
              why: "AKS: 2.300 + 60 × 20 = 3.500. Container Apps: 2.900 + 12 × 20 = 3.140. Chênh 360 USD, dù hóa đơn AKS rẻ hơn 600.",
              traps: [
                { value: -600, why: "Đó là chỉ so hóa đơn. 48 giờ công chênh lệch đáng 960 USD." },
                { value: 600, why: "Đó là chênh lệch hóa đơn, và theo chiều ngược lại: AKS rẻ hơn về hóa đơn." },
                { value: 960, why: "Đó mới là phần giờ công. Trừ 600 USD hóa đơn rẻ hơn." },
              ],
            },
            {
              kind: "one",
              q: "Lập luận nào mạnh nhất để chọn Container Apps trong trường hợp này?",
              options: [
                { t: "AKS vượt sức của team trước go-live, và chưa có yêu cầu nào cần tới nó", ok: true, why: "Lý do thứ nhất là ràng buộc cứng. Lý do thứ hai cho thấy không mất gì khi chọn cái đơn giản hơn." },
                { t: "Container Apps rẻ hơn 360 USD mỗi tháng nên sau một năm tiết kiệm hơn 4.000 USD", why: "Đúng nhưng yếu: chênh 10%, nằm trong sai số của ước lượng giờ công." },
                { t: "Kubernetes quá phức tạp và phần lớn công ty dùng nó đều hối hận", why: "Ý kiến không có số, và người đề xuất sẽ đưa ra ví dụ ngược lại." },
                { t: "Container Apps không bị lock-in vì chạy trên Kubernetes ở bên dưới", why: "File triển khai vẫn riêng của Azure. Lock-in nhẹ, không phải là không có." },
              ],
            },
            {
              kind: "many",
              q: "Chọn các điều kiện đáng ghi vào ADR để xem lại quyết định này.",
              options: [
                { t: "Có yêu cầu mTLS nội bộ hoặc chính sách mạng mà Container Apps không đáp ứng", ok: true, why: "Một yêu cầu cụ thể làm phương án hiện tại không còn dùng được." },
                { t: "Hóa đơn Container Apps vượt 6.000 USD mỗi tháng trong hai tháng liền", ok: true, why: "Có ngưỡng và thời gian. Ở mức đó, phần tiết kiệm hóa đơn có thể nuôi được một người lo nền tảng." },
                { t: "Team có ít nhất hai người từng vận hành Kubernetes trên production", ok: true, why: "Chi phí lớn nhất của AKS là người. Điều này đổi thì phép tính đổi." },
                { t: "Khi hệ thống đủ lớn và team cảm thấy đã sẵn sàng", why: "Không ai kiểm được. Lớn là bao nhiêu, ai cảm thấy?" },
                { t: "Mỗi khi có phiên bản Kubernetes mới ra", why: "Không liên quan gì tới lý do đã chọn." },
              ],
            },
            {
              kind: "one",
              q: "Người đề xuất AKS thất vọng và nói quyết định này “đi lùi”. Bạn làm gì?",
              options: [
                { t: "Cùng họ xem lại bảng số, mời họ viết phần điều kiện chuyển sang AKS trong ADR", ok: true, why: "Họ có kiến thức thật và lo lắng thật. Đưa nó vào chỗ có ích, và để số liệu nói thay chức danh." },
                { t: "Giải thích rằng lead là người quyết định và team cần đoàn kết sau quyết định", why: "Họ im lặng, và lần sau không đề xuất nữa." },
                { t: "Cho họ dựng AKS cho một service phụ để giữ động lực làm việc", why: "Bạn vừa thêm nền tảng thứ hai phải nuôi, đúng lúc quỹ thời gian còn dư 3 tuần-người." },
                { t: "Đưa ra biểu quyết trong team để quyết định có tính dân chủ", why: "Biểu quyết không đổi được phép cộng 62 + 18." },
              ],
            },
          ],
          debrief: "Phương án có hóa đơn rẻ hơn lại đắt hơn khi cộng giờ công, nhưng điều quyết định là ràng buộc thời gian. Khi so phương án, tìm ràng buộc cứng trước, vì nó loại hẳn được phương án. Chênh lệch 10% chi phí thì không.",
        },
      ],
      recall: [
        {
          q: "Việc nào giảm lock-in nhiều nhất với chi phí thấp nhất?",
          options: [
            { t: "Đóng gói image OCI chuẩn, cấu hình qua biến môi trường", ok: true, why: "Gần như miễn phí và giúp chuyển nền tảng mà không sửa code." },
            { t: "Viết lớp trừu tượng cho mọi dịch vụ cloud đang dùng", why: "Tốn công nuôi mỗi ngày, và thường lộ chi tiết của nhà cung cấp khi chuyển thật." },
            { t: "Chạy song song trên hai nhà cung cấp cloud từ đầu", why: "Trả gấp đôi công vận hành để phòng một việc có thể không xảy ra." },
          ],
        },
        {
          q: "Cluster AKS dựng xong hai năm trước, chưa ai nâng cấp. Rủi ro gần nhất là gì?",
          options: [
            { t: "Phiên bản đã hết hỗ trợ: không có bản vá, và có thể bị tự động nâng cấp", ok: true, why: "AKS hỗ trợ mỗi phiên bản khoảng 12 tháng. Nâng cấp ngoài ý muốn vào lúc không ai chuẩn bị là sự cố." },
            { t: "Hiệu năng giảm dần theo thời gian chạy của cluster", why: "Không có hiện tượng như vậy chỉ vì cluster cũ." },
            { t: "Image .NET mới sẽ không chạy được trên cluster cũ", why: "Image vẫn chạy. Vấn đề là hỗ trợ và bảo mật của chính cluster." },
          ],
        },
      ],
    },

    "l-dc-exit": {
      can: "Lập kế hoạch rời data center theo nhóm phụ thuộc, tính được thời gian chép dữ liệu và độ trễ sau khi tách, và đặt điểm quyết định đi hay dừng cho đêm chuyển.",
      master: ["M3", "M4", "M5"],
      minutes: 60,
      sections: [
        {
          h: "Hai mục tiêu, một hạn chót",
          p: [
            "Rời data center có hạn cứng. Hiện đại hóa thì không. Gộp hai việc là lấy rủi ro của việc viết lại đặt lên một ngày không dời được. Tách ra: **đi đúng hạn trước**, bằng ít thay đổi nhất; hiện đại hóa sau, khi đã có số đo thật trên cloud.",
            "Người muốn làm cả hai sẽ hỏi “đằng nào cũng động vào”. Câu trả lời: nếu trễ, ta trả tiền gia hạn hoặc tắt máy, và cả hai việc cùng hỏng.",
          ],
        },
        {
          h: "Mỗi hệ thống một cách đi",
          table: {
            head: ["Cách", "Nghĩa là", "Ví dụ ở đây"],
            rows: [
              ["Retire", "Tắt luôn", "Trang nội bộ không ai mở trong 6 tháng"],
              ["Rehost", "Bê nguyên VM", "App .NET Framework dùng COM, không ai dám sửa"],
              ["Replatform", "Đổi nền, code gần như giữ nguyên", "App .NET 8 sang App Service; SQL Server sang Managed Instance"],
              ["Refactor", "Viết lại", "Để sau khi đã rời data center"],
            ],
          },
          p: ["Bắt đầu bằng việc tìm thứ để tắt. Mỗi hệ thống tắt được là một hệ thống không phải chuyển."],
        },
        {
          h: "Database: chọn theo tính năng đang dùng",
          p: [
            "Azure SQL Database không có SQL Agent, không có linked server, và không truy vấn chéo database theo cách thông thường. Managed Instance có SQL Agent, truy vấn chéo trong cùng instance, và linked server tới các nguồn SQL Server. Cần hơn nữa thì SQL Server trên VM.",
            "SQL Server 2016 đã hết hỗ trợ từ ngày 14/07/2026, nên giữ nguyên phiên bản cũ là mang theo nợ bảo mật. Kiểm tương thích bằng công cụ đánh giá trước khi chọn.",
          ],
        },
        {
          h: "Đi theo nhóm phụ thuộc",
          p: [
            "App và database của nó phải đi **cùng nhau**. Tách ra thì mỗi query phải đi về qua đường nối hai nơi. Code gọi 400 query mỗi request là chuyện thường ở hệ thống cũ, và không ai biết vì trong phòng máy mỗi query chỉ mất 0,3 ms.",
            "Vẽ bản đồ kết nối bằng số đo mạng, không bằng trí nhớ. Luôn có một file chia sẻ hay một job mà không ai nhắc tới.",
          ],
        },
        {
          h: "Đêm chuyển là một quy trình có điểm dừng",
          p: [
            "Chép dữ liệu trước nhiều ngày, đồng bộ liên tục phần thay đổi, đêm chuyển chỉ còn phần chênh. Diễn tập ít nhất hai lần và **đo giờ**.",
            "Đặt trước **giờ quyết định**: tới lúc đó mà chưa qua hết các bước kiểm thì quay về. Tính lùi từ giờ mở cửa, trừ đi thời gian quay về. Quay về được chỉ khi chưa có giao dịch mới ghi ở nơi mới, hoặc có cách chép ngược.",
          ],
        },
      ],
      fix: {
        title: "Bảng điểm quyết định cho đêm chuyển",
        lang: "text",
        code: raw`Mở cửa 07:00. Quay về mất 90 phút, dự phòng 30 phút.
=> Giờ quyết định: 05:00. Sau giờ này chỉ đi tiếp.

01:00  Khóa ghi ở nơi cũ                  người làm: Dũng   người kiểm: Lan
01:10  Đồng bộ phần chênh cuối            đạt: độ trễ 0, số dòng khớp 14 bảng chính
02:00  Trỏ ứng dụng sang database mới     đạt: 12 kịch bản kiểm thử qua hết
04:00  Người dùng thử nghiệp vụ           đạt: 5 đơn hàng thật, đối soát khớp
05:00  GO / NO-GO                         người quyết: trưởng phòng vận hành`,
        why: [
          "Mỗi mốc có tiêu chí đạt kiểm được, không phải “kiểm tra hệ thống”.",
          "Người quyết định khác với người đang gõ lệnh. Người đang làm luôn thấy “chỉ cần thêm mười phút”.",
        ],
      },
      mistakes: [
        { wrong: "Chuyển hết web server trước, để database lại sau vì nó khó nhất.", right: "Mỗi query thành một chuyến đi xa. Chuyển app cùng database của nó, theo từng nhóm." },
        { wrong: "Hứa với ban giám đốc rằng lên cloud sẽ rẻ hơn.", right: "Bê nguyên VM chạy 24/7 thường đắt hơn. Hứa đúng hạn, kèm kế hoạch giảm chi phí sau 60 ngày có số đo." },
        { wrong: "Có kế hoạch quay về nhưng chưa bao giờ chạy thử.", right: "Diễn tập cả đường quay về và đo giờ. Nếu không, giờ quyết định là con số đoán." },
      ],
      followUp: "Trả lời thẳng: đúng là đắt hơn, và đây là lý do. Ở data center, máy đã khấu hao và chạy dư công suất mà không ai thấy tiền. Trên cloud, ta đang trả theo giờ cho những VM có cùng cấu hình thừa đó. So sánh cũng phải đủ hai vế: chi phí cũ gồm cả thuê chỗ, điện, thay phần cứng, giấy phép và giờ công. Rồi đưa kế hoạch có số: tháng thứ nhất đo CPU và bộ nhớ thật, thu nhỏ các VM đang dùng dưới 20%; tắt môi trường thử ngoài giờ; dùng Azure Hybrid Benefit cho giấy phép Windows và SQL đang có; tháng thứ ba, khi cấu hình đã ổn định, mua reserved instance hoặc savings plan. Mỗi việc kèm số tiền dự kiến và người phụ trách, báo cáo hằng tháng. Mua cam kết dài hạn trước khi thu nhỏ là khóa luôn phần lãng phí, nên thứ tự này quan trọng.",
      practice: [
        {
          type: "steps",
          title: "17 tuần để rời phòng máy",
          minutes: 40,
          brief: [
            "Công ty phân phối thuốc có 24 VM Windows. Hợp đồng phòng máy hết hạn sau 17 tuần, chủ nhà không gia hạn.",
            "Ban giám đốc muốn “lên cloud và viết lại hệ thống đơn hàng luôn thể”. Bạn được mở tối đa **6** trong 9 bằng chứng.",
          ],
          budget: 6,
          evidence: [
            { id: "map", title: "Bản đồ kết nối, đo 14 ngày", key: true, body: "Nhóm 1: web đơn hàng, API đơn hàng, SQL-ORDERS (6 TB)\n        API đơn hàng gọi SQL-ORDERS trung bình 380 query mỗi request\nNhóm 2: cổng khách hàng, SQL-PORTAL (200 GB). Gọi nhóm 1 qua HTTP, 2 lần mỗi trang\nNhóm 3: báo cáo, đọc SQL-ORDERS qua linked server mỗi đêm\nNhóm 4: 5 VM không có kết nối nào từ người dùng trong 14 ngày" },
            { id: "sql", title: "Tính năng SQL-ORDERS đang dùng", key: true, body: "SQL Server 2016\n47 job SQL Agent\nTruy vấn chéo giữa 3 database trên cùng máy\nLinked server tới SQL-REPORT\nKhông dùng FILESTREAM" },
            { id: "net", title: "Đường truyền phòng máy lên cloud", key: true, body: "VPN 200 Mbps, dùng được khoảng 70%\nĐộ trễ một lượt đi về: 11 ms\nTrong phòng máy: 0,3 ms" },
            { id: "rewrite", title: "Ước lượng viết lại hệ thống đơn hàng", key: true, body: "Lạc quan: 26 tuần\nLần viết lại trước của công ty: dự kiến 20 tuần, thực tế 41 tuần" },
            { id: "cutover", title: "Kết quả diễn tập chuyển nhóm 1", key: true, body: "Đồng bộ phần chênh, kiểm tra: 3 giờ 20 phút\nQuay về nơi cũ: 1 giờ 40 phút\nKho mở cửa 06:00, đóng 22:00" },
            { id: "usage", title: "Mức dùng của VM", body: "CPU trung bình 9%, đỉnh 34%\nMọi VM bật 24/7" },
            { id: "idle", title: "Năm VM của nhóm 4", key: true, body: "2 máy thử nghiệm từ 2021\n1 trang nội bộ, lần đăng nhập cuối cách đây 8 tháng\n1 máy chạy job gửi báo cáo thuế, chạy ngày 20 hằng tháng\n1 máy in nhãn đã thay bằng máy mới" },
            { id: "team", title: "Đội ngũ", body: "3 dev, 1 quản trị hệ thống, chưa ai từng chuyển hệ thống lên cloud" },
            { id: "price", title: "Báo giá cloud nếu bê nguyên", body: "24 VM cùng cấu hình, chạy 24/7: gấp 1,9 lần tiền phòng máy hiện tại" },
          ],
          steps: [
            {
              kind: "one",
              q: "Trả lời thế nào về việc viết lại hệ thống đơn hàng luôn?",
              options: [
                { t: "Chuyển đúng hạn trước, viết lại sau khi đã ở trên cloud", ok: true, why: "Lạc quan đã là 26 tuần trên 17 tuần, và lần trước thực tế gấp đôi dự kiến." },
                { t: "Viết lại phần lõi trong 17 tuần, phần còn lại bê nguyên lên sau", why: "Không có số nào cho thấy phần lõi vừa trong 17 tuần. Trễ là không còn chỗ chạy hệ thống." },
                { t: "Thuê thêm 6 dev để viết lại kịp trong 17 tuần", why: "Người mới cần thời gian hiểu nghiệp vụ. Thêm người vào việc đang gấp thường làm nó chậm hơn." },
                { t: "Xin ban giám đốc thương lượng gia hạn hợp đồng thêm một năm", why: "Đề đã nói chủ nhà không gia hạn. Kế hoạch không được dựa vào điều này." },
              ],
            },
            {
              kind: "one",
              q: "SQL-ORDERS nên chuyển sang đâu?",
              options: [
                { t: "Azure SQL Managed Instance", ok: true, why: "Có SQL Agent, truy vấn chéo trong cùng instance và linked server tới SQL Server khác. Code gần như không đổi, lại thoát khỏi phiên bản hết hỗ trợ." },
                { t: "Azure SQL Database, mỗi database một cái", why: "Không có SQL Agent và linked server. 47 job và mọi truy vấn chéo phải viết lại." },
                { t: "PostgreSQL quản lý sẵn, để tiết kiệm giấy phép", why: "Đổi hệ quản trị là viết lại phần dữ liệu. Đó là hiện đại hóa, không phải chuyển nhà." },
                { t: "SQL Server 2016 trên VM, giữ nguyên mọi thứ", why: "Chạy được và ít rủi ro, nhưng mang theo phiên bản hết hỗ trợ từ tháng 7/2026. Để làm đường lui." },
              ],
            },
            {
              kind: "number",
              q: "Chép 6 TB của SQL-ORDERS qua VPN mất khoảng bao nhiêu ngày? (1 TB = 10^12 byte)",
              unit: "ngày", answer: 3.97, tolerance: 0.15,
              why: "6 × 10^12 × 8 bit / (200 × 10^6 × 0,7) = 342.857 giây, khoảng 95 giờ, gần 4 ngày. Vì vậy phải chép trước rồi đồng bộ phần chênh, không thể chép trong đêm chuyển.",
              traps: [
                { value: 0.5, tolerance: 0.05, why: "Bạn quên đổi byte ra bit. Đường truyền tính bằng megabit." },
                { value: 2.78, tolerance: 0.1, why: "Bạn dùng trọn 200 Mbps. Chỉ dùng được khoảng 70%." },
              ],
            },
            {
              kind: "number",
              q: "Có người đề nghị chuyển API đơn hàng lên trước, để database lại hai tuần. Mỗi request sẽ tốn thêm khoảng bao nhiêu giây?",
              unit: "giây", answer: 4.07, tolerance: 0.15,
              why: "380 query × (11 − 0,3) ms = 4.066 ms, khoảng 4 giây cho mỗi request. Nhóm 1 phải đi cùng nhau trong một đêm.",
              traps: [
                { value: 0.011, tolerance: 0.001, why: "Đó là một query. Mỗi request có 380 query, chạy lần lượt." },
                { value: 0.022, tolerance: 0.001, why: "Đó là trường hợp cổng khách hàng gọi 2 lần. API đơn hàng gọi database 380 lần." },
              ],
            },
            {
              kind: "order",
              q: "Xếp thứ tự các đợt chuyển.",
              items: [
                { t: "Tắt các VM không ai dùng, sau khi hỏi rõ máy gửi báo cáo thuế", why: "Rẻ nhất và giảm khối lượng cho mọi bước sau. Máy báo cáo thuế chỉ chạy ngày 20 nên trông như không dùng." },
                { t: "Dựng nền trên cloud: mạng, VPN, phân quyền, sao lưu, giám sát", why: "Mọi đợt sau đều đứng trên nó." },
                { t: "Chuyển cổng khách hàng (nhóm 2)", why: "Nhỏ, chỉ gọi nhóm 1 hai lần mỗi trang nên thêm khoảng 22 ms. Là lần tập thật cho đội chưa có kinh nghiệm." },
                { t: "Chuyển nhóm đơn hàng cùng SQL-ORDERS", why: "Khó nhất. Làm khi đã có một lần thành công, và vẫn còn dư nhiều tuần trước hạn." },
                { t: "Thu nhỏ VM và mua cam kết dài hạn", why: "Cần số đo sau khi chuyển. Làm trước là đoán." },
              ],
              why: "Bớt việc, dựng nền, tập với nhóm ít rủi ro, làm nhóm khó khi còn thời gian dự phòng, tối ưu chi phí sau cùng. Báo cáo (nhóm 3) đi cùng hoặc ngay sau nhóm đơn hàng.",
            },
            {
              kind: "number",
              q: "Đêm chuyển nhóm 1 bắt đầu lúc 22:00, kho mở lúc 06:00. Giữ thêm 20 phút dự phòng. Muộn nhất mấy giờ sáng phải quyết định đi tiếp hay quay về? (Ghi số giờ dạng thập phân, ví dụ 3,5 là 3 giờ 30.)",
              unit: "giờ sáng", answer: 4, tolerance: 0.02,
              why: "06:00 trừ 1 giờ 40 phút quay về, trừ 20 phút dự phòng là 04:00. Công việc xong dự kiến lúc 01:20, nên còn hơn hai tiếng rưỡi để xử lý trục trặc.",
              traps: [
                { value: 1.33, tolerance: 0.03, why: "Đó là giờ dự kiến làm xong, không phải hạn cuối để quay về." },
                { value: 4.33, tolerance: 0.03, why: "Bạn quên 20 phút dự phòng." },
                { value: 6, why: "Tới 06:00 mới quyết thì quay về xong là 07:40, kho đã mở." },
              ],
            },
            {
              kind: "one",
              q: "Giám đốc tài chính hỏi: báo giá gấp 1,9 lần, có nên dừng lại không?",
              options: [
                { t: "Không dừng được vì hết hạn thuê; CPU trung bình 9% nên thu nhỏ sau khi đo, có kế hoạch theo tháng", ok: true, why: "Nói đúng ràng buộc, đúng nguyên nhân, và cam kết một việc kiểm được. Không hứa con số chưa đo." },
                { t: "Không sao, cloud luôn rẻ hơn về lâu dài nhờ không phải mua phần cứng và thuê người trực", why: "Không có gì bảo đảm điều đó. Giữ nguyên VM 24/7 thì nó đắt mãi." },
                { t: "Thu nhỏ mọi VM còn một phần tư ngay khi chuyển, để hóa đơn đầu tiên đã thấp hơn hiện nay", why: "Đỉnh CPU là 34%. Thu nhỏ trước khi đo trên cloud là đặt thêm một ẩn số vào đêm chuyển." },
                { t: "Mua cam kết ba năm ngay từ đầu để được giảm giá, vì chắc chắn sẽ ở lại với cloud", why: "Bạn sẽ khóa ba năm vào cấu hình đang thừa." },
              ],
            },
          ],
          debrief: "Ba phép tính loại ba ý tưởng nghe hợp lý: viết lại luôn (26 trên 17 tuần), chép trong một đêm (4 ngày), và chuyển API trước (thêm 4 giây). Bản đồ kết nối còn cứu một máy tưởng bỏ đi nhưng đang nộp báo cáo thuế.",
        },
      ],
      recall: [
        {
          q: "Hai hệ thống gọi nhau 2 lần mỗi trang, độ trễ giữa hai nơi 11 ms. Có thể để chúng ở hai nơi trong một tháng không?",
          options: [
            { t: "Được, thêm khoảng 22 ms mỗi trang", ok: true, why: "Vấn đề là số lần gọi. Hai lần thì chấp nhận được, 400 lần thì không." },
            { t: "Không, vì hai hệ thống có phụ thuộc thì phải chuyển cùng nhau", why: "Tùy số lần gọi. Bắt mọi thứ đi cùng nhau là biến kế hoạch thành một đêm duy nhất." },
            { t: "Được, vì VPN có mã hóa nên an toàn", why: "An toàn là điều cần, nhưng câu hỏi là có đủ nhanh không." },
          ],
        },
        {
          q: "Database dùng 30 job SQL Agent và truy vấn chéo giữa các database. Lựa chọn nào phải sửa code nhiều nhất?",
          options: [
            { t: "Azure SQL Database", ok: true, why: "Không có SQL Agent, và truy vấn chéo theo tên ba phần tới database khác không dùng được như trên SQL Server." },
            { t: "Azure SQL Managed Instance", why: "Có SQL Agent và truy vấn chéo trong cùng instance, nên sửa rất ít." },
            { t: "SQL Server trên VM", why: "Gần như không phải sửa gì, đổi lại bạn tự vá và tự sao lưu." },
          ],
        },
      ],
    },

    "l-dr": {
      can: "Tách RTO và RPO thành từng khoảng đo được, trình bày các mức kèm giá, và viết được bước đối soát giao dịch sau khi chuyển vùng.",
      master: ["M3", "M4"],
      minutes: 65,
      sections: [
        {
          h: "RTO là tổng của nhiều khoảng",
          p: ["15 phút nghe dài, cho tới khi cộng lại:"],
          list: [
            "Phát hiện: cảnh báo kêu và có người nhìn.",
            "Quyết định: xác nhận là cả vùng hỏng, không phải một service. Đây thường là khoảng dài nhất.",
            "Chuyển database sang vùng dự phòng.",
            "Bật và tăng số pod ở vùng dự phòng.",
            "Đổi đường đi của người dùng, chờ DNS hoặc health check.",
            "Kiểm tra trước khi mở cửa lại.",
          ],
          after: ["Tối ưu bước chuyển database từ 60 giây còn 30 giây không ích gì khi bước quyết định mất 12 phút. Viết trước tiêu chí và **tên người** được quyền bấm."],
        },
        {
          h: "RPO phụ thuộc cách sao chép",
          p: [
            "Sao chép **đồng bộ** chờ vùng kia ghi xong mới báo thành công. Không mất gì, nhưng mỗi lần ghi cộng thêm độ trễ giữa hai vùng, và vùng kia hỏng thì vùng này cũng có thể đứng. Sao chép **bất đồng bộ** nhanh, đổi lại mất phần chưa kịp gửi, thường vài giây.",
            "RPO 1 phút thì bất đồng bộ là đủ, với điều kiện bạn **theo dõi độ trễ sao chép** và cảnh báo khi nó quá 30 giây. Không đo thì con số RPO chỉ là hy vọng.",
          ],
        },
        {
          h: "Tự động hay người bấm",
          p: [
            "Chuyển vùng nhầm vì mạng chập chờn cũng là sự cố: mất dữ liệu cuối và phải đối soát. Vì vậy nhiều nơi tự động phát hiện nhưng để người bấm. Với failover group của Azure SQL, Microsoft khuyên dùng chính sách do khách hàng quản lý; kiểu để Microsoft tự chuyển có thời gian chờ **tối thiểu một giờ**, nên không đáp ứng được RTO 15 phút.",
          ],
        },
        {
          h: "Bốn mức và giá của chúng",
          table: {
            head: ["Mức", "Vùng dự phòng có gì", "RTO thường gặp", "Giá so với một vùng"],
            rows: [
              ["Chỉ có backup", "Bản sao lưu", "Nhiều giờ", "Thêm vài phần trăm"],
              ["Pilot light", "Database đang sao chép, app tắt", "Vài chục phút tới vài giờ", "Thêm khoảng 20 tới 40%"],
              ["Warm standby", "App chạy cỡ nhỏ, sẵn sàng tăng", "Vài phút tới 15 phút", "Thêm khoảng 40 tới 70%"],
              ["Active-active", "Cả hai cùng phục vụ", "Gần như tức thì", "Gấp đôi, cộng chi phí xử lý xung đột ghi"],
            ],
          },
          p: ["Phần trăm trong bảng là khoảng ước lượng để so sánh, không phải báo giá. Tính lại cho hệ thống của bạn."],
        },
        {
          h: "Sau khi chuyển: vùng cũ sống lại",
          p: [
            "Vùng cũ quay lại với vài giao dịch mà vùng mới chưa từng thấy. Trong lúc đó khách đã thanh toán lại ở vùng mới. Chép đè theo chiều nào cũng mất tiền của ai đó.",
            "Phải **cách ly** vùng cũ khi nó vừa sống lại, không cho nhận ghi, rồi so từng giao dịch. Giao dịch thiếu thì bổ sung, giao dịch khách đã làm lại thì hoàn, giao dịch lệch trạng thái thì hỏi cổng thanh toán.",
          ],
        },
      ],
      fix: {
        title: "Runbook chuyển vùng, bản một trang",
        lang: "text",
        code: raw`Điều kiện: 3 kiểm tra từ ngoài cùng lỗi trong 3 phút VÀ trang trạng thái hoặc 2 service khác xác nhận.
Người được quyết: trưởng ca trực. Không gọi được trong 3 phút thì người trực số 2 quyết.

1. Ghi lại độ trễ sao chép lúc này (đây là RPO thực tế)
2. Chặn ghi ở vùng cũ nếu còn chạm tới được
3. Chuyển database:  az sql failover-group set-primary --allow-data-loss ...
4. Tăng app vùng mới từ 4 lên 20 pod, chờ readiness
5. Chạy 6 kiểm tra khói: đăng nhập, tạo đơn, thanh toán 1.000 đồng, tra cứu, webhook, đọc secret
6. Chuyển lưu lượng 10%, rồi 100%
7. Thông báo cho đối tác theo mẫu B`,
        why: [
          "Bước 1 đứng đầu vì sau khi chuyển là không đo được nữa.",
          "Kiểm tra khói có cả “đọc secret”: vùng dự phòng hay thiếu đúng những thứ không phải database.",
        ],
      },
      mistakes: [
        { wrong: "Chỉ dựng bản sao database ở vùng hai rồi coi là có DR.", right: "Còn secret, chứng chỉ, DNS, danh sách IP được đối tác cho phép, hạn mức tài nguyên. Diễn tập sẽ lộ ra từng thứ." },
        { wrong: "Diễn tập vào sáng Chủ nhật với mọi chuyên gia ngồi sẵn.", right: "Lần đầu thì được. Sau đó để người trực bình thường làm theo runbook, chuyên gia chỉ ngồi xem." },
        { wrong: "Coi replica là backup.", right: "Lệnh `DELETE` nhầm được sao chép sang trong vài giây. Vẫn cần backup khôi phục được theo thời điểm." },
      ],
      followUp: "Bước đầu là không cho vùng cũ tự nhập lại: giữ nó ở chế độ chỉ đọc và lấy ra danh sách giao dịch ghi sau mốc sao chép cuối cùng. Rồi so theo mã đơn chứ không chỉ mã giao dịch, vì khách thường thanh toán lại và có mã mới. Mỗi giao dịch rơi vào một trong ba nhóm. Chỉ có ở vùng cũ và khách chưa làm lại: chép sang vùng mới, giữ nguyên mã. Có ở vùng cũ và khách đã trả lần hai: hoàn một khoản, thường là khoản cũ. Có ở cả hai nhưng khác trạng thái hoặc số tiền: lấy sao kê của cổng thanh toán hay ngân hàng làm chuẩn. Mọi bút toán sửa là giao dịch mới có tham chiếu, không sửa dòng cũ. Báo cho bộ phận hỗ trợ danh sách khách bị ảnh hưởng trước khi họ gọi. Cuối cùng đối soát tổng tiền ba bên: hệ thống, cổng thanh toán, ngân hàng.",
      sources: [
        { t: "Failover groups của Azure SQL Database", u: "https://learn.microsoft.com/azure/azure-sql/database/failover-group-sql-db" },
      ],
      practice: [
        {
          type: "steps",
          title: "Ba phương án cho ban lãnh đạo",
          minutes: 20,
          brief: [
            "Công ty ví điện tử cam kết với ngân hàng đối tác: RTO 15 phút, RPO 1 phút khi mất một vùng. Hạ tầng một vùng hiện tốn 10.000 USD mỗi tháng.",
            "Lần diễn tập đầu tiên với warm standby cho ra các mốc trong bằng chứng.",
          ],
          evidence: [
            { id: "drill", title: "Nhật ký diễn tập", key: true, body: "10:00:00  Cắt vùng chính (giả lập)\n10:02:30  Cảnh báo kêu\n10:11:30  Quyết định chuyển vùng (tìm người có quyền, họp nhanh)\n10:12:30  Database đã chuyển\n10:16:30  App vùng dự phòng đủ pod\n10:18:00  Kiểm tra khói xong\n10:20:00  Người dùng vào được" },
            { id: "lag", title: "Độ trễ sao chép, 30 ngày", key: true, body: "p50: 2 giây\np99: 9 giây\nĐỉnh: 140 giây, mỗi đêm từ 01:00 tới 01:20 khi job tính lãi cập nhật 3 triệu dòng\nChưa có cảnh báo nào trên chỉ số này" },
            { id: "price", title: "Giá ước tính mỗi tháng của vùng dự phòng", key: true, body: "Pilot light: thêm 3.000 USD, RTO ước tính 50 phút\nWarm standby: thêm 5.500 USD\nActive-active: thêm 11.000 USD, cần 5 tháng sửa phần ghi" },
          ],
          steps: [
            {
              kind: "number",
              q: "RTO thực tế của lần diễn tập là bao nhiêu phút?",
              unit: "phút", answer: 20, tolerance: 0.1,
              why: "Từ lúc cắt vùng tới lúc người dùng vào được: 10:00 tới 10:20. Khách hàng không quan tâm cảnh báo kêu lúc nào.",
              traps: [
                { value: 17.5, tolerance: 0.1, why: "Bạn tính từ lúc cảnh báo kêu. Đồng hồ của khách chạy từ lúc sập." },
                { value: 8.5, tolerance: 0.1, why: "Bạn tính từ lúc quyết định. Phần chờ quyết định cũng là thời gian ngừng phục vụ." },
              ],
            },
            {
              kind: "one",
              q: "Nên rút ngắn khoảng nào trước?",
              options: [
                { t: "Quyết định: ghi sẵn tiêu chí và người được quyền bấm", ok: true, why: "9 phút, gần một nửa tổng thời gian, và chỉ tốn một buổi họp. Còn 3 phút thì RTO về 14 phút." },
                { t: "Tăng pod: giữ sẵn đủ 100% số pod ở vùng dự phòng", why: "Tiết kiệm tối đa 4 phút, xuống 16 phút, vẫn chưa đạt, và trả thêm tiền mỗi tháng." },
                { t: "Chuyển database: đổi sang sao chép đồng bộ", why: "Bước này mất 1 phút. Sao chép đồng bộ giảm RPO, không giảm RTO." },
                { t: "Phát hiện: kiểm tra mỗi 5 giây thay vì mỗi 30 giây", why: "Tiết kiệm được khoảng 2 phút, đổi lại dễ báo nhầm vì mạng chập chờn." },
              ],
            },
            {
              kind: "one",
              q: "Cam kết RPO 1 phút hiện đã đúng chưa?",
              options: [
                { t: "Chưa: sập lúc 01:10 thì có thể mất hơn 2 phút, và không ai được báo", ok: true, why: "Đỉnh 140 giây mỗi đêm. Chia nhỏ job tính lãi, và cảnh báo khi độ trễ quá 30 giây." },
                { t: "Rồi, vì p99 là 9 giây, thấp hơn 1 phút rất nhiều", why: "20 phút mỗi đêm chỉ là 1,4% thời gian nên p99 gần như không thấy. Vùng chính không hẹn giờ để sập." },
                { t: "Rồi, vì ban đêm có ít giao dịch của khách hàng hơn ban ngày", why: "Cam kết không ghi “trừ ban đêm”. Và dữ liệu tính lãi cũng là tiền." },
                { t: "Chưa, và chỉ sao chép đồng bộ mới đáp ứng được mức 1 phút", why: "Bất đồng bộ đạt 9 giây ở p99. Vấn đề là một job, không phải kiểu sao chép." },
              ],
            },
            {
              kind: "one",
              q: "Bạn đề xuất phương án nào với ban lãnh đạo?",
              options: [
                { t: "Warm standby, thêm 5.500 USD, kèm việc sửa quy trình quyết định và diễn tập mỗi quý", ok: true, why: "Đạt cam kết với mức giá thấp nhất trong các mức đạt được. Diễn tập giữ cho con số 14 phút còn đúng." },
                { t: "Active-active, thêm 11.000 USD, vì đây là hệ thống thanh toán nên không được tiếc", why: "Vượt yêu cầu, gấp đôi tiền, mất 5 tháng và thêm bài toán hai nơi cùng ghi." },
                { t: "Pilot light, thêm 3.000 USD, rồi xin ngân hàng nới RTO lên một giờ", why: "50 phút không đạt cam kết đang có. Đổi hợp đồng là một lựa chọn, nhưng phải do lãnh đạo chọn khi biết nó tồn tại." },
                { t: "Đưa cả ba kèm giá và để ban lãnh đạo tự chọn, không nêu ý kiến", why: "Họ cần biết phương án nào đạt cam kết và bạn khuyên gì. Né việc đó là đẩy phần kỹ thuật cho người không có dữ kiện." },
              ],
            },
          ],
          debrief: "Khoảng lớn nhất trong RTO là một cuộc họp, và nó rẻ nhất để sửa. RPO thì hỏng ở nơi p99 không nhìn thấy. Cả hai chỉ lộ ra khi có người diễn tập và nhìn vào giá trị đỉnh.",
        },
        {
          type: "sql",
          title: "Đối soát sau khi vùng cũ sống lại",
          minutes: 25,
          brief: [
            "Vùng cũ sập lúc 10:00 rồi sống lại lúc 16:00, đang ở chế độ chỉ đọc. `old_payments` là dữ liệu vùng cũ, `new_payments` là vùng đang phục vụ (gồm phần đã sao chép và các giao dịch mới từ lúc chuyển).",
            "Viết một câu truy vấn trả về các giao dịch **của vùng cũ** cần xử lý, với cột `id, order_id, kind`:",
            "- `THIEU`: vùng mới không có giao dịch này, và đơn đó chưa có giao dịch nào khác **thành công** (`status = 'PAID'`) ở vùng mới. Cần chép sang.",
            "- `TRUNG`: vùng mới không có giao dịch này, nhưng đơn đó đã có giao dịch khác thành công ở vùng mới. Khách trả hai lần, cần hoàn.",
            "- `LECH`: cả hai vùng đều có giao dịch này nhưng khác số tiền hoặc trạng thái. `status` là NULL nghĩa là đang chờ cổng thanh toán.",
            "Với `THIEU` và `TRUNG` chỉ xét giao dịch vùng cũ có `status = 'PAID'`: chưa thu tiền thì không cần chép hay hoàn. Sắp theo `id`.",
          ],
          schema: sql`CREATE TABLE old_payments (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, amount INTEGER NOT NULL, status TEXT);
CREATE TABLE new_payments (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, amount INTEGER NOT NULL, status TEXT);`,
          datasets: [
            {
              name: "Mỗi loại một giao dịch",
              why: "Đủ ba nhóm, cùng một giao dịch khớp hoàn toàn và một giao dịch chỉ có ở vùng mới. Hai loại sau không được xuất hiện trong kết quả.",
              sql: sql`INSERT INTO old_payments VALUES ('p1','d1',100,'PAID'),('p2','d2',200,'PAID'),('p3','d3',300,'PAID'),('p4','d4',400,'PAID');
INSERT INTO new_payments VALUES ('p1','d1',100,'PAID'),('p3','d3',300,'FAILED'),('n1','d4',400,'PAID'),('n2','d9',900,'PAID');`,
            },
            {
              name: "Trạng thái đang chờ là NULL",
              why: "So `status <> status` với NULL cho kết quả không xác định nên dòng lệch bị bỏ qua. SQLite dùng `IS NOT`, SQL Server từ 2022 có `IS DISTINCT FROM`. Hai bên cùng NULL thì không lệch.",
              sql: sql`INSERT INTO old_payments VALUES ('p1','d1',100,'PAID'),('p2','d2',200,NULL),('p3','d3',300,NULL);
INSERT INTO new_payments VALUES ('p1','d1',100,NULL),('p2','d2',200,'PAID'),('p3','d3',300,NULL);`,
            },
            {
              name: "Khách thử lại nhưng thất bại, hoặc thử nhiều lần",
              why: "Giao dịch khác của cùng đơn ở vùng mới mà thất bại hay đang chờ thì chưa phải trả hai lần. Hai lần trả thành công ở vùng mới cũng không được làm dòng kết quả bị nhân đôi.",
              sql: sql`INSERT INTO old_payments VALUES ('p1','d1',100,'PAID'),('p2','d2',200,'PAID'),('p3','d3',300,'PAID');
INSERT INTO new_payments VALUES ('n1','d1',100,'FAILED'),('n2','d1',100,NULL),('n3','d2',200,'PAID'),('n4','d2',200,'PAID');`,
            },
            {
              name: "Vùng cũ có giao dịch chưa thu tiền",
              why: "Giao dịch FAILED hoặc đang chờ chỉ có ở vùng cũ thì không có tiền để chép hay hoàn. Nhưng nếu vùng mới cũng có nó với trạng thái khác thì vẫn là lệch.",
              sql: sql`INSERT INTO old_payments VALUES ('p1','d1',100,'FAILED'),('p2','d2',200,NULL),('p3','d3',300,'FAILED'),('p4','d4',400,'PAID');
INSERT INTO new_payments VALUES ('p3','d3',300,'PAID'),('p4','d4',450,'PAID');`,
            },
          ],
          starter: sql`SELECT o.id, o.order_id,
       CASE WHEN n.id IS NULL THEN 'THIEU' ELSE 'LECH' END AS kind
FROM old_payments o
LEFT JOIN new_payments n ON n.order_id = o.order_id
WHERE n.id IS NULL OR n.amount <> o.amount OR n.status <> o.status
ORDER BY o.id;
`,
          solution: sql`SELECT o.id, o.order_id,
       CASE
         WHEN n.id IS NOT NULL THEN 'LECH'
         WHEN EXISTS (SELECT 1 FROM new_payments x
                      WHERE x.order_id = o.order_id AND x.status = 'PAID') THEN 'TRUNG'
         ELSE 'THIEU'
       END AS kind
FROM old_payments o
LEFT JOIN new_payments n ON n.id = o.id
WHERE (n.id IS NULL AND o.status = 'PAID')
   OR (n.id IS NOT NULL AND (n.amount <> o.amount OR n.status IS NOT o.status))
ORDER BY o.id;`,
          ordered: true,
          hints: ["Ghép hai bảng theo mã giao dịch để biết “có hay không, có lệch không”. Câu hỏi “đơn này đã trả lần khác chưa” là một câu hỏi riêng, dùng `EXISTS`."],
          debrief: "Ghép theo mã đơn ngay từ đầu làm hai câu hỏi lẫn vào nhau và nhân đôi dòng. Nên viết câu này **trước** khi có sự cố và chạy nó trong mỗi lần diễn tập: lúc 16:00 ngày hỏng thật, không ai muốn nghĩ về NULL.",
        },
      ],
      recall: [
        {
          q: "Diễn tập đạt RTO 12 phút. Sáu tháng sau có nên tin con số đó không?",
          options: [
            { t: "Không, hệ thống và người trực đã đổi; phải diễn tập lại định kỳ", ok: true, why: "Service mới, secret mới, người mới. Con số chỉ đúng cho ngày đo nó." },
            { t: "Có, vì runbook không đổi và hạ tầng dựng bằng IaC", why: "IaC giữ được hạ tầng, không giữ được danh sách IP của đối tác hay trí nhớ của người trực." },
            { t: "Có, miễn là độ trễ sao chép vẫn thấp", why: "Độ trễ sao chép nói về RPO, không nói về RTO." },
          ],
        },
        {
          q: "Một người chạy nhầm `DELETE` không có `WHERE` lúc 14:00. Replica ở vùng hai giúp được gì?",
          options: [
            { t: "Gần như không: lệnh xóa đã được sao chép sang trong vài giây", ok: true, why: "Cần khôi phục theo thời điểm từ backup, về lúc 13:59." },
            { t: "Chuyển vùng là có lại dữ liệu trước khi xóa", why: "Replica chỉ chậm vài giây. Khi bạn kịp chuyển thì nó cũng đã trống." },
            { t: "Replica chỉ đọc nên lệnh xóa không áp dụng cho nó", why: "Chỉ đọc với người dùng. Dữ liệu vẫn nhận mọi thay đổi từ bản chính." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-lead-cloud",
    title: "Diễn tập mất vùng, và báo cáo cho ngân hàng",
    goal: "Đọc nhật ký một buổi diễn tập thất bại, tìm ra vì sao trễ hẹn, chọn việc sửa đáng tiền nhất, rồi viết báo cáo và kế hoạch mà ngân hàng đối tác chấp nhận được.",
    master: ["M1", "M3", "M4", "M5"],
    minutes: 110,
    brief: [
      "Hệ thống trả lương hộ phục vụ 900 doanh nghiệp. Hợp đồng với ngân hàng: RTO 30 phút, RPO 1 phút, diễn tập mỗi năm và gửi báo cáo.",
      "Buổi diễn tập sáng nay không đạt. Phần một: phân tích. Phần hai: viết báo cáo. Hai phần dùng chung số liệu nên hãy ghi lại khi đọc.",
    ],
    parts: [
      {
        type: "steps",
        title: "Vì sao mất 74 phút",
        minutes: 50,
        brief: ["Bạn được mở tối đa **7** trong 11 bằng chứng. Vài mốc trong nhật ký chưa nói hết nguyên nhân."],
        budget: 7,
        evidence: [
          { id: "log", title: "Nhật ký buổi diễn tập", key: true, body: "09:00  Cắt vùng chính\n09:04  Cảnh báo kêu, người trực nhận\n09:10  Trưởng ca quyết định chuyển vùng\n09:13  Database đã chuyển\n09:16  Pod vùng dự phòng khởi động, lỗi liên tục\n09:41  Pod chạy ổn định\n09:44  Kiểm tra khói: lệnh chi qua ngân hàng bị từ chối\n10:09  Lệnh chi chạy được\n10:14  Mở lại cho khách" },
          { id: "pods", title: "Log của pod, 09:16 tới 09:41", key: true, body: "Unhandled exception: Key Vault 'kv-main-sea' không phân giải được tên miền\nCấu hình KeyVault__Uri ở vùng dự phòng trỏ về Key Vault của vùng chính\n09:38  Kỹ sư sửa tay biến môi trường và khởi động lại" },
          { id: "bank", title: "Trao đổi với ngân hàng, 09:44 tới 10:09", key: true, body: "09:45  Ngân hàng trả 403: IP nguồn không nằm trong danh sách cho phép\n09:52  Tìm được số điện thoại đầu mối kỹ thuật\n10:07  Ngân hàng thêm IP của vùng dự phòng" },
          { id: "lag", title: "Độ trễ sao chép tại thời điểm cắt", key: true, body: "09:00:00  4 giây\nGiao dịch chưa kịp sang: 3 lệnh, đã đối soát xong lúc 11:30" },
          { id: "scale", title: "Tải của vùng dự phòng", body: "Chạy 6 pod, đủ cho tải buổi sáng. Hạn mức CPU của vùng: 40 nhân, đang dùng 12" },
          { id: "payday", title: "Tải ngày trả lương (ngày 25 tới 28)", key: true, body: "Cần 60 pod, mỗi pod 1 nhân CPU\nHạn mức CPU của vùng dự phòng: 40 nhân\nYêu cầu tăng hạn mức thường được duyệt sau 1 tới 3 ngày làm việc" },
          { id: "iac", title: "Kho mã hạ tầng", key: true, body: "Vùng chính: dựng bằng Terraform\nVùng dự phòng: dựng bằng tay cách đây 14 tháng, lần sửa cuối cách đây 9 tháng" },
          { id: "dns", title: "Đường đi của người dùng", body: "Front Door chuyển sang vùng dự phòng trong 40 giây sau khi được bật" },
          { id: "last", title: "Báo cáo diễn tập năm ngoái", key: true, body: "“Đạt. RTO 22 phút.”\nPhạm vi: chỉ chuyển database và mở trang chủ. Không gọi ngân hàng, không khởi động lại pod." },
          { id: "cost", title: "Giá của vùng dự phòng", body: "4.200 USD mỗi tháng, 6 pod chạy sẵn" },
          { id: "people", title: "Người tham gia", body: "Người trực, trưởng ca, một kỹ sư hạ tầng (người dựng vùng dự phòng), một kỹ sư thanh toán" },
        ],
        steps: [
          {
            kind: "number",
            q: "RTO thực tế là bao nhiêu phút?",
            unit: "phút", answer: 74, tolerance: 0.5,
            why: "09:00 tới 10:14 là 74 phút, gấp gần 2,5 lần cam kết 30 phút.",
            traps: [
              { value: 70, why: "Bạn tính từ lúc cảnh báo kêu. Khách ngừng được phục vụ từ 09:00." },
              { value: 41, why: "Đó là lúc pod ổn định. Khi đó lệnh chi vẫn chưa chạy được." },
            ],
          },
          {
            kind: "number",
            q: "Hai trục trặc (Key Vault và danh sách IP của ngân hàng) chiếm tổng cộng bao nhiêu phút trong đó?",
            unit: "phút", answer: 50, tolerance: 1,
            why: "Pod lỗi từ 09:16 tới 09:41 là 25 phút. Ngân hàng từ 09:44 tới 10:09 là 25 phút. Tổng 50. Không có hai lỗi này thì RTO khoảng 24 phút, đạt cam kết.",
            traps: [
              { value: 25, tolerance: 1, why: "Đó mới là một trong hai trục trặc." },
              { value: 44, why: "Bạn lấy phần vượt cam kết (74 − 30). Đề hỏi thời gian của hai trục trặc." },
            ],
          },
          {
            kind: "one",
            q: "Nguyên nhân gốc chung của lỗi Key Vault là gì?",
            options: [
              { t: "Vùng dự phòng dựng tay và không ai kiểm nó khớp với vùng chính", ok: true, why: "Biến môi trường sai chỉ là một biểu hiện. Còn những chỗ lệch khác chưa lộ ra. Terraform cho cả hai vùng mới sửa được loại lỗi này." },
              { t: "Kỹ sư hạ tầng gõ nhầm địa chỉ Key Vault khi dựng vùng dự phòng", why: "Đổ cho một người thì lần sau người khác gõ nhầm chỗ khác. Hỏi vì sao gõ nhầm mà 9 tháng không ai biết." },
              { t: "Key Vault không có bản sao ở vùng thứ hai nên không đọc được secret", why: "Lỗi là địa chỉ trỏ về vùng chính. Sửa biến môi trường xong là đọc được, tức là vùng dự phòng có Key Vault." },
              { t: "Pod thiếu retry khi gọi Key Vault lúc khởi động nên không tự hồi phục được", why: "Thử lại bao nhiêu lần với địa chỉ của một vùng đã chết thì vẫn lỗi." },
            ],
          },
          {
            kind: "one",
            q: "Báo cáo năm ngoái ghi “Đạt, 22 phút”. Vấn đề nằm ở đâu?",
            options: [
              { t: "Phạm vi diễn tập bỏ qua việc khách thật sự cần: chi lương qua ngân hàng", ok: true, why: "Mở được trang chủ không phải là phục vụ được. Cả hai lỗi hôm nay đều nằm ngoài phạm vi năm ngoái." },
              { t: "Người viết báo cáo cố ý che giấu lỗi trước ngân hàng", why: "Không có bằng chứng nào. Phạm vi được ghi rõ, chỉ là quá hẹp và không ai hỏi." },
              { t: "Hệ thống năm ngoái nhỏ hơn nên chuyển vùng nhanh hơn", why: "Khác biệt là các bước được làm, không phải kích thước." },
              { t: "Diễn tập mỗi năm một lần là quá ít để có số liệu tin được", why: "Tăng tần suất là đúng, nhưng diễn tập mỗi tháng với phạm vi đó thì vẫn “đạt” mỗi tháng." },
            ],
          },
          {
            kind: "one",
            q: "Nếu vùng chính sập thật vào ngày 26, sau khi đã sửa hai lỗi trên, chuyện gì xảy ra?",
            options: [
              { t: "Vẫn hỏng: cần 60 nhân CPU mà hạn mức chỉ có 40, xin tăng mất ít nhất 1 ngày", ok: true, why: "Lỗi thứ ba, chưa lộ vì diễn tập vào buổi sáng ít tải. Xin hạn mức hôm nay không tốn gì nếu chưa dùng." },
              { t: "Đạt khoảng 24 phút, vì hai lỗi chiếm 50 phút đã được sửa", why: "24 phút là cho tải buổi sáng với 6 pod. Ngày trả lương cần gấp mười." },
              { t: "Vẫn hỏng vì độ trễ sao chép tăng cao vào ngày trả lương", why: "Có thể, và đáng đo. Nhưng không có bằng chứng nào nói vậy, còn hạn mức CPU thì có." },
              { t: "Đạt, nhưng tốn thêm tiền vì phải chạy 60 pod thay vì 6", why: "Bạn không mở được 60 pod với hạn mức 40 nhân." },
            ],
          },
          {
            kind: "order",
            q: "Xếp thứ tự việc sửa, theo mức giảm rủi ro và độ nhanh.",
            items: [
              { t: "Hôm nay: xin tăng hạn mức CPU và gửi ngân hàng danh sách IP của vùng dự phòng", why: "Hai email, không tốn tiền, và phụ thuộc vào người khác nên phải gửi sớm." },
              { t: "Tuần này: diễn tập lại phạm vi hẹp để xác nhận secret và lệnh chi chạy được", why: "Chứng minh hai lỗi đã hết. Chưa cần chờ dựng lại hạ tầng." },
              { t: "Trong một tháng: đưa vùng dự phòng vào Terraform chung với vùng chính", why: "Sửa nguyên nhân gốc, cần vài tuần công. Làm sau khi lỗ hổng gấp đã bịt." },
              { t: "Trong một quý: diễn tập đầy đủ với tải bằng ngày trả lương", why: "Chỉ có ý nghĩa khi hạ tầng hai vùng đã khớp nhau." },
            ],
            why: "Việc rẻ và phụ thuộc bên ngoài đi trước, kiểm chứng ngay, rồi tới nguyên nhân gốc, cuối cùng là phép thử khó nhất.",
          },
        ],
        debrief: "Buổi diễn tập “thất bại” này là buổi có ích nhất: nó tìm ra ba lỗi mà nếu không có nó, công ty sẽ gặp đúng ngày trả lương. Lỗi thứ ba chỉ thấy khi bạn hỏi thêm một câu: tải hôm nay có giống ngày tệ nhất không?",
      },
      {
        type: "write",
        title: "Báo cáo gửi ngân hàng đối tác",
        minutes: 60,
        brief: [
          "Người đọc là phòng quản lý rủi ro của ngân hàng. Họ sẽ đọc lại báo cáo năm ngoái ghi “Đạt”. Họ không biết Key Vault là gì.",
          "Nói thẳng kết quả, nguyên nhân, việc đã làm và thời hạn. Dùng số của phần trước. Đừng hứa điều chưa kiểm được.",
          "Hôm nay là 26/12/2026.",
        ],
        template: raw`# Báo cáo diễn tập khôi phục, ngày 26/12/2026

## Kết quả
> Hai câu đầu: đạt hay không, thực tế bao nhiêu so với cam kết. Nói cả RPO.

## Diễn biến
> Các mốc chính, bằng lời người ngoài ngành hiểu được.

## Nguyên nhân
> Vì sao trễ, và vì sao tới hôm nay mới biết. Nhắc tới báo cáo năm ngoái.

## Kế hoạch
> Mỗi dòng một việc: làm gì, ai chịu trách nhiệm, ngày xong, cách chứng minh là xong.

## Rủi ro còn lại
> Từ giờ tới khi xong kế hoạch, nếu sự cố thật xảy ra thì sao.
`,
        rules: [
          { name: "Đủ năm mục", why: "Người đọc của ngân hàng làm việc theo danh mục. Thiếu mục nào họ sẽ gửi công văn hỏi lại.", test: needSections(["kết quả", "diễn biến", "nguyên nhân", "kế hoạch", "rủi ro còn lại"], 25) },
          { name: "Kết quả có số thực tế và số cam kết", why: "Cần ít nhất RTO thực tế, RTO cam kết, RPO thực tế và RPO cam kết.", test: needNumbers("kết quả", 4) },
          { name: "Kế hoạch có từ bốn việc", why: "Ba lỗ hổng, cộng việc diễn tập lại để chứng minh. Mỗi việc một dòng riêng.", test: needItems("kế hoạch", 4) },
          { name: "Việc nào cũng có thời hạn", why: "Việc không có ngày là việc không ai làm. Ghi ngày cụ thể.", test: needDates("kế hoạch", 4) },
          { name: "Rủi ro còn lại có con số", why: "Nói rõ nếu sập trước ngày nào thì dự kiến mất bao lâu, hoặc phục vụ được bao nhiêu phần.", test: needNumbers("rủi ro còn lại", 2) },
          { name: "Dưới 650 từ", why: "Báo cáo dài làm người ta nghĩ bạn đang giấu điều gì đó.", test: atMostWords(650) },
        ],
        rubric: [
          { name: "Trung thực về kết quả", levels: [
            { score: 0, text: "Mở đầu bằng những gì đã làm tốt, kết quả không đạt nằm ở giữa bài hoặc nói giảm." },
            { score: 1, text: "Nói không đạt ngay đầu, nhưng không nhắc tới phạm vi hẹp của báo cáo năm ngoái." },
            { score: 2, text: "Câu đầu tiên là không đạt, 74 so với 30 phút. Nêu rõ báo cáo năm ngoái không kiểm lệnh chi." },
          ] },
          { name: "Người ngoài ngành hiểu được", levels: [
            { score: 0, text: "Có Key Vault, pod, Terraform mà không giải thích." },
            { score: 1, text: "Có giải thích nhưng vẫn kể theo góc nhìn hệ thống, không theo việc chi lương." },
            { score: 2, text: "Kể bằng hậu quả: hệ thống không đọc được mật khẩu, ngân hàng từ chối địa chỉ lạ. Thuật ngữ nào còn lại đều có giải thích." },
          ] },
          { name: "Kế hoạch chứng minh được", levels: [
            { score: 0, text: "“Tăng cường kiểm tra”, “rà soát quy trình”." },
            { score: 1, text: "Có việc, người và ngày, nhưng không nói làm sao biết là xong." },
            { score: 2, text: "Mỗi việc có bằng chứng hoàn thành: biên bản diễn tập lại, thư xác nhận hạn mức, kết quả so sánh hai vùng." },
          ] },
          { name: "Nói rõ rủi ro còn lại", levels: [
            { score: 0, text: "Khẳng định hệ thống đã an toàn." },
            { score: 1, text: "Nói còn rủi ro nhưng chung chung." },
            { score: 2, text: "Nêu đúng khoảng nguy hiểm: ngày trả lương gần nhất, trước khi có hạn mức mới, chỉ phục vụ được khoảng hai phần ba tải." },
          ] },
        ],
        model: raw`# Báo cáo diễn tập khôi phục, ngày 26/12/2026

## Kết quả
Buổi diễn tập **không đạt** cam kết về thời gian khôi phục. Hệ thống mất 74 phút để chi lương trở lại, trong khi hợp đồng yêu cầu tối đa 30 phút.

Cam kết về dữ liệu thì đạt: dữ liệu chậm 4 giây so với mức tối đa 1 phút. Ba lệnh chi chưa kịp sao chép đã được đối soát xong lúc 11:30, không lệnh nào mất.

## Diễn biến
09:00 chúng tôi ngắt trung tâm dữ liệu chính. Người trực nhận cảnh báo sau 4 phút, quyết định chuyển sau 10 phút, dữ liệu sẵn sàng ở trung tâm dự phòng sau 13 phút.

Từ 09:16 tới 09:41, phần mềm ở trung tâm dự phòng không khởi động được vì tìm kho mật khẩu ở nơi vừa bị ngắt.

Từ 09:44 tới 10:09, quý ngân hàng từ chối lệnh chi vì địa chỉ mạng của trung tâm dự phòng chưa có trong danh sách cho phép. 10:14 khách hàng sử dụng lại bình thường.

## Nguyên nhân
Hai trục trặc trên chiếm 50 phút. Không có chúng, thời gian khôi phục khoảng 24 phút.

Cả hai có chung nguồn gốc: trung tâm dự phòng được cấu hình bằng tay cách đây 14 tháng và không được so sánh lại với trung tâm chính.

Báo cáo năm ngoái ghi “Đạt, 22 phút”, nhưng lần đó chỉ chuyển dữ liệu và mở trang chủ, không thử lệnh chi. Phạm vi đó không đủ để kết luận, và chúng tôi đã không nêu rõ điều này.

Khi phân tích, chúng tôi còn thấy một vấn đề chưa xảy ra: năng lực máy chủ được cấp ở trung tâm dự phòng chỉ đủ khoảng hai phần ba tải của ngày trả lương.

## Kế hoạch
- Gửi quý ngân hàng danh sách địa chỉ mạng của trung tâm dự phòng. Phụ trách: Hà. Xong 26/12/2026. Bằng chứng: thư xác nhận của ngân hàng.
- Tăng hạn mức máy chủ từ 40 lên 80 nhân. Phụ trách: Minh. Xong 31/12/2026. Bằng chứng: xác nhận của nhà cung cấp.
- Diễn tập lại việc khởi động và lệnh chi. Phụ trách: Minh. Xong 02/01/2027. Bằng chứng: biên bản có mốc giờ, mời quý ngân hàng dự.
- Quản lý hai trung tâm bằng cùng một bộ mã cấu hình, tự động báo khi lệch nhau. Phụ trách: Tuấn. Xong 30/01/2027. Bằng chứng: báo cáo so sánh hằng ngày.
- Diễn tập đầy đủ với tải bằng ngày trả lương. Phụ trách: Hà. Xong 20/03/2027. Bằng chứng: báo cáo như bản này.

## Rủi ro còn lại
Trước 31/12/2026, nếu trung tâm chính ngừng vào đúng ngày trả lương, trung tâm dự phòng chỉ xử lý được khoảng 67% số lệnh trong giờ cao điểm; phần còn lại phải xếp hàng. Chúng tôi sẽ ưu tiên lệnh đến hạn trong ngày.

Trước 30/01/2027, hai trung tâm vẫn có thể còn điểm khác nhau chưa phát hiện. Con số 24 phút là ước tính, chỉ được xác nhận sau buổi diễn tập ngày 02/01/2027.
`,
        debrief: "Báo cáo này đưa cho ngân hàng một tin xấu mà họ chưa hỏi: hạn mức máy chủ. Giấu nó đi thì dễ chịu hôm nay. Nhưng người đọc quản lý rủi ro tin những đối tác tự tìm ra lỗi của mình, và nghi ngờ những báo cáo lúc nào cũng “Đạt”.",
      },
    ],
  },
};
