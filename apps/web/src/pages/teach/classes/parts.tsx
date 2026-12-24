import { fromLocalTime, type TeacherClassroom, toLocalTime } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { z } from "zod";
import { useSubmit } from "../../../lib/use-submit.ts";
import { useCreateWithAi } from "../ai-draft.tsx";
import { FormFailure } from "../../account/parts.tsx";

/** Các phần của một trang, mục đang mở nằm trên URL. Mục đầu là mặc định. */
export function useSection<K extends string>(
  sections: Record<K, string>,
  first: NoInfer<K>,
  /** Số đứng sau tên phần, ví dụ số bài đang giao. */
  counts: Partial<Record<NoInfer<K>, number>> = {},
) {
  const wanted = useSearchParams()[0].get("muc");
  const names = Object.keys(sections) as K[];
  const here = names.find((n) => n === wanted) ?? first;
  const tabs = (
    <nav aria-label="Phần đang xem" className="flex flex-wrap gap-1.5 pt-5">
      {names.map((name) => (
        <Link
          key={name}
          to={`?muc=${name}`}
          preventScrollReset
          aria-current={name === here ? "true" : undefined}
          className="tq-muc-loc"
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

/** Tiêu đề của một phần kèm nút tạo mới; bấm thì mở ô đặt tên. */
export function Head({
  title,
  action,
  form,
  start = false,
}: {
  title: string;
  action: string;
  form: (close: () => void) => ReactNode;
  start?: boolean;
}) {
  const [open, setOpen] = useState(start);
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl">{title}</h2>
        <Button
          variant={open ? "secondary" : "primary"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Để sau" : action}
        </Button>
      </div>
      {open && form(() => setOpen(false))}
    </div>
  );
}

/** Đặt tên rồi tạo, phần còn lại soạn ở trang riêng. */
export function NewForm({
  label,
  placeholder,
  action,
  max = 120,
  ai = false,
  create,
}: {
  label: string;
  placeholder: string;
  action: string;
  max?: number;
  /** Có thêm nút tạo rồi mở luôn khung AI. */
  ai?: boolean;
  /** Tạo xong thì trả về đường dẫn cần mở. */
  create: (title: string) => Promise<string>;
}) {
  const navigate = useNavigate();
  const { next, plain, aiButton } = useCreateWithAi();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: z.object({
      title: z.string().trim().min(1, "Nhập tên").max(max, `Dài tối đa ${max} ký tự`),
    }),
    send: async ({ title }) => navigate(next(await create(title))),
  });
  return (
    <form
      noValidate
      aria-label={action}
      className="tq-khung mt-6 grid max-w-3xl items-end gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto]"
      onSubmit={(e) => void onSubmit(e)}
    >
      <TextField
        name="title"
        label={label}
        placeholder={placeholder}
        maxLength={max}
        error={errors.title}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending} onClick={plain}>
          {pending ? "Đang tạo" : action}
        </Button>
        {ai && aiButton(pending)}
      </div>
      {failure && (
        <div className="sm:col-span-2">
          <FormFailure>{failure.message}</FormFailure>
        </div>
      )}
    </form>
  );
}
