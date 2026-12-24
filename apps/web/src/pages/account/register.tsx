import { type EducationLevel, registerInputSchema } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { type FormEvent, useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { api } from "../../lib/api.ts";
import { register, useSession } from "../../lib/session.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import {
  AccountPage,
  FormFailure,
  GoogleEntry,
  LevelField,
  PasswordField,
  returnPath,
} from "./parts.tsx";

export function RegisterPage() {
  const session = useSession();
  const location = useLocation();
  const { state, retry } = useLoad(api.educationLevels);

  if (session.status === "user")
    return <Navigate to={returnPath(location.state) ?? "/ho-so"} replace />;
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
  return <RegisterForm levels={state.data} />;
}

/** Khai báo C++ tự điền theo điều học sinh đang gõ. */
const studentCode = (name: string, level: string) => `struct HocSinh {
  string ten = "${name.replaceAll('"', "'")}";
  string capHoc = "${level}";
  int baiDaNop = 0;
  int boDaBat = 0;
};`;

function RegisterForm({ levels }: { levels: EducationLevel[] }) {
  const { state } = useLocation();
  const [typed, setTyped] = useState({ name: "", level: "" });
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: registerInputSchema,
    send: register,
  });

  function mirror(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const code = data.get("educationLevel");
    setTyped({
      name: String(data.get("displayName") ?? ""),
      level: levels.find((l) => l.code === code)?.name ?? "",
    });
  }

  return (
    <AccountPage
      title="Tạo tài khoản"
      code={{ file: "hoc_sinh.cpp", text: studentCode(typed.name, typed.level) }}
      intro={
        <>
          Đã có tài khoản?{" "}
          <Link to="/dang-nhap" state={state}>
            Đăng nhập
          </Link>
        </>
      }
    >
      <GoogleEntry from={returnPath(state)} />
      <form noValidate onSubmit={(e) => void onSubmit(e)} onChange={mirror} className="grid gap-5">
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
          hint="Dùng để đăng nhập và lấy lại mật khẩu, nên xem kỹ đã gõ đúng chưa."
          error={errors.email}
        />
        <PasswordField isNew error={errors.password} />
        {failure && <FormFailure>{failure.message}</FormFailure>}
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending ? "Đang tạo" : "Tạo tài khoản"}
        </Button>
      </form>
    </AccountPage>
  );
}
