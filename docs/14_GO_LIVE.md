# 14. Đưa ThayQuyt lên mạng: cần mua gì, cần làm gì

Viết ngày 01/01/2027. Giá trong tài liệu lấy từ trang của nhà cung cấp vào ngày đó, trừ chỗ ghi khác; xem lại trước khi trả tiền. Cách vận hành sau khi đã chạy nằm ở [tài liệu 12](12_OPERATIONS_RUNBOOK.md).

## 1. Tóm tắt

- **Phải mua ba thứ:** một tên miền, một máy chủ chính, một máy chấm bài riêng. Các dịch vụ còn lại bắt đầu bằng gói miễn phí.
- **Tiền:** khoảng **6,5 triệu đồng cho năm đầu** nếu mua lúc đang giảm giá, 9,8 triệu nếu theo giá gốc, chưa gồm bot hỏi đáp và luật sư. Thuê thử 3 tháng trước thì cần khoảng **2,4 triệu**.
- **Việc chặn đường lớn nhất không phải kỹ thuật:** chưa có điều khoản, chính sách quyền riêng tư và cách lấy sự đồng ý của phụ huynh. Xong phần này mới được mở cho học sinh thật.
- **Nên mở hai đợt:** chạy kín với một hai lớp của thầy, ổn rồi mới mở đăng ký cho mọi người.

## 2. Những thứ cần thuê, mua

### 2.1 Bắt buộc

| Thứ | Cần loại nào | Gói ví dụ | Giá |
|---|---|---|--:|
| Tên miền | `.vn`, một tên là đủ. Tên phụ cho kho tệp (`tep.`) tạo miễn phí | Vietnix | 560.000đ năm đầu, 471.000đ mỗi năm sau, đã gồm VAT |
| Máy chủ chính | Linux, 4 nhân, 8 GB RAM, 55 GB SSD, đặt ở Việt Nam | AZDIGI Tăng Tốc 5 | 449.000đ/tháng, kỳ đầu đang giảm còn 291.900đ |
| Máy chấm bài | Linux, 2 nhân, 2 GB RAM, 25 GB SSD, **máy riêng**, ảo hoá KVM | AZDIGI Tăng Tốc 3 | 249.000đ/tháng, kỳ đầu đang giảm còn 161.900đ |

- Giá máy là giá khi trả 12 tháng, chưa VAT. Trả 3 tháng thì giá gốc là 539.000đ và 299.000đ, đang giảm còn 350.400đ và 194.400đ.
- [Bộ triển khai](../infra/trien-khai/README.md) đề xuất ổ 80 GB. Chọn 55 GB vì dữ liệu hiện rất nhỏ: database khoảng 19 MB, kho tệp 4,4 MB. Có cảnh báo khi ổ đầy quá 80%.
- Cấu hình máy chấm là ước lượng cho 2 bài chấm cùng lúc, các bài khác xếp hàng. Phải đo lại khi có máy.
- Gói này chạy trên một máy vật lý, không có sao lưu hằng tuần như gói đắt hơn. Vì vậy **phải chép được bản sao lưu ra nơi khác** trước khi có học sinh thật (mục 6).
- Máy chấm phải tách riêng vì nó chạy code do học sinh gửi lên. Ai đó phá được máy chấm thì cũng không chạm tới dữ liệu học sinh ([ADR-012](adr/ADR-012-co-lap-judge0.md)).
- `.edu.vn` dành cho tổ chức giáo dục. Thầy đứng tên cá nhân thì chọn `.vn`.
- AZDIGI và Vietnix chỉ là ví dụ vì công khai giá đúng cấu hình cần; chưa dùng thử bên nào. Tino có gói 8 nhân, 8 GB, 160 GB giá gốc 1.790.000đ/tháng, hoàn tiền trong 30 ngày.

### 2.2 Bắt đầu miễn phí, trả tiền khi lớn lên

