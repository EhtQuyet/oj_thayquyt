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
- email CITEXT UNIQUE nullable: null với tài khoản giáo viên tạo cho học sinh
- username CITEXT UNIQUE nullable: tên tài khoản, chỉ có chữ thường không dấu và số. Mỗi tài khoản phải có email hoặc username
- home_classroom_id FK classrooms nullable: lớp đã tạo tài khoản; chỉ người phụ trách lớp này cấp lại được mật khẩu
- must_change_password: đang dùng mật khẩu tạm
- password_hash nullable: null khi chỉ vào bằng Google
- google_subject UNIQUE nullable: mã cố định của tài khoản Google
- display_name
- avatar_url nullable
- status: active (mặc định), suspended, deleted
- email_verified_at nullable
- email_notices: có gửi thông báo của lớp qua email không, mặc định có
- last_login_at nullable
- created_at, updated_at

### student_profiles
- user_id UUID PK/FK users
- education_level_id FK
- grade nullable
- public_nickname nullable
- bug_color nullable (màu quả quýt đại diện; tên cột có từ hồi dùng hình con bọ; null thì API lấy một màu cố định theo mã tài khoản)
- age_group nullable (mã nhóm tuổi; ngưỡng TBD)
- birth_year nullable (chỉ thu thập nếu chính sách bắt buộc)
- profile_visibility
- learning_goal nullable
- cpp_placement JSONB nullable (lần đánh giá đầu vào C++ gần nhất: `score`, `reviewTopic`, `assessedAt`)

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
`purpose`: reset_password, verify_email. Dùng một lần; không lưu token plaintext.

### guardian_consents (bản nháp, chờ rà soát pháp lý)
`id, student_user_id, guardian_email, relationship, policy_version, status, token_hash, requested_at, granted_at, revoked_at`
`status`: pending, granted, declined, revoked, expired. Giữ lịch sử, không ghi đè bản ghi cũ. Email người giám hộ chỉ dùng cho việc xin đồng ý. Ngưỡng tuổi, trường dữ liệu và cách xác minh: TBD.

## 3. Curriculum and LMS

### education_levels
`id, code, name, sort_order`

### subjects
`id, code UNIQUE, name, description, slug UNIQUE, color, icon, mark, cover_id, sort_order, open`
Quản trị thêm và sửa. Migration 0031 tạo sẵn mười môn; `code` không đổi sau khi tạo, `slug` là đường dẫn khu của môn. `mark` là dòng chữ trên bìa khi chưa có ảnh (`cover_id`). `courses`, `course_versions`, `classrooms`, `quizzes` và `documents` có `subject` (khoá ngoại tới `code`, mặc định informatics) và `grade` nullable (lớp 1 tới 12).

### curricula
`id, name, education_level_id, subject_id, version, status, effective_from, effective_to`

### learning_paths
`id, title, description, education_level_id, visibility, status`

### learning_path_items
`id, learning_path_id, course_id, sort_order, is_required`

### courses
`id, slug UNIQUE, title, summary, description, outcomes[], education_level_id, subject, grade nullable, language, difficulty, status, review_note, published_version_id, cover_id nullable, created_by`
Đây là bản đang soạn. `language`: scratch, cpp, python hoặc rỗng. `difficulty`: basic, intermediate, advanced. `status`: draft, review, published, archived. `cover_id` rỗng thì web chọn bìa mặc định theo tên, ngôn ngữ và môn.

### course_versions
`id, course_id, version, title, summary, search_text, education_level_id, language, difficulty, cover_id nullable, lesson_count, duration_minutes, content_json, published_by, created_at`
Unique `(course_id, version)`. Bản chụp bất biến, tạo mỗi lần xuất bản; `content_json` chứa cả chương và nội dung bài. Học sinh và danh mục công khai chỉ đọc bản mà `courses.published_version_id` trỏ tới, nên giáo viên sửa tiếp không làm đổi bài đang học. `search_text` là tên và tóm tắt đã bỏ dấu.

