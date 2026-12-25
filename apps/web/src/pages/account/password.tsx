import { emailInputSchema, resetPasswordInputSchema } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { Link, useLocation } from "react-router";
import { api } from "../../lib/api.ts";
import { restoreSession } from "../../lib/session.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { AccountPage, FormFailure, PasswordField, tokenFromHash } from "./parts.tsx";

export function ForgotPasswordPage() {
  const { errors, failure, pending, status, onSubmit } = useSubmit({
    schema: emailInputSchema,
    send: api.forgotPassword,
  });
  if (status === "done") {
    return (
      <AccountPage title="Mở hộp thư">
        <p role="status">
          Nếu email này có tài khoản, thư đặt lại mật khẩu sẽ tới trong vài phút. Liên kết trong thư
          dùng được 30 phút.
        </p>
      </AccountPage>
    );
  }
  return (
    <AccountPage
      title="Quên mật khẩu"
      intro="Nhập email đã đăng ký để nhận liên kết đặt lại. Tài khoản do thầy cô cấp thì nhờ thầy cô cấp lại mật khẩu."
    >
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="grid gap-5">
        <TextField
          name="email"
          label="Email"
          type="email"
          autoComplete="username"
          error={errors.email}
        />
        {failure && <FormFailure>{failure.message}</FormFailure>}
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending ? "Đang gửi" : "Gửi liên kết"}
        </Button>
      </form>
    </AccountPage>
  );
}

export function ResetPasswordPage() {
  const token = tokenFromHash(useLocation().hash);
  const { errors, failure, pending, status, onSubmit } = useSubmit({
    schema: resetPasswordInputSchema,
    read: (values) => ({ ...values, token }),
    async send(input) {
      await api.resetPassword(input);
      // Mọi phiên cũ vừa bị thu hồi, kể cả phiên trên máy này.
      await restoreSession();
    },
  });

  if (status === "done") {
    return (
      <AccountPage title="Đã đổi mật khẩu">
        <p>Các máy đang đăng nhập đều đã được đăng xuất.</p>
        <p className="mt-6">
          <Link to="/dang-nhap">Đăng nhập bằng mật khẩu mới</Link>
        </p>
      </AccountPage>
    );
  }
  if (!token || errors.token || failure?.code === "TOKEN_INVALID") {
    return (
      <AccountPage title="Liên kết không dùng được">
        <p>Liên kết đã hết hạn, đã được dùng, hoặc bị chép thiếu.</p>
        <p className="mt-6">
          <Link to="/quen-mat-khau">Gửi liên kết mới</Link>
        </p>
      </AccountPage>
    );
  }
  return (
    <AccountPage title="Đặt mật khẩu mới">
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="grid gap-5">
        <PasswordField isNew label="Mật khẩu mới" error={errors.password} />
        {failure && <FormFailure>{failure.message}</FormFailure>}
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending ? "Đang lưu" : "Đổi mật khẩu"}
        </Button>
      </form>
    </AccountPage>
  );
}
