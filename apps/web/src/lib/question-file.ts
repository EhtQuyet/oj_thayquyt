import {
  MAX_ACCEPTED,
  MAX_OPTIONS,
  type Question,
  questionSchema,
  STATEMENT_COUNT,
} from "@thayquyt/contracts";
import { FORMULA } from "./formula.ts";
import { readTable, SheetError } from "./read-sheet.ts";
import {
  IMAGE_MARKS,
  imageMark,
  LOST,
  PLAIN,
  readWord,
  type Rich,
  type Style,
} from "./word-file.ts";
import { ZipError } from "./zip.ts";

/** Tách đề trắc nghiệm có sẵn thành từng câu. Chỗ nào không chắc thì ghi vào `notes`, không đoán bừa. */

export interface FoundQuestion {
  question: Question;
  /** Việc thầy cô cần xem lại ở câu này. */
  notes: string[];
  /** Hình của câu, là đường dẫn trong tệp Word. */
  image?: string;
}
export interface FoundQuestions {
  questions: FoundQuestion[];
  /** Tệp Word, giữ lại để lấy hình khi thầy cô bấm thêm. */
  source?: ArrayBuffer;
}

/** Một câu đã tách, đáp án đúng còn để ở dạng chữ. */
interface Raw {
  prompt: string;
  code?: string;
  options: { text: string; correct: boolean }[];
  statements: boolean;
  answer?: string;
  explanation: string;
  points: number;
  notes: string[];
}

const LETTERS = "ABCDEFGH";
const newId = () => crypto.randomUUID();

/** "B", "A, C", "AC", "A và C". Trả về vị trí các đáp án, hoặc null khi chữ này không phải mã đáp án. */
function lettersOf(answer: string, count: number): number[] | null {
  const text = answer.trim().replace(/^(?:chọn|đáp án)?(?: đáp án)?\s*(?:là)?\s*[:.]?\s*/i, "");
  const small = /^[a-h]$/.test(text.replace(/[.)\s]+$/, ""));
  const found = /^\(?([A-H](?:(?:\s*(?:,|;|&|\/|và)\s*|\s+)?[A-H])*)(?![\p{L}\p{N}])/u.exec(
    small ? text.toUpperCase() : text,
  )?.[1];
  if (!found) return null;
  const at = [...new Set(found.match(/[A-H]/g))].map((c) => LETTERS.indexOf(c));
  return at.every((i) => i < count) ? at : null;
}

/** "ĐSSĐ", "a) Đúng b) Sai ...", "Đ, S, S, Đ". */
function verdictsOf(answer: string): boolean[] | null {
  const text = answer.replace(/(^|[\s,;])[a-d]\s*[).:-]/gi, " ").trim();
  if (!/^(?:(?:đúng|sai|[đds])[\s,;.\-–]*)+$/i.test(text)) return null;
  const found = text.match(/đúng|sai|[đds]/gi) ?? [];
  return found.length === STATEMENT_COUNT ? found.map((v) => !/^s/i.test(v)) : null;
}

const waysOf = (answer: string) =>
  answer
    .split(/\s*[;|]\s*|\s+hoặc\s+|\n/)
    .map((v) => v.trim().replace(/(?<=[^.])\.$/, ""))
    .filter(Boolean)
    .slice(0, MAX_ACCEPTED);

