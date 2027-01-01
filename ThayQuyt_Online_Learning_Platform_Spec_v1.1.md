# ThayQuyt Online Learning Platform – Bộ tài liệu tổng hợp


---


<!-- SOURCE: README.md -->


# ThayQuyt – Nền tảng học Tin học trực tuyến

**Bộ tài liệu phân tích nghiệp vụ, đặc tả sản phẩm, kiến trúc và kế hoạch triển khai**  
Phiên bản: 1.1 | Ngày: 23/12/2026 | Trạng thái: Baseline để phát triển MVP

## 1. Định hướng đã chốt

| Hạng mục | Quyết định |
|---|---|
| Mô hình vận hành | ThayQuyt tự vận hành trước, kiến trúc sẵn sàng mở rộng |
| Phạm vi người dùng | Mở đăng ký công khai toàn quốc |
| Online Judge | Tích hợp Judge0 |
| Ngôn ngữ | Scratch, C++, Python |
| Lớp học trực tuyến | Tích hợp Google Meet hoặc Zoom |
| Thanh toán | Miễn phí trong MVP; thiết kế điểm mở rộng thương mại |
| Thiết bị | Responsive Web trước; Mobile App ở giai đoạn sau |

## 2. Danh mục tài liệu

- `docs/01_BUSINESS_ANALYSIS.md`: Bối cảnh, mục tiêu, phạm vi, tác nhân và quy trình nghiệp vụ.
- `docs/02_PRODUCT_REQUIREMENTS.md`: Đặc tả chức năng, user stories và tiêu chí nghiệm thu.
- `docs/03_SYSTEM_ARCHITECTURE.md`: Kiến trúc ứng dụng, thành phần, triển khai và tích hợp.
- `docs/04_DATABASE_DESIGN.md`: Mô hình dữ liệu và nguyên tắc thiết kế database.
- `docs/05_ONLINE_JUDGE_DESIGN.md`: Thiết kế tích hợp Judge0, submission lifecycle và bảo mật sandbox.
- `docs/06_API_SPECIFICATION.md`: Quy ước API và danh mục endpoint dự kiến.
- `docs/07_UI_UX_GUIDELINES.md`: Cấu trúc màn hình, điều hướng và nguyên tắc UX.
- `docs/08_SECURITY_PRIVACY.md`: Bảo mật, quyền riêng tư và bảo vệ người học chưa thành niên.
- `docs/09_ROADMAP_ACCEPTANCE.md`: Phân kỳ triển khai, milestone, nghiệm thu và rủi ro.
- `docs/10_AI_CODING_RULES.md`: Quy tắc dành cho AI coding agent / vibe coding.
- `docs/11_THREAT_MODEL_JUDGE0.md`: Threat model cho luồng chạy code.
- `docs/12_OPERATIONS_RUNBOOK.md`: Triển khai, quay lui, sao lưu, sự cố, sức chịu tải và hỗ trợ người dùng.
- `docs/13_FEATURE_PROPOSALS.md`: Khảo sát thị trường và tính năng đề xuất, chưa chốt.
- `docs/14_GO_LIVE.md`: Những thứ cần thuê, mua và các việc cần làm để đưa phần mềm lên mạng.
- `docs/adr/`: Ghi chép quyết định kiến trúc chi tiết.

## 3. Nguyên tắc đọc tài liệu

Tài liệu mô tả **baseline sản phẩm** để đội phát triển thống nhất cách hiểu. Những nội dung đánh dấu `TBD` cần được xác nhận trong quá trình discovery, đặc biệt là chính sách tài khoản trẻ em, lưu trữ video, quy mô tải, SLA, quy chế thi và phương thức xác thực phụ huynh.

Không coi mọi module trong định hướng dài hạn là yêu cầu MVP. Phạm vi MVP được xác định rõ trong `docs/02_PRODUCT_REQUIREMENTS.md` và `docs/09_ROADMAP_ACCEPTANCE.md`.

Thư mục `docs/` là nguồn chuẩn. File `ThayQuyt_Online_Learning_Platform_Spec_v1.1.md` chỉ là bản gộp để gửi và đọc liền mạch: không sửa trực tiếp, chạy `pnpm docs:gop` mỗi khi README hoặc `docs/` thay đổi.

## 4. Quyết định kiến trúc cốt lõi

1. PostgreSQL là nguồn dữ liệu giao dịch chính.
2. Backend Node.js + TypeScript, ưu tiên Moleculer theo stack đội ngũ đã quen thuộc.
3. Frontend React + TypeScript, responsive.
4. Modular monolith cho nghiệp vụ LMS ở MVP; Judge worker là tiến trình độc lập.
5. Redis + BullMQ cho tác vụ nền; Judge0 xử lý thực thi code.
6. Không chạy code học sinh trong API/backend của ThayQuyt.
7. Không lưu trực tiếp video YouTube; chỉ lưu metadata, URL/ID và tiến độ xem.
8. Tất cả điểm, XP, kết quả thi và trạng thái hoàn thành phải có lịch sử/audit phù hợp.

## 5. Chạy dự án trên máy

Cần Node.js 24, pnpm 12 và Docker.

```bash
cp .env.example .env
pnpm install
docker compose up -d --wait
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- Web: <http://localhost:5173>. Trang xem thành phần giao diện: <http://localhost:5173/giao-dien> (chỉ có khi chạy dev).
- API: <http://localhost:4000/api/v1/health/ready>.
- Thư gửi đi khi phát triển (đặt lại mật khẩu) nằm ở Mailpit: <http://localhost:8025>, không gửi ra ngoài.
- Tệp tải lên nằm ở container `storage` (S3, cổng 9070) và cần các biến `STORAGE_*` trong `.env`. Để trống thì trang vẫn chạy, chỉ phần tải tệp báo chưa mở.
- Gán vai trò ở trang Tài khoản (`/quan-tri/nguoi-dung`). Tạo admin đầu tiên bằng lệnh: `pnpm user:role ten@truong.vn +admin`, gỡ bằng `-admin`. Vai trò `admin` có mọi quyền.
- Kéo code mới về thì chạy lại `pnpm install`, `docker compose up -d --wait`, `pnpm db:migrate`, và so `.env` với `.env.example`.
- Judge worker chạy riêng bằng `pnpm dev:worker` và cần một máy chấm. Trên máy cá nhân: `pnpm judge:up`, xem `infra/go-judge/README.md`, chỉ chạy code của chính mình. Cho học sinh: máy ảo riêng, xem `infra/judge0/README.md`.

Đưa lên máy chủ thật: xem `infra/trien-khai/README.md`.

| Thư mục | Nội dung |
|---|---|
| `apps/web` | React, Vite, Tailwind |
| `apps/api` | Moleculer: gateway và các module LMS |
| `apps/judge-worker` | Tiến trình riêng, nhận job từ BullMQ và gọi máy chấm (Judge0 hoặc go-judge) |
| `infra` | Dockerfile, máy chấm, bộ triển khai lên máy chủ |
| `packages/contracts` | Schema Zod dùng chung giữa web, API và worker |
| `packages/db` | Drizzle schema, migration, seed |
| `packages/ui` | Token, bộ hình quả quýt và component dùng chung |

Trước khi mở PR: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm ui:soi`. Đổi schema thì sửa `packages/db/src/schema.ts` rồi chạy `pnpm db:generate`.

## 6. Thay đổi ở phiên bản 1.1

- Đổi tên thương hiệu thành ThayQuyt.
- Bổ sung mô hình dữ liệu cho bài tập được giao, câu hỏi/bài code trong kỳ thi, đáp án quiz, kết quả từng test, token email và sự đồng ý của người giám hộ.
- Làm rõ cách suy ra MEMORY_LIMIT và điều kiện chạy Judge0 ở chế độ privileged.
- Thêm ADR-011 (editor cho màn cảm ứng) và ADR-012 (cách ly Judge0).
- Xếp kỳ thi cơ bản vào P0; bổ sung API bài tập, upload, thông báo; sửa API vào lớp bằng mã.
- Đặc tả đầy đủ luồng chạy thử: API, giới hạn, lưu tạm trong Redis.
- Bổ sung định hướng hình ảnh cho giao diện; sửa tổng thời gian dự kiến thành 12–15 tuần.


---


<!-- SOURCE: docs/01_BUSINESS_ANALYSIS.md -->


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


---


<!-- SOURCE: docs/02_PRODUCT_REQUIREMENTS.md -->


# 02. Product Requirements Document (PRD)

## 1. Product vision

ThayQuyt là nền tảng học Tin học trực tuyến giúp học sinh học theo lộ trình, thực hành lập trình, tham gia đánh giá và nhìn thấy sự tiến bộ của bản thân.

## 2. MVP scope và mức ưu tiên

Mức ưu tiên: P0 = bắt buộc MVP; P1 = nên có nếu đủ nguồn lực; P2 = sau MVP.

| Module | Yêu cầu | Priority |
|---|---|---|
| Public website | Trang chủ, giới thiệu, danh mục khóa học, trang chi tiết | P0 |
| Identity | Đăng ký, đăng nhập, reset password | P0 |
| Student | Hồ sơ, dashboard, đăng ký khóa học | P0 |
| LMS | Curriculum, course, module, lesson, progress | P0 |
| Content | Text, image, file, YouTube embed | P0 |
| Judge | C++/Python submit, verdict, history | P0 |
| Scratch | Bài hướng dẫn, link/file dự án, rubric | P0 |
| Quiz | Trắc nghiệm cơ bản | P0 |
| Teacher | Lớp, học viên, bài tập, lịch học | P0 |
| Live class | Lưu link Meet/Zoom, lịch, quyền truy cập | P0 |
| Admin | CRUD nội dung, user, problem, role | P0 |
| Ranking | XP, badge cơ bản, leaderboard theo tuần/toàn hệ thống | P1 |
| Exam | Kỳ thi cơ bản: quiz và bài code, giờ theo server, autosave | P0 |
| Contest | Contest lập trình có thời gian, scoreboard | P1 |
| Notification | In-app, email sự kiện quan trọng | P1 |
| Analytics | Báo cáo tiến độ cơ bản | P1 |
| Parent portal | Tài khoản phụ huynh độc lập | P2 |
| Payment | Checkout/subscription | P2 |
| AI | Tutor/code review | P2 |

## 3. Functional requirements

### FR-01 Identity and access
- FR-01.1 Người dùng đăng ký bằng email và mật khẩu.
- FR-01.2 Mỗi email chỉ có một tài khoản, không phân biệt hoa thường. Không gửi thư kích hoạt; `email_verified_at` chỉ có giá trị khi người dùng đã mở thư đặt lại mật khẩu, bấm liên kết xác nhận email, hoặc vào bằng Google.
- FR-01.3 Người dùng có thể yêu cầu reset mật khẩu bằng token hết hạn.
- FR-01.4 Backend áp dụng RBAC và kiểm tra ownership.
- FR-01.5 Admin có thể khóa/mở khóa tài khoản và xem audit.
- FR-01.6 Session sử dụng access token ngắn hạn và refresh token bảo vệ bằng cookie httpOnly, Secure, SameSite phù hợp.
- FR-01.7 Hệ thống ghi nhận nhóm tuổi và, khi chính sách yêu cầu, trạng thái đồng ý của người giám hộ kèm phiên bản chính sách, thời điểm cấp và thu hồi. Ngưỡng tuổi và cách xác minh: TBD.
- FR-01.8 Đăng nhập bằng Google. Email chưa có tài khoản thì tự tạo tài khoản học sinh (cấp THCS, mời em sửa ở hồ sơ); đã có thì vào đúng tài khoản đó. Nút tự ẩn khi chưa cấu hình.
- FR-01.9 Thông báo của lớp (bài giao, kỳ thi, lịch học, điểm) được gửi thêm qua email cho người đã xác nhận email và chưa tắt ở hồ sơ. Đã đọc trên trang trước khi thư đi thì không gửi.

### FR-02 Public catalog
- FR-02.1 Khách xem danh mục chương trình, môn, cấp học và khóa học công khai.
- FR-02.2 Trang khóa học hiển thị mô tả, đối tượng, mục tiêu, nội dung, giáo viên và trạng thái miễn phí.
- FR-02.3 Có tìm kiếm, lọc theo cấp học, ngôn ngữ và độ khó.
- FR-02.4 Nội dung Draft/Archived không hiển thị công khai.

### FR-03 Student learning
- FR-03.1 Trang chủ (`/`) là trang chọn môn, đăng nhập xong cũng tới đây: mỗi môn đang mở một thẻ, ngoài ra không có gì khác. Khoá đang học dở và bài cần nộp nằm ở trang chủ của từng môn.
- FR-03.2 Học sinh đăng ký khóa học miễn phí.
- FR-03.3 Học sinh xem nội dung bài học và tài liệu.
- FR-03.4 Hệ thống ghi nhận trạng thái Not Started, In Progress, Completed.
- FR-03.5 Học sinh xem lịch sử học và kết quả quiz.
- FR-03.6 Học sinh có thể đánh dấu bài học hoàn thành nếu điều kiện cho phép; không dựa hoàn toàn vào thời gian mở trang.
- FR-03.7 Mỗi môn có khu riêng với menu riêng: trang chủ, khoá học, luyện tập, tài liệu. Mọi thứ về lập trình nằm trong khu Tin học (`/tin-hoc`): bài tập code, Scratch, đề thi, contest, bài nộp, xếp hạng. Đường dẫn cũ tự chuyển vào đó.
- FR-03.8 Học sinh tự luyện các bộ trắc nghiệm đang mở của môn, làm lại bao nhiêu lần cũng được, nộp xong thấy điểm và lời giải ngay. Khách xem được danh sách, muốn làm thì đăng nhập. Mỗi câu được 2 XP ở lần đầu làm đúng; làm lại không được thêm cho câu đã tính.
- FR-03.10 Câu trắc nghiệm làm sai (tự luyện, bài giao, kỳ thi) tự vào phần ôn của môn. Câu quay lại sau 1 ngày; đúng thì giãn ra 3 rồi 7 ngày, đúng ba lần liền là đã nhớ; sai hoặc không nhớ thì về đầu. Mỗi lượt 10 câu, trả lời xong thấy lời giải ngay. Chỉ lấy câu từ lượt đã được xem đáp án, bỏ qua lượt nộp giấy trắng. Ôn không được XP.
- FR-03.9 Ai cũng xem và tải được tài liệu đang mở của môn (pdf, docx, pptx, xlsx, sb3, tối đa 10 MB). PDF và Word xem ngay trên trang, mỗi tài liệu một đường dẫn riêng; loại khác thì tải về.

### FR-04 Content authoring
- FR-04.00 Quản trị thêm, sửa, ẩn, xếp thứ tự môn học và đặt ảnh thẻ. Thêm xong là có ngay khu của môn theo đường dẫn đã đặt. Chỉ xoá được môn chưa có nội dung; Tin học không xoá, không ẩn, không đổi đường dẫn.
- FR-04.0 Người dạy, biên tập và quản trị có trang quản lý tách khỏi trang học, menu riêng. Chọn môn đang soạn thì danh sách khoá học, trắc nghiệm, tài liệu và lớp lọc theo môn đó.
- FR-04.0b Bộ trắc nghiệm và tài liệu chỉ ra trước mọi học sinh khi biên tập viên hoặc quản trị mở. Giáo viên gửi duyệt; giáo viên sửa thứ đang mở thì nó quay về chờ duyệt.
- FR-04.1 Giáo viên/biên tập viên tạo khóa học, module, lesson.
- FR-04.2 Hỗ trợ block nội dung: heading, paragraph, image, file, code snippet, video embed, quiz, problem reference.
- FR-04.3 Có Draft/Review/Published/Archived.
- FR-04.4 Có preview trước khi xuất bản.
- FR-04.5 Lưu phiên bản hoặc lịch sử chỉnh sửa tối thiểu cho nội dung quan trọng.
- FR-04.6 AI soạn nháp cho trắc nghiệm, bài code, dự án Scratch, khung khoá học và bài học. AI chỉ điền vào bản nháp chưa lưu, người soạn đọc lại rồi tự bấm lưu và bỏ được bản AI soạn. Khung khoá học được bày ra xem trước, bấm ghép mới ghi vào khoá.
- FR-04.7 Đáp án của ví dụ và test trong bài code AI soạn phải lấy từ máy chấm chạy lời giải mẫu. Không chạy được thì để trống và nói rõ, không dùng đáp án AI tự tính cho test ẩn.

### FR-05 Online Judge
- FR-05.1 Học sinh xem đề và giới hạn.
- FR-05.2 Học sinh chọn ngôn ngữ được bài hỗ trợ.
- FR-05.3 Hệ thống hỗ trợ C++ và Python trong MVP.
- FR-05.4 Hệ thống cho phép custom input khi bài bật tính năng.
- FR-05.5 Submit tạo submission record và trả submission ID.
- FR-05.6 Giao diện theo dõi trạng thái Pending/Running/Final.
- FR-05.7 Lưu source code, ngôn ngữ, thời điểm, verdict, điểm và thời gian chạy.
- FR-05.8 Người học chỉ xem được code của mình; giáo viên chỉ xem code thuộc lớp/bài được phân quyền.
- FR-05.9 Học sinh thấy từng test đạt hay trượt, nhưng không thấy dữ liệu test ẩn. Dữ liệu test chỉ hiện với người ra đề và người duyệt.
- FR-05.10 Rate limit theo user/IP và giới hạn concurrency.
- FR-05.11 Submission ghi rõ ngữ cảnh: luyện tập tự do, bài được giao hoặc kỳ thi. Quyền xem của giáo viên suy ra từ ngữ cảnh này.
- FR-05.12 Nộp lại cùng `clientRequestId` trả về submission cũ, không tạo bản mới.
- FR-05.13 Chạy thử không phải nộp bài: không tạo submission, không tính điểm, XP, số lần nộp hay thống kê. Kết quả chỉ giữ tạm thời.
- FR-05.14 Mục "Bài nộp" trên menu chính, cho mọi người đã đăng nhập. Ai cũng thấy kết quả các bài luyện tập, kèm biệt danh của em không ẩn mình; chưa đặt biệt danh thì không hiện tên. Chỉ người được xem code mới thấy tên thật và nút mở code. Bài giao và bài thi của người khác chỉ hiện với giáo viên của lớp và admin.
- FR-05.15 Người ra đề nhập cả bộ test từ một tệp zip và tải bộ test về theo cùng chuẩn (tài liệu 05 mục 6.1).
- FR-05.16 Người ra đề chọn cách so đáp án cho từng bài: giống hệt, số thực có sai số, không kể hoa thường, không kể thứ tự dòng, không kể thứ tự số. Đề tự ghi rõ điều đó cho học sinh.
- FR-05.17 Bài tập có lời giải (cách làm, code mẫu C++ và Python), không bắt buộc. Học sinh xem được khi đã giải đúng ngoài phòng thi, hoặc khi mọi bài giao có bài đó đã hết hạn và không nhận nộp muộn. Đang làm bài có tính giờ thì mọi lời giải đều đóng.
- FR-05.18 Bài tập gắn được video YouTube, không bắt buộc.
  - Video ôn lại: tối đa ba, giảng kiến thức cần cho bài, hiện ngay cả khi chưa giải được. Nộp chưa đúng thì phần kết quả có nút mở thẳng video. Ẩn trong kỳ thi, contest và thi thử.
  - Video chữa bài: một, nằm trong lời giải nên chỉ mở khi học sinh xem được lời giải.
  - Liên kết có mốc giờ thì video chạy từ mốc đó. Chỉ khi học sinh bấm xem ở phần ôn lại thì trang mới gọi tới YouTube.
- FR-05.18 Mỗi bài gắn tối đa ba chủ đề, lấy từ một danh sách cố định xếp theo thứ tự nên học. Trang Luyện tập có lộ trình theo chủ đề và số bài em đã giải ở từng chủ đề. Không khoá chủ đề nào.
- FR-05.19 Gợi ý một bài làm tiếp ở trang Luyện tập và ngay sau khi giải đúng lúc luyện tập tự do. Bài đang dở thì gợi ý làm nốt; xong rồi thì bài cùng chủ đề và không dễ hơn, rồi tới chủ đề sau. Không dùng AI. Bài chưa gắn chủ đề chỉ được gợi ý khi các bài khác đã hết.
- FR-05.20 Sổ tay lỗi sai: gom các lần sai khi luyện tập tự do bằng C++ và Python theo bài, loại lỗi và ngôn ngữ, cho biết sau đó em đã giải đúng chưa. Chỉ em thấy sổ của mình.
- FR-05.21 Bài luyện tự do bị sai có gợi ý sửa lỗi ba bước, mở lần lượt. Bot AI viết khi còn lượt hỏi; bot tắt, lỗi, hết lượt hoặc trả lời kèm đoạn code thì dùng hướng dẫn soạn sẵn. Bước sau biết các bước trước. Gợi ý đã mở được lưu, xem lại không tốn lượt. Đang thi thì khoá.
- FR-05.22 Trang Lộ trình C++ (`/tin-hoc/lo-trinh-cpp`): ba chặng nền tảng, thuật toán, luyện đề và năm câu đánh giá đầu vào chỉ ra chủ đề nên ôn trước. Khách làm được; học sinh đăng nhập thì kết quả gần nhất được lưu vào hồ sơ. Kết quả không khoá nội dung nào.

### FR-06 Scratch activities
- FR-06.1 Bài Scratch có hướng dẫn, mục tiêu, tài nguyên và tiêu chí đánh giá.
- FR-06.2 Học sinh nộp link dự án trên scratch.mit.edu hoặc tệp `.sb3`.
- FR-06.3 Giáo viên xem dự án và chấm theo rubric. Tổng điểm các tiêu chí là 100, học sinh đọc được tiêu chí trước khi làm.
- FR-06.4 Giáo viên chạy được dự án ngay trong trang chấm. Chỉ tải từ Scratch khi giáo viên bấm nút.
- FR-06.5 Dự án chấm theo tiêu chí (trò chơi, hoạt hình) do giáo viên chấm. Scratch không được gửi tới Judge0.
- FR-06.6 Bài trong mục Luyện tập nhận được Scratch bên cạnh C++ và Python. Học sinh nộp tệp `.sb3`, máy chấm bằng cùng bộ test, cách làm ở tài liệu 05 mục 10.1.
- FR-06.6 Đang chờ chấm mà nộp lại thì bản mới thay bản cũ. Đã chấm rồi mà nộp lại thì thành lần nộp mới, điểm cũ giữ nguyên.
- FR-06.7 Dự án được chấm theo tiêu chí của phiên bản bài lúc nộp, kể cả khi giáo viên sửa bài sau đó.

