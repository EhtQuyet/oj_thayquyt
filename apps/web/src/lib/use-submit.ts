import { type FormEvent, useState } from "react";
import { flushSync } from "react-dom";
import type { z } from "zod";
import { ApiRequestError, fieldErrors } from "./api.ts";

type Values = Record<string, unknown>;

interface Options<S extends z.ZodType> {
  schema: S;
  send: (input: z.output<S>) => Promise<unknown>;
  /** Đổi giá trị trong form (toàn chuỗi) sang dạng schema cần. */
  read?: (values: Values) => Values;
  /** Mở phần chứa form ra, để đặt con trỏ vào ô sai được. */
  onInvalid?: () => void;
}

/** Kiểm tra form bằng đúng schema của API, gửi một lần mỗi lượt và đưa con trỏ tới ô sai đầu tiên. */
export function useSubmit<S extends z.ZodType>({
  schema,
  send,
  read = (v) => v,
  onInvalid,
}: Options<S>) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<{ code: string; message: string } | null>(null);
  const [status, setStatus] = useState<"idle" | "pending" | "done">("idle");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "pending") return;
    const form = event.currentTarget;
    const showErrors = (next: Record<string, string>) => {
      setErrors(next);
      const first = [...form.elements].find((el) => (el.getAttribute("name") ?? "") in next);
      if (onInvalid) flushSync(onInvalid);
      if (first instanceof HTMLElement) first.focus();
    };

    setFailure(null);
    const parsed = schema.safeParse(read(Object.fromEntries(new FormData(form))));
    if (!parsed.success) {
      setStatus("idle");
      showErrors(
        fieldErrors(
          parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        ),
      );
      return;
    }
    setErrors({});
    setStatus("pending");
    try {
      await send(parsed.data);
      setStatus("done");
    } catch (error) {
      setStatus("idle");
      if (error instanceof ApiRequestError) {
        if (Object.keys(error.fields).length > 0) showErrors(error.fields);
        else setFailure(error);
      } else {
        setFailure({ code: "NETWORK", message: "Chưa gửi được. Kiểm tra mạng rồi thử lại." });
      }
    }
  }

  return { errors, failure, status, pending: status === "pending", onSubmit };
}
