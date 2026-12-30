# 23321 FPT Đà Nẵng – mô phỏng tập lái robot

Mở `index.html` qua một nơi chứa web (GitHub Pages) là chạy, không cần cài gì.

- `game.js`: vật lý, robot, bài tập, phòng đấu, bảng thông số
- `nen.js`: nối Google Sheet và nối các máy với nhau
- `cauhinh.js`: mã Google Sheet của đội
- `models.js`: hình 3D của robot và sân
- `three.min.js` (three.js r128, giấy phép MIT), `peerjs.min.js` (PeerJS 1.5.4, giấy phép MIT)

## Đưa lên GitHub Pages
1. Tạo repository mới, để **Public**.
2. **Add file → Upload files**, kéo tất cả file trong thư mục này vào, bấm **Commit changes**.
3. **Settings → Pages**, mục Branch chọn `main` và `/ (root)`, bấm **Save**.
4. Đợi 1–2 phút, link hiện ở đầu trang Pages: `https://<tên-tài-khoản>.github.io/<tên-repository>/`

## Đổi phím và nhà thi đấu
Mở Cài đặt bàn phím ở trang đầu hoặc Bàn phím khi tạm dừng. Chọn thao tác, nhấn phím rồi Lưu. Mặc định và Lưu sẽ trả lại bộ phím ban đầu. Esc hủy chọn khi đang gán và luôn dùng được để tạm dừng trong trận. Cấu hình nằm trong trình duyệt của từng người chơi.
- bindings.js và bindings.css quản lý 20 thao tác, kiểm tra trùng và đồng bộ bảng hướng dẫn.
- arena.js dựng khán đài, bảng tên, khu lái và đèn bằng Three.js. Các đối tượng này không tham gia mô phỏng va chạm.
- Chạy thử bằng python -m http.server 8080 --bind 127.0.0.1 rồi mở http://127.0.0.1:8080.
