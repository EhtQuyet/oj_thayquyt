import { fromLocalTime, toLocalTime } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { z } from "zod";
import { useSubmit } from "../../../lib/use-submit.ts";
import { FormFailure } from "../../account/parts.tsx";

/** Các phần của một trang, mục đang mở nằm trên URL. Mục đầu là mặc định. */
export function useSection<K extends string>(sections: Record<K, string>, first: NoInfer<K>) {
  const wanted = useSearchParams()[0].get("muc");
  const names = Object.keys(sections) as K[];
  const here = names.find((n) => n === wanted) ?? first;
  const tabs = (
    <nav aria-label="Phần đang xem" className="flex flex-wrap gap-x-6 border-b-3 border-ke pt-6">
      {names.map((name) => (
        <Link
          key={name}
          to={`?muc=${name}`}
          preventScrollReset
          aria-current={name === here ? "true" : undefined}
          className="tq-muc-loc"
        >
          {sections[name]}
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

/** Đặt tên rồi tạo, phần còn lại soạn ở trang riêng. */
export function NewForm({
  label,
  placeholder,
  action,
  max = 120,
  create,
}: {
  label: string;
  placeholder: string;
  action: string;
  max?: number;
  /** Tạo xong thì trả về đường dẫn cần mở. */
  create: (title: string) => Promise<string>;
}) {
  const navigate = useNavigate();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: z.object({
      title: z.string().trim().min(1, "Nhập tên").max(max, `Dài tối đa ${max} ký tự`),
    }),
    send: async ({ title }) => navigate(await create(title)),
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
      <Button type="submit" disabled={pending}>
        {pending ? "Đang tạo" : action}
      </Button>
      {failure && (
        <div className="sm:col-span-2">
          <FormFailure>{failure.message}</FormFailure>
        </div>
      )}
    </form>
  );
}