### FR-07 Quiz and assignments
- FR-07.1 Hỗ trợ câu hỏi single choice, multiple choice, true/false, đúng/sai bốn ý và short answer cơ bản. Câu bốn ý tính điểm như đề tốt nghiệp THPT: đúng 1, 2, 3, 4 ý được 10%, 25%, 50%, 100% điểm của câu.
- FR-07.2 Quiz có thời lượng, số lần làm và đáp án giải thích tùy cấu hình.
- FR-07.3 Assignment gắn với lớp, có deadline và hướng dẫn. Giao theo khoá học làm sau.
- FR-07.4 Hỗ trợ bài nộp code, dự án Scratch, trắc nghiệm, URL, câu trả lời hoặc tệp.
- FR-07.5 Giáo viên chấm thủ công và nhận xét khi cần.
- FR-07.6 Assignment có thời hạn, số lần nộp, chính sách nộp trễ và cách lấy điểm (lần tốt nhất hoặc lần cuối).
- FR-07.7 Người soạn chọn lúc học sinh xem được điểm và đáp án: nộp xong, sau hạn, hoặc không bao giờ.
- FR-07.8 Sửa bộ câu hỏi không làm đổi lượt đang làm hoặc đã nộp.
- FR-07.9 Trang kết quả có điểm, số câu đúng, chưa đúng, bỏ trống, thời gian làm, lưới câu và bộ lọc. Giáo viên xem bài của học sinh bằng đúng bản này.
- FR-07.11 Nhập câu hỏi có sẵn vào bộ trắc nghiệm hoặc kỳ thi: chọn tệp .docx, .xlsx hoặc dán đề. Phần mềm tách câu, nhận đáp án từ chữ gạch chân, tô nền, chữ đỏ, dòng "Đáp án" hoặc bảng đáp án cuối đề; đọc được công thức Equation và hình. Câu nào không chắc thì nêu lý do chứ không đoán. Người soạn soát, chọn câu cần lấy rồi mới thêm vào bản nháp chưa lưu. Tệp được đọc ngay trên trình duyệt, chỉ hình của các câu được chọn mới tải lên. Công thức MathType phải gõ lại.
- FR-07.12 Đảo đề: người soạn bật cho từng bộ trắc nghiệm hoặc kỳ thi, mặc định tắt. Mỗi lượt làm một thứ tự câu và đáp án riêng. Trắc nghiệm, câu bốn ý và câu trả lời ngắn vẫn ở phần riêng. Đáp án nhắc tới A, B, C hoặc "tất cả đều đúng" thì giữ nguyên; đề có câu gọi câu khác theo số thì giữ thứ tự câu. Giáo viên xem bài theo đề gốc, kèm số câu trên đề của em.
- FR-07.13 Ngân hàng câu hỏi: mọi câu trong các bộ trắc nghiệm tự có mặt, tìm theo môn, lớp, chủ đề, mức độ (nhận biết, thông hiểu, vận dụng) và kiểu câu. Người soạn thấy câu trong bộ của mình và trong bộ đang mở cho mọi học sinh; bộ riêng của người khác thì không. Bốc đề theo từng dòng chủ đề, mức độ, số câu; thiếu câu thì nói rõ thiếu ở dòng nào. Đề bốc ra là một bộ mới, hoặc thêm vào bộ, kỳ thi đang soạn.
- FR-07.14 AI gợi ý chủ đề và mức độ cho tối đa 20 câu một lượt, chỉ điền ô còn trống. Người soạn đọc lại và bấm Lưu thì mới ghi. Học sinh không thấy chủ đề và mức độ.
- FR-07.15 In bộ trắc nghiệm hoặc kỳ thi ra Word với 1 tới 24 mã đề. Mỗi mã đảo câu và đáp án theo quy tắc FR-07.12, chia phần theo kiểu câu, số trang đếm riêng. Đáp án là một tệp khác, mỗi mã một cột. Đề chưa sửa thì in lại vẫn ra đúng các mã cũ. Công thức là Equation, sửa được trong Word. Tệp tạo ngay trên trình duyệt. Bài lập trình trong kỳ thi không in, hộp in nói rõ điều này.
- FR-07.16 Câu hay sai: ở bài giao và kỳ thi có câu hỏi, giáo viên xem từng câu có mấy em đúng, mấy em chọn mỗi đáp án, em nào chưa đúng; câu sai nhiều đứng trước. Tính lượt nộp đầu tiên của mỗi em, chấm theo đúng bản đề em đó nhận. Chọn câu rồi bấm một nút để có bộ trắc nghiệm ôn lại, câu dưới 60% điểm chọn sẵn.
- FR-07.17 Phiếu tháng cho phụ huynh: mỗi em một trang A4 gồm điểm, từng bài trong tháng, điểm danh, chủ đề cần ôn và nhận xét của giáo viên. Bài thuộc tháng có hạn nộp, không có hạn thì theo ngày giao. Chủ đề cần ôn là chủ đề có từ 2 câu hoặc 2 bài và được dưới 60% điểm. In cả lớp hoặc từng em; phần mềm không tự gửi cho ai.
- FR-07.18 Mười một kiểu câu. Ngoài năm kiểu ở FR-07.1 có: điền ô trống, nối cặp, xếp thứ tự, đặt tính rồi tính, vẽ trên mặt phẳng toạ độ (đặt điểm, vẽ đường thẳng, parabol, đa giác) và tự luận. Điền ô, nối cặp và đồ thị được bấm hoặc kéo đều được, dùng được bằng bàn phím. Điểm mỗi câu lẻ tới 0,05; đề có tổng khác 10 thì trang kết quả ghi thêm điểm quy về thang 10. Đề ở lớp 1 tới 5 quy về số nguyên.
- FR-07.19 Chấm theo giá trị toán học: người soạn bật cho câu trả lời ngắn và điền ô trống. Phân số, số thập phân, căn, luỹ thừa, tập nghiệm, biểu thức chứa chữ, "x = 2" và số kèm đơn vị cùng giá trị thì được tính đúng. Học sinh có hàng nút ký hiệu toán. Câu bắt rút gọn hoặc viết đúng một dạng thì tắt đi.
- FR-07.20 Tự luận: học sinh gõ hoặc chụp tối đa 6 trang bài làm. Giáo viên chấm từng ý theo thang điểm, ghi nhận xét; chưa chấm xong thì trang kết quả ghi rõ còn mấy câu chờ, và điểm chưa đưa vào báo cáo. AI không chấm tự luận. Bộ mở cho học sinh tự luyện thì câu tự luận chỉ hiện lời giải và thang điểm để em tự đối chiếu, không tính điểm.
- FR-07.21 Câu đổi số: người soạn đặt tới 6 số thay đổi và điều kiện của chúng, mỗi lượt làm nhận một bộ số riêng, đáp án và lời giải đổi theo. Gợi ý từng bước (tối đa 5) chỉ mở khi học sinh tự luyện, em bấm mới hiện từng gợi ý.
- FR-07.22 Khuôn đề: tốt nghiệp THPT, kiểm tra định kì THCS và THPT, vào lớp 10, cuối kì tiểu học. Chọn khuôn là có sẵn số câu, mức độ và điểm để bốc từ ngân hàng; người soạn sửa được từng dòng.
- FR-07.23 Bản đồ kiến thức theo lớp và mạch: mỗi em thấy chủ đề vững, đang lên, cần ôn, chưa làm và bài nên làm tiếp. Vững là từ 80% với ít nhất 3 câu, cần ôn là dưới 50%, tính theo lần làm sau cùng của mỗi câu. Chỉ em đó xem được bảng của mình. Giáo viên thấy phần tương ứng của cả lớp trong báo cáo, chỉ tính bài giao và kỳ thi của lớp.
- FR-07.24 Đề của lớp 1 tới 5 có chữ và ô bấm lớn hơn, có nút nghe đọc đề bằng giọng có sẵn trên máy. Máy không có giọng tiếng Việt thì ẩn nút và nhắc một lần ở đầu bài.
- FR-07.25 Trò chơi cho lớp 1 tới 5, chơi khi đã đăng nhập. "Hái quýt": 10 phép tính một ván, chọn quả mang đáp số đúng, chọn nhầm thì có gợi ý và chọn lại. "Lật thẻ tìm cặp": 6 cặp một ván, ghép phép tính với đáp số, hình với tên, từ tiếng Anh với nghĩa. "Ếch qua cầu": 8 câu, tìm đúng số trên một đoạn tia số. "Cửa hàng của Quýt": 6 khách, từ lớp 2, gom đủ tiền hàng hoặc trả lại tiền thừa. "Xếp hình": 3 khung, xếp các mảnh kín khung rồi trả lời một câu về diện tích, phân số hay phần trăm. Ba trò này chỉ có ở môn Toán. Phép tính sinh tự động theo chủ đề của lớp; bộ luyện tập đang mở có từ 6 câu ngắn trở lên thì thành thêm một bộ thẻ. Không XP, không xếp hạng.
- FR-07.26 Lần chọn đầu tiên của mỗi câu, ở mọi trò trừ "Lật thẻ", được tính vào bản đồ kiến thức của riêng em, mỗi chủ đề chỉ lấy 10 câu chơi gần nhất. "Lật thẻ" không tính vì lật sai thường do quên chỗ, không phải do chưa biết.
- FR-07.27 Vườn quýt: mỗi bài học, bài luyện, bài tập, dự án hoặc ván chơi làm xong là một lần tưới, 10 lần thì cây chín quả. Mỗi ngày tính tối đa 3 ván chơi. Nghỉ học cây không héo.
- FR-07.10 Trang lớp cho giao bài nhanh (tên, hạn, chọn bài từ kho) và theo dõi từng bài (còn bao lâu, mấy em nộp đủ, điểm trung bình) lẫn từng em.
- FR-07.28 Hành trình: mỗi chặng là vài ải nối nhau rồi tới Thần Hộ Môn. Mỗi ải 5 câu từ một bộ trắc nghiệm. Sai lần đầu thì có gợi ý và làm lại; sai nữa hoặc xem lời giải thì câu đó quay lại ở cuối ải với bộ số khác, nên qua ải nghĩa là câu nào em cũng tự làm đúng. Không mạng, không tính giờ, rời đi giữa chừng vẫn chơi tiếp được.
- FR-07.29 Qua ải được 1 sao, đúng ngay lần đầu từ 80% được 2 sao, đúng hết được 3 sao; sao không giảm. Lần đầu qua ải được 20 XP, Thần Hộ Môn 50 XP. Mỗi sao mới được 10 xu, tinh thể đầu tiên của chặng được 50 xu; chơi lại mà không hơn sao cũ thì không thêm. Xu tiêu ở nhà thú cưng. Ải mở lần lượt, qua hết các ải thì mới gặp Thần Hộ Môn. Thắng Thần Hộ Môn lần đầu được huy hiệu "Người giữ tinh thể". Kết quả lần đầu của từng câu tính vào bản đồ kiến thức.
- FR-07.30 Giáo viên tự dựng chặng: từ 3 tới 8 ải, ải cuối là Thần Hộ Môn, mỗi ải một bộ trắc nghiệm từ 5 câu. Chặng dùng riêng cho lớp thì giao ngay, muốn mở cho mọi học sinh thì gửi duyệt. Có thể cho vào ải theo thứ tự hoặc tự chọn.
- FR-07.31 Giao chặng trong bài giao của lớp: điểm theo số ải đã qua, thắng Thần Hộ Môn là đủ điểm; lượt chơi trước khi giao cũng được tính. Giáo viên xem số sao từng ải của từng em và câu cả lớp hay sai. Câu em sai lần đầu vào phần Ôn lại câu sai.
- FR-07.32 Hành trình là game riêng, mở từ màn chọn môn và phủ kín cửa sổ trình duyệt, luôn có nút thoát và nút tắt tiếng. Bản đồ thế giới có sáu vùng, mỗi vùng là một nhóm môn. Thắng Thần Hộ Môn của một chặng được một tinh thể.
- FR-07.33 Cấp của em tính từ tổng XP ở mọi môn, hiện ở thanh trên của game: cấp 2 cần 50 XP, cấp 3 cần 150, cấp 4 cần 300. Cấp không giảm trừ khi điểm bị điều chỉnh.
- FR-07.34 Thú cưng có sáu loài, mỗi loài bốn tuổi: trứng, mới nở (20 điểm lớn), đang lớn (100), trưởng thành (300). Quả trứng đầu được tặng, quả sau giá 150 xu. Trứng nở nhờ nhiệm vụ trong ngày; nở rồi thì mua thức ăn bằng xu để lớn nhanh hơn. Xu còn mua được cảnh và đồ bày. Em nghỉ quá 3 ngày thì bạn ấy ngủ: không đói, không ốm, không nhỏ lại, học một bài là dậy.
- FR-07.35 Mỗi ngày có ba nhiệm vụ: qua một ải, đúng ngay lần đầu 5 câu trong ải, học một bài hoặc chơi một ván ở trang môn học. Chỉ tính ải của chặng đang mở hoặc được giao. Mỗi việc thưởng 10 xu và 10 điểm lớn, nhận một lần trong ngày theo giờ Việt Nam. Bỏ ngày nào thì thôi ngày đó, không mất gì.

### FR-08 Classroom and live meeting
- FR-08.1 Giáo viên tạo lớp, mời học sinh bằng mã/link hoặc thêm trực tiếp.
- FR-08.2 Tạo lịch học với timezone Asia/Ho_Chi_Minh.
- FR-08.3 Lưu meeting provider, URL, thời gian bắt đầu/kết thúc.
- FR-08.4 Link cuộc họp chỉ hiển thị cho thành viên hợp lệ.
- FR-08.5 MVP cho phép nhập link Meet/Zoom thủ công; API tạo meeting là bước tích hợp tiếp theo.
- FR-08.6 Học sinh bị đưa ra khỏi lớp không tự vào lại bằng mã; bài đã nộp vẫn được giữ.
- FR-08.7 Tạo một lần nhiều buổi cùng giờ mỗi tuần (tối đa 40); huỷ riêng một buổi hoặc huỷ từ một buổi trở đi. Lớp chỉ nhận một thông báo.
- FR-08.10 Giáo viên tạo tài khoản cho cả lớp từ danh sách họ tên: dán từ Excel hoặc chọn tệp .xlsx, .csv, tối đa 60 em một lần. Tệp được đọc ngay trên trình duyệt, chỉ họ tên được gửi đi. Em đăng nhập bằng tên tài khoản, không cần email, vào lớp luôn và phải đặt mật khẩu mới ở lần vào đầu tiên. Mật khẩu tạm chỉ hiện một lần để in phiếu hoặc tải về; quên thì giáo viên của lớp đó cấp lại.
- FR-08.11 Giáo viên nhân bản bài giao và kỳ thi sang lớp khác mình phụ trách, hoặc ngay trong lớp đó. Bản sao là bản nháp, chưa có giờ; bài của học sinh không đi theo. Mục đã cất hoặc thuộc người khác thì bỏ qua và báo rõ mấy mục. Bộ trắc nghiệm và contest nhân bản được ngay ở danh sách.
- FR-08.12 Tải bảng điểm kỳ thi, contest và báo cáo lớp về thành tệp .xlsx. Tệp tạo ngay trên trình duyệt. Em chưa thi thì ô điểm để trống, không ghi 0.
- FR-08.9 Giáo viên của lớp xem được các cặp bài code giống nhau trong một bài giao, kỳ thi hoặc contest, đặt cạnh nhau với dòng trùng được đánh dấu. So ngay trong máy chủ, không gửi code ra ngoài. Kết quả chỉ để xem lại: không tự trừ điểm, không báo cho học sinh.
- FR-08.8 Giáo viên điểm danh từng buổi: có mặt, đi trễ, có phép, vắng. Mở từ 30 phút trước giờ học, sửa lại được. Mỗi em chỉ thấy điểm danh của mình; báo cáo lớp có số buổi đi học.

### FR-09 Exam and contest
- FR-09.1 Giáo viên tạo kỳ thi cho lớp mình phụ trách: thời gian, câu hỏi và bài code. Thi nhiều lớp hoặc toàn hệ thống thì dùng contest (FR-09.6).
- FR-09.2 Học sinh chỉ tham gia trong cửa sổ thời gian hoặc theo chính sách late join.
- FR-09.3 Server lưu thời gian bắt đầu, autosave và submit.
- FR-09.4 Hỗ trợ quiz và coding problem.
- FR-09.5 Công bố kết quả theo cấu hình. Trong lúc thi, học sinh không biết bài code đúng hay sai.
- FR-09.6 Contest chỉ có bài code, mọi thí sinh chung một khoảng giờ, nộp xong biết kết quả ngay.
  - Giáo viên mở cho một hay nhiều lớp của mình; Exam Manager và Admin mở được cho mọi tài khoản.
  - Người mở chọn một trong hai cách tính. Tính điểm từng phần (kiểu IOI): mỗi bài lấy lần cao nhất, bằng điểm thì ai đạt sớm hơn đứng trên. Đếm số bài đúng (kiểu ICPC): bằng số bài thì xét thời gian phạt, là số phút tới lúc giải xong từng bài cộng 20 phút cho mỗi lần sai trước đó; lỗi biên dịch và lỗi hệ thống không tính.
  - Mặc định thí sinh ghi tên lúc nào cũng được tới khi hết giờ, kể cả khi đang thi; người mở có thể giới hạn chỉ nhận trước giờ bắt đầu, hoặc chỉ cho các lớp đã chọn. Quản lý kỳ thi và admin tạo contest mới thì mặc định mở cho mọi tài khoản. Vào trễ không được bù giờ. Đề chỉ hiện khi tới giờ và đã ghi tên; hết giờ thì ai vào được contest cũng xem được.
  - Bảng điểm luôn hiện trực tiếp, kể cả trước và trong giờ thi. Ai ghi tên là có tên trên bảng ngay, chưa nộp bài thì 0 điểm. Học sinh thấy biệt danh của bạn, chưa đặt thì thấy tên hiển thị; bạn đang ẩn mình thì chỉ có số báo danh. Người mở thấy tên thật.
  - Trong giờ, thí sinh không mở được lời giải và bot hỏi đáp, và chỉ nộp được bài trong đề qua contest.
  - Mở rồi vẫn sửa được. Đổi giờ thì thí sinh và các lớp được mời nhận thông báo. Có bài nộp đầu tiên thì giữ nguyên đề, cách tính điểm và giờ bắt đầu, giờ kết thúc vẫn đổi được. Kết quả đã tính vào rating thì giờ thi giữ nguyên. Rút về bản nháp chỉ khi chưa ai ghi tên.
- FR-09.7 Kho đề thi: ghép bài có sẵn thành đề theo loại (HSG THCS, vào 10 chuyên Tin, HSG THPT, HSG Quốc gia, Tin học trẻ, Olympic) và năm.
  - Quản lý kỳ thi, biên tập nội dung và admin soạn đề, vì đề hiện cho mọi người. Đề nháp chỉ người soạn thấy.
  - Khách xem được đề. Học sinh thấy mình đã giải mấy bài trong từng đề; bài giải ở phần Luyện tập cũng được tính.
- FR-09.8 Thi thử: học sinh bấm giờ làm một đề vào lúc bất kỳ, theo đúng thời gian của đề.
  - Mỗi lúc chỉ có một lượt đang chạy, không tạm dừng, thi lại không giới hạn. Kết thúc sớm được.
  - Mỗi bài lấy lần nộp cao điểm nhất, nộp xong biết kết quả ngay. Kết quả chỉ người thi thấy, không có bảng điểm, không tính rating.
  - Trong lúc thi, lời giải, bình luận và bot hỏi đáp đóng; bài trong đề chỉ nộp được qua lượt thi thử.
  - Đề, điểm từng bài và giờ kết thúc được giữ nguyên từ lúc bắt đầu. Người soạn sửa đề thì chỉ lượt sau đổi.
- FR-09.1 đến FR-09.5 là P0 (kỳ thi cơ bản); FR-09.6 đến FR-09.8 là P1.

### FR-10 Gamification
- FR-10.1 XP được cấp từ event hợp lệ do backend xác nhận.
- FR-10.2 Có badge với điều kiện đạt rõ ràng.
- FR-10.3 Leaderboard theo tuần/tháng/toàn thời gian.
- FR-10.4 Có cơ chế chống farm XP và xử lý thu hồi điểm khi phát hiện lỗi.
- FR-10.5 Người dùng có thể chọn nickname/avatar công khai.
- FR-10.6 Mặc định có tên trên leaderboard, học sinh tắt được trong hồ sơ. Leaderboard hiện nickname, chưa đặt thì hiện tên hiển thị, kèm cấp học, XP, rating, số bài đúng và chuỗi ngày.
- FR-10.7 Bài làm trong kỳ thi không cộng XP, vì điểm tăng lên sẽ lộ kết quả trước giờ công bố.
- FR-10.8 Mục tiêu mỗi ngày: em tự chọn 1, 2, 3 hay 5 việc. Một việc là học xong một bài, giải đúng một bài code, đạt một dự án Scratch, hoặc đúng từ nửa số câu của một bộ trắc nghiệm tự luyện (mỗi bộ tính một lần). Trang chủ hiện 14 ngày gần nhất.
- FR-10.9 Chuỗi ngày: số ngày liền nhau có ít nhất một việc. Hôm nay chưa làm thì chuỗi vẫn còn tới hết ngày. Nghỉ thì đếm lại từ đầu, kỷ lục giữ nguyên. Không gửi thông báo hay email giục giữ chuỗi.
- FR-10.10 Nhiệm vụ tuần và tháng có các mốc theo số việc. Tới mốc thì XP tự cộng, mỗi mốc một lần.
- FR-10.11 Rating tính từ contest, bắt đầu ở 1200, có sáu bậc. Chỉ tính người có nộp bài, sau khi contest hết giờ và chấm xong. Leaderboard xếp được theo rating; chỉ em nào bật hiện công khai mới có tên.

### FR-12 Community
- FR-12.1 Người biên tập nội dung và admin viết bài ở bảng tin: thông báo, mẹo học, sự kiện; có ảnh bìa, ghim, bản nháp. Ai cũng đọc được bài đã đăng.
- FR-12.2 Người đã đăng nhập thích bài viết, bình luận ở bài viết và bài code. Học sinh phải có biệt danh và chỉ hiện biệt danh.
- FR-12.3 Không nhận địa chỉ web, email hay số điện thoại trong bình luận. Người viết tự gỡ được; giáo viên, người biên tập, support và admin gỡ được mọi bình luận, có ghi nhật ký.
- FR-12.4 Đang trong giờ thi thì không đọc, không viết được bình luận.
- FR-12.7 Người đọc báo cáo được bình luận của người khác, kèm lý do. Giáo viên, người biên tập, support và admin xem hàng chờ rồi gỡ hoặc giữ lại.

