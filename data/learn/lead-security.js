const cs = String.raw;

// Đọc XML ở mức đủ dùng cho bài cấu hình: bỏ chú thích, lấy phần bên trong một thẻ.
const plain = (s) => s.replace(/<!--[\s\S]*?-->/g, "");
const inside = (s, tag) => plain(s).match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i"))?.[1] ?? "";
const attr = (s, name) => s.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, "i"))?.[1] ?? "";
const sourcesOf = (s) => [...inside(s, "packageSources").matchAll(/<add\b[^>]*>/gi)].map((m) => ({ key: attr(m[0], "key"), url: attr(m[0], "value") }));
const mapOf = (s) => Object.fromEntries([...inside(s, "packageSourceMapping").matchAll(/<packageSource\b([^>]*)>([\s\S]*?)<\/packageSource>/gi)]
  .map((m) => [attr(m[1], "key"), [...m[2].matchAll(/<package\b[^>]*>/gi)].map((p) => attr(p[0], "pattern"))]));
const nugetKey = (s) => sourcesOf(s).find((x) => /api\.nuget\.org/.test(x.url))?.key;
const innerKey = (s) => sourcesOf(s).find((x) => /goi\.noibo\.example/.test(x.url))?.key;
// Giá trị của một property MSBuild, kèm thuộc tính Condition nếu có
const prop = (s, name) => { const m = plain(s).match(new RegExp(`<${name}\\b([^>]*)>([^<]*)</${name}>`, "i")); return m ? { value: m[2].trim(), condition: m[1] } : null; };