/** Ghép thành câu hỏi đúng khuôn của phần mềm, rồi hỏi chính khuôn đó xem còn thiếu gì. */
function finish(raw: Raw): Omit<FoundQuestion, "image"> {
  const notes = [...raw.notes];
  let options = raw.options;
  if (options.length > MAX_OPTIONS) {
    notes.push(`Có ${options.length} đáp án, chỉ lấy ${MAX_OPTIONS} đáp án đầu`);
    options = options.slice(0, MAX_OPTIONS);
  }
  let type: Question["type"] = "short";
  let accepted: string[] = [];
  if (options.length === 0) accepted = raw.answer ? waysOf(raw.answer) : [];
  else if (raw.statements) {
    type = "statements";
    const said = raw.answer ? verdictsOf(raw.answer) : null;
    if (said) options = options.map((o, i) => ({ ...o, correct: said[i] ?? false }));
    else if (!options.some((o) => o.correct)) notes.push("Chưa biết ý nào đúng, ý nào sai");
  } else {
    const picked = raw.answer ? lettersOf(raw.answer, options.length) : null;
    const same = options.findIndex(
      (o) => raw.answer && o.text.toLowerCase() === raw.answer.trim().toLowerCase(),
    );
    const right = picked ?? (same >= 0 ? [same] : null);
    if (right) {
      const before = options.flatMap((o, i) => (o.correct ? [i] : []));
      if (before.length > 0 && before.join() !== [...right].sort((a, b) => a - b).join()) {
        notes.push(
          "Đáp án đánh dấu trong câu khác với đáp án ghi riêng, đang lấy đáp án ghi riêng",
        );
      }
      options = options.map((o, i) => ({ ...o, correct: right.includes(i) }));
    } else if (raw.answer) notes.push(`Không hiểu đáp án "${raw.answer.slice(0, 40)}"`);
    type = options.filter((o) => o.correct).length > 1 ? "multiple" : "single";
    if (options.length === 2 && /^đúng$/i.test(options[0]?.text ?? "")) {
      if (/^sai$/i.test(options[1]?.text ?? "")) type = "true_false";
    }
  }
  const question: Question = {
    id: newId(),
    type,
    prompt: raw.prompt,
    code: raw.code ?? "",
    options: options.map((o) => ({ ...o, id: newId().slice(0, 8) })),
    accepted,
    points: raw.points,
    explanation: raw.explanation,
  };
  const checked = questionSchema.safeParse(question);
  for (const issue of checked.error?.issues ?? []) {
    const option = issue.path[0] === "options" && typeof issue.path[1] === "number";
    const where = option ? `Đáp án ${LETTERS[Number(issue.path[1])] ?? ""}: ` : "";
    const text = issue.message === "Đánh dấu đáp án đúng" ? "Chưa có đáp án đúng" : issue.message;
    if (!notes.includes(where + text)) notes.push(where + text);
  }
  return { question, notes };
}

// ---- Tệp chữ: Word hoặc dán vào ----

const HEAD =
  /^[ \t*]*(?:câu(?: hỏi)?|question)\s*(\d{1,3})\s*((?:\([^)\n]{1,40}\)|\[[^\]\n]{1,40}\])\s*)?([.:)\-–/]*)[ \t*]*/i;
const NUMBERED = /^[ \t]*(\d{1,3})\s*[.)](?!\d)[ \t]*/;
const PART = /^[ \t*]*(?:phần|part)\s+(?:[ivx]+|\d|[a-d])(?![\p{L}\d])/iu;
const THE_END = /^[\s\-–—_.*/\\]*hết[\s\-–—_.*/\\]*$/i;
const KEY_TITLE =
  /^[ \t*\-–]*(?:bảng\s+đáp\s*án|BẢNG ĐÁP ÁN|ĐÁP ÁN|HƯỚNG DẪN (?:GIẢI|CHẤM)|LỜI GIẢI CHI TIẾT)/;
const PAIR = /(?<![\p{L}\d])(\d{1,3})\s*[.:)\-–]?\s*([A-H])(?![\p{L}\d])/gu;
const PAIR_LINE = /^(?:\s*(?:câu\s*)?\d{1,3}\s*[.:)\-–]?\s*[A-H][,;.\s|]*){3,}$/i;
const EXPLAIN =
  /^[ \t]*(?:lời giải(?: chi tiết)?|giải thích|hướng dẫn(?: giải)?|giải)[ \t]*(?:[:.]|$)/im;
const ANSWER =
  /^[ \t=>→⇒*]*(đáp\s*(?:án|số)(?:\s+đúng)?(?:\s+là)?|đ\/?a|trả lời|answer|key|chọn(?:\s+đáp án)?)(?![\p{L}])[ \t]*[:.\-–]?\s*(.+)$/imu;