### FR-11 Administration
- FR-11.1 Quản lý user, role, permission.
- FR-11.2 Quản lý chương trình, khóa học, bài học, bài tập.
- FR-11.3 Quản lý Judge0 configuration và trạng thái tích hợp; không hiển thị secret.
- FR-11.4 Quản lý kỳ thi và nội dung báo cáo. Giáo viên có báo cáo từng lớp kèm danh sách em cần giúp; admin có số liệu toàn nền tảng, chỉ là số đếm, không có tên ai.
- FR-11.5 Audit các thao tác quản trị và xuất bản.

### FR-12 Bot hỏi đáp
- FR-12.1 Người đã đăng nhập hỏi bot về Tin học từ bất kỳ trang nào. Mở từ trang bài tập thì bot đọc được đề đang công khai, không đọc được test ẩn. Quả quýt kéo được tới bất kỳ chỗ nào bằng chuột, ngón tay hoặc phím mũi tên, và nhớ chỗ trên máy đó.
- FR-12.2 Bot được dặn chỉ gợi ý, không viết lời giải hoàn chỉnh. Lời dặn không phải là bảo đảm: mô hình vẫn có thể làm sai.
- FR-12.3 Admin nhập khoá API OpenRouter, chọn model, đặt giới hạn mỗi người và cả trang trong một ngày, viết lời dặn thêm, bật hoặc tắt.
- FR-12.4 Đang thi hoặc đang làm trắc nghiệm có tính giờ thì không hỏi được.
- FR-12.5 AI soạn nháp (FR-04.6) dùng chung khoá, model và hạn mức với bot; mỗi lần soạn tính một câu.
- FR-12.6 Không lưu nội dung hỏi đáp; chỉ đếm số câu, token và tiền.

## 4. User stories và acceptance criteria

### US-01 Đăng ký học
Là học sinh, tôi muốn tạo tài khoản để tham gia học.
- Given email chưa tồn tại, when gửi form hợp lệ, then tạo tài khoản và đăng nhập luôn.
- Given email đã có tài khoản, when gửi form, then báo lỗi ngay tại ô email và không thay đổi tài khoản cũ.
- Liên kết đặt lại mật khẩu có hạn sử dụng và chỉ dùng một lần.
- Không tiết lộ email đã tồn tại qua thông báo dễ bị khai thác.

### US-02 Đăng ký khóa học
Là học sinh đã đăng nhập, tôi muốn đăng ký khóa miễn phí.
- Khi chọn “Học miễn phí”, enrollment được tạo idempotent.
- Dashboard hiển thị khóa học.
- Không phát sinh payment/order trong MVP.

### US-03 Nộp bài C++
Là học sinh, tôi muốn nộp code và nhận kết quả.
- Backend kiểm tra bài đang Published và ngôn ngữ được hỗ trợ.
- API trả submission ID nhanh, không chờ chạy hết test.
- UI cập nhật trạng thái qua polling hoặc WebSocket.
- Kết quả cuối có verdict, score, time và memory nếu được Judge0 cung cấp.
- Không trả test input ẩn hoặc expected output.

### US-04 Nộp dự án Scratch
- Học sinh dán link dự án; link không phải của scratch.mit.edu bị từ chối và được nói rõ dạng đúng.
- Học sinh thấy trạng thái chờ chấm, rồi thấy điểm từng tiêu chí và lời phê kèm tên giáo viên.
- Giáo viên xem được bài nộp và rubric. Học sinh nộp lại trong lúc giáo viên đang chấm thì điểm không bị lưu nhầm vào bản cũ.

### US-05 Giáo viên tạo lớp online
- Giáo viên tạo lớp với tên, mô tả và học viên.
- Thêm lịch có timezone rõ ràng.
- Link Meet/Zoom không truy cập được bởi người ngoài lớp.

### US-06 Thi có giới hạn thời gian
- Thời gian do server quyết định.
- Autosave không làm mất đáp án khi refresh trong điều kiện mạng bình thường.
- Sau thời gian kết thúc, hệ thống từ chối thay đổi đáp án ngoài grace period.
- Mọi thao tác quan trọng có timestamp server.

## 5. Non-functional requirements (baseline)

- Responsive từ mobile 360px tới desktop.
- API p95 mục tiêu dưới 500ms cho request CRUD thông thường ở tải mục tiêu TBD, không tính tác vụ Judge. Số đo hiện có: tài liệu 12 mục 8.
- Judge submit API p95 dưới 1 giây để tạo job (không phải thời gian chấm).
- Không mất submission đã được xác nhận nhận bởi API.
- Có backup tự động và kiểm thử restore.
- Có log tập trung, metrics, alert.
- Hỗ trợ accessibility cơ bản: keyboard navigation, contrast, label.
- Tách biệt dữ liệu test ẩn và secret.
- Có giới hạn upload, rate limit và chống abuse.

## 6. Definition of Done
- Code được review, lint, typecheck và test.
- Migration có thể chạy trên môi trường sạch.
- API có validation và authorization.
- Có log/metric cho luồng nghiệp vụ quan trọng.
- Có test tích hợp cho quyền truy cập và trạng thái.
- Tài liệu API/schema được cập nhật.
- Không có secret trong source control.
- Có hướng dẫn deploy, rollback và backup/restore.


---


<!-- SOURCE: docs/03_SYSTEM_ARCHITECTURE.md -->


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


---


<!-- SOURCE: docs/04_DATABASE_DESIGN.md -->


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


---


<!-- SOURCE: docs/05_ONLINE_JUDGE_DESIGN.md -->


# 05. Online Judge Integration – Judge0

## 1. Mục tiêu

Tích hợp Judge0 để biên dịch/chạy C++ và Python an toàn trong môi trường thực thi cô lập. ThayQuyt quản lý bài toán, test, quyền truy cập, submission, điểm và trải nghiệm học tập; Judge0 đảm nhiệm execution.

Scratch không chạy qua Judge0. Dự án chấm theo tiêu chí là một luồng riêng; bài Scratch trong mục Luyện tập do Judge Worker tự chạy (mục 10).

## 2. Thành phần

- Problem Management: đề bài, giới hạn, ngôn ngữ hỗ trợ.
- Test Data Store: input/expected output và checker.
- Submission API: xác thực, lưu code, tạo job.
- Judge Queue: điều phối và retry.
- Judge Worker: gọi Judge0, poll kết quả.
- Verdict Normalizer: chuyển trạng thái Judge0 sang trạng thái nội bộ.
- Result API: cung cấp kết quả cho UI.
- Audit/Monitoring: theo dõi lỗi, tải và hành vi bất thường.

## 3. Submission lifecycle

```mermaid
stateDiagram-v2
  [*] --> QUEUED
  QUEUED --> RUNNING: worker nhận bài
  RUNNING --> QUEUED: mất kết nối Judge0
  RUNNING --> FINAL
  FINAL --> [*]
```

`status` là tiến trình, `verdict` là kết quả và chỉ có khi FINAL: ACCEPTED, WRONG_ANSWER, TIME_LIMIT, MEMORY_LIMIT, RUNTIME_ERROR, COMPILATION_ERROR, SYSTEM_ERROR.

## 4. Luồng xử lý

1. Client gửi `problemId`, `languageCode`, `sourceCode`, `clientRequestId` và ngữ cảnh nếu có (`assignmentItemId`, `examAttemptId` hoặc `contestId`).
2. API kiểm tra user, enrollment/contest permission, problem Published, language allowlist, source length và rate limit.
3. API kiểm tra ngữ cảnh thuộc về user và còn hạn, rồi tạo `submission` ở trạng thái QUEUED. Nếu `clientRequestId` đã tồn tại thì trả submission cũ.
4. API lưu bài vào PostgreSQL rồi mới xếp hàng, job chỉ mang mã bài nộp. Xếp hàng lỗi thì bài vẫn được nhận: worker định kỳ tìm bài chưa FINAL đứng yên quá 30 giây và xếp hàng lại.
5. Worker lấy job, đọc bộ test của đúng phiên bản bài nộp trỏ tới, gọi Judge0 cho từng test và lưu kết quả từng test vào `submission_test_results`.
6. Worker poll token của Judge0.
7. Chuẩn hóa kết quả, tổng hợp điểm theo test group.
8. Chốt submission bằng một câu lệnh, không ghi đè bài đã FINAL.
9. Phát event cập nhật UI, progress và ranking nếu hợp lệ.

### 4.1 Luồng chạy thử

Chạy thử giúp học sinh xem chương trình in ra gì với input tự nhập. Luồng này tách khỏi luồng nộp bài:

1. Client gửi `languageCode`, `sourceCode`, `stdin`, `clientRequestId`.
2. API kiểm tra quyền truy cập bài, `allow_custom_run`, language allowlist, kích thước code và input, rate limit. Trong kỳ thi vẫn chạy thử được, vì kết quả không cho biết đúng sai.
3. API ghi lượt chạy vào Redis (kèm chủ sở hữu, TTL 15 phút), đưa vào queue riêng và trả `runId`.
4. Worker chạy đúng một lần trên Judge0 với giới hạn thời gian và bộ nhớ của bài. Không gửi expected output, không đọc test ẩn.
5. Worker ghi stdout, stderr, thông báo biên dịch, thời gian và bộ nhớ vào Redis, rồi phát `run.status_changed`.

Quy tắc:
- Kết quả không có ACCEPTED hay WRONG_ANSWER vì không so với đáp án. Kết quả là một trong: COMPLETED, COMPILATION_ERROR, RUNTIME_ERROR, TIME_LIMIT, MEMORY_LIMIT, SYSTEM_ERROR.
- Queue nộp bài được ưu tiên; khi quá tải thì hạn chế chạy thử trước.
- Giới hạn mặc định (chỉnh sau khi đo tốc độ chấm trên máy Judge0 thật): input 64 KB, stdout và stderr mỗi loại 64 KB, 10 lượt mỗi phút mỗi user, một lượt đang chạy mỗi user. Output dài hơn bị cắt và đánh dấu.
- Máy chấm đang nghỉ thì trả 503 `JUDGE_OFFLINE` ngay, không xếp hàng.
- Không log source code, input hay output.

## 5. Judge0 integration

- API key chỉ nằm ở server-side secret.
- Worker gọi Judge0; browser không gọi trực tiếp.
- Cấu hình `base_url`, `api_key`, timeout, concurrency và language mapping qua environment/secret store.
- Ưu tiên chế độ batch nếu cấu hình Judge0 và nhu cầu phù hợp.
- Dùng `wait=false` và poll token để tránh giữ request lâu.
- Poll có backoff, giới hạn tổng thời gian và xử lý token hết hạn.
- Không retry lỗi compile/runtime/wrong answer.
- Chỉ retry lỗi hạ tầng có thể phục hồi; retry phải idempotent.
- Không gửi test data ẩn về client.
- Cấu hình `cpu_time_limit`, `wall_time_limit`, `memory_limit`, `stack_limit`, `max_processes`, `max_file_size` theo năng lực hạ tầng và runtime.

### 5.1 go-judge trên máy phát triển

`JUDGE_ENGINE` chọn máy chấm: `judge0` (mặc định) hoặc `go-judge`. Cả hai cài chung một giao diện `JudgeEngine` trong worker, nên hàng đợi, cách tính điểm và verdict giống nhau. go-judge chỉ dùng trên máy phát triển theo ngoại lệ ở ADR-012, hướng dẫn ở `infra/go-judge/README.md`.

Khác với Judge0:
- Trả kết quả ngay trong một request, không có token để poll.
- C++ được dịch một lần rồi dùng lại cho mọi test của bài.
- Có trạng thái vượt bộ nhớ riêng, nên không áp dụng mục 7.1.
- In quá 4 MB là RUNTIME_ERROR.

## 6. Chấm nhiều test

Cách đang dùng:
- Mỗi test là một lần gọi máy chấm, chạy lần lượt trong một bài nộp. Tối ưu bằng batch sau khi đo tải.
- Đáp án được so trong worker và không gửi sang máy chấm. Cách so do người ra đề chọn, xem bảng dưới.
- Điểm theo nhóm: đúng hết các test trong nhóm mới có điểm. Nhóm dừng ở test hỏng đầu tiên, các nhóm sau vẫn được chấm. Lỗi dịch thì dừng cả bài.
- Verdict chung là ACCEPTED, hoặc verdict của nhóm hỏng đầu tiên.
- Giới hạn gửi sang Judge0 không vượt trần mặc định của nó (20 giây wall time, 512000 KB bộ nhớ), vì vượt trần thì cả lượt chạy bị từ chối.

| Cách so (`checker.mode`) | Đúng khi |
|---|---|
| `exact`, mặc định | Giống hệt từng dòng. Chỉ bỏ qua khoảng trắng cuối dòng và dòng trống ở cuối |
| `real` | So từng số, từng từ. Số thực lệch tuyệt đối hoặc lệch theo tỉ lệ không quá 10 mũ trừ `digits` (1 tới 9). Hai bên cùng là số nguyên thì phải bằng nhau |
| `nocase` | Như `exact` nhưng không kể hoa thường |
| `lines` | Đủ các dòng, thứ tự nào cũng được |
| `words` | Đủ các số, các từ, thứ tự nào cũng được, xuống dòng ở đâu cũng được |

Cách so nằm trong phiên bản của đề, nên đổi cách so không làm đổi kết quả bài đã nộp. Checker do người ra đề tự viết chưa có: khi làm thì chạy trong môi trường riêng, không chạy ngay trong worker.

### 6.1 Tệp zip bộ test

Trang soạn bài tập nhập được cả bộ test từ một tệp zip và tải bộ test về theo cùng chuẩn. Có nút tải tệp mẫu.

```text
Phần 1 (40)/1.in   1.out
            2.in   2.out
Phần 2 (60)/1.in   1.out
vi-du/      1.in   1.out
```

- Mỗi thư mục là một nhóm test. Số trong ngoặc cuối tên là điểm của nhóm. Hoặc mọi nhóm đều ghi điểm, hoặc không nhóm nào ghi; không ghi thì 100 điểm được chia đều.
- Mỗi test là một cặp cùng tên: tệp vào `.in` hoặc `.inp`, đáp án `.out`, `.ans` hoặc `.ok`. Không phân biệt hoa thường.
- Nhóm và test xếp theo tên, số được hiểu là số (`2` đứng trước `10`).
- Thư mục `vi-du` không bắt buộc, điền vào phần Ví dụ, tối đa 5 ví dụ.
- Test nằm ngay ngoài cùng, không có thư mục, thì thành một nhóm 100 điểm. Bộ test kiểu Themis (mỗi test một thư mục) cũng nhận; quá 20 thư mục thì gộp thành một nhóm.
- Nén cả thư mục bao ngoài cũng được. Tệp khác bị bỏ qua và được liệt kê lại.
- Tệp chữ UTF-8. Xuống dòng kiểu Windows được đổi về `\n`. Giới hạn cỡ như khi gõ tay (tài liệu 04 mục 5); tệp zip tối đa 10 MB, bung ra tối đa 20 MB.

Trình duyệt đọc zip rồi điền vào khung soạn để xem lại. Chỉ khi bấm lưu mới gửi lên server, qua đúng endpoint lưu bài tập, nên server không phải giải nén tệp của ai và luật kiểm tra không đổi.

## 7. Verdict mapping

| Internal verdict | Judge0 mapping (tùy version/runtime) |
|---|---|
| ACCEPTED | Accepted và output khớp đáp án |
| WRONG_ANSWER | Không dùng status của Judge0; worker tự so output (mục 6) |
| TIME_LIMIT | Time Limit Exceeded |
| MEMORY_LIMIT | Không có status riêng; suy ra theo mục 7.1 |
| RUNTIME_ERROR | Runtime Error / signal |
| COMPILATION_ERROR | Compilation Error |
| SYSTEM_ERROR | Internal/Unknown/Infrastructure failure |
| QUEUED/RUNNING | In Queue / Processing |

Mapping phải dựa trên status ID và response schema của phiên bản Judge0 được triển khai; không hardcode status ID chưa xác minh.

### 7.1 Suy ra MEMORY_LIMIT

Mã nguồn Judge0 (kiểm tra ngày 23/12/2026) có 14 status, trong đó không có "Memory Limit Exceeded". Chương trình vượt bộ nhớ thường được trả về dưới dạng một loại Runtime Error. Worker cần tự phân loại:

1. Status là Runtime Error **và** bộ nhớ đo được đạt gần giới hạn của bài thì ghi MEMORY_LIMIT.
2. Các Runtime Error còn lại ghi RUNTIME_ERROR.
3. Ngưỡng "gần giới hạn" và các loại signal áp dụng phải đo bằng prototype ở Phase 0, cho cả C++ và Python, gồm: cấp phát mảng quá lớn, cấp phát dần đến hết, đệ quy sâu.
4. Lưu status gốc của Judge0 trong `submission_test_results` để phân loại lại khi chỉnh ngưỡng.

"Exec Format Error" và "Internal Error" ghi SYSTEM_ERROR.

## 8. Language configuration

Mỗi bài lưu danh sách mã nội bộ được dùng. Mã nội bộ đổi sang Judge0 language ID trong cấu hình của Judge Worker, theo từng môi trường. Cần kiểm tra language list khi deploy và khóa version runtime đã kiểm thử.

Ví dụ mã nội bộ:
- `cpp17` hoặc `cpp20` (chọn chuẩn chính thức sau khi xác nhận).
- `python3`.
- `scratch3`: không có mã Judge0, xem mục 10.1.

Không cho client gửi tùy ý Judge0 language ID. Client chỉ gửi mã ngôn ngữ nội bộ đã whitelist.

## 9. Security controls

- Judge0 đặt trong network segment riêng.
- Không chạy code trong process của API.
- Disable network outbound từ sandbox nếu hạ tầng hỗ trợ.
- CPU, wall-time, memory, process, file-size limit.
- Rate limit theo user, IP và bài.
- Giới hạn source code và output.
- Xóa workspace/container sau mỗi lần chạy.
- Không mount Docker socket vào container chạy code.
- Không chạy Judge0 privileged trên máy dùng chung với bất kỳ dịch vụ nào khác. Ngoại lệ duy nhất là go-judge trên máy phát triển, chỉ chạy code của chính mình (ADR-012). Cấu hình Docker Compose chính thức của Judge0 đặt `privileged: true` cho cả server và worker, nên phải chọn một phương án và ghi vào ADR-012 trước khi hết Phase 0:
  1. Máy ảo riêng chỉ chạy Judge0 (đề xuất cho MVP). Privileged chỉ được chấp nhận ở đây, với điều kiện: chặn egress, không có secret hay credential của hệ thống khác, chỉ Judge Worker gọi vào được, dựng lại được từ image sạch.
  2. Cấu hình không privileged, nếu prototype chứng minh giới hạn CPU, bộ nhớ và process vẫn hoạt động đúng.
  3. Dịch vụ Judge0 được quản lý bên ngoài, sau khi rà soát việc gửi mã nguồn học sinh cho bên thứ ba.
- Cập nhật image và host OS; scan image.
- Không đưa secret hoặc test ẩn vào compiler environment.
- Có quota theo user và circuit breaker.
- Kiểm thử các mẫu code độc hại trong môi trường staging được phép.

## 10. Scratch submission

### 10.1 Bài chấm tự động

Bài trong mục Luyện tập có thể nhận `scratch3`, dùng chung đề, bộ test, cách so kết quả và bảng verdict với C++ và Python.

- Trình duyệt mở tệp `.sb3`, chỉ lấy khối lệnh, biến và danh sách rồi gửi làm `sourceCode` (JSON, tối đa 512 KB). Hình và âm thanh không rời máy học sinh.
- Gói `packages/scratch` đọc và chạy khối lệnh. Đây là bộ chạy tự viết, không dùng `scratch-vm` vì gói đó theo giấy phép AGPL và cần cả phần đồ hoạ. Khối lệnh được dịch thành hàm có sẵn, không có đường chạy mã lạ, đọc tệp hay ra mạng.
- Dữ liệu vào: mỗi khối "hỏi và đợi" nhận phần kế tiếp. `scratchAsk` là `word` thì nhận một từ hoặc một số, là `line` thì nhận nguyên một dòng. Hỏi quá số dữ liệu là `RUNTIME_ERROR`.
- Kết quả: mỗi khối "nói" là một dòng, số lẻ làm tròn hai chữ số như Scratch hiển thị. Có danh sách tên `ket qua` (có dấu cũng được) mà không trống thì chỉ chấm danh sách, mỗi mục một dòng và giữ đủ chữ số. Danh sách này được xoá trước khi chạy.
- Khối chuyển động, hiển thị, âm thanh, bút vẽ bị bỏ qua. Khối cần màn hình, chuột, bàn phím hoặc bản sao thì bị từ chối ngay lúc nộp, kèm tên khối.
- Khối "đợi" không tốn thời gian chấm vì đồng hồ của dự án là giả.
- Giới hạn: thời gian theo bài, bộ nhớ theo bài nhưng không quá 128 MB, danh sách 200.000 mục. Bộ chạy đếm bộ nhớ của dữ liệu trong dự án, nên con số nhỏ hơn bộ nhớ thật của tiến trình.
- Trang xem bài và phần so bài giống nhau hiển thị khối lệnh thành chữ.

### 10.2 Dự án chấm theo tiêu chí

Scratch activity dùng:
- Link dự án trên scratch.mit.edu. Chỉ nhận đúng tên miền này và chỉ giữ lại số của dự án.
- Máy chủ không tự gọi sang Scratch nên không biết dự án đã chia sẻ hay chưa; trang chấm nhắc giáo viên khả năng này.
- Rubric do người ra đề viết, mỗi tiêu chí có điểm tối đa. Giáo viên cho điểm từng tiêu chí và viết lời phê.
- Dự án chạy trong iframe `sandbox` ở trình duyệt của giáo viên.
- Hoặc tệp `.sb3`, tối đa 10 MB. Server chỉ đọc mục lục của tệp ZIP để kiểm tra, không giải nén hay chạy. Giáo viên tải về rồi mở bằng Scratch.

## 11. Operational metrics