| Thứ | Để làm gì | Gói miễn phí | Khi nào phải trả |
|---|---|---|---|
| Gửi email (Brevo) | Đặt lại mật khẩu, thông báo lớp | 300 thư mỗi ngày | Nhiều lớp dùng thông báo qua thư: từ 9 USD/tháng |
| Nơi cất bản sao lưu (Cloudflare R2) | Hỏng máy chủ vẫn còn dữ liệu | 10 GB | Quá 10 GB: 0,0185 USD mỗi GB mỗi tháng |
| Báo khi trang chết (UptimeRobot) | Gửi thư khi trang không vào được | 50 địa chỉ, kiểm tra 5 phút một lần | Chưa cần |
| Đăng nhập Google | Học sinh vào bằng Gmail | Có | Chưa cần |
| Chứng chỉ HTTPS | Ổ khoá trên trình duyệt | Có, máy chủ tự xin và gia hạn | Không |

Gmail cá nhân cũng gửi được khoảng 500 thư mỗi ngày, đủ cho lúc chạy thử. Khi mở công khai nên gửi từ tên miền riêng để thư ít bị vào hòm rác.

### 2.3 Bot hỏi đáp và AI soạn nháp

Trả theo lượng dùng qua OpenRouter. Ước lượng: 100 em, mỗi em 5 câu một ngày, tốn khoảng 3 tới 8 USD mỗi tháng với model đang dùng. Con số này tính từ giá niêm yết và độ dài câu hỏi giả định, chưa đo thật. Nên **đặt trần 10 USD mỗi tháng** ngay trên khoá OpenRouter; hết tiền thì bot nghỉ, các phần khác vẫn chạy.

### 2.4 Nên có thêm

- **Tư vấn pháp lý** một lần trước khi mở công khai (mục 4). Chưa có báo giá.
- **Đăng ký nhãn hiệu** nếu thầy muốn giữ thương hiệu Thầy Quýt. Không chặn việc mở trang.

## 3. Tổng tiền

Đã cộng 10% VAT cho máy chủ để dự trù, mức thật xem trên hoá đơn. Chưa gồm bot và luật sư.

| Phương án | Máy chính | Máy chấm | Năm đầu, giá gốc |
|---|---|---|--:|
| **Đề xuất** | 4 nhân, 8 GB, 55 GB (449.000đ/tháng) | 2 nhân, 2 GB (249.000đ/tháng) | **khoảng 9,8 triệu** |
| Chấm nhiều hơn | như trên | 4 nhân, 4 GB (339.000đ/tháng) | khoảng 11 triệu |
| An toàn phần cứng hơn | 4 nhân, 8 GB, 80 GB, dữ liệu lưu ba bản (790.000đ/tháng) | 4 nhân, 4 GB (339.000đ/tháng) | khoảng 15,5 triệu |
| Nhiều trường dùng | 6 nhân, 12 GB, 120 GB (1.190.000đ/tháng) | 4 nhân, 8 GB (449.000đ/tháng) | khoảng 22,2 triệu |

- Phương án đề xuất mua lúc đang giảm 35% thì năm đầu còn **khoảng 6,5 triệu**. Các năm sau khoảng 9,7 triệu.
- **Không gộp hai máy làm một.** Chỉ đỡ 249.000đ mỗi tháng, mà mã độc thoát ra được thì chạm tới dữ liệu học sinh.
- **Không hạ máy chính xuống 4 GB RAM.** Chỉ đỡ 110.000đ mỗi tháng, mà dễ thiếu bộ nhớ khi cài bản mới.
- Chuyển sang phương án lớn hơn khi ổ đĩa đầy quá 80%, hoặc học sinh phải chờ chấm lâu. Trước kỳ thi đông thì nâng máy chấm trước. Hỏi nhà cung cấp có cho hạ gói xuống lại không.
- **Đừng trả cả năm ngay.** Thuê 3 tháng để thử: hai máy khoảng 1,8 triệu đã gồm VAT, cộng tên miền là khoảng 2,4 triệu (giá gốc khoảng 3,3 triệu). Theo AZDIGI, gói này được hoàn tiền trong 30 ngày đầu. Ổn rồi mới trả 12 tháng, lúc đó khuyến mãi có thể đã hết.
- Xem kỹ **giá gia hạn**. Hết kỳ đầu, giá trở về giá gốc.
- Trên máy cá nhân, một bản API chịu được 450 người cùng lúc ([tài liệu 12, mục 8](12_OPERATIONS_RUNBOOK.md)). Máy chủ thuê sẽ khác, phải đo lại.

