# Nghiên cứu: Thị trường tuyển dụng .NET & câu hỏi phỏng vấn .NET thực tế tại Việt Nam

**Ngày tra cứu:** 2026-10-03 (giờ Việt Nam). Dữ liệu lấy bằng trình duyệt Playwright, chỉ đọc web công khai, không đăng nhập.

**Quy ước chung**
- "Cấp độ" ở ITviec lấy theo **tiêu đề tin** (ITviec không có trường cấp bậc riêng). TopCV, VietnamWorks, TopDev có trường "Cấp bậc" riêng nhưng giá trị thường là "Nhân viên"/"Chuyên viên". Vì vậy cột cấp độ ghi theo tiêu đề, giá trị trường gốc để trong ngoặc.
- "Không ghi" nghĩa là tiêu đề không nêu cấp độ. "Không tìm thấy" nghĩa là trang chi tiết không có số năm kinh nghiệm.
- Lương ghi đúng như tin đăng, không quy đổi.

---

## PHẦN A — Thị trường tuyển dụng

### Tóm tắt nguồn

| Nguồn | URL tìm kiếm | Số tin tìm được | Số tin đã lấy chi tiết | Lương công khai |
|---|---|---|---|---|
| ITviec | https://itviec.com/it-jobs?query=.NET | **41** | 25 | Không. Toàn bộ ghi "Sign in to view salary" |
| TopCV | https://www.topcv.vn/tim-viec-lam-net-developer | **20** | 20 | 15/20 tin |
| VietnamWorks | https://www.vietnamworks.com/viec-lam?q=.net-developer | **19** | 19 | 6/19 tin có con số; 2 tin có giá trị bất thường đã loại, còn 4 tin hợp lệ |
| TopDev | https://topdev.vn/jobs/search?keyword=.NET&page=1 | **12** | 12 | Trường lương ghi "Login to view salary"; 5 tin có con số (AziWorld ghi trong mô tả; 4 tin VNPT-Net ghi trong thẻ tin) |

Ghi chú về độ sạch dữ liệu:
- **TopDev:** từ khóa ".NET" khớp cả 4 tin của "Tổng Công Ty Hạ Tầng Mạng (VNPT-**Net**)" chỉ vì tên công ty. Trong đó Data Analyst và AI Engineer không liên quan .NET. Kiến trúc sư phần mềm và Fullstack có ghi "Java/J2EE hoặc C#" nên liên quan một phần.
- **ITviec, VietnamWorks:** nhiều tin chỉ có .NET là một trong nhiều stack (ví dụ "Java/.Net/Python", Unity, bảo mật ứng dụng).
- **TopCV:** lần đầu lấy trang chi tiết bị Cloudflare trả **HTTP 429** sau khoảng 8 trang. Lấy lại chậm (cách nhau 8 giây) thì được đủ 20/20. 8 tin không có mục "Kỹ năng cần có" do nhà tuyển dụng không khai, nên không có tag.
- **ITviec:** sau khoảng 10 trang chi tiết thì nhận trang rỗng. Lấy lại có giãn cách thì được đủ 25/25.

---

### A1. ITviec — 41 tin (chi tiết 25 tin đầu)

Nguồn danh sách: https://itviec.com/it-jobs?query=.NET (2 trang). Lương: **không có tin nào công khai** (phải đăng nhập). Tag lấy từ thẻ tin, số năm kinh nghiệm lấy từ trang chi tiết.

