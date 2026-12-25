import { isIgnored, isKnown, labelOf } from "./blocks.ts";

/*
 * Đọc project.json trong tệp .sb3. Dữ liệu do học sinh gửi nên không tin gì cả: sai dạng thì báo lỗi,
 * khối nối vòng tròn hay lồng quá sâu thì từ chối.
 */

/** Lỗi có câu chữ cho học sinh đọc. */
export class ScratchError extends Error {}

export type Value = string | number | boolean;
export type Expr =
  | { kind: "value"; value: Value }
  | { kind: "variable"; ref: Ref }
  | { kind: "list"; ref: Ref }
  | { kind: "block"; block: Block };
export interface Ref {
  name: string;
  id: string;
}
export interface Block {
  op: string;
  fields: Map<string, Ref>;
  args: Map<string, Expr>;
  /** Khối nằm trong lòng: thân vòng lặp, nhánh nếu, nhánh nếu không. */
  bodies: Map<string, Block[]>;
  /** Chỉ có ở khối gọi khối tự tạo. */
  call?: { name: string; args: string[] };
}
export type Script =
  | { kind: "flag"; body: Block[] }
  | { kind: "message"; message: string; body: Block[] }
  | { kind: "custom"; name: string; params: string[]; warp: boolean; body: Block[] };
export interface Sprite {
  isStage: boolean;
  name: string;
  variables: (Ref & { value: Value })[];
  lists: (Ref & { items: Value[] })[];
  scripts: Script[];
}

const MAX_DEPTH = 200;
const BROKEN = "Tệp Scratch này bị hỏng. Lưu lại dự án rồi chọn tệp mới.";
type Raw = Record<string, unknown>;

const broken = () => new ScratchError(BROKEN);
const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const entries = (v: unknown) => (isRaw(v) ? Object.entries(v) : []);
const isValue = (v: unknown): v is Value =>
  typeof v === "string" || typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v));
const text = (v: unknown): string => {
  if (typeof v !== "string") throw broken();
  return v;
};
const names = (v: unknown): string[] => {
  const list: unknown = typeof v === "string" ? JSON.parse(v) : v;
  if (!Array.isArray(list)) throw broken();
  return list.map(text);
};

function readSprite(raw: unknown): Sprite {
  if (!isRaw(raw)) throw broken();
  const blocks = new Map(entries(raw.blocks));
  const used = new Set<string>();

  /** Mỗi khối chỉ nằm ở một chỗ, nên gặp lại lần hai là dữ liệu bị nối vòng. */
  function take(id: string): Raw {
    const block = blocks.get(id);
    if (!isRaw(block) || used.has(id)) throw broken();
    used.add(id);
    return block;
  }

  const readFields = (block: Raw) =>
    new Map(
      entries(block.fields).map(([key, field]): [string, Ref] => {
        if (!Array.isArray(field) || !isValue(field[0])) throw broken();
        const name = String(field[0]);
        return [key, { name, id: typeof field[1] === "string" ? field[1] : name }];
      }),
    );

  function readExpr(input: unknown, depth: number): Expr | null {
    const at: unknown = Array.isArray(input) ? input[1] : undefined;
    if (at === null || at === undefined) return null;
    if (Array.isArray(at)) {
      const [type, value, ref] = at as unknown[];
      if (!isValue(value)) throw broken();
      if (type !== 12 && type !== 13) return { kind: "value", value };
      const name = String(value);
      const id = typeof ref === "string" ? ref : name;
      return { kind: type === 12 ? "variable" : "list", ref: { name, id } };
    }
    const raw = take(text(at));
    const fields = readFields(raw);
    // Ô chọn có sẵn trong khối, ví dụ tên trang phục: chỉ là một giá trị.
    if (raw.shadow === true && fields.size === 1) {
      return { kind: "value", value: [...fields.values()][0]?.name ?? "" };
    }
    return { kind: "block", block: readBlock(raw, fields, depth + 1) };
  }

  function readBlock(raw: Raw, fields: Map<string, Ref>, depth: number): Block {
    if (depth > MAX_DEPTH) throw new ScratchError("Dự án có khối lồng nhau quá sâu.");
    const block: Block = { op: text(raw.opcode), fields, args: new Map(), bodies: new Map() };
    for (const [key, input] of entries(raw.inputs)) {
      if (key === "SUBSTACK" || key === "SUBSTACK2") {
        const first: unknown = Array.isArray(input) ? input[1] : null;
        block.bodies.set(key, typeof first === "string" ? readStack(first, depth + 1) : []);
      } else {
        const expr = readExpr(input, depth);
        if (expr) block.args.set(key, expr);
      }
    }
    if (block.op === "procedures_call") {
      if (!isRaw(raw.mutation)) throw broken();
      const { proccode, argumentids } = raw.mutation;
      block.call = { name: text(proccode), args: names(argumentids) };
    }
    return block;
  }

  function readStack(first: unknown, depth: number): Block[] {
    const stack: Block[] = [];
    let id = first;
    while (typeof id === "string") {
      const raw = take(id);
      stack.push(readBlock(raw, readFields(raw), depth));
      id = raw.next;
    }
    return stack;
  }

  const scripts: Script[] = [];
  for (const [id, raw] of blocks) {
    if (!isRaw(raw)) continue;
    const { opcode } = raw;
    if (opcode === "event_whenflagclicked") {
      scripts.push({ kind: "flag", body: readStack(take(id).next, 0) });
    } else if (opcode === "event_whenbroadcastreceived") {
      const message = readFields(take(id)).get("BROADCAST_OPTION")?.name ?? "";
      scripts.push({ kind: "message", message, body: readStack(raw.next, 0) });
    } else if (opcode === "procedures_definition") {
      const custom = isRaw(raw.inputs) ? raw.inputs.custom_block : null;
      const proto = blocks.get(text(Array.isArray(custom) ? custom[1] : null));
      if (!isRaw(proto) || !isRaw(proto.mutation)) throw broken();
      const { proccode, argumentnames, warp } = proto.mutation;
      take(id);
      scripts.push({
        kind: "custom",
        name: text(proccode),
        params: names(argumentnames),
        warp: warp === true || warp === "true",
        body: readStack(raw.next, 0),
      });
    }
  }
  return {
    isStage: raw.isStage === true,
    name: text(raw.name),
    variables: entries(raw.variables).map(([id, v]) => {
      if (!Array.isArray(v)) throw broken();
      return { id, name: text(v[0]), value: isValue(v[1]) ? v[1] : 0 };
    }),
    lists: entries(raw.lists).map(([id, v]) => {
      if (!Array.isArray(v) || !Array.isArray(v[1])) throw broken();
      return { id, name: text(v[0]), items: v[1].filter(isValue) };
    }),
    scripts,
  };
}

