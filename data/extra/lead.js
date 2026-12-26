// Nội dung bổ sung cấp lead: 10 bài mới và bài giảng cho 10 bài cũ.
export const EXTRA = [
  // ───────────── ARCHITECTURE ─────────────
  {
    id: "l-reporting-oltp",
    level: "lead",
    topic: "architecture",
    title: "Dashboard báo cáo làm chậm checkout",
    scenario:
      "Phòng kinh doanh mở dashboard doanh thu real-time chạy thẳng trên Azure SQL của hệ thống bán hàng. Mỗi sáng 9h, các query GROUP BY trên bảng 300 triệu dòng đẩy DTU lên 100% và p95 checkout tăng từ 200 ms lên 4 s. Giám đốc kinh doanh nói: 'Số liệu phải real-time, không được trễ'.",
    code: "",
    question:
      "Bạn đưa ra những phương án kiến trúc nào, trade-off của từng phương án, và bạn đàm phán yêu cầu 'real-time' với giám đốc kinh doanh ra sao?",
    points: [
      { text: "Tách workload đọc phân tích khỏi OLTP: không để báo cáo cạnh tranh tài nguyên với giao dịch", kw: ["oltp", "olap", "tách workload", "workload isolation", "analytics"] },
      { text: "Ngắn hạn: read replica / read scale-out (ApplicationIntent=ReadOnly), chấp nhận replication lag", kw: ["read replica", "read scale-out", "applicationintent", "readonly", "replication lag"] },
      { text: "Trung hạn: CDC/event đẩy sang kho phân tích hoặc read model tiền tổng hợp (CQRS, bảng aggregate)", kw: ["change data capture", "cqrs", "read model", "data warehouse", "aggregate"] },
      { text: "Lượng hóa độ tươi cần thiết (freshness SLA): quyết định kinh doanh nào thực sự cần số liệu dưới 1 phút", kw: ["freshness", "độ trễ dữ liệu", "staleness", "real-time", "near real-time"] },
      { text: "Bảo vệ OLTP ngay lập tức: giới hạn tài nguyên/timeout cho query báo cáo, index/columnstore, cache kết quả", kw: ["columnstore", "resource governor", "command timeout", "cache kết quả", "materialized"] },
    ],
    followUp:
      "Team data đề xuất đọc thẳng transaction log qua CDC sang Kafka; team bạn lo schema bảng OLTP bị 'đóng băng' vì downstream phụ thuộc. Bạn thiết lập hợp đồng dữ liệu thế nào?",
    lesson:
      "OLTP cần query ngắn, khóa ít; báo cáo quét rộng, tổng hợp nặng. Đặt chung một database nghĩa là người xem dashboard đang làm chậm người trả tiền. Lộ trình hợp lý đi theo bậc: chặn chảy máu ngay (timeout, chuyển sang readable secondary), rồi xây read model tiền tổng hợp hoặc đẩy dữ liệu qua CDC sang kho phân tích. Mỗi bậc đổi độ tươi lấy sự cô lập và tăng chi phí vận hành, nên chọn bậc thấp nhất đáp ứng nhu cầu thật. Câu 'phải real-time' hiếm khi là yêu cầu thật; hãy hỏi quyết định nào thay đổi nếu số liệu trễ 5 phút, rồi ghi thành freshness SLA có số. Sai lầm hay gặp ở cấp lead: dựng data platform đồ sộ khi một replica và vài bảng aggregate đã đủ, hoặc để CDC lan ra mà không có data contract, khiến schema OLTP không còn sửa được.",
  },

  // ───────────── OBSERVABILITY ─────────────
  {
    id: "l-alert-fatigue",
    level: "lead",
    topic: "observability",
    title: "300 cảnh báo mỗi tuần, sự cố thật bị bỏ lỡ",
    scenario:
      "On-call nhận khoảng 300 alert/tuần (CPU > 80%, có exception trong log, queue > 100 message...). Kỹ sư bắt đầu mute kênh. Tuần trước, lỗi thanh toán kéo dài 50 phút mới được phát hiện, do khách gọi tổng đài. Hai người trong team xin rời rotation on-call.",
    code: "",
    question:
      "Bạn thiết kế lại hệ thống cảnh báo và quy trình on-call thế nào? Làm sao giảm số alert mà không tăng rủi ro bỏ sót?",
    points: [
      { text: "Alert theo triệu chứng người dùng (SLI: tỷ lệ lỗi, latency của hành trình chính), không theo nguyên nhân như CPU", kw: ["triệu chứng", "symptom", "user-facing", "golden signals", "hành trình"] },
      { text: "Đặt SLO và cảnh báo theo burn rate của error budget, nhiều cửa sổ thời gian (multi-window)", kw: ["error budget", "burn rate", "multi-window", "service level objective"] },
      { text: "Mỗi alert page người phải hành động được, có owner và runbook; còn lại chuyển thành ticket hoặc dashboard", kw: ["actionable", "hành động được", "runbook", "ticket", "owner"] },
      { text: "Review alert định kỳ: đo số page/ca trực, tỷ lệ alert vô ích, xóa hoặc chỉnh alert không ai xử lý", kw: ["alert review", "alert noise", "báo động giả", "pages per shift", "tỷ lệ alert"] },
      { text: "Sức khỏe con người: luân phiên công bằng, bù giờ, giới hạn tải on-call, đưa dev vào sửa gốc", kw: ["rotation", "luân phiên", "burnout", "kiệt sức", "on-call load"] },
    ],
    followUp:
      "Bạn xóa alert CPU, hai tuần sau một service chết vì cạn bộ nhớ mà SLO alert kích hoạt quá muộn. Bạn rút kinh nghiệm thế nào mà không quay lại tình trạng cũ?",
    lesson:
      "Một alert đánh thức người chỉ có giá trị khi nó báo điều người dùng đang chịu và người nhận làm được gì đó ngay. CPU 85% không phải sự cố; khách không thanh toán được mới là sự cố. Hãy neo cảnh báo vào SLO của vài hành trình quan trọng và dùng burn rate: đốt nhanh error budget thì page, đốt chậm thì tạo ticket. Trade-off: phát hiện muộn hơn với lỗi tăng dần như rò bộ nhớ, nên vẫn giữ vài cảnh báo nguyên nhân, nhưng gửi vào kênh không page. Alert fatigue là vấn đề hệ thống chứ không phải kỷ luật cá nhân: đo số page mỗi ca, tỷ lệ alert bị bỏ qua, và review hằng tháng như review code. Sai lầm hay gặp ở cấp lead: thêm alert sau mỗi postmortem mà không bao giờ xóa cái nào, cho tới khi chẳng ai còn tin hệ thống cảnh báo.",
  },
  {
    id: "l-metric-cardinality",
    level: "lead",
    topic: "observability",
    title: "Thêm một tag, hóa đơn metrics tăng 12 lần",
    scenario:
      "Một dev thêm tag vào histogram để 'debug theo từng khách'. Sau một tuần, số time series trên Prometheus/Azure Monitor tăng từ 40 nghìn lên 6 triệu, query dashboard timeout, chi phí ingestion tăng 12 lần.",
    code: `_orderDuration.Record(elapsedMs,
    new("tenant", tenantId),          // ~300 giá trị
    new("user_id", userId),           // ~2 triệu giá trị
    new("path", ctx.Request.Path.Value)); // /orders/98213...`,
    question:
      "Giải thích vì sao chi phí bùng nổ. Bạn sửa ngay thế nào, và đặt quy tắc gì để team vẫn debug được theo từng khách mà không lặp lại chuyện này?",
    points: [
      { text: "Cardinality bùng nổ: số series bằng tích số giá trị của các tag, nhân thêm số bucket của histogram", kw: ["cardinality", "time series", "tổ hợp", "bucket", "combinatorial"] },
      { text: "Tag metric chỉ dùng giá trị hữu hạn: route template thay vì path thô, bỏ user_id", kw: ["route template", "http.route", "bounded", "hữu hạn", "user_id"] },
      { text: "Dữ liệu chi tiết theo user/request thuộc về traces và logs; nối bằng exemplar/trace id", kw: ["exemplar", "trace id", "traces", "high-cardinality", "log có cấu trúc"] },
      { text: "Chặn ở tầng hạ tầng: OpenTelemetry View lọc tag key, processor ở Collector, giới hạn cardinality", kw: ["addview", "metricstreamconfiguration", "collector", "processor", "cardinality limit"] },
      { text: "Governance: quy ước đặt tên/tag, review metric mới trong PR, cảnh báo chi phí ingestion", kw: ["semantic conventions", "naming convention", "governance", "budget alert", "review metric"] },
    ],
    followUp:
      "Sales cam kết cho khách VIP xem latency riêng của họ trên dashboard. Tag tenant 300 giá trị có chấp nhận được không, và khi số tenant tăng lên 20 nghìn thì sao?",
    lesson:
      "Metrics rẻ vì được tổng hợp trước: một time series cho mỗi tổ hợp giá trị tag. Tag có giá trị không giới hạn như user_id hay path chứa id phá vỡ đúng giả định đó; với histogram, mỗi series còn nhân thêm số bucket. Quy tắc: metric trả lời 'bao nhiêu, nhanh chậm thế nào' theo các chiều hữu hạn; trace và log trả lời 'request cụ thể nào'. Muốn đi từ điểm bất thường trên biểu đồ tới request cụ thể thì dùng exemplar hoặc trace id, không nhét id vào tag. Tenant là vùng xám: 300 giá trị có thể chấp nhận, 20 nghìn thì không, nên cần ngân sách cardinality cho từng metric. Sai lầm hay gặp ở cấp lead: trách người thêm tag, trong khi thiếu cơ chế chặn ở SDK hoặc Collector và thiếu cảnh báo chi phí, nên lỗi sẽ quay lại với người khác.",
  },
  {
    id: "l-green-dashboard",
    level: "lead",
    topic: "observability",
    title: "Dashboard toàn màu xanh, khách vẫn kêu chậm",
    scenario:
      "Application Insights báo latency trung bình 120 ms, tỷ lệ lỗi 0,1%. Trong khi đó app store đầy đánh giá 1 sao 'app quay mãi không load', tập trung ở người dùng 4G vùng ngoại tỉnh. CEO hỏi: 'Số liệu của các anh có đáng tin không?'.",
    code: "",
    question:
      "Vì sao số liệu server và trải nghiệm người dùng lệch nhau? Bạn điều tra và thay đổi cách đo thế nào để trả lời được CEO?",
    points: [
      { text: "Trung bình che giấu đuôi phân phối: nhìn percentile (p95/p99) và phân tách theo vùng, nhà mạng, phiên bản app", kw: ["percentile", "tail latency", "average", "phân phối", "segment"] },
      { text: "Server chỉ đo phần nó thấy: thiếu DNS, TLS, mạng di động, CDN, gateway và thời gian render trên client", kw: ["client-side", "góc nhìn người dùng", "network", "content delivery", "gateway"] },
      { text: "Bổ sung RUM/mobile telemetry và synthetic monitoring từ nhiều vị trí địa lý", kw: ["real user monitoring", "synthetic", "availability test", "mobile telemetry", "crash report"] },
      { text: "Lỗi bị đếm là thành công: HTTP 200 kèm body lỗi, client timeout/retry trước khi server ghi log", kw: ["200 kèm lỗi", "client timeout", "retry", "đếm sai", "success rate"] },
      { text: "Định nghĩa lại SLI ở điểm gần người dùng nhất (load balancer/edge, client) và minh bạch phương pháp đo", kw: ["edge", "load balancer", "định nghĩa sli", "đo từ phía", "service level indicator"] },
    ],
    followUp:
      "RUM cho thấy 30% thời gian chờ nằm ở việc app gọi tuần tự 7 API khi mở màn hình chính. Đây là việc của team mobile hay team backend, và bạn ra quyết định thiết kế gì?",
    lesson:
      "Server chỉ thấy khoảng thời gian từ lúc request chạm tới nó đến lúc response rời đi. Người dùng thấy thêm DNS, TLS, mạng 4G chập chờn, retry phía client, và app gọi nối tiếp nhiều API. Vì vậy dashboard xanh và khách phàn nàn có thể cùng đúng. Nguyên lý: đo ở nơi gần người dùng nhất, và nhìn phân phối thay vì trung bình, vì 1% đuôi chậm thường là cả một nhóm khách cụ thể. RUM cho dữ liệu thật nhưng nhiễu; synthetic ổn định, dễ so sánh nhưng không đại diện mạng thật, nên cần cả hai. Khi trả lời CEO, đừng bảo vệ con số cũ; nói rõ trước đây đo gì, bỏ sót gì, từ nay đo thế nào. Sai lầm hay gặp ở cấp lead: coi đây là việc của team mobile, trong khi thiết kế API buộc client gọi tuần tự mới là nguyên nhân gốc.",
  },

  // ───────────── CLOUD ─────────────
  {
    id: "l-platform-choice",
    level: "lead",
    topic: "cloud",
    title: "Tự vận hành Kubernetes với team 6 người?",
    scenario:
      "Team 6 dev .NET, không có SRE riêng, sắp tách 12 service. Một thành viên muốn dựng AKS/EKS kèm Helm, service mesh, ArgoCD 'cho chuẩn'. Ngân sách hạ tầng tối đa 4.000 USD/tháng, cần go-live trong 3 tháng.",
    code: "",
    question:
      "Bạn chọn nền tảng chạy container thế nào? Trình bày tiêu chí ra quyết định, rủi ro của từng lựa chọn và cách tránh bị khóa chặt.",
    points: [
      { text: "So sánh các mức trừu tượng: App Service / Azure Container Apps / ECS Fargate so với AKS/EKS tự quản cluster", kw: ["container apps", "app service", "fargate", "kubernetes", "managed kubernetes"] },
      { text: "Chi phí vận hành thật của Kubernetes: nâng cấp cluster, bảo mật node, networking, on-call cho cả nền tảng", kw: ["chi phí vận hành", "operational overhead", "nâng cấp cluster", "platform team", "cognitive load"] },
      { text: "Quyết định dựa trên yêu cầu cụ thể: số service, nhu cầu scale theo event (KEDA), stateful, yêu cầu tuân thủ", kw: ["keda", "yêu cầu cụ thể", "stateful", "compliance", "tuân thủ"] },
      { text: "Giảm lock-in bằng container chuẩn OCI, cấu hình qua IaC (Terraform/Bicep), 12-factor; không trừu tượng hóa quá sớm", kw: ["lock-in", "terraform", "bicep", "12-factor", "infrastructure as code"] },
      { text: "Ghi lại quyết định bằng ADR kèm điều kiện xem xét lại", kw: ["architecture decision record", "điều kiện xem xét lại", "revisit", "quyết định kiến trúc"] },
    ],
    followUp:
      "Một năm sau, hệ thống có 40 service và Container Apps không hỗ trợ một tính năng mạng bạn cần. Bạn lập kế hoạch chuyển sang AKS thế nào mà không dừng phát triển tính năng?",
    lesson:
      "Câu hỏi đúng không phải 'Kubernetes có tốt không' mà là 'ai vận hành nó lúc 3 giờ sáng'. Kubernetes cho quyền kiểm soát lớn nhất nhưng kéo theo cả một sản phẩm phải chăm sóc: nâng cấp version, vá node, ingress, network policy, secret. Với team nhỏ không có SRE, nền tảng managed như Azure Container Apps hay ECS Fargate thường giao hàng nhanh hơn, đổi lại ít tùy biến và một phần lock-in. Giảm lock-in ở những chỗ rẻ: image chuẩn, cấu hình qua biến môi trường, hạ tầng bằng Terraform hay Bicep, để khi cần chuyển chủ yếu là thay lớp triển khai. Viết ADR ghi rõ điều kiện xem xét lại. Sai lầm hay gặp ở cấp lead: chọn công nghệ để làm đẹp CV, hoặc để một người nhiệt tình dựng cluster rồi trở thành điểm lỗi duy nhất khi người đó nghỉ phép.",
  },
  {
    id: "l-dc-exit",
    level: "lead",
    topic: "cloud",
    title: "Hợp đồng data center hết hạn sau 4 tháng",
    scenario:
      "Công ty có 30 VM Windows chạy IIS (.NET Framework và .NET 8), SQL Server 2016 (đã hết hỗ trợ từ 7/2026) dùng SQL Agent job, linked server và truy vấn cross-database. Hợp đồng thuê data center hết hạn sau 4 tháng, không gia hạn được. Ban giám đốc muốn 'lên cloud và hiện đại hóa luôn'.",
    code: "",
    question:
      "Bạn lập chiến lược di chuyển thế nào trong 4 tháng? Phần nào rehost, phần nào replatform, và rủi ro lớn nhất nằm ở đâu?",
    points: [
      { text: "Tách hai mục tiêu: rời data center đúng hạn trước, hiện đại hóa sau; phân loại từng workload theo các chiến lược 'R' (rehost, replatform, refactor, retire)", kw: ["rehost", "replatform", "lift-and-shift", "retire", "refactor"] },
      { text: "Đánh giá phụ thuộc và kích thước bằng công cụ (Azure Migrate / AWS Application Discovery Service), vẽ bản đồ kết nối giữa các hệ thống", kw: ["azure migrate", "discovery", "dependency mapping", "bản đồ phụ thuộc", "assessment"] },
      { text: "Database: SQL Agent, linked server, cross-database query hợp với SQL Managed Instance / RDS hoặc VM hơn là Azure SQL Database", kw: ["managed instance", "linked server", "sql agent", "cross-database", "amazon rds"] },
      { text: "Rủi ro độ trễ khi một nửa hệ thống còn ở on-prem: di chuyển theo nhóm phụ thuộc, kết nối hybrid (VPN/ExpressRoute/Direct Connect)", kw: ["độ trễ mạng", "latency", "expressroute", "direct connect", "move group"] },
      { text: "Kế hoạch cutover: diễn tập, sao chép dữ liệu liên tục, tiêu chí go/no-go và đường rollback", kw: ["cutover", "go/no-go", "rollback", "diễn tập", "replication"] },
    ],
    followUp:
      "Sau khi rehost, hóa đơn cloud cao gấp đôi chi phí data center cũ và CFO hỏi vì sao 'lên cloud lại đắt hơn'. Bạn trả lời và hành động thế nào?",
    lesson:
      "Khi có hạn chót cứng, rủi ro lớn nhất là gộp hai dự án khó thành một: vừa di chuyển vừa viết lại. Hãy tách mục tiêu: rời data center đúng hạn bằng rehost hoặc replatform tối thiểu, rồi hiện đại hóa khi đã có dữ liệu vận hành thật trên cloud. Mỗi workload cần quyết định riêng: bỏ, đổi nền tảng, hay giữ nguyên. SQL Server dùng SQL Agent và linked server thường hợp Managed Instance hoặc RDS hơn Azure SQL Database. Bẫy kỹ thuật lớn là độ trễ: hai hệ thống nói chuyện hàng nghìn lần mỗi request, nay một bên ở cloud một bên on-prem, sẽ chậm hẳn, nên phải di chuyển theo nhóm phụ thuộc. Sai lầm hay gặp ở cấp lead: hứa rằng rehost sẽ rẻ hơn, trong khi VM chạy 24/7 với cấu hình cũ thường đắt hơn; tiết kiệm chỉ đến sau right-sizing và hiện đại hóa.",
  },
  {
    id: "l-autoscale-db",
    level: "lead",
    topic: "cloud",
    title: "Autoscale lên 40 pod, hệ thống lại chết nhanh hơn",
    scenario:
      "Trong đợt khuyến mãi, HPA scale API .NET từ 8 lên 40 pod. Thay vì nhanh hơn, lỗi tăng vọt: SQL báo hết worker/session, log có 'Timeout expired... obtaining a connection from the pool'. Marketing đã lên lịch đợt sale lớn gấp ba trong 3 tuần nữa.",
    code: "",
    question:
      "Phân tích vì sao scale tầng ứng dụng làm tình hình tệ hơn. Bạn chuẩn bị gì cho đợt sale tới, xét cả kỹ thuật lẫn thỏa thuận với marketing?",
    points: [
      { text: "Tầng stateless scale được nhưng database là tài nguyên dùng chung: 40 pod × Max Pool Size (mặc định 100) vượt giới hạn kết nối/worker của DB", kw: ["max pool size", "connection pool", "giới hạn kết nối", "bottleneck", "nút thắt"] },
      { text: "Đặt trần autoscale và giới hạn đồng thời theo năng lực DB; capacity planning dựa trên load test", kw: ["maxreplicas", "capacity planning", "load test", "giới hạn đồng thời", "concurrency limit"] },
      { text: "Giảm tải DB: cache, read replica, chuyển ghi sang hàng đợi (queue-based load leveling), tối ưu query nặng", kw: ["load leveling", "read replica", "cache", "hàng đợi", "queue"] },
      { text: "Bảo vệ hệ thống khi quá tải: rate limiting, load shedding, phòng chờ ảo, degrade tính năng phụ", kw: ["load shedding", "rate limit", "waiting room", "phòng chờ", "graceful degradation"] },
      { text: "Thống nhất với marketing: dự báo traffic, chia đợt/khung giờ, thời gian chuẩn bị và game day", kw: ["dự báo", "forecast", "game day", "chia đợt", "traffic forecast"] },
    ],
    followUp:
      "Load test cho thấy DB chỉ chịu được 60% traffic dự kiến dù đã nâng tier cao nhất. Bạn chọn giữa tách đọc/ghi, sharding hay hạn chế người dùng vào — và trình bày với ban giám đốc ra sao?",
    lesson:
      "Autoscale chỉ có ích khi nút thắt nằm ở tầng được scale. Thêm pod cho API là thêm người xếp hàng trước cùng một cửa database: mỗi pod mang connection pool riêng, tổng kết nối và query đồng thời tăng tuyến tính, còn năng lực DB thì không. Kết quả là timeout, rồi retry làm tải tăng thêm. Nguyên lý: xác định tài nguyên dùng chung hữu hạn, đặt giới hạn đồng thời và trần scale theo nó thay vì để HPA scale theo CPU vô hạn. Sau đó giảm áp lực lên DB bằng cache, replica cho đọc, hàng đợi để san phẳng ghi. Khi nhu cầu vẫn vượt năng lực, từ chối có kiểm soát tốt hơn sập toàn bộ. Sai lầm hay gặp ở cấp lead: nhận chỉ tiêu traffic của marketing như mệnh lệnh mà không load test; cam kết đúng là con số đã đo được, kèm phương án giảm cấp khi vượt ngưỡng.",
  },

  // ───────────── SECURITY ─────────────
  {
    id: "l-ssrf-webhook",
    level: "lead",
    topic: "security",
    title: "Tính năng webhook làm lộ token managed identity",
    scenario:
      "Tính năng webhook cho khách tự cấu hình URL, HTTP method và header. Pentest báo cáo: đặt callback là GET tới 169.254.169.254 kèm header Metadata: true đã đọc được metadata của VM, và lấy được access token của managed identity đang có quyền ghi Storage. Đoạn kiểm tra hiện tại như sau.",
    code: `var uri = new Uri(dto.CallbackUrl);
if (uri.Host == "localhost" || uri.Host.StartsWith("10."))
    return BadRequest();
await _http.PostAsJsonAsync(uri, payload); // HttpClient mặc định`,
    question:
      "Vì sao kiểm tra này vô dụng? Bạn xử lý sự cố ngay và thiết kế lại tính năng gửi webhook ra ngoài thế nào cho an toàn ở tầng kiến trúc?",
    points: [
      { text: "SSRF: kiểm tra chuỗi host bị vượt qua bằng tên miền trỏ về IP nội bộ, IP dạng khác, redirect, DNS rebinding", kw: ["ssrf", "dns rebinding", "redirect", "ip nội bộ", "bypass"] },
      { text: "Kiểm tra trên IP đã phân giải tại thời điểm kết nối (ví dụ SocketsHttpHandler.ConnectCallback), chặn dải private/link-local, tắt AllowAutoRedirect", kw: ["connectcallback", "link-local", "allowautoredirect", "private range", "phân giải"] },
      { text: "Cô lập kiến trúc: worker gửi webhook riêng, không có identity, egress qua proxy/firewall chỉ cho ra internet", kw: ["egress", "cô lập", "proxy", "firewall", "network isolation"] },
      { text: "Giảm thiệt hại: least privilege cho managed identity; trên AWS bắt buộc IMDSv2 và hop limit", kw: ["least privilege", "quyền tối thiểu", "imdsv2", "hop limit", "managed identity"] },
      { text: "Xử lý sự cố: kiểm tra log truy cập Storage và token đã cấp, thu hẹp quyền, tìm các điểm khác nhận URL từ người dùng", kw: ["audit log", "log truy cập", "blast radius", "thu hẹp quyền", "điểm nhận url"] },
    ],
    followUp:
      "Khách hàng doanh nghiệp yêu cầu webhook gửi được vào máy chủ nằm trong mạng nội bộ của họ qua VPN. Bạn đáp ứng thế nào mà không mở lại lỗ hổng?",
    lesson:
      "SSRF nguy hiểm trên cloud vì máy chủ của bạn có quyền mà kẻ tấn công không có: metadata endpoint, mạng nội bộ, token của managed identity. Kiểm tra chuỗi host luôn thua: tên miền có thể trỏ về IP nội bộ, IP có nhiều cách viết, redirect đổi đích sau khi kiểm tra, và DNS có thể đổi kết quả sau lúc kiểm tra. Phòng thủ cần nhiều lớp: kiểm tra IP đã phân giải ngay lúc kết nối, tắt tự động redirect, và quan trọng hơn là cô lập mạng, đặt việc gửi webhook vào worker không có identity, egress chỉ ra internet. Lớp cuối là giảm thiệt hại: identity chỉ có quyền tối thiểu, trên AWS bật IMDSv2. Sai lầm hay gặp ở cấp lead: vá đúng dòng code pentest chỉ ra, trong khi cùng mẫu lỗi còn ở import ảnh từ URL, xem trước link hay tích hợp đối tác.",
  },
  {
    id: "l-pii-encryption",
    level: "lead",
    topic: "security",
    title: "DBA đọc được số CCCD của 2 triệu khách",
    scenario:
      "Chuẩn bị đánh giá tuân thủ Luật Bảo vệ dữ liệu cá nhân (91/2025/QH15), auditor chỉ ra: số CCCD, số tài khoản ngân hàng lưu dạng plaintext trong SQL Server; DBA, dev có quyền đọc production và bản backup được copy về môi trường test. Đội đã bật TDE và cho rằng 'đã mã hóa rồi'.",
    code: "",
    question:
      "Vì sao TDE chưa đủ? Bạn chọn phương án bảo vệ dữ liệu nhạy cảm nào, đánh đổi gì về tính năng tìm kiếm và vận hành, và triển khai trên hệ thống đang chạy ra sao?",
    points: [
      { text: "TDE chỉ bảo vệ file dữ liệu/backup khi bị lấy cắp, không ngăn người có quyền query đọc plaintext", kw: ["transparent data encryption", "at rest", "người có quyền", "plaintext", "file backup"] },
      { text: "Mã hóa cấp cột: Always Encrypted (khóa nằm phía client, DBA không đọc được) hoặc mã hóa ở tầng ứng dụng", kw: ["always encrypted", "column encryption", "mã hóa cột", "application-level", "client-side encryption"] },
      { text: "Trade-off tìm kiếm: deterministic cho so sánh bằng nhưng lộ tần suất; randomized an toàn hơn nhưng không tìm được; blind index (HMAC)", kw: ["deterministic", "randomized", "blind index", "hmac", "searchable"] },
      { text: "Quản lý khóa: Key Vault/KMS, envelope encryption, kế hoạch xoay vòng khóa, tách quyền giữ khóa và quyền đọc dữ liệu", kw: ["key vault", "envelope encryption", "xoay vòng khóa", "key rotation", "tách quyền"] },
      { text: "Giảm phạm vi: data minimization, masking/ẩn danh dữ liệu khi đưa xuống test, truy cập production theo JIT và có audit", kw: ["data minimization", "masking", "ẩn danh", "just-in-time", "audit"] },
    ],
    followUp:
      "Sau khi mã hóa cột CCCD, đội chăm sóc khách hàng không còn tìm khách theo 4 số cuối CCCD được nữa. Bạn giải quyết nhu cầu này thế nào?",
    lesson:
      "Mã hóa chỉ có nghĩa khi trả lời được: nó chống lại ai. TDE chống người lấy cắp file dữ liệu hay backup, nhưng với ai có quyền query thì dữ liệu vẫn là plaintext. Muốn DBA và dev không đọc được, khóa phải nằm ngoài database, do ứng dụng nắm giữ, như Always Encrypted hoặc mã hóa tầng ứng dụng với khóa trong Key Vault. Cái giá là tính năng: mất LIKE, sort, index thông thường (trừ khi dùng Always Encrypted với secure enclaves, đổi lại phải có hạ tầng hỗ trợ enclave); deterministic cho so sánh bằng nhưng lộ tần suất giá trị, nên chỉ dùng khi thật cần, hoặc dùng blind index bằng HMAC. Kỹ thuật chỉ là một nửa; nửa còn lại là giảm phạm vi: không thu thập thứ không cần, không đưa dữ liệu thật xuống test, cấp quyền production just-in-time và có audit. Sai lầm hay gặp ở cấp lead: mã hóa xong nhưng khóa và quyền đọc dữ liệu vẫn nằm trong tay cùng một nhóm người.",
  },
  {
    id: "l-sast-flood",
    level: "lead",
    topic: "security",
    title: "Công cụ quét bảo mật báo 1.200 lỗi, team đòi tắt",
    scenario:
      "Ban bảo mật bắt buộc bật SAST (CodeQL/SonarQube) chặn merge với mọi lỗi mức High. Lần quét đầu tiên trên monolith .NET báo 1.200 finding, nhiều cái là false positive. Pipeline đỏ suốt 3 ngày, PO than chậm release, dev bắt đầu đề xuất tắt quality gate.",
    code: "",
    question:
      "Bạn dung hòa yêu cầu bảo mật và tốc độ giao hàng thế nào? Thiết kế quy trình để công cụ này giảm rủi ro thật chứ không chỉ tạo nhiễu.",
    points: [
      { text: "Baseline nợ hiện có, quality gate chỉ chặn finding mới trên code thay đổi (new code)", kw: ["baseline", "new code", "code mới", "quality gate", "chỉ chặn lỗi mới"] },
      { text: "Phân loại nợ cũ theo khả năng khai thác thật (input từ người dùng, endpoint public) thay vì chỉ theo mức độ công cụ gán", kw: ["triage", "khả năng khai thác", "exploitability", "phân loại", "ưu tiên rủi ro"] },
      { text: "False positive: suppress có lý do, được review; tinh chỉnh rule thay vì để dev bỏ qua hàng loạt", kw: ["false positive", "suppress", "tinh chỉnh rule", "suppression", "justification"] },
      { text: "Owner và SLA xử lý theo mức độ, đo xu hướng (số finding mới, thời gian sửa)", kw: ["owner", "time to remediate", "theo dõi xu hướng", "mức độ nghiêm trọng", "service level agreement"] },
      { text: "Dịch chuyển trái: chạy analyzer trong IDE/PR, security champion trong team, cùng ban bảo mật thống nhất chính sách", kw: ["shift left", "security champion", "roslyn analyzer", "chính sách", "devsecops"] },
    ],
    followUp:
      "Trong 1.200 finding có một lỗi SQL injection thật ở endpoint public đã tồn tại 2 năm. Bạn xử lý thế nào về kỹ thuật, về thông báo, và có cần điều tra xem đã bị khai thác chưa?",
    lesson:
      "Công cụ bảo mật chỉ giảm rủi ro khi người dùng còn tin kết quả. Bật gate chặn toàn bộ nợ cũ ngay ngày đầu buộc team chọn giữa ngừng giao hàng và lách công cụ, và họ gần như luôn lách. Nguyên lý: chặn cứng cái mới, xử lý nợ cũ theo kế hoạch. Baseline hiện trạng, gate chỉ áp lên code mới; nợ cũ phân loại theo khả năng khai thác thật, ví dụ lỗi ở endpoint public nhận input người dùng đứng trước lỗi trong tool nội bộ. False positive được suppress có lý do và có người review, vì suppress không kiểm soát chính là tắt công cụ một cách lặng lẽ. Sai lầm hay gặp ở cấp lead: đứng hẳn về một phía, ép gate cứng hoặc thương lượng tắt gate, thay vì đưa ra chính sách theo rủi ro mà cả hai bên cùng ký.",
  },
];