## 4. Pháp lý: phải xong trước khi có học sinh thật

Phần này tóm tắt để thầy biết cần hỏi gì, **không thay cho luật sư**.

**Dữ liệu của học sinh.** Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 có hiệu lực từ 01/01/2026.

- Cha mẹ hoặc người giám hộ thay mặt trẻ thực hiện các quyền về dữ liệu. Muốn công bố thông tin đời sống riêng tư, bí mật cá nhân của trẻ từ đủ 7 tuổi thì cần cả trẻ và người đại diện đồng ý.
- Sự đồng ý phải rõ từng mục đích, không tích sẵn, và phải lưu lại để chứng minh được.
- Hộ kinh doanh và doanh nghiệp siêu nhỏ được miễn lập hồ sơ đánh giá tác động, trừ khi xử lý dữ liệu nhạy cảm hoặc dữ liệu của số lượng lớn người.

**Loại trang.** Nghị định 147/2024/NĐ-CP xếp trang cung cấp dịch vụ giáo dục vào nhóm chuyên ngành, không phải xin giấy phép. Tuy vậy trang có bình luận và bảng tin, nên cần hỏi xem có bị coi là mạng xã hội hay trang tổng hợp không.

**Câu cần hỏi luật sư:**

1. Thầy đứng tên cá nhân, hộ kinh doanh hay công ty thì hợp nhất?
2. Lấy đồng ý của phụ huynh bằng cách nào thì đủ: phiếu giấy qua nhà trường, hay xác nhận qua email?
3. Bảng xếp hạng đang mặc định hiện tên. Với trẻ em có phải tắt mặc định không?
4. Bot gửi câu hỏi ra máy chủ nước ngoài, bản sao lưu có thể nằm ở Cloudflare. Có phải làm hồ sơ chuyển dữ liệu ra nước ngoài không?
5. Bình luận và bảng tin có cần thủ tục gì không?
6. Lộ dữ liệu thì báo ai, trong bao lâu?
7. Sau này thu phí thì thêm nghĩa vụ gì?

## 5. Việc của thầy

Những việc này cần tên, tiền hoặc quyết định của thầy nên em không làm thay được.

**Quyết định**

- [ ] Tên miền.
- [ ] Ai đứng tên: cá nhân, hộ kinh doanh hay công ty.
- [ ] Lớp nào chạy thử trước, khoảng bao nhiêu em.
- [ ] Ai trực khi trang hỏng, và ai được quyền quyết định khi lộ dữ liệu.

**Mở tài khoản và mua** (bật xác minh hai bước ở mọi nơi)

- [ ] Mua tên miền, đặt tự gia hạn.
- [ ] Thuê hai máy chủ. Hỏi trước nhà cung cấp: máy chấm có phải KVM không, có được sửa tham số khởi động không, hai máy có mạng riêng nối nhau không.
- [ ] Brevo, hoặc mật khẩu ứng dụng của Gmail.
- [ ] Cloudflare R2, UptimeRobot.
- [ ] Google Cloud, để lấy khoá đăng nhập Google ([tài liệu 12, mục 3.2](12_OPERATIONS_RUNBOOK.md)).
- [ ] Khoá OpenRouter mới cho bản chạy thật, đặt trần tiền.

**Không gửi mật khẩu hay khoá qua khung chat.** Thầy tự điền vào tệp `.env` trên máy chủ, em chỉ chỗ cần điền.

**Nội dung**

- [ ] Duyệt câu hỏi của 10 chương Hành trình rồi mở từng chương.
- [ ] Đọc lại nội dung ôn thi tốt nghiệp môn Tin, các câu Toán và phần chứng minh hình.
- [ ] Chọn khoá, bài nào lên bản thật, bài nào để lại.
- [ ] Kiểm tra quyền sử dụng của ảnh, tài liệu và đề lấy từ nơi khác.

Ảnh thú cưng và nhạc game còn thiếu không chặn việc mở trang, vì đang có hình tạm.

