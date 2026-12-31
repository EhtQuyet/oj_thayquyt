import { type RoundOf, type ShopItem, showNumber } from "@thayquyt/contracts";
import { Button, GAME_ART } from "@thayquyt/ui";
import { useState } from "react";
import { Ask, type Firsts, useAsked } from "./asked.tsx";
import { GoodDrawing, Note } from "./drawings.tsx";

const MOST = 12;
const money = (n: number) => `${showNumber(n)} đồng`;

/** Khách mua hàng: em gom đủ tiền phải trả, hoặc trả lại tiền thừa. */
export function ShopGame({
  round,
  onDone,
}: {
  round: RoundOf<"shop">;
  onDone: (firsts: Firsts) => void;
}) {
  const { item, at, total, wrong, step, attempt } = useAsked(round.items, onDone);
  const [tray, setTray] = useState<{ of: string; notes: number[] }>({ of: item.id, notes: [] });
  const notes = tray.of === item.id ? tray.notes : [];
  const put = (next: number[]) => {
    if (step === "choose" && next.length <= MOST) setTray({ of: item.id, notes: next });
  };
  const sum = notes.reduce((a, b) => a + b, 0);
  const last = wrong.at(-1);
  const off = last === undefined ? 0 : Number(last) - Number(item.answer);
  return (
    <section aria-label="Cửa hàng của Quýt" className="tq-san-choi">
      <Ask
        at={at}
        total={total}
        title={item.text}
        long
        right={step === "right"}
        hint={last !== undefined}
        say={
          step === "right"
            ? `Đủ rồi. ${item.recap}.`
            : last === undefined
              ? "Chạm tờ tiền để đặt lên khay, chạm lại để cất đi."
              : `Em đặt ${money(Number(last))}, ${off > 0 ? "thừa" : "còn thiếu"} ${money(Math.abs(off))}. ${item.hint}`
        }
      />
      <div className="tq-quay">
        <Bill item={item} />
        <div className="grid content-start gap-4">
          <div className="tq-khay" role="group" aria-label="Khay tiền">
            {notes.length === 0 && <p className="text-muc-nhat">Khay đang trống</p>}
            {notes.map((note, i) => (
              <button
                key={`${note}-${i}`}
                type="button"
                aria-label={`Cất tờ ${money(note)}`}
                onClick={() => put(notes.filter((_, k) => k !== i))}
              >
                <Note value={note} />
              </button>
            ))}
          </div>
          <div className="tq-ban-tien">
            <div className="grid min-w-0 gap-4">
              <div className="flex flex-wrap gap-3">
                <Button
                  disabled={notes.length === 0 || step !== "choose"}
                  onClick={() => attempt(String(sum))}
                >
                  Đưa tiền
                </Button>
                <Button
                  variant="secondary"
                  disabled={notes.length === 0 || step !== "choose"}
                  onClick={() => put([])}
                >
                  Cất hết
                </Button>
              </div>
              <div className="tq-ngan-keo" role="group" aria-label="Ngăn kéo tiền">
                {item.notes.map((note) => (
                  <button
                    key={note}
                    type="button"
                    aria-label={`Đặt tờ ${money(note)}`}
                    onClick={() => put([...notes, note])}
                  >
                    <Note value={note} />
                  </button>
                ))}
              </div>
            </div>
            <img src={GAME_ART.quytShop} alt="" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Bill({ item: { goods, paid } }: { item: ShopItem }) {
  return (
    <div className="tq-hoa-don">
      <h3 className="text-lg">Khách mua</h3>
      <ul className="grid gap-3">
        {goods.map((g) => (
          <li key={g.kind} className="flex items-center gap-3">
            <GoodDrawing kind={g.kind} />
            <span className="min-w-0">
              <span className="block font-semibold">
                {g.count} {g.name}
              </span>
              <span className="text-muc-nhat">
                {money(g.price)}
                {g.count > 1 && ` một ${g.name.split(" ")[0]}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {paid !== null && (
        <p className="border-t border-ke pt-3">
          Khách đưa <b className="whitespace-nowrap">{money(paid)}</b>
        </p>
      )}
    </div>
  );
}