- Queue depth và oldest job age.
- Submission throughput.
- Judge0 latency p50/p95.
- Verdict distribution.
- System error rate.
- Retry count.
- Worker utilization.
- Per-user submit rate.
- Judge0 availability.

Trang `/quan-tri/may-cham` (chỉ `admin`, tự cập nhật mỗi 10 giây) đang có: máy chấm chạy hay nghỉ, số việc trong từng hàng đợi, số bài chờ và bài chờ lâu nhất, số bài chấm xong trong giờ qua và thời gian trung vị, 20 bài đang chờ, 20 bài SYSTEM_ERROR mới nhất. Số bài lấy từ PostgreSQL nên mất Redis vẫn đúng. Trang không có mã nguồn, tên học sinh, địa chỉ hay token của máy chấm. Các chỉ số còn lại và cảnh báo tự động làm cùng hệ thống theo dõi chung.

## 12. Failure handling

- Không gọi được Judge0, sai token, 429, 5xx hoặc quá giờ chờ: thử lại 5 lần giãn dần, vẫn hỏng thì trả bài về QUEUED và chấm khi máy mở lại. Không bao giờ gán WA.
- Judge0 trả lời nhưng tự báo hỏng (Internal Error, trạng thái lạ, 422): thử lại 5 lần rồi chốt SYSTEM_ERROR.
- Quản trị viên cho chấm lại được từng bài SYSTEM_ERROR; mỗi lần ghi audit `submission.rejudge`. Bài đã có verdict thật không chấm lại được bằng cách này.
- Worker giữ một khoá Redis (`judge:online`, hạn 45 giây) khi gọi được Judge0. `GET /judge/status` đọc khoá này để trang làm bài báo máy đang nghỉ.
- Worker chết giữa chừng: BullMQ giao lại job; test đã chấm không chạy lại.
- Mất Redis: bài nộp vẫn ở PostgreSQL và được xếp hàng lại.
- Job lặp: xử lý idempotent theo mã bài nộp.
- DB update lỗi sau khi Judge0 hoàn tất: worker retry bước persist mà không chạy lại code nếu đã lưu kết quả an toàn.

## 13. So code giống nhau

Chạy ngay trong API khi giáo viên mở mục "So code" của bài giao hoặc kỳ thi (`apps/api/src/judge/similarity.ts`), không lưu kết quả và không gửi code ra ngoài.

- Mỗi em lấy bài điểm cao nhất ở mỗi ngôn ngữ, chỉ so các bài cùng ngôn ngữ của học sinh còn trong lớp.
- Code được tách thành từ, bỏ ghi chú, khoảng trắng và dòng `#include`; tên tự đặt, con số, chuỗi và kiểu dữ liệu quy về một dạng, nên đổi tên biến không giấu được.
- Hai bài được coi là trùng ở những đoạn có ít nhất 12 từ liền nhau giống hệt. Tỉ lệ là phần trùng chia cho phần đáng kể của cả hai bài.
- Lớp từ 4 bài trở lên thì đoạn mà quá nửa số bài cùng có không được tính. Vì vậy nếu gần cả lớp chép cùng một lời giải thì sẽ không cặp nào được nêu; trang nói rõ có bao nhiêu em không so được.
- Bài còn dưới 50 từ đáng kể thì không so. Bài dài hơn 4.000 từ thì chỉ so phần đầu.

Đổi thứ tự các hàm hoặc viết lại bằng cấu trúc khác vẫn có thể lọt. Kết quả là gợi ý để giáo viên đọc lại, không phải bằng chứng.


---


<!-- SOURCE: docs/06_API_SPECIFICATION.md -->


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


---


<!-- SOURCE: docs/07_UI_UX_GUIDELINES.md -->


# 07. UI/UX Guidelines

## 1. Product experience

Thiết kế thân thiện, hiện đại, dễ học; phù hợp học sinh tiểu học tới THPT nhưng không trẻ con hóa toàn bộ sản phẩm.

- Tiểu học: trực quan, nhiều hình minh họa, thao tác đơn giản.
- THCS: ưu tiên thực hành, code editor rõ ràng, tiến độ và thử thách.
- THPT: giao diện tập trung, cấu trúc kiến thức, luyện đề và báo cáo.
- Giáo viên: hiệu quả, bảng dữ liệu, bộ lọc và thao tác hàng loạt.
- Admin: ưu tiên quản trị, audit và kiểm soát nội dung.

### 1.1 Định hướng hình ảnh: EdTech gọn, sáng

Nền sáng, chữ xanh đậm, xanh dương cho thứ bấm được, cam cho thương hiệu. Gọn, chuyên nghiệp, hợp học sinh mà không trẻ con. Bản gốc `design.md` chỉ còn để tham khảo.

- **Mặt bàn**: khung trắng viền mảnh trên nền gần trắng, nút và thẻ phẳng. Cả sản phẩm một bảng màu; các khu phân biệt bằng tên và biểu tượng. Ít nhãn, ít viền. Dễ đọc là ưu tiên đầu tiên.
- **Logo**: quả quýt đội mũ cử nhân trên cuốn sách mở và chữ "Thầy Quýt", do chủ dự án cung cấp. Dùng qua component `Logo`, giữ nguyên màu và tỉ lệ; icon ứng dụng ở `apps/web/public`.
- **Quả quýt**: nhân vật của ThayQuyt, dùng cho bot, hình đại diện và kết quả chấm: quả cam tròn, lá xanh, mắt to; học sinh chọn một trong sáu màu khác cam. Mỗi verdict là một tình huống của nó; quả quýt nhăn mặt chứ giao diện không chê học sinh.
- **Lộ trình**: bài học là dãy ô nối dây trên giấy kẻ ô, tiến độ là thanh liền kèm chữ số.
- **Màn thiết bị**: vùng tối cho code và máy chấm, có đèn trạng thái và ô nhớ chạy bằng dữ liệu thật.
- **Khối ghép**: nội dung bài học là các khối cắm vào nhau như khối lệnh Scratch.

Cả sản phẩm theo một phong cách: tinh nghịch, hiện đại, công nghệ tương lai. Khu giáo viên và admin không phải ngoại lệ, chỉ dày dữ liệu hơn. Mọi giao diện mới hoặc sửa đều phải soi lại trên trang thật (360px và 1366px) trước khi báo xong.

Mỗi màn hình chỉ có một điểm nghịch chính. Mức độ giảm dần: tiểu học, THCS, THPT, giáo viên/admin. Trong phòng thi tắt hoàn toàn. Quy tắc chi tiết, token và hình minh hoạ nằm trong `.claude/skills/thayquyt-giao-dien/`.

## 2. Navigation

Thanh đầu trang dùng hết bề ngang màn hình, chỉ có các mục chính của từng vai trò:

- Khách: Khoá học, Luyện tập, Scratch.
- Học sinh: thêm Đang học, Lớp, Xếp hạng.
- Người dạy và quản trị: Khoá học, Luyện tập, Scratch, Xếp hạng, Quản lý.
- Bên phải: chuông thông báo kèm số chưa đọc, và tên người dùng. Bấm chuông thì danh sách thả xuống tại chỗ, không có trang riêng. Bấm vào tên mở Hồ sơ, Thành tích, Bảng xếp hạng, Bài đã nộp, Đăng xuất.

Khu quản lý có thanh bên chia ba nhóm Dạy học, Kho nội dung, Hệ thống. Mỗi người chỉ thấy mục mình có quyền; mục có việc đang chờ thì hiện số. Dưới 1280px, thanh bên thu lại thành một nút.

Danh sách để làm việc có cột "Thao tác" ở cuối dòng, tối đa ba nút, có chữ đi kèm hình. Nút nào người xem không có quyền thì không hiện.

Danh sách dưới đây là các khu vực chức năng của từng vai trò, không phải các mục trên menu.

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
- Bài nộp (trên thanh menu; màn hẹp thì trong mục Thêm)
- Bảng xếp hạng (trên thanh menu, trang chủ; màn hẹp thì trong mục Thêm)
- Lộ trình C++ và Sổ tay lỗi sai (trong mục Thêm; màn hẹp thì Lộ trình C++ ở mục Học tập)
- Hỏi bot (quả quýt đeo tai nghe nổi ở góc dưới phải; kéo được đi chỗ khác; ẩn khi bot tắt và trong phòng thi). Thanh nút nằm sát góc này phải có lớp `tq-tranh-quyt` để nó không che nút chính
- Hồ sơ

### Teacher
- Tổng quan
- Khóa học
- Bài học
- Lớp học
- Học viên
- Bài tập
- Bài nộp (trên thanh menu, dùng chung trang với học sinh)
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
- Bot hỏi đáp
- Cấu hình
- Audit

## 3. Key screens

### Home
- Khách: máy chấm mô phỏng tự chạy một lần khi hiện ra trên màn hình, người xem đụng vào thì thôi tự chạy. Máy bật giảm chuyển động thì không tự chạy.
- Năm nét mặt: năm kiểu lỗi khi chấm, mỗi kiểu có đoạn code thật, dòng sai và cách sửa.
- Học sinh: một hàng gọn gồm chuỗi ngày, bài code đã giải, XP tuần, rating; hai khung "Học tiếp trong khoá" và "Luyện code tiếp"; rồi cột chính là bài cần nộp, bài nên thử, việc em vừa làm, nhiệm vụ, bảng tin rút gọn; cột phụ là mục tiêu hôm nay, contest, xếp hạng, bình luận gần đây.
- Hai tuần gần đây: mỗi ô một ngày, số trong ô là số việc. Cam đậm là đủ mục tiêu, cam nhạt là có làm, xám là ngày nghỉ. Ngày nghỉ không tô đỏ, không có lời trách.
- Người dạy, quản trị: số việc đang chờ và nút vào khu quản lý, rồi bảng tin và cột phụ.
- Khách thấy bảng tin và contest mở cho mọi người. Xếp hạng và bình luận cần đăng nhập.
- Khách không thấy biệt danh hay điểm của học sinh.

### Làm bài và kết quả
- Mỗi câu một khung, đáp án có chữ cái A, B, C, D; đáp án ngắn xếp hai cột. Lưới câu, số câu đã làm và đồng hồ luôn ở trong tầm mắt.
- Kết quả: khung điểm và lưới câu đứng yên bên trái, từng câu ở bên phải, có bộ lọc. Câu sai đánh dấu đỏ kèm chữ, không chỉ dùng màu.

### Màn danh sách
Mọi danh sách dùng chung một khuôn, từ trên xuống:

1. Đầu trang gọn: trang học sinh là một khung màu nhạt có hình của trang (`PageHead`, trang con cũng vậy), khu quản lý là một khung trắng (`DeskHead`). Tên trang, một câu dẫn và nút chính nằm chung một hàng. Trang nhiều phần thì dãy phần nằm ở mép dưới của chính khung đó, không lặp lại tên phần bằng một tiêu đề lớn.
2. Khung danh sách (`ListFrame`): lọc nhanh bên trái, ô tìm và bộ lọc bên phải, bảng dính liền bên dưới, phân trang ở đáy. Không để thanh lọc và bảng thành hai khối rời.
3. Cột chia theo tỉ lệ để không có khoảng trống lớn giữa bảng; cột thao tác dồn về mép phải.

Số lượng đứng ngay trong mục lọc đang mở hoặc cạnh tên danh sách, không thành một dòng chữ trôi ở cuối trang. Việc để bấm luôn là nút có khung và biểu tượng; chữ gạch chân chỉ dùng giữa câu.

Trang công khai và trang học sinh giữ khung vừa (1408px); chỉ khu làm việc nhiều cột như bàn viết code và khu quản lý mới giãn hết màn.

Danh sách tải hết một lần thì có ô tìm theo tên, gõ không dấu cũng ra. Tạo mới mở trong hộp thoại (`CreateButton`) để danh sách đứng yên; khi chưa có mục nào thì biểu mẫu hiện sẵn trên trang. Trên điện thoại, các mục lọc nhanh và dãy phần cuộn ngang.

### Luyện tập

Từ 1024px, lộ trình chủ đề là cột bên trái, mỗi chủ đề một dòng có vòng tiến độ và "2/5". Thu gọn được, máy nhớ lựa chọn. Màn hẹp thì lộ trình gập lại thành một dòng trên danh sách. Danh sách có hàng tên cột: tên bài nổi nhất, rồi chủ đề, độ khó, tỉ lệ giải được. Độ khó lọc ngay khi bấm. Ô gợi ý "Bài tiếp theo" chỉ có một bài và nói lý do. Trang làm bài không ghi chủ đề vì đó là gợi ý cách giải.

### Ôn lại câu sai
- `/tin-hoc/on-cau-sai` và `/:môn/on-cau-sai`. Mỗi lần một câu, có nút "Em không nhớ" để không phải đoán bừa. Trả lời xong hiện lời giải tại chỗ, đáp án giữ đúng vị trí em vừa thấy, kèm một câu nói khi nào gặp lại.
- Lời nhắc "Ôn N câu" ở đầu trang trắc nghiệm của môn; trang chủ của môn chỉ nhắc khi hôm nay có câu tới hạn. Chưa sai câu nào thì không hiện.

### Trò chơi tiểu học
- `/:môn/tro-choi`: chọn lớp rồi chọn trò. Mỗi trò một thẻ: ảnh bìa, tên, một câu cách chơi, nút "Chơi" thẳng hàng ở đáy. Vườn quýt là thẻ cuối. Chủ đề không hỏi trước, vào chơi mới có ô chọn ở góc phải đầu trang. Lối vào là dải "Học mà chơi" ở trang chủ của môn và trang Luyện tập, hiện với học sinh tiểu học, giáo viên và ai đang lọc lớp 1 tới 5.
- Sân chơi vừa một màn hình, chơi được bằng chạm, chuột và bàn phím (mũi tên, phím 1 tới 4). Quả chạm đất thì rơi lại, không tính sai. Máy tắt chuyển động thì quả đứng yên. Không đồng hồ, không âm thanh, ẩn bot khi đang chơi.
- "Ếch qua cầu": tấm ván chọn nhầm hiện số của nó để em đếm tiếp. "Xếp hình": kéo thả hoặc chạm mảnh rồi chạm ô, bí thì có nút "Đặt giúp một mảnh", nhờ giúp không bị tính sai. "Cửa hàng": tờ tiền chỉ ghi mệnh giá, không vẽ giống tiền thật.
- Thẻ hai màu: xanh là câu hỏi, cam là đáp án, nên em luôn biết mình tìm loại nào. Lật lệch thì bấm lại được ngay một trong hai thẻ còn mở.
- Nhân vật, cảnh nền, ảnh bìa, món hàng, khối và cây quýt là ảnh chủ dự án thiết kế (`packages/ui/src/hinh/game`, gọi qua `GAME_ART`). Hình phẳng, góc, mảnh xếp và tờ tiền vẽ bằng code (token `--ve-*`) để số đo và mệnh giá luôn đúng. Chữ và số không nằm trong ảnh. Quýt đứng cạnh câu gợi ý khi em chọn nhầm, và ra mừng khi đúng ngay từ 7 phần 10.

### Hành trình
- Game là một thế giới riêng, không nằm trong môn nào. Lối vào duy nhất là khung cạnh lời chào ở màn chọn môn; trong khu môn học không có dải mời hay mục menu. Bấm "Vào game" thì game phủ kín cửa sổ trình duyệt, không tự chiếm cả màn hình thiết bị; muốn vậy thì bấm nút phóng to ở thanh trên. Ra khỏi game bằng "Thoát game" hoặc nút quay lại đều trả về cửa sổ thường.
- Khung game (`pages/game/screen.tsx`): thanh trên có lối về, tên màn (màn mở đầu là logo của game), ảnh đại diện, cấp kèm thanh XP, sao, xu (bản đồ thế giới thêm tinh thể), nút âm thanh, nút toàn màn hình, nút thoát ở góc phải. Không có menu, chân trang, chuông và bot. Bảng và nút của game dùng bộ màu `--game-*`: bảng kem bo góc có cạnh dưới dày, nút chính cam vàng, bấm thì lún; không dùng nút xanh của trang học. Mỗi màn nhiều nhất một bảng nằm trên cảnh, nhân vật đứng trên mặt đất của cảnh, bảng không đè lên nhân vật. Ngoại lệ là biển tên trên bản đồ và thẻ tên ải ngay dưới mốc.
- `/hanh-trinh/:môn`: từ 1024px, bản đồ con đường của vùng (`ROAD_ART`, khung 3:1) chạy hết bề ngang, mốc đặt theo `ROAD_SPOTS`, thẻ dưới mốc chỉ có tên ải và số sao. Mốc có số thứ tự; ải đang tới có vòng sáng và nhún nhẹ; Thần Hộ Môn chưa mở thì tối đi và có ổ khoá nhỏ. Vừa qua ải mà về bản đồ thì Quýt đi từ ải đó tới ải mới. Dưới bản đồ là một bảng kem trên nền cỏ: tên chặng, số sao, tinh thể ở giữa; ải nên đi tiếp và một nút chính ở bên phải; Quýt và Thần Hộ Môn đứng hai đầu. Màn hẹp: dải cảnh, bảng thông tin, rồi danh sách ải xếp dọc. Ải khoá không phải liên kết và nói rõ qua ải nào thì mở. Ải đã qua mà đang chơi lại dở không giành chỗ của ải mới.
- `/hanh-trinh/:môn/:ải`: cảnh phủ kín, bảng câu hỏi ở trên, dưới đất là hàng phiến đá dẫn tới cổng; màn hẹp thì dải đất lên trên, bảng ở dưới. Mỗi câu xong Quýt bước thêm một phiến và cổng sáng thêm một tinh thể. Đúng: Quýt nhảy, có tiếng và lời giải ngắn. Sai: Quýt nghĩ, hiện gợi ý và cho thử lại, không mất gì đã có. Thần Hộ Môn đứng thay cổng ở cảnh đấu trường. Qua ải: cổng mở và sáng, Quýt đi vào, sao hiện từng ngôi rồi tới XP và xu; thắng Thần Hộ Môn thì được trao tinh thể, có pháo giấy một lần và huy hiệu nếu vừa đạt. Máy đặt giảm chuyển động thì mọi thứ đứng yên ở trạng thái cuối. Không đồng hồ, không mạng.
- Môn có nhiều chặng thì một hàng nút chọn chặng nằm đầu bảng thông tin, vuốt ngang được ở màn hẹp.
- `/hanh-trinh`: bản đồ sáu vùng phủ kín màn hình, biển tên đặt theo phần trăm trên ảnh; màn hẹp thì kéo để xem và mở ra ở đúng vùng em đang đi. Bấm biển tên thì hiện danh sách chặng của vùng, góc dưới luôn có chặng nên đi tiếp. Mỗi vùng có cảnh, Thần Hộ Môn và tinh thể riêng (`REGION_ART`); tinh thể chưa có thì xám.
- `/hanh-trinh/thu-cung`: cảnh phủ kín, thú cưng đứng trên mặt đất ở giữa, nhiệm vụ hôm nay bên trái, cửa hàng ba mục bên phải; dưới 1024px thì cảnh ở trên, hai bảng nối nhau bên dưới. Đồ bày có chỗ cố định nên không che thú cưng. Ăn hay lớn thêm thì bạn ấy nhảy, sang tuổi mới thì có pháo giấy. Lối vào ở góc dưới phải bản đồ thế giới, có thưởng chờ thì ghi rõ. Hình ở `PET_ART`, `PET_ITEM_ART`. Không hối thúc: không đếm ngược, không báo đói, không trừ điểm.
- Tiếng trong game (`lib/game-sound.ts`) tạo bằng nốt nhạc ngay trên máy: bấm, đúng, sai, gặp Thần Hộ Môn, qua ải, tinh thể, từng ngôi sao. Mặc định bật, chỉ kêu sau khi em bấm, tắt được và nhớ trên máy. Tiếng báo sai trầm và mềm. Tiếng chỉ đi kèm, mọi kết quả đều có chữ và hình.
- Chặng chưa mở có dải báo cho người soạn bài, kèm nút sang trang soạn.
- `/soan/hanh-trinh`: danh sách và trang dựng chặng. Thiếu gì để giao hay mở thì ghi thành danh sách ngay cạnh nút, không đợi bấm mới báo lỗi.
- Tab "Hành trình" ở trang bài giao: bảng học sinh theo ải, ô là số sao; dưới là câu hay sai ngay lần đầu.

### Trang lớp của giáo viên
- "Cần chú ý" đứng đầu, mỗi dòng có nút đi thẳng tới việc. Sau đó là bảng bài đang giao, rồi bảng từng em; lọc được các em thiếu bài quá hạn. Bấm một ô là mở bài của em đó.

### Bàn soạn
Bài code, dự án Scratch, trắc nghiệm và khoá học dùng chung một khung.
- Đầu trang gọn một hàng: tên, trạng thái, liên kết và nút xuất bản. Còn thiếu gì thì ghi thành một dòng, bấm vào là tới đúng phần.
- Dưới đó là thanh các phần, luôn ở trong tầm mắt cùng nút lưu. Mỗi lúc mở một phần. Mỗi thẻ có đèn: xanh là đủ, trống là còn thiếu, đỏ là có ô cần sửa. Lưu hỏng thì tự mở phần có ô sai.
- Chỉ một nút chính mỗi lúc: chưa lưu thì là nút lưu, lưu rồi thì là nút xuất bản.
- Cột phải có hai thẻ: "Học sinh thấy" và "Soạn với AI". Màn hẹp thì cột này xuống dưới, mở AI thì khung AI lên trên.

### Nhập đề có sẵn
- Nút "Nhập từ Word, Excel" nằm cùng nhóm Thêm câu hỏi. Tách xong phải qua bước soát: đáp án đúng màu xanh, chỗ cần xem lại ghi chữ đỏ ngay dưới câu, lọc riêng được các câu đó.
- Ngân hàng câu hỏi có ba phần: Tìm câu, Đề đang gom, Gắn chủ đề. Câu hiện đủ đáp án, đáp án đúng màu xanh, để chọn mà không phải mở từng bộ. Bốc xong chuyển ngay sang Đề đang gom, mỗi câu có "Đổi câu khác".
- "In ra Word" nằm ở đầu trang bộ trắc nghiệm và kỳ thi. Đang sửa dở thì nút mờ, vì chỉ in bản đã lưu.
- Thêm xong thì đưa tới đúng chỗ các câu mới bắt đầu, có nút bỏ lại cả nhóm. Không tự lưu.

