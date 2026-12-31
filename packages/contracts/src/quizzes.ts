import { z } from "zod";
import { id, text, whole } from "./fields.ts";
import { fileRefSchema } from "./files.ts";
import { shareStatusSchema } from "./library.ts";
import { sameAnswer } from "./math-value.ts";
import { randomFrom, tryVariant } from "./variants.ts";
import { newSubjectFields, subjectFields, subjectSchema, subjectShown } from "./subjects.ts";

export const MAX_QUESTIONS = 60;
export const MAX_OPTIONS = 8;
/** Câu đúng/sai của đề tốt nghiệp THPT: một phần dẫn và đúng bốn ý, em xét từng ý. */
export const STATEMENT_COUNT = 4;
/** Phần điểm theo số ý trả lời đúng, theo Quyết định 764/QĐ-BGDĐT năm 2024. */
export const STATEMENT_SHARES = [0, 0.1, 0.25, 0.5, 1] as const;
export const MAX_ACCEPTED = 10;
export const MAX_ANSWER_LENGTH = 200;
/** Bài tự luận gõ được dài chừng này, và kèm tối đa chừng này ảnh hoặc tệp PDF. */
export const MAX_ESSAY_LENGTH = 5000;
export const MAX_ESSAY_FILES = 6;
export const MAX_RUBRIC = 12;
export const MAX_HINTS = 5;
export const MAX_VARS = 6;
/** Chỗ trống trong câu điền ô được viết thế này ở phần câu hỏi. */
export const BLANK = "[?]";

export const questionTypeSchema = z.enum([
  "single",
  "multiple",
  "true_false",
  "statements",
  "short",
  /** Điền vào các ô trống nằm trong câu. */
  "fill",
  /** Đặt tính rồi tính, điền kết quả theo hàng. */
  "column",
  /** Nối mỗi ý bên trái với một ý bên phải. */
  "match",
  /** Xếp các thẻ theo đúng thứ tự. */
  "order",
  /** Đánh dấu điểm hoặc vẽ đường trên mặt phẳng toạ độ. */
  "graph",
  /** Tự luận: gõ hoặc chụp bài làm, giáo viên chấm. */
  "essay",
]);
export type QuestionType = z.infer<typeof questionTypeSchema>;

/** Mức độ của câu, theo cách chia trong ma trận đề kiểm tra. */
export const questionLevelSchema = z.enum(["recall", "understand", "apply"]);
export type QuestionLevel = z.infer<typeof questionLevelSchema>;
/** Tên chủ đề do thầy cô đặt. Thừa dấu cách thì vẫn là một chủ đề. */
export const topicNameSchema = text(60).transform((v) => v.normalize("NFC").replace(/\s+/g, " "));

const key = z.string().min(1).max(40);
const optionSchema = z.object({
  id: key,
  text: text(500).min(1, "Nhập đáp án"),
  /** Đáp án đúng. Với câu bốn ý thì là ý này đúng hay sai. */
  correct: z.boolean(),
  /** Ý bên phải của câu nối. Có mã riêng để đề gửi đi không lộ cặp nào đi với nhau. */
  pair: z.object({ id: key, text: text(300).min(1, "Nhập ý bên phải") }).optional(),
});
export type QuestionOption = z.infer<typeof optionSchema>;

/** Hình đi kèm câu hỏi: hình vẽ, đồ thị, sơ đồ thí nghiệm. */
export const questionImageSchema = z.object({
  fileId: z.uuid("Chọn ảnh"),
  alt: text(300).min(1, "Tả ngắn trong ảnh có gì"),
});
/** Link xem ảnh theo mã tệp. Link ngắn hạn nên không lưu cùng câu hỏi, và không kèm tên tệp gốc. */
export const questionImagesSchema = z.record(z.string(), z.string());
export type QuestionImages = z.infer<typeof questionImagesSchema>;

