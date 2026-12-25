import { isIgnored, isKnown, labelOf } from "./blocks.ts";
import { type Block, type Expr, readProject, type Script, type Sprite, walk } from "./project.ts";

/** Một mẩu chữ: tên khối, tên do học sinh đặt, hoặc giá trị gõ vào ô. */
interface Piece {
  kind: "block" | "name" | "value" | "note";
  text: string;
}
interface Line {
  depth: number;
  pieces: Piece[];
}

const STOPS: Record<string, string> = {
  all: "tất cả",
  "this script": "đoạn này",
  "other scripts in sprite": "các đoạn khác của nhân vật",
};
/** Khối bị bỏ qua khi chấm thì chỉ ghi nó thuộc nhóm nào. */
const GROUPS: Record<string, string> = {
  motion: "chuyển động",
  looks: "hiển thị",
  sound: "âm thanh",
  pen: "bút vẽ",
  music: "âm nhạc",
};
const piece = (kind: Piece["kind"], text: string): Piece => ({ kind, text });
const isNumber = (v: unknown) => /^-?\d+(\.\d+)?$/.test(String(v));

function fromExpr(expr: Expr | undefined): Piece[] {
  if (!expr) return [piece("value", "( )")];
  if (expr.kind === "value") {
    const { value } = expr;
    return [piece("value", isNumber(value) ? String(value) : JSON.stringify(String(value)))];
  }
  if (expr.kind !== "block") return [piece("name", expr.ref.name)];
  const inside = fromBlock(expr.block);
  return inside.length > 1 ? [piece("block", "("), ...inside, piece("block", ")")] : inside;
}

function fromBlock(block: Block): Piece[] {
  const { op, call, fields, args } = block;
  if (call) {
    let at = 0;
    return call.name.split(/(%[sbn])/).flatMap((part) => {
      if (/^%[sbn]$/.test(part)) return fromExpr(args.get(call.args[at++] ?? ""));
      return part.trim() ? [piece("name", part.trim())] : [];
    });
  }
  if (!isKnown(op)) {
    const group = isIgnored(op)
      ? `khối ${GROUPS[op.split("_")[0] ?? ""] ?? "hiển thị"}`
      : labelOf(op);
    return [piece("note", `// ${group}`)];
  }
  return labelOf(op)
    .split(/(\{\w+\})/)
    .flatMap((part) => {
      if (!part.startsWith("{")) return part.trim() ? [piece("block", part.trim())] : [];
      const key = part.slice(1, -1);
      const field = fields.get(key);
      if (!field) return fromExpr(args.get(key));
      if (key === "STOP_OPTION") return [piece("block", STOPS[field.name] ?? field.name)];
      return [piece(key === "OPERATOR" ? "block" : "name", field.name)];
    });
}

function* fromStack(blocks: Block[], depth: number): Generator<Line> {
  for (const block of blocks) {
    yield { depth, pieces: fromBlock(block) };
    yield* fromStack(block.bodies.get("SUBSTACK") ?? [], depth + 1);
    if (block.op === "control_if_else") {
      yield { depth, pieces: [piece("block", "nếu không thì")] };
      yield* fromStack(block.bodies.get("SUBSTACK2") ?? [], depth + 1);
    }
  }
}

function hat(script: Script): Piece[] {
  if (script.kind === "flag") return [piece("block", "khi bấm cờ xanh")];
  if (script.kind === "message") {
    return [piece("block", "khi nhận tin"), piece("value", JSON.stringify(script.message))];
  }
  let at = 0;
  const name = script.name
    .split(/(%[sbn])/)
    .map((part) => (/^%[sbn]$/.test(part) ? `(${script.params[at++] ?? ""})` : part.trim()));
  return [piece("block", "định nghĩa"), piece("name", name.filter(Boolean).join(" "))];
}

/** Từng dòng khối lệnh. Đoạn thứ hai trở đi cách một dòng trống. */
function linesOf(source: string): Line[] {
  const lines: Line[] = [];
  const active = readProject(source).filter((s: Sprite) => s.scripts.length > 0);
  for (const sprite of active) {
    if (active.length > 1) {
      if (lines.length > 0) lines.push({ depth: 0, pieces: [] });
      const name = sprite.isStage ? "Sân khấu" : `Nhân vật ${sprite.name}`;
      lines.push({ depth: 0, pieces: [piece("note", `// ${name}`)] });
    }
    sprite.scripts.forEach((script, i) => {
      if (i > 0) lines.push({ depth: 0, pieces: [] });
      lines.push({ depth: 0, pieces: hat(script) }, ...fromStack(script.body, 1));
    });
  }
  return lines;
}

/** Tên do học sinh đặt có thể chứa dấu xuống dòng. */
const oneLine = (text: string) => text.replace(/\s+/g, " ");

/** Dự án viết ra chữ, mỗi khối một dòng, để người chấm đọc được mà không cần mở Scratch. */
export function projectText(source: string): string {
  try {
    return linesOf(source)
      .map(({ depth, pieces }) => {
        const line = pieces.map((p) => oneLine(p.text)).join(" ");
        return "  ".repeat(depth) + line.replaceAll("( ", "(").replaceAll(" )", ")");
      })
      .join("\n");
  } catch {
    return "// Không đọc được dự án này";
  }
}

/** Từng từ kèm dạng đã bỏ tên riêng và số dòng, để so hai dự án với nhau. */
export function projectTokens(source: string): { shape: string; text: string; line: number }[] {
  try {
    return linesOf(source).flatMap(({ pieces }, i) =>
      pieces
        .filter((p) => p.kind !== "note")
        .map(({ kind, text }) => ({
          shape: kind === "block" ? text : kind === "name" ? "ten" : isNumber(text) ? "0" : '"',
          text,
          line: i + 1,
        })),
    );
  } catch {
    return [];
  }
}

export const countBlocks = (source: string) => {
  const scripts = readProject(source).flatMap((s) => s.scripts);
  return scripts.length + [...walk(scripts.flatMap((s) => s.body))].length;
};
