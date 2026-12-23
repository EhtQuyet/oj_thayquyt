# 06. API Specification – Baseline

## 1. Conventions

- Base path: `/api/v1`.
- JSON request/response.
- Authentication: access token; refresh token qua httpOnly cookie.
- Time: ISO-8601 UTC.
- Pagination: `page`, `pageSize` hoặc cursor; thống nhất theo module.
- Error shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Dữ liệu không hợp lệ",
    "details": [],
    "requestId": "uuid"
  }
}
```

- Luôn validate input ở server.
- Không trả stack trace, SQL, secret hoặc test ẩn.
- OpenAPI là hợp đồng chuẩn; tài liệu này là danh mục endpoint ban đầu.

## 2. Authentication

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/auth/register` | Đăng ký |
| POST | `/auth/resend-verification` | Gửi lại thư xác minh |
| POST | `/auth/verify-email` | Xác minh email |
| POST | `/auth/login` | Đăng nhập |
| POST | `/auth/refresh` | Refresh session |
| POST | `/auth/logout` | Đăng xuất |
| POST | `/auth/forgot-password` | Yêu cầu reset |
| POST | `/auth/reset-password` | Đặt mật khẩu mới |
| GET | `/me` | Hồ sơ hiện tại |
| PATCH | `/me` | Cập nhật hồ sơ |

Quy ước:

- `login` và `refresh` trả `{ data: { accessToken, user } }`. Access token sống 15 phút, gửi qua header `Authorization: Bearer`. Refresh token sống 30 ngày, chỉ nằm trong cookie `tq_refresh` (httpOnly, SameSite=Strict, Path=/api/v1/auth, Secure ở staging và production).
- `refresh` đổi refresh token mỗi lần gọi. Dùng lại token đã đổi sau hơn 10 giây thì cả phiên bị thu hồi; trong 10 giây được coi là hai tab cùng làm mới và chỉ nhận access token.
- `register`, `resend-verification`, `forgot-password` trả 202 giống nhau dù email có tài khoản hay không.
- Liên kết xác minh dùng một lần trong 24 giờ, liên kết đặt lại mật khẩu trong 30 phút. Token nằm sau dấu `#` của URL. Đặt lại mật khẩu thu hồi mọi phiên.
- Vai trò và trạng thái tài khoản được đọc lại từ database ở mỗi request, nên khoá tài khoản có hiệu lực ngay.
- Mỗi action phải khai báo `access`: `public`, `user` hoặc danh sách vai trò. Kiểm tra quyền chạy trước kiểm tra dữ liệu.

| Mã lỗi | HTTP | Khi nào |
|---|---|---|
| `VALIDATION_ERROR` | 422 | `details` là danh sách `{ path, message }` theo từng ô |
| `UNAUTHENTICATED` | 401 | Chưa đăng nhập hoặc phiên hết hiệu lực |
| `INVALID_CREDENTIALS` | 401 | Email hoặc mật khẩu sai, không nói rõ cái nào |
| `EMAIL_NOT_VERIFIED`, `ACCOUNT_SUSPENDED` | 403 | Chỉ trả khi mật khẩu đúng |
| `FORBIDDEN` | 403 | Thiếu vai trò, hoặc origin lạ ở endpoint dùng cookie |
| `REGISTRATION_CLOSED` | 403 | `REGISTRATION_ENABLED` đang tắt |
| `TOKEN_INVALID` | 400 | Liên kết hết hạn hoặc đã dùng |
| `RATE_LIMITED` | 429 | Quá hạn mức |

Endpoint xin, xác nhận và thu hồi đồng ý của người giám hộ: TBD, thiết kế sau khi chốt chính sách.

## 3. Public catalog

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/catalog/education-levels` | Cấp học |
| GET | `/catalog/subjects` | Môn học |
| GET | `/catalog/courses` | Danh sách khóa học |
| GET | `/catalog/courses/:slug` | Chi tiết khóa học |
| GET | `/catalog/learning-paths` | Lộ trình công khai |

## 4. Student LMS

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/courses/:courseId/enroll` | Đăng ký khóa học |
| GET | `/me/enrollments` | Khóa học đã đăng ký |
| GET | `/courses/:courseId/content` | Cấu trúc khóa học |
| GET | `/lessons/:lessonId` | Nội dung bài học |
| PUT | `/lessons/:lessonId/progress` | Cập nhật tiến độ |
| GET | `/me/learning-summary` | Tổng quan học tập |

