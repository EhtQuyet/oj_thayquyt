import { isIgnored, labelOf } from "./blocks.ts";
import {
  type Block,
  type Expr,
  projectProblem,
  readProject,
  type Ref,
  type Sprite,
  type Value,
} from "./project.ts";
import { bubble, compare, MATH, modulo, random, toBoolean, toNumber } from "./values.ts";

/*
 * Chạy dự án như lúc bấm cờ xanh, không có màn hình. Mỗi lần dự án hỏi thì nhận dữ liệu kế tiếp, mỗi lần
 * dự án nói thì ghi một dòng. Khối lệnh được dịch thành hàm và chỉ gọi được những gì viết trong tệp này,
 * không có đường nào ra tệp, mạng hay mã của máy chủ.
 */

export interface ScratchRun {
  outcome: "OK" | "TIME_LIMIT" | "MEMORY_LIMIT" | "RUNTIME_ERROR" | "UNSUPPORTED";
  output: string;
  /** Câu cho học sinh khi dự án dừng giữa chừng. */
  message: string;
  timeMs: number;
  memoryKb: number;
}
export interface RunOptions {
  input: string;
  /** Mỗi lần hỏi nhận một từ (hoặc một số), hay cả dòng. */
  askBy: "word" | "line";
  timeLimitMs: number;
  memoryLimitMb: number;
}

/** Chạy liền chừng này rồi nhường, để tiến trình còn làm việc khác. */
const SLICE_MS = 10;
const CHECK_EVERY = 2000;
/** Giới hạn thật của Scratch. */
const MAX_LIST = 200_000;
const MAX_TEXT = 4_000_000;
const MAX_OUTPUT = 4_000_000;
/** Trần chung, dù bài cho nhiều hơn: bộ nhớ này nằm ngay trong tiến trình chấm. */
const MAX_MEMORY_MB = 128;
const FRAME_BYTES = 1000;
const FRAME_SECONDS = 1 / 30;

class Halt extends Error {
  readonly outcome: ScratchRun["outcome"];
  constructor(outcome: ScratchRun["outcome"], message = "") {
    super(message);
    this.outcome = outcome;
  }
}

type Signal = "turn" | "pause" | "stop" | Frame;
type Flow = Generator<Signal, void, void>;
interface Frame {
  flow: Flow;
  warp: boolean;
  args: Map<string, Value>;
}
interface Thread {
  script: object;
  sprite: Sprite;
  frames: Frame[];
  wakeAt: number;
  args: Map<string, Value>;
  /** Khối tự tạo đánh dấu "chạy không làm mới màn hình" thì chạy một mạch. */
  warp: boolean;
  done: boolean;
}
type Get = (t: Thread) => Value;
/** `now` chạy xong ngay; `flow` có thể phải chờ hoặc nhường lượt. */
type Step = { now: (t: Thread) => void } | { flow: (t: Thread) => Flow };
interface Cell {
  value: Value;
}
interface List {
  name: string;
  items: Value[];
}
interface Runnable {
  sprite: Sprite;
  step: Step;
}
interface Custom {
  params: string[];
  warp: boolean;
  step: Step;
}

const sizeOf = (value: Value) => (typeof value === "string" ? 24 + 2 * value.length : 16);

/** Tên danh sách kết quả, viết có dấu hay không đều được. */
const plain = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[\s_]+/g, " ")
    .trim()
    .toLowerCase();
const isResultList = (name: string) => plain(name) === "ket qua";

class Machine {
  readonly #input: string[];
  readonly #limits: { ms: number; bytes: number };
  #read = 0;
  #said: string[] = [];
  #saidLength = 0;
  readonly #results: List[] = [];
  readonly #messages = new Map<string, Runnable[]>();
  readonly #flags: Runnable[] = [];
  #threads: Thread[] = [];
  #answer: Value = "";
  #clock = 0;
  #timerFrom = 0;
  #ops = 0;
  #nextCheck = CHECK_EVERY;
  #usedMs = 0;
  #sliceFrom = 0;
  #pausing = false;
  #bytes = 0;
  #peak = 0;

