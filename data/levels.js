// Cấp độ, chủ đề và số liệu thị trường.
// Số liệu thu thập bằng Playwright ngày 2026-10-03 từ ITviec, TopCV, VietnamWorks và TopDev (chi tiết và URL trong research.md).
// Lương chỉ lấy từ tin công khai lương; chặng nào ít căn cứ thì ghi rõ số tin.

export const LEVELS = [
  {
    id: "fresher",
    name: "Fresher / Intern",
    years: "0–1 năm",
    salary: "Thực tập tới 4 triệu (chỉ 1 tin công khai lương)",
    expect:
      "Nắm chắc C# cơ bản, OOP, value/reference type, LINQ, async/await căn bản, DI lifetimes, SQL cơ bản.",
    bar: "Giải thích được code chạy ra sao ở mức bộ nhớ, không chỉ thuộc định nghĩa.",
    topics: ["csharp", "linq", "async", "aspnet", "sql"],
  },
  {
    id: "junior",
    name: "Junior",
    years: "1–2 năm",
    salary: "10–22 triệu với 1 năm kinh nghiệm (5 tin); tới 30 triệu với 2 năm",
    expect:
      "Viết Web API ASP.NET Core hoàn chỉnh: middleware, DI, EF Core, JWT, unit test với xUnit/Moq, Git.",
    bar: "Tự phát hiện N+1, dùng đúng HttpClient, hiểu vì sao thứ tự middleware quan trọng.",
    topics: ["aspnet", "efcore", "async", "security", "testing"],
  },
  {
    id: "middle",
    name: "Middle",
    years: "2–4 năm",
    salary: "12–40 triệu, phần lớn 20–40 triệu với 3 năm kinh nghiệm (8 tin)",
    expect:
      "Xử lý concurrency, caching, background job, tối ưu hiệu năng, Docker, CI/CD, thiết kế API idempotent.",
    bar: "Debug được sự cố production: thread pool starvation, memory leak, race condition.",
    topics: ["performance", "efcore", "concurrency", "api", "devops"],
  },
  {
    id: "senior",
    name: "Senior",
    years: "4–7 năm",
    salary: "Đa số thoả thuận; tin công khai: tới 50 triệu (ICSP), 1.000–2.500 USD (VIB)",
    expect:
      "Microservices, distributed systems, cloud (AWS/Azure), resilience, low-latency, mentoring (JD SmartDev, Pixelz, BAN VIEN).",
    bar: "Cân nhắc trade-off có số liệu; thiết kế hệ thống chịu lỗi; review code của người khác.",
    topics: ["distributed", "performance", "efcore", "security", "cloud"],
  },
  {
    id: "lead",
    name: "Tech Lead / Architect",
    years: "8+ năm",
    salary: "Đa số thoả thuận; tin công khai duy nhất: 20–28 triệu (trưởng nhóm C#/WPF)",
    expect:
      "Kiến trúc, platform engineering, DevSecOps, IaC (Terraform), K8s, dẫn dắt team, xử lý incident.",
    bar: "Ra quyết định kỹ thuật gắn với mục tiêu kinh doanh, có lộ trình và rủi ro rõ ràng.",
    topics: ["architecture", "distributed", "leadership", "cloud", "observability"],
  },
];

export const TOPICS = {
  csharp: "C# & CLR",
  linq: "LINQ & Collections",
  async: "Async / Threading",
  aspnet: "ASP.NET Core",
  sql: "SQL",
  efcore: "EF Core & Database",
  security: "Bảo mật (JWT/OAuth2/OIDC)",
  testing: "Testing (xUnit, Moq, TDD)",
  performance: "Hiệu năng & Bộ nhớ",
  concurrency: "Concurrency & Dữ liệu",
  api: "Thiết kế API",
  devops: "Docker / CI/CD",
  distributed: "Microservices & Distributed",
  cloud: "Cloud (Azure/AWS)",
  architecture: "Kiến trúc & System Design",
  leadership: "Lãnh đạo & Quy trình",
  observability: "Observability",
};

export const MARKET = {
  collectedAt: "2026-10-03",
  sources: [
    { name: "ITviec", query: ".NET", jobs: 41 },
    { name: "TopCV", query: "net developer", jobs: 20 },
    { name: "VietnamWorks", query: ".net developer", jobs: 19 },
    { name: "TopDev", query: ".NET", jobs: 12 },
  ],
  // Số tin có dữ liệu tag kỹ năng (mỗi kỹ năng đếm tối đa một lần mỗi tin)
  skillBase: 69,
  skills: [
    [".NET", 49],
    ["C#", 40],
    [".NET Core", 16],
    ["Java", 15],
    ["SQL", 14],
    ["REST / Web API", 12],
    ["JavaScript", 10],
    ["ASP.NET", 10],
    ["SQL Server", 10],
    ["AI / LLM", 8],
    ["Tiếng Anh", 8],
    ["Microservices", 6],
    ["React", 6],
    ["Python", 6],
    ["DevOps", 5],
  ],
  // Lương theo số năm kinh nghiệm yêu cầu, chỉ tính tin .NET công khai lương (VND/tháng)
  salaryByExp: [
    ["Không yêu cầu (thực tập)", "tới 4 triệu", 1],
    ["1 năm", "10–22 triệu", 5],
    ["2 năm", "12–30 triệu", 2],
    ["3 năm", "12–40 triệu", 8],
    ["4 năm", "tới 50 triệu", 1],
    ["5 năm (trưởng nhóm)", "20–28 triệu", 1],
  ],
  publicSalaryJobs: 21,
  insights: [
    "Chỉ 21 trên 92 tin .NET công khai lương; ITviec ẩn lương với cả 41 tin. Mốc 3 năm kinh nghiệm là chỗ lương nhảy rõ nhất: từ 10–22 triệu lên phần lớn 20–40 triệu.",
    "AI đã nằm trong yêu cầu tuyển dụng: KiotViet ghi rõ GitHub Copilot, Cursor, Claude; MISA ghi \"AI-assisted coding\"; HQSOFT tuyển hẳn vị trí \"AI-Augmented Software Engineer\".",
    "15 trên 69 tin có cả tag Java: ngân hàng, tài chính và công ty đa stack thường tuyển \"Java hoặc .NET\".",
    "Fullstack vẫn phổ biến: React, Angular, Vue đi kèm .NET; nhiều tin junior/middle (Pixelz, KiotViet) đã đòi microservices, message queue, Redis.",
  ],
};
