import {
  evaluate,
  type GraphTask,
  namesIn,
  type Point,
  type PublicGraph,
  readExpr,
} from "@thayquyt/contracts";
import { ActionIcon, Button } from "@thayquyt/ui";
import { type KeyboardEvent, type PointerEvent, useId, useRef } from "react";

const WIDTH = 480;
const PAD = 22;
const HIT = 20;
const vn = (value: number) => String(value).replace(".", ",").replace("-", "−");
export const pointText = ({ x, y }: Point) => `(${vn(x)}; ${vn(y)})`;

export const GRAPH_TASKS: Record<GraphTask, string> = {
  points: "Đánh dấu điểm",
  line: "Vẽ đường thẳng",
  parabola: "Vẽ parabol",
  polygon: "Vẽ hình nhiều cạnh",
};
const HINTS: Record<GraphTask, (count: number) => string> = {
  points: (n) => `Bấm vào hình để đánh dấu ${n} điểm.`,
  line: () => "Bấm hai điểm, đường thẳng qua hai điểm đó tự hiện ra.",
  parabola: () => "Bấm đỉnh trước, rồi bấm thêm một điểm nằm trên parabol.",
  polygon: (n) => `Bấm lần lượt ${n} đỉnh theo một chiều.`,
};

/** Công thức theo x thành hàm số; null khi viết sai. */
export function curveOf(source: string): ((x: number) => number) | null {
  const tree = readExpr(source.replace(/^\s*(?:y|f\(x\))\s*=/, ""));
  if (!tree || namesIn(tree).some((name) => name !== "x")) return null;
  return (x) => evaluate(tree, { x });
}

/** Đường mà các điểm đang tạo ra. */
function drawn(task: GraphTask, [p, q]: Point[]): ((x: number) => number) | null {
  if (!p || !q || p.x === q.x) return null;
  if (task === "line") return (x) => p.y + ((q.y - p.y) / (q.x - p.x)) * (x - p.x);
  if (task === "parabola") return (x) => p.y + ((q.y - p.y) / (q.x - p.x) ** 2) * (x - p.x) ** 2;
  return null;
}

/**
 * Mặt phẳng toạ độ. Bấm hoặc kéo để đặt điểm; dùng bàn phím thì chọn điểm rồi bấm phím mũi tên.
 * Không có `onChange` thì chỉ để xem.
 */
