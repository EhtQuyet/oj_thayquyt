# ADR-012: Cách ly Judge0

- Trạng thái: **Đề xuất**, chờ kết quả prototype trên máy ảo thật.
- Ngày: 23/12/2026

## Bối cảnh
Judge0 chạy mã do người dùng gửi. Docker Compose chính thức đặt `privileged: true` cho server và worker, nên thoát khỏi sandbox gần như đồng nghĩa với chiếm máy chủ.

## Quyết định đề xuất
Chạy Judge0 trên máy ảo riêng, coi máy đó là không tin cậy:
- Chỉ Judge Worker gọi vào được, có token.
- Chặn kết nối ra ngoài.
- Không chứa secret của hệ thống khác. Không nối tới PostgreSQL hay Redis của ThayQuyt.
- Dựng lại được từ image sạch.

## Phương án khác
- Không privileged: tốt hơn nếu giới hạn CPU, bộ nhớ, process vẫn đúng. Cần đo.
- Dịch vụ bên ngoài: ít vận hành hơn nhưng gửi mã nguồn học sinh cho bên thứ ba, cần rà soát pháp lý.

## Việc cần làm để chấp nhận
- [ ] Chạy `pnpm judge:prototype` trên máy ảo, ghi bảng kết quả vào đây.
- [ ] Chốt ngưỡng MEMORY_LIMIT cho C++ và Python.
- [ ] Kiểm tra từ trong sandbox không ra được mạng.
- [ ] Kiểm tra từ máy khác không gọi được Judge0.