const TRUE_FALSE_HINT = /đúng\s*(?:\/|,|-|hay|hoặc)\s*sai/i;
const CODE_LINE =
  /[;{}]\s*(?:\/\/.*)?$|^\s*(?:#include|using namespace|int |long |float |double |char |string |bool |void |for\s*\(|while\s*\(|if\s*\(|else\b|cout|cin|return\b|print\(|def \w|for \w+ in |while .+:$|if .+:$)/;

interface Line {
  from: number;
  to: number;
  text: string;
}
function linesIn(text: string): Line[] {
  let from = 0;
  return text.split("\n").map((line) => {
    const found = { from, to: from + line.length, text: line };
    from = found.to + 1;
    return found;
  });
}

const squeeze = (text: string) =>
  text
    .replace(IMAGE_MARKS, "")
    .replaceAll(LOST, " ")
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

interface KeyEntry {
  part: number;
  number: number;
  value: string;
}
/** Bảng đáp án: "1.A 2.B", hàng số trên hàng chữ, hoặc mỗi dòng một câu. */
function readKey(lines: Line[]): { entries: KeyEntry[]; used: Set<Line> } {
  const entries: KeyEntry[] = [];
  const used = new Set<Line>();
  let part = 0;
  let last = 0;
  const add = (number: number, value: string) => {
    if (!value.trim()) return;
    if (number <= last) part++;
    last = number;
    entries.push({ part, number, value: value.trim() });
  };
  let inKey = false;
  for (const [i, line] of lines.entries()) {
    if (used.has(line)) continue;
    if (KEY_TITLE.test(line.text)) inKey = true;
    const cells = line.text.split("\t").map((c) => c.trim());
    const next = lines[i + 1]?.text.split("\t").map((c) => c.trim()) ?? [];
    const numbers = cells.map((c) => Number(/^(?:câu\s*)?(\d{1,3})$/i.exec(c)?.[1] ?? NaN));
    const columns = numbers.flatMap((n, c) => (Number.isNaN(n) ? [] : [c]));
    const values = columns.map((c) => next[c] ?? "");
    const isRow =
      columns.length >= 2 &&
      columns.length >= cells.filter(Boolean).length - 1 &&
      next.length === cells.length &&
      (inKey || values.every((v) => /^(?:[A-H]|[ĐDS]{4})?$/.test(v)));
    const below = lines[i + 1];
    if (isRow && below) {
      columns.forEach((c) => add(numbers[c] ?? 0, next[c] ?? ""));
      used.add(line).add(below);
      continue;
    }
    if (PAIR_LINE.test(line.text) || (inKey && [...line.text.matchAll(PAIR)].length > 1)) {
      for (const [, number, value] of line.text.matchAll(PAIR)) add(Number(number), value ?? "");
      used.add(line);
      continue;
    }
    if (!inKey) continue;
    const single = /^\s*(?:câu\s*)?(\d{1,3})\s*[.:)\-–\t]\s*(.{1,200})$/i.exec(line.text);
    if (single) add(Number(single[1]), (single[2] ?? "").replace(/\t/g, " "));
  }
  return { entries, used };
}

/** Dấu hiệu đáp án đúng theo kiểu chữ: gạch chân, tô nền, chữ đỏ, hoặc riêng một đáp án in đậm. */
function markedByStyle(
  style: Style[],
  text: string,
  spots: { at: number; from: number; to: number }[],
) {
  const has = (test: (s: Style) => boolean) =>
    spots.map(({ at, from, to }) => {
      const body = style.slice(from, to).filter((_, i) => /\S/.test(text[from + i] ?? ""));
      const letter = style[at];
      return (letter !== undefined && test(letter)) || (body.length > 0 && body.every(test));
    });
  const isRed = ({ color }: Style) => {
    const [r = 0, g = 0, b = 0] = (color.match(/../g) ?? []).map((c) => parseInt(c, 16));
    return r > 150 && g < 100 && b < 100;
  };
  const count = (hits: boolean[]) => hits.filter(Boolean).length;
  for (const test of [(s: Style) => s.underline, (s: Style) => s.highlight, isRed]) {
    const hits = has(test);
    if (count(hits) > 0 && count(hits) < spots.length) return hits;
  }
  const bold = has((s) => s.bold);
  return count(bold) === 1 ? bold : null;
}

