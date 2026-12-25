---
name: thayquyt-man-hinh
description: Công thức bố cục cho từng màn hình ThayQuyt - trang chủ, danh mục khoá học, dashboard học sinh, trang bài học, khu viết code và nộp bài, Scratch, quiz, phòng thi, contest, thành tích, trang lớp của giáo viên, admin, đăng ký/đăng nhập. Dùng khi thiết kế, dựng mới, sắp xếp lại hoặc vẽ wireframe một trang hay luồng của ThayQuyt, kể cả khi chỉ nói "làm trang luyện tập", "dựng dashboard", "màn hình nộp bài". Dùng cùng skill thayquyt-giao-dien.
---

# Màn hình ThayQuyt

Đọc `thayquyt-giao-dien` trước để có token và phong cách. Skill này trả lời câu hỏi "cái gì đứng đâu và vì sao". Danh sách nội dung bắt buộc nằm ở `docs/07_UI_UX_GUIDELINES.md`, phạm vi ở `docs/02_PRODUCT_REQUIREMENTS.md`; nếu khác nhau thì docs đúng.

## Trước khi dựng

Trả lời bốn câu, viết ngắn trong phần trả lời cho người dùng:
1. Ai mở màn này, lúc nào, bằng máy gì? (Phòng máy trường học thường là màn 1366×768.)
2. Một việc họ phải làm được trong 5 giây đầu?
3. Điểm nghịch duy nhất là gì, hay màn này không nên có?
4. API nào trong `docs/06` cấp dữ liệu? Thiếu thì nêu ra, đừng tự bịa trường dữ liệu.

## Học sinh

**Trang chủ khi đăng nhập.** Khung `.tq-hom-nay`: trái là bài tiếp theo và nút "Học tiếp", phải là mục tiêu hôm nay với cành quýt 14 ngày. Dưới đó `.tq-hai-cot`: cột chính là việc phải làm (bài cần nộp, nhiệm vụ) rồi bảng tin; cột phụ là bài code hôm nay, contest, xếp hạng, bình luận. *Nghịch: cành quýt.*

**Đang học.** Trên cùng là bài đang học dở với bản đồ và nút "Học tiếp", chiếm khoảng hai phần ba chiều rộng. Bên cạnh là việc cần nộp, xếp theo hạn. Lịch học và kỳ thi bên dưới dạng danh sách. Thành tích nằm cuối. Không mở đầu bằng hàng ô số liệu: các em đến để học tiếp, không phải để xem báo cáo. *Nghịch: bản đồ.*

**Bài học.** Cột đọc 65-72 ký tự, mục lục bên trái thu gọn được, thành ngăn kéo ở màn hẹp. Video, quiz, bài code nằm trong mạch đọc. Cuối bài một nút duy nhất dẫn sang việc kế tiếp. Video không tự phát; video bị gỡ thì vẫn đọc được phần chữ. *Nghịch: gần như không, trừ minh hoạ trong nội dung.*

**Khu viết code.** Đây là màn quan trọng nhất.
- Từ 1024px: đề trái, code phải, kéo được vách ngăn, kết quả ở dưới phần code. Tại 1366×768 phải thấy ít nhất 18 dòng code. Header thu còn một hàng. Đã dựng ở `apps/web/src/pages/practice/problem.tsx`, dùng lại `StatementView`, `CodeArea`, `DifficultyMark`, `Bench`, `SubmissionResult`, `VerdictLamp`.
- Dưới 1024px: ba tab Đề bài / Code / Kết quả. Nộp xong tự chuyển sang Kết quả.
- "Chạy thử" là nút phụ, "Nộp bài" là nút chính, đặt xa nhau vừa đủ để không bấm nhầm.
- Ví dụ vào/ra có nút sao chép. Giới hạn thời gian và bộ nhớ luôn thấy.
- Code tự lưu nháp trên máy; tải lại trang không mất bài.
- Máy tính dùng Monaco, màn cảm ứng dưới 1024px dùng CodeMirror 6 (ADR-011) vì Monaco không hỗ trợ trình duyệt di động. Chuyển máy hay xoay màn hình không được mất bản nháp.
- *Nghịch: nét mặt quả quýt ở kết quả chấm. Đề và code phải yên tĩnh.*

**Danh sách bài luyện.** Bảng kẻ dòng: trạng thái, tên bài, chủ đề, độ khó, tỉ lệ đúng. Lọc theo chủ đề và độ khó nằm trên URL để giáo viên gửi link được. Màn hẹp: tên bài ở tầng một, thông tin phụ ở tầng hai.

**Scratch (tiểu học).** `data-khoi="tieu-hoc"`. Mỗi bước một màn: hình lớn, một câu, một nút. Thanh bước là bản đồ. Màn nộp cho chọn hai ô lớn "Dán link dự án" và "Chọn tệp .sb3", có hình chỉ cách lấy link. Tiêu chí chấm viết thành câu các em hiểu: "Nhân vật di chuyển được bằng phím mũi tên". *Nghịch: nhiều nhất.*

