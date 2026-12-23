# 04. Database Design – PostgreSQL

## 1. Quy ước

- Primary key: UUID.
- Timestamp: `timestamptz`, lưu UTC; hiển thị theo `Asia/Ho_Chi_Minh`.
- Tên bảng/cột: `snake_case`.
- Soft delete chỉ áp dụng khi nghiệp vụ cần; không thay thế chính sách xóa dữ liệu.
- Mọi bảng nghiệp vụ quan trọng có `created_at`, `updated_at`; bảng nhạy cảm có audit.
- Dùng migration có version; không sửa schema production thủ công.
- Dùng enum hoặc lookup table có cân nhắc; tránh enum khó thay đổi nếu trạng thái thường xuyên mở rộng.

## 2. Identity

### users
- id UUID PK
- email CITEXT UNIQUE
- password_hash
- display_name
- avatar_url nullable
- status: active (mặc định), suspended, deleted
- email_verified_at nullable
- last_login_at nullable
- created_at, updated_at

### student_profiles
- user_id UUID PK/FK users
- education_level_id FK
- grade nullable
- public_nickname nullable
- age_group nullable (mã nhóm tuổi; ngưỡng TBD)
- birth_year nullable (chỉ thu thập nếu chính sách bắt buộc)
- profile_visibility
- learning_goal nullable

### teacher_profiles
- user_id UUID PK/FK users
- bio, expertise, approval_status

### roles / permissions / user_roles / role_permissions
RBAC nhiều-nhiều; có scope nếu giáo viên chỉ quản lý một số lớp/khóa học.

### refresh_sessions
- id, user_id, token_hash, previous_token_hash, rotated_at, expires_at, revoked_at, device_label, created_at

Không lưu refresh token plaintext. `previous_token_hash` giữ hash ngay trước lần xoay gần nhất để phát hiện token cũ bị dùng lại.

### user_action_tokens
`id, user_id, purpose, token_hash UNIQUE, expires_at, used_at, created_at`
`purpose`: reset_password. Dùng một lần; không lưu token plaintext.

### guardian_consents (bản nháp, chờ rà soát pháp lý)
`id, student_user_id, guardian_email, relationship, policy_version, status, token_hash, requested_at, granted_at, revoked_at`
`status`: pending, granted, declined, revoked, expired. Giữ lịch sử, không ghi đè bản ghi cũ. Email người giám hộ chỉ dùng cho việc xin đồng ý. Ngưỡng tuổi, trường dữ liệu và cách xác minh: TBD.

## 3. Curriculum and LMS

### education_levels
`id, code, name, sort_order`

### subjects
`id, code, name, description`

### curricula
`id, name, education_level_id, subject_id, version, status, effective_from, effective_to`

### learning_paths
`id, title, description, education_level_id, visibility, status`

### learning_path_items
`id, learning_path_id, course_id, sort_order, is_required`

### courses
`id, slug UNIQUE, title, summary, description, outcomes[], education_level_id, language, difficulty, status, review_note, published_version_id, created_by`
Đây là bản đang soạn. `language`: scratch, cpp, python hoặc rỗng. `difficulty`: basic, intermediate, advanced. `status`: draft, review, published, archived. `subject_id` và `cover_asset_id` thêm khi làm chương trình học và tải ảnh.

### course_versions
`id, course_id, version, title, summary, search_text, education_level_id, language, difficulty, lesson_count, duration_minutes, content_json, published_by, created_at`
Unique `(course_id, version)`. Bản chụp bất biến, tạo mỗi lần xuất bản; `content_json` chứa cả chương và nội dung bài. Học sinh và danh mục công khai chỉ đọc bản mà `courses.published_version_id` trỏ tới, nên giáo viên sửa tiếp không làm đổi bài đang học. `search_text` là tên và tóm tắt đã bỏ dấu.

### course_modules
`id, course_id, title, sort_order, removed_at`
Xoá là đánh dấu `removed_at`, vì bản đã xuất bản và tiến độ học vẫn trỏ tới.

### lessons
`id, module_id, title, lesson_type, content_json, duration_minutes, sort_order, removed_at`
`lesson_type`: theory, practice. Bài không có trạng thái riêng, trạng thái nằm ở khoá học.
`content_json` là cấu trúc block đã validate theo schema; không cho phép HTML/script tùy ý. Các khối hiện có: heading, paragraph, code, video (chỉ mã video YouTube), link (chỉ https). Khối image, file, quiz và problem thêm khi làm module tương ứng.

