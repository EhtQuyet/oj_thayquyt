---
name: thayquyt-giao-dien
description: Nền tảng thiết kế giao diện ThayQuyt (phong cách "Robotics Lab": bàn thí nghiệm robot, nền trắng xám, chữ rõ, một màu cam) - màu, chữ, hình khối, minh hoạ, chuyển động, giọng văn, mức độ tinh nghịch theo cấp học. Đọc skill này TRƯỚC khi viết hoặc sửa bất kỳ component React, trang, CSS/Tailwind, icon, minh hoạ, thông báo hay câu chữ nào mà người dùng ThayQuyt nhìn thấy, kể cả khi yêu cầu chỉ nói "làm trang X", "thêm nút", "cho đẹp hơn", "bớt giống AI", "vui hơn cho học sinh".
---

# Giao diện ThayQuyt: Robotics Lab

Mục tiêu: học sinh đọc dễ, thấy vui và muốn làm tiếp, phụ huynh và giáo viên thấy đáng tin, không ai nhìn vào mà nghĩ "trang này AI làm".

Nguồn gốc là [design.md](../../../design.md) (bộ Robotics Lab từ designdotmd). Skill này là bản đã chỉnh cho ThayQuyt. **Hai bên khác nhau thì theo skill này**, lý do ở mục "Chỗ khác design.md". Chủ dự án đổi từ Pixel Quest sang bộ này vì chữ pixel khó đọc, nên khi phân vân giữa vui và dễ đọc thì chọn dễ đọc.

## Ý tưởng gốc

Học lập trình là làm việc ở bàn thí nghiệm robot: mặt bàn sáng sủa, thiết bị có đèn báo, và một quả quýt biết code.

1. **Mặt bàn nhiều màu.** Nền xanh xám rất nhạt có hoạ tiết mờ, thẻ trắng bo góc với cạnh dưới đậm hơn như phím bấm. Mỗi khu có một màu, một biểu tượng và một hình riêng, dùng lại ở menu, đầu trang và thẻ. Cam chỉ cho nút chính.
2. **Quả quýt.** Nhận diện của ThayQuyt, giống logo kênh YouTube của chủ dự án: quả cam tròn, lá xanh, cuống xanh đậm, trong ruột là `{ _ }`. Mỗi kết quả chấm là một nét mặt nằm giữa cặp ngoặc: cười, ngơ ngác, ngủ gật, phình ra, lăn quay, rơi mất một ngoặc. Quả quýt nhăn mặt thay cho học sinh, nên được phép hài hước ngay lúc các em làm sai. Logo luôn để nguyên màu và nét mặt `{ _ }`; bot là quả quýt đeo màn hình; học sinh chọn quả màu khác cam.
3. **Lộ trình.** Dãy ô nối dây trên giấy kẻ ô kỹ thuật, mũi chỉ đứng ở bài đang học. Tiến độ là thanh chia vạch, mỗi vạch một bài.
4. **Màn thiết bị.** Vùng tối `.tq-dem`: máy chấm, code, số đo. Có dòng đang chạy, ô nhớ, dãy đèn test, phiếu kết quả. Đây là phần công nghệ, và nó phải chạy bằng dữ liệu thật.
5. **Khối ghép.** Nội dung giáo viên soạn là các khối màu có mấu, cắm vào nhau như khối lệnh Scratch.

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

**Màu theo khu.** `data-khu` đổi bộ `--khu`, `--khu-canh`, `--khu-nhat`, `--khu-chu`. Khai báo ở `apps/web/src/lib/khu.ts`, đừng tự chọn màu cho từng trang: học sinh nhớ mình đang ở đâu nhờ màu. Chữ trên `--khu` luôn là `--tren-quyt`.

**Màu chung.** Nền trang `--nen`, mặt khung trắng `--giay`, chữ `--muc`. Cam `--quyt` **chỉ** cho hành động chính, mỗi màn một nút (ngoại lệ duy nhất: đèn "đang dở", bài đang học và khối đang sửa). Chữ trên nền cam là chữ đen. Mục đang chọn trong menu và tab thì tô `--khu`; ô chọn trong form thì đảo sang nền mực. Liên kết là chữ mực gạch chân, không thêm màu nhấn thứ hai. Màu khác chỉ để phân loại dữ liệu: `--manh-*` cho loại nội dung và ngôn ngữ, `--kq-*` cho kết quả chấm. Tên token `--quyt` giữ từ thương hiệu.

**Chữ.** Hai font, đều đủ dấu tiếng Việt:

| Font | Lớp | Dùng cho |
|---|---|---|
| Be Vietnam Pro | mặc định, `font-tieu`, `font-chinh` | Tiêu đề, chữ giao diện và đoạn đọc. Vẽ riêng cho dấu tiếng Việt. Đoạn dài thêm `tq-doc` |
| IBM Plex Mono | `font-ma` | Code, mã lớp, mã AC/WA, đồng hồ |

Nhấn bằng cỡ hoặc độ đậm (500, 600). Không viết hoa toàn bộ, không giãn chữ. Không nhỏ hơn 13px.

