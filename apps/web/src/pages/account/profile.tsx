import { type EducationLevel, type Me, updateMeInputSchema } from "@thayquyt/contracts";
import { QuytPicker, Button, SelectField, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { useLocation } from "react-router";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { api } from "../../lib/api.ts";
import { myData, sendVerification, updateMe, useSession } from "../../lib/session.ts";
import { saveFile } from "../../lib/sheet.ts";
import { TaskFailure, useTask } from "../../task.tsx";
import { AccountPage, FormFailure, LevelField } from "./parts.tsx";

const GRADES: Record<string, number[]> = {
  "tieu-hoc": [1, 2, 3, 4, 5],
  thcs: [6, 7, 8, 9],
  thpt: [10, 11, 12],
};

export function ProfilePage() {
  const session = useSession();
  const { state, retry } = useLoad(api.educationLevels);
  const justCreated = (useLocation().state as { justCreated?: true } | null)?.justCreated;
  if (session.status !== "user") return null;
  const { user } = session;

  return (
    <div data-khoi={user.student?.educationLevel.code ?? "nghe"}>
      <AccountPage
        title="Hồ sơ"
        intro={
          <>
            Đăng nhập bằng <span className="wrap-anywhere">{user.email}</span>
          </>
        }
      >
        {justCreated && (
          <p role="status" className="mb-6 rounded-md bg-khu-nhat p-4">
            Tài khoản đã mở xong. Xem lại tên và chọn đúng cấp học rồi lưu nhé.
          </p>
        )}
        {state.status === "loading" && <p role="status">Đang tải</p>}
        {state.status === "error" && (
          <div role="alert">
            <p className="mb-4">Chưa tải được hồ sơ. Kiểm tra mạng rồi thử lại.</p>
            <Button variant="secondary" onClick={retry}>
              Tải lại
            </Button>
          </div>
        )}
        {state.status === "ready" && <ProfileForm user={user} levels={state.data} />}
        {state.status === "ready" && <OwnData />}
      </AccountPage>
    </div>
  );
}

/** Quyền xem và xoá dữ liệu của mình (docs/08 mục 4). */
function OwnData() {
  const { busy, failure, run } = useTask();
  const save = () =>
    run(async () => {
      const text = JSON.stringify(await myData(), null, 2);
      saveFile("thayquyt-du-lieu-cua-toi.json", new Blob([text], { type: "application/json" }));
    });
  return (
    <section aria-labelledby="du-lieu" className="mt-8 border-t border-ke pt-6">
      <h2 id="du-lieu" className="text-xl">
        Dữ liệu của bạn
      </h2>
      <p className="mt-2 mb-4">
        Tải về mọi thứ ThayQuyt đang giữ về bạn: hồ sơ, bài đã học, bài đã nộp, điểm và lời phê.
        Muốn xoá tài khoản thì nhờ thầy cô hoặc người quản trị.
      </p>
      <Button variant="secondary" disabled={busy} onClick={() => void save()}>
        {busy ? "Đang gom dữ liệu" : "Tải dữ liệu của tôi"}
      </Button>
      <TaskFailure failure={failure} />
    </section>
  );
}

function EmailNotices({ user }: { user: Me }) {
  const { busy, failure, run } = useTask();
  const [sent, setSent] = useState(false);
  if (user.emailVerified) {
    return (
      <div>
        <label className="inline-flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            name="emailNotices"
            className="size-5 shrink-0"
            defaultChecked={user.emailNotices}
            aria-describedby="goi-y-thu"
          />
          Gửi thông báo của lớp vào email
        </label>
        <p id="goi-y-thu" className="text-sm text-muc-nhat">
          Bài mới giao, lịch học đổi, có điểm. Thông báo trên trang thì luôn có.
        </p>
      </div>
    );
  }
  return (
    <section aria-labelledby="xac-nhan">
      <h2 id="xac-nhan" className="font-chinh text-base font-semibold">
        Nhận thông báo của lớp qua email
      </h2>
      <p className="mt-1 mb-3 text-sm text-muc-nhat">
        Xác nhận email trước, để thư không gửi nhầm sang người khác.
      </p>
      {sent ? (
        <p role="status">Đã gửi thư xác nhận. Không thấy thì xem mục Thư rác.</p>
      ) : (
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await sendVerification();
              setSent(true);
            })
          }
        >
          {busy ? "Đang gửi" : "Gửi thư xác nhận"}
        </Button>
      )}
      <TaskFailure failure={failure} />
    </section>
  );
}