### course_modules
`id, course_id, title, sort_order, removed_at`
Xoá là đánh dấu `removed_at`, vì bản đã xuất bản và tiến độ học vẫn trỏ tới.

### lessons
`id, module_id, title, lesson_type, content_json, duration_minutes, sort_order, removed_at`
`lesson_type`: theory, practice. Bài không có trạng thái riêng, trạng thái nằm ở khoá học.
`content_json` là cấu trúc block đã validate theo schema; không cho phép HTML/script tùy ý. Các khối hiện có: heading, paragraph, code (`language`: cpp, python, html, sql; HTML chỉ hiện dạng chữ, không chạy), video (chỉ mã video YouTube), link (chỉ https), image và file (trỏ tới `media_assets`). Khối quiz và problem thêm khi làm module tương ứng.

### enrollments
`id, user_id, course_id, enrolled_at, completed_at`
Unique `(user_id, course_id)`. `completed_at` ghi lần đầu xong hết bài và giữ nguyên khi khoá có thêm bài mới.

### lesson_progress
`id, user_id, lesson_id, course_id, status, started_at, completed_at, updated_at`
Unique `(user_id, lesson_id)`. `status`: in_progress, completed; chưa có dòng nghĩa là chưa mở bài. Bài đã xong không quay về đang học. Phần trăm của khoá tính lúc đọc, theo các bài trong bản đang xuất bản.

## 4. Media and assets

### media_assets
`id, owner_id, purpose, object_key UNIQUE, original_name, mime_type, size_bytes, created_at, removed_at nullable`
- `purpose`: lesson_image, lesson_file, scratch, answer, essay (ảnh bài làm tự luận), avatar, course_cover. `users.avatar_id`, `courses.cover_id` và `course_versions.cover_id` trỏ vào đây. `object_key` là chuỗi ngẫu nhiên, không chứa tên tệp hay tên người.
- `removed_at`: tệp đã bỏ, chờ `pnpm db:clean` xoá khỏi kho. Tệp tải lên mà 7 ngày không nơi nào dùng cũng bị xoá. Xoá tài khoản thì xoá luôn tệp của em đó.

### lesson_media
`id, lesson_id, provider, external_id, url, title, sort_order`
Không tải video YouTube về storage.

## 5. Problem and Judge

### problems
`id, slug UNIQUE, title, difficulty, topics, languages, time_limit_ms, memory_limit_mb, allow_custom_run, checker_json, solution_json, statement_json, test_groups_json, status, review_note, published_version_id nullable, created_by, created_at, updated_at`
- Bản đang soạn. Trạng thái và quyền chuyển trạng thái giống `courses`: draft, review, published, archived.
- `languages`: mảng mã nội bộ (`cpp17`, `python3`, `scratch3`). Mã Judge0 tương ứng nằm trong cấu hình của Judge Worker, không nằm trong database.
- `topics`: mảng mã chủ đề, tối đa 3. Danh sách mã và thứ tự học nằm trong `topicSchema` ở `packages/contracts`, API kiểm tra khi lưu. Học sinh thấy chủ đề của bản đã xuất bản.
- `statement_json`: `story`, `inputFormat`, `outputFormat`, `constraints` (văn bản thường, không có HTML) và `samples` (`input`, `output`, `note`), tối đa 5 ví dụ.
- `test_groups_json`: các nhóm test ẩn, mỗi nhóm có `name`, `points`, `tests` (`input`, `output`). Để riêng cột để truy vấn công khai không đọc nhầm. Không bao giờ trả qua API công khai.
- `allow_custom_run`: bài có cho chạy thử hay không, mặc định bật.

Giới hạn: 20 nhóm, 50 test mỗi nhóm, 20000 ký tự mỗi ô, 300000 ký tự cho cả bộ test. Bộ test nằm trong PostgreSQL ở mức này; test lớn hơn cần object storage, cách lưu TBD.

