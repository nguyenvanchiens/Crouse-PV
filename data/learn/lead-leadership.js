// Dẫn dắt, chặng Lead. Số đo, nhật ký và lời thoại trong các bài tập là dữ liệu dựng.
import { needSections, needNumbers, needItems, needDates, atMostWords } from "../writing.js";
const cs = String.raw;
const sql = String.raw;
const raw = String.raw;

export default {
  level: "lead",
  topic: "leadership",
  goal: "Điều hành một sự cố từ phút đầu tới bài học cuối, xin được thời gian trả nợ kỹ thuật bằng phép tính, giữ chất lượng khi team dùng AI, và tuyển đúng người bằng bằng chứng.",
  before: [
    "Đọc được log, trace và số đo để tìm nguyên nhân, và biết error budget là gì (module Lead Observability).",
    "Đổi schema theo expand-contract, triển khai canary và quay lui được (module Middle DevOps).",
    "Viết được `GROUP BY`, `LEFT JOIN` và tránh nhân dòng khi join (module Fresher SQL).",
  ],
  primer: {
    title: "Nền cần có: lead làm việc qua người khác",
    sections: [
      {
        h: "Kết quả của bạn là kết quả của team",
        p: [
          "Senior giải quyết vấn đề khó. Lead làm cho **vấn đề được giải quyết**, thường không phải do mình. Khi bạn tự lao vào sửa, bạn thêm được một đôi tay và mất đi người duy nhất đang nhìn toàn cảnh.",
          "Bạn vẫn phải đủ sâu để biết khi nào một ước lượng vô lý, một PR nguy hiểm, một câu trả lời né tránh. Đó là lý do module này đứng sau các module kỹ thuật.",
        ],
      },
      {
        h: "Số đo là ngôn ngữ chung",
        p: [
          "“Code khó bảo trì” là cảm giác của kỹ sư. “Mỗi thay đổi ở đây mất 5 ngày thay vì 1,5” là điều ai cũng hiểu. DORA dùng năm chỉ số: change lead time, deployment frequency, failed deployment recovery time, change fail rate, deployment rework rate.",
          "Dùng chúng để nhìn **hệ thống làm việc**, không để xếp hạng người. Đo số PR của từng người thì bạn sẽ có rất nhiều PR.",
        ],
      },
      {
        h: "Tỷ lệ và số lượng",
        p: [
          "Lỗi tăng gấp đôi nghe đáng sợ. Nếu số thay đổi cũng tăng gấp đôi thì tỷ lệ lỗi không đổi. Trước khi kết luận, luôn hỏi: chia cho cái gì? Và mẫu có đủ lớn không: 1 trên 4 người mới nghỉ việc chưa phải là 25%.",
        ],
      },
      {
        h: "Không đổ lỗi, nhưng có trách nhiệm",
        p: [
          "Postmortem **blameless** giả định mọi người đã làm điều hợp lý với thông tin họ có lúc đó. Vì vậy câu hỏi là: hệ thống nào khiến việc sai trở nên dễ? Không đổ lỗi không có nghĩa là không ai làm gì. Mỗi hành động sau đó có tên người và ngày.",
        ],
      },
    ],
    more: { t: "Google SRE Book: Postmortem Culture", u: "https://sre.google/sre-book/postmortem-culture/" },
  },

  lessons: {
    "l-incident": {
      can: "Điều hành được 60 phút đầu của một sự cố: cầm máu trước, chia vai, báo tin đều đặn, chọn đường lui khi rollback có bẫy, rồi rút ra hành động chặn được lần sau.",
      master: ["M1", "M5"],
      minutes: 60,
      sections: [
        {
          h: "Cầm máu trước, tìm nguyên nhân sau",
          p: [
            "Lỗi bắt đầu ngay sau khi phát hành thì quay lui, kể cả khi chưa chắc bản phát hành có tội. Quay lui sai mất năm phút. Ngồi tìm nguyên nhân trong lúc 20% khách không trả được tiền thì mất năm phút **mỗi năm phút**.",
            "Thứ tự ưu tiên khi chọn cách cầm máu: tắt feature flag (vài giây), quay lui bản triển khai (vài phút), sửa tiến (chỉ khi không quay lui được).",
          ],
        },
        {
          h: "Ba vai, không ai kiêm hai",
          table: {
            head: ["Vai", "Làm gì", "Không làm gì"],
            rows: [
              ["Chỉ huy sự cố", "Giữ toàn cảnh, quyết định, giao việc có thời hạn", "Không gõ lệnh, không đọc log"],
              ["Xử lý kỹ thuật", "Điều tra, thực hiện, báo lại điều thấy được", "Không tự ý thay đổi khi chưa nói ra"],
              ["Liên lạc", "Báo khách, hỗ trợ, quản lý theo nhịp cố định", "Không hứa thay cho kỹ thuật"],
            ],
          },
          p: ["Team nhỏ thì chỉ huy kiêm liên lạc được. Chỉ huy kiêm xử lý thì không."],
          after: ["Báo tin mỗi 15 phút **kể cả khi chưa có gì mới**. Im lặng làm mọi người gọi điện hỏi, và người bị hỏi là người đang sửa."],
        },
        {
          h: "Khi quay lui có bẫy",
          p: [
            "Bản mới đã chạy migration đổi tên cột thì bản cũ không chạy được với schema mới. Quay lui lúc đó làm hỏng 100% thay vì 20%. Trước khi bấm, hỏi một câu: **bản cũ có chạy được với database hiện tại không?**",
            "Không thì chọn: tắt tính năng bằng flag, thêm lại cột cũ dưới dạng tương thích, hoặc sửa tiến. Lần sau dùng expand-contract: bản nào cũng chạy được với schema của bản liền trước và liền sau.",
          ],
        },
        {
          h: "Postmortem có ích",
          p: [
            "Hỏi ba câu: vì sao lỗi xảy ra, vì sao **không bị chặn** trước khi tới khách, và vì sao mất chừng đó thời gian để hết. Hai câu sau thường cho hành động tốt hơn câu đầu.",
            "Hành động “cẩn thận hơn” không có tác dụng. Hành động tốt làm cho lỗi loại đó **khó xảy ra** hoặc **tự lộ ra**, có người phụ trách và ngày xong. Ba việc làm thật hơn mười lăm việc nằm trong tài liệu.",
          ],
        },
      ],
      fix: {
        title: "Mẫu tin báo trong sự cố",
        lang: "text",
        code: raw`[17:20] Sự cố thanh toán, mức 1. Chỉ huy: Hạnh.
Ảnh hưởng: khoảng 20% lượt thanh toán bằng thẻ lỗi từ 17:02. Ví và chuyển khoản bình thường.
Đang làm: tắt tính năng trả góp, dự kiến có kết quả lúc 17:25.
Khách nên: chọn ví hoặc chuyển khoản. Tiền chưa bị trừ ở các lượt lỗi (đã kiểm 50 lượt).
Tin tiếp theo: 17:35, kể cả khi chưa có gì mới.`,
        why: [
          "Người đọc cần: ai bị, bị thế nào, phải làm gì, bao giờ có tin. Không cần tên exception.",
          "Ghi rõ điều đã kiểm và kiểm bao nhiêu. “Tiền chưa bị trừ” mà chưa kiểm thì sẽ phải đính chính.",
        ],
      },
      mistakes: [
        { wrong: "Lead tự mở máy tìm bug vì mình rành module đó nhất.", right: "Giao cho người khác và giữ vai chỉ huy. Không ai khác nhìn được toàn cảnh thay bạn." },
        { wrong: "Đợi tìm ra nguyên nhân rồi mới quay lui.", right: "Quay lui trước. Log và số đo vẫn còn đó để tìm nguyên nhân sau." },
        { wrong: "Kết luận: cấm phát hành chiều thứ Sáu.", right: "Lỗi sẽ xảy ra vào thứ Ba. Cần canary, flag và cảnh báo để lỗi chạm ít người và lộ ra trong vài phút." },
      ],
      followUp: "Trước hết xác định bản cũ hỏng ở đâu với schema mới. Nếu migration chỉ thêm cột hoặc bảng thì bản cũ thường vẫn chạy, cứ quay lui code và để nguyên schema. Nếu đã đổi tên hoặc xóa cột thì có ba đường. Nhanh nhất là tắt tính năng bằng flag nếu có. Thứ hai là một migration tiến: thêm lại cột cũ, chép dữ liệu từ cột mới sang, và đồng bộ hai chiều bằng trigger trong lúc chuyển, rồi mới quay lui code. Thứ ba là sửa tiến với một thay đổi nhỏ nhất có thể, qua canary. Khôi phục từ backup là lựa chọn cuối cùng, vì mất mọi giao dịch từ lúc phát hành. Lần sau tách thành ba lần phát hành: thêm cột mới và ghi cả hai, chuyển sang đọc cột mới, xóa cột cũ sau ít nhất một chu kỳ phát hành. Migration chạy tách khỏi code, và pipeline có bước chạy test của bản cũ trên schema mới.",
      practice: [
        {
          type: "steps",
          title: "17:14 thứ Sáu",
          minutes: 40,
          brief: [
            "Bạn là lead trực. 17:14, tổng đài báo khách không thanh toán được. Có bốn người online: Khoa (backend, viết phần vừa phát hành), Linh (backend), Tú (hạ tầng), Mai (hỗ trợ khách hàng).",
            "Bạn được mở tối đa **5** trong 9 bằng chứng. Mỗi lần mở là vài phút của sự cố.",
          ],
          budget: 5,
          evidence: [
            { id: "metric", title: "Bảng theo dõi thanh toán", key: true, body: "16:55  lỗi 0,3%\n17:02  lỗi 20%, đứng yên từ đó\nLỗi chỉ ở thẻ tín dụng. Ví và chuyển khoản: 0,2%\nThẻ chiếm 20% số lượt thanh toán, tức gần như mọi lượt thẻ đều lỗi\nLưu lượng: 90 lượt mỗi phút, trung bình 350.000 đồng mỗi lượt" },
            { id: "deploy", title: "Nhật ký phát hành", key: true, body: "17:00  Phát hành bản 5.12, thay toàn bộ pod trong 90 giây\n       Gồm: trả góp qua thẻ (Khoa), đổi thư viện log (Linh)\n16:58  Chạy migration 0142" },
            { id: "migration", title: "Migration 0142", key: true, body: "ALTER TABLE Payments: đổi tên cột CardToken thành PaymentToken\nThêm cột InstallmentMonths, cho phép NULL\n\nBản 5.11 còn đọc và ghi cột CardToken ở MỌI hình thức thanh toán" },
            { id: "flag", title: "Danh sách feature flag", key: true, body: "installments: bật 100% từ 17:00. Tắt thì đường thanh toán thẻ đi theo code cũ, dùng cột PaymentToken\nLần cuối thử tắt flag này: hôm qua, trên staging, thanh toán thẻ chạy bình thường" },
            { id: "log", title: "Log lỗi", body: "InstallmentCalculator: DivideByZeroException\nXảy ra khi khách không chọn trả góp (số tháng = 0)" },
            { id: "db", title: "Database", body: "CPU 31%, không có khóa bất thường" },
            { id: "gateway", title: "Trang trạng thái cổng thanh toán", body: "Mọi dịch vụ hoạt động bình thường" },
            { id: "charge", title: "Kiểm 40 lượt thẻ lỗi", key: true, body: "Lỗi xảy ra trước khi gọi cổng thanh toán\n0 trên 40 lượt bị trừ tiền" },
            { id: "test", title: "Kết quả test của bản 5.12", body: "312 test xanh\nTest mới cho trả góp: 3, 6, 12 tháng. Không có trường hợp 0 tháng" },
          ],
          steps: [
            {
              kind: "one",
              q: "Phút đầu tiên, bạn làm gì?",
              options: [
                { t: "Nhận vai chỉ huy, giao Khoa điều tra, Tú chuẩn bị đường lui, Mai báo khách", ok: true, why: "Mỗi người một việc, không ai làm trùng. Bạn rảnh để quyết định." },
                { t: "Mở log và tìm lỗi cùng Khoa, vì hai người tìm sẽ nhanh hơn một người", why: "Không ai điều phối. Mai không biết nói gì với khách, Tú không biết phải làm gì." },
                { t: "Yêu cầu cả bốn người cùng vào một cuộc gọi và cùng nhau tìm nguyên nhân", why: "Bốn người cùng làm một việc, và không ai chuẩn bị đường lui." },
                { t: "Báo cáo giám đốc và chờ ý kiến trước khi thay đổi gì trên production", why: "Báo thì cần, chờ thì không. Người trực phải được quyền cầm máu." },
              ],
            },
            {
              kind: "one",
              q: "Tú đã sẵn sàng quay lui về bản 5.11. Bạn trả lời sao?",
              options: [
                { t: "Dừng: bản 5.11 cần cột CardToken đã bị đổi tên, quay lui là hỏng mọi hình thức", ok: true, why: "Từ 20% lỗi thành 100%. Câu hỏi phải có trước mọi lần quay lui: bản cũ có chạy được với schema hiện tại không." },
                { t: "Làm ngay, vì quay lui luôn là cách cầm máu an toàn nhất khi mới phát hành", why: "Thường đúng, nhưng không đúng khi migration đã phá tương thích ngược." },
                { t: "Làm, nhưng đổi lại tên cột trong database trước khi thay pod", why: "Giữa hai bước, bản 5.12 đang chạy sẽ hỏng cả ví lẫn chuyển khoản. Có cách ít rủi ro hơn nhiều." },
                { t: "Khôi phục database từ backup lúc 16:55 rồi mới quay lui", why: "Mất mọi giao dịch từ 16:55 của 80% khách đang thanh toán tốt." },
              ],
            },
            {
              kind: "one",
              q: "Cách cầm máu tốt nhất lúc này?",
              options: [
                { t: "Tắt flag installments, xem tỷ lệ lỗi thẻ trong 2 phút", ok: true, why: "Vài giây, đảo lại được, đã thử hôm qua trên staging, và không đụng tới schema." },
                { t: "Khoa sửa lỗi chia cho 0 rồi phát hành bản 5.12.1", why: "Sửa một dòng nhưng vẫn phải build, test, phát hành: 15 tới 20 phút lỗi nữa. Làm việc này sau." },
                { t: "Tắt hẳn thanh toán thẻ và hướng khách sang ví", why: "Được nếu không còn cách nào. Nhưng có một công tắc giữ được cả thẻ." },
                { t: "Tăng số pod để giảm tỷ lệ lỗi trong lúc chờ sửa", why: "Lỗi do logic, pod nào cũng lỗi như nhau." },
              ],
            },
            {
              kind: "number",
              q: "Flag tắt lúc 17:24 và lỗi hết ngay. Doanh thu bị chặn từ 17:02 là khoảng bao nhiêu triệu đồng? (90 lượt mỗi phút, 20% lỗi, 350.000 đồng mỗi lượt)",
              unit: "triệu đồng", answer: 138.6, tolerance: 1.5,
              why: "22 phút × 90 × 20% = 396 lượt. 396 × 350.000 = 138,6 triệu đồng. Một phần khách sẽ mua lại, nên đây là mức tối đa. Mỗi phút chậm là 6,3 triệu.",
              traps: [
                { value: 693, tolerance: 3, why: "Đó là toàn bộ doanh thu trong 22 phút. Chỉ 20% bị chặn." },
                { value: 63, tolerance: 1, why: "Bạn tính từ 17:14, lúc tổng đài báo. Khách bị từ 17:02." },
              ],
            },
            {
              kind: "one",
              q: "17:26, Mai hỏi nên nhắn khách và đội kinh doanh thế nào.",
              options: [
                { t: "Thanh toán thẻ đã chạy lại từ 17:24. Các lượt lỗi đã kiểm 40, không lượt nào bị trừ tiền. Tin tiếp lúc 18:00", ok: true, why: "Có điều khách cần: dùng được chưa, có mất tiền không, và dựa trên bằng chứng nào." },
                { t: "Sự cố do lỗi chia cho 0 trong phần trả góp của bản 5.12, đội kỹ thuật đã khắc phục xong", why: "Người ngoài không cần biết dòng code nào. Họ cần biết tiền của họ ra sao." },
                { t: "Chưa nói gì cho tới khi có báo cáo nguyên nhân đầy đủ vào thứ Hai tuần sau", why: "Cả cuối tuần khách và đội kinh doanh tự đoán, và tổng đài phải trả lời." },
                { t: "Mọi thứ đã an toàn tuyệt đối và sự cố này sẽ không bao giờ lặp lại", why: "Bạn không chứng minh được câu này. Lần sau có sự cố, không ai tin nữa." },
              ],
            },
            {
              kind: "many",
              q: "Chọn các hành động đáng đưa vào postmortem.",
              options: [
                { t: "Pipeline chạy test của bản đang chạy trên schema sau migration, hỏng thì chặn", ok: true, why: "Bắt đúng cái bẫy suýt làm hỏng 100%. Máy kiểm, không dựa vào trí nhớ." },
                { t: "Phát hành canary 5% trong 10 phút, tự quay lui khi tỷ lệ lỗi thẻ tăng", ok: true, why: "Lỗi này sẽ chạm 5% số khách trong vài phút thay vì mọi khách trả thẻ trong 22 phút." },
                { t: "Cảnh báo tỷ lệ lỗi theo từng hình thức thanh toán, báo trong 3 phút", ok: true, why: "Lần này khách báo trước, sau 12 phút. Hệ thống phải biết trước khách." },
                { t: "Nhắc Khoa kiểm tra kỹ hơn các trường hợp biên khi viết test", why: "Không đổi gì trong hệ thống. Người tiếp theo sẽ quên một trường hợp khác." },
                { t: "Cấm phát hành sau 15:00 thứ Sáu", why: "Giảm được số người bị phá cuối tuần, không giảm được số lỗi. Lỗi này xảy ra giờ nào cũng vậy." },
              ],
            },
          ],
          debrief: "Quay lui theo phản xạ ở đây sẽ làm sự cố nặng gấp năm. Điều cứu buổi chiều là một cái flag, đã được thử hôm trước. Trong ba hành động rút ra, không cái nào nói về dòng code chia cho 0: lỗi đó đã sửa xong, còn ba khe hở thì sẽ đón lỗi tiếp theo.",
        },
      ],
      recall: [
        {
          q: "Sự cố đang diễn ra, người viết code nói “cho em 5 phút nữa là tìm ra”. Có sẵn đường lui an toàn. Bạn chọn gì?",
          options: [
            { t: "Dùng đường lui ngay, tìm nguyên nhân sau", ok: true, why: "“5 phút nữa” gần như luôn dài hơn, và khách vẫn đang bị ảnh hưởng. Bằng chứng còn nguyên trong log." },
            { t: "Chờ 5 phút, vì biết nguyên nhân thì sửa mới triệt để", why: "Triệt để là việc của ngày mai. Bây giờ là dừng thiệt hại." },
            { t: "Vào cùng tìm để rút ngắn còn 2 phút", why: "Bạn bỏ vai chỉ huy để đổi lấy một phỏng đoán." },
          ],
        },
        {
          q: "Postmortem kết luận: “Nguyên nhân: kỹ sư chạy nhầm script trên production”. Câu hỏi tiếp theo nên là gì?",
          options: [
            { t: "Vì sao chạy nhầm được: ai có quyền, có gì phân biệt hai môi trường?", ok: true, why: "Câu này dẫn tới thay đổi trong hệ thống: quyền tạm thời, xác nhận hai bước, màu nền khác nhau." },
            { t: "Kỹ sư đó đã được đào tạo đủ về quy trình chưa?", why: "Người được đào tạo kỹ nhất cũng gõ nhầm lúc 2 giờ sáng." },
            { t: "Mức kỷ luật nào phù hợp để người khác rút kinh nghiệm?", why: "Người khác sẽ rút kinh nghiệm là đừng báo lỗi." },
          ],
        },
      ],
    },

    "l-tech-debt": {
      can: "Tìm được chỗ nợ kỹ thuật đáng trả nhất từ dữ liệu, tính thời gian hoàn vốn, và thỏa thuận với PO bằng một cam kết đo được.",
      master: ["M3", "M5"],
      minutes: 65,
      sections: [
        {
          h: "Nợ chỉ đắt ở nơi hay đi qua",
          p: [
            "Một module viết rất tệ mà hai năm không ai sửa thì không tốn gì. Module hơi tệ mà tuần nào cũng sửa thì tốn mỗi tuần. **Hotspot** là chỗ vừa khó sửa vừa hay sửa. Trả nợ ở đó trước, và chỉ ở đó.",
            "Dữ liệu có sẵn trong git và hệ thống ticket: module nào bị sửa nhiều, mỗi thay đổi mất bao lâu, sự cố rơi vào đâu.",
          ],
        },
        {
          h: "Đổi sang ngôn ngữ của người quyết định",
          table: {
            head: ["Đừng nói", "Hãy nói"],
            rows: [
              ["Module thanh toán code rất xấu", "Mỗi thay đổi ở thanh toán mất 5 ngày, nơi khác 1,5 ngày"],
              ["Cần refactor để dễ bảo trì", "Bỏ 30 ngày công, từ quý sau tiết kiệm 72 ngày mỗi quý"],
              ["Không có test nên nguy hiểm", "4 sự cố trong quý đều ở đây, tốn 48 ngày công xử lý"],
            ],
          },
          p: ["PO không từ chối trả nợ. PO từ chối một yêu cầu không có giá trị kiểm được."],
        },
        {
          h: "Trả dần, có giới hạn",
          list: [
            "Trả ở nơi tính năng sắp tới sẽ đi qua. Khi đó phần dọn được trả công ngay.",
            "Dành một phần cố định mỗi sprint, ví dụ 20%, có danh sách việc cụ thể.",
            "Viết **characterization test** trước: ghi lại hành vi hiện tại, kể cả chỗ kỳ quặc, rồi mới sửa cấu trúc.",
            "Tách commit đổi cấu trúc với commit đổi hành vi. Trộn hai thứ thì không ai review được.",
          ],
          p: ["Bốn quy tắc giữ cho việc này không biến thành một dự án viết lại:"],
        },
        {
          h: "Cam kết một chỉ số và một ngày",
          p: [
            "“Cho team hai sprint, thời gian mỗi thay đổi ở thanh toán giảm từ 5 xuống 3 ngày. Không đạt thì dừng và bàn lại.” Câu này cho PO quyền dừng, nên họ dễ đồng ý hơn.",
            "Chọn chỉ số dẫn trước: sau hai sprint, lead time chưa kịp giảm vì chưa có mấy thay đổi đi qua. Số luồng có test, hay thời gian chạy hết bộ test, thì thấy được ngay.",
          ],
        },
      ],
      fix: {
        title: "Characterization test: khóa hành vi trước khi sửa",
        code: cs`// Chạy hàm cũ trên 2.000 đơn thật đã ẩn danh, lưu kết quả thành file mẫu
[Theory, MemberData(nameof(RealOrders))]
public void Phi_giong_het_ban_cu(OrderSnapshot order)
{
    var fee = new FeeCalculator().Calculate(order.ToOrder());
    Assert.Equal(order.RecordedFee, fee);   // kể cả đơn mà phí trông vô lý
}`,
        why: [
          "Mục tiêu là phát hiện thay đổi, không phải chứng minh code cũ đúng. Chỗ vô lý ghi lại thành ticket riêng để hỏi nghiệp vụ.",
          "Dữ liệu thật tìm ra những nhánh mà không ai còn nhớ.",
        ],
      },
      mistakes: [
        { wrong: "Xin một sprint để dọn dẹp chung.", right: "Không ai biết sau sprint đó được gì. Xin cho một hotspot, kèm chỉ số trước và sau." },
        { wrong: "Viết lại cả module vì sửa dần quá chậm.", right: "Bản mới phải đuổi theo bản cũ vẫn đang đổi. Thay từng phần sau một interface, phần nào xong dùng phần đó." },
        { wrong: "Bắt đầu từ file có điểm phức tạp cao nhất trong công cụ phân tích.", right: "Nhân nó với tần suất thay đổi. File phức tạp không ai sửa thì để yên." },
      ],
      followUp: "Nhìn lại chỉ số trước khi nhìn lại kế hoạch. Hai sprint thường quá ngắn để lead time đổi: có thể mới hai, ba thay đổi đi qua vùng đã dọn. Kiểm chỉ số dẫn trước: bao nhiêu luồng đã có test, thay đổi nào đã đi qua phần mới và mất mấy ngày. Nếu các thay đổi đi qua vùng mới nhanh hơn rõ, cho PO xem đúng những thay đổi đó và xin thêm một sprint với điểm dừng cụ thể. Nếu ngay cả chúng cũng không nhanh hơn thì giả thuyết sai: thời gian có thể nằm ở chờ review, chờ QA hay yêu cầu không rõ, không ở code. Khi đó nói thẳng là ta chọn sai chỗ, dừng, và đưa số liệu về chỗ đang nghẽn thật. Dừng đúng lúc làm lần xin sau dễ hơn. Phần test đã viết vẫn giữ được giá trị.",
      practice: [
        {
          type: "sql",
          title: "Tìm hotspot từ lịch sử thay đổi",
          minutes: 25,
          brief: [
            "Bạn xuất dữ liệu từ git và hệ thống ticket vào ba bảng. Viết câu truy vấn xếp hạng module cho quý 4 năm 2026 (từ `2026-10-01` tới hết `2026-12-31`), với các cột:",
            "- `module`",
            "- `changes`: số thay đổi đã merge trong quý có chạm module đó. Một thay đổi sửa nhiều file trong cùng module chỉ tính một.",
            "- `total_days`: tổng `lead_days` của các thay đổi đó, mỗi thay đổi tính một lần.",
            "- `incidents`: số sự cố trong quý ở module đó, không có thì là 0.",
            "Chỉ lấy module có từ 2 thay đổi trở lên. Sắp theo `total_days` giảm dần, bằng nhau thì theo tên module.",
          ],
          schema: sql`CREATE TABLE changes (id INTEGER PRIMARY KEY, merged_on TEXT NOT NULL, lead_days INTEGER NOT NULL);
CREATE TABLE change_files (change_id INTEGER NOT NULL, path TEXT NOT NULL, module TEXT NOT NULL);
CREATE TABLE incidents (id INTEGER PRIMARY KEY, module TEXT NOT NULL, happened_on TEXT NOT NULL);`,
          datasets: [
            {
              name: "Thay đổi chạm nhiều file, module nhiều sự cố",
              why: "Join thẳng với change_files làm một thay đổi được đếm theo số file. Join thêm incidents lại nhân tiếp. Gộp từng bảng về mức module trước, rồi mới ghép.",
              sql: sql`INSERT INTO changes VALUES (1,'2026-10-05',5),(2,'2026-11-02',4),(3,'2026-11-20',6),(4,'2026-12-01',1),(5,'2026-12-05',2);
INSERT INTO change_files VALUES (1,'pay/a.cs','thanh-toan'),(1,'pay/b.cs','thanh-toan'),(1,'pay/c.cs','thanh-toan'),(2,'pay/a.cs','thanh-toan'),(3,'pay/a.cs','thanh-toan'),(4,'cat/a.cs','danh-muc'),(5,'cat/a.cs','danh-muc'),(5,'cat/b.cs','danh-muc');
INSERT INTO incidents VALUES (1,'thanh-toan','2026-10-09'),(2,'thanh-toan','2026-11-15'),(3,'thanh-toan','2026-12-24');`,
            },
            {
              name: "Module không có sự cố, thay đổi chạm hai module",
              why: "INNER JOIN với incidents làm mất module chưa từng gặp sự cố. Thay đổi chạm hai module thì được tính cho cả hai.",
              sql: sql`INSERT INTO changes VALUES (1,'2026-10-05',3),(2,'2026-11-02',3),(3,'2026-12-31',2);
INSERT INTO change_files VALUES (1,'a','kho'),(1,'b','don-hang'),(2,'a','kho'),(2,'b','don-hang'),(3,'b','don-hang'),(3,'c','bao-cao');
INSERT INTO incidents VALUES (1,'bao-cao','2026-11-11');`,
            },
            {
              name: "Dữ liệu ngoài quý và trường hợp bằng nhau",
              why: "Ngày 30/09 và 01/01 nằm ngoài quý, cả với thay đổi lẫn sự cố. Hai module bằng total_days thì sắp theo tên.",
              sql: sql`INSERT INTO changes VALUES (1,'2026-09-30',9),(2,'2026-10-01',2),(3,'2026-12-31',2),(4,'2027-01-01',9),(5,'2026-10-10',1),(6,'2026-10-11',3);
INSERT INTO change_files VALUES (1,'a','kho'),(2,'a','kho'),(3,'a','kho'),(4,'a','kho'),(5,'b','gia'),(6,'b','gia'),(1,'z','cu'),(4,'z','cu');
INSERT INTO incidents VALUES (1,'kho','2026-09-30'),(2,'kho','2026-12-31'),(3,'gia','2027-01-01');`,
            },
          ],
          ordered: true,
          starter: sql`SELECT f.module,
       COUNT(*)         AS changes,
       SUM(c.lead_days) AS total_days,
       COUNT(i.id)      AS incidents
FROM changes c
JOIN change_files f ON f.change_id = c.id
JOIN incidents i    ON i.module = f.module
WHERE c.merged_on BETWEEN '2026-10-01' AND '2026-12-31'
GROUP BY f.module
HAVING COUNT(*) >= 2
ORDER BY total_days DESC, f.module;
`,
          solution: sql`WITH touched AS (
  SELECT DISTINCT f.module, c.id, c.lead_days
  FROM changes c
  JOIN change_files f ON f.change_id = c.id
  WHERE c.merged_on BETWEEN '2026-10-01' AND '2026-12-31'
),
trouble AS (
  SELECT module, COUNT(*) AS n
  FROM incidents
  WHERE happened_on BETWEEN '2026-10-01' AND '2026-12-31'
  GROUP BY module
)
SELECT t.module,
       COUNT(*)          AS changes,
       SUM(t.lead_days)  AS total_days,
       COALESCE(x.n, 0)  AS incidents
FROM touched t
LEFT JOIN trouble x ON x.module = t.module
GROUP BY t.module, x.n
HAVING COUNT(*) >= 2
ORDER BY total_days DESC, t.module;`,
          hints: ["Hai danh sách cần gộp riêng: mỗi thay đổi một dòng cho mỗi module, và số sự cố của mỗi module. Ghép sau khi đã gộp thì không có gì bị nhân lên."],
          debrief: "Câu truy vấn đếm sai sẽ thổi phồng đúng module có nhiều file và nhiều sự cố, tức là module bạn đang muốn chứng minh. PO tìm ra một con số sai là mọi con số còn lại mất giá. Kiểm bằng tay vài dòng trước khi mang đi họp.",
        },
        {
          type: "steps",
          title: "Cuộc họp với PO",
          minutes: 20,
          brief: [
            "Truy vấn của bạn cho module thanh toán trong quý 4: 24 thay đổi, trung bình 5 ngày mỗi thay đổi. Các module khác trung bình 1,5 ngày.",
            "Sự cố ở thanh toán: 4 vụ, mỗi vụ tốn khoảng 12 ngày công cả team. Quý tới PO đã lên 20 thay đổi nữa đi qua module này.",
            "Team ước lượng 30 ngày công để viết characterization test và tách phần tính phí ra. Dự kiến mỗi thay đổi còn 2 ngày.",
          ],
          steps: [
            {
              kind: "number",
              q: "Nếu ước lượng đúng, quý tới tiết kiệm được bao nhiêu ngày công nhờ thay đổi nhanh hơn (chưa tính sự cố)?",
              unit: "ngày công", answer: 60, tolerance: 0,
              why: "20 thay đổi × (5 − 2) ngày = 60 ngày công, gấp đôi 30 ngày bỏ ra.",
              traps: [
                { value: 72, why: "Bạn dùng 24 thay đổi của quý vừa rồi. Quý tới PO lên kế hoạch 20." },
                { value: 70, why: "Bạn so với 1,5 ngày của module khác. Team dự kiến còn 2 ngày." },
                { value: 30, why: "Đó là phần lãi sau khi trừ chi phí. Đề hỏi tiết kiệm được bao nhiêu." },
              ],
            },
            {
              kind: "number",
              q: "Sau bao nhiêu thay đổi đi qua module thì hoàn vốn 30 ngày công?",
              unit: "thay đổi", answer: 10, tolerance: 0,
              why: "Mỗi thay đổi tiết kiệm 3 ngày: 30 / 3 = 10 thay đổi, tức khoảng nửa quý theo kế hoạch của PO. Con số này thuyết phục hơn “về lâu dài”.",
              traps: [
                { value: 6, why: "Bạn chia cho 5. Mỗi thay đổi vẫn còn mất 2 ngày, chỉ tiết kiệm 3." },
                { value: 15, why: "Bạn chia cho 2. Đó là thời gian còn lại, không phải phần tiết kiệm." },
              ],
            },
            {
              kind: "one",
              q: "PO nói: “Nghe hay, nhưng quý này kín rồi, để quý sau.” Câu trả lời nào tốt nhất?",
              options: [
                { t: "20 thay đổi quý này đều đi qua đây. Làm trước 2 sprint thì hoàn vốn ngay trong quý, sau đó dừng nếu chưa nhanh hơn", ok: true, why: "Gắn vào đúng việc PO đang cần, có thời hạn và cho họ quyền dừng." },
                { t: "Nợ kỹ thuật để càng lâu càng đắt, kỹ sư nào cũng biết điều này và sách nào cũng viết như vậy", why: "Đúng chung chung. PO cần biết đắt bao nhiêu, ở đâu, trong quý này." },
                { t: "Vậy team sẽ âm thầm làm trong giờ rảnh và cộng thêm thời gian vào ước lượng của các việc khác", why: "PO sẽ thấy ước lượng phình ra mà không hiểu vì sao. Mất lòng tin đắt hơn 30 ngày công." },
                { t: "Nếu không cho làm thì team không chịu trách nhiệm về các sự cố thanh toán sắp tới", why: "Đe dọa làm PO phòng thủ. Và bạn vẫn chịu trách nhiệm." },
              ],
            },
            {
              kind: "order",
              q: "Xếp thứ tự công việc trong 30 ngày công đó.",
              items: [
                { t: "Chạy code cũ trên đơn thật đã ẩn danh, lưu kết quả làm mẫu", why: "Phải ghi lại hành vi hiện tại khi nó còn nguyên." },
                { t: "Viết characterization test so với kết quả mẫu, đưa vào CI", why: "Lưới an toàn phải có trước nhát cắt đầu tiên." },
                { t: "Tách phần tính phí sau một interface, giữ nguyên hành vi", why: "Chỉ đổi cấu trúc. Test xanh nghĩa là chưa làm hỏng gì." },
                { t: "Chuyển thay đổi đầu tiên trong kế hoạch của PO sang phần đã tách và đo thời gian", why: "Bằng chứng đầu tiên cho con số 2 ngày." },
                { t: "Xóa đường tính phí cũ khi không còn nơi nào gọi", why: "Xóa sớm là mất đường lui. Quên xóa là có hai nơi phải sửa." },
              ],
              why: "Khóa hành vi, dựng lưới, đổi cấu trúc, kiểm chứng bằng việc thật, rồi dọn. Refactor trước khi có test là đang đổi hành vi mà không biết.",
            },
          ],
          debrief: "Bạn không xin thời gian để code đẹp hơn. Bạn đưa ra một khoản đầu tư 30 ngày, hoàn vốn sau 10 thay đổi, có điểm dừng. Và đừng quên đo lại sau đó: con số 2 ngày hiện vẫn là lời hứa.",
        },
      ],
      recall: [
        {
          q: "File `LegacyImporter.cs` dài 4.000 dòng, không test, hai năm nay không ai sửa, chạy ổn định. Nên làm gì?",
          options: [
            { t: "Để yên, ghi chú rủi ro, dành công cho chỗ đang sửa hằng tuần", ok: true, why: "Nợ không ai chạm vào thì không sinh lãi. Khi nào có yêu cầu đi qua nó thì viết test lúc đó." },
            { t: "Ưu tiên cao nhất vì đây là file tệ nhất trong hệ thống", why: "Tệ nhất không có nghĩa là tốn kém nhất. Sửa nó không làm tính năng nào nhanh hơn." },
            { t: "Viết đủ test cho nó ngay để phòng khi cần sửa", why: "Trả tiền trước cho một nhu cầu có thể không bao giờ tới." },
          ],
        },
        {
          q: "Characterization test phát hiện hàm cũ tính phí âm cho đơn 0 đồng. Bạn làm gì trong lúc refactor?",
          options: [
            { t: "Giữ nguyên hành vi, mở ticket riêng hỏi nghiệp vụ", ok: true, why: "Có thể có báo cáo đang dựa vào nó. Đổi hành vi là một quyết định riêng, một thay đổi riêng." },
            { t: "Sửa luôn vì rõ ràng là lỗi", why: "Trộn đổi hành vi vào refactor thì khi có gì sai, không biết do phần nào." },
            { t: "Bỏ trường hợp đó khỏi bộ test cho gọn", why: "Bạn vừa mất đúng thông tin mà test này sinh ra để giữ." },
          ],
        },
      ],
    },

    "l-ai-quality": {
      can: "Đọc số liệu để biết lỗi tăng vì đâu khi team dùng AI, đặt cổng chất lượng đúng chỗ, và tìm được lỗi trong PR do AI viết.",
      master: ["M1", "M5"],
      minutes: 60,
      sections: [
        {
          h: "Viết rẻ đi, hiểu thì không",
          p: [
            "AI làm việc tạo ra code nhanh hơn. Đọc hiểu và chịu trách nhiệm vẫn tốn chừng ấy thời gian, và chi phí đó dồn sang người review. Số PR tăng 40% mà giờ review không đổi thì mỗi PR được đọc nông hơn.",
            "Vì vậy cấm AI không trúng vấn đề, thả nổi cũng không. Phải sửa **chỗ nghẽn**: kích thước PR, và những thứ máy kiểm được thay người.",
          ],
        },
        {
          h: "Đổi định nghĩa “xong việc”",
          list: [
            "Người mở PR **giải thích được từng thay đổi**. Không giải thích được thì chưa xong, dù code do ai viết.",
            "PR dưới khoảng 300 dòng thay đổi. Lớn hơn thì tách, trừ khi là đổi tên hàng loạt.",
            "Test phải **đỏ** khi bỏ phần sửa đi. Test do AI viết hay kiểm đúng điều code đang làm, kể cả khi nó sai.",
            "Phần máy làm được thì để máy làm: analyzer, quét secret, quét dependency, coverage của phần thay đổi.",
          ],
          p: ["Bốn điều áp dụng cho mọi PR, không phân biệt có dùng AI hay không:"],
        },
        {
          h: "Lỗi hay gặp trong code AI viết",
          table: {
            head: ["Dấu hiệu", "Vì sao hay xảy ra"],
            rows: [
              ["Đúng luồng thuận, thiếu điều kiện nghiệp vụ", "Đề bài đưa cho AI không nhắc tới, và nó không hỏi lại"],
              ["Không nghĩ tới request đồng thời", "Mỗi hàm đọc riêng thì trông đúng"],
              ["`catch (Exception)` rồi trả về như thành công", "Trông có vẻ cẩn thận"],
              ["Test luôn xanh", "Assert vào mock, hoặc vào điều không thể sai"],
              ["Package lạ, tên gần giống", "Có thể không tồn tại, hoặc bị kẻ xấu đăng ký trước"],
            ],
          },
          p: ["Code đọc rất trơn tru, nên người review dễ gật đầu. Đọc bằng câu hỏi thay vì đọc từ trên xuống:"],
        },
        {
          h: "Đo đúng thứ",
          p: [
            "Đo **change fail rate** và thời gian khôi phục, chia theo kích thước PR và module. Đừng đo số dòng hay số PR, và đừng đo “phần trăm code do AI viết”: con số đó không cho biết nên làm gì.",
            "Áp cổng chặt nhất ở nơi hỏng thì đau nhất: tiền, quyền truy cập, migration. Trang nội bộ thì nới tay.",
          ],
        },
      ],
      fix: {
        title: "Mẫu PR buộc người viết phải hiểu",
        lang: "markdown",
        code: raw`## Thay đổi gì, vì sao
(Hai, ba câu do bạn tự viết)

## Điều gì có thể hỏng
- Hai request cùng lúc:
- Gọi lại lần hai:
- Dữ liệu cũ:

## Bằng chứng
- [ ] Test mới đỏ khi bỏ phần sửa (dán kết quả)
- [ ] Đã chạy thử trên staging, kèm ảnh hoặc log

Dùng AI ở phần nào (để người review biết chỗ cần đọc kỹ, không để chấm điểm):`,
        why: [
          "Ba câu ở giữa đánh đúng ba chỗ mà code sinh tự động hay thiếu.",
          "Câu cuối chỉ có người trả lời thật khi nó không bị dùng để đánh giá.",
        ],
      },
      mistakes: [
        { wrong: "Đặt coverage tối thiểu 80% cho cả repo để chặn lỗi.", right: "AI sinh test đủ 80% trong một phút mà không kiểm gì. Đòi test đỏ khi bỏ phần sửa, và đo coverage của phần thay đổi." },
        { wrong: "Cho AI review thay người.", right: "Dùng nó làm lượt đọc đầu thì tốt. Người duyệt vẫn phải là người hiểu nghiệp vụ và chịu trách nhiệm." },
        { wrong: "So sánh lỗi giữa người dùng AI nhiều và người dùng ít.", right: "Mẫu nhỏ, việc khác nhau, và mọi người sẽ giấu. So theo kích thước PR và module." },
      ],
      followUp: "Người đó đúng về vấn đề: PR dài thì không ai review nổi, dù ai viết. Nên việc đầu tiên là ủng hộ phần đúng: đặt giới hạn kích thước cho mọi PR, và quyền trả lại PR quá dài mà không cần đọc. Rồi nói chuyện riêng về phần còn lại: từ chối vì “do AI sinh” là tiêu chuẩn khác, và nó khiến người khác giấu việc dùng AI. Thỏa thuận rằng lý do trả lại phải là điều người viết sửa được: dài quá, không giải thích được, thiếu test. Hỏi xem mỗi tuần người đó review bao nhiêu giờ; nếu gánh nặng dồn lên một, hai senior thì chia lại, và giúp người khác review được phần ít rủi ro. Sau một tháng xem lại hai số: kích thước PR trung vị và thời gian chờ review.",
      practice: [
        {
          type: "steps",
          title: "Lỗi tăng gấp đôi, vì đâu",
          minutes: 25,
          brief: [
            "Ba tháng trước, team bắt đầu dùng trợ lý AI. Giám đốc kỹ thuật hỏi có nên cấm không. Số giờ review của team không đổi: 75 giờ mỗi tháng.",
            "Một “lỗi” ở đây là một PR sau khi phát hành phải quay lui hoặc sửa gấp.",
          ],
          evidence: [
            { id: "total", title: "Tổng quan theo tháng", key: true, body: "            Trước AI    Hiện nay\nPR merge       100         140\nLỗi              8          16\nCỡ PR trung vị  160 dòng   310 dòng" },
            { id: "size", title: "Hiện nay, chia theo cỡ PR", key: true, body: "Dưới 200 dòng:     60 PR,  3 lỗi\n200 tới 500 dòng:  50 PR,  5 lỗi\nTrên 500 dòng:     30 PR,  8 lỗi" },
            { id: "before", title: "Trước AI, chia theo cỡ PR", key: true, body: "Dưới 200 dòng:     72 PR,  4 lỗi\n200 tới 500 dòng:  24 PR,  3 lỗi\nTrên 500 dòng:      4 PR,  1 lỗi" },
            { id: "lines", title: "Số dòng code mỗi người viết", body: "Tăng trung bình 2,3 lần" },
            { id: "mood", title: "Khảo sát team", body: "9 trên 10 người muốn tiếp tục dùng AI\n4 người nói “mệt vì review”" },
          ],
          steps: [
            {
              kind: "number",
              q: "Tỷ lệ PR gây lỗi hiện nay là bao nhiêu phần trăm?",
              unit: "%", answer: 11.4, tolerance: 0.15,
              why: "16 / 140 = 11,4%, so với 8% trước đây. Lỗi tăng gấp đôi, nhưng một phần là do nhiều PR hơn: nếu tỷ lệ vẫn 8% thì đã có 11 lỗi.",
              traps: [
                { value: 16, why: "Đó là số lỗi, chưa chia cho số PR." },
                { value: 100, why: "Đó là mức tăng của số lỗi, không phải tỷ lệ PR gây lỗi." },
              ],
            },
            {
              kind: "number",
              q: "Mỗi PR hiện được review trung bình bao nhiêu phút?",
              unit: "phút", answer: 32.1, tolerance: 0.5,
              why: "75 × 60 / 140 = 32 phút, trước đây là 45 phút. Trong khi PR trung vị dài gần gấp đôi. Mỗi dòng được đọc bằng khoảng một phần ba thời gian so với trước.",
              traps: [
                { value: 45, why: "Đó là trước khi dùng AI, với 100 PR." },
                { value: 0.54, tolerance: 0.01, why: "Đó là số giờ. Đổi ra phút." },
              ],
            },
            {
              kind: "one",
              q: "So hai bảng chia theo cỡ PR, kết luận nào có cơ sở nhất?",
              options: [
                { t: "PR cùng cỡ không tệ hơn trước rõ rệt; khác biệt là có nhiều PR rất lớn hơn", ok: true, why: "Dưới 200 dòng: 5,6% thành 5%. 200 tới 500: 12,5% thành 10%. Trên 500: 25% thành 27%. Nhưng số PR trên 500 dòng từ 4 lên 30." },
                { t: "Code do AI viết có tỷ lệ lỗi cao gấp đôi code do người viết", why: "Dữ liệu không chia theo ai viết, và PR cùng cỡ thì tỷ lệ gần như cũ." },
                { t: "Team làm ẩu hơn từ khi có AI nên cần thêm quy định và kỷ luật", why: "Nếu ẩu hơn thì PR nhỏ cũng phải tệ đi. Nó không tệ đi." },
                { t: "PR lớn gây lỗi là do module khó, không liên quan tới kích thước", why: "Có thể đúng một phần, đáng kiểm. Nhưng bảng này không có gì về module để kết luận như vậy." },
              ],
            },
            {
              kind: "number",
              q: "Giả sử 30 PR trên 500 dòng được tách nhỏ và có tỷ lệ lỗi như nhóm dưới 200 dòng, tính trên 30 thay đổi đó. Mỗi tháng còn khoảng bao nhiêu lỗi?",
              unit: "lỗi", answer: 9.5, tolerance: 0.1,
              why: "3 + 5 + 30 × 5% = 9,5 lỗi thay vì 16. Đây là ước lượng lạc quan: tách nhỏ không làm việc khó thành dễ. Nhưng nó cho biết nên bắt đầu ở đâu.",
              traps: [
                { value: 8, why: "Bạn bỏ hẳn lỗi của nhóm lớn. Chúng vẫn được làm, chỉ là nhỏ hơn." },
                { value: 7, tolerance: 0.1, why: "Bạn áp 5% cho cả 140 PR. Nhóm giữa vẫn ở mức 10%." },
              ],
            },
            {
              kind: "one",
              q: "Bạn đề xuất gì với giám đốc kỹ thuật?",
              options: [
                { t: "Giữ AI, giới hạn PR 300 dòng, đo lại tỷ lệ lỗi theo cỡ sau 6 tuần", ok: true, why: "Đánh vào chỗ số liệu chỉ ra, rẻ, và có ngày kiểm lại để biết mình đúng hay sai." },
                { t: "Cấm AI ba tháng để tỷ lệ lỗi trở về như cũ, rồi mới bàn tiếp", why: "PR nhỏ không tệ hơn trước. Bạn bỏ luôn phần có ích và mọi người sẽ dùng lén." },
                { t: "Tăng giờ review lên gấp đôi bằng cách cho mỗi PR hai người duyệt", why: "Hai người cùng đọc lướt 800 dòng. Người ta sẽ dựa vào nhau, và senior càng mệt." },
                { t: "Mua công cụ AI review để cân bằng với lượng code do AI viết ra", why: "Thêm một lượt đọc thì tốt, nhưng không ai hiểu hơn về thay đổi 800 dòng." },
              ],
            },
          ],
          debrief: "Câu hỏi là “có nên cấm AI không”. Số liệu trả lời một câu hỏi khác: PR trên 500 dòng tăng từ 4 lên 30. Chia dữ liệu theo đúng chiều quan trọng hơn mọi ý kiến về AI trong phòng họp.",
        },
        {
          type: "steps",
          title: "Review PR “áp voucher cho đơn hàng”",
          minutes: 20,
          brief: [
            "PR này do AI viết phần lớn, 4 test xanh, người mở PR ghi “đã test kỹ”. Yêu cầu nghiệp vụ:",
            "- Mỗi voucher có số lượt dùng tối đa `UsageLimit`, có hạn `ExpiresAt`.",
            "- Mỗi đơn dùng tối đa một voucher, ghi vào `Order.VoucherCode`.",
            "- Trả về `true` khi và chỉ khi đơn đã được giảm giá. Tiền là `long`, đơn vị đồng, làm tròn xuống phần giảm.",
          ],
          code: {
            lang: "csharp",
            text: cs`public class VoucherService(ShopDb db, IEmailSender email, ILogger<VoucherService> log)
{
    public async Task<bool> ApplyAsync(int orderId, string code, CancellationToken ct)
    {
        var order = await db.Orders.FindAsync([orderId], ct);
        var voucher = await db.Vouchers.FirstOrDefaultAsync(v => v.Code == code, ct);
        if (order is null || voucher is null) return false;
        if (voucher.UsedCount >= voucher.UsageLimit) return false;

        var discount = order.Total * voucher.Percent / 100;
        order.Total -= discount;
        order.VoucherCode = code;
        voucher.UsedCount++;

        try
        {
            await db.SaveChangesAsync(ct);
            await email.SendAsync(order.CustomerEmail, $"Đơn {orderId} được giảm {discount:N0} đồng", ct);
        }
        catch (Exception ex) { log.LogWarning(ex, "Không áp được voucher {Code}", code); }
        return true;
    }
}

public class VoucherServiceTests
{
    [Fact]
    public async Task Apply_returns_true()
    {
        var service = new Mock<IVoucherService>();
        service.Setup(s => s.ApplyAsync(1, "TET10", default)).ReturnsAsync(true);
        Assert.True(await service.Object.ApplyAsync(1, "TET10", default));
    }
}`,
          },
          steps: [
            {
              kind: "lines",
              q: "Đánh dấu các dòng có lỗi khiến PR chưa được merge.",
              lines: [
                { at: "FirstOrDefaultAsync(v => v.Code == code, ct)", label: "Không kiểm hạn dùng", why: "`ExpiresAt` có trong yêu cầu mà không xuất hiện ở đâu trong code. Voucher Tết vẫn dùng được vào tháng 8." },
                { at: "if (voucher.UsedCount >= voucher.UsageLimit) return false;", label: "Kiểm rồi mới ghi, không chống đồng thời", why: "100 người bấm cùng lúc đều thấy còn một lượt. Phải trừ bằng một câu UPDATE có điều kiện, hoặc concurrency token." },
                { at: "order.Total -= discount;", label: "Áp lần hai vẫn giảm tiếp", why: "Không kiểm `order.VoucherCode` đã có chưa. Bấm hai lần là giảm hai lần, trái với “mỗi đơn một voucher”." },
                { at: "catch (Exception ex) { log.LogWarning", label: "Lưu lỗi vẫn báo thành công", why: "`SaveChanges` hỏng thì hàm vẫn trả `true`. Khách thấy đã giảm giá mà đơn thì không. Còn email lỗi thì không nên làm hỏng gì, nên hai việc phải tách ra." },
                { at: "Assert.True(await service.Object.ApplyAsync", label: "Test kiểm chính cái mock", why: "Không dòng nào của `VoucherService` được chạy. Xóa cả lớp đó đi, test vẫn xanh." },
              ],
              decoys: [
                { at: "var discount = order.Total * voucher.Percent / 100;", why: "Chia số nguyên `long` làm tròn xuống, đúng như yêu cầu." },
                { at: "db.Orders.FindAsync([orderId], ct)", why: "Cách gọi đúng khi có `CancellationToken`. Quyền trên đơn là việc của endpoint, đề không đưa vào đây." },
                { at: "voucher.UsedCount++;", why: "Dòng này là hậu quả của việc kiểm ở trên. Sửa ở chỗ kiểm, không phải ở đây." },
              ],
              maxWrong: 1,
            },
            {
              kind: "one",
              q: "Bạn viết nhận xét nào cho người mở PR?",
              options: [
                { t: "Nêu 5 lỗi kèm cách tái hiện, đề nghị viết test đỏ cho từng lỗi trước khi sửa, hẹn 15 phút nếu cần", ok: true, why: "Người viết học được cách tìm lỗi, và test đỏ chứng minh họ hiểu lỗi chứ không chỉ chép lại câu trả lời." },
                { t: "“Code này rõ ràng do AI viết và bạn chưa đọc lại. Làm lại đi.”", why: "Có thể đúng, nhưng không cho biết sửa gì. Lần sau họ giấu kỹ hơn." },
                { t: "Tự sửa cả năm lỗi rồi đẩy lên nhánh của họ để kịp sprint", why: "Nhanh hôm nay. Tuần sau bạn sửa tiếp năm lỗi khác." },
                { t: "Duyệt kèm ghi chú, để sửa ở PR sau vì tính năng đang gấp", why: "Ba trong năm lỗi làm mất tiền ngay ngày đầu." },
              ],
            },
          ],
          debrief: "Code gọn, đặt tên tốt, có log, có test, và sai ở năm chỗ. Bốn lỗi đầu tìm được bằng cách đặt yêu cầu cạnh code và hỏi từng dòng yêu cầu nằm ở đâu. Lỗi thứ năm tìm bằng một câu: test này đỏ khi nào?",
        },
      ],
      recall: [
        {
          q: "Lỗi production tăng từ 10 lên 15 mỗi tháng, số lần phát hành tăng từ 50 lên 100. Change fail rate thay đổi thế nào?",
          options: [
            { t: "Giảm từ 20% xuống 15%", ok: true, why: "10/50 = 20%, 15/100 = 15%. Số lỗi tuyệt đối tăng nhưng mỗi thay đổi an toàn hơn. Cả hai con số đều đáng nhìn." },
            { t: "Tăng 50%, vì số lỗi tăng từ 10 lên 15", why: "Đó là mức tăng của số lỗi. Change fail rate chia cho số lần phát hành." },
            { t: "Không đổi, vì cả hai cùng tăng", why: "Chúng tăng với tốc độ khác nhau: 1,5 lần và 2 lần." },
          ],
        },
        {
          q: "Cách nhanh nhất để biết một test do AI viết có giá trị không?",
          options: [
            { t: "Làm hỏng phần code nó kiểm rồi xem nó có đỏ không", ok: true, why: "Test không đỏ khi code sai thì không bảo vệ được gì. Mutation testing là bản tự động của cách này." },
            { t: "Xem coverage có tăng sau khi thêm test không", why: "Coverage cho biết dòng nào đã chạy, không cho biết kết quả có được kiểm không." },
            { t: "Đọc tên test xem có mô tả rõ tình huống không", why: "Tên hay và assert rỗng rất hay đi cùng nhau." },
          ],
        },
      ],
    },

    "l-hiring": {
      can: "Thiết kế được vòng phỏng vấn đo đúng năng lực cần, chấm bằng rubric dựa trên quan sát, và biết khi nào số liệu tuyển dụng chưa đủ để kết luận.",
      master: ["M3", "M5"],
      minutes: 50,
      sections: [
        {
          h: "Bài test làm ở nhà đang đo gì",
          p: [
            "Trước đây nó đo khả năng viết ra lời giải. Khả năng đó giờ gần như ai cũng có, nên bài test không còn **phân biệt** được người giỏi với người chưa đạt. Một vòng mà ai cũng qua thì không cho thông tin gì, dù đề khó tới đâu.",
            "Thứ còn phân biệt được: đọc code lạ, tìm nguyên nhân từ triệu chứng, thấy chỗ sai trong một lời giải trông đúng, giải thích vì sao chọn cách này.",
          ],
        },
        {
          h: "Vòng 75 phút trên code có lỗi thật",
          list: [
            "10 phút: giới thiệu một service nhỏ, chạy được, có hai lỗi cài sẵn và một triệu chứng.",
            "35 phút: ứng viên tìm và sửa một lỗi. Được dùng AI, IDE, tìm kiếm, như khi đi làm.",
            "15 phút: đưa một PR do AI viết, hỏi có merge không.",
            "15 phút: đào sâu một việc họ từng làm. Hỏi tiếp “vì sao”, “đo thế nào”, “nếu làm lại”.",
          ],
          p: ["Mỗi phần nhắm vào một việc họ sẽ làm hằng tuần:"],
          after: ["Cả vòng dùng cùng một repo cho mọi ứng viên cùng vị trí. Đổi đề mỗi người thì không so được."],
        },
        {
          h: "Rubric viết bằng điều quan sát được",
          table: {
            head: ["Mức", "Tìm lỗi"],
            rows: [
              ["1", "Sửa thử nhiều chỗ, không nói được vì sao"],
              ["2", "Tìm ra nguyên nhân khi được gợi ý"],
              ["3", "Tự đặt giả thuyết, kiểm bằng log hoặc test, tìm ra nguyên nhân"],
              ["4", "Như mức 3, thêm test chặn lỗi quay lại và chỉ ra nơi khác có thể bị"],
            ],
          },
          p: ["“Tư duy tốt”, “hợp văn hóa” không phải tiêu chí, vì hai người chấm sẽ hiểu khác nhau. Viết điều nhìn thấy được:"],
          after: ["Mỗi người chấm **ghi điểm trước khi nói chuyện với nhau**. Nói chuyện trước thì mọi người trôi về ý của người nói đầu tiên, thường là người có chức cao nhất."],
        },
        {
          h: "Đo lại quy trình",
          p: [
            "Sau 6 tháng, so điểm phỏng vấn với đánh giá công việc. Nhưng một team tuyển 4, 5 người mỗi năm thì mẫu quá nhỏ để tính phần trăm. Dùng nó để đọc từng trường hợp: người làm tốt đã có dấu hiệu gì ở vòng nào, người không đạt thì ta bỏ qua dấu hiệu gì.",
            "Bạn cũng không biết những người mình đã loại nhầm. Vì vậy theo dõi cả tỷ lệ từ chối lời mời và phản hồi của ứng viên.",
          ],
        },
      ],
      fix: {
        title: "Phiếu chấm một vòng",
        lang: "text",
        code: raw`Ứng viên: ____   Vị trí: Middle .NET   Người chấm: ____   (điền trước khi trao đổi)

Tìm lỗi            [1] [2] [3] [4]   Bằng chứng: "nhìn timestamp log, đoán do timezone, viết test"
Thẩm định PR       [1] [2] [3] [4]   Bằng chứng: ____
Giải thích đánh đổi [1] [2] [3] [4]   Bằng chứng: ____
Trao đổi           [1] [2] [3] [4]   Bằng chứng: ____

Không có bằng chứng thì để trống, không chấm theo cảm giác.
Khuyến nghị: tuyển / không tuyển.   Điều gì khiến tôi đổi ý: ____`,
        why: [
          "Cột bằng chứng khiến người chấm phải nhớ lại điều đã xảy ra, không phải ấn tượng chung.",
          "Không có mức “phân vân”. Phân vân nghĩa là vòng đó chưa hỏi đúng thứ.",
        ],
      },
      mistakes: [
        { wrong: "Cấm dùng AI trong phỏng vấn để công bằng.", right: "Bạn đo một cách làm việc không có thật ở công ty. Cho dùng, và xem họ kiểm chứng kết quả thế nào." },
        { wrong: "Thêm vòng thứ năm vì hai người mới gần đây không đạt.", right: "Thêm vòng làm mất ứng viên tốt trước. Hỏi vòng nào hiện nay không phân biệt được ai, và thay nó." },
        { wrong: "Hỏi định nghĩa: “SOLID là gì”, “abstract khác interface thế nào”.", right: "Đưa một đoạn code vi phạm và hỏi họ sẽ sửa gì, vì sao, và khi nào thì để nguyên." },
      ],
      followUp: "Định nghĩa trước “tốt hơn” là gì, bằng thứ quan sát được sau 6 tháng: tự xử lý được một sự cố, thời gian tới PR đầu tiên không cần sửa nhiều, đánh giá của người làm cùng theo cùng rubric. Lưu điểm từng vòng để đối chiếu: vòng nào điểm cao đi cùng làm việc tốt, vòng nào không liên quan thì bỏ. Nói rõ giới hạn: tuyển 5 người một năm thì chênh lệch 4 trên 5 và 3 trên 5 chỉ là may rủi, nên đừng báo cáo bằng phần trăm. Kiểm phần không cần chờ 6 tháng: hai người chấm cùng một ứng viên có lệch nhau quá 1 mức không, bao nhiêu phần trăm người nhận lời mời, ứng viên bị loại có thấy công bằng không. Một phép thử tốt khác: cho hai người đang làm tốt trong team đi qua quy trình mới. Nếu họ trượt, quy trình có vấn đề.",
      practice: [
        {
          type: "steps",
          title: "Ba người điểm tuyệt đối, không ai debug được",
          minutes: 30,
          brief: [
            "Team cần tuyển 2 middle .NET. Quy trình cũ: bài test làm ở nhà, rồi một buổi nói chuyện. Bạn thiết kế lại.",
            "Các tỷ lệ dưới đây là ước lượng từ 18 tháng tuyển dụng, đủ để so sánh hai cách, không đủ để coi là chính xác.",
          ],
          evidence: [
            { id: "funnel", title: "Ước lượng với 100 ứng viên", key: true, body: "20 người thật sự làm được việc, 80 người chưa\nBài test ở nhà: người làm được qua 90%, người chưa qua 70%\nVòng debug trực tiếp: người làm được qua 80%, người chưa qua 15%" },
            { id: "cost", title: "Công sức của người phỏng vấn", key: true, body: "Chấm bài test ở nhà: 0,5 giờ\nVòng debug trực tiếp: 1,5 giờ, hai người chấm\nSàng lọc qua điện thoại 20 phút, một người: loại được một nửa số người chưa làm được, gần như không loại nhầm" },
            { id: "calib", title: "Hai người chấm cùng một buổi debug", key: true, body: "Dũng: “3. Tự đọc log, đoán do hai request đè lên nhau, viết test chứng minh.”\nPhương: “1. Hơi trầm, trả lời chậm, tôi không thấy hào hứng.”" },
            { id: "ai", title: "Ba ứng viên khi được đưa PR do AI viết", key: true, body: "A: “Code sạch, có test, tôi merge.”\nB: “AI viết thì tôi viết lại từ đầu cho chắc.”\nC: “Test này mock luôn thứ cần kiểm. Tôi thử gọi hai lần liên tiếp thì bị trừ hai lần. Trả lại, kèm test này.”" },
          ],
          steps: [
            {
              kind: "number",
              q: "Trong số người qua bài test ở nhà, bao nhiêu phần trăm thật sự làm được việc?",
              unit: "%", answer: 24.3, tolerance: 0.5,
              why: "Người làm được qua: 20 × 90% = 18. Người chưa qua: 80 × 70% = 56. 18 / 74 = 24,3%. Trước bài test là 20%, nên bài test gần như không cho biết gì.",
              traps: [
                { value: 90, why: "Đó là tỷ lệ người giỏi qua được bài test. Đề hỏi chiều ngược lại: trong những người đã qua, ai giỏi." },
                { value: 18, why: "Đó là số người, chưa chia cho tổng 74 người qua." },
              ],
            },
            {
              kind: "number",
              q: "Nếu thay bằng vòng debug trực tiếp cho cả 100 người, tỷ lệ đó là bao nhiêu?",
              unit: "%", answer: 57.1, tolerance: 0.7,
              why: "20 × 80% = 16 và 80 × 15% = 12. 16 / 28 = 57,1%. Loại nhầm 4 người làm được, đổi lại hơn một nửa số người qua là đúng người.",
              traps: [
                { value: 80, why: "Đó là tỷ lệ người làm được qua vòng này, không phải tỷ lệ người đúng trong số đã qua." },
                { value: 16, why: "Đó là số người. Chia cho 28 người qua vòng." },
              ],
            },
            {
              kind: "one",
              q: "Vòng debug cho 100 người tốn 300 giờ của senior. Làm sao giữ chất lượng mà bớt tốn?",
              options: [
                { t: "Sàng lọc điện thoại 20 phút trước, còn 60 người vào vòng debug", ok: true, why: "33 giờ sàng lọc cộng 180 giờ debug là 213 giờ. Trong 60 người còn lại có đủ 20 người làm được, nên kết quả vòng sau còn tốt hơn: 16 trên 22." },
                { t: "Dùng lại bài test ở nhà làm vòng lọc đầu, vì chấm chỉ mất nửa giờ", why: "Nó giữ lại 56 trong 80 người chưa đạt và loại 2 người làm được. Sàng lọc điện thoại tốt hơn ở cả hai phía." },
                { t: "Rút vòng debug còn 30 phút và chỉ một người chấm cho nhanh", why: "Vòng này phân biệt được nhờ có thời gian nhìn cách làm. Cắt nó là cắt đúng phần có giá trị." },
                { t: "Chỉ phỏng vấn ứng viên có giới thiệu từ người trong công ty", why: "Rẻ hơn nhưng thu hẹp nguồn, và team sẽ ngày càng giống nhau." },
              ],
            },
            {
              kind: "one",
              q: "Dũng chấm 3, Phương chấm 1 cho cùng một buổi. Bạn xử lý thế nào?",
              options: [
                { t: "Đưa cả hai về rubric: hỏi Phương quan sát nào ứng với mức 1 của mục tìm lỗi", ok: true, why: "Nhận xét của Phương không nói gì về việc tìm lỗi. Nói chậm là phong cách. Nếu có bằng chứng khác thì Phương sẽ nêu ra." },
                { t: "Lấy trung bình là 2, vì hai người có trọng số như nhau", why: "Trung bình của một quan sát và một cảm giác không phải là một quan sát tốt hơn." },
                { t: "Theo điểm của Phương, vì tuyển nhầm đắt hơn bỏ sót", why: "Đúng là đắt hơn, nhưng cần dấu hiệu là tuyển nhầm. Ở đây chưa có." },
                { t: "Mời thêm người thứ ba phỏng vấn lại một buổi nữa", why: "Ứng viên trả giá cho việc hai người chấm chưa thống nhất cách chấm." },
              ],
            },
            {
              kind: "one",
              q: "Trong phần xem PR do AI viết, ai cho tín hiệu tốt nhất?",
              options: [
                { t: "C, vì tự tìm ra lỗi bằng cách chạy thử và để lại test", ok: true, why: "Đặt giả thuyết, kiểm chứng, và biến phát hiện thành thứ dùng lại được. Đó là mức 4 trong rubric." },
                { t: "A, vì đọc nhanh, quyết đoán và tin vào quy trình", why: "Test xanh và code sạch là đúng thứ khiến lỗi lọt qua. A không kiểm gì." },
                { t: "B, vì cẩn thận và không phụ thuộc vào công cụ", why: "Viết lại từ đầu không cho biết code kia sai ở đâu, và B sẽ làm vậy với mọi PR." },
              ],
            },
            {
              kind: "one",
              q: "Sau một năm, quy trình mới tuyển 5 người, 4 người làm tốt. Quy trình cũ: 2 trên 5. Bạn báo cáo thế nào?",
              options: [
                { t: "Dấu hiệu tốt nhưng mẫu nhỏ; kèm nhận xét từng người và phần đo được ngay như độ lệch giữa người chấm", ok: true, why: "4 trên 5 và 2 trên 5 vẫn có thể do may rủi. Nói vậy làm các con số khác của bạn đáng tin hơn." },
                { t: "Quy trình mới tăng gấp đôi hiệu quả tuyển dụng, từ 40% lên 80%, nên áp dụng cho toàn công ty", why: "Một người khác đi là 60% so với 60%. Mười người không đủ cho kết luận đó." },
                { t: "Chưa nói được gì, nên không báo cáo cho tới khi có đủ 100 người", why: "Với tốc độ này là 20 năm. Vẫn có thể học từ từng trường hợp." },
              ],
            },
          ],
          debrief: "Bài test ở nhà nâng tỷ lệ đúng người từ 20% lên 24%, tức là gần như không làm gì, dù ai cũng thấy nó khó. Một vòng tuyển dụng có giá trị khi người làm được và người chưa làm được cho ra kết quả **khác nhau**. Độ khó không thay được điều đó.",
        },
      ],
      recall: [
        {
          q: "Một vòng phỏng vấn mà 95% người giỏi và 90% người chưa đạt đều qua. Nên làm gì với nó?",
          options: [
            { t: "Bỏ hoặc thay, vì nó không phân biệt được hai nhóm", ok: true, why: "Kết quả gần như giống nhau ở hai nhóm thì biết kết quả cũng không giúp quyết định." },
            { t: "Giữ, vì gần như không loại nhầm người giỏi nào", why: "Không làm vòng nào cũng không loại nhầm ai. Vòng này chỉ tốn thời gian." },
            { t: "Tăng độ khó để ít người chưa đạt qua hơn", why: "Khó hơn có thể loại cả hai nhóm như nhau. Phải đổi thứ được đo." },
          ],
        },
        {
          q: "Vì sao người chấm phải ghi điểm trước khi trao đổi với nhau?",
          options: [
            { t: "Để có hai quan sát độc lập, không bị ý người nói trước kéo theo", ok: true, why: "Độ lệch giữa hai phiếu cũng là thông tin: rubric chưa rõ, hoặc một người đã thấy điều người kia bỏ lỡ." },
            { t: "Để buổi trao đổi ngắn hơn, vì ai cũng đã có sẵn kết luận", why: "Nó có thể còn dài hơn. Mục đích là chất lượng của quyết định." },
            { t: "Để lưu hồ sơ phòng khi ứng viên khiếu nại kết quả", why: "Có ích, nhưng ghi sau khi trao đổi thì cũng lưu được." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-lead-leadership",
    title: "90 ngày đầu ở vị trí lead",
    goal: "Chọn vài việc đáng làm nhất trong quỹ thời gian có hạn, xử lý một xung đột trong team, rồi viết bản kế hoạch một trang mà cả CTO lẫn PO ký được.",
    master: ["M1", "M3", "M5"],
    minutes: 110,
    brief: [
      "Bạn vừa nhận team Đơn hàng: 6 dev, một PO, hệ thống .NET 8. Ai cũng có một danh sách việc “phải làm ngay”.",
      "Phần một: chọn việc. Phần hai: viết kế hoạch quý 1 năm 2027. Hai phần dùng chung số liệu.",
    ],
    parts: [
      {
        type: "steps",
        title: "45 ngày công, năm việc",
        minutes: 45,
        brief: [
          "Quý 1 có 13 tuần, mỗi tuần 5 ngày. PO đã cam kết với khách hàng số tính năng cần 300 ngày công. Trực và hỗ trợ tốn khoảng 45 ngày công.",
          "Bạn được mở tối đa **7** trong 10 bằng chứng.",
        ],
        budget: 7,
        evidence: [
          { id: "release", title: "Phát hành quý trước", key: true, body: "39 lần phát hành, 6 lần gây sự cố\n4 trong 6 lần: hỏng ngay phút đầu với mọi khách, phải quay lui bằng tay, trung bình 50 phút\nMỗi sự cố tốn khoảng 6 ngày công cả team\nĐề xuất canary và tự quay lui: 15 ngày công, dự kiến tránh được 3 sự cố mỗi quý" },
          { id: "price", title: "Module Giá", key: true, body: "18 thay đổi trong quý, trung bình 4 ngày; nơi khác 1,5 ngày\nKhông có test\nCharacterization test: 10 ngày công. Tách module sau đó: thêm 15 ngày công\nCó test: dự kiến còn 3 ngày mỗi thay đổi. Tách xong: còn 2 ngày\nQuý 1 PO có 18 thay đổi đi qua đây" },
          { id: "dotnet", title: "Phiên bản .NET", key: true, body: ".NET 8, hết hỗ trợ từ 10/11/2026, không còn bản vá bảo mật\nNâng lên .NET 10: 12 ngày công, gồm kiểm thử\nHợp đồng với hai khách lớn yêu cầu “nền tảng còn được hỗ trợ”" },
          { id: "micro", title: "Đề xuất tách microservice của Sơn", key: true, body: "“Tách Giá và Kho thành service riêng để dễ scale.”\nƯớc lượng: 60 ngày công\nCPU đỉnh hiện nay 35%, chưa từng thiếu năng lực" },
          { id: "dash", title: "Làm lại dashboard nội bộ", body: "10 ngày công\n4 người dùng, không ai phàn nàn" },
          { id: "one", title: "Buổi nói chuyện riêng với Sơn (senior)", key: true, body: "Từ chối review PR của Vy ba tuần nay: “toàn code AI, đọc mất thời gian”\nSơn là người duy nhất hiểu module Giá, trực 9 trong 13 tuần vừa rồi\n“Tôi đề xuất bốn lần rồi, không ai trả lời.”" },
          { id: "two", title: "Buổi nói chuyện riêng với Vy (junior)", key: true, body: "PR trung vị 700 dòng, chờ review trung bình 6 ngày\n“Tôi không biết chia nhỏ thế nào. Chờ lâu nên tôi gộp luôn việc tiếp theo vào.”" },
          { id: "oncall", title: "Lịch trực", body: "3 trong 6 người có tên trong lịch, thực tế Sơn nhận phần lớn vì “hỏi Sơn cho nhanh”" },
          { id: "po", title: "PO nói", body: "“Tôi không hiểu kỹ thuật, nhưng quý trước hứa 12 tính năng, giao được 8. Cho tôi con số tin được là tôi vui.”" },
          { id: "cto", title: "CTO nói", body: "“Tôi muốn thấy ít sự cố hơn. Và đừng viết lại gì cả.”" },
        ],
        steps: [
          {
            kind: "number",
            q: "Sau tính năng đã cam kết và phần trực, team còn bao nhiêu ngày công trong quý 1?",
            unit: "ngày công", answer: 45, tolerance: 0,
            why: "6 × 13 × 5 = 390. Trừ 300 và 45 còn 45 ngày công. Đây là toàn bộ vốn của bạn, chưa trừ nghỉ phép và Tết.",
            traps: [
              { value: 90, why: "Bạn quên trừ phần trực và hỗ trợ." },
              { value: 390, why: "Đó là tổng. PO đã cam kết 300." },
            ],
          },
          {
            kind: "one",
            q: "Việc nào phải làm bất kể lợi ích tính ra ngày công?",
            options: [
              { t: "Nâng .NET 10", ok: true, why: "Hết bản vá bảo mật từ tháng 11, và đang vi phạm điều khoản hợp đồng với hai khách lớn. Đây là nghĩa vụ, không phải tối ưu." },
              { t: "Canary và tự quay lui", why: "Lợi ích rõ và nên làm, nhưng là lựa chọn: không có ràng buộc bên ngoài nào." },
              { t: "Tách module Giá", why: "Đáng cân nhắc theo con số hoàn vốn. Không ai bắt buộc." },
              { t: "Tách microservice", why: "CPU đỉnh 35% nên lý do scale không đứng vững, và 60 ngày vượt cả quỹ." },
            ],
          },
          {
            kind: "number",
            q: "Canary tốn 15 ngày công, tránh được 3 sự cố, mỗi sự cố 6 ngày công. Quý đầu lãi bao nhiêu ngày công?",
            unit: "ngày công", answer: 3, tolerance: 0,
            why: "3 × 6 − 15 = 3 ngày trong quý đầu, và khoảng 18 ngày mỗi quý sau đó. Chưa tính khách hàng bị ảnh hưởng, thứ CTO quan tâm nhất.",
            traps: [
              { value: 18, why: "Đó là phần tiết kiệm, chưa trừ 15 ngày bỏ ra." },
              { value: 21, why: "Bạn tính cả 6 sự cố rồi trừ 15. Chỉ tránh được 3." },
            ],
          },
          {
            kind: "one",
            q: "Đã chọn .NET 10 (12) và canary (15), còn 18 ngày công. Làm gì với module Giá?",
            options: [
              { t: "Chỉ viết characterization test: 10 ngày, tiết kiệm khoảng 18 ngày trong quý, để dư 8 ngày", ok: true, why: "18 thay đổi × 1 ngày. Hoàn vốn trong quý, là bước bắt buộc trước khi tách, và còn 8 ngày cho nghỉ Tết và việc bất ngờ." },
              { t: "Làm trọn 25 ngày công và xin PO bớt một tính năng đã cam kết với khách", why: "Lãi hơn về dài hạn. Nhưng quý đầu tiên bạn cần giữ lời hứa trước khi xin đổi nó." },
              { t: "Bỏ qua, dành 18 ngày còn lại làm dashboard và dọn dẹp chung", why: "Bốn người dùng, không ai phàn nàn. Trong khi 18 thay đổi sắp đi qua chỗ chậm nhất." },
              { t: "Tách module luôn, bỏ phần test vì 15 ngày vừa vặn với quỹ còn lại", why: "Đổi cấu trúc một module tính tiền mà không có test. Bạn sẽ có thêm sự cố, và hết quỹ dự phòng." },
            ],
          },
          {
            kind: "one",
            q: "Gốc của chuyện giữa Sơn và Vy là gì?",
            options: [
              { t: "PR lớn và chờ lâu nuôi nhau: chờ lâu nên gộp, gộp nên không ai muốn đọc", ok: true, why: "Vy nói thẳng điều đó, và Sơn đang quá tải vì trực. Sửa cỡ PR và tải của Sơn thì vòng này đứt." },
              { t: "Sơn không chấp nhận AI nên cần được đào tạo lại về cách làm việc mới", why: "Đó là câu Sơn nói. Số liệu cho thấy PR 700 dòng và người trực 9 trên 13 tuần." },
              { t: "Vy chưa đủ năng lực và nên ngừng dùng AI cho tới khi vững hơn", why: "Vy nói không biết chia nhỏ. Đó là một kỹ năng dạy được trong một buổi." },
              { t: "Hai người không hợp tính, nên đổi người review cho nhau là xong", why: "Người review khác cũng gặp PR 700 dòng, và Sơn vẫn quá tải." },
            ],
          },
          {
            kind: "many",
            q: "Chọn các việc bạn làm trong hai tuần đầu, không tốn quỹ 45 ngày.",
            options: [
              { t: "Trả lời đề xuất của Sơn bằng văn bản: chưa làm, vì sao, và điều kiện nào thì xem lại", ok: true, why: "Sơn nói bốn lần không ai trả lời. Một lời từ chối có lý do tốt hơn im lặng." },
              { t: "Giới hạn PR 300 dòng cho cả team, bạn ngồi cùng Vy tách PR hiện tại", ok: true, why: "Áp cho mọi người nên không ai bị chỉ mặt, và Vy học được cách chia." },
              { t: "Chia lại lịch trực cho cả 6 người, Sơn viết hướng dẫn module Giá trong lúc trực cặp", ok: true, why: "Giảm tải cho Sơn và gỡ điểm lỗi duy nhất cùng lúc." },
              { t: "Công bố bảng xếp hạng số PR và số lỗi của từng người để tạo động lực", why: "Mọi người sẽ tối ưu cho bảng, và giấu lỗi." },
              { t: "Chuyển Sơn sang nhóm khác để giảm căng thẳng", why: "Bạn mất người duy nhất hiểu module Giá trước 18 thay đổi." },
            ],
          },
        ],
        debrief: "Vốn có 45 ngày, bạn dùng 37 và giữ 8. Việc bị từ chối cũng quan trọng như việc được chọn: microservice và dashboard cộng lại 70 ngày. Ba việc đáng giá nhất trong hai tuần đầu lại không tốn ngày công nào.",
      },
      {
        type: "write",
        title: "Kế hoạch quý 1, một trang",
        minutes: 65,
        brief: [
          "Người đọc là CTO (muốn ít sự cố, không muốn viết lại) và PO (muốn con số tin được, không rành kỹ thuật). Cả hai đọc cùng một trang.",
          "Dùng số của phần trước. Nói rõ cả việc **không** làm. Đừng nhắc chuyện cá nhân của Sơn và Vy trong tài liệu này.",
        ],
        template: raw`# Kế hoạch team Đơn hàng, quý 1/2027

## Mục tiêu
> Hai hoặc ba chỉ số: hiện nay bao nhiêu, cuối quý bao nhiêu.

## Quỹ thời gian
> Tổng bao nhiêu ngày công, chia thế nào. PO phải thấy 300 ngày của mình còn nguyên.

## Việc sẽ làm
> Mỗi dòng một việc: tốn bao nhiêu, được gì, xong khi nào.

## Việc không làm
> Ai đó đã đề xuất và sẽ hỏi. Nêu lý do và điều kiện xem lại.

## Rủi ro và điểm kiểm tra
> Điều gì có thể làm kế hoạch hỏng, và ngày nào ta nhìn lại.
`,
        rules: [
          { name: "Đủ năm mục", why: "Mỗi mục trả lời một câu mà CTO hoặc PO chắc chắn sẽ hỏi.", test: needSections(["mục tiêu", "quỹ thời gian", "việc sẽ làm", "việc không làm", "rủi ro và điểm kiểm tra"], 20) },
          { name: "Mục tiêu có số hiện nay và số cuối quý", why: "“Giảm sự cố” không kiểm được. Cần ít nhất hai cặp trước và sau.", test: needNumbers("mục tiêu", 4) },
          { name: "Quỹ thời gian cộng được", why: "Ghi tổng, phần tính năng, phần trực và phần còn lại, để ai cũng cộng lại được.", test: needNumbers("quỹ thời gian", 4) },
          { name: "Ba việc trở lên, việc nào cũng có thời hạn", why: "Mỗi dòng cần chi phí và ngày hoặc tuần xong.", test: needDates("việc sẽ làm", 3) },
          { name: "Nói rõ ít nhất hai việc không làm", why: "Không viết ra thì chúng quay lại giữa quý dưới dạng “tiện thể”.", test: needItems("việc không làm", 2) },
          { name: "Có ngày nhìn lại", why: "Một kế hoạch không có điểm kiểm tra sẽ chỉ được xem lại khi đã hỏng.", test: needDates("rủi ro và điểm kiểm tra", 1) },
          { name: "Dưới 550 từ", why: "Đề nói một trang. Phần dài hơn thì đặt ở tài liệu khác.", test: atMostWords(550) },
        ],
        rubric: [
          { name: "PO đọc được", levels: [
            { score: 0, text: "Canary, characterization test, LTS đứng một mình không giải thích." },
            { score: 1, text: "Có giải thích nhưng không nói ảnh hưởng thế nào tới tính năng đã hứa." },
            { score: 2, text: "Việc nào cũng nói bằng kết quả: ít khách gặp lỗi hơn, thay đổi giá nhanh hơn một ngày. Nói rõ 300 ngày tính năng giữ nguyên." },
          ] },
          { name: "Chỉ số chọn đúng", levels: [
            { score: 0, text: "Số PR, số dòng, hoặc phần trăm coverage." },
            { score: 1, text: "Đúng chỉ số nhưng mục tiêu không suy ra được từ việc sẽ làm." },
            { score: 2, text: "Sự cố do phát hành từ 6 còn khoảng 3, thay đổi ở Giá từ 4 còn 3 ngày, nối thẳng với từng việc." },
          ] },
          { name: "Từ chối có lý do", levels: [
            { score: 0, text: "Không nhắc, hoặc ghi “chưa phù hợp”." },
            { score: 1, text: "Có lý do nhưng không có điều kiện xem lại." },
            { score: 2, text: "Microservice: CPU đỉnh 35%, cần 60 ngày trong quỹ 45; xem lại khi CPU đỉnh vượt một ngưỡng cụ thể." },
          ] },
          { name: "Trung thực về rủi ro", levels: [
            { score: 0, text: "Không có rủi ro nào, hoặc rủi ro là “thiếu nhân lực”." },
            { score: 1, text: "Có rủi ro nhưng không nói sẽ bỏ gì khi nó xảy ra." },
            { score: 2, text: "Nêu quỹ dự phòng 8 ngày, Tết, và việc nào bị cắt trước nếu thiếu." },
          ] },
        ],
        model: raw`# Kế hoạch team Đơn hàng, quý 1/2027

## Mục tiêu
- Sự cố do phát hành: từ 6 vụ quý trước xuống còn 3 vụ.
- Thời gian làm một thay đổi về giá: từ trung bình 4 ngày xuống 3 ngày.
- Giao đủ tính năng đã cam kết. Quý trước hứa 12, giao 8.

## Quỹ thời gian
Team có 6 người, 13 tuần, tổng 390 ngày công.
- Tính năng đã hứa với khách: 300 ngày, giữ nguyên.
- Trực và hỗ trợ: 45 ngày.
- Cải thiện hệ thống: 37 ngày.
- Dự phòng: 8 ngày.

## Việc sẽ làm
- Nâng nền tảng lên .NET 10, tốn 12 ngày, xong tuần 4. Bản đang dùng hết hỗ trợ từ 10/11/2026 nên không còn bản vá bảo mật, và hợp đồng với hai khách lớn yêu cầu nền tảng còn được hỗ trợ.
- Phát hành từng phần: bản mới chỉ tới 5% khách trong 10 phút đầu, có lỗi thì tự quay về bản cũ. Tốn 15 ngày, xong tuần 8. Quý trước 4 lần phát hành hỏng với mọi khách, mỗi lần mất khoảng 50 phút.
- Viết bộ kiểm tra tự động cho phần tính giá, tốn 10 ngày, xong tuần 6. PO có 18 thay đổi đi qua đây trong quý; mỗi thay đổi nhanh hơn khoảng 1 ngày thì hoàn vốn ngay trong quý.

## Việc không làm
- Tách Giá và Kho thành service riêng. Cần 60 ngày, nhiều hơn toàn bộ quỹ cải thiện, trong khi máy chủ lúc cao điểm mới dùng 35%. Xem lại khi mức này vượt 70% trong hai tuần liền, hoặc khi có hai team cùng sửa hai phần đó.
- Tổ chức lại toàn bộ phần tính giá. Để sang quý 2, sau khi bộ kiểm tra đã chạy và ta biết con số 3 ngày có thật không.
- Làm lại dashboard nội bộ. Chỉ 4 người dùng và chưa ai gặp vấn đề.

## Rủi ro và điểm kiểm tra
- Tết và nghỉ phép có thể lấy nhiều hơn 8 ngày dự phòng. Khi đó ta lùi việc phát hành từng phần sang quý 2, không cắt tính năng và không lùi việc nâng nền tảng.
- Con số giảm 3 sự cố là ước lượng. Ngày 26/02 ta xem lại số sự cố và số ngày của các thay đổi về giá; nếu chưa nhúc nhích thì đổi hướng, không đợi hết quý.
- Mỗi thứ Sáu, PO nhận một dòng: tính năng nào xong, tính năng nào trễ, trễ bao lâu.
`,
        debrief: "Bản kế hoạch tốt khiến người đọc biết ngay mình được gì và không được gì. Dòng “việc không làm” và câu “cắt việc nào trước” là hai chỗ người ta ngại viết nhất, và cũng là hai chỗ cứu bạn vào tuần thứ tám.",
      },
    ],
  },
};
