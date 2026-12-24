import { loginInputSchema } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { Link, Navigate, useLocation } from "react-router";
import { login, useSession } from "../../lib/session.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { AccountPage, FormFailure, GoogleEntry, PasswordField, returnPath } from "./parts.tsx";

const CODE = {
  file: "mot_buoi_hoc.cpp",
  text: `while (conBo) {
  docDe();
  vietCode();
  nopBai();

  if (ketQua == "AC") {
    nghiTay();
    break;
  }
  timBo();
}`,
};

export function LoginPage() {
  const session = useSession();
  const { state } = useLocation();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: loginInputSchema,
    send: login,
  });

  if (session.status === "user") return <Navigate to={returnPath(state) ?? "/hoc"} replace />;

  return (
    <AccountPage
      title="Đăng nhập"
      code={CODE}
      intro={
        <>
          Chưa có tài khoản?{" "}
          <Link to="/dang-ky" state={state}>
            Tạo tài khoản
          </Link>
        </>
      }
    >
      <GoogleEntry from={returnPath(state)} />
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="grid gap-5">
        <TextField
          name="email"
          label="Email"
          type="email"
          autoComplete="username"
          error={errors.email}
        />
        <PasswordField error={errors.password} />
        {failure && <FormFailure>{failure.message}</FormFailure>}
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
