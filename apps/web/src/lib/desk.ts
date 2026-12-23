import { type Desk, deskResponseSchema } from "@thayquyt/contracts";
import { useEffect, useState } from "react";
import { authorized } from "./session.ts";

/**
 * Số việc đang chờ, hỏi lại mỗi khi `at` đổi (chuyển trang) để vừa chấm xong là số giảm.
 * null thì không hỏi. Không hỏi được thì giữ số cũ: đây chỉ là gợi ý, không chặn việc gì.
 */
export function useDesk(at: string | null): Desk | null {
  const [desk, setDesk] = useState<Desk | null>(null);
  useEffect(() => {
    if (at === null) return;
    let left = false;
    authorized("/teacher/desk", deskResponseSchema, { method: "GET" }).then(
      ({ data }) => {
        if (!left) setDesk(data);
      },
      () => undefined,
    );
    return () => {
      left = true;
    };
  }, [at]);
  return at === null ? null : desk;
}
