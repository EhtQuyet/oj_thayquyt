# 10. AI Coding Rules – ThayQuyt

Tài liệu này là chỉ dẫn bắt buộc cho AI coding agent khi triển khai dự án.

## 1. Working principles

1. Đọc toàn bộ `docs/` trước khi thay đổi kiến trúc hoặc schema.
2. Không tự ý mở rộng MVP; ghi đề xuất vào TODO/ADR.
3. Không giả định yêu cầu chưa được xác nhận. Đánh dấu TBD và hỏi Product Owner.
4. Ưu tiên code đơn giản, typed, testable, maintainable.
5. Không tạo microservice mới nếu module hiện tại đáp ứng được.
6. Không thay đổi API/schema breaking mà không migration và cập nhật tài liệu.
7. Không đưa secret, API key, token hoặc dữ liệu cá nhân vào source control.
8. Mỗi lần tạo hoặc sửa giao diện: đọc skill `thayquyt-giao-dien` trước khi làm, chạy `pnpm ui:soi` và mở trang thật để soi theo skill `thayquyt-soi-giao-dien` trước khi báo xong.

## 2. Stack constraints

- Frontend: React + TypeScript.
- Styling: Tailwind CSS + component library thống nhất.
- Backend: Node.js + TypeScript + Moleculer.
- Database: PostgreSQL.
- Cache/queue: Redis + BullMQ.
- ORM: Drizzle (ADR-013); không trộn hai ORM trong cùng domain.
- Judge: Judge0 integration; không tự thực thi code trong API.
- Editor: Monaco trên máy tính; CodeMirror 6 trên màn cảm ứng dưới 1024px (ADR-011).
- Storage: S3-compatible.
- Package manager: pnpm workspace.
- Container: Docker.

## 3. Code quality

- TypeScript strict mode.
- Không dùng `any` trừ adapter boundary có giải thích.
- Validate request bằng schema (Zod hoặc thư viện thống nhất).
- Business logic không đặt trong React component hoặc controller dày.
- Tách domain service, repository và transport layer theo mức hợp lý.
- Không lặp logic authorization.
- Dùng structured logging có request ID.
- Có unit test cho business rules và integration test cho API quan trọng.
- Không nuốt exception; phân loại lỗi và log phù hợp.

## 4. Security rules

- Mọi endpoint cần authentication/authorization rõ ràng.
- Kiểm tra ownership ở server.
- Không tin userId/role/score/XP do client gửi.
- Không expose internal Judge0 endpoint/key.
- Không expose test ẩn hoặc đáp án trước thời điểm cho phép.
- Upload phải kiểm tra MIME, magic bytes, size và quyền.
- Không render HTML không tin cậy bằng `dangerouslySetInnerHTML`.
- Không lưu refresh token plaintext.
- Không log password, access token, refresh token, private source code hoặc dữ liệu trẻ em không cần thiết.
- Mọi truy vấn DB phải parameterized/ORM-safe.

## 5. Judge-specific rules

- Judge Worker là boundary riêng.
- Chỉ language code allowlist được chấp nhận.
- Server tự map language code sang Judge0 ID.
- Time/memory limits do server cấu hình.
- Không nhận test data hoặc checker từ client.
- Không retry WA/CE/TLE như lỗi hạ tầng.
- Job phải idempotent và có trạng thái rõ ràng.
- Không đánh đồng pending với wrong answer.
- Không đưa source code vào log mặc định.
- Chạy thử không được tạo submission, cộng XP hay đọc test ẩn; kết quả chỉ lưu tạm trong Redis.

## 6. Frontend rules

- Dùng API client tập trung.
- Có loading/error/empty state.
- Form validation client chỉ hỗ trợ UX; server vẫn validate.
- Route guard không thay thế backend authorization.
- Responsive từ mobile.
- Không lưu secret trong localStorage.
- Không gửi analytics có thông tin nhận dạng trẻ em nếu chưa được duyệt.
- Cả hai editor phải lazy-load; mỗi thiết bị chỉ tải một editor.
- Trước khi làm giao diện, đọc `.claude/skills/thayquyt-giao-dien/` và `thayquyt-man-hinh/`; làm xong thì soi bằng `thayquyt-soi-giao-dien/`.

## 7. Database rules

- Mọi thay đổi schema qua migration.
- Migration có up/down hoặc kế hoạch rollback rõ.
- Index theo query thực tế.
- Không cascade delete bừa bãi.
- Timestamp lưu UTC.
- Unique constraint cho idempotency và quan hệ không trùng.
- Seed data không chứa thông tin cá nhân thật.
- Kiểm thử migration trên database rỗng và bản sao staging đã ẩn danh.

## 8. Definition of Done for AI-generated code

Trước khi kết thúc task:
- [ ] Đã đọc yêu cầu và tài liệu liên quan.
- [ ] Đã liệt kê file thay đổi.
- [ ] Lint/typecheck/build pass.
- [ ] Test liên quan pass hoặc ghi rõ lý do chưa chạy.
- [ ] Authorization và validation đã kiểm tra.
- [ ] Không có secret.
- [ ] API/schema/docs cập nhật.
- [ ] Có migration nếu schema thay đổi.
- [ ] Có hướng dẫn test thủ công.
- [ ] Không tự tuyên bố hoàn thành nếu còn lỗi.

## 9. Task execution protocol

Với mỗi yêu cầu:
1. Tóm tắt mục tiêu và phạm vi.
2. Xác định module và tài liệu liên quan.
3. Đưa kế hoạch ngắn, nêu rủi ro.
4. Triển khai theo lát dọc nhỏ.
5. Chạy test.
6. Báo cáo thay đổi, kiểm thử và TODO.
7. Nếu phát hiện mâu thuẫn tài liệu, dừng phần ảnh hưởng và đề xuất ADR thay vì tự đoán.
