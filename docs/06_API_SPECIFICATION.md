# 06. API Specification – Baseline

## 1. Conventions

- Base path: `/api/v1`.
- JSON request/response.
- Authentication: access token; refresh token qua httpOnly cookie.
- Time: ISO-8601 UTC.
- Phân trang: gửi `page` (từ 1), nhận `meta: { page, pageSize, total }`. Số dòng mỗi trang do máy chủ đặt theo từng danh sách.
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

## 1b. Theo dõi hệ thống

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/health/live` | Tiến trình còn sống |
| GET | `/health/ready` | Gọi được PostgreSQL và Redis, không thì 503 |
| GET | `/metrics` | Số đo dạng văn bản Prometheus. Cần `Authorization: Bearer <METRICS_TOKEN>`; chưa đặt token thì luôn 401 |
| POST | `/client-errors` | Trình duyệt báo lỗi JavaScript: `name`, `message`, `stack`, `path`. Không cần đăng nhập, tối đa 60 lần mỗi phút cho một IP. `path` không được có phần sau `?` và `#` |

## 2. Authentication

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/auth/register` | Đăng ký và đăng nhập luôn |
| POST | `/auth/login` | Đăng nhập: `email` nhận email hoặc tên tài khoản, `password` |
| GET | `/auth/options` | Cách đăng nhập đang bật: `googleClientId`, null khi chưa cấu hình |
| POST | `/auth/google` | Đăng nhập Google: `code`, `codeVerifier`. Trả như `login`, thêm `created` khi vừa tạo tài khoản |
| POST | `/auth/refresh` | Refresh session |
| POST | `/auth/logout` | Đăng xuất |
| POST | `/auth/forgot-password` | Yêu cầu reset |
| POST | `/auth/reset-password` | Đặt mật khẩu mới |
| POST | `/auth/verify-email` | Xác nhận email bằng `token` trong thư |
| GET | `/me` | Hồ sơ hiện tại |
| PATCH | `/me` | Cập nhật hồ sơ |
| POST | `/me/verify-email` | Gửi thư xác nhận email (202) |
| POST | `/me/password` | Đổi mật khẩu: `password`, kèm `currentPassword` trừ khi đang dùng mật khẩu tạm. Thu hồi mọi phiên cũ, trả phiên mới như `login` |
| GET | `/me/data` | Bản sao dữ liệu của chính mình, tối đa 5 lần mỗi giờ. Không kèm điểm thi và trắc nghiệm vì có thể chưa tới lúc công bố |

Quy ước:

- `user.mustChangePassword` là true thì mọi endpoint cần đăng nhập trả 403 `PASSWORD_CHANGE_REQUIRED`, trừ `GET /me`, `POST /me/password` và đăng xuất.
- `register` (201), `login` và `refresh` trả `{ data: { accessToken, user } }`. Access token sống 15 phút, gửi qua header `Authorization: Bearer`. Refresh token sống 30 ngày, chỉ nằm trong cookie `tq_refresh` (httpOnly, SameSite=Strict, Path=/api/v1/auth, Secure ở staging và production).
- `refresh` đổi refresh token mỗi lần gọi. Dùng lại token đã đổi sau hơn 10 giây thì cả phiên bị thu hồi; trong 10 giây được coi là hai tab cùng làm mới và chỉ nhận access token.
- `register` trả 409 `EMAIL_TAKEN` kèm `details` ở ô email khi email đã có tài khoản. `forgot-password` luôn trả 202 giống nhau.
- Đăng nhập Google theo luồng mã uỷ quyền có PKCE. Trang web giữ `state` và `codeVerifier` trong tab, Google đưa về `/dang-nhap/google`, API đổi mã bằng client secret. Tìm tài khoản theo mã Google trước, rồi tới email.
- Liên kết đặt lại mật khẩu dùng một lần trong 30 phút. Token nằm sau dấu `#` của URL. Đặt lại mật khẩu thu hồi mọi phiên.
- Vai trò và trạng thái tài khoản được đọc lại từ database ở mỗi request, nên khoá tài khoản có hiệu lực ngay.
- Mỗi action phải khai báo `access`: `public`, `user` hoặc danh sách vai trò. Kiểm tra quyền chạy trước kiểm tra dữ liệu.

| Mã lỗi | HTTP | Khi nào |
|---|---|---|
| `VALIDATION_ERROR` | 422 | `details` là danh sách `{ path, message }` theo từng ô |
| `UNAUTHENTICATED` | 401 | Chưa đăng nhập hoặc phiên hết hiệu lực |
| `INVALID_CREDENTIALS` | 401 | Email hoặc mật khẩu sai, không nói rõ cái nào |
| `GOOGLE_EXPIRED` | 400 | Mã Google đã dùng hoặc hết hạn |
| `GOOGLE_EMAIL_UNVERIFIED` | 403 | Google chưa xác nhận email đó |
| `GOOGLE_MISMATCH` | 409 | Email đang gắn với một tài khoản Google khác |
| `GOOGLE_DISABLED` | 404 | Chưa cấu hình đăng nhập Google |
| `GOOGLE_FAILED` | 502 | Không hỏi được Google hoặc cấu hình sai, lý do nằm trong log |
| `EMAIL_TAKEN` | 409 | Đăng ký bằng email đã có tài khoản |
| `ACCOUNT_SUSPENDED` | 403 | Chỉ trả khi mật khẩu đúng |
| `FORBIDDEN` | 403 | Thiếu vai trò, hoặc origin lạ ở endpoint dùng cookie |
| `REGISTRATION_CLOSED` | 403 | `REGISTRATION_ENABLED` đang tắt |
| `TOKEN_INVALID` | 400 | Liên kết hết hạn hoặc đã dùng |
| `RATE_LIMITED` | 429 | Quá hạn mức |

Endpoint xin, xác nhận và thu hồi đồng ý của người giám hộ: TBD, thiết kế sau khi chốt chính sách.

