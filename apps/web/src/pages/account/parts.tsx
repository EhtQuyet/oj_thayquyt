import type { EducationLevel } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";
import { api } from "../../lib/api.ts";

export function AccountPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="max-w-md py-10">
      <h1 className="text-4xl">{title}</h1>
      {intro && <p className="mt-3">{intro}</p>}
      <div className="mt-8">{children}</div>
    </section>
  );
}

export function FormFailure({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="font-semibold text-but-do">
      {children}
    </div>
  );
}

export function PasswordField({
  label = "Mật khẩu",
  isNew = false,
  error,
}: {
  label?: string;
  isNew?: boolean;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <TextField
        name="password"
        label={label}
        type={visible ? "text" : "password"}
        autoComplete={isNew ? "new-password" : "current-password"}
        hint={isNew ? "Ít nhất 8 ký tự. Một câu ngắn dễ nhớ là đủ tốt." : undefined}
        error={error}
      />
      <label className="mt-1 inline-flex min-h-11 items-center gap-2">
        <input
          type="checkbox"
          className="size-5"
          checked={visible}
          onChange={(e) => setVisible(e.target.checked)}
        />
        Hiện mật khẩu
      </label>
    </div>
  );
}

export function LevelField({
  levels,
  error,
  defaultValue,
}: {
  levels: EducationLevel[];
  error?: string;
  defaultValue?: string;
}) {
  return (
    <fieldset aria-describedby={error ? "educationLevel-loi" : undefined}>
      <legend className="mb-1 font-semibold">Cấp học</legend>
      <div className="flex flex-wrap gap-x-6">
        {levels.map(({ code, name }) => (
          <label key={code} className="inline-flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name="educationLevel"
              value={code}
              defaultChecked={code === defaultValue}
              className="size-5"
            />
            {name}
          </label>
        ))}
      </div>
      {error && (
        <p id="educationLevel-loi" className="mt-1 text-sm font-semibold text-but-do">
          {error}
        </p>
      )}
    </fieldset>
  );
}

const RESEND_TEXT = {
  idle: "Gửi lại thư",
  pending: "Đang gửi",
  sent: "Đã gửi lại",
};

export function ResendButton({ email }: { email: string }) {
  const [status, setStatus] = useState<keyof typeof RESEND_TEXT>("idle");
  const [error, setError] = useState("");

  async function resend() {
    setStatus("pending");
    setError("");
    try {
      await api.resendVerification({ email });
      setStatus("sent");
    } catch (e) {
      setStatus("idle");
      setError(e instanceof Error && "code" in e ? e.message : "Chưa gửi được. Kiểm tra mạng.");
    }
  }

  return (
    <>
      <Button variant="secondary" disabled={status !== "idle"} onClick={() => void resend()}>
        {RESEND_TEXT[status]}
      </Button>
      {error && <FormFailure>{error}</FormFailure>}
    </>
  );
}

/** Token nằm sau dấu # nên không bao giờ được gửi lên máy chủ khi tải trang. */
export const tokenFromHash = (hash: string) => new URLSearchParams(hash.slice(1)).get("token");
