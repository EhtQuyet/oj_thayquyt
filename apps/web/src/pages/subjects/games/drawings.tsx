import { type GoodKind, type Shape, showNumber, TREE_STEPS } from "@thayquyt/contracts";

/** Quả quýt để viết số lên. Chữ đứng ngoài hình nên đổi cỡ theo máy được. */
export function Fruit({ children }: { children?: string }) {
  return (
    <span className="tq-qua">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path className="tq-ve-la" d="M50 18C52 6 66 1 82 5c-3 12-16 19-32 13Z" />
        <circle className="tq-ve-qua" cx="50" cy="57" r="40" />
        <path className="tq-ve-sang" d="M21 47c3-10 10-16 19-19" />
      </svg>
      {children && (
        <span className="tq-so-qua" data-dai={children.length > 4 || undefined}>
          {children}
        </span>
      )}
    </span>
  );
}

const right = "M22 14V82H90M22 68H36V82";
/** Nét vẽ của từng hình trong khung 100 x 100. `fill`: phần tô màu, `line`: phần chỉ có nét. */
const SHAPES: Record<Shape, { fill?: string; line?: string }> = {
  square: { fill: "M20 20H80V80H20Z" },
  rectangle: { fill: "M8 28H92V72H8Z" },
  circle: { fill: "M50 14a36 36 0 1 1 0 72a36 36 0 1 1 0-72Z" },
  triangle: { fill: "M50 14L90 82H10Z" },
  cube: { fill: "M14 34H66V86H14ZM14 34L34 14H86L66 34ZM66 34L86 14V66L66 86Z" },
  box: { fill: "M6 44H74V84H6ZM6 44L24 24H92L74 44ZM74 44L92 24V64L74 84Z" },
  cylinder: {
    fill: "M22 24V78C22 92 78 92 78 78V24Z",
    line: "M22 24C22 38 78 38 78 24C78 10 22 10 22 24",
  },
  sphere: {
    fill: "M50 12a38 38 0 1 1 0 76a38 38 0 1 1 0-76Z",
    line: "M12 50C12 64 88 64 88 50",
  },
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
  const { fill, line } = SHAPES[shape];
  return (
    <svg viewBox="0 0 100 100" className="tq-ve-hinh" role="img" aria-label={label}>
      {fill && <path className="tq-ve-to" d={fill} />}
      {line && <path className="tq-ve-net" d={line} />}
    </svg>
  );
}

/** Tán lá là ba vòng tròn, lớn dần theo số lần tưới. */
const LEAVES = [
  [78, 92, 34],
  [122, 92, 34],
  [100, 66, 40],
] as const;
const FRUITS = [
  [70, 88],
  [98, 104],
  [130, 90],
  [84, 56],
  [116, 62],
] as const;
const STAGES = [
  [0, "Hạt vừa gieo"],
  [1, "Hạt nảy mầm"],
  [3, "Cây non"],
  [5, "Cây ra nhiều lá"],
  [7, "Cây ra hoa"],
  [8, "Cây kết quả xanh"],
  [TREE_STEPS, "Quả đã chín"],
] as const;
export const stageOf = (step: number) => STAGES.findLast(([from]) => step >= from)?.[1] ?? "";

/** Cây quýt theo số lần tưới, từ 0 tới TREE_STEPS. Luôn có chữ nói cây đang tới đâu ở gần đó. */
export function Tree({ step }: { step: number }) {
  const size = step < 3 ? 0 : Math.min(1, 0.45 + (step - 3) * 0.14);
  return (
    <svg viewBox="0 0 200 200" className="tq-cay" aria-hidden="true">
      <path className="tq-ve-dat" d="M34 184c6-20 32-28 66-28s60 8 66 28Z" />
      {step === 0 && <ellipse className="tq-ve-qua" cx="100" cy="158" rx="9" ry="7" />}
      {step > 0 && step < 3 && (
        <>
          <path className="tq-ve-than-non" d={step === 1 ? "M100 158V136" : "M100 158V116"} />
          <g transform={step === 1 ? "translate(0 20)" : undefined}>
            <path className="tq-ve-la" d="M100 118C96 98 80 92 64 96c4 16 18 26 36 22Z" />
            <path className="tq-ve-la" d="M100 118c4-20 20-26 36-22c-4 16-18 26-36 22Z" />
          </g>
        </>
      )}
      {size > 0 && (
        <g transform={`translate(100 160) scale(${size}) translate(-100 -160)`}>
          <path
            className="tq-ve-than"
            d="M90 160C94 140 92 126 88 108H112C108 126 106 140 110 160Z"
          />
          {LEAVES.map(([x, y, r]) => (
            <circle key={`${x}`} className="tq-ve-la" cx={x} cy={y} r={r} />
          ))}
          {/* Che nét viền ở giữa để ba vòng thành một tán. */}
          {LEAVES.map(([x, y, r]) => (
            <circle key={`${x}`} className="tq-ve-tan" cx={x} cy={y} r={r - 2} />
          ))}
          {step === 7 &&
            FRUITS.map(([x, y]) => (
              <g key={`${x}`} className="tq-ve-hoa" transform={`translate(${x} ${y})`}>
                {[0, 72, 144, 216, 288].map((turn) => (
                  <circle key={turn} cy="-6" r="5" transform={`rotate(${turn})`} />
                ))}
                <circle className="tq-ve-nhuy" r="4" />
              </g>
            ))}
          {step >= 8 &&
            FRUITS.map(([x, y]) => (
              <circle
                key={`${x}`}
                className={step >= TREE_STEPS ? "tq-ve-qua" : "tq-ve-qua-xanh"}
                cx={x}
                cy={y}
                r={step === 8 ? 7 : 11}
              />
            ))}
        </g>
      )}
    </svg>
  );
}