## 3. Public catalog

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/catalog/education-levels` | Cấp học |
| GET | `/catalog/subjects` | Mọi môn theo thứ tự quản trị xếp: tên, đường dẫn, màu, hình, ảnh thẻ, `open`, và số khoá học, bài code, bài luyện, tài liệu đang mở |
| GET | `/catalog/practice` | Bộ trắc nghiệm đang mở của môn `subject`; đã đăng nhập thì kèm kết quả của em |
| GET | `/catalog/documents` | Tài liệu đang mở của môn `subject` |
| GET | `/catalog/courses` | Danh sách khóa học. Lọc: `level`, `subject`, `language`, `difficulty`, `q` (gõ không dấu được), `page`; 12 khoá mỗi trang |
| GET | `/catalog/courses/:slug` | Chi tiết khóa học, có tên bài nhưng không có nội dung bài |
| GET | `/catalog/learning-paths` | Lộ trình công khai |

## 4. Student LMS

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/practice/:id/attempts` | Bắt đầu hoặc làm tiếp một bộ trắc nghiệm tự luyện, trả `id` lượt làm |
| POST | `/courses/:courseId/enroll` | Vào học; gọi lặp không tạo thêm lượt. 201 lần đầu, 200 các lần sau |
| GET | `/me/reviews` | Các câu làm sai tới hạn ôn của môn `subject`: `items` (tối đa 10, không kèm đáp án), `due`, `waiting`, `known`, `nextOn` |
| POST | `/me/reviews/:id` | Trả lời một câu ôn: `answer` (mảng rỗng là không nhớ). Trả `correct`, `step`, `dueOn` và câu kèm lời giải. Câu chưa tới hạn trả 409 `REVIEW_NOT_DUE` |
| GET | `/me/games` | Trò chơi tiểu học của môn `subject`: `grade` nên mở sẵn, `topics` là chủ đề chơi được của từng trò theo lớp, và `garden` |
| POST | `/me/games` | Bắt đầu một ván: `game` (`catch`, `pairs`, `frog`, `shop`, `tiles`), `subject`, `grade`, `topic` (null là trộn). Trả câu kèm đáp án vì game báo đúng sai ngay. Tối đa 60 ván một giờ; chưa có câu thì 409 `GAME_EMPTY` |
| POST | `/me/games/:id/finish` | Xong ván: `answers` là lần chọn đầu tiên theo mã câu, máy chủ chấm lại. Gửi lại không đổi kết quả. Trả `right`, `watered`, `garden`. Thiếu câu thì 400 `GAME_UNFINISHED` |
| GET | `/me/journey` | Hành trình của môn `subject`: các chặng, mỗi ải có `stars`, `locked`, `resume`. Chặng chưa mở chỉ trả cho người soạn bài |
| POST | `/me/journey/levels/:id/runs` | Vào một ải; đang dở thì trả lại đúng lượt đó. Câu không kèm đáp án. Ải chưa tới lượt trả 409 `JOURNEY_LOCKED`, chưa có câu trả 409 `JOURNEY_EMPTY`. Tối đa 60 lần một giờ |
| GET | `/me/journey/runs/:id` | Đọc lại một lượt, có `result` khi đã xong: `stars`, `firstTry`, `xp`, `coins`, `badge` (huy hiệu vừa mở), `next` |
| POST | `/me/journey/runs/:id/answers` | Trả lời câu đang hỏi: `turn` và `answer` (mảng rỗng là xin xem lời giải). Trả `correct`, `solution` (null khi còn được thử lại) và `run`. `turn` cũ trả 409 `JOURNEY_MOVED`. Tối đa 400 lần một giờ |
| GET | `/me/journey/wallet` | Số trên thanh game: `xp`, `stars`, `coins` |
| GET | `/me/pets` | Nhà thú cưng: `coins`, `pets`, `items`, `tasks` của hôm nay, `asleep`. Mọi đường dẫn dưới đây đều trả lại cả nhà sau khi đổi; thiếu xu trả 409 `COINS_SHORT` |
| POST | `/me/pets` | Nhận trứng: `species`, `name`. Đã có loài đó trả 409 `PET_OWNED` |
| PUT | `/me/pets/:id` | Đổi `name`, và `active: true` để cho bạn này đi cùng |
| POST | `/me/pets/food` | Cho bạn đang đi cùng ăn: `food`. Còn là trứng trả 409 `PET_EGG`, lớn hết cỡ trả 409 `PET_GROWN` |
| POST | `/me/pets/items` | Mua một món và bày ra: `item`. Đã có thì chỉ bày lại, không trừ xu |
| PUT | `/me/pets/items/:item` | Bày hoặc cất: `placed` |
| POST | `/me/pets/tasks` | Nhận thưởng nhiệm vụ: `task`. Chưa xong trả 409 `TASK_UNDONE`, nhận lại thì không có thêm |
| GET | `/me/journey/world` | Bản đồ thế giới: các chặng em thấy ở mọi môn, số ải đã qua, đã thắng Thần Hộ Môn chưa. `open` là false với chặng chưa mở, chỉ người soạn bài nhận được |
| GET | `/me/enrollments` | Khóa đã vào học kèm tiến độ từng bài, mới học gần đây đứng đầu |
| GET | `/me/cpp-path` | Học sinh: `placement` (điểm đánh giá đầu vào, `reviewTopic`), `solved` (bài sắp xếp và tìm kiếm giải đúng bằng C++), `finishedTrials` |
| PUT | `/me/cpp-path/placement` | Học sinh gửi `answers` (năm số từ 0 tới 3); máy chủ chấm và lưu lần gần nhất |
| GET | `/courses/:courseId/content` | Mục lục kèm tiến độ và `nextLessonId` |
| GET | `/lessons/:lessonId` | Nội dung bài học |
| PUT | `/lessons/:lessonId/progress` | `status`: `in_progress` hoặc `completed`; trả về mục lục mới |
| GET | `/me/learning-summary` | Tổng quan học tập (chưa làm; trang Đang học dùng `/me/enrollments`) |

Người học chỉ đọc bản đang xuất bản. Chưa vào học thì nhận 403 `NOT_ENROLLED`; khoá nháp hoặc đã cất trả 404. Cất khoá không xoá tiến độ.

