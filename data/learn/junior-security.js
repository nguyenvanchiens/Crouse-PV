const cs = String.raw;

// Đọc một khối YAML theo đường dẫn khóa, bỏ dòng chú thích. Đủ dùng cho file compose của bài j-secrets.
const depth = (l) => l.length - l.trimStart().length;
function yamlBlock(src, ...path) {
  let lines = src.split("\n").filter((l) => l.trim() && !l.trim().startsWith("#")), inline = "";
  for (const key of path) {
    const top = Math.min(...lines.map(depth));
    const i = lines.findIndex((l) => depth(l) === top && new RegExp(`^["']?${key}["']?\\s*:`).test(l.trim()));
    if (i < 0) return null;
    inline = lines[i].slice(lines[i].indexOf(":") + 1).trim();
    let j = i + 1;
    while (j < lines.length && (depth(lines[j]) > top || (depth(lines[j]) === top && lines[j].trim().startsWith("- ")))) j++;
    lines = lines.slice(i + 1, j);
  }
  return [inline, ...lines].join("\n");
}

export default {
  level: "junior",
  topic: "security",
  goal: "Tự chặn được năm lỗi bảo mật hay gặp nhất trong web API: mật khẩu băm sai cách, bind thẳng entity, xem dữ liệu của người khác, token không thu hồi được và secret nằm trong Git. Mỗi chỗ chặn đều có một test đóng vai kẻ tấn công.",
  before: [
    "Viết được minimal API hoặc controller có `[Authorize]`, phân biệt 401 và 403 (module Junior ASP.NET Core).",
    "Biết EF Core theo dõi thay đổi thế nào và `SaveChangesAsync` sinh câu UPDATE ra sao (module Junior EF Core).",
    "Biết commit, push và xem lịch sử bằng Git.",
  ],
  primer: {
    title: "Nền cần có: đừng tin thứ client gửi lên",
    sections: [
      {
        h: "Ba câu hỏi cho mọi request",
        p: ["Phần lớn lỗ hổng trong web API đến từ việc bỏ sót một trong ba câu hỏi. Framework trả lời giúp câu đầu, hai câu sau là việc của bạn."],
        table: {
          head: ["Câu hỏi", "Tên gọi", "Ai lo"],
          rows: [
            ["Bạn là ai?", "Authentication", "Middleware kiểm cookie hoặc token. Trượt thì trả 401"],
            ["Loại người như bạn có được gọi endpoint này không?", "Authorization theo role hoặc policy", "`RequireAuthorization`, `[Authorize(Roles = …)]`. Trượt thì trả 403"],
            ["Bản ghi **này** có phải của bạn không?", "Kiểm quyền trên dữ liệu", "Code của bạn, trong câu truy vấn"],
          ],
        },
      },
      {
        h: "Giao diện không phải hàng rào",
        p: ["Nút bị ẩn, ô nhập bị khóa, validate bằng JavaScript đều không chặn được ai. Người ta gọi thẳng API bằng curl với body tùy ý. Mọi luật phải nằm ở server."],
      },
      {
        h: "Băm, mã hóa, ký là ba việc khác nhau",
        list: [
          "**Băm** (SHA-256, PBKDF2): một chiều. Có kết quả thì không tính ngược lại được đầu vào, chỉ thử từng khả năng.",
          "**Mã hóa** (AES): hai chiều. Ai có khóa thì đọc lại được nội dung.",
          "**Ký** (HMAC, RSA): chứng minh nội dung không bị sửa. Nội dung JWT ai cũng đọc được, chỉ không sửa được.",
        ],
      },
    ],
    more: { t: "OWASP Top 10", u: "https://owasp.org/www-project-top-ten/" },
  },

  lessons: {
    "j-secrets": {
      can: "Xử lý một vụ lộ secret đúng thứ tự, và cấu hình ứng dụng để không còn mật khẩu nào nằm trong repo.",
      master: ["M4", "M5"],
      minutes: 40,
      sections: [
        {
          h: "Đã lên Git là đã lộ",
          p: [
            "Git giữ mọi phiên bản. Xóa dòng mật khẩu trong một commit mới thì `git log -p` vẫn in nó ra. Viết lại lịch sử cũng không thu hồi được các bản sao: máy của đồng nghiệp, các fork, cache của CI, image đã build.",
            "Vì vậy việc đầu tiên luôn là **rotate**: tạo giá trị mới và làm giá trị cũ mất tác dụng. Khi mật khẩu cũ không còn mở được gì, dòng chữ nằm trong lịch sử chỉ còn là chuyện dọn dẹp.",
          ],
        },
        {
          h: "Rotate mà không làm sập hệ thống",
          p: [
            "Đổi mật khẩu trước rồi mới deploy thì mọi instance đang chạy mất kết nối. Cách êm hơn là cho hai giá trị cùng sống một lúc: tạo user database thứ hai (hoặc API key thứ hai), deploy với giá trị mới, kiểm tra không còn ai dùng giá trị cũ, rồi vô hiệu giá trị cũ.",
            "Ngoại lệ: secret đang bị lạm dụng ngay lúc này. Khi đó cắt trước, chấp nhận gián đoạn.",
          ],
        },
        {
          h: "Cấu hình trong ASP.NET Core được chồng lên nhau",
          p: ["Nhiều nguồn được nạp theo thứ tự, nguồn sau ghi đè nguồn trước. Nhờ vậy `appsettings.json` chỉ cần giữ phần không bí mật, còn secret được đưa vào từ nơi khác mà code đọc không phải đổi."],
          table: {
            head: ["Thứ tự nạp mặc định", "Nên chứa gì"],
            rows: [
              ["`appsettings.json`", "Giá trị không bí mật, dùng chung"],
              ["`appsettings.{Environment}.json`", "Khác biệt theo môi trường, vẫn không bí mật"],
              ["User Secrets (chỉ nạp ở Development)", "Mật khẩu của máy dev. File nằm ngoài repo nhưng **không mã hóa**"],
              ["Biến môi trường, ví dụ `ConnectionStrings__Default`", "Secret trên server. `__` thay cho dấu `:`"],
              ["Command line", "Ghi đè tạm khi chạy tay"],
            ],
          },
          after: ["Bạn thêm được nguồn khác, ví dụ Azure Key Vault, hoặc `AddKeyPerFile(\"/run/secrets\")` để đọc mỗi file thành một giá trị cấu hình, tên file là tên khóa."],
        },
        {
          h: "Tốt nhất là không có mật khẩu",
          p: [
            "Managed identity (Azure) hoặc IAM role (AWS) cho phép ứng dụng chứng minh mình là ai với hạ tầng, rồi nhận token ngắn hạn. Không có chuỗi nào để lộ, không có gì để rotate bằng tay.",
            "Chặn từ đầu vào thì bật secret scanning và push protection trên GitHub, hoặc chạy `gitleaks` trong pre-commit và CI.",
          ],
        },
      ],
      fix: {
        title: "appsettings.json sạch, secret đi đường riêng",
        lang: "bash",
        code: `# Máy dev: lưu ngoài thư mục repo
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:Default" "Server=localhost;Database=Shop;User Id=dev;Password=..."

# Server: biến môi trường ghi đè appsettings.json
export ConnectionStrings__Default="Server=db;Database=Shop;User Id=app_v2;Password=..."

# Dọn lịch sử, làm SAU khi mật khẩu cũ đã mất tác dụng
git filter-repo --sensitive-data-removal --replace-text secrets.txt
git push --force --mirror origin`,
        why: [
          "Code đọc cấu hình không đổi: vẫn là `builder.Configuration.GetConnectionString(\"Default\")`.",
          "Dọn lịch sử làm mọi mã commit đổi, nên cả nhóm phải clone lại. Ai push từ bản clone cũ là đưa secret trở lại.",
        ],
      },
      mistakes: [
        { wrong: "Xóa mật khẩu trong một commit mới rồi coi như xong.", right: "Rotate trước. Commit cũ vẫn còn trong lịch sử và trong mọi bản clone." },
        { wrong: "Chuyển repo sang private để xử lý việc lộ.", right: "Người đã clone vẫn giữ bản sao. Private chỉ chặn người đến sau." },
        { wrong: "Ghi cả object cấu hình ra log lúc khởi động để tiện kiểm tra.", right: "Chỉ log tên khóa đã có hay chưa. Log thường được nhiều người đọc hơn database." },
      ],
      followUp: "Dùng Secrets Store CSI Driver với provider của Azure Key Vault. Pod khai báo một volume kiểu CSI, driver dùng workload identity để lấy secret từ Key Vault lúc pod khởi động và gắn vào dưới dạng file trong bộ nhớ (tmpfs), không ghi vào image và không qua biến môi trường. Ứng dụng đọc bằng `AddKeyPerFile`. Cách khác là để ứng dụng gọi thẳng Key Vault bằng `AddAzureKeyVault` với workload identity, khi đó không có file nào cả. Tránh biến môi trường vì chúng dễ lọt vào crash dump, trang chẩn đoán và process con.",
      sources: [{ t: "GitHub Docs: Removing sensitive data from a repository", u: "https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository" }],
      practice: [
        {
          type: "steps",
          title: "14:05, có người báo key nằm trên GitHub",
          minutes: 12,
          brief: [
            "Một người lạ gửi mail: file `docker-compose.yml` trong repo công khai của công ty có API key của cổng SMS và mật khẩu database. Bạn là người trực.",
            "Mở tối đa 4 bằng chứng rồi quyết định.",
          ],
          budget: 4,
          evidence: [
            { id: "git", title: "Lịch sử Git của file", body: "2026-06-18  thêm docker-compose.yml, có Sms__ApiKey và mật khẩu database\n2026-12-12  repo chuyển từ private sang public để tuyển dụng xem\nHiện có 3 fork." },
            { id: "sms", title: "Bảng điều khiển của cổng SMS", key: true, body: "Bình thường: khoảng 30 tin mỗi giờ, đều tới số Việt Nam.\nTừ 13:10 hôm nay: 4.200 tin tới đầu số nước ngoài, vẫn đang tăng.\nMột tài khoản tạo được nhiều key, tắt từng key riêng." },
            { id: "db", title: "Tường lửa và log đăng nhập database", key: true, body: "Cổng 5432 chỉ mở cho dải mạng nội bộ 10.0.0.0/16.\n30 ngày qua không có đăng nhập nào từ địa chỉ lạ." },
            { id: "usage", title: "Ai đang dùng hai secret này", body: "Sms__ApiKey: order-api và marketing-job.\nMật khẩu database (user app): order-api, 3 instance đang phục vụ khách." },
            { id: "deps", title: "Cảnh báo Dependabot", body: "2 cảnh báo mức thấp ở gói dùng cho trang tài liệu nội bộ. Mở từ tháng 9." },
          ],
          steps: [
            {
              kind: "one",
              q: "Trong năm phút tới bạn làm việc nào trước tiên?",
              options: [
                { t: "Tắt key SMS cũ ngay, dù order-api tạm thời không gửi được tin", ok: true, why: "Key đang bị dùng để gửi tin và từng phút đều mất tiền. Ngừng gửi SMS vài chục phút là cái giá rẻ hơn." },
                { t: "Chuyển repo về private và nhờ ba người fork xóa bản sao của họ", why: "Kẻ lạ đã có key rồi. Repo đóng lại thì tin nhắn vẫn tiếp tục được gửi." },
                { t: "Đổi mật khẩu database, vì database chứa dữ liệu khách hàng", why: "Phải làm trong hôm nay. Nhưng database chỉ nhận kết nối nội bộ và chưa có dấu hiệu bị dùng, còn key SMS đang bị lạm dụng." },
                { t: "Chạy `git filter-repo` để gỡ file khỏi lịch sử rồi force push", why: "Việc này mất thời gian phối hợp cả nhóm và không làm key cũ mất tác dụng." },
              ],
            },
            {
              kind: "order",
              q: "Sắp xếp toàn bộ việc cần làm theo đúng thứ tự.",
              items: [
                { t: "Tắt key SMS cũ", why: "Đang có thiệt hại từng phút. Mọi việc khác đều chờ được, việc này thì không." },
                { t: "Tạo key SMS mới, đưa vào nơi giữ secret, deploy lại order-api và marketing-job", why: "Khôi phục chức năng vừa bị cắt. Làm trước khi tắt key cũ thì nghe êm hơn, nhưng kẻ lạ có thêm thời gian gửi tin." },
                { t: "Đổi mật khẩu database: tạo user mới, deploy, rồi khóa user cũ", why: "Nó nằm cùng commit nên cũng đã lộ. Đứng sau SMS vì chưa bị dùng và có tường lửa che." },
                { t: "Soát log từ ngày 2026-06-18 xem hai secret đã bị dùng vào việc gì", why: "Bịt lỗ xong mới điều tra. Soát trước thì trong lúc bạn đọc log, cửa vẫn mở." },
                { t: "Gỡ secret khỏi file và dọn lịch sử Git", why: "Lúc này giá trị cũ đã vô dụng nên không còn gấp. Làm sớm quá là tốn thời gian của việc quan trọng hơn." },
                { t: "Bật push protection và quét secret trong CI", why: "Chống lặp lại. Bật trước khi dọn thì nó chỉ báo lại những thứ bạn đã biết." },
              ],
              why: "Nguyên tắc chung: cầm máu, khôi phục, bịt lỗ còn lại, điều tra, dọn dẹp, phòng ngừa.",
            },
            {
              kind: "many",
              q: "Giả sử bạn chỉ xóa hai dòng secret bằng một commit mới. Secret còn đọc được ở đâu?",
              options: [
                { t: "Commit ngày 2026-06-18 trong lịch sử của chính repo", ok: true, why: "Commit mới không sửa commit cũ. `git show` vẫn in ra đủ." },
                { t: "Ba bản fork và mọi máy đã clone", ok: true, why: "Mỗi bản clone có đủ lịch sử. Bạn không xóa được trên máy người khác." },
                { t: "Bản ghi log của CI nếu pipeline từng in file ra", ok: true, why: "Log của CI được giữ riêng, không phụ thuộc lịch sử Git." },
                { t: "File docker-compose.yml ở commit mới nhất", why: "Đây là chỗ duy nhất đã sạch. Vì nhìn vào đó thấy sạch nên người ta tưởng đã xong." },
              ],
            },
            {
              kind: "one",
              q: "Database vẫn phải phục vụ khách trong lúc đổi mật khẩu cho 3 instance. Cách nào không gây gián đoạn?",
              options: [
                { t: "Tạo user `app_v2`, deploy lần lượt với user mới, thấy user cũ hết kết nối thì khóa", ok: true, why: "Hai user cùng sống trong lúc chuyển, nên instance nào cũng kết nối được. Lỗi thì quay lại user cũ." },
                { t: "Đổi mật khẩu của user `app`, rồi deploy lại 3 instance nhanh nhất có thể", why: "Từ lúc đổi tới lúc deploy xong, kết nối mới của mọi instance cũ đều bị từ chối." },
                { t: "Deploy cấu hình có mật khẩu mới trước, sau đó mới đổi mật khẩu trong database", why: "Instance mới lên trước khi mật khẩu được đổi thì không đăng nhập được." },
                { t: "Đợi 2 giờ sáng rồi đổi, lúc đó ít khách nên không cần chuẩn bị gì", why: "Vẫn có gián đoạn, và bạn để mật khẩu đã lộ sống thêm nửa ngày." },
              ],
            },
          ],
          debrief: "Hai secret nằm cùng một commit nhưng được xử lý khác nhau, vì một cái đang bị lạm dụng còn một cái được tường lửa che. Khi trực sự cố, hãy hỏi trước: cái nào đang gây thiệt hại ngay lúc này. Câu trả lời nằm ở bảng điều khiển SMS, không nằm ở Git.",
        },
        {
          type: "text",
          title: "Đưa secret ra khỏi docker-compose.yml",
          minutes: 12,
          lang: "yaml",
          brief: [
            "Sửa file compose để nó commit lên repo được. Docker Compose có mục `secrets`: mỗi secret được gắn vào container thành file `/run/secrets/<tên>`.",
            "Phía ứng dụng đã có sẵn dòng `builder.Configuration.AddKeyPerFile(\"/run/secrets\", optional: true);`. Tên file trở thành tên khóa cấu hình, `__` thay cho `:`.",
            "- Không còn giá trị bí mật nào trong file, kể cả trong dòng chú thích.",
            "- Service `api` nhận `ConnectionStrings__Default` và `Sms__ApiKey` qua `secrets`. Cấu hình không bí mật thì giữ nguyên trong `environment`.",
            "- Service `db` đọc mật khẩu từ file, dùng biến `POSTGRES_PASSWORD_FILE` mà image `postgres` hỗ trợ.",
            "- Mục `secrets` ở cấp ngoài cùng khai báo nguồn của từng secret. File nguồn nằm ngoài thư mục repo, ví dụ `/etc/order-api/secrets/…`, hoặc lấy từ biến môi trường của máy chủ bằng `environment:`.",
          ],
          starter: `services:
  api:
    image: registry.local/order-api:1.8.2
    environment:
      ASPNETCORE_ENVIRONMENT: Production
      Shipping__BaseUrl: https://ship.example.vn
      ConnectionStrings__Default: Host=db;Database=orders;Username=app;Password=Kho#2024
      Sms__ApiKey: sk_live_9f3b2c71
    ports:
      - "8080:8080"
    depends_on:
      - db

  db:
    image: postgres:17
    environment:
      POSTGRES_USER: app
      POSTGRES_DB: orders
      POSTGRES_PASSWORD: Kho#2024
    volumes:
      - db-data:/var/lib/postgresql/data

volumes:
  db-data:
`,
          rules: [
            {
              name: "Không còn giá trị bí mật trong file",
              why: "Mật khẩu nằm trong dòng chú thích hay trong giá trị mặc định của biến vẫn là mật khẩu nằm trong Git.",
              test: (src) => /Kho#2024/.test(src) ? "Mật khẩu database vẫn còn trong file, kiểm cả dòng chú thích" : /sk_live_/.test(src) ? "API key của SMS vẫn còn trong file" : /Password\s*=\s*[^;\s$]/i.test(src) ? "Vẫn còn một chuỗi kết nối có Password=…" : true,
            },
            {
              name: "api nhận đủ hai secret",
              why: "Mỗi service phải khai báo secret nào nó được đọc. Khai báo ở cấp ngoài cùng mà không gắn vào service thì container không thấy file nào.",
              test: (src) => {
                const list = yamlBlock(src, "services", "api", "secrets");
                if (list === null) return "Service api chưa có mục secrets";
                const missing = ["ConnectionStrings__Default", "Sms__ApiKey"].filter((k) => !list.includes(k));
                return missing.length ? `api chưa nhận ${missing.join(", ")}. Tên phải trùng tên khóa cấu hình` : true;
              },
            },
            {
              name: "Cấu hình không bí mật vẫn ở environment",
              why: "Giấu cả thứ không bí mật làm người vận hành khó đọc cấu hình mà không an toàn thêm.",
              test: (src) => {
                const env = yamlBlock(src, "services", "api", "environment") ?? "";
                if (!/ASPNETCORE_ENVIRONMENT/.test(env) || !/Shipping__BaseUrl/.test(env)) return "api phải giữ ASPNETCORE_ENVIRONMENT và Shipping__BaseUrl trong environment";
                return /ConnectionStrings__Default|Sms__ApiKey/.test(env) ? "environment của api vẫn còn khóa bí mật" : true;
              },
            },
            {
              name: "db đọc mật khẩu từ file",
              why: "Biến môi trường hiện ra trong docker inspect và lọt vào process con. Image postgres hỗ trợ hậu tố _FILE để đọc từ file.",
              test: (src) => {
                const env = yamlBlock(src, "services", "db", "environment") ?? "";
                const file = env.match(/POSTGRES_PASSWORD_FILE["']?\s*[:=]\s*["']?\/run\/secrets\/([\w.-]+)/);
                if (!file) return "db cần POSTGRES_PASSWORD_FILE trỏ tới /run/secrets/<tên secret>";
                if (/POSTGRES_PASSWORD["']?\s*[:=]/.test(env)) return "Bỏ POSTGRES_PASSWORD, image chỉ nhận một trong hai";
                return (yamlBlock(src, "services", "db", "secrets") ?? "").includes(file[1]) ? true : `db chưa khai báo secrets: ${file[1]}, nên file đó không tồn tại trong container`;
              },
            },
            {
              name: "Nguồn của secret nằm ngoài repo",
              why: "Đường dẫn kiểu ./secrets/db.txt nằm ngay trong thư mục repo, chỉ cần một lần git add . là lộ lại từ đầu.",
              test: (src) => {
                const top = yamlBlock(src, "secrets");
                if (top === null) return "Thiếu mục secrets ở cấp ngoài cùng";
                const used = new Set(["api", "db"].flatMap((s) => [...(yamlBlock(src, "services", s, "secrets") ?? "").matchAll(/[\w.-]*[A-Za-z][\w.-]*/g)].map((m) => m[0])).filter((x) => !["source", "target"].includes(x)));
                for (const name of used) {
                  const def = yamlBlock(src, "secrets", name);
                  if (def === null) return `Chưa khai báo nguồn cho secret ${name}`;
                  const file = def.match(/file["']?\s*:\s*["']?([^\s"',}]+)/)?.[1];
                  if (file && !/^(\/|~|\$\{?\w+)/.test(file)) return `${name} đang lấy từ ${file}, đường dẫn này nằm trong repo`;
                  if (!file && !/environment["']?\s*:\s*\S/.test(def)) return `${name} cần file: hoặc environment: để biết lấy giá trị ở đâu`;
                }
                return used.size ? true : "Chưa service nào dùng secret";
              },
            },
          ],
          solution: `services:
  api:
    image: registry.local/order-api:1.8.2
    environment:
      ASPNETCORE_ENVIRONMENT: Production
      Shipping__BaseUrl: https://ship.example.vn
    secrets:
      - ConnectionStrings__Default
      - Sms__ApiKey
    ports:
      - "8080:8080"
    depends_on:
      - db

  db:
    image: postgres:17
    environment:
      POSTGRES_USER: app
      POSTGRES_DB: orders
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    secrets:
      - db_password
    volumes:
      - db-data:/var/lib/postgresql/data

secrets:
  ConnectionStrings__Default:
    file: /etc/order-api/secrets/ConnectionStrings__Default
  Sms__ApiKey:
    file: /etc/order-api/secrets/Sms__ApiKey
  db_password:
    file: /etc/order-api/secrets/db_password

volumes:
  db-data:
`,
          hints: [
            "Có hai mục tên `secrets`: một mục trong từng service, nói service đó được đọc gì; một mục ngoài cùng, nói giá trị lấy từ đâu.",
            "Đặt tên secret của `api` trùng tên khóa cấu hình, ví dụ `Sms__ApiKey`, để `AddKeyPerFile` đọc ra `Sms:ApiKey`. Với `db`, đặt tên tùy ý rồi trỏ `POSTGRES_PASSWORD_FILE` tới `/run/secrets/<tên>`.",
          ],
          debrief: "Mật khẩu trong file này đã nằm trong Git nên sửa file xong vẫn phải rotate cả hai giá trị. Thêm một điều cần kiểm khi chạy thật: user chạy trong container phải có quyền đọc file secret, vì Compose gắn file với quyền có sẵn trên máy chủ.",
        },
      ],
      recall: [
        {
          q: "`appsettings.json` có `Sms:ApiKey = \"abc\"`. Server có biến môi trường `Sms__ApiKey=xyz`. `builder.Configuration[\"Sms:ApiKey\"]` trả về gì?",
          options: [
            { t: "`xyz`", ok: true, why: "Biến môi trường được nạp sau appsettings.json nên ghi đè. `__` trong tên biến tương ứng với `:`." },
            { t: "`abc`", why: "File được nạp trước, và nguồn nạp sau mới thắng." },
            { t: "null, vì tên hai khóa khác nhau", why: "Provider biến môi trường đổi `__` thành `:` nên hai tên là một." },
            { t: "Ném lỗi vì khóa bị khai báo hai lần", why: "Chồng cấu hình là cơ chế có chủ ý. Không có cảnh báo nào cả." },
          ],
        },
        {
          q: "Đồng nghiệp nói đã dùng User Secrets nên mật khẩu production được bảo vệ. Sai ở đâu?",
          options: [
            { t: "User Secrets chỉ được nạp ở Development và lưu dạng chữ thường không mã hóa", ok: true, why: "Nó chỉ giữ secret ngoài thư mục repo trên máy dev. Production cần nguồn khác như Key Vault." },
            { t: "User Secrets được commit cùng repo nên vẫn lộ", why: "File của nó nằm trong thư mục hồ sơ người dùng, ngoài repo. Đó chính là mục đích của nó." },
            { t: "User Secrets chỉ giữ được connection string, không giữ được API key", why: "Nó giữ được mọi khóa cấu hình, giống một file JSON." },
            { t: "Không sai, User Secrets mã hóa bằng khóa của tài khoản Windows", why: "Nó là file JSON đọc được bằng Notepad." },
          ],
        },
      ],
    },

    "j-overposting": {
      can: "Viết endpoint sửa dữ liệu mà client chỉ sửa được đúng những trường cho phép, trên đúng bản ghi của mình.",
      master: ["M1", "M5"],
      minutes: 45,
      sections: [
        {
          h: "Over-posting: client gửi gì cũng nhận",
          p: [
            "Model binding không biết trường nào được phép sửa. Tham số của action là `User` thì mọi property có trong JSON đều được gán, kể cả `Role` và `Credit`. Lỗi này có tên là **over-posting** hay mass assignment.",
            "Kẻ tấn công không cần biết trước tên trường. Response trả nguyên entity đã cho họ danh sách đầy đủ.",
          ],
        },
        {
          h: "Update() ghi đè cả dòng",
          p: [
            "`_db.Users.Update(input)` với một object tạo từ JSON khiến EF Core đánh dấu mọi property là đã sửa và sinh UPDATE cho mọi cột. Client không gửi `phone` thì `Phone` là null, và null được ghi xuống database. Đó là lý do người dùng đổi tên xong thì mất số điện thoại.",
            "Đọc bản ghi lên rồi gán từng trường thì EF Core so với giá trị cũ và chỉ UPDATE cột thật sự đổi.",
          ],
        },
        {
          h: "Danh sách cho phép, không phải danh sách cấm",
          p: [
            "Tạo một kiểu riêng cho request, chỉ có những trường được phép sửa. Thêm cột mới vào entity thì mặc định cột đó không sửa được từ ngoài.",
            "`[JsonIgnore]` trên `Role` là danh sách cấm. Người thêm cột `CreditLimit` sáu tháng sau phải nhớ gắn thêm một lần nữa, quên là thủng. Nó còn đặt trên entity nên ảnh hưởng mọi nơi khác cần đọc `Role` ra JSON, như trang quản trị.",
          ],
        },
        {
          h: "Đăng nhập rồi vẫn chưa đủ",
          p: [
            "Endpoint nhận `id` từ URL mà chỉ kiểm tra đã đăng nhập thì ai cũng đổi `id` để xem dữ liệu người khác. Lỗi này tên là IDOR, đứng đầu danh sách OWASP dưới nhóm Broken Access Control.",
            "Đặt điều kiện sở hữu ngay trong câu truy vấn. Không tìm thấy thì trả 404, giống hệt khi bản ghi không tồn tại. Trả 403 là xác nhận cho người lạ biết bản ghi số 42 có thật.",
          ],
          code: cs`var order = await db.Orders
    .FirstOrDefaultAsync(o => o.Id == id && o.CustomerId == user.UserId(), ct);
if (order is null) return Results.NotFound();`,
        },
      ],
      fix: {
        title: "Request riêng, response riêng, gán từng trường",
        code: cs`public record UpdateProfileRequest(string DisplayName, string? Phone);
public record ProfileResponse(int Id, string DisplayName, string? Phone);

[HttpPut("me")]
public async Task<IActionResult> UpdateMe(UpdateProfileRequest input, CancellationToken ct)
{
    var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == CurrentUserId, ct);
    if (user is null) return NotFound();

    user.DisplayName = input.DisplayName;
    user.Phone = input.Phone;
    await _db.SaveChangesAsync(ct);
    return Ok(new ProfileResponse(user.Id, user.DisplayName, user.Phone));
}`,
        why: [
          "PUT nghĩa là thay toàn bộ phần được phép sửa, nên client phải gửi đủ cả hai trường. Muốn “không gửi thì giữ nguyên” thì dùng PATCH và nói rõ trong tài liệu API.",
          "Id của người dùng lấy từ token, không bao giờ lấy từ body.",
        ],
      },
      mistakes: [
        { wrong: "Nhận entity rồi kiểm tra `if (input.Role != \"User\") return BadRequest()`.", right: "Vẫn là danh sách cấm. Cột nhạy cảm tiếp theo sẽ không có dòng if nào." },
        { wrong: "Kiểm quyền sở hữu ở GET nhưng quên ở PUT và DELETE.", right: "Viết một hàm truy vấn chung đã có điều kiện sở hữu, rồi dùng nó ở mọi endpoint. Test từng endpoint bằng tài khoản thứ hai." },
        { wrong: "Đổi id từ số tăng dần sang GUID để chống IDOR.", right: "GUID khó đoán nhưng vẫn lọt qua link chia sẻ, log và response khác. Vẫn phải kiểm quyền sở hữu." },
      ],
      followUp: "Tách hẳn thành endpoint riêng, ví dụ `PUT /api/admin/users/{id}/role`, có request riêng chỉ chứa `Role`, và gắn policy yêu cầu quyền quản trị. Trong handler kiểm thêm những luật mà role không diễn tả được: giá trị role có hợp lệ không, admin có được tự nâng quyền mình không, có đang gỡ admin cuối cùng không. Ghi lại ai đổi quyền của ai, lúc nào. Đừng dùng chung một endpoint rồi viết `if (User.IsInRole(\"Admin\"))` để mở thêm trường, vì mỗi lần sửa nhánh đó đều có thể mở nhầm cho người dùng thường.",
      practice: [
        {
          type: "csharp",
          requires: "ef",
          title: "Sổ địa chỉ bị sửa từ tài khoản khác",
          minutes: 25,
          brief: [
            "Pentester gửi báo cáo về API sổ địa chỉ giao hàng: xem và chiếm được địa chỉ của khách khác, tự đánh dấu đã xác minh, tự đặt mức giảm phí ship. Bộ phận chăm sóc khách hàng thì kêu: khách sửa tên người nhận xong là mất số điện thoại.",
            "Sửa `AddressApi`, giữ nguyên ba đường dẫn:",
            "- Chưa đăng nhập thì mọi endpoint trả 401.",
            "- `GET` và `PATCH /api/addresses/{id}`: chỉ chủ địa chỉ dùng được. Địa chỉ của người khác trả 404, giống như không tồn tại.",
            "- `PATCH` chỉ sửa được `receiver`, `phone`, `line`. Trường nào không gửi thì giữ nguyên.",
            "- Response của `GET` và `PATCH` chỉ có `id`, `receiver`, `phone`, `line`, `isVerified`.",
            "- `POST /api/admin/addresses/{id}/verify`: chỉ role `Admin`, người khác nhận 403.",
            "Bài chấm đã cấu hình sẵn authentication. Trong handler, thêm tham số `ClaimsPrincipal user` và gọi `user.UserId()`.",
          ],
          given: cs`using System.Security.Claims;

public class Address
{
    public int Id { get; set; }
    public int OwnerId { get; set; }
    public string Receiver { get; set; } = "";
    public string? Phone { get; set; }
    public string Line { get; set; } = "";
    public bool IsVerified { get; set; }
    public decimal ShippingDiscount { get; set; }
    public string? InternalNote { get; set; }      // ghi chú của nhân viên, khách không được thấy
}

public class ShopDb(DbContextOptions<ShopDb> options) : DbContext(options)
{
    public DbSet<Address> Addresses => Set<Address>();
}

public static class CurrentUser
{
    // Id lấy từ token đã được middleware kiểm tra
    public static int UserId(this ClaimsPrincipal user) => int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
`,
          starter: cs`using System.Security.Claims;

public static class AddressApi
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/api/addresses/{id:int}", async (int id, ShopDb db) =>
            await db.Addresses.FindAsync(id) is { } address ? Results.Ok(address) : Results.NotFound());

        app.MapPatch("/api/addresses/{id:int}", async (int id, Address input, ClaimsPrincipal user, ShopDb db) =>
        {
            input.Id = id;
            input.OwnerId = user.UserId();
            db.Addresses.Update(input);
            await db.SaveChangesAsync();
            return Results.Ok(input);
        });

        app.MapPost("/api/admin/addresses/{id:int}/verify", async (int id, ShopDb db) =>
        {
            var address = await db.Addresses.FindAsync(id);
            if (address is null) return Results.NotFound();
            address.IsVerified = true;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }
}
`,
          tests: cs`using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

const string An = "X-User: 7";
const string Binh = "X-User: 8";
const string Admin = "X-User: 1:Admin";

// Địa chỉ 1 là của An (7), địa chỉ 2 là của Bình (8)
static LabDb<ShopDb> NewDb() => LabDb<ShopDb>.Memory(o => new ShopDb(o)).Seed(d => d.AddRange(
    new Address { Id = 1, OwnerId = 7, Receiver = "An", Phone = "0901", Line = "1 Lê Lợi", ShippingDiscount = 5, InternalNote = "khách khó tính" },
    new Address { Id = 2, OwnerId = 8, Receiver = "Bình", Phone = "0902", Line = "2 Lê Lai" }));

static Task<LabWeb> Start(LabDb<ShopDb> lab) => LabWeb.StartAsync(
    b =>
    {
        b.Services.AddScoped(_ => lab.New());
        b.Services.AddAuthentication("Test").AddScheme<AuthenticationSchemeOptions, HeaderAuth>("Test", null);
        b.Services.AddAuthorization();
    },
    AddressApi.Map);

static Address Row(LabDb<ShopDb> lab, int id) => lab.Read(d => d.Addresses.AsNoTracking().Single(a => a.Id == id));

Lab.Check("Chủ địa chỉ xem và sửa được",
    "Luồng bình thường phải còn chạy sau khi siết quyền.",
    async () =>
    {
        using var lab = NewDb(); await using var web = await Start(lab);
        Expect.Equal(200, (await web.GetAsync("/api/addresses/1", An)).Status, "GET địa chỉ của mình");
        var r = await web.SendAsync("PATCH", "/api/addresses/1", """{"receiver":"An Nguyễn","phone":"0999","line":"9 Lê Lợi"}""", An);
        Expect.Equal(200, r.Status, "PATCH địa chỉ của mình");
        var row = Row(lab, 1);
        Expect.Equal(("An Nguyễn", "0999", "9 Lê Lợi"), (row.Receiver, row.Phone, row.Line), "dữ liệu sau khi sửa");
    });

Lab.Check("Sửa tên người nhận không làm mất số điện thoại",
    "Update() với object tạo từ JSON ghi đè mọi cột, trường không gửi thành null. Đọc bản ghi lên, chỉ gán trường nào có giá trị.",
    async () =>
    {
        using var lab = NewDb(); await using var web = await Start(lab);
        var r = await web.SendAsync("PATCH", "/api/addresses/1", """{"receiver":"An Nguyễn"}""", An);
        Expect.Equal(200, r.Status, "PATCH chỉ có receiver");
        var row = Row(lab, 1);
        Expect.Equal("An Nguyễn", row.Receiver, "người nhận");
        Expect.Equal("0901", row.Phone, "số điện thoại");
        Expect.Equal("1 Lê Lợi", row.Line, "địa chỉ");
        Expect.Equal(5m, row.ShippingDiscount, "mức giảm phí ship");
    });

Lab.Check("Tấn công: gửi thêm trường nhạy cảm",
    "Tham số là entity thì mọi property đều sửa được từ ngoài. Dùng một record riêng chỉ có ba trường được phép.",
    async () =>
    {
        using var lab = NewDb(); await using var web = await Start(lab);
        await web.SendAsync("PATCH", "/api/addresses/1", """{"id":2,"receiver":"An","isVerified":true,"shippingDiscount":100,"ownerId":8,"internalNote":"VIP"}""", An);
        var row = Row(lab, 1);
        Expect.False(row.IsVerified, "Khách tự đánh dấu được là đã xác minh");
        Expect.Equal(5m, row.ShippingDiscount, "mức giảm phí ship");
        Expect.Equal(7, row.OwnerId, "chủ địa chỉ");
        Expect.Equal("khách khó tính", row.InternalNote, "ghi chú nội bộ");
        Expect.Equal("Bình", Row(lab, 2).Receiver, "người nhận của địa chỉ số 2");
    });

Lab.Check("Tấn công: xem địa chỉ của người khác",
    "Đã đăng nhập không có nghĩa là được xem mọi bản ghi. Đặt điều kiện OwnerId vào chính câu truy vấn.",
    async () =>
    {
        using var lab = NewDb(); await using var web = await Start(lab);
        var other = await web.GetAsync("/api/addresses/2", An);
        var missing = await web.GetAsync("/api/addresses/999", An);
        Expect.Equal(404, other.Status, "GET địa chỉ của người khác");
        Expect.Equal(missing.Body, other.Body, "phần thân khi xem địa chỉ của người khác, so với địa chỉ không tồn tại");
    });

Lab.Check("Tấn công: sửa và chiếm địa chỉ của người khác",
    "Gán OwnerId bằng người đang đăng nhập không phải là kiểm quyền. Nó chuyển địa chỉ của nạn nhân sang tên kẻ tấn công.",
    async () =>
    {
        using var lab = NewDb(); await using var web = await Start(lab);
        var r = await web.SendAsync("PATCH", "/api/addresses/2", """{"receiver":"An","line":"nhà An"}""", An);
        Expect.Equal(404, r.Status, "PATCH địa chỉ của người khác");
        var row = Row(lab, 2);
        Expect.Equal((8, "Bình", "2 Lê Lai"), (row.OwnerId, row.Receiver, row.Line), "địa chỉ của Bình");
        Expect.Equal(200, (await web.GetAsync("/api/addresses/2", Binh)).Status, "Bình xem địa chỉ của mình");
    });

Lab.Check("Response không lộ trường nội bộ",
    "Trả nguyên entity là trả cả cột mà người khác thêm vào sau này. Dùng một record riêng cho response.",
    async () =>
    {
        using var lab = NewDb(); await using var web = await Start(lab);
        foreach (var r in new[] { await web.GetAsync("/api/addresses/1", An), await web.SendAsync("PATCH", "/api/addresses/1", """{"receiver":"An"}""", An) })
            Expect.Sequence(["id", "isVerified", "line", "phone", "receiver"], r.Json().EnumerateObject().Select(p => p.Name).Order(StringComparer.Ordinal), "các trường trong response");
    });

Lab.Check("Chưa đăng nhập thì 401 ở mọi endpoint",
    "Quên RequireAuthorization ở một endpoint là đủ. Có thể gom ba đường dẫn vào MapGroup rồi yêu cầu đăng nhập cho cả nhóm.",
    async () =>
    {
        using var lab = NewDb(); await using var web = await Start(lab);
        Expect.Equal(401, (await web.GetAsync("/api/addresses/1")).Status, "GET");
        Expect.Equal(401, (await web.SendAsync("PATCH", "/api/addresses/1", """{"receiver":"x"}""")).Status, "PATCH");
        Expect.Equal(401, (await web.PostAsync("/api/admin/addresses/1/verify", "{}")).Status, "POST verify");
    });

Lab.Check("Chỉ Admin xác minh được",
    "Endpoint quản trị cần kiểm role, không chỉ kiểm đã đăng nhập: RequireAuthorization(p => p.RequireRole(\"Admin\")).",
    async () =>
    {
        using var lab = NewDb(); await using var web = await Start(lab);
        Expect.Equal(403, (await web.PostAsync("/api/admin/addresses/1/verify", "{}", An)).Status, "khách tự xác minh địa chỉ của mình");
        Expect.False(Row(lab, 1).IsVerified, "Địa chỉ đã bị đánh dấu xác minh");
        Expect.Equal(204, (await web.PostAsync("/api/admin/addresses/1/verify", "{}", Admin)).Status, "admin xác minh");
        Expect.True(Row(lab, 1).IsVerified, "Admin xác minh rồi mà dữ liệu không đổi");
    });

Lab.Done();

// Đăng nhập giả lập cho bài chấm: header "X-User: <id>" hoặc "X-User: <id>:<role>"
sealed class HeaderAuth(IOptionsMonitor<AuthenticationSchemeOptions> o, ILoggerFactory l, UrlEncoder e) : AuthenticationHandler<AuthenticationSchemeOptions>(o, l, e)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue("X-User", out var value)) return Task.FromResult(AuthenticateResult.NoResult());
        var parts = value.ToString().Split(':');
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, parts[0]) };
        if (parts.Length > 1) claims.Add(new(ClaimTypes.Role, parts[1]));
        return Task.FromResult(AuthenticateResult.Success(new(new ClaimsPrincipal(new ClaimsIdentity(claims, "Test")), "Test")));
    }
}
`,
          solution: cs`using System.Security.Claims;

public record UpdateAddressRequest(string? Receiver, string? Phone, string? Line);

public record AddressResponse(int Id, string Receiver, string? Phone, string Line, bool IsVerified)
{
    public static AddressResponse From(Address a) => new(a.Id, a.Receiver, a.Phone, a.Line, a.IsVerified);
}

public static class AddressApi
{
    public static void Map(WebApplication app)
    {
        var mine = app.MapGroup("/api/addresses").RequireAuthorization();

        mine.MapGet("/{id:int}", async (int id, ClaimsPrincipal user, ShopDb db, CancellationToken ct) =>
            await FindMine(db, id, user, ct) is { } address ? Results.Ok(AddressResponse.From(address)) : Results.NotFound());

        mine.MapPatch("/{id:int}", async (int id, UpdateAddressRequest input, ClaimsPrincipal user, ShopDb db, CancellationToken ct) =>
        {
            var address = await FindMine(db, id, user, ct);
            if (address is null) return Results.NotFound();

            address.Receiver = input.Receiver ?? address.Receiver;
            address.Phone = input.Phone ?? address.Phone;
            address.Line = input.Line ?? address.Line;
            await db.SaveChangesAsync(ct);
            return Results.Ok(AddressResponse.From(address));
        });

        app.MapPost("/api/admin/addresses/{id:int}/verify", async (int id, ShopDb db, CancellationToken ct) =>
        {
            var address = await db.Addresses.FirstOrDefaultAsync(a => a.Id == id, ct);
            if (address is null) return Results.NotFound();
            address.IsVerified = true;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization(policy => policy.RequireRole("Admin"));
    }

    // Mọi endpoint của khách đều đi qua đây, nên không chỗ nào quên điều kiện sở hữu
    private static Task<Address?> FindMine(ShopDb db, int id, ClaimsPrincipal user, CancellationToken ct)
    {
        var owner = user.UserId();
        return db.Addresses.FirstOrDefaultAsync(a => a.Id == id && a.OwnerId == owner, ct);
    }
}
`,
          hints: [
            "Bắt đầu từ `PATCH`: tạo một record chỉ có `Receiver`, `Phone`, `Line` (đều cho phép null), đọc địa chỉ từ database bằng cả `Id` lẫn `OwnerId`, rồi gán từng trường.",
            "`RequireAuthorization()` cho hai endpoint của khách, `RequireAuthorization(p => p.RequireRole(\"Admin\"))` cho endpoint quản trị. Response tạo từ một record riêng, không trả `Address`.",
          ],
          debrief: "Cách `?? address.Phone` có một giới hạn: khách không xóa được số điện thoại, vì gửi null và không gửi trông như nhau. Cần xóa được thì quy ước chuỗi rỗng nghĩa là xóa, hoặc dùng JSON Patch. Bài học giữ lại lâu dài là cách test: với mỗi endpoint nhận `id`, viết một test gọi bằng tài khoản thứ hai.",
        },
      ],
      recall: [
        {
          q: "Endpoint nhận `record UpdateOrderRequest(string Note)`, rồi chạy `db.Orders.FindAsync(id)` và gán `order.Note`. Có `[Authorize]`. Còn lỗ hổng nào?",
          options: [
            { t: "Người đăng nhập nào cũng sửa được ghi chú của đơn người khác", ok: true, why: "Không có điều kiện sở hữu. DTO chỉ giới hạn trường được sửa, không giới hạn bản ghi được sửa." },
            { t: "Client vẫn sửa được `Total` bằng cách thêm vào JSON", why: "Request chỉ có `Note`. Trường thừa trong JSON bị bỏ qua." },
            { t: "Các cột khác của đơn hàng bị ghi đè thành null", why: "Đơn được đọc lên rồi mới gán, nên EF Core chỉ UPDATE cột `Note`." },
            { t: "Không còn, vì đã có DTO và `[Authorize]`", why: "`[Authorize]` chỉ biết người gọi đã đăng nhập, không biết đơn hàng của ai." },
          ],
        },
        {
          q: "Vì sao trả 404 thay vì 403 khi người dùng mở đơn hàng của người khác?",
          options: [
            { t: "Để người lạ không dò được id nào có thật", ok: true, why: "403 ở id 42 và 404 ở id 43 cho biết đơn 42 tồn tại. Trả 404 cho cả hai thì không lộ gì." },
            { t: "Vì 403 chỉ dùng khi người dùng chưa đăng nhập", why: "Chưa đăng nhập là 401. 403 là đã biết bạn là ai nhưng không cho phép." },
            { t: "Vì trình duyệt tự chuyển hướng khi nhận 403", why: "Trình duyệt không làm gì đặc biệt với 403." },
            { t: "Vì trả 404 thì không cần kiểm quyền sở hữu nữa", why: "Phải kiểm quyền thì mới biết lúc nào trả 404." },
          ],
        },
      ],
    },

    "j-password-hash": {
      can: "Băm mật khẩu đúng cách, và chuyển toàn bộ hash cũ sang định dạng mới mà không bắt người dùng làm gì.",
      master: ["M1", "M4"],
      minutes: 45,
      sections: [
        {
          h: "SHA-256 quá nhanh",
          p: [
            "SHA-256 được thiết kế để băm file lớn thật nhanh. Với mật khẩu, nhanh là điểm yếu: có file backup trong tay, kẻ tấn công thử hàng tỷ mật khẩu mỗi giây bằng GPU, bắt đầu từ danh sách mật khẩu phổ biến.",
            "Bản cũ còn thiếu **salt**. Cùng mật khẩu ra cùng hash, nên 12.000 người dùng `123456` có hash giống nhau. Bẻ một lần là lộ cả nhóm, và chỉ cần tra bảng tính sẵn.",
          ],
        },
        {
          h: "Hàm băm mật khẩu cần gì",
          list: [
            "**Salt** ngẫu nhiên riêng cho từng người, lưu cạnh hash. Salt không phải bí mật; nó bắt kẻ tấn công làm lại từ đầu với từng tài khoản.",
            "**Work factor** điều chỉnh được: số vòng lặp, hoặc lượng bộ nhớ. Mỗi lần thử phải đủ đắt.",
            "**So sánh thời gian cố định** bằng `CryptographicOperations.FixedTimeEquals`. Phép `==` dừng ở ký tự khác đầu tiên, nên thời gian trả lời tiết lộ đã đúng tới đâu.",
          ],
          after: ["OWASP ưu tiên Argon2id. Với PBKDF2-HMAC-SHA512, mức khuyến nghị hiện tại là 220.000 vòng. `PasswordHasher<TUser>` của ASP.NET Core Identity mặc định 100.000 vòng, tăng được bằng `PasswordHasherOptions.IterationCount`."],
        },
        {
          h: "Ghi tham số vào chính chuỗi hash",
          p: [
            "Vài năm nữa bạn sẽ tăng số vòng. Lúc đó database có cả hash cũ lẫn hash mới, và hàm kiểm tra phải biết từng dòng dùng tham số nào. Vì vậy chuỗi lưu gồm phiên bản, số vòng, salt và hash.",
            "Khi người dùng đăng nhập đúng, bạn đang có mật khẩu gốc trong tay. Đó là lúc duy nhất tính lại được hash mới. Kiểm tra xong, thấy hash thuộc định dạng cũ thì băm lại và lưu.",
          ],
        },
        {
          h: "Chuyển triệu tài khoản cũ mà không chờ họ đăng nhập",
          p: [
            "Chỉ nâng cấp lúc đăng nhập thì tài khoản bỏ hoang mãi mãi nằm ở SHA-256. Hãy bọc ngay hash cũ: `PBKDF2(sha256Cũ, salt mới)`. Không cần mật khẩu gốc, chạy một lần cho cả bảng, và từ hôm đó không dòng nào bẻ nhanh được nữa.",
            "Khi kiểm tra dòng đã bọc: tính SHA-256 của mật khẩu người dùng nhập, rồi đưa kết quả qua PBKDF2. Nếu backup đã lộ, các mật khẩu cũ coi như đã mất: vẫn phải buộc người dùng đổi.",
          ],
        },
      ],
      fix: {
        title: "Dùng Identity nếu được, tự viết thì viết đủ",
        code: cs`// Cách nên dùng: PasswordHasher lo salt, phiên bản và so sánh
var hasher = new PasswordHasher<User>(Options.Create(new PasswordHasherOptions { IterationCount = 220_000 }));
user.PasswordHash = hasher.HashPassword(user, password);

var result = hasher.VerifyHashedPassword(user, user.PasswordHash, password);
if (result == PasswordVerificationResult.SuccessRehashNeeded)
    user.PasswordHash = hasher.HashPassword(user, password);   // rồi lưu lại

// Bên dưới nó là thế này
var salt = RandomNumberGenerator.GetBytes(16);
var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, 220_000, HashAlgorithmName.SHA512, 32);
var same = CryptographicOperations.FixedTimeEquals(hash, expected);`,
        why: ["Constructor của `Rfc2898DeriveBytes` đã obsolete (SYSLIB0060). Dùng method tĩnh `Pbkdf2`."],
      },
      mistakes: [
        { wrong: "Dùng email hoặc id làm salt.", right: "Salt phải ngẫu nhiên. Email giống nhau ở nhiều website nên bảng tính sẵn vẫn dùng được, và người dùng đổi email là hỏng hash." },
        { wrong: "Băm SHA-256 lặp 1.000 lần rồi coi là đủ chậm.", right: "GPU vẫn thử được hàng triệu lần mỗi giây. Dùng hàm được thiết kế cho mật khẩu với tham số theo khuyến nghị hiện tại." },
        { wrong: "Nâng cấp hash trước khi kiểm tra xong mật khẩu.", right: "Gõ sai mà cũng ghi đè thì ai cũng đổi được mật khẩu của người khác. Chỉ băm lại khi kiểm tra đã thành công." },
      ],
      followUp: "Mã hóa là hai chiều: ai lấy được khóa thì đọc lại được toàn bộ mật khẩu trong một lượt. Khóa nằm trong Key Vault nhưng ứng dụng phải gọi được nó, nên kẻ chiếm được ứng dụng cũng gọi được. Trong khi đó bạn không bao giờ cần đọc lại mật khẩu, chỉ cần kiểm tra nó đúng hay sai, và băm làm được việc đó mà không có gì để giải ngược. Chỉ mã hóa những bí mật thật sự phải đọc lại, ví dụ token để gọi hệ thống khác. Khóa trong Key Vault dùng làm lớp bổ sung thì được, gọi là pepper: băm mật khẩu như thường rồi HMAC kết quả bằng khóa đó.",
      sources: [{ t: "OWASP Password Storage Cheat Sheet", u: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html" }],
      practice: [
        {
          type: "csharp",
          title: "Cứu bảng tài khoản đang lưu SHA-256",
          minutes: 30,
          brief: [
            "Diễn đàn nội bộ có 40.000 tài khoản lưu SHA-256 dạng hex. Bạn viết lại phần mật khẩu để đêm nay chuyển hết, sáng mai mọi người vẫn đăng nhập như thường.",
            "Chuỗi lưu có bốn phần, cách nhau bằng `$`: `phiên bản$số vòng$salt base64$hash base64`. Thuật toán là PBKDF2-HMAC-SHA512, salt 16 byte, hash 32 byte.",
            "- `Hash(password)`: trả chuỗi phiên bản `v2`, dùng `Iterations` vòng.",
            "- `WrapLegacy(sha256Hex)`: trả chuỗi phiên bản `v1`, đầu vào của PBKDF2 là chính chuỗi hex cũ. Script chạy đêm nay gọi nó cho cả bảng, nên `Verify` không cần nhận SHA-256 trần nữa.",
            "- `Verify(password, stored)`: `Success` nếu đúng và là `v2` đủ số vòng; `SuccessNeedsRehash` nếu đúng nhưng là `v1` hoặc `v2` ít vòng hơn; còn lại `Failed`. Chuỗi hỏng thì `Failed`, không văng exception.",
            "- `LoginService.Login`: đăng nhập đúng mà hash đã cũ thì băm lại và lưu.",
            "So sánh hash bằng `CryptographicOperations.FixedTimeEquals`.",
          ],
          given: cs`using System.Security.Cryptography;
using System.Text;

public enum VerifyResult { Failed, Success, SuccessNeedsRehash }

public class Account
{
    public string Email { get; init; } = "";
    public string PasswordHash { get; set; } = "";
}

public interface IAccountStore
{
    Account? Find(string email);
    void Save(Account account);
}

// Cách băm của hệ thống cũ
public static class LegacyHash
{
    public static string Compute(string password) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(password)));
}
`,
          starter: cs`using System.Security.Cryptography;

public static class Passwords
{
    public const int Iterations = 220_000;   // mức OWASP khuyến nghị cho PBKDF2-HMAC-SHA512

    public static string Hash(string password) => LegacyHash.Compute(password);

    public static string WrapLegacy(string sha256Hex) => sha256Hex;

    public static VerifyResult Verify(string password, string stored) =>
        Hash(password) == stored ? VerifyResult.Success : VerifyResult.Failed;
}

public class LoginService(IAccountStore store)
{
    public bool Login(string email, string password)
    {
        var account = store.Find(email);
        return account is not null && Passwords.Verify(password, account.PasswordHash) != VerifyResult.Failed;
    }
}
`,
          tests: cs`using System.Reflection;
using System.Security.Cryptography;

const string Pw = "Mèo-lười-2026";

// Tự tính lại để chắc chuỗi lưu đúng thuật toán và đúng tham số
static void ExpectReal(string stored, string version, string input)
{
    var p = stored.Split('$');
    Expect.Equal(4, p.Length, "số phần trong chuỗi lưu (cách nhau bằng $)");
    Expect.Equal(version, p[0], "phiên bản");
    Expect.Equal(Passwords.Iterations, int.Parse(p[1]), "số vòng");
    var salt = Convert.FromBase64String(p[2]);
    Expect.Equal(16, salt.Length, "số byte của salt");
    Expect.Equal(Convert.ToBase64String(Rfc2898DeriveBytes.Pbkdf2(input, salt, int.Parse(p[1]), HashAlgorithmName.SHA512, 32)), p[3], "hash tính lại bằng PBKDF2-HMAC-SHA512");
}

static string Make(string version, string input, int iterations)
{
    var salt = RandomNumberGenerator.GetBytes(16);
    return string.Join('$', version, iterations, Convert.ToBase64String(salt), Convert.ToBase64String(Rfc2898DeriveBytes.Pbkdf2(input, salt, iterations, HashAlgorithmName.SHA512, 32)));
}

Lab.Check("Hash đúng định dạng và đúng thuật toán",
    "Bài chấm đọc salt và số vòng từ chuỗi bạn trả về rồi tính lại. Rfc2898DeriveBytes.Pbkdf2 nhận mật khẩu dạng string, salt, số vòng, HashAlgorithmName.SHA512 và số byte.",
    () => { Expect.True(Passwords.Iterations >= 220_000, "Đừng giảm Iterations để chạy nhanh hơn"); ExpectReal(Passwords.Hash(Pw), "v2", Pw); });

Lab.Check("Hai người cùng mật khẩu có hash khác nhau",
    "Salt phải được tạo ngẫu nhiên cho mỗi lần băm, bằng RandomNumberGenerator.GetBytes. Dùng chung một salt thì lộ ngay ai trùng mật khẩu.",
    () =>
    {
        string a = Passwords.Hash("123456"), b = Passwords.Hash("123456");
        Expect.True(a != b, "Hai lần băm cùng mật khẩu ra cùng một chuỗi");
        Expect.True(a.Split('$').ElementAtOrDefault(2) != b.Split('$').ElementAtOrDefault(2), "Hai chuỗi dùng chung một salt");
    });

Lab.Check("Verify phân biệt đúng và sai",
    "Lấy salt và số vòng từ chuỗi đã lưu, băm mật khẩu người dùng nhập rồi so sánh.",
    () =>
    {
        var stored = Passwords.Hash(Pw);
        Expect.Equal(VerifyResult.Success, Passwords.Verify(Pw, stored), "mật khẩu đúng");
        Expect.Equal(VerifyResult.Failed, Passwords.Verify(Pw + "x", stored), "mật khẩu sai");
    });

Lab.Check("Bọc hash cũ mà không cần mật khẩu gốc",
    "Đầu vào của PBKDF2 là chuỗi hex cũ. Khi kiểm tra dòng v1, hãy tính LegacyHash.Compute(password) trước rồi mới đưa qua PBKDF2.",
    () =>
    {
        var old = LegacyHash.Compute(Pw);
        var stored = Passwords.WrapLegacy(old);
        ExpectReal(stored, "v1", old);
        Expect.Equal(VerifyResult.SuccessNeedsRehash, Passwords.Verify(Pw, stored), "mật khẩu đúng với dòng đã bọc");
        Expect.Equal(VerifyResult.Failed, Passwords.Verify("sai", stored), "mật khẩu sai với dòng đã bọc");
    });

Lab.Check("Tấn công: dùng hash bị lộ làm mật khẩu",
    "Backup cũ đã lộ nên kẻ tấn công có sẵn chuỗi SHA-256. Nếu Verify thử cả hai cách băm cho mọi dòng, họ nhập thẳng chuỗi đó là vào được. Cách băm phải chọn theo phiên bản ghi trong chuỗi lưu.",
    () =>
    {
        var leaked = LegacyHash.Compute(Pw);
        Expect.Equal(VerifyResult.Failed, Passwords.Verify(leaked, Passwords.WrapLegacy(leaked)), "nhập chuỗi SHA-256 bị lộ vào ô mật khẩu");
    });

Lab.Check("Hash ít vòng hơn vẫn dùng được và được nhắc nâng cấp",
    "Đọc số vòng từ chuỗi lưu, đừng dùng hằng số Iterations để kiểm tra. Nhờ vậy sau này tăng số vòng không làm ai mất tài khoản.",
    () =>
    {
        var weak = Make("v2", Pw, 10_000);
        Expect.Equal(VerifyResult.SuccessNeedsRehash, Passwords.Verify(Pw, weak), "mật khẩu đúng, hash 10.000 vòng");
        Expect.Equal(VerifyResult.Failed, Passwords.Verify("sai", weak), "mật khẩu sai, hash 10.000 vòng");
    });

Lab.Check("Chuỗi hỏng thì từ chối, không văng lỗi",
    "Coi chừng trường hợp phần hash rỗng: băm ra 0 byte rồi so với 0 byte thì bằng nhau, và mật khẩu nào cũng đúng. Kiểm tra độ dài trước khi so.",
    () =>
    {
        var salt = Convert.ToBase64String(new byte[16]);
        foreach (var bad in new[] { "", "v2", "v2$abc$def$ghi", "v2$220000$" + salt + "$", "v2$220000$" + salt + "$###", "v2$0$" + salt + "$" + salt, "v2$-5$" + salt + "$" + salt, "v9$1000$" + salt + "$" + salt, LegacyHash.Compute("khac") })
            Expect.Equal(VerifyResult.Failed, Passwords.Verify(Pw, bad), $"chuỗi lưu \"{bad}\"");
    });

Lab.Check("Đăng nhập đúng thì hash cũ được nâng cấp một lần",
    "Lúc đăng nhập thành công là lúc duy nhất có mật khẩu gốc. Băm lại bằng Hash, gán vào tài khoản rồi gọi Save. Lần đăng nhập sau không ghi database nữa.",
    () =>
    {
        var store = new Store(new Account { Email = "an@x.vn", PasswordHash = Make("v1", LegacyHash.Compute(Pw), 10_000) });
        var login = new LoginService(store);
        Expect.True(login.Login("an@x.vn", Pw), "Đăng nhập đúng mà bị từ chối");
        Expect.Equal(1, store.Saves, "số lần lưu sau lần đăng nhập đầu");
        ExpectReal(store.Account.PasswordHash, "v2", Pw);
        Expect.True(login.Login("an@x.vn", Pw), "Đăng nhập lần hai bị từ chối");
        Expect.Equal(1, store.Saves, "số lần lưu sau lần đăng nhập thứ hai");
    });

Lab.Check("Đăng nhập sai không đụng tới dữ liệu",
    "Băm lại khi chưa kiểm tra xong nghĩa là ai gõ gì cũng đổi được mật khẩu của người khác.",
    () =>
    {
        var before = Make("v1", LegacyHash.Compute(Pw), 10_000);
        var store = new Store(new Account { Email = "an@x.vn", PasswordHash = before });
        Expect.False(new LoginService(store).Login("an@x.vn", "sai"), "Mật khẩu sai mà vào được");
        Expect.False(new LoginService(store).Login("khong-co@x.vn", Pw), "Email không tồn tại mà vào được");
        Expect.Equal(0, store.Saves, "số lần lưu");
        Expect.Equal(before, store.Account.PasswordHash, "hash trong database");
    });

Lab.Check("So sánh bằng FixedTimeEquals",
    "Phép == và SequenceEqual dừng ở chỗ khác đầu tiên, nên thời gian trả lời để lộ thông tin. CryptographicOperations.FixedTimeEquals luôn đi hết.",
    () => Expect.True(CallsFixedTimeEquals(), "Chưa thấy chỗ nào gọi CryptographicOperations.FixedTimeEquals"));

Lab.Done();

// Đọc mã đã biên dịch để tìm lời gọi tới FixedTimeEquals
static bool CallsFixedTimeEquals()
{
    const BindingFlags all = BindingFlags.Static | BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
    var module = typeof(Passwords).Module;
    foreach (var method in module.GetTypes().SelectMany(t => t.GetMethods(all)))
    {
        var il = method.GetMethodBody()?.GetILAsByteArray() ?? [];
        for (var i = 0; i + 4 < il.Length; i++)
        {
            if (il[i] != 0x28) continue;   // lệnh call
            try { if (module.ResolveMethod(BitConverter.ToInt32(il, i + 1)) is { Name: "FixedTimeEquals" } m && m.DeclaringType == typeof(CryptographicOperations)) return true; }
            catch (Exception ex) when (ex is ArgumentException or BadImageFormatException) { }
        }
    }
    return false;
}

sealed class Store(Account account) : IAccountStore
{
    public Account Account => account;
    public int Saves;
    public Account? Find(string email) => email == account.Email ? account : null;
    public void Save(Account a) => Saves++;
}
`,
          solution: cs`using System.Security.Cryptography;

public static class Passwords
{
    public const int Iterations = 220_000;   // mức OWASP khuyến nghị cho PBKDF2-HMAC-SHA512
    private const int SaltSize = 16, HashSize = 32;

    public static string Hash(string password) => Create("v2", password);

    public static string WrapLegacy(string sha256Hex) => Create("v1", sha256Hex);

    public static VerifyResult Verify(string password, string stored)
    {
        if (!TryParse(stored, out var version, out var iterations, out var salt, out var expected)) return VerifyResult.Failed;

        // Phiên bản nằm trong dữ liệu quyết định cách băm, không thử lần lượt
        var input = version == "v1" ? LegacyHash.Compute(password) : password;
        if (!CryptographicOperations.FixedTimeEquals(Derive(input, salt, iterations), expected)) return VerifyResult.Failed;

        return version == "v2" && iterations >= Iterations ? VerifyResult.Success : VerifyResult.SuccessNeedsRehash;
    }

    private static string Create(string version, string input)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        return string.Join('$', version, Iterations, Convert.ToBase64String(salt), Convert.ToBase64String(Derive(input, salt, Iterations)));
    }

    private static byte[] Derive(string input, byte[] salt, int iterations) =>
        Rfc2898DeriveBytes.Pbkdf2(input, salt, iterations, HashAlgorithmName.SHA512, HashSize);

    private static bool TryParse(string stored, out string version, out int iterations, out byte[] salt, out byte[] hash)
    {
        (version, iterations, salt, hash) = ("", 0, [], []);
        var parts = stored.Split('$');
        if (parts.Length != 4 || parts[0] is not ("v1" or "v2")) return false;
        if (!int.TryParse(parts[1], out iterations) || iterations <= 0) return false;

        version = parts[0];
        salt = new byte[SaltSize];
        hash = new byte[HashSize];
        return Convert.TryFromBase64String(parts[2], salt, out var saltLength) && saltLength == SaltSize
            && Convert.TryFromBase64String(parts[3], hash, out var hashLength) && hashLength == HashSize;
    }
}

public class LoginService(IAccountStore store)
{
    public bool Login(string email, string password)
    {
        var account = store.Find(email);
        if (account is null) return false;

        var result = Passwords.Verify(password, account.PasswordHash);
        if (result == VerifyResult.Failed) return false;

        if (result == VerifyResult.SuccessNeedsRehash)
        {
            account.PasswordHash = Passwords.Hash(password);
            store.Save(account);
        }
        return true;
    }
}
`,
          hints: [
            "Viết một hàm chung `Create(version, input)` cho cả `Hash` lẫn `WrapLegacy`: hai hàm chỉ khác phiên bản và đầu vào. `Verify` tách chuỗi theo `$`, rồi dựa vào phiên bản để biết cần băm `password` hay `LegacyHash.Compute(password)`.",
            "Kiểm chuỗi hỏng bằng `int.TryParse` và `Convert.TryFromBase64String`, rồi bắt buộc hash đủ 32 byte. Cho phép độ dài bất kỳ thì hash rỗng khớp với mọi mật khẩu.",
          ],
          debrief: "`LoginService` còn một lỗ nhỏ: email không tồn tại thì trả lời gần như tức thì, còn email có thật mất khoảng một phần mười giây để băm. Đo thời gian là biết email nào có tài khoản. Bạn sẽ chặn chuyện này ở project cuối module. Trong dự án thật, dùng `PasswordHasher<TUser>` cho hash mới và chỉ tự viết phần đọc hash cũ.",
        },
      ],
      recall: [
        {
          q: "Salt được lưu dạng chữ thường ngay cạnh hash trong database. Database lộ thì salt còn tác dụng gì?",
          options: [
            { t: "Buộc kẻ tấn công thử lại từ đầu cho từng tài khoản", ok: true, why: "Mỗi người một salt nên không dùng được bảng tính sẵn, và bẻ được một người không giúp gì cho người khác." },
            { t: "Không còn tác dụng, phải mã hóa salt thì mới an toàn", why: "Salt không cần bí mật. Nó chống việc làm một lần dùng cho tất cả." },
            { t: "Làm mỗi lần thử chậm hơn nên bẻ lâu hơn", why: "Độ chậm đến từ số vòng lặp hoặc bộ nhớ. Thêm salt gần như không tốn thêm thời gian." },
            { t: "Ngăn kẻ tấn công biết thuật toán đang dùng", why: "Thuật toán thường ghi ngay trong chuỗi lưu. An toàn không dựa vào việc giấu thuật toán." },
          ],
        },
        {
          q: "Năm sau bạn nâng `Iterations` từ 220.000 lên 400.000. Chuyện gì xảy ra với người dùng cũ?",
          options: [
            { t: "Vẫn đăng nhập được, hash được băm lại ở lần đăng nhập kế tiếp", ok: true, why: "Số vòng được đọc từ chuỗi đã lưu, nên hash cũ vẫn kiểm được. Đăng nhập xong thì nâng cấp." },
            { t: "Không đăng nhập được cho tới khi đặt lại mật khẩu", why: "Chỉ đúng khi code kiểm tra dùng hằng số mới thay vì số vòng ghi trong chuỗi." },
            { t: "Phải chạy script băm lại toàn bộ bảng trước khi deploy", why: "Không có mật khẩu gốc thì không băm lại được. Cũng không cần, vì chuỗi cũ vẫn kiểm được." },
            { t: "Hash cũ tự động mạnh lên 400.000 vòng", why: "Hash đã lưu không tự đổi. Tài khoản không đăng nhập thì vẫn ở mức cũ." },
          ],
        },
      ],
    },

    "j-jwt-storage": {
      can: "Thiết kế phiên đăng nhập cắt được khi cần: access token ngắn hạn, refresh token xoay vòng, phát hiện được token bị đánh cắp.",
      master: ["M2", "M3"],
      minutes: 55,
      sections: [
        {
          h: "Server không nhớ JWT nào đã phát",
          p: [
            "API kiểm JWT hoàn toàn tại chỗ: chữ ký, issuer, audience, `exp`. Không có câu hỏi nào gửi tới database. Khóa tài khoản trong database không ảnh hưởng gì tới token đã phát, nên token 7 ngày dùng được đủ 7 ngày.",
            "Còn một chi tiết hay quên: `ClockSkew` của JwtBearer mặc định 5 phút. Token hết hạn vẫn được chấp nhận thêm 5 phút.",
          ],
        },
        {
          h: "Hai loại token, hai nhiệm vụ",
          table: {
            head: ["", "Access token", "Refresh token"],
            rows: [
              ["Dùng để", "Gọi API", "Xin access token mới"],
              ["Sống bao lâu", "5–15 phút", "Vài ngày tới vài tuần"],
              ["Server có lưu không", "Không", "Có, lưu **hash** trong database"],
              ["Thu hồi", "Chờ hết hạn, hoặc denylist theo `jti`", "Ngay lập tức"],
            ],
          },
          after: ["Refresh token là chuỗi ngẫu nhiên 32 byte, nên băm bằng SHA-256 là đủ. Không ai đoán được 256 bit ngẫu nhiên, khác hẳn với mật khẩu do người đặt."],
        },
        {
          h: "Rotation: mỗi refresh token dùng một lần",
          p: [
            "Mỗi lần refresh, server phát token mới và đánh dấu token cũ đã dùng. Các token sinh ra từ một lần đăng nhập thuộc cùng một **chuỗi** (family).",
            "Kẻ trộm và chủ thật cùng giữ một token. Ai dùng trước thì được token mới, người dùng sau đưa ra một token đã dùng rồi. Server không biết ai là kẻ trộm, nhưng biết chắc token đã nằm ở hai nơi. Cách xử lý an toàn là thu hồi cả chuỗi và bắt đăng nhập lại.",
            "Việc đánh dấu “đã dùng” phải là một thao tác nguyên tử, ví dụ `UPDATE … SET UsedAt = @now WHERE Hash = @h AND UsedAt IS NULL` rồi xem số dòng bị ảnh hưởng. Đọc trước, ghi sau thì hai request cùng lúc đều thấy “chưa dùng”.",
          ],
        },
        {
          h: "Cất token ở đâu trong trình duyệt",
          p: [
            "Mọi đoạn JavaScript chạy trên trang đều đọc được `localStorage`. Một lỗ XSS, kể cả từ thư viện bên thứ ba, là token bị gửi đi nơi khác. Cookie `HttpOnly` thì JavaScript không đọc được.",
            "Đổi lại, cookie được trình duyệt tự gửi kèm, kể cả khi request do trang khác tạo ra. Đó là CSRF. Chặn bằng `SameSite=Lax` hoặc `Strict`, và dùng thêm antiforgery token nếu phải để `SameSite=None`.",
            "Có XSS thì cookie `HttpOnly` không cứu được hết: mã độc vẫn gửi request thay người dùng khi tab đang mở. Nó chỉ không mang được token đi dùng ở máy khác.",
          ],
        },
      ],
      fix: {
        title: "Refresh token trong cookie, access token ngắn hạn",
        code: cs`Response.Cookies.Append("refresh", newToken, new CookieOptions
{
    HttpOnly = true,                  // JavaScript không đọc được
    Secure = true,                    // chỉ gửi qua HTTPS
    SameSite = SameSiteMode.Strict,   // trang khác không gửi kèm được
    Path = "/auth/refresh",           // chỉ gửi tới đúng endpoint cần nó
    Expires = session.ExpiresAt,
});

builder.Services.AddAuthentication().AddJwtBearer(o =>
{
    o.TokenValidationParameters.ClockSkew = TimeSpan.FromSeconds(30);   // mặc định là 5 phút
});`,
        why: ["`Path` thu hẹp nơi cookie xuất hiện: các request thường không mang refresh token theo, nên không lọt vào log của endpoint khác."],
      },
      mistakes: [
        { wrong: "Lưu refresh token dạng gốc trong database.", right: "Lộ bảng đó là lộ mọi phiên đăng nhập. Lưu SHA-256 của nó." },
        { wrong: "Phát token mới nhưng không thu hồi chuỗi khi thấy token cũ được dùng lại.", right: "Kẻ trộm dùng trước thì vẫn giữ phiên, còn chủ thật bị đá ra và chỉ nghĩ là hết phiên." },
        { wrong: "Kiểm denylist trong database ở mọi request.", right: "Làm vậy là mất lợi ích của JWT. Để denylist trong Redis hoặc cache, mỗi mục chỉ sống bằng thời hạn còn lại của token." },
      ],
      followUp: "Mỗi refresh token chỉ dùng được một lần, và server nhớ token nào sinh ra từ token nào. Token bị trộm thì sớm muộn cả hai bên đều dùng nó. Bên dùng sau đưa ra một token đã đánh dấu là đã dùng, và đó là tín hiệu chắc chắn. Server thu hồi cả chuỗi, ghi cảnh báo, buộc đăng nhập lại. Có một trường hợp báo nhầm cần xử lý: hai tab cùng refresh một lúc, hoặc mất mạng ngay khi nhận token mới. Cách thường dùng là phía client chỉ cho một lời gọi refresh chạy tại một thời điểm, hoặc server chấp nhận token cũ thêm vài giây.",
      sources: [{ t: "RFC 9700: OAuth 2.0 Security Best Current Practice, mục 4.14", u: "https://datatracker.ietf.org/doc/html/rfc9700" }],
      practice: [
        {
          type: "csharp",
          title: "Refresh token xoay vòng",
          minutes: 30,
          brief: [
            "Ứng dụng đặt lịch đang dùng một refresh token cố định suốt 14 ngày. Điện thoại của khách bị cài phần mềm độc hại, token bị chép, và khóa tài khoản cũng không ăn thua.",
            "Viết lại `SessionService`:",
            "- `Login` phát token mới, đủ dài và ngẫu nhiên. Database chỉ giữ SHA-256 của token.",
            "- `Refresh` với token hợp lệ: trả token mới, token cũ không dùng được nữa.",
            "- Token đã dùng mà xuất hiện lại: từ chối, thu hồi cả chuỗi của lần đăng nhập đó, gọi `alerts.TokenReused` đúng một lần. Các thiết bị khác của cùng người dùng không bị ảnh hưởng.",
            "- Hai request cùng lúc với một token: nhiều nhất một request thành công.",
            "- Chuỗi hết hạn sau 14 ngày kể từ lúc **đăng nhập**. Refresh không kéo dài hạn này.",
            "- `LockAccount` cắt mọi phiên của người đó.",
          ],
          given: cs`public record RefreshToken(string Hash, int UserId, string FamilyId, DateTimeOffset ExpiresAt);

public record RefreshResult(bool Ok, int UserId = 0, string? NewToken = null)
{
    public static readonly RefreshResult Rejected = new(false);
}

public interface ITokenStore
{
    void Add(RefreshToken token);
    RefreshToken? Find(string hash);

    // Nguyên tử: chỉ lời gọi đầu tiên cho mỗi token nhận true
    // (SQL tương đương: UPDATE … SET UsedAt = now WHERE Hash = @h AND UsedAt IS NULL)
    bool TryMarkUsed(string hash);

    void RevokeFamily(string familyId);      // token thêm vào chuỗi này sau đó cũng bị thu hồi
    void RevokeUser(int userId);             // thu hồi mọi chuỗi đang có của người dùng
    bool IsRevoked(string familyId);
}

public interface ISecurityAlerts
{
    void TokenReused(int userId);
}
`,
          starter: cs`using System.Security.Cryptography;
using System.Text;

public class SessionService(ITokenStore store, ISecurityAlerts alerts, TimeProvider clock)
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromDays(14);

    // Trả về refresh token để gửi cho client
    public string Login(int userId)
    {
        var token = Guid.NewGuid().ToString("N");
        store.Add(new RefreshToken(token, userId, "user-" + userId, clock.GetUtcNow() + Lifetime));
        return token;
    }

    public RefreshResult Refresh(string token)
    {
        var row = store.Find(token);
        if (row is null || row.ExpiresAt <= clock.GetUtcNow()) return RefreshResult.Rejected;
        return new RefreshResult(true, row.UserId, token);
    }

    public void LockAccount(int userId)
    {
    }
}
`,
          tests: cs`(SessionService Service, Store Store, Alerts Alerts, Clock Clock) New()
{
    var store = new Store(); var alerts = new Alerts(); var clock = new Clock();
    return (new SessionService(store, alerts, clock), store, alerts, clock);
}

static string Must(RefreshResult r, string what)
{
    Expect.True(r.Ok && r.NewToken is not null, $"{what}: bị từ chối");
    return r.NewToken!;
}

Lab.Check("Refresh trả token mới cho đúng người",
    "Mỗi lần refresh phải phát một token khác. Trả lại token cũ thì không có gì để phát hiện khi nó bị trộm.",
    () =>
    {
        var (s, _, _, _) = New();
        var first = s.Login(7);
        var r = s.Refresh(first);
        var second = Must(r, "refresh lần một");
        Expect.Equal(7, r.UserId, "người dùng");
        Expect.True(first != second, "Token mới giống hệt token cũ");
        Must(s.Refresh(second), "refresh lần hai bằng token mới");
    });

Lab.Check("Database không giữ token gốc, token đủ dài",
    "Lộ bảng token mà đọc được token gốc thì chiếm được mọi phiên. Lưu SHA-256. Token nên có 32 byte từ RandomNumberGenerator, tức ít nhất 43 ký tự base64.",
    () =>
    {
        var (s, store, _, _) = New();
        var a = s.Login(7); var b = Must(s.Refresh(a), "refresh");
        foreach (var token in new[] { a, b })
        {
            Expect.AtLeast(43, token.Length, "số ký tự của token");
            Expect.False(store.Rows.Any(x => x.Hash.Contains(token) || x.FamilyId.Contains(token)), "Token gốc nằm nguyên trong database");
        }
    });

Lab.Check("Token đã dùng xuất hiện lại thì cắt cả chuỗi",
    "Token cũ được dùng lại nghĩa là nó nằm ở hai nơi. Không biết ai là chủ thật nên phải thu hồi cả chuỗi, kể cả token mới nhất.",
    () =>
    {
        var (s, _, alerts, _) = New();
        var stolen = s.Login(7);
        var fresh = Must(s.Refresh(stolen), "refresh lần đầu");
        Expect.False(s.Refresh(stolen).Ok, "Token đã dùng mà vẫn được chấp nhận");
        Expect.False(s.Refresh(fresh).Ok, "Token mới nhất của chuỗi vẫn dùng được sau khi phát hiện bị trộm");
        Expect.Equal(1, alerts.Users.Count(u => u == 7), "số cảnh báo cho người dùng 7");
    });

Lab.Check("Thiết bị khác không bị ảnh hưởng",
    "Mỗi lần đăng nhập là một chuỗi riêng. Dùng chung mã chuỗi theo người dùng thì một điện thoại dính mã độc làm máy tính cũng bị đăng xuất.",
    () =>
    {
        var (s, _, _, _) = New();
        var phone = s.Login(7); var laptop = s.Login(7);
        Must(s.Refresh(phone), "điện thoại refresh");
        s.Refresh(phone);
        Must(s.Refresh(laptop), "máy tính refresh sau khi chuỗi của điện thoại bị thu hồi");
    });

Lab.Check("Hai request cùng lúc, nhiều nhất một thành công",
    "Bài chấm cho cả hai request cùng đọc xong trước khi ai kịp ghi. Kiểm tra rồi mới ghi thì cả hai đều thấy chưa dùng. Hãy để TryMarkUsed quyết định ai thắng.",
    async () =>
    {
        var (s, store, _, _) = New();
        var token = s.Login(7);
        using var barrier = new Barrier(2);
        store.AfterFind = () => barrier.SignalAndWait(2000);
        var results = await Task.WhenAll(Task.Run(() => s.Refresh(token)), Task.Run(() => s.Refresh(token)));
        store.AfterFind = null;
        Expect.AtMost(1, results.Count(r => r.Ok), "số request thành công");
    });

Lab.Check("Hạn tính từ lúc đăng nhập",
    "Mỗi lần refresh lại cộng thêm 14 ngày thì phiên sống mãi. Token mới phải thừa hưởng ExpiresAt của token cũ.",
    () =>
    {
        var (s, _, _, clock) = New();
        var token = s.Login(7);
        clock.Now += TimeSpan.FromDays(10);
        token = Must(s.Refresh(token), "refresh ở ngày thứ 10");
        clock.Now += TimeSpan.FromDays(3);
        token = Must(s.Refresh(token), "refresh ở ngày thứ 13");
        clock.Now += TimeSpan.FromDays(2);
        Expect.False(s.Refresh(token).Ok, "Refresh ở ngày thứ 15 vẫn được chấp nhận");
    });

Lab.Check("Khóa tài khoản cắt mọi thiết bị của người đó",
    "Gọi RevokeUser, và Refresh phải kiểm IsRevoked. Người dùng khác vẫn làm việc bình thường.",
    () =>
    {
        var (s, _, alerts, _) = New();
        var phone = s.Login(7); var laptop = s.Login(7); var other = s.Login(8);
        s.LockAccount(7);
        Expect.False(s.Refresh(phone).Ok, "Điện thoại vẫn refresh được sau khi khóa");
        Expect.False(s.Refresh(laptop).Ok, "Máy tính vẫn refresh được sau khi khóa");
        Must(s.Refresh(other), "người dùng 8");
        Expect.Equal(0, alerts.Users.Count, "số cảnh báo trộm token, khóa tài khoản không phải là bị trộm");
    });

Lab.Check("Token lạ thì từ chối, không báo động",
    "Chuỗi gõ bừa không phải là token bị dùng lại.",
    () =>
    {
        var (s, _, alerts, _) = New();
        s.Login(7);
        Expect.False(s.Refresh("khong-co-that").Ok, "Token lạ được chấp nhận");
        Expect.Equal(0, alerts.Users.Count, "số cảnh báo");
    });

Lab.Done();

sealed class Clock : TimeProvider
{
    public DateTimeOffset Now = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => Now;
}

sealed class Alerts : ISecurityAlerts
{
    public List<int> Users { get; } = new();
    public void TokenReused(int userId) { lock (Users) Users.Add(userId); }
}

sealed class Store : ITokenStore
{
    readonly object _gate = new();
    readonly Dictionary<string, RefreshToken> _rows = new();
    readonly HashSet<string> _used = new(), _revoked = new();
    public Action? AfterFind;
    public IReadOnlyList<RefreshToken> Rows { get { lock (_gate) return _rows.Values.ToList(); } }
    public void Add(RefreshToken t) { lock (_gate) _rows.Add(t.Hash, t); }
    public RefreshToken? Find(string hash) { RefreshToken? t; lock (_gate) t = _rows.GetValueOrDefault(hash); AfterFind?.Invoke(); return t; }
    public bool TryMarkUsed(string hash) { lock (_gate) return _rows.ContainsKey(hash) && _used.Add(hash); }
    public void RevokeFamily(string id) { lock (_gate) _revoked.Add(id); }
    public void RevokeUser(int userId) { lock (_gate) foreach (var t in _rows.Values.Where(t => t.UserId == userId)) _revoked.Add(t.FamilyId); }
    public bool IsRevoked(string id) { lock (_gate) return _revoked.Contains(id); }
}
`,
          solution: cs`using System.Security.Cryptography;
using System.Text;

public class SessionService(ITokenStore store, ISecurityAlerts alerts, TimeProvider clock)
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromDays(14);

    public string Login(int userId) =>
        Issue(userId, Guid.NewGuid().ToString("N"), clock.GetUtcNow() + Lifetime);

    public RefreshResult Refresh(string token)
    {
        var row = store.Find(HashOf(token));
        if (row is null || row.ExpiresAt <= clock.GetUtcNow() || store.IsRevoked(row.FamilyId)) return RefreshResult.Rejected;

        // Database quyết định ai dùng token này trước, không phải một phép if trong RAM
        if (!store.TryMarkUsed(row.Hash))
        {
            store.RevokeFamily(row.FamilyId);
            alerts.TokenReused(row.UserId);
            return RefreshResult.Rejected;
        }

        return new RefreshResult(true, row.UserId, Issue(row.UserId, row.FamilyId, row.ExpiresAt));
    }

    public void LockAccount(int userId) => store.RevokeUser(userId);

    private string Issue(int userId, string familyId, DateTimeOffset expiresAt)
    {
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        store.Add(new RefreshToken(HashOf(token), userId, familyId, expiresAt));
        return token;
    }

    private static string HashOf(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
`,
          hints: [
            "Mỗi lần `Login` tạo một `FamilyId` mới. `Refresh` phát token tiếp theo với cùng `FamilyId` và cùng `ExpiresAt` lấy từ token cũ.",
            "`TryMarkUsed` trả về false có nghĩa là token này đã được dùng trước đó. Đây vừa là chỗ chặn hai request đồng thời, vừa là chỗ phát hiện trộm.",
          ],
          debrief: "Khi hai request đến cùng lúc, lời giải coi request thua là dùng lại và cắt cả chuỗi. Rất chặt, nhưng người dùng mở hai tab sẽ bị đăng xuất oan. Thực tế có hai cách nới: client chỉ cho một lời gọi refresh chạy tại một thời điểm, hoặc server chấp nhận token cũ thêm khoảng 10 giây. Nới ở server thì kẻ trộm cũng được hưởng khoảng đó, nên đây là lựa chọn phải ghi lại lý do.",
        },
        {
          type: "steps",
          title: "Khóa lúc 10:00, còn vào được tới mấy giờ",
          minutes: 8,
          brief: [
            "Hệ thống dùng access token 15 phút và refresh token xoay vòng. Lúc 10:00:00 admin khóa một tài khoản và thu hồi mọi refresh token. Người đó vừa nhận access token mới ngay trước khi bị khóa vài mili giây.",
          ],
          code: {
            lang: "csharp",
            text: cs`builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = "booking",
            ValidAudience = "booking-api",
            IssuerSigningKey = signingKey,
        };
    });`,
          },
          steps: [
            {
              kind: "number",
              q: "Tính từ 10:00, người đó còn gọi được API tối đa bao nhiêu phút?",
              unit: "phút",
              answer: 20,
              tolerance: 0.5,
              why: "Access token sống 15 phút, tới 10:15. Cấu hình trên không đặt `ClockSkew` nên giá trị mặc định 5 phút được áp dụng: 15 + 5 = 20 phút, tới 10:20.",
              traps: [
                { value: 15, tolerance: 0.5, why: "Bạn quên `ClockSkew`. Mặc định JwtBearer chấp nhận token thêm 5 phút sau khi hết hạn." },
                { value: 0, tolerance: 0.5, why: "Thu hồi refresh token chỉ chặn việc xin token mới. Access token đang có vẫn hợp lệ vì API không hỏi database." },
                { value: 5, tolerance: 0.5, why: "5 phút là phần cộng thêm. Còn phải tính thời hạn 15 phút của chính token." },
              ],
            },
            {
              kind: "one",
              q: "Nghiệp vụ yêu cầu khóa xong phải mất quyền trong 1 phút, và API nhận 2.000 request mỗi giây. Chọn cách nào?",
              options: [
                { t: "Ghi mã người dùng bị khóa vào Redis kèm hạn 20 phút, API giữ bản sao trong RAM và làm mới mỗi 30 giây", ok: true, why: "Kiểm tra gần như miễn phí trong RAM, trễ nhiều nhất 30 giây, và danh sách tự rút ngắn vì mục nào cũng có hạn." },
                { t: "Ở mỗi request, đọc trạng thái tài khoản từ bảng Users trong database rồi mới cho đi tiếp", why: "Đúng yêu cầu, nhưng thêm 2.000 truy vấn mỗi giây chỉ để tìm vài tài khoản bị khóa mỗi ngày." },
                { t: "Rút thời hạn access token xuống 1 phút để mọi client phải refresh liên tục", why: "`ClockSkew` mặc định vẫn cộng thêm 5 phút nên chưa đạt. Endpoint refresh cũng phải chịu tải gấp nhiều lần." },
                { t: "Đổi khóa ký JWT mỗi khi có tài khoản bị khóa, mọi token cũ sẽ mất hiệu lực", why: "Cắt được ngay, nhưng đăng xuất luôn toàn bộ người dùng khác." },
              ],
            },
            {
              kind: "many",
              q: "Refresh token nằm trong cookie HttpOnly, Secure, SameSite=Strict. Trang bị chèn mã độc qua lỗ XSS. Mã độc làm được gì?",
              options: [
                { t: "Gửi request tới API thay người dùng trong lúc tab đang mở", ok: true, why: "Mã chạy ngay trên trang của bạn nên trình duyệt tự gửi kèm cookie. SameSite không chặn, vì đây là cùng một site." },
                { t: "Đọc nội dung hiển thị trên trang và gửi ra ngoài", ok: true, why: "Mọi thứ người dùng nhìn thấy, mã độc cũng thấy. Content Security Policy giúp giảm bớt." },
                { t: "Đọc refresh token rồi mang về dùng trên máy khác", why: "`HttpOnly` chặn `document.cookie`. Đây là điểm khác biệt lớn nhất so với localStorage." },
                { t: "Đổi thuộc tính HttpOnly của cookie để đọc được giá trị", why: "JavaScript không đọc, cũng không sửa được cookie HttpOnly." },
              ],
            },
          ],
          debrief: "Mỗi biện pháp chỉ cắt một phần rủi ro. Access token ngắn giới hạn thời gian, refresh token xoay vòng cho phép phát hiện, cookie HttpOnly giữ token không rời máy, còn chống XSS vẫn là việc phải làm riêng.",
        },
      ],
      recall: [
        {
          q: "Vì sao refresh token băm bằng SHA-256 là đủ, còn mật khẩu thì không?",
          options: [
            { t: "Token là 256 bit ngẫu nhiên nên không thể thử lần lượt, mật khẩu do người đặt thì đoán được", ok: true, why: "Tốc độ băm chỉ quan trọng khi số khả năng cần thử là nhỏ. Mật khẩu phổ biến chỉ có vài triệu, token có 2^256." },
            { t: "Token chỉ sống vài ngày, nên có bẻ được thì cũng đã hết hạn", why: "Nếu token bị đoán ra trong vài phút thì hạn vài ngày là quá dài. Lý do nằm ở độ ngẫu nhiên." },
            { t: "SHA-256 an toàn hơn PBKDF2, nhưng quá nặng để dùng cho mật khẩu của nhiều người", why: "Ngược lại. SHA-256 nhẹ hơn rất nhiều, và chính vì vậy không hợp với mật khẩu." },
            { t: "Token không quan trọng bằng mật khẩu nên bảo vệ nhẹ hơn cũng được", why: "Có refresh token là có phiên đăng nhập. Nó quan trọng gần như mật khẩu." },
          ],
        },
        {
          q: "Hệ thống có rotation. Kẻ trộm chép được refresh token và dùng nó trước chủ thật. Chuyện gì xảy ra tiếp theo?",
          options: [
            { t: "Chủ thật refresh bằng token đã dùng, server cắt cả chuỗi nên cả hai đều phải đăng nhập lại", ok: true, why: "Server không cần biết ai là kẻ trộm. Token xuất hiện hai lần là đủ để kết luận." },
            { t: "Kẻ trộm giữ phiên mãi, chủ thật bị đăng xuất và không có dấu vết nào", why: "Đây là kết quả khi có rotation mà quên thu hồi chuỗi lúc thấy token bị dùng lại." },
            { t: "Server từ chối kẻ trộm ngay lần đầu vì địa chỉ IP khác", why: "Rotation không xét IP. Lần dùng đầu tiên trông hoàn toàn hợp lệ." },
            { t: "Cả hai dùng song song bình thường cho tới khi token hết hạn 14 ngày", why: "Đó là khi dùng token cố định. Có rotation thì token cũ mất hiệu lực sau một lần dùng." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-junior-security",
    title: "Module đăng nhập chịu được tấn công",
    goal: "Viết phần đăng nhập hoàn chỉnh cho một web API nhỏ, chạy qua bộ test đóng vai kẻ tấn công, rồi review một bản khác tìm lỗ hổng.",
    master: ["M1", "M2", "M5"],
    minutes: 110,
    brief: [
      "Công ty mở một web API cho khách tự quản lý hồ sơ. Bạn phụ trách phần đăng nhập, hồ sơ cá nhân và khóa tài khoản.",
      "Dùng cookie authentication có sẵn trong ASP.NET Core. Phần kiểm mật khẩu dùng `IPasswordHasher` cho sẵn, bạn đã viết thứ bên trong nó ở bài trước.",
    ],
    parts: [
      {
        type: "csharp",
        requires: "web",
        title: "Viết module Auth",
        minutes: 80,
        brief: [
          "Code đề bài chạy được luồng bình thường nhưng thủng nhiều chỗ. Viết lại `Auth`, giữ nguyên năm đường dẫn:",
          "- `POST /auth/login` `{email, password}`: đúng thì 200 và đặt cookie. Sai mật khẩu, email không tồn tại hay tài khoản bị khóa đều trả **401 với cùng một nội dung**, và đều gọi `hasher.Verify` đúng một lần để thời gian trả lời như nhau.",
          "- Mỗi email được sai tối đa 5 lần. Từ lần thứ 6 trả 429, kể cả khi mật khẩu đúng và không gọi `Verify` nữa, cho tới khi qua 15 phút kể từ lần sai đầu tiên. Đăng nhập đúng thì đếm lại từ đầu. Đếm cả email không tồn tại, không phân biệt hoa thường, và 30 request cùng lúc cũng không lách được.",
          "- `GET /me` trả `email`, `displayName`. `PATCH /me` chỉ sửa được `displayName`.",
          "- `POST /admin/users/{id}/lock`: chỉ role `Admin`. Phiên đang mở của người bị khóa mất hiệu lực **ngay ở request tiếp theo**.",
          "- `POST /auth/logout` xóa cookie.",
          "- Cookie có `HttpOnly`, `Secure` và `SameSite` Lax hoặc Strict. API trả 401 hoặc 403, không chuyển hướng tới trang đăng nhập. Không response nào chứa hash mật khẩu.",
          "Lấy giờ từ `TimeProvider` trong DI. Trạng thái đếm đặt trong một service Singleton, không dùng `static`, vì mỗi tiêu chí chạy một app riêng trong cùng process.",
        ],
        given: cs`public class User
{
    public int Id { get; init; }
    public string Email { get; init; } = "";
    public string DisplayName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = "User";
    public bool Locked { get; set; }
}

// Đã đăng ký Singleton
public interface IUserStore
{
    User? FindByEmail(string email);    // không phân biệt hoa thường
    User? FindById(int id);
    void Save(User user);
}

// Đã đăng ký Singleton. Verify cố ý chậm, như mọi hàm băm mật khẩu
public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string hash);
}

public record LoginRequest(string Email, string Password);
`,
        starter: cs`using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

public static class Auth
{
    public static void AddServices(IServiceCollection services)
    {
        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie();
        services.AddAuthorization();
    }

    public static void Map(WebApplication app)
    {
        app.MapPost("/auth/login", async (LoginRequest body, IUserStore users, IPasswordHasher hasher, HttpContext http) =>
        {
            var user = users.FindByEmail(body.Email);
            if (user is null) return Results.NotFound("Email không tồn tại");
            if (!hasher.Verify(body.Password, user.PasswordHash)) return Results.BadRequest("Sai mật khẩu");

            var identity = new ClaimsIdentity([new(ClaimTypes.NameIdentifier, user.Id.ToString()), new(ClaimTypes.Role, user.Role)], CookieAuthenticationDefaults.AuthenticationScheme);
            await http.SignInAsync(new ClaimsPrincipal(identity));
            return Results.Ok(user);
        });

        app.MapPost("/auth/logout", (HttpContext http) => http.SignOutAsync());

        app.MapGet("/me", (ClaimsPrincipal me, IUserStore users) => users.FindById(IdOf(me))).RequireAuthorization();

        app.MapPatch("/me", (User body, ClaimsPrincipal me, IUserStore users) =>
        {
            var user = users.FindById(IdOf(me))!;
            user.DisplayName = body.DisplayName;
            user.Role = body.Role;
            users.Save(user);
            return Results.NoContent();
        }).RequireAuthorization();

        app.MapPost("/admin/users/{id:int}/lock", (int id, IUserStore users) =>
        {
            if (users.FindById(id) is not { } user) return Results.NotFound();
            user.Locked = true;
            users.Save(user);
            return Results.NoContent();
        }).RequireAuthorization();
    }

    private static int IdOf(ClaimsPrincipal user) => int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
`,
        tests: cs`using Microsoft.AspNetCore.DataProtection;

const string Good = "mat-khau-dung";

async Task<App> Start()
{
    var users = new Users(); var hasher = new Hasher(); var clock = new Clock();
    var web = await LabWeb.StartAsync(b =>
    {
        b.Services.AddDataProtection().UseEphemeralDataProtectionProvider();
        b.Services.AddSingleton<IUserStore>(users).AddSingleton<IPasswordHasher>(hasher).AddSingleton<TimeProvider>(clock);
        Auth.AddServices(b.Services);
    }, Auth.Map);
    return new App(web, users, hasher, clock);
}

Lab.Check("Đăng nhập rồi xem hồ sơ của mình",
    "Luồng bình thường: login trả 200 kèm cookie, /me trả email và tên hiển thị.",
    async () =>
    {
        await using var app = await Start();
        var cookie = await app.SignIn("an@x.vn");
        var me = await app.Web.GetAsync("/me", cookie);
        Expect.Equal(200, me.Status, "GET /me");
        Expect.Sequence(["displayName", "email"], me.Json().EnumerateObject().Select(p => p.Name).Order(StringComparer.Ordinal), "các trường của /me");
        Expect.Equal("an@x.vn", me.Json().GetProperty("email").GetString(), "email");
    });

Lab.Check("Cookie có đủ thuộc tính an toàn",
    "HttpOnly chặn JavaScript đọc cookie, Secure chỉ gửi qua HTTPS, SameSite chặn trang khác gửi kèm. AddCookie mặc định chưa bắt buộc Secure: đặt Cookie.SecurePolicy.",
    async () =>
    {
        await using var app = await Start();
        var set = ((await app.Login("an@x.vn", Good)).Header("Set-Cookie") ?? "").ToLowerInvariant();
        Expect.Contains("httponly", set, "Set-Cookie");
        Expect.Contains("secure", set, "Set-Cookie");
        Expect.True(set.Contains("samesite=lax") || set.Contains("samesite=strict"), $"Set-Cookie cần SameSite Lax hoặc Strict: {set}");
    });

Lab.Check("Không lộ hash mật khẩu ở bất kỳ response nào",
    "Trả nguyên User là trả cả PasswordHash. Dùng một record riêng cho response.",
    async () =>
    {
        await using var app = await Start();
        var login = await app.Login("an@x.vn", Good);
        var me = await app.Web.GetAsync("/me", App.CookieOf(login));
        foreach (var body in new[] { login.Body, me.Body })
            Expect.False(body.Contains("hash", StringComparison.OrdinalIgnoreCase), "Response chứa hash mật khẩu: " + body);
    });

Lab.Check("Tấn công: dò email nào có tài khoản",
    "Ba trường hợp phải không phân biệt được: cùng mã, cùng nội dung, cùng một lần Verify. Email không tồn tại thì Verify với một hash giả, nếu không câu trả lời nhanh bất thường sẽ tố cáo.",
    async () =>
    {
        await using var app = await Start();
        app.Users.FindByEmail("khoa@x.vn")!.Locked = true;
        var replies = new List<(string Case, LabResponse Reply, int Verifies)>();
        foreach (var (what, email, pw) in new[] { ("sai mật khẩu", "an@x.vn", "sai"), ("email không tồn tại", "la@x.vn", "sai"), ("tài khoản bị khóa", "khoa@x.vn", Good) })
        {
            var before = app.Hasher.Verifies;
            var r = await app.Login(email, pw);
            replies.Add((what, r, app.Hasher.Verifies - before));
        }
        foreach (var (what, r, verifies) in replies)
        {
            Expect.Equal(401, r.Status, $"mã trả về khi {what}");
            Expect.Equal(replies[0].Reply.Body, r.Body, $"nội dung trả về khi {what}");
            Expect.Equal(1, verifies, $"số lần Verify khi {what}");
        }
    });

Lab.Check("Tấn công: thử mật khẩu liên tục",
    "Sai 5 lần thì chặn, kể cả lần sau gõ đúng. An@X.vn và an@x.vn là một. Người khác không bị ảnh hưởng.",
    async () =>
    {
        await using var app = await Start();
        for (var i = 1; i <= 5; i++) Expect.Equal(401, (await app.Login(i % 2 == 0 ? "An@X.vn" : "an@x.vn", "sai" + i)).Status, $"lần sai thứ {i}");
        var before = app.Hasher.Verifies;
        Expect.Equal(429, (await app.Login("an@x.vn", Good)).Status, "lần thứ 6, mật khẩu đúng");
        Expect.Equal(before, app.Hasher.Verifies, "số lần Verify sau khi đã chặn");
        Expect.Equal(200, (await app.Login("binh@x.vn", Good)).Status, "người khác đăng nhập");
        app.Clock.Now += TimeSpan.FromMinutes(16);
        Expect.Equal(200, (await app.Login("an@x.vn", Good)).Status, "sau 16 phút");
    });

Lab.Check("Email không tồn tại cũng bị chặn sau 5 lần",
    "Chỉ email có thật mới trả 429 thì chính mã 429 lại cho biết email nào có thật.",
    async () =>
    {
        await using var app = await Start();
        for (var i = 0; i < 5; i++) await app.Login("la@x.vn", "sai");
        Expect.Equal(429, (await app.Login("la@x.vn", "sai")).Status, "lần thứ 6 với email không tồn tại");
    });

Lab.Check("Đăng nhập đúng thì đếm lại từ đầu",
    "Người hay gõ nhầm không nên bị khóa vì cộng dồn từ hôm qua.",
    async () =>
    {
        await using var app = await Start();
        for (var round = 0; round < 3; round++)
        {
            for (var i = 0; i < 4; i++) Expect.Equal(401, (await app.Login("an@x.vn", "sai")).Status, "gõ sai");
            Expect.Equal(200, (await app.Login("an@x.vn", Good)).Status, $"gõ đúng ở vòng {round + 1}");
        }
    });

Lab.Check("Tấn công: 30 request cùng lúc",
    "Kiểm số lần sai trước, Verify, rồi mới cộng thì cả 30 request đều qua được bước kiểm. Phải giữ chỗ (cộng trước) bằng một thao tác nguyên tử, đăng nhập đúng thì xóa.",
    async () =>
    {
        await using var app = await Start();
        app.Hasher.Slow = true;
        var replies = await Task.WhenAll(Enumerable.Range(0, 30).Select(i => app.Login("an@x.vn", "sai" + i)));
        Expect.AtMost(5, app.Hasher.Verifies, "số mật khẩu thử được");
        Expect.Equal(25, replies.Count(r => r.Status == 429), "số request bị chặn");
    });

Lab.Check("Tấn công: tự nâng quyền qua hồ sơ",
    "PATCH /me chỉ nhận displayName. Nhận nguyên User là cho client tự đặt Role.",
    async () =>
    {
        await using var app = await Start();
        var cookie = await app.SignIn("an@x.vn");
        var r = await app.Web.SendAsync("PATCH", "/me", """{"displayName":"Tèo","role":"Admin","email":"admin@x.vn","passwordHash":"x"}""", cookie);
        Expect.True(r.Status is 200 or 204, $"PATCH /me trả {r.Status}");
        var user = app.Users.FindById(7)!;
        Expect.Equal(("Tèo", "User", "an@x.vn"), (user.DisplayName, user.Role, user.Email), "hồ sơ sau khi sửa");
        Expect.Equal(Hasher.Of(Good), user.PasswordHash, "hash mật khẩu");
    });

Lab.Check("Chưa đăng nhập 401, sai quyền 403, không chuyển hướng",
    "Cookie authentication sinh ra cho web có trang đăng nhập nên có lúc trả 302. API thì trả thẳng mã lỗi: xử lý OnRedirectToLogin và OnRedirectToAccessDenied. Endpoint quản trị phải yêu cầu role Admin.",
    async () =>
    {
        await using var app = await Start();
        Expect.Equal(401, (await app.Web.GetAsync("/me")).Status, "GET /me khi chưa đăng nhập");
        Expect.Equal(401, (await app.Web.SendAsync("PATCH", "/me", """{"displayName":"x"}""")).Status, "PATCH /me khi chưa đăng nhập");
        Expect.Equal(401, (await app.Web.SendAsync("POST", "/admin/users/8/lock")).Status, "khóa tài khoản khi chưa đăng nhập");
        Expect.Equal(403, (await app.Web.SendAsync("POST", "/admin/users/8/lock", null, await app.SignIn("an@x.vn"))).Status, "người dùng thường khóa tài khoản");
        Expect.False(app.Users.FindById(8)!.Locked, "Tài khoản 8 đã bị khóa bởi người dùng thường");
    });

Lab.Check("Khóa tài khoản cắt phiên đang mở",
    "Cookie đã phát vẫn hợp lệ cho tới khi hết hạn, vì server không tự hỏi lại database. Kiểm lại trạng thái tài khoản trong Events.OnValidatePrincipal.",
    async () =>
    {
        await using var app = await Start();
        var victim = await app.SignIn("an@x.vn"); var admin = await app.SignIn("admin@x.vn");
        Expect.Equal(204, (await app.Web.SendAsync("POST", "/admin/users/7/lock", null, admin)).Status, "admin khóa tài khoản 7");
        Expect.Equal(401, (await app.Web.GetAsync("/me", victim)).Status, "phiên cũ của người bị khóa");
        Expect.Equal(200, (await app.Web.GetAsync("/me", admin)).Status, "phiên của admin");
    });

Lab.Check("Đăng xuất thì xóa cookie",
    "SignOutAsync gửi Set-Cookie với hạn trong quá khứ để trình duyệt bỏ cookie.",
    async () =>
    {
        await using var app = await Start();
        var r = await app.Web.PostAsync("/auth/logout", "{}", await app.SignIn("an@x.vn"));
        Expect.Contains("expires=Thu, 01 Jan 1970", r.Header("Set-Cookie"), "Set-Cookie khi đăng xuất");
    });

Lab.Done();

sealed class App(LabWeb web, Users users, Hasher hasher, Clock clock) : IAsyncDisposable
{
    public LabWeb Web => web; public Users Users => users; public Hasher Hasher => hasher; public Clock Clock => clock;
    public Task<LabResponse> Login(string email, string password) => web.PostAsync("/auth/login", $$"""{"email":"{{email}}","password":"{{password}}"}""");
    public static string CookieOf(LabResponse r) => "Cookie: " + (r.Header("Set-Cookie") ?? "").Split(';')[0];
    public async Task<string> SignIn(string email)
    {
        var r = await Login(email, "mat-khau-dung");
        Expect.Equal(200, r.Status, $"đăng nhập {email}");
        Expect.True(r.Header("Set-Cookie") is not null, "Đăng nhập đúng mà không có Set-Cookie");
        return CookieOf(r);
    }
    public ValueTask DisposeAsync() => web.DisposeAsync();
}

sealed class Clock : TimeProvider
{
    public DateTimeOffset Now = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => Now;
}

// Hash giả lập: nhanh để chấm, nhưng đếm số lần gọi
sealed class Hasher : IPasswordHasher
{
    int _verifies;
    public int Verifies => Volatile.Read(ref _verifies);
    public bool Slow;
    public static string Of(string p) => "hash:" + p;
    public string Hash(string p) => Of(p);
    public bool Verify(string p, string hash) { Interlocked.Increment(ref _verifies); if (Slow) Thread.Sleep(150); return Of(p) == hash; }
}

sealed class Users : IUserStore
{
    readonly List<User> _all =
    [
        new() { Id = 1, Email = "admin@x.vn", DisplayName = "Quản trị", Role = "Admin", PasswordHash = Hasher.Of("mat-khau-dung") },
        new() { Id = 7, Email = "an@x.vn", DisplayName = "An", PasswordHash = Hasher.Of("mat-khau-dung") },
        new() { Id = 8, Email = "binh@x.vn", DisplayName = "Bình", PasswordHash = Hasher.Of("mat-khau-dung") },
        new() { Id = 9, Email = "khoa@x.vn", DisplayName = "Khoa", PasswordHash = Hasher.Of("mat-khau-dung") },
    ];
    public User? FindByEmail(string email) => _all.FirstOrDefault(u => string.Equals(u.Email, email, StringComparison.OrdinalIgnoreCase));
    public User? FindById(int id) => _all.FirstOrDefault(u => u.Id == id);
    public void Save(User user) { }
}
`,
        solution: cs`using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

public record ProfileResponse(string Email, string DisplayName);
public record UpdateProfileRequest(string DisplayName);

// Đếm số lần thử theo email. Singleton, dùng chung cho mọi request
public class LoginThrottle(TimeProvider clock)
{
    private const int MaxFailures = 5;
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(15);
    private readonly Dictionary<string, (int Count, DateTimeOffset Start)> _attempts = new(StringComparer.OrdinalIgnoreCase);
    private readonly Lock _gate = new();

    // Giữ chỗ trước khi kiểm mật khẩu, nên request đồng thời không lách qua được
    public bool TryEnter(string email)
    {
        var now = clock.GetUtcNow();
        lock (_gate)
        {
            if (!_attempts.TryGetValue(email, out var a) || now - a.Start >= Window) a = (0, now);
            if (a.Count >= MaxFailures) return false;
            _attempts[email] = (a.Count + 1, a.Start);
            return true;
        }
    }

    public void Succeeded(string email) { lock (_gate) _attempts.Remove(email); }
}

public static class Auth
{
    public static void AddServices(IServiceCollection services)
    {
        services.AddSingleton<LoginThrottle>();
        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
        {
            o.Cookie.HttpOnly = true;
            o.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            o.Cookie.SameSite = SameSiteMode.Strict;
            o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; };
            o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; };
            // Chạy ở mỗi request có cookie: tài khoản bị khóa thì phiên mất hiệu lực ngay
            o.Events.OnValidatePrincipal = c =>
            {
                var users = c.HttpContext.RequestServices.GetRequiredService<IUserStore>();
                if (users.FindById(IdOf(c.Principal!)) is null or { Locked: true }) c.RejectPrincipal();
                return Task.CompletedTask;
            };
        });
        services.AddAuthorization();
    }

    public static void Map(WebApplication app)
    {
        var dummyHash = app.Services.GetRequiredService<IPasswordHasher>().Hash("khong-ai-dung-mat-khau-nay");

        app.MapPost("/auth/login", async (LoginRequest body, IUserStore users, IPasswordHasher hasher, LoginThrottle throttle, HttpContext http) =>
        {
            if (!throttle.TryEnter(body.Email)) return Results.StatusCode(StatusCodes.Status429TooManyRequests);

            var user = users.FindByEmail(body.Email);
            var passwordOk = hasher.Verify(body.Password, user?.PasswordHash ?? dummyHash);
            if (user is null || !passwordOk || user.Locked) return Results.Unauthorized();

            throttle.Succeeded(body.Email);
            var identity = new ClaimsIdentity([new(ClaimTypes.NameIdentifier, user.Id.ToString()), new(ClaimTypes.Role, user.Role)], CookieAuthenticationDefaults.AuthenticationScheme);
            await http.SignInAsync(new ClaimsPrincipal(identity));
            return Results.Ok(new ProfileResponse(user.Email, user.DisplayName));
        });

        app.MapPost("/auth/logout", (HttpContext http) => http.SignOutAsync());

        app.MapGet("/me", (ClaimsPrincipal me, IUserStore users) =>
        {
            var user = users.FindById(IdOf(me))!;
            return new ProfileResponse(user.Email, user.DisplayName);
        }).RequireAuthorization();

        app.MapPatch("/me", (UpdateProfileRequest body, ClaimsPrincipal me, IUserStore users) =>
        {
            var user = users.FindById(IdOf(me))!;
            user.DisplayName = body.DisplayName;
            users.Save(user);
            return Results.NoContent();
        }).RequireAuthorization();

        app.MapPost("/admin/users/{id:int}/lock", (int id, IUserStore users) =>
        {
            if (users.FindById(id) is not { } user) return Results.NotFound();
            user.Locked = true;
            users.Save(user);
            return Results.NoContent();
        }).RequireAuthorization(p => p.RequireRole("Admin"));
    }

    private static int IdOf(ClaimsPrincipal user) => int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
`,
        hints: [
          "Phần cookie nằm gọn trong `AddCookie(o => …)`: `o.Cookie.*` cho thuộc tính, `o.Events.OnRedirectToLogin` và `OnRedirectToAccessDenied` cho mã lỗi, `o.Events.OnValidatePrincipal` cùng `RejectPrincipal()` để cắt phiên.",
          "Bộ đếm cần một method vừa kiểm vừa cộng trong cùng một `lock`, gọi trước `Verify`. Đăng nhập đúng thì xóa mục đó.",
        ],
        debrief: "Ba điểm để đem về dự án thật. Bộ đếm trong RAM chỉ đúng với một instance, nhiều instance thì đưa vào Redis; nó cũng cần dọn mục cũ để không phình mãi. Chặn theo email cho phép kẻ xấu cố tình khóa người khác, nên thường kết hợp thêm chặn theo IP hoặc bắt xác thực bước hai thay vì khóa cứng. `OnValidatePrincipal` đọc database ở mỗi request: Identity làm việc này 30 phút một lần theo mặc định, bạn chọn con số nào là chọn thời gian trễ khi khóa.",
      },
      {
        type: "steps",
        title: "Review bảo mật một pull request",
        minutes: 30,
        brief: [
          "Đồng nghiệp gửi pull request thêm đăng nhập bằng JWT, xem đơn hàng, đặt lại mật khẩu và tìm khách. Code do AI viết, test đều xanh.",
          "Frontend và API chạy trên hai site khác nhau: `shop.vn` và `api-shop.com`.",
        ],
        code: {
          lang: "csharp",
          text: cs`[HttpPost("login")]
public async Task<IActionResult> Login(LoginRequest req)
{
    _log.LogInformation("Login attempt {Email} {Password}", req.Email, req.Password);
    var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == req.Email);
    if (!_hasher.Verify(req.Password, user?.PasswordHash ?? DummyHash) || user is null)
        return Unauthorized();

    var jwt = _tokens.Create(user, TimeSpan.FromDays(30));
    Response.Cookies.Append("token", jwt, new CookieOptions
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.None,
    });
    return Ok(new { user.DisplayName });
}

[Authorize, HttpGet("orders/{id:int}")]
public async Task<IActionResult> GetOrder(int id)
{
    var order = await _db.Orders.FindAsync(id);
    return order is null ? NotFound() : Ok(new OrderResponse(order));
}

[HttpPost("reset-password")]
public async Task<IActionResult> RequestReset(ResetRequest req)
{
    var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == req.Email);
    if (user is null) return Ok();
    user.ResetCode = new Random().Next(100000, 999999).ToString();
    user.ResetExpiresAt = DateTimeOffset.UtcNow.AddMinutes(15);
    await _db.SaveChangesAsync();
    await _mail.SendAsync(user.Email, "Mã đặt lại mật khẩu", user.ResetCode);
    return Ok();
}

[Authorize(Roles = "Support"), HttpGet("customers")]
public async Task<IActionResult> Search(string q)
{
    await _db.Database.ExecuteSqlAsync($"INSERT INTO SearchLog(Term) VALUES ({q})");
    var rows = await _db.Users.FromSqlRaw($"SELECT * FROM Users WHERE DisplayName LIKE '%{q}%'").ToListAsync();
    return Ok(rows.Select(u => new CustomerResponse(u)));
}`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng tạo ra lỗ hổng. Có sáu lỗi.",
            lines: [
              { at: "_log.LogInformation", label: "Ghi mật khẩu vào log", why: "Mật khẩu dạng rõ nằm trong hệ thống log, nơi cả đội vận hành đọc được và được giữ nhiều tháng. Mọi công sức băm mật khẩu thành vô nghĩa." },
              { at: "TimeSpan.FromDays(30)", label: "JWT sống 30 ngày, không thu hồi được", why: "Khóa tài khoản hay đổi mật khẩu đều không cắt được token đã phát. Cần access token ngắn cộng refresh token." },
              { at: "SameSite = SameSiteMode.None", label: "Cookie bị gửi kèm từ mọi trang, không có chống CSRF", why: "Hai site khác nhau nên buộc phải dùng None, nhưng khi đó mọi trang web đều gửi được request kèm cookie. Cần antiforgery token, hoặc đưa API về cùng site rồi dùng Lax." },
              { at: "_db.Orders.FindAsync(id)", label: "Xem được đơn của người khác", why: "Chỉ kiểm đã đăng nhập. Đổi số trên URL là đọc được đơn hàng của bất kỳ ai." },
              { at: "new Random().Next(100000, 999999)", label: "Mã đặt lại đoán được", why: "`Random` không dành cho bảo mật, và 900.000 khả năng thì thử được nếu không giới hạn số lần. Dùng `RandomNumberGenerator` với token dài, lưu hash của nó." },
              { at: "FromSqlRaw", label: "SQL injection", why: "`FromSqlRaw` với chuỗi nội suy ghép thẳng `q` vào câu SQL. Nhân viên hỗ trợ, hoặc ai chiếm được tài khoản đó, đọc được cả bảng." },
            ],
            decoys: [
              { at: "ExecuteSqlAsync", why: "Trông giống dòng dưới nhưng an toàn. `ExecuteSqlAsync` nhận `FormattableString`, nên `{q}` thành tham số chứ không ghép vào chuỗi." },
              { at: "?? DummyHash", why: "Đây là cách làm đúng: email không tồn tại vẫn tốn thời gian như email có thật." },
              { at: "if (user is null) return Ok();", why: "Trả giống hệt trường hợp có tài khoản là đúng, tránh lộ email nào tồn tại." },
              { at: "Ok(new { user.DisplayName })", why: "Chỉ trả tên hiển thị, không lộ gì." },
              { at: "[Authorize(Roles = \"Support\")", why: "Kiểm role ở đây là đúng. Lỗi nằm ở câu SQL bên trong." },
            ],
            maxWrong: 1,
          },
          {
            kind: "one",
            q: "Bản này lỡ chạy trên production một tuần. Lỗi nào sửa code xong **vẫn chưa hết việc**, phải xử lý thêm dữ liệu đã sinh ra?",
            options: [
              { t: "Mật khẩu nằm trong log", ok: true, why: "Một tuần mật khẩu dạng rõ vẫn nằm trong hệ thống log và các bản backup của nó. Phải xóa log, và buộc đổi mật khẩu những người đã đăng nhập." },
              { t: "Câu truy vấn khách hàng ghép chuỗi", why: "Sửa thành tham số là hết lỗ hổng. Nên soát `SearchLog` xem có ai khai thác chưa, nhưng không có dữ liệu nguy hiểm nào nằm lại." },
              { t: "Đơn hàng không kiểm chủ sở hữu", why: "Thêm điều kiện sở hữu là chặn được. Dữ liệu sinh ra không còn gì cần dọn." },
              { t: "Cookie đặt SameSite=None", why: "Bản deploy mới đặt lại cookie với thuộc tính khác ở lần đăng nhập kế tiếp." },
            ],
          },
          {
            kind: "one",
            q: "Tác giả trả lời: “FromSqlRaw và ExecuteSqlAsync đều dùng chuỗi `$\"…\"`, sao một cái sai một cái đúng?”. Giải thích nào chính xác?",
            options: [
              { t: "`FromSqlRaw` nhận `string` nên giá trị đã bị ghép vào trước khi EF thấy, `ExecuteSqlAsync` nhận `FormattableString` nên tách ra được", ok: true, why: "Kiểu tham số quyết định. Bản an toàn tương ứng để truy vấn là `FromSql($\"…\")` hoặc `FromSqlInterpolated`." },
              { t: "`ExecuteSqlAsync` tự lọc các ký tự nguy hiểm như dấu nháy đơn, còn `FromSqlRaw` thì tin tưởng hoàn toàn vào chuỗi bạn đưa vào", why: "Không có bước lọc nào. Giá trị được gửi thành tham số, tách khỏi câu lệnh." },
              { t: "`FromSqlRaw` chạy câu SELECT nên có thể bị khai thác, còn `ExecuteSqlAsync` chạy INSERT nên kẻ tấn công không đọc được dữ liệu ra ngoài", why: "INSERT ghép chuỗi cũng bị khai thác được. Loại câu lệnh không liên quan." },
              { t: "Cả hai đều có lỗ hổng như nhau, chỉ là bảng SearchLog không chứa thông tin quan trọng nên được xếp mức ưu tiên thấp hơn khi sửa", why: "`ExecuteSqlAsync` với chuỗi nội suy là an toàn, `{q}` được chuyển thành tham số." },
            ],
          },
        ],
        debrief: "Test xanh không nói gì về bảo mật nếu không có test nào đóng vai kẻ tấn công. Khi review, đi theo dữ liệu: giá trị này từ đâu tới, ai kiểm nó, rồi nó đi đâu (SQL, log, response, cookie). Sáu lỗi trên đều lộ ra khi đi theo cách đó.",
      },
    ],
  },
};
