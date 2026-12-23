# Thành phần

## Cài đặt

Tự lưu font, không gọi Google Fonts lúc chạy: tránh gửi địa chỉ IP của trẻ em sang bên thứ ba và không cần mở CSP.

```bash
pnpm add @fontsource/be-vietnam-pro @fontsource-variable/grandstander @fontsource/mali @fontsource-variable/jetbrains-mono
```

Bản `-variable` đăng ký tên có đuôi (`"Grandstander Variable"`, `"JetBrains Mono Variable"`): thêm tên đó vào đầu `--font-tieu-de` và `--font-code`. Chỉ import độ đậm thật sự dùng.

Nối vào Tailwind v4 (v3 thì khai báo tương đương trong `theme.extend`):

```css
@import "tailwindcss";
@import "./tokens.css";
@theme inline {
  --color-*: initial;            /* bỏ bảng màu mặc định để không ai lỡ tay dùng indigo-500 */
  --color-giay: var(--giay);     --color-nen: var(--nen);
  --color-ke: var(--ke);         --color-vien: var(--vien);
  --color-muc: var(--muc);       --color-muc-nhat: var(--muc-nhat);
  --color-quyt: var(--quyt);     --color-quyt-dam: var(--quyt-dam);
  --color-la: var(--la);         --color-but-do: var(--but-do);
  --color-troi: var(--troi);     --color-nang: var(--nang);
  --font-doc: var(--font-chu);   --font-ma: var(--font-code);   /* tên khác token để không tự tham chiếu */
}
```

Dùng thư viện headless (Radix, React Aria...) cho Dialog, Select, Tabs để có sẵn bàn phím và trình đọc màn hình, rồi khoác token lên. Đừng giữ giao diện mặc định của shadcn: đó là lý do lớn khiến nhiều trang giống hệt nhau.

## Nút

- **Chính**: nền `--quyt`, chữ `--muc`, đậm 600, cao `--cham`. Một nút mỗi vùng nhìn.
- **Phụ**: nền giấy, viền 1.5px `--vien`, chữ mực.
- **Nhẹ**: chữ `--troi`, gạch chân khi rê chuột.
- **Xoá**: viền và chữ `--but-do`; chỉ tô nền đỏ trong hộp thoại xác nhận.
- Bấm thì lún 1px. Đang gửi thì giữ nguyên chiều rộng, đổi chữ ("Đang nộp"), khoá nút để không nộp hai lần.
- Nhãn là động từ và việc: "Nộp bài", không phải "Gửi" hay "OK".

## Kết quả chấm

Con bọ, tên tiếng Việt, mã viết tắt, một câu gợi ý bước tiếp theo. Mã viết tắt giữ lại vì các em sẽ gặp ở mọi OJ khác.

| Verdict (`docs/05`) | Hình | Tên hiển thị | Mã |
|---|---|---|---|
| ACCEPTED | `bat-duoc.svg` | Đúng hết rồi | AC |
| WRONG_ANSWER | `bo-lac.svg` | Chưa khớp đáp án | WA |
| TIME_LIMIT | `oc-sen.svg` | Chạy quá lâu | TLE |
| MEMORY_LIMIT | `bo-beo.svg` | Tốn bộ nhớ quá | MLE |
| RUNTIME_ERROR | `bo-te.svg` | Đang chạy thì ngã | RE |
| COMPILATION_ERROR | `bo-gam.svg` | Chưa dịch được | CE |
| QUEUED, DISPATCHED, RUNNING | `bo-cho.svg` | Đang chờ chấm / Đang chấm | |
| SYSTEM_ERROR | `rut-dien.svg` | Máy chấm trục trặc | |

- Đang chờ thì không dùng màu đỏ. SYSTEM_ERROR phải nói rõ "không phải lỗi của em, bài vẫn được giữ".
- Bọ đi kèm chữ thì `alt=""` vì chữ đã nói đủ. Vùng kết quả đặt `aria-live="polite"`.
- Danh sách nhiều bài nộp: chỉ chữ và chấm màu, không lặp 20 con bọ.

## Bìa vở (khoá học)

Khối màu phẳng, `border-radius: var(--bo-bia)`, dải gáy đậm bên trái rộng 14px thuộc chính bìa, nhãn vở trắng chứa tên khoá, số bài và cấp học. Mỗi môn một màu bìa cố định để nhớ bằng mắt. Tên khoá dài thì xuống dòng, không cắt.

## Ô lò cò (lộ trình)

`<ol>` các liên kết, mỗi bài một ô vuông có số. Bài lý thuyết là ô đơn, cặp bài luyện đi cùng nhau là ô đôi, nên hình dạng phản ánh đúng cấu trúc chương chứ không phải trang trí. Đã xong: nền `--la`, chữ trắng, dấu tích. Đang học: nền `--quyt`, viên sỏi. Chưa học: nền giấy. Khoá: viền đứt, kèm lý do. Tên bài đang học viết đầy đủ bên cạnh; các ô khác có `aria-label` gồm tên và trạng thái. Trên điện thoại cho xuống hàng, không bắt cuộn ngang.

## Danh sách và bảng

Dòng kẻ `--ke`, không bọc thẻ từng dòng. Số căn phải, `font-variant-numeric: tabular-nums`. Ngày giờ viết kiểu Việt Nam: "20:00 thứ Sáu, 25/12". Màn hẹp thì chuyển thành dòng hai tầng, không thu nhỏ chữ.

## Lời phê

Chữ Mali màu `--but-do`, kèm tên giáo viên. Chỉ hiển thị nội dung giáo viên thật sự viết, không tự sinh.

## Ba trạng thái hay bị quên

- **Trống**: nói chỗ này sẽ có gì và một nút để bắt đầu. Đây là chỗ hợp để nghịch.
- **Lỗi**: chuyện gì xảy ra, dữ liệu còn không, làm gì tiếp.
- **Đang tải**: khung xương đúng hình dạng nội dung, chỉ hiện sau 300ms để tránh nháy.