## 5. Problems and submissions

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/problems` | Danh sách bài đang mở, lọc theo `topic`, `difficulty`, `language`, `q`, `page`. Xếp theo lộ trình chủ đề rồi từ dễ tới khó. Mỗi bài kèm `topics`, `triers`, `solvers`: số em đã thử và đã giải được |
| GET | `/catalog/problem-topics` | Các chủ đề có bài đang mở, theo thứ tự nên học: `topic`, `total` |
| GET | `/problems/:slug` | Đề bài, ví dụ, video ôn lại (`statement.videos`), giới hạn, cách so đáp án, tên và điểm từng nhóm test, `hasSolution` |
| GET | `/problems/:slug/solution` | Lời giải và video chữa bài, phải đăng nhập. `data` là null khi chưa tới lúc xem |
| POST | `/problems/:problemId/runs` | Chạy thử với input tự nhập, nếu bài cho phép |
| GET | `/runs/:runId` | Trạng thái/kết quả chạy thử của chính mình |
| POST | `/problems/:problemId/submissions` | Nộp bài |
| GET | `/submissions/:submissionId` | Trạng thái/kết quả bài nộp của chính mình. Bài luyện bị sai có `canGetHints` và `hints` (gợi ý đã mở) |
| GET | `/submissions` | Danh sách bài nộp, mới nhất đứng trước. Lọc: `scope` (all, mine, review), `q`, `verdict`, `source` (practice, assignment, exam), `student` (id), `problem` (slug), `page` |
| GET | `/me/problems` | Các bài em đã nộp: `slug`, `solved`, `best` (điểm cao nhất), `topics`, để đánh dấu trong danh sách luyện tập |
| GET | `/me/error-notebook` | Sổ tay lỗi sai của mình: tối đa 60 nhóm lỗi luyện tập gần nhất, kèm `occurrences`, `solvedAfter` |
| GET | `/judge/status` | Máy chấm có đang hoạt động không: `{ "online": true }` |
| GET | `/me/problems/next` | Bài nên làm tiếp, kèm `topic` và `why` (unfinished, same, next, start). `after` là mã bài vừa làm; bỏ trống thì tính từ bài nộp gần nhất. `data` là null khi đã giải hết |
| GET | `/problems/:problemId/statistics` | Thống kê được phép công khai |

Hai endpoint đọc đề và `/judge/status` không cần đăng nhập. Bài nháp hoặc đã cất trả 404. Nội dung test ẩn không có trong phản hồi nào ngoài khu soạn. Endpoint thống kê chưa làm.

`GET /submissions` trả ba loại dòng: bài của mình (trừ bài thi), bài mình được chấm (quyền ở mục 10, Bài nộp code), và bài luyện tập của người khác ở các đề đang mở. Mỗi dòng có `mine`, `canView` và `problemOpen`. Khi `canView` là false thì `student.id` và `classroom` là null, `student.name` là biệt danh nếu người đó chọn hiện công khai, không thì null; tìm bằng tên thật hoặc lọc theo `student` cũng không ra dòng đó. `scope=review` chỉ có kết quả với giáo viên, người duyệt và admin.

POST submission body:

```json
{
  "languageCode": "cpp17",
  "sourceCode": "#include <iostream>\\nint main(){...}",
  "clientRequestId": "uuid"
}
```

`languageCode` là `cpp17`, `python3` hoặc `scratch3`. Với `scratch3`, `sourceCode` là phần khối lệnh lấy từ `project.json` trong tệp `.sb3`, tối đa 512 KB; ngôn ngữ khác tối đa 64 KB. Dự án không có khối cờ xanh hoặc có khối máy chấm chưa hiểu thì trả 422 với tên khối. Đề có `statement.scratchAsk` (`word`, `line`).

Nộp cho bài giao thì gửi thêm `assignmentItemId`; nộp trong kỳ thi thì gửi thêm `examAttemptId`; nộp trong contest thì gửi thêm `contestId`; nộp trong lượt thi thử thì gửi thêm `trialId`. Chỉ gửi một trong bốn. Server kiểm tra lượt làm có phải của người gửi, còn hạn, và bài có thuộc ngữ cảnh đó không. Gửi lại cùng `clientRequestId` trả về submission đã có.

Bài nộp trong kỳ thi có `hidden: true` cho tới lúc công bố: không trả verdict, điểm, nhóm test hay từng test, và không nằm trong `/submissions` của người làm. Đang thi mà nộp tự do một bài có trong đề thì nhận 409 `IN_EXAM`, để không dò được kết quả qua trang luyện tập.

Trả `202 Accepted` với bài nộp, cùng khuôn với `GET /submissions/:submissionId`:

```json
{
  "data": {
    "id": "uuid",
    "problem": { "slug": "tong-day-so", "title": "Tổng dãy số" },
    "languageCode": "cpp17",
    "status": "FINAL",
    "verdict": "WRONG_ANSWER",
    "score": 40,
    "executionTimeMs": 12,
    "memoryKb": 3420,
    "submittedAt": "2026-12-23T03:00:00.000Z",
    "sourceCode": "#include <iostream>...",
    "compileOutput": null,
    "groups": [
      { "name": "n tới 100", "points": 40, "earned": 40, "verdict": "ACCEPTED" },
      { "name": "n tới 100000", "points": 60, "earned": 0, "verdict": "WRONG_ANSWER" }
    ],
    "tests": [
      [{ "verdict": "ACCEPTED", "executionTimeMs": 2, "memoryKb": 1650 }],
      [
        { "verdict": "WRONG_ANSWER", "executionTimeMs": 12, "memoryKb": 3420 },
        { "verdict": null, "executionTimeMs": null, "memoryKb": null }
      ]
    ]
  }
}
```

- `status`: QUEUED, RUNNING, FINAL. Khi chưa FINAL thì `verdict` và `score` là null.
- `tests` xếp như `groups`. `verdict` null là test chưa chạy: đang chờ, hoặc nhóm đã hỏng ở test trước.
- Không trả stdout, stderr hay dữ liệu test. Bài của người khác trả 404.
- Máy chấm nghỉ thì bài vẫn được nhận và chờ chấm.
- Giới hạn: code 64 KB, 6 lần nộp mỗi phút mỗi user.

Không nhận `judge0LanguageId`, test input ẩn, expected output hoặc điểm từ client.

### Chạy thử

`POST /problems/:problemId/runs`, dùng được cả khi đang thi vì không cho biết đúng sai:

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
    "result": null
  }
}
```

`GET /runs/:runId` khi đã xong:

```json
{
  "data": {
    "runId": "uuid",
    "status": "FINAL",
    "result": {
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
}
```

- `status`: QUEUED, RUNNING, FINAL. `result` là null cho tới khi FINAL; các giá trị của `outcome` nằm ở tài liệu 05 mục 4.1.
- Client polling: bắt đầu 500ms, giãn dần tới 2 giây, sau một phút thì 10 giây. Event `run.status_changed` làm khi có WebSocket.
- Gửi lại cùng `clientRequestId` khi lượt chạy còn hạn trả về lượt cũ.
- Lỗi: `403 RUN_NOT_ALLOWED` (bài không cho chạy thử), `422 VALIDATION_ERROR` (code hoặc input quá 64 KB, sai ngôn ngữ), `409 RUN_IN_PROGRESS` (lượt trước chưa xong), `503 JUDGE_OFFLINE` (máy chấm đang nghỉ), `429 RATE_LIMITED` (kèm `Retry-After`), `404 RUN_NOT_FOUND` (hết hạn hoặc không phải của mình).

## 6. Scratch

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/scratch/activities` | Danh sách bài đang mở, lọc theo `difficulty`, `q`, `page` |
| GET | `/scratch/activities/:slug` | Mục tiêu, các bước, dự án mẫu, tài liệu, tiêu chí chấm |
| POST | `/scratch/activities/:activityId/submissions` | Nộp dự án: `projectUrl` hoặc `fileId`, kèm `note` |
| GET | `/me/scratch-submissions` | Dự án đã nộp kèm điểm và lời phê, lọc theo `activity` (slug), `page` |

Hai endpoint đọc bài không cần đăng nhập. Bài nháp hoặc đã cất trả 404.

`projectUrl` phải là `scratch.mit.edu/projects/<số>`, có thể kèm phần đuôi như `/editor`; server lưu về một dạng. Đang chờ chấm mà nộp lại thì thay bản cũ và giữ nguyên `id`. Giới hạn 6 lần nộp mỗi phút mỗi user.

Nộp cho bài giao thì gửi thêm `assignmentItemId`.

## 7. Quiz, exams and assignments

Trắc nghiệm được giao và kỳ thi dùng chung một loại lượt làm (`attempt`).

### Lượt làm bài

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/assignment-items/:id/attempts` | Bắt đầu, hoặc quay lại lượt trắc nghiệm đang mở |
| GET | `/exams/:id` | Thông tin trước khi vào thi: giờ, số câu, tổng điểm; không có câu hỏi |
| POST | `/exams/:id/attempts` | Vào thi, bắt đầu tính giờ; gọi lại trả về lượt cũ |
| GET | `/attempts/:id` | Đề, câu trả lời đã lưu, `deadlineAt`, `serverNow`; có `result` khi đã công bố. `result.xp` là XP lượt này mang lại, chỉ khác 0 khi tự luyện |
| PUT | `/attempts/:id/answers` | Tự lưu: `answers` theo mã câu hỏi, chỉ cần gửi câu vừa đổi |
| POST | `/attempts/:id/submit` | Nộp, kèm các câu chưa kịp lưu; gọi lặp vẫn trả thành công |