/** Điểm có phần lẻ như đề thi: 0,25 hay 0,5. Gõ dấu phẩy hay dấu chấm đều được. */
const roundPoints = (value: number) => Math.round(value * 100) / 100;
const pointsBetween = (least: number) =>
  z
    .union([z.number(), z.string()])
    .transform((v) => (typeof v === "string" ? Number(v.trim().replace(",", ".") || NaN) : v))
    .pipe(
      z
        .number("Nhập một số")
        .min(least, `Từ ${String(least).replace(".", ",")} tới 100 điểm`)
        .max(100, `Từ ${String(least).replace(".", ",")} tới 100 điểm`)
        .refine((v) => Math.abs(v * 20 - Math.round(v * 20)) < 1e-6, "Điểm lẻ tới 0,05"),
    )
    .transform(roundPoints);

/** Một ý trong thang chấm bài tự luận. */
const rubricSchema = z.object({
  id: key,
  text: text(500).min(1, "Nhập ý chấm"),
  points: pointsBetween(0.05),
});
export type RubricItem = z.output<typeof rubricSchema>;

const COLUMN_NUMBER = /^\d{1,7}$/;
export const columnSchema = z.object({
  a: text(40).min(1, "Nhập số"),
  op: z.enum(["+", "-", "×"]),
  b: text(40).min(1, "Nhập số"),
});
export type ColumnSum = z.infer<typeof columnSchema>;
/** Kết quả của phép đặt tính; null khi hai số chưa hợp lệ. */
export function columnResult({ a, op, b }: ColumnSum): string | null {
  if (!COLUMN_NUMBER.test(a) || !COLUMN_NUMBER.test(b)) return null;
  const [x, y] = [Number(a), Number(b)];
  const value = op === "+" ? x + y : op === "-" ? x - y : x * y;
  return value < 0 ? null : String(value);
}

const coordinate = z.number("Nhập một số").min(-1000).max(1000);
const pointSchema = z.object({ x: coordinate, y: coordinate });
export type Point = z.infer<typeof pointSchema>;
export const graphTaskSchema = z.enum(["points", "line", "parabola", "polygon"]);
export type GraphTask = z.infer<typeof graphTaskSchema>;
const rangeSchema = z
  .tuple([z.number().int().min(-50).max(50), z.number().int().min(-50).max(50)])
  .refine(([from, to]) => to - from >= 2 && to - from <= 40, "Trục dài từ 2 tới 40 ô");
const graphShown = {
  x: rangeSchema,
  y: rangeSchema,
  /** Điểm bám vào lưới cách nhau chừng này. */
  step: z.union([z.literal(1), z.literal(0.5)]),
  task: graphTaskSchema,
  /** Đồ thị vẽ sẵn, viết theo x: "x^2 - 2". */
  curves: z.array(text(100).min(1, "Nhập công thức")).max(4),
  /** Điểm có sẵn trong hình. */
  marks: z.array(pointSchema.extend({ label: text(4) })).max(8),
};
export const graphSchema = z.object({
  ...graphShown,
  /** Các điểm đúng. Đường thẳng: hai điểm bất kỳ trên đường. Parabol: đỉnh rồi một điểm khác. */
  targets: z.array(pointSchema).min(1, "Đặt điểm đúng").max(MAX_OPTIONS),
});
export type Graph = z.output<typeof graphSchema>;
export const publicGraphSchema = z.object({ ...graphShown, count: z.number().int() });
export type PublicGraph = z.output<typeof publicGraphSchema>;

/** Rộng hơn toạ độ vì phép đặt tính của tiểu học dùng số có sáu chữ số. */
const varied = z.number("Nhập một số").min(-1_000_000).max(1_000_000);
/** Một số đổi theo từng học sinh: chọn ngẫu nhiên từ min tới max, cách nhau step. */
const variableSchema = z.object({
  name: z.string().regex(/^[a-df-z]$/, "Đặt tên bằng một chữ thường, trừ chữ e"),
  min: varied,
  max: varied,
  step: z.number("Nhập một số").min(0.01, "Bước từ 0,01").max(100),
});
export type Variable = z.infer<typeof variableSchema>;

