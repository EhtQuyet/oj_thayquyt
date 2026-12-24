import { Icon } from "@thayquyt/ui";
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
  const hours = Math.floor(seconds / 3600);
  const rest = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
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
  const left = Date.parse(deadlineAt) - useServerNow(skew);
  const over = left <= 0;
  const near = left <= NEAR_END_MS;
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    if (over) end.current();
  }, [over]);
  return (
    <div className="flex items-center gap-2.5">
      <Icon name="clock" />
      <span>{over ? "Hết giờ" : label}</span>
      <span
        role="timer"
        aria-label="Thời gian còn lại"
        className={`rounded-md border border-muc px-3 py-1.5 font-ma text-lg font-medium ${near ? "bg-muc text-giay" : "bg-giay"}`}
      >
        {countdown(left)}
      </span>
      <span role="status" className="sr-only">
        {over ? "Đã hết giờ" : near ? "Còn chưa đầy 5 phút" : ""}
      </span>
    </div>
  );
}