- Giờ do server quyết định. Bài gửi tới trong 15 giây sau khi hết giờ vẫn được nhận, để bù cho mạng chậm. Sau đó trả 409 `TIME_UP`, và phần đã lưu trước đó được tính.
- Đáp án đúng và lời giải chỉ có trong `result`. `result` là null khi đang làm hoặc chưa tới lúc công bố.
- Câu nhiều đáp án phải chọn đúng hết mới có điểm. Câu `statements` gửi mỗi ý một mục: `+id` là chọn Đúng, `-id` là chọn Sai; điểm theo số ý đúng, xem FR-07.1. Câu trả lời ngắn không phân biệt hoa thường và khoảng trắng thừa; `check: "value"` thì so theo giá trị toán học. Câu điền ô gửi mỗi ô một chuỗi, nối cặp gửi `mã trái=mã phải`, xếp thứ tự gửi các mã theo thứ tự, đồ thị gửi `x;y` cho từng điểm, tự luận gửi phần gõ rồi tới mã các ảnh (`purpose: "essay"`).
- Tối đa 120 lần lưu mỗi phút mỗi user.

### Bài giao

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/me/assignments` | Bài được giao ở mọi lớp |
| GET | `/assignments/:id` | Chi tiết, các mục, điểm và lời phê của mình |
| POST | `/assignment-items/:id/submissions` | Nộp câu trả lời hoặc link: `content`; mục loại tệp thì gửi `fileId` |

Bài code và Scratch nộp qua endpoint của chúng kèm `assignmentItemId`. Bài đã giao mà chưa tới giờ mở thì học sinh thấy tên và giờ mở, còn `items` rỗng và nộp trả 404. Bài nháp trả 404.

### Phần của giáo viên

Vai trò `teacher`, chỉ với lớp mình phụ trách; `admin` làm được trên mọi lớp. `content_editor` không xem được lớp học. Của người khác thì trả 404.

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/teacher/library` | Tìm bài để giao: `type` (problem, scratch, quiz), `q` |
| POST | `/teacher/classrooms/:id/assignments` | Tạo bài giao nháp: `title` |
| GET, PUT | `/teacher/assignments/:id` | Xem kèm bảng theo dõi, lưu cả bài |
| GET | `/teacher/assignments/:id/similarity`, `/teacher/exams/:id/similarity`, `/teacher/contests/:id/similarity` | Các cặp code giống nhau từ 60%, mỗi bài tối đa 20 cặp, kèm code và số dòng trùng. 30 lượt mỗi phút |
| GET | `/teacher/assignments/:id/questions`, `/teacher/exams/:id/questions` | Từng câu hỏi: số em gặp, đúng, bỏ trống, phần điểm trung bình, số em chọn mỗi đáp án, câu trả lời ngắn sai hay gặp, tên em chưa đúng. Chỉ tính lượt nộp đầu tiên của học sinh đang ở trong lớp |
| POST | `/teacher/assignments/:id/review`, `/teacher/exams/:id/review` | Gom các câu `questionIds` thành một bộ trắc nghiệm riêng của người gọi, giữ mã câu. Trả bộ vừa tạo, 201 |
| POST | `/teacher/assignments/:id/transition` | `action`: publish, archive |
| POST | `/teacher/assignments/:id/copy`, `/teacher/exams/:id/copy` | Nhân bản thành nháp: `classroomId` là lớp nhận |
| GET | `/teacher/assignment-items/:itemId/work/:userId` | Mọi lần nộp của một em cho một mục |
| PUT | `/teacher/assignment-items/:itemId/grades/:userId` | Chấm: `score` (null là dùng điểm tự chấm), `feedback` |
| GET, POST | `/teacher/quizzes` | Bộ trắc nghiệm của mình, tạo mới |
| GET, PUT, DELETE | `/teacher/quizzes/:id` | Xem, lưu, xoá bộ chưa giao |
| GET, POST | `/teacher/journey` | Các chặng của mình; quản trị viên và biên tập viên thấy thêm chặng gửi duyệt và đang mở. Tạo mới cần `title`, `subject`, `grade` |
| GET, PUT, DELETE | `/teacher/journey/:id` | Xem kèm `missing` (còn thiếu gì để giao hoặc mở), lưu cả chặng tối đa 8 ải, xoá chặng chưa giao. Ải đã có người chơi thì không bỏ được: 409 `LEVEL_IN_USE`. Chặng đang dùng mà lưu thiếu trả 409 `NOT_READY` |
| POST | `/teacher/journey/:id/share` | `action` như các kho nội dung khác |
| GET | `/teacher/assignment-items/:id/journey` | Báo cáo chặng đã giao: số sao từng ải của từng em, các câu hay sai ngay lần đầu |
| GET | `/teacher/checks/:kind/:id` | Mọi câu kèm đáp án của một chặng (`journey`) hoặc một bộ (`quiz`) để duyệt. Mỗi câu có `stamp` và `checked` |
| PUT | `/teacher/checks/mark` | `quizId`, `questionId`, `stamp`, `checked`. Câu vừa bị sửa nơi khác trả 409 `QUESTION_CHANGED` |
| PUT | `/teacher/checks/question` | `quizId`, `stamp`, `question`. Thay đúng một câu, câu đó được tính là đạt |
| POST | `/teacher/quizzes/:id/copy` | Nhân bản bộ của mình |
| POST | `/teacher/quizzes/:id/share` | `action`: open (giáo viên thì thành chờ duyệt, người duyệt thì mở luôn), close |
| GET | `/teacher/questions` | Ngân hàng câu hỏi. Lọc `subject` (bắt buộc), `grade`, `topic`, `level`, `type`, `q`, `mine`, `untagged`, `page`. Kèm số câu của từng chủ đề |
| POST | `/teacher/questions/draw` | Bốc câu theo `rows` (`topic`, `level`, `type`, `count`), tránh các câu trong `taken`. Trả `missing` là số câu còn thiếu của từng dòng |
| POST | `/teacher/questions/quiz` | Tạo bộ trắc nghiệm mới từ `questionIds` |
| PUT | `/teacher/questions/tags` | Ghi chủ đề, mức độ cho các câu mình sửa được |
| POST | `/teacher/questions/tags/suggest` | AI gợi ý chủ đề, mức độ cho tối đa 20 câu, không ghi gì. Tính vào lượt hỏi AI trong ngày |
| GET, POST | `/teacher/documents` | Tài liệu của mình (người duyệt thấy cả tài liệu đã gửi), thêm mới |
| PUT, DELETE | `/teacher/documents/:id` | Sửa, xoá |
| POST | `/teacher/documents/:id/share` | Như `/teacher/quizzes/:id/share` |
| POST | `/teacher/classrooms/:id/exams` | Tạo kỳ thi nháp: `title` |
| GET, PUT | `/teacher/exams/:id` | Xem kèm tình hình từng em, lưu đề |
| POST | `/teacher/exams/:id/transition` | `action`: publish, withdraw |
| PUT | `/teacher/attempts/:id/grades` | Chấm câu tự luận: `questionId`, điểm từng ý theo thang điểm, nhận xét. Chấm lại được |
| GET | `/teacher/classrooms/:id/mastery` | Từng chủ đề: bao nhiêu em đã làm, phần trăm trung bình, em nào cần ôn |
| GET | `/me/mastery` | Bản đồ kiến thức của mình: `subject`, `grade` |
| GET | `/teacher/attempts/:id` | Bài làm của một em kèm đáp án và code đã nộp, theo thứ tự gốc. Đề có đảo thì `numbers` cho biết mỗi câu là câu số mấy trên đề của em |

