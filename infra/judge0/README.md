# Máy chấm Judge0

Chỉ cần thử nộp bài trên máy cá nhân thì dùng [go-judge](../go-judge/README.md).

Judge0 chạy mã không tin cậy và cấu hình chính thức dùng `privileged: true`. Vì vậy nó phải nằm trên **máy ảo riêng**, không chạy trên máy cá nhân, không chung máy với API, PostgreSQL hay Redis của ThayQuyt. Lý do và điều kiện: [ADR-012](../../docs/adr/ADR-012-co-lap-judge0.md), [threat model](../../docs/11_THREAT_MODEL_JUDGE0.md).

## Dựng máy thử

1. Tạo máy ảo Linux mới, không chứa dữ liệu hay credential nào khác. Kiểm tra phiên bản cgroup mà bản Judge0 định dùng yêu cầu trước khi chọn hệ điều hành.
2. Cài Judge0 theo hướng dẫn phát hành chính thức tại <https://github.com/judge0/judge0/releases>. Ghim phiên bản cụ thể đã có bản vá bảo mật mới nhất, không dùng `latest`.
3. Trong `judge0.conf`: đặt `AUTHN_TOKEN`, mật khẩu PostgreSQL và Redis riêng của Judge0 (sinh ngẫu nhiên), tắt network cho submission, đặt trần CPU, bộ nhớ, số process và kích thước file.
4. Tường lửa: chỉ nhận kết nối từ máy chạy Judge Worker; chặn mọi kết nối đi ra sau khi cài xong.

## Nối với dự án

1. Xem ID ngôn ngữ của bản vừa cài bằng `GET /languages` (kèm header `X-Auth-Token`). ID khác nhau giữa các bản, không chép từ nơi khác.
2. Trong `.env`, đặt `JUDGE_ENGINE=judge0` và điền `JUDGE0_*`.
3. Chạy `pnpm judge:prototype`. Lệnh này chạy 12 mẫu C++/Python và in bảng so sánh, gồm các mẫu vượt bộ nhớ.
4. Nếu mẫu vượt bộ nhớ bị phân loại sai, chỉnh `JUDGE0_MEMORY_LIMIT_RATIO`, hoặc quy tắc trong `apps/judge-worker/src/normalize.ts`, rồi ghi kết quả đo vào ADR-012.
5. Chạy `pnpm dev:worker`. Log báo "Máy chấm sẵn sàng" thì trang làm bài mở nút Chạy thử, và các bài đang chờ được chấm.

Worker cần `DATABASE_URL` và `REDIS_URL` của ThayQuyt. Đáp án của test ở lại worker, máy Judge0 chỉ nhận code và dữ liệu vào.
