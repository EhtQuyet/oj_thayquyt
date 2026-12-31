import type { Question, QuestionType } from "./quizzes.ts";

/**
 * Đảo đề. Mỗi lượt làm vẫn giữ bản chụp đề theo thứ tự gốc, chỉ lưu thêm thứ tự em nhìn thấy, nên
 * chấm điểm và trang của giáo viên không phụ thuộc vào việc có đảo hay không.
 */
export interface QuestionOrder {
  questions: string[];
  /** Thứ tự đáp án theo mã câu; câu không đảo đáp án thì không có ở đây. */
  options: Record<string, string[]>;
}
type Shown = Pick<Question, "id" | "type" | "prompt" | "explanation"> & {
  options: { id: string; text: string }[];
};

// `\b` của JS chỉ hiểu chữ không dấu nên tự nhìn hai bên bằng \p{L}.
/** "Đáp án B", "chọn C": đổi chỗ đáp án là lời giải chỉ sai. */
const LETTER =
  /(?<!\p{L})(đáp án|phương án|lựa chọn|chọn|ý|câu|mệnh đề|option|answer)\s*:?\s*[A-H](?![\p{L}\d])/iu;
/** Đáp án nói về các đáp án khác: "Tất cả đều đúng", "Cả A và B". */
const ABOUT_OTHERS =
  /^(cả|tất cả|không có|không (đáp án|phương án|câu|ý)|all of|none of|both)(?!\p{L})|(?<!\p{L})[A-H]\s*(và|hoặc|,|and|or)\s*[A-H](?![\p{L}\d])|(đáp án|phương án|câu|ý)\s+(\p{L}+\s+)?(trên|còn lại)/iu;
/** "Dùng đoạn văn cho câu 1 đến câu 5": số câu phải giữ nguyên. */
const BY_NUMBER = /(?<!\p{L})(câu|questions?)\s+(hỏi\s+)?(số\s+)?\d+/iu;
/** "Với đoạn code ở trên": phải đứng ngay sau câu liền trước. */
const AFTER_LAST =
  /(?<!\p{L})(câu|đoạn|bài|hình|bảng|sơ đồ|đồ thị|dữ kiện|chương trình|thí nghiệm|hàm|thông tin|văn bản)\s+(\p{L}+\s+){0,2}(trên|trước)(?!\p{L})/iu;

/** Câu có đáp án đổi chỗ được. Đúng/sai, bốn ý a b c d và câu gõ đáp án thì giữ nguyên. */
export const canShuffleOptions = ({ type, options, prompt, explanation }: Shown) =>
  (type === "single" || type === "multiple") &&
  !LETTER.test(prompt) &&
  !LETTER.test(explanation) &&
  !options.some((o) => LETTER.test(o.text) || ABOUT_OTHERS.test(o.text));
/** Đề có câu gọi câu khác theo số thì giữ thứ tự câu. */
export const canShuffleQuestions = (questions: Pick<Question, "prompt">[]) =>
  !questions.some((q) => BY_NUMBER.test(q.prompt));

/** Đề thi có phần chọn đáp án, phần bốn ý và phần trả lời ngắn; chỉ đảo trong từng phần. */
const partOf = (type: QuestionType) =>
  type === "single" || type === "multiple" || type === "true_false" ? "choice" : type;

function mix<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function shuffleOrder(questions: Shown[], random: () => number = Math.random) {
  const options = Object.fromEntries(
    questions.filter(canShuffleOptions).map((q) => [
      q.id,
      mix(
        q.options.map((o) => o.id),
        random,
      ),
    ]),
  );
  if (!canShuffleQuestions(questions)) {
    return { questions: questions.map((q) => q.id), options } satisfies QuestionOrder;
  }
  const parts = new Map<string, string[][]>();
  let last: string[] | undefined;
  for (const { id, type, prompt } of questions) {
    if (last && AFTER_LAST.test(prompt)) {
      last.push(id);
      continue;
    }
    last = [id];
    const part = partOf(type);
    parts.set(part, [...(parts.get(part) ?? []), last]);
  }
  return {
    questions: [...parts.values()].flatMap((groups) => mix(groups, random).flat()),
    options,
  } satisfies QuestionOrder;
}

const inOrder = <T extends { id: string }>(list: T[], ids: string[]): T[] => {
  const place = new Map(ids.map((id, i) => [id, i]));
  const at = ({ id }: T) => place.get(id) ?? ids.length;
  return [...list].sort((a, b) => at(a) - at(b));
};
/** Xếp câu và đáp án đúng như em đã thấy lúc làm. */
export const arrange = <T extends { id: string; options: { id: string }[] }>(
  questions: T[],
  order: QuestionOrder | null,
): T[] =>
  order
    ? inOrder(questions, order.questions).map((q) => {
        const ids = order.options[q.id];
        return ids ? { ...q, options: inOrder(q.options, ids) } : q;
      })
    : questions;