Lỗi riêng, đều là 409: `IN_EXAM`, `TIME_UP`, `ATTEMPT_CLOSED`, `EXAM_NOT_OPEN`, `EXAM_CLOSED`, `ASSIGNMENT_CLOSED`, `NO_ATTEMPTS_LEFT`, `QUIZ_EMPTY`, `NOT_READY`, `ASSIGNMENT_LOCKED`, `EXAM_LOCKED`, `ITEM_IN_USE`, `QUIZ_IN_USE`, `EXAM_IN_USE`, `CLASS_ARCHIVED`.

### Contest

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/contests` | Contest của lớp mình và contest mở cho mọi người, kèm `serverNow` |
| GET | `/contests/:id` | Luật, đề, kết quả của mình (`mine`), bảng điểm (`rows`) |
| POST | `/contests/:id/join` | Ghi tên; gọi lặp vẫn trả thành công |
| GET, POST | `/teacher/contests` | Contest mình tạo, tạo nháp: `title` |
| GET, PUT | `/teacher/contests/:id` | Xem kèm bảng điểm tên thật, lưu cả đề |
| POST | `/teacher/contests/:id/transition` | `action`: publish, withdraw |
| POST | `/teacher/contests/:id/copy` | Nhân bản thành nháp, chưa có giờ thi |

- Phần `/teacher/contests` cho vai trò `teacher`, `exam_manager`, `admin`. Chỉ hai vai trò sau đặt được `audience: "public"`.
- `problems` là null khi chưa tới giờ, hoặc đang thi mà chưa ghi tên. `rows` có mọi thí sinh đã ghi tên, kể cả chưa nộp bài. Trước giờ thi thì `rank` và `mine` là null.
- `rows` có tối đa 200 hạng đầu. `name` là biệt danh, chưa đặt thì là tên hiển thị; là null nếu bạn đó đang ẩn mình, khi đó dùng `seat`.
- Đang thi mà nộp bài trong đề qua đường khác thì nhận 409 `IN_CONTEST`.
- `lateJoin` là false thì chỉ ghi tên được trước giờ bắt đầu. `PUT` dùng được cả khi contest đã mở; `locked` và `rated` cho biết phần nào phải giữ nguyên.
- Lỗi riêng, đều là 409: `IN_CONTEST`, `CONTEST_NOT_OPEN`, `CONTEST_CLOSED`, `CONTEST_JOIN_CLOSED`, `CONTEST_LOCKED` (đã có bài nộp nên không đổi được đề, cách tính điểm, giờ bắt đầu), `CONTEST_RATED` (đã tính rating nên không đổi được giờ), `CONTEST_IN_USE` (đã có người ghi tên nên không rút về được).

### Đề thi và thi thử

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/papers` | Các đề đang mở, khách xem được. Kèm `mine` (đã giải, số lượt thi), lượt đang chạy `running` và `serverNow` |
| GET | `/papers/:id` | Các bài trong đề, các lượt thi của mình |
| POST | `/papers/:id/trials` | Bắt đầu thi thử. Đang thi đúng đề đó thì trả lại lượt đang chạy. 20 lượt mỗi giờ |
| GET | `/trials/:id` | Lượt thi của mình: giờ kết thúc, kết quả từng bài |
| POST | `/trials/:id/finish` | Kết thúc sớm |
| GET, POST | `/teacher/papers` | Mọi đề, tạo nháp: `title`, `kind`, `year` |
| GET, PUT | `/teacher/papers/:id` | Xem, lưu cả đề |
| POST | `/teacher/papers/:id/transition` | `action`: publish, withdraw |

- Phần `/teacher/papers` cho vai trò `content_editor`, `exam_manager`, `admin`.
- Bài đã cất vẫn có tên trong đề nhưng `difficulty` là null (ở lượt thi là `open: false`), không mở được.
- Lượt thi của người khác trả 404.
- Lỗi riêng, đều là 409: `IN_TRIAL` (bài đang thuộc lượt thi thử, phải nộp ở đó), `TRIAL_CLOSED` (lượt đã kết thúc), `TRIAL_RUNNING` (đang thi đề khác), `PAPER_EMPTY`, `NOT_READY` (đề chưa có bài nên chưa mở được). Có bài đang nằm trong kỳ thi hay contest đang chạy của em thì bắt đầu cũng bị từ chối bằng `IN_EXAM`, `IN_CONTEST`.

