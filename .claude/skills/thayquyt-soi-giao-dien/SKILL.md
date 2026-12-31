---
name: thayquyt-soi-giao-dien
description: Soi và chấm giao diện ThayQuyt trước khi bàn giao - tìm dấu hiệu "AI làm", lệch phong cách, lỗi tương phản, lỗi dấu tiếng Việt, chữ sáo rỗng, chỗ nghịch sai nơi, rồi sửa. Dùng sau khi viết xong bất kỳ component hoặc trang nào, và khi được nhờ "review giao diện", "nhìn AI quá", "chưa đẹp", "xem lại UI", "sao trông chán thế".
---

# Soi giao diện

## 1. Chạy máy soi

```bash
node .claude/skills/thayquyt-soi-giao-dien/scripts/soi.mjs <thư mục hoặc file giao diện>
```

Script tìm mẫu trong mã nguồn (gradient, kính mờ, emoji, màu ngoài token, chữ sáo...) và tính tương phản của token. Mã thoát 1 khi có LỖI. Trường hợp cố ý thì thêm chú thích `soi-bo-qua: lý do` trên cùng dòng.

Máy chỉ bắt được triệu chứng. Trang sạch lỗi vẫn có thể nhạt, nên phải làm bước 2.

## 2. Nhìn bằng mắt

Bước này bắt buộc với **mọi** lần tạo hoặc sửa giao diện: chủ dự án yêu cầu màn nào làm xong cũng phải soi lại trước khi báo xong. Chưa mở được trang thật thì nói rõ là chưa soi, đừng báo xong.

Mở trang thật, chụp ở 360px và 1366px. Chụp cả trạng thái trống, lỗi, đang sửa và sau khi bấm nút chính, không chỉ màn đầu tiên. Đặt cạnh ảnh trang chủ rồi trả lời:

0. **Cùng một nhà.** Ba tính chất có đủ không: *tinh nghịch* (một điểm nghịch lấy từ năm ý tưởng gốc), *hiện đại* (gọn, rõ thứ bậc, không form xám xếp dọc), *công nghệ* (màn thiết bị, đèn trạng thái, ô nhớ, khối ghép; đều phản ánh dữ liệu thật)? Thiếu một cái là chưa xong.
   Riêng ThayQuyt: đếm nút chính xanh dương (một mỗi vùng nhìn), tìm nút màu cam, bóng mờ, cạnh dưới dày, góc bo ngoài ba nấc, nhãn có nền dùng cho thứ không phải trạng thái, màu riêng của một trang, chữ dưới 13px, và chữ xám nằm trên nền đảo màu.
   Chủ dự án từng chê giao diện khó nhìn: đọc thử một đoạn dài ở 360px, phải nheo mắt là chưa đạt.

   **Đầu trang.** Mở cả trang con, trang làm bài, trang chơi, không chỉ trang đầu của khu, rồi đặt cạnh nhau: có cùng một kiểu khung, có hình, có câu nói việc cần làm không? Thấy chữ nằm trần trên nền hoặc một dải trống dài cạnh tên trang là lỗi, sửa trước khi báo xong. Sửa phần nào của trang cũng phải nhìn lại cả trang từ trên xuống, không chỉ phần vừa sửa. Ở 360px xem ô chọn và nút có thò ra khỏi khung chứa nó không: trang không cuộn ngang vẫn có thể bị.

1. **Che logo.** Còn nhận ra đây là chỗ học lập trình cho học sinh Việt Nam không, hay dán sang trang bán phần mềm kế toán cũng hợp?
2. **Nheo mắt.** Thứ nổi nhất có phải việc chính của màn không?
3. **Đếm trò.** Có đúng một điểm nghịch? Nó có làm chậm việc học không?
4. **Đúng tuổi.** Học sinh lớp 9 có thấy bị coi như em bé không? Em lớp 3 có hiểu mà không cần người lớn không?
5. **Đọc to.** Câu nào không ai nói ngoài đời thì viết lại.
6. **Lúc thua.** Mở trạng thái WA, lỗi mạng, danh sách trống. Em có biết làm gì tiếp không?
7. **Bàn phím.** Đi hết luồng chính bằng Tab và Enter.

## 3. Báo cáo và sửa

Sửa luôn các lỗi rõ ràng. Báo cáo ngắn theo thứ tự ảnh hưởng: vị trí `file:dòng`, vấn đề với học sinh, cách đã sửa. Chỗ cần chủ dự án quyết (màu thương hiệu, phạm vi) thì nêu thành câu hỏi. Nói rõ phần nào chưa kiểm được.

Khi sửa trang nhạt, ưu tiên bớt trước khi thêm: bỏ thẻ, bóng, icon thừa, đổi lại tỉ lệ to nhỏ, thay nội dung chung chung bằng nội dung thật. Thêm trang trí là bước cuối.