/** Câu hỏi đầy đủ, có đáp án đúng. Chỉ trả cho người soạn, hoặc khi đã tới lúc công bố. */
export const questionSchema = z
  .object({
    id,
    type: questionTypeSchema,
    prompt: text(3000).min(1, "Nhập câu hỏi"),
    /** Đoạn code đi kèm câu hỏi. Không trim vì khoảng trắng đầu dòng là một phần của code. */
    code: z
      .string()
      .max(4000, "Dài tối đa 4000 ký tự")
      .regex(/^[^\0]*$/, "Có ký tự lạ"),
    image: questionImageSchema.optional(),
    options: z.array(optionSchema).max(MAX_OPTIONS, `Tối đa ${MAX_OPTIONS} đáp án`),
    /** Các cách viết được tính là đúng của câu trả lời ngắn. */
    accepted: z
      .array(text(MAX_ANSWER_LENGTH).min(1, "Nhập đáp án"))
      .max(MAX_ACCEPTED, `Tối đa ${MAX_ACCEPTED} cách viết`),
    points: pointsBetween(0.05),
    explanation: text(4000),
    /** "value": câu trả lời được so theo giá trị toán học. Bỏ trống: so theo cách viết. */
    check: z.enum(["value"]).optional(),
    /** Gợi ý mở lần lượt, chỉ có khi tự luyện. */
    hints: z
      .array(text(1000).min(1, "Nhập gợi ý"))
      .max(MAX_HINTS, `Tối đa ${MAX_HINTS} gợi ý`)
      .optional(),
    rubric: z.array(rubricSchema).max(MAX_RUBRIC, `Tối đa ${MAX_RUBRIC} ý`).optional(),
    column: columnSchema.optional(),
    graph: graphSchema.optional(),
    /** Câu đổi số: chữ trong [[a+b]] được tính ra số riêng cho từng lượt làm. */
    vars: z.array(variableSchema).max(MAX_VARS, `Tối đa ${MAX_VARS} số`).optional(),
    /** Điều kiện của các số, cách nhau bằng dấu chấm phẩy: "a > b; a != 2b". */
    rule: text(200).optional(),
    /** Để tìm và bốc câu trong ngân hàng. Câu soạn từ trước thì chưa có. */
    topic: topicNameSchema.optional(),
    level: questionLevelSchema.nullable().optional(),
  })
  .superRefine((question, ctx) => {
    const { type, options, accepted, prompt, rubric, column, graph, points, vars } = question;
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    const varied = (vars?.length ?? 0) > 0;
    const sameIds = new Set(options.map((o) => o.id)).size < options.length;
    const correct = options.filter((o) => o.correct).length;
    if (varied) {
      const names = (vars ?? []).map((v) => v.name);
      if (new Set(names).size < names.length) return issue("vars", "Hai số trùng tên");
      if ((vars ?? []).some((v) => v.max < v.min)) {
        return issue("vars", "Số lớn nhất phải từ số nhỏ nhất trở lên");
      }
      if (type === "graph") return issue("vars", "Câu vẽ đồ thị chưa đổi số được");
      // Mồi cố định để cùng một câu thì lần nào kiểm cũng ra một kết quả.
      const made = tryVariant(question, randomFrom(question.id));
      if (!made.ok) issue("vars", made.message);
    }
    switch (type) {
      case "short":
        if (accepted.length === 0) issue("accepted", "Ghi ít nhất một đáp án đúng");
        return;
      case "essay": {
        const list = rubric ?? [];
        if (list.length === 0) return issue("rubric", "Ghi ít nhất một ý chấm");
        if (new Set(list.map((r) => r.id)).size < list.length) issue("rubric", "Hai ý trùng mã");
        if (roundPoints(totalPoints(list)) !== points) {
          issue("rubric", "Tổng điểm các ý phải bằng điểm của câu");
        }
        return;
      }
      case "fill": {
        const blanks = blanksIn(prompt);
        if (blanks === 0) issue("prompt", `Gõ ${BLANK} vào chỗ cần điền`);
        else if (blanks > MAX_OPTIONS) issue("prompt", `Tối đa ${MAX_OPTIONS} ô trống`);
        else if (accepted.length !== blanks) {
          issue("accepted", `Có ${blanks} ô trống nên cần đúng ${blanks} dòng đáp án`);
        }
        return;
      }
      case "column":
        if (!column) issue("column", "Nhập hai số");
        else if (!varied && columnResult(column) === null) {
          issue("column", "Dùng hai số tự nhiên có tới 7 chữ số, số trừ không lớn hơn số bị trừ");
        }
        return;
      case "graph": {
        if (!graph) return issue("graph", "Đặt điểm đúng trên hình");
        const need = { points: 1, line: 2, parabola: 2, polygon: 3 }[graph.task];
        const exact = graph.task === "line" || graph.task === "parabola";
        const count = graph.targets.length;
        if (count < need || (exact && count !== need)) {
          return issue("graph", `Đặt ${exact ? "đúng" : "ít nhất"} ${need} điểm đúng`);
        }
        const keys = new Set(graph.targets.map(({ x, y }) => `${x};${y}`));
        if (keys.size < count) return issue("graph", "Hai điểm đúng trùng nhau");
        const [p, q] = graph.targets;
        if (exact && p && q && p.x === q.x && graph.task === "parabola") {
          issue("graph", "Điểm thứ hai của parabol phải khác hoành độ với đỉnh");
        }
        const inside = ({ x, y }: Point) =>
          x >= graph.x[0] && x <= graph.x[1] && y >= graph.y[0] && y <= graph.y[1];
        if (!graph.targets.every(inside)) issue("graph", "Có điểm nằm ngoài hình");
        return;
      }
      case "match":
        if (options.length < 2) issue("options", "Cần ít nhất hai cặp");
        else if (options.some((o) => !o.pair))
          issue("options", "Mỗi ý bên trái cần một ý bên phải");
        else if (sameIds || new Set(options.map((o) => o.pair?.id)).size < options.length) {
          issue("options", "Hai ý trùng mã");
        }
        return;
      case "order":
        if (options.length < 2) issue("options", "Cần ít nhất hai thẻ");
        else if (sameIds) issue("options", "Hai thẻ trùng mã");
        return;
      case "statements":
        if (options.length !== STATEMENT_COUNT) issue("options", `Cần đúng ${STATEMENT_COUNT} ý`);
        else if (sameIds) issue("options", "Hai ý trùng mã");
        return;
      default:
        if (options.length < 2) issue("options", "Cần ít nhất hai đáp án");
        else if (sameIds) issue("options", "Hai đáp án trùng mã");
        else if (correct === 0) issue("options", "Đánh dấu đáp án đúng");
        else if (type !== "multiple" && correct > 1) issue("options", "Chỉ một đáp án đúng");
    }
  });
