import { randomUUID } from "node:crypto";
import {
  type Drafts,
  type DraftKind,
  type CodeLanguage,
  MAX_CRITERIA,
  MAX_DRAFT_QUESTIONS,
  MAX_GROUPS,
  MAX_OPTIONS,
  MAX_SAMPLES,
  MAX_STEPS,
  NO_SOLUTION,
  type Question,
  questionSchema,
  questionTypeSchema,
  type RunResult,
  solutionSchema,
  STATEMENT_COUNT,
  statementSchema,
  testGroupSchema,
  TOTAL_POINTS,
} from "@thayquyt/contracts";
import { jsonrepair } from "jsonrepair";
import { z } from "zod";

/** AI trả lời nhưng không đọc được thành bản nháp. */
export class DraftUnreadable extends Error {}

const ESCAPES: Record<string, string> = { "\n": "\\n", "\r": "\\r", "\t": "\\t" };
/** AI hay để nguyên dấu xuống dòng và tab trong chuỗi, nhất là khi viết code. JSON không cho phép. */
const escapeInStrings = (json: string, formulas: boolean) =>
  json.replace(/"(?:[^"\\]|\\[\s\S])*"/g, (literal) =>
    (formulas ? keepSlashes(literal) : literal)
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f]/g, (c) => ESCAPES[c] ?? ""),
  );
/**
 * AI hay quên viết đôi dấu gạch chéo của công thức. "\frac" vẫn là JSON hợp lệ nhưng \f bị đọc thành
 * một ký tự điều khiển, công thức hỏng mà không có lỗi nào. Trong $...$ thì mọi dấu lẻ là của công thức.
 */
const keepSlashes = (literal: string) =>
  literal.replace(/\$[^$]+\$/g, (formula) =>
    formula.replace(/\\\\|\\"|\\/g, (slash) => (slash === "\\" ? "\\\\" : slash)),
  );

/** Dòng đánh dấu "=== CODE 1 ===" mà lời dặn yêu cầu; có lúc AI viết liền ngay sau dấu } của JSON. */
const CODE_MARK = /={3,}[ \t]*CODE[ \t]+(\d+)[ \t]*={3,}[ \t]*$/im;
const CODE_REF = /^\s*CODE\s+(\d+)\s*$/i;
/** Có model vẫn bọc đoạn code trong ```. */
const unfenced = (block: string) =>
  /^\s*```[^\n]*\n([\s\S]*?)\n?[ \t]*```/.exec(block)?.[1] ??
  block.replace(/^[ \t]*\n/, "").trimEnd();

/** Lỗi nhỏ như thiếu dấu phẩy, thừa dấu phẩy, nối chuỗi bằng dấu + thì vá được. */
function parseLoose(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return JSON.parse(jsonrepair(json));
  }
}

/** Phần JSON trong câu trả lời, với các đoạn code viết ở ngoài đã được đặt lại vào chỗ. */
export function readJson(reply: string, formulas = false): unknown {
  // split theo mẫu có nhóm: chữ trước dấu đầu tiên, rồi lần lượt số và đoạn code.
  const [body = ""] = reply.replace(/\r\n?/g, "\n").split(/^[ \t]*={2,}[ \t]*END\b[^\n]*$/im);
  const [head = "", ...rest] = body.split(CODE_MARK);
  const codes = new Map<string, string>();
  for (let i = 0; i + 1 < rest.length; i += 2)
    codes.set(rest[i] ?? "", unfenced(rest[i + 1] ?? ""));
  const fill = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(fill);
    if (typeof value === "object" && value !== null) {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v)]));
    }
    const number = typeof value === "string" && CODE_REF.exec(value)?.[1];
    if (!number) return value;
    const found = codes.get(number);
    if (found === undefined) throw new DraftUnreadable(`Thiếu đoạn CODE ${number}`);
    return found;
  };
  const from = head.indexOf("{");
  const to = head.lastIndexOf("}");
  if (from < 0) throw new DraftUnreadable("Không có JSON");
  try {
    return fill(
      parseLoose(escapeInStrings(head.slice(from, to < from ? undefined : to + 1), formulas)),
    );
  } catch (error) {
    if (error instanceof DraftUnreadable) throw error;
    // Câu báo lỗi chỉ kèm một mẩu ngắn quanh chỗ hỏng, đủ để biết vì sao.
    throw new DraftUnreadable(`Không phải JSON: ${String(error)}`);
  }
}