function ProfileForm({ user, levels }: { user: Me; levels: EducationLevel[] }) {
  const { student } = user;
  const [level, setLevel] = useState(student?.educationLevel.code ?? "");
  const [edited, setEdited] = useState(false);
  const { errors, failure, pending, status, onSubmit } = useSubmit({
    schema: updateMeInputSchema,
    read: ({ emailNotices, ...rest }) => {
      // Email chưa xác nhận thì chưa có ô này, và lựa chọn cũ được giữ nguyên.
      const values = user.emailVerified ? { ...rest, emailNotices: emailNotices === "on" } : rest;
      return student
        ? {
            ...values,
            grade: rest.grade ? Number(rest.grade) : null,
            showOnLeaderboard: rest.showOnLeaderboard === "on",
          }
        : values;
    },
    async send(input) {
      await updateMe(input);
      setEdited(false);
    },
  });

  return (
    <form
      noValidate
      onSubmit={(e) => void onSubmit(e)}
      onChange={(e) => {
        setEdited(true);
        const picked = new FormData(e.currentTarget).get("educationLevel");
        if (picked) setLevel(String(picked));
      }}
      className="grid gap-5"
    >
      <TextField
        name="displayName"
        label="Tên hiển thị"
        autoComplete="name"
        maxLength={50}
        defaultValue={user.displayName}
        error={errors.displayName}
      />
      {student && (
        <>
          <TextField
            name="publicNickname"
            label="Biệt danh"
            maxLength={30}
            defaultValue={student.publicNickname ?? ""}
            hint="Hiện thay cho tên thật ở nơi công khai. Có thể để trống."
            error={errors.publicNickname}
          />
          <QuytPicker name="bugColor" defaultValue={student.bugColor} />
          <div>
            <label className="inline-flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                name="showOnLeaderboard"
                className="size-5 shrink-0"
                defaultChecked={student.showOnLeaderboard}
                aria-describedby="goi-y-xep-hang"
              />
              Hiện biệt danh cho mọi người
            </label>
            <p id="goi-y-xep-hang" className="text-sm text-muc-nhat">
              Người đã đăng nhập sẽ thấy biệt danh của em ở bảng xếp hạng, kèm quả quýt, cấp học và
              XP, và ở danh sách bài nộp, kèm kết quả chấm. Không bạn nào thấy tên thật, email, lớp
              hay code của em. Tắt lúc nào cũng được.
            </p>
          </div>
          <LevelField
            levels={levels}
            defaultValue={student.educationLevel.code}
            error={errors.educationLevel}
          />
          <SelectField
            key={level}
            name="grade"
            label="Lớp"
            defaultValue={student.grade ?? ""}
            error={errors.grade}
          >
            <option value="">Chưa chọn</option>
            {(GRADES[level] ?? []).map((n) => (
              <option key={n} value={n}>
                Lớp {n}
              </option>
            ))}
          </SelectField>
          <TextField
            name="learningGoal"
            label="Muốn học để làm gì?"
            maxLength={300}
            defaultValue={student.learningGoal ?? ""}
            hint="Ví dụ: làm game Scratch, thi học sinh giỏi Tin."
            error={errors.learningGoal}
          />
        </>
      )}
      <EmailNotices user={user} />
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu" : "Lưu hồ sơ"}
        </Button>
        <p role="status">{status === "done" && !edited && "Đã lưu"}</p>
      </div>
    </form>
  );
}
