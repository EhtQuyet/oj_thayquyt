/**
 * Đọc và so sánh đáp số Toán theo giá trị: 1/2 với 0,5, √12 với 2√3, (x+1)^2 với x^2+2x+1.
 * Biểu thức có chữ thì thay vài số vào rồi so kết quả, nên không cần biến đổi đại số.
 */
export type Expr =
  | { kind: "number"; value: number; text: string }
  | { kind: "name"; name: string }
  | { kind: "negate"; of: Expr }
  | { kind: "percent"; of: Expr }
  | { kind: "call"; name: string; of: Expr }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "^"; left: Expr; right: Expr };

const FUNCTIONS: Record<string, (v: number) => number> = {
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  cot: (v) => 1 / Math.tan(v),
  ln: Math.log,
  log: Math.log10,
  abs: Math.abs,
};
const RAISED: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
  "⁻": "-",
};
const HALVES: Record<string, string> = {
  "½": "1/2",
  "¼": "1/4",
  "¾": "3/4",
  "⅓": "1/3",
  "⅔": "2/3",
};

/** Đưa các kiểu gõ, kể cả lệnh LaTeX hay gặp, về cùng một cách viết. */
function plain(source: string): string {
  let text = source
    .normalize("NFC")
    .replaceAll("$", "")
    .replace(/\\left|\\right|\\displaystyle|\\[,;! ]/g, "")
    .replace(/[−–—]/g, "-")
    .replace(/\\cdot|\\times|[·×∙⋅]/g, "*")
    .replace(/\\div|[÷:]/g, "/")
    .replace(/\\pi|π/g, " pi ")
    .replace(/\\infty|∞/g, " vocuc ")
    .replace(/\\leq?(?![a-z])|≤/g, "<=")
    .replace(/\\geq?(?![a-z])|≥/g, ">=")
    .replace(/\\neq?(?![a-z])|≠/g, "!=")
    .replace(/\\pm|\+\/-/g, "±")
    .replace(/\\(?:emptyset|varnothing)/g, "∅")
    .replace(/\\\{/g, "{")
    .replace(/\\\}/g, "}")
    .replace(/\\%/g, "%")
    .replace(/\^\\circ|\^\{\\circ\}|\\circ/g, "°")
    .replace(/\\(?:mathrm|text)\{([^{}]*)\}/g, "$1")
    .replace(/[½¼¾⅓⅔]/g, (c) => ` ${HALVES[c] ?? ""}`)
    .replace(/[⁻⁰¹²³⁴-⁹]+/g, (c) => `^(${[...c].map((d) => RAISED[d] ?? "").join("")})`);
  // \frac{a}{b}, \sqrt[3]{a}, \sqrt{a}: gỡ từ trong ra ngoài. Hỗn số viết liền thì là phép cộng.
  for (let i = 0; i < 20; i++) {
    const next = text
      .replace(/(\d)\s*\\[dt]?frac\{(\d+)\}\{(\d+)\}/g, "$1 $2/$3")
      .replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "(($1)/($2))")
      .replace(/\\sqrt\[3\]\{([^{}]*)\}/g, "cbrt($1)")
      .replace(/\\sqrt\{([^{}]*)\}/g, "sqrt($1)")
      .replace(/\^\{([^{}]*)\}/g, "^($1)");
    if (next === text) break;
    text = next;
  }
  return (
    text
      .replace(/\\(sin|cos|tan|cot|ln|log)/g, "$1")
      .replace(/∛/g, "cbrt")
      .replace(/√/g, "sqrt")
      .replace(/°/g, "")
      // 12 500 000 là một số.
      .replace(/(?<![\d.,])\d{1,3}(?: \d{3})+(?![\d.,]*\d)/g, (n) => n.replaceAll(" ", ""))
      // 1 1/2 là hỗn số.
      .replace(/(?<![\d.,/^])(\d+)\s+(\d+)\s*\/\s*(\d+)/g, "($1+$2/$3)")
      .trim()
  );
}

