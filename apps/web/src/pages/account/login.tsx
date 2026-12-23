import { loginInputSchema } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { login, useSession } from "../../lib/session.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { AccountPage, FormFailure, PasswordField, ResendButton } from "./parts.tsx";

export function LoginPage() {
  const session = useSession();
  // Do RequireUser đặt, không lấy từ URL, nên không dẫn được sang trang ngoài.
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/ho-so";
  const [email, setEmail] = useState("");
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: loginInputSchema,
    async send(input) {
      setEmail(input.email);
      await login(input);
    },
  });

  if (session.status === "user") return <Navigate to={from} replace />;

  return (
    <AccountPage
      title="Đăng nhập"
      intro={
        <>
          Chưa có tài khoản? <Link to="/dang-ky">Tạo tài khoản</Link>
        </>
      }
    >
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="grid gap-5">
        <TextField
          name="email"
          label="Email"
          type="email"
          autoComplete="username"
          error={errors.email}
        />
        <PasswordField error={errors.password} />
        {failure?.code === "EMAIL_NOT_VERIFIED" ? (
          <div className="grid justify-items-start gap-3">
            <FormFailure>Email chưa được xác minh. Bấm liên kết trong thư đã gửi.</FormFailure>
            <ResendButton key={email} email={email} />
          </div>
        ) : (
          failure && <FormFailure>{failure.message}</FormFailure>
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Đang vào" : "Đăng nhập"}
          </Button>
          <Link to="/quen-mat-khau" className="inline-flex min-h-11 items-center">
            Quên mật khẩu
          </Link>
        </div>
      </form>
    </AccountPage>
  );
}