export const blanksIn = (prompt: string) => prompt.split(BLANK).length - 1;
export type Question = z.output<typeof questionSchema>;

export const questionsSchema = z
  .array(questionSchema)
  .max(MAX_QUESTIONS, `Tối đa ${MAX_QUESTIONS} câu`)
  .refine((list) => new Set(list.map((q) => q.id)).size === list.length, "Hai câu trùng mã");

export const publicQuestionSchema = z.object({
  id,
  type: questionTypeSchema,
  prompt: z.string(),
  code: z.string(),
  image: questionImageSchema.optional(),
  options: z.array(z.object({ id: key, text: z.string() })),
  points: z.number(),
  check: z.enum(["value"]).optional(),
  /** Cột bên phải của câu nối, đã xáo. */
  rights: z.array(z.object({ id: key, text: z.string() })).optional(),
  column: columnSchema.optional(),
  graph: publicGraphSchema.optional(),
});
export type PublicQuestion = z.infer<typeof publicQuestionSchema>;
const byId = <T extends { id: string }>(list: T[]) =>
  [...list].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
/** Thứ tự theo mã là ngẫu nhiên. Lỡ trùng đúng thứ tự cần xếp thì đảo ngược lại. */
const mixedOrder = (options: QuestionOption[]) => {
  const mixed = byId(options);
  return mixed.every((o, i) => o.text === options[i]?.text) ? mixed.reverse() : mixed;
};
/** Bỏ đáp án đúng và lời giải. Cách duy nhất để đưa câu hỏi cho người đang làm bài. */
export const publicQuestion = (q: Question): PublicQuestion =>
  publicQuestionSchema.parse({
    ...q,
    options: q.type === "order" ? mixedOrder(q.options) : q.options,
    rights: q.type === "match" ? byId(q.options.flatMap((o) => o.pair ?? [])) : undefined,
    graph: q.graph && { ...q.graph, count: q.graph.targets.length },
  });