type Token = { kind: "number" | "name" | "sign"; text: string };
function tokens(text: string): Token[] | null {
  const list: Token[] = [];
  let at = 0;
  while (at < text.length) {
    const rest = text.slice(at);
    const space = /^\s+/.exec(rest);
    if (space) {
      at += space[0].length;
      continue;
    }
    const number = /^\d+(?:[.,]\d+)*/.exec(rest);
    if (number) {
      list.push({ kind: "number", text: number[0] });
      at += number[0].length;
      continue;
    }
    const known = /^(?:sqrt|cbrt|sin|cos|tan|cot|log|abs|ln|pi|vocuc)/.exec(rest);
    const name = known ?? /^[a-zA-Zα-ωΔ](?:_\{?\w\}?)?/.exec(rest);
    if (name) {
      list.push({ kind: "name", text: name[0] });
      at += name[0].length;
      continue;
    }
    const sign = /^[-+*/^()%|]/.exec(rest);
    if (!sign) return null;
    list.push({ kind: "sign", text: sign[0] });
    at++;
  }
  return list;
}

/** Hai cách đọc 1.250: một nghìn hai trăm rưỡi, hoặc 1,25. */
type Reading = "thousands" | "decimal";
function numberOf(text: string, reading: Reading): number {
  const grouped = /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(text);
  if (grouped && (reading === "thousands" || text.split(".").length > 2)) {
    return Number(text.replaceAll(".", "").replace(",", "."));
  }
  return /^\d+([.,]\d+)?$/.test(text) ? Number(text.replace(",", ".")) : Number.NaN;
}

const MAX_DEPTH = 40;
class Unreadable extends Error {}

function parse(text: string, reading: Reading): Expr | null {
  const list = tokens(text);
  if (!list || list.length === 0) return null;
  let at = 0;
  let depth = 0;
  const peek = (sign: string) => list[at]?.kind === "sign" && list[at]?.text === sign;
  const take = (sign: string) => {
    if (!peek(sign)) return false;
    at++;
    return true;
  };
  const need = (sign: string) => {
    if (!take(sign)) throw new Unreadable();
  };
  const sum = (inBars = false): Expr => {
    if (++depth > MAX_DEPTH) throw new Unreadable();
    let left = product(inBars);
    for (;;) {
      if (take("+")) left = { kind: "binary", op: "+", left, right: product(inBars) };
      else if (take("-")) left = { kind: "binary", op: "-", left, right: product(inBars) };
      else break;
    }
    depth--;
    return left;
  };
  const startsFactor = (inBars: boolean) => {
    const next = list[at];
    if (!next) return false;
    return next.kind !== "sign" || next.text === "(" || (next.text === "|" && !inBars);
  };
  const product = (inBars: boolean): Expr => {
    let left = signed(inBars);
    for (;;) {
      if (take("*")) left = { kind: "binary", op: "*", left, right: signed(inBars) };
      else if (take("/")) left = { kind: "binary", op: "/", left, right: signed(inBars) };
      else if (startsFactor(inBars)) {
        // Hai số đứng cạnh nhau mà không có dấu gì là gõ nhầm, không phải phép nhân.
        if (list[at]?.kind === "number" && list[at - 1]?.kind === "number") throw new Unreadable();
        left = { kind: "binary", op: "*", left, right: power(inBars) };
      } else return left;
    }
  };
  const signed = (inBars: boolean): Expr => {
    if (++depth > MAX_DEPTH) throw new Unreadable();
    const value: Expr = take("-")
      ? { kind: "negate", of: signed(inBars) }
      : take("+")
        ? signed(inBars)
        : power(inBars);
    depth--;
    return value;
  };
  const power = (inBars: boolean): Expr => {
    let base = atom(inBars);
    while (take("%")) base = { kind: "percent", of: base };
    return take("^") ? { kind: "binary", op: "^", left: base, right: signed(inBars) } : base;
  };
  const atom = (inBars: boolean): Expr => {
    const next = list[at++];
    if (!next) throw new Unreadable();
    if (next.kind === "number") {
      const value = numberOf(next.text, reading);
      if (Number.isNaN(value)) throw new Unreadable();
      return { kind: "number", value, text: next.text };
    }
    if (next.kind === "name") {
      if (!(next.text in FUNCTIONS)) return { kind: "name", name: next.text };
      // sin^2 x viết như trong sách.
      const raised = take("^") ? atom(inBars) : null;
      const call: Expr = { kind: "call", name: next.text, of: argument(inBars) };
      return raised ? { kind: "binary", op: "^", left: call, right: raised } : call;
    }
    if (next.text === "(") {
      const inner = sum();
      need(")");
      return inner;
    }
    if (next.text === "|" && !inBars) {
      const inner = sum(true);
      need("|");
      return { kind: "call", name: "abs", of: inner };
    }
    throw new Unreadable();
  };
  /** sin 2x lấy cả 2x; √2x chỉ lấy số 2, vì các em gõ √2x để viết √2·x. */
  const argument = (inBars: boolean): Expr => {
    if (++depth > MAX_DEPTH) throw new Unreadable();
    const root = /^(sqrt|cbrt|abs)$/.test(list[at - 1]?.text ?? "");
    const bracket = peek("(");
    let value = atom(inBars);
    if (!root && !bracket) {
      while (startsFactor(inBars) && !((list[at]?.text ?? "") in FUNCTIONS)) {
        value = { kind: "binary", op: "*", left: value, right: atom(inBars) };
      }
    }
    depth--;
    return value;
  };
  try {
    const tree = sum();
    return at === list.length ? tree : null;
  } catch (error) {
    if (error instanceof Unreadable) return null;
    throw error;
  }
}

