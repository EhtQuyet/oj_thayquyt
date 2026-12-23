# 07. UI/UX Guidelines

## 1. Product experience

Thiết kế thân thiện, hiện đại, dễ học; phù hợp học sinh tiểu học tới THPT nhưng không trẻ con hóa toàn bộ sản phẩm.

- Tiểu học: trực quan, nhiều hình minh họa, thao tác đơn giản.
- THCS: ưu tiên thực hành, code editor rõ ràng, tiến độ và thử thách.
- THPT: giao diện tập trung, cấu trúc kiến thức, luyện đề và báo cáo.
- Giáo viên: hiệu quả, bảng dữ liệu, bộ lọc và thao tác hàng loạt.
- Admin: ưu tiên quản trị, audit và kiểm soát nội dung.

### 1.1 Định hướng hình ảnh: "Vở ô ly và lũ bọ"

- **Quyển vở**: giấy trắng kẻ ô ly, mực xanh đen, bìa vở, bút đỏ cho lời phê của giáo viên.
- **Lũ bọ**: mỗi verdict có một con bọ riêng. Giao diện trêu con bọ, không chê học sinh.
- **Ô lò cò**: lộ trình bài học là dãy ô nhảy lò cò.

Mỗi màn hình chỉ có một điểm nghịch chính. Mức độ giảm dần: tiểu học, THCS, THPT, giáo viên/admin. Trong phòng thi tắt hoàn toàn. Quy tắc chi tiết, token và hình minh hoạ nằm trong `.claude/skills/thayquyt-giao-dien/`.

## 2. Navigation

### Public
- Trang chủ
- Chương trình học
- Khóa học
- Luyện tập
- Cuộc thi
- Video
- Đăng nhập / Đăng ký

### Student
- Tổng quan
- Khóa học của tôi
- Lộ trình
- Luyện tập
- Bài tập được giao
- Kỳ thi
- Lớp học
- Thành tích
- Hồ sơ

### Teacher
- Tổng quan
- Khóa học
- Bài học
- Lớp học
- Học viên
- Bài tập
- Bài nộp
- Kỳ thi
- Báo cáo

### Admin
- Dashboard
- Người dùng
- Phân quyền
- Chương trình
- Khóa học
- Bài tập/Judge
- Kỳ thi
- Media
- Cấu hình
- Audit

## 3. Key screens

### Student dashboard
- Tiếp tục học.
- Tiến độ khóa học.
- Bài tập sắp đến hạn.
- Lịch học gần nhất.
- Kỳ thi sắp diễn ra.
- Thành tích gần đây.
- Gợi ý bài tiếp theo.

### Lesson player
- Sidebar mục lục.
- Nội dung chính.
- Video/document/quiz/problem block.
- Nút bài trước/bài tiếp theo.
- Lưu tiến độ.
- Responsive: sidebar chuyển thành drawer trên màn hình nhỏ.

### Coding workspace
- Desktop: đề bài và editor chia cột; kết quả ở panel dưới.
- Mobile: tab Đề bài / Code / Kết quả; không ép layout ba cột.
- Editor hỗ trợ font monospace, theme, line number, resize.
- Máy tính dùng Monaco; màn cảm ứng dưới 1024px dùng CodeMirror 6 (ADR-011). Hai editor dùng chung một interface và chung bản nháp.
- Nút Run và Submit phân biệt rõ.
- Chạy thử: ô nhập input điền sẵn ví dụ đầu tiên của đề, output hiện ngay bên dưới. Ghi rõ "Chạy thử không tính điểm" và không hiển thị như một verdict.
- Hiển thị trạng thái chấm và thời gian chờ.
- Error message dễ hiểu, không lộ test ẩn.

### Teacher class page
- Tổng quan lớp.
- Thành viên.
- Lịch học.
- Bài tập.
- Bảng tiến độ.
- Báo cáo học sinh cần hỗ trợ.

### Exam page
- Đồng hồ theo server, luôn hiển thị, không nhấp nháy.
- Trạng thái lưu: đã lưu lúc nào, hoặc mất mạng và bài đang giữ ở đâu.
- Lưới câu hỏi phân biệt đã làm, chưa làm, đánh dấu.
- Liệt kê câu còn trống trước khi nộp.
- Không minh hoạ vui, không câu đùa.

### Contest page
- Countdown theo server.
- Danh sách bài và trạng thái.
- Điểm hiện tại.
- Quy tắc xếp hạng.
- Cảnh báo trước khi kết thúc.
- Không công bố dữ liệu đối thủ nếu contest đang diễn ra và quy chế không cho phép.

## 4. Design system

- Dùng design tokens cho màu, spacing, radius, typography.
- Màu thương hiệu ThayQuyt chưa chốt. Tạm dùng cam quýt `#ff8a1f` và mực `#1b2440`; gọi qua token để đổi ở một chỗ.
- Font: Be Vietnam Pro (nội dung), Grandstander (tiêu đề cho tiểu học/THCS), Mali (lời phê), JetBrains Mono (code). Tự lưu font, không tải từ bên thứ ba.
- Không dùng màu sắc làm tín hiệu duy nhất cho verdict; luôn có text/icon.
- Component cơ bản: Button, Input, Select, Dialog, Tabs, Table, Card, Badge, Toast, Empty State, Skeleton.
- Có trạng thái loading, empty, error, success cho mọi luồng chính.
- Có xác nhận cho thao tác destructive.
- Form có validation tại client và server.

## 5. Responsive breakpoints

Đề xuất:
- Small: dưới 640px.
- Medium: 640–1023px.
- Large: 1024–1279px.
- XL: từ 1280px.

Ưu tiên mobile usable dù MVP chưa có native app.

## 6. Accessibility and child-friendly UX

- Font đủ lớn, tương phản tốt.
- Vùng chạm đủ rộng.
- Điều hướng bàn phím.
- Alt text cho ảnh.
- Không tự phát video/âm thanh.
- Hạn chế gamification gây áp lực hoặc khuyến khích học quá mức.
- Cho phép ẩn ranking công khai.
- Nội dung và thông báo phù hợp lứa tuổi.
