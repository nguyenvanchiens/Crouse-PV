# NetForge

Khóa học .NET thực hành từ Fresher tới Tech Lead: 100 tình huống trong 25 module, mini project cho từng module và một project tổng hợp. Một bài chỉ tính hoàn thành khi code, câu SQL hoặc quyết định của người học vượt qua bài kiểm tra.

## Chạy

    npm install
    npm start          # http://localhost:3000

- Node 22 trở lên.
- .NET SDK 10 để chạy bài C#. Thiếu SDK thì các dạng bài khác vẫn dùng được.
- Bài EF Core tải gói từ nuget.org một lần vào `.labs/`, khi bấm nút trong bài đầu tiên cần tới.
- AI là tùy chọn. Chép `.env.example` thành `.env` rồi điền `ANTHROPIC_API_KEY`. Không có AI thì phần phỏng vấn cho người học tự đối chiếu với ý chính, app không cho điểm.

## Bảo mật

Bài C# chạy code thật trên máy đang bật server, không có sandbox. Vì vậy API chạy code chỉ nhận yêu cầu từ chính trang NetForge mở tại `http://localhost` trên máy đó. Máy khác trong mạng vẫn đọc bài và làm các dạng bài còn lại. Đừng đặt NetForge sau reverse proxy hay đưa lên internet khi còn bật phần này.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `data/bank.js`, `data/extra/` | Tình huống gốc của 100 bài |
| `data/learn/` | Bài giảng, thực hành, ôn lại, mini project, đầu vào, project tổng hợp |
| `data/master.js` | Năm việc phải tự làm được để gọi là master |
| `src/` | Chấm bài (C#, SQL, từng bước, cấu hình, service), AI, chặn truy cập từ xa |
| `public/` | Giao diện, không cần bước build |
| `reference/capstone/` | Lời giải tham khảo của project tổng hợp |
| `docs/AUDIT.md`, `docs/AUTHORING.md` | Đánh giá bản cũ và hướng dẫn soạn bài |
| `docs/STATUS.md` | Đã kiểm gì, chưa kiểm gì |

## Kiểm tra

    npm test                                   # bộ chấm, nội dung, server
    node scripts/check-content.mjs             # cấu trúc nội dung
    node scripts/verify-labs.mjs <module>      # đề bài phải trượt, lời giải phải đạt
    node scripts/verify-capstone.mjs           # service mẫu phải đạt, các bản cố ý sai phải bị bắt

Tiến độ nằm trong localStorage của trình duyệt. Trang Tiến độ có nút tải và nạp bản sao lưu.