/** Đọc một biểu thức; null khi viết sai. */
export const readExpr = (source: string, reading: Reading = "decimal") =>
  parse(plain(source), reading);

export function evaluate(expr: Expr, names: Record<string, number>): number {
  switch (expr.kind) {
    case "number":
      return expr.value;
    case "name":
      return names[expr.name] ?? (expr.name === "pi" ? Math.PI : expr.name === "e" ? Math.E : NaN);
    case "negate":
      return -evaluate(expr.of, names);
    case "percent":
      return evaluate(expr.of, names) / 100;
    case "call":
      return (FUNCTIONS[expr.name] ?? (() => NaN))(evaluate(expr.of, names));
    case "binary": {
      const a = evaluate(expr.left, names);
      const b = evaluate(expr.right, names);
      if (expr.op === "+") return a + b;
      if (expr.op === "-") return a - b;
      if (expr.op === "*") return a * b;
      if (expr.op === "/") return b === 0 ? NaN : a / b;
      // Căn bậc lẻ viết bằng số mũ phân số thì để NaN như sách: cơ số phải dương.
      return a ** b;
    }
  }
}

function collect(expr: Expr, found = new Set<string>()): Set<string> {
  if (expr.kind === "name") {
    if (expr.name !== "pi" && expr.name !== "e") found.add(expr.name);
  } else if (expr.kind === "binary") {
    collect(expr.left, found);
    collect(expr.right, found);
  } else if (expr.kind !== "number") collect(expr.of, found);
  return found;
}
export const namesIn = (expr: Expr) => [...collect(expr)];

export const near = (a: number, b: number) =>
  Number.isFinite(a) &&
  Number.isFinite(b) &&
  Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** Vài giá trị không tròn, cả âm lẫn dương, để hai biểu thức khác nhau không tình cờ trùng. */
