import { type EducationLevel, registerInputSchema } from "@thayquyt/contracts";
import { BookLabel, Button, TextField } from "@thayquyt/ui";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { api } from "../../lib/api.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { AccountPage, FormFailure, LevelField, PasswordField, ResendButton } from "./parts.tsx";

export function RegisterPage() {
  const { state, retry } = useLoad(api.educationLevels);
  const [email, setEmail] = useState("");

  if (email) {
    return (
      <AccountPage title="Mở hộp thư để xác minh">
        <p>
          Đã gửi thư tới <strong className="wrap-anywhere">{email}</strong>. Bấm liên kết trong thư
          trong vòng 24 giờ, sau đó đăng nhập.
        </p>
        <p className="mt-4 mb-6 text-muc-nhat">
          Không thấy thư? Xem mục thư rác trước, rồi hãy gửi lại.
        </p>
        <ResendButton email={email} />
      </AccountPage>
    );
  }
  if (state.status === "loading") {
    return (
      <p role="status" className="py-10 text-muc-nhat">
        Đang tải
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <AccountPage title="Tạo tài khoản">
        <div role="alert">
          <p className="mb-4">Chưa tải được trang đăng ký. Kiểm tra mạng rồi thử lại.</p>
          <Button variant="secondary" onClick={retry}>
            Tải lại
          </Button>
        </div>
      </AccountPage>
    );
  }
  return <RegisterForm levels={state.data} onSent={setEmail} />;
}

function RegisterForm({
  levels,
  onSent,
}: {
  levels: EducationLevel[];
  onSent: (email: string) => void;
}) {
  const [label, setLabel] = useState({ name: "", level: "" });
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: registerInputSchema,
    async send(input) {
      await api.register(input);
      onSent(input.email);
    },
  });

  function updateLabel(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const code = data.get("educationLevel");
    setLabel({
      name: String(data.get("displayName") ?? ""),
      level: levels.find((l) => l.code === code)?.name ?? "",
    });
  }

  return (
    <div className="grid items-start gap-x-16 lg:grid-cols-[28rem_18rem]">
      <AccountPage
        title="Tạo tài khoản"
        intro={
          <>
            Đã có tài khoản? <Link to="/dang-nhap">Đăng nhập</Link>
          </>
        }
      >
        <form
          noValidate
          onSubmit={(e) => void onSubmit(e)}
          onChange={updateLabel}
          className="grid gap-5"
        >
          <TextField
            name="displayName"
            label="Tên hiển thị"
            autoComplete="name"
            maxLength={50}
            hint="Thầy cô dùng tên này để nhận ra bạn trong lớp."
            error={errors.displayName}
          />
          <LevelField levels={levels} error={errors.educationLevel && "Chọn một cấp học"} />
          <TextField
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            hint="Để xác minh và lấy lại mật khẩu. Chưa có email riêng thì dùng email của bố mẹ."
            error={errors.email}
          />
          <PasswordField isNew error={errors.password} />
          {failure && <FormFailure>{failure.message}</FormFailure>}
          <Button type="submit" disabled={pending} className="justify-self-start">
            {pending ? "Đang tạo" : "Tạo tài khoản"}
          </Button>
        </form>
      </AccountPage>
      <div className="mt-14 hidden lg:block">
        <BookLabel {...label} />
      </div>
    </div>
  );
}
