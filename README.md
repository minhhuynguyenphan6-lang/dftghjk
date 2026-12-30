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

## Ranking đơn
Một robot thi 120 giây theo cách tính của Đấu thử. Chỉ trận bắt đầu từ Ranking đơn mới được gửi. Mỗi Google sub có một kỷ lục. Người cùng điểm đồng hạng. Bảng hiện 100 dòng và hạng cá nhân. Tên và thành tích hiển thị cho người đã đăng nhập. Không ghi email hay Google ID token vào D1. Phiên lưu trong bộ nhớ trang trong một giờ. Khi lỗi mạng, mở bảng và chọn Gửi lại trước khi đóng trang.

### Google
1. Vào https://console.cloud.google.com/auth/overview và chọn hoặc tạo dự án. Nếu được hỏi, chọn Get started, nhập tên ứng dụng và email hỗ trợ. Chọn External nếu dùng Gmail cá nhân. Khi ứng dụng ở Testing hãy thêm tài khoản đội vào Audience → Test users.
2. Trong Clients chọn Create client, Web application. Authorized JavaScript origins gồm http://localhost:8080 và https://minhhuynguyenphan6-lang.github.io nếu dùng GitHub Pages của repo này. Không thêm đường dẫn /dftghjk hoặc dấu gạch chéo cuối. Nếu dùng tên miền khác, thêm origin thật ở cả Google lẫn ORIGINS trong ranking/wrangler.toml.
3. Sao chép Client ID công khai vào clientId trong rank-config.js và GOOGLE_CLIENT_ID trong ranking/wrangler.toml. Không dùng Client Secret. Đăng nhập chỉ yêu cầu thông tin danh tính cơ bản.

### Kiểm tra trên máy
Từ thư mục ranking, dùng Node 22.16 hoặc mới hơn. Chạy npm ci, npm test, npx wrangler d1 execute ftc23321-ranking --local --file schema.sql và npm run dev. Tại cửa sổ khác chạy python -m http.server 8080 --bind 127.0.0.1 từ gốc dự án. Truy cập http://localhost:8080. Khi chưa có Client ID các chế độ cũ vẫn chạy bình thường.

### Phát hành cho đội
Từ ranking, đăng nhập Cloudflare bằng npx wrangler login. Tạo D1 một lần với npx wrangler d1 create ftc23321-ranking rồi thay database_id mẫu trong wrangler.toml bằng mã được trả về. Chạy npx wrangler d1 execute ftc23321-ranking --remote --file schema.sql và npx wrangler deploy. Đặt URL HTTPS của Worker vào nhánh chuỗi trống của api trong rank-config.js, bỏ dấu / cuối. Đăng bản web lên Pages. Không tải node_modules, .wrangler, .dev.vars hay khóa bí mật lên web.

### Giới hạn
Máy chủ kiểm tra Google, chủ trận, thời lượng và giới hạn thống kê, tự tính điểm và chỉ ghi mỗi trận một lần. Kết quả vật lý do trình duyệt báo về nên vẫn có thể bị sửa. Mức bảo vệ này phù hợp tập luyện nội bộ. Trận quá 30 phút kể cả tạm dừng bị từ chối. Để dùng cho giải có thưởng cần kiểm chứng lại diễn biến trận ở máy chủ.
