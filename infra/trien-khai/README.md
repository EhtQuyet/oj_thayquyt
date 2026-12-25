# Đưa ThayQuyt lên máy chủ

Bộ này chạy cả hệ thống trên **một máy chủ Linux** bằng Docker: trang web kèm HTTPS, API, PostgreSQL, Redis, kho tệp, sao lưu mỗi đêm và cảnh báo qua email. Máy chấm Judge0 không nằm ở đây mà ở máy ảo riêng ([ADR-012](../../docs/adr/ADR-012-co-lap-judge0.md)). Chưa có máy chấm thì trang vẫn chạy, bài nộp nằm chờ, và cảnh báo "Máy chấm không chạy" sẽ nhắc mỗi giờ.

## Cần có

- Máy chủ Linux 64-bit, đề xuất 4 nhân, 8 GB RAM, 80 GB SSD. Đây là mức khởi đầu, đo lại bằng `pnpm load:test`.
- Docker kèm Compose, Git, OpenSSL. Tường lửa chỉ mở 80, 443 và SSH.
- Hai tên miền trỏ về máy chủ: một cho trang (ví dụ `thayquyt.vn`), một cho kho tệp (`tep.thayquyt.vn`).
- Hộp thư để gửi thư cho người dùng và một địa chỉ nhận cảnh báo.

## Lần đầu

```bash
git clone https://github.com/EhtQuyet/oj_thayquyt.git && cd oj_thayquyt/infra/trien-khai
./tq.sh khoi-tao      # tạo .env, tự sinh khoá
nano .env             # điền phần "Thầy điền"
./tq.sh trien-khai
```

`WEB_ORIGIN` và `FILES_ORIGIN` ghi cả `https://`, không có dấu `/` ở cuối.

**Chép `BACKUP_KEY` trong `.env` ra hai nơi khác máy chủ ngay lúc này.** Mất khoá là mất mọi bản sao lưu.

Tạo admin đầu tiên: `REGISTRATION_ENABLED=true` rồi `./tq.sh trien-khai`, đăng ký trên trang, chạy `./tq.sh vai-tro <email> +admin`, sau đó đặt lại `false` và triển khai lại nếu chưa xong phần pháp lý.

## Những lần sau

```bash
git pull
./tq.sh trien-khai
```

Lệnh này dựng image theo mã commit, sao lưu, chạy migration rồi mới thay bản mới. Trang ngắt khoảng 10 đến 20 giây, nên làm ngoài giờ học. Bản mới không khoẻ thì lệnh dừng và báo; quay lại bản cũ bằng `./tq.sh quay-lui`. Sửa `.env` xong cũng chạy `./tq.sh trien-khai`. Gõ `./tq.sh` để xem mọi lệnh.

## Còn phải tự lo

- **Chép bản sao lưu ra khỏi máy chủ.** Bản sao lưu nằm cùng máy với database, hỏng ổ đĩa là mất cả hai. `./tq.sh lay-sao-luu <thư mục>` chép bản mới nhất ra; đặt lịch gửi nó đi theo nơi đã chọn.
- **Kho tệp** (volume `thayquyt-that_storage`) không nằm trong bản sao lưu database. Dùng ảnh chụp ổ đĩa của nhà cung cấp.
- **Theo dõi từ bên ngoài.** Cảnh báo chạy ngay trên máy chủ nên cả máy chết thì không ai báo. Dùng thêm một dịch vụ kiểm tra trang từ bên ngoài, trỏ vào `/api/v1/health/ready`, và bật kiểm tra hạn chứng chỉ.
- **Cập nhật Docker và hệ điều hành** của máy chủ.

Xem số đo: `ssh -L 9090:127.0.0.1:9090 <máy chủ>` rồi mở `http://localhost:9090`.

Có CDN hay proxy đứng trước máy chủ: khai dải địa chỉ của nó ở `trusted_proxies` trong `Caddyfile`, rồi tăng `TRUST_PROXY_HOPS` lên 3. Làm thiếu một trong hai thì giới hạn đăng nhập tính nhầm người.