  constructor(sprites: Sprite[], { input, askBy, timeLimitMs, memoryLimitMb }: RunOptions) {
    this.#limits = {
      ms: timeLimitMs,
      bytes: Math.min(memoryLimitMb, MAX_MEMORY_MB) * 1024 * 1024,
    };
    const lines = input.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
    this.#input = askBy === "line" ? lines.split("\n") : lines.split(/\s+/).filter(Boolean);
    if (input.trim() === "") this.#input = [];

    const stage = sprites.find((s) => s.isStage);
    const cells = new Map<Sprite, Map<string, Cell>>();
    const lists = new Map<Sprite, Map<string, List>>();
    for (const sprite of sprites) {
      const own = new Map<string, Cell>();
      for (const { id, name, value } of sprite.variables) {
        const cell = { value };
        own.set(`id:${id}`, cell).set(`ten:${name}`, cell);
        this.#take(sizeOf(value));
      }
      cells.set(sprite, own);
      const boxes = new Map<string, List>();
      for (const { id, name, items } of sprite.lists) {
        // Danh sách kết quả luôn bắt đầu trống, không giữ thứ còn lại từ lần chạy trên máy của em.
        const list = { name, items: isResultList(name) ? [] : items.slice(0, MAX_LIST) };
        boxes.set(`id:${id}`, list).set(`ten:${name}`, list);
        if (isResultList(name)) this.#results.push(list);
        for (const item of list.items) this.#take(sizeOf(item));
      }
      lists.set(sprite, boxes);
    }
    /** Tìm theo mã trước, theo tên sau; của nhân vật trước, của chung sau. Không có thì tạo mới. */
    const find = <T>(
      all: Map<Sprite, Map<string, T>>,
      sprite: Sprite,
      ref: Ref,
      make: () => T,
    ): T => {
      const places = [all.get(sprite), stage && all.get(stage)];
      for (const key of [`id:${ref.id}`, `ten:${ref.name}`]) {
        for (const place of places) {
          const found = place?.get(key);
          if (found) return found;
        }
      }
      const made = make();
      all.get(sprite)?.set(`id:${ref.id}`, made);
      return made;
    };