const SAMPLES = [0.7312, 1.9173, 3.4159, -1.2871, 5.6043, -2.7391, 0.2467];
function sameExpr(a: Expr, b: Expr): boolean {
  const names = [...new Set([...namesIn(a), ...namesIn(b)])];
  if (names.length === 0) return near(evaluate(a, {}), evaluate(b, {}));
  let compared = 0;
  for (let i = 0; i < SAMPLES.length; i++) {
    const values = Object.fromEntries(
      names.map((name, j) => [name, (SAMPLES[(i + j * 3) % SAMPLES.length] ?? 1) + j * 0.137]),
    );
    const x = evaluate(a, values);
    const y = evaluate(b, values);
    if (Number.isNaN(x) !== Number.isNaN(y)) return false;
    if (Number.isNaN(x)) continue;
    if (!near(x, y)) return false;
    compared++;
  }
  return compared >= 2;
}

const UNITS =
  "km/h|m/s|cm3|dm3|mm3|m3|cm2|dm2|mm2|km2|m2|ha|km|hm|dam|dm|cm|mm|m|tấn|tạ|yến|kg|hg|dag|g|ml|lít|l|giờ|phút|giây|h|s|ngày|tuần|tháng|năm|đồng|nghìn đồng|triệu đồng|độ|người|học sinh|bạn|quả|cái|chiếc|viên|quyển|cây|con|kẹo|sản phẩm|xe|cách|số|đơn vị|đvdt|đvtt|đvđd|vnđ|đ";
const UNIT_END = new RegExp(`^(.*[\\d)}\\]iI²³]|.*pi)(\\s*)(${UNITS})\\.?$`, "iu");
/** Tách đơn vị ở cuối: "12 cm²" thành 12 và cm2. */
function splitUnit(text: string): { body: string; unit: string | null; spaced: boolean } {
  const flat = text
    .trim()
    .replace(/(?<=\p{L})\s*(?:\^\s*\(?([23])\)?|([²³]))\s*$/u, (_, a?: string, b?: string) =>
      a ? a : b === "²" ? "2" : "3",
    );
  const found = UNIT_END.exec(flat);
  if (!found) return { body: text, unit: null, spaced: false };
  return { body: found[1] ?? "", unit: (found[3] ?? "").toLowerCase(), spaced: found[2] !== "" };
}

type Side = { variable: string | null; body: string };
const SET_NAME = /^\s*(?:S|T|D|TXĐ|D\s*=\s*R)\s*=\s*/;
/** "x = 2", "y = 2x + 1", "f(x) = …": tách tên đứng trước dấu bằng. */
function splitName(text: string): Side {
  const found = /^\s*([a-zA-Z](?:_?\d)?(?:'|\([a-z]\))?|[A-Z]{2,3})\s*=\s*([^=<>]+)$/.exec(text);
  return found
    ? { variable: found[1] ?? null, body: found[2] ?? "" }
    : { variable: null, body: text };
}

/** Tách ở dấu phân cách nằm ngoài mọi ngoặc. */
function splitTop(text: string, at: (rest: string) => number): string[] {
  const parts: string[] = [];
  let level = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] ?? "";
    if ("([{".includes(c)) level++;
    else if (")]}".includes(c)) level--;
    else if (level === 0) {
      const length = at(text.slice(i));
      if (length > 0) {
        parts.push(text.slice(from, i));
        from = i + length;
        i = from - 1;
      }
    }
  }
  return [...parts, text.slice(from)];
}
const separator = (rest: string) =>
  /^;/.test(rest)
    ? 1
    : /^,\s/.test(rest)
      ? 1
      : (/^\s+(?:hoặc|hay|và|or)\s+/iu.exec(rest)?.[0].length ?? 0);

/** Một nghiệm "±a" là hai nghiệm. */
const bothSigns = (text: string) =>
  text.includes("±") ? [text.replace("±", "+"), text.replace("±", "-")] : [text];
const items = (text: string) =>
  splitTop(text, separator)
    .flatMap(bothSigns)
    .map((s) => s.trim())
    .filter(Boolean);

/** Bỏ dấu cách, trừ giữa hai chữ số: "1 2" không phải là 12. */
const flat = (text: string) =>
  text
    .normalize("NFC")
    .toLocaleLowerCase("vi")
    .replace(/[−–—]/g, "-")
    .trim()
    .replace(/(?<!\d)\s+|\s+(?!\d)/g, "");