export const LESSONS = {
  "l-microservices":
    "Microservices là lời giải cho bài toán tổ chức trước khi là bài toán kỹ thuật: nhiều team cần deploy độc lập mà không giẫm chân nhau. Với team 8 người, bạn có thể đổi một monolith khó sửa lấy một hệ phân tán khó sửa hơn. Câu đầu tiên phải là: nỗi đau cụ thể là gì, đo bằng số nào. Deploy chậm thường do test thiếu và pipeline yếu, không phải do kiến trúc. Lộ trình an toàn: modular monolith với ranh giới theo bounded context, ép ranh giới bằng kiểm tra phụ thuộc, rồi chỉ tách những module có lý do riêng như nhu cầu scale hay nhịp thay đổi khác. Đo DORA trước và sau. Sai lầm hay gặp ở cấp lead: phản đối CTO bằng quan điểm thay vì số liệu và phương án thay thế, hoặc gật đầu với deadline rồi tạo ra distributed monolith.",
  "l-incident":
    "Trong 60 phút đầu, mục tiêu là giảm thiệt hại, không phải tìm nguyên nhân. Sự cố trùng với release thì rollback hoặc tắt feature flag trước, kể cả khi chưa chắc thủ phạm, vì thử rẻ hơn chờ. Lead không nên vừa gõ lệnh vừa điều phối: chỉ định incident commander, một người lo liên lạc stakeholder theo nhịp cố định, những người còn lại điều tra. Postmortem blameless tập trung vào vì sao hệ thống cho lỗi lọt qua; mỗi action item có owner và hạn chót. Cấm release thứ Sáu chỉ là băng dán; canary, feature flag và migration tương thích ngược mới là thuốc chữa. Với database, áp dụng expand-contract để mọi phiên bản code chạy được với schema hiện tại, nhờ đó rollback code luôn an toàn. Sai lầm hay gặp ở cấp lead: tự lao vào debug, để cả team lẫn khách hàng không ai nắm tình hình.",
  "l-notification":
    "Hệ thống thông báo hỏng ở những chỗ ngoài tầm kiểm soát: provider SMS, APNs/FCM, email đều có rate limit, độ trễ và lỗi riêng. Nguyên lý là tách tiếp nhận khỏi gửi bằng hàng đợi bền, để cao điểm gấp 20 lần chỉ làm hàng đợi dài ra chứ không làm sập API. Tách hàng đợi theo kênh và mức ưu tiên, để OTP không xếp sau chiến dịch marketing 2 triệu email. Mỗi lần gửi phải idempotent theo message id, vì retry và at-least-once chắc chắn xảy ra, và gửi trùng gây hại thật. Tôn trọng preference và giờ im lặng là yêu cầu kinh doanh lẫn pháp lý. Trade-off chính: gửi nhanh hay gửi đúng; cần quy định thông báo nào được trễ, thông báo nào bỏ khi quá hạn. Sai lầm hay gặp ở cấp lead: chỉ đo 'đã gửi cho provider' mà không đo tỷ lệ tới tay người dùng theo từng kênh.",
  "l-ai-quality":
    "AI làm rẻ việc viết code nhưng không làm rẻ việc hiểu code, và chi phí đó dồn sang reviewer. PR tăng 40% trong khi năng lực review không đổi nghĩa là review nông hơn; bug tăng gần như tất yếu. Nguyên lý: trách nhiệm không chuyển cho công cụ, người mở PR phải giải thích được từng thay đổi như tự viết. Dựng hàng rào tự động cho phần máy làm tốt: test bắt buộc cho phần thay đổi, analyzer, quét dependency và secret; dành con người cho thiết kế và ngữ cảnh nghiệp vụ. Đo bằng change failure rate và thời gian khôi phục, không bằng số PR hay số dòng code. Trade-off: thêm gate làm chậm ngắn hạn, nên áp chặt nhất cho module rủi ro cao. Sai lầm hay gặp ở cấp lead: cấm hoặc thả nổi AI, thay vì thay đổi định nghĩa 'xong việc' của team.",
  "l-observability":
    "Observability không phải mua một công cụ mà là thống nhất ngôn ngữ chung giữa 15 service. Điều kiện tiên quyết là trace context lan truyền xuyên suốt, qua HTTP lẫn message broker, theo chuẩn W3C traceparent; thiếu một mắt xích là đứt trace. OpenTelemetry tránh khóa chặt vendor: instrument một lần, đổi backend sau. Trong .NET, ASP.NET Core và HttpClient đã phát Activity sẵn, nên phần lớn việc là cấu hình và chuẩn hóa tên, thuộc tính. Log có cấu trúc gắn trace id để nhảy từ trace sang log. Cảnh báo neo vào SLO của hành trình người dùng, không vào từng service. Trade-off lớn nhất là chi phí: lưu 100% trace rất đắt, nên dùng sampling, ưu tiên giữ trace lỗi và trace chậm. Sai lầm hay gặp ở cấp lead: để mỗi team tự chọn công cụ và cách đặt tên, đến lúc sự cố mới thấy dữ liệu không ghép được.",
  "l-tech-debt":
    "PO không từ chối nợ kỹ thuật; họ từ chối yêu cầu không có giá trị đo được. 'Code xấu' không thuyết phục ai, nhưng 'mỗi thay đổi ở module thanh toán mất 5 ngày thay vì 1 và gây 4 incident trong quý' thì có. Hãy nói bằng lead time, tỷ lệ lỗi, rủi ro doanh thu. Ưu tiên hotspot, nơi code vừa phức tạp vừa thay đổi thường xuyên; trả nợ ở module không ai động tới gần như vô ích. Kết hợp capacity cố định mỗi sprint với trả dần cùng feature đi qua vùng đó. Trước khi refactor code thiếu test, viết characterization test để khóa hành vi hiện tại. Trade-off: rewrite lớn hấp dẫn nhưng rủi ro cao; cải tiến nhỏ liên tục chứng minh giá trị sớm. Sai lầm hay gặp ở cấp lead: xin một sprint dọn dẹp mà không cam kết chỉ số nào sẽ cải thiện.",
  "l-hiring":
    "Bài test làm ở nhà đo khả năng tạo ra lời giải, và năng lực đó giờ đã rẻ. Thứ cần đo là khả năng hiểu, thẩm định và sửa: đọc code lạ, tìm nguyên nhân bug, giải thích vì sao chọn cách này thay vì cách kia. Vì vậy vòng phỏng vấn nên xoay quanh làm việc trực tiếp trên một codebase thu nhỏ có lỗi cài sẵn, kèm câu hỏi đào sâu về trải nghiệm thật. Cho phép dùng AI lại là tín hiệu tốt: xem ứng viên kiểm chứng kết quả hay chấp nhận mù quáng. Rubric chung giữa interviewer là điều kiện để so sánh công bằng và giảm thiên kiến. Trade-off: vòng trực tiếp tốn thời gian của senior, nên đặt một vòng sàng lọc ngắn phía trước. Sai lầm hay gặp ở cấp lead: đổi quy trình mà không đo lại kết quả, ví dụ hiệu suất sau 6 tháng.",
  "l-upgrade":
    "Nâng cấp 600 nghìn dòng code đang chạy kinh doanh là bài toán quản trị rủi ro, không phải chuyển đổi cú pháp. Bước đầu là kiểm kê thư viện, API không còn và phần phụ thuộc Windows. Thư viện nghiệp vụ có thể multi-target hoặc chuyển sang .NET Standard 2.0 để dùng chung trong giai đoạn chuyển tiếp. Khó nhất là Web Forms vì không có đường chuyển, buộc viết lại UI; WCF phía server có CoreWCF nhưng thường là dịp chuyển sang gRPC hoặc REST. Chiến lược an toàn là strangler fig: đặt YARP phía trước, chuyển từng route sang app mới, app cũ chạy song song, mỗi bước có test hồi quy bảo vệ. Cái giá là chi phí chạy song song và rắc rối chia sẻ session. Sai lầm hay gặp ở cấp lead: chọn big-bang rewrite với lời hứa 'xong trong một năm' khi nghiệp vụ cũ vẫn thay đổi hằng tuần.",
  "l-dr":
    "RTO và RPO là con số kinh doanh, và mỗi lần giảm thêm một bậc thì chi phí tăng mạnh. RPO 1 phút đòi hỏi replication liên tục sang region khác; replication đồng bộ cho RPO gần 0 nhưng cộng độ trễ liên region vào mỗi lần ghi, nên hệ thống thanh toán thường chọn bất đồng bộ và chấp nhận một khoảng mất nhỏ có thể đối soát. RTO 15 phút cần warm standby, IaC và cơ chế chuyển traffic đã kiểm chứng. Trình bày với lãnh đạo vài phương án kèm chi phí hằng tháng và rủi ro còn lại để họ chọn. DR chưa diễn tập chỉ là giả thuyết; diễn tập định kỳ theo runbook và đo thời gian thật. Sai lầm hay gặp ở cấp lead: chỉ tính database mà quên secret, DNS, dịch vụ bên thứ ba và quyền truy cập ở region dự phòng.",
  "l-supply-chain":
    "Khi một package bị nhiễm, câu hỏi đầu tiên không phải 'gỡ chưa' mà là 'nó đã chạy ở đâu, với quyền gì'. Mã độc chạy lúc build hay runtime đều đọc được biến môi trường trên máy đó, nên phạm vi gồm cả build agent. Xác định build và deploy đã dùng bản nhiễm, rồi rotate mọi secret chúng chạm tới, kể cả token deploy. Phòng ngừa: lock file giúp build tái lập, không tự kéo phiên bản mới; Package Source Mapping chặn package nội bộ bị thay bằng package cùng tên trên nuget.org;  SBOM giúp lần sau trả lời trong vài phút thay vì vài ngày. Trade-off: kiểm soát chặt làm chậm cập nhật, mà cập nhật chậm lại để lỗ hổng đã biết tồn tại lâu hơn. Sai lầm hay gặp ở cấp lead: nâng phiên bản rồi coi như xong, không rotate secret và không tách quyền giữa build và deploy.",
};