/**
 * Câu trả lời theo mã câu hỏi: mã các đáp án đã chọn, một chuỗi với câu trả lời ngắn,
 * hoặc với câu bốn ý là "+mã" cho ý em chọn Đúng và "-mã" cho ý em chọn Sai.
 * Điền ô: mỗi ô một chuỗi, đúng thứ tự. Nối: "mã trái=mã phải". Xếp thứ tự: các mã theo thứ tự em xếp.
 * Đồ thị: "x;y" cho từng điểm. Tự luận: phần gõ, rồi tới mã các ảnh bài làm.
 */
export const answersSchema = z.record(
  id,
  z
    .array(
      z
        .string()
        .max(MAX_ESSAY_LENGTH)
        .regex(/^[^\0]*$/),
    )
    .max(MAX_OPTIONS),
);
export type Answers = z.infer<typeof answersSchema>;

const tidy = (value: string) =>
  value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");
/**
 * Số viết kiểu nào cũng như nhau: 1,5 với 1.5, 0,50 với 0,5, dấu trừ dài với dấu trừ thường.
 * Đúng ba chữ số sau dấu thì giữ nguyên, vì 1.000 có thể là một nghìn.
 */
const plainNumber = (value: string) => {
  const number = value.replace(/^[−–]/, "-").replace(/^\+/, "");
  if (!/^-?\d+([.,]\d+)?$/.test(number)) return value;
  const [whole = "", part = ""] = number.split(/[.,]/);
  const kept = part.length === 3 ? part : part.replace(/0+$/, "");
  return kept ? `${whole}.${kept}` : whole;
};
const written = (value: string) => plainNumber(tidy(value));

export const isAnswered = (answer: string[] | undefined) =>
  answer !== undefined && answer.some((v) => v.trim() !== "");

/** Em chọn Đúng hay Sai cho một ý; null khi chưa chọn. */
export const saidOf = (answer: string[] | undefined, optionId: string): boolean | null =>
  answer?.includes(`+${optionId}`) ? true : answer?.includes(`-${optionId}`) ? false : null;
export const say = (answer: string[], optionId: string, value: boolean): string[] => [
  ...answer.filter((v) => v.slice(1) !== optionId),
  `${value ? "+" : "-"}${optionId}`,
];
/** Mã ý bên phải em đã nối với một ý bên trái. */
export const matchOf = (answer: string[] | undefined, optionId: string): string | null =>
  answer?.find((v) => v.startsWith(`${optionId}=`))?.slice(optionId.length + 1) ?? null;
export const pointsOfAnswer = (answer: string[] | undefined): Point[] =>
  (answer ?? []).flatMap((v) => {
    const [x, y] = v.split(";").map(Number);
    return x !== undefined && y !== undefined && Number.isFinite(x) && Number.isFinite(y)
      ? [{ x, y }]
      : [];
  });
/** Phần gõ và mã các ảnh của một bài tự luận. */
export const essayOf = (answer: string[] | undefined) => ({
  text: answer?.[0] ?? "",
  files: (answer ?? []).slice(1),
});

/** Đã trả lời đủ; câu nhiều phần thì phải xong mọi phần. */
export function isComplete(
  {
    type,
    options,
    prompt,
    graph,
  }: Pick<PublicQuestion, "type" | "options" | "prompt"> & {
    graph?: { count: number };
  },
  answer: string[] | undefined,
): boolean {
  switch (type) {
    case "statements":
      return options.every((o) => saidOf(answer, o.id) !== null);
    case "fill":
      return Array.from({ length: blanksIn(prompt) }, (_, i) => answer?.[i] ?? "").every(
        (v) => v.trim() !== "",
      );
    case "match":
      return options.every((o) => matchOf(answer, o.id) !== null);
    case "order":
      return answer?.length === options.length;
    case "graph":
      return pointsOfAnswer(answer).length === graph?.count;
    default:
      return isAnswered(answer);
  }
}

