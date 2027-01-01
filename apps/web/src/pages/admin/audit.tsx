import type { AuditEntry, Subject } from "@thayquyt/contracts";
import { type ReactNode, useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { ListFrame, Total } from "../../list-frame.tsx";
import { DeskHead } from "../../page-head.tsx";
import { ACCOUNT_STATUSES, accounts, ROLE_NAMES } from "../../lib/admin.ts";
import { subjectName } from "../../lib/subjects.ts";
import { clockAt, dayOf, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Paged } from "../../paged.tsx";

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
  contest: "Contest",
  paper: "Đề thi",
  post: "Bảng tin",
  assistant: "Bot hỏi đáp",
};
/** Loại hiếm gặp: có tên trên nhãn nhưng không có mục lọc riêng. */
const KINDS: Record<string, string> = {
  ...GROUPS,
  quiz: "Trắc nghiệm",
  document: "Tài liệu",
  subject: "Môn học",
  comment: "Bình luận",
  journey: "Hành trình",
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
  remove: "Gỡ xuống",
};
const ACTIONS: Record<string, string> = {
  "user.suspend": "Khoá tài khoản",
  "user.restore": "Mở khoá tài khoản",
  "user.roles": "Đổi vai trò",
  "user.adjust_xp": "Điều chỉnh XP",
  "user.send_reset": "Gửi thư đặt lại mật khẩu",
  "user.clear_nickname": "Gỡ biệt danh",
  "user.clear_avatar": "Gỡ ảnh đại diện",
  "user.erase": "Xoá tài khoản",
  "role.granted": "Thêm vai trò",
  "role.revoked": "Bỏ vai trò",
  "user.reset_password": "Cấp mật khẩu mới",
  "classroom.create_accounts": "Tạo tài khoản cho lớp",
  "comment.remove": "Gỡ bình luận",
  "comment.keep": "Giữ bình luận bị báo cáo",
  "classroom.add_member": "Thêm học sinh vào lớp",
  "classroom.remove_member": "Đưa học sinh ra khỏi lớp",
  "classroom.change_code": "Đổi mã lớp",
  "assignment.publish": "Giao bài",
  "quiz.share": "Đổi quyền xem bộ trắc nghiệm",
  "document.share": "Đổi quyền xem tài liệu",
  "assignment_grade.save": "Chấm bài giao",
  "exam.withdraw": "Đóng kỳ thi để sửa",
  "scratch_submission.review": "Chấm dự án",
  "submission.rejudge": "Chấm lại bài nộp",
  "exam.publish": "Mở kỳ thi",
  "contest.publish": "Mở contest",
  "contest.update": "Sửa contest đã mở",
  "contest.withdraw": "Đóng contest để sửa",
  "subject.create": "Thêm môn học",
  "subject.update": "Sửa môn học",
  "subject.delete": "Xoá môn học",
  "assistant.save": "Đổi cấu hình bot",
  "assistant.remove_key": "Xoá khoá API của bot",
};
/** Màu nhãn theo loại, để lướt nhanh. Chữ luôn đi kèm. */
const COLORS: Record<string, string> = {
  user: "do",
  course: "vang",
  problem: "troi",
  submission: "troi",
  scratch_activity: "tim",
  scratch_submission: "tim",
};
export const actionName = (action: string) =>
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
  enabled: "Bật",
  model: "Model",
  dailyLimit: "Câu mỗi người một ngày",
  totalDailyLimit: "Câu cả trang một ngày",
  keyChanged: "Đổi khoá API",
  title: "Tên",
  name: "Tên",
  slug: "Đường dẫn",
  open: "Đang mở",
  subject: "Môn",
  startsAt: "Bắt đầu",
  endsAt: "Kết thúc",
  userIds: "Số tài khoản",
  classroomId: "Lớp",
};
const VALUES: Record<string, string> = {
  ...ACCOUNT_STATUSES,
  draft: "Bản nháp",
  private: "Chỉ người soạn thấy",
  open: "Mở cho học sinh",
  review: "Chờ duyệt",
  published: "Đã mở",
  archived: "Đã cất",
  ...ROLE_NAMES,
  SUBMITTED: "Chờ chấm",
  REVIEWED: "Đã chấm",
  cli: "Dòng lệnh trên máy chủ",
  true: "có",
  false: "không",
};

