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
