# 01. Phân tích nghiệp vụ – ThayQuyt Online Learning Platform

## 1. Tổng quan

ThayQuyt xây dựng nền tảng học Tin học trực tuyến dành cho học sinh toàn quốc, bao phủ ba nhóm:
- Tiểu học: tư duy máy tính, Scratch, dự án sáng tạo.
- THCS: C++, Python, thuật toán, luyện tập, HSG và Chuyên Tin.
- THPT: Tin học theo chương trình giáo dục phổ thông/sách giáo khoa, thực hành lập trình và ôn tập thi tốt nghiệp theo phạm vi chương trình hiện hành.

Sản phẩm kết hợp LMS, Online Judge, thi trực tuyến, nội dung video, lớp học trực tuyến và hồ sơ thành tích.

## 2. Mục tiêu kinh doanh và sản phẩm

### 2.1 Mục tiêu
- Cho phép học sinh tự đăng ký và học trực tuyến từ mọi tỉnh/thành.
- Cung cấp lộ trình học có cấu trúc theo cấp học, môn học và năng lực. Các môn hiện có: Tin học, Toán, Vật lí, Hoá học.
- Giúp giáo viên giao bài, theo dõi tiến độ và đánh giá học sinh.
- Cung cấp môi trường thực hành Scratch/C++/Python.
- Tổ chức kỳ thi, cuộc thi lập trình và thi thử.
- Tạo dữ liệu học tập có thể phân tích để cải thiện chất lượng dạy và học.
- Chuẩn bị nền tảng kỹ thuật cho khóa học trả phí, trung tâm/đối tác và ứng dụng di động ở giai đoạn sau.

### 2.2 Chỉ số đo lường
- Activation: tỷ lệ tài khoản mới hoàn thành hồ sơ và bắt đầu bài học đầu tiên.
- Learning engagement: số ngày học, số bài học hoàn thành, số bài thực hành.
- Course completion: tỷ lệ hoàn thành khóa học.
- Judge success: tỷ lệ submission có verdict hợp lệ; thời gian chấm trung vị/p95.
- Assessment: tỷ lệ tham gia và hoàn thành bài kiểm tra.
- Retention: tỷ lệ học viên quay lại theo tuần/tháng.
- Teacher adoption: số lớp/khóa học có hoạt động.
- Reliability: uptime, lỗi API, queue lag, tỷ lệ job lỗi.

Không dùng XP hoặc số lượng submission làm thước đo duy nhất cho năng lực học sinh.

## 3. Phạm vi sản phẩm

### 3.1 Trong MVP
- Website công khai giới thiệu nền tảng, chương trình và khóa học.
- Đăng ký, đăng nhập; khôi phục mật khẩu qua email.
- Hồ sơ học sinh; lựa chọn cấp học và mục tiêu học.
- Danh mục chương trình, khóa học, chủ đề, bài học.
- Nội dung bài học: văn bản, hình ảnh, tài liệu, video YouTube.
- Theo dõi tiến độ bài học.
- Bài tập lập trình C++ và Python qua Judge0.
- Bài tập Scratch dạng hướng dẫn/dự án; nộp URL dự án hoặc tệp theo quy định. Không coi Scratch là ngôn ngữ chạy qua Judge0.
- Quiz cơ bản.
- Lớp học: danh sách học viên, lịch, link Google Meet/Zoom.
- Giáo viên quản lý khóa học/lớp trong phạm vi được cấp quyền.
- Admin quản trị người dùng, nội dung, bài tập và kỳ thi.
- Bảng thành tích cơ bản, XP có kiểm soát.
- Thông báo trong hệ thống/email cơ bản.
- Báo cáo học tập cơ bản.
- Thanh toán tắt trong MVP; dữ liệu thiết kế sẵn điểm mở rộng nhưng không xây luồng thu tiền.

### 3.2 Sau MVP
- Contest nâng cao, ranking realtime quy mô lớn.
- Thi chống gian lận nâng cao và proctoring.
- Parent Portal đầy đủ.
- AI Tutor / AI Code Review.
- Marketplace nội dung.
- Subscription, thanh toán, coupon, hóa đơn.
- Multi-tenant cho trung tâm/trường học.
- Mobile native app.
- Tích hợp sâu Google Classroom hoặc hệ thống trường học.
- Kho video riêng nếu nhu cầu bản quyền/kiểm soát phát sinh.

### 3.3 Ngoài phạm vi MVP
- Tự xây compiler hoặc sandbox.
- Tự xây nền tảng video conference.
- Thu thập dữ liệu nhạy cảm không cần thiết.
- Cam kết giám sát thi tuyệt đối hoặc chống gian lận tuyệt đối.
- Tự động chấm tự luận bằng AI như kết quả chính thức.

## 4. Vai trò người dùng

| Vai trò | Quyền và trách nhiệm |
|---|---|
| Guest | Xem trang công khai, danh mục khóa học được phép công khai |
| Student | Học, làm bài, nộp code, tham gia lớp/thi, xem thành tích |
| Teacher | Tạo/quản lý nội dung được phân quyền, lớp, bài tập, chấm bài |
| Content Editor | Biên tập chương trình, bài học, media |
| Exam Manager | Tạo và vận hành kỳ thi/contest |
| Support | Hỗ trợ tài khoản, tiếp nhận báo cáo; không mặc định xem dữ liệu riêng tư |
| Admin | Quản trị hệ thống, phân quyền, cấu hình |
| Parent (future) | Xem thông tin trẻ đã liên kết và được xác minh |

RBAC phải kiểm tra ở backend. Ẩn nút trên giao diện không được xem là biện pháp phân quyền.

## 5. Quy trình nghiệp vụ chính