### enrollments
`id, user_id, course_id, enrolled_at, completed_at`
Unique `(user_id, course_id)`. `completed_at` ghi lần đầu xong hết bài và giữ nguyên khi khoá có thêm bài mới.

### lesson_progress
`id, user_id, lesson_id, course_id, status, started_at, completed_at, updated_at`
Unique `(user_id, lesson_id)`. `status`: in_progress, completed; chưa có dòng nghĩa là chưa mở bài. Bài đã xong không quay về đang học. Phần trăm của khoá tính lúc đọc, theo các bài trong bản đang xuất bản.

## 4. Media and assets

### media_assets
`id, owner_id, storage_provider, object_key, original_name, mime_type, size_bytes, checksum, visibility, created_at`

### lesson_media
`id, lesson_id, provider, external_id, url, title, sort_order`
Không tải video YouTube về storage.

## 5. Problem and Judge

### problems
`id, slug UNIQUE, title, difficulty, languages, time_limit_ms, memory_limit_mb, allow_custom_run, statement_json, test_groups_json, status, review_note, published_version_id nullable, created_by, created_at, updated_at`
- Bản đang soạn. Trạng thái và quyền chuyển trạng thái giống `courses`: draft, review, published, archived.
- `languages`: mảng mã nội bộ (`cpp17`, `python3`). Mã Judge0 tương ứng nằm trong cấu hình của Judge Worker, không nằm trong database.
- `statement_json`: `story`, `inputFormat`, `outputFormat`, `constraints` (văn bản thường, không có HTML) và `samples` (`input`, `output`, `note`), tối đa 5 ví dụ.
- `test_groups_json`: các nhóm test ẩn, mỗi nhóm có `name`, `points`, `tests` (`input`, `output`). Để riêng cột để truy vấn công khai không đọc nhầm. Không bao giờ trả qua API công khai.
- `allow_custom_run`: bài có cho chạy thử hay không, mặc định bật.

Giới hạn: 20 nhóm, 50 test mỗi nhóm, 20000 ký tự mỗi ô, 300000 ký tự cho cả bộ test. Bộ test nằm trong PostgreSQL ở mức này; test lớn hơn cần object storage, cách lưu TBD.

### problem_versions
`id, problem_id, version, title, difficulty, languages, time_limit_ms, memory_limit_mb, allow_custom_run, statement_json, test_groups_json, search_text, published_by, created_at`
Unique `(problem_id, version)`. Bản chụp bất biến, tạo mỗi lần xuất bản. Học sinh chỉ đọc bản mà `problems.published_version_id` trỏ tới. Nhờ đó sửa bộ test không làm đổi kết quả của bài đã nộp.

Checker riêng (nhiều đáp án đúng, sai số thực) chưa có. Cách so hiện tại ở tài liệu 05 mục 6.

### submissions
`id, problem_id, problem_version_id, user_id, client_request_id, language_code, source_code, status, verdict nullable, score nullable, group_results_json nullable, compile_output nullable, execution_time_ms, memory_kb, submitted_at, queued_at, judged_at, updated_at`
- Unique `(user_id, client_request_id)` để chống nộp trùng.
- `status` là tiến trình: QUEUED, RUNNING, FINAL. `verdict` và `score` chỉ có khi FINAL (CHECK). Máy chấm hỏng là verdict SYSTEM_ERROR, không phải một trạng thái riêng.
- `group_results_json` là điểm và verdict từng nhóm test, chỉ gồm phần học sinh được xem.
- `execution_time_ms` và `memory_kb` là giá trị lớn nhất trong các test.
- `queued_at` là lần vào hàng chờ gần nhất, khác `submitted_at` khi quản trị viên cho chấm lại. Thời gian chờ ở trang theo dõi tính từ cột này.
- `updated_at` dùng để worker tìm bài đứng yên quá lâu và xếp hàng lại.
- Index `(user_id, submitted_at DESC)`, `(problem_id, verdict)`, và index riêng cho các bài chưa FINAL.
- Hiện chỉ có luyện tập tự do. Khi làm bài giao và kỳ thi sẽ thêm `assignment_item_id`, `exam_attempt_id`, `exam_item_id` nullable. CHECK khi đó: chỉ một ngữ cảnh, và cặp kỳ thi phải cùng có hoặc cùng null.

