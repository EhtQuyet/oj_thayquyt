---
name: thayquyt-giao-dien
description: Nền tảng thiết kế giao diện ThayQuyt (nền sáng, chữ xanh đậm, xanh dương cho thứ bấm được, cam cho thương hiệu, ít nhãn và ít viền) - màu, chữ, hình khối, minh hoạ, chuyển động, giọng văn, mức độ tinh nghịch theo cấp học. Đọc skill này TRƯỚC khi viết hoặc sửa bất kỳ component React, trang, CSS/Tailwind, icon, minh hoạ, thông báo hay câu chữ nào mà người dùng ThayQuyt nhìn thấy, kể cả khi yêu cầu chỉ nói "làm trang X", "thêm nút", "cho đẹp hơn", "bớt giống AI", "vui hơn cho học sinh".
---

# Giao diện ThayQuyt

Mục tiêu: học sinh đọc dễ, thấy vui và muốn làm tiếp, phụ huynh và giáo viên thấy đáng tin, không ai nhìn vào mà nghĩ "trang này AI làm".

Nguồn gốc là [design.md](../../../design.md) (bộ Robotics Lab từ designdotmd), nhưng ngày 25/12/2026 chủ dự án yêu cầu làm lại theo hướng nền tảng học tập hiện đại: gọn, chuyên nghiệp, hợp học sinh mà không trẻ con. **Hai bên khác nhau thì theo skill này**, lý do ở mục "Chỗ khác design.md". Chủ dự án đổi từ Pixel Quest sang bộ này vì chữ pixel khó đọc, nên khi phân vân giữa vui và dễ đọc thì chọn dễ đọc.

## Ý tưởng gốc

Học lập trình là làm việc ở bàn thí nghiệm robot: mặt bàn sáng sủa, thiết bị có đèn báo, và một quả quýt biết code.

1. **Mặt bàn gọn.** Nền gần trắng, thẻ trắng viền mảnh. Cả sản phẩm một bảng màu, các khu phân biệt bằng biểu tượng và tên chứ không bằng màu.
2. **Quả quýt.** Nhân vật của ThayQuyt: quả cam tròn, lá xanh, mắt to, viền xanh đen. Mỗi kết quả chấm là một tình huống: ôm dấu tích, gãi đầu, ngủ gật bên đồng hồ, phồng má, ngã lăn, ghép không khớp. Quả quýt nhăn mặt thay cho học sinh, nên được phép hài hước ngay lúc các em làm sai. Logo là ảnh riêng do chủ dự án cung cấp (quả quýt đội mũ cử nhân, chữ "Thầy Quýt"), chỉ dùng qua component `Logo`, không vẽ lại; bot là quả quýt đeo màn hình; học sinh chọn quả màu khác cam.
3. **Lộ trình.** Dãy ô nối dây trên giấy kẻ ô kỹ thuật, mũi chỉ đứng ở bài đang học. Tiến độ là thanh liền, luôn kèm chữ số.
4. **Màn thiết bị.** Vùng tối `.tq-dem`: máy chấm, code, số đo. Có dòng đang chạy, ô nhớ, dãy đèn test, phiếu kết quả. Đây là phần công nghệ, và nó phải chạy bằng dữ liệu thật.
5. **Khối ghép.** Bài học giáo viên soạn là các khối xếp dọc, mỗi loại một ô màu nhỏ. Mấu ghép kiểu Scratch chỉ dùng ở trang Scratch.

**Một phong cách cho cả sản phẩm**, từ trang công khai tới khu giáo viên và admin. Mỗi màn có **một** điểm nghịch chính, phần còn lại phải yên.

## Mức độ nghịch theo người dùng

Đặt `data-khoi` ở phần tử bao ngoài. Token tự đổi cỡ chữ, vùng chạm và cỡ hình; không viết component riêng cho từng cấp.

| `data-khoi` | Dành cho | Tính cách | Quả quýt |
|---|---|---|---|
| `tieu-hoc` | Tiểu học, Scratch | Hình lớn, ít chữ, một việc mỗi màn | 128px, có ở mọi kết quả |
| `thcs` (mặc định) | C++/Python, HSG | Nghịch ở kết quả chấm, bản đồ, trạng thái trống | 96px |
| `thpt` | Ôn thi, chương trình | Tập trung, dí dỏm trong câu chữ | 64px, chỉ ở kết quả |
| `nghe` | Giáo viên, admin | Dày dữ liệu, vẫn cùng phong cách | Không |

**Trong phòng thi luôn tắt nghịch**, bất kể cấp học: không hình vui, không câu đùa, không chuyển động ngoài đồng hồ. Dùng `data-khoi="nghe"` với cỡ chữ của cấp học.

## Quy trình