### 5.1 Đăng ký và bắt đầu học
1. Người dùng truy cập website.
2. Đăng ký bằng email và mật khẩu, hoặc bằng tài khoản Google; email không được trùng. Đăng ký xong vào học luôn, không có bước kích hoạt.
3. Khai báo tên hiển thị, nhóm tuổi (chỉ hỏi năm sinh nếu chính sách bắt buộc), cấp học và mục tiêu. Nếu nhóm tuổi cần người giám hộ đồng ý thì chuyển sang bước xin đồng ý trước khi kích hoạt đầy đủ (luồng TBD).
4. Hệ thống tạo hồ sơ Student.
5. Học sinh chọn khóa học và đăng ký miễn phí.
6. Dashboard hiển thị lộ trình, bài học tiếp theo và nhiệm vụ.

### 5.2 Học bài
1. Học sinh mở khóa học/chủ đề/bài học.
2. Hệ thống kiểm tra quyền truy cập và điều kiện tiên quyết.
3. Hiển thị nội dung đa phương tiện.
4. Ghi nhận tiến độ theo sự kiện phù hợp (mở bài, hoàn thành, quiz, thời gian xem nếu có).
5. Khi đạt điều kiện, đánh dấu hoàn thành và cập nhật tiến độ khóa học.

### 5.3 Làm bài lập trình
1. Học sinh mở đề, đọc mô tả và ví dụ.
2. Chọn C++ hoặc Python.
3. Viết code trên trình soạn thảo (Monaco trên máy tính, CodeMirror 6 trên màn cảm ứng nhỏ).
4. Chạy thử bằng custom input (nếu được bật).
5. Submit; backend xác thực quyền, giới hạn tần suất và lưu submission.
6. Judge integration gửi tác vụ tới Judge0 qua worker.
7. Nhận kết quả, chuẩn hóa verdict, lưu kết quả.
8. Giao diện cập nhật trạng thái; giáo viên xem lịch sử nếu bài thuộc lớp được giao.

### 5.4 Giáo viên giao bài
1. Giáo viên tạo/chọn bài tập.
2. Chọn lớp, thời hạn, số lần nộp và cách tính điểm.
3. Hệ thống thông báo học sinh.
4. Học sinh nộp bài.
5. Giáo viên xem trạng thái nộp, kết quả tự động và nhận xét.
6. Báo cáo tổng hợp theo lớp.

### 5.5 Tổ chức lớp online
1. Giáo viên tạo lớp và lịch học.
2. Chọn nhà cung cấp Meet hoặc Zoom.
3. Nhập link cuộc họp hoặc tạo qua API khi đã cấu hình OAuth/ứng dụng và quyền tương ứng.
4. Học sinh được cấp quyền xem link theo thời gian và membership.
5. Hệ thống ghi nhận điểm danh thủ công hoặc qua tích hợp nếu có hỗ trợ.

Không lưu link họp ở nơi công khai; chỉ thành viên lớp được phép xem.

### 5.6 Thi trực tuyến
1. Exam Manager tạo kỳ thi, thời gian, cấu trúc đề và quy tắc.
2. Học sinh đủ điều kiện đăng ký/tham gia.
3. Server xác định thời gian bắt đầu/kết thúc; không tin đồng hồ client.
4. Lưu đáp án và submission có timestamp server.
5. Chấm tự động hoặc chuyển giáo viên chấm.
6. Công bố kết quả theo cấu hình.
7. Ghi audit cho thao tác nhạy cảm.

## 6. Quy tắc nghiệp vụ

- Nội dung khóa học có trạng thái Draft, Review, Published, Archived.
- Chỉ nội dung Published mới hiển thị cho học sinh, trừ preview được cấp quyền.
- Một khóa học có thể gắn nhiều lộ trình; không nhân bản nội dung nếu chỉ khác cách sắp xếp.
- Tiến độ bài học phải idempotent khi nhận sự kiện lặp.
- XP phải phát sinh từ giao dịch có nguồn, không cho client tự gửi số XP.
- Chỉ tính XP một lần cho cùng một điều kiện nhận thưởng, trừ nhiệm vụ lặp được cấu hình.
- Verdict của Judge0 phải được chuẩn hóa; trạng thái chưa hoàn tất không được tính là sai.
- Test ẩn, đáp án và cấu hình checker không trả về frontend.
- Kỳ thi dùng thời gian server; xử lý nộp sát giờ theo grace period cấu hình.
- Xếp hạng phải công bố dữ liệu tối thiểu, cho phép nickname/avatar thay vì họ tên thật.
- Xóa tài khoản cần quy trình xử lý dữ liệu và lưu trữ theo chính sách pháp lý.
- Dữ liệu học sinh chưa thành niên cần được bảo vệ theo quy định Việt Nam hiện hành; cần rà soát pháp lý trước khi phát hành.

## 7. Giả định và câu hỏi còn mở

- TBD (chặn public beta, cần chốt ở Phase 0): độ tuổi tối thiểu, ngưỡng tuổi cần người giám hộ đồng ý, cách xác minh người giám hộ và phạm vi được dùng khi chưa có đồng ý.
- TBD: quy mô tải ban đầu và mục tiêu concurrent users.
- TBD: chính sách công khai profile, ranking và nickname.
- Tạm chọn, chờ xác nhận: giáo viên gửi duyệt, biên tập viên hoặc quản trị xuất bản. Người duyệt được xuất bản cả khoá mình soạn.
- TBD: Meet/Zoom chỉ lưu link hay tạo meeting qua API.
- TBD: thời hạn lưu submission, log và dữ liệu học tập.
- TBD: quy chế thi, khiếu nại điểm và xử lý sự cố mất kết nối.
