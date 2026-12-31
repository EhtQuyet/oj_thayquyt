import type { RoundOf, TilePiece, TilesItem } from "@thayquyt/contracts";
import { Button } from "@thayquyt/ui";
import { type CSSProperties, type PointerEvent, useRef, useState } from "react";
import { Ask, type Firsts, useAsked } from "./asked.tsx";

type Spot = { x: number; y: number };
type Placed = Record<string, Spot>;
const cellsAt = (piece: TilePiece, { x, y }: Spot) =>
  piece.cells.map(([dx, dy]) => `${x + dx},${y + dy}`);
const colorOf = ({ name }: TilePiece) => name.charCodeAt(0) - 65;

/** Xếp kín khung rồi trả lời một câu về khung đó. */
export function TilesGame({
  round,
  onDone,
}: {
  round: RoundOf<"tiles">;
  onDone: (firsts: Firsts) => void;
}) {
  const { item, at, total, wrong, step, attempt } = useAsked(round.items, onDone);
  const [full, setFull] = useState("");
  const [note, setNote] = useState("");
  const solved = full === item.id;
  const last = wrong.at(-1);
  return (
    <section aria-label="Xếp hình" className="tq-san-choi">
      <Ask
        at={at}
        total={total}
        title={solved ? item.text : "Xếp các mảnh cho kín khung"}
        long
        right={step === "right"}
        hint={last !== undefined}
        say={
          !solved
            ? note || "Kéo mảnh vào khung, hoặc chạm mảnh rồi chạm ô."
            : step === "right"
              ? `Đúng rồi. ${item.recap}.`
              : last
                ? `${last} chưa đúng. ${item.hint}`
                : "Khung đã kín. Em chọn đáp án nhé."
        }
      />
      <Board
        key={item.id}
        item={item}
        solved={solved}
        onNote={setNote}
        onFull={() => {
          setNote("");
          setFull(item.id);
        }}
      >
        {solved && (
          <div className="tq-chon-dap-an" role="group" aria-label="Đáp án">
            {item.choices.map((choice) => (
              <button
                key={choice}
                type="button"
                className="tq-dap-an-choi"
                aria-disabled={wrong.includes(choice) || step !== "choose"}
                data-hong={wrong.includes(choice) || undefined}
                data-dung={(step === "right" && choice === item.answer) || undefined}
                onClick={() => attempt(choice)}
              >
                {choice}
              </button>
            ))}
          </div>
        )}
      </Board>
    </section>
  );
}

/** Kéo quá chừng này điểm ảnh mới là kéo; ít hơn là chạm. */
const DRAG_PX = 6;