### problem_versions
`id, problem_id, version, title, difficulty, topics, languages, time_limit_ms, memory_limit_mb, allow_custom_run, checker_json, solution_json, statement_json, test_groups_json, search_text, published_by, created_at`
Unique `(problem_id, version)`. Bản chụp bất biến, tạo mỗi lần xuất bản. Học sinh chỉ đọc bản mà `problems.published_version_id` trỏ tới. Nhờ đó sửa bộ test không làm đổi kết quả của bài đã nộp.

`checker_json`: `mode`, `digits`, xem tài liệu 05 mục 6. `statement_json.scratchAsk`: `word` hoặc `line`, không có thì là `word`. Bài nộp `scratch3` lưu ở `source_code` phần khối lệnh dạng JSON, không lưu tệp `.sb3`. `solution_json`: `text`, `cpp17`, `python3`; để riêng cột vì chỉ mở cho người đủ điều kiện.

`statement_json.videos`: tối đa ba video ôn lại, mỗi video có `title` và `link`. `solution_json.video`: liên kết video chữa bài, có thể trống. Liên kết lưu ở dạng `https://youtu.be/<mã>?t=<giây>`. Bài cũ không có hai trường này.

### submissions
`id, problem_id, problem_version_id, user_id, client_request_id, language_code, source_code, status, verdict nullable, score nullable, group_results_json nullable, compile_output nullable, execution_time_ms, memory_kb, submitted_at, queued_at, judged_at, updated_at`
- Unique `(user_id, client_request_id)` để chống nộp trùng.
- `status` là tiến trình: QUEUED, RUNNING, FINAL. `verdict` và `score` chỉ có khi FINAL (CHECK). Máy chấm hỏng là verdict SYSTEM_ERROR, không phải một trạng thái riêng.
- `group_results_json` là điểm và verdict từng nhóm test, chỉ gồm phần học sinh được xem.
- `execution_time_ms` và `memory_kb` là giá trị lớn nhất trong các test.
- `queued_at` là lần vào hàng chờ gần nhất, khác `submitted_at` khi quản trị viên cho chấm lại. Thời gian chờ ở trang theo dõi tính từ cột này.
- `updated_at` dùng để worker tìm bài đứng yên quá lâu và xếp hàng lại.
- Index `(user_id, submitted_at DESC)`, `(problem_id, user_id, verdict)` cho bài nộp ngoài kỳ thi để đếm số người đã thử và đã giải được, `(submitted_at DESC, id DESC)` cho danh sách của người quản lý, và index riêng cho các bài chưa FINAL.
- Ngữ cảnh: `assignment_item_id` (bài giao) `exam_attempt_id` (kỳ thi), `contest_id` (contest) hoặc `trial_id` (thi thử), nhiều nhất một cột có giá trị (CHECK). Trống hết là luyện tập tự do.

Cân nhắc lưu source code sang object storage khi quy mô lớn.

### submission_test_results
`id, submission_id, group_index, test_index, verdict, judge0_status_id, execution_time_ms, memory_kb, judged_at`
Unique `(submission_id, group_index, test_index)`, là vị trí của test trong `problem_versions.test_groups_json` mà bài nộp trỏ tới. Mỗi dòng là một test đã chấm xong, nên thử lại sau sự cố chỉ chạy tiếp phần còn thiếu. `judge0_status_id` giữ trạng thái gốc để phân loại lại khi chỉnh ngưỡng bộ nhớ, để trống khi chấm bằng go-judge. API trả verdict, thời gian và bộ nhớ từng test, không trả `judge0_status_id`.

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

### submission_hints
PK `(submission_id, step)`, `source` (`ai`, `guide`), `text`, `created_at`. Gợi ý sửa lỗi đã mở cho một bài nộp; xoá bài nộp thì xoá theo.

