---
name: thayquyt-giao-dien
description: Nền tảng thiết kế giao diện ThayQuyt (phong cách "Pixel Quest": game RPG 8-bit, nền kem, mực, một màu vàng) - màu, chữ, hình khối, minh hoạ, chuyển động, giọng văn, mức độ tinh nghịch theo cấp học. Đọc skill này TRƯỚC khi viết hoặc sửa bất kỳ component React, trang, CSS/Tailwind, icon, minh hoạ, thông báo hay câu chữ nào mà người dùng ThayQuyt nhìn thấy, kể cả khi yêu cầu chỉ nói "làm trang X", "thêm nút", "cho đẹp hơn", "bớt giống AI", "vui hơn cho học sinh".
---

# Giao diện ThayQuyt: Pixel Quest

Mục tiêu: học sinh thấy vui và muốn làm tiếp, phụ huynh và giáo viên thấy đáng tin, không ai nhìn vào mà nghĩ "trang này AI làm".

Nguồn gốc là [design.md](../../../design.md) (bộ Pixel Quest từ designdotmd). Bản đó viết cho tiếng Anh và game nói chung; skill này là bản đã chỉnh cho ThayQuyt. **Hai bên khác nhau thì theo skill này**, lý do ở mục "Chỗ khác design.md".

## Ý tưởng gốc

Học lập trình là một game nhập vai chậm rãi: có bản đồ, thanh máu, sách phép, và lũ bọ để bắt.

1. **Khung game.** Mảng phẳng, khung mực dày khuyết góc một điểm ảnh, nút có cạnh dưới lún xuống khi bấm, mục đang chọn đảo màu và có con trỏ.
2. **Lũ bọ (bug).** Mỗi kiểu lỗi khi chấm bài là một con bọ pixel. Kẻ gây rối là con bọ, không phải học sinh, nên được phép hài hước ngay lúc các em làm sai.
3. **Bản đồ.** Lộ trình là dãy ô trên lưới, con trỏ đứng ở bài đang học. Tiến độ là thanh máu, mỗi vạch một bài.
4. **Màn CRT.** Vùng tối `.tq-dem`: máy chấm, code, đầu trang. Có dòng đang chạy, ô nhớ, dãy đèn test, phiếu kết quả. Đây là phần công nghệ, và nó phải chạy bằng dữ liệu thật.
5. **Khối ghép.** Nội dung giáo viên soạn là các khối màu có mấu, cắm vào nhau như khối lệnh Scratch.

**Một phong cách cho cả sản phẩm**, từ trang công khai tới khu giáo viên và admin. Mỗi màn có **một** điểm nghịch chính, phần còn lại phải yên.

## Mức độ nghịch theo người dùng

Đặt `data-khoi` ở phần tử bao ngoài. Token tự đổi cỡ chữ, vùng chạm và cỡ bọ; không viết component riêng cho từng cấp.

| `data-khoi` | Dành cho | Tính cách | Bọ |
|---|---|---|---|
| `tieu-hoc` | Tiểu học, Scratch | Hình lớn, ít chữ, một việc mỗi màn | 128px, có ở mọi kết quả |
| `thcs` (mặc định) | C++/Python, HSG | Nghịch ở kết quả chấm, bản đồ, trạng thái trống | 96px |
| `thpt` | Ôn thi, chương trình | Tập trung, dí dỏm trong câu chữ | 64px, chỉ ở kết quả |
| `nghe` | Giáo viên, admin | Dày dữ liệu, vẫn cùng khung game | Không |

**Trong phòng thi luôn tắt nghịch**, bất kể cấp học: không bọ, không câu đùa, không chuyển động ngoài đồng hồ. Dùng `data-khoi="nghe"` với cỡ chữ của cấp học.

## Quy trình

1. Xác định người dùng, cấp học và **một việc chính** của màn hình. Nếu là cả màn hình, đọc thêm skill `thayquyt-man-hinh`.
2. Dùng lại thành phần trong `packages/ui`, danh sách ở [references/thanh-phan.md](references/thanh-phan.md). Xem chúng chạy thật ở `http://localhost:5173/giao-dien`.
3. Chốt trước khi dựng: điểm nghịch duy nhất của màn này là gì, lấy từ đâu trong năm ý tưởng gốc. Không trả lời được thì bỏ nó đi.
4. Dựng bằng nội dung thật (tên bài, đề, code tiếng Việt).
5. Câu chữ theo [references/giong-van.md](references/giong-van.md).
6. Soi lại bằng skill `thayquyt-soi-giao-dien`: chạy máy soi **và** mở trang thật ở 360px, 1366px. Lần nào cũng làm, kể cả sửa nhỏ. Chưa soi thì chưa được báo xong.

## Quy tắc hình ảnh

**Màu.** Nền trang kem `--nen`, mặt khung `--giay`, chữ và khung mực `--muc`. Vàng `--quyt` **chỉ** cho hành động chính, mỗi màn một nút (ngoại lệ duy nhất: đèn "đang dở" và khối đang sửa). Mục đang chọn thì đảo sang nền mực, không tô vàng. Liên kết là chữ mực gạch chân, không thêm màu nhấn thứ hai. Màu khác chỉ để phân loại dữ liệu: `--manh-*` cho loại nội dung và ngôn ngữ, `--kq-*` cho kết quả chấm. Tên token `--quyt` giữ từ thương hiệu, không phải tên màu.

