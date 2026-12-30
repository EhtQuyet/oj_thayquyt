import { z } from "zod";
import { topicSchema } from "./topics.ts";

export const cppCheckpoints = [
  {
    topic: "basics",
    title: "Biến, kiểu dữ liệu và nhập xuất",
    code: "int a = 7, b = 2;\ncout << a / b;",
    options: ["3", "3.5", "4", "Em chưa biết"],
    answer: 0,
    why: "Khi cả hai toán hạng là số nguyên, phép chia số nguyên bỏ phần lẻ.",
  },
  {
    topic: "branch",
    title: "Rẽ nhánh",
    code: 'int n = 0;\nif (n > 0) cout << "A";\nelse if (n == 0) cout << "B";\nelse cout << "C";',
    options: ["A", "B", "C", "Em chưa biết"],
    answer: 1,
    why: "Điều kiện n > 0 sai, nhưng n == 0 đúng nên chương trình in B.",
  },
  {
    topic: "loop",
    title: "Vòng lặp",
    code: "int s = 0;\nfor (int i = 1; i <= 3; ++i) s += i;\ncout << s;",
    options: ["3", "5", "6", "Em chưa biết"],
    answer: 2,
    why: "Vòng lặp cộng lần lượt 1, 2 và 3, cho tổng bằng 6.",
  },
  {
    topic: "array",
    title: "Mảng một chiều",
    code: "int a[] = {4, 7, 9};\ncout << a[1];",
    options: ["4", "7", "9", "Em chưa biết"],
    answer: 1,
    why: "Chỉ số mảng bắt đầu từ 0 nên a[1] là phần tử thứ hai.",
  },
  {
    topic: "sort",
    title: "Tìm kiếm nhị phân",
    code: "",
    question:
      "Muốn tìm một giá trị bằng tìm kiếm nhị phân thông thường, em cần chuẩn bị dãy như thế nào?",
    options: ["Xếp dãy theo thứ tự", "Đảo dãy bất kỳ", "Xoá mọi số chẵn", "Em chưa biết"],
    answer: 0,
    why: "Thứ tự giúp em biết nên loại nửa nào sau khi so sánh với phần tử giữa.",
  },
] as const;

export const cppPath = "/tin-hoc/lo-trinh-cpp";
export const cppFoundationSlug = "cpp-cho-hoc-sinh-thcs";

export const cppPlacementInputSchema = z.object({
  answers: z.array(z.number().int().min(0).max(3)).length(cppCheckpoints.length),
});

export const cppPlacementSchema = z.object({
  score: z.number().int().min(0).max(cppCheckpoints.length),
  reviewTopic: topicSchema.nullable(),
  assessedAt: z.iso.datetime(),
});

export type CppPlacement = z.infer<typeof cppPlacementSchema>;

export function assessCpp(answers: readonly number[]): Pick<CppPlacement, "score" | "reviewTopic"> {
  const missing = cppCheckpoints.filter(({ answer }, index) => answers[index] !== answer);
  return { score: cppCheckpoints.length - missing.length, reviewTopic: missing[0]?.topic ?? null };
}

export const cppPathResponseSchema = z.object({
  data: z.object({
    placement: cppPlacementSchema.nullable(),
    solved: z.number().int().nonnegative(),
    finishedTrials: z.number().int().nonnegative(),
  }),
});
export type CppPathProgress = z.infer<typeof cppPathResponseSchema>["data"];
export const cppPlacementResponseSchema = z.object({ data: cppPlacementSchema });
