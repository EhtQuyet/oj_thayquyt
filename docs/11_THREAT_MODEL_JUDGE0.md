# 11. Threat Model – Judge0 và luồng chạy code

Bản nháp Phase 0, cần người phụ trách bảo mật duyệt. Phạm vi: từ lúc học sinh gửi code tới lúc nhận kết quả.

## 1. Tài sản cần bảo vệ

- Test ẩn và đáp án.
- Mã nguồn và tài khoản học sinh, phần lớn là trẻ em.
- Database, Redis, secret của hệ thống chính.
- Tính đúng đắn của điểm và khả năng phục vụ của máy chấm.

## 2. Ranh giới tin cậy

```mermaid
flowchart LR
  B[Trình duyệt] -->|không tin cậy| A[API]
  A --> R[(Redis)]
  A --> D[(PostgreSQL)]
  W[Judge Worker] --> R
  W --> D
  W -->|token, một chiều| J[Judge0 trên máy ảo riêng]
  J --> S[Sandbox: mã học sinh]
```

Máy Judge0 được coi là có thể bị chiếm. Dữ liệu nó trả về là không tin cậy.

## 3. Mối đe dọa

| # | Mối đe dọa | Biện pháp | Trạng thái |
|---|---|---|---|
| T1 | Mã độc thoát sandbox, chiếm máy | Máy ảo riêng, chặn egress, không có secret khác, dựng lại từ image sạch | Chờ hạ tầng (ADR-012) |
| T2 | Từ máy Judge0 đi ngang vào hệ thống chính | Kết nối một chiều từ worker; tường lửa chặn chiều ngược lại | Chờ hạ tầng |
| T3 | Vòng lặp vô hạn, fork bomb, ăn bộ nhớ | Giới hạn CPU, wall time, bộ nhớ gửi theo từng lượt; giới hạn process và file ở cấu hình Judge0 | Một phần đã có |
| T4 | Mã học sinh gọi mạng để lộ đề hoặc test | `enable_network: false` và chặn egress | Một phần đã có |
| T5 | In test ẩn ra output | Test ẩn chỉ trả verdict, không trả output; chạy thử không nạp test ẩn, đáp án không gửi sang Judge0 | Đã làm, có test |
| T6 | Ngập hàng đợi | Rate limit theo user, một lượt chạy thử mỗi user, hai hàng đợi riêng và chạy thử được ít chỗ hơn | Đã làm; API đã đo tải, ngưỡng của máy chấm chờ máy Judge0 thật |
| T7 | Xem kết quả của người khác | Kiểm tra chủ sở hữu ở API, ID ngẫu nhiên, trả 404 | Đã làm, có test |
| T8 | Judge0 bị chiếm và trả kết quả giả | Kiểm tra schema phản hồi; với kỳ thi, cho phép chấm lại | Một phần đã có |
| T9 | Mã nguồn lọt vào log hoặc queue | Job chỉ mang `runId`; lỗi không kèm nội dung phản hồi | Đã có |
| T10 | Output rất lớn làm đầy Redis | Cắt 64 KB mỗi luồng, TTL 15 phút | Đã có ở worker |
| T11 | Lỗi máy chấm bị tính là sai bài | Lỗi hạ tầng tách riêng thành SYSTEM_ERROR, có retry | Đã có |

## 4. Rủi ro còn lại

- go-judge trên máy phát triển chung máy với database và cần privileged: T1, T2 không được giảm thiểu ở đó. Chỉ chấp nhận khi mã được chấm là của chính người phát triển (ADR-012).
- Privileged làm tăng hậu quả của lỗ hổng trong Judge0 hoặc kernel. Chấp nhận chỉ khi đủ điều kiện ADR-012.
- Phân loại MEMORY_LIMIT là suy luận, có thể nhầm với RUNTIME_ERROR khi chương trình crash gần ngưỡng.

## 5. Điều kiện trước khi mở cho học sinh thật

- [ ] T1, T2 được kiểm thử trên máy ảo thật.
- [ ] Bộ mẫu mã độc (fork bomb, ghi đầy đĩa, gọi mạng, đọc file hệ thống) chạy trên staging và bị chặn.
- [ ] Có quy trình cập nhật Judge0 khi có bản vá.
