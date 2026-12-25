import { changePasswordInputSchema } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { Link, useNavigate } from "react-router";
import { changePassword, useSession } from "../../lib/session.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { AccountPage, FormFailure, PasswordField } from "./parts.tsx";

/** Đổi mật khẩu. Tài khoản thầy cô vừa cấp thì phải qua trang này trước khi làm việc khác. */
export function NewPasswordPage() {
  const session = useSession();
  const navigate = useNavigate();
  const first = session.status === "user" && session.user.mustChangePassword;
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: changePasswordInputSchema,
    async send(input) {
      await changePassword(input);
      await navigate(first ? "/hoc" : "/ho-so", { replace: true });
    },
  });
  if (session.status !== "user") return null;
  const { user } = session;
  return (
    <AccountPage
      title={first ? `Chào ${user.displayName}` : "Đổi mật khẩu"}
      intro={
        first
          ? "Mật khẩu trên phiếu chỉ dùng được lần đầu. Em đặt mật khẩu của riêng mình rồi vào học nhé."
          : "Đổi xong thì các máy khác đang đăng nhập sẽ bị đăng xuất."
      }
    >
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="grid gap-5">
        {/* Để trình quản lý mật khẩu biết đang lưu cho tài khoản nào. */}
        <input
          type="text"
          autoComplete="username"
          value={user.username ?? user.email ?? ""}
          readOnly
          hidden
        />
        {!first && (
          <TextField
            name="currentPassword"
            label="Mật khẩu đang dùng"
            type="password"
            autoComplete="current-password"
            error={errors.currentPassword}
          />
        )}
        <PasswordField isNew label="Mật khẩu mới" error={errors.password} />
        {first && (
          <p className="text-muc-nhat">
            Tên của em sẽ hiện trên bảng xếp hạng và bảng điểm contest. Muốn dùng biệt danh hoặc ẩn
            đi thì vào Hồ sơ.
          </p>
        )}
        {failure && <FormFailure>{failure.message}</FormFailure>}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Đang lưu" : first ? "Lưu và vào học" : "Đổi mật khẩu"}
          </Button>
          {!first && (
            <Link to="/ho-so" className="inline-flex min-h-11 items-center">
              Thôi
            </Link>
          )}
        </div>
      </form>
    </AccountPage>
  );
}