    for (const sprite of sprites) {
      const customs = new Map<string, Custom>();
      const compiler = new Compiler(this, customs, {
        cell: (ref) => find(cells, sprite, ref, () => ({ value: 0 })),
        list: (ref) =>
          find(lists, sprite, ref, () => {
            const list: List = { name: ref.name, items: [] };
            if (isResultList(ref.name)) this.#results.push(list);
            return list;
          }),
      });
      for (const script of sprite.scripts) {
        const step = compiler.stack(script.body);
        if (script.kind === "flag") this.#flags.push({ sprite, step });
        else if (script.kind === "message") {
          const key = script.message.toLowerCase();
          this.#messages.set(key, [...(this.#messages.get(key) ?? []), { sprite, step }]);
        } else if (!customs.has(script.name)) {
          customs.set(script.name, { params: script.params, warp: script.warp, step });
        }
      }
    }
  }

  // ---- Giới hạn ----

  /** Ghi nhận bộ nhớ đang giữ thêm, hoặc trả lại khi số âm. */
  #take(bytes: number) {
    this.#bytes += bytes;
    if (this.#bytes <= this.#peak) return;
    this.#peak = this.#bytes;
    if (this.#bytes > this.#limits.bytes) throw new Halt("MEMORY_LIMIT");
  }

  #check() {
    const slice = performance.now() - this.#sliceFrom;
    if (this.#usedMs + slice > this.#limits.ms) throw new Halt("TIME_LIMIT");
    this.#nextCheck = this.#ops + CHECK_EVERY;
    if (slice > SLICE_MS) this.#pausing = true;
  }

  /** Việc càng dài càng tốn nhiều lượt, để danh sách lớn không lọt qua chỗ đo giờ. */
  cost(amount: number) {
    this.#ops += amount;
    if (this.#ops >= this.#nextCheck) this.#check();
  }

  /** Gọi ở mỗi lượt lặp và mỗi lần gọi khối tự tạo. */
  *beat(t: Thread): Flow {
    this.cost(1);
    if (this.#pausing) {
      this.#pausing = false;
      yield "pause";
    }
    if (!t.warp && this.#threads.length > 1) yield "turn";
  }
  /** Có cần gọi `beat` không. Hỏi trước cho nhanh, vì hầu hết các lượt lặp đều không cần. */
  busy(t: Thread) {
    return this.#pausing || ++this.#ops >= this.#nextCheck || (!t.warp && this.#threads.length > 1);
  }

  // ---- Vào ra ----

  *ask(): Flow {
    if (this.#read >= this.#input.length) {
      throw new Halt(
        "RUNTIME_ERROR",
        this.#input.length === 0
          ? "Dự án hỏi nhưng bài này không có dữ liệu vào."
          : `Dự án hỏi nhiều hơn số dữ liệu đã cho (${this.#input.length}).`,
      );
    }
    this.#answer = this.#input[this.#read++] ?? "";
    yield "turn";
  }
  answer = () => this.#answer;

  say(value: Value) {
    const line = bubble(value);
    // "nói" với ô trống là để xoá bong bóng.
    if (line === "") return;
    this.#saidLength += line.length + 1;
    if (this.#saidLength > MAX_OUTPUT) throw new Halt("RUNTIME_ERROR", "Dự án nói quá nhiều.");
    this.#said.push(line);
  }

  #output(): string {
    const filled = this.#results.find((list) => list.items.length > 0);
    if (!filled) return this.#said.map((line) => `${line}\n`).join("");
    let length = 0;
    const lines: string[] = [];
    for (const item of filled.items) {
      const line = `${String(item)}\n`;
      length += line.length;
      if (length > MAX_OUTPUT) break;
      lines.push(line);
    }
    return lines.join("");
  }

  // ---- Đồng hồ: thời gian trong dự án là giả, nên khối đợi không làm chậm việc chấm ----

  timer = () => {
    this.#clock += FRAME_SECONDS;
    return this.#clock - this.#timerFrom;
  };
  resetTimer() {
    this.#timerFrom = this.#clock;
  }
  *sleep(t: Thread, seconds: number): Flow {
    t.wakeAt = this.#clock + Math.max(0, seconds);
    yield "turn";
  }

  // ---- Biến và danh sách ----

  set(cell: Cell, value: Value) {
    this.#take(sizeOf(value) - sizeOf(cell.value));
    cell.value = value;
  }
  join(a: Value, b: Value): string {
    const text = String(a) + String(b);
    if (text.length > MAX_TEXT) throw new Halt("MEMORY_LIMIT");
    return text;
  }
  contents({ items }: List): string {
    let length = 0;
    let single = true;
    for (const item of items) {
      const size = String(item).length;
      length += size + 1;
      if (size !== 1) single = false;
      if (length > MAX_TEXT) throw new Halt("MEMORY_LIMIT");
    }
    this.cost(length / 32);
    return items.join(single ? "" : " ");
  }
  insert({ items }: List, at: number, value: Value) {
    if (items.length >= MAX_LIST) return;
    this.#take(sizeOf(value));
    this.cost((items.length - at) / 64);
    if (at === items.length) items.push(value);
    else items.splice(at, 0, value);
  }
  replace({ items }: List, at: number, value: Value) {
    this.#take(sizeOf(value) - sizeOf(items[at] ?? 0));
    items[at] = value;
  }
  remove({ items }: List, at: number) {
    this.cost((items.length - at) / 64);
    this.#take(-sizeOf(items[at] ?? 0));
    items.splice(at, 1);
  }
  clear(list: List) {
    let bytes = 0;
    for (const item of list.items) bytes += sizeOf(item);
    this.#take(-bytes);
    list.items = [];
  }
  find({ items }: List, value: Value): number {
    this.cost(items.length / 8);
    return items.findIndex((item) => compare(item, value) === 0);
  }

  // ---- Các đoạn lệnh chạy cùng lúc ----

  #start({ sprite, step }: Runnable): Thread {
    // Đoạn đang chạy mà được gọi lại thì chạy lại từ đầu.
    for (const old of this.#threads) if (old.script === step) this.#kill(old);
    const args = new Map<string, Value>();
    const thread: Thread = {
      script: step,
      sprite,
      frames: [],
      wakeAt: 0,
      args,
      warp: false,
      done: false,
    };
    thread.frames.push({ flow: run(step, thread), warp: false, args });
    this.#threads.push(thread);
    return thread;
  }
  send = (message: string) =>
    (this.#messages.get(message.toLowerCase()) ?? []).map((r) => this.#start(r));
  stopOthers(t: Thread) {
    for (const other of this.#threads)
      if (other !== t && other.sprite === t.sprite) this.#kill(other);
  }

  call({ params, warp, step }: Custom, values: Value[], t: Thread): Frame {
    this.#take(FRAME_BYTES);
    const args = new Map(params.map((name, i) => [name, values[i] ?? ""]));
    return { flow: run(step, t), warp: warp || t.warp, args };
  }

  #kill(t: Thread) {
    if (t.done) return;
    t.done = true;
    this.#take(-FRAME_BYTES * (t.frames.length - 1));
  }

  #pop(t: Thread) {
    if (t.done) return;
    t.frames.pop();
    const top = t.frames.at(-1);
    if (!top) {
      t.done = true;
      return;
    }
    this.#take(-FRAME_BYTES);
    t.args = top.args;
    t.warp = top.warp;
  }

  /** Chạy một đoạn tới khi nó nhường lượt. Trả về true khi đã tới lúc cho tiến trình nghỉ. */
  #advance(t: Thread): boolean {
    while (!t.done) {
      const { value: signal, done } = (t.frames.at(-1) as Frame).flow.next();
      if (done || signal === "stop") this.#pop(t);
      else if (signal === "turn") return false;
      else if (signal === "pause") return true;
      else {
        t.frames.push(signal);
        t.args = signal.args;
        t.warp = signal.warp;
      }
    }
    return false;
  }

  async run(): Promise<ScratchRun> {
    let halt: Halt | null = null;
    this.#sliceFrom = performance.now();
    const rest = async () => {
      this.#usedMs += performance.now() - this.#sliceFrom;
      await new Promise((resolve) => setTimeout(resolve));
      this.#sliceFrom = performance.now();
    };
    try {
      for (const script of this.#flags) this.#start(script);
      while (this.#threads.length > 0) {
        let ran = false;
        for (const t of [...this.#threads]) {
          if (t.done || t.wakeAt > this.#clock) continue;
          ran = true;
          while (this.#advance(t)) await rest();
        }
        this.#threads = this.#threads.filter((t) => !t.done);
        // Mọi đoạn đều đang đợi thì tua thẳng tới lúc có đoạn tỉnh dậy.
        this.#clock = ran
          ? this.#clock + FRAME_SECONDS
          : Math.min(...this.#threads.map((t) => t.wakeAt));
        this.cost(1);
        if (this.#pausing) {
          this.#pausing = false;
          await rest();
        }
      }
    } catch (error) {
      if (error instanceof Halt) halt = error;
      else if (error instanceof RangeError) halt = new Halt("MEMORY_LIMIT");
      else throw error;
    }
    this.#usedMs += performance.now() - this.#sliceFrom;
    return {
      outcome: halt?.outcome ?? "OK",
      output: this.#output(),
      message: halt?.message ?? "",
      timeMs: Math.round(this.#usedMs),
      memoryKb: Math.ceil(this.#peak / 1024),
    };
  }
}

function* run(step: Step, t: Thread): Flow {
  if ("now" in step) step.now(t);
  else yield* step.flow(t);
}

const NOTHING: Step = { now: () => undefined };
/** Số thứ tự trong danh sách, đếm từ 1 và nhận cả "last". Trả về vị trí đếm từ 0, hoặc -1. */
const index = (value: Value, length: number): number => {
  if (typeof value === "string") {
    if (value === "last") return length - 1;
    if (value === "random" || value === "any") return Math.floor(Math.random() * length);
  }
  const at = Math.floor(toNumber(value)) - 1;
  return at >= 0 && at < length ? at : -1;
};

class Compiler {
  readonly #vm: Machine;
  readonly #customs: Map<string, Custom>;
  readonly #names: { cell: (ref: Ref) => Cell; list: (ref: Ref) => List };

  constructor(
    vm: Machine,
    customs: Map<string, Custom>,
    names: { cell: (ref: Ref) => Cell; list: (ref: Ref) => List },
  ) {
    this.#vm = vm;
    this.#customs = customs;
    this.#names = names;
  }

  stack(blocks: Block[] = []): Step {
    const steps = blocks.map((block) => this.#block(block)).filter((step) => step !== NOTHING);
    const [only] = steps;
    if (!only) return NOTHING;
    if (steps.length === 1) return only;
    const instant = steps.flatMap((step) => ("now" in step ? [step.now] : []));
    if (instant.length === steps.length) {
      return {
        now: (t) => {
          for (const now of instant) now(t);
        },
      };
    }
    return {
      *flow(t) {
        for (const step of steps) {
          if ("now" in step) step.now(t);
          else yield* step.flow(t);
        }
      },
    };
  }

  /** Vòng lặp: `again` xét trước mỗi lượt. */
  #loop(body: Step, start: (t: Thread) => () => boolean): Step {
    const vm = this.#vm;
    return {
      *flow(t) {
        const again = start(t);
        while (again()) {
          if ("now" in body) body.now(t);
          else yield* body.flow(t);
          if (vm.busy(t)) yield* vm.beat(t);
        }
      },
    };
  }

  #block(block: Block): Step {
    const vm = this.#vm;
    const { op, fields, args, bodies } = block;
    if (isIgnored(op)) return NOTHING;
    const get = (key: string) => this.#value(args.get(key));
    const number = (key: string) => {
      const value = get(key);
      return (t: Thread) => toNumber(value(t));
    };
    const test = (key: string) => {
      const value = get(key);
      return (t: Thread) => toBoolean(value(t));
    };
    const ref = (key: string): Ref => fields.get(key) ?? { id: "", name: "" };
    const body = () => this.stack(bodies.get("SUBSTACK"));

    switch (op) {
      case "data_setvariableto": {
        const [cell, value] = [this.#names.cell(ref("VARIABLE")), get("VALUE")];
        return { now: (t) => vm.set(cell, value(t)) };
      }
      case "data_changevariableby": {
        const [cell, value] = [this.#names.cell(ref("VARIABLE")), number("VALUE")];
        return { now: (t) => vm.set(cell, toNumber(cell.value) + value(t)) };
      }
      case "data_addtolist": {
        const [list, item] = [this.#names.list(ref("LIST")), get("ITEM")];
        return { now: (t) => vm.insert(list, list.items.length, item(t)) };
      }
      case "data_deleteoflist": {
        const [list, at] = [this.#names.list(ref("LIST")), get("INDEX")];
        return {
          now: (t) => {
            const which = at(t);
            if (which === "all") return vm.clear(list);
            const i = index(which, list.items.length);
            if (i >= 0) vm.remove(list, i);
          },
        };
      }
      case "data_deletealloflist": {
        const list = this.#names.list(ref("LIST"));
        return { now: () => vm.clear(list) };
      }
      case "data_insertatlist": {
        const [list, at, item] = [this.#names.list(ref("LIST")), get("INDEX"), get("ITEM")];
        return {
          now: (t) => {
            const value = item(t);
            const i = index(at(t), list.items.length + 1);
            if (i >= 0) vm.insert(list, i, value);
          },
        };
      }
      case "data_replaceitemoflist": {
        const [list, at, item] = [this.#names.list(ref("LIST")), get("INDEX"), get("ITEM")];
        return {
          now: (t) => {
            const value = item(t);
            const i = index(at(t), list.items.length);
            if (i >= 0) vm.replace(list, i, value);
          },
        };
      }
      case "looks_say": {
        const message = get("MESSAGE");
        return { now: (t) => vm.say(message(t)) };
      }
      case "looks_sayforsecs": {
        const [message, seconds] = [get("MESSAGE"), number("SECS")];
        return {
          *flow(t) {
            vm.say(message(t));
            yield* vm.sleep(t, seconds(t));
          },
        };
      }
      case "sensing_askandwait":
        return { flow: () => vm.ask() };
      case "sensing_resettimer":
        return { now: () => vm.resetTimer() };
      case "control_wait": {
        const seconds = number("DURATION");
        return { flow: (t) => vm.sleep(t, seconds(t)) };
      }
      case "control_if":
      case "control_if_else": {
        const condition = test("CONDITION");
        const [yes, no] = [body(), this.stack(bodies.get("SUBSTACK2"))];
        if ("now" in yes && "now" in no) {
          return { now: (t) => (condition(t) ? yes : no).now(t) };
        }
        return { flow: (t) => run(condition(t) ? yes : no, t) };
      }
      case "control_repeat": {
        const times = number("TIMES");
        return this.#loop(body(), (t) => {
          let left = Math.round(times(t));
          return () => left-- > 0;
        });
      }
      case "control_forever":
        return this.#loop(body(), () => () => true);
      case "control_repeat_until":
      case "control_wait_until": {
        const condition = test("CONDITION");
        return this.#loop(body(), (t) => () => !condition(t));
      }
      case "control_while": {
        const condition = test("CONDITION");
        return this.#loop(body(), (t) => () => condition(t));
      }
      case "control_for_each": {
        const [cell, last] = [this.#names.cell(ref("VARIABLE")), number("VALUE")];
        return this.#loop(body(), (t) => {
          let i = 0;
          return () => {
            if (i >= last(t)) return false;
            vm.set(cell, ++i);
            return true;
          };
        });
      }
      case "control_stop": {
        const what = ref("STOP_OPTION").name;
        if (what.startsWith("other scripts")) return { now: (t) => vm.stopOthers(t) };
        if (what === "all") {
          return {
            now: () => {
              throw new Halt("OK");
            },
          };
        }
        return {
          *flow() {
            yield "stop";
          },
        };
      }
      case "event_broadcast": {
        const message = get("BROADCAST_INPUT");
        return { now: (t) => void vm.send(String(message(t))) };
      }
      case "event_broadcastandwait": {
        const message = get("BROADCAST_INPUT");
        return {
          *flow(t) {
            const started = vm.send(String(message(t)));
            while (started.some((other) => !other.done)) yield "turn";
          },
        };
      }
      case "procedures_call": {
        const { name = "", args: ids = [] } = block.call ?? {};
        const values = ids.map((id) => this.#value(args.get(id)));
        const customs = this.#customs;
        return {
          *flow(t) {
            // Tìm lúc chạy, vì khối có thể được định nghĩa ở đoạn đứng sau.
            const custom = customs.get(name);
            if (!custom) return;
            yield vm.call(
              custom,
              values.map((value) => value(t)),
              t,
            );
            if (vm.busy(t)) yield* vm.beat(t);
          },
        };
      }
      default:
        return {
          now: () => {
            throw new Halt("UNSUPPORTED", `Máy chấm chưa hiểu khối "${labelOf(op)}".`);
          },
        };
    }
  }

  #value(expr: Expr | undefined): Get {
    if (!expr) return () => "";
    if (expr.kind === "value") {
      const { value } = expr;
      return () => value;
    }
    if (expr.kind === "variable") {
      const cell = this.#names.cell(expr.ref);
      return () => cell.value;
    }
    if (expr.kind === "list") {
      const list = this.#names.list(expr.ref);
      return () => this.#vm.contents(list);
    }
    return this.#reporter(expr.block);
  }

  #reporter({ op, fields, args }: Block): Get {
    const vm = this.#vm;
    const get = (key: string) => this.#value(args.get(key));
    const numbers = (work: (a: number, b: number) => Value): Get => {
      const [a, b] = [get("NUM1"), get("NUM2")];
      return (t) => work(toNumber(a(t)), toNumber(b(t)));
    };
    const pair = (work: (a: Value, b: Value) => Value): Get => {
      const [a, b] = [get("OPERAND1"), get("OPERAND2")];
      return (t) => work(a(t), b(t));
    };
    const list = () => this.#names.list(fields.get("LIST") ?? { id: "", name: "" });

    switch (op) {
      case "operator_add":
        return numbers((a, b) => a + b);
      case "operator_subtract":
        return numbers((a, b) => a - b);
      case "operator_multiply":
        return numbers((a, b) => a * b);
      case "operator_divide":
        return numbers((a, b) => a / b);
      case "operator_mod":
        return numbers(modulo);
      case "operator_gt":
        return pair((a, b) => compare(a, b) > 0);
      case "operator_lt":
        return pair((a, b) => compare(a, b) < 0);
      case "operator_equals":
        return pair((a, b) => compare(a, b) === 0);
      case "operator_and":
        return pair((a, b) => toBoolean(a) && toBoolean(b));
      case "operator_or":
        return pair((a, b) => toBoolean(a) || toBoolean(b));
      case "operator_not": {
        const value = get("OPERAND");
        return (t) => !toBoolean(value(t));
      }
      case "operator_random": {
        const [from, to] = [get("FROM"), get("TO")];
        return (t) => random(from(t), to(t));
      }
      case "operator_join": {
        const [a, b] = [get("STRING1"), get("STRING2")];
        return (t) => vm.join(a(t), b(t));
      }
      case "operator_letter_of": {
        const [at, text] = [get("LETTER"), get("STRING")];
        return (t) => {
          const i = toNumber(at(t)) - 1;
          return i < 0 ? "" : String(text(t)).charAt(i);
        };
      }
      case "operator_length": {
        const text = get("STRING");
        return (t) => String(text(t)).length;
      }
      case "operator_contains": {
        const [text, part] = [get("STRING1"), get("STRING2")];
        return (t) => {
          const whole = String(text(t));
          vm.cost(whole.length / 64);
          return whole.toLowerCase().includes(String(part(t)).toLowerCase());
        };
      }
      case "operator_round": {
        const value = get("NUM");
        return (t) => Math.round(toNumber(value(t)));
      }
      case "operator_mathop": {
        const value = get("NUM");
        const name = fields.get("OPERATOR")?.name.toLowerCase() ?? "";
        const work = Object.hasOwn(MATH, name) ? MATH[name] : undefined;
        return (t) => work?.(toNumber(value(t))) ?? 0;
      }
      case "sensing_answer":
        return vm.answer;
      case "sensing_timer":
        return vm.timer;
      case "argument_reporter_string_number":
      case "argument_reporter_boolean": {
        const name = fields.get("VALUE")?.name ?? "";
        return (t) => t.args.get(name) ?? 0;
      }
      case "data_itemoflist": {
        const [from, at] = [list(), get("INDEX")];
        return (t) => from.items[index(at(t), from.items.length)] ?? "";
      }
      case "data_itemnumoflist": {
        const [from, item] = [list(), get("ITEM")];
        return (t) => vm.find(from, item(t)) + 1;
      }
      case "data_lengthoflist": {
        const from = list();
        return () => from.items.length;
      }
      case "data_listcontainsitem": {
        const [from, item] = [list(), get("ITEM")];
        return (t) => vm.find(from, item(t)) !== -1;
      }
      default:
        return () => {
          throw new Halt("UNSUPPORTED", `Máy chấm chưa hiểu khối "${labelOf(op)}".`);
        };
    }
  }
}

/** Chạy một dự án với một bộ dữ liệu vào. */
export async function runProject(source: string, options: RunOptions): Promise<ScratchRun> {
  const message = projectProblem(source);
  if (message) return { outcome: "UNSUPPORTED", output: "", message, timeMs: 0, memoryKb: 0 };
  let machine: Machine;
  try {
    machine = new Machine(readProject(source), options);
  } catch (error) {
    if (!(error instanceof Halt)) throw error;
    const { outcome } = error;
    return { outcome, output: "", message: "", timeMs: 0, memoryKb: 0 };
  }
  return machine.run();
}
