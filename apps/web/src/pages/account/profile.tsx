import {
  cppPath,
  type EducationLevel,
  loginNameOf,
  type Me,
  updateMeInputSchema,
} from "@thayquyt/contracts";
import { QuytPicker, Button, SelectField, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { ActionLink } from "../../primary-link.tsx";
import { GRADES } from "../../lib/grades.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { SavedPlacement } from "../catalog/cpp-path.tsx";
import { cppProgress } from "../../lib/cpp-path.ts";
import { api } from "../../lib/api.ts";
import { myData, sendVerification, updateMe, useSession } from "../../lib/session.ts";
import { saveFile } from "../../lib/sheet.ts";
import { TaskFailure, useTask } from "../../task.tsx";
import { Face } from "../../face.tsx";
import { ImagePick } from "../../image-pick.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { FormFailure, LevelField } from "./parts.tsx";

export function ProfilePage() {
  const session = useSession();
  const { state, retry } = useLoad(api.educationLevels);
  const justCreated = (useLocation().state as { justCreated?: true } | null)?.justCreated;
  if (session.status !== "user") return null;
  const { user } = session;

  return (
    <div data-khoi={user.student?.educationLevel.code ?? "nghe"}>
      <PageHead
        icon="person"
        title="Hồ sơ"
        lead={
          <>
            Đăng nhập bằng <span className="wrap-anywhere">{loginNameOf(user)}</span>
          </>
        }
        actions={
          <>
            <ActionLink icon="people" to="/lop">
              Lớp đang tham gia
            </ActionLink>
            <ActionLink icon="medal" to="/tin-hoc/thanh-tich">
              Thành tích
            </ActionLink>
          </>
        }
      />
      {justCreated && (
        <p role="status" className="mt-5 rounded-md bg-chinh-nhat p-4">
          Tài khoản đã mở xong. Xem lại tên và chọn đúng cấp học rồi lưu, sau đó{" "}
          <Link to="/">chọn môn để học</Link>.
        </p>
      )}
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <Portrait user={user} />
        <div className="grid min-w-0 gap-5 lg:row-span-2">
          <LoadView state={state} retry={retry} what="hồ sơ">
            {(levels) => <ProfileForm user={user} levels={levels} />}
          </LoadView>
          {user.student && <CppProfile key={user.id} />}
        </div>
        <OwnData />
      </div>
    </div>
  );
}

function CppProfile() {
  const { state, retry } = useLoad(cppProgress.mine);
  return (
    <section aria-labelledby="ho-so-cpp" className="tq-khung min-w-0 p-5">
      <h2 id="ho-so-cpp" className="text-lg">
        Đánh giá đầu vào C++
      </h2>
      <div className="mt-3">
        <LoadView state={state} retry={retry} what="kết quả đánh giá C++">
          {({ placement }) =>
            placement ? (
              <SavedPlacement placement={placement} />
            ) : (
              <p className="text-muc-nhat">Chưa có kết quả đánh giá.</p>
            )
          }
        </LoadView>
      </div>
      <Link className="mt-2 inline-flex min-h-11 items-center" to={cppPath}>
        Mở lộ trình C++
      </Link>
    </section>
  );
}

/** Ảnh đại diện: chọn là lưu ngay, không chờ nút Lưu của biểu mẫu. */
function Portrait({ user }: { user: Me }) {
  const { avatar, displayName, student } = user;
  return (
    <section
      aria-label="Ảnh đại diện"
      className="tq-khung grid min-w-0 justify-items-center gap-4 p-6 text-center"
    >
      <Face photo={avatar} color={student?.bugColor} name={displayName} size={128} />
      <div className="min-w-0">
        <p className="text-xl font-semibold wrap-anywhere">{displayName}</p>
        {student?.publicNickname && (
          <p className="text-muc-nhat wrap-anywhere">{student.publicNickname}</p>
        )}
      </div>
      <ImagePick
        purpose="avatar"
        label={avatar ? "Đổi ảnh" : "Tải ảnh lên"}
        onPicked={(file) => updateMe({ avatarId: file.id })}
        onRemove={avatar ? () => updateMe({ avatarId: null }) : undefined}
      />
      <p className="text-sm text-muc-nhat">
        Ai đăng nhập cũng thấy ảnh này. Đừng dùng ảnh có tên trường, tên lớp hay địa chỉ nhà.
      </p>
    </section>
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
    <section aria-labelledby="du-lieu" className="tq-khung min-w-0 p-6">
      <h2 id="du-lieu" className="text-lg">
        Dữ liệu của bạn
      </h2>
      <p className="mt-2 mb-4 text-sm text-muc-nhat">
        Tải về mọi thứ ThayQuyt đang giữ về bạn: hồ sơ, bài đã học, bài đã nộp, điểm và lời phê.
        Muốn xoá tài khoản thì nhờ thầy cô hoặc người quản trị.
      </p>
      <Button icon="download" variant="secondary" disabled={busy} onClick={() => void save()}>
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
          icon="mail"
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
      className="tq-khung grid min-w-0 gap-x-6 gap-y-5 p-5 sm:grid-cols-2 sm:p-7 sm:[&>:not([data-nua])]:col-span-2"
    >
      <div data-nua={student ? "" : undefined}>
        <TextField
          name="displayName"
          label="Tên hiển thị"
          autoComplete="name"
          maxLength={50}
          defaultValue={user.displayName}
          error={errors.displayName}
        />
      </div>
      {student && (
        <>
          <div data-nua={student ? "" : undefined}>
            <TextField
              name="publicNickname"
              label="Biệt danh"
              maxLength={30}
              defaultValue={student.publicNickname ?? ""}
              hint="Hiện thay cho tên hiển thị trên bảng xếp hạng. Để trống thì bảng xếp hạng hiện tên của em."
              error={errors.publicNickname}
            />
          </div>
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
              Hiện em trên bảng xếp hạng
            </label>
            <p id="goi-y-xep-hang" className="text-sm text-muc-nhat">
              Người đã đăng nhập sẽ thấy em ở đó, kèm ảnh đại diện, cấp học và XP. Bảng điểm contest
              cũng hiện tên như vậy. Nếu có biệt danh, các bạn còn thấy biệt danh ở danh sách bài
              nộp. Không bạn nào thấy email, lớp hay code của em. Tắt lúc nào cũng được.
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
      {user.email ? (
        <EmailNotices user={user} />
      ) : (
        <div>
          <ActionLink icon="edit" to="/doi-mat-khau">
            Đổi mật khẩu
          </ActionLink>
        </div>
      )}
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
