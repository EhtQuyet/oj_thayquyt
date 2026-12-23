import type { AuditEntry } from "@thayquyt/contracts";
import { type ReactNode, useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { ACCOUNT_STATUSES, accounts, ROLE_NAMES } from "../../lib/admin.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Pages } from "../../search-parts.tsx";
import { WorkshopNav } from "../teach/workshop-nav.tsx";

const GROUPS: Record<string, string> = {
  user: "Tài khoản",
  course: "Khoá học",
  problem: "Bài tập",
  scratch_activity: "Bài Scratch",
  scratch_submission: "Dự án Scratch",
  submission: "Bài nộp",
  classroom: "Lớp",
  assignment: "Bài giao",
  assignment_grade: "Điểm bài giao",
  exam: "Kỳ thi",
};
const VERBS: Record<string, string> = {
  submit: "Gửi duyệt",
  withdraw: "Rút khỏi hàng duyệt",
  reject: "Trả lại để sửa",
  publish: "Xuất bản",
  unpublish: "Gỡ xuống",
  archive: "Cất đi",
  restore: "Lấy ra lại",
  delete: "Xoá",
  save: "Lưu",
};
const ACTIONS: Record<string, string> = {
  "user.suspend": "Khoá tài khoản",
  "user.restore": "Mở khoá tài khoản",
  "user.roles": "Đổi vai trò",
  "user.adjust_xp": "Điều chỉnh XP",
  "user.send_reset": "Gửi thư đặt lại mật khẩu",
  "user.clear_nickname": "Gỡ biệt danh",
  "role.granted": "Thêm vai trò",
  "role.revoked": "Bỏ vai trò",
  "classroom.add_member": "Thêm học sinh vào lớp",
  "classroom.remove_member": "Đưa học sinh ra khỏi lớp",
  "classroom.change_code": "Đổi mã lớp",
  "assignment.publish": "Giao bài",
  "assignment_grade.save": "Chấm bài giao",
  "exam.withdraw": "Đóng kỳ thi để sửa",
  "scratch_submission.review": "Chấm dự án",
  "submission.rejudge": "Chấm lại bài nộp",
  "exam.publish": "Mở kỳ thi",
};
const actionName = (action: string) =>
  ACTIONS[action] ?? VERBS[action.split(".")[1] ?? ""] ?? action;

const KEYS: Record<string, string> = {
  status: "Tình trạng",
  reason: "Lý do",
  roles: "Vai trò",
  role: "Vai trò",
  publicNickname: "Biệt danh",
  points: "XP",
  score: "Điểm",
  version: "Bản số",
  note: "Ghi chú",
  via: "Làm từ",
  userId: "Học sinh",
};
const VALUES: Record<string, string> = {
  ...ACCOUNT_STATUSES,
  draft: "Bản nháp",
  review: "Chờ duyệt",
  published: "Đã mở",
  archived: "Đã cất",
  ...ROLE_NAMES,
  SUBMITTED: "Chờ chấm",
  REVIEWED: "Đã chấm",
  cli: "Dòng lệnh trên máy chủ",
};

function valueText(value: unknown): string {
  if (value === null || value === undefined || value === "") return "trống";
  if (Array.isArray(value)) return value.map(valueText).join(", ");
  if (typeof value === "string") return VALUES[value] ?? value;
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const record = (value: unknown) =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

/** Chữ học sinh hay giáo viên gõ (lý do, biệt danh) không đi qua bảng dịch. */
const FREE_TEXT = new Set(["reason", "note", "publicNickname"]);

function changes({ before, after }: AuditEntry): { key: string; text: ReactNode }[] {
  const [old, now] = [record(before), record(after)];
  return [...new Set([...Object.keys(old), ...Object.keys(now)])].map((key) => {
    const show = (value: unknown): ReactNode =>
      key === "userId" ? (
        <Link to={`/quan-tri/nguoi-dung/${String(value)}`}>Xem tài khoản</Link>
      ) : FREE_TEXT.has(key) && value ? (
        String(value)
      ) : (
        valueText(value)
      );
    const both = key in old && key in now && valueText(old[key]) !== valueText(now[key]);
    return {
      key,
      text: both ? (
        <>
          {show(old[key])} → {show(now[key])}
        </>
      ) : (
        show(key in now ? now[key] : old[key])
      ),
    };
  });
}

export function AuditPage() {
  const [params] = useSearchParams();
  const group = params.get("group") ?? "";
  const user = params.get("user");
  const query = new URLSearchParams(
    ["group", "user", "page"].flatMap((name) => {
      const value = params.get(name);
      return value ? [[name, value]] : [];
    }),
  ).toString();
  const load = useCallback(() => accounts.audit(new URLSearchParams(query)), [query]);
  const { state, retry } = useLoad(load);
  const to = (code: string) => {
    const next = new URLSearchParams();
    if (code) next.set("group", code);
    if (user) next.set("user", user);
    return `?${next}`;
  };
  return (
    <>
      <title>Nhật ký - ThayQuyt</title>
      <Band className="pt-4 pb-8">
        <WorkshopNav />
        <h1 className="text-4xl sm:text-5xl">Nhật ký</h1>
        <p className="mt-3">
          {user ? (
            <>
              Đang xem riêng <Link to={`/quan-tri/nguoi-dung/${user}`}>một tài khoản</Link>.{" "}
              <Link to="/quan-tri/nhat-ky">Xem tất cả</Link>
            </>
          ) : (
            "Ai đã đổi gì, lúc nào. Nhật ký không sửa hay xoá được từ trang này."
          )}
        </p>
      </Band>
      <nav aria-label="Lọc theo loại" className="mt-6 flex flex-wrap gap-x-6">
        {Object.entries({ "": "Tất cả", ...GROUPS }).map(([code, label]) => (
          <Link
            key={code}
            to={to(code)}
            aria-current={code === group ? "true" : undefined}
            className="tq-muc-loc"
          >
            {label}
          </Link>
        ))}
      </nav>
      <LoadView state={state} retry={retry} what="nhật ký">
        {({ data, meta }) => (
          <>
            <p role="status" className="mt-6 mb-3 text-muc-nhat">
              {meta.total} dòng
            </p>
            <ul className="border-t border-muc">
              {data.map((entry) => (
                <Entry key={entry.id} entry={entry} />
              ))}
            </ul>
            <Pages query={query} page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
          </>
        )}
      </LoadView>
    </>
  );
}

function Entry({ entry }: { entry: AuditEntry }) {
  const { action, actor, resourceType, resourceId, resourceName, createdAt } = entry;
  const group = GROUPS[resourceType] ?? resourceType;
  return (
    <li className="grid gap-x-6 border-b border-ke py-3 md:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="text-muc-nhat">
        <time dateTime={createdAt}>{submittedAt(createdAt)}</time>
        <p className="wrap-anywhere">
          {actor ? (
            <Link to={`/quan-tri/nguoi-dung/${actor.id}`}>{actor.displayName}</Link>
          ) : (
            "Máy chủ"
          )}
        </p>
      </div>
      <div className="min-w-0">
        <p>{actionName(action)}</p>
        <p className="text-muc-nhat wrap-anywhere">
          {group}
          {resourceName &&
            (resourceType === "user" && resourceId ? (
              <>
                {" "}
                <Link to={`/quan-tri/nguoi-dung/${resourceId}`}>{resourceName}</Link>
              </>
            ) : (
              ` ${resourceName}`
            ))}
        </p>
      </div>
      <dl className="min-w-0">
        {changes(entry).map(({ key, text }) => (
          <div key={key} className="wrap-anywhere">
            <dt className="inline text-muc-nhat">{KEYS[key] ?? key}: </dt>
            <dd className="inline">{text}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
