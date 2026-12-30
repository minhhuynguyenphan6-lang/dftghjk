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
Một robot thi 120 giây theo cách tính của Đấu thử. Chỉ trận bắt đầu từ Ranking đơn mới được gửi. Mỗi Google sub có một kỷ lục. Người cùng điểm đồng hạng. Bảng hiện 100 dòng và hạng cá nhân. Tên và thành tích hiển thị cho người đã đăng nhập. Không ghi email hay Google ID token vào SQLite. Phiên lưu trong bộ nhớ trang trong một giờ. Khi lỗi mạng, mở bảng và chọn Gửi lại trước khi đóng trang.

### Google
1. Vào https://console.cloud.google.com/auth/overview và chọn hoặc tạo dự án. Nếu được hỏi, chọn Get started, nhập tên ứng dụng và email hỗ trợ. Chọn External nếu dùng Gmail cá nhân. Khi ứng dụng ở Testing hãy thêm tài khoản đội vào Audience → Test users.
2. Trong Clients chọn Create client, Web application. Authorized JavaScript origins gồm http://localhost:8080 và https://minhhuynguyenphan6-lang.github.io nếu dùng GitHub Pages của repo này. Không thêm đường dẫn /dftghjk hoặc dấu gạch chéo cuối. Nếu dùng tên miền khác, thêm origin thật ở cả Google lẫn ORIGINS trong ranking/wrangler.toml.
3. Sao chép Client ID công khai vào clientId trong rank-config.js và GOOGLE_CLIENT_ID trong ranking/wrangler.toml. Không dùng Client Secret. Đăng nhập chỉ yêu cầu thông tin danh tính cơ bản.

### Kiểm tra trên máy
Từ thư mục ranking, dùng Node 22.16 hoặc mới hơn. Chạy npm ci, npm test, và npm run dev. Tại cửa sổ khác chạy python -m http.server 8080 --bind 127.0.0.1 từ gốc dự án. Truy cập http://localhost:8080. Khi chưa có Client ID các chế độ cũ vẫn chạy bình thường.

### Phát hành cho đội
Máy chủ dùng Cloudflare Worker ftc23321-ranking và SQLite trong Durable Object Leaderboard. Bảng được tạo tự động theo schema.sql. Từ ranking chạy npx wrangler deploy với tài khoản Cloudflare đã có quyền. Giữ nguyên tên Worker, lớp và tên bảng solo-v1 để giữ dữ liệu. Kiểm tra URL trong rank-config.js trước khi đẩy nhánh main lên GitHub Pages. Không lưu khóa bí mật trong repo.

### Giới hạn
Máy chủ kiểm tra Google, chủ trận, thời lượng và giới hạn thống kê, tự tính điểm và chỉ ghi mỗi trận một lần. Kết quả vật lý do trình duyệt báo về nên vẫn có thể bị sửa. Mức bảo vệ này phù hợp tập luyện nội bộ. Trận quá 30 phút kể cả tạm dừng bị từ chối. Để dùng cho giải có thưởng cần kiểm chứng lại diễn biến trận ở máy chủ.

## Elo 1v1
Mở Elo 1v1 trong Chơi cùng đồng đội, đăng nhập Google và chọn Ghép ngẫu nhiên hoặc Tạo phòng Elo. Gửi mã 6 số cho đối thủ nhập ở Vào phòng. Trận bắt đầu tự động khi có hai tài khoản khác nhau. Hủy chờ miễn phí. Phòng thường 4 chữ số, bài tập và Ranking đơn không tính Elo.

Mỗi người bắt đầu với 1.000 Elo. Hệ số K bằng 32, kết quả thắng bằng 1, hòa bằng 0,5 và thua bằng 0. Khi hai người ngang điểm, thắng được 16, thua mất 16. Hòa trước đối thủ mạnh hơn vẫn có thể tăng điểm. Thoát sau 3 giây đếm ngược hoặc mất kết nối bị xử thua. Máy chủ đóng kết nối im lặng quá 20 giây và hủy trận kéo dài quá 10 phút.

Ghép và chuyển dữ liệu qua WebSocket /duel. Máy đỏ mô phỏng vật lý, máy xanh xác nhận điểm từ trạng thái cuối. Máy chủ đối chiếu hai kết quả và ghi Elo trong một giao dịch SQLite. Kết quả lệch bị hủy. Cơ chế này dành cho nhóm tập luyện, chưa chống được sửa mô phỏng ở máy chủ phòng hoặc thông đồng. Phiên đấu đang chạy có thể bị ngắt khi triển khai lại Worker. Dữ liệu Elo đã ghi được giữ trong SQLite.