Cân nhắc lưu source code sang object storage khi quy mô lớn.

### submission_test_results
`id, submission_id, group_index, test_index, verdict, judge0_status_id, execution_time_ms, memory_kb, judged_at`
Unique `(submission_id, group_index, test_index)`, là vị trí của test trong `problem_versions.test_groups_json` mà bài nộp trỏ tới. Mỗi dòng là một test đã chấm xong, nên thử lại sau sự cố chỉ chạy tiếp phần còn thiếu. `judge0_status_id` giữ trạng thái gốc để phân loại lại khi chỉnh ngưỡng bộ nhớ, để trống khi chấm bằng go-judge. API không trả bảng này.

### Lượt chạy thử (không có bảng)
Lượt chạy thử chỉ nằm trong Redis với TTL 15 phút, không lưu vào PostgreSQL. Mất Redis thì học sinh chạy lại, không ảnh hưởng dữ liệu học tập.

Chưa có bảng `judge_events`: trạng thái gốc đã nằm ở `submission_test_results`, còn lịch sử thử lại nằm trong log của worker. Thêm khi cần tra cứu sự cố lâu dài.

## 6. Scratch

### scratch_activities
`id, slug UNIQUE, title, difficulty, content_json, status, review_note, published_version_id nullable, created_by, created_at, updated_at`
- Bản đang soạn. Trạng thái và quyền chuyển trạng thái giống `courses`.
- `content_json`: `goal`, `steps` (tối đa 12), `starterUrl` nullable, `resources` (`title`, `url` https, tối đa 5), `criteria` (`text`, `points`, tối đa 8, tổng 100 khi xuất bản). Văn bản thường, không có HTML. Mọi phần học sinh đều đọc được.

### scratch_activity_versions
`id, activity_id, version, title, difficulty, content_json, search_text, published_by, created_at`
Unique `(activity_id, version)`. Bản chụp bất biến, tạo mỗi lần xuất bản.

### scratch_submissions
`id, activity_id, activity_version_id, user_id, project_url, note, status, submitted_at, points nullable, score nullable, feedback nullable, reviewer_id nullable, reviewed_at nullable`
- `status`: SUBMITTED, REVIEWED. Năm cột kết quả chỉ có khi REVIEWED và phải có đủ (CHECK).
- `points` là điểm từng tiêu chí, theo thứ tự trong phiên bản bài mà dự án trỏ tới.
- Mỗi học sinh có tối đa một dự án đang chờ cho mỗi bài (unique một phần trên `(activity_id, user_id)`). Nộp lại thì thay link của dòng đó; sau khi chấm thì tạo dòng mới.
- `project_url` luôn lưu dạng `https://scratch.mit.edu/projects/<số>`.
- Hiện chỉ có luyện tập tự do. `assignment_item_id` thêm khi làm bài giao, `asset_id` thêm khi nhận tệp `.sb3`.

## 7. Assessment and exams

### question_bank_items
`id, question_type, prompt_json, explanation, difficulty, status, created_by`

### question_options
`id, question_id, content_json, is_correct, sort_order`
Không trả `is_correct` trước khi attempt được chấm/công bố.

### quizzes
`id, title, settings_json, status`

### quiz_questions
`quiz_id, question_id, points, sort_order`

### quiz_attempts
`id, quiz_id, user_id, assignment_item_id nullable, started_at, submitted_at, score, status`

### quiz_answers
`id, attempt_id, question_id, answer_json, awarded_points nullable, saved_at`
Unique `(attempt_id, question_id)`.

### exams
`id, title, description, starts_at, ends_at, duration_minutes, settings_json, status, created_by`

### exam_items
`id, exam_id, item_type, question_id nullable, problem_id nullable, points, sort_order`
`item_type`: question hoặc problem. CHECK: có đúng một trong `question_id`, `problem_id`, khớp với `item_type`.

### exam_participants
`exam_id, user_id, status, registered_at`
PK `(exam_id, user_id)`. Dùng khi kỳ thi giới hạn đối tượng hoặc cần đăng ký trước.

