# 🪷 FPT Đi Chùa 3D — Phiên bản Google AI Studio

Phiên bản React + TypeScript + Vite + Three.js + Express được đóng gói chuẩn **Google AI Studio**, đồng bộ trực tiếp Google Sheet Công nợ FPT Telecom Vũng Tàu (`gid=777002017`).

## Tính năng nổi bật
- **Đồng bộ tự động Google Sheet Công nợ**: Đọc trực tiếp 30 DVKH (tự động gộp lỗi gõ `Nganntl120` → `Nganntt120`), tính tổng Bill, Đã TT, Bill Tồn, %, 3 kênh (*Khác nhà / Tại nhà / Bill mới*) và chênh lệch cùng kỳ.
- **Vị trí & Hào Quang 3D theo chỉ số thực**:
  - `👑 ≥ 96.9%` — Hàng đầu Chính Điện (Hào quang Vàng Hoàng Kim xoay sau lưng + vòng sen vàng).
  - `🏯 96.4% – 96.8%` — Hàng hai Chính Điện (Hào quang Vàng ấm + áo Cam FPT).
  - `🕯️ 94.5% – 96.3%` — Thềm Tam Cấp & Lư Hương (Hào quang Xanh Ngọc Bích).
  - `🔔 91.0% – 94.4%` — Sân Chùa, Lầu Chuông & Hồ Sen (Hào quang Hồng Sen).
  - `🚪 < 91.0%` — Cổng Tam Quan tiến vào (Vòng sáng Ánh Lam + lời thoại khích lệ).
  - `🔥 Vượt cùng kỳ ≥ +25 bill` — Vòng lửa bứt phá + huy hiệu `🔥 +N`.
- **2 chế độ xếp chỗ**: `Ngưỡng % chuẩn` ↔ `Đua Top 10-6-7-7` + **Lọc theo Đội trưởng** + **Ẩn/Hiện %**.
- **Click vào nhân vật 3D hoặc Sổ Hành Giả**: Soi camera tới nhân vật, mở Thẻ Chỉ Số Công Nợ Realtime và gửi lời chúc **Tiếp Công Đức**.

## Đưa lên Google AI Studio
1. Tải file `fpt-di-chua-studio.zip` lên Google AI Studio (hoặc đẩy thư mục này lên GitHub rồi import vào AI Studio).
2. Chạy dev: `npm install && npm run dev`
3. Build production: `npm run build && npm start`
