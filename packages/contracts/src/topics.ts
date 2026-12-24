import { z } from "zod";

/** Một bài thuộc về vài chủ đề là cùng, để danh sách theo chủ đề còn có nghĩa. */
export const MAX_TOPICS = 3;

/** Xếp theo thứ tự nên học: gợi ý bài kế tiếp đi theo thứ tự này. Thêm chủ đề thì đặt đúng chỗ. */
export const topicSchema = z.enum([
  "basics",
  "branch",
  "loop",
  "math",
  "array",
  "string",
  "function",
  "sort",
  "prefix",
  "greedy",
  "structure",
  "dp",
  "graph",
]);
export type Topic = z.infer<typeof topicSchema>;

/** Chủ đề khó nhất của bài, là chỗ bài đứng trên lộ trình. `null` là chưa gắn chủ đề. */
export function mainTopic(topics: Topic[]): Topic | null {
  return topicSchema.options.findLast((t) => topics.includes(t)) ?? null;
}
