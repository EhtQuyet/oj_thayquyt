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

## 5. Môn Toán cho cả ba cấp

Khảo sát ngày 31/12/2026. Chủ dự án chốt làm cả tám mục; đã làm xong ngày 31/12/2026, yêu cầu ghi ở FR-07.18 tới FR-07.24 của tài liệu 02.

### 5.1. Học sinh đang được kiểm tra thế nào

| Cấp | Hình thức | Phần mềm cần có | Nguồn |
|---|---|---|---|
| Tiểu học | Kiểm tra cuối kỳ, lớp 4 và 5 thêm giữa kỳ. Thang 10, không có điểm lẻ, có nhận xét, đề theo ba mức. Không dùng điểm để so các em với nhau | Điểm nguyên kèm lời nhận xét, không xếp hạng theo điểm kiểm tra | [Thông tư 27/2020](https://hoatieu.vn/phap-luat/thong-tu-so-27-2020-tt-bgddt-quy-dinh-danh-gia-hoc-sinh-tieu-hoc-203443) |
| Trung học, kiểm tra định kỳ | Ma trận tham khảo: nhiều lựa chọn 3 điểm, đúng/sai 2, trả lời ngắn 2, tự luận 3. Công văn nêu áp dụng cho THPT từ học kỳ 2 năm học 2024-2025 | Bốn phần trong một đề, có tự luận | [Công văn 7991](https://hoatieu.vn/phap-luat/cong-van-7991-bgddt-gdtrh-2024-kiem-tra-danh-gia-cap-thcs-thpt-227764) |
| Thi vào lớp 10 | Mỗi tỉnh một khác. Hà Nội năm 2026: tự luận 120 phút. TP.HCM năm 2027: 7 bài, 14 câu | Tự luận nhiều ý, chấm từng ý | [Hocmai](https://huongnghiep.hocmai.vn/cap-nhat-de-thi-mon-toan-tuyen-sinh-lop-10-ha-noi-nam-2026-2027), [Tiền Phong](https://tienphong.vn/tphcm-giam-so-cau-trong-de-thi-toan-tuyen-sinh-vao-lop-10-post1907267.tpo) |
| Tốt nghiệp THPT | 90 phút: 12 câu chọn đáp án (0,25 điểm), 4 câu đúng/sai (tối đa 1 điểm), 6 câu trả lời ngắn (0,5 điểm) | Đề đúng khuôn, thang 10 | [Quyết định 764](https://luatvietnam.vn/giao-duc/quyet-dinh-764-qd-bgddt-2024-cau-truc-de-thi-ky-thi-tot-nghiep-thpt-tu-2025-302643-d1.html) |

### 5.2. Phần mềm còn thiếu gì (trước khi làm)

- **Trả lời ngắn so theo chữ.** Đã thử: đáp án `0,5` thì `1/2` bị tính sai; đáp án `1;2` thì `2; 1` và `1 ; 2` cũng sai; `x = 2`, `12 cm`, `√12` với `2√3`, `(x+1)^2` với `x^2+2x+1` đều sai. Người soạn phải tự liệt kê từng cách viết.
- **Chưa có câu tự luận**, nên chưa làm được đề vào lớp 10 và phần 3 điểm của đề định kỳ.
- **Điểm mỗi câu là số nguyên**, nên chưa ghi được 0,25 điểm.
- **Chưa có hình vẽ và đồ thị tương tác**, chỉ có ảnh.
- **Nội dung Toán mới có lớp 6 tới lớp 9**: 2 khoá, 5 bộ, 50 câu. Tiểu học và THPT chưa có gì.

### 5.3. Đề xuất theo thứ tự

| # | Tính năng | Cấp | Công |
|---|---|---|---|
| T1 | Chấm đáp số theo giá trị: phân số, số thập phân, căn, tập nghiệm, biểu thức, đơn vị. Kèm bàn phím ký hiệu toán | Cả ba | Vừa |
| T2 | Câu tự luận nhiều ý: gõ hoặc chụp ảnh bài làm, giáo viên chấm từng ý theo thang điểm, ghi nhận xét, trả bài | Cả ba | Lớn |
| T3 | Khuôn đề có sẵn cho từng cấp, điểm lẻ 0,25, quy về thang 10, bốc câu từ ngân hàng | Cả ba | Vừa |
| T4 | Bản đồ kiến thức theo lớp và mạch: Số và Đại số, Hình học và Đo lường, Thống kê và Xác suất. Mỗi em thấy chỗ vững, chỗ hổng và bài nên làm tiếp | Cả ba | Vừa |
| T5 | Câu đổi số: soạn một lần, mỗi em và mỗi lần làm lại có số khác. Gợi ý mở từng bước | Cả ba | Vừa |
| T6 | Hình học và đồ thị kéo được, học sinh đánh dấu điểm hay vẽ đường làm câu trả lời | THCS, THPT | Lớn |
| T7 | Dạng bài cho em nhỏ: điền ô trống, nối, kéo thả sắp xếp, đặt tính dọc, nút nghe đọc đề | Tiểu học | Vừa |
| T8 | Nội dung cho lớp 1 tới 5 và lớp 10 tới 12 | Tiểu học, THPT | Lớn |

T8 mới có bộ luyện tập: 18 bộ, 274 câu cho lớp 1 tới 5 và 10 tới 12. Chưa có khoá học và tài liệu cho các lớp này. Câu hỏi cần giáo viên Toán đọc lại.

Game cho tiểu học: đã làm cả sáu mục đề xuất: "Hái quýt", "Lật thẻ tìm cặp", "Vườn quýt", "Ếch qua cầu", "Cửa hàng của Quýt" và "Xếp hình" (31/12/2026).

"Hành trình chinh phục kiến thức": đã làm bản đầy đủ (31/12/2026), gồm trang dựng chặng, bản đồ thế giới và tinh thể, giao cho lớp kèm báo cáo, câu sai vào phần ôn lại, 10 chặng cho 7 môn. Thêm cấp, thú cưng và nhiệm vụ mỗi ngày (01/01/2027), hình thú cưng đang là hình tạm. Chưa làm: câu chọn vùng trên ảnh, câu nghe âm thanh. Từ 31/12/2026 game đứng riêng ở màn chọn môn, phủ kín cửa sổ trình duyệt, có tiếng hiệu ứng. Hướng tiếp theo: nhạc nền, cấp của nhân vật tính từ sao và tinh thể, nuôi thú cưng. Câu hỏi cần giáo viên từng môn đọc lại trước khi mở: đã có màn duyệt nhanh (01/01/2027), đọc từng câu kèm đáp án, bấm Đạt hoặc sửa ngay, đạt hết thì mở.

Vật lí và Hoá học lớp 10 (01/01/2027): mỗi môn một khoá 6 bài và 3 bộ trắc nghiệm 10 câu, đang chờ duyệt. Nút báo cáo bình luận và trang xử lý: đã làm (01/01/2027).

T1 và T2 đi trước vì T3, T5 và T6 đều dựa vào cách chấm đó.

### 5.4. Lưu ý

- **Không để AI chấm tự luận thành điểm chính thức.** Tài liệu 01 đã loại việc này. AI chỉ có thể gợi ý, và phải hỏi lại chủ dự án vì khi đó ảnh bài làm của học sinh được gửi ra ngoài.
- **Ảnh bài làm là dữ liệu của trẻ em.** Chỉ em đó và giáo viên của lớp xem được, xoá theo tài khoản, có hạn lưu.
- **Thư viện.** [MathLive và Compute Engine](https://github.com/cortex-js/compute-engine) dùng giấy phép MIT, [JSXGraph](https://jsxgraph.uni-bayreuth.de/home/) dùng LGPL hoặc MIT. [GeoGebra](https://geogebra.org/license) chỉ miễn phí cho mục đích phi thương mại nên không chọn. Compute Engine so được giá trị, nhưng chưa thử với bài làm thật.
- **Giới hạn của khảo sát.** Thông tư và công văn đọc qua bản đăng lại, chưa đối chiếu bản gốc. Chưa có cấu trúc đề vào lớp 10 của Thanh Hoá. Chưa hỏi giáo viên Toán.