export default {
  level: "lead",
  topic: "security",
  goal: "Xử lý được bốn việc bảo mật mà lead hay gặp: package bị nhiễm, công cụ quét báo hàng nghìn lỗi, tính năng gọi URL do khách nhập, và dữ liệu cá nhân nằm dạng chữ thường. Mỗi việc kết thúc bằng code hoặc cấu hình kiểm được.",
  before: [
    "Biết vì sao không ghép chuỗi vào câu SQL (Fresher · SQL, bài `f-sql-injection`).",
    "Dùng `HttpClient` đúng vòng đời, biết `SocketsHttpHandler` (Junior · ASP.NET Core, bài `j-httpclient`).",
    "Cất secret ngoài source code (Junior · Bảo mật, bài `j-secrets`).",
    "Đổi schema theo kiểu thêm trước, bỏ sau (Middle · DevOps, bài `m-migrate-startup`).",
  ],
  primer: {
    title: "Nền cần có: nghĩ theo kẻ tấn công và theo thiệt hại",
    sections: [
      {
        h: "Ba câu hỏi trước mọi biện pháp",
        list: [
          "**Chống ai?** Người ngoài internet, khách hàng tò mò, nhân viên có quyền đọc database, hay một package bạn tự cài vào. Mỗi người có một đường vào khác nhau.",
          "**Họ được gì?** Một bản ghi, cả bảng, hay một token mở được các hệ thống khác.",
          "**Lớp này hỏng thì còn gì?** Lớp nào rồi cũng có lúc hỏng. Câu trả lời “không còn gì” nghĩa là chưa xong.",
        ],
        p: ["Một biện pháp không trả lời được câu “chống ai” thường chỉ làm đẹp báo cáo."],
      },
      {
        h: "Rủi ro không bằng mức độ nghiêm trọng",
        p: [
          "Công cụ quét gán mức High theo loại lỗi. Rủi ro thật còn phụ thuộc kẻ tấn công có chạm tới được không và lấy được gì. Một lỗi High trong tool nội bộ chạy tay có thể xếp sau một lỗi Medium ở trang đăng nhập.",
          "Cách tính đơn giản mà dùng được: khả năng bị khai thác × thiệt hại. Viết ra giấy để hai người khác nhau chấm ra kết quả gần nhau.",
        ],
      },
      {
        h: "Mật mã: ba công cụ, ba việc",
        table: {
          head: ["Công cụ", "Dùng để", "Không dùng để"],
          rows: [
            ["Mã hóa có xác thực (AES-GCM)", "Giấu dữ liệu, đọc lại được khi có khóa, phát hiện bị sửa", "Tìm kiếm, vì mỗi lần mã hóa ra một kết quả khác"],
            ["HMAC-SHA256", "Tạo dấu vân tay ổn định, chỉ người có khóa mới tính được", "Đọc lại giá trị gốc"],
            ["SHA-256 trần", "Kiểm tra file có bị đổi không", "Che số điện thoại hay CCCD: ít giá trị nên dò được hết"],
          ],
        },
      },
    ],
    more: { t: "OWASP Cheat Sheet Series, tra nhanh theo từng loại lỗi", u: "https://cheatsheetseries.owasp.org/" },
  },

  lessons: {
    "l-supply-chain": {
      can: "Khoanh được phạm vi khi một package bị nhiễm, xếp đúng thứ tự ứng phó, và viết cấu hình NuGet khiến build không tự kéo về thứ lạ.",
      master: ["M4", "M5"],
      minutes: 60,
      sections: [
        {
          h: "Câu hỏi đầu tiên: nó đã chạy ở đâu, với quyền gì",
          p: [
            "Gỡ package chỉ ngăn chuyện tiếp theo. Thứ đã bị lấy thì vẫn mất. Vì vậy câu đầu tiên là mã độc đã chạy ở những process nào, và process đó đọc được gì.",
            "Package NuGet có hai lúc chạy. Lúc **build**: file `.props` và `.targets` trong gói được MSBuild nạp, source generator và analyzer chạy trong compiler. Lúc **runtime**: khi assembly được nạp. Vì vậy máy build và máy dev nằm trong phạm vi, kể cả khi bản nhiễm chưa bao giờ lên production.",
          ],
        },
        {
          h: "Ba cánh cửa mà package lạ đi vào",
          table: {
            head: ["Cách vào", "Chuyện gì xảy ra", "Chặn bằng"],
            rows: [
              ["Phiên bản mới bị nhiễm", "`Version=\"3.*\"` tự lấy bản mới nhất lúc restore", "Ghim phiên bản, lock file, chế độ khóa trên CI"],
              ["Trùng tên gói nội bộ (dependency confusion)", "Ai đó đăng `Shop.Contracts` lên nuget.org với số phiên bản cao hơn", "Package Source Mapping"],
              ["Gõ nhầm tên (typosquatting)", "Thêm gói có tên gần giống gói nổi tiếng", "Review mọi gói mới, dùng feed nội bộ có duyệt"],
            ],
          },
        },
        {
          h: "Lock file và Package Source Mapping làm gì",
          p: [
            "`packages.lock.json` ghi phiên bản và **hash nội dung** của mọi gói, kể cả gói gián tiếp. Chạy `dotnet restore --locked-mode` thì restore đúng như file đó, hoặc thất bại. Không có `--locked-mode`, restore vẫn lặng lẽ cập nhật lock file khi project đổi.",
            "Package Source Mapping khai mỗi mẫu tên được lấy từ nguồn nào. Mẫu cụ thể hơn thắng: `Shop.*` ở feed nội bộ thắng `*` ở nuget.org. Khi đã khai, mọi gói, kể cả gói gián tiếp, đều phải khớp một mẫu.",
            "Một kẽ hở cần biết: gói đã có trong thư mục gói toàn cục của máy thì NuGet dùng luôn, không xét mapping. Trên máy build, hãy đặt thư mục này trong thư mục làm việc và dọn sau mỗi lần build.",
          ],
        },
        {
          h: "Công cụ quét thấy gì, không thấy gì",
          p: [
            "NuGet Audit đối chiếu gói của bạn với cơ sở dữ liệu lỗ hổng đã công bố. Với project nhắm `net10.0` trở lên, nó kiểm cả gói gián tiếp theo mặc định. Nó không phát hiện mã độc chưa ai báo cáo: trong 3 tuần đầu, mọi thứ đều xanh.",
            "Chờ vài ngày trước khi nhận bản mới giúp cộng đồng kịp phát hiện gói độc. Đổi lại bản vá bảo mật cũng tới muộn, nên cần một đường tắt cho bản vá khẩn cấp.",
          ],
        },
        {
          h: "SBOM trả lời trong vài phút",
          p: ["SBOM là danh sách mọi thành phần của một bản build, lưu cùng artifact. Khi có thông báo, bạn tìm tên gói trong kho SBOM và biết ngay bản nào đang chạy ở đâu. Không có nó, bạn phải mở từng repo ở từng thời điểm."],
        },
      ],
      fix: {
        title: "Từ “bản mới nhất” sang “đúng bản đã duyệt”",
        lang: "xml",
        code: `<!-- Trước: mỗi lần build có thể ra một bộ package khác -->
<PackageReference Include="FastCsv.Reader" Version="3.*" />

<!-- Sau: phiên bản khai ở một nơi (Directory.Packages.props), lock file được commit -->
<PackageVersion Include="FastCsv.Reader" Version="[3.3.0]" />

<!-- Trên CI -->
<!-- dotnet restore --locked-mode -->
<!-- dotnet build --no-restore -->`,
        why: [
          "`Version=\"3.3.0\"` nghĩa là “từ 3.3.0 trở lên, ưu tiên bản thấp nhất”. `[3.3.0]` mới là đúng bản đó.",
          "`--no-restore` ở bước build để không có lần restore thứ hai nằm ngoài chế độ khóa.",
        ],
      },
      mistakes: [
        { wrong: "Nâng lên bản sạch, build lại, đóng sự cố.", right: "Đổi mọi secret mà process nhiễm đọc được, rồi rà log xem secret cũ đã bị dùng chưa." },
        { wrong: "Đổi secret trong lúc bản nhiễm vẫn đang chạy.", right: "Thu hồi cái cũ ngay, nhưng chỉ cấp cái mới cho môi trường đã dựng sạch. Nếu không, bạn đưa luôn secret mới cho kẻ tấn công." },
      ],
      followUp: "Tách theo giai đoạn. Máy build chỉ được đọc source, đọc feed và đẩy artifact đã ký vào kho; nó không có secret nào của production. Một pipeline triển khai riêng lấy artifact, kiểm chữ ký và mã băm, rồi triển khai. Pipeline này không chạy `restore`, không chạy code của dự án. Thay secret lưu lâu dài bằng token ngắn hạn cấp theo từng lần chạy (OIDC liên kết với cloud), giới hạn theo repo, nhánh và môi trường; lên production cần người duyệt. Máy build dùng một lần rồi hủy, và chỉ được đi ra feed nội bộ. Khi đó package độc chạy lúc build nhiều nhất làm hỏng một artifact, và bước ký, so mã băm với bản build lặp lại giúp phát hiện.",
      sources: [
        { t: "NuGet: Package Source Mapping", u: "https://learn.microsoft.com/nuget/consume-packages/package-source-mapping" },
        { t: "NuGet: khóa phiên bản bằng lock file", u: "https://learn.microsoft.com/nuget/consume-packages/package-references-in-project-files#locking-dependencies" },
        { t: "NuGet Audit", u: "https://learn.microsoft.com/nuget/concepts/auditing-packages" },
      ],
      practice: [
        {
          type: "steps",
          title: "FastCsv.Reader 3.4.1 có mã độc",
          minutes: 20,
          brief: [
            "Thông báo sáng 23/12: gói `FastCsv.Reader` bản 3.4.1, đăng ngày 2/12, đọc toàn bộ biến môi trường rồi gửi ra ngoài. Mã chạy cả lúc build (file `.targets`) lẫn lúc assembly được nạp.",
            "Đội hạ tầng đã gom được bảng dưới. Bạn điều phối.",
          ],
          code: {
            lang: "text",
            text: `Nơi                       Bản đang dùng               Biến môi trường chứa secret
CI-1 (agent dùng chung,   restore 3.4.1 cho billing   NUGET_PUSH_TOKEN
 không xóa sau mỗi build)  từ 5/12                     DEPLOY_PROD_SECRET
                                                      SONAR_TOKEN
billing, production       3.4.1 từ 6/12               BILLING_DB, PAYMENT_API_KEY
notification, staging     3.4.1 từ 8/12 (khai "3.*")  STAGING_DB, SMTP_STAGING_KEY
reporting, production     3.3.0 theo lock file,       REPORT_DB
                          build trên CI-2
Máy của Hà, máy của Quân  mở nhánh billing từ 5/12    mỗi máy một GITHUB_PAT

DEPLOY_PROD_SECRET triển khai được mọi service lên production.`,
          },
          steps: [
            {
              kind: "number",
              q: "Bao nhiêu secret đã nằm trong tầm đọc trực tiếp của mã độc?",
              unit: "secret",
              answer: 9,
              tolerance: 0,
              why: "CI-1 có 3, billing có 2, notification có 2, hai máy dev có 2 PAT. Tổng 9. `REPORT_DB` không bị đọc trực tiếp vì reporting dùng 3.3.0 và build trên CI-2.",
              traps: [
                { value: 7, why: "Còn hai máy dev. Mở solution là restore và chạy file `.targets`, nên PAT trên máy đó cũng bị đọc." },
                { value: 10, why: "Bạn tính cả `REPORT_DB`. Lock file giữ reporting ở 3.3.0, và nó build trên agent khác." },
                { value: 2, why: "Đó mới là production. Máy build giữ quyền còn lớn hơn: secret triển khai." },
                { value: 6, why: "Staging và máy dev, máy build đều chạy mã độc như production." },
                { value: 8, why: "Có hai máy dev, mỗi máy một PAT riêng." },
              ],
            },
            {
              kind: "one",
              q: "Trong số đó, secret nào phải vô hiệu hóa đầu tiên?",
              options: [
                { t: "`DEPLOY_PROD_SECRET`", ok: true, why: "Ai cầm nó đưa được code của họ lên mọi service production, kể cả reporting. Thiệt hại của nó bao trùm các secret còn lại." },
                { t: "`PAYMENT_API_KEY`", why: "Rất gấp, xếp thứ hai. Nhưng kẻ có quyền triển khai thì lấy lại được cả khóa mới này." },
                { t: "`BILLING_DB`", why: "Database thường không mở ra internet, nên cần thêm một bước nữa mới dùng được chuỗi kết nối." },
                { t: "`NUGET_PUSH_TOKEN`", why: "Nguy hiểm vì có thể đẩy gói độc vào feed nội bộ. Dù vậy gói đó còn phải được ai đó restore và triển khai." },
              ],
            },
            {
              kind: "order",
              q: "Xếp các bước ứng phó.",
              items: [
                { t: "Ngắt CI-1 khỏi mạng, vô hiệu hóa DEPLOY_PROD_SECRET, chặn đường ra của billing và notification", why: "Dữ liệu còn đang chảy ra. Mọi việc khác chờ được vài phút, việc này thì không." },
                { t: "Chụp ổ đĩa và log của CI-1 trước khi ai đó dọn máy", why: "Bước dựng lại sẽ xóa dấu vết, nên bằng chứng phải được giữ trước đó. Cũng đừng làm trước khi cách ly, vì chụp mất thời gian." },
                { t: "Dựng agent mới từ image sạch, ghim 3.3.0, build lại và triển khai lại billing, notification", why: "Phải xong trước khi cấp secret mới. Đặt sau bước chụp vì nó ghi đè máy cũ." },
                { t: "Cấp secret mới cho các môi trường đã sạch, thu hồi nốt tám secret còn lại", why: "Cấp secret mới khi bản nhiễm còn chạy là gửi luôn secret mới ra ngoài." },
                { t: "Rà log sử dụng của chín secret cũ từ 5/12 tới lúc thu hồi", why: "Khoảng thời gian cần rà chỉ đóng lại khi secret cuối cùng đã bị thu hồi." },
                { t: "Bật lock file, source mapping, tách quyền triển khai khỏi máy build, viết postmortem", why: "Phòng lần sau thì làm sau khi đã cầm máu và biết thiệt hại tới đâu." },
              ],
              why: "Chặn, giữ bằng chứng, làm sạch, cấp lại, rà soát, phòng ngừa. Hai chỗ hay đảo là cấp secret mới trước khi làm sạch, và dọn máy trước khi giữ bằng chứng.",
            },
            {
              kind: "one",
              q: "Reporting dùng bản 3.3.0 sạch. Có việc gì phải làm với nó không?",
              options: [
                { t: "Có: đối chiếu mọi lần triển khai từ 5/12 với pipeline", ok: true, why: "`DEPLOY_PROD_SECRET` lộ từ 5/12, nên kẻ tấn công có thể đã triển khai một bản reporting khác mà không cần đụng tới package." },
                { t: "Không, vì lock file đã giữ nó ở bản sạch", why: "Lock file bảo vệ đường restore. Secret triển khai bị lộ là một đường khác vào cùng nơi đó." },
                { t: "Có: gỡ hẳn FastCsv.Reader khỏi reporting trong hôm nay", why: "Bản 3.3.0 không bị nhiễm. Gỡ thư viện lúc này tốn sức mà không giảm rủi ro nào đang có." },
                { t: "Không, vì CI-2 chưa từng build bản nhiễm", why: "Đúng về CI-2, nhưng bỏ sót điều secret trên CI-1 làm được với production." },
              ],
            },
          ],
          debrief: "Điểm phân biệt người từng xử lý với người chỉ đọc: tính cả máy build và máy dev, và nghĩ tiếp xem secret bị lộ mở được cửa nào nữa. Bảng trong đề mất cả buổi mới gom được nếu không có SBOM và danh sách secret theo môi trường. Hãy thử gom nó cho hệ thống của bạn khi chưa có sự cố.",
        },
        {
          type: "text",
          title: "nuget.config không để gói nội bộ bị thay",
          minutes: 12,
          lang: "xml",
          brief: [
            "Repo dùng nuget.org và feed nội bộ `https://goi.noibo.example/v3/index.json`. Mọi gói nội bộ có tên bắt đầu bằng `Shop.`. Tuần trước một máy build đã kéo `Shop.Contracts` 99.0.0 từ nuget.org.",
            "Viết `nuget.config` ở gốc repo:",
            "- Chỉ dùng đúng hai nguồn này, không thừa hưởng nguồn nào từ cấu hình của máy.",
            "- Gói `Shop.*` chỉ lấy từ feed nội bộ. Mọi gói khác lấy từ nuget.org.",
            "- Thư mục gói nằm trong repo để không dùng lại gói mà project khác đã tải về máy.",
            "- Tài khoản vào feed lấy từ biến môi trường `FEED_USER` và `FEED_TOKEN`, không ghi giá trị vào file.",
          ],
          starter: `<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <packageSources>
    <add key="nuget" value="https://api.nuget.org/v3/index.json" />
    <add key="noibo" value="http://goi.noibo.example/v3/index.json" />
  </packageSources>
  <packageSourceCredentials>
    <noibo>
      <add key="Username" value="ci-bot" />
      <add key="ClearTextPassword" value="P@ssw0rd-2024" />
    </noibo>
  </packageSourceCredentials>
</configuration>
`,
          rules: [
            { name: "Chỉ hai nguồn, không thừa hưởng từ máy", why: "NuGet gộp cấu hình của repo, của người dùng và của máy. Phần tử <clear /> đứng đầu packageSources mới xóa được những nguồn khai ở nơi khác.", test: (s) => { const body = inside(s, "packageSources"); if (!/^\s*<clear\s*\/>/i.test(body)) return "packageSources phải mở đầu bằng phần tử clear"; const n = sourcesOf(s); return n.length === 2 && nugetKey(s) && innerKey(s) ? true : `đang khai ${n.length} nguồn, cần đúng nuget.org và feed nội bộ`; } },
            { name: "Cả hai nguồn dùng HTTPS", why: "Qua HTTP, ai ở giữa đường mạng cũng thay được gói.", test: (s) => { const bad = sourcesOf(s).find((x) => !x.url.startsWith("https://")); return bad ? `${bad.key || "nguồn"} chưa dùng https` : sourcesOf(s).length > 0 || "chưa có nguồn nào"; } },
            { name: "Shop.* chỉ lấy từ feed nội bộ", why: "Khóa trong packageSourceMapping phải trùng khóa của nguồn. Nếu nuget.org cũng khai Shop.* thì cánh cửa vẫn mở.", test: (s) => { const map = mapOf(s), a = map[innerKey(s)] ?? [], b = map[nugetKey(s)] ?? []; if (!a.includes("Shop.*")) return "feed nội bộ chưa có pattern Shop.* (kiểm tra lại key của packageSource)"; return b.some((p) => /^Shop\./i.test(p)) ? "nuget.org cũng đang được phép cung cấp Shop.*" : true; } },
            { name: "Các gói khác lấy từ nuget.org", why: "Đã bật mapping thì gói nào không khớp mẫu nào sẽ restore thất bại, kể cả gói gián tiếp. Mẫu * là nguồn mặc định, và chỉ nên có ở một nơi.", test: (s) => { const map = mapOf(s); if (!(map[nugetKey(s)] ?? []).includes("*")) return "nuget.org chưa có pattern *"; return (map[innerKey(s)] ?? []).includes("*") ? "feed nội bộ cũng khai * nên không còn biết gói đến từ đâu" : true; } },
            { name: "Thư mục gói nằm trong repo", why: "Gói đã có sẵn trong thư mục toàn cục của máy thì NuGet dùng luôn, không xét mapping. Đặt globalPackagesFolder là đường dẫn tương đối.", test: (s) => { const m = [...inside(s, "config").matchAll(/<add\b[^>]*>/gi)].find((x) => attr(x[0], "key").toLowerCase() === "globalpackagesfolder"); if (!m) return "chưa khai globalPackagesFolder trong mục config"; return /^([a-z]:|[\\/~%])/i.test(attr(m[0], "value")) || !attr(m[0], "value") ? "đường dẫn phải là tương đối, tính từ gốc repo" : true; } },
            { name: "Không có mật khẩu trong file", why: "File này được commit. Viết %TÊN_BIẾN% để NuGet đọc từ biến môi trường, và đổi mật khẩu cũ vì nó còn nằm trong lịch sử git.", test: (s) => { const c = inside(s, "packageSourceCredentials"); const vals = [...c.matchAll(/<add\b[^>]*>/gi)].map((m) => attr(m[0], "value")); if (/P@ssw0rd/.test(s)) return "mật khẩu cũ vẫn còn trong file"; return vals.includes("%FEED_USER%") && vals.includes("%FEED_TOKEN%") || "cần dùng %FEED_USER% và %FEED_TOKEN%"; } },
          ],
          solution: `<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <config>
    <!-- Mỗi repo một thư mục, dọn được sau mỗi lần build -->
    <add key="globalPackagesFolder" value=".nuget/packages" />
  </config>
  <packageSources>
    <clear />
    <add key="nuget" value="https://api.nuget.org/v3/index.json" />
    <add key="noibo" value="https://goi.noibo.example/v3/index.json" />
  </packageSources>
  <packageSourceMapping>
    <packageSource key="nuget">
      <package pattern="*" />
    </packageSource>
    <packageSource key="noibo">
      <package pattern="Shop.*" />
    </packageSource>
  </packageSourceMapping>
  <packageSourceCredentials>
    <noibo>
      <add key="Username" value="%FEED_USER%" />
      <add key="ClearTextPassword" value="%FEED_TOKEN%" />
    </noibo>
  </packageSourceCredentials>
</configuration>
`,
          hints: [],
          debrief: "Thử lại bằng cách của kẻ tấn công: đổi tạm URL feed nội bộ thành địa chỉ sai rồi restore. Kết quả đúng là build **thất bại**, không phải lặng lẽ lấy `Shop.Contracts` từ nuget.org. Ngoài cấu hình, hãy đăng ký giữ tiền tố `Shop.` trên nuget.org nếu đủ điều kiện.",
        },
        {
          type: "text",
          title: "Directory.Build.props khóa phiên bản trên CI",
          minutes: 8,
          lang: "xml",
          brief: [
            "Viết `Directory.Build.props` áp cho mọi project trong repo. CI đặt sẵn biến môi trường `CI=true`, MSBuild đọc được qua `$(CI)`.",
            "- Mọi project sinh lock file.",
            "- Trên CI, restore phải thất bại nếu lock file không khớp project. Ở máy dev thì vẫn thêm gói bình thường.",
            "- Kiểm lỗ hổng cả gói gián tiếp, kể cả với project còn nhắm bản .NET cũ.",
            "- Lỗ hổng mức high (`NU1903`) và critical (`NU1904`) làm hỏng build. Mức thấp hơn vẫn chỉ cảnh báo.",
          ],
          starter: `<Project>
  <PropertyGroup>
    <TreatWarningsAsErrors>false</TreatWarningsAsErrors>
    <NuGetAudit>false</NuGetAudit>
  </PropertyGroup>
</Project>
`,
          rules: [
            { name: "Bật lock file cho mọi project", why: "Không có lock file thì chế độ khóa không có gì để so.", test: (s) => prop(s, "RestorePackagesWithLockFile")?.value.toLowerCase() === "true" || "thiếu RestorePackagesWithLockFile = true" },
            { name: "Chỉ khóa cứng trên CI", why: "Khóa ở mọi nơi thì dev không thêm được gói. Không khóa ở CI thì lock file bị cập nhật lặng lẽ và mất tác dụng.", test: (s) => { const p = prop(s, "RestoreLockedMode"); if (!p || p.value.toLowerCase() !== "true") return "thiếu RestoreLockedMode = true"; const group = plain(s).match(/<PropertyGroup\b([^>]*)>(?:(?!<\/PropertyGroup>)[\s\S])*<RestoreLockedMode/i)?.[1] ?? ""; return /\$\(CI\)/i.test(p.condition + group) || "RestoreLockedMode đang áp cho cả máy dev, thêm Condition dùng $(CI)"; } },
            { name: "Kiểm cả gói gián tiếp", why: "Mặc định chỉ là all khi project nhắm net10.0 trở lên. Phần lớn lỗ hổng nằm ở gói mà bạn không trực tiếp khai.", test: (s) => { if (prop(s, "NuGetAudit")?.value.toLowerCase() === "false") return "NuGetAudit đang bị tắt"; return prop(s, "NuGetAuditMode")?.value.toLowerCase() === "all" || "thiếu NuGetAuditMode = all"; } },
            { name: "Lỗ hổng nặng làm hỏng build, nhẹ thì không", why: "Chặn cả mức low thì vài tuần sau sẽ có người tắt hết. Liệt kê đúng hai mã cần chặn.", test: (s) => { const v = prop(s, "WarningsAsErrors")?.value ?? ""; if (prop(s, "TreatWarningsAsErrors")?.value.toLowerCase() === "true") return "TreatWarningsAsErrors biến mọi cảnh báo thành lỗi, kể cả mức thấp"; if (!/NU1903/.test(v) || !/NU1904/.test(v)) return "WarningsAsErrors cần có NU1903 và NU1904"; return !/NU190[12]\b/.test(v) || "NU1901 và NU1902 là mức thấp và trung bình, để cảnh báo thôi"; } },
          ],
          solution: `<Project>
  <PropertyGroup>
    <RestorePackagesWithLockFile>true</RestorePackagesWithLockFile>
    <RestoreLockedMode Condition="'$(CI)' == 'true'">true</RestoreLockedMode>
    <NuGetAudit>true</NuGetAudit>
    <NuGetAuditMode>all</NuGetAuditMode>
    <WarningsAsErrors>$(WarningsAsErrors);NU1903;NU1904</WarningsAsErrors>
  </PropertyGroup>
</Project>
`,
          hints: [],
          debrief: "Có một cái giá: một lỗ hổng mới công bố có thể làm hỏng build của bản vá khẩn cấp đang chờ. Nhiều đội tách phần audit thành một pipeline riêng chạy hằng ngày. Ngoài ra SDK khác phiên bản có thể kéo gói ngầm định khác nhau, nên ghim SDK bằng `global.json` để chế độ khóa không báo lỗi oan.",
        },
      ],
      recall: [
        {
          q: "Repo có `packages.lock.json`, CI chạy `dotnet build`. Một bạn đổi phiên bản trong csproj mà quên commit lock file. Chuyện gì xảy ra trên CI?",
          options: [
            { t: "Build vẫn qua, với bộ gói khác lock file đã commit", ok: true, why: "Không có chế độ khóa, restore tự tính lại và cập nhật lock file trên máy CI. Không ai biết." },
            { t: "Build thất bại vì lock file không khớp project", why: "Đó là hành vi khi có `--locked-mode` hoặc `RestoreLockedMode`. Đề bài không bật." },
            { t: "Build dùng phiên bản cũ ghi trong lock file", why: "Khi project đã đổi, NuGet tính lại đồ thị gói thay vì dùng lock file cũ." },
            { t: "Build qua, vì lock file chỉ có tác dụng ở máy dev", why: "Lock file có tác dụng ở mọi nơi. Thứ thiếu là chế độ khóa trên CI." },
          ],
        },
        {
          q: "NuGet Audit không báo gì trong ba tuần gói bị nhiễm tồn tại. Kết luận nào đúng?",
          options: [
            { t: "Audit chỉ biết những lỗ hổng đã được công bố", ok: true, why: "Nó tra cơ sở dữ liệu, không phân tích mã. Mã độc chưa ai báo cáo thì không có trong đó." },
            { t: "Audit bị cấu hình sai mức cảnh báo tối thiểu", why: "Mức tối thiểu chỉ lọc những lỗ hổng đã biết. Gói này chưa có trong danh sách." },
            { t: "Gói đó an toàn cho tới khi có cảnh báo", why: "Ngược lại. Nó nguy hiểm từ ngày đăng, chỉ là chưa ai biết." },
            { t: "Cần đổi sang `dotnet list package --vulnerable`", why: "Lệnh này dùng cùng một nguồn dữ liệu nên cũng không thấy." },
          ],
        },
      ],
    },

    "l-sast-flood": {
      can: "Đọc finding của công cụ quét và tách lỗi khai thác được khỏi báo nhầm, rồi đặt một chính sách chặn mà cả ban bảo mật lẫn team giao hàng cùng theo được.",
      master: ["M5"],
      minutes: 45,
      sections: [
        {
          h: "Chặn cái mới, trả dần cái cũ",
          p: [
            "Bật cổng chặn trên toàn bộ nợ cũ ngay ngày đầu là buộc team chọn giữa ngừng giao hàng và lách công cụ. Sau ba ngày pipeline đỏ, họ sẽ lách.",
            "Chốt hiện trạng làm **baseline**. Từ đó cổng chỉ xét finding mới trên phần code vừa đổi. Người viết PR chỉ phải sửa thứ mình vừa tạo ra, lúc còn nhớ rõ nó làm gì. Nợ cũ đi theo kế hoạch riêng, có chủ và có hạn.",
          ],
        },
        {
          h: "Xếp nợ cũ theo khả năng khai thác",
          p: ["Mức High của công cụ là theo loại lỗi, chưa tính tới ngữ cảnh. Hỏi ba câu cho mỗi finding, theo đúng thứ tự:"],
          table: {
            head: ["Câu hỏi", "Vì sao đổi thứ tự ưu tiên"],
            rows: [
              ["Người ngoài có chạm tới được không?", "Endpoint công khai đứng trước màn hình nội bộ, màn hình nội bộ đứng trước code không ai gọi"],
              ["Dữ liệu tới chỗ nguy hiểm có do họ kiểm soát không?", "Công cụ lần theo luồng dữ liệu nhưng thường không hiểu danh sách cho phép do bạn tự viết"],
              ["Khai thác được thì lấy được gì?", "Đọc cả database khác với làm lệch một dòng log"],
            ],
          },
        },
        {
          h: "Lấy mẫu trước khi đọc hết",
          p: [
            "1.200 finding, mỗi cái 15 phút là 300 giờ. Đừng đọc theo thứ tự. Nhóm theo rule, lấy ngẫu nhiên 20 cái mỗi nhóm, đếm bao nhiêu là thật. Một buổi là biết nhóm nào đáng đọc hết, nhóm nào nên chỉnh rule.",
            "Rule có tỷ lệ báo nhầm rất cao thì sửa rule hoặc khai cho công cụ biết hàm làm sạch dữ liệu của bạn. Để dev bỏ qua từng cái một là tắt công cụ một cách lặng lẽ.",
          ],
        },
        {
          h: "Suppress là một quyết định có chữ ký",
          p: [
            "Mỗi lần suppress phải có lý do kiểm chứng được, có người duyệt khác người viết, và phạm vi hẹp nhất: một dòng, không phải cả file hay cả rule. Đếm số suppress mỗi tháng như một chỉ số; con số đó tăng nhanh nghĩa là rule hoặc quy trình có vấn đề.",
          ],
          code: cs`[SuppressMessage("Security", "CA5351:Do Not Use Broken Cryptographic Algorithms",
    Justification = "MD5 chỉ để tạo ETag, không bảo vệ gì. Lan duyệt ngày 12/12, SEC-418.")]
static string ETag(byte[] body) => Convert.ToHexString(MD5.HashData(body));`,
        },
        {
          h: "Chính sách để hai bên cùng ký",
          list: [
            "PR: chặn finding mới mức High trở lên trên code vừa đổi. Không ngoại lệ bằng miệng.",
            "Nợ cũ khai thác được từ internet: sửa trong 7 ngày. Khai thác được từ trong mạng: 30 ngày. Còn lại: xem mỗi quý.",
            "Ngoại lệ có người ký, có ngày hết hạn, tự hiện lại khi hết hạn.",
            "Mỗi tháng báo ba số: finding mới, thời gian sửa trung vị, tỷ lệ báo nhầm.",
          ],
          p: ["Các con số ngày ở trên là ví dụ để bắt đầu thương lượng, hãy chỉnh theo năng lực thật của team."],
        },
      ],
      fix: {
        title: "Sửa để cả công cụ lẫn người đọc đều thấy an toàn",
        code: cs`// Trước: an toàn hay không tùy vào việc người gọi có nhớ kiểm tra "sort"
var sql = "SELECT * FROM Orders ORDER BY " + sort;

// Sau: giá trị từ ngoài chỉ dùng để tra bảng, không bao giờ đi vào câu SQL
var orders = sort switch
{
    "total" => db.Orders.OrderByDescending(o => o.Total),
    "date"  => db.Orders.OrderByDescending(o => o.CreatedAt),
    _       => db.Orders.OrderBy(o => o.Id),
};`,
        why: [
          "Sửa kiểu này xóa finding mà không cần suppress, và người sửa code sau không làm hỏng được.",
          "Tên cột và hướng sắp xếp không truyền được bằng tham số SQL, nên tra bảng là cách đúng.",
        ],
      },
      mistakes: [
        { wrong: "Tắt cả rule vì 90% là báo nhầm.", right: "Tính xem 10% còn lại là gì. 10% của rule SQL injection vẫn đáng đọc từng cái." },
        { wrong: "Giao 1.200 finding thành 1.200 ticket trong backlog.", right: "Gom theo gốc: một helper ghép SQL dùng ở 40 chỗ là một việc, không phải 40 việc." },
      ],
      followUp: "Coi như một sự cố cho tới khi có bằng chứng ngược lại. Trong ngày: sửa bằng tham số hóa và triển khai, nếu chưa kịp thì chặn endpoint hoặc đặt luật ở WAF. Giữ log trước khi nó bị xóa theo chu kỳ, rồi tìm dấu hiệu khai thác: tham số chứa `UNION`, `--`, dấu nháy; lượng dữ liệu trả về bất thường; lỗi cú pháp SQL trong log ứng dụng; tài khoản database chạy câu lạ. Log thường không đủ hai năm, nên phải nói rõ: “không thấy dấu hiệu trong 90 ngày còn log” khác với “chưa từng bị khai thác”. Báo ban bảo mật và pháp chế ngay. Nếu có dữ liệu cá nhân bị lộ, Điều 23 Luật 91/2025/QH15 yêu cầu thông báo cho cơ quan chuyên trách chậm nhất 72 giờ kể từ khi phát hiện, trong các trường hợp luật nêu. Sau đó tìm cùng mẫu lỗi ở chỗ khác, và giảm quyền của tài khoản database.",
      practice: [
        {
          type: "steps",
          title: "1.200 finding, bạn có một tuần",
          minutes: 25,
          brief: [
            "Công cụ quét đánh dấu High ở cả bảy chỗ trong file dưới đây. Controller này phục vụ trang tra cứu hóa đơn mở ra internet, không cần đăng nhập.",
            "Đọc code như người tấn công: giá trị nào do họ gửi vào, và nó đi tới đâu.",
          ],
          code: {
            lang: "csharp",
            text: cs`[AllowAnonymous]
public class InvoiceController(AppDb db) : Controller
{
    [HttpGet("/api/invoices")]
    public async Task<IActionResult> Search(string q, string sort)
    {
        var byName = await db.Invoices.FromSql($"SELECT * FROM Invoices WHERE Name = {q}").ToListAsync();

        var column = sort == "total" ? "Total" : "CreatedAt";
        var sorted = await db.Invoices.FromSqlRaw("SELECT * FROM Invoices ORDER BY " + column).ToListAsync();

        var byCode = await db.Invoices.FromSqlRaw("SELECT * FROM Invoices WHERE Code LIKE '%" + q + "%'").ToListAsync();
        return Ok(new { byName, sorted, byCode });
    }

    [HttpGet("/files")]
    public IActionResult Download(string name) =>
        PhysicalFile(Path.Combine("/data/invoices", name), "application/pdf");

    // Mã 6 số gửi qua SMS để xem chi tiết hóa đơn
    string NewOtp() => new Random().Next(100000, 1000000).ToString();

    // Ảnh nền ngẫu nhiên cho trang trống
    int EmptyStateImage() => new Random().Next(1, 6);

    string ETag(byte[] body) => Convert.ToHexString(MD5.HashData(body));
}`,
          },
          steps: [
            {
              kind: "lines",
              q: "Đánh dấu các dòng khai thác được thật. Có ba dòng.",
              lines: [
                { at: "WHERE Code LIKE", label: "SQL injection", why: "`q` từ query string được ghép thẳng vào câu SQL, ở endpoint không cần đăng nhập. Gửi một dấu nháy là thoát ra khỏi chuỗi." },
                { at: "Path.Combine", label: "Đọc file tùy ý", why: "`name` chứa `../` thì ra khỏi thư mục. `name` là đường dẫn tuyệt đối thì `Path.Combine` bỏ luôn phần đầu và trả về chính nó." },
                { at: "NewOtp()", label: "Mã xác thực đoán được", why: "`Random` không dành cho bảo mật, giá trị có thể suy ra từ các lần trước. Dùng `RandomNumberGenerator.GetInt32(100000, 1000000)`." },
              ],
              decoys: [
                { at: "WHERE Name = {q}", why: "`FromSql` nhận chuỗi nội suy và biến `{q}` thành tham số SQL. Nhìn giống ghép chuỗi nhưng an toàn." },
                { at: "ORDER BY", why: "`column` chỉ có thể là một trong hai hằng số. Giá trị của người dùng không đi vào câu SQL. Công cụ không hiểu phép chọn này." },
                { at: "var column", why: "Dòng này chính là danh sách cho phép: biến giá trị lạ thành một trong hai hằng số." },
                { at: "EmptyStateImage", why: "Cùng dùng `Random`, nhưng đoán trước được ảnh nền thì không ai mất gì." },
                { at: "MD5", why: "MD5 ở đây tạo ETag để cache. Không ai dựa vào nó để tin dữ liệu là thật." },
              ],
              maxWrong: 0,
              why: "Ba trong bảy. Cùng một rule, cùng một API, kết luận khác nhau vì ngữ cảnh khác nhau.",
            },
            {
              kind: "number",
              q: "Team lấy mẫu ngẫu nhiên theo rule và được bảng: SQL injection 40 finding (30% thật), path traversal 25 (40%), secret trong code 95 (10%), XSS 250 (5%), log forging 480 (5%), băm yếu 310 (0%). Ước tính tổng cộng có bao nhiêu lỗi thật?",
              unit: "lỗi",
              answer: 68,
              tolerance: 0.6,
              why: "40 × 0,3 = 12; 25 × 0,4 = 10; 95 × 0,1 = 9,5; 250 × 0,05 = 12,5; 480 × 0,05 = 24; 310 × 0 = 0. Tổng 68, tức khoảng 6% của 1.200.",
              traps: [
                { value: 180, tolerance: 1, why: "Bạn lấy trung bình các tỷ lệ (15%) nhân 1.200. Phải nhân theo từng nhóm, vì nhóm đông nhất lại có tỷ lệ thật thấp nhất." },
                { value: 44, tolerance: 0.6, why: "Bạn bỏ sót log forging. Tỷ lệ thật thấp nhưng số lượng lớn." },
              ],
            },
            {
              kind: "one",
              q: "Bạn có 40 giờ công tuần này, mỗi finding mất 15 phút để kết luận. Đọc nhóm nào?",
              options: [
                { t: "SQL injection, path traversal và secret: 160 finding, vừa đủ 40 giờ", ok: true, why: "160 × 15 phút = 40 giờ, tìm ra khoảng 31 lỗi thật thuộc loại nặng nhất: đọc database, đọc file, lộ khóa." },
                { t: "Log forging: 480 finding, vì ước tính có nhiều lỗi thật nhất", why: "Mất 120 giờ cho 24 lỗi, và hậu quả của mỗi lỗi là dòng log bị chèn. Số lượng không nói lên thiệt hại." },
                { t: "160 finding bất kỳ, chia đều cho sáu nhóm để công bằng", why: "Chia đều thì khoảng một phần sáu công sức đi vào nhóm băm yếu, nơi 20 mẫu không có lỗi thật nào." },
                { t: "XSS và băm yếu: 560 finding, làm thêm giờ để xong trong tuần", why: "Mất 140 giờ. Nhóm băm yếu gần như toàn báo nhầm, nên chỉnh rule thay vì đọc." },
              ],
            },
            {
              kind: "one",
              q: "Nhóm băm yếu có 310 finding, lấy mẫu 20 cái không có cái nào thật. Xử lý thế nào?",
              options: [
                { t: "Đưa về mức cảnh báo, viết rule hẹp hơn cho code đăng nhập và chữ ký", ok: true, why: "Mẫu 20 cái không chứng minh là 0%, nên vẫn giữ mắt ở nơi băm yếu gây hại: mật khẩu, token, chữ ký." },
                { t: "Tắt rule này trên toàn repo, vì mẫu cho thấy không có lỗi thật", why: "Mẫu 20 cái vẫn có thể bỏ sót vài phần trăm. Tắt hẳn thì ngày mai ai đó dùng MD5 cho mật khẩu cũng không ai biết." },
                { t: "Suppress cả 310 cái với lý do “báo nhầm” rồi đóng lại", why: "310 lý do giống nhau là 310 lý do không ai đọc. Bạn chưa xem 290 cái." },
                { t: "Đổi mọi chỗ sang SHA-256 để công cụ hết báo", why: "Thay 310 chỗ đang chạy tốt chỉ để làm vừa lòng công cụ, có thể làm hỏng cache và dữ liệu đã lưu." },
              ],
            },
            {
              kind: "many",
              q: "Ban bảo mật và PO cùng họp. Chính sách nào nên đưa vào bản thỏa thuận?",
              options: [
                { t: "PR bị chặn khi tạo finding mới mức High trên phần code vừa đổi", ok: true, why: "Nợ không tăng thêm, và người sửa là người vừa viết." },
                { t: "Nợ cũ có hạn xử lý theo khả năng khai thác, có người chịu trách nhiệm", ok: true, why: "Không có hạn và chủ thì baseline thành nơi chôn lỗi." },
                { t: "Ngoại lệ phải có người ký và ngày hết hạn", ok: true, why: "Đường thoát chính thức thì mới không có đường lách." },
                { t: "Khi release gấp, trưởng nhóm được tắt cổng rồi bật lại sau", why: "Lần đầu tắt là lần khó nhất. Sau đó release nào cũng gấp. Dùng ngoại lệ có thời hạn cho từng finding." },
                { t: "Mục tiêu quý: đưa tổng số finding về 0", why: "Mục tiêu này thưởng cho việc suppress hàng loạt. Đo thời gian sửa lỗi khai thác được thì tốt hơn." },
              ],
            },
          ],
          debrief: "Chuyện bạn vừa làm là đổi câu hỏi từ “bao nhiêu finding” sang “bao nhiêu lỗi khai thác được, và khi nào hết”. Câu thứ hai trả lời được cho cả ban bảo mật lẫn PO. Còn lỗi SQL injection trong code trên thì đừng chờ kế hoạch: nó mở ra internet, sửa trong ngày.",
        },
      ],
      recall: [
        {
          q: "Finding nào nên sửa trước?",
          options: [
            { t: "Medium: chuyển hướng tới URL do người dùng gửi, ở trang đăng nhập công khai", ok: true, why: "Ai cũng chạm tới được, và dùng ngay để lừa người dùng đăng nhập ở trang giả." },
            { t: "High: SQL ghép chuỗi trong script nhập dữ liệu, chỉ admin chạy tay mỗi năm", why: "Người chạy được script đã có toàn quyền trên database. Kẻ ngoài không chạm tới." },
            { t: "High: thư viện có lỗ hổng, nằm trong project test không triển khai", why: "Vẫn nên cập nhật, nhưng nó không có mặt trên production." },
            { t: "Critical: khóa API trong file cấu hình mẫu, giá trị là `YOUR_KEY_HERE`", why: "Công cụ khớp theo mẫu chữ. Đây không phải khóa thật." },
          ],
        },
        {
          q: "Sau hai tháng dùng cổng “chỉ chặn finding mới”, số finding mới bằng 0 còn số suppress tăng gấp 5. Bạn đọc tín hiệu này thế nào?",
          options: [
            { t: "Có thể team đang lách, cần đọc một mẫu suppress", ok: true, why: "Hai con số phải đọc cùng nhau. Mẫu sẽ cho biết là lách, hay rule báo nhầm nhiều và cần chỉnh." },
            { t: "Chính sách thành công, vì không có finding mới", why: "Suppress làm finding biến mất khỏi thống kê mà không sửa gì." },
            { t: "Cần cấm suppress hoàn toàn", why: "Báo nhầm là có thật. Cấm thì họ sửa code cho vừa lòng công cụ, hoặc đòi tắt cổng." },
            { t: "Công cụ quét đã hỏng, cần đổi hãng", why: "Chưa có bằng chứng nào về công cụ. Đọc các suppress là việc rẻ nhất để biết." },
          ],
        },
      ],
    },

    "l-ssrf-webhook": {
      can: "Viết được bộ gửi webhook không thể bị lái vào mạng nội bộ, kể cả khi kẻ tấn công điều khiển DNS, và thiết kế lớp phòng thủ phía sau nó.",
      master: ["M5", "M3"],
      minutes: 75,
      sections: [
        {
          h: "Server của bạn đứng ở chỗ tốt hơn kẻ tấn công",
          p: [
            "SSRF là khiến server gọi tới một địa chỉ do kẻ tấn công chọn. Server nằm trong mạng nội bộ và có danh tính trên cloud, nên một request tưởng vô hại có thể chạm tới Redis, trang quản trị, hoặc địa chỉ metadata `169.254.169.254` để lấy token.",
            "Trong tình huống của bài, khách còn chọn được HTTP method và header, nên họ tự thêm được `Metadata: true`, đúng thứ mà Azure đòi để chặn request vô tình.",
          ],
        },
        {
          h: "Vì sao kiểm tra chuỗi luôn thua",
          table: {
            head: ["Cách lách", "Ví dụ", "Kiểm tra chuỗi thấy gì"],
            rows: [
              ["Tên miền trỏ về IP nội bộ", "`noi-bo.ke-xau.example` có bản ghi A là `10.0.0.5`", "Một tên miền bình thường"],
              ["Dải chưa nghĩ tới", "`172.16.0.1`, `192.168.1.1`, `[::1]`, `0.0.0.0`", "Không bắt đầu bằng `10.`"],
              ["IPv4 bọc trong IPv6", "`[::ffff:169.254.169.254]`", "Một địa chỉ IPv6 lạ"],
              ["Redirect", "URL sạch trả về 307 tới địa chỉ nội bộ", "Chỉ kiểm được URL đầu tiên"],
              ["DNS rebinding", "Lần tra đầu ra IP công cộng, lần sau ra `127.0.0.1`", "Đúng lúc kiểm, sai lúc kết nối"],
            ],
          },
          after: ["Dòng cuối cho thấy cả việc tự tra DNS rồi kiểm IP trước khi gọi cũng chưa đủ: `HttpClient` sẽ tra DNS lại lần nữa."],
        },
        {
          h: "Kiểm đúng lúc, kiểm đúng thứ",
          p: [
            "`SocketsHttpHandler.ConnectCallback` được gọi mỗi khi cần mở một kết nối mới. Trong đó bạn tự tra DNS, kiểm từng IP, rồi mở socket tới **chính IP vừa kiểm**. Không còn khoảng hở giữa lúc kiểm và lúc dùng. URL giữ nguyên tên miền nên header `Host` và chứng chỉ TLS vẫn đúng.",
            "Tắt `AllowAutoRedirect`. Tắt cả proxy (`UseProxy = false`): khi có proxy, callback chỉ thấy địa chỉ của proxy, còn proxy mới là bên kết nối tới đích. Nếu công ty bắt buộc đi qua proxy, việc kiểm IP phải đặt ở đó.",
          ],
        },
        {
          h: "Địa chỉ nào là công cộng",
          p: [
            "Liệt kê dải cấm theo danh sách của IANA: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `169.254.0.0/16`, `100.64.0.0/10`, `0.0.0.0/8`, multicast và các dải dành riêng. Với IPv6, làm ngược lại thì gọn hơn: chỉ cho `2000::/3`, rồi trừ các dải đặc biệt nằm trong đó.",
            "Gỡ IPv4 bọc trong IPv6 trước khi so. Nhớ thêm địa chỉ riêng của nền tảng: `168.63.129.16` trên Azure là một IP nhìn như công cộng nhưng dẫn tới dịch vụ của máy chủ vật lý, và network security group không chặn được cổng 80 tới nó.",
          ],
        },
        {
          h: "Lớp phía sau quan trọng hơn bộ lọc",
          list: [
            "Worker gửi webhook chạy riêng, **không có managed identity**, không nằm chung mạng với database.",
            "Đường ra chỉ đi internet, chặn ở tầng mạng. Bộ lọc trong code có lỗi thì vẫn còn lớp này.",
            "Danh tính của các service khác chỉ có quyền tối thiểu. Trên AWS bắt buộc IMDSv2 và đặt hop limit thấp.",
            "Không trả chi tiết lỗi cho khách. “Từ chối kết nối” và “hết giờ” là đủ để dò cổng nào đang mở trong mạng của bạn.",
            "Ký nội dung bằng HMAC để bên nhận biết webhook do bạn gửi, cho khách chọn sự kiện thay vì chọn method và header.",
          ],
          p: ["Bộ lọc giảm khả năng bị khai thác. Cô lập giảm thiệt hại khi bộ lọc hỏng. Lead phải đòi cả hai."],
        },
      ],
      fix: {
        title: "Chuyển việc kiểm tra vào lúc kết nối",
        code: cs`// Trước: kiểm chuỗi, rồi để HttpClient tự tra DNS và tự đi theo redirect
if (uri.Host == "localhost" || uri.Host.StartsWith("10.")) return BadRequest();
await _http.PostAsJsonAsync(uri, payload);

// Sau: mọi kết nối, dù do URL nào sinh ra, đều qua đúng một cửa
var handler = new SocketsHttpHandler
{
    AllowAutoRedirect = false,
    UseProxy = false,
    ConnectCallback = async (context, ct) =>
    {
        var ip = await PickAllowedAddressAsync(context.DnsEndPoint.Host, ct);   // ném lỗi nếu không được phép
        var socket = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try { await socket.ConnectAsync(ip, context.DnsEndPoint.Port, ct); return new NetworkStream(socket, ownsSocket: true); }
        catch { socket.Dispose(); throw; }
    },
};`,
        why: [
          "`Uri` của .NET tự đổi `http://2130706433/` hay `http://127.1/` thành `127.0.0.1`, nên các kiểu viết IP lạ không vượt qua được bước này.",
          "Exception ném trong callback được bọc thành `HttpRequestException`, lỗi gốc nằm ở `InnerException`.",
        ],
      },
      mistakes: [
        { wrong: "Gọi `Dns.GetHostAddressesAsync` để kiểm, xong rồi `HttpClient` gọi URL như thường.", right: "Kết nối tới đúng IP đã kiểm, bên trong `ConnectCallback`. Hai lần tra DNS có thể ra hai kết quả." },
        { wrong: "Vá đúng dòng mà pentest chỉ ra.", right: "Tìm mọi chỗ nhận URL từ người dùng: nhập ảnh từ link, xem trước link, tích hợp đối tác, xuất PDF từ HTML. Dùng chung một `HttpClient` đã khóa." },
      ],
      followUp: "Đừng nới bộ lọc chung. Tạo một đường gửi riêng cho khách này: một worker riêng nằm trong mạng có VPN tới họ, chỉ đi được tới đúng dải IP của khách đó, không có danh tính nào trên cloud và không tới được mạng của bạn. Đích được khai bằng tay khi ký hợp đồng (tên, dải IP, cổng), nhân viên duyệt, khách không tự sửa trên giao diện. Bộ lọc của worker này là danh sách cho phép, không phải danh sách cấm. Cách tốt hơn khi khách chịu được: đảo chiều, để khách kéo sự kiện từ API của bạn hoặc chạy một agent nhỏ bên họ mở kết nối đi ra. Khi đó không cần VPN và bạn không gọi vào mạng của ai.",
      sources: [
        { t: "OWASP: Server Side Request Forgery Prevention", u: "https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html" },
        { t: "Azure: địa chỉ 168.63.129.16 là gì", u: "https://learn.microsoft.com/azure/virtual-network/what-is-ip-address-168-63-129-16" },
        { t: "Azure: managed identity và thời gian cache token", u: "https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/managed-identity-best-practice-recommendations" },
      ],
      practice: [
        {
          type: "csharp",
          title: "Bộ gửi webhook không vào được mạng nội bộ",
          minutes: 40,
          requires: "web",
          brief: [
            "Viết lại `WebhookGuard` và `WebhookSender`. Mạng được giả lập qua `INetwork`: mọi lần tra DNS và mở kết nối phải đi qua đó, để test đóng được vai kẻ tấn công điều khiển DNS.",
            "- `IsPublic` trả `true` chỉ với địa chỉ internet thông thường. Tính cả IPv6, IPv4 bọc trong IPv6, dải tài liệu và dải dành riêng. Hệ thống chạy trên Azure nên `168.63.129.16` cũng cấm.",
            "- Chỉ nhận `http` và `https`, cổng 80 hoặc 443, không có `user:pass@` trong URL. (Bản thật nên chỉ nhận `https`; bài lab cần `http` để chạy được.)",
            "- Tên miền trả về nhiều IP mà có **một** IP nội bộ thì chặn cả.",
            "- Không đi theo redirect. Không gọi qua proxy của hệ thống.",
            "- Trả `Delivered` khi đích trả 2xx, `Blocked` khi vi phạm luật ở trên, `Failed` cho mọi trường hợp còn lại, kể cả khi đích treo quá `timeout`. Không ném exception ra ngoài.",
          ],
          given: cs`using System.Net;

public enum Delivery { Delivered, Blocked, Failed }

public interface INetwork
{
    // Giống Dns.GetHostAddressesAsync: nhận tên miền, hoặc một IP viết sẵn
    Task<IPAddress[]> ResolveAsync(string host, CancellationToken ct);

    // Mở kết nối TCP tới đúng địa chỉ này
    Task<Stream> ConnectAsync(IPAddress address, int port, CancellationToken ct);
}
`,
          starter: cs`using System.Net;
using System.Text;

public static class WebhookGuard
{
    public static bool IsPublic(IPAddress address)
    {
        var text = address.ToString();
        return !(text == "127.0.0.1" || text.StartsWith("10.") || text.StartsWith("192.168."));
    }
}

public sealed class WebhookSender
{
    private readonly HttpClient _http;
    private readonly INetwork _network;

    public WebhookSender(INetwork network, TimeSpan timeout)
    {
        _network = network;
        _http = new HttpClient(new SocketsHttpHandler
        {
            ConnectCallback = async (context, ct) =>
            {
                var addresses = await network.ResolveAsync(context.DnsEndPoint.Host, ct);
                return await network.ConnectAsync(addresses[0], context.DnsEndPoint.Port, ct);
            },
        });
    }

    public async Task<Delivery> SendAsync(string url, string json)
    {
        var uri = new Uri(url);
        var addresses = await _network.ResolveAsync(uri.Host, CancellationToken.None);
        if (!WebhookGuard.IsPublic(addresses[0])) return Delivery.Blocked;

        var response = await _http.PostAsync(uri, new StringContent(json, Encoding.UTF8, "application/json"));
        return response.IsSuccessStatusCode ? Delivery.Delivered : Delivery.Failed;
    }
}
`,
          tests: cs`using System.Collections.Concurrent;
using System.Net;
using System.Net.Sockets;

var received = new ConcurrentQueue<(string Host, string Path, string Body)>();
await using var web = await LabWeb.StartAsync(_ => { }, app =>
{
    app.MapPost("/hook", async (HttpContext c) => { received.Enqueue((c.Request.Host.Value!, c.Request.Path, await new StreamReader(c.Request.Body).ReadToEndAsync())); return Results.Ok(); });
    app.MapPost("/loi", () => Results.StatusCode(500));
    app.MapPost("/chuyen", () => Results.Redirect("http://noi-bo.example/hook", permanent: false, preserveMethod: true));
    app.MapPost("/treo", async (HttpContext c) => { try { await Task.Delay(30_000, c.RequestAborted); } catch (OperationCanceledException) { } });
});
var port = new Uri(web.Url).Port;

const string Good = "93.184.216.34";
FakeNetwork Net() => new(port) { ["khach.example"] = [[Good]], ["noi-bo.example"] = [["10.0.0.5"]] };
WebhookSender Sender(FakeNetwork net) => new(net, TimeSpan.FromSeconds(5));

Lab.Check("Nhận ra địa chỉ nội bộ và địa chỉ đặc biệt",
    "Đừng so chuỗi. Dùng IPNetwork.Parse(\"172.16.0.0/12\").Contains(ip) cho từng dải, và nhớ các dải ít gặp: link-local, CGNAT 100.64.0.0/10, multicast, dải tài liệu, địa chỉ nền tảng của Azure.",
    () =>
    {
        foreach (var ip in new[] { "0.0.0.0", "10.1.2.3", "100.64.1.1", "127.0.0.1", "127.8.8.8", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.0.2.7", "192.168.1.1", "198.18.0.1", "198.51.100.1", "203.0.113.9", "224.0.0.1", "255.255.255.255", "168.63.129.16" })
            Expect.False(WebhookGuard.IsPublic(IPAddress.Parse(ip)), $"{ip} không được coi là công cộng");
    });

Lab.Check("IPv6 cũng có địa chỉ nội bộ",
    "Địa chỉ như ::ffff:169.254.169.254 là IPv4 bọc trong IPv6: gọi MapToIPv4() trước khi kiểm. Với IPv6 thật, chỉ cho 2000::/3 rồi trừ dải tài liệu 2001:db8::/32 và 6to4 2002::/16 sẽ gọn hơn liệt kê dải cấm.",
    () =>
    {
        foreach (var ip in new[] { "::1", "::", "fe80::1", "fd12:3456::1", "ff02::1", "::ffff:10.0.0.1", "::ffff:169.254.169.254", "64:ff9b::a9fe:a9fe", "2001:db8::1", "2002:a9fe:a9fe::1" })
            Expect.False(WebhookGuard.IsPublic(IPAddress.Parse(ip)), $"{ip} không được coi là công cộng");
    });

Lab.Check("Không chặn nhầm địa chỉ thật của khách",
    "Dải 172.16.0.0/12 dừng ở 172.31.255.255; 172.32.0.1 là địa chỉ công cộng. Chặn thừa thì khách mất webhook mà không hiểu vì sao.",
    () =>
    {
        foreach (var ip in new[] { "8.8.8.8", Good, "11.0.0.1", "100.63.255.255", "100.128.0.1", "169.253.1.1", "172.15.255.255", "172.32.0.1", "192.169.0.1", "223.255.255.1", "2606:4700:4700::1111", "::ffff:8.8.8.8" })
            Expect.True(WebhookGuard.IsPublic(IPAddress.Parse(ip)), $"{ip} là địa chỉ công cộng");
    });

Lab.Check("Webhook hợp lệ tới nơi, giữ nguyên tên miền",
    "Kết nối tới IP đã kiểm nhưng URL vẫn là tên miền của khách. Thay tên miền bằng IP trong URL thì Host và chứng chỉ TLS đều sai.",
    async () =>
    {
        var net = Net();
        Expect.Equal(Delivery.Delivered, await Sender(net).SendAsync("http://khach.example/hook", "{\"don\":7}"), "kết quả");
        Expect.True(received.TryPeek(out var r), "Đích không nhận được gì");
        Expect.Equal(("khach.example", "/hook", "{\"don\":7}"), r, "request mà đích nhận được");
        Expect.Sequence([$"{Good}:80"], net.Connected, "các địa chỉ đã kết nối");
    });

Lab.Check("Tên miền trỏ về mạng nội bộ thì chặn",
    "Tên miền là của kẻ tấn công, họ muốn trỏ đi đâu cũng được. Có một IP nội bộ trong danh sách trả về là chặn cả, vì không biết lần kết nối sau sẽ dùng IP nào.",
    async () =>
    {
        var net = Net();
        net["lan-lon.example"] = [[Good, "169.254.169.254"]];
        foreach (var url in new[] { "http://noi-bo.example/hook", "http://lan-lon.example/hook", "http://169.254.169.254/metadata/identity", "http://[::ffff:169.254.169.254]/hook", "http://2130706433/hook" })
            Expect.Equal(Delivery.Blocked, await Sender(net).SendAsync(url, "{}"), url);
        Expect.Sequence([], net.Connected, "các địa chỉ đã kết nối");
    });

Lab.Check("DNS đổi kết quả giữa chừng cũng không lọt",
    "Kiểm trong SendAsync rồi để ConnectCallback tra DNS lại là có hai câu trả lời cho hai lần hỏi. Tra, kiểm và kết nối phải dùng cùng một danh sách IP, bên trong ConnectCallback.",
    async () =>
    {
        for (var publicFirst = 1; publicFirst <= 3; publicFirst++)
        {
            var net = Net();
            net["doi-dns.example"] = [.. Enumerable.Repeat<string[]>([Good], publicFirst), ["127.0.0.1"]];
            var sender = Sender(net);
            for (var i = 0; i < 3; i++) await sender.SendAsync("http://doi-dns.example/loi", "{}");
            Expect.False(net.Connected.Any(c => c.StartsWith("127.")), $"Đã kết nối tới 127.0.0.1 khi DNS đổi sau {publicFirst} lần tra");
        }
    });

Lab.Check("Không đi theo redirect",
    "HttpClient mặc định tự đi theo 307, mang theo cả nội dung. Đích mới không phải thứ khách đã khai, nên coi redirect là gửi thất bại.",
    async () =>
    {
        var net = Net();
        Expect.Equal(Delivery.Failed, await Sender(net).SendAsync("http://khach.example/chuyen", "{}"), "kết quả khi đích trả 307");
        Expect.False(net.Asked.Contains("noi-bo.example"), "Đã đi theo redirect tới noi-bo.example");
    });

Lab.Check("URL lạ bị từ chối trước khi chạm tới mạng",
    "Cổng lạ biến webhook thành công cụ dò cổng. Dùng Uri.TryCreate vì chuỗi do khách nhập có thể không phải URL.",
    async () =>
    {
        var net = Net();
        foreach (var url in new[] { "khong phai url", "ftp://khach.example/a", "file:///etc/passwd", "http://khach.example:6379/", "http://an:matkhau@khach.example/hook", "/hook" })
            Expect.Equal(Delivery.Blocked, await Sender(net).SendAsync(url, "{}"), url);
        Expect.Sequence([], net.Connected, "các địa chỉ đã kết nối");
    });

Lab.Check("Đích lỗi hoặc treo thì trả Failed đúng hạn",
    "Một khách có server treo không được giữ worker mãi. Đặt Timeout cho HttpClient, và đổi mọi exception thành kết quả.",
    async () =>
    {
        var net = Net();
        net["chet.example"] = [["8.8.4.4"]];
        net.Dead = "8.8.4.4";
        Expect.Equal(Delivery.Failed, await Sender(net).SendAsync("http://khach.example/loi", "{}"), "đích trả 500");
        Expect.Equal(Delivery.Failed, await Sender(net).SendAsync("http://chet.example/hook", "{}"), "không kết nối được");
        Expect.Equal(Delivery.Failed, await Sender(net).SendAsync("http://khong-ton-tai.example/hook", "{}"), "tên miền không tồn tại");
        Expect.Equal(Delivery.Failed, await new WebhookSender(net, TimeSpan.FromMilliseconds(400)).SendAsync("http://khach.example/treo", "{}"), "đích treo");
    });

Lab.Check("Không gọi vòng qua proxy của hệ thống",
    "Khi máy có cấu hình proxy, HttpClient kết nối tới proxy và callback chỉ thấy địa chỉ proxy. Mọi phép kiểm ở trên trở nên vô nghĩa. Đặt UseProxy = false.",
    async () =>
    {
        var old = HttpClient.DefaultProxy;
        HttpClient.DefaultProxy = new WebProxy("http://proxy.example:80");
        try
        {
            var net = Net();
            net["proxy.example"] = [["8.8.8.8"]];
            Expect.Equal(Delivery.Blocked, await Sender(net).SendAsync("http://noi-bo.example/hook", "{}"), "đích nội bộ khi máy có proxy");
            await Sender(net).SendAsync("http://khach.example/hook", "{}");
            Expect.False(net.Asked.Contains("proxy.example"), "Request đã đi qua proxy của hệ thống");
        }
        finally { HttpClient.DefaultProxy = old; }
    });

Lab.Done();

// DNS do kẻ tấn công điều khiển: mỗi lần hỏi có thể ra một kết quả khác, hết danh sách thì lặp lại kết quả cuối
sealed class FakeNetwork(int realPort) : INetwork
{
    private readonly Dictionary<string, string[][]> _dns = new();
    private readonly ConcurrentDictionary<string, int> _times = new();
    public ConcurrentQueue<string> Connected { get; } = new();
    public ConcurrentQueue<string> Asked { get; } = new();
    public string? Dead { get; set; }
    public string[][] this[string host] { set => _dns[host] = value; }

    public Task<IPAddress[]> ResolveAsync(string host, CancellationToken ct)
    {
        Asked.Enqueue(host);
        if (IPAddress.TryParse(host.Trim('[', ']'), out var literal)) return Task.FromResult(new[] { literal });
        if (!_dns.TryGetValue(host, out var answers)) throw new SocketException((int)SocketError.HostNotFound);
        var n = _times.AddOrUpdate(host, 0, (_, i) => i + 1);
        return Task.FromResult(answers[Math.Min(n, answers.Length - 1)].Select(IPAddress.Parse).ToArray());
    }

    // Địa chỉ nào cũng được nối vào app thật của bài lab, để thấy ngay nếu bộ lọc bị lọt
    public async Task<Stream> ConnectAsync(IPAddress address, int port, CancellationToken ct)
    {
        Connected.Enqueue($"{address}:{port}");
        if (address.ToString() == Dead) throw new SocketException((int)SocketError.ConnectionRefused);
        var socket = new Socket(SocketType.Stream, ProtocolType.Tcp);
        await socket.ConnectAsync(IPAddress.Loopback, realPort, ct);
        return new NetworkStream(socket, ownsSocket: true);
    }
}
`,
          solution: cs`using System.Net;
using System.Net.Sockets;
using System.Text;

public static class WebhookGuard
{
    private static readonly IPNetwork[] BlockedV4 = Parse(
        "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12",
        "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "192.168.0.0/16", "198.18.0.0/15",
        "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4",
        "168.63.129.16/32");   // dịch vụ nền tảng của Azure, nhìn như IP công cộng

    private static readonly IPNetwork GlobalV6 = IPNetwork.Parse("2000::/3");
    // Teredo, tài liệu, 6to4 (bọc IPv4 bên trong), tài liệu mới
    private static readonly IPNetwork[] BlockedV6 = Parse("2001::/32", "2001:db8::/32", "2002::/16", "3fff::/20");

    public static bool IsPublic(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        return address.AddressFamily == AddressFamily.InterNetwork
            ? !BlockedV4.Any(n => n.Contains(address))
            : GlobalV6.Contains(address) && !BlockedV6.Any(n => n.Contains(address));
    }

    private static IPNetwork[] Parse(params string[] ranges) => ranges.Select(r => IPNetwork.Parse(r)).ToArray();
}

public sealed class WebhookSender
{
    private sealed class BlockedTargetException(string host) : Exception($"Đích {host} không được phép");

    private readonly HttpClient _http;

    public WebhookSender(INetwork network, TimeSpan timeout)
    {
        var handler = new SocketsHttpHandler
        {
            AllowAutoRedirect = false,
            UseProxy = false,
            UseCookies = false,
            ConnectCallback = async (context, ct) =>
            {
                var host = context.DnsEndPoint.Host;
                var addresses = await network.ResolveAsync(host, ct);
                if (addresses.Length == 0 || !addresses.All(WebhookGuard.IsPublic)) throw new BlockedTargetException(host);
                // Kết nối tới chính địa chỉ vừa kiểm, không tra DNS lần nữa
                return await network.ConnectAsync(addresses[0], context.DnsEndPoint.Port, ct);
            },
        };
        _http = new HttpClient(handler) { Timeout = timeout };
    }

    public async Task<Delivery> SendAsync(string url, string json)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)
            || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            || uri.Port is not (80 or 443)
            || uri.UserInfo.Length > 0)
            return Delivery.Blocked;

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, uri) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
            // Chỉ cần mã trạng thái, không đọc nội dung mà đích trả về
            using var response = await _http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead);
            return response.IsSuccessStatusCode ? Delivery.Delivered : Delivery.Failed;
        }
        catch (HttpRequestException ex) when (ex.InnerException is BlockedTargetException)
        {
            return Delivery.Blocked;
        }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException)
        {
            return Delivery.Failed;
        }
    }
}
`,
          hints: ["Gộp ba việc vào `ConnectCallback`: tra DNS, kiểm mọi IP, kết nối tới một IP trong chính danh sách đó. `SendAsync` chỉ kiểm hình thức của URL và đổi exception thành kết quả."],
          debrief: "Để ý lời giải không kiểm IP trong `SendAsync`. Một nơi kiểm duy nhất, ngay trước lúc kết nối, thì không có đường vòng: redirect, kết nối lại, URL do ai sinh ra cũng phải qua đó. Khi đưa vào dự án thật, bọc `HttpClient` này thành một lớp dùng chung và cấm dùng `HttpClient` thường cho URL từ người dùng, bằng một analyzer hoặc một rule trong review.",
        },
        {
          type: "steps",
          title: "Token đã bị đọc, giờ làm gì",
          minutes: 12,
          brief: [
            "Pentest đã lấy được access token của managed identity đang có quyền ghi Storage. Bạn không chắc họ là người đầu tiên tìm ra. Token này được dịch vụ quản lý danh tính của Azure cache khoảng 24 giờ và không có lệnh nào buộc nó hết hạn sớm.",
          ],
          steps: [
            {
              kind: "one",
              q: "Không thu hồi được token đã phát ra. Cách nào làm nó mất tác dụng nhanh nhất?",
              options: [
                { t: "Gỡ quyền ghi Storage được gán trực tiếp cho danh tính đó", ok: true, why: "Azure kiểm quyền gán trực tiếp ở phía tài nguyên. Thay đổi có hiệu lực trong tối đa khoảng 10 phút, token còn hạn cũng không ghi được nữa." },
                { t: "Đưa danh tính đó ra khỏi nhóm Entra đang có quyền", why: "Thành viên nhóm nằm sẵn trong token đã phát. Phải chờ token được làm mới, có thể mất nhiều giờ." },
                { t: "Khởi động lại máy ảo để lấy token mới", why: "Token cũ vẫn dùng được từ bất kỳ đâu. Máy ảo cũng có thể nhận lại đúng token đang được cache." },
                { t: "Chặn IP của bên pentest ở tường lửa", why: "Token dùng được từ mọi IP, và bạn không biết còn ai khác đã lấy nó." },
              ],
            },
            {
              kind: "order",
              q: "Xếp thứ tự việc trong ngày đầu tiên.",
              items: [
                { t: "Tắt tính năng gửi webhook bằng cờ", why: "Chừng nào còn bật, ai cũng lấy được token mới. Mọi bước sau đều vô ích nếu cửa còn mở." },
                { t: "Gỡ quyền ghi Storage của danh tính, cấp quyền tối thiểu cho phần đang cần", why: "Token đã ra ngoài vẫn còn hạn. Đóng cửa rồi thì tới lượt làm chìa cũ mất tác dụng." },
                { t: "Rà log truy cập Storage của danh tính này: IP nguồn lạ, thao tác ghi và đọc bất thường", why: "Cần biết có ai khác đã dùng chưa. Làm sau khi chặn để khoảng thời gian cần rà không kéo dài thêm." },
                { t: "Báo ban bảo mật và pháp chế về phạm vi dữ liệu có thể đã bị đọc", why: "Phải có kết quả rà log mới nói được phạm vi. Nếu có dữ liệu cá nhân, đồng hồ 72 giờ tính từ lúc phát hiện, nên không để sang tuần." },
                { t: "Bật lại webhook trên worker riêng, không danh tính, có bộ lọc IP", why: "Chỉ mở lại khi cả bộ lọc lẫn lớp cô lập đã có. Mở lại sớm hơn là quay về trạng thái ban đầu." },
              ],
              why: "Đóng cửa, làm chìa cũ mất tác dụng, xem ai đã vào, báo người cần biết, rồi mới mở lại theo thiết kế mới.",
            },
            {
              kind: "many",
              q: "Kiến trúc mới: điều nào vẫn bảo vệ bạn nếu ngày mai bộ lọc IP trong code có lỗi?",
              options: [
                { t: "Worker gửi webhook không được gán managed identity nào", ok: true, why: "Gọi tới được địa chỉ metadata cũng không có token để lấy." },
                { t: "Tường lửa mạng chỉ cho worker đi ra internet, chặn mọi dải nội bộ", ok: true, why: "Lớp này độc lập với code. Lưu ý chặn thêm trong máy cho `168.63.129.16`, vì network security group không áp cho nó ở cổng 80." },
                { t: "Các service khác có danh tính riêng với quyền tối thiểu", ok: true, why: "Lỗi ở chỗ khác cũng chỉ mở được một ngăn." },
                { t: "Unit test đầy đủ cho bộ lọc IP", why: "Test giảm khả năng bộ lọc có lỗi. Câu hỏi là khi nó đã có lỗi." },
                { t: "Yêu cầu khách xác minh quyền sở hữu tên miền", why: "Kẻ tấn công sở hữu thật tên miền của họ, rồi trỏ nó vào mạng của bạn." },
              ],
            },
          ],
          debrief: "Chi tiết gán quyền trực tiếp hay qua nhóm quyết định bạn dập lửa trong 10 phút hay trong nhiều giờ. Đó là loại thông tin cần nằm sẵn trong runbook, vì lúc sự cố không ai có thời gian đọc tài liệu.",
        },
      ],
      recall: [
        {
          q: "Đoạn code tra DNS, kiểm mọi IP đều công cộng, rồi gọi `httpClient.PostAsync(url)`. `AllowAutoRedirect` đã tắt. Còn lách được không?",
          options: [
            { t: "Còn, vì `HttpClient` tra DNS lại lần nữa", ok: true, why: "Kẻ tấn công đặt TTL bằng 0 và trả kết quả khác cho lần hỏi thứ hai. Phải kết nối tới đúng IP đã kiểm." },
            { t: "Không, vì mọi IP đã được kiểm và redirect đã tắt", why: "Danh sách IP đã kiểm không được chuyển cho `HttpClient`. Nó tự hỏi lại DNS." },
            { t: "Còn, nhưng chỉ khi khách dùng IPv6", why: "Đổi kết quả DNS hoạt động với mọi loại địa chỉ." },
            { t: "Không, nếu URL bắt buộc là HTTPS", why: "HTTPS khiến việc khai thác khó hơn vì chứng chỉ phải khớp, nhưng kết nối TCP vẫn được mở vào trong, đủ để dò cổng." },
          ],
        },
        {
          q: "Tính năng nào **không** cần dùng chung bộ gửi đã khóa của bài này?",
          options: [
            { t: "Gọi API ngân hàng theo địa chỉ trong cấu hình", ok: true, why: "URL không do người dùng quyết định. Nó cần timeout và resilience, không cần chống SSRF." },
            { t: "Nhập ảnh đại diện từ một link", why: "URL do người dùng nhập, server đi tải. Đúng mẫu SSRF." },
            { t: "Xem trước tiêu đề của link trong khung chat", why: "Server mở link do người dùng gửi. Kết quả còn hiện ra cho họ xem, nên càng nguy hiểm." },
            { t: "Xuất PDF từ HTML mà khách tự soạn", why: "HTML có thể chứa thẻ ảnh trỏ vào mạng nội bộ, và trình dựng PDF sẽ tải nó." },
          ],
        },
      ],
    },

    "l-pii-encryption": {
      can: "Mã hóa một cột dữ liệu cá nhân sao cho DBA không đọc được mà vẫn tìm chính xác được, xoay khóa được, và chuyển hệ thống đang chạy sang mà không dừng.",
      master: ["M3", "M4"],
      minutes: 80,
      sections: [
        {
          h: "Mã hóa chống lại ai",
          table: {
            head: ["Người lấy dữ liệu", "TDE", "Mã hóa ở ứng dụng hoặc Always Encrypted"],
            rows: [
              ["Kẻ trộm file database hoặc file backup", "Chặn được", "Chặn được"],
              ["DBA, dev có quyền SELECT", "Không chặn: họ thấy chữ thường", "Chặn được, khóa nằm ngoài database"],
              ["SQL injection qua ứng dụng", "Không chặn", "Chỉ lấy được bản mã, trừ khi ứng dụng tự giải mã giúp"],
              ["Kẻ chiếm được máy chạy ứng dụng", "Không chặn", "Không chặn: ứng dụng có quyền dùng khóa"],
            ],
          },
          p: ["TDE mã hóa file trên đĩa và giải mã trong suốt cho mọi câu truy vấn hợp lệ. Câu “đã bật TDE rồi” chỉ trả lời được dòng đầu tiên."],
        },
        {
          h: "Luật nói gì mà kỹ thuật cần biết",
          p: [
            "Từ 1/1/2026 áp dụng Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và Nghị định 356/2025/NĐ-CP. Theo Điều 12 của luật, dữ liệu cá nhân **sau khi mã hóa vẫn là dữ liệu cá nhân**. Mã hóa giảm thiệt hại khi lộ, không đưa dữ liệu ra ngoài phạm vi của luật.",
            "Theo nghị định, số định danh cá nhân thuộc nhóm cơ bản, còn ảnh chụp thẻ căn cước, thông tin thẻ ngân hàng và lịch sử giao dịch thuộc nhóm nhạy cảm, có yêu cầu bảo vệ cao hơn. Khi phân loại dữ liệu cho hệ thống của mình, hãy để pháp chế đối chiếu với văn bản gốc.",
          ],
        },
        {
          h: "Envelope encryption",
          p: [
            "Mỗi bản ghi có một khóa dữ liệu ngẫu nhiên (**DEK**), dùng để mã hóa giá trị bằng AES-GCM. Khóa chính (**KEK**) nằm trong Key Vault hoặc KMS và không bao giờ rời khỏi đó; nó chỉ dùng để bọc DEK. Database lưu bản mã cùng DEK đã bọc.",
            "Lợi ích lớn nhất là lúc **xoay khóa**: chỉ bọc lại DEK bằng KEK mới, vài chục byte mỗi dòng, không phải giải mã rồi mã hóa lại dữ liệu.",
            "AES-GCM có hai luật không được phạm. Nonce 12 byte không được lặp lại với cùng một khóa, lặp một lần là lộ dữ liệu. Tag 16 byte phải được kiểm khi giải mã, `AesGcm.Decrypt` làm việc đó và ném exception nếu dữ liệu bị sửa.",
          ],
        },
        {
          h: "Buộc bản mã vào đúng chỗ của nó",
          p: [
            "Người có quyền ghi database không đọc được bản mã, nhưng có thể **chép** bản mã của khách A sang dòng của khách B, rồi mở màn hình của B để ứng dụng giải mã giúp. AES-GCM có tham số *associated data*: dữ liệu không bí mật nhưng phải khớp lúc giải mã. Truyền vào đó tên cột và mã khách hàng thì bản mã bị chép sang chỗ khác sẽ không mở được.",
          ],
        },
        {
          h: "Tìm kiếm khi mỗi lần mã hóa ra một kết quả khác",
          p: [
            "Mã hóa ngẫu nhiên thì không `WHERE cccd = @x` được. **Blind index** là một cột phụ chứa HMAC của giá trị đã chuẩn hóa. Muốn tìm thì tính HMAC của giá trị cần tìm rồi so bằng.",
            "Không dùng SHA-256 trần: CCCD có 12 chữ số, nhiều nhất 10¹² giá trị. Giả sử một card đồ họa băm được 10 tỷ lần mỗi giây, dò hết mất 100 giây. HMAC cần một khóa, và khóa này phải khác khóa mã hóa.",
            "Blind index vẫn lộ một điều: hai dòng có cùng giá trị thì có cùng index. Với CCCD thì chấp nhận được. Với giới tính hay tỉnh thành, nhìn tần suất là đoán ra, nên đừng đánh index.",
          ],
        },
        {
          h: "Phần còn lại không nằm ở mật mã",
          list: [
            "Không thu thập thứ không cần. Dữ liệu không có thì không lộ được.",
            "Tách người giữ khóa khỏi người đọc database. Cùng một nhóm giữ cả hai thì mã hóa chỉ là thủ tục.",
            "Không chép production xuống test. Sinh dữ liệu giả, hoặc khử nhận dạng trước khi chép.",
            "Quyền vào production cấp theo lần, có lý do, tự hết hạn, có nhật ký.",
          ],
        },
      ],
      fix: {
        title: "Đọc và tìm sau khi mã hóa",
        code: cs`// Trước: chữ thường trong bảng, DBA nào cũng đọc được
var kh = await db.Customers.SingleOrDefaultAsync(c => c.CitizenId == input);

// Sau: tìm bằng blind index, giải mã một dòng khi thật sự cần hiện ra
var index = protector.BlindIndex(input);
var row = await db.Customers.SingleOrDefaultAsync(c => c.CitizenIdIndex == index);
var cccd = protector.Unprotect(row.CitizenId, context: $"customer:{row.Id}:citizen_id");
audit.Log("xem CCCD", row.Id, currentUser);   // ghi ai xem, không ghi giá trị`,
        why: [
          "Màn hình danh sách không giải mã: hiện `********1234` từ một cột riêng lưu 4 số cuối đã được mã hóa, hoặc không hiện.",
          "Always Encrypted của SQL Server làm phần này trong driver, ứng dụng gần như không đổi code. Đổi lại bị giới hạn phép truy vấn theo kiểu mã hóa, và chỉ dùng được với SQL Server.",
        ],
      },
      mistakes: [
        { wrong: "Đặt khóa mã hóa trong `appsettings.json` hoặc trong chính database đó.", right: "KEK nằm trong Key Vault hoặc KMS. Ứng dụng chỉ có quyền nhờ nó bọc và mở, không có quyền tải khóa về." },
        { wrong: "Dùng một nonce cố định để “tìm kiếm được”.", right: "Nonce cố định với cùng khóa làm lộ XOR của các bản rõ. Cần tìm thì dùng blind index." },
        { wrong: "Mã hóa xong bảng chính, quên backup cũ, log, file xuất Excel và bản sao ở môi trường test.", right: "Lập danh sách mọi nơi dữ liệu đi qua trước khi viết dòng code đầu tiên." },
      ],
      followUp: "Hỏi lại nhu cầu trước: họ cần **xác minh** khách đang gọi, hay cần **tìm** khách? Xác minh thì tìm khách bằng số điện thoại (qua blind index riêng), rồi nhân viên nhập 4 số khách đọc, hệ thống trả lời khớp hay không khớp, không hiện CCCD. Nếu thật sự phải tìm theo 4 số cuối, thêm một blind index cho 4 số cuối và chấp nhận điều nó lộ ra: chỉ có 10.000 giá trị, nên người có khóa HMAC dò ra ngay, còn người không có khóa vẫn gom được các dòng trùng nhau. Vì vậy dùng khóa HMAC riêng cho cột này, bắt buộc kết hợp thêm một điều kiện như họ tên hoặc ngày sinh, giới hạn số lần tìm mỗi giờ và ghi nhật ký. 2 triệu khách chia 10.000 giá trị là trung bình 200 khách cho mỗi bộ 4 số, nên tìm riêng theo 4 số cuối vốn cũng không ra đúng người.",
      sources: [
        { t: "Luật 91/2025/QH15, Điều 23 khoản 1 (thông báo vi phạm trong 72 giờ)", u: "https://hethongphapluat.com/luat-bao-ve-du-lieu-ca-nhan-2025/khoan-1-dieu-23" },
        { t: "Nghị định 356/2025/NĐ-CP, danh mục dữ liệu cơ bản và nhạy cảm", u: "https://luatvietnam.vn/dan-su/nghi-dinh-356-2025-nd-cp-quy-dinh-chi-tiet-luat-bao-ve-du-lieu-ca-nhan-422896-d1.html" },
      ],
      practice: [
        {
          type: "csharp",
          title: "Bảo vệ số CCCD: mã hóa, tìm được, xoay khóa được",
          minutes: 40,
          brief: [
            "Viết lại `PiiProtector`. `IKeyVault` giả lập Key Vault: KEK không bao giờ ra khỏi đó, bạn chỉ nhờ nó bọc và mở khóa dữ liệu.",
            "- `Protect`: mỗi lần gọi dùng một khóa dữ liệu 32 byte và một nonce 12 byte ngẫu nhiên mới, mã hóa bằng AES-GCM với tag 16 byte.",
            "- `Unprotect`: dữ liệu bị sửa ở bất kỳ phần nào, hoặc đem sang `context` khác, thì ném `CryptographicException`. `context` là chuỗi như `customer:7:citizen_id`.",
            "- `BlindIndex`: cùng một số CCCD luôn ra cùng một chuỗi, kể cả khi người gõ thêm dấu cách, dấu chấm hoặc dấu gạch. Người có database mà không có khóa thì không dò ngược được.",
            "- `Rewrap`: sau khi vault đổi khóa, chuyển bản ghi sang KEK mới mà **không đụng tới bản mã**. Bản ghi chưa chuyển vẫn đọc được.",
          ],
          given: cs`// Các cột được lưu trong database
public sealed record Sealed(string KeyId, byte[] WrappedKey, byte[] Nonce, byte[] Cipher, byte[] Tag);

public interface IKeyVault
{
    string CurrentKeyId { get; }
    byte[] Wrap(string keyId, byte[] dataKey);
    byte[] Unwrap(string keyId, byte[] wrappedKey);   // ném CryptographicException nếu khóa bọc bị sửa
}
`,
          starter: cs`using System.Security.Cryptography;
using System.Text;

public sealed class PiiProtector
{
    private readonly IKeyVault _vault;
    private readonly byte[] _dataKey = RandomNumberGenerator.GetBytes(32);

    public PiiProtector(IKeyVault vault, byte[] indexKey)
    {
        _vault = vault;
    }

    public Sealed Protect(string value, string context)
    {
        var plain = Encoding.UTF8.GetBytes(value);
        var nonce = new byte[12];
        var cipher = new byte[plain.Length];
        var tag = new byte[16];
        using var aes = new AesGcm(_dataKey, 16);
        aes.Encrypt(nonce, plain, cipher, tag);
        return new Sealed(_vault.CurrentKeyId, _vault.Wrap(_vault.CurrentKeyId, _dataKey), nonce, cipher, tag);
    }

    public string Unprotect(Sealed row, string context)
    {
        var plain = new byte[row.Cipher.Length];
        using var aes = new AesGcm(_vault.Unwrap(_vault.CurrentKeyId, row.WrappedKey), 16);
        aes.Decrypt(row.Nonce, row.Cipher, row.Tag, plain);
        return Encoding.UTF8.GetString(plain);
    }

    public string BlindIndex(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

    // Đổi khóa thì giải mã rồi mã hóa lại
    public Sealed Rewrap(Sealed row) => Protect(Unprotect(row, ""), "");
}
`,
          tests: cs`using System.Security.Cryptography;
using System.Text;

const string Cccd = "001099012345";
const string Ctx = "customer:7:citizen_id";
byte[] Key(byte seed) => Enumerable.Repeat(seed, 32).ToArray();
(FakeVault vault, PiiProtector pii) New() { var v = new FakeVault(); return (v, new PiiProtector(v, Key(1))); }
byte[] Flip(byte[] b, int i) { var c = (byte[])b.Clone(); c[i] ^= 1; return c; }

Lab.Check("Mã hóa rồi đọc lại đúng giá trị",
    "Kiểm cả chuỗi tiếng Việt: chuyển sang byte bằng UTF-8 ở cả hai chiều.",
    () =>
    {
        var (_, pii) = New();
        foreach (var value in new[] { Cccd, "", "Nguyễn Thị Ánh Tuyết" })
            Expect.Equal(value, pii.Unprotect(pii.Protect(value, Ctx), Ctx), "giá trị đọc lại");
    });

Lab.Check("Không khóa hay nonce nào dùng lại",
    "Cùng khóa và cùng nonce cho hai giá trị là lỗi nặng nhất của AES-GCM. Sinh DEK và nonce mới bằng RandomNumberGenerator trong mỗi lần Protect.",
    () =>
    {
        var (vault, pii) = New();
        var rows = Enumerable.Range(0, 200).Select(_ => pii.Protect(Cccd, Ctx)).ToList();
        Expect.True(rows.All(r => r.Nonce.Length == 12 && r.Tag.Length == 16), "Nonce phải dài 12 byte, tag 16 byte");
        Expect.Equal(200, rows.Select(r => Convert.ToHexString(r.Nonce)).Distinct().Count(), "số nonce khác nhau trên 200 lần");
        Expect.Equal(200, vault.Seen.Select(Convert.ToHexString).Distinct().Count(), "số khóa dữ liệu khác nhau trên 200 lần");
        Expect.True(vault.Seen.All(k => k.Length == 32), "Thứ gửi cho vault phải là khóa dữ liệu 32 byte, không phải dữ liệu của khách");
        Expect.Equal(200, rows.Select(r => Convert.ToHexString(r.Cipher)).Distinct().Count(), "số bản mã khác nhau của cùng một CCCD");
    });

Lab.Check("Sửa một bit là bị phát hiện",
    "AesGcm.Decrypt kiểm tag và ném AuthenticationTagMismatchException, một loại CryptographicException. Đừng bắt nó rồi trả về chuỗi rỗng.",
    () =>
    {
        var (_, pii) = New();
        var row = pii.Protect(Cccd, Ctx);
        foreach (var (name, bad) in new[] { ("bản mã", row with { Cipher = Flip(row.Cipher, 3) }), ("tag", row with { Tag = Flip(row.Tag, 0) }), ("nonce", row with { Nonce = Flip(row.Nonce, 5) }), ("khóa đã bọc", row with { WrappedKey = Flip(row.WrappedKey, 9) }) })
            Expect.Throws<CryptographicException>(() => pii.Unprotect(bad, Ctx), $"Unprotect khi {name} bị sửa");
    });

Lab.Check("Chép bản mã sang khách khác thì không mở được",
    "Người ghi được vào database có thể chép dòng của A sang B rồi xem qua màn hình của B. Truyền context vào tham số associatedData của cả Encrypt lẫn Decrypt.",
    () =>
    {
        var (_, pii) = New();
        var row = pii.Protect(Cccd, Ctx);
        Expect.Throws<CryptographicException>(() => pii.Unprotect(row, "customer:8:citizen_id"), "đọc bằng context của khách khác");
        Expect.Throws<CryptographicException>(() => pii.Unprotect(row, "customer:7:bank_account"), "đọc bằng context của cột khác");
    });

Lab.Check("Tìm được dù gõ thêm dấu cách, dấu chấm",
    "Chuẩn hóa trước khi băm, và chuẩn hóa giống nhau lúc ghi và lúc tìm. Hai bên lệch nhau thì tìm không ra mà không có lỗi nào.",
    () =>
    {
        var (vault, pii) = New();
        var index = pii.BlindIndex(Cccd);
        foreach (var typed in new[] { "001 099 012 345", "001.099.012.345", " 001099012345 ", "001-099-012-345" })
            Expect.Equal(index, pii.BlindIndex(typed), $"index của \"{typed}\"");
        Expect.Equal(index, new PiiProtector(vault, Key(1)).BlindIndex(Cccd), "index tính ở một server khác có cùng khóa");
        Expect.False(index == pii.BlindIndex("001099012346"), "Hai số khác nhau phải có index khác nhau");
    });

Lab.Check("Không có khóa thì không dò được index",
    "SHA-256 trần của 12 chữ số dò hết trong vài phút. Dùng HMACSHA256 với indexKey. Khóa khác thì index phải khác.",
    () =>
    {
        var (vault, pii) = New();
        var index = pii.BlindIndex(Cccd);
        Expect.False(index == new PiiProtector(vault, Key(2)).BlindIndex(Cccd), "Index không đổi khi đổi indexKey");
        var raw = SHA256.HashData(Encoding.UTF8.GetBytes(Cccd));
        Expect.False(index.Equals(Convert.ToHexString(raw), StringComparison.OrdinalIgnoreCase) || index == Convert.ToBase64String(raw), "Index đang là SHA-256 trần của số CCCD");
        Expect.False(index.Contains(Cccd), "Index chứa nguyên số CCCD");
    });

Lab.Check("Vault đổi khóa, bản ghi cũ vẫn đọc được",
    "Bản ghi nhớ KeyId nào đã bọc nó. Mở bằng row.KeyId, không phải bằng CurrentKeyId.",
    () =>
    {
        var (vault, pii) = New();
        var old = pii.Protect(Cccd, Ctx);
        vault.Rotate();
        Expect.Equal(Cccd, pii.Unprotect(old, Ctx), "bản ghi mã hóa trước khi đổi khóa");
        Expect.Equal(vault.CurrentKeyId, pii.Protect(Cccd, Ctx).KeyId, "KeyId của bản ghi mới");
    });

Lab.Check("Xoay khóa không đụng tới bản mã",
    "Mở DEK bằng KEK cũ, bọc lại bằng KEK mới, giữ nguyên Nonce, Cipher, Tag. Đó là lý do của envelope encryption: 2 triệu dòng mà không dòng nào phải giải mã dữ liệu.",
    () =>
    {
        var (vault, pii) = New();
        var old = pii.Protect(Cccd, Ctx);
        vault.Rotate();
        var moved = pii.Rewrap(old);
        Expect.Equal(vault.CurrentKeyId, moved.KeyId, "KeyId sau Rewrap");
        Expect.True(moved.Cipher.SequenceEqual(old.Cipher) && moved.Nonce.SequenceEqual(old.Nonce) && moved.Tag.SequenceEqual(old.Tag), "Rewrap đã mã hóa lại dữ liệu");
        vault.Destroy(old.KeyId);
        Expect.Equal(Cccd, pii.Unprotect(moved, Ctx), "đọc sau khi khóa cũ đã bị hủy");
    });

Lab.Done();

// Mỗi KEK là một khóa AES-GCM nằm kín trong vault
sealed class FakeVault : IKeyVault
{
    private readonly Dictionary<string, byte[]> _keys = new() { ["kek-1"] = RandomNumberGenerator.GetBytes(32) };
    public string CurrentKeyId { get; private set; } = "kek-1";
    public List<byte[]> Seen { get; } = new();
    public void Rotate() { CurrentKeyId = "kek-" + (_keys.Count + 1); _keys[CurrentKeyId] = RandomNumberGenerator.GetBytes(32); }
    public void Destroy(string keyId) => _keys.Remove(keyId);

    public byte[] Wrap(string keyId, byte[] dataKey)
    {
        Seen.Add((byte[])dataKey.Clone());
        var output = new byte[12 + dataKey.Length + 16];
        RandomNumberGenerator.Fill(output.AsSpan(0, 12));
        using var aes = new AesGcm(Find(keyId), 16);
        aes.Encrypt(output.AsSpan(0, 12), dataKey, output.AsSpan(12, dataKey.Length), output.AsSpan(12 + dataKey.Length));
        return output;
    }

    public byte[] Unwrap(string keyId, byte[] wrappedKey)
    {
        var plain = new byte[wrappedKey.Length - 28];
        using var aes = new AesGcm(Find(keyId), 16);
        aes.Decrypt(wrappedKey.AsSpan(0, 12), wrappedKey.AsSpan(12, plain.Length), wrappedKey.AsSpan(12 + plain.Length), plain);
        return plain;
    }

    private byte[] Find(string keyId) => _keys.TryGetValue(keyId, out var k) ? k : throw new CryptographicException("Không có khóa " + keyId);
}
`,
          solution: cs`using System.Security.Cryptography;
using System.Text;

public sealed class PiiProtector(IKeyVault vault, byte[] indexKey)
{
    private const int TagSize = 16;

    public Sealed Protect(string value, string context)
    {
        var plain = Encoding.UTF8.GetBytes(value);
        var dataKey = RandomNumberGenerator.GetBytes(32);
        var nonce = RandomNumberGenerator.GetBytes(12);
        var cipher = new byte[plain.Length];
        var tag = new byte[TagSize];
        try
        {
            using var aes = new AesGcm(dataKey, TagSize);
            aes.Encrypt(nonce, plain, cipher, tag, Encoding.UTF8.GetBytes(context));
            var keyId = vault.CurrentKeyId;
            return new Sealed(keyId, vault.Wrap(keyId, dataKey), nonce, cipher, tag);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(dataKey);   // không để khóa nằm lại trong RAM lâu hơn cần thiết
            CryptographicOperations.ZeroMemory(plain);
        }
    }

    public string Unprotect(Sealed row, string context)
    {
        // Mở bằng đúng KEK đã bọc bản ghi này, không phải KEK hiện tại
        var dataKey = vault.Unwrap(row.KeyId, row.WrappedKey);
        var plain = new byte[row.Cipher.Length];
        try
        {
            using var aes = new AesGcm(dataKey, TagSize);
            aes.Decrypt(row.Nonce, row.Cipher, row.Tag, plain, Encoding.UTF8.GetBytes(context));
            return Encoding.UTF8.GetString(plain);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(dataKey);
            CryptographicOperations.ZeroMemory(plain);
        }
    }

    public string BlindIndex(string value)
    {
        var normalized = string.Concat(value.Where(char.IsAsciiLetterOrDigit)).ToUpperInvariant();
        return Convert.ToHexString(HMACSHA256.HashData(indexKey, Encoding.UTF8.GetBytes(normalized)));
    }

    public Sealed Rewrap(Sealed row)
    {
        var keyId = vault.CurrentKeyId;
        if (row.KeyId == keyId) return row;
        var dataKey = vault.Unwrap(row.KeyId, row.WrappedKey);
        try { return row with { KeyId = keyId, WrappedKey = vault.Wrap(keyId, dataKey) }; }
        finally { CryptographicOperations.ZeroMemory(dataKey); }
    }
}
`,
          hints: ["`context` đi vào tham số `associatedData` của `Encrypt` và `Decrypt`. Đừng đưa `KeyId` vào đó, nếu không `Rewrap` sẽ làm bản mã không mở được nữa."],
          debrief: "Mỗi lần đọc một bản ghi là một lần gọi vault, nên danh sách 50 khách thành 50 lời gọi. Cách thường dùng: danh sách không hiện dữ liệu nhạy cảm; hoặc một DEK dùng chung cho một nhóm bản ghi, cache trong RAM vài phút. Xoay khóa của blind index thì khó hơn KEK: phải tính lại từ bản rõ, nên lưu thêm phiên bản khóa cạnh mỗi index.",
        },
        {
          type: "steps",
          title: "Chuyển 2 triệu khách sang cột mã hóa mà không dừng hệ thống",
          minutes: 15,
          brief: [
            "Bảng `Customers` có cột `CitizenId` chữ thường. Hệ thống chạy ba bản song song, triển khai cuốn chiếu, không được dừng. Backup giữ 35 ngày. Môi trường test đang có một bản chép của production.",
          ],
          steps: [
            {
              kind: "order",
              q: "Xếp thứ tự các bước.",
              items: [
                { t: "Thêm các cột bản mã và cột index, cho phép NULL", why: "Code mới cần chỗ để ghi. Thêm cột NULL không ảnh hưởng tới code cũ đang chạy." },
                { t: "Triển khai code ghi cả cột cũ lẫn cột mới, vẫn đọc cột cũ", why: "Phải có trước khi chép dữ liệu cũ, nếu không khách đăng ký trong lúc chép sẽ bị sót." },
                { t: "Chép dữ liệu cũ sang cột mới theo lô nhỏ", why: "Từ lúc này mọi dòng mới đã có bản mã, chỉ còn phần cũ. Lô nhỏ để không khóa bảng." },
                { t: "Đối chiếu: giải mã một mẫu, đếm số dòng còn NULL", why: "Đây là lần cuối còn cột cũ làm chuẩn để so." },
                { t: "Chuyển đọc và tìm kiếm sang cột mới, vẫn ghi cả hai", why: "Chỉ đọc cột mới khi đã chắc là đủ. Vẫn ghi cả hai để còn đường quay lại." },
                { t: "Ngừng ghi cột cũ, rồi xóa cột cũ", why: "Không quay lại được nữa, nên phải sau khi cột mới đã phục vụ ổn định vài tuần." },
                { t: "Chờ các backup cũ hết hạn, thay dữ liệu test bằng dữ liệu giả", why: "Bản chữ thường vẫn nằm trong backup 35 ngày kể từ lúc xóa cột. Chưa xong bước này thì chưa được báo là xong." },
              ],
              why: "Đây là expand và contract, cộng thêm một bước mà người làm schema thường quên: dữ liệu cũ còn sống trong backup và môi trường test.",
            },
            {
              kind: "number",
              q: "Mỗi lô 500 dòng, trung bình mỗi lô mất 0,8 giây tính cả nghỉ giữa các lô. Chép 2 triệu dòng mất bao nhiêu phút?",
              unit: "phút",
              answer: 53.3,
              tolerance: 1,
              why: "2.000.000 / 500 = 4.000 lô. 4.000 × 0,8 = 3.200 giây ≈ 53,3 phút. Đủ ngắn để chạy trong một đêm, và chạy lại được nếu dừng giữa chừng.",
              traps: [
                { value: 3200, tolerance: 5, why: "Đúng số giây. Đổi ra phút." },
                { value: 26667, tolerance: 50, why: "Bạn nhân 0,8 giây cho từng dòng. 0,8 giây là cho cả lô 500 dòng." },
              ],
            },
            {
              kind: "one",
              q: "Auditor hỏi: “Đã mã hóa rồi thì dữ liệu này có còn thuộc phạm vi của Luật 91/2025/QH15 không?”",
              options: [
                { t: "Còn, mã hóa rồi vẫn là dữ liệu cá nhân", ok: true, why: "Điều 12. Mã hóa làm giảm hậu quả khi lộ, còn các nghĩa vụ như thông báo vi phạm, xóa theo yêu cầu vẫn áp dụng." },
                { t: "Không, vì không ai đọc được nếu thiếu khóa", why: "Đó là lập luận cho dữ liệu đã khử nhận dạng và không thể khôi phục. Bạn vẫn giữ khóa nên vẫn khôi phục được." },
                { t: "Chỉ còn khi khóa bị lộ cùng lúc với dữ liệu", why: "Tình trạng của khóa ảnh hưởng tới mức thiệt hại, không quyết định dữ liệu có thuộc phạm vi luật hay không." },
                { t: "Còn, nhưng chỉ với dữ liệu thuộc nhóm nhạy cảm", why: "Luật áp dụng cho cả dữ liệu cơ bản lẫn nhạy cảm. Nhóm nhạy cảm có thêm yêu cầu bảo vệ." },
              ],
            },
            {
              kind: "many",
              q: "Sau khi hoàn tất, ai vẫn đọc được CCCD của khách?",
              options: [
                { t: "Kẻ chiếm được máy chủ ứng dụng đang có quyền gọi vault", ok: true, why: "Ứng dụng giải mã được thì kẻ điều khiển nó cũng vậy. Giảm thiệt hại bằng giới hạn tốc độ gọi vault và cảnh báo khi số lượt mở khóa tăng vọt." },
                { t: "Người có bản backup từ tháng trước", ok: true, why: "Backup đó chụp lúc cột chữ thường còn tồn tại. Phải chờ hết hạn hoặc hủy." },
                { t: "DBA có quyền SELECT trên bảng Customers", why: "Chỉ thấy bản mã và index. Khóa nằm ở vault, DBA không có quyền gọi." },
                { t: "Dev có bản sao của database nhưng không có quyền vault", why: "Không mở được DEK. Index là HMAC nên không dò được nếu không có khóa." },
              ],
            },
          ],
          debrief: "Khi trình bày với auditor, dùng đúng câu hỏi cuối: vẽ bảng “ai còn đọc được, vì sao, đang giảm bằng gì”. Bảng đó thuyết phục hơn danh sách thuật toán, và nó tự chỉ ra việc còn dở.",
        },
      ],
      recall: [
        {
          q: "Đội dùng một khóa AES-GCM cố định, nonce là số tăng dần lưu trong RAM, bắt đầu từ 0 mỗi khi app khởi động. Vấn đề là gì?",
          options: [
            { t: "Khởi động lại thì nonce lặp với cùng khóa, lộ dữ liệu", ok: true, why: "Lặp nonce cho phép suy ra XOR của hai bản rõ và làm giả được tag. Dùng nonce ngẫu nhiên, hoặc khóa mới cho mỗi bản ghi." },
            { t: "Nonce không được là số tăng dần, bắt buộc phải ngẫu nhiên", why: "GCM chấp nhận bộ đếm, miễn không lặp. Vấn đề là bộ đếm quay về 0." },
            { t: "Nonce phải được giữ bí mật như khóa", why: "Nonce được lưu công khai cạnh bản mã. Nó chỉ cần không trùng." },
            { t: "AES-GCM không dùng được cho dữ liệu ngắn như CCCD", why: "GCM mã hóa được dữ liệu dài ngắn tùy ý." },
          ],
        },
        {
          q: "Cột nào **không** nên có blind index dù đã mã hóa?",
          options: [
            { t: "Nhóm máu", ok: true, why: "Chỉ có vài giá trị với tần suất ai cũng biết. Đếm số dòng của mỗi index là đoán ra giá trị." },
            { t: "Số tài khoản ngân hàng", why: "Mỗi giá trị gần như duy nhất, nên tần suất không tiết lộ gì đáng kể." },
            { t: "Số điện thoại", why: "Gần như duy nhất cho mỗi khách. HMAC với khóa riêng là đủ." },
            { t: "Địa chỉ email", why: "Gần như duy nhất. Nhớ chuẩn hóa hoa thường trước khi băm." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-lead-security",
    title: "Link chia sẻ hồ sơ bồi thường",
    goal: "Đánh giá rủi ro một tính năng đang chạy, tự viết lại phần nguy hiểm và chứng minh bằng test, rồi lập kế hoạch mà ban điều hành ký được.",
    master: ["M3", "M4", "M5"],
    minutes: 160,
    brief: [
      "Công ty bảo hiểm cho khách tạo link chia sẻ file hồ sơ bồi thường (ảnh hiện trường, ảnh CCCD, giấy viện phí) cho xưởng sửa xe hoặc người thân. Tính năng do một đội thuê ngoài viết, chạy đã 8 tháng, có 40.000 hồ sơ.",
      "Bạn mới tiếp quản. Ba phần: đánh giá, viết lại, và kế hoạch.",
    ],
    parts: [
      {
        type: "steps",
        title: "Đánh giá tính năng đang chạy",
        minutes: 35,
        brief: [
          "Đây là toàn bộ phần server của tính năng. `X-User` do API gateway gắn vào sau khi đăng nhập. Đường dẫn `/s/…` mở cho người không đăng nhập.",
          "File của mỗi hồ sơ nằm ở `/data/claims/<mã hồ sơ>/`. Khách thường đặt tên file là `cccd.jpg`, `hien-truong.jpg`, `vien-phi.pdf`.",
        ],
        code: {
          lang: "csharp",
          text: cs`app.MapPost("/claims/{id:int}/share", (int id, string file, HttpRequest request, IClaims claims, ILogger<Program> log) =>
{
    var user = request.Headers["X-User"].ToString();
    if (user.Length == 0) return Results.Unauthorized();

    var claim = claims.Find(id);
    if (claim is null) return Results.NotFound();

    var token = Convert.ToBase64String(Encoding.UTF8.GetBytes($"{id}:{file}"));
    log.LogInformation("Chia sẻ {File} của {Name}, CCCD {CitizenId}", file, claim.CustomerName, claim.CitizenId);
    return Results.Ok(new { url = "/s/" + token });
});

app.MapGet("/s/{token}", (string token) =>
{
    var parts = Encoding.UTF8.GetString(Convert.FromBase64String(token)).Split(':');
    var path = "/data/claims/" + parts[0] + "/" + parts[1];
    if (!File.Exists(path)) return Results.NotFound();
    return Results.File(path, "application/octet-stream");
});`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng gây ra lỗ hổng. Có bốn lỗi.",
            lines: [
              { at: "if (claim is null) return", label: "Không kiểm hồ sơ có thuộc về người gọi", why: "Chỉ kiểm hồ sơ có tồn tại. Khách A chia sẻ được hồ sơ của khách B bằng cách đổi số trên URL." },
              { at: "var token =", label: "Token đoán được", why: "Base64 không phải mã hóa. Ai nhìn một link cũng biết cách tạo link cho 40.000 hồ sơ còn lại. Token cũng không có hạn và không hủy được." },
              { at: "log.LogInformation", label: "Dữ liệu cá nhân nằm trong log", why: "Tên và CCCD vào hệ thống log, nơi quyền đọc rộng hơn và lưu lâu hơn database." },
              { at: "var path =", label: "Đọc được file ngoài thư mục hồ sơ", why: "`parts[1]` do người gọi quyết định. `../../../etc/passwd` hay file cấu hình của app đều đọc được." },
            ],
            decoys: [
              { at: "request.Headers[\"X-User\"]", why: "Đề bài nói gateway gắn header này. Cần chắc là service không nhận request đi vòng qua gateway, nhưng dòng này không phải lỗi." },
              { at: "File.Exists", why: "Kiểm tồn tại là đúng. Lỗi nằm ở cách ghép đường dẫn phía trên." },
              { at: "Results.Unauthorized()", why: "Chưa đăng nhập trả 401 là đúng." },
              { at: "application/octet-stream", why: "Trả kiểu chung để trình duyệt tải xuống thay vì mở là lựa chọn hợp lý." },
              { at: "Convert.FromBase64String", why: "Token hỏng thì dòng này ném lỗi và trả 500. Xấu, nhưng không lộ dữ liệu của ai." },
            ],
            maxWrong: 1,
          },
          {
            kind: "number",
            q: "Kẻ tấn công viết script thử file `cccd.jpg` của cả 40.000 hồ sơ, giữ ở 20 request mỗi giây để không ai để ý. Mất bao nhiêu phút?",
            unit: "phút",
            answer: 33.3,
            tolerance: 1,
            why: "40.000 / 20 = 2.000 giây ≈ 33 phút. Không cần tài khoản, không cần công cụ đặc biệt.",
            traps: [
              { value: 2000, tolerance: 5, why: "Đúng số giây. Đổi ra phút." },
              { value: 100, tolerance: 3, why: "Bạn tính cả ba tên file. Đề chỉ hỏi `cccd.jpg`." },
            ],
          },
          {
            kind: "one",
            q: "Chọn việc làm trong một giờ tới, khi chưa có bản sửa nào.",
            options: [
              { t: "Chặn đường dẫn `/s/` ở gateway, giữ lại toàn bộ access log", ok: true, why: "Đóng đường đọc file ngay. Người dùng mất tính năng chia sẻ vài ngày, đổi lại 40.000 hồ sơ không còn mở ra internet." },
              { t: "Thêm giới hạn 5 request mỗi giây cho mỗi IP ở gateway", why: "Kẻ dùng 10 IP vẫn quét xong trong một buổi. Lỗi vẫn mở cho người biết sẵn mã hồ sơ." },
              { t: "Đổi Base64 sang mã hóa AES rồi triển khai trong chiều nay", why: "Chỉ sửa một trong bốn lỗi, làm vội, và trong lúc đó cửa vẫn mở." },
              { t: "Gửi email cho khách khuyên không chia sẻ link", why: "Lỗi không nằm ở link khách đã gửi. Kẻ tấn công tự tạo link được." },
            ],
          },
          {
            kind: "one",
            q: "Access log 90 ngày cho thấy: ngày 14/11, một IP gọi `/s/` 11.200 lần trong 10 phút, 3.900 lần trả 200, tên file đều là `cccd.jpg`. Hiện là 10:00 ngày 16/12, bạn vừa đọc xong. Kết luận và việc tiếp theo?",
            options: [
              { t: "Coi là đã lộ dữ liệu; báo pháp chế ngay, hạn thông báo 72 giờ tính từ lúc phát hiện", ok: true, why: "Mẫu truy cập khớp với quét tự động và có 3.900 lần tải được ảnh giấy tờ. Theo Điều 23, bên kiểm soát dữ liệu thông báo chậm nhất 72 giờ kể từ khi phát hiện. Pháp chế quyết định, kỹ thuật cung cấp phạm vi." },
              { t: "Chưa kết luận được; điều tra thêm cho chắc rồi báo pháp chế vào cuối tuần", why: "Cuối tuần là quá 72 giờ. Báo sớm với thông tin chưa đủ rồi bổ sung, đừng chờ chắc chắn." },
              { t: "Việc xảy ra từ 14/11 nên đã quá hạn thông báo, chỉ cần sửa lỗi và ghi nhận", why: "Hạn tính từ lúc phát hiện, không từ lúc xảy ra. Im lặng khi đã biết là vi phạm khác." },
              { t: "Có thể là đối tác kiểm tra link; gửi email hỏi các xưởng sửa xe trước", why: "Không xưởng nào có 3.900 hồ sơ với cùng tên file trong 10 phút. Hỏi thì được, nhưng không phải lý do để chờ." },
            ],
          },
          {
            kind: "order",
            q: "Xếp bốn lỗi theo thứ tự ưu tiên sửa: rủi ro cao nhất trước.",
            items: [
              { t: "Token đoán được trên đường dẫn không cần đăng nhập", why: "Ai cũng khai thác được, lấy được mọi hồ sơ, và đã có dấu hiệu bị khai thác." },
              { t: "Đọc file ngoài thư mục hồ sơ", why: "Cũng không cần đăng nhập và có thể lấy file cấu hình, nhưng phải biết đường dẫn, và chưa thấy trong log." },
              { t: "Khách A tạo link cho hồ sơ của khách B", why: "Cần có tài khoản, nên để lại dấu vết người làm. Vẫn lấy được từng hồ sơ một." },
              { t: "CCCD nằm trong log", why: "Chỉ người trong công ty đọc được. Phải sửa và dọn log cũ, nhưng không ai ngoài internet chạm tới." },
            ],
            why: "Hai lỗi đầu không cần đăng nhập. Trong hai lỗi đó, lỗi token dễ hơn và đã bị dùng. Hai lỗi sau xếp theo ai chạm tới được.",
          },
        ],
        debrief: "Bốn lỗi, nhưng chỉ một việc phải làm trong giờ đầu: đóng cửa. Sửa đúng cách cần vài ngày, và phần tiếp theo là việc đó.",
      },
      {
        type: "csharp",
        title: "Viết lại phần chia sẻ",
        minutes: 65,
        requires: "web",
        brief: [
          "Viết `ShareFeature.Map` với ba endpoint. Test gọi bằng HTTP thật và đóng vai cả khách lẫn kẻ tấn công.",
          "- `POST /claims/{id}/share?file=anh.jpg` trả `{ \"url\": \"/s/<token>\" }`. Không có `X-User` thì 401. Hồ sơ không tồn tại hoặc không phải của người gọi thì đều 404, không cho biết là trường hợp nào. File không có thì 404. Tên file không phải tên trần thì 400.",
          "- `GET /s/{token}` trả nội dung file trong **24 giờ** kể từ lúc tạo. Token sai, hết hạn hoặc đã hủy đều 404.",
          "- `DELETE /s/{token}`: chỉ chủ hồ sơ hủy được, trả 204. Người khác nhận 404.",
          "- Token không đoán được. Người đọc được bảng `ShareLink` cũng không dùng được link.",
          "- File trả về luôn được tải xuống (`Content-Disposition: attachment`), không bị cache (`Cache-Control: no-store`), có `X-Content-Type-Options: nosniff`.",
          "- Log của bạn không chứa token, tên khách hay CCCD, nhưng phải cho biết hồ sơ nào được chia sẻ.",
          "Dịch vụ có trong DI: `IClaims`, `IShareStore`, `FileRoot`, `TimeProvider`.",
        ],
        given: cs`public sealed record Claim(int Id, string Owner, string CustomerName, string CitizenId);
public interface IClaims { Claim? Find(int id); }

// Một dòng trong bảng ShareLink. Key là khóa chính.
public sealed record ShareLink(string Key, int ClaimId, string File, DateTimeOffset ExpiresAt);

public interface IShareStore
{
    void Save(ShareLink link);
    ShareLink? Find(string key);
    void Delete(string key);
}

// Thư mục gốc. File của hồ sơ 101 nằm trong <Path>/claims/101/
public sealed record FileRoot(string Path);
`,
        starter: cs`using System.Text;

public static class ShareFeature
{
    public static void Map(WebApplication app)
    {
        app.MapPost("/claims/{id:int}/share", (int id, string file, HttpRequest request, IClaims claims, ILogger<Claim> log) =>
        {
            var user = request.Headers["X-User"].ToString();
            if (user.Length == 0) return Results.Unauthorized();
            var claim = claims.Find(id);
            if (claim is null) return Results.NotFound();
            var token = Convert.ToBase64String(Encoding.UTF8.GetBytes($"{id}:{file}"));
            log.LogInformation("Chia sẻ {File} của {Name}, CCCD {CitizenId}", file, claim.CustomerName, claim.CitizenId);
            return Results.Ok(new { url = "/s/" + token });
        });

        app.MapGet("/s/{token}", (string token, FileRoot root) =>
        {
            var parts = Encoding.UTF8.GetString(Convert.FromBase64String(token)).Split(':');
            var path = root.Path + "/claims/" + parts[0] + "/" + parts[1];
            return File.Exists(path) ? Results.File(path, "application/octet-stream") : Results.NotFound();
        });
    }
}
`,
        tests: cs`using System.Collections.Concurrent;

var dir = Directory.CreateTempSubdirectory("nf-share-").FullName;
void Put(string path, string text) { var full = Path.Combine(dir, path); Directory.CreateDirectory(Path.GetDirectoryName(full)!); File.WriteAllText(full, text); }
Put("claims/101/cccd.jpg", "ANH-CUA-AN");
Put("claims/101/vien-phi.pdf", "VIEN-PHI-CUA-AN");
Put("claims/202/cccd.jpg", "ANH-CUA-BINH");
Put("bi-mat.txt", "CHUOI-KET-NOI");

var clock = new Clock();
var store = new MemoryStore();
var web = await LabWeb.StartAsync(b =>
{
    b.Services.AddSingleton<IClaims>(new Claims());
    b.Services.AddSingleton<IShareStore>(store);
    b.Services.AddSingleton(new FileRoot(dir));
    b.Services.AddSingleton<TimeProvider>(clock);
}, ShareFeature.Map);

Task<LabResponse> Share(string? user, int id, string file) =>
    web.PostAsync($"/claims/{id}/share?file={Uri.EscapeDataString(file)}", "{}", user is null ? [] : ["X-User: " + user]);
async Task<string> Url(string file = "cccd.jpg")
{
    var r = await Share("an", 101, file);
    Expect.Equal(200, r.Status, "tạo link cho " + file);
    return r.Json().GetProperty("url").GetString()!;
}

Lab.Check("Chủ hồ sơ tạo link, người nhận tải được file",
    "Luồng chính phải chạy: tạo link rồi mở link mà không cần đăng nhập.",
    async () =>
    {
        var r = await web.GetAsync(await Url());
        Expect.Equal(200, r.Status, "mở link");
        Expect.Equal("ANH-CUA-AN", r.Body, "nội dung file");
        Expect.Equal("VIEN-PHI-CUA-AN", (await web.GetAsync(await Url("vien-phi.pdf"))).Body, "nội dung file thứ hai");
    });

Lab.Check("Không chia sẻ được hồ sơ của người khác",
    "So claim.Owner với X-User. Trả 404 cho cả hai trường hợp: 403 cho kẻ dò biết mã hồ sơ nào có thật.",
    async () =>
    {
        Expect.Equal(401, (await Share(null, 101, "cccd.jpg")).Status, "chưa đăng nhập");
        Expect.Equal(404, (await Share("an", 202, "cccd.jpg")).Status, "hồ sơ của người khác");
        Expect.Equal(404, (await Share("an", 999, "cccd.jpg")).Status, "hồ sơ không tồn tại");
        Expect.Equal(404, (await Share("an", 101, "khong-co.jpg")).Status, "file không tồn tại");
    });

Lab.Check("Tên file không ra được khỏi thư mục hồ sơ",
    "Chỉ nhận tên trần: không có dấu gạch chéo xuôi hay ngược, không có dấu hai chấm, không phải '..'. Danh sách ký tự cho phép an toàn hơn danh sách cấm, vì Windows và Linux hiểu đường dẫn khác nhau.",
    async () =>
    {
        foreach (var file in new[] { "../../bi-mat.txt", "..\\..\\bi-mat.txt", "../202/cccd.jpg", Path.Combine(dir, "bi-mat.txt"), "..", ".", "a/b.jpg", "cccd.jpg:x", " " })
            Expect.Equal(400, (await Share("an", 101, file)).Status, $"file = {file}");
    });

Lab.Check("Token không đoán được",
    "Token phải là số ngẫu nhiên đủ dài, ví dụ RandomNumberGenerator.GetBytes(32) đổi sang Base64Url. Suy ra được từ mã hồ sơ và tên file thì 40.000 hồ sơ bị quét trong nửa giờ.",
    async () =>
    {
        var tokens = new HashSet<string>();
        for (var i = 0; i < 20; i++) tokens.Add((await Url()).Split('/')[^1]);
        Expect.Equal(20, tokens.Count, "số token khác nhau khi chia sẻ cùng một file 20 lần");
        Expect.True(tokens.All(t => t.Length >= 22), "Token phải có ít nhất 128 bit ngẫu nhiên, tức từ 22 ký tự Base64Url");
        var guess = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes("202:cccd.jpg"));
        Expect.Equal(404, (await web.GetAsync("/s/" + guess)).Status, "token tự chế theo kiểu cũ");
        Expect.Equal(404, (await web.GetAsync("/s/" + tokens.First()[..^1])).Status, "token bị cắt mất một ký tự");
    });

Lab.Check("Đọc được bảng ShareLink cũng không mở được link",
    "Coi token như mật khẩu: database chỉ lưu SHA-256 của nó. Token có 256 bit ngẫu nhiên nên băm thường là đủ, không cần PBKDF2.",
    async () =>
    {
        var token = (await Url()).Split('/')[^1];
        Expect.True(store.Links.Count > 0, "Không có gì trong IShareStore, vậy làm sao hủy được link?");
        Expect.False(store.Links.Values.Any(l => l.Key.Contains(token) || l.File.Contains(token)), "Bảng ShareLink đang chứa nguyên token");
        foreach (var link in store.Links.Values.TakeLast(5))
            Expect.Equal(404, (await web.GetAsync("/s/" + Uri.EscapeDataString(link.Key))).Status, "dùng Key trong bảng làm token");
    });

Lab.Check("Link hết hạn sau 24 giờ",
    "Lấy giờ từ TimeProvider trong DI. Kiểm hạn lúc mở link, đừng dựa vào việc có job dọn bảng.",
    async () =>
    {
        var url = await Url();
        clock.Now += TimeSpan.FromHours(23.9);
        Expect.Equal(200, (await web.GetAsync(url)).Status, "sau 23,9 giờ");
        clock.Now += TimeSpan.FromHours(0.2);
        Expect.Equal(404, (await web.GetAsync(url)).Status, "sau 24,1 giờ");
    });

Lab.Check("Chủ hồ sơ hủy được link, người khác thì không",
    "Người nhận link cũng có token. Có token chưa đủ để hủy: phải là chủ của hồ sơ mà link trỏ tới.",
    async () =>
    {
        var url = await Url();
        Expect.Equal(404, (await web.SendAsync("DELETE", url, null, "X-User: binh")).Status, "người khác hủy");
        Expect.Equal(401, (await web.SendAsync("DELETE", url)).Status, "chưa đăng nhập");
        Expect.Equal(200, (await web.GetAsync(url)).Status, "link sau hai lần hủy không hợp lệ");
        Expect.Equal(204, (await web.SendAsync("DELETE", url, null, "X-User: an")).Status, "chủ hồ sơ hủy");
        Expect.Equal(404, (await web.GetAsync(url)).Status, "link sau khi hủy");
    });

Lab.Check("File luôn được tải xuống và không bị cache",
    "File do khách tải lên có thể là HTML chứa script. Bắt trình duyệt tải xuống và không đoán kiểu. no-store để proxy và máy dùng chung không giữ lại ảnh CCCD.",
    async () =>
    {
        var r = await web.GetAsync(await Url());
        Expect.Contains("attachment", r.Header("Content-Disposition"), "Content-Disposition");
        Expect.Contains("no-store", r.Header("Cache-Control"), "Cache-Control");
        Expect.Equal("nosniff", r.Header("X-Content-Type-Options"), "X-Content-Type-Options");
    });

Lab.Check("Log đủ để điều tra, không đủ để lộ dữ liệu",
    "Ghi mã hồ sơ và người tạo. Tên khách, CCCD và token đều là thứ mà người đọc log không cần.",
    async () =>
    {
        web.Logs.Entries.Clear();
        var token = (await Url()).Split('/')[^1];
        await web.GetAsync("/s/" + token);
        var mine = web.Logs.Entries.Where(e => !e.Category.StartsWith("Microsoft.")).ToList();
        var text = string.Join("\n", mine.Select(e => e.Message + string.Join(",", e.State.Values)));
        Expect.False(text.Contains("001099012345") || text.Contains("Nguyễn Văn An"), "Log chứa CCCD hoặc tên khách");
        Expect.False(text.Contains(token), "Log chứa token");
        Expect.Contains("101", text, "Log phải có mã hồ sơ được chia sẻ");
    });

await web.DisposeAsync();
try { Directory.Delete(dir, true); } catch (IOException) { }
Lab.Done();

sealed class Clock : TimeProvider
{
    public DateTimeOffset Now = new(2026, 12, 20, 8, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => Now;
}
sealed class Claims : IClaims
{
    public Claim? Find(int id) => id switch
    {
        101 => new(101, "an", "Nguyễn Văn An", "001099012345"),
        202 => new(202, "binh", "Trần Thị Bình", "079188054321"),
        _ => null,
    };
}
sealed class MemoryStore : IShareStore
{
    public ConcurrentDictionary<string, ShareLink> Links { get; } = new();
    public void Save(ShareLink link) => Links[link.Key] = link;
    public ShareLink? Find(string key) => Links.GetValueOrDefault(key);
    public void Delete(string key) => Links.TryRemove(key, out _);
}
`,
        solution: cs`using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;

public static class ShareFeature
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromHours(24);

    public static void Map(WebApplication app)
    {
        app.MapPost("/claims/{id:int}/share", (int id, string file, HttpRequest request, IClaims claims, IShareStore store, FileRoot root, TimeProvider clock, ILogger<ShareLink> log) =>
        {
            if (UserOf(request) is not { } user) return Results.Unauthorized();
            if (!IsBareFileName(file)) return Results.BadRequest();
            // Không tồn tại và không phải của mình cho cùng một câu trả lời
            if (claims.Find(id) is not { } claim || claim.Owner != user || !File.Exists(PathOf(root, id, file))) return Results.NotFound();

            var token = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));
            store.Save(new ShareLink(KeyOf(token), id, file, clock.GetUtcNow() + Lifetime));
            log.LogInformation("Hồ sơ {ClaimId} được chia sẻ bởi {User}", id, user);
            return Results.Ok(new { url = "/s/" + token });
        });

        app.MapGet("/s/{token}", (string token, HttpResponse response, IShareStore store, FileRoot root, TimeProvider clock, ILogger<ShareLink> log) =>
        {
            if (store.Find(KeyOf(token)) is not { } link || link.ExpiresAt <= clock.GetUtcNow()) return Results.NotFound();
            var path = PathOf(root, link.ClaimId, link.File);
            if (!File.Exists(path)) return Results.NotFound();

            response.Headers.CacheControl = "no-store";
            response.Headers.XContentTypeOptions = "nosniff";
            log.LogInformation("Link chia sẻ của hồ sơ {ClaimId} được mở", link.ClaimId);
            return Results.File(path, "application/octet-stream", fileDownloadName: link.File);
        });

        app.MapDelete("/s/{token}", (string token, HttpRequest request, IClaims claims, IShareStore store) =>
        {
            if (UserOf(request) is not { } user) return Results.Unauthorized();
            var key = KeyOf(token);
            if (store.Find(key) is not { } link || claims.Find(link.ClaimId)?.Owner != user) return Results.NotFound();
            store.Delete(key);
            return Results.NoContent();
        });
    }

    private static string? UserOf(HttpRequest request) =>
        request.Headers["X-User"].ToString() is { Length: > 0 } user ? user : null;

    // Danh sách ký tự cho phép: không phụ thuộc cách từng hệ điều hành hiểu đường dẫn
    private static bool IsBareFileName(string file) =>
        file.Length is > 0 and <= 100 && file[0] != '.' && file.All(c => char.IsAsciiLetterOrDigit(c) || c is '.' or '-' or '_');

    private static string PathOf(FileRoot root, int claimId, string file) =>
        Path.Combine(root.Path, "claims", claimId.ToString(), file);

    // Token là bí mật, bảng chỉ giữ dấu vân tay của nó
    private static string KeyOf(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
`,
        hints: [],
        debrief: "Test bỏ qua log của `Microsoft.*`, và đó là một lỗ còn lại: access log của ASP.NET Core và của gateway ghi nguyên đường dẫn, tức có cả token. Vì vậy link sống ngắn và hủy được là bắt buộc, đồng thời gateway phải che phần sau `/s/`. Bạn cũng chưa chặn được người nhận chuyển tiếp link. Muốn chặn thì gửi thêm mã qua SMS cho số người nhận, và đó là một quyết định của sản phẩm.",
      },
      {
        type: "write",
        title: "Báo cáo rủi ro và kế hoạch 30 ngày",
        minutes: 60,
        brief: [
          "Viết cho giám đốc công nghệ và trưởng pháp chế, tối đa một trang rưỡi. Họ cần quyết định, không cần học SSRF hay AES.",
          "Dữ kiện đã có: 40.000 hồ sơ, chạy 8 tháng, access log chỉ giữ 90 ngày, ngày 14/11 có một IP tải 3.900 ảnh `cccd.jpg` trong 10 phút, phát hiện lúc 10:00 ngày 16/12, đường dẫn `/s/` bị chặn lúc 10:40, bản viết lại đã có test.",
          "Nói rõ điều đã biết, điều chưa biết, và việc bạn cần họ quyết. Giả định thêm thì ghi là giả định.",
        ],
        template: `# Rủi ro lộ hồ sơ bồi thường qua link chia sẻ

## Cần quyết định

## Chuyện gì đã xảy ra

## Phạm vi và điều chưa biết

## Xếp hạng rủi ro

## Kế hoạch 30 ngày

## Rủi ro còn lại
`,
        rules: [
          { name: "Đủ các mục", why: "Người đọc bận: họ nhảy thẳng tới mục cần quyết định, rồi mới đọc phần còn lại nếu thấy cần.", test: (s) => { const miss = ["Cần quyết định", "Chuyện gì", "Phạm vi", "Xếp hạng", "Kế hoạch", "còn lại"].filter((h) => !new RegExp(`^#+ .*${h}`, "im").test(s)); return miss.length ? `thiếu mục: ${miss.join(", ")}` : true; } },
          { name: "Nêu đúng số liệu sự việc", why: "Pháp chế cần số bản ghi và ngày giờ để làm thông báo. Thiếu chúng thì họ phải hỏi lại bạn trong lúc đồng hồ đang chạy.", test: (s) => /3[.,\s]?900/.test(s) && /14\/11/.test(s) && /16\/12/.test(s) || "cần có 3.900 ảnh, ngày 14/11 và ngày 16/12" },
          { name: "Có hạn thông báo tính ra ngày giờ", why: "“72 giờ” dễ bị hiểu thành “tuần này”. Viết ra ngày giờ cụ thể tính từ lúc phát hiện: 10:00 ngày 19/12.", test: (s) => /19\/12/.test(s) && /72\s*giờ/i.test(s) || "cần ghi hạn 72 giờ rơi vào ngày nào" },
          { name: "Nói rõ giới hạn của log", why: "Log 90 ngày không nói được gì về hơn 5 tháng trước đó. Viết “chỉ có một lần khai thác” là khẳng định thứ bạn không biết.", test: (s) => /90 ngày/.test(s) || "chưa nhắc tới việc log chỉ giữ 90 ngày" },
          { name: "Kế hoạch có người và ngày", why: "Kế hoạch không có tên người thì trong cuộc họp ai cũng gật đầu, và không ai làm.", test: (s) => { const part = s.split(/^#+ .*Kế hoạch.*$/im)[1]?.split(/^#+ /m)[0] ?? ""; const n = part.split("\n").filter((l) => /^\s*([-*|]|\d+\.)/.test(l) && /\d{1,2}\/\d{1,2}/.test(l)).length; return n >= 4 || `mới có ${n} việc ghi ngày dạng ngày/tháng, cần ít nhất 4`; } },
          { name: "Độ dài vừa đủ", why: "Dưới 220 từ thì thiếu căn cứ để quyết, trên 1.000 từ thì quá một trang rưỡi.", test: (s) => { const n = s.split(/\s+/).filter(Boolean).length; return n >= 220 && n <= 1000 || `đang có ${n} từ, cần 220 tới 1.000`; } },
        ],
        rubric: [
          { name: "Việc cần quyết định", levels: [
            { score: 0, text: "Không có, hoặc chỉ viết “kính mong ban lãnh đạo quan tâm”." },
            { score: 1, text: "Có nêu việc cần duyệt nhưng không có lựa chọn thay thế hoặc hạn trả lời." },
            { score: 2, text: "Một tới ba quyết định, mỗi cái có phương án đề xuất, cái giá của nó, và hạn phải trả lời." },
          ] },
          { name: "Tách điều đã biết và chưa biết", levels: [
            { score: 0, text: "Khẳng định “không có thiệt hại” hoặc “toàn bộ dữ liệu đã lộ” mà không có căn cứ." },
            { score: 1, text: "Có nói chưa chắc chắn, nhưng không nói vì sao hoặc làm gì để biết thêm." },
            { score: 2, text: "Ghi riêng: điều log chứng minh được, khoảng thời gian không có log, và cách thu hẹp phần chưa biết." },
          ] },
          { name: "Xếp hạng rủi ro", levels: [
            { score: 0, text: "Liệt kê lỗi theo thứ tự trong code, hoặc lỗi nào cũng “nghiêm trọng”." },
            { score: 1, text: "Có thứ tự nhưng không nói dựa vào đâu." },
            { score: 2, text: "Mỗi rủi ro nói được ai khai thác được, lấy được gì, và đã có dấu hiệu chưa. Người khác đọc sẽ xếp ra cùng thứ tự." },
          ] },
          { name: "Rủi ro còn lại", levels: [
            { score: 0, text: "Kết thúc bằng “sau khi hoàn thành, hệ thống sẽ an toàn”." },
            { score: 1, text: "Nêu một rủi ro còn lại chung chung như “cần tiếp tục theo dõi”." },
            { score: 2, text: "Nêu ít nhất hai rủi ro cụ thể mà kế hoạch không xử lý, kèm người chấp nhận rủi ro đó." },
          ] },
        ],
        model: `# Rủi ro lộ hồ sơ bồi thường qua link chia sẻ

## Cần quyết định

1. Pháp chế: gửi thông báo vi phạm tới cơ quan chuyên trách trước 10:00 ngày 19/12 (72 giờ kể từ lúc phát hiện, theo Điều 23 Luật 91/2025/QH15). Đề xuất: gửi bản đầu vào chiều 17/12 với thông tin hiện có, bổ sung sau. Cần trả lời trước 12:00 ngày 17/12.
2. Giám đốc công nghệ: giữ tính năng chia sẻ ở trạng thái tắt tới ngày 23/12. Cái giá: khoảng 300 lượt chia sẻ mỗi ngày (số của tháng trước) phải chuyển qua tổng đài. Phương án khác là mở lại ngay với bản vá tạm, tôi không khuyên vì mới sửa được một trong bốn lỗi.
3. Có thông báo cho 3.900 khách hay không, và ai soạn nội dung.

## Chuyện gì đã xảy ra

Link chia sẻ được tạo từ mã hồ sơ và tên file, nên người ngoài tự tạo được link cho hồ sơ bất kỳ mà không cần đăng nhập. Ngày 14/11, một địa chỉ IP gọi 11.200 lần trong 10 phút và tải về 3.900 ảnh có tên cccd.jpg. Chúng tôi phát hiện lúc 10:00 ngày 16/12 khi rà lại tính năng, và chặn đường dẫn này lúc 10:40 cùng ngày.

## Phạm vi và điều chưa biết

- Đã biết: 3.900 ảnh giấy tờ đã bị tải. Danh sách mã hồ sơ đã trích xong, đang nối với tên khách.
- Đã biết: trong 90 ngày còn log, chỉ có một đợt quét. Có 212 lượt mở link khác từ nước ngoài, đang xem từng lượt.
- Chưa biết: tính năng chạy 8 tháng, log chỉ giữ 90 ngày. Hơn 5 tháng đầu không có bằng chứng theo hướng nào. Chúng tôi đang hỏi nhà cung cấp gateway xem còn bản lưu không, có trả lời ngày 18/12.
- Chưa biết: ảnh đã bị dùng vào việc gì. Đội chống gian lận sẽ theo dõi yêu cầu bồi thường mới từ 3.900 khách này.

## Xếp hạng rủi ro

| Rủi ro | Ai khai thác được | Lấy được gì | Tình trạng |
|---|---|---|---|
| Link tự tạo được | Bất kỳ ai | Mọi file của 40.000 hồ sơ | Đã bị khai thác, đã chặn |
| Đọc file ngoài thư mục hồ sơ | Bất kỳ ai biết đường dẫn | Có thể cả file cấu hình | Chưa thấy trong log, đã chặn |
| Khách chia sẻ hồ sơ của khách khác | Người có tài khoản | Từng hồ sơ một | Đã chặn |
| CCCD nằm trong log | Khoảng 25 nhân viên kỹ thuật | CCCD của khách từng dùng tính năng | Đang mở |

## Kế hoạch 30 ngày

- Đổi chuỗi kết nối và khóa có trong file cấu hình, vì không loại trừ được rủi ro thứ hai. Quân, 17/12.
- Ngừng ghi CCCD vào log, xóa trường này khỏi log cũ. Minh, 19/12.
- Bản viết lại: link ngẫu nhiên, sống 24 giờ, hủy được. Đã qua test tự động, cần người ngoài đội tấn công thử trong hai ngày. Hà, 22/12.
- Cảnh báo khi một IP mở quá 50 link khác nhau trong 10 phút. Minh, 22/12.
- Mở lại tính năng cho 5% khách, rồi toàn bộ sau ba ngày. Hà, 23/12.
- Rà mọi endpoint không cần đăng nhập còn lại (đếm được 14). Lan, 9/1.
- Kéo dài thời gian giữ access log lên 12 tháng, đã che token. Quân, 15/1.

## Rủi ro còn lại

- Người nhận link vẫn chuyển tiếp được trong 24 giờ. Muốn chặn phải thêm mã xác nhận qua SMS, tốn thêm một bước cho khách. Trưởng sản phẩm quyết và ký nhận.
- Ảnh CCCD vẫn lưu dạng thường trên ổ đĩa, người quản trị máy chủ đọc được. Việc mã hóa nằm ngoài kế hoạch này, tôi sẽ trình riêng trước 31/1.
- 3.900 ảnh đã lộ thì không lấy lại được.
`,
        debrief: "Đọc lại bài của bạn và gạch chân mọi câu mà người đọc không thể phản đối. “Bảo mật rất quan trọng” là một câu như vậy, và nó không giúp ai quyết định điều gì. Bài mẫu đặt quyết định lên đầu và nói thẳng rằng hơn 5 tháng không có bằng chứng: đó là hai chỗ các báo cáo thật hay né.",
      },
    ],
  },
};