1. Xác định người dùng, cấp học và **một việc chính** của màn hình. Nếu là cả màn hình, đọc thêm skill `thayquyt-man-hinh`.
2. Dùng lại thành phần trong `packages/ui`, danh sách ở [references/thanh-phan.md](references/thanh-phan.md). Xem chúng chạy thật ở `http://localhost:5173/giao-dien`.
3. Chốt trước khi dựng: điểm nghịch duy nhất của màn này là gì, lấy từ đâu trong năm ý tưởng gốc. Không trả lời được thì bỏ nó đi.
4. Dựng bằng nội dung thật (tên bài, đề, code tiếng Việt).
5. Câu chữ theo [references/giong-van.md](references/giong-van.md).
6. Soi lại bằng skill `thayquyt-soi-giao-dien`: chạy máy soi **và** mở trang thật ở 360px, 1366px. Lần nào cũng làm, kể cả sửa nhỏ. Chưa soi thì chưa được báo xong.

## Quy tắc hình ảnh

**Màu.** Mỗi màu một việc, giống nhau ở mọi trang:

| Token | Việc |
|---|---|
| `--chinh` xanh dương, `--chinh-dam`, `--chinh-nhat` | Thứ bấm được và đang chọn: nút chính (chữ trắng), liên kết, viền focus, tab và mục menu đang mở, tiến độ học |
| `--quyt` cam, `--nang`, `--quyt-toi` (chữ cam trên nền trắng) | Thương hiệu và sự cố gắng của em: logo, chuỗi ngày, nhiệm vụ, bài đang dở. Không dùng làm nút |
| `--la` xanh lá | Đã xong, đã giải đúng |
| `--muc`, `--muc-nhat` | Chữ chính, chữ phụ |
| `--nen`, `--giay`, `--xam`, `--ke`, `--vien-nut`, `--vien` | Nền trang, mặt khung, ô trung tính, đường kẻ, viền nút, viền ô nhập |

Không đặt màu riêng cho từng khu hay từng trang.

**Màu dữ liệu.** `--manh-*` cho loại nội dung giáo viên soạn, `--kq-*` cho kết quả chấm, `[data-bac]` cho bậc rating, `--ai` cho việc của AI. Chữ trên nền cam và nền vàng là `--tren-quyt`.

**Ít nhãn.** Nhãn có nền (`.tq-nhan`) chỉ dành cho trạng thái cần chú ý. Ngôn ngữ, cấp học, chủ đề viết bằng chữ xám. Độ khó luôn là `DifficultyMark`. Mỗi dòng danh sách có một thứ nổi nhất, là tên.

**Chữ.** Hai font, đều đủ dấu tiếng Việt:

| Font | Lớp | Dùng cho |
|---|---|---|
| Nunito | mặc định, `font-tieu`, `font-chinh` | Tiêu đề, chữ giao diện và đoạn đọc. Nét tròn, đủ dấu tiếng Việt. Đoạn dài thêm `tq-doc` |
| IBM Plex Mono | `font-ma` | Code, mã lớp, mã AC/WA, đồng hồ |

Nhấn bằng cỡ hoặc độ đậm (500, 600). Không viết hoa toàn bộ, không giãn chữ. Không nhỏ hơn 13px.

**Hình khối.** Viền 1px; 2px chỉ cho thứ đang chọn. Góc bo theo ba nấc: `rounded-sm` 5px, `rounded-md` 8px, `rounded-lg` 12px. Nút và thẻ phẳng: viền mảnh, không cạnh dày, không nhấc lên khi rê chuột. Bóng mờ chỉ cho thứ nổi trên trang (nút bot, khung hỏi đáp). Không gradient. Chữ và bảng luôn nằm trên khung trắng, không nằm trần trên nền trang. Danh sách là **một** khung `.tq-ds` với các dòng kẻ bên trong, cả dòng bấm được nhờ `.tq-phu-dong`; đừng bọc từng dòng thành khung riêng. Thứ có hình (khoá học, lớp, dự án) thì dùng thẻ `.tq-the`.

**Đầu trang.** Trang nào, kể cả trang con và trang chơi, cũng mở đầu bằng `PageHead` có hình hoặc `DeskHead`. Không để đường về, tên trang và một dòng chữ xám xếp chồng thả trên nền: góc trái dính ba dòng chữ, cả dải bên phải trống, trông như trang chưa làm xong (chủ dự án đã chê đúng lỗi này ở trang trò chơi). Câu dưới tên trang phải nói được việc cần làm, không chỉ lặp một nhãn như "Lớp 5". Ô chọn của trang nằm cùng khung, bên phải. Ngoại lệ duy nhất là game Hành trình (`/hanh-trinh`): phủ kín cửa sổ, mọi màn dùng `GameBar` trong `pages/game/screen.tsx`.

