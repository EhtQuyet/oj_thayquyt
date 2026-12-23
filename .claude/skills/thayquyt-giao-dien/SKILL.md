---
name: thayquyt-giao-dien
description: Nền tảng thiết kế giao diện ThayQuyt (phong cách "Vở ô ly và lũ bọ") - màu, chữ, hình khối, minh hoạ, chuyển động, giọng văn, mức độ tinh nghịch theo cấp học. Đọc skill này TRƯỚC khi viết hoặc sửa bất kỳ component React, trang, CSS/Tailwind, icon, minh hoạ, thông báo hay câu chữ nào mà người dùng ThayQuyt nhìn thấy, kể cả khi yêu cầu chỉ nói "làm trang X", "thêm nút", "cho đẹp hơn", "bớt giống AI", "vui hơn cho học sinh".
---

# Giao diện ThayQuyt: Vở ô ly và lũ bọ

Mục tiêu: học sinh thấy vui và muốn làm tiếp, phụ huynh và giáo viên thấy đáng tin, không ai nhìn vào mà nghĩ "trang này AI làm".

Giao diện trông "AI" khi mọi quyết định đều là mặc định và có thể dán sang sản phẩm khác mà không ai nhận ra. Cách chữa không phải thêm trang trí, mà là lấy hình ảnh từ đúng thế giới của học sinh Việt Nam học lập trình.

## Ý tưởng gốc

1. **Quyển vở.** Giấy trắng kẻ ô ly xanh nhạt, mực xanh đen, bìa vở có gáy, nhãn vở, bút đỏ của thầy cô.
2. **Lũ bọ (bug).** Mỗi kiểu lỗi khi chấm bài là một con bọ có tính cách riêng. Kẻ gây rối là con bọ, không phải học sinh. Nhờ vậy ta được phép hài hước ngay lúc các em làm sai mà không chê các em.
3. **Ô lò cò.** Lộ trình bài học là dãy ô nhảy lò cò, viên sỏi nằm ở bài đang học.

4. **Chiếc máy chấm.** Điểm nhấn công nghệ của ThayQuyt: vùng tối `.tq-dem` có code tô màu, dòng đang chạy tô vàng, ô nhớ đổi giá trị, dãy đèn test, phiếu kết quả bằng giấy chạy ra từ khe máy.

Mỗi màn hình có **một** điểm nghịch chính, phần còn lại phải yên. Nhiều trò cùng lúc thì không trò nào vui, mà lại che mất việc học.

## Mức độ nghịch theo người dùng

Đặt `data-khoi` ở phần tử bao ngoài. Token tự đổi, không viết component riêng cho từng cấp.

| `data-khoi` | Dành cho | Tính cách | Chữ tiêu đề | Bọ |
|---|---|---|---|---|
| `tieu-hoc` | Tiểu học, Scratch | Nghịch nhất: hình lớn, ít chữ, một việc mỗi màn | Grandstander | Lớn, có mặt ở mọi kết quả |
| `thcs` (mặc định) | C++/Python, HSG | Nghịch ở kết quả chấm, lộ trình, trạng thái trống | Grandstander, chỉ tiêu đề trang | Vừa |
| `thpt` | Ôn thi, chương trình | Tập trung, dí dỏm trong câu chữ | Be Vietnam Pro | Nhỏ, chỉ ở kết quả |
| `nghe` | Giáo viên, admin | Gọn, dày dữ liệu | Be Vietnam Pro | Không |

**Trong phòng thi luôn tắt nghịch**, bất kể cấp học: không bọ, không câu đùa, không chuyển động ngoài đồng hồ. Dùng `data-khoi="nghe"` với cỡ chữ của cấp học. Lúc thi các em đang căng thẳng.

## Quy trình

1. Xác định người dùng, cấp học và **một việc chính** của màn hình. Nếu là cả màn hình, đọc thêm skill `thayquyt-man-hinh`.
2. Dùng token trong [assets/tokens.css](assets/tokens.css). Dự án chưa có thì chép vào `packages/ui` (hoặc chỗ tương đương) và nối Tailwind theo [references/thanh-phan.md](references/thanh-phan.md).
3. Mở [assets/mau.html](assets/mau.html) trong trình duyệt để thấy phong cách thật. Đây là mẫu tham chiếu về chất, không phải bố cục để sao chép.
4. Chốt trước khi dựng: điểm nghịch duy nhất của màn này là gì, và nó lấy từ đâu trong bốn ý tưởng gốc. Không trả lời được thì bỏ nó đi.
5. Dựng bằng nội dung thật (tên bài, đề, code tiếng Việt). Lorem ipsum che mất lỗi dấu và lỗi tràn chữ.
6. Câu chữ theo [references/giong-van.md](references/giong-van.md).
7. Soi lại bằng skill `thayquyt-soi-giao-dien`.

## Quy tắc hình ảnh

