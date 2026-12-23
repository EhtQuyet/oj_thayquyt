import type { EducationLevel } from "@thayquyt/contracts";
import { CodeLines, TextField } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";

export function AccountPage({
  title,
  intro,
  code,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** Đoạn code trang trí bên cạnh form, chỉ hiện ở màn rộng. */
  code?: { file: string; text: string };
  children: ReactNode;
}) {
  return (
    <div className="grid gap-x-16 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
      <section className="max-w-md py-10">
        <h1 className="text-4xl">{title}</h1>
        {intro && <p className="mt-3">{intro}</p>}
        <div className="mt-8">{children}</div>
      </section>
      {code && (
        <div aria-hidden="true" className="tq-dem hidden self-stretch lg:block">
          <p className="font-ma border-b border-ke px-5 py-3 text-sm text-muc-nhat">{code.file}</p>
          <CodeLines code={code.text} />
        </div>
      )}
    </div>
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

/** Token nằm sau dấu # nên không bao giờ được gửi lên máy chủ khi tải trang. */
export const tokenFromHash = (hash: string) => new URLSearchParams(hash.slice(1)).get("token");

/** Trang cần quay lại sau khi đăng nhập. Do ứng dụng đặt, không lấy từ URL, nên không dẫn ra ngoài. */
export const returnPath = (state: unknown) => (state as { from?: string } | null)?.from;