/** Điểm giáo viên chấm cho một câu tự luận. */
export const essayGradeSchema = z.object({
  /** Điểm từng ý, theo mã ý chấm. */
  marks: z.record(key, z.number().min(0).max(100)),
  comment: z.string(),
});
export type EssayGrade = z.infer<typeof essayGradeSchema>;
export const essayGradesSchema = z.record(id, essayGradeSchema);
export type EssayGrades = z.infer<typeof essayGradesSchema>;

const writtenRight = (accepted: string, given: string, byValue: boolean) =>
  written(accepted) === written(given) || (byValue && sameAnswer(accepted, given));
/** Một ô điền có thể có vài đáp án, cách nhau bằng dấu gạch đứng đứng riêng. */
export const blankAnswers = (line: string) => line.split(" | ").map((v) => v.trim());

const samePoint = (a: Point | undefined, b: Point | undefined) =>
  a !== undefined && b !== undefined && a.x === b.x && a.y === b.y;
const onLine = (p: Point, q: Point, r: Point) =>
  Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)) < 1e-9;
function graphRight({ task, targets }: Graph, given: Point[]): boolean {
  const [p, q] = targets;
  const [a, b] = given;
  switch (task) {
    case "points":
      return (
        given.length === targets.length && targets.every((t) => given.some((g) => samePoint(t, g)))
      );
    case "line":
      return !!p && !!q && !!a && !!b && !samePoint(a, b) && onLine(p, q, a) && onLine(p, q, b);
    case "parabola": {
      if (!p || !q || !a || !b || a.x === b.x || !samePoint(p, a)) return false;
      const wide = (v: Point, other: Point) => (other.y - v.y) / (other.x - v.x) ** 2;
      return Math.abs(wide(p, q) - wide(a, b)) < 1e-9;
    }
    case "polygon": {
      if (given.length !== targets.length) return false;
      // Bắt đầu từ đỉnh nào, đi chiều nào cũng là một hình.
      return [given, [...given].reverse()].some((list) =>
        list.some((_, from) =>
          targets.every((t, i) => samePoint(t, list[(i + from) % list.length])),
        ),
      );
    }
  }
}

/** Số phần đúng trên tổng số phần của câu có nhiều phần; câu khác thì là 0 hoặc 1 trên 1. */
export function partsRight(
  question: Question,
  answer: string[] | undefined,
): { right: number; total: number } {
  const { type, options, accepted, check, column, graph } = question;
  const count = (list: boolean[]) => ({ right: list.filter(Boolean).length, total: list.length });
  if (!isAnswered(answer)) {
    const total =
      type === "statements" || type === "match"
        ? options.length
        : type === "fill"
          ? accepted.length
          : 1;
    return { right: 0, total };
  }
  const byValue = check === "value";
  switch (type) {
    case "short":
      return count([accepted.some((a) => writtenRight(a, answer?.[0] ?? "", byValue))]);
    case "fill":
      return count(
        accepted.map((line, i) =>
          blankAnswers(line).some(
            (a) => (answer?.[i] ?? "").trim() !== "" && writtenRight(a, answer?.[i] ?? "", byValue),
          ),
        ),
      );
    case "column":
      return count([
        !!column && (answer?.[0] ?? "").replace(/^0+(?=\d)/, "") === columnResult(column),
      ]);
    case "statements":
      return count(options.map((o) => saidOf(answer, o.id) === o.correct));
    case "match": {
      // Hai ý bên phải giống chữ nhau thì nối ý nào cũng đúng.
      const textOf = (rightId: string | null) =>
        options.find((o) => o.pair?.id === rightId)?.pair?.text;
      return count(options.map((o) => textOf(matchOf(answer, o.id)) === o.pair?.text));
    }
    case "order": {
      const textOf = (optionId: string | undefined) => options.find((o) => o.id === optionId)?.text;
      return count([options.every((o, i) => textOf(answer?.[i]) === o.text)]);
    }
    case "graph":
      return count([!!graph && graphRight(graph, pointsOfAnswer(answer))]);
    case "essay":
      return { right: 0, total: 1 };
    default: {
      const chosen = new Set(answer);
      return count([options.every((o) => o.correct === chosen.has(o.id))]);
    }
  }
}

