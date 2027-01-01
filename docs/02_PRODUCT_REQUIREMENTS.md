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