## 6. Việc của em

Đã có sẵn: lệnh triển khai, quay lui, sao lưu mỗi đêm có mã hoá, diễn tập khôi phục và cảnh báo qua email. Tất cả mới thử trên máy cá nhân.

**Phải viết thêm trước khi có học sinh thật**

- [ ] Trang Điều khoản, Quyền riêng tư, Quy tắc cộng đồng. Em soạn nháp, thầy và luật sư duyệt.
- [ ] Bước đồng ý khi đăng ký và khi giáo viên tạo tài khoản cho lớp, có lưu thời điểm và phiên bản. Hiện trang đăng ký chưa hỏi tuổi, chưa hỏi phụ huynh.
- [ ] Nút báo cáo bình luận xấu.
- [ ] Tự động chép bản sao lưu và kho tệp sang nơi khác. Hiện bản sao lưu nằm cùng máy với dữ liệu, mất máy là mất cả hai.
- [ ] Cách chuyển nội dung sang bản thật. Khoá học, bài tập, câu hỏi và ải game hiện chỉ nằm trong máy của thầy; cài mới thì trang sẽ trống. Khi chuyển phải bỏ các tài khoản mẫu, tài khoản thử và bài nộp thử.

**Làm khi có máy chủ**

- [ ] Khoá máy: chỉ mở cổng 80, 443, SSH; đăng nhập SSH bằng khoá; tự cập nhật bản vá.
- [ ] Cài hệ thống, HTTPS, email, Google, cảnh báo.
- [ ] Dựng máy chấm, mã hoá đường nối với máy chính, chặn máy chấm ra Internet.
- [ ] Thử mã phá hoại theo [tài liệu 11](11_THREAT_MODEL_JUDGE0.md), đo tải, khôi phục thử từ bản sao lưu.

### Lưu ý về Judge0

Bản phát hành mới nhất của Judge0 là 1.13.1, từ tháng 4/2024. Bản này được khuyên chạy trên Ubuntu 22.04 kèm một thay đổi ở tham số khởi động. Ubuntu 22.04 hết hỗ trợ bảo mật tiêu chuẩn vào **tháng 5/2027**; sau đó cần Ubuntu Pro, miễn phí cho cá nhân tới 5 máy.

Máy chấm 2 GB RAM hợp với **go-judge**, bộ đang chấm trên máy thầy: lúc nghỉ chỉ dùng khoảng 40 MB và đã khớp 12/12 mẫu. Judge0 chạy kèm database và hàng đợi riêng nên có thể chật. Em đề xuất thử go-judge trước, đo trên máy thật rồi mới chốt; nếu chọn Judge0 thì nhiều khả năng cần máy 4 GB. Dùng go-judge vẫn phải ở máy riêng, và cần sửa cấu hình triển khai vì bộ hiện tại chỉ nhận Judge0.

## 7. Thứ tự thực hiện

| Bước | Làm gì | Ai | Xong khi |
|---|---|---|---|
| 1 | Chốt tên miền, người đứng tên; gặp luật sư | Thầy | Có câu trả lời cho mục 4 |
| 2 | Viết trang pháp lý, bước đồng ý, sao lưu ra ngoài, chuyển nội dung | Em | Chạy được trên máy thầy |
| 3 | Mua tên miền, thuê hai máy 3 tháng, mở tài khoản | Thầy | Em vào được máy, tên miền trỏ đúng |
| 4 | Cài máy chính, email, sao lưu, cảnh báo | Em | Vào được bằng HTTPS; tắt thử thì có thư báo |
| 5 | Dựng và thử máy chấm | Em | Mã phá hoại bị chặn; C++ và Python chấm đúng |
| 6 | Chuyển nội dung, duyệt nội dung | Cả hai | Không còn tài khoản mẫu; thầy duyệt xong |
| 7 | Đo tải, khôi phục thử | Em | Đạt mức người dùng dự kiến; khôi phục khớp số dòng |
| 8 | **Chạy kín** 2 tới 4 tuần với một hai lớp, đã có đồng ý của phụ huynh | Thầy | Không mất bài, không lỗi nặng |
| 9 | **Mở đăng ký** cho mọi người | Cả hai | Qua hết mục 8 |

