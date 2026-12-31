import {
  arrange,
  blankAnswers,
  canShuffleQuestions,
  columnResult,
  publicQuestion,
  type Question,
  randomFrom,
  shuffleOrder,
  variantOf,
} from "@thayquyt/contracts";

/** Một mã đề: cùng các câu, khác thứ tự. */
export interface ExamVersion {
  code: string;
  questions: Question[];
}

const TRIES = 20;
const shape = (questions: Question[]) =>
  questions.map((q) => [q.id, ...q.options.map((o) => o.id)].join()).join(";");

/** Một mã thì giữ đúng đề gốc. Nhiều mã thì mỗi mã một thứ tự, cố cho không mã nào trùng mã nào. */
export function examVersions(
  questions: Question[],
  { count, first, seed }: { count: number; first: number; seed: string },
): ExamVersion[] {
  /** Câu đổi số: mỗi mã một bộ số, in lại vẫn ra đúng bộ đó. */
  const numbered = (code: string) =>
    questions.map((q) => variantOf(q, randomFrom(`${seed}:${code}:${q.id}`)));
  if (count <= 1) return [{ code: String(first), questions: numbered(String(first)) }];
  const seen = new Set<string>();
  return Array.from({ length: count }, (_, i) => {
    const code = String(first + i);
    const random = randomFrom(`${seed}:${code}`);
    const own = numbered(code);
    let mixed = arrange(own, shuffleOrder(own, random));
    for (let n = 0; n < TRIES && seen.has(shape(mixed)); n++) {
      mixed = arrange(own, shuffleOrder(own, random));
    }
    seen.add(shape(mixed));
    return { code, questions: mixed };
  });
}

const LETTERS = "ABCDEFGH";
/** Hai cột của câu nối như lúc in: bên trái đánh số, bên phải đánh chữ. */
export const matchColumns = (q: Question) => ({
  left: q.options.map((o) => o.text),
  right: publicQuestion(q).rights ?? [],
});
/** Các thẻ của câu xếp thứ tự, đã xáo như lúc in. */
export const mixedCards = (q: Question) => publicQuestion(q).options;
const pointAt = ({ x, y }: { x: number; y: number }) =>
  `(${String(x).replace(".", ",")}; ${String(y).replace(".", ",")})`;
/** Đáp án ngắn gọn để dò khi chấm tay: "B", "A, C", "Đ S Đ S", "12,5". */
export function answerOf(q: Question): string {
  const { type, options, accepted, column, graph } = q;
  switch (type) {
    case "short":
      return accepted[0] ?? "";
    case "fill":
      return accepted.map((line) => blankAnswers(line)[0] ?? "").join("; ");
    case "column":
      return (column && columnResult(column)) ?? "";
    case "match": {
      const { right } = matchColumns(q);
      return options
        .map((o, i) => `${i + 1}${letterOf(right.findIndex((r) => r.id === o.pair?.id))}`)
        .join(", ");
    }
    case "order": {
      const cards = mixedCards(q);
      return options.map((o) => letterOf(cards.findIndex((c) => c.id === o.id))).join(" ");
    }
    case "graph":
      return (graph?.targets ?? []).map(pointAt).join(" ");
    case "essay":
      return "Chấm tay";
    case "statements":
      return options.map((o) => (o.correct ? "Đ" : "S")).join(" ");
    default:
      return options.flatMap((o, i) => (o.correct ? [letterOf(i)] : [])).join(", ");
  }
}
export const letterOf = (index: number) => LETTERS[index] ?? "";

const PARTS = [
  {
    types: ["single", "multiple", "true_false"],
    title: "Câu trắc nghiệm nhiều phương án lựa chọn",
  },
  { types: ["statements"], title: "Câu trắc nghiệm đúng sai" },
  { types: ["short"], title: "Câu trắc nghiệm trả lời ngắn" },
  { types: ["fill", "column", "match", "order", "graph"], title: "Câu làm trực tiếp vào đề" },
  { types: ["essay"], title: "Tự luận" },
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