/** Tìm A, B, C... theo đúng thứ tự. `shown` là chữ đã che công thức, để chữ A trong công thức không bị nhầm. */
function findOptions(shown: string, letters: string) {
  const spots: { start: number; at: number; from: number }[] = [];
  let from = 0;
  for (const letter of letters) {
    const find = (before: string) => {
      const rule = new RegExp(`(${before})([ \\t]*\\*?[ \\t]*)${letter}[ \\t]*[.)/:](?!\\d)`, "g");
      rule.lastIndex = from;
      return rule.exec(shown);
    };
    // Đầu dòng, sau tab hay sau nhiều dấu cách thì chắc hơn là sau một dấu cách.
    const found = find("^|\\n|\\t| {2,}") ?? (spots.length > 0 ? find("\\s") : null);
    if (!found) break;
    const start = found.index + (found[1]?.length ?? 0);
    from = found.index + found[0].length;
    spots.push({ start, at: start + (found[2]?.length ?? 0), from });
  }
  return spots.length >= 2 ? spots : [];
}

/** Đoạn code nằm trong câu hỏi thì tách riêng để giữ thụt dòng. */
function splitCode(text: string): { prompt: string; code?: string } {
  const lines = text.split("\n");
  const like = lines.flatMap((line, i) => (CODE_LINE.test(line) ? [i] : []));
  const [first, last] = [like[0], like.at(-1)];
  if (first === undefined || last === undefined || like.length < 2) return { prompt: text };
  if (like.length < (last - first + 1) * 0.6) return { prompt: text };
  const code = lines.slice(first, last + 1).map((l) => l.replace(/\t/g, "    ").trimEnd());
  const indent = Math.min(...code.filter(Boolean).map((l) => l.length - l.trimStart().length));
  return {
    prompt: [...lines.slice(0, first), ...lines.slice(last + 1)].join("\n"),
    code: code.map((l) => l.slice(indent)).join("\n"),
  };
}