const RELATION = /^(.*?)(<=|>=|!=|<|>)(.*)$/;
const FLIP: Record<string, string> = { "<": ">", ">": "<", "<=": ">=", ">=": "<=", "!=": "!=" };

function sameOne(accepted: string, given: string): boolean {
  if (flat(accepted) === flat(given)) return true;
  // Toạ độ, khoảng và đoạn: (1; 2), [0; 3). Ngoặc và thứ tự đều phải đúng.
  const pair = /^([([])(.*;.*)([)\]])$/;
  const a = pair.exec(accepted.trim());
  const g = pair.exec(given.trim());
  if (a || g) {
    if (!a || !g || a[1] !== g[1] || a[3] !== g[3]) return false;
    const [left, right] = [a[2], g[2]].map((t) => splitTop(t ?? "", (r) => (r[0] === ";" ? 1 : 0)));
    return (
      left !== undefined &&
      right !== undefined &&
      left.length === right.length &&
      left.every((part, i) => sameOne(part.trim(), (right[i] ?? "").trim()))
    );
  }
  const ra = RELATION.exec(accepted);
  const rg = RELATION.exec(given);
  if (ra || rg) {
    if (!ra || !rg) return false;
    const [, al = "", op = "", ar = ""] = ra;
    const [, gl = "", go = "", gr = ""] = rg;
    // 1 < x < 3 còn một dấu nữa ở vế phải, so tiếp vế đó.
    return (
      (op === go && sameOne(al, gl) && sameOne(ar, gr)) ||
      (FLIP[op] === go && !RELATION.test(ar) && sameOne(al, gr) && sameOne(ar, gl))
    );
  }
  const left = splitName(accepted);
  const right = splitName(given);
  if (left.variable && right.variable && left.variable !== right.variable) return false;
  return sameValue(left.body, right.body);
}

function sameValue(accepted: string, given: string): boolean {
  const own = splitUnit(accepted);
  const whole = parse(accepted, "decimal");
  // "2m" không có dấu cách có thể là 2 nhân m; "2 m" thì là hai mét.
  const isUnit = own.unit !== null && (own.spaced || own.unit.length > 1 || !whole);
  const target = isUnit ? own : { body: accepted, unit: null };
  const readings: Reading[] = ["thousands", "decimal"];
  const wanted = readings.flatMap((r) => parse(target.body, r) ?? []);
  if (wanted.length === 0) return false;
  const matches = (body: string) => {
    const got = readings.flatMap((r) => parse(body, r) ?? []);
    return wanted.some((w) => got.some((v) => sameExpr(w, v)));
  };
  if (matches(given)) return true;
  // Đáp án là một số thì học sinh ghi thêm đơn vị vẫn được, trừ khi ghi sai đơn vị.
  if (wanted.some((w) => namesIn(w).length > 0)) return false;
  const theirs = splitUnit(given);
  if (theirs.unit === null) return false;
  return (target.unit === null || target.unit === theirs.unit) && matches(theirs.body);
}

const unwrap = (text: string) => {
  const body = text.replace(SET_NAME, "").trim();
  const braces = /^\{(.*)\}$/.exec(body);
  return braces ? (braces[1] ?? "") : body;
};
const EMPTY = /^(∅|vô nghiệm|vonghiem|phương trình vô nghiệm|không có nghiệm|\{\s*\})$/iu;

/** Đáp số của học sinh có cùng giá trị với đáp án không. Nhiều nghiệm thì thứ tự nào cũng được. */
export function sameAnswer(accepted: string, given: string): boolean {
  const [a, g] = [plain(accepted), plain(given)];
  if (g === "") return false;
  if (flat(a) === flat(g)) return true;
  if (EMPTY.test(a) || EMPTY.test(g)) return EMPTY.test(a) && EMPTY.test(g);
  const [wanted, got] = [items(unwrap(a)), items(unwrap(g))];
  if (wanted.length !== got.length) return false;
  const left = [...got];
  return wanted.every((w) => {
    const at = left.findIndex((v) => sameOne(w, v));
    if (at < 0) return false;
    left.splice(at, 1);
    return true;
  });
}

