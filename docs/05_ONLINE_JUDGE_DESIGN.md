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
