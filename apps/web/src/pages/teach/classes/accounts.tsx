import {
  createAccountsBodySchema,
  type EducationLevel,
  MAX_MEMBERS,
  MAX_NEW_ACCOUNTS,
  type NewAccount,
  type TeacherClassroom,
} from "@thayquyt/contracts";
import { ActionIcon, Button, SelectField, TextAreaField } from "@thayquyt/ui";
import { type ClipboardEvent, useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { ActionLink } from "../../../primary-link.tsx";
import { ListFrame } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { NotHere } from "../../../not-here.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { api, ApiRequestError } from "../../../lib/api.ts";
import { classDesk } from "../../../lib/classes.ts";
import { GRADES } from "../../../lib/grades.ts";
import { linesOf, namesFrom, namesInFile, SheetError, tableOf } from "../../../lib/names.ts";
import { useLeaveGuard } from "../../../lib/use-leave-guard.tsx";
import { useLoad } from "../../../lib/use-load.ts";
import { FormFailure, LevelField } from "../../account/parts.tsx";
import { SlipActions } from "./slips.tsx";

export function NewAccountsPage() {
  const { id = "" } = useParams();
  const load = useCallback(
    async () => ({ room: await classDesk.get(id), levels: await api.educationLevels() }),
    [id],
  );
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="lớp">
      {({ room, levels }) =>
        room ? (
          <View key={room.id} room={room} levels={levels} />
        ) : (
          <NotHere title="Không có lớp này">
            Có thể đây là lớp của giáo viên khác. <Link to="/soan/lop">Về danh sách lớp</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

function View({ room, levels }: { room: TeacherClassroom; levels: EducationLevel[] }) {
  const [made, setMade] = useState<NewAccount[] | null>(null);
  return (
    <>
      <title>{`Tạo tài khoản cho lớp ${room.name} - ThayQuyt`}</title>
      <DeskHead
        title={made ? `Đã tạo ${made.length} tài khoản` : "Tạo tài khoản cho cả lớp"}
        back={{ to: `/soan/lop/${room.id}?muc=lop`, label: room.name }}
        lead={
          made
            ? "Các em đã ở trong lớp. In phiếu rồi phát cho từng em."
            : "Các em đăng nhập bằng tên tài khoản, không cần email."
        }
      />
      {made ? (
        <Made room={room} accounts={made} />
      ) : (
        <NamesForm room={room} levels={levels} onMade={setMade} />
      )}
    </>
  );
}

const same = (a: string, b: string) => a.localeCompare(b, "vi", { sensitivity: "accent" }) === 0;

function NamesForm({
  room,
  levels,
  onMade,
}: {
  room: TeacherClassroom;
  levels: EducationLevel[];
  onMade: (accounts: NewAccount[]) => void;
}) {
  const [text, setText] = useState("");
  const [level, setLevel] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const names = linesOf(text);
  const known = names.filter((n) => room.members.some((m) => same(m.displayName, n)));
  const twice = names.filter((n, i) => names.findIndex((other) => same(other, n)) < i);
  const space = Math.min(MAX_NEW_ACCOUNTS, MAX_MEMBERS - room.members.length);

  /** Dán cả bảng từ Excel thì chỉ giữ cột họ tên. Dán chữ thường thì để trình duyệt tự làm. */
  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const clip = event.clipboardData.getData("text/plain");
    if (!clip.includes("\t")) return;
    const found = namesFrom(tableOf(clip));
    if (found.length === 0) return;
    event.preventDefault();
    setText([...names, ...found].join("\n"));
  }
  async function pick(file: File) {
    setErrors({});
    try {
      setText((await namesInFile(file)).join("\n"));
    } catch (error) {
      setErrors({
        file:
          error instanceof SheetError
            ? error.message
            : "Không đọc được tệp này. Mở Excel, chép cột họ tên rồi dán vào ô bên dưới.",
      });
    }
  }
  async function create(form: HTMLFormElement) {
    const grade = new FormData(form).get("grade");
    const body = { names, educationLevel: level, grade: grade ? Number(grade) : null };
    const parsed = createAccountsBodySchema.safeParse(body);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const { path, message } of parsed.error.issues) {
        const [field, at] = path;
        const line = typeof at === "number" ? `Dòng "${names[at] ?? ""}": ${message}` : message;
        next[String(field)] ??= line;
      }
      return setErrors(next);
    }
    setErrors({});
    setFailure("");
    setBusy(true);
    try {
      onMade(await classDesk.createAccounts(room.id, parsed.data));
    } catch (error) {
      setBusy(false);
      setFailure(
        error instanceof ApiRequestError
          ? error.message
          : "Mất kết nối giữa chừng nên chưa rõ đã tạo xong chưa. Mở lại trang lớp xem danh sách trước khi tạo lần nữa.",
      );
    }
  }

  return (
    <form
      noValidate
      aria-label="Tạo tài khoản"
      className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void create(e.currentTarget);
      }}
    >
      <section aria-labelledby="ds-ten" className="tq-khung min-w-0 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="ds-ten" className="text-xl">
            Danh sách học sinh
          </h2>
          <label className="tq-nut gap-2" data-kieu="secondary">
            <input
              type="file"
              className="sr-only"
              accept=".xlsx,.csv,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void pick(file);
              }}
            />
            <ActionIcon name="file" />
            Lấy từ tệp Excel
          </label>
        </div>
        {errors.file && (
          <p role="alert" className="mt-3 text-but-do">
            {errors.file}
          </p>
        )}
        <div className="mt-4">
          <TextAreaField
            name="names"
            label="Họ tên, mỗi em một dòng"
            hint="Chép cả bảng từ Excel rồi dán vào đây cũng được, trang chỉ giữ lại cột họ tên."
            rows={16}
            spellCheck={false}
            placeholder={"Nguyễn Văn An\nTrần Thị Bình"}
            value={text}
            onPaste={paste}
            onChange={(e) => setText(e.target.value)}
            error={errors.names}
          />
        </div>
      </section>
      <section aria-labelledby="chung" className="tq-khung grid min-w-0 gap-5 p-5">
        <h2 id="chung" className="text-xl">
          Chung cho cả danh sách
        </h2>
        <div onChange={(e) => setLevel((e.target as HTMLInputElement).value)}>
          <LevelField levels={levels} error={errors.educationLevel} />
        </div>
        <SelectField key={level} name="grade" label="Lớp" defaultValue="" error={errors.grade}>
          <option value="">Chưa chọn</option>
          {(GRADES[level] ?? []).map((n) => (
            <option key={n} value={n}>
              Lớp {n}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-2 border-t border-ke pt-4">
          {known.length > 0 && (
            <p className="text-but-do">
              Trong lớp đã có bạn trùng tên: {known.join(", ")}. Tạo thì thành tài khoản thứ hai.
            </p>
          )}
          {twice.length > 0 && (
            <p>
              Tên lặp lại trong danh sách: {twice.join(", ")}. Nếu là hai bạn khác nhau thì để
              nguyên.
            </p>
          )}
          {names.length > space && (
            <p className="text-but-do">
              {space === MAX_NEW_ACCOUNTS
                ? `Mỗi lần tạo tối đa ${space} tài khoản, đang có ${names.length} tên.`
                : `Lớp chỉ còn ${space} chỗ, đang có ${names.length} tên.`}
            </p>
          )}
          <p className="text-muc-nhat">
            Chỉ tạo khi phụ huynh đã đồng ý cho các em có tài khoản. Trang chỉ lưu họ tên, cấp học
            và lớp.
          </p>
        </div>
        {failure && <FormFailure>{failure}</FormFailure>}
        <Button
          type="submit"
          disabled={busy || names.length === 0 || names.length > space}
          className="justify-self-start"
        >
          {busy ? "Đang tạo" : names.length > 0 ? `Tạo ${names.length} tài khoản` : "Tạo tài khoản"}
        </Button>
      </section>
    </form>
  );
}

const COLUMNS = "sm:grid-cols-[minmax(0,1fr)_12rem_14rem]";

function Made({ room, accounts }: { room: TeacherClassroom; accounts: NewAccount[] }) {
  const [kept, setKept] = useState(false);
  const guard = useLeaveGuard(!kept, {
    title: "Chưa in cũng chưa tải danh sách",
    text: "Rời trang này thì không xem lại được các mật khẩu. Quên thì phải cấp lại cho từng em.",
  });
  return (
    <div className="mt-4 grid gap-4">
      {guard}
      <div className="tq-khung flex flex-wrap items-center justify-between gap-4 p-5">
        <p className="min-w-0 flex-1 basis-72">
          <strong>Mật khẩu chỉ hiện một lần này.</strong> Mỗi em sẽ tự đặt mật khẩu mới khi vào lần
          đầu. Em nào quên thì thầy cô cấp lại ở phần Học sinh của lớp.
        </p>
        <SlipActions className={room.name} accounts={accounts} onKept={() => setKept(true)} />
      </div>
      <ListFrame title="Tài khoản" count={accounts.length}>
        <ul className="tq-ds">
          <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-sm:hidden ${COLUMNS}`}>
            <span>Họ tên</span>
            <span>Tên tài khoản</span>
            <span>Mật khẩu lần đầu</span>
          </li>
          {accounts.map((a) => (
            <li key={a.id} className={`grid items-center gap-x-6 gap-y-1 ${COLUMNS}`}>
              <span className="font-medium wrap-anywhere">{a.displayName}</span>
              <span className="font-ma">{a.username}</span>
              <span className="font-ma">{a.password}</span>
            </li>
          ))}
        </ul>
      </ListFrame>
      <div>
        <ActionLink icon="people" to={`/soan/lop/${room.id}?muc=lop`}>
          Về trang lớp
        </ActionLink>
      </div>
    </div>
  );
}