/** Các phần của bài code trong lời dặn. GROUP kèm điểm và tên nhóm. */
const PART_MARK =
  /^[ \t*#]*={2,}[ \t]*(STORY|INPUT|OUTPUT|CONSTRAINTS|SAMPLE INPUT|SAMPLE OUTPUT|SAMPLE NOTE|GROUP|TEST|IDEA|CODE|END)\b[ \t]*([^\n]*?)[ \t]*={2,}[ \t*]*$/im;

/**
 * Bài code viết thành các phần chữ thường, không phải JSON: code và dữ liệu test giữ nguyên văn nên
 * không có dấu nháy nào để viết sai. Trả về đúng khuôn mà readProblem nhận.
 */
export function readParts(reply: string): unknown {
  const [, ...rest] = reply.replace(/\r\n?/g, "\n").split(PART_MARK);
  // Model quen tay vẫn trả JSON thì đọc như JSON.
  if (rest.length === 0) return readJson(reply);
  const one: Record<string, string> = {};
  const samples: { input: string; output: string; note: string }[] = [];
  const groups: { name: string; points: string; inputs: string[] }[] = [];
  for (let i = 0; i + 2 < rest.length; i += 3) {
    const part = (rest[i] ?? "").toUpperCase();
    const label = rest[i + 1] ?? "";
    const body = unfenced(rest[i + 2] ?? "");
    const sample = samples.at(-1);
    if (part === "END") break;
    else if (part === "SAMPLE INPUT") samples.push({ input: body, output: "", note: "" });
    else if (part === "SAMPLE OUTPUT" && sample) sample.output = body;
    else if (part === "SAMPLE NOTE" && sample) sample.note = body;
    else if (part === "GROUP") {
      const [, points = "", name = ""] =
        /^(\d*)(?:\s*(?:điểm|points?))?\s*[|:-]?\s*(.*)$/i.exec(label) ?? [];
      groups.push({ name, points, inputs: [] });
    } else if (part === "TEST") {
      if (groups.length === 0) groups.push({ name: "", points: "1", inputs: [] });
      groups.at(-1)?.inputs.push(body);
    } else one[part] ??= body;
  }
  return {
    story: one.STORY,
    inputFormat: one.INPUT,
    outputFormat: one.OUTPUT,
    constraints: one.CONSTRAINTS,
    samples,
    groups,
    solutionText: one.IDEA,
    solutionCode: one.CODE,
  };
}
/** Test viết tắt như "1 " * 1000 hay "1 2 ... 100" không phải dữ liệu thật. */
const SHORTHAND = /["')\]]\s*\*\s*\d|\d\s*\*\s*["'([]|\.repeat\(|\.join\(|\d\s*(?:\.{3}|…)/;

// AI hay thiếu ô, dài quá hoặc sai kiểu. Đọc thật rộng tay rồi mới dựng lại theo đúng hợp đồng.
const clip = (max: number) =>
  z
    .union([z.string(), z.number(), z.boolean()])
    .catch("")
    .transform((v) => String(v).replaceAll("\0", "").replace(/\r\n?/g, "\n").trim().slice(0, max));
/** Các ô chữ của trang hiện nguyên văn, nên bỏ dấu Markdown mà AI quen tay thêm vào. */
const plain = (max: number) =>
  clip(max).transform((v) =>
    v.replace(/(?<![\w)])\*\*([^*\n]+)\*\*(?![\w(])/g, "$1").replace(/`([^`\n]+)`/g, "$1"),
  );
/** Giữ khoảng trắng đầu dòng, chỉ bỏ dòng trống ở hai đầu. */
const code = (max: number) =>
  z
    .string()
    .catch("")
    .transform((v) =>
      v
        .replaceAll("\0", "")
        .replace(/\r\n?/g, "\n")
        .replace(/^(?:[ \t]*\n)+/, "")
        .trimEnd()
        .slice(0, max),
    );
const points = z.coerce.number().positive().catch(1);
const listOf = <S extends z.ZodType>(item: S, max: number) =>
  z
    .array(z.unknown())
    .catch([])
    .transform((all) =>
      all
        .flatMap((one) => {
          const parsed = item.safeParse(one);
          return parsed.success ? [parsed.data] : [];
        })
        .slice(0, max),
    );
/** Có lúc AI viết {"step": 1, "text": "..."} thay cho một câu: lấy chữ dài nhất trong đó. */
const sentence = (item: unknown): unknown => {
  if (typeof item !== "object" || item === null) return item;
  const texts = Object.values(item).filter((v) => typeof v === "string");
  return texts.toSorted((a, b) => b.length - a.length)[0] ?? "";
};
/** Trang tự đánh số nên bỏ "Bước 1:", "Bài 2." ở đầu dòng. */
const unnumbered = (v: string) => v.replace(/^(?:bước|bài|chương)\s+\d+\s*[:.)-]\s*/i, "");
const textList = (length: number, max: number) =>
  listOf(z.preprocess(sentence, plain(length)), max).transform((all) =>
    all.map(unnumbered).filter(Boolean),
  );

/** Chia lại cho tổng đúng 100, mỗi phần ít nhất 1 điểm. */
export function toHundred(parts: number[]): number[] {
  const sum = parts.reduce((a, b) => a + b, 0);
  if (sum <= 0) return parts;
  const scaled = parts.map((p) => Math.max(1, Math.round((p / sum) * TOTAL_POINTS)));
  const biggest = scaled.indexOf(Math.max(...scaled));
  const rest = TOTAL_POINTS - scaled.reduce((a, b) => a + b, 0);
  return scaled.map((p, i) => (i === biggest ? p + rest : p));
}
function spread<T extends { points: number }>(items: T[]): T[] {
  const shares = toHundred(items.map((i) => i.points));
  return items.map((item, i) => ({ ...item, points: shares[i] ?? 1 }));
}

/** Các kiểu câu AI soạn được. Kiểu khác cần hình hoặc thang chấm nên thầy cô tự soạn. */
const draftTypes = questionTypeSchema.extract([
  "single",
  "multiple",
  "true_false",
  "statements",
  "short",
]);
const rawQuestion = z.object({
  type: draftTypes.catch("single"),
  prompt: plain(3000),
  code: code(4000),
  options: listOf(z.object({ text: plain(500), correct: z.boolean().catch(false) }), MAX_OPTIONS),
  accepted: textList(200, 10),
  points,
  explanation: plain(2000),
});
/** AI hay đặt đáp án đúng lên đầu. */
function shuffled<T>(list: T[]): T[] {
  return list
    .map((item) => ({ item, at: Math.random() }))
    .toSorted((a, b) => a.at - b.at)
    .map(({ item }) => item);
}
const FENCE = /```[^\n]*\n([\s\S]*?)```/;
/** Code nằm lẫn trong câu hỏi thì đưa sang ô code. */
function splitCode(raw: z.output<typeof rawQuestion>) {
  const fence = FENCE.exec(raw.prompt);
  if (!fence) return raw;
  const prompt = raw.prompt
    .replace(FENCE, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return { ...raw, prompt, code: raw.code || (fence[1] ?? "").trimEnd() };
}
function toQuestion(question: z.output<typeof rawQuestion>): Question[] {
  const raw = splitCode(question);
  let options = raw.options.filter((o) => o.text !== "");
  if (raw.type === "short") options = [];
  else if (raw.type === "true_false") {
    const right = options.find((o) => o.correct)?.text.toLocaleLowerCase("vi");
    if (right !== "đúng" && right !== "sai") return [];
    options = ["Đúng", "Sai"].map((text) => ({
      text,
      correct: text.toLocaleLowerCase("vi") === right,
    }));
  } else if (raw.type === "statements") options = options.slice(0, STATEMENT_COUNT);
  else options = shuffled(options);
  const parsed = questionSchema.safeParse({
    ...raw,
    id: randomUUID(),
    points: Math.min(100, Math.max(1, Math.round(raw.points))),
    accepted: raw.type === "short" ? raw.accepted : [],
    options: options.map((o) => ({ ...o, id: randomUUID().slice(0, 8) })),
  });
  // Câu hỏng thì bỏ, không để cả bộ hỏng theo.
  return parsed.success ? [parsed.data] : [];
}

const rawProblem = z.object({
  story: plain(10_000),
  inputFormat: plain(2000),
  outputFormat: plain(2000),
  constraints: plain(2000),
  samples: listOf(
    z.object({ input: code(5000), output: code(5000), note: plain(1000) }),
    MAX_SAMPLES,
  ),
  groups: listOf(z.object({ name: plain(100), points, inputs: listOf(code(5000), 6) }), MAX_GROUPS),
  solutionText: plain(10_000),
  solutionCode: code(20_000),
});

const need = (ok: boolean, what: string) => {
  if (!ok) throw new DraftUnreadable(what);
};
const read = <S extends z.ZodType>(schema: S, json: unknown): z.output<S> => {
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new DraftUnreadable("Sai dạng");
  return parsed.data;
};

type Simple = Exclude<DraftKind, "problem">;
const readers: { [K in Simple]: (json: unknown) => Drafts[K] } = {
  quiz(json) {
    const { questions } = read(
      z.object({ questions: listOf(rawQuestion, MAX_DRAFT_QUESTIONS) }),
      json,
    );
    const good = questions.flatMap(toQuestion);
    need(good.length > 0, "Không có câu nào dùng được");
    return { questions: good };
  },
  scratch(json) {
    const draft = read(
      z.object({
        goal: plain(1000),
        steps: textList(1000, MAX_STEPS),
        criteria: listOf(
          z.object({ text: plain(200).pipe(z.string().min(1)), points }),
          MAX_CRITERIA,
        ),
      }),
      json,
    );
    need(draft.steps.length > 0, "Không có bước nào");
    return { ...draft, criteria: spread(draft.criteria) };
  },
  course(json) {
    const draft = read(
      z.object({
        summary: plain(200),
        description: plain(5000),
        outcomes: textList(200, 10),
        modules: listOf(
          z.object({
            title: plain(120).transform(unnumbered).pipe(z.string().min(1)),
            lessons: textList(120, 12),
          }),
          12,
        ),
      }),
      json,
    );
    need(draft.modules.length > 0, "Không có chương nào");
    return draft;
  },
  lesson(json) {
    const { blocks } = read(
      z.object({
        blocks: listOf(
          z.discriminatedUnion("type", [
            z.object({
              type: z.literal("heading"),
              text: plain(150).pipe(z.string().min(1)),
            }),
            z.object({
              type: z.literal("paragraph"),
              text: plain(5000).pipe(z.string().min(1)),
            }),
            z.object({
              type: z.literal("code"),
              language: z.enum(["cpp", "python"]).catch("cpp"),
              code: code(10_000).pipe(z.string().min(1)),
            }),
          ]),
          60,
        ),
      }),
      json,
    );
    need(blocks.length > 0, "Không có khối nào");
    return { blocks };
  },
};
export const readDraft = <K extends Simple>(kind: K, json: unknown): Drafts[K] =>
  readers[kind](json);

/** Chạy lời giải mẫu với một dữ liệu vào. null khi không lấy được kết quả. */
export type RunOnce = (sourceCode: string, stdin: string) => Promise<RunResult | null>;

const same = (a: string, b: string) =>
  a.split(/\s+/).join(" ").trim() === b.split(/\s+/).join(" ").trim();

/**
 * AI chỉ nghĩ ra dữ liệu vào. Đáp án lấy từ chính lời giải mẫu chạy trên máy chấm, vì AI tính nhẩm hay sai.
 * Không chạy được thì để trống đáp án test, không đoán.
 */
export async function readProblem(
  json: unknown,
  language: CodeLanguage,
  run: RunOnce | null,
): Promise<Drafts["problem"]> {
  const raw = read(rawProblem, json);
  need(raw.story !== "", "Không có đề");
  need(raw.solutionCode !== "", "Không có lời giải mẫu");
  const warnings: string[] = [];
  let cut = 0;
  for (const group of raw.groups) {
    const real = group.inputs.filter((input) => !SHORTHAND.test(input));
    cut += group.inputs.length - real.length;
    group.inputs = real;
  }
  if (cut > 0) warnings.push(`Đã bỏ ${cut} test vì AI viết tắt, không ghi đủ dữ liệu.`);
  const results = new Map<string, string>();
  let ran = false;

  if (!run)
    warnings.push("Máy chấm đang nghỉ nên chưa chạy được lời giải mẫu. Đáp án của test để trống.");
  else {
    const inputs = [
      ...new Set([...raw.samples.map((s) => s.input), ...raw.groups.flatMap((g) => g.inputs)]),
    ];
    // Chạy một test trước: code không dịch được thì khỏi chạy tiếp.
    const [first = "", ...others] = inputs;
    const trial = await run(raw.solutionCode, first);
    if (trial?.outcome === "COMPILATION_ERROR") {
      warnings.push("Lời giải mẫu không dịch được. Sửa lại code rồi tự điền đáp án cho test.");
    } else {
      const keep = (input: string, result: RunResult | null) => {
        if (result?.outcome === "COMPLETED" && !result.stdoutTruncated && result.stdout.trim()) {
          results.set(input, result.stdout.trimEnd());
        }
      };
      keep(first, trial);
      // Hai lượt một, để học sinh đang chạy thử không phải chờ lâu.
      const queue = [...others];
      const work = async () => {
        for (let input = queue.shift(); input !== undefined; input = queue.shift()) {
          keep(input, await run(raw.solutionCode, input));
        }
      };
      await Promise.all([work(), work()]);
      ran = results.size === inputs.length && inputs.length > 0;
      const lost = inputs.length - results.size;
      if (lost > 0) {
        warnings.push(
          `Lời giải mẫu không cho ra kết quả ở ${lost} trên ${inputs.length} bộ dữ liệu. Các đáp án đó để trống, cần xem lại.`,
        );
      }
    }
  }

  const samples = raw.samples.map((s, i) => {
    const real = results.get(s.input);
    if (real !== undefined && s.output !== "" && !same(real, s.output)) {
      warnings.push(
        `Ví dụ ${i + 1}: AI ghi kết quả khác với lúc chạy lời giải mẫu. Đang dùng kết quả chạy thật, xem lại phần giải thích, đề và lời giải có khớp nhau không.`,
      );
    }
    return { ...s, output: real ?? s.output };
  });
  const groups = spread(raw.groups.filter((g) => g.inputs.length > 0)).map((g, i) => ({
    name: g.name || `Nhóm ${i + 1}`,
    points: g.points,
    tests: [...new Set(g.inputs)].map((input) => ({ input, output: results.get(input) ?? "" })),
  }));
  return {
    statement: read(statementSchema, { ...raw, samples }),
    solution: read(solutionSchema, {
      ...NO_SOLUTION,
      text: raw.solutionText,
      [language]: raw.solutionCode,
    }),
    groups: read(z.array(testGroupSchema), groups),
    ran,
    warnings,
  };
}