/** Bài tự luận em đã làm mà giáo viên chưa chấm. */
export const isWaiting = (
  { type }: Pick<Question, "type">,
  answer: string[] | undefined,
  grade: EssayGrade | undefined,
) => type === "essay" && isAnswered(answer) && !grade;

/** Phần điểm được hưởng, từ 0 tới 1. Câu tự luận chưa chấm thì là 0. */
export function shareOf(
  question: Question,
  answer: string[] | undefined,
  grade?: EssayGrade,
): number {
  if (question.type === "essay") {
    if (!grade) return 0;
    const earned = (question.rubric ?? []).reduce(
      (sum, r) => sum + Math.min(r.points, grade.marks[r.id] ?? 0),
      0,
    );
    return Math.min(1, earned / question.points);
  }
  const { right, total } = partsRight(question, answer);
  if (question.type === "statements") return STATEMENT_SHARES[right] ?? 0;
  return total > 0 ? right / total : 0;
}

/** Đúng trọn câu, kể cả câu chọn nhiều đáp án. */
export const isCorrect = (
  question: Question,
  answer: string[] | undefined,
  grade?: EssayGrade,
): boolean => shareOf(question, answer, grade) > 1 - 1e-9;

export const totalPoints = (items: { points: number }[]) =>
  roundPoints(items.reduce((sum, { points }) => sum + points, 0));
export const earnedPoints = (questions: Question[], answers: Answers, grades: EssayGrades = {}) =>
  // Làm tròn từng câu tới hai số lẻ để tổng không dính sai số của số thực.
  questions.reduce(
    (sum, q) => sum + Math.round(q.points * shareOf(q, answers[q.id], grades[q.id]) * 100),
    0,
  ) / 100;
/** Tự luyện thì không ai chấm bài tự luận, nên các câu đó đứng ngoài phần điểm. */
export const scoredAlone = <T extends Pick<Question, "type">>(questions: T[]) =>
  questions.filter((q) => q.type !== "essay");

/** Điểm quy về thang 10. Tiểu học không cho điểm lẻ, theo Thông tư 27/2020/TT-BGDĐT. */
export const outOfTen = (score: number, total: number, grade: number | null): number | null =>
  total <= 0
    ? null
    : grade !== null && grade <= 5
      ? Math.round((score / total) * 10)
      : Math.round((score / total) * 1000) / 100;

/** Khi nào học sinh xem được điểm và đáp án. "closed": sau hạn nộp, hoặc sau giờ kết thúc kỳ thi. */
export const revealSchema = z.enum(["submit", "closed", "never"]);
export type Reveal = z.infer<typeof revealSchema>;

export const durationSchema = whole(1, 300, "phút");

/** Mỗi em thấy thứ tự câu và đáp án khác nhau. */
export const shuffleSchema = z.boolean().default(false);

const title = text(120).min(1, "Nhập tên");
export const createQuizInputSchema = z.object({ title, ...newSubjectFields });
export type CreateQuizBody = z.input<typeof createQuizInputSchema>;
export const saveQuizBodySchema = z.object({
  title,
  ...subjectFields,
  /** null: không giới hạn thời gian. */
  durationMinutes: durationSchema.nullable(),
  reveal: revealSchema,
  shuffle: shuffleSchema,
  questions: questionsSchema,
});
export type SaveQuizBody = z.input<typeof saveQuizBodySchema>;
export const saveQuizInputSchema = saveQuizBodySchema.extend({ id });

/** Mở cho học sinh tự luyện hay chưa, và của ai soạn. */
const shared = { share: shareStatusSchema, own: z.boolean(), author: z.string() };
export const quizSummarySchema = z.object({
  id,
  title: z.string(),
  ...subjectShown,
  questionCount: z.number().int(),
  points: z.number(),
  durationMinutes: z.number().int().nullable(),
  /** Số bài giao đang dùng bộ câu hỏi này. */
  usedCount: z.number().int(),
  ...shared,
});
export type QuizSummary = z.infer<typeof quizSummarySchema>;
export const quizListResponseSchema = z.object({ data: z.array(quizSummarySchema) });
export const quizSchema = z.object({
  id,
  usedCount: z.number().int(),
  ...shared,
  images: questionImagesSchema,
  ...saveQuizBodySchema.shape,
});
export type Quiz = z.output<typeof quizSchema>;
export const quizResponseSchema = z.object({ data: quizSchema });

