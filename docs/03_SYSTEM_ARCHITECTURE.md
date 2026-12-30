# 03. System Architecture

## 1. Architecture decisions

| ID | Quyết định | Lý do |
|---|---|---|
| ADR-001 | React + TypeScript responsive web | Dùng chung nền tảng cho student/teacher/admin |
| ADR-002 | Node.js + TypeScript + Moleculer | Phù hợp năng lực đội ngũ và mô hình service |
| ADR-003 | PostgreSQL primary DB | Quan hệ, transaction, báo cáo |
| ADR-004 | Redis + BullMQ | Queue, cache, rate limit, background jobs |
| ADR-005 | Judge0 external execution engine | Không tự xây compiler/sandbox ở MVP |
| ADR-006 | Modular monolith cho LMS | Giảm chi phí vận hành ban đầu |
| ADR-007 | Judge worker độc lập | Cô lập tải và bảo mật luồng thực thi |
| ADR-008 | YouTube embed | Không lưu/redistribute video trái quyền |
| ADR-009 | Meet/Zoom link-first | Giảm độ phức tạp OAuth/API ở MVP |
| ADR-010 | Payment disabled | Không phát triển checkout trong MVP |
| ADR-011 | Monaco trên máy tính, CodeMirror 6 trên màn cảm ứng dưới 1024px | Monaco không hỗ trợ trình duyệt di động, trong khi MVP phải dùng được từ 360px |
| ADR-012 | Judge0 chạy trên máy ảo riêng, không chung máy với dịch vụ khác; máy phát triển được dùng go-judge để chấm code của chính mình | Cấu hình Docker Compose chính thức của Judge0 dùng `privileged: true`; xem điều kiện ở tài liệu 05 mục 9 |
| ADR-013 | Drizzle ORM (tạm chấp nhận) | Migration SQL đọc được, hỗ trợ tốt CHECK/partial index; xem `docs/adr/` |

## 2. Logical architecture

```mermaid
flowchart TB
  Browser[Responsive Web]
  CDN[CDN / WAF]
  Nginx[Nginx / Reverse Proxy]
  API[Node API Gateway]
  Core[Core LMS Modules]
  JudgeAPI[Judge Orchestrator]
  Worker[Judge Worker]
  Q[(Redis / BullMQ)]
  Judge0[Judge0]
  DB[(PostgreSQL)]
  Obj[(Object Storage)]
  Mail[Email Provider]
  Video[YouTube]
  Meet[Google Meet / Zoom]

  Browser --> CDN --> Nginx --> API
  API --> Core
  API --> JudgeAPI
  Core --> DB
  Core --> Obj
  Core --> Mail
  Core --> Meet
  Browser -. embed .-> Video
  JudgeAPI --> Q --> Worker --> Judge0
  Worker --> DB
  JudgeAPI --> DB
```

## 3. Deployment topology

MVP có thể triển khai trên một cụm Docker Compose hoặc máy chủ cloud có managed PostgreSQL:
- `web`: static assets hoặc SSR host.
- `api`: gateway và core modules.
- `judge-orchestrator`: nhận submission và điều phối.
- `judge-worker`: xử lý queue và gọi Judge0.
- `postgres`: managed service ưu tiên; nếu self-host phải backup/restore.
- `redis`: queue/cache.
- `object-storage`: dịch vụ tương thích S3. Trên máy phát triển là `versitygw` trong Docker Compose.
- `nginx`: TLS, reverse proxy, upload limits.
- `monitoring`: metrics, logs, error tracking.

Không đặt Judge0 hoặc sandbox có quyền thực thi code cùng trust boundary với API chính. Nếu tự host Judge0, triển khai trên máy/cluster riêng, network policy chặt và cập nhật bảo mật thường xuyên.

## 4. Backend modules

