const URLS = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/;

const linked = (text: string) =>
  text.split(URLS).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer">
        {part}
      </a>
    ) : (
      part
    ),
  );

const NUMBERED = /^(\d{1,3})[.)]\s+(.+)$/;
const BULLET = /^[-*•]\s+(.+)$/;

type Block = { kind: "p" | "ul"; lines: string[] } | { kind: "ol"; lines: string[]; start: number };

/** Dòng "1." hay "-" liền nhau gom thành danh sách, dòng trống ngắt đoạn. */
function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  let last: Block | undefined;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) {
      last = undefined;
      continue;
    }
    const number = NUMBERED.exec(line.trim());
    const kind = number ? "ol" : BULLET.test(line.trim()) ? "ul" : "p";
    const content = number?.[2] ?? BULLET.exec(line.trim())?.[1] ?? line;
    // Số nhảy cóc thì mở danh sách mới, để số hiện ra đúng như người viết gõ.
    const follows =
      last?.kind === kind &&
      (last.kind !== "ol" || last.start + last.lines.length === Number(number?.[1]));
    if (last && follows) {
      last.lines.push(content);
      continue;
    }
    last =
      kind === "ol"
        ? { kind, lines: [content], start: Number(number?.[1]) }
        : { kind, lines: [content] };
    blocks.push(last);
  }
  return blocks;
}

/** Chữ thường, riêng địa chỉ web bấm được và danh sách gõ tay thành danh sách thật. */
export function LinkedText({ children }: { children: string }) {
  return (
    <div className="tq-doc tq-chu-thuong wrap-anywhere">
      {blocksOf(children).map((block, i) => {
        if (block.kind === "p") return <p key={i}>{linked(block.lines.join("\n"))}</p>;
        const items = block.lines.map((line, j) => <li key={j}>{linked(line)}</li>);
        return block.kind === "ol" ? (
          <ol key={i} start={block.start}>
            {items}
          </ol>
        ) : (
          <ul key={i}>{items}</ul>
        );
      })}
    </div>
  );
}
