import type { Value } from "./project.ts";

/** Quy tắc đổi kiểu và so sánh của Scratch. Khác JavaScript ở vài chỗ nên không dùng thẳng == hay <. */

export function toNumber(value: Value | undefined): number {
  const n = Number(value);
  return Number.isNaN(n) ? 0 : n;
}

export function toBoolean(value: Value | undefined): boolean {
  if (typeof value === "string") return !["", "0", "false"].includes(value.toLowerCase());
  return Boolean(value);
}

const blank = (value: Value) => typeof value === "string" && value.trim() === "";

/** Hai bên đều là số thì so theo số, không thì so theo chữ và không kể hoa thường. */
export function compare(a: Value, b: Value): number {
  const x = blank(a) ? NaN : Number(a);
  const y = blank(b) ? NaN : Number(b);
  if (Number.isNaN(x) || Number.isNaN(y)) {
    const [s, t] = [String(a).toLowerCase(), String(b).toLowerCase()];
    return s < t ? -1 : s > t ? 1 : 0;
  }
  // Vô cực trừ vô cực không ra 0.
  return x === y ? 0 : x - y;
}

const whole = (value: Value) =>
  typeof value === "string" ? !value.includes(".") : Number.isInteger(Number(value));

export function random(from: Value, to: Value): number {
  const [a, b] = [toNumber(from), toNumber(to)];
  const [low, high] = a <= b ? [a, b] : [b, a];
  if (whole(from) && whole(to)) return low + Math.floor(Math.random() * (high + 1 - low));
  return low + Math.random() * (high - low);
}

export const modulo = (a: number, b: number) => {
  const rest = a % b;
  return rest / b < 0 ? rest + b : rest;
};

const radian = (degree: number) => (degree * Math.PI) / 180;
const degree = (radians: number) => (radians * 180) / Math.PI;
const trim = (n: number) => Number(n.toFixed(10));

function tangent(angle: number): number {
  const turn = angle % 360;
  if (turn === -270 || turn === 90) return Infinity;
  if (turn === -90 || turn === 270) return -Infinity;
  return trim(Math.tan(radian(turn)));
}

export const MATH: Record<string, (n: number) => number> = {
  abs: Math.abs,
  floor: Math.floor,
  ceiling: Math.ceil,
  sqrt: Math.sqrt,
  sin: (n) => trim(Math.sin(radian(n))),
  cos: (n) => trim(Math.cos(radian(n))),
  tan: tangent,
  asin: (n) => degree(Math.asin(n)),
  acos: (n) => degree(Math.acos(n)),
  atan: (n) => degree(Math.atan(n)),
  ln: Math.log,
  log: Math.log10,
  "e ^": Math.exp,
  "10 ^": (n) => 10 ** n,
};

/** Chữ hiện trong bong bóng: Scratch làm tròn số lẻ còn hai chữ số, học sinh thấy sao thì chấm vậy. */
export function bubble(value: Value): string {
  if (typeof value === "number" && Math.abs(value) >= 0.01 && value % 1 !== 0) {
    return value.toFixed(2);
  }
  return String(value);
}
