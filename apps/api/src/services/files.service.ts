import { UPLOADS_PER_10_MINUTES, uploadQuerySchema } from "@thayquyt/contracts";
import type { ServiceSchema } from "moleculer";
import { actionFactory } from "../action.ts";
import type { Dependencies } from "../app.ts";
import { AUTHORS } from "../courses/workflow.ts";
import { AppError } from "../errors.ts";
import { saveUpload } from "../files/store.ts";
import { enforceLimit } from "../rate-limit.ts";

/** Nhận tệp. Thân request là chính tệp đó, tên và mục đích nằm ở query. */
export function filesService(deps: Dependencies): ServiceSchema {
  const { db, limiter, storage } = deps;
  const defineAction = actionFactory(deps);
  return {
    name: "files",
    actions: {
      upload: defineAction({
        access: "user",
        // Mạng trường yếu có thể gửi 10 MB rất lâu.
        timeout: 180_000,
        input: uploadQuerySchema,
        async handler({ input, user, meta, stream }) {
          const forAuthors = ["lesson_image", "lesson_file", "course_cover"].includes(
            input.purpose,
          );
          const mayWrite = [...AUTHORS, "admin" as const].some((r) => user.roles.includes(r));
          if (forAuthors && !mayWrite) {
            throw new AppError(403, "FORBIDDEN", "Bạn không có quyền thực hiện việc này");
          }
          await enforceLimit(limiter, `upload:${user.id}`, UPLOADS_PER_10_MINUTES, 600);
          const data = await saveUpload(db, storage, user.id, input, stream);
          meta.$statusCode = 201;
          return { data };
        },
      }),
    },
  };
}