export function Plane({
  graph: { x: xs, y: ys, step, task, curves, marks, count },
  points,
  right = [],
  onChange,
}: {
  graph: PublicGraph;
  points: Point[];
  /** Đáp án đúng, vẽ màu xanh lá. */
  right?: Point[];
  onChange?: (points: Point[]) => void;
}) {
  const clip = useId();
  const svg = useRef<SVGSVGElement>(null);
  const moving = useRef<number | null>(null);
  const unit = Math.min(WIDTH / (xs[1] - xs[0]), 480 / (ys[1] - ys[0]));
  const size = { w: unit * (xs[1] - xs[0]), h: unit * (ys[1] - ys[0]) };
  const sx = (x: number) => PAD + (x - xs[0]) * unit;
  const sy = (y: number) => PAD + (ys[1] - y) * unit;
  const range = ([from, to]: [number, number]) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  /** Trục dài thì ghi số thưa ra để không chồng chữ. */
  const every = Math.max(1, Math.ceil(26 / unit));
  // Trục nằm ngoài hình thì ghi số ở mép.
  const axisX = Math.min(Math.max(0, ys[0]), ys[1]);
  const axisY = Math.min(Math.max(0, xs[0]), xs[1]);

  const clamp = (v: number, [from, to]: [number, number]) => Math.min(to, Math.max(from, v));
  const snap = (v: number) => Math.round(v / step) * step;
  const inside = ({ x, y }: Point): Point => ({
    x: clamp(snap(x), xs) || 0,
    y: clamp(snap(y), ys) || 0,
  });
  const taken = (p: Point, except = -1) =>
    points.some((o, i) => i !== except && o.x === p.x && o.y === p.y);
  const put = (index: number, to: Point) => {
    const p = inside(to);
    if (taken(p, index)) return;
    onChange?.(points.map((o, i) => (i === index ? p : o)));
  };

  function where(e: PointerEvent): { px: number; py: number; at: Point } | null {
    const box = svg.current?.getBoundingClientRect();
    if (!box || box.width === 0) return null;
    const scale = (size.w + 2 * PAD) / box.width;
    const [px, py] = [(e.clientX - box.left) * scale, (e.clientY - box.top) * scale];
    return { px, py, at: { x: xs[0] + (px - PAD) / unit, y: ys[1] - (py - PAD) / unit } };
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    const here = where(e);
    if (!onChange || !here) return;
    const near = points.findIndex(
      (p) => Math.hypot(sx(p.x) - here.px, sy(p.y) - here.py) <= Math.max(HIT, unit / 2),
    );
    if (near >= 0) moving.current = near;
    else if (points.length < count) {
      const p = inside(here.at);
      if (taken(p)) return;
      moving.current = points.length;
      onChange([...points, p]);
    } else if (count === 1) {
      moving.current = 0;
      put(0, here.at);
    }
    if (moving.current !== null) e.currentTarget.setPointerCapture(e.pointerId);
  }
  function key(e: KeyboardEvent, index: number) {
    const p = points[index];
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[
      e.key
    ];
    if (!p || !onChange) return;
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onChange(points.filter((_, i) => i !== index));
    } else if (by) {
      e.preventDefault();
      put(index, { x: p.x + (by[0] ?? 0) * step, y: p.y + (by[1] ?? 0) * step });
    }
  }
  /** Cho người dùng bàn phím: đặt điểm mới vào chỗ trống gần giữa hình. */
  function add() {
    const middle = inside({ x: (xs[0] + xs[1]) / 2, y: (ys[0] + ys[1]) / 2 });
    for (let i = 0; i < 40; i++) {
      const p = inside({ x: middle.x + i * step, y: middle.y });
      if (!taken(p)) return onChange?.([...points, p]);
    }
  }

  const path = (f: (x: number) => number) => {
    let d = "";
    let pen = false;
    for (let i = 0; i <= 400; i++) {
      const x = xs[0] + ((xs[1] - xs[0]) * i) / 400;
      const y = f(x);
      // Ra xa khỏi hình hoặc không xác định thì nhấc bút.
      const seen = Number.isFinite(y) && y > ys[0] - 40 && y < ys[1] + 40;
      if (seen) d += `${pen ? "L" : "M"}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`;
      pen = seen;
    }
    return d;
  };
  const shape = (list: Point[], className: string) => {
    const f = drawn(task, list);
    if (f) return <path d={path(f)} className={className} />;
    const [p, q] = list;
    if (task === "line" && p && q) {
      return <path d={`M${sx(p.x)} ${sy(ys[0])}V${sy(ys[1])}`} className={className} />;
    }
    if (task === "polygon" && list.length > 1) {
      const d = list.map((o, i) => `${i ? "L" : "M"}${sx(o.x)} ${sy(o.y)}`).join("");
      return <path d={d + (list.length > 2 ? "Z" : "")} className={className} />;
    }
    return null;
  };

  return (
    <div className="grid max-w-[32rem] gap-2">
      {onChange && <p className="text-sm text-muc-nhat">{HINTS[task](count)}</p>}
      <svg
        ref={svg}
        viewBox={`0 0 ${size.w + 2 * PAD} ${size.h + 2 * PAD}`}
        className="tq-truc"
        data-sua={onChange ? "" : undefined}
        role="group"
        aria-label="Mặt phẳng toạ độ"
        onPointerDown={down}
        onPointerMove={(e) => {
          const here = where(e);
          if (moving.current !== null && here) put(moving.current, here.at);
        }}
        onPointerUp={() => (moving.current = null)}
        onPointerCancel={() => (moving.current = null)}
      >
        <clipPath id={clip}>
          <rect x={PAD} y={PAD} width={size.w} height={size.h} />
        </clipPath>
        <g aria-hidden="true">
          {range(xs).map((v) => (
            <path key={`x${v}`} d={`M${sx(v)} ${PAD}v${size.h}`} className="tq-truc-o" />
          ))}
          {range(ys).map((v) => (
            <path key={`y${v}`} d={`M${PAD} ${sy(v)}h${size.w}`} className="tq-truc-o" />
          ))}
          {ys[0] <= 0 && ys[1] >= 0 && (
            <path
              d={`M${PAD - 8} ${sy(0)}h${size.w + 20}m-7 -4l7 4l-7 4`}
              className="tq-truc-chinh"
            />
          )}
          {xs[0] <= 0 && xs[1] >= 0 && (
            <path
              d={`M${sx(0)} ${PAD + size.h + 8}v${-size.h - 20}m-4 7l4 -7l4 7`}
              className="tq-truc-chinh"
            />
          )}
          {range(xs).map(
            (v) =>
              v !== 0 &&
              v % every === 0 && (
                <text key={v} x={sx(v)} y={sy(axisX) + 15} textAnchor="middle">
                  {vn(v)}
                </text>
              ),
          )}
          {range(ys).map(
            (v) =>
              v !== 0 &&
              v % every === 0 && (
                <text key={v} x={sx(axisY) - 6} y={sy(v) + 4} textAnchor="end">
                  {vn(v)}
                </text>
              ),
          )}
          <text x={sx(axisY) - 6} y={sy(axisX) + 15} textAnchor="end">
            O
          </text>
          <text x={PAD + size.w + 8} y={sy(axisX) - 8} textAnchor="middle" className="tq-truc-ten">
            x
          </text>
          <text x={sx(axisY) + 12} y={PAD - 6} textAnchor="middle" className="tq-truc-ten">
            y
          </text>
        </g>
        <g clipPath={`url(#${clip})`} aria-hidden="true">
          {curves.map((source) => {
            const f = curveOf(source);
            return f && <path key={source} d={path(f)} className="tq-truc-san" />;
          })}
          {shape(right, "tq-truc-dung")}
          {shape(points, "tq-truc-em")}
        </g>
        {marks.map((m) => (
          <g key={`${m.x};${m.y}`}>
            <circle cx={sx(m.x)} cy={sy(m.y)} r="4" className="tq-truc-moc" />
            <text x={sx(m.x) + 8} y={sy(m.y) - 7} className="tq-truc-ten">
              {m.label}
            </text>
          </g>
        ))}
        {right.map((p) => (
          <circle key={pointText(p)} cx={sx(p.x)} cy={sy(p.y)} r="9" className="tq-truc-dich" />
        ))}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={sx(p.x)}
            cy={sy(p.y)}
            r="6"
            className="tq-truc-diem"
            tabIndex={onChange ? 0 : undefined}
            role={onChange ? "button" : undefined}
            aria-label={`Điểm ${i + 1}, toạ độ ${pointText(p)}. Bấm phím mũi tên để dời.`}
            onKeyDown={(e) => key(e, i)}
          />
        ))}
      </svg>
      {onChange && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p role="status" className="min-w-0 flex-1 basis-40 text-sm">
            {points.length === 0
              ? "Chưa có điểm nào."
              : `Đang đặt: ${points.map(pointText).join(", ")}`}
          </p>
          <Button variant="secondary" disabled={points.length >= count} onClick={add}>
            Thêm điểm
          </Button>
          <Button
            variant="secondary"
            className="gap-1.5"
            disabled={points.length === 0}
            onClick={() => onChange([])}
          >
            <ActionIcon name="trash" />
            Xoá hết
          </Button>
        </div>
      )}
    </div>
  );
}