/** Chú ếch ngồi nhìn thẳng. */
export function Frog() {
  return (
    <svg viewBox="0 0 100 90" className="tq-hinh-ech" aria-hidden="true">
      <path className="tq-ve-la" d="M14 80C2 78 4 58 20 58M86 80C98 78 96 58 80 58" />
      <path
        className="tq-ve-la"
        d="M50 26C80 26 88 46 86 64C84 80 70 84 50 84S16 80 14 64C12 46 20 26 50 26Z"
      />
      <path
        className="tq-ve-bung"
        d="M50 52C68 52 72 62 70 72C68 80 60 82 50 82S32 80 30 72C28 62 32 52 50 52Z"
      />
      <circle className="tq-ve-la" cx="28" cy="22" r="15" />
      <circle className="tq-ve-la" cx="72" cy="22" r="15" />
      <circle className="tq-ve-mat" cx="28" cy="22" r="9" />
      <circle className="tq-ve-mat" cx="72" cy="22" r="9" />
      <circle className="tq-ve-con-nguoi" cx="30" cy="23" r="4.5" />
      <circle className="tq-ve-con-nguoi" cx="70" cy="23" r="4.5" />
      <path className="tq-ve-net" d="M36 44C42 51 58 51 64 44" />
    </svg>
  );
}

/** Tờ tiền chơi: chỉ có mệnh giá, mỗi mệnh giá một màu, không giống tiền thật. */
const NOTE_COLORS = [100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 50_000];
export function Note({ value }: { value: number }) {
  return (
    <span className="tq-to-tien" data-mau={NOTE_COLORS.indexOf(value) % 6}>
      {showNumber(value)}
    </span>
  );
}

const GOODS: Record<GoodKind, { color: number; fill: string; line?: string }> = {
  notebook: { color: 0, fill: "M22 12H80V88H22Z", line: "M34 12V88M46 32H68M46 44H68" },
  pencil: { color: 3, fill: "M14 86L20 64L68 16L84 32L36 80Z", line: "M20 64L36 80M58 26L74 42" },
  candy: {
    color: 5,
    fill: "M30 50a20 20 0 1 1 40 0a20 20 0 1 1-40 0ZM31 44L10 32V68L31 56ZM69 44L90 32V68L69 56Z",
    line: "M42 38C50 44 50 56 42 62M56 36C64 44 64 56 56 64",
  },
  milk: { color: 0, fill: "M26 34L38 12H62L74 34V88H26Z", line: "M26 34H74M38 52H62V70H38Z" },
  ball: {
    color: 3,
    fill: "M50 12a38 38 0 1 1 0 76a38 38 0 1 1 0-76Z",
    line: "M50 12V88M12 50H88M22 24C40 38 40 62 22 76M78 24C60 38 60 62 78 76",
  },
  book: { color: 2, fill: "M20 14H72L82 24V88H20Z", line: "M20 76H82M34 30H66M34 42H58" },
  bag: {
    color: 6,
    fill: "M18 40C18 24 30 20 50 20S82 24 82 40V88H18Z",
    line: "M36 20C36 6 64 6 64 20M18 54H82M44 54V66H56V54",
  },
  ruler: {
    color: 1,
    fill: "M8 36H92V64H8Z",
    line: "M20 36V48M32 36V44M44 36V48M56 36V44M68 36V48M80 36V44",
  },
};
/** Món hàng. Luôn đứng cạnh tên nên hình không cần đọc lên. */
export function GoodDrawing({ kind }: { kind: GoodKind }) {
  const { color, fill, line } = GOODS[kind];
  return (
    <svg viewBox="0 0 100 100" className="tq-mon-hang" data-mau={color} aria-hidden="true">
      <path className="tq-ve-to" d={fill} />
      {line && <path className="tq-ve-net" d={line} />}
    </svg>
  );
}
