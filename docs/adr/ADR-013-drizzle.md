# ADR-013: Dùng Drizzle làm ORM

- Trạng thái: **Chấp nhận tạm** cho Phase 0, Product Owner xác nhận trước Phase 1.
- Ngày: 23/12/2026

## Bối cảnh
Tài liệu 10 yêu cầu chọn Prisma hoặc Drizzle sau prototype và không trộn hai ORM.

## Quyết định
Dùng Drizzle với driver `pg`.
- Migration là file SQL đọc và sửa được, hợp với CHECK, partial index và extension mà tài liệu 04 cần.
- Không có bước sinh client, chạy thẳng TypeScript trên Node 24.
- Test chạy migration thật trên PGlite (PostgreSQL trong bộ nhớ), không cần Docker.

## Đánh đổi
- Drizzle không tự sinh migration lùi. Mỗi migration phá vỡ tương thích phải ghi cách rollback trong PR.
- Drizzle chưa có bản 1.0 ổn định, nâng phiên bản cần đọc changelog.

## Quy tắc
Không sửa file migration đã chạy ở staging hoặc production; luôn tạo migration mới.
