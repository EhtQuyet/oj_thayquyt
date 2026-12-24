import type { EducationLevel } from "@thayquyt/contracts";
import { Art, Chips, CodeLines, TextField } from "@thayquyt/ui";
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
    <div
      className={`tq-mo mx-auto lg:mt-10 ${code ? "max-w-xl lg:grid lg:max-w-5xl lg:grid-cols-2" : "max-w-xl"}`}
    >
      <section className={`tq-khung min-w-0 p-5 sm:p-8 ${code ? "lg:rounded-r-none" : ""}`}>
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {intro && <p className="mt-2">{intro}</p>}
        <div className="mt-6">{children}</div>
      </section>
      {code && (
        <div aria-hidden="true" className="tq-dem tq-canh-form max-lg:hidden">
          <Art name="laptop" size={128} />
          <div className="tq-khung min-w-0 self-stretch">
            <p className="border-b border-ke bg-nen px-5 py-2 text-muc-nhat">{code.file}</p>
            <CodeLines code={code.text} />
          </div>
        </div>
      )}
    </div>
  );
}

export function FormFailure({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="text-but-do">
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
  levels: Pick<EducationLevel, "code" | "name">[];
  error?: string;
  defaultValue?: string;
}) {
  return (
    <Chips
      name="educationLevel"
      legend="Cấp học"
      options={levels.map((l) => ({ value: l.code, label: l.name }))}
      defaultValue={defaultValue}
      error={error}
    />
  );
}

/** Token nằm sau dấu # nên không bao giờ được gửi lên máy chủ khi tải trang. */
export const tokenFromHash = (hash: string) => new URLSearchParams(hash.slice(1)).get("token");

/** Trang cần quay lại sau khi đăng nhập. Do ứng dụng đặt, không lấy từ URL, nên không dẫn ra ngoài. */
export const returnPath = (state: unknown) => (state as { from?: string } | null)?.from;