### scratch_submissions
`id, activity_id, activity_version_id, user_id, project_url nullable, asset_id nullable, note, status, submitted_at, points nullable, score nullable, feedback nullable, reviewer_id nullable, reviewed_at nullable`
- `status`: SUBMITTED, REVIEWED. Năm cột kết quả chỉ có khi REVIEWED và phải có đủ (CHECK).
- `points` là điểm từng tiêu chí, theo thứ tự trong phiên bản bài mà dự án trỏ tới.
- Mỗi học sinh có tối đa một dự án đang chờ cho mỗi bài khi luyện tập tự do, và một cho mỗi mục của bài giao (hai unique một phần). Nộp lại thì thay link của dòng đó; sau khi chấm thì tạo dòng mới.
- `project_url` luôn lưu dạng `https://scratch.mit.edu/projects/<số>`.
- `assignment_item_id` có khi nộp cho bài giao. `asset_id` là tệp `.sb3`. Có đúng một trong hai: `project_url` hoặc `asset_id` (CHECK).

## 7. Assessment and exams

Câu hỏi nằm trong JSON của bộ trắc nghiệm hoặc kỳ thi, không có bảng câu hỏi riêng. Lý do: mỗi lượt làm phải giữ nguyên đề như lúc bắt đầu, kể cả khi giáo viên sửa sau đó, nên đằng nào cũng cần bản chụp; tách bảng câu hỏi lúc này chỉ thêm bước ghép. Đảo đề không cần bảng này vì thứ tự nằm ở lượt làm. Ngân hàng câu hỏi đọc thẳng từ JSON của các bộ trắc nghiệm, câu trùng nhau chỉ hiện một lần, nên không có bản thứ hai phải giữ cho khớp. Khi kho lên hàng chục nghìn câu hoặc cần thống kê theo câu thì mới tách bảng.

Một câu hỏi gồm `id, type, prompt, code, options[{id, text, correct}], accepted[], points, explanation, topic?, level?`. `level`: recall, understand, apply. `type`: single, multiple, true_false, statements, short, fill, match, order, column, graph, essay. Tuỳ kiểu có thêm `check` (value là so theo giá trị), `options[].pair` (nối cặp), `column`, `graph`, `rubric[{id, text, points}]`, `hints[]`, `vars[]` và `rule` (câu đổi số). `questions_json` của lượt làm đã thay số xong. Câu `statements` có đúng bốn `options`, `correct` cho biết ý đó đúng hay sai. API bỏ `correct`, `accepted`, `explanation`, `topic` và `level` khi trả đề cho người đang làm.

### quizzes
`id, title, subject, grade nullable, questions_json, duration_minutes nullable, reveal, shuffle, share, created_by, created_at, updated_at`
`shuffle`: đảo câu và đáp án cho từng lượt làm, mặc định false.
`share`: private (chỉ người tạo và admin thấy), review (chờ duyệt, người duyệt thấy), open (mọi học sinh tự luyện được). `reveal` là lúc học sinh xem được điểm và đáp án: submit (nộp xong), closed (sau hạn), never.

### documents
`id, title, description, subject, grade nullable, asset_id, share, created_by, created_at, updated_at`
Tài liệu để tải ở trang của từng môn. `share` như `quizzes`. Tệp nằm ở `media_assets`; xoá tài liệu thì tệp được dọn sau.

### exams
`id, classroom_id, title, instructions, starts_at, ends_at, duration_minutes, questions_json, reveal, shuffle, status, created_by, created_at, updated_at`
- Mỗi kỳ thi thuộc một lớp, thành viên lớp là người được thi, nên không có bảng `exam_participants`. Thi nhiều lớp hoặc phải đăng ký trước: TBD.
- `status`: draft, published. Đã mở thì không sửa được đề; rút về nháp được khi chưa em nào vào thi.

### exam_problems
`exam_id, problem_id, points, sort_order`
PK `(exam_id, problem_id)`. Chỉ nhận bài đang xuất bản.