// ---- Lượt làm bài, dùng chung cho trắc nghiệm được giao và kỳ thi ----

/** Bù cho mạng chậm: bài gửi đúng lúc hết giờ vẫn được nhận. */
export const GRACE_SECONDS = 15;

export const saveAnswersBodySchema = z.object({ answers: answersSchema });
export type SaveAnswersBody = z.infer<typeof saveAnswersBodySchema>;
export const saveAnswersInputSchema = saveAnswersBodySchema.extend({ id });
export const savedResponseSchema = z.object({ data: z.object({ savedAt: z.string() }) });

const attemptProblemSchema = z.object({
  slug: z.string(),
  title: z.string(),
  points: z.number().int(),
  /** Số lần đã nộp bài này trong lượt thi. */
  submissionCount: z.number().int(),
  /** Điểm đạt được; null khi chưa công bố hoặc chưa chấm xong. */
  earned: z.number().nullable(),
});
export type AttemptProblem = z.infer<typeof attemptProblemSchema>;

export const attemptSchema = z.object({
  id,
  kind: z.enum(["quiz", "exam", "practice"]),
  title: z.string(),
  /** Môn của bộ tự luyện, để quay về đúng khu. */
  subject: subjectSchema.nullable(),
  student: z.string(),
  /** Bài giao, kỳ thi hoặc bộ tự luyện chứa lượt làm này. */
  parentId: id,
  status: z.enum(["IN_PROGRESS", "SUBMITTED"]),
  startedAt: z.string(),
  /** null: không giới hạn thời gian. */
  deadlineAt: z.string().nullable(),
  submittedAt: z.string().nullable(),
  /** Giờ máy chủ lúc trả lời, để đồng hồ không phụ thuộc giờ máy học sinh. */
  serverNow: z.string(),
  savedAt: z.string().nullable(),
  questions: z.array(publicQuestionSchema),
  /**
   * Số thứ tự em nhìn thấy, theo mã câu. Chỉ có ở trang của giáo viên khi đề được đảo: giáo viên xem
   * theo thứ tự gốc, còn học sinh nói "câu 5" là câu 5 trên đề của em.
   */
  numbers: z.record(id, z.number().int()).nullable(),
  images: questionImagesSchema,
  answers: answersSchema,
  /** Lớp của đề, để chọn cỡ chữ và cách ghi điểm cho tiểu học. */
  grade: z.number().int().nullable(),
  /** Ảnh và tệp trong bài tự luận, theo mã tệp. */
  files: z.record(id, fileRefSchema),
  /** Gợi ý theo mã câu. Chỉ có khi đang tự luyện. */
  hints: z.record(id, z.array(z.string())),
  problems: z.array(attemptProblemSchema),
  reveal: revealSchema,
  /** null khi đang làm hoặc chưa tới lúc công bố. */
  result: z
    .object({
      score: z.number(),
      total: z.number(),
      /** Còn bài code đang chờ máy chấm nên điểm có thể tăng. */
      judging: z.boolean(),
      /** Số câu tự luận đang chờ giáo viên chấm. */
      waiting: z.number().int(),
      /** Điểm và lời nhận xét từng câu tự luận đã chấm. */
      grades: essayGradesSchema,
      /** XP được cộng nhờ lượt này, chỉ có khi tự luyện. */
      xp: z.number().int(),
      questions: z.array(questionSchema),
    })
    .nullable(),
});
export type Attempt = z.output<typeof attemptSchema>;
export const attemptResponseSchema = z.object({ data: attemptSchema });

export const gradeEssayBodySchema = z.object({
  questionId: id,
  marks: z.record(key, z.number().min(0).max(100)),
  comment: text(2000),
});
export type GradeEssayBody = z.input<typeof gradeEssayBodySchema>;
export const gradeEssayInputSchema = gradeEssayBodySchema.extend({ id });
export const startedResponseSchema = z.object({ data: z.object({ id }) });