## 8. Classroom

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/me/classrooms` | Lớp đang học kèm buổi gần nhất |
| POST | `/classrooms/join` | Vào lớp bằng mã: `joinCode`; 10 lần mỗi 10 phút |
| GET | `/classrooms/:id` | Lịch học kèm link họp, bài giao, kỳ thi. Chỉ thành viên |
| GET, POST | `/teacher/classrooms` | Lớp mình dạy, tạo lớp |
| GET, PATCH | `/teacher/classrooms/:id` | Lớp kèm thành viên và bảng tiến độ; sửa tên, mô tả, `status` |
| POST | `/teacher/classrooms/:id/join-code` | Đổi mã, mã cũ hết dùng được |
| POST | `/teacher/classrooms/:id/members` | Thêm học sinh đã có tài khoản: `email` nhận email hoặc tên tài khoản |
| POST | `/teacher/classrooms/:id/accounts` | Tạo tài khoản và đưa vào lớp: `names` (tối đa 60), `educationLevel`, `grade`. Tạo hết hoặc không tạo gì. Trả `username` và mật khẩu tạm, chỉ một lần này |
| POST | `/teacher/classrooms/:id/members/:userId/password` | Cấp lại mật khẩu tạm, thu hồi mọi phiên. Chỉ với tài khoản do chính lớp này tạo, còn lại trả 404 |
| DELETE | `/teacher/classrooms/:id/members/:userId` | Đưa học sinh ra khỏi lớp |
| POST | `/teacher/classrooms/:id/schedules` | Thêm buổi học: `title`, `startsAt`, `endsAt`, `meetingUrl` (https), `weeks` (1 tới 40, mặc định 1: số buổi cùng giờ mỗi tuần) |
| PUT | `/teacher/schedules/:id` | Sửa một buổi |
| DELETE | `/teacher/schedules/:id` | Huỷ. `scope=following` huỷ cả các buổi sau của cùng lịch hằng tuần |
| GET | `/teacher/schedules/:id/attendance` | Danh sách lớp kèm `status`, null khi chưa điểm danh |
| PUT | `/teacher/schedules/:id/attendance` | `marks`: `userId`, `status` (present, late, excused, absent). Em không có trong `marks` thì giữ nguyên |

Người ngoài lớp nhận 404. `joinCode` và danh sách thành viên chỉ trả cho giáo viên; danh sách có tên, không có email.

Trong `GET /classrooms/:id`, mỗi buổi có `attendance` của chính người gọi. Trang giáo viên có `marked`, `attended` là số em, chỉ tính em còn trong lớp.

Lỗi riêng: `TOO_EARLY` (409, còn hơn 30 phút mới tới giờ), `CODE_NOT_FOUND` (404), `OWN_CLASS`, `REMOVED_FROM_CLASS`, `CLASS_FULL`, `SCHEDULE_CANCELLED` (409).

## 9. Gamification

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/me/achievements` | Tổng XP, XP tuần này, huy hiệu, 10 dòng XP gần nhất |
| GET | `/leaderboards` | 50 hạng đầu và hạng của người gọi. Lọc: `period` (`week`, `month`, `all`), `level`. Xếp theo: `by` (`xp`, `rating`) |
| GET | `/me/progress` | Mục tiêu, chuỗi ngày, 14 ngày gần nhất, nhiệm vụ, lịch sử rating |
| PUT | `/me/daily-goal` | Đổi mục tiêu mỗi ngày: `goal` là 1, 2, 3 hoặc 5 |

Phải đăng nhập mới xem được. Tuần tính từ thứ Hai, tháng từ ngày 1, theo giờ Việt Nam. Mỗi dòng chỉ có `rank`, `nickname`, `bugColor`, `avatar` (link ảnh có hạn, null khi chưa có), `level`, `xp`, `rating` (null khi chưa thi), `solved`, `streak`, `bestStreak`, `me`; không trả mã tài khoản. `me` ở ngoài danh sách có `rank`, `score` (XP hoặc rating, tuỳ `by`) và `next` là hạng gần nhất phía trên (null khi đứng đầu). Màu quả quýt đổi bằng `PATCH /me` với `bugColor` (`do`, `vang`, `la`, `troi`, `tim`, `hong`). Bật hiện tên bằng `PATCH /me` với `showOnLeaderboard`; thiếu nickname hoặc nickname trùng tên thật thì trả 422 tại `publicNickname`.

Bảng theo mùa (`/leaderboards/:seasonId`) và hồ sơ công khai (`/users/:id/public-profile`) chưa làm.

Không có endpoint cho client tự cộng XP.

### Bảng tin và bình luận

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/posts` | Bài đã đăng, có phân trang. Lọc `kind` (`news`, `tip`, `event`), xếp `sort` (`new`, `top`, `active`). Khách xem được |
| GET | `/posts/:id` | Một bài đã đăng. Khách xem được |
| PUT | `/posts/:id/like` | Thích hoặc bỏ thích: `liked` |
| GET | `/comments` | Bình luận của `postId` hoặc `problemId`, mới nhất trước |
| GET | `/comments/recent` | Các bình luận mới nhất ở mọi nơi |
| POST | `/comments` | Viết bình luận. Thiếu biệt danh trả `NEED_NICKNAME`, đang thi trả `IN_EXAM` |
| DELETE | `/comments/:id` | Người viết, `teacher`, `content_editor`, `support` và admin |
| POST | `/comments/:id/reports` | Báo cáo bình luận của người khác: `reason` (`rude`, `bully`, `contact`, `answer`, `spam`), `note` tối đa 300 ký tự. Mỗi người một lần cho một bình luận, báo lại thì giữ lượt cũ. Tối đa 20 lượt mỗi giờ. `GET /comments` trả `reported` cho người đang xem |
| GET | `/teacher/reports` | Bình luận bị báo cáo chưa ai xem, kèm lý do và lời nhắn, không kèm người báo. Cùng quyền với việc gỡ bình luận. `userId` chỉ có với `support` và admin |
| POST | `/teacher/reports/:id` | `:id` là mã bình luận. `action`: remove (gỡ), keep (giữ lại). Trả hàng chờ còn lại |
| GET, POST | `/teacher/posts` | Danh sách kể cả bản nháp, tạo bài. `content_editor` và admin. `contestId` gắn bài với một contest mở cho mọi người; bài đọc ra có `contest` với giờ và số bài hiện tại |
| GET, PUT, DELETE | `/teacher/posts/:id` | Đọc, lưu, đăng hay rút về, xoá. Đang đăng thì không xoá được (`POST_OPEN`) |
| GET | `/catalog/contests` | Contest mở cho mọi người, khách xem được: chỉ tên, giờ, số người ghi tên |

`GET /posts` và `GET /posts/:id` nhận cả khách lẫn người đăng nhập; đăng nhập thì `liked` đúng theo người đó. Token hỏng vẫn trả 401.

### Uploads and notifications

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/uploads?purpose=&name=` | Thân request là chính tệp đó. Trả 201 với `id`, `name`, `size`, `url` |
| GET | `/me/notifications` | 50 thông báo mới nhất, `meta.unread` là số chưa đọc |
| POST | `/me/notifications/read` | Đánh dấu đã đọc hết |
| POST | `/me/notifications/:id/read` | Đánh dấu đã đọc |

| `purpose` | Đuôi tệp | Tối đa | Ai |
|---|---|---|---|
| `lesson_image` | png, jpg, webp, gif | 5 MB | Người soạn bài |
| `lesson_file` | pdf, docx, pptx, xlsx, sb3 | 10 MB | Người soạn bài |
| `course_cover` | png, jpg, webp | 3 MB | Người soạn bài |
| `avatar` | png, jpg, webp | 1 MB | Mọi tài khoản |
| `scratch` | sb3 | 10 MB | Mọi tài khoản |
| `answer` | pdf, docx, pptx, xlsx, sb3, png, jpg, webp | 10 MB | Mọi tài khoản |

