import { arrange, canShuffleQuestions, type Question, shuffleOrder } from "@thayquyt/contracts";

/** Một mã đề: cùng các câu, khác thứ tự. */
export interface ExamVersion {
  code: string;
  questions: Question[];
}

/** Chuỗi ngẫu nhiên lặp lại được: cùng đề, cùng mã thì lần nào in cũng ra một thứ tự. */
function randomFrom(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TRIES = 20;
const shape = (questions: Question[]) =>
  questions.map((q) => [q.id, ...q.options.map((o) => o.id)].join()).join(";");

/** Một mã thì giữ đúng đề gốc. Nhiều mã thì mỗi mã một thứ tự, cố cho không mã nào trùng mã nào. */
export function examVersions(
  questions: Question[],
  { count, first, seed }: { count: number; first: number; seed: string },
): ExamVersion[] {
  if (count <= 1) return [{ code: String(first), questions }];
  const seen = new Set<string>();
  return Array.from({ length: count }, (_, i) => {
    const code = String(first + i);
    const random = randomFrom(`${seed}:${code}`);
    let mixed = arrange(questions, shuffleOrder(questions, random));
    for (let n = 0; n < TRIES && seen.has(shape(mixed)); n++) {
      mixed = arrange(questions, shuffleOrder(questions, random));
    }
    seen.add(shape(mixed));
    return { code, questions: mixed };
  });
}

const LETTERS = "ABCDEFGH";
/** Đáp án ngắn gọn để dò khi chấm tay: "B", "A, C", "Đ S Đ S", "12,5". */
export const answerOf = ({ type, options, accepted }: Question) =>
  type === "short"
    ? (accepted[0] ?? "")
    : type === "statements"
      ? options.map((o) => (o.correct ? "Đ" : "S")).join(" ")
      : options.flatMap((o, i) => (o.correct ? [LETTERS[i] ?? ""] : [])).join(", ");
export const letterOf = (index: number) => LETTERS[index] ?? "";

const PARTS = [
  {
    types: ["single", "multiple", "true_false"],
    title: "Câu trắc nghiệm nhiều phương án lựa chọn",
  },
  { types: ["statements"], title: "Câu trắc nghiệm đúng sai" },
  { types: ["short"], title: "Câu trắc nghiệm trả lời ngắn" },
];
/** Chia đề thành các phần như đề của Bộ. Đề chỉ có một kiểu, hoặc phải giữ thứ tự câu, thì không chia. */
export function partsOf(questions: Question[]) {
  const parts = PARTS.map(({ types, title }) => ({
    title,
    questions: questions.filter((q) => types.includes(q.type)),
  })).filter((p) => p.questions.length > 0);
  return parts.length > 1 && canShuffleQuestions(questions) ? parts : [{ title: null, questions }];
}
/** Các câu theo đúng thứ tự in ra, để số câu trong bảng đáp án khớp với đề. */
export const printed = (questions: Question[]) => partsOf(questions).flatMap((p) => p.questions);
