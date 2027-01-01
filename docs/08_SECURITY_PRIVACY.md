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
