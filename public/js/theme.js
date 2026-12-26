// Chạy trước khi trang vẽ để không nháy màu
try { const t = localStorage.getItem("nf-theme"); if (t) document.documentElement.dataset.theme = JSON.parse(t.startsWith('"') ? t : JSON.stringify(t)); } catch { /* chưa có lựa chọn thì theo hệ điều hành */ }
