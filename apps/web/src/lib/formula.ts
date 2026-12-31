/** Một mẩu của câu chữ: chữ thường, hoặc công thức LaTeX. */
export interface TextPiece {
  text: string;
  formula?: { tex: string; block: boolean };
}

/**
 * Công thức là $...$ trong dòng, $$...$$ đứng riêng một dòng, hoặc \ce{...} viết trần cho Hoá học.
 * Dấu $ mở phải dính liền công thức, dấu $ đóng không đứng trước chữ số, nên "giá 5$ và 10$" vẫn là
 * chữ thường. Viết \$ khi cần đúng dấu $.
 */
export const FORMULA =
  /\\\$|\$\$([^$]+)\$\$|\$(?![\s$])((?:\\.|[^$\\\n])*?(?:\\.|[^$\\\s]))\$(?!\d)|(\\ce\{(?:[^{}\n]|\{[^{}\n]*\})*\})/g;

export function splitFormulas(source: string): TextPiece[] {
  const pieces: TextPiece[] = [];
  const say = (text: string) => {
    const last = pieces.at(-1);
    if (!text) return;
    if (last && !last.formula) last.text += text;
    else pieces.push({ text });
  };
  let at = 0;
  for (const found of source.matchAll(FORMULA)) {
    const [whole, block, line, bare] = found;
    say(source.slice(at, found.index));
    at = found.index + whole.length;
    const tex = (block ?? line ?? bare)?.trim();
    if (tex) pieces.push({ text: whole, formula: { tex, block: block !== undefined } });
    else say(whole === "\\$" ? "$" : whole);
  }
  say(source.slice(at));
  return pieces;
}
export const hasFormula = (source: string) => splitFormulas(source).some((p) => p.formula);
