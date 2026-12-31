import type { PairItem, RoundOf } from "@thayquyt/contracts";
import { Icon } from "@thayquyt/ui";
import { useEffect, useRef, useState } from "react";
import { ShapeDrawing } from "./drawings.tsx";

type Side = "left" | "right";
interface Card {
  key: string;
  side: Side;
  pair: PairItem;
}
const shuffled = <T,>(list: T[]) =>
  list
    .map((value) => ({ value, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ value }) => value);

const OPEN_MS = 2200;
const END_MS = 900;
const NAMES: Record<Side, string> = { left: "Thẻ xanh", right: "Thẻ cam" };

/** Lật một thẻ xanh và một thẻ cam. Chưa khớp thì được nhắc thẻ cần tìm rồi úp lại. */
export function PairsGame({
  round,
  onDone,
}: {
  round: RoundOf<"pairs">;
  onDone: (turns: number) => void;
}) {
  const { items } = round;
  const [cards] = useState<Card[]>(() =>
    shuffled(
      items.flatMap((pair) =>
        (["left", "right"] as const).map((side) => ({ key: `${pair.id}-${side}`, side, pair })),
      ),
    ),
  );
  const [open, setOpen] = useState<Card[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const [turns, setTurns] = useState(0);
  const [say, setSay] = useState<{ text: string; right?: boolean }>({
    text: "Lật một thẻ xanh và một thẻ cam khớp với nhau.",
  });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flip = (card: Card) => {
    if (found.length === items.length) return;
    // Bấm thẻ khác khi hai thẻ chưa úp lại: úp ngay, khỏi phải đợi.
    window.clearTimeout(timer.current);
    const before = open.length === 2 ? [] : open;
    const first = before.find((c) => c.side !== card.side);
    if (!first) {
      setOpen([card]);
      setSay({
        text: `Giờ em tìm thẻ ${card.side === "left" ? "cam" : "xanh"} khớp với thẻ này.`,
      });
      return;
    }
    const count = turns + 1;
    setTurns(count);
    if (first.pair === card.pair) {
      const done = [...found, card.pair.id];
      setFound(done);
      setOpen([]);
      setSay({ text: `Khớp rồi: ${nameOf(card.pair)}.`, right: true });
      if (done.length === items.length) {
        timer.current = window.setTimeout(() => onDone(count), END_MS);
      }
      return;
    }
    setOpen([first, card]);
    setSay({
      text: `Chưa khớp. "${textOf(first)}" đi với "${textOf({ ...first, side: card.side })}".`,
    });
    timer.current = window.setTimeout(() => setOpen([]), OPEN_MS);
  };

  return (
    <section aria-label="Lật thẻ tìm cặp" className="tq-san-choi">
      <div className="tq-de-choi">
        <p className="text-muc-nhat">
          Đã ghép {found.length} trên {items.length} cặp
        </p>
        <p role="status" className="tq-loi-choi" data-dung={say.right}>
          {say.text}
        </p>
      </div>
      <ul className="tq-ban-the">
        {cards.map((card, i) => {
          const done = found.includes(card.pair.id);
          const shown = done || open.includes(card);
          // Hai thẻ lệch còn mở thì bấm lại được ngay, để ghép tiếp với thẻ em vừa nhớ.
          const still = done || (shown && open.length === 1);
          return (
            <li key={card.key}>
              <button
                type="button"
                className="tq-la-bai"
                data-mat={card.side}
                data-mo={shown || undefined}
                data-xong={done || undefined}
                aria-label={
                  shown
                    ? `${NAMES[card.side]} số ${i + 1}: ${textOf(card)}${done ? ", đã ghép" : ""}`
                    : `${NAMES[card.side]} số ${i + 1}, đang úp`
                }
                aria-disabled={still}
                onClick={() => !still && flip(card)}
              >
                {shown && <Face card={card} />}
                {done && (
                  <span className="tq-dau-xong">
                    <Icon name="check" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export const nameOf = ({ left, right, shape }: PairItem) => (shape ? right : `${left} là ${right}`);
const textOf = ({ side, pair }: Card) => (side === "left" ? pair.left : pair.right);

function Face({ card }: { card: Card }) {
  const { pair, side } = card;
  if (side === "left" && pair.shape) return <ShapeDrawing shape={pair.shape} label={pair.left} />;
  const text = textOf(card);
  return (
    <span className="wrap-anywhere" data-dai={text.length > 12 || undefined}>
      {text}
    </span>
  );
}
