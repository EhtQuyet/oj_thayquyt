import { tokenInputSchema } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { Link, useLocation } from "react-router";
import { api } from "../../lib/api.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { AccountPage, FormFailure, tokenFromHash } from "./parts.tsx";

/** Cần một lần bấm: nhiều hộp thư tự mở liên kết để quét, và sẽ dùng mất token nếu xác minh ngay. */
export function VerifyEmailPage() {
  const token = tokenFromHash(useLocation().hash);
  const { errors, failure, pending, status, onSubmit } = useSubmit({
    schema: tokenInputSchema,
    read: () => ({ token }),
    send: api.verifyEmail,
  });

  if (status === "done") {
    return (
      <AccountPage title="Email đã được xác minh">
        <Link to="/dang-nhap">Đăng nhập để bắt đầu</Link>
      </AccountPage>
    );
  }
  if (!token || errors.token || failure?.code === "TOKEN_INVALID") {
    return (
      <AccountPage title="Liên kết không dùng được">
        <p>
          Liên kết đã hết hạn, đã được dùng, hoặc bị chép thiếu. Thử{" "}
          <Link to="/dang-nhap">đăng nhập</Link>: nếu email chưa xác minh, ở đó có nút gửi lại thư.
        </p>
      </AccountPage>
    );
  }
  return (
    <AccountPage title="Xác minh email">
      <form onSubmit={(e) => void onSubmit(e)} className="grid gap-5">
        <p>Bấm nút dưới đây để xác nhận email này là của bạn.</p>
        {failure && <FormFailure>{failure.message}</FormFailure>}
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending ? "Đang xác minh" : "Xác minh email"}
        </Button>
      </form>
    </AccountPage>
  );
}