### attempts
`id, user_id, assignment_item_id nullable, exam_id nullable, practice_quiz_id nullable, questions_json, order_json nullable, answers_json, status, started_at, deadline_at nullable, saved_at, submitted_at, question_score, grades_json, waiting, graded_by nullable, graded_at nullable, collected_at nullable`
- Dùng chung cho trắc nghiệm được giao, kỳ thi và tự luyện, vì cách tính giờ, tự lưu, nộp và công bố giống hệt nhau. CHECK: đúng một trong `assignment_item_id`, `exam_id`, `practice_quiz_id`.
- `questions_json` là bản chụp đề lúc bắt đầu. `answers_json` là câu trả lời theo mã câu hỏi.
- `questions_json` luôn theo thứ tự gốc. `order_json` là thứ tự em này thấy, chốt lúc bắt đầu, null khi không đảo.
- `grades_json`: điểm từng ý và nhận xét của câu tự luận, theo mã câu hỏi. `waiting` là số câu tự luận chưa chấm; khác 0 thì điểm chưa đưa vào báo cáo.
- `collected_at`: lúc câu sai của lượt này đã được đưa vào `question_reviews`.
- `status`: IN_PROGRESS, SUBMITTED. `submitted_at` và `question_score` có đủ khi và chỉ khi SUBMITTED (CHECK).
- Unique `(exam_id, user_id)`: mỗi em thi một lượt. Trắc nghiệm chỉ có một lượt đang mở cho mỗi mục, tự luyện cũng vậy với mỗi bộ.
- `deadline_at` chốt lúc bắt đầu: giờ bắt đầu cộng thời gian làm, không quá giờ đóng.
- Quá giờ mà chưa nộp thì lượt làm được chốt bằng phần đã lưu ở lần đọc kế tiếp, không cần tác vụ nền.
- `question_score` chỉ là điểm phần câu hỏi, kiểu `numeric(7,2)` vì câu bốn ý có điểm lẻ. Điểm bài code tính từ `submissions.exam_attempt_id`, lấy lần cao nhất.

### question_reviews
`user_id, question_id, attempt_id nullable, journey_run_id nullable, subject, step, due_on nullable, answered_at nullable, created_at`
PK `(user_id, question_id)`. Lịch ôn các câu từng làm sai.
- Câu lấy từ `attempt_id` hoặc từ lượt hành trình ở `journey_run_id`.
- `step` 0 tới 3 là số lần đúng liền. `due_on` là ngày gặp lại, null khi đã nhớ.
- Câu sai được gom lúc em mở phần ôn, chỉ từ lượt đã được xem đáp án, nên không cần tác vụ nền.
- Nội dung lấy theo bản mới nhất của bộ câu hỏi khi bộ còn mở hoặc còn được giao, không thì lấy bản chụp ở `attempt_id`. Người soạn bỏ câu thì câu thôi được ôn.

### game_rounds
`id, user_id, game, subject, grade, items_json, answers_json, started_at, finished_at nullable`
`game`: catch, pairs, frog, shop, tiles. `grade` 1 tới 5. Index `(user_id, finished_at)`.
- `items_json` giữ câu hỏi như lúc phát ra để máy chủ chấm lại; `answers_json` là lần chọn đầu tiên của từng câu.
- Ván bỏ dở quá một ngày bị xoá khi em bắt đầu ván mới. Vườn quýt không có bảng riêng, tính từ `xp_transactions` và bảng này.

### question_checks
`quiz_id, question_id, stamp, user_id, created_at`
Câu đã có người đọc và cho đạt. PK `(quiz_id, question_id)`. `stamp` là dấu vân tay nội dung câu: câu bị sửa thì dấu lệch và phải đọc lại. Dấu đạt chỉ giúp người duyệt, không chặn việc mở ở trang soạn.

### journey_chapters
`id, subject, grade, title, summary, free_order, share, created_by, created_at, updated_at`
Một chặng của hành trình, ví dụ Phân số lớp 6. `free_order` true thì mọi ải mở sẵn. `share`: private, review, open, cùng nghĩa với kho nội dung. Chặng private chỉ người soạn và học sinh của lớp được giao thấy.

### journey_levels
`id, chapter_id, position, kind, title, goal, quiz_id`
`kind`: normal, boss. Unique `(chapter_id, position)`. Câu hỏi của ải là bộ trắc nghiệm ở `quiz_id`; Thần Hộ Môn để null thì trộn câu của các ải trong chặng. Bộ đó để riêng tư vẫn dùng được và không xoá được khi ải còn trỏ tới.

