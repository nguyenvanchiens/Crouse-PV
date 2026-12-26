// "Master" của khóa học: năm việc phải tự làm được, mỗi việc có cách kiểm chứng.
// Bài và project gắn mã M1–M5; tests/content.test.js bắt buộc mỗi mã vừa có bài dạy vừa có bài kiểm tra.
export const MASTER = [
  {
    id: "M1",
    name: "Tìm và sửa lỗi từ bằng chứng",
    can: "Nhận một service .NET lạ đang lỗi hoặc chậm, tìm ra nguyên nhân từ log, số đo và code, sửa, rồi chứng minh lỗi đã hết.",
    proof: "Test đỏ thành xanh, số đo trước và sau khi sửa.",
  },
  {
    id: "M2",
    name: "Viết code đúng khi mọi thứ xảy ra cùng lúc",
    can: "Viết luồng đặt hàng và thanh toán vẫn đúng khi có request đồng thời, crash giữa chừng và client gửi lại.",
    proof: "Test bắn đồng thời: không bán vượt tồn, không trừ tiền hai lần, không mất event.",
  },
  {
    id: "M3",
    name: "Thiết kế có số liệu và bảo vệ được",
    can: "Biến một yêu cầu mơ hồ thành thiết kế có ước lượng, phương án thay thế, điểm hỏng và lý do chọn.",
    proof: "Phép tính đúng, chọn phương án có lý do, bản ADR đạt rubric.",
  },
  {
    id: "M4",
    name: "Đưa lên production và vận hành",
    can: "Đóng gói, triển khai không rơi request, đổi schema không dừng hệ thống, đo bằng SLO và giữ bí mật đúng chỗ.",
    proof: "Dockerfile, manifest, migration và cảnh báo qua được bộ kiểm tra; service tắt êm khi chạy thật.",
  },
  {
    id: "M5",
    name: "Review và dẫn dắt quyết định",
    can: "Review code của người khác hoặc của AI, xếp hạng lỗi bằng bằng chứng, và chọn thứ tự xử lý khi có sự cố hoặc nợ kỹ thuật.",
    proof: "Tìm đủ lỗi nặng, ít báo nhầm, chọn đúng thứ tự xử lý trong tình huống mô phỏng.",
  },
];
