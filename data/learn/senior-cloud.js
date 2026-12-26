const cs = String.raw;
const raw = String.raw;

export default {
  level: "senior",
  topic: "cloud",
  goal: "Trả lời bằng số bốn câu hỏi hay gặp trên cloud: cần bao nhiêu worker, tiền đi đâu, vì sao lần gọi đầu chậm, và khách ở xa mất thời gian ở đoạn nào. Viết được worker không sập vì một message hỏng.",
  before: [
    "Biết `async/await`, `SemaphoreSlim` và `CancellationToken`, học ở module Fresher · Async và Middle · Concurrency.",
    "Hiểu idempotency và giao hàng at-least-once, học ở module Middle · API và Senior · Hệ thống phân tán.",
    "Biết connection pool của database là gì, học ở module Middle · EF Core.",
  ],
  primer: {
    title: "Nền cần có: ba phép tính dùng cho cả module",
    sections: [
      {
        h: "Số việc đang dở = tốc độ × thời gian",
        p: [
          "Đây là định luật Little. Mỗi giây có 200 message, mỗi message mất 0,3 giây, thì lúc nào cũng có 200 × 0,3 = 60 message đang xử lý. Muốn xử lý kịp, tổng số chỗ (worker × số việc song song mỗi worker) phải từ 60 trở lên.",
          "Đảo công thức lại để tính năng lực: một worker chạy 10 việc song song, mỗi việc 0,3 giây, làm được 10 / 0,3 ≈ 33 việc mỗi giây.",
        ],
      },
      {
        h: "Thời gian xả hàng tồn dùng tốc độ ròng",
        p: [
          "Hàng tồn giảm theo **tốc độ xử lý trừ tốc độ tới**. Xử lý 100 message/giây trong khi 90 message/giây vẫn đổ vào thì chỉ xả được 10 mỗi giây. Quên phần đang đổ vào là lỗi tính hay gặp nhất.",
        ],
      },
      {
        h: "Một tầng chỉ chạy nhanh bằng chỗ hẹp nhất phía sau nó",
        p: [
          "Thêm worker, thêm pod, thêm region đều vô ích nếu phía sau là một database đã đầy, một đối tác giới hạn 60 lời gọi mỗi giây, hoặc nửa vòng trái đất cáp quang. Trước khi mở rộng tầng nào, hãy viết ra giới hạn của tầng kế tiếp.",
          "Số liệu giá trong các bài tập là **số dựng** để luyện tính. Giá thật thay đổi theo region và thời điểm, hãy tra bảng giá của nhà cung cấp.",
        ],
      },
    ],
  },

  lessons: {
    "s-cloud-cost": {
      can: "Đọc một bảng chi phí, chỉ ra khoản nào giải thích phần tăng, chọn thứ cắt trước và tính được số tiền tiết kiệm mà không đụng vào dự phòng.",
      master: ["M3", "M4"],
      minutes: 45,
      sections: [
        {
          h: "So phần tăng, đừng so phần lớn",
          p: [
            "Khoản lớn nhất trên hóa đơn thường là database, và nó lớn từ năm ngoái. Câu hỏi là khoản nào **tăng**. Đặt hai tháng cạnh nhau, trừ từng dòng, sắp theo chênh lệch. Thường hai hoặc ba dòng giải thích gần hết.",
            "Trừ đi phần tăng hợp lý trước. Traffic tăng 20% thì hóa đơn tăng khoảng 20% là bình thường. Chi phí trên một đơn hàng là thước đo tốt hơn tổng tiền: nó đứng yên khi hệ thống lớn lên khỏe mạnh.",
            "Việc này chỉ làm được khi tài nguyên có tag theo service, môi trường và người sở hữu. Tài nguyên không có tag chủ sở hữu là nơi tìm đầu tiên.",
          ],
        },
        {
          h: "Bốn thủ phạm quen mặt",
          table: {
            head: ["Triệu chứng", "Xác nhận bằng gì", "Cách xử lý"],
            rows: [
              ["Tiền log tăng vọt từ một ngày cụ thể", "Dung lượng log theo ngày, theo level, theo category", "Trả mức log về `Information`, lấy mẫu log của request thành công"],
              ["Tiền băng thông tăng mà số request không đổi", "Lưu lượng theo cặp region và theo service gọi", "Đưa hai bên về cùng region, nén, hoặc gửi ít hơn"],
              ["Tính tiền đều đặn mà không ai dùng", "Số request, số kết nối trong 30 ngày", "Tìm chủ, chụp snapshot, tắt, sau hai tuần mới xóa"],
              ["Số máy chỉ tăng, không giảm", "Lịch sử autoscale, CPU và RAM ở giờ cao điểm", "Hạ mức tối thiểu, thêm luật scale xuống"],
            ],
          },
        },
        {
          h: "Bỏ lãng phí trước, mua cam kết sau",
          p: [
            "Reserved instance và savings plan giảm giá để đổi lấy cam kết 1 hoặc 3 năm. Mua khi còn đang thừa máy là khóa luôn phần thừa trong một năm. Thứ tự đúng: bỏ thứ không dùng, chỉnh kích thước, chờ vài tuần cho ổn định, rồi mới cam kết cho **mức nền** chạy suốt ngày đêm.",
            "Cách nhẩm: cam kết giảm 40% thì chỉ có lợi khi máy chạy trên 60% số giờ. Tải chỉ bật ban ngày 8 trên 24 giờ, tức 33%, thì trả theo giờ vẫn rẻ hơn.",
          ],
        },
        {
          h: "Thứ trông thừa nhưng không được cắt",
          p: [
            "Replica dự phòng có CPU 2% trông y hệt tài nguyên bị bỏ quên. Nó rảnh vì đúng nhiệm vụ là chờ. Bản sao lưu, máy thứ hai của mỗi zone và chỗ trống để chịu mất một máy cũng vậy.",
            "Khi chỉnh kích thước, đừng nhìn CPU trung bình. Hãy tính lúc cao điểm **và mất một máy** thì các máy còn lại có chịu nổi không.",
          ],
        },
      ],
      fix: {
        title: "Khoản log: sửa ở cấu hình trước, sửa ở code sau",
        lang: "csharp",
        code: cs`// Trước: serialize cả đơn hàng cho mỗi request, rồi trả tiền để lưu
_log.LogDebug($"Checkout payload {JsonSerializer.Serialize(order)}");

// Bước 1, đổi cấu hình trong vài phút, đảo lại được:
//   Logging__LogLevel__Default=Information
//   Logging__LogLevel__Checkout.PayloadLogger=Warning

// Bước 2, sửa code để lần sau bật Debug cũng không đau
if (_log.IsEnabled(LogLevel.Debug))
    _log.LogDebug("Checkout {OrderId}, {Lines} dòng, tổng {Total}", order.Id, order.Lines.Count, order.Total);`,
        why: [
          "Chuỗi nội suy trong `LogDebug($\"…\")` vẫn được tạo dù mức Debug đang tắt, nên tắt log chỉ hết tiền lưu trữ, chưa hết tiền CPU.",
          "Ghi vài trường cần tìm kiếm thay cho cả payload. Payload còn hay chứa số điện thoại và địa chỉ, tức là dữ liệu cá nhân nằm sai chỗ.",
        ],
      },
      mistakes: [
        { wrong: "Thấy hóa đơn tăng là mua ngay savings plan 3 năm cho toàn bộ máy đang chạy.", right: "Cắt phần thừa, đo lại vài tuần, rồi cam kết cho mức nền. Phần dao động vẫn trả theo giờ." },
        { wrong: "Tắt replica dự phòng vì “CPU 2%, không ai dùng”.", right: "Hỏi thứ này bảo vệ khỏi sự cố nào. Muốn bỏ thì người chịu trách nhiệm về RTO phải ký, không phải người phụ trách hóa đơn." },
        { wrong: "Dọn xong là xong, ba tháng sau hóa đơn lại tăng.", right: "Đặt budget alert và cảnh báo bất thường theo ngày cho từng tag, gửi cho người sở hữu service đó." },
      ],
      followUp: "Máy spot bị thu hồi gần như không báo trước: Azure báo khoảng 30 giây, AWS báo 2 phút. Worker phải làm được bốn việc. Một, nhận tín hiệu dừng qua `CancellationToken` của `BackgroundService` rồi ngừng nhận message mới. Hai, việc đang làm phải ngắn hơn thời gian báo trước, hoặc chia thành bước nhỏ có lưu điểm tiếp tục (checkpoint). Ba, message chỉ được xác nhận sau khi ghi xong, để máy chết giữa chừng thì message tự quay lại hàng đợi. Bốn, xử lý idempotent, vì message đó sẽ chạy lần hai. Kiểm lại `HostOptions.ShutdownTimeout`: mặc định 30 giây của .NET dài bằng cả thời gian Azure cho bạn. Luôn giữ một ít worker trên máy thường, vì lúc cả region thiếu máy thì spot biến mất cùng lúc.",
      sources: [
        { t: "Azure Spot VM: báo trước 30 giây", u: "https://learn.microsoft.com/azure/virtual-machines/spot-vms" },
        { t: "EC2 Spot: báo trước 2 phút", u: "https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-instance-termination-notices.html" },
      ],
      practice: [
        {
          type: "steps",
          title: "Hóa đơn 11.700 USD của hệ thống đặt lịch khám",
          minutes: 25,
          brief: [
            "Hóa đơn tháng 6 là 5.700 USD, tháng 9 là 11.700 USD. Traffic tăng 20%. Bảng dưới đây lấy từ công cụ phân tích chi phí. Mọi con số là số dựng.",
            "Bạn có hai tuần để đưa hóa đơn về mức hợp lý mà không tăng rủi ro cho bệnh viện đang dùng.",
            "Chỉ đủ thời gian xem 5 trong 6 bằng chứng. Các ô số nhập không có dấu phân cách hàng nghìn, ví dụ `2500`.",
          ],
          code: {
            lang: "text",
            text: raw`Khoản mục                     Tháng 6   Tháng 9   (USD/tháng)
API đặt lịch (nhóm máy ảo)        900     1.800
Database chính                  3.200     3.200
Lưu và nạp log                    300     3.000
Băng thông giữa các region        200     1.400
Môi trường loadtest-07              0     1.100
Worker nhắc lịch khám             400       500
Sao lưu và replica dự phòng       500       500
IP, đĩa và khoản lẻ               200       200
Tổng                            5.700    11.700`,
          },
          budget: 5,
          evidence: [
            { id: "log", title: "Dung lượng log theo ngày", key: true, body: "Trước 12/7: 10 GB/ngày. Từ 12/7 tới nay: 100 GB/ngày.\n90 GB/ngày là level Debug, category Booking.PayloadLogger.\nGiá nạp và lưu: 1 USD/GB.\nGhi chú triển khai 12/7: “bật Debug để tìm lỗi trùng lịch”. Lỗi đã sửa ngày 14/7." },
            { id: "api", title: "Nhóm máy API: số máy và CPU", key: true, body: "Tháng 6: tối thiểu 4 máy. Ngày 20/7 đổi tối thiểu thành 8 máy cho chiến dịch khám sức khỏe tựu trường, tới giờ chưa đổi lại.\nMỗi máy 225 USD/tháng.\nHiện tại 8 máy: CPU trung bình 12%, giờ cao điểm 34%.\nQuy định vận hành: giờ cao điểm, dù mất một máy, CPU các máy còn lại không quá 60%." },
            { id: "net", title: "Băng thông theo service gọi", key: true, body: "Worker báo cáo mới, triển khai 2/8 ở region Tokyo, đọc 10.000 GB/tháng từ database ở Singapore.\nGiá giữa region: 0,12 USD/GB.\nKhông có lý do nghiệp vụ nào để chạy ở Tokyo: người triển khai chọn nhầm region mặc định." },
            { id: "lt", title: "Môi trường loadtest-07", key: true, body: "Tạo ngày 5/8. Không có tag chủ sở hữu.\nRequest trong 30 ngày qua: 0. Kết nối database: 0.\nGhi chú trong tài nguyên: “xóa sau khi test xong”." },
            { id: "db", title: "Database chính", body: "CPU giờ cao điểm 71%, p95 câu lệnh 18 ms, không đổi từ tháng 6.\nĐã mua cam kết 1 năm từ tháng 2." },
            { id: "bk", title: "Sao lưu và replica dự phòng", body: "Replica ở zone khác: CPU trung bình 2%, 0 truy vấn từ ứng dụng.\nLần diễn tập chuyển đổi gần nhất: tháng 5, đạt trong 40 giây." },
          ],
          steps: [
            {
              kind: "number", q: "Giả sử mọi chi phí đáng lẽ tăng đúng theo traffic. Bao nhiêu USD mỗi tháng của hóa đơn tháng 9 là phần chưa giải thích được?", unit: "USD/tháng", answer: 4860, tolerance: 5,
              why: "Mức hợp lý là 5.700 × 1,2 = 6.840. Phần chưa giải thích được là 11.700 − 6.840 = 4.860. Con số 6.840 cũng là đích hợp lý để báo với sếp, thay vì hứa “về lại 5.700”.",
              traps: [
                { value: 6000, tolerance: 5, why: "Đây là toàn bộ phần tăng. Traffic tăng 20% nên một phần của nó là chính đáng, phải trừ ra." },
                { value: 6840, tolerance: 5, why: "Đây là hóa đơn hợp lý của tháng 9. Câu hỏi là phần vượt quá mức đó." },
                { value: 9360, tolerance: 5, why: "Bạn lấy 11.700 × 0,8. Mức tăng 20% tính trên hóa đơn cũ, không tính trên hóa đơn mới." },
              ],
            },
            {
              kind: "one", q: "Bạn mở khoản nào ra xem đầu tiên để giải thích phần tăng?",
              options: [
                { t: "Lưu và nạp log", ok: true, why: "Tăng 2.700 trong tổng mức tăng 6.000, tức 45%. Một dòng giải thích gần một nửa." },
                { t: "Database chính, dòng lớn nhất", why: "Lớn nhất nhưng tăng 0 đồng. Tối ưu nó là một dự án khác, không trả lời câu hỏi vì sao hóa đơn tăng." },
                { t: "Nhóm máy API, vì traffic tăng", why: "Dòng này tăng 900. Đáng xem, nhưng chỉ giải thích 15% mức tăng." },
                { t: "loadtest-07, vì dễ tắt nhất", why: "Tăng 1.100, tức 18%. Dễ làm thật, nhưng câu hỏi là khoản nào giải thích được nhiều nhất." },
              ],
            },
            {
              kind: "number", q: "Trả mức log của category gây ra vấn đề về như trước ngày 12/7. Tiết kiệm bao nhiêu USD mỗi tháng (tính 30 ngày)?", unit: "USD/tháng", answer: 2700, tolerance: 5,
              why: "90 GB/ngày × 30 ngày × 1 USD/GB = 2.700. Log còn lại 10 GB/ngày, tức 300 USD, đúng bằng tháng 6. Hai con số khớp nhau là dấu hiệu bạn đã tìm đủ nguyên nhân của dòng này.",
              traps: [
                { value: 3000, tolerance: 5, why: "Đây là tắt hết log. Bạn vẫn cần 10 GB/ngày để điều tra sự cố." },
                { value: 90, tolerance: 1, why: "Đây là tiền của một ngày." },
                { value: 2430, tolerance: 5, why: "Bạn lấy 90% của phần tăng. 90 GB là con số tuyệt đối mỗi ngày, không phải tỷ lệ của phần tăng." },
              ],
            },
            {
              kind: "number", q: "Theo quy định vận hành trong bằng chứng, nhóm API cần tối thiểu bao nhiêu máy?", unit: "máy", answer: 6, tolerance: 0,
              why: "Tải giờ cao điểm là 8 × 34% = 272 “điểm phần trăm”. Để không vượt 60% cần 272 / 60 = 4,53, tức 5 máy còn sống. Cộng một máy được phép mất là 6. Kiểm lại: mất một máy, 5 máy còn lại chạy 54%. Tiết kiệm 2 × 225 = 450 USD.",
              traps: [
                { value: 5, why: "5 máy đủ khi không có gì hỏng. Quy định nói CPU không quá 60% kể cả lúc mất một máy." },
                { value: 4, why: "Quay về con số cũ nghe hợp lý, nhưng tải đã tăng. 4 máy chạy 68%, mất một máy thì ba máy còn lại chạy 91%." },
                { value: 3, why: "Có vẻ bạn dùng CPU trung bình 12%. Máy phải chịu được giờ cao điểm." },
                { value: 7, why: "Dư một máy. Tính lại: cần mấy máy còn sống để 272 điểm chia đều không quá 60%?" },
              ],
            },
            {
              kind: "order", q: "Xếp thứ tự làm trong hai tuần. Việc đảo lại được ngay và tiết kiệm nhiều đứng trước; việc phụ thuộc kết quả của việc khác đứng sau.",
              items: [
                { t: "Đưa mức log về Information bằng cấu hình", why: "Đổi cấu hình trong vài phút, đảo lại được, tiết kiệm nhiều nhất. Không có lý do gì để nó chờ việc khác." },
                { t: "Tìm chủ loadtest-07, chụp snapshot rồi tắt", why: "Không đụng production, nhưng phải hỏi chủ trước. Tiết kiệm ít hơn khoản log." },
                { t: "Hạ mức tối thiểu của API, theo dõi qua một tuần cao điểm", why: "Đụng vào production nên làm sau các việc không rủi ro, và cần một tuần quan sát mới biết con số nền." },
                { t: "Mua cam kết 1 năm cho số máy API chạy suốt ngày đêm", why: "Cam kết dựa trên số máy đã chỉnh đúng. Mua trước khi chỉnh là trả tiền một năm cho phần thừa." },
              ],
              why: "Log và loadtest cho 3.800 USD mỗi tháng trong ngày đầu tiên mà không đụng tới người dùng. Cam kết đứng cuối vì nó là việc duy nhất không đảo lại được.",
            },
            {
              kind: "one", q: "Trong cuộc họp có bốn đề xuất cắt thêm. Đề xuất nào bạn từ chối?",
              options: [
                { t: "Tắt replica ở zone khác, CPU chỉ 2%, bớt được tiền", ok: true, why: "Replica này là lý do cuộc diễn tập tháng 5 chuyển đổi xong trong 40 giây. Bỏ nó là đổi vài trăm USD lấy hàng giờ khôi phục từ bản sao lưu." },
                { t: "Dời worker báo cáo về Singapore, cùng region với database", why: "Nên làm: tiết kiệm 10.000 × 0,12 = 1.200 USD/tháng và báo cáo còn chạy nhanh hơn." },
                { t: "Giữ log chi tiết 30 ngày, sau đó chuyển sang kho lưu trữ rẻ", why: "Hợp lý nếu thời hạn giữ log theo quy định vẫn được đáp ứng ở kho rẻ." },
                { t: "Xóa địa chỉ IP và đĩa không gắn vào máy nào", why: "Dọn được, chỉ cần chụp snapshot đĩa trước khi xóa." },
              ],
            },
            {
              kind: "number", q: "Làm cả bốn việc: log, loadtest-07, nhóm API và dời worker báo cáo. Hóa đơn mới là bao nhiêu USD mỗi tháng?", unit: "USD/tháng", answer: 6250, tolerance: 5,
              why: "11.700 − 2.700 − 1.100 − 450 − 1.200 = 6.250. Thấp hơn mức hợp lý 6.840, vì nhóm API và worker cũ được chỉnh lại. Bạn trình bày được từng khoản với bằng chứng đi kèm.",
              traps: [
                { value: 5450, tolerance: 5, why: "Đây là số tiền tiết kiệm được. Câu hỏi là hóa đơn còn lại." },
                { value: 5800, tolerance: 5, why: "Bạn tính API về lại 4 máy. Con số đúng theo quy định vận hành cao hơn." },
                { value: 7450, tolerance: 5, why: "Còn thiếu 1.200 USD của băng thông giữa hai region." },
                { value: 6700, tolerance: 5, why: "Còn thiếu phần của nhóm máy API." },
              ],
            },
          ],
          debrief: "Bài này không cần thủ thuật nào của nhà cung cấp cloud. Chỉ có ba thao tác: trừ hai tháng cho nhau, tìm ngày bắt đầu tăng, và tìm thay đổi xảy ra đúng ngày đó. Phần khó là từ chối cắt những thứ rảnh rỗi có chủ đích.",
        },
      ],
      recall: [
        {
          q: "Một nhóm máy chỉ chạy từ 8h tới 18h, năm ngày mỗi tuần. Cam kết 1 năm giảm 40% nhưng tính tiền suốt 24/7. Có nên mua không?",
          options: [
            { t: "Không, máy chỉ chạy khoảng 30% số giờ", ok: true, why: "50 trên 168 giờ mỗi tuần là 30%. Cam kết giảm 40% chỉ có lợi khi chạy trên 60% số giờ." },
            { t: "Có, vì giảm 40% luôn rẻ hơn trả theo giờ", why: "Bạn trả 60% giá cho cả 168 giờ, tức tương đương 100,8 giờ, trong khi chỉ dùng 50 giờ." },
            { t: "Có, nếu mua hẳn 3 năm để được giảm nhiều hơn", why: "Giảm sâu hơn cũng khó bù khi hai phần ba thời gian máy tắt, mà còn bị khóa lâu hơn." },
            { t: "Không, vì cam kết chỉ áp dụng cho database", why: "Cam kết áp dụng cho cả máy tính toán. Lý do nằm ở tỷ lệ thời gian sử dụng." },
          ],
        },
        {
          q: "Chi phí trên mỗi đơn hàng đứng yên trong khi tổng hóa đơn tăng 50%. Kết luận nào hợp lý nhất?",
          options: [
            { t: "Hệ thống lớn lên cùng kinh doanh, chưa có dấu hiệu lãng phí mới", ok: true, why: "Tổng tiền tăng vì số đơn tăng. Có thể vẫn còn chỗ tối ưu, nhưng không có gì bất thường cần chữa gấp." },
            { t: "Có tài nguyên bị bỏ quên, cần rà lại tag ngay trong tuần", why: "Tài nguyên bỏ quên tính tiền mà không tạo đơn hàng, nên chi phí trên mỗi đơn sẽ tăng." },
            { t: "Autoscale không scale xuống sau giờ cao điểm", why: "Máy thừa cũng làm chi phí trên mỗi đơn tăng. Ở đây nó đứng yên." },
            { t: "Phải mua cam kết ngay để kéo tổng chi phí xuống", why: "Có thể nên mua, nhưng số liệu này chưa nói gì về mức nền ổn định hay tỷ lệ sử dụng." },
          ],
        },
      ],
    },

    "s-geo-latency": {
      can: "Dựng ngân sách độ trễ cho một trang từ RTT và số vòng gọi, rồi chọn cách sửa rẻ nhất đạt mục tiêu, trước khi nghĩ tới mở region mới.",
      master: ["M3"],
      minutes: 40,
      sections: [
        {
          h: "RTT là phần không tối ưu được",
          p: [
            "RTT (round-trip time) là thời gian một gói tin đi tới server rồi quay lại. Ánh sáng trong cáp quang đi khoảng 200.000 km mỗi giây, nên cứ 1.000 km tốn chừng 10 ms cho một vòng. Đường thẳng từ Frankfurt tới Singapore khoảng 10.000 km, tức không thể dưới 100 ms.",
            "Cáp thật đi vòng. Số đo trung vị Microsoft công bố giữa region Germany West Central và Southeast Asia là 166 ms. Người dùng cuối còn cộng thêm mạng nhà hoặc sóng di động.",
          ],
        },
        {
          h: "Công thức của một trang",
          p: [
            "Thời gian ≈ (số vòng bắt tay + số vòng gọi **nối tiếp**) × RTT + thời gian server + thời gian vẽ.",
            "Mở một kết nối HTTPS mới tốn 1 vòng cho TCP và 1 vòng cho TLS 1.3, hoặc 2 vòng với TLS 1.2. Sau đó mỗi API phải chờ API trước là thêm một vòng. Các API gọi song song chỉ tính một vòng, và lấy thời gian server của API **chậm nhất** trong nhóm.",
            "Ví dụ với RTT 166 ms: 14 API nối tiếp là 14 × 166 = 2,3 giây chỉ để tín hiệu đi lại. Trong nước, RTT 15 ms, cùng trang đó chỉ mất 0,2 giây nên không ai để ý.",
          ],
        },
        {
          h: "Bốn cách sửa và cách nào chạm vào phần nào",
          table: {
            head: ["Cách", "Giảm được gì", "Không giảm được gì", "Cái giá"],
            rows: [
              ["Gọi song song", "Số vòng của các API độc lập", "Các API phụ thuộc nhau", "Sửa frontend"],
              ["Gộp thành một API cho màn hình (BFF)", "Còn đúng một vòng cho dữ liệu", "Vòng bắt tay, vòng cuối cùng", "Thêm một endpoint phải bảo trì"],
              ["CDN hoặc edge gần người dùng", "Bắt tay kết thúc ở gần, file tĩnh và response cache được", "API động vẫn phải về region gốc", "Tiền tháng, quy tắc cache"],
              ["Thêm region có dữ liệu", "Cả vòng đọc", "Vòng ghi, nếu nơi ghi vẫn ở region cũ", "Gần gấp đôi hạ tầng, dữ liệu trễ, pháp lý"],
            ],
          },
        },
        {
          h: "Đặt API gần người dùng mà để database ở xa",
          p: [
            "Đây là sai lầm tốn tiền nhất. API chạy ở châu Âu, mỗi request chạy 8 câu SQL nối tiếp về Singapore, tức 8 vòng xuyên lục địa thay cho 1. Trang chậm hơn trước.",
            "Quy tắc: phần nói chuyện nhiều với nhau phải ở cạnh nhau. Muốn đưa API ra xa thì dữ liệu nó đọc phải đi cùng.",
          ],
        },
        {
          h: "Ràng buộc ngoài kỹ thuật",
          p: [
            "GDPR **không** bắt mọi dữ liệu phải nằm trong EU. Nó ràng buộc việc chuyển dữ liệu cá nhân ra ngoài khu vực kinh tế châu Âu: phải có cơ sở như quyết định công nhận tương đương hoặc điều khoản hợp đồng mẫu. Một số ngành và khách hàng lớn thì có yêu cầu lưu tại chỗ trong hợp đồng.",
            "Vì vậy phải hỏi bộ phận pháp lý trước khi bật replica, không phải sau. Đo bằng RUM (số đo từ trình duyệt thật) theo từng nước, vì số đo từ văn phòng ở Việt Nam không nói gì về khách ở Đức.",
          ],
        },
      ],
      fix: {
        title: "Gộp 14 lời gọi thành một endpoint cho màn hình",
        code: cs`// Trước: trình duyệt gọi 14 API nối tiếp, mỗi API một vòng Đức - Singapore

// Sau: các lời gọi nội bộ chạy trong cùng region, mỗi vòng khoảng 1 ms
app.MapGet("/screens/order/{id:guid}", async (Guid id, IOrders orders, IPayments pay, IShipping ship, CancellationToken ct) =>
{
    // Chặng 1: thứ mà các phần khác cần tới
    var order = await orders.GetAsync(id, ct);
    if (order is null) return Results.NotFound();

    // Chặng 2: những phần độc lập chạy cùng lúc
    var payment = pay.ForOrderAsync(id, ct);
    var shipment = ship.TrackAsync(order.ShipmentId, ct);
    await Task.WhenAll(payment, shipment);

    return Results.Ok(new OrderScreen(order, await payment, await shipment));
});`,
        why: [
          "14 vòng xuyên lục địa thành 1. Độ trễ còn lại chủ yếu là một RTT cộng thời gian server.",
          "Phần phụ như gợi ý sản phẩm nên có timeout riêng và được phép thiếu, để một service chậm không kéo cả màn hình.",
        ],
      },
      mistakes: [
        { wrong: "Nâng cấu hình server vì khách ở xa kêu chậm.", right: "Tách thời gian ra: RTT × số vòng là bao nhiêu, server là bao nhiêu. Server mất 300 ms trong 3 giây thì có nhanh gấp đôi cũng chỉ bớt 150 ms." },
        { wrong: "Gọi song song tất cả API, kể cả những cái cần kết quả của nhau.", right: "Vẽ thứ tự phụ thuộc trước. Số vòng tối thiểu bằng độ dài chuỗi phụ thuộc dài nhất; muốn ngắn hơn nữa thì gộp ở server." },
      ],
      followUp: "Đơn được ghi ở nơi giữ dữ liệu phải đúng tuyệt đối, ở đây là tồn kho, tức region Singapore. Mỗi mẩu dữ liệu chỉ nên có một nơi ghi. Cho cả hai region cùng ghi tồn kho thì hai khách ở hai nơi mua được cùng một món cuối cùng, và bạn phải viết luật hòa giải. Lần đặt hàng tốn thêm một RTT, khoảng 170 ms, là chấp nhận được vì khách chỉ bấm một lần. Cái phải tránh là 10 lần gọi xuyên lục địa trong một lần đặt. Phần đọc như danh mục, đơn cũ thì phục vụ từ replica châu Âu, và màn hình xác nhận ngay sau khi đặt phải đọc từ nơi ghi hoặc dùng luôn kết quả trả về, vì replica có thể trễ. Thông tin cá nhân của khách EU có thể nằm ở region EU, còn Singapore chỉ nhận mã khách và những gì cần để giao hàng.",
      sources: [
        { t: "Số đo RTT giữa các region Azure", u: "https://learn.microsoft.com/azure/networking/azure-network-latency" },
      ],
      practice: [
        {
          type: "steps",
          title: "Khách Pháp mở chi tiết đặt phòng",
          minutes: 25,
          brief: [
            "Hệ thống đặt phòng chạy ở Singapore. Khách ở Paris dùng trình duyệt trên máy tính có RTT 180 ms, dùng di động là 260 ms. Mục tiêu: trang hiện đủ trong **1.200 ms ở cả hai loại mạng**.",
            "Dưới đây là chuỗi lời gọi của trang với một kết nối mới. Cột bên phải là thời gian server xử lý, đã gồm database.",
            "Các bước tính dùng RTT 180 ms, trừ khi đề nói khác. Mỗi API chỉ được gọi khi những thứ nó cần đã có.",
          ],
          code: {
            lang: "text",
            text: raw`Bước                            Cần có trước      Server (ms)
TCP + TLS 1.3                   -                 2 vòng, 0
GET /session                    kết nối           20
GET /bookings/{id}              session           60
GET /rooms/{roomId}             booking           40
GET /payments?booking={id}      booking           90
GET /policies/{hotelId}         booking           30
GET /reviews/{hotelId}          booking           50
Trình duyệt vẽ trang            mọi API           150

Hiện tại frontend gọi cả 6 API nối tiếp nhau.`,
          },
          steps: [
            {
              kind: "number", q: "Trang hiện tại mất bao nhiêu ms?", unit: "ms", answer: 1880, tolerance: 5,
              why: "(2 vòng bắt tay + 6 API) × 180 = 1.440. Server 20 + 60 + 40 + 90 + 30 + 50 = 290. Vẽ 150. Tổng 1.880 ms. Tín hiệu đi lại chiếm 77%, nên tối ưu câu SQL gần như không giúp được gì.",
              traps: [
                { value: 1520, tolerance: 5, why: "Bạn quên hai vòng bắt tay TCP và TLS của kết nối mới." },
                { value: 980, tolerance: 5, why: "Bạn tính một vòng cho cả 6 API. Chúng đang được gọi nối tiếp, mỗi cái một vòng." },
                { value: 1730, tolerance: 5, why: "Thiếu 150 ms trình duyệt vẽ trang." },
                { value: 440, tolerance: 5, why: "Đây mới là phần server và trình duyệt. Tín hiệu còn phải đi lại 8 vòng." },
              ],
            },
            {
              kind: "number", q: "Frontend gọi song song mọi thứ có thể song song. Trang mất bao nhiêu ms?", unit: "ms", answer: 1220, tolerance: 5,
              why: "Còn 3 chặng: session, booking, rồi 4 API cùng lúc. (2 + 3) × 180 = 900. Server 20 + 60 + 90 (API chậm nhất trong nhóm) = 170. Vẽ 150. Tổng 1.220 ms: tiết kiệm 660 ms mà vẫn trượt mục tiêu 20 ms.",
              traps: [
                { value: 1340, tolerance: 5, why: "Số vòng đúng rồi. Nhưng khi 4 API chạy cùng lúc, bạn chỉ chờ cái chậm nhất, không cộng cả bốn." },
                { value: 780, tolerance: 5, why: "Bạn gọi cả 6 API cùng lúc. `/rooms` cần `roomId` từ booking, và mọi API cần session." },
                { value: 860, tolerance: 5, why: "Con số này ứng với một vòng dữ liệu duy nhất. Từ trình duyệt vẫn còn chuỗi phụ thuộc ba chặng." },
                { value: 1040, tolerance: 5, why: "Bạn tính thiếu một chặng. Đếm lại: session, rồi booking, rồi nhóm bốn API." },
              ],
            },
            {
              kind: "number", q: "Thay bằng một endpoint gộp đặt ở Singapore. Bên trong vẫn giữ thứ tự phụ thuộc và chạy song song, bỏ qua độ trễ nội bộ. Trang mất bao nhiêu ms?", unit: "ms", answer: 860, tolerance: 5,
              why: "(2 vòng bắt tay + 1 vòng dữ liệu) × 180 = 540. Server vẫn là 170 vì chuỗi phụ thuộc không đổi, chỉ chuyển vào trong region. Vẽ 150. Tổng 860 ms.",
              traps: [
                { value: 500, tolerance: 5, why: "Bạn quên bắt tay. Endpoint gộp vẫn cần một kết nối mới." },
                { value: 980, tolerance: 5, why: "Server không phải cộng cả 290. Bên trong endpoint gộp, 4 lời gọi cuối vẫn chạy song song." },
                { value: 690, tolerance: 5, why: "Thiếu 170 ms server. Công việc của server không biến mất khi gộp API." },
              ],
            },
            {
              kind: "number", q: "Endpoint gộp ở Singapore, khách dùng di động RTT 260 ms. Trang mất bao nhiêu ms?", unit: "ms", answer: 1100, tolerance: 5,
              why: "3 × 260 + 170 + 150 = 1.100 ms, vẫn trong mục tiêu 1.200. Còn cách gọi song song từ trình duyệt thì (2 + 3) × 260 + 320 = 1.620 ms. Càng ít vòng thì mạng chậm càng ít đau.",
              traps: [
                { value: 940, tolerance: 5, why: "Bạn chỉ đổi RTT của vòng dữ liệu. Hai vòng bắt tay cũng đi trên mạng di động." },
                { value: 1620, tolerance: 5, why: "Đây là phương án gọi song song từ trình duyệt, còn 5 vòng." },
                { value: 860, tolerance: 5, why: "Đây là kết quả với RTT 180 ms." },
              ],
            },
            {
              kind: "number", q: "Một đồng nghiệp muốn chạy chính endpoint gộp đó ở Paris (RTT tới khách 10 ms), database vẫn ở Singapore. Endpoint chạy 5 câu SQL nối tiếp, 170 ms server không đổi. Trang mất bao nhiêu ms?", unit: "ms", answer: 1250, tolerance: 5,
              why: "Khách tới Paris: 3 × 10 = 30. Từ Paris về Singapore: 5 câu SQL × 180 = 900. Server 170, vẽ 150. Tổng 1.250 ms, chậm hơn 390 ms so với để ở Singapore. API đã rời xa thứ mà nó nói chuyện nhiều nhất.",
              traps: [
                { value: 350, tolerance: 5, why: "Bạn quên rằng mỗi câu SQL giờ phải đi Paris - Singapore và quay lại." },
                { value: 530, tolerance: 5, why: "Bạn tính một vòng cho cả 5 câu SQL. Chúng chạy nối tiếp, mỗi câu một vòng." },
                { value: 1760, tolerance: 5, why: "Hai vòng bắt tay và vòng dữ liệu của khách giờ chỉ đi tới Paris, 10 ms mỗi vòng." },
              ],
            },
            {
              kind: "one", q: "Bạn chọn làm gì trong sprint này? Chi phí là số dựng.",
              options: [
                { t: "Endpoint gộp ở Singapore: 2 tuần, không thêm tiền hằng tháng", ok: true, why: "Đạt 860 ms trên máy tính và 1.100 ms trên di động. Rẻ nhất trong các phương án đạt mục tiêu ở cả hai mạng, và mọi cách làm sau này đều dùng lại được." },
                { t: "Gọi song song từ trình duyệt: 3 ngày, không thêm tiền", why: "1.220 ms trên máy tính và 1.620 ms trên di động, cả hai đều trượt. Nên làm nhanh như bước tạm, nhưng chưa đủ." },
                { t: "CDN kết thúc TLS gần Paris, giữ nguyên frontend: 2 ngày, 300 USD/tháng", why: "Bắt tay còn 20 ms, nhưng 6 API nối tiếp vẫn đi 6 vòng: 20 + 6 × 180 + 290 + 150 = 1.540 ms." },
                { t: "Region mới ở Paris có đủ dữ liệu: 3 tháng, 6.500 USD/tháng", why: "Nhanh nhất cho phần đọc, nhưng đắt, chậm có, và kéo theo câu hỏi pháp lý lẫn nơi ghi. Chưa cần khi cách rẻ hơn đã đạt mục tiêu." },
              ],
            },
            {
              kind: "many", q: "Sáu tháng sau, công ty vẫn quyết định đặt bản sao dữ liệu ở Paris. Những điều nào phải làm rõ trước khi bật sao chép?",
              options: [
                { t: "Trường nào là dữ liệu cá nhân, và cơ sở pháp lý cho việc chuyển qua lại giữa EU và Singapore", ok: true, why: "Đây là câu hỏi của GDPR về chuyển dữ liệu ra ngoài khu vực. Trả lời xong mới biết bảng nào được sao chép." },
                { t: "Khi khách yêu cầu xóa dữ liệu, lệnh xóa đi tới mọi bản sao và bản sao lưu bằng cách nào", ok: true, why: "Thêm một bản sao là thêm một nơi phải xóa. Không thiết kế trước thì sau này rất khó lần ra." },
                { t: "Đặt phòng được ghi ở đâu, và màn hình nào chấp nhận đọc dữ liệu trễ vài giây", ok: true, why: "Khách vừa đặt xong mà replica chưa có thì trang báo “không tìm thấy”. Phải quyết trước từng màn hình." },
                { t: "Cách dời toàn bộ dữ liệu khách EU ra khỏi Singapore, vì GDPR cấm lưu ngoài EU", why: "GDPR không cấm. Nó đòi cơ sở hợp lệ và biện pháp bảo vệ khi chuyển ra ngoài. Hiểu sai chỗ này dẫn tới một dự án di dời không cần thiết." },
                { t: "Không cần hỏi pháp lý nếu đĩa ở cả hai region đều đã mã hóa", why: "Mã hóa là biện pháp bảo vệ. Dữ liệu cá nhân đã mã hóa mà bạn giữ khóa thì vẫn là dữ liệu cá nhân." },
              ],
            },
          ],
          debrief: "Cả bài chỉ dùng một công thức. Lần tới có người nói “khách ở xa bị chậm”, hãy hỏi ba số: RTT bao nhiêu, mấy vòng nối tiếp, server mất bao lâu. Ba số đó đủ để loại phần lớn phương án đắt tiền trong năm phút.",
        },
      ],
      recall: [
        {
          q: "Trang có RTT 200 ms và 4 API nối tiếp, mỗi API server mất 100 ms, kết nối đã mở sẵn. Cách nào giảm nhiều thời gian nhất?",
          options: [
            { t: "Gộp 4 API thành 1, bên trong vẫn chạy nối tiếp", ok: true, why: "Bớt 3 vòng, tức 600 ms. Server vẫn 400 ms. Từ 1.200 còn 600 ms." },
            { t: "Tối ưu server để mỗi API chỉ còn mất 50 ms", why: "Bớt 4 × 50 = 200 ms. Tốn nhiều công mà chỉ còn 1.000 ms." },
            { t: "Tăng gấp đôi số máy chủ API", why: "Thêm máy giúp chịu nhiều người hơn. Một request đơn lẻ vẫn đi bấy nhiêu vòng." },
            { t: "Chuyển từ TLS 1.2 sang TLS 1.3", why: "Bớt một vòng bắt tay, nhưng chỉ khi mở kết nối mới. Ở đây kết nối đã mở sẵn." },
          ],
        },
        {
          q: "Sau khi thêm read replica ở Frankfurt, khách Đức xem danh mục nhanh hẳn, nhưng bấm “Đặt hàng” xong lại thấy “Không tìm thấy đơn”. Vì sao?",
          options: [
            { t: "Trang xác nhận đọc từ replica trước khi đơn kịp sao chép tới", ok: true, why: "Sao chép giữa region là bất đồng bộ. Đọc lại thứ mình vừa ghi thì phải đọc ở nơi ghi, hoặc dùng luôn dữ liệu trả về từ lệnh ghi." },
            { t: "Replica chỉ đọc nên đơn hàng bị mất khi ghi vào Frankfurt", why: "Lệnh ghi vào replica chỉ đọc sẽ báo lỗi ngay, khách không thấy màn hình xác nhận." },
            { t: "CDN đã cache trang danh mục quá lâu", why: "Trang danh mục chạy đúng. Lỗi nằm ở việc đọc lại đơn vừa tạo." },
            { t: "RTT tới Singapore quá cao nên giao dịch bị hủy", why: "170 ms không làm hủy giao dịch. Đơn đã được ghi, chỉ là chưa xuất hiện ở replica." },
          ],
        },
      ],
    },

    "s-cold-start": {
      can: "Đọc timeline của một lần khởi động nguội, tính từng cách sửa bớt được bao nhiêu ms, và chọn cách rẻ nhất vẫn nằm trong timeout của đối tác.",
      master: ["M3", "M4"],
      minutes: 40,
      sections: [
        {
          h: "Bốn đoạn của một lần khởi động nguội",
          table: {
            head: ["Đoạn", "Ai quyết định", "Đòn bẩy"],
            rows: [
              ["Nền tảng cấp máy, tải gói triển khai", "Nhà cung cấp, bạn chỉ quyết định độ lớn của gói", "Gói nhỏ, trimming, giữ sẵn instance ấm"],
              ["Khởi động runtime .NET", "Gần như cố định", "Snapshot (SnapStart), Native AOT"],
              ["JIT biên dịch code chạy lần đầu", "Lượng code chạm tới lúc khởi động", "ReadyToRun, Native AOT, bớt thư viện"],
              ["Khởi tạo của ứng dụng: DI, cấu hình, kết nối, tải dữ liệu", "Bạn", "Khởi tạo lười, bỏ I/O khỏi startup"],
            ],
          },
          after: ["Đoạn cuối thường dài nhất và rẻ nhất để sửa. Đo trước đã: ghi mốc thời gian đầu `Main`, sau khi dựng xong host, và lúc trả response đầu tiên."],
        },
        {
          h: "ReadyToRun và Native AOT",
          p: [
            "**ReadyToRun** biên dịch sẵn phần lớn code vào file dll. Runtime vẫn đầy đủ, reflection vẫn chạy, JIT vẫn tối ưu lại những method nóng. Đổi lại gói triển khai to hơn. Đây là lựa chọn ít rủi ro: một dòng `<PublishReadyToRun>true</PublishReadyToRun>` trong csproj.",
            "**Native AOT** biên dịch toàn bộ thành mã máy, không còn JIT, khởi động rất nhanh. Đổi lại không sinh code lúc chạy, reflection bị giới hạn, và mọi thư viện phải tương thích.",
          ],
        },
        {
          h: "Giữ sẵn hoặc chụp sẵn",
          p: [
            "**Giữ instance ấm**: always-ready trên Azure Functions Flex Consumption hoặc Premium, provisioned concurrency trên Lambda. Hết cold start cho số instance đã giữ, và trả tiền cả lúc không có request. Request vượt quá số đã giữ thì vẫn gặp khởi động nguội.",
            "**Lambda SnapStart** (hỗ trợ .NET 8 trở lên): Lambda chạy phần khởi tạo khi bạn publish version, chụp lại bộ nhớ, rồi khôi phục từ ảnh chụp. Chỉ dùng được với version đã publish, không dùng chung với provisioned concurrency. Với .NET, bạn trả thêm tiền lưu ảnh và tiền mỗi lần khôi phục; Java thì miễn phí khoản này.",
            "Ảnh chụp có bẫy: kết nối đã mở có thể chết khi khôi phục, và giá trị ngẫu nhiên sinh lúc khởi tạo sẽ giống nhau ở mọi instance. AWS cũng ghi rõ function ít được gọi có thể không cải thiện như mong đợi.",
          ],
        },
        {
          h: "Azure Functions: hai việc phải biết ở cuối 2026",
          p: [
            "Mô hình **in-process** hết hỗ trợ ngày 2026-11-10. Dùng **isolated worker**: function của bạn chạy ở process .NET riêng cạnh process host, nên tự chọn được phiên bản .NET và tự quản lý DI.",
            "Gói Consumption cũ giờ là gói kế thừa. Microsoft khuyên dùng Flex Consumption, gói này có tùy chọn always-ready, mặc định bằng 0.",
          ],
        },
        {
          h: "Webhook: nhận nhanh rồi làm sau",
          p: [
            "Đối tác chỉ cần biết bạn **đã nhận**. Endpoint webhook nên làm ba việc: kiểm chữ ký, ghi sự kiện vào hàng đợi bền, trả 2xx. Việc nặng để worker làm.",
            "Dù nhanh đến đâu, đối tác vẫn sẽ gửi lại: mạng có thể rớt đúng lúc bạn trả lời. Khóa theo mã sự kiện của đối tác để lần gửi thứ hai không tạo thêm gì.",
          ],
        },
      ],
      fix: {
        title: "Dời I/O ra khỏi startup",
        code: cs`// Trước: mọi lần khởi động nguội đều chờ database, dù webhook không cần danh mục
var builder = FunctionsApplication.CreateBuilder(args);
var catalog = await Catalog.LoadAllAsync(connectionString);   // 1,6 giây
builder.Services.AddSingleton(catalog);

// Sau: chỉ tải khi có người cần, và chỉ tải một lần
builder.Services.AddSingleton(new Lazy<Task<Catalog>>(() => Catalog.LoadAllAsync(connectionString)));

// Dùng SnapStart thì mở lại kết nối sau khi khôi phục từ ảnh chụp
Amazon.Lambda.Core.SnapshotRestore.RegisterAfterRestore(async () => await db.ReconnectAsync());`,
        why: [
          "`Lazy<Task<T>>` đảm bảo hai request đầu tiên tới cùng lúc vẫn chỉ tải một lần. Nếu lần tải đó lỗi thì lỗi cũng được giữ lại, nên với dữ liệu quan trọng hãy cho phép thử lại.",
          "Hai đoạn cuối thuộc hai nền tảng khác nhau (Azure Functions và Lambda), đặt cạnh nhau để so sánh, không dùng chung trong một project.",
        ],
      },
      mistakes: [
        { wrong: "Đặt một job gọi vào function mỗi 5 phút để giữ ấm.", right: "Cách này chỉ giữ được một instance và không có gì đảm bảo. Hai request tới cùng lúc là một cái gặp khởi động nguội. Cần chắc chắn thì trả tiền cho always-ready." },
        { wrong: "Bật Native AOT cho một dự án dùng EF Core rồi sửa dần các cảnh báo.", right: "Tài liệu EF Core vẫn ghi hỗ trợ Native AOT là thử nghiệm, chưa dùng cho production. Tách function nhỏ không dùng EF ra mà AOT, hoặc dừng ở ReadyToRun." },
        { wrong: "Tăng timeout phía mình lên 30 giây.", right: "Đồng hồ đang chạy ở phía đối tác. Bạn chỉ chỉnh được phần thời gian của mình." },
      ],
      followUp: "Native AOT không có JIT nên không sinh code lúc chạy: `Reflection.Emit`, dynamic proxy và nạp assembly động đều không dùng được. Reflection chỉ thấy những kiểu mà trình biên dịch biết trước, phần còn lại bị cắt khỏi file. `System.Text.Json` phải dùng source generator (`JsonSerializerContext`); Newtonsoft.Json dựa vào reflection nên không hợp. EF Core có chế độ biên dịch sẵn truy vấn, nhưng tài liệu ghi rõ là thử nghiệm và truy vấn ghép động chưa được hỗ trợ. Cách đánh giá: publish thử với `PublishAot`, đếm cảnh báo trim và AOT, rồi chạy bộ integration test trên **bản đã publish**, vì lỗi chỉ lộ ra lúc chạy. Nên chuyển khi function nhỏ, ít thư viện, và số đo cho thấy JIT cùng runtime chiếm phần lớn thời gian. Nếu phần lớn là I/O của bạn thì AOT không giúp gì.",
      sources: [
        { t: "Lambda SnapStart", u: "https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html" },
        { t: "Các gói chạy Azure Functions", u: "https://learn.microsoft.com/azure/azure-functions/functions-scale" },
        { t: "EF Core và Native AOT (thử nghiệm)", u: "https://learn.microsoft.com/ef/core/performance/nativeaot-and-precompiled-queries" },
      ],
      practice: [
        {
          type: "steps",
          title: "Webhook vận đơn luôn quá 3 giây",
          minutes: 22,
          brief: [
            "Hãng vận chuyển gọi webhook báo trạng thái giao hàng. Họ chờ tối đa **3 giây**, quá thì coi là lỗi và gửi lại. Function .NET 10 của bạn lúc ấm chỉ mất 140 ms, lúc nguội thì như timeline dưới đây.",
            "Bạn phải đưa lần gọi nguội vào dưới 3 giây, và tính cho cả trường hợp xấu. Số liệu và giá đều là số dựng.",
          ],
          code: {
            lang: "text",
            text: raw`Bắt đầu    Dài      Việc
     0      400     Nền tảng cấp máy, tải gói
   400      500     Runtime .NET khởi động
   900      400     Dựng DI, đọc cấu hình
 1.300    1.000     JIT code startup
 2.300    1.600     Tải danh mục 11.000 phường xã từ database
 3.900      400     Mở kết nối database cho handler
 4.300      500     JIT code handler
 4.800      140     Logic xử lý webhook
 4.940              Trả response           (đơn vị: ms)`,
          },
          evidence: [
            { id: "platform", title: "Đoạn cấp máy trong 30 ngày", key: true, body: "p50: 400 ms\np99: 1.200 ms\nCác đoạn còn lại của timeline dao động không đáng kể." },
            { id: "calls", title: "Nhịp gọi webhook", key: true, body: "Khoảng 40 lần mỗi ngày, cách nhau trung bình 35 phút.\nInstance bị thu hồi sau khoảng 10 phút không có việc." },
            { id: "code", title: "Handler dùng danh mục vào việc gì", key: true, body: "Danh mục phường xã chỉ dùng ở trang tra cứu, cùng project.\nHandler webhook không đọc nó.\nHandler dùng EF Core để cập nhật bảng Shipments." },
            { id: "partner", title: "Tài liệu của hãng vận chuyển", key: true, body: "Chờ 3 giây. Không nhận được mã 2xx thì gửi lại sau 1, 5 và 30 phút.\nMỗi sự kiện có trường event_id, các lần gửi lại giữ nguyên event_id." },
            { id: "r2r", title: "Thử nghiệm ReadyToRun trên nhánh riêng", key: true, body: "Hai đoạn JIT giảm 70%. Các đoạn khác không đổi đáng kể.\nGói triển khai tăng từ 38 MB lên 61 MB." },
            { id: "price", title: "Bảng giá always-ready (dựng)", body: "0,000005 USD cho mỗi GB-giây được giữ sẵn.\nFunction đang cấu hình 2 GB." },
          ],
          steps: [
            {
              kind: "one", q: "Sửa đoạn nào trước?",
              options: [
                { t: "Tải danh mục phường xã lúc khởi động", ok: true, why: "1.600 ms cho dữ liệu mà handler không đọc. Bỏ đi được trọn vẹn, không mất gì." },
                { t: "JIT, bằng cách chuyển sang Native AOT", why: "JIT chiếm 1.500 ms, đáng sửa. Nhưng handler dùng EF Core, và hỗ trợ AOT của EF Core vẫn là thử nghiệm." },
                { t: "Đoạn cấp máy, bằng cách đổi gói dịch vụ", why: "Đoạn này 400 ms ở p50. Trả tiền hằng tháng để chữa nó trong khi còn 1.600 ms bỏ được miễn phí là sai thứ tự." },
                { t: "Logic xử lý webhook, vì đó là code của mình", why: "140 ms. Tối ưu hết sức cũng không thấy khác biệt." },
              ],
            },
            {
              kind: "number", q: "Bỏ việc tải danh mục khỏi startup và bật ReadyToRun với kết quả như thử nghiệm. Lần gọi nguội ở p50 còn bao nhiêu ms?", unit: "ms", answer: 2290, tolerance: 5,
              why: "Bỏ danh mục: 4.940 − 1.600 = 3.340. JIT tổng 1.000 + 500 = 1.500, giảm 70% là bớt 1.050. Còn 2.290 ms, dưới mức 3.000.",
              traps: [
                { value: 3340, tolerance: 5, why: "Bạn mới bỏ danh mục, chưa tính ReadyToRun." },
                { value: 1840, tolerance: 5, why: "ReadyToRun không xóa hết JIT. Thử nghiệm đo được mức giảm 70%." },
                { value: 2640, tolerance: 5, why: "Có hai đoạn JIT: code startup và code handler. Bạn mới tính đoạn đầu." },
                { value: 2890, tolerance: 5, why: "Bạn lấy 30% của 1.500 làm phần giảm. 30% là phần còn lại." },
              ],
            },
            {
              kind: "number", q: "Cùng cấu hình đó, nếu đoạn cấp máy rơi vào p99 thì lần gọi nguội mất bao nhiêu ms?", unit: "ms", answer: 3090, tolerance: 5,
              why: "p99 của đoạn cấp máy là 1.200, dài hơn p50 800 ms. 2.290 + 800 = 3.090 ms, vượt 3 giây. Với nhịp gọi cách nhau 35 phút, gần như lần nào cũng là khởi động nguội, nên trường hợp xấu này sẽ xảy ra đều đặn.",
              traps: [
                { value: 3490, tolerance: 5, why: "Bạn cộng cả 1.200 vào. 400 ms của p50 đã nằm trong 2.290 rồi, chỉ cộng phần chênh." },
                { value: 2290, tolerance: 5, why: "Đây là trường hợp p50." },
                { value: 5740, tolerance: 5, why: "Đây là timeline cũ cộng thêm 800. Câu hỏi tính trên cấu hình đã sửa." },
              ],
            },
            {
              kind: "one", q: "Bạn đổi thiết kế thế nào để còn dư thời gian và không tạo trạng thái trùng?",
              options: [
                { t: "Kiểm chữ ký, đẩy sự kiện vào hàng đợi, trả 202; worker xử lý, khóa theo event_id", ok: true, why: "Phần đối tác phải chờ chỉ còn việc nhận. Worker chậm bao lâu cũng không ảnh hưởng họ, và event_id chặn các lần gửi lại." },
                { t: "Trả 200 ngay khi nhận, rồi xử lý tiếp bằng `Task.Run` trong function", why: "Instance có thể bị thu hồi ngay sau khi trả lời. Sự kiện mất mà đối tác tưởng đã giao xong." },
                { t: "Giữ xử lý đồng bộ trong webhook, khóa theo event_id để lần gửi lại không tạo trùng", why: "Hết trùng, nhưng đối tác vẫn quá giờ và gửi lại tới ba lần. Bạn trả tiền cho việc vô ích và trạng thái tới muộn." },
                { t: "Xin hãng vận chuyển tăng thời gian chờ lên 10 giây", why: "Đáng hỏi, nhưng bạn không kiểm soát câu trả lời, và họ có hàng nghìn đối tác khác." },
              ],
            },
            {
              kind: "number", q: "Endpoint nhận mới không dùng database: bỏ đoạn mở kết nối và danh mục, thay logic bằng 50 ms ghi hàng đợi, giữ ReadyToRun. Lần gọi nguội ở **p99** mất bao nhiêu ms?", unit: "ms", answer: 2600, tolerance: 5,
              why: "1.200 (cấp máy p99) + 500 (runtime) + 400 (DI) + 300 (JIT startup sau khi giảm) + 150 (JIT handler sau khi giảm) + 50 = 2.600 ms. Còn dư 400 ms so với giới hạn của đối tác.",
              traps: [
                { value: 1800, tolerance: 5, why: "Đây là p50. Đề hỏi khi đoạn cấp máy rơi vào p99." },
                { value: 3650, tolerance: 5, why: "Bạn quên phần giảm JIT của ReadyToRun." },
                { value: 3000, tolerance: 5, why: "Endpoint này không còn dùng database, nên bỏ luôn 400 ms mở kết nối." },
                { value: 2690, tolerance: 5, why: "140 ms logic cũ đã chuyển sang worker, thay bằng 50 ms ghi hàng đợi." },
              ],
            },
            {
              kind: "number", q: "Sếp hỏi giá nếu giữ sẵn 1 instance 2 GB suốt 30 ngày. Bao nhiêu USD?", unit: "USD/tháng", answer: 25.92, tolerance: 0.2,
              why: "30 ngày × 86.400 giây = 2.592.000 giây. Nhân 2 GB và 0,000005 USD được 25,92 USD mỗi tháng, trả cả những lúc không ai gọi.",
              traps: [
                { value: 12.96, tolerance: 0.1, why: "Giá tính theo GB-giây, mà function dùng 2 GB." },
                { value: 0.86, tolerance: 0.02, why: "Đây là tiền một ngày." },
                { value: 0.432, tolerance: 0.01, why: "Bạn quên đổi giờ hoặc phút ra giây." },
              ],
            },
            {
              kind: "many", q: "Có người đề nghị viết lại trên Lambda để dùng SnapStart. Những nhận định nào đúng với function .NET này?",
              options: [
                { t: "Phải trả thêm tiền lưu ảnh chụp và tiền mỗi lần khôi phục", ok: true, why: "Đúng với .NET. Chỉ runtime Java managed không tốn khoản này." },
                { t: "Gọi 40 lần mỗi ngày là quá thưa, có thể không được lợi như số quảng cáo", ok: true, why: "AWS ghi rõ function ít được gọi có thể không đạt mức cải thiện tương tự." },
                { t: "Kết nối mở trong phần khởi tạo phải được kiểm tra và mở lại sau khi khôi phục", ok: true, why: "Trạng thái kết nối không được đảm bảo sau khi khôi phục từ ảnh chụp." },
                { t: "Bật cùng provisioned concurrency thì hết hẳn khởi động nguội", why: "Hai tính năng này không dùng chung được trên một function." },
                { t: "Bật là có hiệu lực ngay trên `$LATEST`", why: "SnapStart chỉ chạy trên version đã publish và alias trỏ tới version đó." },
              ],
            },
            {
              kind: "one", q: "Quyết định cuối cùng cho tuần này?",
              options: [
                { t: "Endpoint nhận gọn cộng hàng đợi, rồi đo p99 thật trong hai tuần", ok: true, why: "p99 dự tính 2.600 ms, dưới giới hạn. Lần nào lọt ra ngoài thì đối tác gửi lại và event_id chặn trùng, nên hậu quả là chậm một phút, không phải sai dữ liệu." },
                { t: "Mua always-ready 1 instance và giữ nguyên code", why: "Rẻ thật, và lần gọi lẻ sẽ nhanh. Nhưng khi deploy, khi nền tảng thay máy hoặc khi có hai webhook cùng lúc, bạn quay lại đúng 4.940 ms, vẫn xử lý trùng." },
                { t: "Chuyển toàn bộ project sang Native AOT trước rồi mới tính tiếp", why: "Đường dài nhất, rủi ro nhất với EF Core, trong khi 1.600 ms lớn nhất không liên quan tới JIT." },
                { t: "Tạo job tự gọi vào webhook mỗi 5 phút để giữ ấm", why: "Giữ được một instance khi may mắn. Không giải quyết lần deploy, lần thay máy hay hai request cùng lúc." },
              ],
            },
          ],
          debrief: "So với timeline ban đầu, lần gọi nguội p50 giảm từ 4.940 còn 1.800 ms. Hai phần ba mức giảm đến từ việc bỏ những thứ handler không cần, phần còn lại mới là ReadyToRun. Always-ready vẫn là lựa chọn tốt nếu số đo hai tuần cho thấy p99 sát 3 giây: lúc đó bạn mua nó bằng số liệu, với giá đã biết là khoảng 26 USD.",
        },
      ],
      recall: [
        {
          q: "Function khởi động nguội mất 5 giây, trong đó 3,8 giây là gọi ba API cấu hình lúc startup. Chuyển sang Native AOT sẽ ra sao?",
          options: [
            { t: "Vẫn còn khoảng 3,8 giây, vì phần đó là chờ mạng", ok: true, why: "AOT bỏ JIT và rút ngắn khởi động runtime. Thời gian chờ mạng không đổi." },
            { t: "Còn vài trăm ms, vì AOT khởi động rất nhanh", why: "Chỉ đúng khi phần lớn thời gian là JIT và runtime. Ở đây phần lớn là I/O." },
            { t: "Không đổi gì cả, AOT chỉ giảm RAM", why: "AOT có giảm phần runtime và JIT, tức khoảng 1,2 giây còn lại. Nó chỉ không chạm vào phần lớn nhất." },
            { t: "Chậm hơn, vì mã AOT không được tối ưu lúc chạy", why: "Đó là chuyện thông lượng khi chạy lâu dài. Khởi động thì AOT không chậm hơn." },
          ],
        },
        {
          q: "Bạn giữ sẵn 2 instance always-ready, mỗi instance xử lý một request một lúc. Có 5 webhook tới cùng một giây. Chuyện gì xảy ra?",
          options: [
            { t: "2 cái chạy ngay, 3 cái kia gặp khởi động nguội", ok: true, why: "Always-ready chỉ bao phủ số instance đã giữ. Phần vượt quá vẫn phải chờ nền tảng cấp máy." },
            { t: "Cả 5 đều chạy ngay vì function đang được giữ ấm", why: "“Ấm” là thuộc tính của từng instance, không phải của cả function." },
            { t: "3 cái còn lại bị từ chối với mã 429", why: "Nền tảng sẽ mở thêm instance chừng nào chưa chạm trần scale. Chúng chậm chứ không bị từ chối." },
            { t: "Cả 5 đều chậm vì 2 instance bị quá tải", why: "Hai request đầu vẫn được phục vụ bình thường trên hai instance đã sẵn sàng." },
          ],
        },
      ],
    },

    "s-queue-scaling": {
      can: "Tính số worker cần có để xả một hàng tồn đúng hạn mà không đánh sập database, và viết worker biết cách ly message hỏng.",
      master: ["M3", "M2", "M4"],
      minutes: 70,
      sections: [
        {
          h: "Vì sao CPU đứng yên khi hàng đợi dài ra",
          p: [
            "Worker đọc message, gọi database rồi chờ. Trong 400 ms xử lý có thể chỉ 20 ms dùng CPU. Dù chạy hết số việc song song cho phép, CPU vẫn có thể đứng ở 50%, và luật “scale khi CPU trên 70%” không bao giờ kích hoạt.",
            "Thước đo phải nói được **còn bao nhiêu việc**: độ dài hàng đợi, hoặc tuổi của message cũ nhất. Tuổi là thứ người dùng cảm nhận, nên dùng nó để cảnh báo. Độ dài thì dễ đổi ra số worker, nên dùng nó để scale.",
          ],
        },
        {
          h: "Đổi hàng đợi ra số worker",
          p: [
            "Trên Kubernetes và Azure Container Apps, KEDA đọc độ dài hàng đợi rồi đưa cho bộ scale. Công thức là: số worker = làm tròn lên (số message / số message mục tiêu trên mỗi worker), sau đó kẹp giữa `min` và `max`.",
            "Số mục tiêu mặc định của KEDA cho Service Bus là 5, quá nhỏ với hàng đợi lớn: 1.000 message đã đòi 200 worker. Tính nó từ thời gian chờ chấp nhận được. Một worker làm 25 message/giây, chấp nhận chờ 5 phút, thì mục tiêu là 25 × 300 = 7.500.",
          ],
        },
        {
          h: "Trần đặt theo thứ đứng phía sau",
          p: [
            "Ba mươi worker, mỗi worker 10 việc song song, là 300 việc cùng đòi kết nối tới một database. Trước khi mở trần, hỏi: database còn dư bao nhiêu kết nối cho worker sau khi trừ phần của API?",
            "Số kết nối còn phụ thuộc bạn **giữ** kết nối bao lâu. Mở kết nối ở đầu message rồi giữ suốt lúc gọi HTTP là chiếm chỗ mà không dùng. Mở muộn, đóng sớm có thể giảm số kết nối đi năm lần mà không đổi thông lượng.",
          ],
        },
        {
          h: "Message quay lại khi nào",
          table: {
            head: ["", "Azure Service Bus", "Amazon SQS"],
            rows: [
              ["Thời gian giữ message cho một worker", "Lock mặc định 1 phút, tối đa 5 phút, gia hạn được", "Visibility timeout mặc định 30 giây, tối đa 12 giờ"],
              ["Quá thời gian mà chưa xác nhận", "Message quay lại, tăng `DeliveryCount`", "Message hiện lại, tăng `ApproximateReceiveCount`"],
              ["Chuyển sang dead-letter", "Tự động khi quá `MaxDeliveryCount`, mặc định 10", "Khi quá `maxReceiveCount` bạn khai trong redrive policy"],
            ],
          },
          after: ["Xử lý lâu hơn thời gian giữ là message chạy hai lần cùng lúc ở hai worker. Vì vậy phải gia hạn, và phải idempotent."],
        },
        {
          h: "Lỗi tạm thời và lỗi vĩnh viễn",
          p: [
            "Database bận là lỗi tạm thời: trả message lại để thử tiếp. JSON hỏng là lỗi vĩnh viễn: thử lần thứ mười vẫn hỏng, mỗi lần thử chiếm một chỗ của message lành. Lỗi vĩnh viễn đưa thẳng sang dead-letter ngay lần đầu, kèm lý do.",
            "Hàng dead-letter của Service Bus không tự dọn. Không có cảnh báo và người chịu trách nhiệm thì nó chỉ là chỗ dữ liệu biến mất chậm hơn.",
          ],
        },
      ],
      fix: {
        title: "Scale theo hàng đợi, trần theo database",
        lang: "yaml",
        code: raw`apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata: { name: invoice-worker }
spec:
  scaleTargetRef: { name: invoice-worker }
  minReplicaCount: 2
  maxReplicaCount: 13          # trần tính từ số kết nối DB còn dư, không phải số tròn cho đẹp
  triggers:
    - type: azure-servicebus
      metadata:
        queueName: invoices
        messageCount: "7500"   # 25 message/giây × 300 giây chờ chấp nhận được; mặc định là 5
      authenticationRef: { name: servicebus-identity }`,
        why: [
          "Bỏ luật CPU. Nếu worker có lúc nặng CPU thì để cả hai luật, bộ scale lấy số lớn hơn.",
          "Cảnh báo đặt riêng: tuổi message cũ nhất trên 10 phút, và số message trong dead-letter lớn hơn 0.",
        ],
      },
      mistakes: [
        { wrong: "Đặt `maxReplicaCount: 100` “cho thoải mái”.", right: "Tính trần từ giới hạn phía sau. Quá trần đó, thêm worker làm mọi worker chậm đi." },
        { wrong: "`catch (Exception)` rồi trả message về hàng đợi trong mọi trường hợp.", right: "Phân loại: lỗi tạm thời thì trả lại có giới hạn số lần, lỗi dữ liệu thì dead-letter ngay." },
        { wrong: "Cảnh báo khi hàng đợi trên 10.000 message.", right: "Cảnh báo theo tuổi. 10.000 message xả trong 20 giây là bình thường; 50 message kẹt 2 giờ là sự cố." },
      ],
      followUp: "Phân biệt hai kiểu hỏng. Kiểu một, code ném exception: bắt được, nên lỗi định dạng thì gọi dead-letter ngay kèm lý do. Kiểu hai, cả process chết, ví dụ `StackOverflowException` hoặc hết RAM: không khối catch nào chạy. Message chỉ quay lại khi lock hết hạn, và `DeliveryCount` tăng. Dấu hiệu nhận biết là nhiều worker khởi động lại liên tiếp, và ngay trước mỗi lần chết đều có log “bắt đầu xử lý” của cùng một message id. Vì vậy hãy ghi log message id **trước** khi xử lý. Cách ly: worker nhận message có `DeliveryCount` vượt ngưỡng thì chuyển thẳng sang dead-letter, không đụng vào nội dung; đặt `MaxDeliveryCount` thấp như 5 để chính broker làm việc đó khi code của bạn không kịp. Khi đã sửa lỗi thì có công cụ gửi lại từ dead-letter, và gửi lại phải an toàn vì xử lý idempotent.",
      sources: [
        { t: "Dead-letter queue của Azure Service Bus", u: "https://learn.microsoft.com/azure/service-bus-messaging/service-bus-dead-letter-queues" },
        { t: "KEDA: scaler cho Azure Service Bus", u: "https://keda.sh/docs/latest/scalers/azure-service-bus/" },
        { t: "SQS visibility timeout", u: "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html" },
      ],
      practice: [
        {
          type: "steps",
          title: "900.000 phiếu lương phải gửi xong trước 9 giờ",
          minutes: 25,
          brief: [
            "Công ty dịch vụ tính lương đẩy 900.000 phiếu vào hàng đợi lúc 8 giờ sáng ngày mùng 1. Khách hàng yêu cầu xong trong **1 giờ**. Trong lúc đó vẫn có 60 phiếu/giây từ các công ty chốt lương muộn đổ vào.",
            "Đang có 4 worker, autoscale theo CPU trên 70%. Mỗi worker có 1 vCPU và chạy 10 message song song.",
            "Một message mất 400 ms: 20 ms dùng CPU, 80 ms chạy SQL, 300 ms chờ dịch vụ tạo PDF.",
          ],
          evidence: [
            { id: "code", title: "Handler của worker", key: true, body: "await using var conn = await dataSource.OpenConnectionAsync(ct);   // dòng đầu tiên\nvar slip = await LoadAsync(conn, msg.SlipId, ct);\nvar pdf = await pdfService.RenderAsync(slip, ct);                 // 300 ms\nawait SaveAsync(conn, slip.Id, pdf.Url, ct);\n// conn đóng khi ra khỏi hàm" },
            { id: "db", title: "Giới hạn kết nối của database", key: true, body: "Tối đa 400 kết nối. API và báo cáo giữ 280 trong giờ làm việc.\nDBA dành cho worker tối đa 120 kết nối." },
            { id: "pdf", title: "Dịch vụ tạo PDF", body: "Load test tháng trước: ổn định tới 500 request/giây, p95 310 ms." },
            { id: "cpu", title: "CPU worker sáng nay", body: "4 worker, CPU đều quanh 50% từ 8h00. Không có sự kiện scale nào." },
          ],
          steps: [
            {
              kind: "number", q: "Một worker xử lý được bao nhiêu message mỗi giây khi chạy đủ 10 việc song song?", unit: "message/giây", answer: 25, tolerance: 0.1,
              why: "10 việc / 0,4 giây = 25 message/giây.",
              traps: [
                { value: 2.5, tolerance: 0.05, why: "Đây là khi worker làm lần lượt từng message. Nó chạy 10 việc song song." },
                { value: 50, tolerance: 0.5, why: "Bạn chia cho thời gian CPU 20 ms. Mỗi việc chiếm chỗ suốt 400 ms, kể cả lúc chờ." },
                { value: 4, tolerance: 0.05, why: "Bạn nhân thay vì chia. Mỗi việc 0,4 giây, 10 chỗ thì mỗi giây xong được bao nhiêu việc?" },
              ],
            },
            {
              kind: "number", q: "Lúc chạy hết sức như vậy, CPU của worker là bao nhiêu phần trăm?", unit: "%", answer: 50, tolerance: 0.5,
              why: "25 message/giây × 20 ms = 500 ms CPU mỗi giây, tức 50% của 1 vCPU. Worker đã đầy chỗ mà CPU vẫn dưới ngưỡng 70%, nên luật autoscale hiện tại không bao giờ kích hoạt. Khớp với số đo sáng nay.",
              traps: [
                { value: 5, tolerance: 0.1, why: "Đây là tỷ lệ CPU của một message đơn lẻ (20 / 400). Có 10 message chạy cùng lúc." },
                { value: 100, tolerance: 0.5, why: "Worker đầy chỗ nhưng phần lớn thời gian là chờ, không phải tính toán." },
              ],
            },
            {
              kind: "number", q: "Giữ nguyên 4 worker thì mấy giờ nữa hàng tồn mới hết?", unit: "giờ", answer: 6.25, tolerance: 0.05,
              why: "4 × 25 = 100 message/giây, trừ 60 đang đổ vào còn 40. 900.000 / 40 = 22.500 giây = 6,25 giờ, tức quá 14 giờ chiều.",
              traps: [
                { value: 2.5, tolerance: 0.05, why: "Bạn quên 60 message/giây vẫn đang đổ vào. Hàng tồn chỉ giảm theo tốc độ ròng." },
                { value: 1.56, tolerance: 0.03, why: "Bạn cộng tốc độ tới vào tốc độ xử lý. Hai con số này kéo hàng đợi về hai hướng ngược nhau." },
              ],
            },
            {
              kind: "number", q: "Cần bao nhiêu worker để xong trong 1 giờ?", unit: "worker", answer: 13, tolerance: 0,
              why: "Xả tồn cần 900.000 / 3.600 = 250 message/giây, cộng 60 đang tới là 310. 310 / 25 = 12,4, làm tròn lên 13. Khi đó PDF nhận 325 request/giây, vẫn dưới mức 500 đã đo.",
              traps: [
                { value: 10, why: "10 worker vừa đủ cho phần tồn 250 message/giây. Còn 60 message/giây đang tới thì sao?" },
                { value: 12, why: "12 worker cho 300 message/giây, trong khi cần 310. Số worker phải làm tròn lên." },
                { value: 12.4, tolerance: 0.05, why: "Không chạy được 0,4 worker. Làm tròn về phía nào thì kịp giờ?" },
              ],
            },
            {
              kind: "number", q: "Với 13 worker và handler như trong bằng chứng, database phải chịu tối đa bao nhiêu kết nối từ worker?", unit: "kết nối", answer: 130, tolerance: 0,
              why: "Handler mở kết nối ở dòng đầu và giữ tới hết hàm, kể cả 300 ms chờ PDF. Mỗi message đang xử lý chiếm một kết nối: 13 × 10 = 130, vượt mức 120 mà DBA cho phép.",
              traps: [
                { value: 26, why: "Con số này đúng nếu chỉ giữ kết nối trong 80 ms chạy SQL. Đọc lại handler: kết nối mở khi nào và đóng khi nào?" },
                { value: 13, why: "Đây là một kết nối mỗi worker. Mỗi worker có 10 message chạy cùng lúc." },
                { value: 410, why: "Bạn cộng cả 280 kết nối của API. Câu hỏi chỉ tính phần của worker." },
              ],
            },
            {
              kind: "number", q: "Nếu chỉ mở kết nối trong lúc chạy SQL, 13 worker chạy hết sức cần trung bình bao nhiêu kết nối?", unit: "kết nối", answer: 26, tolerance: 0.5,
              why: "Định luật Little: 325 message/giây × 0,08 giây = 26. Giảm năm lần mà thông lượng không đổi. Vẫn nên chừa biên, vì đây là số trung bình.",
              traps: [
                { value: 130, why: "Đây là khi giữ kết nối suốt 400 ms." },
                { value: 104, tolerance: 1, why: "300 ms chờ PDF không cần kết nối. Chỉ tính 80 ms chạy SQL." },
                { value: 25, tolerance: 0.3, why: "Bạn dùng 310 message/giây cần có. 13 worker chạy hết sức làm được 325." },
              ],
            },
            {
              kind: "one", q: "8 giờ 20, bạn được quyết. Chọn phương án nào?",
              options: [
                { t: "Đặt tay 12 worker ngay; sửa chỗ mở kết nối rồi mới nâng trần cao hơn", ok: true, why: "12 worker giữ tối đa 120 kết nối, đúng phần được cấp, và xả với tốc độ ròng 240 message/giây. Xong khoảng 9 giờ 20, trễ hẹn 20 phút, nhưng API của khách vẫn sống. Sửa code xong thì trần cao hơn mới an toàn." },
                { t: "Đặt tay 30 worker cho chắc chắn kịp giờ", why: "300 kết nối cộng 280 của API là 580, vượt giới hạn 400. Cả API lẫn worker cùng lỗi, và phiếu lương dừng hẳn." },
                { t: "Hạ ngưỡng autoscale CPU xuống 40% để nó tự scale", why: "Sẽ scale thật, nhưng không có trần theo database, và mức CPU này không nói gì về số phiếu còn lại." },
                { t: "Tăng số việc song song mỗi worker từ 10 lên 40, giữ 4 worker", why: "4 × 40 = 160 kết nối, còn vượt mức hơn. CPU cũng cần 200% của 1 vCPU, nên thực tế không đạt." },
              ],
            },
            {
              kind: "one", q: "Sau khi sửa handler, bạn viết luật KEDA. Chấp nhận phiếu chờ tối đa 5 phút trong ngày thường. Đặt số message mục tiêu trên mỗi worker là bao nhiêu?",
              options: [
                { t: "7.500, kèm trần 13 worker", ok: true, why: "25 message/giây × 300 giây = 7.500. Sáng mùng 1, 900.000 / 7.500 = 120 nên bị kẹp ở trần, đúng ý định. Ngày thường, vài nghìn message chỉ cần số worker tối thiểu." },
                { t: "5, giữ mặc định của KEDA, kèm trần 13 worker", why: "Có trần nên không sập, nhưng 65 message đã kéo lên đủ 13 worker, việc mà một worker làm xong trong 3 giây." },
                { t: "900.000, bằng hàng tồn lớn nhất từng gặp", why: "Luật chỉ đòi 1 worker trong mọi trường hợp. Autoscale coi như tắt." },
                { t: "70, bằng ngưỡng CPU đang dùng", why: "Ngưỡng CPU là phần trăm, số này là số message. Hai đại lượng không liên quan." },
              ],
            },
          ],
          debrief: "Điểm mấu chốt nằm ở câu 5. Cùng 13 worker, giữ kết nối sai cách thì cần 130 chỗ, giữ đúng cách chỉ cần khoảng 26. Trước khi xin nâng cấp database, hãy xem code đang cầm kết nối trong lúc chờ ai.",
        },
        {
          type: "csharp",
          title: "Một phiếu nhập kho hỏng làm tê liệt cả hàng đợi",
          minutes: 25,
          brief: [
            "Worker nhập kho đọc message rồi cộng tồn. Tuần trước một nhà cung cấp gửi JSON hỏng: message đó chạy đi chạy lại cả đêm, và có lúc 2.000 message cùng lao vào database.",
            "Viết lại `ReceiptWorker`:",
            "- Dữ liệu hỏng (JSON sai, thiếu `ReceiptId` hoặc `Sku`, `Quantity` không dương) thì dead-letter **ngay lần đầu**, không gọi `IStock`.",
            "- Lỗi khác thì trả lại hàng đợi để thử tiếp, nhưng lần giao thứ 5 mà vẫn lỗi thì dead-letter, mô tả có tên kiểu exception.",
            "- Message tới với `DeliveryCount` trên 5 nghĩa là những lần trước worker chết trước khi kịp trả lời. Dead-letter luôn, không xử lý.",
            "- Message đã nhập rồi (`AddAsync` trả về false) thì xác nhận như bình thường.",
            "- Có lệnh dừng (`stop`) giữa lúc xử lý thì trả message lại, kể cả ở lần thứ 5, và không ném exception ra ngoài.",
            "- `ProcessBatchAsync` chạy song song nhưng không quá `MaxConcurrency` message cùng lúc. Một message hỏng không ảnh hưởng message khác.",
          ],
          given: cs`// DeliveryCount tính cả lần giao này: lần đầu tiên là 1
public record QueueMessage(string Id, string Body, int DeliveryCount);

public interface IReceiver
{
    Task CompleteAsync(QueueMessage message);
    Task AbandonAsync(QueueMessage message);
    Task DeadLetterAsync(QueueMessage message, string reason, string description);
}

public record Receipt(string ReceiptId, string Sku, int Quantity);

public interface IStock
{
    // Cộng tồn và ghi lại messageId trong cùng một transaction.
    // Trả về false nếu messageId này đã được ghi từ trước.
    Task<bool> AddAsync(string messageId, Receipt receipt, CancellationToken ct);
}

public class DatabaseBusyException() : Exception("Database đang quá tải");
`,
          starter: cs`using System.Text.Json;

public class ReceiptWorker(IReceiver receiver, IStock stock)
{
    public const int MaxAttempts = 5;
    public const int MaxConcurrency = 8;

    public async Task ProcessAsync(QueueMessage message, CancellationToken stop)
    {
        try
        {
            var receipt = JsonSerializer.Deserialize<Receipt>(message.Body)!;
            await stock.AddAsync(message.Id, receipt, stop);
            await receiver.CompleteAsync(message);
        }
        catch (Exception)
        {
            await receiver.AbandonAsync(message);
        }
    }

    public Task ProcessBatchAsync(IReadOnlyList<QueueMessage> messages, CancellationToken stop) =>
        Task.WhenAll(messages.Select(m => ProcessAsync(m, stop)));
}
`,
          tests: cs`const string Good = """{"ReceiptId":"R1","Sku":"QUAT-9","Quantity":12}""";
static QueueMessage Msg(string body, int delivery = 1, string id = "m1") => new(id, body, delivery);

Lab.Check("Message lành được nhập và xác nhận một lần",
    "Luồng bình thường: ghi tồn xong rồi mới xác nhận.",
    async () =>
    {
        var (worker, box, stock) = New();
        await worker.ProcessAsync(Msg(Good), default);
        Expect.Equal(12, stock.Total, "tồn đã cộng");
        Expect.Sequence(["complete m1"], box.Log, "việc đã làm với message");
    });

Lab.Check("JSON hỏng vào dead-letter ngay lần đầu",
    "Thử lại không làm JSON lành ra. Tách bước đọc dữ liệu khỏi bước ghi, và bắt riêng JsonException.",
    async () =>
    {
        var (worker, box, stock) = New();
        await worker.ProcessAsync(Msg("{ \"ReceiptId\": "), default);
        Expect.Sequence(["dead m1"], box.Log, "việc đã làm với message");
        Expect.False(string.IsNullOrWhiteSpace(box.Reason), "Dead-letter phải có lý do để người trực đọc");
        Expect.Equal(0, stock.Calls, "số lần gọi IStock");
    });

Lab.Check("JSON đúng cú pháp nhưng thiếu dữ liệu cũng là hỏng",
    "Deserialize không báo lỗi khi thiếu trường: chuỗi thành null, số thành 0. Chuỗi JSON 'null' còn cho ra object null. Phải tự kiểm.",
    async () =>
    {
        foreach (var body in new[] { "null", "{}", """{"ReceiptId":"R1","Quantity":3}""", """{"ReceiptId":" ","Sku":"A","Quantity":3}""", """{"ReceiptId":"R1","Sku":"A","Quantity":0}""", """{"ReceiptId":"R1","Sku":"A","Quantity":-4}""" })
        {
            var (worker, box, stock) = New();
            await worker.ProcessAsync(Msg(body), default);
            Expect.Sequence(["dead m1"], box.Log, $"việc đã làm với {body}");
            Expect.Equal(0, stock.Calls, "số lần gọi IStock");
        }
    });

Lab.Check("Database bận thì thử lại, tới lần thứ 5 thì cách ly",
    "Lỗi tạm thời đáng thử lại, nhưng phải có điểm dừng. So DeliveryCount với MaxAttempts trong khối catch, và ghi tên kiểu exception vào mô tả.",
    async () =>
    {
        foreach (var delivery in new[] { 1, 4 })
        {
            var (worker, box, stock) = New();
            stock.Fail = () => new DatabaseBusyException();
            await worker.ProcessAsync(Msg(Good, delivery), default);
            Expect.Sequence(["abandon m1"], box.Log, $"lần giao thứ {delivery}");
        }
        var last = New();
        last.stock.Fail = () => new DatabaseBusyException();
        await last.worker.ProcessAsync(Msg(Good, 5), default);
        Expect.Sequence(["dead m1"], last.box.Log, "lần giao thứ 5");
        Expect.Contains("DatabaseBusyException", last.box.Reason + " " + last.box.Description, "lý do và mô tả");
    });

Lab.Check("Message từng làm worker chết thì không đụng vào nữa",
    "Khi cả process chết, không khối catch nào chạy, nên DeliveryCount là dấu vết duy nhất. Kiểm nó trước khi làm bất cứ việc gì.",
    async () =>
    {
        var (worker, box, stock) = New();
        await worker.ProcessAsync(Msg(Good, 6), default);
        Expect.Equal(0, stock.Calls, "số lần gọi IStock");
        Expect.Sequence(["dead m1"], box.Log, "việc đã làm với message");
    });

Lab.Check("Giao lần hai của việc đã xong thì chỉ cần xác nhận",
    "AddAsync trả về false nghĩa là lần trước đã ghi xong nhưng chưa kịp xác nhận. Đó là thành công, không phải lỗi.",
    async () =>
    {
        var (worker, box, stock) = New();
        await worker.ProcessAsync(Msg(Good, 1), default);
        await worker.ProcessAsync(Msg(Good, 2), default);
        Expect.Equal(12, stock.Total, "tồn đã cộng");
        Expect.Sequence(["complete m1", "complete m1"], box.Log, "việc đã làm với message");
    });

Lab.Check("Bị dừng giữa chừng không phải là lỗi của message",
    "Deploy lúc message đang ở lần thứ 5 mà đưa nó vào dead-letter là mất một phiếu lành. Bắt OperationCanceledException khi stop đã được yêu cầu, trước khối catch chung.",
    async () =>
    {
        var (worker, box, stock) = New();
        using var stop = new CancellationTokenSource();
        stock.Fail = () => { stop.Cancel(); return new OperationCanceledException(stop.Token); };
        await worker.ProcessAsync(Msg(Good, 5), stop.Token);
        Expect.Sequence(["abandon m1"], box.Log, "việc đã làm với message");
    });

Lab.Check("Tối đa 8 message cùng lúc, và thật sự chạy song song",
    "Task.WhenAll trên cả danh sách sẽ bắn mọi message cùng lúc. Dùng Parallel.ForEachAsync với MaxDegreeOfParallelism, hoặc SemaphoreSlim. Chạy lần lượt thì lại quá chậm.",
    async () =>
    {
        var (worker, box, stock) = New();
        stock.HoldUntil = 8;
        await worker.ProcessBatchAsync(Enumerable.Range(0, 64).Select(i => Msg(Good, 1, "b" + i)).ToList(), default);
        Expect.Equal(8, stock.Gauge.Peak, "số message xử lý cùng lúc cao nhất");
        Expect.Equal(64, box.Log.Count(l => l.StartsWith("complete")), "số message đã xác nhận");
    });

Lab.Check("Message hỏng không kéo theo cả lô",
    "Mỗi message có kết quả riêng. Exception của một message không được thoát ra khỏi ProcessAsync.",
    async () =>
    {
        var (worker, box, stock) = New();
        var lot = Enumerable.Range(0, 20).Select(i => Msg(i % 5 == 0 ? "hỏng" : Good, 1, "c" + i)).ToList();
        await worker.ProcessBatchAsync(lot, default);
        Expect.Equal(16, box.Log.Count(l => l.StartsWith("complete")), "số message đã xác nhận");
        Expect.Equal(4, box.Log.Count(l => l.StartsWith("dead")), "số message vào dead-letter");
    });

Lab.Done();

static (ReceiptWorker worker, Box box, Stock stock) New()
{
    var box = new Box(); var stock = new Stock();
    return (new ReceiptWorker(box, stock), box, stock);
}

sealed class Box : IReceiver
{
    readonly List<string> _log = new();
    public List<string> Log { get { lock (_log) return _log.ToList(); } }
    public string? Reason, Description;
    Task Add(string s) { lock (_log) _log.Add(s); return Task.CompletedTask; }
    public Task CompleteAsync(QueueMessage m) => Add("complete " + m.Id);
    public Task AbandonAsync(QueueMessage m) => Add("abandon " + m.Id);
    public Task DeadLetterAsync(QueueMessage m, string reason, string description) { Reason = reason; Description = description; return Add("dead " + m.Id); }
}

sealed class Stock : IStock
{
    readonly HashSet<string> _seen = new();
    readonly TaskCompletionSource _full = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public Gauge Gauge { get; } = new();
    public Func<Exception>? Fail;
    public int HoldUntil, Total;
    int _calls;
    public int Calls => _calls;

    public async Task<bool> AddAsync(string messageId, Receipt receipt, CancellationToken ct)
    {
        using var _ = Gauge.Enter();
        Interlocked.Increment(ref _calls);
        await Task.Yield();
        if (Fail is { } fail) throw fail();
        if (HoldUntil > 0)
        {
            // Giữ các lời gọi đầu tiên lại tới khi đủ số việc song song, hoặc hết 3 giây
            if (Gauge.Now >= HoldUntil) _full.TrySetResult();
            await Task.WhenAny(_full.Task, Task.Delay(3000));
            await Task.Delay(5);
        }
        lock (_seen)
        {
            if (!_seen.Add(messageId)) return false;
            Total += receipt.Quantity;
            return true;
        }
    }
}
`,
          solution: cs`using System.Text.Json;

public class ReceiptWorker(IReceiver receiver, IStock stock)
{
    public const int MaxAttempts = 5;
    public const int MaxConcurrency = 8;

    public async Task ProcessAsync(QueueMessage message, CancellationToken stop)
    {
        // Các lần trước không ai kịp trả lời: nhiều khả năng message này làm chết process
        if (message.DeliveryCount > MaxAttempts)
        {
            await receiver.DeadLetterAsync(message, "TooManyDeliveries", $"Đã giao {message.DeliveryCount} lần mà không có kết quả.");
            return;
        }

        // Lỗi vĩnh viễn: thử lại bao nhiêu lần cũng vậy
        if (!TryRead(message.Body, out var receipt, out var problem))
        {
            await receiver.DeadLetterAsync(message, "InvalidPayload", problem);
            return;
        }

        try
        {
            // false là đã ghi từ lần giao trước: vẫn là thành công
            await stock.AddAsync(message.Id, receipt!, stop);
            await receiver.CompleteAsync(message);
        }
        catch (OperationCanceledException) when (stop.IsCancellationRequested)
        {
            await receiver.AbandonAsync(message);
        }
        catch (Exception ex) when (message.DeliveryCount >= MaxAttempts)
        {
            await receiver.DeadLetterAsync(message, ex.GetType().Name, ex.ToString());
        }
        catch (Exception)
        {
            await receiver.AbandonAsync(message);
        }
    }

    // Không truyền stop vào vòng lặp: message đã nhận phải được trả lại đàng hoàng qua ProcessAsync
    public Task ProcessBatchAsync(IReadOnlyList<QueueMessage> messages, CancellationToken stop) =>
        Parallel.ForEachAsync(messages,
            new ParallelOptions { MaxDegreeOfParallelism = MaxConcurrency },
            async (m, _) => await ProcessAsync(m, stop));

    private static bool TryRead(string body, out Receipt? receipt, out string problem)
    {
        receipt = null;
        try { receipt = JsonSerializer.Deserialize<Receipt>(body); }
        catch (JsonException ex) { problem = ex.Message; return false; }

        problem = receipt is null ? "Nội dung là null"
            : string.IsNullOrWhiteSpace(receipt.ReceiptId) ? "Thiếu ReceiptId"
            : string.IsNullOrWhiteSpace(receipt.Sku) ? "Thiếu Sku"
            : receipt.Quantity <= 0 ? $"Quantity không hợp lệ: {receipt.Quantity}"
            : "";
        return problem == "";
    }
}
`,
          hints: [
            "Viết `ProcessAsync` thành ba đoạn theo thứ tự: nhìn `DeliveryCount`, đọc và kiểm dữ liệu, rồi mới ghi. Chỉ đoạn cuối cần khối catch, và khối catch cho lệnh dừng đứng trước khối catch chung.",
          ],
          debrief: "Lời giải coi ba loại sự cố khác nhau là ba nhánh khác nhau: dữ liệu hỏng, hạ tầng bận, và bị yêu cầu dừng. Code đề bài gom cả ba vào một `catch (Exception)`. Khi dùng `ServiceBusProcessor` thật, trần song song là `MaxConcurrentCalls`, còn việc dead-letter vẫn do bạn gọi. Đừng ghi nguyên nội dung message vào mô tả nếu nó chứa dữ liệu cá nhân.",
        },
      ],
      recall: [
        {
          q: "Một message cần 8 phút xử lý. Hàng đợi Service Bus đặt lock 5 phút, worker không gia hạn. Điều gì xảy ra?",
          options: [
            { t: "Sau 5 phút, worker khác nhận lại message, worker đầu vẫn chạy", ok: true, why: "Lock hết hạn thì broker coi như worker đã chết. Hai worker làm cùng một việc, và lệnh xác nhận của worker đầu sẽ thất bại." },
            { t: "Broker hủy worker đầu tiên rồi giao message cho worker khác", why: "Broker không điều khiển được process của bạn. Worker đầu vẫn chạy tiếp mà không biết mình đã mất lock." },
            { t: "Message vào dead-letter ngay sau phút thứ 5", why: "Nó chỉ vào dead-letter khi số lần giao vượt `MaxDeliveryCount`, mặc định là 10." },
            { t: "Không sao, vì lock chỉ kiểm tra lúc nhận message", why: "Lock có thời hạn và được kiểm lại khi xác nhận. Việc dài phải gọi gia hạn, hoặc chia nhỏ." },
          ],
        },
        {
          q: "Hàng đợi có 40 message, tuổi message cũ nhất là 3 giờ, worker khỏe, CPU thấp. Nên nghĩ tới điều gì trước?",
          options: [
            { t: "Vài message cứ lỗi rồi được trả lại liên tục", ok: true, why: "Hàng ngắn mà rất già nghĩa là có message không qua được. Xem `DeliveryCount` và log của message id đó." },
            { t: "Thiếu worker, cần scale lên gấp đôi", why: "40 message là ít. Thiếu worker thì hàng đợi phải dài ra chứ không dừng ở 40." },
            { t: "Database quá tải nên mọi message đều chậm", why: "Mọi message cùng chậm thì hàng đợi sẽ dài ra theo thời gian. Ở đây chỉ một nhóm nhỏ bị kẹt." },
            { t: "Bình thường, vì hàng đợi dưới 100 message", why: "Có khách đã chờ 3 giờ. Cảnh báo chỉ theo số lượng sẽ bỏ sót đúng trường hợp này." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-senior-cloud",
    title: "Kế hoạch sức chứa cho đợt mở bán vé",
    goal: "Biến một câu “dự kiến 54.000 đơn trong 30 phút” thành số worker, trần nhận đơn và lời cam kết với marketing, rồi viết worker chịu được đợt đó.",
    master: ["M3", "M2", "M4"],
    minutes: 95,
    brief: [
      "Công ty bán vé hòa nhạc mở bán lúc 12 giờ trưa. Lần trước hệ thống sập sau 4 phút. Lần này bạn làm kế hoạch trước hai tuần.",
      "Phần một: đọc bằng chứng, tính và quyết định. Phần hai: viết vòng đời của worker ghi đơn.",
    ],
    parts: [
      {
        type: "steps",
        title: "Tính sức chứa và chốt cam kết",
        minutes: 40,
        brief: [
          "Marketing gửi: “Dự kiến 54.000 đơn trong 30 phút đầu. Mọi khách phải mua được ngay.”",
          "Luồng mới: API nhận đơn, ghi vào hàng đợi. Worker ghi đơn mất 250 ms mỗi message và chạy 8 message song song. Sau đó service thanh toán gọi cổng thanh toán. Ghế được giữ 10 phút chờ thanh toán.",
          "Chỉ đủ thời gian xem 4 trong 6 bằng chứng. Chọn thứ làm thay đổi quyết định. Số liệu và giá là số dựng.",
        ],
        budget: 4,
        evidence: [
          { id: "last", title: "Đợt mở bán lần trước: dự báo và thực tế", key: true, body: "Dự báo của marketing: 20.000 đơn trong 30 phút.\nThực tế trước khi sập, quy ra cùng thời gian: 48.000 đơn.\nPhút đầu tiên có tốc độ gấp 3 lần trung bình 30 phút." },
          { id: "ltb", title: "Load test ghi đơn trên bản sao dữ liệu production", key: true, body: "100 đơn/giây: p95 45 ms\n140 đơn/giây: p95 80 ms\n150 đơn/giây: p95 2.300 ms, bắt đầu timeout\nQuy định nội bộ: chỉ cam kết tới 80% mức cao nhất còn ổn định." },
          { id: "lta", title: "Load test ghi đơn trên môi trường staging", body: "400 đơn/giây: p95 30 ms, chưa thấy giới hạn.\nGhi chú: bảng Orders ở staging có 12.000 dòng, production có 90 triệu dòng." },
          { id: "pay", title: "Hợp đồng với cổng thanh toán", key: true, body: "Tối đa 60 giao dịch/giây. Vượt thì trả lỗi 429.\nNâng hạn mức cần báo trước 30 ngày làm việc." },
          { id: "mail", title: "Nhà cung cấp email xác nhận", body: "200 email/giây. Email được phép tới trễ 1 giờ theo thỏa thuận với bộ phận chăm sóc khách hàng." },
          { id: "cost", title: "Chi phí tăng máy tạm thời", body: "Thêm một worker: 0,15 USD/giờ.\nNâng database lên bậc kế tiếp trong 48 giờ: thêm 72 USD. Bậc kế tiếp chưa được load test." },
        ],
        steps: [
          {
            kind: "number", q: "Theo dự báo của marketing và hình dạng tải lần trước, đỉnh ở phút đầu là bao nhiêu đơn mỗi giây?", unit: "đơn/giây", answer: 90, tolerance: 0.5,
            why: "54.000 / 1.800 giây = 30 đơn/giây trung bình. Phút đầu gấp 3 là 90 đơn/giây.",
            traps: [
              { value: 30, tolerance: 0.5, why: "Đây là trung bình của 30 phút. Hệ thống sập ở đỉnh, không sập ở trung bình." },
              { value: 5400, tolerance: 5, why: "Đây là số đơn mỗi phút. Đổi ra giây để so với load test." },
              { value: 1800, tolerance: 5, why: "Đây là số đơn trung bình mỗi phút." },
            ],
          },
          {
            kind: "number", q: "Cần bao nhiêu worker ghi đơn cho đỉnh đó, nếu chỉ cho phép mỗi worker chạy tới 60% năng lực?", unit: "worker", answer: 5, tolerance: 0,
            why: "Một worker làm 8 / 0,25 = 32 message/giây, 60% là 19,2. 90 / 19,2 = 4,69, làm tròn lên 5. Hỏng một worker thì 4 cái còn lại làm được 128 message/giây, vẫn trên 90.",
            traps: [
              { value: 3, why: "3 worker chạy 94% năng lực. Chậm đi một chút hay mất một worker là hàng đợi dài ra ngay lúc đỉnh." },
              { value: 4, why: "4,69 phải làm tròn lên. Với 4 worker, mỗi cái chạy 70%, vượt mức cho phép." },
              { value: 23, why: "Bạn quên 8 message song song. Một worker làm được 32 message mỗi giây, không phải 4." },
              { value: 38, why: "Bạn quên 8 message song song. Một worker làm được 32 message mỗi giây, không phải 4." },
            ],
          },
          {
            kind: "one", q: "Bạn dùng con số nào làm giới hạn ghi của database?",
            options: [
              { t: "140 đơn/giây, đo trên bản sao dữ liệu production", ok: true, why: "Cùng kích thước bảng và index thì con số mới dùng được. 150 đã gãy, nên 140 là mức cao nhất còn ổn định." },
              { t: "400 đơn/giây, vì bài test đó chưa thấy giới hạn", why: "Bảng 12.000 dòng nằm gọn trong RAM. Production có 90 triệu dòng, index sâu hơn và phải đọc đĩa." },
              { t: "150 đơn/giây, mức cao nhất đã thử", why: "Ở mức này p95 là 2,3 giây và đã có timeout. Đó là bằng chứng hỏng, không phải năng lực." },
              { t: "Trung bình của hai bài test, khoảng 270 đơn/giây", why: "Trung bình của một phép đo đúng và một phép đo không áp dụng được thì vẫn không áp dụng được." },
            ],
          },
          {
            kind: "number", q: "Nếu lần này dự báo cũng lệch đúng tỷ lệ như lần trước, đỉnh sẽ là bao nhiêu đơn mỗi giây?", unit: "đơn/giây", answer: 216, tolerance: 1,
            why: "Thực tế lần trước gấp 48.000 / 20.000 = 2,4 lần dự báo. 90 × 2,4 = 216 đơn/giây, vượt xa mức 140 của database. Kế hoạch phải nói rõ sẽ làm gì khi điều này xảy ra.",
            traps: [
              { value: 72, tolerance: 1, why: "Đây là trung bình 30 phút sau khi nhân 2,4. Còn thiếu hệ số 3 của phút đầu." },
              { value: 180, tolerance: 1, why: "Bạn nhân đôi. Tỷ lệ lệch lần trước là 48.000 trên 20.000." },
              { value: 137, tolerance: 1, why: "Bạn cộng 28.000 đơn vào dự báo mới. Sai số của dự báo nên tính theo tỷ lệ." },
            ],
          },
          {
            kind: "number", q: "Trần nhận đơn mà bạn cam kết với marketing là bao nhiêu đơn mỗi giây, theo quy định nội bộ?", unit: "đơn/giây", answer: 112, tolerance: 0.5,
            why: "80% × 140 = 112 đơn/giây. Trần này cao hơn đỉnh dự báo 90 và thấp hơn kịch bản xấu 216.",
            traps: [
              { value: 120, tolerance: 0.5, why: "80% phải tính trên mức còn ổn định. 150 là mức đã gãy." },
              { value: 320, tolerance: 1, why: "Bạn dùng kết quả của staging." },
              { value: 140, tolerance: 0.5, why: "Đây là giới hạn đo được. Quy định yêu cầu chừa biên." },
            ],
          },
          {
            kind: "number", q: "Đỉnh 90 đơn/giây kéo dài 5 phút. Khi đỉnh kết thúc, hàng chờ thanh toán dài bao nhiêu đơn?", unit: "đơn", answer: 9000, tolerance: 20,
            why: "Cổng thanh toán nhận 60/giây, nên mỗi giây tồn thêm 30. 30 × 300 giây = 9.000 đơn. Người cuối hàng chờ 9.000 / 60 = 150 giây, vẫn trong 10 phút giữ ghế.",
            traps: [
              { value: 27000, tolerance: 20, why: "Đây là tổng số đơn tới trong 5 phút. Cổng thanh toán đã xử lý một phần." },
              { value: 18000, tolerance: 20, why: "Đây là số đơn đã được thanh toán trong 5 phút." },
              { value: 150, tolerance: 5, why: "Đây là số giây người cuối hàng phải chờ. Câu hỏi là số đơn." },
            ],
          },
          {
            kind: "one", q: "Phương án nào bạn đưa vào kế hoạch cho trường hợp đỉnh thật là 216 đơn/giây?",
            options: [
              { t: "Phòng chờ cho vào tối đa 112 khách mỗi giây, hiện vị trí", ok: true, why: "Database không bao giờ vượt mức đã đo. Khách thấy mình đang xếp hàng thay vì thấy lỗi. Hệ thống chậm hơn mong muốn nhưng không sập." },
              { t: "Nâng database lên bậc kế tiếp trong 48 giờ, tốn 72 USD", why: "Rẻ và nên làm thêm, nhưng bậc đó chưa được load test. Chưa có số đo thì không thể coi là phương án chịu 216." },
              { t: "Tăng worker ghi đơn lên 12 để hấp thụ hết đỉnh", why: "12 worker đẩy được 384 đơn/giây vào một database gãy ở 150. Worker không phải nút thắt." },
              { t: "Để hàng đợi hấp thụ, vì khách không cần kết quả ngay", why: "Đỡ được database nếu worker có trần. Nhưng thanh toán chỉ đi 60/giây, hàng chờ sẽ vượt 10 phút giữ ghế và khách mất ghế sau khi đã đặt." },
            ],
          },
          {
            kind: "order", q: "Xếp các việc trong hai tuần còn lại.",
            items: [
              { t: "Load test cả luồng trên bản sao dữ liệu production để tìm nút thắt", why: "Chưa có số đo thì mọi việc sau đều là đoán." },
              { t: "Sửa nút thắt tìm được", why: "Phải biết nút thắt ở đâu trước khi sửa, và sửa xong thì số cũ hết giá trị." },
              { t: "Load test lại và chốt trần nhận đơn", why: "Con số cam kết phải đo trên bản đã sửa." },
              { t: "Thống nhất trần và nội dung phòng chờ với marketing", why: "Cần con số đã chốt để thương lượng, và marketing cần thời gian đổi nội dung quảng cáo." },
              { t: "Diễn tập với phòng chờ bật và một worker bị tắt", why: "Diễn tập toàn bộ kế hoạch đã thống nhất, kể cả phần giao diện của phòng chờ." },
              { t: "Bật sẵn đủ worker 30 phút trước giờ mở bán", why: "Việc của ngày mở bán. Autoscale phản ứng sau khi tải đã tới, mà đỉnh lại nằm ở phút đầu." },
            ],
            why: "Hai lần load test kẹp quanh việc sửa: lần đầu để tìm, lần sau để cam kết. Con số đưa cho marketing là con số của lần sau.",
          },
          {
            kind: "one", q: "Câu nào bạn gửi cho marketing?",
            options: [
              { t: "“Nhận 112 đơn/giây, đủ cho dự báo của các bạn. Đông hơn thì khách vào phòng chờ. Cổng thanh toán giới hạn 60/giây nên xác nhận có thể trễ vài phút.”", ok: true, why: "Có số, có điều xảy ra khi vượt số, và nói trước hạn chế mà khách sẽ thấy." },
              { t: "“Hệ thống đã được nâng cấp toàn diện sau sự cố lần trước, đảm bảo mọi khách đều mua được ngay trong đợt mở bán này, các bạn cứ yên tâm chạy quảng cáo.”", why: "Lời hứa không có số và không đúng: ở 216 đơn/giây, chắc chắn có người phải chờ." },
              { t: "“Không thể nhận 54.000 đơn trong 30 phút. Đề nghị giảm quảng cáo một nửa hoặc dời ngày mở bán sang tháng sau để đội kỹ thuật chuẩn bị kỹ hơn.”", why: "54.000 đơn nằm trong khả năng: đỉnh 90, trần 112. Từ chối thứ mình làm được là mất uy tín." },
              { t: "“Đội kỹ thuật sẽ bật autoscale cho mọi thành phần, tải tăng tới đâu hệ thống tự mở rộng tới đó, nên không cần giới hạn số khách vào cùng lúc.”", why: "Database và cổng thanh toán không autoscale. Đây là lời giải thích của lần sập trước." },
            ],
          },
        ],
        debrief: "Kết quả của phần này gói gọn trong bốn con số: đỉnh dự báo 90, kịch bản xấu 216, trần cam kết 112, cổng thanh toán 60. Bất kỳ ai trong cuộc họp hỏi “sao lại 112” thì bạn chỉ ra được bài đo. Đó là khác biệt giữa kế hoạch và lời hứa.",
      },
      {
        type: "csharp",
        title: "Viết worker ghi đơn",
        minutes: 55,
        brief: [
          "Viết `OrderWorker.RunAsync`. Nó chạy suốt đợt mở bán, và có thể bị yêu cầu dừng bất cứ lúc nào vì deploy.",
          "- Lấy message từ `IOrderQueue` và ghi bằng `IOrderWriter`. Không giữ quá `maxConcurrency` message chưa xong, vì message nằm chờ trong RAM vẫn bị trừ thời gian lock.",
          "- Ghi xong mới xác nhận. Ghi lỗi thì trả message lại rồi làm tiếp message khác.",
          "- Việc ghi có thể lâu hơn `LockDuration`. Gia hạn lock đều đặn khi đang ghi, và ngừng gia hạn khi xong.",
          "- Khi `stop` được yêu cầu: không nhận thêm message, nhưng việc đang ghi phải được làm xong và xác nhận. Sau đó `RunAsync` kết thúc bình thường, không ném exception.",
          "- `ReceiveAsync` trả về `null` nghĩa là hàng đợi đã đóng: làm xong việc dở rồi kết thúc.",
        ],
        given: cs`public record OrderMessage(string Id);

public interface IOrderQueue
{
    TimeSpan LockDuration { get; }

    // Chờ tới khi có message. Trả về null khi hàng đợi đã đóng. Ném OperationCanceledException khi ct bị hủy.
    Task<OrderMessage?> ReceiveAsync(CancellationToken ct);
    Task CompleteAsync(OrderMessage message);
    Task AbandonAsync(OrderMessage message);
    Task RenewLockAsync(OrderMessage message);
}

public interface IOrderWriter
{
    // Idempotent theo message.Id
    Task WriteAsync(OrderMessage message, CancellationToken ct);
}
`,
        starter: cs`public class OrderWorker(IOrderQueue queue, IOrderWriter writer, int maxConcurrency)
{
    public Task RunAsync(CancellationToken stop) => throw new NotImplementedException();
}
`,
        tests: cs`Lab.Check("Ghi hết và xác nhận hết",
    "Luồng bình thường: nhận, ghi, xác nhận, cho tới khi ReceiveAsync trả về null.",
    async () =>
    {
        var q = new FakeQueue(20); q.Close();
        var w = new FakeWriter();
        await new OrderWorker(q, w, 4).RunAsync(default);
        Expect.Equal(20, w.Written.Count, "số đơn đã ghi");
        Expect.Equal(20, q.Completed.Count, "số message đã xác nhận");
    });

Lab.Check("Không ôm quá số việc cho phép",
    "Đếm message đã nhận mà chưa xong, không chỉ đếm số lệnh ghi đang chạy. Nhận trước rồi để chờ SemaphoreSlim vẫn là ôm: phải có chỗ trống rồi mới nhận.",
    async () =>
    {
        var q = new FakeQueue(40); q.Close();
        var w = new FakeWriter { Body = async (_, _) => await Task.Delay(10) };
        await new OrderWorker(q, w, 4).RunAsync(default);
        Expect.AtMost(4, q.PeakHeld, "số message giữ cùng lúc cao nhất");
        Expect.Equal(40, q.Completed.Count, "số message đã xác nhận");
    });

Lab.Check("Chạy đủ số việc song song",
    "Bốn lệnh ghi đầu tiên phải cùng chạy. Nếu từng message chờ message trước xong thì thông lượng chỉ còn một phần tư.",
    async () =>
    {
        var q = new FakeQueue(4); q.Close();
        var all = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously); var n = 0;
        var w = new FakeWriter { Body = async (_, _) => { if (Interlocked.Increment(ref n) == 4) all.TrySetResult(); await all.Task.WaitAsync(TimeSpan.FromSeconds(5)); } };
        await new OrderWorker(q, w, 4).RunAsync(default);
        Expect.Equal(4, q.Completed.Count, "số message xong khi cả bốn phải chạy cùng lúc");
    });

Lab.Check("Ghi lỗi thì trả lại và làm tiếp",
    "Exception của một đơn không được làm dừng worker, và đơn lỗi không được xác nhận.",
    async () =>
    {
        var q = new FakeQueue(10); q.Close();
        var w = new FakeWriter { Body = (m, _) => m.Id is "o3" or "o7" ? throw new InvalidOperationException("db lỗi") : Task.CompletedTask };
        await new OrderWorker(q, w, 2).RunAsync(default);
        Expect.Sequence(["o3", "o7"], q.Abandoned.Order(), "message trả lại");
        Expect.Equal(8, q.Completed.Count, "số message đã xác nhận");
    });

Lab.Check("Việc dài được gia hạn lock, xong thì thôi",
    "Chạy một việc nền gia hạn theo chu kỳ ngắn hơn LockDuration, ví dụ một nửa, và hủy nó khi ghi xong.",
    async () =>
    {
        var q = new FakeQueue(1) { LockDuration = TimeSpan.FromMilliseconds(200) }; q.Close();
        var w = new FakeWriter { Body = async (_, _) => await q.RenewedTwice.Task.WaitAsync(TimeSpan.FromSeconds(6)) };
        await new OrderWorker(q, w, 1).RunAsync(default);
        Expect.Equal(1, q.Completed.Count, "số message đã xác nhận (việc ghi chỉ xong sau hai lần gia hạn)");
        var after = q.Renewals;
        await Task.Delay(700);
        Expect.Equal(after, q.Renewals, "số lần gia hạn sau khi đã xong");
    });

Lab.Check("Dừng êm: việc dở được làm xong",
    "Token của lệnh dừng chỉ nên dùng cho việc nhận message mới. Truyền nó vào WriteAsync là cắt ngang đơn đang ghi.",
    async () =>
    {
        var q = new FakeQueue(50);
        using var stop = new CancellationTokenSource();
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var n = 0;
        var w = new FakeWriter { Body = async (_, ct) => { if (Interlocked.Increment(ref n) == 3) started.TrySetResult(); await release.Task.WaitAsync(ct); } };
        var run = new OrderWorker(q, w, 3).RunAsync(stop.Token);
        await started.Task.WaitAsync(TimeSpan.FromSeconds(5));
        stop.Cancel();
        await Task.Delay(100);
        Expect.False(run.IsCompleted, "RunAsync kết thúc khi vẫn còn đơn đang ghi");
        release.TrySetResult();
        await run.WaitAsync(TimeSpan.FromSeconds(5));
        Expect.Equal(3, q.Received, "số message đã nhận");
        Expect.Equal(3, q.Completed.Count, "số message đã xác nhận");
        Expect.Equal(0, q.Abandoned.Count, "số message trả lại");
    });

Lab.Check("Dừng lúc hàng đợi trống thì kết thúc ngay",
    "ReceiveAsync đang chờ sẽ ném OperationCanceledException khi stop bị hủy. Đó là cách kết thúc bình thường, đừng để nó thoát ra ngoài.",
    async () =>
    {
        var q = new FakeQueue(0);
        using var stop = new CancellationTokenSource();
        var run = new OrderWorker(q, new FakeWriter(), 3).RunAsync(stop.Token);
        await Task.Delay(50);
        stop.Cancel();
        await run.WaitAsync(TimeSpan.FromSeconds(5));
    });

Lab.Done();

sealed class FakeQueue(int count) : IOrderQueue
{
    readonly object _gate = new();
    int _next, _held;
    bool _closed;
    public TimeSpan LockDuration { get; set; } = TimeSpan.FromSeconds(30);
    public int Received, PeakHeld, Renewals;
    public List<string> Completed { get; } = new();
    public List<string> Abandoned { get; } = new();
    public TaskCompletionSource RenewedTwice { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public void Close() => _closed = true;

    public async Task<OrderMessage?> ReceiveAsync(CancellationToken ct)
    {
        await Task.Yield();
        ct.ThrowIfCancellationRequested();
        lock (_gate)
        {
            if (_next < count)
            {
                Received++; _held++; PeakHeld = Math.Max(PeakHeld, _held);
                return new OrderMessage("o" + ++_next);
            }
            if (_closed) return null;
        }
        await Task.Delay(Timeout.Infinite, ct);
        return null;
    }
    public Task CompleteAsync(OrderMessage m) { lock (_gate) { _held--; Completed.Add(m.Id); } return Task.CompletedTask; }
    public Task AbandonAsync(OrderMessage m) { lock (_gate) { _held--; Abandoned.Add(m.Id); } return Task.CompletedTask; }
    public Task RenewLockAsync(OrderMessage m) { if (Interlocked.Increment(ref Renewals) == 2) RenewedTwice.TrySetResult(); return Task.CompletedTask; }
}

sealed class FakeWriter : IOrderWriter
{
    public List<string> Written { get; } = new();
    public Func<OrderMessage, CancellationToken, Task>? Body;
    public async Task WriteAsync(OrderMessage m, CancellationToken ct)
    {
        await Task.Yield();
        if (Body is { } body) await body(m, ct);
        lock (Written) Written.Add(m.Id);
    }
}
`,
        solution: cs`public class OrderWorker(IOrderQueue queue, IOrderWriter writer, int maxConcurrency)
{
    // Mỗi vòng lặp giữ đúng một message, nên tổng số message đang ôm không thể vượt maxConcurrency
    public Task RunAsync(CancellationToken stop) =>
        Task.WhenAll(Enumerable.Range(0, maxConcurrency).Select(_ => LoopAsync(stop)));

    private async Task LoopAsync(CancellationToken stop)
    {
        while (!stop.IsCancellationRequested)
        {
            OrderMessage? message;
            try { message = await queue.ReceiveAsync(stop); }
            catch (OperationCanceledException) when (stop.IsCancellationRequested) { return; }
            if (message is null) return;
            await HandleAsync(message);
        }
    }

    // Không nhận stop: việc đã bắt đầu thì làm cho xong
    private async Task HandleAsync(OrderMessage message)
    {
        using var done = new CancellationTokenSource();
        var renewing = KeepLockAsync(message, done.Token);
        try
        {
            await writer.WriteAsync(message, CancellationToken.None);
            await queue.CompleteAsync(message);
        }
        catch (Exception)
        {
            // Bản thật ghi log ở đây, kèm message.Id và exception
            await queue.AbandonAsync(message);
        }
        finally
        {
            done.Cancel();
            await renewing;
        }
    }

    private async Task KeepLockAsync(OrderMessage message, CancellationToken done)
    {
        using var timer = new PeriodicTimer(queue.LockDuration / 2);
        try
        {
            while (await timer.WaitForNextTickAsync(done)) await queue.RenewLockAsync(message);
        }
        catch (OperationCanceledException) { }
    }
}
`,
        hints: [
          "Cách gọn nhất để không ôm quá N message là chạy N vòng lặp, mỗi vòng tự nhận, ghi, xác nhận rồi mới nhận tiếp. Bắt đầu từ đó, sau mới thêm gia hạn lock và dừng êm.",
        ],
        debrief: "Để ý hai token khác nhau: `stop` chỉ chặn việc nhận message mới, còn việc ghi không nhận nó. Trên Kubernetes, `terminationGracePeriodSeconds` và `HostOptions.ShutdownTimeout` phải dài hơn lần ghi lâu nhất, nếu không process vẫn bị giết giữa chừng. Bản này còn một chỗ chưa xử lý: `RenewLockAsync` ném lỗi khi đã mất lock. Bạn sẽ dừng việc ghi hay cứ làm tiếp và dựa vào idempotency?",
      },
    ],
  },
};
