import type { RoundOf } from "@thayquyt/contracts";
import { ART } from "@thayquyt/ui";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Ask, type Firsts, laneKeys, useAsked } from "./asked.tsx";
import { Fruit } from "./drawings.tsx";

/** Quả rơi thong thả; chạm đất mà chưa hứng thì rơi lại, không tính là sai. */
const FALL_MS = 11_000;
const DROP_MS = 320;

/** Bốn quả rơi, em chọn quả mang kết quả đúng. Hứng nhầm thì có gợi ý và chọn lại. */
export function CatchGame({
  round,
  onDone,
}: {
  round: RoundOf<"catch">;
  onDone: (firsts: Firsts) => void;
}) {
  const { item, at, total, wrong, step, attempt } = useAsked(round.items, onDone);
  const [lane, setLane] = useState<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const pick = (i: number) => {
    const choice = item.choices[i];
    if (choice === undefined || !attempt(choice, DROP_MS)) return;
    setLane(i);
  };
  useEffect(() => {
    if (step === "move" && lane !== null) speedUp(stage.current?.querySelectorAll(".tq-roi")[lane]);
  }, [step, lane]);
  const last = wrong.at(-1);
  const sum = /^\d/.test(item.text);
  return (
    <section aria-label="Hái quýt" className="tq-san-choi">
      <Ask
        at={at}
        total={total}
        title={sum && !item.text.includes("của") ? `${item.text} = ?` : item.text}
        right={step === "right"}
        hint={last !== undefined}
        say={
          step === "right"
            ? `Đúng rồi, đáp số là ${item.answer}.`
            : last
              ? `${last} chưa đúng. ${item.hint}`
              : "Chọn quả quýt mang đáp số đúng."
        }
      />
      <div
        ref={stage}
        className="tq-troi"
        onKeyDown={laneKeys(pick)}
        style={{ "--roi": `${FALL_MS}ms` } as CSSProperties}
      >
        {item.choices.map((choice, i) => {
          const missed = wrong.includes(choice);
          return (
            <button
              key={i}
              type="button"
              className="tq-lan"
              aria-label={`Quả ${choice}`}
              aria-disabled={missed || step !== "choose"}
              data-hong={missed || undefined}
              data-hung={(step === "right" && lane === i) || undefined}
              onClick={() => pick(i)}
            >
              <span key={item.id} className="tq-roi">
                <Fruit>{choice}</Fruit>
              </span>
            </button>
          );
        })}
        <img
          src={ART.basket}
          alt=""
          className="tq-gio"
          style={{ left: `${lane === null ? 50 : (lane + 0.5) * 25}%` }}
        />
      </div>
      <div className="tq-dat">
        <Harvest done={at + (step === "right" ? 1 : 0)} total={total} />
      </div>
    </section>
  );
}

/** Mỗi câu một quả: đã hái thì có màu. */
function Harvest({ done, total }: { done: number; total: number }) {
  return (
    <p className="tq-da-hai">
      <span className="sr-only">
        Đã hái {done} trên {total} quả
      </span>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} aria-hidden="true" data-co={i < done || undefined}>
          <Fruit />
        </span>
      ))}
    </p>
  );
}

/** Quả đang rơi được chọn thì rơi nhanh xuống giỏ. Trình duyệt tắt chuyển động thì không có gì để tăng. */
function speedUp(fruit: Element | undefined) {
  const move = fruit?.getAnimations?.()[0];
  const { progress } = move?.effect?.getComputedTiming() ?? {};
  if (!move || typeof progress !== "number") return;
  move.updatePlaybackRate(Math.max(1, ((1 - progress) * FALL_MS) / DROP_MS));
}