export function questionsInText(source: Rich, images: string[] = []): FoundQuestion[] {
  const { text, style } = source;
  // Che công thức mà giữ nguyên độ dài, để mọi vị trí còn khớp với chữ gốc.
  const shown = text.replace(FORMULA, (found) => "\u0001".repeat(found.length));
  const lines = linesIn(shown);
  const key = readKey(lines);
  const worded = lines.some((l) => !key.used.has(l) && HEAD.test(l.text));

  interface Block {
    number: number;
    part: number;
    points: number;
    from: number;
    to: number;
    hint: boolean;
  }
  const blocks: Block[] = [];
  let open: Block | null = null;
  let part = 0;
  let last = 0;
  let hint = false;
  let newPart = false;
  const close = (at: number) => {
    if (open) open.to = at;
    open = null;
  };
  for (const line of lines) {
    if (KEY_TITLE.test(line.text) && blocks.length > 0) {
      close(line.from);
      break;
    }
    if (key.used.has(line) || THE_END.test(line.text)) {
      close(line.from);
      continue;
    }
    if (PART.test(line.text)) {
      close(line.from);
      hint = TRUE_FALSE_HINT.test(line.text);
      newPart = true;
      continue;
    }
    const head = (worded ? HEAD : NUMBERED).exec(line.text);
    if (head) {
      const number = Number(head[1]);
      const rest = line.text.slice(head[0].length);
      const real = worded
        ? // "Câu 3 và câu 4 dùng chung hình" là câu văn, không phải đầu câu.
          Boolean(head[2] ?? head[3]) || !/^\p{Ll}/u.test(rest)
        : number === last + 1 || blocks.length === 0 || (newPart && number === 1);
      if (real) {
        close(line.from);
        if (blocks.length > 0 && number <= last) part++;
        last = number;
        newPart = false;
        const points = Number(/(\d+)\s*(?:điểm|đ)\b/i.exec(head[2] ?? "")?.[1] ?? 1);
        const whole = !/\d[.,]\d/.test(head[2] ?? "") && points >= 1 && points <= 100;
        open = {
          number,
          part,
          points: whole ? points : 1,
          from: line.from + head[0].length,
          to: text.length,
          hint,
        };
        blocks.push(open);
        continue;
      }
    }
    // Câu dẫn của cả phần: "Thí sinh trả lời từ câu 1 đến câu 4. Trong mỗi ý, chọn đúng hoặc sai."
    if (!open && TRUE_FALSE_HINT.test(line.text)) hint = true;
  }

  const numbers = blocks.map((b) => b.number);
  const unique = new Set(numbers).size === numbers.length;
  const parts = new Set(key.entries.map((e) => e.part)).size;
  const answerOf = ({ number, part: own }: Block) => {
    const same = key.entries.filter((e) => e.number === number);
    if (unique) return same[0]?.value;
    return parts === part + 1 ? same.find((e) => e.part === own)?.value : undefined;
  };

  return blocks.map((block) => {
    const { from, to } = block;
    const mine = shown.slice(from, to);
    const notes: string[] = [];
    const pictures = [...text.slice(from, to)].filter((c) => c >= imageMark(0) && c <= "\uefff");
    if (pictures.length > 1) notes.push(`Có ${pictures.length} hình, chỉ lấy hình đầu`);
    if (text.slice(from, to).includes(LOST)) {
      notes.push("Có công thức MathType hoặc hình kiểu cũ không đọc được, cần gõ lại");
    }

    const upper = findOptions(mine, LETTERS);
    const lower = upper.length > 0 ? [] : findOptions(mine, LETTERS.toLowerCase());
    const spots = upper.length > 0 ? upper : lower;
    const bodyEnd = spots.at(-1)?.from ?? Math.max(0, mine.indexOf("\n"));
    // Lời giải và dòng đáp án chỉ tìm ở sau các lựa chọn, vì "Chọn câu đúng" có thể là câu hỏi.
    const tail = mine.slice(bodyEnd);
    const explain = EXPLAIN.exec(tail);
    let written: string | undefined;
    let answerAt = tail.length;
    for (let at = 0; written === undefined;) {
      const found = ANSWER.exec(tail.slice(at));
      if (!found) break;
      const start = at + found.index;
      const value = text.slice(
        from + bodyEnd + start + found[0].length - (found[2] ?? "").length,
        from + bodyEnd + start + found[0].length,
      );
      const real = value.replace(/[.…_\s]+$/, "");
      const usable =
        spots.length > 0
          ? lettersOf(real, spots.length) !== null || verdictsOf(real) !== null
          : !/^chọn/i.test(found[1] ?? "") && real !== "" && (!explain || start < explain.index);
      if (usable) {
        written = squeeze(real);
        answerAt = start;
      }
      at = start + found[0].length;
    }
    const end = bodyEnd + Math.min(explain?.index ?? tail.length, answerAt);
    const reasons = explain
      ? squeeze(text.slice(from + bodyEnd + explain.index + explain[0].length, to)).split("\n")
      : [];
    // Dòng "Chọn C" ở cuối lời giải là đáp án, không phải lời giải.
    while (lettersOf(ANSWER.exec(reasons.at(-1) ?? "")?.[2] ?? "", spots.length)) reasons.pop();

    const ranges = spots.map((spot, i) => ({
      at: from + spot.at,
      from: from + spot.from,
      to: from + Math.min(spots[i + 1]?.start ?? end, end),
      starred: mine.slice(spot.start, spot.at).includes("*"),
    }));
    const bodies = ranges.map((r) => text.slice(r.from, r.to));
    if (bodies.slice(0, -1).some((b) => b.match(IMAGE_MARKS))) {
      notes.push("Đáp án là hình, phần mềm chỉ nhận đáp án bằng chữ");
    }
    const texts = bodies.map(squeeze);
    // Các đáp án khác đều một dòng mà đáp án cuối dài thêm: phần thừa thường là lời dẫn của câu sau.
    const final = texts.at(-1)?.split("\n") ?? [];
    if (final.length > 1 && texts.slice(0, -1).every((t) => !t.includes("\n"))) {
      texts[texts.length - 1] = final[0] ?? "";
      const extra = final.slice(1).join(" ");
      notes.push(`Bỏ đoạn sau đáp án cuối: "${extra.slice(0, 80)}${extra.length > 80 ? "…" : ""}"`);
    }

    const answer = written ?? answerOf(block);
    const promptText = text.slice(from, from + (spots[0]?.start ?? end));
    const own = texts.map((t) =>
      /\s*(?:[(\-–:]\s*(đúng|sai|đ|s)|\s(đúng|sai))\)?[.\s]*$/iu.exec(t),
    );
    const judged = lower.length === STATEMENT_COUNT && own.every(Boolean);
    const statements =
      lower.length === STATEMENT_COUNT &&
      (judged ||
        block.hint ||
        TRUE_FALSE_HINT.test(promptText) ||
        (answer !== undefined && verdictsOf(answer) !== null));
    const styled = ranges.some((r) => r.starred)
      ? ranges.map((r) => r.starred)
      : markedByStyle(style, text, ranges);
    const options = texts.map((t, i) =>
      judged
        ? {
            text: t.slice(0, own[i]?.index).trim(),
            correct: /^đ/i.test(own[i]?.[1] ?? own[i]?.[2] ?? ""),
          }
        : { text: t, correct: styled?.[i] ?? false },
    );
    const { prompt, code } = splitCode(promptText.replace(IMAGE_MARKS, "").replaceAll(LOST, " "));
    const picture = pictures[0];
    const image = picture && images[picture.charCodeAt(0) - imageMark(0).charCodeAt(0)];
    return {
      ...finish({
        prompt: squeeze(prompt),
        code,
        options,
        statements,
        answer,
        explanation: reasons.join("\n"),
        points: block.points,
        notes,
      }),
      ...(image && { image }),
    };
  });
}

