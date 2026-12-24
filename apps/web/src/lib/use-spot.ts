import { type CSSProperties, type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { z } from "zod";

/** Chỗ đứng tính theo phần của màn hình, 0 tới 1, nên xoay máy hay đổi cỡ cửa sổ vẫn nằm trong màn. */
const spotSchema = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
type Spot = z.infer<typeof spotSchema>;

const KEY = "tq-cho-bo";
/** Khớp với .tq-quyt-noi trong styles.css. */
const SIZE = 60;
const EDGE = 8;
const BOTTOM_BAR = 60;
/** Tay run vài điểm ảnh vẫn là bấm, không phải kéo. */
const SLOP = 6;
const STEP = 0.04;
/** Thả sát góc dưới phải thì về chỗ mặc định, nơi các thanh nút đã chừa sẵn. */
const HOME = 0.96;

function read(): Spot | null {
  try {
    return spotSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null")).data ?? null;
  } catch {
    return null;
  }
}
function write(spot: Spot | null) {
  try {
    if (spot) localStorage.setItem(KEY, JSON.stringify(spot));
    else localStorage.removeItem(KEY);
  } catch {
    // Trình duyệt chặn lưu thì chỗ đứng chỉ giữ tới khi tải lại trang.
  }
}
const part = (value: number) => Math.min(1, Math.max(0, value));

function place(left: number, top: number): Spot {
  const { clientWidth, clientHeight } = document.documentElement;
  const below = EDGE + (window.innerWidth < 1024 ? BOTTOM_BAR : 0);
  return {
    x: part((left - EDGE) / Math.max(1, clientWidth - SIZE - 2 * EDGE)),
    y: part((top - EDGE) / Math.max(1, clientHeight - SIZE - EDGE - below)),
  };
}

/** Cho kéo một nút nổi đi khắp màn hình bằng chuột, ngón tay hoặc phím mũi tên. */
export function useSpot() {
  const [spot, setSpot] = useState(read);
  const [dragging, setDragging] = useState(false);
  const grip = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const last = useRef<Spot | null>(null);
  const dragged = useRef(false);

  function settle(next: Spot | null) {
    const home = next !== null && next.x >= HOME && next.y >= HOME;
    setSpot(home ? null : next);
    write(home ? null : next);
  }
  function drop() {
    if (dragged.current && grip.current) settle(last.current);
    grip.current = null;
    setDragging(false);
  }

  return {
    /** Vừa kéo xong thì lần bấm đi kèm không tính là bấm. */
    wasDragged: () => {
      const was = dragged.current;
      dragged.current = false;
      return was;
    },
    handlers: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        dragged.current = false;
        if (event.button !== 0) return;
        // Giữ con trỏ ngay, vì kéo nhanh thì chuột ra khỏi nút trước lần di đầu tiên.
        event.currentTarget.setPointerCapture?.(event.pointerId);
        const box = event.currentTarget.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        grip.current = { x, y, dx: x - box.left, dy: y - box.top };
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const from = grip.current;
        if (!from) return;
        const { clientX: x, clientY: y } = event;
        if (!dragged.current) {
          if (Math.hypot(x - from.x, y - from.y) < SLOP) return;
          dragged.current = true;
          setDragging(true);
        }
        last.current = place(x - from.dx, y - from.dy);
        setSpot(last.current);
      },
      onPointerUp: drop,
      onPointerCancel: drop,
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        dragged.current = false;
        const [x, y] =
          { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
            event.key
          ] ?? [];
        if (x === undefined || y === undefined) return;
        event.preventDefault();
        const box = event.currentTarget.getBoundingClientRect();
        const now = spot ?? place(box.left, box.top);
        settle({ x: part(now.x + x * STEP), y: part(now.y + y * STEP) });
      },
    },
    /** Đặt lên cả nút và khung hỏi đáp; styles.css tính chỗ từ hai số này. */
    attributes: {
      "data-doi": spot ? (spot.x < 0.5 ? "trai" : "phai") : undefined,
      "data-keo": dragging || undefined,
      style: spot ? ({ "--x": spot.x, "--y": spot.y } as CSSProperties) : undefined,
    },
  };
}
