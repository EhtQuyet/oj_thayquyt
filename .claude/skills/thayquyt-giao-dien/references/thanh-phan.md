# Thành phần

## Nền

Token ở `packages/ui/src/tokens.css` (bản sao trong [../assets/tokens.css](../assets/tokens.css), sửa xong thì chép lại). Lớp dùng chung ở `packages/ui/src/styles.css`. Font tự lưu qua `@fontsource`, không gọi Google Fonts lúc chạy: tránh gửi địa chỉ IP của trẻ em sang bên thứ ba. Bảng màu mặc định của Tailwind đã bị tắt; bo góc chỉ còn `rounded-sm`, `rounded-md`, `rounded-lg`.

## Nút

- **Chính** (`Button`, `PrimaryLink`): nền xanh dương, chữ trắng. Một nút mỗi màn.
- **Phụ** (`variant="secondary"`): nền trắng, viền xám.
- **Xoá** (`variant="danger"`): khung và chữ đỏ.
- **Chỉ có hình** (`IconButton`): luôn có `label`.
- Đang gửi thì đổi chữ ("Đang nộp") và khoá nút để không nộp hai lần.
- Nhãn là động từ và việc: "Nộp bài", không phải "Gửi" hay "OK".

## Kết quả chấm

Quả quýt với nét mặt riêng, tên tiếng Việt, mã viết tắt, một câu gợi ý bước tiếp theo. Mã viết tắt giữ lại vì các em sẽ gặp ở mọi OJ khác.

| Verdict (`docs/05`) | Hình | Tên hiển thị | Mã |
|---|---|---|---|
| ACCEPTED | `kq-dung.webp` | Đúng hết rồi | AC |
| WRONG_ANSWER | `kq-sai.webp` | Chưa khớp đáp án | WA |
| TIME_LIMIT | `kq-qua-lau.webp` | Chạy quá lâu | TLE |
| MEMORY_LIMIT | `kq-ton-bo-nho.webp` | Tốn bộ nhớ quá | MLE |
| RUNTIME_ERROR | `kq-nga.webp` | Đang chạy thì ngã | RE |
| COMPILATION_ERROR | `kq-chua-dich.webp` | Chưa dịch được | CE |
| QUEUED, DISPATCHED, RUNNING | `kq-dang-cho.webp` | Đang chờ chấm / Đang chấm | |
| SYSTEM_ERROR | `kq-may-hong.webp` | Máy chấm trục trặc | |

- Đang chờ thì không dùng màu đỏ. SYSTEM_ERROR phải nói rõ "không phải lỗi của em, bài vẫn được giữ".
- Hình đi kèm chữ thì `alt=""` vì chữ đã nói đủ. Vùng kết quả đặt `aria-live="polite"`.
- Danh sách nhiều bài nộp: chỉ chữ và chấm màu, không lặp 20 quả quýt.

## Sách (khoá học)

`CourseCover`: khuôn 16:9, ảnh người soạn tải lên; không có thì hình mặc định trên nền màu theo ngôn ngữ. Tên khoá viết bên ngoài bìa.

`Face`: ảnh đại diện, không có thì quả quýt của em, người lớn thì chữ đầu của tên. Chỗ nào hiện người đều dùng nó.

`ImagePick`: nút tải ảnh trang trí, tự cắt đúng khuôn trước khi gửi. `FirstOne`: khu soạn còn trống, form bên trái, các bước bên phải.

## Lộ trình

`LessonPath`: `<ol>` các liên kết, mỗi bài một ô có số, nối dây; cặp bài luyện đi cùng nhau là ô đôi. Đã xong: nền `--la`. Đang học: nền `--nang`, viền cam, mũi chỉ bên trên. Chưa học: nền giấy. Khoá: viền đứt, kèm lý do. Mỗi ô có `aria-label` gồm tên và trạng thái. Trên điện thoại cho xuống hàng.

## Các thành phần khác

Đều có sẵn trong `packages/ui` và `apps/web/src`, dùng lại thay vì vẽ mới.