// ---- Bảng Excel ----

const bare = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
const COLUMNS = {
  prompt: /^(cau hoi|noi dung( cau hoi)?|de bai|question)$/,
  answer: /^(dap an( dung)?|tra loi|answer|correct( answer)?|da)$/,
  points: /^(diem|so diem|points?)$/,
  explanation: /^(giai thich|loi giai|huong dan( giai)?|explanation)$/,
  code: /^(doan code|code)$/,
};
const OPTION_COLUMN = /^(?:(?:dap an|lua chon|phuong an|y|option) )?([a-h]|[1-8])$/;

/** Tên cột của tệp mẫu, và vài câu để thầy cô thấy cách ghi từng kiểu. */
export const SAMPLE_ROWS = [
  ["Câu hỏi", "A", "B", "C", "D", "Đáp án", "Điểm", "Giải thích"],
  ["Số nào là số nguyên tố?", "4", "6", "7", "9", "C", 1, "7 chỉ chia hết cho 1 và 7."],
  ["Những số nào chia hết cho 3?", "6", "8", "9", "10", "A, C", 1, ""],
  ["Số 0 là số tự nhiên.", "Đúng", "Sai", "", "", "A", 1, ""],
  [
    "Cho hình vuông cạnh 2 cm. Xét từng ý đúng hay sai.",
    "Chu vi là 8 cm",
    "Diện tích là 8 cm²",
    "Có bốn góc vuông",
    "Có hai trục đối xứng",
    "ĐSĐS",
    1,
    "Hình vuông có bốn trục đối xứng.",
  ],
  ["Tính $\\frac{1}{2} + \\frac{1}{4}$", "", "", "", "", "0,75; 3/4", 1, ""],
];

