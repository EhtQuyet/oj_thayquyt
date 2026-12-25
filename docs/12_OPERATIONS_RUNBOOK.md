# 12. Operations Runbook

Dành cho người vận hành bản chạy thật. Chạy trên máy cá nhân: README mục 5. Chỗ ghi `TBD` phải điền xong trước khi mở cho học sinh.

## 1. Thông tin phải có

| Việc | Giá trị |
|---|---|
| Nơi đặt máy chủ, tên miền | TBD |
| Người trực chính, người thay (điện thoại, giờ trực) | TBD |
| Người quyết định thông báo khi lộ dữ liệu | TBD |
| Nơi cất khoá sao lưu (hai chỗ, khác nơi đặt bản sao lưu) | TBD |
| Kênh nhận cảnh báo | TBD |
| Số người học cùng lúc cần đáp ứng | TBD, số đo hiện có ở mục 8 |
| Mất tối đa bao nhiêu dữ liệu, ngừng tối đa bao lâu | TBD. Sao lưu mỗi ngày một lần nghĩa là mất tối đa một ngày |

## 2. Các phần của hệ thống

Bộ chạy sẵn cho một máy chủ: [infra/trien-khai](../infra/trien-khai/README.md). Đã chạy thử trọn vòng ngày 25/12/2026 trên máy phát triển: triển khai, nâng cấp, quay lui, sao lưu, khôi phục thử và gửi cảnh báo. Chưa chạy trên máy chủ thật và chưa thử phần worker với Judge0.

| Phần | Image | Ghi chú |
|---|---|---|
| Web | `infra/docker/web.Dockerfile` | nginx cổng 8080, chuyển `/api/` tới `API_URL`. TLS kết thúc ở lớp phía trước |
| API | `infra/docker/node.Dockerfile`, `APP=api` | Không giữ trạng thái, chạy được nhiều bản |
| Judge worker | `infra/docker/node.Dockerfile`, `APP=judge-worker` | Chạy riêng với API |
| PostgreSQL 17 | | Nguồn dữ liệu duy nhất. Không mở ra Internet |
| Redis 7 | | Hàng đợi, giới hạn tần suất, lượt chạy thử |
| Kho tệp tương thích S3 | | Ảnh, tài liệu, bài nộp dạng tệp. Bucket không công khai |
| Sao lưu, migration | `infra/docker/ops.Dockerfile` | Chạy theo lịch và khi triển khai |
| Judge0 | [infra/judge0](../infra/judge0/README.md) | Máy ảo riêng, bắt buộc (ADR-012) |

Mất Redis: đăng nhập, nộp bài và chạy thử bị từ chối tới khi Redis trở lại. Bài đã nhận nằm trong PostgreSQL và tự vào lại hàng đợi. Lượt chạy thử thì mất.

Biến môi trường xem `.env.example`. Ở production phải khác bản mẫu:

- `NODE_ENV=production`, `API_HOST=0.0.0.0` trong container.
- `AUTH_TOKEN_SECRET` tự sinh. Đổi khoá thì access token cũ hết dùng được, trình duyệt tự xin lại bằng refresh token. Khoá OpenRouter của bot cũng phải nhập lại.
- `WEB_ORIGIN` là địa chỉ https thật.
- `TRUST_PROXY_HOPS` bằng đúng số lớp proxy trước API: nginx của web tính một, mỗi CDN hoặc proxy phía trước thêm một. Đặt sai thì mọi người dùng chung một giới hạn đăng nhập, hoặc kẻ xấu giả được IP.
- `REGISTRATION_ENABLED=false` tới khi xong phần pháp lý ở [tài liệu 08](08_SECURITY_PRIVACY.md) mục 4.
- `STORAGE_*`: kho tệp và khoá riêng, khoá chỉ có quyền trên bucket này. `STORAGE_PUBLIC_URL` là địa chỉ https mà trình duyệt mở được. Đặt cùng địa chỉ đó vào `STORAGE_ORIGIN` của image web, nếu không trình duyệt sẽ chặn ảnh.
- Bot hỏi đáp: khoá và model nhập ở `/quan-tri/bot`, không nằm trong env. API cần ra được `openrouter.ai`. Đặt hạn mức tiền cho khoá ngay trên OpenRouter.
- `SMTP_*`, `MAIL_FROM`, `GOOGLE_*`: xem mục 3.1 và 3.2.
- `JUDGE_ENGINE=judge0`. Không dùng go-judge cho code của học sinh.

