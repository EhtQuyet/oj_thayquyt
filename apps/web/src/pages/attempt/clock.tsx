import { ActionIcon } from "@thayquyt/ui";
import { useEffect, useRef, useState } from "react";

const TICK_MS = 500;
const NEAR_END_MS = 5 * 60_000;

/** Giờ máy chủ, tính bằng giờ máy này cộng độ lệch đo được lúc máy chủ trả lời. */
export function useServerNow(skew: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return now + skew;
}

const two = (n: number) => String(n).padStart(2, "0");
export function countdown(ms: number): string {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor(seconds / 3600) % 24;
  const rest = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  if (days > 0) return `${days} ngày ${hours}:${rest}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}

/** Số mili giây còn lại tới một mốc; tới nơi thì gọi `onEnd` một lần. */
export function useLeft(deadlineAt: string, skew: number, onEnd: () => void): number {
  const left = Date.parse(deadlineAt) - useServerNow(skew);
  const over = left <= 0;
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    if (over) end.current();
  }, [over]);
  return left;
}

/** Đồng hồ đếm lùi. Còn 5 phút thì đảo màu và báo một lần, không nhấp nháy. */
export function Clock({
  deadlineAt,
  skew,
  label = "Còn",
  onEnd = () => undefined,
}: {
  deadlineAt: string;
  skew: number;
  /** Chữ đứng trước con số. */
  label?: string;
  onEnd?: () => void;
}) {
  const left = useLeft(deadlineAt, skew, onEnd);
  const over = left <= 0;
  const near = left <= NEAR_END_MS;
  return (
    <div className="flex items-center gap-2.5">
      <ActionIcon name="clock" size={24} />
      <span className="text-muc-nhat">{over ? "Hết giờ" : label}</span>
      <span
        role="timer"
        aria-label="Thời gian còn lại"
        className={`rounded-md px-3 py-1 font-ma text-xl font-semibold tabular-nums ${near ? "bg-muc text-giay" : "bg-chinh-nhat text-chinh-dam"}`}
      >
        {countdown(left)}
      </span>
      <span role="status" className="sr-only">
        {over ? "Đã hết giờ" : near ? "Còn chưa đầy 5 phút" : ""}
      </span>
    </div>
  );
}