**Một lớp.** Ảnh cảnh là một phần của bố cục, có chỗ riêng; chữ nằm ở mặt trắng liền khối bên cạnh hoặc bên dưới. Đừng trải ảnh làm nền rồi thả nhiều khung trắng, nhân vật, ảnh khác lên trên: các khối đè nhau, mắt không biết nhìn đâu (chủ dự án đã chê đúng lỗi này ở màn chặng của game). Riêng màn vượt ải của game: tách đôi cảnh và câu hỏi thì thành bài kiểm tra có hình minh hoạ, nên ở đó đúng một bảng kem nằm trong cảnh, nhân vật có mặt đất riêng bên dưới và phản ứng theo câu trả lời. Game dùng màu `--game-*`, không dùng nút xanh.

**Bề rộng trang.** Khai trong `handle` của route: `GON` cho trang một cột, mặc định cho trang có thẻ, `RONG` cho bảng và khu làm việc. Menu trên cố định; dưới 1024px menu chính nằm ở đáy.

**Lưới.** `.o-ly` ở một vùng trên mỗi màn, thường là lộ trình hoặc trạng thái trống. Không đặt sau đoạn văn hay code.

**Minh hoạ.** Đồ vật (`Art`), huy hiệu (`Medal`), icon môn (`SubjectIcon`), icon menu và nút (`MenuIcon`, `ActionIcon`), quả quýt (`Quyt`, `VERDICTS`) là ảnh `.webp` thầy vẽ, viền xanh đen, bóng nhẹ; cần hình mới thì nhờ thầy, đừng tự vẽ. Không emoji, không ảnh 3D, không tự sinh ảnh.

**Chuyển động.** Ngắn, `ease-out`. Chỉ khi có nguyên nhân, dưới 400ms, một lần. Tôn trọng `prefers-reduced-motion`. Không tự phát âm thanh, trừ tiếng đáp lại thao tác trong game Hành trình.

## Chỗ khác design.md

| design.md | ThayQuyt | Vì sao |
|---|---|---|
| Nút chính màu cam | Nút chính xanh dương, chữ trắng | Chữ trắng trên cam chỉ đạt khoảng 2.8:1; chủ dự án chọn xanh dương làm màu chính, cam là màu thương hiệu |
| Chữ thân 0.95rem | 1rem, tiểu học 1.125rem | Trẻ em đọc lâu trên màn hình |
| Nhãn 0.72rem giãn chữ | Từ 0.8125rem, không giãn | Quá nhỏ; giãn chữ làm dấu tiếng Việt khó đọc |
| `#636870` cho chú thích | `--muc-nhat` | Đậm hơn một chút để dễ đọc trên nền sáng |
| Chỉ một màu nhấn | Thêm màu dữ liệu | Kết quả chấm và loại khối cần phân biệt; chúng không báo "bấm được" |

## Dấu hiệu "AI làm" cần tránh

| Thói quen | Thay bằng |
|---|---|
| Gradient tím-xanh, kính mờ, quầng sáng | Màu phẳng trong token |
| Ba thẻ bằng nhau: icon, tiêu đề, một câu | Kích thước theo tầm quan trọng, hoặc danh sách kẻ dòng |
| Nhãn nhỏ viên thuốc phía trên mọi tiêu đề | Bỏ, để tiêu đề tự nói |
| Bo góc to, bóng mềm, căn giữa | Ba nấc bo, viền mảnh thay cho bóng, căn trái |
| Thẻ có viền màu dày một cạnh | Chữ và icon trạng thái ngay trong dòng |
| "Khơi dậy đam mê", "Hành trình chinh phục" | Nói việc cụ thể: "Viết chương trình C++ đầu tiên" |
| Số liệu, lời khen, logo đối tác bịa | Dữ liệu thật hoặc không có mục đó |
| Ba ô số to đầu dashboard | Một hàng số gọn, rồi ngay dưới là việc cần làm tiếp theo |
| Emoji, ngôi sao lấp lánh, pháo giấy mỗi lần bấm | Một nét mặt quả quýt đúng ngữ cảnh |

Cũng tránh trượt sang cực kia: bánh răng, robot, mạch điện rải khắp trang, hoặc nhạt như phần mềm văn phòng. Chất phòng thí nghiệm nằm ở cách phản hồi, đèn báo và số đo thật, không nằm ở đồ trang trí. Học sinh lớp 9 phải thấy đây là công cụ nghiêm túc có gu.

## Giới hạn không đánh đổi

- Tương phản chữ từ 4.5:1; vùng chạm từ 44px (tiểu học 56px); viền focus luôn thấy được.
- Trạng thái luôn có chữ đi kèm màu và hình.
- Chạy tốt từ 360px.
- Không tạo áp lực: chuỗi ngày luôn đi kèm kỷ lục, không báo "sắp mất chuỗi" hay gửi thư giục, không đồng hồ giả, không so sánh học sinh với bạn khác khi em chưa bật xếp hạng.
- Không lộ dữ liệu test ẩn trong thông báo lỗi. Không hiện họ tên, email, trường lớp nơi công khai.
