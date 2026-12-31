import {
  adjustXpBodySchema,
  type AdminUserDetail,
  eraseUserBodySchema,
  type RoleCode,
  setStatusBodySchema,
  type UserAction,
  loginNameOf,
} from "@thayquyt/contracts";
import { Face } from "../../face.tsx";
import { Button, TextField, useConfirm } from "@thayquyt/ui";
import { type ReactNode, useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { DeskHead } from "../../page-head.tsx";
import { accounts, ROLES } from "../../lib/admin.ts";
import { ApiRequestError } from "../../lib/api.ts";
import { useSession } from "../../lib/session.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { FormFailure } from "../account/parts.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { StatusLamp } from "./users.tsx";

export function AccountPage() {
  const { id = "" } = useParams();
  const load = useCallback(
    () =>
      accounts.get(id).catch((error: unknown) => {
        if (
          error instanceof ApiRequestError &&
          ["NOT_FOUND", "VALIDATION_ERROR"].includes(error.code)
        )
          return null;
        throw error;
      }),
    [id],
  );
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="tài khoản">
      {(user) =>
        user ? (
          <View key={user.id} initial={user} />
        ) : (
          <NotHere title="Không có tài khoản này">
            <Link to="/quan-tri/nguoi-dung">Về danh sách tài khoản</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

interface PartProps {
  user: AdminUserDetail;
  onChange: (user: AdminUserDetail, done: string) => void;
}

function View({ initial }: { initial: AdminUserDetail }) {
  const [user, setUser] = useState(initial);
  const [done, setDone] = useState("");
  const session = useSession();
  const isAdmin = session.status === "user" && session.user.roles.includes("admin");
  const onChange: PartProps["onChange"] = (next, message) => {
    setUser(next);
    setDone(message);
  };
  const { student, actions } = user;
  return (
    <>
      <title>{`${user.displayName} - ThayQuyt`}</title>
      <DeskHead
        mark={<Face photo={user.avatar} name={user.displayName} size={48} />}
        title={user.displayName}
        back={{ to: "/quan-tri/nguoi-dung", label: "Tài khoản" }}
        lead={<span className="wrap-anywhere">{loginNameOf(user)}</span>}
        actions={<StatusLamp status={user.status} />}
      />
      <dl className="tq-khung tq-o-nho mt-5">
        <Fact name="Tạo tài khoản">{submittedAt(user.createdAt)}</Fact>
        <Fact name="Đăng nhập gần nhất">
          {user.lastLoginAt ? submittedAt(user.lastLoginAt) : "Chưa lần nào"}
        </Fact>
        <Fact name="Email">
          {!user.email
            ? "Không có, tài khoản do lớp tạo"
            : user.emailVerified
              ? "Đã xác nhận"
              : "Chưa xác nhận"}
        </Fact>
        {student && (
          <>
            <Fact name="Đang học">
              {student.educationLevel.name}
              {student.grade !== null && `, lớp ${student.grade}`}
            </Fact>
            <Fact name="Biệt danh">
              {student.publicNickname ?? "Chưa đặt"}
              {student.showOnLeaderboard && " (đang hiện)"}
            </Fact>
            <Fact name="XP">{user.xp.toLocaleString("vi-VN")}</Fact>
          </>
        )}
      </dl>
      <p role="status" className="mt-4 empty:hidden">
        {done}
      </p>
      {isAdmin && (
        <p className="mt-4">
          <ActionLink icon="clock" to={`/quan-tri/nhat-ky?user=${user.id}`}>
            Xem nhật ký của tài khoản này
          </ActionLink>
        </p>
      )}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <RolesPart user={user} onChange={onChange} />
        {actions.some((a) => a !== "roles") && <Actions user={user} onChange={onChange} />}
      </div>
    </>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const CODES = Object.keys(ROLES) as RoleCode[];

function RolesPart({ user, onChange }: PartProps) {
  const [picked, setPicked] = useState(user.roles);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const editable = user.actions.includes("roles");
  const changed = CODES.some((c) => picked.includes(c) !== user.roles.includes(c));

  async function save() {
    const promoted = picked.includes("admin") && !user.roles.includes("admin");
    const agreed =
      !promoted ||
      (await ask({
        title: `Cho ${user.displayName} làm quản trị viên?`,
        text: "Người này sẽ xem được mọi tài khoản, đổi được vai trò và khoá được người khác.",
        action: "Cho làm quản trị",
      }));
    if (!agreed) return;
    await run(async () => {
      const next = await accounts.setRoles(user.id, picked);
      setPicked(next.roles);
      onChange(next, "Đã lưu vai trò, có hiệu lực ngay.");
    });
  }

  return (
    <section aria-labelledby="vai-tro">
      <h2 id="vai-tro" className="mb-3 text-xl">
        Vai trò
      </h2>
      {editable ? (
        <>
          <ul className="tq-vai-tro">
            {CODES.map((code) => (
              <li key={code}>
                <label className="tq-dap-an">
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={picked.includes(code)}
                    aria-label={ROLES[code].name}
                    aria-describedby={`quyen-${code}`}
                    onChange={(e) =>
                      setPicked(
                        e.target.checked ? [...picked, code] : picked.filter((c) => c !== code),
                      )
                    }
                  />
                  <span className="tq-dau" data-nhieu />
                  <span className="min-w-0">
                    {ROLES[code].name}
                    <span id={`quyen-${code}`} className="block text-sm text-muc-nhat">
                      {ROLES[code].can}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <TaskFailure failure={failure} />
          <Button
            className="mt-5"
            disabled={busy || !changed || picked.length === 0}
            onClick={() => void save()}
          >
            {busy ? "Đang lưu" : "Lưu vai trò"}
          </Button>
          {picked.length === 0 && <p className="mt-2">Cần ít nhất một vai trò.</p>}
          {dialog}
        </>
      ) : (
        <p>{user.roles.map((r) => ROLES[r].name).join(", ")}</p>
      )}
    </section>
  );
}

function Actions({ user, onChange }: PartProps) {
  const can = (action: UserAction) => user.actions.includes(action);
  /** Mỗi lúc chỉ mở một biểu mẫu, để không điền nhầm lý do của việc này vào việc kia. */
  const [open, setOpen] = useState<"status" | "xp" | "erase" | null>(null);
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const finish: PartProps["onChange"] = (next, message) => {
    setOpen(null);
    onChange(next, message);
  };

  async function sendReset() {
    await run(async () => {
      const next = await accounts.sendReset(user.id);
      finish(next, `Đã gửi thư đặt lại mật khẩu tới ${loginNameOf(user)}.`);
    });
  }
  async function clearNickname() {
    const agreed = await ask({
      title: `Gỡ biệt danh "${user.student?.publicNickname ?? ""}"?`,
      text: "Em này sẽ không còn tên trên bảng xếp hạng cho tới khi tự bật lại trong hồ sơ.",
      action: "Gỡ biệt danh",
    });
    if (!agreed) return;
    await run(async () => finish(await accounts.clearNickname(user.id), "Đã gỡ biệt danh."));
  }

  async function clearAvatar() {
    const agreed = await ask({
      title: `Gỡ ảnh đại diện của ${user.displayName}?`,
      text: "Ảnh bị xoá hẳn khỏi trang. Người này tải ảnh khác lên được.",
      action: "Gỡ ảnh",
    });
    if (!agreed) return;
    await run(async () => finish(await accounts.clearAvatar(user.id), "Đã gỡ ảnh đại diện."));
  }

  const locked = user.status === "suspended";
  return (
    <section aria-labelledby="thao-tac">
      <h2 id="thao-tac" className="mb-3 text-xl">
        Thao tác
      </h2>
      <TaskFailure failure={failure} />
      <ul className="tq-ds">
        {can("send_reset") && (
          <Action text="Người này quên mật khẩu.">
            <Button
              icon="mail"
              variant="secondary"
              disabled={busy}
              onClick={() => void sendReset()}
            >
              Gửi thư đặt lại
            </Button>
          </Action>
        )}
        {can("clear_nickname") && (
          <Action text="Biệt danh không phù hợp.">
            <Button
              icon="close"
              variant="secondary"
              disabled={busy}
              onClick={() => void clearNickname()}
            >
              Gỡ biệt danh
            </Button>
          </Action>
        )}
        {can("clear_avatar") && (
          <Action text="Ảnh đại diện không phù hợp.">
            <Button
              icon="close"
              variant="secondary"
              disabled={busy}
              onClick={() => void clearAvatar()}
            >
              Gỡ ảnh
            </Button>
          </Action>
        )}
        {can("adjust_xp") && user.student && (
          <Action
            text="Thu hồi hoặc bù XP."
            form={
              open === "xp" && (
                <XpForm user={user} onChange={finish} onClose={() => setOpen(null)} />
              )
            }
          >
            <Button
              icon="medal"
              variant="secondary"
              aria-expanded={open === "xp"}
              onClick={() => setOpen("xp")}
            >
              Điều chỉnh XP
            </Button>
          </Action>
        )}
        {(can("suspend") || can("restore")) && (
          <Action
            text={
              locked
                ? "Mở lại để người này đăng nhập được."
                : "Khoá thì bị đăng xuất ngay trên mọi máy. Bài đã làm vẫn giữ."
            }
            form={
              open === "status" && (
                <StatusForm user={user} onChange={finish} onClose={() => setOpen(null)} />
              )
            }
          >
            <Button
              variant={locked ? "secondary" : "danger"}
              aria-expanded={open === "status"}
              onClick={() => setOpen("status")}
            >
              {locked ? "Mở khoá" : "Khoá tài khoản"}
            </Button>
          </Action>
        )}
        {can("erase") && (
          <Action
            text="Chủ tài khoản hoặc phụ huynh yêu cầu xoá dữ liệu."
            form={
              open === "erase" && (
                <EraseForm user={user} onChange={finish} onClose={() => setOpen(null)} />
              )
            }
          >
            <Button
              icon="trash"
              variant="danger"
              aria-expanded={open === "erase"}
              onClick={() => setOpen("erase")}
            >
              Xoá tài khoản
            </Button>
          </Action>
        )}
      </ul>
      {dialog}
    </section>
  );
}

function Action({ text, form, children }: { text: string; form?: ReactNode; children: ReactNode }) {
  return (
    <li>
      {form || (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p className="min-w-0 flex-1 basis-52">{text}</p>
          {children}
        </div>
      )}
    </li>
  );
}

type FormProps = PartProps & { onClose: () => void };

function StatusForm({ user, onChange, onClose }: FormProps) {
  const locking = user.status === "active";
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: setStatusBodySchema,
    read: (values) => ({ ...values, status: locking ? "suspended" : "active" }),
    send: async (body) =>
      onChange(
        await accounts.setStatus(user.id, body),
        locking ? "Đã khoá tài khoản." : "Đã mở khoá. Người này cần đăng nhập lại.",
      ),
  });
  return (
    <form noValidate className="grid gap-4" onSubmit={(e) => void onSubmit(e)}>
      <h3 className="text-xl wrap-anywhere">
        {locking ? "Khoá" : "Mở khoá"} {user.displayName}
      </h3>
      <TextField
        autoFocus
        name="reason"
        label="Lý do"
        maxLength={200}
        hint="Ghi vào nhật ký, chỉ quản trị viên đọc được."
        error={errors.reason}
      />
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant={locking ? "danger" : "secondary"} disabled={pending}>
          {locking ? "Khoá tài khoản" : "Mở khoá"}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Thôi
        </Button>
      </div>
    </form>
  );
}

function EraseForm({ user, onChange, onClose }: FormProps) {
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: eraseUserBodySchema,
    send: async (body) => onChange(await accounts.erase(user.id, body), "Đã xoá tài khoản."),
  });
  return (
    <form noValidate className="grid gap-4" onSubmit={(e) => void onSubmit(e)}>
      <h3 className="text-xl wrap-anywhere">Xoá {user.displayName}</h3>
      <p>
        Hồ sơ, bài học, bài nộp, điểm, lời phê và chỗ trong lớp bị xoá hẳn, không lấy lại được. Bảng
        điểm của lớp cũng mất tên em này. Bản sao lưu cũ còn giữ tới khi hết hạn.
      </p>
      <TextField
        autoFocus
        name="email"
        label={user.email ? "Gõ lại email của tài khoản" : "Gõ lại tên tài khoản"}
        autoComplete="off"
        hint={loginNameOf(user)}
        error={errors.email}
      />
      <TextField
        name="reason"
        label="Lý do"
        maxLength={200}
        hint="Ghi vào nhật ký. Đừng ghi tên hay thông tin của em."
        error={errors.reason}
      />
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Đang xoá" : "Xoá hẳn"}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Thôi
        </Button>
      </div>
    </form>
  );
}

function XpForm({ user, onChange, onClose }: FormProps) {
  /** Giữ nguyên khi gửi lại, để rớt mạng giữa chừng không thành hai lần cộng. */
  const [clientRequestId] = useState(() => crypto.randomUUID());
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: adjustXpBodySchema,
    read: (values) => ({ ...values, clientRequestId }),
    send: async (body) => onChange(await accounts.adjustXp(user.id, body), "Đã điều chỉnh XP."),
  });
  return (
    <form noValidate className="grid gap-4" onSubmit={(e) => void onSubmit(e)}>
      <h3 className="text-xl">Điều chỉnh XP</h3>
      <TextField
        autoFocus
        name="points"
        label="Số XP"
        inputMode="text"
        maxLength={6}
        hint={`Đang có ${user.xp.toLocaleString("vi-VN")}. Thêm dấu trừ để thu hồi, ví dụ -20.`}
        error={errors.points}
      />
      <TextField
        name="reason"
        label="Lý do"
        maxLength={200}
        hint="Học sinh đọc được dòng này trong trang Thành tích."
        error={errors.reason}
      />
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="secondary" disabled={pending}>
          Ghi điều chỉnh
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Thôi
        </Button>
      </div>
    </form>
  );
}