Bước 1 và 2 làm song song được. Chưa nên thuê máy trước khi xong bước 2, để khỏi trả tiền cho máy nằm không.

## 8. Kiểm tra trước khi mở công khai

- [ ] Luật sư đã xem điều khoản, quyền riêng tư và cách lấy đồng ý.
- [ ] Đăng ký, quên mật khẩu, đăng nhập Google chạy thật bằng email ngoài.
- [ ] Nộp C++, Python và Scratch đều có kết quả.
- [ ] Không còn tài khoản mẫu, khoá mẫu hay dữ liệu thử.
- [ ] Khoá sao lưu cất ở hai nơi ngoài máy chủ. **Mất khoá là mất mọi bản sao lưu.**
- [ ] Đã khôi phục thành công một bản sao lưu lấy từ nơi cất bên ngoài.
- [ ] Tắt máy chủ thì điện thoại thầy nhận được thư báo.
- [ ] Quay lui về bản trước chạy được.
- [ ] Xem trên điện thoại và máy tính phòng máy của trường; mạng trường không chặn trang.
- [ ] Các chỗ TBD ở [tài liệu 12, mục 1](12_OPERATIONS_RUNBOOK.md) đã điền.

**Ngày mở:** chọn ngày thường, tránh tối và tránh sát kỳ thi. Sao lưu trước, bật `REGISTRATION_ENABLED`, thử một tài khoản mới, rồi mới báo cho phụ huynh. Trong 24 giờ đầu không đưa tính năng mới lên.

## 9. Sau khi mở

| Nhịp | Thầy | Em, khi thầy gọi |
|---|---|---|
| Hằng ngày | Đọc thư cảnh báo, trả lời phụ huynh | Sửa lỗi gấp |
| Hằng tuần | Xem bình luận, bài chấm lỗi | Đưa bản mới lên ngoài giờ học |
| Hằng tháng | Xem tiền bot và dung lượng | Khôi phục thử, cập nhật bản vá |
| Hằng năm | Gia hạn tên miền, máy chủ | Xem lại cấu hình có còn vừa |

Em không tự theo dõi trang được. Cảnh báo gửi về thầy, thầy nhắn thì em mới vào xem.

## 10. Nguồn

Xem ngày 01/01/2027.

- Máy chủ: [AZDIGI Platinum Cloud Server](https://azdigi.com/platinum-cloud-server), [AZDIGI X-Platinum VPS](https://azdigi.com/x-platinum-vps), [Tino VPS](https://tino.vn/vps-gia-re)
- Tên miền: [Vietnix](https://vietnix.vn/bang-gia-ten-mien/)
- Dịch vụ: [Brevo](https://www.brevo.com/pricing/), [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/), [UptimeRobot](https://uptimerobot.com/pricing/), [OpenRouter](https://openrouter.ai/openai/gpt-oss-120b)
- Máy chấm: [Judge0](https://github.com/judge0/judge0/releases), [vòng đời Ubuntu](https://ubuntu.com/about/release-cycle)
- Pháp lý: [Báo Chính phủ về dữ liệu của trẻ em](https://xaydungchinhsach.chinhphu.vn/quy-dinh-bao-ve-du-lieu-ca-nhan-cua-tre-em-nguoi-bi-mat-hoac-han-che-nang-luc-hanh-vi-dan-su-119250725165056743.htm), [LuatVietnam về đánh giá tác động](https://luatvietnam.vn/linh-vuc-khac/doanh-nghiep-nao-khong-phai-danh-gia-tac-dong-xu-ly-du-lieu-ca-nhan-883-106494-article.html), [LuatVietnam về loại trang không phải xin phép](https://luatvietnam.vn/linh-vuc-khac/co-nhung-loai-trang-thong-tin-dien-tu-nao-loai-trang-nao-khong-can-cap-phep-883-100184-article.html), [NEX EDU về sự đồng ý hợp lệ](https://nex.edu.vn/tin-tuc/luat-bao-ve-du-lieu-ca-nhan-trung-tam-giao-duc)
