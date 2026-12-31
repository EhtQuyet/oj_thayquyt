import type { EducationLevel } from "@thayquyt/contracts";
import { ActionIcon, Art, Button, Chips, type IconName, TextField } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";
import googleLogo from "../../google.svg";
import { api } from "../../lib/api.ts";
import { googleUrl } from "../../lib/google.ts";
import { useLoad } from "../../lib/use-load.ts";

const PERKS: { icon: IconName; title: string; text: string }[] = [
  { icon: "code", title: "Nộp code, biết sai ở đâu", text: "Máy chấm chạy từng test rồi báo lại." },
  { icon: "book", title: "Học tiếp đúng chỗ đang dở", text: "Đổi máy vẫn còn bài và bản nháp." },
  {
    icon: "trophy",
    title: "Thi contest, có rating",
    text: "Muốn giữ kín tên thì đặt một biệt danh.",
  },
];

// Khung hai nửa có tiêu đề nằm trong biểu mẫu, không dùng đầu trang chung. soi-bo-qua: h1
export function AccountPage({
  title,
  intro,
  welcome = false,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** Thêm nửa bên phải nói tài khoản dùng để làm gì. Chỉ hiện ở màn rộng. */
  welcome?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`tq-mo tq-khung mx-auto mt-5 max-w-xl overflow-clip lg:mt-8 ${welcome ? "lg:grid lg:max-w-6xl lg:grid-cols-2" : ""}`}
    >
      <section className={`min-w-0 p-5 sm:p-8 ${welcome ? "lg:px-14 lg:py-12" : ""}`}>
        <h1 className="text-3xl">{title}</h1>
        {intro && <p className="mt-2">{intro}</p>}
        <div className="mt-6">{children}</div>
      </section>
      {welcome && (
        <aside className="tq-canh-form max-lg:hidden">
          <Art name="quyt" size={192} />
          <div>
            <h2 className="text-2xl">Có tài khoản thì làm được gì</h2>
            <ul className="mt-5 grid gap-5">
              {PERKS.map((perk) => (
                <li key={perk.title} className="flex gap-4">
                  <span className="tq-o-hinh">
                    <ActionIcon name={perk.icon} size={28} />
                  </span>
                  <div>
                    <p className="font-semibold">{perk.title}</p>
                    <p className="text-muc-nhat">{perk.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      )}
    </div>
  );
}

/** Nút Google và dòng ngăn với form bên dưới. Chưa cấu hình hoặc không hỏi được thì không hiện gì. */
export function GoogleEntry({ from }: { from?: string }) {
  const { state } = useLoad(api.googleClientId);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const clientId = state.status === "ready" ? state.data : null;
  if (!clientId) return null;

  async function open(id: string) {
    setPending(true);
    setFailed(false);
    try {
      location.assign(await googleUrl(id, from));
    } catch {
      // Trình duyệt chặn bộ nhớ tạm thì không đối chiếu được lúc Google đưa về.
      setPending(false);
      setFailed(true);
    }
  }
  return (
    <div className="mb-6">
      <Button
        variant="secondary"
        className="w-full gap-3"
        disabled={pending}
        onClick={() => void open(clientId)}
      >
        <img src={googleLogo} alt="" width="20" height="20" />
        {pending ? "Đang mở Google" : "Tiếp tục với Google"}
      </Button>
      {failed && (
        <FormFailure>
          Trình duyệt đang chặn lưu dữ liệu nên chưa mở được Google. Dùng email và mật khẩu nhé.
        </FormFailure>
      )}
      <p className="tq-hoac">hoặc dùng email</p>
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