### exam_attempts
`id, exam_id, user_id, started_at, submitted_at, score, status, last_saved_at`

### exam_answers
`id, attempt_id, exam_item_id, answer_json nullable, awarded_points nullable, feedback nullable, saved_at`
Unique `(attempt_id, exam_item_id)`. Với bài code, mã nguồn nằm ở `submissions`; dòng này chỉ giữ điểm được tính.

### assignments
`id, classroom_id nullable, course_id nullable, title, instructions_md, opens_at, due_at, late_policy, max_attempts nullable, scoring_policy, status, created_by`
CHECK: có ít nhất một trong `classroom_id`, `course_id`. `scoring_policy`: best hoặc last.

### assignment_items
`id, assignment_id, item_type, problem_id nullable, quiz_id nullable, scratch_activity_id nullable, prompt_md nullable, points, sort_order`
`item_type`: problem, quiz, scratch, file, url, text. CHECK: đúng khoá ngoại tương ứng với loại.

### assignment_submissions
`id, assignment_item_id, user_id, attempt_no, answer_text nullable, url nullable, asset_id nullable, submitted_at`
Chỉ dùng cho file, url, text. Bài code, quiz, Scratch nằm ở bảng riêng và trỏ về `assignment_item_id`. Unique `(assignment_item_id, user_id, attempt_no)`.

### assignment_grades
`assignment_item_id, user_id, auto_score nullable, manual_score nullable, final_score nullable, feedback nullable, status, graded_by nullable, graded_at nullable`
PK `(assignment_item_id, user_id)`. Điểm giáo viên sửa phải ghi audit.

### Quyền xem bài nộp của giáo viên
Từ bài nộp lấy `assignment_item_id`, tới `assignments`, rồi tới lớp hoặc khoá học mà giáo viên phụ trách. Bài luyện tập tự do không có ngữ cảnh nên giáo viên không xem được. Bài thi chỉ người phụ trách kỳ thi xem được.

Bảng cho contest (đăng ký, scoreboard) sẽ thiết kế khi bắt đầu hạng mục P1.

## 8. Classroom

### classrooms
`id, name, description, teacher_id, join_code, status`

### classroom_members
`classroom_id, user_id, member_role, joined_at, status`

### classroom_schedules
`id, classroom_id, title, starts_at, ends_at, timezone, meeting_provider, meeting_url, status`

### attendance
`id, schedule_id, user_id, attendance_status, checked_in_at, note`

## 9. Gamification

### xp_transactions
`id, user_id, source_type, source_id, points, reason, idempotency_key UNIQUE, created_at`
XP là ledger bất biến; điều chỉnh bằng transaction bù, không sửa lịch sử tùy tiện.

### badges
`id, code UNIQUE, title, description, icon_url, criteria_json`

### user_badges
`user_id, badge_id, awarded_at, source_json`

### leaderboard_seasons
`id, name, starts_at, ends_at, status`

### leaderboard_snapshots
`id, season_id, user_id, xp_total, rank, calculated_at`

## 10. Notification and audit

### notifications
`id, user_id, type, title, body, data_json, read_at, created_at`

### audit_logs
`id, actor_user_id, action, resource_type, resource_id, before_json, after_json, ip_hash, created_at`

### outbox_events
`id, aggregate_type, aggregate_id, event_type, payload_json, published_at, created_at`
Thư đặt lại mật khẩu đi qua bảng này; payload không chứa token vì token chỉ được tạo lúc gửi. `attempts` và `available_at` dùng để thử lại, giãn dần, tối đa 8 lần.

Dùng transactional outbox khi cần đảm bảo sự kiện không mất giữa transaction DB và queue.

## 11. Indexing and data lifecycle

- Index foreign keys và cột lọc/sắp xếp phổ biến.
- Dùng partial index cho trạng thái active nếu phù hợp.
- Submission và audit có thể partition theo thời gian khi đạt quy mô lớn.
- Định nghĩa retention cho logs, source code, file upload và dữ liệu thi.
- Không xóa cascade dữ liệu thành tích/điểm một cách vô tình.
- Có quy trình export/delete account theo chính sách.
- Kiểm thử migration và restore trên staging.
