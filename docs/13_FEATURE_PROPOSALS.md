# 13. Feature Proposals

Khảo sát ngày 24/12/2026. Đây là đề xuất, **chưa phải phạm vi đã chốt**. Chốt mục nào thì chuyển yêu cầu sang [tài liệu 02](02_PRODUCT_REQUIREMENTS.md) và lịch làm sang [tài liệu 09](09_ROADMAP_ACCEPTANCE.md).

## 1. Những gì thấy được

| Nơi | Có gì đáng học | Nguồn |
|---|---|---|
| LQDOJ (chuyên Lê Quý Đôn) | Contest, dò chép bài bằng MOSS, gợi ý bài tập | [GitHub](https://github.com/LQDJudge/online-judge) |
| VNOJ (VNOI) | Kho đề và contest cộng đồng, mời thầy cô tổ chức kỳ thi | [oj.vnoi.info](https://oj.vnoi.info) |
| DMOJ (nền của hai trang trên) | Checker cho bài nhiều đáp án đúng, có sẵn vài checker chuẩn | [Tài liệu DMOJ](https://github.com/DMOJ/docs/blob/master/docs/problem_format/custom_checkers.md) |
| CodeHS (Mỹ) | So độ giống code từng cặp học sinh trong một bài giao, ghi lại chỗ dán code | [CodeHS](https://codehs.com/blog/codehs-academic-integrity-tools-to-support-authentic-learning-a306c74fdb21) |
| Khanmigo (AI của Khan Academy) | Nghiên cứu lớn ở cấp hai không thấy AI làm điểm toán tốt hơn; nhiều em bỏ dùng khi AI chỉ hỏi lại | [KQED](https://www.kqed.org/mindshift/66662/students-didnt-get-answers-from-khanmigo-they-didnt-want-its-questions-either) |
| Thi tốt nghiệp THPT 2026 | 18.691 thí sinh chọn Tin học, năm 2025 là 7.716 | [Đại Đoàn Kết](https://daidoanket.vn/de-tin-hoc-tot-nghiep-thpt-2026-giam-co-hoi-hoc-thuoc.html) |

Nhận xét: các trang chấm bài trong nước mạnh về thi đấu nhưng ít phần dạy học và quản lý lớp. ThayQuyt đã có lớp, bài giao, Scratch và báo cáo, nên nên giữ thế mạnh này và bù những thứ giáo viên đội tuyển đang quen dùng.

## 2. Đề xuất theo thứ tự

| # | Tính năng | Vì sao | Đã có sẵn gì | Công |
|---|---|---|---|---|
| 1 | **Xong 24/12/2026.** Checker chuẩn: số thực có sai số, không kể thứ tự, không kể hoa thường | Thiếu nó thì nhiều đề HSG không đưa lên được | Chỗ so đáp án trong worker | Nhỏ |
| 2 | **Xong 24/12/2026.** Câu đúng/sai bốn ý theo đề tốt nghiệp THPT | Số thí sinh Tin học tăng mạnh, kho câu hỏi cùng dạng còn ít | Trắc nghiệm, kỳ thi, `true_false` một ý | Nhỏ |
| 3 | **Xong 24/12/2026.** Lời giải mở sau khi giải được hoặc sau hạn | Em làm xong biết còn cách nào hay hơn | Khối nội dung bài học, trạng thái đã giải | Nhỏ |
| 4 | **Xong 24/12/2026.** So code giống nhau trong một bài giao hay kỳ thi | Giáo viên hỏi tới đầu tiên khi chấm bài về nhà | Danh sách bài nộp | Vừa |
| 5 | **Xong 24/12/2026.** Contest có bảng điểm, mở cho nhiều lớp | Giữ học sinh quay lại, thu hút trường khác. Đã là P1 | Kỳ thi, chấm theo nhóm test | Lớn |
| 6 | **Xong 24/12/2026.** Lộ trình theo chủ đề: gắn chủ đề cho bài, gợi ý bài kế tiếp | Kho đề lớn lên thì em không biết làm gì tiếp | Danh sách luyện tập, độ khó | Vừa |
| 7 | Tạo tài khoản cả lớp từ tệp Excel | Mở lớp 40 em trong vài phút | Trang lớp, mã vào lớp | Đã làm 25/12/2026. Còn chờ tư vấn pháp lý trước khi dùng với học sinh thật |
| 8 | **Xong 25/12/2026.** Nhân bản contest, bài giao, kỳ thi, bộ trắc nghiệm | Dạy lớp khác hay năm sau không phải soạn lại | Trang soạn của từng loại | Nhỏ |
| 9 | **Xong 25/12/2026.** Tải bảng điểm ra Excel cho contest và kỳ thi | Nộp trường, vào sổ điểm | Báo cáo lớp đã tải được | Nhỏ |
| 10 | Thi lại contest cũ, không tính rating | Contest đã qua thành kho luyện thi | Contest, cách xếp hạng | Vừa |
| 11 | Bài "Tìm lỗi sai": sửa đoạn code có sẵn cho đúng | Hợp với em mới học | Máy chấm, trang làm bài | Vừa |
| 12 | **Xong 25/12/2026.** Gắn video YouTube vào bài luyện tập | Em làm sai biết xem lại chỗ nào | Khối video của bài học | Vừa |
| 13 | **Xong 31/12/2026.** Phiếu kết quả hằng tháng cho phụ huynh, giáo viên tự in hoặc gửi | Phụ huynh nắm được việc học | Báo cáo lớp. Gửi tự động thì cần phiếu đồng ý trước | Vừa |
| 14 | **Xong 25/12/2026.** Đề thi theo loại và năm, có tiến độ từng đề | Học sinh đội tuyển luyện theo đề, không theo bài lẻ | Kho bài code | Vừa |
| 15 | **Xong 25/12/2026.** Thi thử một đề vào lúc bất kỳ, có tính giờ | Tập phân bổ thời gian trước khi thi thật | Cách chấm của contest | Vừa |
| 16 | **Xong 30/12/2026.** Thêm Toán, Vật lí, Hoá học: trang chọn môn, khu riêng từng môn, trắc nghiệm tự luyện, kho tài liệu, công thức | Không chỉ học lập trình | Khoá học, trắc nghiệm, lớp | Lớn |
| 17 | **Xong 30/12/2026.** Quản trị tự thêm môn học, trang chủ là trang chọn môn, nội dung lập trình gom vào `/tin-hoc`, nội dung mẫu THCS | Mở môn mới không cần sửa code | Môn học, kho nội dung | Vừa |
| 18 | **Xong 31/12/2026.** Ôn lại câu sai sau 1, 3, 7 ngày, cho mọi môn | Làm sai một lần rồi thôi thì dễ quên | Lượt làm trắc nghiệm, kỳ thi | Vừa |
| 19 | **Xong 31/12/2026.** Đảo câu và đáp án cho từng học sinh | Thi ở phòng máy, ngồi cạnh khó nhìn bài nhau | Bộ trắc nghiệm, kỳ thi | Nhỏ |
| 20 | **Xong 31/12/2026.** Ngân hàng câu hỏi: gắn chủ đề, mức độ, bốc đề theo ma trận | Ra đề nhanh, dùng lại câu cũ | Bộ trắc nghiệm, AI soạn nháp | Vừa |
| 21 | **Xong 31/12/2026.** In đề ra Word nhiều mã, kèm bảng đáp án | Kiểm tra trên giấy ở lớp không có máy | Đảo đề, nhập đề từ Word | Vừa |
| 22 | **Xong 31/12/2026.** Câu hay sai của bài giao và kỳ thi, tạo bài ôn bằng một nút | Biết cả lớp hổng chỗ nào để dạy lại | Lượt làm trắc nghiệm, kỳ thi | Nhỏ |

Công là ước lượng tương đối: nhỏ là sửa trong một hai phần có sẵn, vừa là thêm bảng và trang mới, lớn là nhiều phần cùng đổi.

## 3. Chưa nên làm

- **Gia sư AI.** *Cập nhật 24/12/2026: chủ dự án đã chọn làm bản hỏi đáp có giới hạn lượt và chỉ gợi ý (FR-12). Các lưu ý dưới đây vẫn đúng khi mở rộng thêm.* Bằng chứng hiện có không cho thấy học tốt hơn, lại tốn tiền theo lượt dùng và gửi bài của trẻ em sang bên thứ ba. Nếu thử thì chỉ giải thích lỗi biên dịch, có giới hạn lượt, giáo viên bật cho từng lớp.
- **Dò chép bài qua MOSS.** MOSS là dịch vụ của Stanford nên phải gửi code học sinh ra ngoài. Mục 4 nên tự so trong máy chủ của mình. Kết quả chỉ để giáo viên xem lại, không tự trừ điểm.
- **Checker do giáo viên tự viết và bài tương tác.** Phải chạy thêm code lạ trong sandbox. Làm sau khi có máy chấm Judge0 riêng.

## 4. Giới hạn của khảo sát

Chỉ dựa trên trang công khai, chưa phỏng vấn giáo viên hay học sinh, chưa dùng thử bằng tài khoản. Không tìm được học phí hiện hành của các nền tảng trong nước. Cấu trúc đề Tin học ở các nguồn chưa khớp nhau, nên trước khi làm mục 2 phải đối chiếu với tài liệu của Bộ GD&ĐT.