## 5. Problems and submissions

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/problems` | Danh sách bài |
| GET | `/problems/:slug` | Đề bài và sample public |
| POST | `/problems/:problemId/runs` | Chạy thử với input tự nhập, nếu bài cho phép |
| GET | `/runs/:runId` | Trạng thái/kết quả chạy thử của chính mình |
| POST | `/problems/:problemId/submissions` | Nộp bài |
| GET | `/submissions/:submissionId` | Trạng thái/kết quả |
| GET | `/me/submissions` | Lịch sử nộp |
| GET | `/problems/:problemId/statistics` | Thống kê được phép công khai |

POST submission body:

```json
{
  "languageCode": "cpp17",
  "sourceCode": "#include <iostream>\\nint main(){...}",
  "clientRequestId": "uuid"
}
```

Khi nộp cho bài được giao, gửi thêm `assignmentItemId`. Khi nộp trong kỳ thi, gửi thêm `examAttemptId` và `examItemId`. Server kiểm tra quyền sở hữu, thời hạn và `problemId` có khớp ngữ cảnh. Gửi lại cùng `clientRequestId` trả về submission đã có.

Response tạo job:

```json
{
  "data": {
    "submissionId": "uuid",
    "status": "QUEUED",
    "statusUrl": "/api/v1/submissions/uuid"
  }
}
```

Không nhận `judge0LanguageId`, test input ẩn, expected output hoặc điểm từ client.

### Chạy thử

`POST /problems/:problemId/runs` (thêm `examAttemptId` và `examItemId` khi đang thi):

```json
{
  "languageCode": "cpp17",
  "sourceCode": "#include <iostream>\nint main(){...}",
  "stdin": "3 5\n",
  "clientRequestId": "uuid"
}
```

Trả `202 Accepted`:

```json
{
  "data": {
    "runId": "uuid",
    "status": "QUEUED",
    "statusUrl": "/api/v1/runs/uuid",
    "expiresAt": "2026-12-23T03:15:00Z"
  }
}
```

`GET /runs/:runId` khi đã xong:

```json
{
  "data": {
    "runId": "uuid",
    "status": "FINAL",
    "outcome": "COMPLETED",
    "stdout": "8\n",
    "stderr": "",
    "compileOutput": null,
    "stdoutTruncated": false,
    "stderrTruncated": false,
    "executionTimeMs": 12,
    "memoryKb": 3420
  }
}
```

- `status`: QUEUED, RUNNING, FINAL. `outcome` là null cho tới khi FINAL; các giá trị nằm ở tài liệu 05 mục 4.1.
- Client nhận `run.status_changed` hoặc polling: bắt đầu 500ms, giãn dần tới 2 giây.
- Gửi lại cùng `clientRequestId` khi lượt chạy còn hạn trả về lượt cũ.
- Lỗi: `403 RUN_NOT_ALLOWED` (bài hoặc kỳ thi không cho chạy thử), `413 PAYLOAD_TOO_LARGE` (code hoặc input quá lớn), `429 RATE_LIMITED` (kèm `Retry-After`), `404 RUN_NOT_FOUND` (hết hạn hoặc không phải của mình).

## 6. Scratch

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/scratch/activities` | Danh sách hoạt động |
| GET | `/scratch/activities/:id` | Chi tiết |
| POST | `/scratch/activities/:id/submissions` | Nộp URL/file |
| GET | `/scratch/submissions/:id` | Xem bài nộp |
| POST | `/scratch/submissions/:id/review` | Giáo viên chấm |

## 7. Quiz and exams

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/quizzes/:id` | Xem quiz |
| POST | `/quizzes/:id/attempts` | Bắt đầu |
| PUT | `/quiz-attempts/:id/answers` | Lưu đáp án |
| POST | `/quiz-attempts/:id/submit` | Nộp |
| GET | `/exams` | Kỳ thi khả dụng |
| POST | `/exams/:id/attempts` | Tham gia |
| PUT | `/exam-attempts/:id/answers` | Autosave |
| POST | `/exam-attempts/:id/submit` | Nộp bài |
| GET | `/exam-attempts/:id/result` | Kết quả theo quyền |

Bài code trong kỳ thi nộp qua `POST /problems/:problemId/submissions` kèm ngữ cảnh kỳ thi.

### Assignments

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/me/assignments` | Bài được giao, lọc theo trạng thái/hạn |
| GET | `/assignments/:id` | Chi tiết và các mục cần làm |
| POST | `/assignment-items/:id/submissions` | Nộp file, URL hoặc câu trả lời |
| POST | `/teacher/assignments` | Tạo và giao bài |
| PATCH | `/teacher/assignments/:id` | Sửa bài giao |
| GET | `/teacher/assignments/:id/submissions` | Bài nộp của lớp |
| PUT | `/teacher/assignment-items/:itemId/grades/:userId` | Chấm và nhận xét |

## 8. Classroom

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/teacher/classrooms` | Lớp của giáo viên |
| POST | `/teacher/classrooms` | Tạo lớp |
| POST | `/classrooms/join` | Tham gia bằng mã; body `{ "joinCode": "..." }`, có rate limit |
| GET | `/classrooms/:id/members` | Danh sách thành viên |
| POST | `/classrooms/:id/schedules` | Tạo lịch |
| GET | `/classrooms/:id/schedules` | Lịch lớp |

## 9. Gamification

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/me/achievements` | Thành tích |
| GET | `/leaderboards` | Danh sách bảng xếp hạng |
| GET | `/leaderboards/:seasonId` | Bảng theo mùa |
| GET | `/users/:id/public-profile` | Hồ sơ công khai theo quyền |

Không có endpoint cho client tự cộng XP.

### Uploads and notifications

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/uploads` | Tải file lên theo mục đích (`purpose`), trả `assetId` sau khi kiểm tra |
| GET | `/assets/:id/download-url` | Lấy signed URL theo quyền |
| GET | `/me/notifications` | Danh sách thông báo |
| POST | `/me/notifications/:id/read` | Đánh dấu đã đọc |

## 10. Teacher and admin

Các nhóm endpoint:
- `/teacher/courses`
- `/teacher/lessons`
- `/teacher/assignments`
- `/teacher/classrooms`
- `/teacher/submissions`
- `/admin/users`
- `/admin/roles`
- `/admin/curricula`
- `/admin/problems`
- `/admin/test-cases`
- `/admin/exams`
- `/admin/integrations`
- `/admin/audit-logs`

Mọi endpoint cần policy authorization cụ thể, kiểm tra tenant/scope nếu bổ sung mô hình đa tổ chức.

## 11. Realtime events

Event names dự kiến:
- `submission.status_changed`
- `run.status_changed` (chỉ gửi trạng thái, client gọi API để lấy output)
- `notification.created`
- `exam.time_warning`
- `contest.scoreboard_updated`
- `lesson.progress_updated`

WebSocket chỉ phát sự kiện tới user/channel đã xác thực. Không phát source code hoặc dữ liệu đề thi nhạy cảm qua broadcast chung.
