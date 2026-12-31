import { type GoodKind, type Shape, showNumber, TREE_STEPS } from "@thayquyt/contracts";
import { GAME_ART } from "@thayquyt/ui";

/** Quả quýt để viết số lên. */
export function Fruit({ children }: { children?: string }) {
  return (
    <span className="tq-qua">
      <img src={GAME_ART.fruit} alt="" draggable={false} />
      {children && (
        <span className="tq-so-qua" data-dai={children.length > 4 || undefined}>
          {children}
        </span>
      )}
    </span>
  );
}

const right = "M22 14V82H90M22 68H36V82";
/** Khối là ảnh; hình phẳng, đường và góc vẽ bằng nét để số đo luôn đúng. */
const SOLIDS = ["cube", "box", "cylinder", "sphere"] as const;
type Solid = (typeof SOLIDS)[number];
const isSolid = (shape: Shape): shape is Solid => (SOLIDS as readonly Shape[]).includes(shape);
/** Nét vẽ của từng hình trong khung 100 x 100. `fill`: phần tô màu, `line`: phần chỉ có nét. */
const SHAPES: Record<Exclude<Shape, Solid>, { fill?: string; line?: string }> = {
  square: { fill: "M20 20H80V80H20Z" },
  rectangle: { fill: "M8 28H92V72H8Z" },
  circle: { fill: "M50 14a36 36 0 1 1 0 72a36 36 0 1 1 0-72Z" },
  triangle: { fill: "M50 14L90 82H10Z" },
  segment: { line: "M12 74L88 26M12 68V80M88 20V32" },
  curve: { line: "M8 62C24 6 42 20 50 50S78 94 92 36" },
  polyline: { line: "M8 74L34 26L60 72L92 30" },
  quadrilateral: { fill: "M14 34L68 14L90 70L26 86Z" },
  rhombus: { fill: "M50 10L82 50L50 90L18 50Z" },
  parallelogram: { fill: "M30 26H94L70 74H6Z" },
  "right-angle": { line: right },
  "acute-angle": { line: "M78 20L14 80H90M42 80C42 70 38 62 34 61" },
  "obtuse-angle": { line: "M10 26L46 78H94M64 78C64 62 46 54 35 62" },
  "straight-angle": { line: "M6 64H94M50 60V68M70 64C70 38 30 38 30 64" },
};
export function ShapeDrawing({ shape, label }: { shape: Shape; label: string }) {
  if (isSolid(shape)) return <img src={GAME_ART[shape]} alt={label} className="tq-ve-hinh" />;
  const { fill, line } = SHAPES[shape];
  return (
    <svg viewBox="0 0 100 100" className="tq-ve-hinh" role="img" aria-label={label}>
      {fill && <path className="tq-ve-to" d={fill} />}
      {line && <path className="tq-ve-net" d={line} />}
    </svg>
  );
}

const STAGES = [
  [0, "Hạt vừa gieo", GAME_ART.tree1],
  [1, "Hạt nảy mầm", GAME_ART.tree2],
  [3, "Cây non", GAME_ART.tree3],
  [5, "Cây ra nhiều lá", GAME_ART.tree4],
  [7, "Cây ra hoa", GAME_ART.tree5],
  [8, "Cây kết quả xanh", GAME_ART.tree6],
  [TREE_STEPS, "Quả đã chín", GAME_ART.tree7],
] as const;
const stageAt = (step: number) => STAGES.findLast(([from]) => step >= from) ?? STAGES[0];
export const stageOf = (step: number) => stageAt(step)[1];

/** Cây quýt theo số lần tưới, từ 0 tới TREE_STEPS. Luôn có chữ nói cây đang tới đâu ở gần đó. */
export const Tree = ({ step }: { step: number }) => (
  <img src={stageAt(step)[2]} alt="" className="tq-cay" />
);

const POSES = { sit: GAME_ART.frogSit, jump: GAME_ART.frogJump, happy: GAME_ART.frogHappy };
export type FrogPose = keyof typeof POSES;
/** Cả ba dáng nằm sẵn trong trang, chỉ hiện một, để đổi dáng không bị nháy. */
export const Frog = ({ pose, left }: { pose: FrogPose; left: boolean }) => (
  <span className="tq-hinh-ech" data-trai={left || undefined}>
    {(Object.keys(POSES) as FrogPose[]).map((key) => (
      <img key={key} src={POSES[key]} alt="" hidden={key !== pose} />
    ))}
  </span>
);

/** Tờ tiền chơi: chỉ có mệnh giá, mỗi mệnh giá một màu, không giống tiền thật. */
const NOTE_COLORS = [100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 50_000];
export function Note({ value }: { value: number }) {
  return (
    <span className="tq-to-tien" data-mau={NOTE_COLORS.indexOf(value) % 6}>
      {showNumber(value)}
    </span>
  );
}

/** Món hàng. Luôn đứng cạnh tên nên hình không cần đọc lên. */
export const GoodDrawing = ({ kind }: { kind: GoodKind }) => (
  <img src={GAME_ART[kind]} alt="" className="tq-mon-hang" />
);
