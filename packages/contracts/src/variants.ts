import { evaluate, near, readExpr, writeNumber } from "./math-value.ts";
import { columnResult, type Question, type Variable } from "./quizzes.ts";

/**
 * Câu đổi số. Người soạn viết [[a]] hay [[a*b+1]] trong đề, đáp án và lời giải; mỗi lượt làm nhận
 * một bộ số riêng. Bản chụp đề của lượt đó đã là câu có số cụ thể nên chỗ chấm không cần biết gì thêm.
 */
const SLOT = /\[\[([^[\]]+)\]\]/g;
const TRIES = 300;
type Values = Record<string, number>;

/** Chuỗi ngẫu nhiên lặp lại được theo một chuỗi mồi. */
export function randomFrom(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = ({ min, max, step }: Variable, random: () => number) => {
  const count = Math.floor((max - min) / step + 1e-9) + 1;
  return Math.round((min + Math.floor(random() * count) * step) * 1e4) / 1e4;
};

const COMPARE = /^(.+?)(<=|>=|!=|≤|≥|≠|<|>|=)(.+)$/;
/** null khi điều kiện viết sai. */
function holds(rule: string, values: Values): boolean | null {
  for (const part of rule.split(/;|\bvà\b/).map((p) => p.trim())) {
    if (!part) continue;
    const found = COMPARE.exec(part);
    const left = found && readExpr(found[1] ?? "");
    const right = found && readExpr(found[3] ?? "");
    if (!left || !right) return null;
    const [a, b] = [evaluate(left, values), evaluate(right, values)];
    if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
    const same = near(a, b);
    const ok = {
      "<": a < b && !same,
      ">": a > b && !same,
      "<=": a < b || same,
      "≤": a < b || same,
      ">=": a > b || same,
      "≥": a > b || same,
      "=": same,
      "!=": !same,
      "≠": !same,
    }[found[2] ?? ""];
    if (!ok) return false;
  }
  return true;
}

class BadSlot extends Error {}
/** Thay số vào một đoạn chữ. Trong công thức thì viết phân số và dấu phẩy theo kiểu LaTeX. */
function fill(text: string, values: Values): string {
  let out = "";
  let last = 0;
  for (const found of text.matchAll(SLOT)) {
    out += text.slice(last, found.index);
    last = found.index + found[0].length;
    const expr = readExpr(found[1] ?? "");
    const value = expr ? evaluate(expr, values) : Number.NaN;
    if (!Number.isFinite(value)) throw new BadSlot();
    const inFormula = (out.replaceAll("\\$", "").split("$").length - 1) % 2 === 1;
    // "x + -3" viết thành "x - 3", "x - -3" thành "x + 3".
    const sign = inFormula && value < 0 ? /([+-])(\s*)$/.exec(out) : null;
    if (sign) out = out.slice(0, sign.index) + (sign[1] === "+" ? "-" : "+") + (sign[2] ?? "");
    out += place(sign ? -value : value, inFormula, out, text.slice(last));
  }
  return out + text.slice(last);
}
function place(value: number, inFormula: boolean, before: string, after: string): string {
  // Hệ số 1 đứng trước chữ thì không viết.
  if (inFormula && Math.abs(value) === 1 && /^[a-z]/i.test(after) && !/[\d^_{]$/.test(before)) {
    return value < 0 ? "-" : "";
  }
  const written = writeNumber(value);
  if (written === null) throw new BadSlot();
  if (!inFormula) return written;
  const part = /^(-?)(\d+)\/(\d+)$/.exec(written);
  return part ? `${part[1] ?? ""}\\frac{${part[2]}}{${part[3]}}` : written.replace(",", "{,}");
}

function substitute(q: Question, values: Values): Question {
  const put = (text: string) => fill(text, values);
  return {
    ...q,
    prompt: put(q.prompt),
    explanation: put(q.explanation),
    accepted: q.accepted.map(put),
    options: q.options.map((o) => ({
      ...o,
      text: put(o.text),
      ...(o.pair && { pair: { ...o.pair, text: put(o.pair.text) } }),
    })),
    ...(q.hints && { hints: q.hints.map(put) }),
    ...(q.rubric && { rubric: q.rubric.map((r) => ({ ...r, text: put(r.text) })) }),
    ...(q.column && { column: { ...q.column, a: put(q.column.a), b: put(q.column.b) } }),
  };
}
/** Số vừa bốc có làm hỏng câu không: hai đáp án giống nhau, phép trừ ra số âm. */
const usable = ({ type, options, column }: Question) => {
  const texts = options.map((o) => o.text);
  const distinct = type === "match" || new Set(texts).size === texts.length;
  return distinct && (type !== "column" || (!!column && columnResult(column) !== null));
};

export const isVaried = (q: Pick<Question, "vars">) => (q.vars?.length ?? 0) > 0;
const hasSlots = (q: Question) =>
  [
    q.prompt,
    q.explanation,
    ...q.accepted,
    ...q.options.map((o) => o.text),
    q.column?.a,
    q.column?.b,
  ]
    .concat(q.options.map((o) => o.pair?.text))
    .some((t) => t?.includes("[["));

type Made = { ok: true; question: Question } | { ok: false; message: string };
/** Bốc một bộ số cho câu. Báo rõ lý do khi không bốc được. */
export function tryVariant(q: Question, random: () => number = Math.random): Made {
  if (!isVaried(q) || !hasSlots(q)) return { ok: true, question: q };
  let message = "Không tìm được bộ số nào thoả điều kiện. Nới khoảng số hoặc bỏ bớt điều kiện.";
  for (let i = 0; i < TRIES; i++) {
    const values = Object.fromEntries((q.vars ?? []).map((v) => [v.name, pick(v, random)]));
    const fits = holds(q.rule ?? "", values);
    if (fits === null) return { ok: false, message: "Điều kiện viết sai. Ví dụ đúng: a > b" };
    if (!fits) continue;
    try {
      const question = substitute(q, values);
      if (usable(question)) return { ok: true, question };
      message = "Có đáp án trùng nhau hoặc phép tính ra số âm với mọi bộ số đã thử.";
    } catch (error) {
      if (!(error instanceof BadSlot)) throw error;
      message = "Có chỗ [[ ]] không tính được. Trong đó chỉ dùng các số đã đặt tên và phép tính.";
    }
  }
  return { ok: false, message };
}
/** Bộ số riêng cho một lượt làm. Câu không đổi số thì giữ nguyên. */
export function variantOf(q: Question, random: () => number = Math.random): Question {
  const made = tryVariant(q, random);
  return made.ok ? made.question : q;
}
