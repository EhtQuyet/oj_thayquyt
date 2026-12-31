import { BLANK } from "@thayquyt/contracts";
import { splitFormulas } from "./formula.ts";

const WORDS: [RegExp, string][] = [
  [/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, " $1 phần $2 "],
  [/\\sqrt\{([^{}]*)\}/g, " căn bậc hai của $1 "],
  [/\\times|×|\\cdot/g, " nhân "],
  [/\\div|÷|:/g, " chia "],
  [/\\le(q)?|≤/g, " nhỏ hơn hoặc bằng "],
  [/\\ge(q)?|≥/g, " lớn hơn hoặc bằng "],
  [/</g, " bé hơn "],
  [/>/g, " lớn hơn "],
  [/=/g, " bằng "],
  [/\+/g, " cộng "],
  [/[-−]/g, " trừ "],
  [/\^2|\^\{2\}/g, " bình phương "],
  [/\{,\}/g, ","],
  [/\\(?:text|mathrm)\{([^{}]*)\}/g, " $1 "],
  [/\\[a-zA-Z]+|[{}\\$]/g, " "],
];
/** Phép tính viết ngoài công thức, như "3 + 4 = ?". */
const PLAIN: [RegExp, string][] = [
  [/(?<=\d)\s*[-−]\s*(?=\d)/g, " trừ "],
  [/(?<=\d)\s*:\s*(?=\d)/g, " chia "],
  [/(?<=[\d\]?])\s*[×x]\s*(?=[\d[?])/g, " nhân "],
  [/\s\+\s/g, " cộng "],
  [/\s=\s?/g, " bằng "],
  [/\s<\s/g, " bé hơn "],
  [/\s>\s/g, " lớn hơn "],
];
const swap = (text: string, rules: [RegExp, string][]) =>
  rules.reduce((t, [from, to]) => t.replace(from, to), text);

/** Đổi đề bài thành câu để máy đọc thành tiếng. */
export const spoken = (source: string) =>
  splitFormulas(source.replaceAll(BLANK, " bao nhiêu "))
    .map(({ text, formula }) => (formula ? swap(formula.tex, WORDS) : swap(text, PLAIN)))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