**Quiz.** Một câu mỗi màn với tiểu học, danh sách câu với cấp trên. Cả dòng đáp án đều bấm được. Giải thích hiện ngay dưới câu, không phải hộp thoại.

**Phòng thi.** Không nghịch. Đồng hồ theo giờ máy chủ, cố định, đổi sang chữ đậm khi còn 5 phút, không nhấp nháy. Luôn hiện trạng thái lưu: "Đã lưu 09:41:07" hoặc "Mất mạng, bài đang giữ trên máy này". Lưới số câu phân biệt đã làm, chưa làm, đánh dấu bằng hình chứ không chỉ màu. Trước khi nộp, liệt kê câu còn trống.

**Thành tích.** Tiến bộ của chính em đứng trước, xếp hạng đứng sau và chỉ khi em đã bật. Dùng nickname. Huy hiệu ghi rõ điều kiện, huy hiệu chưa đạt cũng xem được. *Nghịch: hình huy hiệu.*

**Bảng xếp hạng.** Nền tối, bục ba hạng đầu đứng sát mép dưới, từ hạng 4 là danh sách có thanh XP. Cạnh đó là vị trí của em và cần bao nhiêu XP để lên một hạng. Không báo tụt hạng. *Nghịch: quả quýt màu riêng của từng em.*

## Công khai

**Trang chủ của khách.** Nền sáng, câu mở đầu bên trái, máy chấm thật tự chạy một lượt bên phải. Kế đó là bảng tin và contest mở cho mọi người, ba lối vào theo cấp học với nội dung khác nhau thật, rồi năm nét mặt của năm kiểu lỗi. Không dùng ảnh học sinh cười trước laptop, không có số học viên hay lời nhận xét nếu chưa có thật. Khách không thấy biệt danh của học sinh. *Nghịch: năm nét mặt và quả quýt ở máy chấm.*

**Danh mục khoá.** Sách xếp như trên giá, lọc theo cấp học trước tiên.

**Đăng ký.** Một cột, ít trường nhất có thể. Mỗi thông tin nhạy cảm (nhóm tuổi) có một câu giải thích lý do hỏi. Luồng đồng ý của phụ huynh đang là TBD trong docs: chừa bước, hỏi Product Owner, không tự quyết.

## Giáo viên và admin

Mọi trang nằm trong khu quản lý có thanh bên (`DeskNav`); trang mới thì thêm một mục vào `GROUPS` ở `apps/web/src/desk-nav.tsx`, không tự vẽ menu riêng.

Mật độ cao, không hình vui, có phím tắt, thao tác hàng loạt. Vẫn cùng phong cách với trang học sinh, không phải bộ form xám.

**Màn danh sách.** Đầu trang gọn, rồi một `ListFrame` chứa cả thanh lọc, bảng và phân trang. Không thả rời tiêu đề, nút, thanh lọc và bảng thành từng khối. Tạo mới bằng `CreateButton`.

**Kệ khoá.** Sách kèm đèn trạng thái, lọc theo trạng thái. Tạo khoá thì bìa đổi theo lúc gõ.

**Trang khoá.** Dùng `Workbench` như mọi màn soạn khác (bài code, Scratch, trắc nghiệm): đầu trang gọn, thanh các phần kèm nút lưu, cột phải là màn học sinh hoặc khung AI. Hai phần: mục lục kéo thả và giới thiệu.

**Soạn bài.** Ba cột: khay khối, chồng khối ghép, màn hình học sinh. Xem trước đổi ngay khi gõ; khối đang sửa được đánh dấu ở màn hình. Bỏ khối thì lấy lại được. Dưới 1024px khay nằm ở đáy, xem trước là một nút.

**Trang lớp.** Mở đầu bằng "Cần chú ý": em nào trễ hạn, bài nào nhiều người sai. Sau đó là ma trận học sinh × bài tập, cột tên và hàng tiêu đề cố định, ô ghi điểm hoặc mã kết quả. Bấm ô mở bài nộp ở ngăn bên phải để không mất chỗ đang xem.

**Chấm bài.** Bài nộp trái, rubric và lời phê phải, có nút sang em kế tiếp. Lời phê hiện với học sinh kèm tên giáo viên, nên cho xem trước.

**Admin.** Bảng, bộ lọc, nhật ký. Thao tác nguy hiểm hiện đúng tên đối tượng và hậu quả. Xoá nhiều phải gõ lại tên.

## Kiểm trước khi xong

Chụp ở 360, 768, 1366 và 1920px. Thử với tên bài dài 80 ký tự, danh sách 0 và 200 dòng, mạng chậm, lỗi API, chỉ dùng bàn phím. Sau đó chạy skill `thayquyt-soi-giao-dien`.
