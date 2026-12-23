# Máy chấm trên máy phát triển (go-judge)

Dùng [go-judge](https://github.com/criyle/go-judge) trong Docker để thử nộp bài ngay trên máy cá nhân, không cần thuê máy ảo.

**Chỉ chạy code của chính mình.** Container cần `privileged`, nên một lỗ hổng trong sandbox có thể ảnh hưởng tới cả máy và database. Không mở cho học sinh nộp vào máy này. Khi có học sinh thật phải dùng máy ảo riêng, xem [ADR-012](../../docs/adr/ADR-012-co-lap-judge0.md).

## Bật máy chấm

1. Mở Docker Desktop.
2. Trong `.env`, đặt `JUDGE_ENGINE=go-judge` và một chuỗi ngẫu nhiên cho `GOJUDGE_AUTH_TOKEN`. Sinh chuỗi bằng lệnh:

   ```sh
   node -p "crypto.randomBytes(24).toString('hex')"
   ```

3. Chạy `pnpm judge:up`. Lần đầu mất vài phút để tải g++ và Python.
4. Chạy `pnpm dev:worker`. Log báo "Máy chấm sẵn sàng" là được.

Tắt bằng `pnpm judge:down`. Kiểm tra bằng `pnpm judge:prototype`: 12 mẫu phải khớp hết.

## Đã giới hạn những gì

- Cổng 5050 chỉ mở cho chính máy này và cần token.
- Container nằm mạng Docker riêng. Code được chấm không có mạng.
- Mỗi lượt chạy có user riêng, tối đa 64 tiến trình, thư mục ghi được tối đa 128 MB trong RAM.
- Không dựng được cgroup thì máy chấm không khởi động, tránh chạy mà không giới hạn được bộ nhớ.
- Output tối đa 4 MB mỗi luồng. In quá mức đó là RUNTIME_ERROR, in mãi không dừng là TIME_LIMIT.

## Nâng phiên bản

Đổi tag và digest trong `Dockerfile`, tag trong `compose.yml`, chạy `pnpm judge:up` rồi `pnpm judge:prototype`.