**Màu.** Nền trắng giấy, chữ mực xanh đen. Cam quýt chỉ dành cho hành động chính và vị trí hiện tại, mỗi vùng nhìn một nút cam. Chữ trên nền cam là mực, không phải trắng (trắng trên cam không đủ tương phản). Bút đỏ chỉ dành cho lỗi và lời phê. Màu này là đề xuất tạm: `docs/07_UI_UX_GUIDELINES.md` ghi màu thương hiệu chưa chốt, nên luôn gọi qua token để đổi một chỗ.

**Vùng máy (nền tối).** Dùng `.tq-dem` cho đầu trang, chân trang, máy chấm và bảng code; nội dung đọc vẫn trên giấy trắng. Lớp này đổi token nên component bên trong tự hợp nền. Tờ giấy nằm trong vùng tối thì thêm `.tq-giay`. Công nghệ phải là thứ chạy thật (code, bộ nhớ, test, thuật toán), không phải trang trí: không gradient, quầng sáng neon, lưới 3D, mưa ký tự, hình mạch điện.

**Chữ.** Be Vietnam Pro cho nội dung vì vẽ riêng cho dấu tiếng Việt. Grandstander cho tiêu đề. Mali (chữ viết tay) **chỉ** cho lời phê của người thật là giáo viên; dùng chỗ khác thì mất ý nghĩa. JetBrains Mono cho code. Tiêu đề cần `line-height` từ 1.2 để dấu như "Ễ", "Ộ" không chạm dòng trên. Không viết hoa toàn bộ và không giãn chữ, dấu tiếng Việt sẽ rất khó đọc.

**Hình khối.** Bìa vở: gáy trái góc vuông, mép phải bo (`--bo-bia`). Dành cho thứ thật sự là "quyển": khoá học, bài tập, đề thi. Danh sách thì dùng dòng kẻ, đừng bọc từng dòng vào thẻ. Khối phẳng, viền mực mảnh; bóng chỉ cho thứ thật sự nổi (menu, hộp thoại).

**Ô ly.** Dùng lớp `.o-ly` ở một vùng trên mỗi màn, thường là nơi học sinh "viết": vùng nháp, lộ trình, trạng thái trống. Không đặt sau tiêu đề, đoạn văn hay code: dòng kẻ cắt ngang dấu tiếng Việt rất khó đọc.

**Minh hoạ.** Dùng bộ bọ trong [assets/bo/](assets/bo/). Vẽ thêm thì theo cùng luật: khung 96×96, nét mực `#1B2440` dày 3, đầu nét tròn, mảng phẳng, tối đa 3 màu trong bảng, mắt là hai chấm. Không dùng emoji làm icon, không trộn ảnh 3D hay ảnh sinh bằng AI. Icon giao diện dùng một bộ nét duy nhất, và chỉ khi nó giúp nhận ra nhanh hơn chữ.

**Chuyển động.** Chỉ khi có nguyên nhân: con bọ ló ra khi có kết quả, viên sỏi nhảy khi xong bài. Dưới 400ms, một lần, không lặp vô hạn. Tôn trọng `prefers-reduced-motion`. Không hiện dần từng khối khi cuộn. Không tự phát âm thanh.

## Dấu hiệu "AI làm" cần tránh

| Thói quen | Thay bằng |
|---|---|
| Gradient tím-xanh, kính mờ, quầng sáng | Màu phẳng trong token |
| Ba thẻ bằng nhau: icon, tiêu đề, một câu | Kích thước theo tầm quan trọng, hoặc danh sách kẻ dòng |
| Nhãn nhỏ viên thuốc phía trên mọi tiêu đề | Bỏ, để tiêu đề tự nói |
| Mọi thứ bo góc lớn, bóng mềm, căn giữa | Bìa vở cho "quyển", dòng kẻ cho danh sách, căn trái |
| Thẻ có viền màu dày một cạnh | Chữ và icon trạng thái ngay trong dòng |
| "Khơi dậy đam mê", "Hành trình chinh phục" | Nói việc cụ thể: "Viết chương trình C++ đầu tiên" |
| Số liệu, lời khen, logo đối tác bịa | Dữ liệu thật hoặc không có mục đó |
| Ba ô số to đầu dashboard | Việc cần làm tiếp theo |
| Emoji, ngôi sao lấp lánh, pháo giấy mỗi lần bấm | Một con bọ đúng ngữ cảnh |

Cũng tránh trượt sang cực kia: viền đen dày kèm bóng lệch cứng, chữ xiêu vẹo khắp nơi là một khuôn mẫu khác, và học sinh lớp 9 sẽ thấy mình bị coi như trẻ mẫu giáo.

## Giới hạn không đánh đổi

- Tương phản chữ từ 4.5:1; vùng chạm từ 44px (tiểu học 56px); viền focus luôn thấy được.
- Trạng thái luôn có chữ đi kèm màu và hình.
- Chạy tốt từ 360px.
- Không tạo áp lực: không chuỗi ngày bị "đứt", không đồng hồ giả, không so sánh học sinh với bạn khác khi em chưa bật xếp hạng.
- Không lộ dữ liệu test ẩn trong thông báo lỗi. Không hiện họ tên, email, trường lớp nơi công khai.