- Identity: users, sessions, password reset.
- Authorization: roles, permissions, resource ownership.
- Catalog: education levels, subjects, curriculum, learning paths.
- LMS: courses, modules, lessons, enrollments, progress.
- Content: content blocks, media metadata, attachments.
- Assessment: quiz, questions, attempts, assignments, exams.
- Judge integration: problems, submissions, judge jobs, verdict normalization.
- Scratch activities: project submission and rubric.
- Classroom: class, membership, schedule, meeting links, attendance.
- Contest: contest, registration, scoreboard.
- Gamification: XP ledger, badges, seasons, leaderboard.
- Notification: in-app/email events.
- Admin/audit: configuration and audit events.
- Reporting: learning and teacher reports.

## 5. Frontend applications

Khuyến nghị một React application với layout theo role và route guards, thay vì tách ba frontend độc lập trong MVP:
- Public site.
- Student workspace.
- Teacher workspace.
- Admin workspace.

Chia sẻ UI package và API client. Phân quyền vẫn bắt buộc tại backend.

## 6. API and realtime

- REST JSON cho CRUD và nghiệp vụ chính.
- WebSocket hoặc Server-Sent Events cho trạng thái submission, notification và scoreboard nếu cần.
- Polling là fallback cho Judge status.
- OpenAPI làm hợp đồng API.
- Version prefix `/api/v1`.
- Idempotency key cho các thao tác có thể retry: enrollment, submission request nếu phù hợp, payment ở tương lai.

## 7. Data and storage

- PostgreSQL: dữ liệu nghiệp vụ có cấu trúc.
- Redis: cache, queue, ephemeral state; không dùng làm nguồn dữ liệu duy nhất.
- Object storage: file học sinh, tài liệu, ảnh. Bucket không công khai; tệp đi vào qua API, đi ra bằng link ký sẵn hết hạn sau 6 giờ. Trang xem tài liệu đọc tệp thẳng từ kho, nên kho phải cho phép CORS từ đúng địa chỉ web (`VGW_CORS_ALLOW_ORIGIN`).
- Không lưu video YouTube; lưu provider, video ID, title/thumbnail metadata nếu hợp lệ.
- Code submission lưu trong DB hoặc object storage tùy quy mô; MVP có thể DB với giới hạn dung lượng và retention.
- Backup database và object storage theo chính sách.

## 8. Integrations

### Judge0
- Chỉ backend gọi Judge0.
- API token lưu trong secret manager/environment.
- Không gửi test ẩn từ client.
- Cấu hình runtime/version được whitelist.
- Có timeout, retry có kiểm soát, circuit breaker và dead-letter queue.

### Google Meet / Zoom
MVP: giáo viên nhập meeting URL; hệ thống lưu provider và URL, phân quyền truy cập.
Giai đoạn sau: OAuth, tạo meeting qua API, đồng bộ lịch, webhook và attendance nếu provider hỗ trợ. Không lưu OAuth token dạng plaintext.

### YouTube
- Dùng IFrame embed.
- Lưu video ID và metadata cần thiết.
- Tuân thủ chính sách YouTube API/embedding.
- Có fallback khi video bị gỡ hoặc không cho nhúng.

## 9. Scalability strategy

1. Scale API stateless theo chiều ngang.
2. Tách Judge worker và scale theo queue depth.
3. Cache catalog/public content.
4. Dùng pagination và index cho submission, activity, leaderboard. Tắt JIT của PostgreSQL ở kết nối ứng dụng, vì truy vấn đều ngắn và thời gian biên dịch lâu hơn thời gian chạy.
5. Tách reporting workload khỏi request path khi dữ liệu tăng.
6. Dùng read replica khi có nhu cầu.
7. Chỉ tách service độc lập khi có bottleneck hoặc yêu cầu ownership rõ ràng.

## 10. Environment strategy

- Local: Docker Compose, seed data.
- Development: tích hợp CI, dữ liệu giả.
- Staging: gần production, Judge0 sandbox test.
- Production: secrets riêng, backup, monitoring, TLS, WAF/rate limit.

Mọi môi trường phải có cấu hình và secret riêng. Không sao chép dữ liệu học sinh production về local tùy tiện.