**Hình khối.** Viền 1px; 2px chỉ cho thứ đang chọn. Góc bo theo ba nấc: `rounded-sm` 5px, `rounded-md` 8px, `rounded-lg` 12px. Chỉ thứ bấm được (nút, thẻ `.tq-the`, mục đang chọn) có cạnh dưới dày `--canh`; khung đứng yên chỉ có viền mảnh. Đó là chiều sâu duy nhất, không bóng mờ, không gradient. Chữ và bảng luôn nằm trên khung trắng, không nằm trần trên nền trang. Danh sách là **một** khung `.tq-ds` với các dòng kẻ bên trong, cả dòng bấm được nhờ `.tq-phu-dong`; đừng bọc từng dòng thành khung riêng. Thứ có hình (khoá học, lớp, dự án) thì dùng thẻ `.tq-the`.

**Bề rộng trang.** Khai trong `handle` của route: `GON` cho trang một cột, mặc định cho trang có thẻ, `RONG` cho bảng và khu làm việc. Menu trên cố định; dưới 1024px menu chính nằm ở đáy.

**Lưới.** `.o-ly` ở một vùng trên mỗi màn, thường là lộ trình hoặc trạng thái trống. Không đặt sau đoạn văn hay code.

**Minh hoạ.** Vẽ trong `tools/ve-hinh.mjs` (khung 64×64), rồi chạy `pnpm ui:ve`. Màu phẳng, nét mượt, đầu nét tròn, không viền đen, không gradient; quả quýt và đồ vật dùng chung bảng màu. Hình chỉ cỡ 16px thì dùng quả trơn `quyt-nho.svg`, vì nét mặt không còn đọc được. Không emoji, không ảnh 3D hay ảnh sinh bằng AI.

**Chuyển động.** Ngắn, `ease-out`. Chỉ khi có nguyên nhân, dưới 400ms, một lần. Tôn trọng `prefers-reduced-motion`. Không tự phát âm thanh.

## Chỗ khác design.md

| design.md | ThayQuyt | Vì sao |
|---|---|---|
| Chữ trắng trên nút cam | Chữ `#17191C` | Trắng trên cam chỉ đạt khoảng 2.9:1, cần 4.5:1 |
| Chữ thân 0.95rem | 1rem, tiểu học 1.125rem | Trẻ em đọc lâu trên màn hình |
| Nhãn 0.72rem giãn chữ | Từ 0.8125rem, không giãn | Quá nhỏ; giãn chữ làm dấu tiếng Việt khó đọc |
| `#636870` cho chú thích | `#5C6169` | Đậm hơn một chút để dễ đọc trên nền xám |
| Nền xám, khung phẳng, chỉ một màu nhấn | Thêm màu theo khu, cạnh dưới dày, hoạ tiết nền mờ | Chủ dự án chê bản đầu "cơ bản, không có điểm nhấn" và chọn oj.cppro.vn làm mẫu tham khảo |
| Chỉ một màu nhấn | Thêm màu dữ liệu | Kết quả chấm và loại khối cần phân biệt; chúng không báo "bấm được" |

## Dấu hiệu "AI làm" cần tránh

| Thói quen | Thay bằng |
|---|---|
| Gradient tím-xanh, kính mờ, quầng sáng | Màu phẳng trong token |
| Ba thẻ bằng nhau: icon, tiêu đề, một câu | Kích thước theo tầm quan trọng, hoặc danh sách kẻ dòng |
| Nhãn nhỏ viên thuốc phía trên mọi tiêu đề | Bỏ, để tiêu đề tự nói |
| Bo góc to, bóng mềm, căn giữa | Ba nấc bo, cạnh dưới cứng thay cho bóng, căn trái |
| Thẻ có viền màu dày một cạnh | Chữ và icon trạng thái ngay trong dòng |
| "Khơi dậy đam mê", "Hành trình chinh phục" | Nói việc cụ thể: "Viết chương trình C++ đầu tiên" |
| Số liệu, lời khen, logo đối tác bịa | Dữ liệu thật hoặc không có mục đó |
| Ba ô số to đầu dashboard | Việc cần làm tiếp theo |
| Emoji, ngôi sao lấp lánh, pháo giấy mỗi lần bấm | Một nét mặt quả quýt đúng ngữ cảnh |

Cũng tránh trượt sang cực kia: bánh răng, robot, mạch điện rải khắp trang, hoặc nhạt như phần mềm văn phòng. Chất phòng thí nghiệm nằm ở cách phản hồi, đèn báo và số đo thật, không nằm ở đồ trang trí. Học sinh lớp 9 phải thấy đây là công cụ nghiêm túc có gu.

## Giới hạn không đánh đổi

- Tương phản chữ từ 4.5:1; vùng chạm từ 44px (tiểu học 56px); viền focus luôn thấy được.
- Trạng thái luôn có chữ đi kèm màu và hình.
- Chạy tốt từ 360px.
- Không tạo áp lực: chuỗi ngày luôn đi kèm kỷ lục, không báo "sắp mất chuỗi" hay gửi thư giục, không đồng hồ giả, không so sánh học sinh với bạn khác khi em chưa bật xếp hạng.
- Không lộ dữ liệu test ẩn trong thông báo lỗi. Không hiện họ tên, email, trường lớp nơi công khai.