### Soạn với AI
- Khung AI là máy nền tối có quả quýt bot, đèn trạng thái và số lượt còn lại. Màu vàng `--ai` và dấu "AI" chỉ dùng cho việc của AI.
- Lúc chờ hiện số giây thật và những phần AI sẽ viết, không vẽ tiến độ giả.
- Nói rõ AI sẽ nối thêm hay thay nội dung đang có. Xong thì ghi đã điền gì, chỗ nào phải xem lại, và có nút bỏ.
- Phần nào AI vừa điền thì mang dấu "AI" cho tới khi người soạn lưu. Nút lưu vẫn là của người soạn.
- Trang soạn bài học cũng dùng bàn soạn chung, khung AI ở cột phải và thêm khối vào cuối bài.

### Chọn môn và khu của từng môn
- `/`: khung chào nền xanh nhạt (`.tq-khung-chon`) có lời chào theo buổi, câu hỏi hôm nay học môn nào và quýt bot cùng sách, máy tính ở bên phải; rồi lưới thẻ môn, không đặt thêm gì khác. Thẻ bo góc `--bo-the` 24px, ảnh 16:9 sát mép, dưới là dải màu của môn với tranh, tên môn trên một dòng và nút mũi tên tròn; rê chuột thì viền và nút đậm lên. Ở đây và trang mọi khoá học, đầu trang không có menu. Môn chưa có bài ghi "Sắp có bài".
- Menu và đầu trang quản lý dùng `MenuIcon`: 44 hình chủ dự án thiết kế (`packages/ui/src/hinh/menu`, webp 96px), viền xanh đen dày, mỗi mục một màu cố định. Nút, danh sách và thông báo dùng `ActionIcon`: việc nào có hình trong bộ này thì hiện đúng hình đó. `Button` nhận `icon` cho nút phụ. Độ khó, ô số bài và ô chữ A, B, C viền xanh đen cho cùng nét. Giữ `Icon` nét mảnh cho nút xanh đậm, đóng hộp thoại, mũi tên mở danh sách, kính lúp.
- Mỗi môn một màu nền và một tranh nhỏ (`SubjectIcon`, tệp ở `apps/web/public/mon`), dùng ở thẻ, đầu trang của môn và bìa mặc định của môn. Khoá học chưa có ảnh riêng thì dùng một trong tám bìa ở `apps/web/public/bia`, chọn theo tên khoá, ngôn ngữ rồi môn. Hình chưa có tranh thì là nét trắng trên ô màu của môn. Đổi môn bằng logo hoặc mục Chọn môn học trong menu tài khoản.
- Khu của môn nằm ở đường dẫn quản trị đặt (`/toan`, `/ngu-van`). `/tin-hoc` là trang chủ Tin học. Trang đầu của môn: khoá đang học dở, bài cần nộp, khoá học, luyện tập, tài liệu. Mục nào trống thì không chiếm chỗ.
- Màn chọn môn không có menu. Chỗ đó chạy một dải giới thiệu nền xanh nhạt, mỗi ý một hình của menu, từ phải sang trái (`IntroTicker`), rê chuột vào thì dừng; máy đặt giảm chuyển động thì đứng yên, dưới 768px thì ẩn. Dòng chữ chỉ nói điều phần mềm đang có thật.
- Menu đổi theo môn đang học. Tin học trên máy tính bày hết các mục hay dùng, chỉ gom mục phụ (Lộ trình C++, Đề thi, Tài liệu, Sổ tay lỗi sai, Bảng tin) vào "Thêm"; Trắc nghiệm, Bài nộp và Xếp hạng luôn thấy ngay. Dưới 1024px thanh đáy có năm ô: Trang chủ, Học tập, Luyện tập, Thi, Thêm; bốn ô sau bật danh sách lên.
- Trang chủ Tin học của học sinh: hàng chào có chuỗi ngày, bài đã giải, XP, rating; rồi học tiếp, bài cần nộp, luyện code; sau đó mới tới gợi ý, nhiệm vụ, bảng tin.
- Menu tài khoản chỉ có Hồ sơ, Chọn môn học, Đăng xuất; người dạy và quản trị có thêm lối qua lại giữa trang quản trị và trang học tập.
- Trang quản lý (`/soan`, `/quan-tri`) có đầu trang riêng, không có menu của học sinh. Ô đổi môn đang soạn đứng cạnh logo, lọc mọi danh sách; bên phải có nút sang trang học tập; môn khác Tin học thì ẩn các mục về lập trình.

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
- Bảng tiến độ học sinh × bài giao, xếp theo tên gọi như sổ điểm. Màn hẹp thì cuộn ngang, cột tên đứng yên.
- Bấm một ô để mở bài nộp và chấm ngay bên cạnh.
- Không hiện email học sinh.
- Báo cáo học sinh cần hỗ trợ.
- Nút "Nhân bản" ở mỗi dòng. Chép xong mở luôn bản sao, trên cùng có một câu nhắc học sinh chưa thấy và còn phải đặt gì.

### Exam page
- Đồng hồ theo server, luôn hiển thị, không nhấp nháy.
- Trạng thái lưu: đã lưu lúc nào, hoặc mất mạng và bài đang giữ ở đâu.
- Lưới câu hỏi phân biệt đã làm, chưa làm, đánh dấu.
- Liệt kê câu còn trống và bài code chưa nộp trước khi nộp.
- Làm bài code trong kỳ thi thì đồng hồ vẫn hiện; nộp xong chỉ báo đã nhận, không báo đúng sai.
- Còn 5 phút thì đồng hồ đảo màu và báo một lần cho trình đọc màn hình.
- Không minh hoạ vui, không câu đùa.
- Câu nối cặp, xếp thứ tự và đồ thị vừa bấm vừa kéo được, và có cách làm bằng bàn phím.
- Bài tự luận chấm ngay dưới câu: mỗi ý có nút 0, nút trọn điểm và ô ghi điểm lẻ. Nút "Bài kế tiếp chưa chấm" ở trên cùng.
- Câu chờ chấm luôn có chữ "Chờ thầy cô chấm", không tính là sai.

### Contest page
- Đếm ngược theo server: trước giờ là "Bắt đầu sau", trong giờ là "Còn".
- Ba mục: Bài thi, Bảng điểm, Thể lệ. Chưa ghi tên hoặc chưa tới giờ thì mở ở Thể lệ.
- Kết quả của em (điểm, thời gian, hạng) luôn ở trên các mục.
- Bảng điểm tự mới sau mỗi 15 giây khi đang chờ và đang thi. Dòng của em có nền màu và chữ "(em)"; ô giải đúng có màu và số.
- Thể lệ viết cách tính điểm bằng câu đầy đủ, không chỉ ghi IOI hay ICPC.
- Cảnh báo trước khi kết thúc.
- Không công bố dữ liệu đối thủ nếu contest đang diễn ra và quy chế không cho phép.

### Đề thi và thi thử
- Danh sách đề lọc theo loại, năm, ẩn đề đã giải hết; bộ lọc nằm trên URL. Mỗi đề ghi "2 trên 5 bài" kèm thanh tiến độ.
- Đang thi thử thì trên danh sách có khung đồng hồ và nút "Vào thi tiếp".
- Trang đề: nút "Thi thử" luôn hỏi lại trước khi chạy đồng hồ. Khách thấy "Đăng nhập để thi thử".
- Trang đang thi dùng đồng hồ lớn và danh sách bài giống contest. Trong trang làm bài vẫn thấy giờ còn lại.
- Hết giờ hoặc kết thúc thì trang đó thành trang kết quả, có đường luyện lại từng bài và thi lại.

### Achievements
- Tiến bộ của chính em đứng trước, bảng xếp hạng ở trang riêng.
- Huy hiệu chưa đạt vẫn thấy tên, điều kiện và đang được bao nhiêu.
- Ghi rõ cách tính XP. Không nhắc em đang thua bạn nào.
- Chuỗi ngày là con số nhẹ nhàng: luôn đi kèm kỷ lục, không cảnh báo sắp mất, không đồng hồ đếm, không gửi thư giục.
- Rating luôn có con số cạnh tên bậc, không chỉ đổi màu.
- Bảng xếp hạng nói rõ em đang hiện hay ẩn tên, và người khác thấy những gì.
- Ba hạng đầu đứng trên bục, mỗi em là một quả quýt màu em tự chọn trong hồ sơ. Bằng điểm thì đứng bục cao bằng nhau.
- Chỉ nói còn bao nhiêu XP để lên hạng kế tiếp, không báo tụt hạng.

### Submission review
- Mỗi test một ô: số thứ tự và dấu đạt, mã lỗi, hoặc gạch ngang khi chưa chạy. Luôn có chữ, không chỉ dùng màu.
- Giáo viên mở ra là thấy ngay test trượt đầu tiên cạnh code. Học sinh thấy cùng dãy ô nhưng không mở được dữ liệu test.

### Admin overview
- Mở đầu bằng việc cần xử lý, rồi tới biểu đồ 30 ngày, bài vừa nộp và thay đổi gần đây. Một phần hỏng thì các phần khác vẫn xem được.
- Mỗi biểu đồ một chỉ số, một màu, kèm bảng số.

### Admin accounts and audit
- Đổi vai trò thành admin thì hỏi lại; khoá tài khoản thì phải ghi lý do.
- Nhật ký viết thành câu đọc được, không hiện JSON thô.

### Câu hay sai

Danh sách kẻ dòng, câu có phần điểm thấp đứng trước, giữ số câu của đề gốc. Số em đúng và phần trăm luôn có chữ cạnh thanh. Mở câu thì thấy số em chọn từng đáp án. Tên em chưa đúng chỉ giáo viên thấy.

### Phiếu tháng

Bản xem trên màn hình và bản in dùng chung một mẫu, viết cho phụ huynh đọc: điểm thang 10, không có mã kết quả chấm. Không so sánh em với bạn khác. Chưa có nhận xét thì chừa dòng kẻ để viết tay. Mỗi em sang một trang giấy mới.

### So code

Mục "So code" chỉ có khi bài giao, kỳ thi hoặc contest có bài code. Câu đầu tiên nói giống nhau chưa chắc là chép. Mỗi cặp ghi rõ phần trăm bằng chữ, ai nộp trước, và có giống cả tên biến không. Mở cặp thì hai bài đứng cạnh nhau từ 1024px, xếp chồng ở màn hẹp hơn; dòng trùng có vạch bên trái chứ không chỉ đổi màu. Không dùng chữ "gian lận" hay "vi phạm".

## 4. Design system

- Dùng design tokens cho màu, spacing, radius, typography.
- Bảng màu theo `packages/ui/src/tokens.css`: chữ `#17243a`, nền `#f8fafc`, mặt khung `#ffffff`, xanh dương `#2563eb` cho hành động chính và mục đang chọn, cam `#f97316` cho thương hiệu, chữ trên nền cam là chữ đậm để đủ tương phản. Luôn gọi qua token.
- Font: Nunito (tiêu đề, chữ giao diện, đoạn đọc), IBM Plex Mono (code, mã, đồng hồ). Cả hai đủ dấu tiếng Việt. Tự lưu font, không tải từ bên thứ ba. Nunito mảnh nên độ đậm lấy từ token `--do-vua`, `--do-dam`, `--do-lon` (600, 700, 800), không ghi số thẳng vào kiểu.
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
- Không tự phát video/âm thanh. Riêng game Hành trình có tiếng đáp lại khi em bấm.
- Hạn chế gamification gây áp lực hoặc khuyến khích học quá mức.
- Cho phép ẩn ranking công khai.
- Nội dung và thông báo phù hợp lứa tuổi.


---


<!-- SOURCE: docs/08_SECURITY_PRIVACY.md -->


# 08. Security, Privacy and Child Safety

## 1. Security baseline

- HTTPS bắt buộc.
- Password hash bằng Argon2id (19 MiB, 2 lượt, 1 luồng); tham số lưu kèm hash để tăng dần về sau.
- Access token ngắn hạn; refresh token rotation và revoke.
- Cookie refresh: httpOnly, Secure, SameSite phù hợp; chống CSRF khi cần.
- RBAC + resource ownership check ở server.
- Vai trò `admin` là quản trị cao nhất, luôn qua kiểm tra vai trò ở mọi endpoint. Chỉ gán cho ít người; mỗi lần gán hoặc gỡ đều ghi audit.
- Rate limit đăng nhập, reset password, submit code, upload. Đăng nhập: 10 lần/15 phút theo cặp email và IP. Hạn mức chỉ theo IP để rộng (300 lần/15 phút) vì cả phòng máy của trường thường dùng chung một IP. Redis lỗi thì từ chối.
- Không xác minh email khi đăng ký (quyết định 23/12/2026). Chấp nhận: người khác có thể biết một email đã có tài khoản hay chưa, và có thể đăng ký bằng email không phải của mình. Vì vậy không coi email là danh tính đã xác thực, không gửi dữ liệu học tập tới email có `email_verified_at` rỗng. Chủ email lấy lại tài khoản bằng quên mật khẩu, thao tác này thu hồi mọi phiên cũ.
- Tài khoản giáo viên tạo cho lớp: mật khẩu tạm do máy sinh, chỉ lưu hash, không ghi vào log hay nhật ký, hiện một lần cho giáo viên. API chặn mọi việc khác tới khi em đặt mật khẩu mới. Giáo viên chỉ cấp lại được mật khẩu cho tài khoản do chính lớp mình tạo và còn trong lớp, không cấp được cho tài khoản có quyền khác; mỗi lần đều có nhật ký và thu hồi mọi phiên.
- Phụ huynh hoặc nhà trường phải đồng ý trước khi giáo viên tạo tài khoản cho các em. Trang chỉ nhắc, chưa thu được bằng chứng đồng ý; phải chốt cách thu khi rà soát pháp lý, trước khi dùng với học sinh thật.
- Vào bằng Google với email có tài khoản mà chưa từng xác nhận: mật khẩu và mọi phiên cũ bị tắt, vì có thể người khác đã đăng ký hộ bằng email này. Chủ tài khoản nhận thông báo trên trang và đặt lại được mật khẩu qua thư. Chỉ nhận tài khoản Google có `email_verified`.
- Từ Google chỉ lấy email, tên và mã tài khoản. Không lấy ảnh, không lưu token của Google.
- Thư của lớp chỉ gửi tới email đã xác nhận, không có ảnh hay mã theo dõi, và cuối thư có chỗ tắt.
- Nội dung bài học là khối dữ liệu có kiểu, không nhận HTML. Video chỉ nhúng từ `www.youtube-nocookie.com`, dự án Scratch chỉ từ `scratch.mit.edu` (CSP `frame-src`), liên kết tài liệu chỉ nhận https.
- Tài liệu xem trên trang được vẽ ngay trong trình duyệt (PDF.js, docx-preview), không gửi tệp cho dịch vụ ngoài. Không chạy script, biểu mẫu hay HTML nhúng trong tệp; link lạ trong tệp Word bị bỏ.
- Dự án Scratch chạy trong iframe có `sandbox`, không gửi referrer, và chỉ tải khi giáo viên bấm nút. Trang nộp nhắc học sinh không ghi họ tên thật, tên trường hay số điện thoại vào dự án, vì dự án đã chia sẻ thì ai cũng xem được.
- Đăng ký công khai mặc định đóng (`REGISTRATION_ENABLED`). Không bật ở production trước khi chốt mục 4.
- Validate và sanitize input; output encode chống XSS.
- ORM parameterization; không ghép SQL tùy tiện.
- CSP, HSTS, security headers, CORS allowlist.
- Secrets chỉ qua secret manager/environment; không commit.
- Dependency scanning, container image scanning.
- Audit log cho admin, thay đổi role, xuất bản nội dung, thay đổi đề/test.

## 2. Judge isolation

- Tách Judge0 khỏi API và database network.
- Không cho sandbox truy cập DB, Redis hoặc object storage credentials.
- Network egress deny-by-default nếu khả thi.
- Giới hạn CPU, RAM, wall time, process, output và file size.
- Không mount host root hoặc Docker socket.
- Judge0 chỉ được chạy privileged trên máy ảo riêng theo điều kiện ở tài liệu 05 mục 9 (ADR-012). go-judge trên máy phát triển là ngoại lệ, chỉ chạy code của chính mình.
- Worker chỉ có quyền gọi Judge0 và ghi kết quả tối thiểu.
- Kiểm tra cấu hình runtime trước khi public.
- Có quota, rate limit và abuse detection.
- Chạy thử dùng cùng sandbox và giới hạn như nộp bài; kết quả chỉ chủ sở hữu xem được và tự hết hạn.

## 3. Upload security

- Allowlist MIME/extension theo use case.
- Kiểm tra magic bytes, không tin Content-Type.
- Giới hạn dung lượng và số lượng.
- Random object key, không dùng tên file làm path.
- Lỗi giao diện gửi về máy chủ chỉ có tên lỗi, thông báo, vị trí trong mã và đường dẫn trang. Không kèm tài khoản; email và phần trong ngoặc kép bị xoá trước khi ghi log.
- `/metrics` chỉ có số đếm, mở bằng token riêng.
- Quét malware: chưa có, TBD. Tệp Office có macro bị từ chối.
- Lưu ngoài web root; download qua signed URL.
- Không thực thi file upload.
- Với `.sb3`, xem là file ZIP: giới hạn kích thước và số entry, kiểm tra zip bomb. Tệp docx, pptx, xlsx cũng vậy.
- Ảnh bài học được vẽ lại ở trình duyệt trước khi gửi, nên bỏ được vị trí chụp và thông tin máy ảnh. Tệp học sinh nộp cho bài giao thì giữ nguyên bản gốc.
- Ảnh bài làm tự luận được vẽ lại như ảnh bài học trước khi gửi. Chỉ em đó, giáo viên của lớp và admin xem được; xoá tài khoản thì ảnh bị xoá theo. Ảnh không gửi cho AI. Thời hạn lưu ảnh: TBD.
- Bucket không công khai. Link ký sẵn hết hạn sau 6 giờ; ai có link trong thời gian đó đều tải được, nên không đăng link ra ngoài.

## 4. Privacy and minors

Nền tảng mở đăng ký toàn quốc và có người dùng tiểu học/THCS/THPT, vì vậy dữ liệu trẻ em là nhóm dữ liệu cần được bảo vệ đặc biệt.

Yêu cầu thiết kế:
- Thu thập dữ liệu tối thiểu cần cho việc học.
- Không yêu cầu địa chỉ nhà, số điện thoại học sinh nếu không cần thiết.
- Không hiển thị email, ngày sinh đầy đủ, trường/lớp chi tiết trên profile công khai.
- Dùng nickname và avatar; cho phép tắt profile/ranking công khai.
- Ảnh đại diện hiện ngay sau khi tải lên cho mọi người đã đăng nhập, không duyệt trước. Trang hồ sơ nhắc không dùng ảnh có tên trường, lớp hay địa chỉ. Trình duyệt vẽ lại ảnh về 320 × 320 nên thông tin máy ảnh và vị trí chụp bị bỏ. Hỗ trợ và admin gỡ được, việc gỡ được ghi nhật ký; đổi ảnh, gỡ ảnh hoặc xoá tài khoản thì tệp cũ bị xoá.
- Bảng xếp hạng mặc định hiện, học sinh tắt lúc nào cũng được (chủ dự án chốt ngày 25/12/2026). Chưa đặt nickname thì hiện tên hiển thị, ở bảng xếp hạng và bảng điểm contest; danh sách bài nộp không hiện tên thật. Nickname trùng tên hiển thị thì coi như chưa đặt. Trang đăng ký nói trước điều này. API không trả mã tài khoản hay email. Cần rà lại cùng phần đồng ý của phụ huynh trước khi mở cho học sinh thật. Phải đăng nhập mới xem được, kể cả phần ba hạng đầu trên trang chủ.
- Bình luận chỉ hiện biệt danh của học sinh, không nhận địa chỉ web, email, số điện thoại, giới hạn 5 lần mỗi phút. Bộ lọc này không chặn được mọi cách ghi lách, nên vẫn cần người xem lại và quy định cộng đồng trước khi mở rộng rãi.
- Người đọc báo cáo được bình luận. Người phụ trách thấy lý do và lời nhắn nhưng không thấy ai báo. Bình luận không tự ẩn theo số lượt báo, để không ai dùng nút này mà bịt lời bạn. Lượt báo nằm trong bản tải dữ liệu của người báo và bị xoá cùng tài khoản.
- Danh sách bài nộp cho mọi người đã đăng nhập thấy đề nào vừa được nộp và kết quả, chỉ với bài luyện tập. Tên thật và code chỉ hiện với chính em và người có quyền chấm; em nào có biệt danh và không ẩn mình thì các bạn thấy biệt danh. Tìm bằng tên thật không ra bài của người mình không có quyền xem.
- Bot hỏi đáp gửi câu hỏi, vài tin gần nhất và đề bài đang mở tới OpenRouter rồi tới nơi chạy model, thường ở nước ngoài. Không gửi tên, email, mã tài khoản, lớp hay test ẩn, nhưng học sinh vẫn có thể tự gõ thông tin riêng vào. Yêu cầu nào cũng đặt `data_collection: deny`, để OpenRouter không chọn nơi chạy có giữ lại dữ liệu. Máy chủ của mình không lưu nội dung. Phần này phải nằm trong đợt rà soát pháp lý trước khi bật cho học sinh thật.
- Gợi ý sửa lỗi gửi đề, loại lỗi, ngôn ngữ và code em đã nộp theo cùng đường đó. Không gửi tên, dữ liệu test hay kết quả từng test. Khác với trò chuyện, câu gợi ý được lưu cùng bài nộp.
- AI soạn nháp chỉ gửi đi tên bài và phần người soạn mô tả, không kèm tên người soạn hay dữ liệu học sinh. Màn soạn nhắc đừng ghi thông tin riêng của học sinh. Code mẫu AI viết chỉ chạy trong máy chấm.
- AI gợi ý chủ đề chỉ nhận nội dung câu hỏi, đáp án và lớp, không kèm tên người soạn hay tên bộ.
- Vai trò `support` xem được tên, email, cấp học của mọi tài khoản để hỗ trợ, nên chỉ gán cho người đã cam kết bảo mật. Vai trò này không khoá, không đổi quyền, không đọc nhật ký.
- Có quy trình xác minh và lấy sự đồng ý của cha mẹ/người giám hộ khi pháp luật yêu cầu.
- Công bố chính sách quyền riêng tư dễ hiểu, phù hợp độ tuổi.
- Quy định mục đích, thời hạn lưu trữ và quyền truy cập dữ liệu.
- Có quy trình tiếp nhận yêu cầu truy cập, chỉnh sửa, xóa dữ liệu (tài liệu 12 mục 9). Người dùng tự tải dữ liệu của mình ở trang tài khoản. Admin xoá được tài khoản học sinh: bài nộp, điểm, hồ sơ bị xoá hẳn, dòng tài khoản ở lại dưới dạng vô danh để nhật ký còn chỗ trỏ tới.
- Dữ liệu đã xoá còn trong bản sao lưu tới khi bản đó hết hạn. Khôi phục thì phải xoá lại (tài liệu 12 mục 5).
- Không dùng dữ liệu học sinh để quảng cáo hành vi hoặc chia sẻ trái phép.
- Không mặc định ghi hình lớp học; nếu ghi hình cần thông báo, căn cứ và quyền truy cập rõ.
- Giáo viên thấy tên học sinh trong lớp mình, không thấy email. Học sinh không thấy danh sách bạn cùng lớp.
- Giáo viên thêm học sinh bằng email thì biết được email đó đã có tài khoản hay chưa, và học sinh vào lớp ngay mà không cần đồng ý. Chấp nhận ở MVP vì chỉ vai trò `teacher` làm được, có giới hạn tần suất, audit và thông báo cho học sinh. Xem lại trước khi mở đăng ký giáo viên.
- Kiểm soát tương tác cộng đồng, báo cáo/chặn nội dung và kiểm duyệt.