/** Đọc project.json, cả bản gốc lẫn bản đã thu gọn. Ném ScratchError khi không đọc được. */
export function readProject(source: string): Sprite[] {
  try {
    const raw: unknown = JSON.parse(source);
    if (isRaw(raw) && Array.isArray(raw.targets)) return raw.targets.map(readSprite);
  } catch (error) {
    if (error instanceof ScratchError) throw error;
  }
  throw broken();
}

/** Các khối của một đoạn, kể cả khối nằm trong lòng và trong ô. Bỏ qua ruột của khối không có tác dụng. */
export function* walk(blocks: Iterable<Block>): Generator<Block> {
  for (const block of blocks) {
    yield block;
    if (isIgnored(block.op)) continue;
    for (const expr of block.args.values()) if (expr.kind === "block") yield* walk([expr.block]);
    for (const body of block.bodies.values()) yield* walk(body);
  }
}

/** Vì sao máy chưa chấm được dự án này, hoặc null. */
export function projectProblem(source: string): string | null {
  let sprites: Sprite[];
  try {
    sprites = readProject(source);
  } catch (error) {
    if (error instanceof ScratchError) return error.message;
    throw error;
  }
  const scripts = sprites.flatMap((s) => s.scripts);
  if (!scripts.some((s) => s.kind === "flag" && s.body.length > 0)) {
    return "Dự án chưa có đoạn lệnh nào nằm dưới khối cờ xanh.";
  }
  const strange = new Set<string>();
  for (const { op } of walk(scripts.flatMap((s) => s.body))) {
    if (!isKnown(op) && !isIgnored(op)) strange.add(labelOf(op));
  }
  if (strange.size === 0) return null;
  const list = [...strange].slice(0, 4).map((name) => `"${name}"`);
  return `Máy chấm chưa hiểu khối ${list.join(", ")}. Bài này chỉ cần hỏi, tính và nói kết quả.`;
}

/**
 * Thu gọn project.json trước khi gửi: chỉ giữ biến, danh sách và các khối lệnh sẽ chạy. Hình, âm thanh,
 * ghi chú và khối rời không rời khỏi máy của học sinh.
 */
export function packProject(source: string): string {
  const sprites = readProject(source);
  let count = 0;
  const fresh = () => (count++).toString(36);
  const targets = sprites.map((sprite) => {
    const blocks: Raw = {};
    const field = ({ name, id }: Ref) => (id === name ? [name] : [name, id]);
    const input = (expr: Expr) => {
      if (expr.kind === "value") return [1, [10, expr.value]];
      if (expr.kind === "block") return [1, put([expr.block])];
      return [1, [expr.kind === "variable" ? 12 : 13, expr.ref.name, expr.ref.id]];
    };
    /** Ghi cả chuỗi khối, trả về mã khối đầu. */
    function put(stack: Block[]): string | null {
      const ids = stack.map(fresh);
      stack.forEach((block, i) => {
        const inputs = [
          ...[...block.args].map(([key, expr]) => [key, input(expr)] as const),
          ...[...block.bodies].map(([key, body]) => [key, [2, put(body)]] as const),
        ];
        blocks[ids[i] as string] = {
          opcode: block.op,
          next: ids[i + 1],
          fields: block.fields.size
            ? Object.fromEntries([...block.fields].map(([key, ref]) => [key, field(ref)]))
            : undefined,
          inputs: inputs.length ? Object.fromEntries(inputs) : undefined,
          mutation: block.call && { proccode: block.call.name, argumentids: block.call.args },
        };
      });
      return ids[0] ?? null;
    }
    for (const script of sprite.scripts) {
      const id = fresh();
      const next = put(script.body) ?? undefined;
      if (script.kind === "flag") blocks[id] = { opcode: "event_whenflagclicked", next };
      else if (script.kind === "message") {
        const fields = { BROADCAST_OPTION: [script.message] };
        blocks[id] = { opcode: "event_whenbroadcastreceived", next, fields };
      } else {
        const proto = fresh();
        const { name: proccode, params: argumentnames, warp } = script;
        blocks[id] = {
          opcode: "procedures_definition",
          next,
          inputs: { custom_block: [1, proto] },
        };
        blocks[proto] = {
          opcode: "procedures_prototype",
          mutation: { proccode, argumentnames, warp },
        };
      }
    }
    return {
      isStage: sprite.isStage,
      name: sprite.name,
      variables: Object.fromEntries(sprite.variables.map((v) => [v.id, [v.name, v.value]])),
      lists: Object.fromEntries(sprite.lists.map((l) => [l.id, [l.name, l.items]])),
      blocks,
    };
  });
  return JSON.stringify({ targets });
}