Tải lên xong mới gắn tệp vào bài học hay bài nộp bằng `id`; chỉ gắn được tệp của chính mình. Ảnh đại diện gắn bằng `PATCH /me` với `avatarId`, bìa khoá bằng `POST /teacher/courses` hoặc `PATCH /teacher/courses/:id` với `coverId`; gửi null là gỡ. `url` là link ký sẵn, hết hạn sau 6 giờ, và chỉ có trong phản hồi mà người gọi được xem. Tối đa 30 tệp mỗi 10 phút mỗi user. Chưa cấu hình kho tệp thì trả 503 `STORAGE_OFF`.

## 10. Teacher and admin

Các nhóm endpoint:
- `/teacher/*` cho lớp, bài giao, trắc nghiệm và kỳ thi: xem mục 7 và 8
- `/admin/*` cho tài khoản, nhật ký và máy chấm: xem cuối mục này
- `/admin/curricula`, `/admin/integrations`: chưa làm

### Soạn khoá học

Vai trò: `teacher`, `content_editor`, `admin`. Giáo viên chỉ thấy khoá mình tạo; khoá của người khác trả 404 như khoá không tồn tại. `content_editor` và `admin` làm việc trên mọi khoá.

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/teacher/desk` | Số việc đang chờ: `grading` là dự án Scratch người gọi được chấm; `courses`, `problems`, `scratch` là nội dung chờ duyệt, bằng 0 với người không được duyệt |
| GET | `/teacher/courses` | Danh sách khoá, khoá chờ duyệt đứng đầu |
| POST | `/teacher/courses` | Tạo khoá nháp |
| GET, PATCH | `/teacher/courses/:id` | Xem, sửa thông tin; phản hồi có `actions` là các việc người gọi được làm |
| POST | `/teacher/courses/:id/transition` | Đổi trạng thái: `action`, `note` (bắt buộc khi `reject`) |
| POST | `/teacher/courses/:id/modules` | Thêm chương |
| PUT | `/teacher/courses/:id/outline` | Lưu thứ tự toàn bộ chương và bài |
| PATCH, DELETE | `/teacher/modules/:id` | Đổi tên, xoá chương trống |
| POST | `/teacher/modules/:id/lessons` | Thêm bài |
| GET, PUT, DELETE | `/teacher/lessons/:id` | Xem, lưu, xoá bài |

| `action` | Từ | Sang | Ai |
|---|---|---|---|
| `submit` | draft | review | Giáo viên |
| `withdraw` | review | draft | Chủ khoá |
| `reject` | review | draft | Người duyệt |
| `publish` | draft, review | published | Người duyệt |
| `archive` | draft, published | archived | Chủ khoá, người duyệt |
| `restore` | archived | draft | Chủ khoá, người duyệt |

Người duyệt là `content_editor` hoặc `admin`. Sửa khoá đã xuất bản đưa nó về `draft`, bản học sinh đang thấy giữ nguyên tới lần xuất bản sau. Mỗi lần đổi trạng thái ghi một dòng audit.

Lỗi riêng: `COURSE_NOT_READY` (422, `details` liệt kê chỗ thiếu), `COURSE_LOCKED`, `INVALID_TRANSITION`, `OUTLINE_STALE`, `MODULE_NOT_EMPTY`, `LIMIT_REACHED` (409).

### Soạn bài tập

Vai trò, cách ẩn bài của người khác, bảng `action` và audit giống soạn khoá học.

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/teacher/problems` | Danh sách bài, bài chờ duyệt đứng đầu |
| POST | `/teacher/problems` | Tạo bài nháp: `title`, `difficulty` |
| GET, PUT | `/teacher/problems/:id` | Xem, lưu cả bài gồm đề, ví dụ, bộ test, chủ đề, luật chấm, cách so và lời giải |
| POST | `/teacher/problems/:id/transition` | Đổi trạng thái: `action`, `note` (bắt buộc khi `reject`) |

Bài còn thiếu vẫn lưu được. Gửi duyệt và xuất bản cần: đủ đề bài, dữ liệu vào, kết quả; ít nhất một ví dụ, một ngôn ngữ, một nhóm test; mọi nhóm có test, mọi test có đáp án; tổng điểm đúng 100.

Lỗi riêng: `PROBLEM_NOT_READY` (422), `PROBLEM_LOCKED`, `INVALID_TRANSITION` (409). Request JSON tối đa 1 MB.

### Bài nộp code

Vai trò `teacher`, `content_editor`, `admin`.

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/teacher/submissions/:id` | Code, điểm từng nhóm, từng test. `cases` là dữ liệu test |

Danh sách dùng chung `GET /submissions` ở mục 5.

- Giáo viên xem được bài nộp cho bài giao và kỳ thi của lớp mình, và bài luyện tập từ đề mình ra. `content_editor` xem thêm mọi bài luyện tập. `admin` xem hết. Ngoài phạm vi thì trả 404.
- `cases` là null khi người xem không phải người ra đề hay người duyệt. Mỗi ô dài quá 2.000 ký tự thì bị cắt và có `cut: true`.
- Chương trình của học sinh in ra gì ở test ẩn thì không lưu nên không xem lại được.

### Soạn và chấm Scratch

Vai trò, cách ẩn bài của người khác, bảng `action` và audit giống soạn khoá học. Người chấm là người ra đề hoặc người duyệt.

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/teacher/scratch/activities` | Danh sách bài kèm số dự án chờ chấm (`waitingCount`) |
| POST | `/teacher/scratch/activities` | Tạo bài nháp: `title`, `difficulty` |
| GET, PUT | `/teacher/scratch/activities/:id` | Xem, lưu cả bài |
| POST | `/teacher/scratch/activities/:id/transition` | Đổi trạng thái: `action`, `note` (bắt buộc khi `reject`) |
| GET | `/teacher/scratch/submissions` | Dự án cần chấm, ai nộp trước đứng trước. Lọc: `status`, `activity` (id), `page` |
| GET | `/teacher/scratch/submissions/:id` | Dự án, tiêu chí và `nextId` là bài chờ kế tiếp |
| POST | `/teacher/scratch/submissions/:id/review` | Cho điểm: `submittedAt`, `points` theo thứ tự tiêu chí, `feedback` |

`submittedAt` là lần nộp giáo viên đang xem; học sinh vừa nộp lại thì trả 409. Chấm lại được, mỗi lần chấm ghi một dòng audit.

Lỗi riêng: `ACTIVITY_NOT_READY` (422, `details` liệt kê chỗ thiếu), `ACTIVITY_LOCKED`, `INVALID_TRANSITION`, `SUBMISSION_CHANGED` (409).

### Tài khoản và nhật ký