Căn cứ cần rà soát trước tiên: Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15, có hiệu lực từ 01/01/2026, và Nghị định 356/2025/NĐ-CP hướng dẫn luật này. Các điểm phải có kết luận trước public beta:
- Độ tuổi nào cần người giám hộ đồng ý, độ tuổi nào cần thêm sự đồng ý của chính trẻ.
- Cách xác minh người giám hộ và bằng chứng phải lưu.
- Tài khoản được làm gì khi chưa có hoặc đã thu hồi đồng ý.
- Đánh giá tác động xử lý dữ liệu và việc chuyển dữ liệu ra nước ngoài (email, lưu trữ, bot hỏi đáp, Judge0 nếu thuê ngoài).

Cần luật sư/đơn vị tư vấn rà soát quy định Việt Nam hiện hành về bảo vệ dữ liệu cá nhân, trẻ em, an ninh mạng, lưu trữ và cung cấp dịch vụ trước khi phát hành. Tài liệu kỹ thuật này không thay thế tư vấn pháp lý.

## 5. Exam integrity

- Thời gian server-authoritative.
- Autosave: mỗi lần lưu ghi giờ server, giữ bản mới nhất. Quá giờ 15 giây thì từ chối.
- Audit việc mở, rút kỳ thi và chấm điểm. Chưa giữ lịch sử từng lần đổi đáp án.
- Randomization có seed được lưu nếu cần tái hiện.
- Giới hạn attempt.
- Quy tắc xử lý mất mạng công bố trước.
- Không tuyên bố browser tab detection là chống gian lận tuyệt đối.
- Khiếu nại và phúc khảo có quy trình.
- Đề/đáp án được phân quyền và audit.
- Đáp án đúng không rời server trước lúc công bố. Trong lúc thi, bài code chỉ báo đã nhận và không nộp được bài đó ở trang luyện tập.
- Giới hạn đã biết: bài code trong kỳ thi phải là bài đã xuất bản, nên học sinh có thể đã làm trước ở trang luyện tập, và vẫn đọc được bài nộp cũ của mình trong lúc thi. Với kỳ thi cần bảo mật đề thì cần loại bài "chỉ dùng cho thi": TBD.

## 6. Operational security

- Backup mã hóa trước khi ghi ra đĩa, khoá cất tách khỏi bản sao lưu. CI sao lưu và khôi phục thử ở mỗi commit.
- Restore drill mỗi tháng (tài liệu 12 mục 5).
- Phiên đăng nhập, liên kết đặt lại mật khẩu và thư đã gửi bị xoá sau 30 ngày bằng `pnpm db:clean`. Thời hạn giữ log, bài nộp và dữ liệu thi: TBD.
- Alert bất thường: mốc ở tài liệu 12 mục 6, chưa có hệ thống gửi.
- Log không chứa mật khẩu, token, source code nhạy cảm hoặc thông tin trẻ em không cần thiết.
- Incident response theo tài liệu 12 mục 7: phát hiện, cô lập, đánh giá ảnh hưởng, thông báo theo nghĩa vụ, khắc phục và hậu kiểm.
- Phân quyền production theo nguyên tắc least privilege.


---


<!-- SOURCE: docs/09_ROADMAP_ACCEPTANCE.md -->


# 09. Roadmap, Milestones and Acceptance

## 1. Planning assumptions

Ước lượng tham khảo cho đội nhỏ có kinh nghiệm:
- 1 Product Owner/BA bán thời gian.
- 1 UI/UX designer.
- 2 frontend developers.
- 2 backend developers.
- 1 DevOps/QA chia sẻ.
- Nội dung học tập do ThayQuyt chuẩn bị song song.

Lịch thực tế phụ thuộc nhân sự, mức độ hoàn thiện nội dung, hạ tầng Judge0 và yêu cầu pháp lý. Không tính đây là cam kết cố định.

## 2. Phân kỳ

### Phase 0 – Discovery and foundation (2 tuần)
Deliverables:
- Chốt user flows, wireframes và design tokens.
- Chốt schema, API conventions, roles.
- Repo, CI, environments, Docker local.
- Threat model Judge0 và child privacy review.
- Prototype Judge0 C++/Python.
- Đo cách Judge0 trả kết quả khi vượt bộ nhớ và chốt ngưỡng MEMORY_LIMIT.
- Chốt cách chạy Judge0 (ADR-012).
- Chốt chính sách độ tuổi và đồng ý của người giám hộ cùng tư vấn pháp lý.

Exit criteria:
- Luồng đăng ký, học bài, submit code được duyệt.
- Architecture decisions được ghi lại.
- Staging có thể deploy tự động.

### Phase 1 – LMS Core (3–4 tuần)
Deliverables:
- Auth, profile, RBAC.
- Public catalog.
- Course/module/lesson authoring.
- Enrollment.
- Student dashboard.
- Lesson progress.
- YouTube embed và tài liệu.
- Teacher basic portal.

Tiến độ (23/12/2026): xong Auth, profile, khung RBAC, danh mục công khai, soạn và duyệt khoá học, ghi danh, trang học bài, tiến độ, trang Đang học, video YouTube và liên kết tài liệu. Vai trò gán ở trang Tài khoản; `pnpm user:role` chỉ còn cần để tạo admin đầu tiên. Còn lại: tải tệp và ảnh lên (cần object storage).

Exit criteria:
- Học sinh đăng ký tài khoản, đăng ký khóa và hoàn thành bài học.
- Giáo viên tạo và xuất bản khóa học theo quyền.
- Unauthorized access tests pass.

### Phase 2 – Coding Practice (3–4 tuần)
Deliverables:
- Problem management.
- Editor: Monaco trên máy tính, CodeMirror 6 trên màn cảm ứng nhỏ.
- Judge0 integration.
- Submission history.
- Chạy thử với input tự nhập.
- Verdict and score.
- Scratch project activities.
- Queue/worker monitoring and quotas.

Tiến độ (23/12/2026): xong soạn và duyệt bài tập kèm bộ test, danh sách luyện tập, trang làm bài với hai trình soạn code và bản nháp giữ trên máy. Xong nộp bài, chấm theo nhóm test, chạy thử và lịch sử nộp; đã thử cả đường với một Judge0 giả lập, gồm lúc máy chấm tắt giữa chừng và lúc mất hàng đợi. Đã chấm thật C++ và Python bằng go-judge trên máy phát triển. Chưa có máy ảo riêng cho học sinh (ADR-012), nên security test bên dưới chưa đạt. Xong hoạt động Scratch: soạn, duyệt, làm từng bước, nộp link, chấm theo tiêu chí (nộp tệp `.sb3` chờ object storage). Xong trang theo dõi hàng đợi và chấm lại bài máy báo hỏng. Còn lại của phase này là máy ảo riêng cho Judge0 và security test.

Exit criteria:
- C++ và Python chạy được trên bộ test kiểm thử.
- Test ẩn không lộ.
- Judge outage không làm mất submission đã nhận.
- Security test cho sandbox/network boundary đạt yêu cầu.

### Phase 3 – Classroom and assessment (2–3 tuần)
Deliverables:
- Classroom, membership, schedules.
- Meet/Zoom URL management.
- Quiz, assignment.
- Teacher grading.
- Basic exam with server-side timing.
- Notifications.

Tiến độ (23/12/2026): xong lớp học (mã vào lớp, thêm và đưa ra, cất lớp), lịch học kèm link Meet/Zoom chỉ thành viên thấy, bài giao gồm bài code, Scratch, trắc nghiệm, câu trả lời và link, bảng theo dõi và chấm tay kèm lời phê, bộ trắc nghiệm, kỳ thi của lớp theo giờ máy chủ, thông báo trong trang. Cập nhật 24/12/2026: thêm nộp tệp, lịch hằng tuần, điểm danh và câu đúng/sai bốn ý. Còn lại: giao bài theo khoá học (chưa rõ ai chấm, xem tài liệu 04). Thông báo qua email gửi bằng SMTP, và đăng nhập Google đã xong phần mã, chờ khoá thật để thử. Bài code trong kỳ thi phải là bài đã xuất bản, xem giới hạn ở tài liệu 08 mục 5.

Exit criteria:
- Giáo viên giao bài và theo dõi được.
- Học sinh tham gia quiz/exam và kết quả được lưu đúng.
- Meeting link chỉ hiển thị cho thành viên.

### Phase 4 – Release hardening (2 tuần)
Deliverables:
- Leaderboard/XP basic.
- Reports.
- Accessibility and responsive QA.
- Load test, backup/restore test.
- Security review, privacy review.
- Production runbook and support process.

Tiến độ (24/12/2026): xong XP, huy hiệu, bảng xếp hạng theo tuần, tháng, từ trước tới nay (mặc định có tên, học sinh tắt được), trang quản lý tài khoản, vai trò và nhật ký cho admin, trang tra cứu tài khoản cho support. Xong báo cáo lớp và số liệu nền tảng, rà soát accessibility và màn hẹp ở các trang chính, sao lưu mã hoá kèm diễn tập khôi phục, đo tải trên máy phát triển (đạt tới 450 người cùng lúc với một bản API), tải và xoá dữ liệu cá nhân, runbook và quy trình hỗ trợ (tài liệu 12). Xong tải tệp cho bài học, Scratch và bài giao; danh sách bài nộp kèm từng test; nhập bộ test bằng tệp zip; trang Tổng quan cho admin; danh sách bài nộp chung trên menu, phân quyền xem code; cột thao tác; bot hỏi đáp qua OpenRouter (đã chạy thật với `openai/gpt-oss-120b:nitro`). Tính năng đề xuất cho giai đoạn sau nằm ở tài liệu 13; đã làm mục 1 (checker chuẩn), mục 2 (câu đúng/sai bốn ý), mục 3 (lời giải), mục 4 (so code giống nhau), mục 5 (contest có bảng điểm) và mục 6 (lộ trình theo chủ đề). Xong AI soạn nháp cho kho nội dung, giao bài nhanh và bảng theo dõi trong trang lớp, trang làm bài và kết quả mới. Xong số đo cho hệ thống theo dõi, ghi lại lỗi giao diện và trang báo khi giao diện hỏng. Xong bộ triển khai một lệnh cho máy chủ, có HTTPS, sao lưu mỗi đêm, cảnh báo qua email và quay lui (`infra/trien-khai`), đã chạy thử trên máy phát triển. Xong trang chủ mới, bảng tin và bình luận, mục tiêu mỗi ngày, chuỗi ngày, nhiệm vụ, rating từ contest (25/12/2026). Còn lại, cần chủ dự án: nơi đặt máy chủ và tên miền, máy ảo Judge0, tư vấn pháp lý, người trực sự cố, UAT. Có máy chủ thật thì đo tải và diễn tập khôi phục lại ở đó.

Exit criteria:
- UAT được ký xác nhận.
- Monitoring/alerts/backup hoạt động.
- Rollback plan và incident contacts sẵn sàng.

Tổng thời gian tham khảo: khoảng 12–15 tuần (tổng các phase chạy nối tiếp, chưa gồm dự phòng), tùy song song hóa và mức độ hoàn thiện.

## 3. MVP release checklist

### Product
- [x] Guest xem được catalog.
- [ ] Học sinh đăng ký tài khoản, email trùng bị từ chối.
- [x] Học sinh enroll khóa miễn phí.
- [x] Bài học hiển thị tốt trên desktop/mobile.
- [x] Tiến độ được lưu.
- [ ] C++/Python submission trả verdict.
- [x] Scratch project submission hoạt động (bằng link hoặc tệp `.sb3`).
- [x] Bài luyện tập nhận Scratch và máy chấm bằng tệp `.sb3`.
- [x] Giáo viên quản lý lớp và giao bài.
- [x] Meet/Zoom link được bảo vệ.
- [x] Admin quản lý nội dung và người dùng.
- [x] Ranking công khai dùng nickname và có tùy chọn riêng tư.

### Engineering
- [x] CI lint/typecheck/test/build.
- [x] Migration và seed (CI chạy hai lần liền).
- [x] Error tracking và structured logs: log JSON có `requestId`, kèm lỗi giao diện. Nơi gom log chờ chọn máy chủ.
- [x] Metrics API/DB/Redis/Judge queue (`/metrics`). Prometheus đọc và gửi cảnh báo qua email.
- [x] Rate limit cho đăng nhập, gửi thư, nộp bài, chạy thử, tải tệp và bot.
- [ ] Backup và restore drill (đã đạt trên máy phát triển, chưa làm trên máy chủ thật).
- [x] Secrets không nằm trong repo (đã dò cả lịch sử commit theo các mẫu khoá phổ biến).
- [x] Dependency/container scan (CI quét thư viện và bốn image, chặn lỗ hổng mức cao đã có bản vá).
- [ ] Load test theo target đã chốt (đã có số đo, chưa chốt target).
- [ ] Runbook và rollback (đã viết, còn chỗ TBD).

### Legal and operations
- [ ] Terms of Service.
- [ ] Privacy Policy.
- [ ] Child safety and community rules.
- [ ] Cookie notice nếu cần.
- [ ] Quy trình hỗ trợ và báo cáo vi phạm.
- [ ] Quy trình xử lý yêu cầu dữ liệu.
- [ ] Rà soát pháp lý trước public launch.

## 4. Risks and mitigations

| Rủi ro | Tác động | Giảm thiểu |
|---|---|---|
| Judge0 quá tải/không ổn định | Không chấm được bài | Queue, timeout, retry, quota, monitoring |
| Code độc hại | Ảnh hưởng hạ tầng | Sandbox cô lập, egress deny, resource limits |
| Lộ test ẩn | Mất tính công bằng | Test data server-side, access control |
| Nội dung thiếu đồng bộ | Trải nghiệm kém | Content workflow, versioning, review |
| Dữ liệu trẻ em bị lộ | Rủi ro pháp lý/uy tín | Data minimization, privacy review, access control |
| Gian lận kỳ thi | Sai lệch kết quả | Quy chế rõ, audit, nhiều tín hiệu |
| Tải tăng đột biến | Chậm hệ thống | Queue, autoscale worker, cache |
| Phạm vi phình to | Trễ MVP | P0/P1/P2, change control |

## 5. Release strategy

- Internal alpha: đội ThayQuyt và giáo viên thử nghiệm.
- Closed beta: nhóm học sinh/phụ huynh được mời, có hỗ trợ trực tiếp.
- Public beta: mở đăng ký toàn quốc, giới hạn tải và công bố trạng thái beta.
- General availability: sau khi hoàn tất privacy/security/legal review và đạt tiêu chí vận hành.

## 6. Go-live gates

Không public launch nếu:
- Còn lỗi nghiêm trọng về phân quyền hoặc lộ dữ liệu.
- Judge sandbox chưa được kiểm thử bảo mật.
- Không có backup/restore.
- Chưa có chính sách quyền riêng tư và điều khoản sử dụng.
- Chưa có luồng đồng ý của người giám hộ đã được rà soát pháp lý.
- Chưa có quy trình tiếp nhận sự cố.


---


<!-- SOURCE: docs/10_AI_CODING_RULES.md -->


# 10. AI Coding Rules – ThayQuyt

Tài liệu này là chỉ dẫn bắt buộc cho AI coding agent khi triển khai dự án.

## 1. Working principles

1. Đọc toàn bộ `docs/` trước khi thay đổi kiến trúc hoặc schema.
2. Không tự ý mở rộng MVP; ghi đề xuất vào TODO/ADR.
3. Không giả định yêu cầu chưa được xác nhận. Đánh dấu TBD và hỏi Product Owner.
4. Ưu tiên code đơn giản, typed, testable, maintainable.
5. Không tạo microservice mới nếu module hiện tại đáp ứng được.
6. Không thay đổi API/schema breaking mà không migration và cập nhật tài liệu.
7. Không đưa secret, API key, token hoặc dữ liệu cá nhân vào source control.
8. Mỗi lần tạo hoặc sửa giao diện: đọc skill `thayquyt-giao-dien` trước khi làm, chạy `pnpm ui:soi` và mở trang thật để soi theo skill `thayquyt-soi-giao-dien` trước khi báo xong.

## 2. Stack constraints

- Frontend: React + TypeScript.
- Styling: Tailwind CSS + component library thống nhất.
- Backend: Node.js + TypeScript + Moleculer.
- Database: PostgreSQL.
- Cache/queue: Redis + BullMQ.
- ORM: Drizzle (ADR-013); không trộn hai ORM trong cùng domain.
- Judge: Judge0 integration; không tự thực thi code trong API.
- Editor: Monaco trên máy tính; CodeMirror 6 trên màn cảm ứng dưới 1024px (ADR-011).
- Storage: S3-compatible.
- Package manager: pnpm workspace.
- Container: Docker.

## 3. Code quality

- TypeScript strict mode.
- Không dùng `any` trừ adapter boundary có giải thích.
- Validate request bằng schema (Zod hoặc thư viện thống nhất).
- Business logic không đặt trong React component hoặc controller dày.
- Tách domain service, repository và transport layer theo mức hợp lý.
- Không lặp logic authorization.
- Dùng structured logging có request ID.
- Có unit test cho business rules và integration test cho API quan trọng.
- Không nuốt exception; phân loại lỗi và log phù hợp.

## 4. Security rules

- Mọi endpoint cần authentication/authorization rõ ràng.
- Kiểm tra ownership ở server.
- Không tin userId/role/score/XP do client gửi.
- Không expose internal Judge0 endpoint/key.
- Không expose test ẩn hoặc đáp án trước thời điểm cho phép.
- Upload phải kiểm tra MIME, magic bytes, size và quyền.
- Không render HTML không tin cậy bằng `dangerouslySetInnerHTML`.
- Không lưu refresh token plaintext.
- Không log password, access token, refresh token, private source code hoặc dữ liệu trẻ em không cần thiết.
- Mọi truy vấn DB phải parameterized/ORM-safe.

## 5. Judge-specific rules

- Judge Worker là boundary riêng.
- Chỉ language code allowlist được chấp nhận.
- Server tự map language code sang Judge0 ID.
- Time/memory limits do server cấu hình.
- Không nhận test data hoặc checker từ client.
- Không retry WA/CE/TLE như lỗi hạ tầng.
- Job phải idempotent và có trạng thái rõ ràng.
- Không đánh đồng pending với wrong answer.
- Không đưa source code vào log mặc định.
- Chạy thử không được tạo submission, cộng XP hay đọc test ẩn; kết quả chỉ lưu tạm trong Redis.

## 6. Frontend rules

- Dùng API client tập trung.
- Có loading/error/empty state.
- Form validation client chỉ hỗ trợ UX; server vẫn validate.
- Route guard không thay thế backend authorization.
- Responsive từ mobile.
- Không lưu secret trong localStorage.
- Không gửi analytics có thông tin nhận dạng trẻ em nếu chưa được duyệt.
- Cả hai editor phải lazy-load; mỗi thiết bị chỉ tải một editor.
- Trước khi làm giao diện, đọc `.claude/skills/thayquyt-giao-dien/` và `thayquyt-man-hinh/`; làm xong thì soi bằng `thayquyt-soi-giao-dien/`.

## 7. Database rules

- Mọi thay đổi schema qua migration.
- Migration có up/down hoặc kế hoạch rollback rõ.
- Index theo query thực tế.
- Không cascade delete bừa bãi.
- Timestamp lưu UTC.
- Unique constraint cho idempotency và quan hệ không trùng.
- Seed data không chứa thông tin cá nhân thật.
- Kiểm thử migration trên database rỗng và bản sao staging đã ẩn danh.

## 8. Definition of Done for AI-generated code

Trước khi kết thúc task:
- [ ] Đã đọc yêu cầu và tài liệu liên quan.
- [ ] Đã liệt kê file thay đổi.
- [ ] Lint/typecheck/build pass.
- [ ] Test liên quan pass hoặc ghi rõ lý do chưa chạy.
- [ ] Authorization và validation đã kiểm tra.
- [ ] Không có secret.
- [ ] API/schema/docs cập nhật.
- [ ] Có migration nếu schema thay đổi.
- [ ] Có hướng dẫn test thủ công.
- [ ] Không tự tuyên bố hoàn thành nếu còn lỗi.

## 9. Task execution protocol

Với mỗi yêu cầu:
1. Tóm tắt mục tiêu và phạm vi.
2. Xác định module và tài liệu liên quan.
3. Đưa kế hoạch ngắn, nêu rủi ro.
4. Triển khai theo lát dọc nhỏ.
5. Chạy test.
6. Báo cáo thay đổi, kiểm thử và TODO.
7. Nếu phát hiện mâu thuẫn tài liệu, dừng phần ảnh hưởng và đề xuất ADR thay vì tự đoán.


---


<!-- SOURCE: docs/11_THREAT_MODEL_JUDGE0.md -->


# 11. Threat Model – Judge0 và luồng chạy code

Bản nháp Phase 0, cần người phụ trách bảo mật duyệt. Phạm vi: từ lúc học sinh gửi code tới lúc nhận kết quả.

## 1. Tài sản cần bảo vệ

- Test ẩn và đáp án.
- Mã nguồn và tài khoản học sinh, phần lớn là trẻ em.
- Database, Redis, secret của hệ thống chính.
- Tính đúng đắn của điểm và khả năng phục vụ của máy chấm.

