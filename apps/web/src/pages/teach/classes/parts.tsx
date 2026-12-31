import {
  DEFAULT_SUBJECT,
  fromLocalTime,
  type Subject,
  subjectSchema,
  type TeacherClassroom,
  toLocalTime,
} from "@thayquyt/contracts";
import { Button, Chips, TextField } from "@thayquyt/ui";
import { useTeachingSubject } from "../../../lib/here.ts";
import { subjectOptions } from "../../../lib/subjects.ts";
import type { ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { z } from "zod";
import { useSubmit } from "../../../lib/use-submit.ts";
import { useCreateWithAi } from "../ai-draft.tsx";
import { FormFailure } from "../../account/parts.tsx";

/** Màn hẹp thì dãy phần cuộn ngang: kéo mục đang mở vào giữa tầm nhìn. */
const reveal = (link: HTMLAnchorElement | null) => {
  const row = link?.parentElement;
  if (row) row.scrollLeft = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2;
};

/** Các phần của một trang, mục đang mở nằm trên URL. Mục đầu là mặc định. */
export function useSection<K extends string>(
  sections: Record<K, string>,
  first: NoInfer<K>,
  {
    counts = {},
    hidden = [],
    keep = {},
  }: {
    /** Số đứng sau tên phần, ví dụ số bài đang giao. */
    counts?: Partial<Record<NoInfer<K>, number>>;
    /** Phần không có gì để xem ở đây. */
    hidden?: NoInfer<K>[];
    /** Giá trị khác trên URL cần giữ khi đổi phần. */
    keep?: Record<string, string>;
  } = {},
) {
  const wanted = useSearchParams()[0].get("muc");
  const names = (Object.keys(sections) as K[]).filter((name) => !hidden.includes(name));
  const here = names.find((n) => n === wanted) ?? first;
  const tabs = (
    <nav aria-label="Phần đang xem" className="tq-the-muc">
      {names.map((name) => (
        <Link
          key={name}
          ref={name === here ? reveal : undefined}
          to={`?${new URLSearchParams({ ...keep, muc: name })}`}
          preventScrollReset
          aria-current={name === here ? "true" : undefined}
          className="tq-the-nut"
        >
          {sections[name]}
          {counts[name] !== undefined && <span className="tq-so-muc">{counts[name]}</span>}
        </Link>
      ))}
    </nav>
  );
  return { here, tabs };
}

/** Ô ngày giờ, luôn hiểu là giờ Việt Nam. */
export function MomentField({
  value,
  onChange,
  ...rest
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  disabled?: boolean;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <TextField
      {...rest}
      type="datetime-local"
      value={value ? toLocalTime(value) : ""}
      onChange={(e) => onChange(e.target.value ? fromLocalTime(e.target.value) : null)}
    />
  );
}

export interface PaneProps {
  room: TeacherClassroom;
  onChange: (room: TeacherClassroom) => void;
}

/** Đặt tên rồi tạo, phần còn lại soạn ở trang riêng. */
export function NewForm({
  label,
  placeholder,
  action,
  max = 120,
  ai = false,
  withSubject = false,
  create,
}: {
  label: string;
  placeholder: string;
  action: string;
  max?: number;
  /** Có thêm nút tạo rồi mở luôn khung AI. */
  ai?: boolean;
  /** Hỏi luôn môn học. */
  withSubject?: boolean;
  /** Tạo xong thì trả về đường dẫn cần mở. */
  create: (title: string, subject: Subject) => Promise<string>;
}) {
  const navigate = useNavigate();
  const teaching = useTeachingSubject() ?? DEFAULT_SUBJECT;
  const { next, plain, aiButton } = useCreateWithAi();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: z.object({
      title: z.string().trim().min(1, "Nhập tên").max(max, `Dài tối đa ${max} ký tự`),
      subject: subjectSchema.default(teaching),
    }),
    async send({ title, subject }) {
      await navigate(next(await create(title, subject)));
    },
  });
  return (
    <form noValidate aria-label={action} className="grid gap-5" onSubmit={(e) => void onSubmit(e)}>
      <TextField
        name="title"
        label={label}
        placeholder={placeholder}
        maxLength={max}
        error={errors.title}
      />
      {withSubject && (
        <Chips name="subject" legend="Môn" options={subjectOptions()} defaultValue={teaching} />
      )}
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending} onClick={plain}>
          {pending ? "Đang tạo" : action}
        </Button>
        {ai && aiButton(pending)}
      </div>
    </form>
  );
}
