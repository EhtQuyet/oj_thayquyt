import { useState } from "react";
import { ApiRequestError } from "./lib/api.ts";

const messageOf = (error: unknown) =>
  error instanceof ApiRequestError ? error.message : "Chưa gửi được. Kiểm tra mạng rồi thử lại.";

/** Chạy lần lượt từng thao tác, chặn bấm chồng và giữ lỗi của lần gần nhất. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ message: string; issues: string[] } | null>(null);

  async function run(work: () => Promise<unknown>): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setFailure(null);
    try {
      await work();
      return true;
    } catch (error) {
      const issues = error instanceof ApiRequestError ? error.issues.map((i) => i.message) : [];
      setFailure({ message: messageOf(error), issues });
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, failure, run };
}

export function TaskFailure({ failure }: { failure: ReturnType<typeof useTask>["failure"] }) {
  if (!failure) return null;
  return (
    <div role="alert" className="mt-3 text-but-do">
      <p className="font-semibold">{failure.message}</p>
      {failure.issues.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {failure.issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
