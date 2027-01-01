import { SIMILAR_FROM } from "@thayquyt/contracts";
import { projectTokens } from "@thayquyt/scratch";

/** Bao nhiêu từ liền nhau phải trùng thì mới tính là một đoạn giống: chừng một dòng `for`. */
const RUN = 12;
/** Ít hơn chừng này từ đáng kể thì giống nhau là chuyện thường, không nói lên điều gì. */
const MIN_TOKENS = 50;
/** Bài dài hơn thì chỉ so phần đầu, để một tệp dài bất thường không làm nghẽn máy chủ. */
const MAX_TOKENS = 4000;
/** Lớp nhỏ thì "quá nửa lớp" chỉ là vài em, nên chưa coi là đoạn ai cũng viết. */
const COMMON_FROM = 4;

const TYPES = /^(?:int|long|short|unsigned|signed|double|float|char|bool|auto|const|size_t|ll)$/;
/** Từ khoá và hàm có sẵn giữ nguyên tên. Còn lại là tên học sinh tự đặt, đổi tên không giúp giấu. */
const KNOWN = new Set(
  `if else elif for while do switch case break continue return struct class template typename new
  delete def in and or not is lambda import from pass try except yield global None True False true
  false main cin cout cerr endl printf scanf getline string vector array pair map set unordered_map
  unordered_set queue stack deque priority_queue sort reverse push_back pop_back push pop top front
  back insert erase find count size length begin end first second min max abs swap sqrt pow gcd
  print input range len list dict tuple append split join sorted sum str enumerate zip`.split(
    /\s+/,
  ),
);

interface Token {
  /** Dạng đã bỏ tên riêng, dùng để so. */
  shape: string;
  text: string;
  line: number;
}

// Hai dòng tăng tốc nhập xuất có sẵn trong code mẫu, nên bỏ qua như `using namespace std`.
const LEXERS = {
  cpp: /\/\/[^\n]*|\/\*[^]*?(?:\*\/|(?![^]))|^[ \t]*#[^\n]*|\busing\s+namespace\s+\w+\s*;|\bios(?:_base)?\s*::\s*sync_with_stdio\s*\([^)\n]*\)\s*;|\bc(?:in|out)\s*\.\s*tie\s*\([^)\n]*\)\s*;|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[A-Za-z_]\w*|\d[\w.]*|\n|[^\s\w]/gm,
  python:
    /#[^\n]*|"""[^]*?(?:"""|(?![^]))|'''[^]*?(?:'''|(?![^]))|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[A-Za-z_]\w*|\d[\w.]*|\n|[^\s\w]/g,
};