## 3. Triển khai

Dùng bộ `infra/trien-khai` thì `./tq.sh trien-khai` làm thay các bước 1 đến 5, chỉ còn tạo admin và bước 6. Tự dựng cách khác thì làm theo thứ tự sau.

Trước khi bắt đầu: CI của commit đó xanh, không có kỳ thi nào đang mở, đã thử trên staging.

1. Build ba image, gắn tag bằng mã commit. Không dùng `latest`.
2. Sao lưu: `pnpm db:backup`.
3. Migration: `pnpm db:migrate`, chạy từ bản mã nguồn đúng commit với `DATABASE_URL` của production. Hoặc dùng image `ops`: `node src/cli/migrate.ts`.
4. Lần đầu tiên: `pnpm db:seed`, rồi tạo admin bằng `pnpm user:role <email> +admin`.
5. Thay API, đợi `GET /api/v1/health/ready` trả 200, rồi thay worker, rồi web.
6. Kiểm tra sau triển khai: đăng nhập, mở một bài học, nộp một bài và thấy kết quả, trang `/quan-tri/may-cham` báo máy chấm đang chạy.

API và worker nhận `SIGTERM` thì làm xong việc dở rồi mới tắt. Cho chúng ít nhất 30 giây trước khi buộc dừng.

### 3.1 Gửi email bằng SMTP

Máy phát triển dùng Mailpit: thư không ra ngoài, xem tại `http://localhost:8025`. Muốn gửi thật thì đổi trong `.env`, ví dụ với Gmail:

1. Bật xác minh hai bước cho tài khoản Google, rồi tạo mật khẩu ứng dụng tại `https://myaccount.google.com/apppasswords`.
2. Đặt `SMTP_URL=smtps://smtp.gmail.com:465`, `SMTP_USER` là địa chỉ Gmail, `SMTP_PASSWORD` là mật khẩu ứng dụng, `MAIL_FROM` là `ThayQuyt <địa chỉ Gmail đó>`.
3. Chạy `pnpm mail:thu <email nhận>`. Lệnh báo rõ sai ở đăng nhập, tên máy hay cổng.
4. Khởi động lại API.

Gmail cá nhân giới hạn khoảng 500 thư mỗi ngày. Một lớp 40 em, mỗi việc một thư, nên nhiều lớp thì chuyển sang dịch vụ gửi thư có tên miền riêng (SPF, DKIM, DMARC); chỉ cần đổi các biến trên.

### 3.2 Đăng nhập bằng Google