function valueText(value: unknown): string {
  if (value === null || value === undefined || value === "") return "trống";
  if (Array.isArray(value)) return value.map(valueText).join(", ");
  if (typeof value === "string" || typeof value === "boolean") {
    return VALUES[String(value)] ?? String(value);
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const record = (value: unknown) =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

/** Chữ học sinh hay giáo viên gõ (lý do, biệt danh) không đi qua bảng dịch. */
const FREE_TEXT = new Set(["reason", "note", "publicNickname", "title", "name", "slug"]);

function changes({ before, after }: AuditEntry): { key: string; text: ReactNode }[] {
  const [old, now] = [record(before), record(after)];
  return [...new Set([...Object.keys(old), ...Object.keys(now)])].map((key) => {
    const show = (value: unknown): ReactNode =>
      key === "userId" ? (
        <Link to={`/quan-tri/nguoi-dung/${String(value)}`}>Xem tài khoản</Link>
      ) : key === "classroomId" ? (
        <Link to={`/soan/lop/${String(value)}`}>Xem lớp</Link>
      ) : key === "userIds" && Array.isArray(value) ? (
        value.length
      ) : key === "subject" ? (
        subjectName(value as Subject)
      ) : (key === "startsAt" || key === "endsAt") && value ? (
        submittedAt(String(value))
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
      <DeskHead
        icon="clock"
        title="Nhật ký"
        lead={
          user ? (
            <>
              Đang xem riêng <Link to={`/quan-tri/nguoi-dung/${user}`}>một tài khoản</Link>.{" "}
              <Link to="/quan-tri/nhat-ky">Xem tất cả</Link>
            </>
          ) : (
            "Ai đã đổi gì, lúc nào. Nhật ký không sửa hay xoá được từ trang này."
          )
        }
      />
      <ListFrame
        tabs={
          <nav aria-label="Lọc theo loại" className="tq-loc-nhanh">
            {Object.entries({ "": "Tất cả", ...GROUPS }).map(([code, label]) => (
              <Link
                key={code}
                to={to(code)}
                aria-current={code === group ? "true" : undefined}
                className="tq-muc-loc"
              >
                {label}
                {code === group && <Total of={state} />}
              </Link>
            ))}
          </nav>
        }
      >
        <LoadView state={state} retry={retry} what="nhật ký">
          {({ data, meta }) => (
            <Paged meta={meta} unit="dòng">
              {byDay(data).map(([day, entries]) => (
                <section key={day}>
                  <h2 className="border-t border-ke bg-chinh-nhat px-5 py-2 font-chinh text-sm font-semibold">
                    {day}
                  </h2>
                  <ul className="tq-ds">
                    {entries.map((entry) => (
                      <Entry key={entry.id} entry={entry} />
                    ))}
                  </ul>
                </section>
              ))}
            </Paged>
          )}
        </LoadView>
      </ListFrame>
    </>
  );
}

function byDay(entries: AuditEntry[]): [string, AuditEntry[]][] {
  const days = new Map<string, AuditEntry[]>();
  for (const entry of entries) {
    const day = dayOf(entry.createdAt);
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  return [...days];
}

function Entry({ entry }: { entry: AuditEntry }) {
  const { action, actor, resourceType, resourceId, resourceName, createdAt } = entry;
  const group = KINDS[resourceType] ?? resourceType;
  return (
    <li className="grid gap-x-6 md:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)] md:items-start">
      <div className="text-muc-nhat">
        <time dateTime={createdAt}>{clockAt(createdAt)}</time>
        <p className="wrap-anywhere">
          {actor ? (
            <Link to={`/quan-tri/nguoi-dung/${actor.id}`}>{actor.displayName}</Link>
          ) : (
            "Máy chủ"
          )}
        </p>
      </div>
      <div className="min-w-0">
        <p className="font-medium">{actionName(action)}</p>
        <p className="text-muc-nhat wrap-anywhere">
          <span className="tq-nhan mr-1.5" data-mau={COLORS[resourceType]}>
            {group}
          </span>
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