function Board({
  item: { width, height, pieces },
  solved,
  onNote,
  onFull,
  children,
}: {
  item: TilesItem;
  solved: boolean;
  onNote: (text: string) => void;
  onFull: () => void;
  children: React.ReactNode;
}) {
  const [placed, setPlaced] = useState<Placed>({});
  const [held, setHeld] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ piece: TilePiece; left: number; top: number } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);

  const owner = new Map(
    pieces.flatMap((p) => {
      const spot = placed[p.name];
      return spot ? cellsAt(p, spot).map((cell) => [cell, p] as const) : [];
    }),
  );
  const settle = (next: Placed) => {
    setPlaced(next);
    setHeld(null);
    onNote("");
    if (Object.keys(next).length === pieces.length) onFull();
  };
  const put = (piece: TilePiece, spot: Spot) => {
    const fits = piece.cells.every(([dx, dy]) => {
      const [x, y] = [spot.x + dx, spot.y + dy];
      const own = owner.get(`${x},${y}`);
      return x >= 0 && y >= 0 && x < width && y < height && (!own || own === piece);
    });
    if (!fits) return onNote(`Chỗ này không vừa mảnh ${piece.name}, em thử chỗ khác nhé.`);
    settle({ ...placed, [piece.name]: spot });
  };
  const lift = ({ name }: TilePiece) => {
    setPlaced(Object.fromEntries(Object.entries(placed).filter(([key]) => key !== name)));
    setHeld(name);
  };
  const tapCell = (x: number, y: number) => {
    if (solved || dragged.current) return;
    const own = owner.get(`${x},${y}`);
    const piece = pieces.find((p) => p.name === held);
    if (piece && !own) put(piece, { x, y });
    else if (own) lift(own);
    else onNote("Em chọn một mảnh trước đã.");
  };
  /** Đặt giúp một mảnh vào đúng chỗ của nó, cất các mảnh đang chắn. */
  const help = () => {
    const piece = pieces.find((p) => placed[p.name]?.x !== p.x || placed[p.name]?.y !== p.y);
    if (!piece) return;
    const need = new Set(cellsAt(piece, piece));
    const keep = pieces.filter((p) => {
      const spot = placed[p.name];
      return p !== piece && spot && !cellsAt(p, spot).some((cell) => need.has(cell));
    });
    settle({
      ...Object.fromEntries(keep.map((p) => [p.name, placed[p.name] as Spot])),
      [piece.name]: { x: piece.x, y: piece.y },
    });
  };

  const grab = (piece: TilePiece, e: PointerEvent) => {
    dragged.current = false;
    if (solved || e.button !== 0) return;
    const rect = board.current?.getBoundingClientRect();
    if (!rect) return;
    const cell = rect.width / width;
    const [startX, startY] = [e.clientX, e.clientY];
    const half = (axis: 0 | 1) => ((Math.max(...piece.cells.map((c) => c[axis])) + 1) * cell) / 2;
    const where = (m: globalThis.PointerEvent) => ({
      left: m.clientX - half(0),
      top: m.clientY - half(1),
    });
    const move = (m: globalThis.PointerEvent) => {
      if (Math.hypot(m.clientX - startX, m.clientY - startY) > DRAG_PX) dragged.current = true;
      if (dragged.current) setDrag({ piece, ...where(m) });
    };
    const stop = (m: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      setDrag(null);
      if (!dragged.current || m.type === "pointercancel") return;
      // Trang có thể đã cuộn từ lúc bắt đầu kéo.
      const now = board.current?.getBoundingClientRect() ?? rect;
      const { left, top } = where(m);
      const x = Math.round((left - now.left) / cell);
      const y = Math.round((top - now.top) / cell);
      if (x > -2 && y > -2 && x < width + 1 && y < height + 1) put(piece, { x, y });
      else if (placed[piece.name]) lift(piece);
      // Cú bấm theo sau lần thả thì bỏ qua.
      window.setTimeout(() => (dragged.current = false));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const waiting = pieces.filter((p) => !placed[p.name]);
  return (
    <div className="tq-ban-xep" style={{ "--cot": width } as CSSProperties}>
      <div ref={board} className="tq-khung-xep" role="group" aria-label="Khung">
        {Array.from({ length: width * height }, (_, i) => {
          const [x, y] = [i % width, Math.floor(i / width)];
          const own = owner.get(`${x},${y}`);
          const same = (dx: number, dy: number) =>
            own && owner.get(`${x + dx},${y + dy}`) === own ? "" : undefined;
          return (
            <button
              key={i}
              type="button"
              aria-label={`Hàng ${y + 1}, ô ${x + 1}${own ? `: mảnh ${own.name}` : ", trống"}`}
              aria-disabled={solved}
              data-mau={own && colorOf(own)}
              data-tren={same(0, -1)}
              data-duoi={same(0, 1)}
              data-trai={same(-1, 0)}
              data-phai={same(1, 0)}
              data-mo={own?.name === drag?.piece.name ? "" : undefined}
              onPointerDown={(e) => own && grab(own, e)}
              onClick={() => tapCell(x, y)}
            >
              {own && cellsAt(own, placed[own.name] as Spot)[0] === `${x},${y}` && own.name}
            </button>
          );
        })}
      </div>
      <div className="grid min-w-0 content-start gap-4">
        {children}
        {!solved && (
          <>
            <div className="tq-manh-cho" role="group" aria-label="Các mảnh">
              {waiting.map((piece) => (
                <button
                  key={piece.name}
                  type="button"
                  className="tq-nut-manh"
                  aria-label={`Mảnh ${piece.name}, ${piece.cells.length} ô`}
                  aria-pressed={held === piece.name}
                  onPointerDown={(e) => grab(piece, e)}
                  onClick={() =>
                    !dragged.current && setHeld(held === piece.name ? null : piece.name)
                  }
                >
                  <Piece piece={piece} />
                </button>
              ))}
            </div>
            <div>
              <Button variant="secondary" onClick={help}>
                Đặt giúp một mảnh
              </Button>
            </div>
          </>
        )}
      </div>
      {drag && (
        <div className="tq-dang-keo" style={{ left: drag.left, top: drag.top }} aria-hidden="true">
          <Piece piece={drag.piece} />
        </div>
      )}
    </div>
  );
}

function Piece({ piece }: { piece: TilePiece }) {
  const has = new Set(piece.cells.map((c) => c.join()));
  return (
    <span className="tq-mieng">
      {piece.cells.map(([x, y], i) => (
        <span
          key={`${x},${y}`}
          data-mau={colorOf(piece)}
          data-tren={has.has(`${x},${y - 1}`) || undefined}
          data-duoi={has.has(`${x},${y + 1}`) || undefined}
          data-trai={has.has(`${x - 1},${y}`) || undefined}
          data-phai={has.has(`${x + 1},${y}`) || undefined}
          style={{ gridColumn: x + 1, gridRow: y + 1 }}
        >
          {i === 0 && piece.name}
        </span>
      ))}
    </span>
  );
}