## 2. Ranh giới tin cậy

```mermaid
flowchart LR
  B[Trình duyệt] -->|không tin cậy| A[API]
  A --> R[(Redis)]
  A --> D[(PostgreSQL)]
  W[Judge Worker] --> R
  W --> D
  W -->|token, một chiều| J[Judge0 trên máy ảo riêng]
  J --> S[Sandbox: mã học sinh]
```

Máy Judge0 được coi là có thể bị chiếm. Dữ liệu nó trả về là không tin cậy.

## 3. Mối đe dọa

| # | Mối đe dọa | Biện pháp | Trạng thái |
|---|---|---|---|
| T1 | Mã độc thoát sandbox, chiếm máy | Máy ảo riêng, chặn egress, không có secret khác, dựng lại từ image sạch | Chờ hạ tầng (ADR-012) |
| T2 | Từ máy Judge0 đi ngang vào hệ thống chính | Kết nối một chiều từ worker; tường lửa chặn chiều ngược lại | Chờ hạ tầng |
| T3 | Vòng lặp vô hạn, fork bomb, ăn bộ nhớ | Giới hạn CPU, wall time, bộ nhớ gửi theo từng lượt; giới hạn process và file ở cấu hình Judge0 | Một phần đã có |
| T4 | Mã học sinh gọi mạng để lộ đề hoặc test | `enable_network: false` và chặn egress | Một phần đã có |
| T5 | In test ẩn ra output | Test ẩn chỉ trả verdict, không trả output; chạy thử không nạp test ẩn, đáp án không gửi sang Judge0 | Đã làm, có test |
| T6 | Ngập hàng đợi | Rate limit theo user, một lượt chạy thử mỗi user, hai hàng đợi riêng và chạy thử được ít chỗ hơn | Đã làm; API đã đo tải, ngưỡng của máy chấm chờ máy Judge0 thật |
| T7 | Xem kết quả của người khác | Kiểm tra chủ sở hữu ở API, ID ngẫu nhiên, trả 404 | Đã làm, có test |
| T8 | Judge0 bị chiếm và trả kết quả giả | Kiểm tra schema phản hồi; với kỳ thi, cho phép chấm lại | Một phần đã có |
| T9 | Mã nguồn lọt vào log hoặc queue | Job chỉ mang `runId`; lỗi không kèm nội dung phản hồi | Đã có |
| T10 | Output rất lớn làm đầy Redis | Cắt 64 KB mỗi luồng, TTL 15 phút | Đã có ở worker |
| T11 | Lỗi máy chấm bị tính là sai bài | Lỗi hạ tầng tách riêng thành SYSTEM_ERROR, có retry | Đã có |

## 4. Rủi ro còn lại

- go-judge trên máy phát triển chung máy với database và cần privileged: T1, T2 không được giảm thiểu ở đó. Chỉ chấp nhận khi mã được chấm là của chính người phát triển (ADR-012).
- Privileged làm tăng hậu quả của lỗ hổng trong Judge0 hoặc kernel. Chấp nhận chỉ khi đủ điều kiện ADR-012.
- Phân loại MEMORY_LIMIT là suy luận, có thể nhầm với RUNTIME_ERROR khi chương trình crash gần ngưỡng.

## 5. Điều kiện trước khi mở cho học sinh thật

- [ ] T1, T2 được kiểm thử trên máy ảo thật.
- [ ] Bộ mẫu mã độc (fork bomb, ghi đầy đĩa, gọi mạng, đọc file hệ thống) chạy trên staging và bị chặn.
- [ ] Có quy trình cập nhật Judge0 khi có bản vá.


---


<!-- SOURCE: docs/12_OPERATIONS_RUNBOOK.md -->


# 12. Operations Runbook

Dành cho người vận hành bản chạy thật. Chạy trên máy cá nhân: README mục 5. Chỗ ghi `TBD` phải điền xong trước khi mở cho học sinh.

## 1. Thông tin phải có

| Việc | Giá trị |
|---|---|
| Nơi đặt máy chủ, tên miền | TBD |
| Người trực chính, người thay (điện thoại, giờ trực) | TBD |
| Người quyết định thông báo khi lộ dữ liệu | TBD |
| Nơi cất khoá sao lưu (hai chỗ, khác nơi đặt bản sao lưu) | TBD |
| Kênh nhận cảnh báo | TBD |
| Số người học cùng lúc cần đáp ứng | TBD, số đo hiện có ở mục 8 |
| Mất tối đa bao nhiêu dữ liệu, ngừng tối đa bao lâu | TBD. Sao lưu mỗi ngày một lần nghĩa là mất tối đa một ngày |

## 2. Các phần của hệ thống

Bộ chạy sẵn cho một máy chủ: [infra/trien-khai](../infra/trien-khai/README.md). Đã chạy thử trọn vòng ngày 25/12/2026 trên máy phát triển: triển khai, nâng cấp, quay lui, sao lưu, khôi phục thử và gửi cảnh báo. Chưa chạy trên máy chủ thật và chưa thử phần worker với Judge0.

| Phần | Image | Ghi chú |
|---|---|---|
| Web | `infra/docker/web.Dockerfile` | nginx cổng 8080, chuyển `/api/` tới `API_URL`. TLS kết thúc ở lớp phía trước |
| API | `infra/docker/node.Dockerfile`, `APP=api` | Không giữ trạng thái, chạy được nhiều bản |
| Judge worker | `infra/docker/node.Dockerfile`, `APP=judge-worker` | Chạy riêng với API |
| PostgreSQL 17 | | Nguồn dữ liệu duy nhất. Không mở ra Internet |
| Redis 7 | | Hàng đợi, giới hạn tần suất, lượt chạy thử |
| Kho tệp tương thích S3 | | Ảnh, tài liệu, bài nộp dạng tệp. Bucket không công khai |
| Sao lưu, migration | `infra/docker/ops.Dockerfile` | Chạy theo lịch và khi triển khai |
| Judge0 | [infra/judge0](../infra/judge0/README.md) | Máy ảo riêng, bắt buộc (ADR-012) |

Mất Redis: đăng nhập, nộp bài và chạy thử bị từ chối tới khi Redis trở lại. Bài đã nhận nằm trong PostgreSQL và tự vào lại hàng đợi. Lượt chạy thử thì mất.

Biến môi trường xem `.env.example`. Ở production phải khác bản mẫu:

- `NODE_ENV=production`, `API_HOST=0.0.0.0` trong container.
- `AUTH_TOKEN_SECRET` tự sinh. Đổi khoá thì access token cũ hết dùng được, trình duyệt tự xin lại bằng refresh token. Khoá OpenRouter của bot cũng phải nhập lại.
- `WEB_ORIGIN` là địa chỉ https thật.
- `TRUST_PROXY_HOPS` bằng đúng số lớp proxy trước API: nginx của web tính một, mỗi CDN hoặc proxy phía trước thêm một. Đặt sai thì mọi người dùng chung một giới hạn đăng nhập, hoặc kẻ xấu giả được IP.
- `REGISTRATION_ENABLED=false` tới khi xong phần pháp lý ở [tài liệu 08](08_SECURITY_PRIVACY.md) mục 4.
- `STORAGE_*`: kho tệp và khoá riêng, khoá chỉ có quyền trên bucket này. `STORAGE_PUBLIC_URL` là địa chỉ https mà trình duyệt mở được. Đặt cùng địa chỉ đó vào `STORAGE_ORIGIN` của image web, nếu không trình duyệt sẽ chặn ảnh.
- Bot hỏi đáp: khoá và model nhập ở `/quan-tri/bot`, không nằm trong env. API cần ra được `openrouter.ai`. Đặt hạn mức tiền cho khoá ngay trên OpenRouter.
- `SMTP_*`, `MAIL_FROM`, `GOOGLE_*`: xem mục 3.1 và 3.2.
- `JUDGE_ENGINE=judge0`. Không dùng go-judge cho code của học sinh.

## 3. Triển khai

Dùng bộ `infra/trien-khai` thì `./tq.sh trien-khai` làm thay các bước 1 đến 5, chỉ còn tạo admin và bước 6. Tự dựng cách khác thì làm theo thứ tự sau.

Trước khi bắt đầu: CI của commit đó xanh, không có kỳ thi nào đang mở, đã thử trên staging.

1. Build ba image, gắn tag bằng mã commit. Không dùng `latest`.
2. Sao lưu: `pnpm db:backup`.
3. Migration: `pnpm db:migrate`, chạy từ bản mã nguồn đúng commit với `DATABASE_URL` của production. Hoặc dùng image `ops`: `node src/cli/migrate.ts`.
4. Lần đầu tiên: `pnpm db:seed`, rồi tạo admin bằng `pnpm user:role <email> +admin`.
5. Thay API, đợi `GET /api/v1/health/ready` trả 200, rồi thay worker, rồi web.
6. Kiểm tra sau triển khai: đăng nhập, mở một bài học, nộp một bài và thấy kết quả, trang `/quan-tri/may-cham` báo máy chấm đang chạy.

API và worker nhận `SIGTERM` thì làm xong việc dở rồi mới tắt. Cho chúng ít nhất 30 giây trước khi buộc dừng.

### 3.1 Gửi email bằng SMTP

Máy phát triển dùng Mailpit: thư không ra ngoài, xem tại `http://localhost:8025`. Muốn gửi thật thì đổi trong `.env`, ví dụ với Gmail:

1. Bật xác minh hai bước cho tài khoản Google, rồi tạo mật khẩu ứng dụng tại `https://myaccount.google.com/apppasswords`.
2. Đặt `SMTP_URL=smtps://smtp.gmail.com:465`, `SMTP_USER` là địa chỉ Gmail, `SMTP_PASSWORD` là mật khẩu ứng dụng, `MAIL_FROM` là `ThayQuyt <địa chỉ Gmail đó>`.
3. Chạy `pnpm mail:thu <email nhận>`. Lệnh báo rõ sai ở đăng nhập, tên máy hay cổng.
4. Khởi động lại API.

Gmail cá nhân giới hạn khoảng 500 thư mỗi ngày. Một lớp 40 em, mỗi việc một thư, nên nhiều lớp thì chuyển sang dịch vụ gửi thư có tên miền riêng (SPF, DKIM, DMARC); chỉ cần đổi các biến trên.

### 3.2 Đăng nhập bằng Google