export function tokenize(code: string, languageCode: string): Token[] {
  if (languageCode === "scratch3") return projectTokens(code).slice(0, MAX_TOKENS);
  const python = languageCode.startsWith("python");
  const tokens: Token[] = [];
  let line = 1;
  for (const [text] of code.matchAll(python ? LEXERS.python : LEXERS.cpp)) {
    const at = line;
    for (const c of text) if (c === "\n") line++;
    const skipped = python
      ? text.startsWith("#")
      : /^(?:\/\/|\/\*|\s*#|using\s+namespace\b|ios(?:_base)?\s*::|c(?:in|out)\s*\.\s*tie\b)/.test(
          text,
        );
    if (text === "\n" || skipped) continue;
    let shape = text;
    if (/^["']/.test(text)) shape = '"';
    else if (/^\d/.test(text)) shape = "0";
    else if (/^[A-Za-z_]/.test(text)) {
      shape = TYPES.test(text) ? "kieu" : KNOWN.has(text) ? text : "ten";
      // `long long` và `int` là một.
      if (shape === "kieu" && tokens.at(-1)?.shape === "kieu") continue;
    }
    tokens.push({ shape, text, line: at });
    if (tokens.length === MAX_TOKENS) break;
  }
  return tokens;
}

export interface Entry {
  userId: string;
  languageCode: string;
  sourceCode: string;
}
export interface Match<T> {
  percent: number;
  identical: boolean;
  sides: [{ entry: T; lines: number[] }, { entry: T; lines: number[] }];
}

interface Prepared<T> {
  entry: T;
  tokens: Token[];
  /** Đoạn đáng kể và những vị trí nó xuất hiện. */
  runs: Map<string, number[]>;
  /** Số từ nằm trong ít nhất một đoạn đáng kể. */
  weight: number;
}

/** Đánh dấu từng từ nằm trong các đoạn bắt đầu ở `starts`. */
function cover(length: number, starts: Iterable<number>) {
  const covered = new Uint8Array(length);
  for (const start of starts) covered.fill(1, start, start + RUN);
  return covered;
}
const amount = (covered: Uint8Array) => covered.reduce((sum, c) => sum + c, 0);

/** Dòng được tô khi quá nửa số từ trên dòng nằm trong đoạn trùng. */
function linesOf(tokens: Token[], covered: Uint8Array) {
  const seen = new Map<number, [hit: number, all: number]>();
  tokens.forEach(({ line }, i) => {
    const [hit, all] = seen.get(line) ?? [0, 0];
    seen.set(line, [hit + (covered[i] ?? 0), all + 1]);
  });
  return [...seen].filter(([, [hit, all]]) => hit * 2 > all).map(([line]) => line);
}

/**
 * So từng cặp bài cùng ngôn ngữ của hai người khác nhau. Đoạn mà quá nửa số người cùng viết (khung
 * chương trình, công thức ai cũng dùng) không được tính. Kết quả chỉ để giáo viên xem lại.
 */
export function findSimilar<T extends Entry>(entries: T[]) {
  const pairs: Match<T>[] = [];
  /** Người có ít nhất một bài so được. */
  const comparable = new Set<string>();
  for (const language of new Set(entries.map((e) => e.languageCode))) {
    const group = entries
      .filter((e) => e.languageCode === language)
      .map((entry): Prepared<T> => {
        const tokens = tokenize(entry.sourceCode, language);
        const runs = new Map<string, number[]>();
        for (let i = 0; i + RUN <= tokens.length; i++) {
          let key = "";
          for (let j = i; j < i + RUN; j++) key += `${tokens[j]?.shape} `;
          const at = runs.get(key);
          if (at) at.push(i);
          else runs.set(key, [i]);
        }
        return { entry, tokens, runs, weight: 0 };
      });
    const writers = new Map<string, number>();
    for (const { runs } of group) {
      for (const key of runs.keys()) writers.set(key, (writers.get(key) ?? 0) + 1);
    }
    const ready = group.filter((p) => {
      for (const key of p.runs.keys()) {
        const n = writers.get(key) ?? 0;
        if (n >= COMMON_FROM && n * 2 > group.length) p.runs.delete(key);
      }
      p.weight = amount(cover(p.tokens.length, [...p.runs.values()].flat()));
      if (p.weight < MIN_TOKENS) return false;
      comparable.add(p.entry.userId);
      return true;
    });
    ready.forEach((a, i) => {
      for (const b of ready.slice(i + 1)) {
        const [startsA, startsB]: [number[], number[]] = [[], []];
        for (const [key, at] of a.runs) {
          const there = b.runs.get(key);
          if (!there) continue;
          startsA.push(...at);
          startsB.push(...there);
        }
        const coveredA = cover(a.tokens.length, startsA);
        const coveredB = cover(b.tokens.length, startsB);
        const percent = Math.floor(
          (100 * (amount(coveredA) + amount(coveredB))) / (a.weight + b.weight),
        );
        if (percent < SIMILAR_FROM) continue;
        pairs.push({
          percent,
          identical:
            a.tokens.length === b.tokens.length &&
            a.tokens.every((t, k) => t.text === b.tokens[k]?.text),
          sides: [
            { entry: a.entry, lines: linesOf(a.tokens, coveredA) },
            { entry: b.entry, lines: linesOf(b.tokens, coveredB) },
          ],
        });
      }
    });
  }
  pairs.sort((a, b) => b.percent - a.percent || Number(b.identical) - Number(a.identical));
  return { pairs, skipped: new Set(entries.map((e) => e.userId)).size - comparable.size };
}