export function questionsInTable(rows: string[][]): FoundQuestion[] {
  const at = rows.findIndex((row) => row.some((c) => COLUMNS.prompt.test(bare(c))));
  if (at < 0) {
    // Không có hàng tên cột: có thể cả đề được chép vào một cột.
    const text = rows
      .map((r) => r.join("\t"))
      .join("\n")
      .normalize("NFC");
    return questionsInText({ text, style: [] });
  }
  const heads = (rows[at] ?? []).map(bare);
  const column = (rule: RegExp) => heads.findIndex((h) => rule.test(h));
  const [prompt, answer, points, explanation, code] = [
    column(COLUMNS.prompt),
    column(COLUMNS.answer),
    column(COLUMNS.points),
    column(COLUMNS.explanation),
    column(COLUMNS.code),
  ];
  const optionColumns = heads.flatMap((h, c) => (OPTION_COLUMN.test(h) ? [c] : []));
  return rows.slice(at + 1).flatMap((row) => {
    const cell = (c: number) => (c < 0 ? "" : (row[c] ?? "").normalize("NFC").trim());
    if (!cell(prompt)) return [];
    const texts = optionColumns.map(cell);
    const kept = texts.flatMap((text, i) => (text ? [i] : []));
    const said = cell(answer);
    // Bỏ ô trống ở giữa thì chữ cái phải dịch theo, nên đổi đáp án sang vị trí trước.
    const picked = kept.length > 0 ? lettersOf(said, texts.length) : null;
    const nth = kept.length > 0 && !picked && /^[1-8]$/.test(said) ? [Number(said) - 1] : null;
    const literal = kept.some((i) => texts[i]?.toLowerCase() === said.toLowerCase());
    const right = picked ?? (literal ? null : nth);
    const worth = Number(cell(points).replace(",", "."));
    const notes: string[] = [];
    const fine = Number.isInteger(worth) && worth >= 1 && worth <= 100;
    if (cell(points) && !fine) notes.push(`Điểm "${cell(points)}" không dùng được, đang để 1`);
    return finish({
      prompt: cell(prompt),
      code: code < 0 ? undefined : (row[code] ?? ""),
      options: kept.map((i) => ({ text: texts[i] ?? "", correct: right?.includes(i) ?? false })),
      statements: kept.length === STATEMENT_COUNT && !right && verdictsOf(said) !== null,
      answer: right ? undefined : said || undefined,
      explanation: cell(explanation),
      points: fine ? worth : 1,
      notes,
    });
  });
}

// ---- Tệp ----

const MAX_WORD = 20 * 1024 * 1024;

export class QuestionFileError extends Error {}

/** Đọc ngay trên máy của giáo viên. Tệp không được gửi đi đâu, chỉ hình được tải lên khi bấm thêm. */
export async function questionsInFile(file: File): Promise<FoundQuestions> {
  const name = file.name.toLowerCase();
  try {
    let found: FoundQuestions;
    if (name.endsWith(".docx")) {
      if (file.size > MAX_WORD)
        throw new QuestionFileError("Tệp nặng quá 20 MB. Chia nhỏ ra giúp.");
      const source = await file.arrayBuffer();
      const word = await readWord(source);
      found = { questions: questionsInText(word, word.images), source };
    } else if (/\.(xlsx|xls)$/.test(name)) {
      const rows = await readTable(file, "chép đề rồi dán vào ô bên dưới");
      found = { questions: questionsInTable(rows) };
    } else if (name.endsWith(".doc")) {
      throw new QuestionFileError("Đây là tệp Word đời cũ. Mở bằng Word rồi lưu lại thành .docx.");
    } else throw new QuestionFileError("Chỉ đọc được tệp .docx và .xlsx.");
    if (found.questions.length === 0) {
      throw new QuestionFileError(
        'Không thấy câu hỏi nào. Mỗi câu cần bắt đầu bằng "Câu 1.", hoặc dùng tệp Excel mẫu.',
      );
    }
    return found;
  } catch (error) {
    if (error instanceof QuestionFileError) throw error;
    if (error instanceof SheetError) throw new QuestionFileError(error.message);
    if (error instanceof ZipError) {
      throw new QuestionFileError(
        "Tệp này không mở được. Mở lại bằng Word hoặc Excel rồi lưu lại.",
      );
    }
    throw error;
  }
}

export const questionsInPaste = (text: string): FoundQuestion[] => {
  const clean = text.normalize("NFC").replace(/\r\n?/g, "\n").replace(IMAGE_MARKS, "");
  return questionsInText({ text: clean, style: Array.from(clean, () => PLAIN) });
};