**Chữ.** Bốn font, mỗi font một việc:

| Font | Lớp | Dùng cho |
|---|---|---|
| Handjet | `font-tieu` | Tiêu đề, tên kết quả |
| VT323 | mặc định, `font-chinh` | Chữ giao diện: nút, nhãn, bảng, câu ngắn |
| Be Vietnam Pro | `tq-doc` | Đoạn đọc dài: nội dung bài, đề bài, mô tả |
| Press Start 2P | `font-pixel` | Chỉ logo, số, mã AC/WA. **Không có dấu tiếng Việt** |
| JetBrains Mono | `font-ma` | Code |

VT323 chỉ có một độ đậm: nhấn bằng cỡ hoặc màu, không dùng `font-semibold`. Không viết hoa toàn bộ, không giãn chữ.

**Hình khối.** Góc vuông tuyệt đối, không `rounded`. `.tq-khung` cho thứ thật sự là một cái hộp: biểu mẫu, bản đồ, bảng chỉ số. Danh sách thì dùng dòng kẻ dày 3px, đừng bọc từng dòng vào khung. Đường kẻ dày 3 hoặc 4px, không dùng 1px (chỉ trừ lưới `.o-ly`). Không bóng mờ, không gradient.

**Lưới.** `.o-ly` ở một vùng trên mỗi màn, thường là bản đồ hoặc trạng thái trống. Không đặt sau đoạn văn hay code.

**Minh hoạ.** Vẽ bằng lưới ký tự 16×16 trong `tools/ve-bo.mjs`, rồi chạy `pnpm ui:ve`. Hiển thị ở cỡ là bội của 16 để điểm ảnh vuông đều. Không emoji, không ảnh 3D hay ảnh sinh bằng AI.

**Chuyển động.** Giật theo nhịp (`steps()`), không mượt, để hợp chất pixel. Chỉ khi có nguyên nhân, dưới 400ms, một lần. Tôn trọng `prefers-reduced-motion`. Không tự phát âm thanh.

## Chỗ khác design.md

| design.md | ThayQuyt | Vì sao |
|---|---|---|
| Tiêu đề Press Start 2P | Handjet | Press Start 2P thiếu "ưởọễặ...", chữ rơi sang font khác giữa từ |
| Mọi chữ thân VT323 | Đoạn dài dùng Be Vietnam Pro | Đọc nhiều dòng chữ pixel có dấu rất mỏi mắt |
| Nhãn 0.65rem | Từ 1.125rem | Quá nhỏ cho trẻ em |
| `#7A7A99` cho chú thích | `#57576F` | Màu gốc chỉ đạt khoảng 3.6:1 trên nền kem, cần 4.5:1. Vẫn dùng làm viền |
| Chỉ một màu nhấn | Thêm màu dữ liệu | Kết quả chấm và loại khối cần phân biệt; chúng không báo "bấm được" |

## Dấu hiệu "AI làm" cần tránh

| Thói quen | Thay bằng |
|---|---|
| Gradient tím-xanh, kính mờ, quầng sáng | Màu phẳng trong token |
| Ba thẻ bằng nhau: icon, tiêu đề, một câu | Kích thước theo tầm quan trọng, hoặc danh sách kẻ dòng |
| Nhãn nhỏ viên thuốc phía trên mọi tiêu đề | Bỏ, để tiêu đề tự nói |
| Mọi thứ bo góc, bóng mềm, căn giữa | Góc vuông, khung cho hộp thật, dòng kẻ cho danh sách, căn trái |
| Thẻ có viền màu dày một cạnh | Chữ và icon trạng thái ngay trong dòng |
| "Khơi dậy đam mê", "Hành trình chinh phục" | Nói việc cụ thể: "Viết chương trình C++ đầu tiên" |
| Số liệu, lời khen, logo đối tác bịa | Dữ liệu thật hoặc không có mục đó |
| Ba ô số to đầu dashboard | Việc cần làm tiếp theo |
| Emoji, ngôi sao lấp lánh, pháo giấy mỗi lần bấm | Một con bọ đúng ngữ cảnh |

Cũng tránh trượt sang cực kia: đồng xu, trái tim, kiếm và hộp quà rải khắp trang. Chất game nằm ở khung, chữ và cách phản hồi, không nằm ở đồ trang trí. Học sinh lớp 9 phải thấy đây là công cụ nghiêm túc có gu.

## Giới hạn không đánh đổi

- Tương phản chữ từ 4.5:1; vùng chạm từ 44px (tiểu học 56px); viền focus luôn thấy được.
- Trạng thái luôn có chữ đi kèm màu và hình.
- Chạy tốt từ 360px.
- Không tạo áp lực: không chuỗi ngày bị "đứt", không đồng hồ giả, không so sánh học sinh với bạn khác khi em chưa bật xếp hạng.
- Không lộ dữ liệu test ẩn trong thông báo lỗi. Không hiện họ tên, email, trường lớp nơi công khai.
