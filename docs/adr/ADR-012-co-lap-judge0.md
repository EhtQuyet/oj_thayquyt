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

## Ngoại lệ: máy phát triển
Người phụ trách dự án đồng ý ngày 23/12/2026: được chạy **go-judge** trong Docker trên máy cá nhân, chỉ để chấm code của chính mình khi phát triển. Cấu hình ở `infra/go-judge`.
- Container này cũng cần `privileged` và chung máy với database phát triển. Rủi ro chỉ chấp nhận được vì không chạy mã của người lạ.
- Cổng chỉ mở cho máy đó, có token, nằm mạng Docker riêng; code được chấm không có mạng.
- Không mở cho học sinh, không dùng cho staging hay production. Hai môi trường đó vẫn cần máy ảo riêng, dù chọn Judge0 hay go-judge.

Kết quả đo với go-judge v1.14.2 (g++ 14.2, Python 3.13, giới hạn 128 MB): 12/12 mẫu của `pnpm judge:prototype` khớp. go-judge tự báo vượt bộ nhớ nên không cần ngưỡng suy đoán. Ngưỡng của Judge0 vẫn chưa đo.

## Phương án khác
- Không privileged: tốt hơn nếu giới hạn CPU, bộ nhớ, process vẫn đúng. Cần đo.
- Dịch vụ bên ngoài: ít vận hành hơn nhưng gửi mã nguồn học sinh cho bên thứ ba, cần rà soát pháp lý.

## Việc cần làm để chấp nhận
- [ ] Chạy `pnpm judge:prototype` trên máy ảo, ghi bảng kết quả vào đây.
- [ ] Chốt ngưỡng MEMORY_LIMIT cho C++ và Python.
- [ ] Kiểm tra từ trong sandbox không ra được mạng.
- [ ] Kiểm tra từ máy khác không gọi được Judge0.
