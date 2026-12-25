/** Viết dự án mẫu bằng vài dòng, ra đúng dạng project.json của Scratch 3. */

type Input = string | number | Node;
interface Node {
  op: string;
  inputs: Record<string, Input>;
  fields: Record<string, string>;
  bodies: Node[][];
  mutation?: Record<string, unknown>;
}
export const b = (
  op: string,
  inputs: Record<string, Input> = {},
  fields: Record<string, string> = {},
  ...bodies: Node[][]
): Node => ({ op, inputs, fields, bodies });

export const v = (name: string) => b("bien", {}, { name });
export const say = (MESSAGE: Input) => b("looks_say", { MESSAGE });
export const ask = () => b("sensing_askandwait", { QUESTION: "?" });
export const answer = () => b("sensing_answer");
export const set = (name: string, VALUE: Input) =>
  b("data_setvariableto", { VALUE }, { VARIABLE: name });
export const change = (name: string, VALUE: Input) =>
  b("data_changevariableby", { VALUE }, { VARIABLE: name });
export const add = (ITEM: Input, name: string) => b("data_addtolist", { ITEM }, { LIST: name });
export const math = (op: string, NUM1: Input, NUM2: Input) => b(`operator_${op}`, { NUM1, NUM2 });
export const test = (op: string, OPERAND1: Input, OPERAND2: Input) =>
  b(`operator_${op}`, { OPERAND1, OPERAND2 });
export const repeat = (TIMES: Input, ...body: Node[]) => b("control_repeat", { TIMES }, {}, body);
export const forever = (...body: Node[]) => b("control_forever", {}, {}, body);
export const when = (CONDITION: Node, yes: Node[], no?: Node[]) =>
  b(no ? "control_if_else" : "control_if", { CONDITION }, {}, yes, ...(no ? [no] : []));
export const call = (proccode: string, ...values: Input[]): Node => ({
  ...b("procedures_call", Object.fromEntries(values.map((value, i) => [`a${i}`, value]))),
  mutation: { proccode, argumentids: JSON.stringify(values.map((_, i) => `a${i}`)) },
});

export interface SampleScript {
  /** Trống là khối cờ xanh. */
  message?: string;
  custom?: { proccode: string; params: string[]; warp?: boolean };
  body: Node[];
}
export const flag = (...body: Node[]): SampleScript => ({ body });

export function project(
  scripts: SampleScript[],
  start: { variables?: Record<string, string | number>; lists?: Record<string, unknown[]> } = {},
): string {
  const blocks: Record<string, unknown> = {};
  let count = 0;
  const input = (value: Input, parent: string) => {
    if (typeof value !== "object") return [1, [typeof value === "number" ? 4 : 10, String(value)]];
    const { name = "" } = value.fields;
    if (value.op === "bien") return [3, [12, name, name], [10, ""]];
    return [3, put([value], parent), [10, ""]];
  };
  function put(stack: Node[], parent: string | null): string | null {
    const ids = stack.map(() => `khoi-${count++}`);
    stack.forEach(({ op, inputs, fields, bodies, mutation }, i) => {
      const id = ids[i] as string;
      blocks[id] = {
        opcode: op,
        next: ids[i + 1] ?? null,
        parent: ids[i - 1] ?? parent,
        shadow: false,
        topLevel: false,
        fields: Object.fromEntries(Object.entries(fields).map(([k, name]) => [k, [name, name]])),
        inputs: Object.fromEntries([
          ...Object.entries(inputs).map(([k, value]) => [k, input(value, id)]),
          ...bodies.map((body, n) => [n === 0 ? "SUBSTACK" : "SUBSTACK2", [2, put(body, id)]]),
        ]),
        ...(mutation && { mutation }),
      };
    });
    return ids[0] ?? null;
  }
  for (const { message, custom, body } of scripts) {
    const id = `mu-${count++}`;
    const next = put(body, id);
    const head = { next, parent: null, topLevel: true, x: 10, y: 20, inputs: {}, fields: {} };
    if (custom) {
      const { proccode, params, warp = false } = custom;
      blocks[id] = {
        ...head,
        opcode: "procedures_definition",
        inputs: { custom_block: [1, `${id}-mau`] },
      };
      blocks[`${id}-mau`] = {
        opcode: "procedures_prototype",
        shadow: true,
        mutation: { proccode, argumentnames: JSON.stringify(params), warp: String(warp) },
      };
    } else if (message === undefined) blocks[id] = { ...head, opcode: "event_whenflagclicked" };
    else {
      const fields = { BROADCAST_OPTION: [message, message] };
      blocks[id] = { ...head, opcode: "event_whenbroadcastreceived", fields };
    }
  }
  const table = <T>(of: Record<string, T> = {}) =>
    Object.fromEntries(Object.entries(of).map(([name, value]) => [name, [name, value]]));
  const costumes = [{ name: "meo", assetId: "0", dataFormat: "svg" }];
  return JSON.stringify({
    targets: [
      { isStage: true, name: "Stage", variables: {}, lists: {}, blocks: {}, costumes },
      {
        isStage: false,
        name: "Mèo",
        variables: table(start.variables),
        lists: table(start.lists),
        blocks,
        costumes,
      },
    ],
    monitors: [],
    meta: { semver: "3.0.0" },
  });
}