### journey_runs
`id, user_id, level_id, questions_json, state_json, stars nullable, started_at, finished_at nullable`
- Mỗi em có tối đa một lượt đang dở cho một ải (unique một phần khi `finished_at` null). `stars` 1 tới 3, có khi và chỉ khi đã xong.
- `questions_json` là 5 câu đã bốc số và đảo đáp án. `state_json` giữ thứ tự câu còn lại, số lần sai, câu nào đúng ngay lần đầu, nhật ký trả lời và `coins` là xu được ở lượt đó. Số xu của em là tổng `coins` các lượt đã xong.
- Sao của ải là số lớn nhất trong các lượt đã xong, không lưu riêng.

### coin_transactions
`id, user_id, source_type, amount, reason, idempotency_key unique, created_at`

- Sổ xu của game, số xu của em là tổng `amount`. `source_type`: level, task (cộng), egg, food, item (trừ). CHECK: dấu của `amount` khớp với loại.
- Mỗi lượt chơi có xu ghi một dòng `level:<lượt>`. Nhiệm vụ: `task:<em>:<ngày>:<nhiệm vụ>`. Khi tiêu thì khoá dòng `users` của em rồi mới đọc tổng, nên bấm mua hai lần cùng lúc không tiêu quá.
- Migration `0044` chuyển xu đã có ở `journey_runs.state_json` vào sổ.

### pets
`id, user_id, species, name, growth, active, created_at`

Unique `(user_id, species)`; mỗi em có nhiều nhất một bạn `active`. `growth` chỉ tăng, tuổi và giá nằm trong `packages/contracts/src/pets.ts`.

### pet_items
`user_id, item, placed, created_at`, khoá chính `(user_id, item)`. Mỗi chỗ (cảnh, trái, phải, đồ chơi) bày một món.

### assignments
`id, classroom_id, title, instructions, opens_at nullable, due_at nullable, late_policy, max_attempts nullable, scoring_policy, status, published_at, created_by, created_at, updated_at`
- `late_policy`: block, accept. `scoring_policy`: best, last. `status`: draft, published, archived.
- Mới giao cho lớp. Giao theo khoá học (`course_id`) làm sau: lớp cho biết ai phải làm và ai được chấm, còn khoá học công khai thì chưa có người chấm rõ ràng.

### assignment_items
`id, assignment_id, item_type, problem_id nullable, activity_id nullable, quiz_id nullable, journey_id nullable, prompt, points, sort_order`
`item_type`: problem, scratch, quiz, journey, text, url, file. CHECK: đúng khoá ngoại tương ứng với loại.

### assignment_answers
`id, assignment_item_id, user_id, content, asset_id nullable, submitted_at`
Chỉ dùng cho text, url và file (`asset_id`), mỗi lần nộp một dòng. Bài code, trắc nghiệm, Scratch nằm ở bảng riêng và trỏ về `assignment_item_id`.

### assignment_grades
`assignment_item_id, user_id, score nullable, feedback, graded_by, graded_at`
PK `(assignment_item_id, user_id)`. Chỉ giữ phần giáo viên thêm: điểm sửa tay và lời phê. `score` null nghĩa là dùng điểm tự chấm. Điểm tự chấm luôn tính từ bài nộp, không chép ra bảng này, nên chấm lại bài code không để lại điểm cũ. Mỗi lần chấm ghi audit.

### Quyền xem bài nộp của giáo viên
Bài nộp trong contest thì người mở contest xem được. Với bài nộp khác, lấy `assignment_item_id` hoặc `exam_attempt_id`, tới bài giao hoặc kỳ thi, rồi tới lớp mà giáo viên phụ trách. Bài luyện tập tự do thì người ra đề xem được, còn `content_editor` xem được của mọi đề. Admin xem được hết. Dự án Scratch nộp cho bài giao do giáo viên của lớp chấm, không vào hàng chờ của người ra đề.

