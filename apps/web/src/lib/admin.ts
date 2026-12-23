import { judgeMonitorResponseSchema } from "@thayquyt/contracts";
import { authorized } from "./session.ts";

export const judgeRoom = {
  read: async () =>
    (await authorized("/admin/judge", judgeMonitorResponseSchema, { method: "GET" })).data,
  /** Trả về tình trạng mới sau khi đã xếp hàng lại. */
  rejudge: async (id: string) => {
    const path = `/admin/submissions/${id}/rejudge`;
    return (await authorized(path, judgeMonitorResponseSchema, { method: "POST" })).data;
  },
};