// ---- Vẽ lại điều vừa gõ, để học sinh thấy máy hiểu thế nào ----

const NAMES: Record<string, string> = { pi: "\\pi ", vocuc: "\\infty " };
const rank = (e: Expr): number =>
  e.kind === "binary"
    ? { "+": 1, "-": 1, "*": 2, "/": 4, "^": 3 }[e.op]
    : e.kind === "negate"
      ? 1
      : 4;
function toTex(e: Expr): string {
  const wrap = (part: Expr, least: number) =>
    rank(part) < least ? `\\left(${toTex(part)}\\right)` : toTex(part);
  switch (e.kind) {
    case "number":
      return e.text.replaceAll(",", "{,}");
    case "name":
      return NAMES[e.name] ?? e.name;
    case "negate":
      return `-${wrap(e.of, 2)}`;
    case "percent":
      return `${wrap(e.of, 4)}\\%`;
    case "call":
      if (e.name === "sqrt") return `\\sqrt{${toTex(e.of)}}`;
      if (e.name === "cbrt") return `\\sqrt[3]{${toTex(e.of)}}`;
      if (e.name === "abs") return `\\left|${toTex(e.of)}\\right|`;
      return `\\${e.name}\\left(${toTex(e.of)}\\right)`;
    case "binary":
      if (e.op === "/") return `\\frac{${toTex(e.left)}}{${toTex(e.right)}}`;
      if (e.op === "^") {
        const base =
          e.left.kind === "number" || e.left.kind === "name"
            ? toTex(e.left)
            : `\\left(${toTex(e.left)}\\right)`;
        return `${base}^{${toTex(e.right)}}`;
      }
      if (e.op === "*") {
        const dot = /^[\d-]/.test(toTex(e.right)) || e.right.kind === "binary" ? "\\cdot " : "";
        return `${wrap(e.left, 2)}${dot}${wrap(e.right, 2)}`;
      }
      return `${toTex(e.left)}${e.op}${wrap(e.right, e.op === "-" ? 2 : 1)}`;
  }
}

/** Công thức KaTeX của điều vừa gõ, hoặc null khi chưa đọc được hay chẳng khác gì chữ đã gõ. */
export function previewOf(given: string): string | null {
  const text = plain(given);
  if (!/[/^√]|sqrt|cbrt|pi|vocuc|<=|>=|\*/.test(text)) return null;
  const one = (part: string): string | null => {
    const relation = RELATION.exec(part);
    if (relation) {
      const [, l = "", op = "", r = ""] = relation;
      const [x, y] = [one(l), one(r)];
      return x && y ? `${x}${{ "<=": "\\le ", ">=": "\\ge ", "!=": "\\ne " }[op] ?? op}${y}` : null;
    }
    const { variable, body } = splitName(part);
    const { body: value, unit } = splitUnit(body);
    const tree = parse(body, "decimal") ?? (unit ? parse(value, "decimal") : null);
    if (!tree) return null;
    const tail = parse(body, "decimal") ? "" : `\\text{ ${unit ?? ""}}`;
    return `${variable ? `${variable}=` : ""}${toTex(tree)}${tail}`;
  };
  const parts = items(unwrap(text)).map(one);
  return parts.length > 0 && parts.every((p) => p !== null) ? parts.join(";\\ ") : null;
}

/** Số viết kiểu Việt Nam; số không gọn thì thành phân số. null khi không viết gọn được. */
export function writeNumber(value: number): string | null {
  if (!Number.isFinite(value)) return null;
  const rounded = Math.round(value * 1e4) / 1e4;
  if (near(rounded, value)) return String(rounded === 0 ? 0 : rounded).replace(".", ",");
  for (let q = 2; q <= 1000; q++) {
    const p = Math.round(value * q);
    if (near(p / q, value)) return `${p}/${q}`;
  }
  return null;
}