### contests
`id`, `title`, `instructions`, `starts_at`, `ends_at`, `scoring` (ioi, icpc), `board` (không dùng nữa, bảng điểm luôn hiện trực tiếp), `audience` (classes, public), `late_join` (đang thi còn ghi tên được không, mặc định có), `status` (draft, published), `created_by`, `created_at`, `updated_at`.

CHECK: đã mở thì phải có đủ giờ, giờ kết thúc sau giờ bắt đầu.

### contest_classrooms
PK `(contest_id, classroom_id)`. Chỉ dùng khi `audience` là classes.

### contest_problems
PK `(contest_id, problem_id)`, `points`, `sort_order`. Kiểu ICPC không dùng `points`.

### contest_participants
PK `(contest_id, user_id)`, `seat` (số báo danh, không trùng trong một contest), `joined_at`.

Không có bảng điểm lưu sẵn: thứ hạng tính từ `submissions.contest_id` mỗi lần đọc, nên chấm lại thì bảng điểm tự đúng.

### papers
`id`, `title`, `kind` (thcs, chuyen, thpt, quocgia, tre, olympic, khac), `year`, `place`, `duration_minutes`, `instructions`, `status` (draft, published), `created_by`, `created_at`, `updated_at`. Đề thi các năm, ghép từ bài có sẵn.

### paper_problems
PK `(paper_id, problem_id)`, `points`, `sort_order`.

### trials
`id`, `paper_id`, `user_id`, `started_at`, `deadline_at`, `finished_at nullable`, `problems_json`. Một lượt thi thử. `problems_json` chép lại bài và điểm lúc bắt đầu, nên sửa đề không đổi lượt đã thi. Điểm tính từ `submissions.trial_id` mỗi lần đọc.

## 8. Classroom

### classrooms
`id, name, description, teacher_id, join_code UNIQUE, status, created_at, updated_at`
`join_code` có 8 ký tự, bỏ các chữ dễ đọc nhầm (0, O, 1, I, L); giáo viên đổi được. `status`: active, archived. Một giáo viên mỗi lớp; nhiều giáo viên chung lớp: TBD.

### classroom_members
`classroom_id, user_id, status, joined_at`
PK `(classroom_id, user_id)`. Chỉ có học sinh, vì giáo viên nằm ở `classrooms.teacher_id`. `status`: active, removed. Ra khỏi lớp thì giữ dòng để bài đã nộp không mất chủ, và không tự vào lại bằng mã được. Tối đa 200 em mỗi lớp.

### classroom_schedules
`id, classroom_id, title, starts_at, ends_at, timezone, meeting_provider nullable, meeting_url nullable, status, series_id nullable, created_at, updated_at`
`meeting_provider` (meet, zoom, other) suy ra từ tên miền của link. `status`: scheduled, cancelled. Lịch hằng tuần được tạo sẵn thành từng dòng có chung `series_id`, nên sửa hay huỷ một buổi không ảnh hưởng buổi khác.

### attendance
`schedule_id, user_id, status, marked_by, updated_at`
PK `(schedule_id, user_id)`. `status`: present, late, excused, absent. Chưa điểm danh thì không có dòng. Buổi đã huỷ không tính vào báo cáo.

### slip_comments

Nhận xét của giáo viên trên phiếu tháng gửi gia đình. Khoá chính `(classroom_id, user_id, month)`; `month` theo giờ Việt Nam, dạng `2026-12`. Cột `comment`, `written_by`, `updated_at`. Nhận xét trống thì không có dòng. Số liệu trên phiếu tính lại mỗi lần mở, không lưu. Có trong tệp dữ liệu cá nhân học sinh tải về, và bị xoá khi xoá tài khoản.

## 9. Gamification