| # | Tiêu đề | Công ty | Cấp độ | Lương | Kinh nghiệm | Tag/kỹ năng | URL |
|---|---|---|---|---|---|---|---|
| 1 | Full-stack Developer (.NET) | Simpson Strong-Tie Vietnam | Không ghi | Ẩn | 3+ năm | Fullstack, Microservices, JavaScript, AI, .NET | https://itviec.com/it-jobs/full-stack-developer-net-simpson-strong-tie-vietnam-4937 |
| 2 | Senior Full-stack Developer (C#, .NET Core, React) | SmartDev LLC | Senior | Ẩn | 6+ năm (≥2 năm distributed) | Fullstack, Microservices, ReactJS, C#, .NET | https://itviec.com/it-jobs/senior-full-stack-developer-c-net-core-react-smartdev-llc-4209 |
| 3 | Junior/Middle Software Engineer (.NET) | Pixelz | Junior/Middle | Ẩn | 3+ năm | .NET, C#, Cloud, ASP.NET, SQL, English | https://itviec.com/it-jobs/junior-middle-software-engineer-net-pixelz-0347 |
| 4 | Techinical Lead (.Net) | VinSmart Future | Lead | Ẩn | ≥8 năm | .NET, API, CI/CD, AWS, DevOps, Cloud | https://itviec.com/it-jobs/techinical-lead-net-vinsmart-future-2229 |
| 5 | Software Engineer (HTML5, JavaScript/TypeScript, .NET) | Scandinavian Software Park | Không ghi | Ẩn | 5+ năm | HTML, CSS 3, JQuery, Sass, JavaScript, .Net Core | https://itviec.com/it-jobs/software-engineer-html5-javascript-typescript-net-scandinavian-software-park-3545 |
| 6 | .NET Fullstack Developer (C#/ ASP.NET/ SQL) | Nam Thanh Bình | Không ghi | Ẩn | 1–3 năm | C#, Microsoft SQL Server, SQL, ERP, .NET, ASP.NET | https://itviec.com/it-jobs/net-fullstack-developer-c-asp-net-sql-nam-thanh-binh-0223 |
| 7 | Technical Lead (C#, .NET, Azure) | MiTek Vietnam | Lead | Ẩn | 8+ năm (3+ năm lead) | .NET, CI/CD, Kubernetes, C#, Microservices, DevOps | https://itviec.com/it-jobs/technical-lead-c-net-azure-mitek-vietnam-3511 |
| 8 | Quảng Ngãi .NET FullStack Developer (C#, SQL, ReactJS) | CTCP Cowatech Miền Trung | Không ghi | Ẩn | ≥2 năm | .NET, AWS, ReactJS, NodeJS, SQL, C# | https://itviec.com/it-jobs/quang-ngai-net-fullstack-developer-c-sql-reactjs-cong-ty-cp-cowatech-mien-trung-3148 |
| 9 | Software Developer (Java, .NET, JavaScript) | ISV Vietnam | Không ghi | Ẩn | Không tìm thấy | JavaScript, PHP, HTML5, Java, .NET, SQL | https://itviec.com/it-jobs/software-developer-java-net-javascript-isv-vietnam-5456 |
| 10 | FullStack Team Lead (.NET) | PLAYSTUDIOS | Lead | Ẩn | 5+ năm (1+ năm lead) | C#, Leadership, Team Management, English | https://itviec.com/it-jobs/fullstack-team-lead-net-playstudios-1636 |
| 11 | Senior .NET Developer | Ban Vien Corporation | Senior | Ẩn | ≥4 năm (≥1 năm Azure) | .Net Core, CI/CD, Docker, Azure | https://itviec.com/it-jobs/senior-net-developer-ban-vien-corporation-3741 |
| 12 | .Net Developer (Medior/Senior level) | Idealogic | Middle/Senior | Ẩn | 6+ năm | Leadership, GitHub, DevOps, Azure, .NET, Scrum | https://itviec.com/it-jobs/net-developer-medior-senior-level-idealogic-0330 |
| 13 | Senior .NET Core Developer (Microservices, C#, ASP.NET) | VIHAT Technology | Senior | Ẩn | ≥3 năm | .Net Core, Microservices Architecture, ASP.NET, C#, ReactJS, SQL | https://itviec.com/it-jobs/senior-net-core-developer-microservices-c-asp-net-vihat-technology-0928 |
| 14 | Senior/Techlead .NET Developer (C#, OOP, SQL) | Rikkeisoft | Senior/Lead | Ẩn | Senior: từ 7 năm | .NET, API, Oracle, SQL, OOP, C# | https://itviec.com/it-jobs/senior-techlead-net-developer-c-oop-sql-rikkeisoft-4153 |
| 15 | Back End Developer (C#, .NET, SQL) | LG CNS Việt Nam | Không ghi | Ẩn | 1+ năm | SQL, C#, .NET | https://itviec.com/it-jobs/back-end-developer-c-net-sql-lg-cns-viet-nam-4354 |
| 16 | .NET Developer | Công ty TNHH NextEdge | Không ghi | Ẩn | ≥2 năm | .NET, Entity Framework, .Net Core, MVC, JavaScript, English | https://itviec.com/it-jobs/net-developer-cong-ty-tnhh-nextedge-3128 |
| 17 | .NET Developers (English, Mortgage Systems) | Topicus Vietnam | Không ghi | Ẩn | ≥3 năm | .NET, English | https://itviec.com/it-jobs/net-developers-english-mortgage-systems-topicus-vietnam-4929 |
| 18 | Senior Fullstack Engineer (.Net, Angular) | Soxes AG | Senior | Ẩn | 7+ năm | .NET, C#, DevOps, CI/CD, API, Angular | https://itviec.com/it-jobs/senior-fullstack-engineer-net-angular-soxes-ag-0247 |
| 19 | Lead Fullstack Developer (.NET & Angular) | Savills Vietnam | Lead | Ẩn | 4–9 năm | Fullstack, Angular, .NET, ASP.NET, Blazor, SQL | https://itviec.com/it-jobs/lead-fullstack-developer-net-angular-savills-vietnam-0144 |
| 20 | Fullstack Developer (.NET, ReactJS) | TMA Solutions | Không ghi | Ẩn | 2 năm | .NET, SQL, JavaScript, ReactJS, ASP.NET, C# | https://itviec.com/it-jobs/fullstack-developer-net-reactjs-tma-solutions-0219 |
| 21 | AI-Augmented Software Engineer (.NET & AI Agents) | HQSOFT | Không ghi | Ẩn | 2–3 năm | .NET, LLM, Prompt Engineering, C#, AI, SQL | https://itviec.com/it-jobs/ai-augmented-software-engineer-net-ai-agents-hqsoft-4415 |
| 22 | .NET developers for Ifinancial Ltd | Ifinancial VN | Không ghi | Ẩn | ≥5 năm | C language, ASP.NET, .NET | https://itviec.com/it-jobs/net-developers-for-ifinancial-ltd-ifinancial-vn-5422 |
| 23 | Software Engineering Manager (C#, .Net, Azure) | MiTek Vietnam | Manager | Ẩn | ≥8 năm (≥2 năm lead) | Team Management, Leadership, C#, .NET, Agile, English | https://itviec.com/it-jobs/software-engineering-manager-c-net-azure-mitek-vietnam-5320 |
| 24 | Senior .NET Back-end Developer (C#, ASP.NET) | EMCT Company Limited | Senior | Ẩn | Không tìm thấy | .NET, API, Database, ASP.NET, C# | https://itviec.com/it-jobs/senior-net-back-end-developer-c-asp-net-emct-company-limited-0119 |
| 25 | Software Engineer (AI Coding Agent/.Net/Java) | OL Vietnam | Không ghi | Ẩn | ≥3 năm | .NET, Java, PostgreSql, AI, Software Architecture, English | https://itviec.com/it-jobs/software-engineer-ai-coding-agent-net-java-ol-vietnam-2103 |

16 tin còn lại (#26–41, chỉ có tiêu đề) gồm cả tin không thuần .NET: Senior .NET Developer (Creative Force), Senior Backend (.Net, C#, PostgreSQL) (VDCD), Bridge System Engineer (tiếng Nhật), Backend Developer (BIDV Securities), Middle Backend (NestJS), All levels Fullstack Dev (Vietlink), Senior DevOps/Data Engineer (Panasonic), System Engineer, Middle Unity Developer (MiTek), Software Developer Fresher/Junior (Netcompany), Thực tập sinh BA, Thực tập sinh lập trình, Project Manager (Tinh Vân Consulting), Full-stack Developer (Simpson), Project Leader tiếng Nhật (ISV).

---

### A2. TopCV — 20 tin

Nguồn danh sách: https://www.topcv.vn/tim-viec-lam-net-developer (tiêu đề trang: "Tuyển dụng 20 việc làm Net Developer [Update 03/10/2026]"). Số năm kinh nghiệm lấy từ trường "Kinh nghiệm" của tin. Kỹ năng lấy từ mục "Kỹ năng cần có" ở trang chi tiết.

| # | Tiêu đề | Công ty | Cấp độ (trường "Cấp bậc") | Lương | Kinh nghiệm | Kỹ năng cần có | URL |
|---|---|---|---|---|---|---|---|
| 1 | Lập Trình Viên (.NET) | CTCP Tài nguyên Tri thức Việt Năng | Không ghi (Nhân viên) | Thoả thuận | 2 năm | .NET, ASP.NET, C#, SQL Server, Angular, OOP | https://www.topcv.vn/brand/vnresource1209/tuyen-dung/lap-trinh-vien-net-j2303376.html |
| 2 | Back-End Developer (C#, .NET, SQL) | Công ty TNHH LG CNS Việt Nam | Không ghi (Nhân viên) | Thoả thuận | 1 năm | — (không có mục) | https://www.topcv.vn/viec-lam/back-end-developer-c-net-sql/1655990.html |
| 3 | Fullstack Developer (C#, .NET, Vuejs) – Lương Upto 40 Triệu/Tháng | CTCP MISA | Không ghi (Nhân viên) | Tới 40 triệu | 3 năm | — | https://www.topcv.vn/viec-lam/fullstack-developer-c-net-vuejs-luong-upto-40-trieu-thang/2295232.html |
| 4 | Lập Trình Viên .NET (Product, Microservice) | CTCP Công nghệ KiotViet | Không ghi (Nhân viên) | 25 – 40 triệu | 3 năm | Bootstrap, CSS, JQuery, OOP, Redis, SQL Server, Database, AI, Web API, TypeScript, ASP.NET MVC, Design Pattern, Clean code, IIS, C#.NET 4.6, .NET core 8, IoC, HTML5/CSS3, Realtime, Queue Messaging, Front end framework (Angular, React) | https://www.topcv.vn/viec-lam/lap-trinh-vien-net-product-microservice/2307529.html |
| 5 | .NET Developer (Product, Microservices, AI Full Luồng SDLC) | CTCP Công nghệ KiotViet | Không ghi (Nhân viên) | 30 – 40 triệu | 3 năm | C#, MongoDB, NoSQL, PostgreSQL, Redis, SQL, RESTful API, RabbitMQ, Design Patterns, Microservices, Entity Framework, .NET Core, ASP.NET Core, API Gateway, Kafka, Clean code (nên có: GitHub Copilot, Cursor, Claude, AI coding tools) | https://www.topcv.vn/viec-lam/net-developer-product-microservices-ai-full-luong-sdlc/2307682.html |
| 6 | .Net Developer (1-2 Năm Kinh Nghiệm) | CTCP Đầu tư Công nghệ và Thương mại SoftDreams | Không ghi (Nhân viên) | 12 – 18 triệu | 1 năm | .NET | https://www.topcv.vn/viec-lam/net-developer-1-2-nam-kinh-nghiem/2104374.html |
| 7 | Lập Trình Viên .NET (Product, Microservice) | CTCP Công nghệ KiotViet | Không ghi (Nhân viên) | Tới 40 triệu | 3 năm | C#, Git, RESTful API, Entity Framework, Monitoring, Debugging, Dapper, Caching (Redis), AI coding tools, ASP.NET/ASP.NET Core, .NET Core, SQL (MS SQL, PostgreSQL), Database schema design, Performance Optimization, Message Queue (RabbitMQ, Kafka), Design Patterns, Unit Testing, logging | https://www.topcv.vn/viec-lam/lap-trinh-vien-net-product-microservice/2308083.html |
| 8 | Fresher Web Developer (C#, .NET) – (Jetpay, A Member Company Of MISA) | Jetpay (thành viên MISA) | Fresher (Thực tập sinh) | Tới 4 triệu | Không yêu cầu | CSS, HTML, MySQL, OOP, SQL Server, Database (nên có: AI, Angular, React, Vue) | https://www.topcv.vn/brand/misa/tuyen-dung/fresher-web-developer-c-net-jetpay-a-member-company-of-misa-j2306531.html |
| 9 | Senior .Net Developer (C#, Lĩnh Vực Bank/Fintech/Ví Thanh Toán) | CTCP LynkID | Senior (Nhân viên) | Thoả thuận | 5 năm | — | https://www.topcv.vn/viec-lam/senior-net-developer-c-linh-vuc-bank-fintech-vi-thanh-toan/2306080.html |
| 10 | Lập Trình Viên .NET Developer Junior-Middle | Công ty TNHH Giáo dục Edmicro | Junior/Middle (Nhân viên) | 12 – 18 triệu | 3 năm | — | https://www.topcv.vn/viec-lam/lap-trinh-vien-net-developer-junior-middle/2303426.html |
| 11 | Lập Trình Viên .NET (Thu Nhập Up To 16 Triệu/Tháng) Tại Hà Nội | CTCP Tư vấn Quản trị Doanh nghiệp Tinh Vân | Không ghi (Nhân viên) | 12 – 16 triệu | 2 năm | — | https://www.topcv.vn/viec-lam/lap-trinh-vien-net-thu-nhap-up-to-16-trieu-thang-tai-ha-noi/2303711.html |
| 12 | Lập Trình Viên .Net | Công ty TNHH Công nghệ ezCloud Toàn Cầu | Không ghi (Nhân viên) | 10 – 15 triệu | 1 năm | .NET, ASP.NET, Làm việc nhóm, Tư duy logic, Lập trình | https://www.topcv.vn/viec-lam/lap-trinh-vien-net/1962115.html |
| 13 | Lập Trình Viên Web (C#, .Net) [Junior] | CTCP MISA | Junior (Nhân viên) | Tới 30 triệu | 2 năm | .NET, VueJS, C# .NET, AI-assisted coding | https://www.topcv.vn/viec-lam/lap-trinh-vien-web-c-net-junior/2300266.html |
| 14 | Lập Trình Viên .Net Thu Nhập 10 – 20 Triệu | CTCP Phát triển ERP Việt Nam | Không ghi (Nhân viên) | 10 – 20 triệu | 1 năm | .NET, C# | https://www.topcv.vn/viec-lam/lap-trinh-vien-net-thu-nhap-10-20-trieu/2055921.html |
| 15 | Lập Trình Viên .NET (Product, Microservices) | CTCP Công nghệ KiotViet | Không ghi (Nhân viên) | 20 – 40 triệu | 3 năm | (giống tin #4) | https://www.topcv.vn/viec-lam/lap-trinh-vien-net-product-microservices/2294462.html |
| 16 | Trưởng Nhóm C#/.NET/WPF (Tiếng Anh) | CTCP Công nghệ Phần mềm Tinh Vân | Lead (Trưởng nhóm) | 20 – 28 triệu | 5 năm | — (tag phụ: TOEIC 750/800, IELTS 6.5/7.0) | https://www.topcv.vn/viec-lam/truong-nhom-c-net-wpf-tieng-anh/2308949.html |
| 17 | Lập Trình Viên.NET | CN Giải pháp Công nghệ TRE – CTCP Đầu tư và Thương mại TNG | Không ghi (Nhân viên) | 14 – 22 triệu | 1 năm | ASP.NET, C#, .NET Framework | https://www.topcv.vn/viec-lam/lap-trinh-vien-net/1514258.html |
| 18 | Lập Trình Viên .NET DEVELOPER (C#, ASP.NET) | Công ty TNHH W2Solution Việt Nam | Không ghi (Nhân viên) | Thoả thuận | 1 năm | C#, CSS, HTML, SQL, JavaScript | https://www.topcv.vn/viec-lam/lap-trinh-vien-net-developer-c-asp-net/2289062.html |
| 19 | Software Developer (C#, .Net, Reactjs) | CTCP Phần mềm Softmart | Không ghi (Nhân viên) | 10 – 17 triệu | 1 năm | — | https://www.topcv.vn/viec-lam/software-developer-c-net-reactjs/2289228.html |
| 20 | .NET Developer (Senior) | Công ty TNHH Công nghệ VIHAT | Senior (Nhân viên) | Thoả thuận | 3 năm | C#, .NET Framework/.NET Core, SQL Server hoặc RDBMS khác, ASP.NET (MVC, Web API, Razor Pages), EF Core hoặc ADO.NET | https://www.topcv.vn/viec-lam/net-developer-senior/1575579.html |

Lưu ý: KiotViet chiếm 4/20 tin. Tin #8 "Tới 4 triệu" thực chất là vị trí thực tập (trường Cấp bậc = Thực tập sinh).

---

### A3. VietnamWorks — 19 tin

Nguồn danh sách: https://www.vietnamworks.com/viec-lam?q=.net-developer (trang ghi "19 việc làm ".net developer" phù hợp"). Kinh nghiệm lấy từ trường "Số năm kinh nghiệm tối thiểu", kèm số năm ghi trong mô tả nếu khác. Kỹ năng lấy từ mục "Kỹ năng" ở trang chi tiết (tối đa 5).

| # | Tiêu đề | Công ty | Cấp độ (trường "Cấp bậc") | Lương | Kinh nghiệm | Kỹ năng | URL |
|---|---|---|---|---|---|---|---|
| 1 | Chuyên Viên Bảo Mật Ứng Dụng ⚠ không phải dev .NET | CTCP Chứng khoán Agribank | Không ghi (Nhân viên) | Thương lượng | Không yêu cầu | An Toàn Thông Tin, CNTT, PHP, .NET, Python | https://www.vietnamworks.com/chuyen-vien-bao-mat-ung-dung-1789984173543951704-2109557-jv |
| 2 | Senior Software Engineer (Java/python/Go) ⚠ .NET phụ | CTCP VinSmart Future | Senior (Nhân viên) | Thương lượng | 4 năm | Java/.Net/Python | https://www.vietnamworks.com/senior-software-engineer-java-python-go-1789973147590526172-2109463-jv |
| 3 | Senior/Tech-lead Full-stack | VMO – An ALTEN Company | Senior/Lead (Nhân viên) | Thương lượng | 5 năm (mô tả: 5–7 năm) | .NET Core, TypeScript, Event-driven architecture, Infrastructure-As-Code, Communication skills | https://www.vietnamworks.com/senior-tech-lead-full-stack-1790232928320638265-2111235-jv |
| 4 | Leader IT – Dùng CNTT Để Cải Tiến Công Việc Các Phòng Ban | Tohoku Pioneer Vietnam | Lead (Nhân viên) | Thương lượng | 3 năm | CSDL Non-SQL, .Net, Java programming, SQL programming, CNTT | https://www.vietnamworks.com/leader-it-dung-cntt-de-cai-tien-cong-viec-cac-phong-ban-copy-1789015571159830645-2105396-jv |
| 5 | NET Development Engineer (Chinese Speaking) | Công ty TNHH Soonest Express (Vietnam) | Không ghi (Nhân viên) | **$1,000–2,000/tháng** | 2 năm (mô tả: 2–3 năm) | .NET, C#, .Net Core, jQuery, Tiếng Trung giao tiếp | https://www.vietnamworks.com/net-development-engineer-chinese-speaking-usd-1-000-2-000-1790764673491265011-2114144-jv |
| 6 | Kỹ Sư Phần Mềm – Làm Việc Tại Bắc Ninh | Cresyn Hà Nội – Nhà máy Bắc Ninh | Không ghi (Nhân viên) | Thương lượng | Không yêu cầu | C++, C#, Java, .NET, Lập trình | https://www.vietnamworks.com/ky-su-phan-mem-software-engineering-lam-viec-tai-bac-ninh-1790579873405751225-2112490-jv |
| 7 | Middle Unity Developer ⚠ Unity | MiTek Việt Nam | Middle (Nhân viên) | Thương lượng | 2 năm (mô tả: 3+ năm) | Anh văn B1, C#, .Net | https://www.vietnamworks.com/middle-unity-developer--2106644-jv |
| 8 | Kỹ Sư Lập Trình (Xử Lý Hình Ảnh) ⚠ chủ yếu Python | Asahi Intecc Hanoi | Không ghi (Nhân viên) | Thương lượng | 2 năm | Xử lý ảnh, Python, Python Backend, .NET Development, .NET Core | https://www.vietnamworks.com/ky-su-lap-trinh-xu-ly-hinh-anh-2103796-jv |
| 9 | Senior Software Engineer | Home Credit Vietnam | Senior (Nhân viên) | Hiển thị "$ 1-1 /tháng" ⚠ bất thường, không dùng | Không hiển thị (mô tả: ≥5 năm) | English, Java, .Net, Python, JavaScript | https://www.vietnamworks.com/senior-software-engineer--2107852-jv |
| 10 | CG Phát Triển Giải Pháp CNTT – ID9280 | VPBank | Không ghi (Nhân viên) | Hiển thị "$ 500-500 /tháng" ⚠ bất thường, không dùng | 10 năm | Java, C#, Lập trình Backend, Restful Api, .NET Core | https://www.vietnamworks.com/cg-phat-trien-giai-phap-cntt-id9280-2107660-jv |
| 11 | C#.net Senior Developer (Also Open for Middle and Junior Dev) | CTCP ICSP Việt Nam | Senior (mở cả Middle/Junior) (Nhân viên) | **Tới 50 triệu/tháng** | 4 năm | C#, Agile Scrum, .Net, Automated Unit Testing, SQL Server | https://www.vietnamworks.com/c-sharp-net-senior-developer-also-open-for-middle-and-junior-dev--2113205-jv |
| 12 | Chuyên Gia/Chuyên Viên Cao Cấp Phát Triển Giải Pháp (Java, .NET, Golang, SQL, Azure) | Ngân hàng TMCP Quốc tế (VIB) | Senior/Expert (Nhân viên) | **$1,000–2,500/tháng** | 1 năm (mô tả: 7 năm Chuyên gia / 5 năm CV cao cấp / 3 năm Chuyên viên) | Java, .Net, Golang, Java Spring Boot, C# (.NET Core) | https://www.vietnamworks.com/chuyen-gia-chuyen-vien-cao-cap-phat-trien-giai-phap-java-net-golang-developer-sql-azure-2106177-jv |
| 13 | Technical Lead | RT Holdings | Lead (Trưởng phòng) | Thương lượng | Không hiển thị (mô tả: 5–7 năm) | Technical Lead, JavaScript, Java, C#, .NET | https://www.vietnamworks.com/technical-lead--2097837-jv |
| 14 | Scrum Master/ Dotnet Developer | iDeaLogic | Không ghi (Nhân viên) | Thương lượng | 5 năm (mô tả: 6+ năm) | Devops, Azure, .Net, Scrum Master | https://www.vietnamworks.com/scrum-master-dotnet-developer-2111777-jv |
| 15 | Backend .NET Developer (Microservices) | CTCP Tư vấn Global Care | Không ghi (Nhân viên) | **20–35 triệu/tháng** | 3 năm | .Net, Restful Api, Software Engineering, Backend developer, ASP.NET Core | https://www.vietnamworks.com/backend-net-developer-microservices-1789893375602298305-2109245-jv |
| 16 | Kỹ Sư Công Nghệ Thông Tin – Nam/nữ IT | Công ty TNHH Taishodo Việt Nam | Không ghi (Nhân viên) | Thương lượng | Không yêu cầu | CNTT, .Net, Trí tuệ nhân tạo, Windows Forms, WP… (bị cắt) | https://www.vietnamworks.com/ky-su-cong-nghe-thong-tin-namnu-it-2106547-jv |
| 17 | Lập Trình Viên | Công ty TNHH Thiết bị Minh Tâm (Mitalab) | Không ghi (Nhân viên) | Thương lượng | 1 năm (mô tả: từ 3 năm) | C#, .NET, JavaScript, Front End, Backend | https://www.vietnamworks.com/lap-trinh-vien--2103825-jv |
| 18 | Fullstack Engineer (.NET, Angular) | CTCP Tập đoàn Masan | Không ghi (Nhân viên) | Thương lượng | 3 năm (mô tả: 3–6 năm) | C# .Net Framework, Restful Api, Micro-Services Design, SQL Server, Agile Scrum | https://www.vietnamworks.com/fullstack-engineer-net-angular-2090514-jv |
| 19 | Software Developer (Fresher and Junior) | Netcompany | Fresher/Junior (Nhân viên) | Thương lượng | Không yêu cầu | Java, .NET, Data Modeling, Software Programming, Phát triển phần mềm | https://www.vietnamworks.com/software-developer-fresher-and-junior--2108380-jv |

---

### A4. TopDev — 12 tin

Nguồn: https://topdev.vn/jobs/search?keyword=.NET&page=1 (tiêu đề trang: "Recruiting 12 .NET positions…"). Ghi chú: đường dẫn https://topdev.vn/viec-lam-it/.net-kt trả **403 Forbidden**, còn tham số `?keyword=` trên `/viec-lam-it` bị bỏ qua. Phải gõ từ khóa vào ô tìm kiếm mới ra kết quả đúng. Ở thẻ tin, lương ghi "Login to view salary"; lương trong bảng dưới đây là con số ghi trong thẻ tin hoặc trong phần mô tả.

| # | Tiêu đề | Công ty | Cấp độ (trường TopDev) | Lương | Kinh nghiệm | Tag | URL |
|---|---|---|---|---|---|---|---|
| 1 | Back End Developer (.NET/C#) | FPT IS | Không ghi (Chuyên viên cấp cao, Chuyên viên) | Ẩn | Từ 3 năm | C#, .NET, .NET Core | https://topdev.vn/detail-jobs/back-end-developer-net-c-fpt-is-2131507 |
| 2 | Backend Developer – .NET (Junior) | Saramin's Client | Junior | Ẩn | 1–2 năm | C#, .NET, Back-End | https://topdev.vn/detail-jobs/backend-developer-net-junior-saramin-s-client-2130224 |
| 3 | [HN] Lập Trình Viên Back-end .NET (2+ YOE) | Công ty TNHH Hóa đơn Điện tử M-Invoice | Không ghi (Chuyên viên) | Ẩn | ≥2 năm | C#, .NET, ASP.NET Core | https://topdev.vn/detail-jobs/hn-lap-trinh-vien-back-end-net-2-yoe-cong-ty-tnhh-hoa-don-dien-tu-m-invoice-2129160 |
| 4 | BACKEND DEVELOPER (.NET CORE) – MIDDLE/SENIOR | Công ty TNHH AziWorld | Middle/Senior | **15–22 triệu/tháng** (ghi trong mô tả) | ≥3 năm | C#, .NET Core, ASP.NET Core | https://topdev.vn/detail-jobs/backend-developer-net-core-middle-senior-cong-ty-tnhh-aziworld-2129395 |
| 5 | [Hà Nội] Fullstack Developer (C#, .NET, Vuejs) | MISA Software | Không ghi (Chuyên viên cấp cao) | Ẩn | 3–4 năm | C#, .NET, VueJS | https://topdev.vn/detail-jobs/ha-noi-fullstack-developer-c-net-vuejs-misa-software-2134288 |
| 6 | [Hà Nội] Lập trình viên Web (C#, .Net) | MISA Software | Không ghi (Chuyên viên) | Ẩn | ≥2 năm | C#, .NET, SQL Server | https://topdev.vn/detail-jobs/ha-noi-lap-trinh-vien-web-c-net-misa-software-2134290 |
| 7 | Kiến Trúc Sư Phần Mềm (SA) ⚠ khớp do tên "VNPT-Net"; có ghi "Java/J2EE hoặc C#" | VNPT-Net | Không ghi (Chuyên viên) | 550–600 triệu/năm (ghi trong thẻ tin) | ≥1 năm với Java/J2EE hoặc C# (thẻ tin ghi "2 years") | J2EE, Java, JavaScript, +4 | https://topdev.vn/detail-jobs/kien-truc-su-phan-mem-sa-tong-cong-ty-ha-tang-mang-vnpt-net-2135254 |
| 8 | Kỹ sư lập trình (Dev) – Fullstack Developer ⚠ khớp do tên; có C# | VNPT-Net | Không ghi (Chuyên viên) | 400–650 triệu/năm (ghi trong thẻ tin) | ≥2 năm | J2EE, Java, C#, +4 | https://topdev.vn/detail-jobs/ky-su-lap-trinh-dev-fullstack-developer-tong-cong-ty-ha-tang-mang-vnpt-net-2128231 |
| 9 | Chuyên viên phân tích dữ liệu – Data Analyst ⚠ không liên quan .NET | VNPT-Net | Không ghi (Chuyên viên) | 400–650 triệu/năm | 2 năm (thẻ tin) | SQL, Python, Data Analytics | https://topdev.vn/detail-jobs/chuyen-vien-phan-tich-du-lieu-data-analyst-tong-cong-ty-ha-tang-mang-vnpt-net-2128234 |
| 10 | Kỹ sư tích hợp AI – AI Engineer ⚠ không liên quan .NET | VNPT-Net | Không ghi (Chuyên viên) | 800 triệu–1 tỷ/năm | 2 năm (thẻ tin) | Linux, Java, Python | https://topdev.vn/detail-jobs/ky-su-tich-hop-ai-ai-engineer-tong-cong-ty-ha-tang-mang-vnpt-net-2128238 |
| 11 | Chuyên viên cao cấp Phát triển Hệ thống | AEON Finance | Không ghi (CV cao cấp) | Ẩn | ≥1 năm | Java, .NET, NoSQL | https://topdev.vn/detail-jobs/chuyen-vien-cao-cap-phat-trien-he-thong-aeon-finance-2136004 |
| 12 | Chuyên viên Phát triển Hệ thống | AEON Finance | Không ghi (Chuyên viên) | Ẩn | ≥1 năm | Java, .NET, NoSQL | https://topdev.vn/detail-jobs/chuyen-vien-phat-trien-he-thong-aeon-finance-2136022 |

---

### A5. Bảng tổng hợp

#### (1) Tần suất kỹ năng trên toàn bộ tin

**Căn cứ:** 69 tin có dữ liệu tag/kỹ năng (ITviec 25, TopCV 13, VietnamWorks 19, TopDev 12). 7 tin TopCV không có mục "Kỹ năng cần có" nên không tính. Mỗi kỹ năng đếm tối đa 1 lần cho mỗi tin. Các tên đồng nghĩa được gộp: ".Net/.NET" → .NET; "Web API/RESTful API/API" → REST/Web API; "Microsoft SQL Server/SQL Server" → SQL Server; "ReactJS/React" → React; "English/Anh văn B1" → Tiếng Anh; "AI/LLM/Prompt Engineering/AI coding tools" → AI/LLM; "Microservices/Microservices Architecture/Micro-Services Design" → Microservices. Mục "Front end framework (Angular, React)" của KiotViet được tách thành Angular và React.

Lưu ý: tag mỗi nguồn có độ chi tiết khác nhau. ITviec, VietnamWorks, TopDev giới hạn 3–6 tag mỗi tin; TopCV có tin tới 20+ kỹ năng. Bảng này phản ánh **tag nhà tuyển dụng gắn**, không phải toàn bộ yêu cầu trong mô tả.

| Kỹ năng | Số tin | Tỷ lệ (/69) |
|---|---|---|
| .NET | 49 | 71% |
| C# | 40 | 58% |
| .NET Core | 16 | 23% |
| Java | 15 | 22% |
| SQL | 14 | 20% |
| REST/Web API | 12 | 17% |
| JavaScript | 10 | 14% |
| ASP.NET | 10 | 14% |
| SQL Server | 10 | 14% |
| AI/LLM | 8 | 12% |
| Tiếng Anh | 8 | 12% |
| Microservices | 6 | 9% |
| React | 6 | 9% |
| HTML | 6 | 9% |
| Python | 6 | 9% |
| DevOps | 5 | 7% |
| CSS | 5 | 7% |
| Agile/Scrum | 5 | 7% |
| OOP | 5 | 7% |
| Angular | 5 | 7% |
| ASP.NET Core | 5 | 7% |
| CI/CD | 4 | 6% |
| jQuery | 4 | 6% |
| Entity Framework | 4 | 6% |
| ASP.NET MVC | 4 | 6% |
| Database | 4 | 6% |
| Redis | 4 | 6% |
| Design Patterns | 4 | 6% |
| NoSQL | 4 | 6% |
| Azure | 3 | 4% |
| PostgreSQL | 3 | 4% |
| TypeScript | 3 | 4% |
| Clean code | 3 | 4% |
| .NET Framework | 3 | 4% |
| Fullstack | 3 | 4% |
| Leadership | 3 | 4% |

Kỹ năng xuất hiện dưới 3 tin không đưa vào bảng (ví dụ AWS, Docker, Kubernetes, RabbitMQ, Kafka, MongoDB, Blazor, WPF, Unit Test).

Java xuất hiện ở 15/69 tin cho thấy nhiều tin tuyển "Java hoặc .NET" hoặc đa stack (ngân hàng, AEON Finance, VNPT-Net, Netcompany).

#### (2) Khoảng lương theo cấp độ (chỉ tin có lương công khai)

**Căn cứ:** 24 tin có con số lương hợp lệ. Gồm TopCV 15, VietnamWorks 4 (đã loại thêm 2 tin có giá trị bất thường "$1-1" và "$500-500"), TopDev 5 (AziWorld và 4 tin VNPT-Net). ITviec: 0 tin. Bảng dưới chỉ tính **21 tin liên quan .NET**, không tính 3 tin VNPT-Net: Data Analyst, AI Engineer, Kiến trúc sư phần mềm (Java là chính).

Đơn vị: triệu VND/tháng, trừ khi ghi khác. "Tới X" nghĩa là tin chỉ ghi mức trần.

| Cấp độ | Số tin | Khoảng lương | Các tin làm căn cứ |
|---|---|---|---|
| Fresher/Thực tập | 1 | Tới 4 | TopCV #8 Jetpay/MISA |
| Junior | 1 | Tới 30 | TopCV #13 MISA |
| Junior/Middle | 1 | 12–18 | TopCV #10 Edmicro |
| Middle/Senior | 1 | 15–22 | TopDev #4 AziWorld |
| Senior | 2 | Tới 50 (VND); $1,000–2,500 (USD) | VNW #11 ICSP (Senior, mở cả Middle/Junior); VNW #12 VIB (Chuyên gia/CV cao cấp) |
| Lead | 1 | 20–28 | TopCV #16 Tinh Vân (Trưởng nhóm C#/WPF) |
| Không ghi cấp độ | 14 | 10–40 (VND/tháng, 12 tin); $1,000–2,000/tháng (USD, 1 tin); 400–650 triệu/năm (1 tin) | TopCV #3, #4, #5, #6, #7, #11, #12, #14, #15, #17, #19; VNW #15 Global Care; VNW #5 Soonest (USD); TopDev #8 VNPT-Net Fullstack (lương năm) |

Chi tiết 12 tin VND/tháng trong nhóm "Không ghi cấp độ": MISA tới 40; KiotViet 25–40, 30–40, tới 40, 20–40; SoftDreams 12–18; Tinh Vân Consulting 12–16; ezCloud 10–15; ERP Việt Nam 10–20; TRE/TNG 14–22; Softmart 10–17; Global Care 20–35. Khoảng chung là 10–40.

Cấp độ chỉ có 1–2 tin làm căn cứ thì **không đủ để kết luận mặt bằng**. Vì cột cấp độ có quá nhiều tin "không ghi", bảng dưới đây (cùng tập tin VND/tháng) chia theo **số năm kinh nghiệm yêu cầu**, đây là chiều phân loại đầy đủ hơn:

| Kinh nghiệm yêu cầu | Số tin | Khoảng (triệu VND/tháng) | Tin |
|---|---|---|---|
| Không yêu cầu | 1 | Tới 4 | Jetpay (thực tập) |
| 1 năm | 5 | 10–22 | SoftDreams 12–18, ezCloud 10–15, ERP VN 10–20, TRE/TNG 14–22, Softmart 10–17 |
| 2 năm | 2 | 12–30 | Tinh Vân Consulting 12–16, MISA Junior tới 30 |
| 3 năm | 8 | 12–40 | MISA tới 40; KiotViet 25–40, 30–40, tới 40, 20–40; Edmicro 12–18; Global Care 20–35; AziWorld 15–22 |
| 4 năm | 1 | Tới 50 | ICSP |
| 5 năm | 1 | 20–28 | Tinh Vân (Trưởng nhóm) |

---

## PHẦN B — Câu hỏi phỏng vấn thực tế

### Tiêu chí chọn
- Chỉ lấy câu mà người viết nói là **thật sự được hỏi** (ứng viên kể lại) hoặc **thật sự dùng để hỏi** (người phỏng vấn tự chia sẻ bộ câu của mình). Hai loại được ghi riêng ở cột "Loại nguồn".
- **Đã loại:** các bài tổng hợp lý thuyết chung kèm đáp án mẫu. Ví dụ https://note8.vn/phong-van/net-developer-4590 (58 câu dạng ".NET là gì", "CTS là gì"), itnavi, topcv/bo-cau-hoi, vieclam24h, guru99, sharpskill.
- **Đã loại:** danh sách trong thread https://voz.vn/t/phong-van-thuc-tap-net-o-dxc.276282/. Người hỏi tự soạn để đoán ("em có tham khảo được như này"), không phải câu được hỏi thật.
- Câu giữ nguyên văn, chỉ sửa lỗi chính tả rõ ràng.

### Tổng hợp nguồn

| Nguồn | Loại nguồn | Cấp độ | Công ty / loại | Số câu |
|---|---|---|---|---|
| [S1] Khang Yang – Top 30 câu Senior .NET | Người phỏng vấn tự chia sẻ bộ câu "hay dùng" | Senior | Không nêu tên; câu hỏi xoay quanh "Client", "khách hàng", "PM", gợi ý bối cảnh làm dự án cho khách | 30 |
| [S2] Khang Yang – Top 20 câu ASP.NET MVC Middle | Người phỏng vấn tự chia sẻ bộ câu "hay dùng" | Junior/Middle | Không nêu tên | 20 |
| [S3] Viblo – "Chia sẻ một số câu hỏi phỏng vấn về SQL Database đã gặp" | Ứng viên kể lại ("đi phỏng vấn ở một vài nơi, phỏng vấn với khách hàng") | Không nêu | Không nêu tên; có vòng phỏng vấn với khách hàng | 17 |
| [S4] note8.vn – FPT Software, mục .NET Developer | Ứng viên ẩn danh kể lại | Không nêu | FPT Software (outsource) | 3 |
| [S5] Voz – thread "[.NET] Topic thảo luận" | Ứng viên kể lại | Không nêu | Không nêu | 2 |

**Tổng: 72 câu nguyên văn.** Cần lưu ý độ lệch: **50/72 câu đến từ một tác giả** (S1+S2, góc nhìn người phỏng vấn, bài viết năm 2018–2019). Phía ứng viên chỉ có 22 câu nguyên văn. Phần lớn chia sẻ của ứng viên trên Voz chỉ nêu **chủ đề** chứ không chép lại câu hỏi; các mục này ở mục B6, không tính vào 72 câu.

---

### B1. Senior .NET — [S1] Khang Yang (người phỏng vấn)

URL: https://vkhangyang.wordpress.com/2019/12/06/top-30-cau-hoi-phong-van-ky-thuat-lap-trinh-vien-net-c-sql-cap-senior-by-khang-yang/

Tác giả viết: "tổng hợp các câu hỏi kỹ thuật Khang hay dùng để có thể đánh giá nhanh khả năng ứng viên vị trí Lập trình viên .NET cấp độ Senior… tuyển cho vị trí Senior Dev phụ trách phần Core/Logic hoặc… dự án mới nhưng requirement chưa rõ ràng".

**Kinh nghiệm thực tế / kỹ thuật**
1. Best practice khi lập trình thao tác với Datetime mà user có nhiều Timezone khác nhau.
2. Chia sẻ 1 kinh nghiệm xử lý với trường hợp dữ liệu và input người dùng đang sử dụng các chuẩn hóa Unicode (normalization form) khác nhau?
3. Chia sẻ 1 kinh nghiệm thực tế đã từng làm với kỹ thuật lock (mutual-exclusion lock) hay tương tự.
4. Chia sẻ 1 kinh nghiệm thực tế đã từng làm với Reflection. Reflection hay dùng ở trường hợp nào?
5. Bạn có best practice gì cho việc lập trình throw/handle Exception không?
6. Chia sẻ 1 kinh nghiệm thực tế đã từng làm dùng Dependency Injection.
7. Chia sẻ 1 kinh nghiệm thực tế đã từng làm dùng Stream.
8. Chia sẻ 1 kinh nghiệm thực tế đã từng làm với Preprocessing #if #else.
9. Chia sẻ 1 mô hình cấu trúc project trên Visual Studio phức tạp nhất bạn đã từng làm?
10. Chia sẻ 1 mô hình triển khai web app phức tạp nhất bạn đã từng làm?
11. Chia sẻ 1 số option khi làm ứng dụng có kết nối với database?
12. Chia sẻ 1 kinh nghiệm thực tế làm với XML hoặc các ứng dụng dựa trên XML?
13. Làm thế nào benchmark khi optimize performance của ứng dụng?
14. Làm thế nào trace bug phát sinh bởi các 3rd party dll?
15. Chia sẻ kinh nghiệm liên quan đến CIL (Common Intermediate Language).
16. Có khác biệt gì giữa việc dùng file Embedded Resource và dùng file Resx?
17. Chia sẻ tình huống phải cài đặt assembly vào GAC (Global Assembly Cache).
18. Chia sẻ 1 kinh nghiệm dùng .NET Standard (hay PCL).
19. Chia sẻ 1 kinh nghiệm xử lý các assembly bị conflict version.

**Tình huống / system design** (ưu tiên)
20. Form trên web app có 2 cascade dropdown list. Sau một thời gian vận hành, Client báo chọn dropdown 1 (vd Product category) thì dropdown 2 (vd Product) load khá lâu; kiểm tra thì lượng Product của một số category rất lớn nên ajax lấy về lâu. Đề xuất giải pháp với Client.
21. Khách hàng cần tích hợp đến 1 web service chỉ cho phép IP nước Mỹ truy cập. Site production của khách nằm bên Mỹ, nhưng team dev ở Việt Nam. Giải pháp là gì?
22. PM nói khách muốn team nhận project A (C#), hiện do công ty khác xây dựng và vận hành. Để tiếp quản và phát triển tiếp, bạn đề xuất quy trình mặt kỹ thuật thế nào? (không chịu trách nhiệm hợp đồng, chi phí)
23. Mới vào công ty, được giao join 1 project .NET với một số ticket maintain & extend feature nhưng source code không có requirement/document. Bạn tiếp cận thế nào để kịp deadline?
24. Trong cuộc họp offline, Client muốn upgrade ứng dụng .NET Framework cũ (vd 2.0) lên version mới nhất và hỏi ý kiến bạn. Bạn đề xuất thế nào?
25. Project gồm nhiều Class library (modularity). Có ticket fix bug của libA.dll. Khi release chỉ release libA.dll hay cần các dll khác, nếu các class library khác không thay đổi? *(câu vặn)*
26. Cần chức năng tự động gửi mail báo cáo dạng Excel đến các Admin User theo lịch. Đề xuất thiết kế kỹ thuật và cách deploy.
27. Project có 1 website public. Client muốn thêm 1 web service cho các desktop app nội bộ kết nối. Đề xuất thiết kế kỹ thuật và cách deploy.
28. Client có 2 project web và muốn User single sign-on. Đề xuất thiết kế kỹ thuật và cách deploy.
29. Client có hệ thống ERP cũ dùng Oracle. Team làm website hiển thị phân tích báo cáo (không cần realtime) cho C-Level. Đề xuất thiết kế kỹ thuật và cách deploy an toàn nhất với team .NET.
30. Client muốn site chịu được 1K concurrent users khi chạy campaign. Đề xuất kế hoạch để trả lời Client.

---

### B2. Junior/Middle ASP.NET — [S2] Khang Yang (người phỏng vấn)

URL: https://vkhangyang.wordpress.com/2018/10/13/top-20-cau-hoi-phong-van-ky-thuat-vi-tri-lap-trinh-vien-asp-net-mvc-cap-middle-by-khang-yang/

Tác giả viết: "tổng hợp các câu hỏi kỹ thuật Khang hay dùng để có thể đánh giá nhanh khả năng ứng viên vị trí Junior/Middle ASP.NET Developer… phỏng vấn nhanh trong 30′–45′". Bản cập nhật 10/2018.

**Web client**
31. Các trường hợp bạn dùng công cụ Inspector trong trình duyệt?
32. HTTP GET vs HTTP POST?
33. Thẻ Form trong HTML dùng để làm gì? Có thể không dùng JavaScript mà vẫn POST/GET được không?
34. Mô tả cách viết style hoặc dùng thư viện frontend để làm lưới sản phẩm 3 cột trên laptop/tablet, 1 cột trên điện thoại.
35. Mô tả ý tưởng xây dựng 1 Grid control hỗ trợ sort theo column bằng thư viện frontend tự chọn, không dùng 3rd party UI component.

**Web server**
36. Mô tả cách xây dựng chức năng load data từ SQL Server lên HTML table dưới View trong ASP.NET MVC.
37. Mô tả cách xây dựng chức năng upload ảnh trong ASP.NET MVC.
38. Xử lý thế nào khi gặp lỗi Circular references (serialize object có quan hệ vòng)?
39. IQueryable vs IEnumerable / Vấn đề Client Evaluation trong Entity Framework.
40. Đề xuất giải pháp xử lý long running process: gửi mail hàng loạt, tổng hợp số liệu, …

**Cơ sở dữ liệu**
41. Trình bày thiết kế table cho cây đa cấp, cần truy xuất nhanh các node cấp dưới (cả trực tiếp và gián tiếp).
42. Trình bày cách làm dữ liệu giả cho 2–3 table phục vụ demo, có thể thường xuyên cập nhật, reset.
43. Làm thế nào biết table hiện tại có phụ thuộc hay bị table/view/SP khác phụ thuộc? Có khi nào không kiểm tra được không?
44. Trình bày cách tối ưu tốc độ thực thi tính năng search ở phía database.
45. Clustered Index vs Non-Clustered Index?

**Tư duy lập trình** (có câu vặn)
46. Có vấn đề gì nếu khi rẽ nhánh trong code mình dùng toàn `if` mà không dùng `else` không? *(câu vặn)*
47. Nhập 1 số thực để tìm trên 1 mảng số thực, trả về số thứ tự trong mảng thì làm thế nào? *(bẫy so sánh số thực)*
48. Viết module quản lý đối tượng có rất nhiều thông tin, thấy khai báo nhiều field mệt nên tạo 1 class duy nhất có attribute_name, attribute_type, attribute_value. Giải pháp này có vấn đề gì? *(câu vặn, mô hình EAV)*
49. Khách cần công cụ: input là file CSV chứa name, age; output là file CSV có thêm cột email. Dữ liệu nằm trong rất nhiều file CSV không theo thứ tự (name, age, email), hầu như không cập nhật, cặp name+age là duy nhất. Nêu ý tưởng lập trình nhanh, chạy nhanh, không cần setup database.
50. Có tập khách hàng tiềm năng, mỗi khách đã ước lượng doanh thu và thời gian bán hàng. Trong 1 tuần, doanh thu lớn nhất đạt được là bao nhiêu? Đồng đội đề xuất chọn khách theo doanh thu từ lớn tới bé, cộng dồn tới khi tổng thời gian vượt 1 tuần thì dừng. Cách này hợp lý không? *(câu vặn: greedy sai, bài toán knapsack)*

---

### B3. SQL/Database (vị trí .NET) — [S3] Viblo (ứng viên)

URL: https://viblo.asia/p/chia-se-mot-so-cau-hoi-phong-van-ve-sql-database-da-gap-0gdJz6mjJz5

Tác giả viết: "Trong quá trình đi làm phỏng vấn ở một vài nơi, phỏng vấn với khách hàng mình gặp một số câu hỏi về SQL database". Bài không nêu tên công ty và cấp độ.

51. Các cách tối ưu SQL query?
52. Bạn có thiết kế database cho dự án không? Cần lưu ý gì khi thiết kế 1 database mới cho dự án?
53. Index là gì? Có mấy loại index? Tại sao phải đánh index? Thuật toán dùng để đánh index ra sao?
54. Trigger là gì?
55. Nếu table có 10 cột đều cần search (trừ cột ID), đánh index tất cả các cột được không? Có nên làm vậy không? *(câu vặn)*
56. Stored procedure là gì? Lợi ích khi dùng stored procedure?
57. Cách debug khi làm việc với stored procedure?
58. Quản lý exception, lỗi khi làm việc với stored procedure, function ra sao?
59. Cách sử dụng transaction trong SQL như thế nào?
60. Khác nhau giữa Partitioning và Sharding?
61. Muốn insert khoảng 1000 records thì làm cách nào?
62. Full-Text Search là gì?
63. Khác nhau giữa UNION và JOIN?
64. ETL là gì? ELT là gì? Khác nhau như thế nào?
65. Cần làm gì khi migrate DB?
66. If you find duplicated record in the source, what will you do?
67. How do you define when or which situation we need to convert from LINQ to raw query/procedure?

---

### B4. FPT Software — [S4] note8.vn (ứng viên ẩn danh)

URL: https://note8.vn/phong-van-dn/cong-ty-tnhh-phan-mem-fpt-11?careerId=4590 (4 báo cáo .NET Developer; 2 báo cáo có ghi câu hỏi)

68. Giới thiệu về công nghệ .NET, MVC, Angular. *(.Net Developer, Hồ Chí Minh, đã nhận offer)*
69. Sự khác biệt giữa IQueryable và IEnumerable. *(.Net Developer, Đà Nẵng, 3 vòng: HR, kỹ thuật, deal lương; đã nhận offer)*
70. SonarQube là gì? *(cùng báo cáo với câu 69)*

Lưu ý: note8 hiển thị ngày "12/04/2029" cho một báo cáo, không hợp lệ. Có thể là lỗi dữ liệu của trang.

---

### B5. Voz — [S5] (ứng viên)

71. Transaction trong hệ thống microservices: một action gọi qua nhiều service con, khi có sự cố làm sao rollback được? (Unit of Work chỉ quản lý được trong một service.) *(system design; người kể: "Hôm trước mình đi pv có hỏi về transaction trong hệ thống microservices")*
    https://voz.vn/t/net-topic-thao-luan-cac-van-de-xoay-quanh-net.298655/post-16472019
72. Em thích làm .NET hay Java? Tại sao? *(câu hỏi động cơ chọn stack)*
    https://voz.vn/t/net-topic-thao-luan-cac-van-de-xoay-quanh-net.298655/post-9652156

---

### B6. Chủ đề được hỏi theo công ty (ứng viên kể, KHÔNG có nguyên văn câu hỏi, không tính vào 72 câu)

| Công ty | Loại | Vị trí / cấp độ | Chủ đề được hỏi (theo lời kể) | URL |
|---|---|---|---|---|
| KiotViet | Product | Lập trình viên .NET (12/2024) | Câu hỏi cơ bản, DI, microservice, NoSQL, chia sẻ dự án cũ, CTDL & giải thuật. Phỏng vấn với techlead, PM, trưởng phòng IT | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-35521432 |
| F88 | Tài chính (product) | .NET Developer Senior (1/2025) | Cơ bản, DI, microservice, NoSQL, dự án cũ, tối ưu hóa code. Kết quả: trượt | (cùng bài trên) |
| HCL | Outsource | Software Engineer .NET (12/2024) | Vòng 1: đọc code và trả lời câu hỏi, full tiếng Anh. Vòng 2 với khách Ấn Độ: SOLID, DI, design pattern | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-35307511 |
| Optimizely | Product | Senior .NET Engineer (12/2024) | Bài test trên coderpad.io; 2,5 tiếng với 3 người: technical về mọi thứ trong CV, cách review code, xử lý tình huống trong team, test tiếng Anh | (cùng bài trên) |
| Creative Force | Product (SaaS) | Software Engineer .NET (6/2024) | Bài test TestGorilla; 1,5 tiếng với Senior Director, trao đổi technical về dự án cũ | (cùng bài trên) |
| Thoughtworks | Tư vấn/outsource | Graduate Software Developer | HackerRank (4 bài); pair programming; tech: NoSQL, Redis, Microservices, .NET dựa trên CV; vòng culture (bốc câu ngẫu nhiên) | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-38713082 |
| VietinBank | Ngân hàng | Junior (.NET) | Chỉ hỏi dự án cũ và công việc cụ thể ở công ty cũ (team phần lớn dùng Java) | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-37335540 |
| NashTech | Outsource | .NET Rookie (fresher) | Vòng cuối: các dự án đã làm, khó khăn và cách vượt qua; câu hỏi kiến thức theo dự án; stack FE của dự án; có bài đọc tiếng Anh | https://voz.vn/t/phong-van-net-rookie-tai-nashtech.1069515/ |
| FPT Software | Outsource | Intern .NET Developer (2017) | Câu hỏi dựa trên project và design patterns; coding test (bài tính toán chuỗi, bài chia hết); hội thoại tiếng Anh ("strength and weak points", "dream/plan") | https://progtips4devs.wixsite.com/masterinterviewees/single-post/2017/02/27/ph%E1%BB%8Fng-v%E1%BA%A5n-net-developer-t%E1%BA%A1i-fpt |
| Không nêu | — | Không nêu (người chuyển ngành, khai 3 năm kinh nghiệm) | "OOP, SOLID, Rest API, EF, DB, DI, C# cơ bản… & cả frontend" | https://voz.vn/t/net-topic-thao-luan-cac-van-de-xoay-quanh-net.298655/post-16464560 |
| Không nêu | — | Không nêu | Một ứng viên nhận xét: phỏng vấn .NET "hỏi cực sâu về entity ORM" | https://voz.vn/t/net-topic-thao-luan-cac-van-de-xoay-quanh-net.298655/post-40947442 |

---

## Nguồn không lấy được / hạn chế

| Nguồn | Tình trạng |
|---|---|
| ITviec – lương | Ẩn sau đăng nhập ("Sign in to view salary") với cả 41 tin |
| TopDev – lương ở thẻ tin | Ẩn sau đăng nhập ("Login to view salary"); chỉ có lương khi nhà tuyển dụng tự ghi trong mô tả |
| TopDev – URL `/viec-lam-it/.net-kt` | HTTP 403 Forbidden |
| TopCV – trang chi tiết | Lần đầu bị Cloudflare chặn (HTTP 429); lấy lại chậm thì được đủ |
| Google Search | CAPTCHA (HTTP 429, trang /sorry); đã chuyển sang DuckDuckGo |
| WebSearch (công cụ tìm kiếm của Claude) | Chỉ tìm được nguồn ở Mỹ; kết quả tiếng Việt kém, không dùng |
| Reddit (r/vozforums: "Xin kinh nghiệm phỏng vấn Netcompany cho software…") | Màn hình "Prove your humanity"; old.reddit.com yêu cầu đăng nhập. **Không đọc được** |
| Glassdoor (Netcompany Vietnam Interview Questions) | Cloudflare chặn ("Help Us Protect Glassdoor"). **Không đọc được** |
| Facebook group "ASP.NET Core Việt Nam" và group hỏi về phỏng vấn .NET fresher ở Netcompany | Cần đăng nhập ("This content isn't available"). **Không đọc được** |
| voz.party ("Câu hỏi phỏng vấn .NET dev") | Cloudflare chặn. **Không đọc được** |
| Blog công ty / ITviec blog / TopDev blog | Các bài tìm được đều là tổng hợp lý thuyết chung, không phải câu được hỏi thật, nên đã loại |
| Voz (thread FPT Senior .NET, Fsoft Đà Nẵng Dev1, Sotatek Middle .NET, Long Châu, FPT Retail) | Đọc được nhưng không có câu hỏi cụ thể nào (chỉ có người hỏi, hoặc câu trả lời chung chung) |

---

## PHẦN C — Câu hỏi phỏng vấn Tech Lead / Architect

**Ngày tra cứu:** 2026-10-03. Chỉ dùng nguồn công khai, không đăng nhập. Tiêu chí giống Phần B: chỉ lấy câu người viết nói **thật sự được hỏi** hoặc **thật sự dùng để hỏi**, loại bài tổng hợp lý thuyết chung.

### Kết quả tóm tắt (đọc trước)

- **Không đạt mục tiêu 15–30 câu cho đúng vị trí Tech Lead / Solution Architect / Engineering Manager.** Trong toàn bộ nguồn công khai đọc được, **không có bài nào** mà ứng viên ứng tuyển vị trí Tech Lead/SA/EM chép lại câu hỏi cụ thể. Các bài liên quan đúng vị trí chỉ mô tả hình thức phỏng vấn (mục C3).
- Phần thay thế gần nhất: **19 câu** do **tech lead, engineering manager, hiring manager hoặc head of engineering** hỏi ứng viên **Senior**, hoặc hỏi ứng viên **từng làm leader** (mục C1, C2). Đây là câu hỏi ở vòng "lead/manager" chứ **không phải** phỏng vấn cho vị trí lead. Dùng làm tư liệu thì cần ghi rõ điều này.
- Tất cả 19 câu đều từ **ứng viên kể lại trên Voz**. Đa số là **lời diễn đạt lại của người kể** ("hỏi về…"), không phải nguyên văn từng chữ của người phỏng vấn; tôi giữ nguyên cách viết của người kể.
- Liên quan: Phần B mục **B1, câu 20–30** (Khang Yang, người phỏng vấn, vị trí Senior .NET) là các câu tình huống làm việc với Client/PM, tiếp quản dự án, đề xuất kiến trúc và cách deploy. Đây vẫn là nguồn sát vai trò lead nhất mà tôi tìm được. Không chép lại ở đây để tránh trùng.

### C1. Câu hỏi về lãnh đạo, con người, xung đột (vòng manager/tech lead, vị trí Senior)

| # | Câu hỏi (theo lời người kể) | Vị trí ứng tuyển | Ai hỏi | Công ty / loại | Loại nguồn | URL |
|---|---|---|---|---|---|---|
| 1 | Kể về trường hợp bạn leading để resolve 1 problem nào đó. | SSE (Senior Software Engineer) | Manager | Go1 (product, nước ngoài) | Ứng viên | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-22638293 |
| 2 | Bạn đã làm việc với các team across country chưa? Làm sao để giao tiếp giữa các team và đưa tới kết quả công việc tốt? | Sr iOS Engineer | Head of Engineering | Rakuten (product, Nhật) | Ứng viên | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-22789323 |
| 3 | Các khó khăn nhất về kỹ thuật mà em gặp phải? | Software Engineer Backend, Financial | Hiring Manager | "G\*\*\*" (người kể giấu tên; vòng system design có người "làm ở Grab Ấn") | Ứng viên | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-34146033 |
| 4 | Đã bao giờ bất đồng quan điểm với sếp chưa? | (như trên) | Hiring Manager | (như trên) | Ứng viên | (như trên) |
| 5 | Cách giải quyết conflict trong team, conflict với manager. | Senior DevOps Engineer | Hiring Manager | KMS Healthcare (product, healthcare) | Ứng viên | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-42622271 |
| 6 | Conflict giữa các member giải quyết sao? | Không nêu (ứng viên có kinh nghiệm leader; bị "hỏi xoáy vào kinh nghiệm leader") | HR | Không nêu | Ứng viên | https://voz.vn/t/thao-luan-hoi-anh-em-vozer-that-nghiep-va-dang-tim-viec.1234223/post-42556012 |
| 7 | Lý do bị layoff? | Senior (ứng viên từng là Leader) | Tech Lead | Không nêu | Ứng viên | https://voz.vn/t/thao-luan-hoi-anh-em-vozer-that-nghiep-va-dang-tim-viec.1234223/post-42556446 |
| 8 | Nhiệm vụ, cống hiến, cách quản lý/review khi làm Leader ở công ty cũ? | (như trên) | Tech Lead | Không nêu | Ứng viên | (như trên) |
| 9 | Các vấn đề đã giải quyết (khi làm Leader)? | (như trên) | Tech Lead | Không nêu | Ứng viên | (như trên) |
| 10 | Lý do không giải quyết hay bỏ qua những issues mà mình nói? *(câu vặn)* | (như trên) | Tech Lead | Không nêu | Ứng viên | (như trên) |
| 11 | Bài toán khó nhất đã làm với mỗi công việc? | "T6" (5 năm kinh nghiệm; vòng duy nhất với team lead) | Team Lead | "V\*F" (người kể giấu tên) | Ứng viên | https://voz.vn/t/thread-tong-hop-chia-se-ve-muc-luong-tai-cac-cong-ty-part-2.515355/post-43347785 |
| 12 | Kinh nghiệm tradeoff giữa các solution; style làm việc của team trước. | Software Engineer (Go) | Manager | Qualgo Technologies (startup) | Ứng viên | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-40645978 |

### C2. Câu hỏi kiến trúc / system design (vòng tech lead/manager, vị trí Senior hoặc không nêu)

| # | Câu hỏi (theo lời người kể) | Vị trí ứng tuyển | Ai hỏi | Công ty / loại | Loại nguồn | URL |
|---|---|---|---|---|---|---|
| 13 | System design bài toán hiện tại của team. | "T6" (5 năm kinh nghiệm) | Team Lead | "V\*F" | Ứng viên | https://voz.vn/t/thread-tong-hop-chia-se-ve-muc-luong-tai-cac-cong-ty-part-2.515355/post-43347785 |
| 14 | System mà bạn đã thiết kế? Trình bày system, trả lời câu hỏi liên quan đến hệ thống. | Software Engineer Backend, Financial | 3 Senior (vòng System Design) | "G\*\*\*" | Ứng viên | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-34146033 |
| 15 | Thiết kế hệ thống ví điện tử cho phép người dùng nạp và rút tiền, kiểm tra số dư. | (như trên) | (như trên) | (như trên) | Ứng viên | (như trên) |
| 16 | Design Feature Flags: thiết kế các flag để tắt/bật feature trên 1 tập users nhất định, tối ưu performance. Thiết kế DB ra sao, chọn SQL hay NoSQL, tại sao? | Không nêu | 1 Lead + 1 Senior | Ninja Van (logistics, product) | Ứng viên | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-22629633 |
| 17 | Why microservices? Distributed locking; microservices communication patterns. | (Senior) Software Engineer, Backend | Tech Lead người Hàn (qua phiên dịch) | "N\*ver" (người kể giấu tên) | Ứng viên | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-34381329 |
| 18 | Tình huống cần giao tiếp với 3rd party API (system design đơn giản); refactor 1 đoạn code để giải quyết 1 vấn đề. | Software Engineer (Go) | Team Lead | Qualgo Technologies | Ứng viên | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-40645978 |
| 19 | Transaction trong hệ thống microservices: 1 action gọi qua nhiều service con, khi có sự cố làm sao rollback? | Không nêu | Không nêu | Không nêu | Ứng viên | https://voz.vn/t/net-topic-thao-luan-cac-van-de-xoay-quanh-net.298655/post-16472019 *(đã có ở Phần B, câu 71; nhắc lại vì là câu kiến trúc)* |

### C3. Phỏng vấn đúng vị trí lead / principal / architect, nhưng KHÔNG có câu hỏi cụ thể (chỉ mô tả hình thức)

| Vị trí | Công ty | Nội dung theo lời kể | URL |
|---|---|---|---|
| Principal (ứng viên đang là Team Lead/Tech Lead ở FPT) | Money Forward Việt Nam (product, công ty mẹ Nhật) | 2 vòng: team VN và manager Nhật. Tập trung leadership principle, behavioral, các câu dạng "tell me a story": cách vận hành team, xây văn hóa team, đào tạo người mới. Không tập trung thuật toán/system design | https://viblo.asia/p/goc-nhin-tu-mot-techlead-trai-nghiem-phong-van-tai-money-forward-gdJzvpNjJz5 *(bài phỏng vấn học viên, do trung tâm đào tạo EngineerPro đăng)* |
| Senior/Lead Front-End | Next Practice (PTC B.O.T.) | HackerRank; vòng với PM và FE Lead: 15 phút tiếng Anh, sau đó kỹ thuật JS, React, Redux, Thunk, TypeScript, Middleware. Không có câu về quản lý | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-23829869 |
| Senior Backend Engineer (vòng Engineering Manager) | NAB | Vòng EM hỏi microservices architecture, Saga pattern, event-driven design, commit logs, cách làm việc với team, quản lý task, xử lý tình huống dự án | https://viblo.asia/p/phia-sau-offer-senior-tai-nab-la-ca-qua-trinh-ben-bi-WR5JR1Y04Gv |
| Senior Software Engineer (vòng EM và panel) | "A\*\*n" (người kể giấu tên) | Vòng EM: live coding về mutex + locking. Panel system design: đề mở, hỏi nhiều "tại sao lại dùng cái A cái B" | https://voz.vn/t/event-box-cntt-2023-chia-se-kinh-nghiem-phong-van.694369/post-41118587 |
| Solution Architect (được offer thay cho DE/Cloud Engineer) | CMC Global | Thread chỉ kể về offer (lead cloud engineer, KPI tuyển và quản lý 50 người); không có câu hỏi | https://voz.vn/t/review-vi-tri-solution-architect-o-cmc.1178296/ |
| Tech Lead (Java) | SoftRoad | Chỉ kể HR hạ title xuống Senior vì thiếu kinh nghiệm COBOL; không có câu hỏi | https://voz.vn/t/trung-thanh-voi-cong-ty-nen-luong-thap-tet.1284670/post-43881537 |

### Đã loại

| Nguồn | Lý do loại |
|---|---|
| Viblo – "[Series Phỏng Vấn Backend] #5: Trả lời câu hỏi Tech Lead…" | Câu hỏi giả định ("Giả sử em là Tech Lead của một team 10 người"), tác giả không nói được hỏi thật |
| Viblo – "Pass coding, fail behavior…" (tác giả là Engineering Manager) | 3 câu behavioral chỉ là ví dụ minh họa chung, không nói đã được hỏi/đã dùng để hỏi |
| note8.vn – Technical Leader / Team Leader | Có vẻ dịch máy từ nguồn nước ngoài ("khỉ vá lỗi" = monkey patching; "quá trình lên máy bay" = onboarding), không rõ công ty Việt Nam, lẫn vị trí ngoài IT (bán hàng). Mục Solution Architect / Engineering Manager không có câu ứng viên chia sẻ |
| TopDev /phong-van/technical-leader, /engineering-manager; bfotool; luyenphongvan; itnavi; glints; HRchannels; VietnamWorks "câu hỏi phỏng vấn thường gặp"; bài ITviec "Top 30+ câu hỏi Solution Architect" (đăng trên LinkedIn/Facebook) | Tổng hợp lý thuyết chung |
| GitHub ITPrep/Company_Interview | Đề LeetCode theo công ty nước ngoài, không phải trải nghiệm phỏng vấn lead ở Việt Nam |
| Viblo – Naver/NAB (backend engineer), NAB→ANZ (mid-level) | Không phải vị trí lead; một số không có câu nguyên văn |

### Đã tìm ở đâu

- **Voz:**
  - Tìm theo tiêu đề: "tech lead", "techlead", "team lead", "technical lead", "solution architect", "engineering manager", "architect".
  - Tìm toàn văn: "phỏng vấn tech lead", "pv tech lead", "phỏng vấn techlead", "phỏng vấn team lead", "phỏng vấn vị trí lead", "phỏng vấn solution architect", "phỏng vấn engineering manager".
  - Quét toàn bộ 126 trang thread "[Event BOX CNTT 2023] Chia sẻ kinh nghiệm phỏng vấn", lọc theo vị trí ứng tuyển là lead/architect/manager.
  - Quét toàn bộ 18 trang thread "Hội Dev 35 đi phỏng vấn tìm việc".
  - Kết quả: đa số tin tuyển dụng, thảo luận lương, hoặc phỏng vấn Senior trở xuống.
- **Viblo:** tìm "phỏng vấn tech lead", "phỏng vấn team lead", "phỏng vấn solution architect", "phỏng vấn engineering manager", "tuyển tech lead câu hỏi". Bài liên quan chủ yếu là bài quảng bá học viên của EngineerPro; chỉ 1 bài đúng vị trí (Money Forward Principal), không có câu nguyên văn.
- **DuckDuckGo:** khoảng 16 truy vấn. Kết quả chủ yếu là trang tổng hợp lý thuyết. Các truy vấn sau cùng trả **0 kết quả**, có thể do bị giới hạn tốc độ.
- **Bing:** khoảng 13 truy vấn. Đa số kết quả không liên quan (zhihu, trang mẫu PowerPoint, Reddit Bing quiz). Có tìm theo blog kỹ thuật MoMo, Tiki, VNG: chỉ ra note8, Glassdoor, Facebook, Anphabe, Indeed, toàn trang review hoặc tổng hợp, không có bài blog kỹ thuật công ty về phỏng vấn lead.
- **note8.vn:** các trang technical-leader, team-leader, solution-architect, engineering-manager. Đã loại, xem lý do ở trên.
- **GitHub:** ITPrep/Company_Interview. Đã loại.

### Không truy cập / không dùng được

| Nguồn | Tình trạng |
|---|---|
| Glassdoor, Facebook (group netcorevn ".NET SENIOR / TECH LEAD", VNGCareers, group Management Trainee) | Không thử vì cần đăng nhập. Ở Phần B đã xác nhận Glassdoor bị Cloudflare chặn, Facebook group yêu cầu đăng nhập |
| LinkedIn (bài ITviec "Top 30+ câu hỏi Solution Architect") | Không mở; là bài tổng hợp |
| Google | CAPTCHA (đã ghi ở Phần B) |
| DuckDuckGo | Bắt đầu trả kết quả rỗng sau nhiều truy vấn liên tiếp |
| Reddit | Yêu cầu xác minh/đăng nhập (đã ghi ở Phần B) |
| Substack/Medium/Kipalog/Spiderum/dev.to tiếng Việt | Tìm qua DuckDuckGo/Bing không ra bài phù hợp; có bài Substack "Bài học vỡ lòng của một tech lead" (Bryant Huỳnh) nhưng là bài chia sẻ nghề, không phải trải nghiệm phỏng vấn, nên không đọc chi tiết |
