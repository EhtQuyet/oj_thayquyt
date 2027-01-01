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