1. Vào `https://console.cloud.google.com`, tạo dự án, mở Google Auth Platform và điền tên ứng dụng, email hỗ trợ, đối tượng External.
2. Tạo OAuth client loại Web application. Ở Authorized redirect URIs khai đúng `WEB_ORIGIN` cộng `/dang-nhap/google`, ví dụ `http://localhost:5173/dang-nhap/google`. Mỗi môi trường một dòng.
3. Đặt `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trong `.env`, rồi khởi động lại API. Thiếu một trong hai thì API không chạy; thiếu cả hai thì nút Google tự ẩn.
4. Khi còn ở trạng thái Testing, chỉ các email có trong danh sách test user vào được. Muốn mở cho mọi người thì bấm Publish app.

Tài khoản Google do trường cấp có thể bị quản trị của trường chặn ứng dụng ngoài. Các em đó đăng ký bằng email và mật khẩu.

## 4. Quay lui

- **Lỗi ở mã:** chạy lại image có tag trước đó (`./tq.sh quay-lui`). Làm được ngay vì migration phải giữ cho bản mã liền trước vẫn chạy: thêm cột trước, bỏ cột cũ ở lần phát hành sau.
- **Lỗi ở migration:** không có lệnh lùi migration. Viết migration mới để sửa. Chỉ khôi phục bản sao lưu khi dữ liệu đã hỏng, vì mọi thứ ghi sau lúc sao lưu sẽ mất.
- Quá 15 phút chưa rõ nguyên nhân thì quay lui trước, tìm hiểu sau.

## 5. Sao lưu và khôi phục

| Lệnh | Khi nào | Việc |
|---|---|---|
| `pnpm db:backup` | Mỗi đêm, và trước mỗi lần triển khai | Tạo một tệp `.tqsl` đã mã hoá, giữ `BACKUP_KEEP` bản mới nhất |
| `pnpm db:drill` | Mỗi tháng, và sau khi đổi máy hay đổi khoá | Khôi phục bản mới nhất vào một PostgreSQL tạm, so số dòng từng bảng |
| `pnpm db:clean` | Mỗi tuần | Xoá phiên, liên kết đặt lại mật khẩu và thư đã gửi quá 30 ngày; xoá tệp không còn ai dùng khỏi kho |

- Tạo khoá bằng `pnpm db:backup:key`. **Mất khoá là mất mọi bản sao lưu.** Đổi khoá thì giữ khoá cũ tới khi bản cũ cuối cùng hết hạn.
- **`db:backup` không gồm kho tệp.** Bật versioning và chép bucket sang nơi khác theo dịch vụ đã chọn. Khôi phục database thì khôi phục bucket về cùng thời điểm hoặc muộn hơn, nếu không sẽ có tệp mất.
- Chép tệp sao lưu sang nơi khác máy chủ. Bộ `infra/trien-khai` tự sao lưu mỗi đêm và có `./tq.sh sao-luu`, `dien-tap`, `lay-sao-luu`. Nơi chép đi: TBD.
- Lệnh thất bại trả mã khác 0. Lịch chạy phải báo động khi gặp mã đó, và khi 26 giờ chưa có tệp mới (bộ `infra/trien-khai` đã có cả hai).

Khôi phục thật:

1. Tắt API và worker để không ai ghi thêm. Giữ nguyên database đang hỏng để điều tra.
2. Tạo database trống mới.
3. `RESTORE_DATABASE_URL=<database mới> pnpm db:restore <tệp>`. Lệnh tự so số dòng.
4. Xoá sạch Redis, vì hàng đợi trong đó thuộc về dữ liệu cũ.
5. **Xoá lại các tài khoản đã xoá sau lúc sao lưu.** Bản sao lưu mang dữ liệu của các em đó trở lại. Lấy danh sách từ nhật ký `user.erase` của database cũ, hoặc từ sổ yêu cầu ở mục 9.
6. Trỏ `DATABASE_URL` sang database mới, chạy `pnpm db:migrate`, mở lại theo mục 3 bước 5 và 6.
7. Báo cho giáo viên khoảng thời gian bài nộp bị mất.

Diễn tập gần nhất: 24/12/2026 trên dữ liệu của máy phát triển, 40 bảng, 2.454 dòng, khớp hết, 3,6 giây. Chưa diễn tập trên máy chủ thật.

## 6. Theo dõi và cảnh báo

Đang có:

- `/api/v1/health/live` (tiến trình sống) và `/api/v1/health/ready` (gọi được PostgreSQL và Redis).
- `/api/v1/metrics`: số đo theo định dạng Prometheus. Đặt `METRICS_TOKEN` (ít nhất 32 ký tự) ở API và ở hệ thống theo dõi. Chạy nhiều bản API thì đọc từng bản, vì số đếm yêu cầu nằm riêng trong mỗi tiến trình.
- Log JSON ra stdout có `requestId`. Lỗi JavaScript ở trình duyệt cũng vào log này, bắt đầu bằng "Giao diện hỏng ở".
- Trang `/quan-tri/may-cham` để xem bằng mắt.

Bộ `infra/trien-khai` kèm Prometheus đọc số đo và Alertmanager gửi email. Luật nằm ở [canh-bao.yml](../infra/trien-khai/canh-bao.yml): "Gọi ngay" nhắc lại mỗi giờ, mức khác mỗi 12 giờ. **Chưa có** nơi gom log và nơi kiểm tra trang từ bên ngoài; cả máy chủ chết thì chỉ nơi bên ngoài mới báo được.

| Cảnh báo | Lấy từ | Mốc | Mức |
|---|---|---|---|
| Hệ thống không sẵn sàng | Không đọc được số đo, hoặc `thayquyt_dependency_up` bằng 0 | 90 giây | Gọi ngay |
| Máy chấm nghỉ | `thayquyt_judge_up` bằng 0 | 5 phút | Gọi ngay nếu đang có kỳ thi |
| Bài chờ chấm lâu nhất | `thayquyt_submissions_oldest_seconds` | Hơn 300 | Trong giờ |
| Bài máy chấm báo hỏng | `thayquyt_submissions_broken_last_hour` | Hơn 5 | Trong giờ |
| Tỉ lệ trả 5xx | `thayquyt_http_requests_total` | Hơn 1% trong 5 phút | Gọi ngay |
| p95 của API | `thayquyt_http_request_duration_seconds` | Hơn 0,5 giây trong 10 phút | Trong giờ |
| Thư không gửi được | `thayquyt_mail_failed`, `thayquyt_mail_oldest_seconds` | Có thư hỏng mới, hoặc chờ hơn 900 giây | Trong giờ |
| Giao diện hỏng | `thayquyt_client_errors_total` | Tăng hơn 20 trong 10 phút | Trong giờ |
| Ổ đĩa | `node_filesystem_avail_bytes` | Đầy hơn 80% | Trong giờ |
| Sao lưu | `thayquyt_backup_failed`, `thayquyt_backup_last_success_timestamp_seconds` | Thất bại, hoặc 26 giờ chưa có tệp mới | Trong ngày |
| Chứng chỉ TLS (Caddy tự gia hạn) | Dịch vụ kiểm tra từ bên ngoài | Còn dưới 14 ngày | Trong ngày |

Các mốc này là điểm khởi đầu, chỉnh lại sau tháng đầu chạy thật.

## 7. Khi có sự cố

Thứ tự: ghi giờ bắt đầu, xem vừa đổi gì, chặn thiệt hại, báo người trực, rồi mới sửa.

| Hiện tượng | Xem gì | Làm gì |
|---|---|---|
| Không vào được trang | `/health/ready`, log API tìm "Phụ thuộc không sẵn sàng" | Khởi động lại phần hỏng. Vừa triển khai thì quay lui |
| Không ai đăng nhập được | Redis; `TRUST_PROXY_HOPS` | Redis lỗi thì API từ chối đăng nhập có chủ ý. Sửa Redis |
| Bài nộp chờ mãi | `/quan-tri/may-cham`, log worker | Bật lại Judge0 hoặc worker. Bài tự được chấm tiếp, học sinh không cần nộp lại |
| Nhiều SYSTEM_ERROR | Log worker "Chấm thất bại" | Sửa máy chấm trước, rồi bấm chấm lại ở `/quan-tri/may-cham` |
| Trang chậm | Truy vấn lâu trong `pg_stat_activity`, CPU của API | Thêm một bản API. Chạy `pnpm load:test` để tìm chỗ chậm |
| Thư không tới | Log "Chưa gửi được thư", bảng `outbox_events` | Sửa SMTP. Thư còn trong bảng sẽ được gửi lại |
| Sự cố giữa kỳ thi | Giờ bắt đầu và kết thúc sự cố | Câu trả lời đã lưu vẫn còn. Giờ thi không tự bù: giáo viên quyết định thi lại hay mở kỳ thi khác |

Nghi lộ dữ liệu hoặc bị chiếm quyền:

1. Cô lập: ngắt phần bị nghi, khoá tài khoản liên quan ở `/quan-tri/nguoi-dung` (thu hồi mọi phiên).
2. Giữ chứng cứ: chép log, nhật ký quản trị và một bản sao lưu trước khi sửa. Không xoá máy.
3. Đổi secret theo thứ tự: mật khẩu PostgreSQL và Redis, `AUTH_TOKEN_SECRET`, token Judge0, SMTP. Cần đăng xuất tất cả mọi người thì đặt `revoked_at` cho mọi dòng `refresh_sessions`.
4. Xác định dữ liệu của ai, loại gì, từ lúc nào. Có dữ liệu trẻ em thì báo ngay người quyết định ở mục 1.
5. Thông báo cho cơ quan quản lý và người bị ảnh hưởng: nghĩa vụ và thời hạn cụ thể TBD theo tư vấn pháp lý (tài liệu 08 mục 4).

Trong một tuần sau sự cố, viết một trang: diễn biến theo giờ, nguyên nhân, việc phải làm, ai làm. Không ghi tên hay dữ liệu học sinh vào đó.

## 8. Sức chịu tải

`pnpm load:test [các mức người] [số giây]` dựng PostgreSQL và Redis tạm, nạp 5.000 học sinh và khoảng 260.000 bài nộp giả, rồi cho người giả dùng web. Lệnh không đọc `.env` và không chạm database đang có. Cứ 20 người thì có 1 giáo viên và 3 em đang thi, mỗi người mở một trang khoảng 4 giây một lần.

Đo ngày 24/12/2026, một bản API, mỗi mức 15 giây, không lượt nào lỗi:

| Cùng lúc | Lượt gọi/giây | p95 chung | p95 nộp bài | Mục tiêu (500 ms và 1 giây) |
|--:|--:|--:|--:|---|
| 100 | 43 | 27 ms | 41 ms | Đạt |
| 300 | 121 | 37 ms | 94 ms | Đạt |
| 450 | 195 | 321 ms | 608 ms | Đạt |
| 600 | 255 | 834 ms | 1.188 ms | Không đạt |
| 600 (đo lần hai) | 241 | 1.238 ms | 1.610 ms | Không đạt |

Cách đọc:

- API, database, Redis và cả bộ tạo tải chạy chung một máy cá nhân, nên máy chủ thật sẽ cho số khác. Phải đo lại ở đó.
- Ở mức 600, một nhân CPU của API đã đầy. Cách xử lý trước tiên là chạy thêm bản API.
- 40 em bấm đăng nhập cùng lúc thì mỗi em chờ 0,7 tới 1,3 giây, vì băm mật khẩu cố ý chậm.
- Chưa đo tốc độ chấm bài. Việc này cần máy ảo Judge0 thật.

Lần đo này tìm ra và đã sửa một chỗ chậm: danh sách bài tập mất 1 tới 2 giây khi có 200.000 bài nộp, do đếm số người giải cho cả các trang đã lật qua và do PostgreSQL biên dịch JIT.

## 9. Hỗ trợ người dùng

Kênh tiếp nhận: email, điện thoại và mạng xã hội ở chân trang. Mục tiêu trả lời: TBD, đề xuất một ngày làm việc; việc liên quan an toàn của trẻ thì trong ngày.

| Yêu cầu | Ai làm | Cách làm |
|---|---|---|
| Quên mật khẩu | Support | Gửi thư đặt lại từ `/quan-tri/nguoi-dung`. Không bao giờ hỏi hay đặt mật khẩu hộ |
| Mất cả email | Admin | Xác minh qua giáo viên của lớp. Chưa có chức năng đổi email |
| Nickname xấu | Support | Gỡ nickname, em tự đặt lại |
| Khiếu nại kết quả chấm | Giáo viên | Xem bài nộp. Chỉ bài SYSTEM_ERROR mới chấm lại được |
| Phúc khảo bài thi | Giáo viên của lớp | Chấm tay kèm lời phê, có nhật ký |
| Xin bản sao dữ liệu | Người dùng tự làm | Nút tải dữ liệu ở trang tài khoản |
| Xoá tài khoản | Admin | Xác minh người yêu cầu, ghi sổ, rồi xoá ở trang của tài khoản đó. Không lấy lại được. Dữ liệu còn trong bản sao lưu tới khi bản đó hết hạn |
| Bot không trả lời | Admin | Vào `/quan-tri/bot`, bấm "Gửi câu mẫu" để xem lý do: sai khoá, hết tiền hay model hỏng |
| AI soạn nháp hay báo "chưa đúng dạng" | Admin | Tìm "Bản nháp của AI không đọc được" trong log để biết lý do. Bấm soạn lại, xin ít nội dung hơn, hoặc đổi sang model lớn hơn |
| Không vào được bằng Google | Log "Đăng nhập Google hỏng" | `invalid_client`: sai khoá. Google báo `redirect_uri_mismatch`: khai lại địa chỉ theo mục 3.2 |
| Bot viết luôn lời giải | Admin | Thêm lời dặn ở `/quan-tri/bot` hoặc đổi model. Đổi model nào cũng nên hỏi thử vài câu xin lời giải trước khi cho học sinh dùng |
| Quấy rối, nội dung hại trẻ | Admin | Khoá tài khoản trước, giữ chứng cứ, báo người trực và phụ huynh hoặc nhà trường |

Sổ yêu cầu ghi ngày, loại, cách xác minh, người xử lý và kết quả. Sổ xoá tài khoản cần có mã tài khoản để dùng ở mục 5 bước 5.

## 10. Việc định kỳ

| Nhịp | Việc |
|---|---|
| Hằng ngày | Xem cảnh báo sao lưu, bài SYSTEM_ERROR |
| Hằng tuần | `pnpm db:clean`, xem nhật ký quản trị |
| Hằng tháng | `pnpm db:drill`, cập nhật thư viện và image nền, rà người có vai trò `admin` và `support` |
| Trước kỳ thi lớn | Không triển khai trong 24 giờ, kiểm tra máy chấm, sao lưu |
| Mỗi quý | `pnpm load:test`, đọc lại tài liệu này |


---


<!-- SOURCE: docs/13_FEATURE_PROPOSALS.md -->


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


---


<!-- SOURCE: docs/14_GO_LIVE.md -->


# 14. Đưa ThayQuyt lên mạng: cần mua gì, cần làm gì

Viết ngày 01/01/2027. Giá trong tài liệu lấy từ trang của nhà cung cấp vào ngày đó, trừ chỗ ghi khác; xem lại trước khi trả tiền. Cách vận hành sau khi đã chạy nằm ở [tài liệu 12](12_OPERATIONS_RUNBOOK.md).

## 1. Tóm tắt

- **Phải mua ba thứ:** một tên miền, một máy chủ chính, một máy chấm bài riêng. Các dịch vụ còn lại bắt đầu bằng gói miễn phí.
- **Tiền:** khoảng **6,5 triệu đồng cho năm đầu** nếu mua lúc đang giảm giá, 9,8 triệu nếu theo giá gốc, chưa gồm bot hỏi đáp và luật sư. Thuê thử 3 tháng trước thì cần khoảng **2,4 triệu**.
- **Việc chặn đường lớn nhất không phải kỹ thuật:** chưa có điều khoản, chính sách quyền riêng tư và cách lấy sự đồng ý của phụ huynh. Xong phần này mới được mở cho học sinh thật.
- **Nên mở hai đợt:** chạy kín với một hai lớp của thầy, ổn rồi mới mở đăng ký cho mọi người.

## 2. Những thứ cần thuê, mua

### 2.1 Bắt buộc

| Thứ | Cần loại nào | Gói ví dụ | Giá |
|---|---|---|--:|
| Tên miền | `.vn`, một tên là đủ. Tên phụ cho kho tệp (`tep.`) tạo miễn phí | Vietnix | 560.000đ năm đầu, 471.000đ mỗi năm sau, đã gồm VAT |
| Máy chủ chính | Linux, 4 nhân, 8 GB RAM, 55 GB SSD, đặt ở Việt Nam | AZDIGI Tăng Tốc 5 | 449.000đ/tháng, kỳ đầu đang giảm còn 291.900đ |
| Máy chấm bài | Linux, 2 nhân, 2 GB RAM, 25 GB SSD, **máy riêng**, ảo hoá KVM | AZDIGI Tăng Tốc 3 | 249.000đ/tháng, kỳ đầu đang giảm còn 161.900đ |

- Giá máy là giá khi trả 12 tháng, chưa VAT. Trả 3 tháng thì giá gốc là 539.000đ và 299.000đ, đang giảm còn 350.400đ và 194.400đ.
- [Bộ triển khai](../infra/trien-khai/README.md) đề xuất ổ 80 GB. Chọn 55 GB vì dữ liệu hiện rất nhỏ: database khoảng 19 MB, kho tệp 4,4 MB. Có cảnh báo khi ổ đầy quá 80%.
- Cấu hình máy chấm là ước lượng cho 2 bài chấm cùng lúc, các bài khác xếp hàng. Phải đo lại khi có máy.
- Gói này chạy trên một máy vật lý, không có sao lưu hằng tuần như gói đắt hơn. Vì vậy **phải chép được bản sao lưu ra nơi khác** trước khi có học sinh thật (mục 6).
- Máy chấm phải tách riêng vì nó chạy code do học sinh gửi lên. Ai đó phá được máy chấm thì cũng không chạm tới dữ liệu học sinh ([ADR-012](adr/ADR-012-co-lap-judge0.md)).
- `.edu.vn` dành cho tổ chức giáo dục. Thầy đứng tên cá nhân thì chọn `.vn`.
- AZDIGI và Vietnix chỉ là ví dụ vì công khai giá đúng cấu hình cần; chưa dùng thử bên nào. Tino có gói 8 nhân, 8 GB, 160 GB giá gốc 1.790.000đ/tháng, hoàn tiền trong 30 ngày.

### 2.2 Bắt đầu miễn phí, trả tiền khi lớn lên

| Thứ | Để làm gì | Gói miễn phí | Khi nào phải trả |
|---|---|---|---|
| Gửi email (Brevo) | Đặt lại mật khẩu, thông báo lớp | 300 thư mỗi ngày | Nhiều lớp dùng thông báo qua thư: từ 9 USD/tháng |
| Nơi cất bản sao lưu (Cloudflare R2) | Hỏng máy chủ vẫn còn dữ liệu | 10 GB | Quá 10 GB: 0,0185 USD mỗi GB mỗi tháng |
| Báo khi trang chết (UptimeRobot) | Gửi thư khi trang không vào được | 50 địa chỉ, kiểm tra 5 phút một lần | Chưa cần |
| Đăng nhập Google | Học sinh vào bằng Gmail | Có | Chưa cần |
| Chứng chỉ HTTPS | Ổ khoá trên trình duyệt | Có, máy chủ tự xin và gia hạn | Không |

Gmail cá nhân cũng gửi được khoảng 500 thư mỗi ngày, đủ cho lúc chạy thử. Khi mở công khai nên gửi từ tên miền riêng để thư ít bị vào hòm rác.

### 2.3 Bot hỏi đáp và AI soạn nháp

Trả theo lượng dùng qua OpenRouter. Ước lượng: 100 em, mỗi em 5 câu một ngày, tốn khoảng 3 tới 8 USD mỗi tháng với model đang dùng. Con số này tính từ giá niêm yết và độ dài câu hỏi giả định, chưa đo thật. Nên **đặt trần 10 USD mỗi tháng** ngay trên khoá OpenRouter; hết tiền thì bot nghỉ, các phần khác vẫn chạy.

### 2.4 Nên có thêm

- **Tư vấn pháp lý** một lần trước khi mở công khai (mục 4). Chưa có báo giá.
- **Đăng ký nhãn hiệu** nếu thầy muốn giữ thương hiệu Thầy Quýt. Không chặn việc mở trang.

## 3. Tổng tiền

Đã cộng 10% VAT cho máy chủ để dự trù, mức thật xem trên hoá đơn. Chưa gồm bot và luật sư.

| Phương án | Máy chính | Máy chấm | Năm đầu, giá gốc |
|---|---|---|--:|
| **Đề xuất** | 4 nhân, 8 GB, 55 GB (449.000đ/tháng) | 2 nhân, 2 GB (249.000đ/tháng) | **khoảng 9,8 triệu** |
| Chấm nhiều hơn | như trên | 4 nhân, 4 GB (339.000đ/tháng) | khoảng 11 triệu |
| An toàn phần cứng hơn | 4 nhân, 8 GB, 80 GB, dữ liệu lưu ba bản (790.000đ/tháng) | 4 nhân, 4 GB (339.000đ/tháng) | khoảng 15,5 triệu |
| Nhiều trường dùng | 6 nhân, 12 GB, 120 GB (1.190.000đ/tháng) | 4 nhân, 8 GB (449.000đ/tháng) | khoảng 22,2 triệu |

- Phương án đề xuất mua lúc đang giảm 35% thì năm đầu còn **khoảng 6,5 triệu**. Các năm sau khoảng 9,7 triệu.
- **Không gộp hai máy làm một.** Chỉ đỡ 249.000đ mỗi tháng, mà mã độc thoát ra được thì chạm tới dữ liệu học sinh.
- **Không hạ máy chính xuống 4 GB RAM.** Chỉ đỡ 110.000đ mỗi tháng, mà dễ thiếu bộ nhớ khi cài bản mới.
- Chuyển sang phương án lớn hơn khi ổ đĩa đầy quá 80%, hoặc học sinh phải chờ chấm lâu. Trước kỳ thi đông thì nâng máy chấm trước. Hỏi nhà cung cấp có cho hạ gói xuống lại không.
- **Đừng trả cả năm ngay.** Thuê 3 tháng để thử: hai máy khoảng 1,8 triệu đã gồm VAT, cộng tên miền là khoảng 2,4 triệu (giá gốc khoảng 3,3 triệu). Theo AZDIGI, gói này được hoàn tiền trong 30 ngày đầu. Ổn rồi mới trả 12 tháng, lúc đó khuyến mãi có thể đã hết.
- Xem kỹ **giá gia hạn**. Hết kỳ đầu, giá trở về giá gốc.
- Trên máy cá nhân, một bản API chịu được 450 người cùng lúc ([tài liệu 12, mục 8](12_OPERATIONS_RUNBOOK.md)). Máy chủ thuê sẽ khác, phải đo lại.

## 4. Pháp lý: phải xong trước khi có học sinh thật

Phần này tóm tắt để thầy biết cần hỏi gì, **không thay cho luật sư**.

**Dữ liệu của học sinh.** Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 có hiệu lực từ 01/01/2026.

- Cha mẹ hoặc người giám hộ thay mặt trẻ thực hiện các quyền về dữ liệu. Muốn công bố thông tin đời sống riêng tư, bí mật cá nhân của trẻ từ đủ 7 tuổi thì cần cả trẻ và người đại diện đồng ý.
- Sự đồng ý phải rõ từng mục đích, không tích sẵn, và phải lưu lại để chứng minh được.
- Hộ kinh doanh và doanh nghiệp siêu nhỏ được miễn lập hồ sơ đánh giá tác động, trừ khi xử lý dữ liệu nhạy cảm hoặc dữ liệu của số lượng lớn người.

**Loại trang.** Nghị định 147/2024/NĐ-CP xếp trang cung cấp dịch vụ giáo dục vào nhóm chuyên ngành, không phải xin giấy phép. Tuy vậy trang có bình luận và bảng tin, nên cần hỏi xem có bị coi là mạng xã hội hay trang tổng hợp không.

**Câu cần hỏi luật sư:**

1. Thầy đứng tên cá nhân, hộ kinh doanh hay công ty thì hợp nhất?
2. Lấy đồng ý của phụ huynh bằng cách nào thì đủ: phiếu giấy qua nhà trường, hay xác nhận qua email?
3. Bảng xếp hạng đang mặc định hiện tên. Với trẻ em có phải tắt mặc định không?
4. Bot gửi câu hỏi ra máy chủ nước ngoài, bản sao lưu có thể nằm ở Cloudflare. Có phải làm hồ sơ chuyển dữ liệu ra nước ngoài không?
5. Bình luận và bảng tin có cần thủ tục gì không?
6. Lộ dữ liệu thì báo ai, trong bao lâu?
7. Sau này thu phí thì thêm nghĩa vụ gì?

## 5. Việc của thầy

Những việc này cần tên, tiền hoặc quyết định của thầy nên em không làm thay được.

**Quyết định**

- [ ] Tên miền.
- [ ] Ai đứng tên: cá nhân, hộ kinh doanh hay công ty.
- [ ] Lớp nào chạy thử trước, khoảng bao nhiêu em.
- [ ] Ai trực khi trang hỏng, và ai được quyền quyết định khi lộ dữ liệu.

**Mở tài khoản và mua** (bật xác minh hai bước ở mọi nơi)

- [ ] Mua tên miền, đặt tự gia hạn.
- [ ] Thuê hai máy chủ. Hỏi trước nhà cung cấp: máy chấm có phải KVM không, có được sửa tham số khởi động không, hai máy có mạng riêng nối nhau không.
- [ ] Brevo, hoặc mật khẩu ứng dụng của Gmail.
- [ ] Cloudflare R2, UptimeRobot.
- [ ] Google Cloud, để lấy khoá đăng nhập Google ([tài liệu 12, mục 3.2](12_OPERATIONS_RUNBOOK.md)).
- [ ] Khoá OpenRouter mới cho bản chạy thật, đặt trần tiền.

**Không gửi mật khẩu hay khoá qua khung chat.** Thầy tự điền vào tệp `.env` trên máy chủ, em chỉ chỗ cần điền.

**Nội dung**

- [ ] Duyệt câu hỏi của 10 chương Hành trình rồi mở từng chương.
- [ ] Đọc lại nội dung ôn thi tốt nghiệp môn Tin, các câu Toán và phần chứng minh hình.
- [ ] Chọn khoá, bài nào lên bản thật, bài nào để lại.
- [ ] Kiểm tra quyền sử dụng của ảnh, tài liệu và đề lấy từ nơi khác.

Ảnh thú cưng và nhạc game còn thiếu không chặn việc mở trang, vì đang có hình tạm.

## 6. Việc của em

Đã có sẵn: lệnh triển khai, quay lui, sao lưu mỗi đêm có mã hoá, diễn tập khôi phục và cảnh báo qua email. Tất cả mới thử trên máy cá nhân.

**Phải viết thêm trước khi có học sinh thật**

- [ ] Trang Điều khoản, Quyền riêng tư, Quy tắc cộng đồng. Em soạn nháp, thầy và luật sư duyệt.
- [ ] Bước đồng ý khi đăng ký và khi giáo viên tạo tài khoản cho lớp, có lưu thời điểm và phiên bản. Hiện trang đăng ký chưa hỏi tuổi, chưa hỏi phụ huynh.
- [ ] Nút báo cáo bình luận xấu.
- [ ] Tự động chép bản sao lưu và kho tệp sang nơi khác. Hiện bản sao lưu nằm cùng máy với dữ liệu, mất máy là mất cả hai.
- [ ] Cách chuyển nội dung sang bản thật. Khoá học, bài tập, câu hỏi và ải game hiện chỉ nằm trong máy của thầy; cài mới thì trang sẽ trống. Khi chuyển phải bỏ các tài khoản mẫu, tài khoản thử và bài nộp thử.

**Làm khi có máy chủ**

- [ ] Khoá máy: chỉ mở cổng 80, 443, SSH; đăng nhập SSH bằng khoá; tự cập nhật bản vá.
- [ ] Cài hệ thống, HTTPS, email, Google, cảnh báo.
- [ ] Dựng máy chấm, mã hoá đường nối với máy chính, chặn máy chấm ra Internet.
- [ ] Thử mã phá hoại theo [tài liệu 11](11_THREAT_MODEL_JUDGE0.md), đo tải, khôi phục thử từ bản sao lưu.

### Lưu ý về Judge0

Bản phát hành mới nhất của Judge0 là 1.13.1, từ tháng 4/2024. Bản này được khuyên chạy trên Ubuntu 22.04 kèm một thay đổi ở tham số khởi động. Ubuntu 22.04 hết hỗ trợ bảo mật tiêu chuẩn vào **tháng 5/2027**; sau đó cần Ubuntu Pro, miễn phí cho cá nhân tới 5 máy.

Máy chấm 2 GB RAM hợp với **go-judge**, bộ đang chấm trên máy thầy: lúc nghỉ chỉ dùng khoảng 40 MB và đã khớp 12/12 mẫu. Judge0 chạy kèm database và hàng đợi riêng nên có thể chật. Em đề xuất thử go-judge trước, đo trên máy thật rồi mới chốt; nếu chọn Judge0 thì nhiều khả năng cần máy 4 GB. Dùng go-judge vẫn phải ở máy riêng, và cần sửa cấu hình triển khai vì bộ hiện tại chỉ nhận Judge0.

## 7. Thứ tự thực hiện

| Bước | Làm gì | Ai | Xong khi |
|---|---|---|---|
| 1 | Chốt tên miền, người đứng tên; gặp luật sư | Thầy | Có câu trả lời cho mục 4 |
| 2 | Viết trang pháp lý, bước đồng ý, sao lưu ra ngoài, chuyển nội dung | Em | Chạy được trên máy thầy |
| 3 | Mua tên miền, thuê hai máy 3 tháng, mở tài khoản | Thầy | Em vào được máy, tên miền trỏ đúng |
| 4 | Cài máy chính, email, sao lưu, cảnh báo | Em | Vào được bằng HTTPS; tắt thử thì có thư báo |
| 5 | Dựng và thử máy chấm | Em | Mã phá hoại bị chặn; C++ và Python chấm đúng |
| 6 | Chuyển nội dung, duyệt nội dung | Cả hai | Không còn tài khoản mẫu; thầy duyệt xong |
| 7 | Đo tải, khôi phục thử | Em | Đạt mức người dùng dự kiến; khôi phục khớp số dòng |
| 8 | **Chạy kín** 2 tới 4 tuần với một hai lớp, đã có đồng ý của phụ huynh | Thầy | Không mất bài, không lỗi nặng |
| 9 | **Mở đăng ký** cho mọi người | Cả hai | Qua hết mục 8 |

Bước 1 và 2 làm song song được. Chưa nên thuê máy trước khi xong bước 2, để khỏi trả tiền cho máy nằm không.

## 8. Kiểm tra trước khi mở công khai

- [ ] Luật sư đã xem điều khoản, quyền riêng tư và cách lấy đồng ý.
- [ ] Đăng ký, quên mật khẩu, đăng nhập Google chạy thật bằng email ngoài.
- [ ] Nộp C++, Python và Scratch đều có kết quả.
- [ ] Không còn tài khoản mẫu, khoá mẫu hay dữ liệu thử.
- [ ] Khoá sao lưu cất ở hai nơi ngoài máy chủ. **Mất khoá là mất mọi bản sao lưu.**
- [ ] Đã khôi phục thành công một bản sao lưu lấy từ nơi cất bên ngoài.
- [ ] Tắt máy chủ thì điện thoại thầy nhận được thư báo.
- [ ] Quay lui về bản trước chạy được.
- [ ] Xem trên điện thoại và máy tính phòng máy của trường; mạng trường không chặn trang.
- [ ] Các chỗ TBD ở [tài liệu 12, mục 1](12_OPERATIONS_RUNBOOK.md) đã điền.

**Ngày mở:** chọn ngày thường, tránh tối và tránh sát kỳ thi. Sao lưu trước, bật `REGISTRATION_ENABLED`, thử một tài khoản mới, rồi mới báo cho phụ huynh. Trong 24 giờ đầu không đưa tính năng mới lên.

## 9. Sau khi mở

| Nhịp | Thầy | Em, khi thầy gọi |
|---|---|---|
| Hằng ngày | Đọc thư cảnh báo, trả lời phụ huynh | Sửa lỗi gấp |
| Hằng tuần | Xem bình luận, bài chấm lỗi | Đưa bản mới lên ngoài giờ học |
| Hằng tháng | Xem tiền bot và dung lượng | Khôi phục thử, cập nhật bản vá |
| Hằng năm | Gia hạn tên miền, máy chủ | Xem lại cấu hình có còn vừa |

Em không tự theo dõi trang được. Cảnh báo gửi về thầy, thầy nhắn thì em mới vào xem.

## 10. Nguồn

Xem ngày 01/01/2027.

- Máy chủ: [AZDIGI Platinum Cloud Server](https://azdigi.com/platinum-cloud-server), [AZDIGI X-Platinum VPS](https://azdigi.com/x-platinum-vps), [Tino VPS](https://tino.vn/vps-gia-re)
- Tên miền: [Vietnix](https://vietnix.vn/bang-gia-ten-mien/)
- Dịch vụ: [Brevo](https://www.brevo.com/pricing/), [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/), [UptimeRobot](https://uptimerobot.com/pricing/), [OpenRouter](https://openrouter.ai/openai/gpt-oss-120b)
- Máy chấm: [Judge0](https://github.com/judge0/judge0/releases), [vòng đời Ubuntu](https://ubuntu.com/about/release-cycle)
- Pháp lý: [Báo Chính phủ về dữ liệu của trẻ em](https://xaydungchinhsach.chinhphu.vn/quy-dinh-bao-ve-du-lieu-ca-nhan-cua-tre-em-nguoi-bi-mat-hoac-han-che-nang-luc-hanh-vi-dan-su-119250725165056743.htm), [LuatVietnam về đánh giá tác động](https://luatvietnam.vn/linh-vuc-khac/doanh-nghiep-nao-khong-phai-danh-gia-tac-dong-xu-ly-du-lieu-ca-nhan-883-106494-article.html), [LuatVietnam về loại trang không phải xin phép](https://luatvietnam.vn/linh-vuc-khac/co-nhung-loai-trang-thong-tin-dien-tu-nao-loai-trang-nao-khong-can-cap-phep-883-100184-article.html), [NEX EDU về sự đồng ý hợp lệ](https://nex.edu.vn/tin-tuc/luat-bao-ve-du-lieu-ca-nhan-trung-tam-giao-duc)