1. Vào `https://console.cloud.google.com`, tạo dự án, mở Google Auth Platform và điền tên ứng dụng, email hỗ trợ, đối tượng External.
2. Tạo OAuth client loại Web application. Ở Authorized redirect URIs khai đúng `WEB_ORIGIN` cộng `/dang-nhap/google`, ví dụ `http://localhost:5173/dang-nhap/google`. Mỗi môi trường một dòng.
3. Đặt `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trong `.env`, rồi khởi động lại API. Thiếu một trong hai thì API không chạy; thiếu cả hai thì nút Google tự ẩn.
4. Khi còn ở trạng thái Testing, chỉ các email có trong danh sách test user vào được. Muốn mở cho mọi người thì bấm Publish app.

Tài khoản Google do trường cấp có thể bị quản trị của trường chặn ứng dụng ngoài. Các em đó đăng ký bằng email và mật khẩu.

## 4. Quay lui

- **Lỗi ở mã:** chạy lại image có tag trước đó (`./tq.sh quay-lui`). Làm được ngay vì migration phải giữ cho bản mã liền trước vẫn chạy: thêm cột trước, bỏ cột cũ ở lần phát hành sau.
- **Lỗi ở migration:** không có lệnh lùi migration. Viết migration mới để sửa. Chỉ khôi phục bản sao lưu khi dữ liệu đã hỏng, vì mọi thứ ghi sau lúc sao lưu sẽ mất.
- Quá 15 phút chưa rõ nguyên nhân thì quay lui trước, tìm hiểu sau.

## 5. Sao lưu và khôi phục

| Lệnh | Khi nào | Việc |
|---|---|---|
| `pnpm db:backup` | Mỗi đêm, và trước mỗi lần triển khai | Tạo một tệp `.tqsl` đã mã hoá, giữ `BACKUP_KEEP` bản mới nhất |
| `pnpm db:drill` | Mỗi tháng, và sau khi đổi máy hay đổi khoá | Khôi phục bản mới nhất vào một PostgreSQL tạm, so số dòng từng bảng |
| `pnpm db:clean` | Mỗi tuần | Xoá phiên, liên kết đặt lại mật khẩu và thư đã gửi quá 30 ngày; xoá tệp không còn ai dùng khỏi kho |

- Tạo khoá bằng `pnpm db:backup:key`. **Mất khoá là mất mọi bản sao lưu.** Đổi khoá thì giữ khoá cũ tới khi bản cũ cuối cùng hết hạn.
- **`db:backup` không gồm kho tệp.** Bật versioning và chép bucket sang nơi khác theo dịch vụ đã chọn. Khôi phục database thì khôi phục bucket về cùng thời điểm hoặc muộn hơn, nếu không sẽ có tệp mất.
- Chép tệp sao lưu sang nơi khác máy chủ. Bộ `infra/trien-khai` tự sao lưu mỗi đêm và có `./tq.sh sao-luu`, `dien-tap`, `lay-sao-luu`. Nơi chép đi: TBD.
- Lệnh thất bại trả mã khác 0. Lịch chạy phải báo động khi gặp mã đó, và khi 26 giờ chưa có tệp mới (bộ `infra/trien-khai` đã có cả hai).

Khôi phục thật:

1. Tắt API và worker để không ai ghi thêm. Giữ nguyên database đang hỏng để điều tra.
2. Tạo database trống mới.
3. `RESTORE_DATABASE_URL=<database mới> pnpm db:restore <tệp>`. Lệnh tự so số dòng.
4. Xoá sạch Redis, vì hàng đợi trong đó thuộc về dữ liệu cũ.
5. **Xoá lại các tài khoản đã xoá sau lúc sao lưu.** Bản sao lưu mang dữ liệu của các em đó trở lại. Lấy danh sách từ nhật ký `user.erase` của database cũ, hoặc từ sổ yêu cầu ở mục 9.
6. Trỏ `DATABASE_URL` sang database mới, chạy `pnpm db:migrate`, mở lại theo mục 3 bước 5 và 6.
7. Báo cho giáo viên khoảng thời gian bài nộp bị mất.

Diễn tập gần nhất: 24/12/2026 trên dữ liệu của máy phát triển, 40 bảng, 2.454 dòng, khớp hết, 3,6 giây. Chưa diễn tập trên máy chủ thật.

## 6. Theo dõi và cảnh báo

Đang có:

- `/api/v1/health/live` (tiến trình sống) và `/api/v1/health/ready` (gọi được PostgreSQL và Redis).
- `/api/v1/metrics`: số đo theo định dạng Prometheus. Đặt `METRICS_TOKEN` (ít nhất 32 ký tự) ở API và ở hệ thống theo dõi. Chạy nhiều bản API thì đọc từng bản, vì số đếm yêu cầu nằm riêng trong mỗi tiến trình.
- Log JSON ra stdout có `requestId`. Lỗi JavaScript ở trình duyệt cũng vào log này, bắt đầu bằng "Giao diện hỏng ở".
- Trang `/quan-tri/may-cham` để xem bằng mắt.

Bộ `infra/trien-khai` kèm Prometheus đọc số đo và Alertmanager gửi email. Luật nằm ở [canh-bao.yml](../infra/trien-khai/canh-bao.yml): "Gọi ngay" nhắc lại mỗi giờ, mức khác mỗi 12 giờ. **Chưa có** nơi gom log và nơi kiểm tra trang từ bên ngoài; cả máy chủ chết thì chỉ nơi bên ngoài mới báo được.

| Cảnh báo | Lấy từ | Mốc | Mức |
|---|---|---|---|
| Hệ thống không sẵn sàng | Không đọc được số đo, hoặc `thayquyt_dependency_up` bằng 0 | 90 giây | Gọi ngay |
| Máy chấm nghỉ | `thayquyt_judge_up` bằng 0 | 5 phút | Gọi ngay nếu đang có kỳ thi |
| Bài chờ chấm lâu nhất | `thayquyt_submissions_oldest_seconds` | Hơn 300 | Trong giờ |
| Bài máy chấm báo hỏng | `thayquyt_submissions_broken_last_hour` | Hơn 5 | Trong giờ |
| Tỉ lệ trả 5xx | `thayquyt_http_requests_total` | Hơn 1% trong 5 phút | Gọi ngay |
| p95 của API | `thayquyt_http_request_duration_seconds` | Hơn 0,5 giây trong 10 phút | Trong giờ |
| Thư không gửi được | `thayquyt_mail_failed`, `thayquyt_mail_oldest_seconds` | Có thư hỏng mới, hoặc chờ hơn 900 giây | Trong giờ |
| Giao diện hỏng | `thayquyt_client_errors_total` | Tăng hơn 20 trong 10 phút | Trong giờ |
| Ổ đĩa | `node_filesystem_avail_bytes` | Đầy hơn 80% | Trong giờ |
| Sao lưu | `thayquyt_backup_failed`, `thayquyt_backup_last_success_timestamp_seconds` | Thất bại, hoặc 26 giờ chưa có tệp mới | Trong ngày |
| Chứng chỉ TLS (Caddy tự gia hạn) | Dịch vụ kiểm tra từ bên ngoài | Còn dưới 14 ngày | Trong ngày |

Các mốc này là điểm khởi đầu, chỉnh lại sau tháng đầu chạy thật.

## 7. Khi có sự cố

Thứ tự: ghi giờ bắt đầu, xem vừa đổi gì, chặn thiệt hại, báo người trực, rồi mới sửa.

| Hiện tượng | Xem gì | Làm gì |
|---|---|---|
| Không vào được trang | `/health/ready`, log API tìm "Phụ thuộc không sẵn sàng" | Khởi động lại phần hỏng. Vừa triển khai thì quay lui |
| Không ai đăng nhập được | Redis; `TRUST_PROXY_HOPS` | Redis lỗi thì API từ chối đăng nhập có chủ ý. Sửa Redis |
| Bài nộp chờ mãi | `/quan-tri/may-cham`, log worker | Bật lại Judge0 hoặc worker. Bài tự được chấm tiếp, học sinh không cần nộp lại |
| Nhiều SYSTEM_ERROR | Log worker "Chấm thất bại" | Sửa máy chấm trước, rồi bấm chấm lại ở `/quan-tri/may-cham` |
| Trang chậm | Truy vấn lâu trong `pg_stat_activity`, CPU của API | Thêm một bản API. Chạy `pnpm load:test` để tìm chỗ chậm |
| Thư không tới | Log "Chưa gửi được thư", bảng `outbox_events` | Sửa SMTP. Thư còn trong bảng sẽ được gửi lại |
| Sự cố giữa kỳ thi | Giờ bắt đầu và kết thúc sự cố | Câu trả lời đã lưu vẫn còn. Giờ thi không tự bù: giáo viên quyết định thi lại hay mở kỳ thi khác |

Nghi lộ dữ liệu hoặc bị chiếm quyền:

1. Cô lập: ngắt phần bị nghi, khoá tài khoản liên quan ở `/quan-tri/nguoi-dung` (thu hồi mọi phiên).
2. Giữ chứng cứ: chép log, nhật ký quản trị và một bản sao lưu trước khi sửa. Không xoá máy.
3. Đổi secret theo thứ tự: mật khẩu PostgreSQL và Redis, `AUTH_TOKEN_SECRET`, token Judge0, SMTP. Cần đăng xuất tất cả mọi người thì đặt `revoked_at` cho mọi dòng `refresh_sessions`.
4. Xác định dữ liệu của ai, loại gì, từ lúc nào. Có dữ liệu trẻ em thì báo ngay người quyết định ở mục 1.
5. Thông báo cho cơ quan quản lý và người bị ảnh hưởng: nghĩa vụ và thời hạn cụ thể TBD theo tư vấn pháp lý (tài liệu 08 mục 4).

Trong một tuần sau sự cố, viết một trang: diễn biến theo giờ, nguyên nhân, việc phải làm, ai làm. Không ghi tên hay dữ liệu học sinh vào đó.

## 8. Sức chịu tải

`pnpm load:test [các mức người] [số giây]` dựng PostgreSQL và Redis tạm, nạp 5.000 học sinh và khoảng 260.000 bài nộp giả, rồi cho người giả dùng web. Lệnh không đọc `.env` và không chạm database đang có. Cứ 20 người thì có 1 giáo viên và 3 em đang thi, mỗi người mở một trang khoảng 4 giây một lần.

Đo ngày 24/12/2026, một bản API, mỗi mức 15 giây, không lượt nào lỗi:

| Cùng lúc | Lượt gọi/giây | p95 chung | p95 nộp bài | Mục tiêu (500 ms và 1 giây) |
|--:|--:|--:|--:|---|
| 100 | 43 | 27 ms | 41 ms | Đạt |
| 300 | 121 | 37 ms | 94 ms | Đạt |
| 450 | 195 | 321 ms | 608 ms | Đạt |
| 600 | 255 | 834 ms | 1.188 ms | Không đạt |
| 600 (đo lần hai) | 241 | 1.238 ms | 1.610 ms | Không đạt |

Cách đọc:

- API, database, Redis và cả bộ tạo tải chạy chung một máy cá nhân, nên máy chủ thật sẽ cho số khác. Phải đo lại ở đó.
- Ở mức 600, một nhân CPU của API đã đầy. Cách xử lý trước tiên là chạy thêm bản API.
- 40 em bấm đăng nhập cùng lúc thì mỗi em chờ 0,7 tới 1,3 giây, vì băm mật khẩu cố ý chậm.
- Chưa đo tốc độ chấm bài. Việc này cần máy ảo Judge0 thật.

Lần đo này tìm ra và đã sửa một chỗ chậm: danh sách bài tập mất 1 tới 2 giây khi có 200.000 bài nộp, do đếm số người giải cho cả các trang đã lật qua và do PostgreSQL biên dịch JIT.

## 9. Hỗ trợ người dùng

Kênh tiếp nhận: email, điện thoại và mạng xã hội ở chân trang. Mục tiêu trả lời: TBD, đề xuất một ngày làm việc; việc liên quan an toàn của trẻ thì trong ngày.

| Yêu cầu | Ai làm | Cách làm |
|---|---|---|
| Quên mật khẩu | Support | Gửi thư đặt lại từ `/quan-tri/nguoi-dung`. Không bao giờ hỏi hay đặt mật khẩu hộ |
| Mất cả email | Admin | Xác minh qua giáo viên của lớp. Chưa có chức năng đổi email |
| Nickname xấu | Support | Gỡ nickname, em tự đặt lại |
| Khiếu nại kết quả chấm | Giáo viên | Xem bài nộp. Chỉ bài SYSTEM_ERROR mới chấm lại được |
| Phúc khảo bài thi | Giáo viên của lớp | Chấm tay kèm lời phê, có nhật ký |
| Xin bản sao dữ liệu | Người dùng tự làm | Nút tải dữ liệu ở trang tài khoản |
| Xoá tài khoản | Admin | Xác minh người yêu cầu, ghi sổ, rồi xoá ở trang của tài khoản đó. Không lấy lại được. Dữ liệu còn trong bản sao lưu tới khi bản đó hết hạn |
| Bot không trả lời | Admin | Vào `/quan-tri/bot`, bấm "Gửi câu mẫu" để xem lý do: sai khoá, hết tiền hay model hỏng |
| AI soạn nháp hay báo "chưa đúng dạng" | Admin | Tìm "Bản nháp của AI không đọc được" trong log để biết lý do. Bấm soạn lại, xin ít nội dung hơn, hoặc đổi sang model lớn hơn |
| Không vào được bằng Google | Log "Đăng nhập Google hỏng" | `invalid_client`: sai khoá. Google báo `redirect_uri_mismatch`: khai lại địa chỉ theo mục 3.2 |
| Bot viết luôn lời giải | Admin | Thêm lời dặn ở `/quan-tri/bot` hoặc đổi model. Đổi model nào cũng nên hỏi thử vài câu xin lời giải trước khi cho học sinh dùng |
| Quấy rối, nội dung hại trẻ | Admin | Khoá tài khoản trước, giữ chứng cứ, báo người trực và phụ huynh hoặc nhà trường |

Sổ yêu cầu ghi ngày, loại, cách xác minh, người xử lý và kết quả. Sổ xoá tài khoản cần có mã tài khoản để dùng ở mục 5 bước 5.

## 10. Việc định kỳ

| Nhịp | Việc |
|---|---|
| Hằng ngày | Xem cảnh báo sao lưu, bài SYSTEM_ERROR |
| Hằng tuần | `pnpm db:clean`, xem nhật ký quản trị |
| Hằng tháng | `pnpm db:drill`, cập nhật thư viện và image nền, rà người có vai trò `admin` và `support` |
| Trước kỳ thi lớn | Không triển khai trong 24 giờ, kiểm tra máy chấm, sao lưu |
| Mỗi quý | `pnpm load:test`, đọc lại tài liệu này |