| Tên | Dùng cho |
|---|---|
| `PageHead` | Đầu trang của học sinh, luôn là khung màu nhạt: hình bên trái (`icon` ở menu hoặc `mark` riêng của trang), đường về, tên trang, một câu nói trang này để làm gì, việc hoặc ô chọn ở bên phải. Trang con cũng phải có hình, lấy hình của chính mục đang mở. `framed` chỉ dùng khi nó đã nằm trong một khung khác (trang chi tiết khoá học). |
| `Ring` | Vòng nhỏ trước tên bài, tên chủ đề: rỗng, đang dở tới đâu, đã xong. |
| `DifficultyMark` | Độ khó: ba vạch cao dần và chữ. |
| `.tq-ds-bai` | Danh sách bài code: trạng thái, tên, chủ đề, độ khó, tỉ lệ giải được, có hàng tên cột. |
| `DeskHead` | Đầu trang khu quản lý, một khung trắng: ô biểu tượng, tên trang, nút bên phải. Trạng thái và việc của cả trang đặt trong `children`, dãy phần từ `useSection` đặt ở `tabs`. |
| `ListFrame`, `useQuickFind` | Khung của mọi danh sách: `title`, `tabs`, `tools` trên thanh công cụ, bảng dính liền bên dưới. Lưới thẻ thì thêm `cards`. `useQuickFind` là ô tìm theo tên cho danh sách đã tải hết. |
| `Total` | Tổng số mục, đứng trong mục lọc đang mở. Không để dòng "5 khoá học" trôi ở cuối trang; danh sách một trang thì `Paged` cũng không hiện gì. |
| `ActionLink`, `PrimaryLink` | Liên kết là một việc để bấm và đứng riêng: có khung và biểu tượng, `small` khi đứng cạnh nhãn trạng thái. Gạch chân chỉ dành cho liên kết nằm giữa câu. |
| `CreateButton`, `Dialog` | Nút tạo mới mở biểu mẫu trong hộp thoại. Biểu mẫu không tự bọc khung. |
| `Band` | Chỉ còn cho bảng tối (`tq-dem`) ở trang chủ, xếp hạng, thành tích. |
| `.tq-ds`, `.tq-phu-dong` | Danh sách trong một khung; liên kết phủ cả dòng. Nút phụ trong dòng cần `relative` để nằm trên. |
| `.tq-the`, `SeedArt` | Thẻ có đầu màu và hình, cho khoá học, dự án, lớp. |
| `.tq-nhan` | Nhãn nhỏ có màu (`data-mau`): ngôn ngữ, độ khó, vai trò. Luôn có chữ. |
| `FilterForm`, `useFilters` | Ô tìm và các ô lọc, đặt ở `tools` của `ListFrame`. Giá trị nằm trên URL. |
| `Paged` | Danh sách chia trang: bọc quanh danh sách, tự có số lượng, số trang, ô nhảy trang và cách xử lý khi trang không còn. Danh sách mới nào chia trang cũng dùng nó, đừng viết lại. |
| `Empty` | Trạng thái trống có hình và một việc để làm. |
| `SiteFooter` | Chân trang nền trong suốt, liền với nền chung của trang (`Backdrop`: quýt bot và hình các môn in chìm), khung trắng khép trang có giỏ quýt. Cột Môn học lấy từ các môn đang mở. Thông tin liên hệ khai ở `lib/contact.ts`, mục trống thì không hiện. |
| `DeskNav` | Thanh bên của khu quản lý, có số việc đang chờ. |
| `AccountMenu`, `.tq-chuong` | Menu dưới tên người dùng; chuông thông báo kèm số chưa đọc. |
| `Quyt`, `QuytPicker`, `BotQuyt` | Quả quýt màu đại diện cho một học sinh, luôn đứng cạnh biệt danh. Trên nền tối thì đặt vào ô sáng. |
| `Podium`, `Ranks` | Bục ba hạng đầu trên nền tối; các hạng sau kèm thanh XP. |
| `.tq-manh` | Khối ghép có mấu, dùng cho các bước Scratch. Chữ `--tren-quyt`, ruột `.tq-ruot`. |
| `.tq-khoi-bai`, `.tq-loai` | Một khối của bài học: khung trắng, ô màu nhỏ theo loại (`--manh-*`). |
| `.tq-khay` | Thanh thêm khối, dính ở đáy từ 1024px. |
| `.tq-the-tin` | `dl` một cột: tên bên trái, giá trị bên phải. Đặt trong `Panel`. |
| `.tq-cho-thi`, `CountTiles` | Khung contest đếm giờ bốn ô, đi cùng `.tq-khung .tq-dem`. |
| `.tq-chu-bai`, `Rank` (`.tq-hang`), `.tq-o-ngay` | Chữ cái của bài trong đề; thứ hạng, ba hạng đầu tô màu; ô ngày ở đầu dòng danh sách. |
| `.tq-thanh[data-muc-diem]` | Thanh điểm: `thap` đỏ, `cao` xanh lá. Luôn có số đứng cạnh. |
| `.tq-den` | Dãy đèn kiểm tra: test của bài nộp. |
| `.tq-led` | Một đèn trạng thái, luôn kèm chữ: xanh là xong, cam là đang dở, đỏ là cần sửa. |
| `.tq-khung .tq-o-nho` | Bảng chỉ số ngắn: tên ở trên, giá trị ở dưới. Ô cuối tự giãn hết hàng. |
| `VerdictPanel plain` | Kết quả không do máy chấm code đưa ra (dự án Scratch): bỏ mã AC/WA. |
| `Shelf` | Kệ của giáo viên: lọc theo trạng thái, danh sách, nút tạo mới. Dùng chung cho bài tập và Scratch. |
| `Workbench`, `usePanes` | Khung chung của mọi màn soạn: đầu trang, thanh các phần có đèn, nút lưu, cột học sinh thấy hoặc AI. |
| `useEditor`, `Part`, `StudentPreview` | Bản nháp của bài đang soạn: lưu, báo lỗi, chặn rời trang; một khối ô nhập; cột xem trước. |
| `AiDraft`, `AiTag`, `data-kieu="ai"` | Khung soạn bằng AI, dấu "AI" và nút vàng. Chỉ dùng cho việc của AI. |
| `.tq-khung` | Khung trắng, viền 1px, cạnh dưới dày, bo 18px. |
| `HealthBar` | Tiến độ, mỗi vạch một bài. Luôn có chữ "Xong 3 trên 8 bài" đi kèm. |
| `.tq-doc` | Đoạn đọc dài. |
| `Chips` | Chọn một trong 2 tới 5 mục. Nhiều hơn thì `SelectField`. |
| `.tq-dap-an`, `.tq-dau` | Dòng đáp án bấm được cả dòng. Dấu tròn là chọn một, dấu vuông (`data-nhieu`) là chọn nhiều. Ô nhập thật để `sr-only`, không dùng ô mặc định của trình duyệt. |
| `.tq-so-cau` | Lưới số câu: đã làm thì đặc, đang đánh dấu thì có góc gập. |
| `.tq-bang`, `.tq-o-bam` | Bảng theo dõi học sinh: tiêu đề và cột tên đứng yên khi cuộn, bấm được cả ô. |
| `.tq-dong-chon` | Dòng danh sách bấm được; dòng đang mở đảo màu. |
| `Lamp` | Đèn `.tq-led` kèm chữ, dùng trong danh sách và bảng. |
| `Clock` | Đồng hồ đếm lùi theo giờ máy chủ. Còn 5 phút thì đảo màu, không nhấp nháy. |
| `FileView` (`apps/web/src/file-view`) | Xem PDF, Word ngay trên trang. Khung cao gần hết màn, chỉ đặt một cái mỗi trang. |
| `Medal`, `.tq-tu` | Tủ huy hiệu, bảy ảnh thầy vẽ ở `packages/ui/src/hinh/huy-hieu-*.webp`. Cái chưa đạt thì hình xám nhạt, tên và điều kiện vẫn viết đủ. |
| `.tq-bang-diem` | Số lớn trên nền tối, chỉ cho tổng XP. |
| `Panel` (`.tq-muc`) | Khung có tên và một lối đi tiếp ở góc phải. Dùng cho mọi phần của trang chủ và cột phụ. |
| `.tq-hai-cot` | Cột chính và cột phụ 21rem; dưới 1024px thì xếp chồng. |
| `RatingMark` | Con số rating và tên bậc. Màu theo bậc, không bao giờ thiếu số. |
| `.tq-canh-quyt` | 14 ngày gần nhất: quả chín, quả xanh, nụ. |
| `.tq-chang` | Các mốc nhiệm vụ trên một đường. |
| `Comments` | Bình luận của bài viết hoặc bài code. Tự lo khách, chưa có biệt danh, tải thêm, gỡ. |
| `NotHere` | Trang không có hoặc không được xem: nói lý do và lối quay về. |
| `useConfirm` | Hỏi lại trước việc khó quay lui. Không dùng `window.confirm`. |
| `CodeEditor` | Ô gõ code ngắn có tô màu. |
| `withMotion` | Đổi thứ tự có trượt; phần tử cần `viewTransitionName` riêng. |

Kéo thả luôn đi kèm nút lên, xuống để dùng được bằng bàn phím và màn cảm ứng.

## Danh sách và bảng

Một khung cho cả danh sách, dòng kẻ `--ke` 1px bên trong. Số căn phải, `font-variant-numeric: tabular-nums`. Ngày giờ viết kiểu Việt Nam: "20:00 thứ Sáu, 25/12". Màn hẹp thì chuyển thành dòng hai tầng, không thu nhỏ chữ.

## Lời phê

Chữ màu `--but-do`, kèm tên giáo viên. Chỉ hiển thị nội dung giáo viên thật sự viết, không tự sinh.

## Ba trạng thái hay bị quên

- **Trống**: nói chỗ này sẽ có gì và một nút để bắt đầu. Đây là chỗ hợp để nghịch.
- **Lỗi**: chuyện gì xảy ra, dữ liệu còn không, làm gì tiếp.
- **Đang tải**: `Loading` (quýt bot). `LoadView` tự dùng; cả trang đang chờ thì thêm `page` để có cỡ lớn với các môn bay quanh. Phòng thi chỉ còn chữ và thanh chờ. Kiểu nằm trong `apps/web/index.html` vì màn chờ lúc mở web hiện trước khi tải xong phần mềm.