| Method | Endpoint | Vai trò | Mô tả |
|---|---|---|---|
| GET | `/admin/users` | support, admin | Tìm không dấu theo tên, email hoặc tên tài khoản. Lọc: `q`, `role`, `status`, `page` |
| GET | `/admin/users/:id` | support, admin | Chi tiết; `actions` là các việc người gọi được làm |
| POST | `/admin/users/:id/reset-mail` | support, admin | Gửi thư đặt lại mật khẩu tới chủ tài khoản, trả 202. Người gọi không thấy liên kết |
| DELETE | `/admin/users/:id/nickname` | support, admin | Gỡ nickname không phù hợp và ẩn khỏi leaderboard |
| DELETE | `/admin/users/:id/avatar` | support, admin | Gỡ ảnh đại diện không phù hợp, xoá luôn tệp ảnh |
| PUT | `/admin/users/:id/status` | admin | `status` (`active`, `suspended`), `reason`. Khoá thì thu hồi mọi phiên |
| PUT | `/admin/users/:id/roles` | admin | `roles` là danh sách đầy đủ, ít nhất một vai trò |
| POST | `/admin/users/:id/xp` | admin | Điều chỉnh XP: `points` âm hoặc dương, `reason`, `clientRequestId` |
| POST | `/admin/users/:id/erase` | admin | Xoá hẳn một tài khoản chỉ có vai trò học sinh: `email` gõ lại email hoặc tên tài khoản cho khớp, `reason`. Không lấy lại được |
| POST | `/admin/subjects` | admin | Thêm môn: `name`, `slug`, `summary`, `color`, `icon`, `mark`, `coverId`. Trả danh sách mới, như ba dòng dưới |
| PUT | `/admin/subjects/:subject` | admin | Sửa môn, thêm `open` để ẩn hay hiện. Đường dẫn trùng trả 422 ở `slug` |
| PUT | `/admin/subjects` | admin | `subjects` là mã của mọi môn theo thứ tự mới |
| DELETE | `/admin/subjects/:subject` | admin | 409 `SUBJECT_IN_USE` khi môn đã có nội dung, `SUBJECT_FIXED` với Tin học |
| GET | `/admin/audit-logs` | admin | Lọc: `group` (loại bị tác động), `user`, `page` |

Không ai khoá hay đổi vai trò của chính mình (409 `OWN_ACCOUNT`), nên luôn còn ít nhất một admin. Tài khoản đã xoá chỉ xem được (409 `ACCOUNT_DELETED`). Mỗi thay đổi ghi một dòng audit.

### Báo cáo

| Method | Endpoint | Vai trò | Mô tả |
|---|---|---|---|
| GET | `/teacher/classrooms/:id/report` | giáo viên của lớp, admin | Tiến độ từng em, từng bài giao, từng kỳ thi. `help` là lý do em cần giúp: `missing`, `low`, `quiet` |
| GET | `/teacher/classrooms/:id/slips` | giáo viên của lớp, admin | `month` dạng `2026-12`. Phiếu tháng của từng em: điểm thang 10, từng bài, điểm danh, chủ đề cần ôn, nhận xét |
| PUT | `/teacher/classrooms/:id/slips/:userId` | giáo viên của lớp, admin | Ghi nhận xét `comment` cho `month`. Gửi chuỗi rỗng thì xoá nhận xét |
| GET | `/admin/report` | admin | `days` là 7, 30 hoặc 90. Số liệu kỳ này và kỳ liền trước, `daily` là từng ngày theo giờ Việt Nam. Chỉ có số đếm |

### Máy chấm

Chỉ `admin`.

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/admin/judge` | Tình trạng máy chấm và hàng đợi; `queues` là null khi không hỏi được Redis |
| POST | `/admin/submissions/:id/rejudge` | Chấm lại một bài SYSTEM_ERROR, trả về tình trạng mới. Bài khác trả 409 `NOT_REJUDGEABLE` |

### Bot hỏi đáp

| Method | Endpoint | Vai trò | Mô tả |
|---|---|---|---|
| GET | `/assistant` | đã đăng nhập | `ready`, `dailyLimit`, `remaining` (số câu còn lại hôm nay) |
| POST | `/assistant/messages` | đã đăng nhập | `messages` (tối đa 12 tin, tin cuối là câu hỏi), `problem` (slug, không bắt buộc). Trả `reply`, `remaining` |
| POST | `/assistant/submissions/:id/hint` | đã đăng nhập | Mở gợi ý `step` (1 tới 3) cho bài luyện tự do bị sai của chính mình. Trả `text`, `source` (`ai`, `guide`), `remaining` (null khi không đụng tới lượt hỏi). Bước đã mở trả lại bản lưu; bỏ qua bước trước trả 422 |
| POST | `/teacher/drafts` | người soạn nội dung | AI soạn nháp. `kind` (`quiz`, `problem`, `scratch`, `course`, `lesson`), `brief`, `title`, `level`, và tuỳ loại: `count`, `modules`, `difficulty`, `language`. Trả `draft`, `remaining`; không lưu gì |
| GET, PUT | `/admin/assistant` | `admin` | Cấu hình và số đã dùng. PUT bỏ trống `apiKey` thì giữ khoá cũ |
| DELETE | `/admin/assistant/key` | `admin` | Xoá khoá và tắt bot |
| GET | `/admin/assistant/models` | `admin` | Danh sách model của OpenRouter kèm giá một triệu token |
| POST | `/admin/assistant/test` | `admin` | Gửi một câu mẫu bằng cấu hình đã lưu, kể cả khi bot đang tắt |

- Mã lỗi: `ASSISTANT_OFF` (503), `ASSISTANT_LIMIT` (429), `IN_EXAM` (409), `ASSISTANT_NO_KEY` (409), `ASSISTANT_FAILED` (502, chỉ admin thấy, kèm lý do), `DRAFT_UNREADABLE` (502, AI trả lời sai dạng cả hai lần; lượt được trả lại, token và tiền vẫn cộng vào số liệu).
- Lời dặn không bắt AI đặt code vào chuỗi JSON, vì nó hay viết sai dấu nháy. `problem` trả về thành từng phần chữ thường (`=== STORY ===`, `=== TEST ===`, `=== CODE ===`...); `quiz` và `lesson` trả JSON, code viết ngoài dưới dòng `=== CODE 1 ===`. Lỗi JSON nhỏ được vá, không đọc được thì máy chủ tự hỏi lại một lần nếu còn giờ. Test viết tắt kiểu `"1 " * 1000` bị bỏ kèm lời nhắc.
- `/teacher/drafts` có thể mất tới 160 giây. Máy chủ đọc câu trả lời rồi dựng lại theo đúng hợp đồng: phần hỏng bị bỏ, điểm chia lại cho đủ 100, đường dẫn AI tự nghĩ ra không được nhận. Với `problem`, lời giải mẫu chạy trên máy chấm (2 giây, 256 MB mỗi lượt) để lấy đáp án; `ran` là `false` khi còn đáp án chưa kiểm được, lý do nằm ở `warnings`.
- Model có đuôi `:batch` chạy theo lô, không trả lời ngay, nên được ẩn khỏi danh sách và tự đổi về bản thường. Đuôi `:nitro`, `:floor` dùng được.
- Mỗi người hỏi tối đa 6 câu một phút. Lượt được giữ chỗ trước khi gọi ra ngoài và trả lại nếu không có câu trả lời.
- Không có endpoint nào trả khoá API.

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
