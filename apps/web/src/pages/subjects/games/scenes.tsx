import type { GameKind, Garden } from "@thayquyt/contracts";
import { ART } from "@thayquyt/ui";
import { TREE_STEPS } from "@thayquyt/contracts";
import { Frog, Fruit, Note, Tree } from "./drawings.tsx";
import { Piece } from "./tiles.tsx";

const PIECES = [
  {
    name: "A",
    x: 0,
    y: 0,
    cells: [
      [0, 0],
      [1, 0],
      [0, 1],
    ],
  },
  {
    name: "D",
    x: 2,
    y: 0,
    cells: [
      [0, 0],
      [0, 1],
    ],
  },
  {
    name: "B",
    x: 1,
    y: 1,
    cells: [
      [0, 0],
      [1, 0],
    ],
  },
] satisfies { name: string; x: number; y: number; cells: [number, number][] }[];

/** Cảnh nhỏ trên thẻ trò chơi, vẽ bằng đúng những thứ em sẽ gặp trong game. */
export function GameScene({ kind }: { kind: GameKind }) {
  return (
    <div className="tq-canh-choi" data-tro={kind} aria-hidden="true">
      {kind === "catch" && (
        <>
          <Fruit>7</Fruit>
          <Fruit>12</Fruit>
          <Fruit>9</Fruit>
          <img src={ART.basket} alt="" />
        </>
      )}
      {kind === "frog" && (
        <>
          <Frog />
          {["4", "5", "6", "7"].map((n) => (
            <span key={n} className="tq-van-nho">
              {n}
            </span>
          ))}
        </>
      )}
      {kind === "pairs" && (
        <>
          <span className="tq-the-nho">3 + 4</span>
          <span className="tq-the-nho" data-mat="right">
            7
          </span>
        </>
      )}
      {kind === "shop" && (
        <>
          <Note value={5000} />
          <Note value={20_000} />
          <Note value={10_000} />
        </>
      )}
      {kind === "tiles" && PIECES.map((piece) => <Piece key={piece.name} piece={piece} />)}
    </div>
  );
}

const BEHIND = 4;
/** Cây đang trồng ở giữa, các cây đã chín quả đứng hai bên. */
export function GardenScene({ garden: { trees, step } }: { garden: Garden }) {
  const side = (from: number) =>
    Array.from({ length: Math.min(trees, BEHIND) }, (_, i) => i)
      .filter((i) => i % 2 === from)
      .map((i) => <Tree key={i} step={TREE_STEPS} />);
  return (
    <div className="tq-canh-choi" data-tro="garden" aria-hidden="true">
      {side(0)}
      <span>
        <Tree step={step} />
      </span>
      {side(1)}
    </div>
  );
}