### xp_transactions
`id, user_id, source_type, source_id, difficulty, points, reason, idempotency_key UNIQUE, created_at`
XP là ledger bất biến; điều chỉnh bằng transaction bù, không sửa lịch sử tùy tiện.
`source_type`: lesson, course, problem, scratch, quiz, quiz_more, journey, mission, adjustment. Với `journey`, `source_id` là ải nên chơi lại không được cộng thêm. Với trắc nghiệm, `source_id` là lượt làm: `quiz` là lượt đầu tiên đúng từ nửa bộ, được tính là một việc; `quiz_more` là các câu đúng thêm ở lượt khác. `idempotency_key` là `source_type:user_id:source_id` nên mỗi việc chỉ được cộng một lần. `reason` là tên bài lúc được điểm, hoặc lý do điều chỉnh. Ghi trong cùng transaction với việc được cộng điểm. Migration `0011` cộng bù cho bài làm trước khi có bảng này.

| Việc | XP |
|---|---|
| Học xong một bài | 5 |
| Học hết một khoá | 30 |
| Giải đúng bài code: basic, intermediate, advanced | 20, 40, 60 |
| Dự án Scratch được từ 50 điểm: basic, intermediate, advanced | 20, 40, 60 |
| Đúng một câu trắc nghiệm tự luyện, lần đầu | 2 |

Mức điểm và điều kiện huy hiệu nằm ở `packages/contracts/src/achievements.ts`. Bản đầu tính huy hiệu và bảng xếp hạng thẳng từ ledger, nên bốn bảng dưới đây **chưa tạo**; chỉ cần khi có mùa giải hoặc khi truy vấn trực tiếp không còn đủ nhanh.

### question_awards
`user_id, question_id, created_at`, khoá chính `(user_id, question_id)`. Câu trắc nghiệm em đã được cộng XP, để làm lại không được cộng nữa. Bộ nhân bản giữ nguyên mã câu nên cũng không cộng lại.

### rating_changes
Mỗi dòng là rating của một thí sinh trước và sau một contest, kèm hạng và số người nộp bài. Ghi một lần bởi việc chạy nền mỗi phút, sau khi contest hết giờ và không còn bài chờ chấm; `contests.rated_at` đánh dấu đã tính. Rating hiện tại là dòng mới nhất. Cách tính ở `apps/api/src/progress/rating.ts`, các bậc ở `packages/contracts/src/progress.ts`.

Mục tiêu mỗi ngày nằm ở `student_profiles.daily_goal`. Chuỗi ngày, 14 ngày gần nhất và nhiệm vụ tính thẳng từ `xp_transactions`, không có bảng riêng.

### badges
`id, code UNIQUE, title, description, icon_url, criteria_json`

### user_badges
`user_id, badge_id, awarded_at, source_json`

### leaderboard_seasons
`id, name, starts_at, ends_at, status`

### leaderboard_snapshots
`id, season_id, user_id, xp_total, rank, calculated_at`

### posts, post_likes, comments
Bảng tin: `posts` có loại (news, tip, event), nội dung chữ thường, ảnh bìa, ghim, `published_at` (trống là bản nháp), `contest_id` nullable (contest được nhắc tới; xoá contest thì để trống). `post_likes` có PK `(post_id, user_id)`. `comments` thuộc đúng một bài viết hoặc một bài code (CHECK). `comment_reports` có PK `(comment_id, user_id)`, gồm `reason, note, handled_at, handled_by`; gỡ hay giữ bình luận thì mọi lượt báo đang chờ đều được đánh dấu đã xử lý.

## 10. Notification and audit

### notifications
`id, user_id, type, title, body, link, read_at, created_at`
`type`: classroom, schedule, assignment, exam, grade. `link` là đường dẫn trong trang web. Ghi cùng transaction với việc được báo.

### audit_logs
`id, actor_user_id, action, resource_type, resource_id, before_json, after_json, ip_hash, created_at`

### assistant_settings
`id, enabled, model, api_key_sealed, key_last_four, daily_limit, total_daily_limit, instructions, updated_at`
Chỉ một dòng. Khoá OpenRouter mã hoá AES-256-GCM bằng khoá suy ra từ `AUTH_TOKEN_SECRET`; API chỉ trả bốn ký tự cuối.

### assistant_usage
`user_id, day, questions, tokens, cost_micros`
PK `(user_id, day)`, ngày theo giờ Việt Nam. Dùng để giữ hạn mức. Không có nội dung hỏi đáp.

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
