import { FROG_PADS, type RoundOf } from "@thayquyt/contracts";
import { useState } from "react";
import { Ask, type Firsts, laneKeys, useAsked } from "./asked.tsx";
import { Frog } from "./drawings.tsx";

const HOP_MS = 480;

/** Cầu là một đoạn tia số. Em bấm tấm ván có số cần tìm, ếch nhảy tới đó. */
export function FrogGame({
  round,
  onDone,
}: {
  round: RoundOf<"frog">;
  onDone: (firsts: Firsts) => void;
}) {
  const { item, at, total, wrong, step, attempt } = useAsked(round.items, onDone);
  const [to, setTo] = useState<number | null>(null);
  const pick = (i: number) => {
    const pad = item.pads[i];
    if (pad !== undefined && attempt(pad, HOP_MS)) setTo(i);
  };
  // Nhầm thì ếch về chỗ cũ, sang câu mới thì ra đầu cầu.
  const place = step === "choose" || to === null ? item.start : to;
  const pose = step === "right" ? "happy" : step === "move" ? "jump" : "sit";
  const last = wrong.at(-1);
  return (
    <section aria-label="Ếch qua cầu" className="tq-san-choi">
      <Ask
        at={at}
        total={total}
        title={item.text}
        long
        right={step === "right"}
        hint={last !== undefined}
        say={
          step === "right"
            ? `Đúng rồi. ${item.recap}.`
            : last
              ? `Tấm ván này là ${last}. ${item.hint}`
              : "Chọn tấm ván để ếch nhảy tới."
        }
      />
      <div className="tq-song" onKeyDown={laneKeys(pick)}>
        {item.pads.map((pad, i) => {
          const missed = wrong.includes(pad);
          const seen = item.shown.includes(i) || missed || (step === "right" && place === i);
          return (
            <button
              key={i}
              type="button"
              className="tq-van"
              aria-label={seen ? `Tấm ván ${pad}` : `Tấm ván thứ ${i + 1}, chưa ghi số`}
              aria-disabled={missed || step !== "choose"}
              data-hong={missed || undefined}
              data-dung={(step === "right" && place === i) || undefined}
              onClick={() => pick(i)}
            >
              <span data-dai={pad.length > 5 || undefined}>{seen ? pad : ""}</span>
            </button>
          );
        })}
        <span className="tq-ech" style={{ left: `${((place + 0.5) * 100) / FROG_PADS}%` }}>
          <span key={`${item.id}-${place}`}>
            <Frog pose={pose} left={place < item.start} />
          </span>
        </span>
      </div>
    </section>
  );
}
