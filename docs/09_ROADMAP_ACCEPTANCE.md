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
