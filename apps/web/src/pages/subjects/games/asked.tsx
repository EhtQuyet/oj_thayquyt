import type { AskedItem } from "@thayquyt/contracts";
import { GAME_ART } from "@thayquyt/ui";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

const NEXT_MS = 1300;
export type Firsts = Record<string, string>;

/**
 * Nhịp chơi chung: hỏi từng câu, chọn nhầm thì chọn lại, đúng thì sang câu sau.
 * Chỉ lần chọn đầu tiên của mỗi câu được gửi đi chấm.
 */
export function useAsked<T extends AskedItem>(items: T[], onDone: (firsts: Firsts) => void) {
  const [at, setAt] = useState(0);
  const [firsts, setFirsts] = useState<Firsts>({});
  const [wrong, setWrong] = useState<string[]>([]);
  const [step, setStep] = useState<"choose" | "move" | "right">("choose");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const item = items[at] as T;

  /** `wait`: thời gian cho quả rơi hay ếch nhảy xong. Trả về false khi lần bấm này không tính. */
  const attempt = (choice: string, wait = 0) => {
    if (step !== "choose" || wrong.includes(choice)) return false;
    const answers = { ...firsts, [item.id]: firsts[item.id] ?? choice };
    setFirsts(answers);
    const land = () => {
      if (choice !== item.answer) {
        setWrong((list) => [...list, choice]);
        setStep("choose");
        return;
      }
      setStep("right");
      timer.current = window.setTimeout(() => {
        if (at + 1 === items.length) return onDone(answers);
        setAt(at + 1);
        setWrong([]);
        setStep("choose");
      }, NEXT_MS);
    };
    if (wait === 0) land();
    else {
      setStep("move");
      timer.current = window.setTimeout(land, wait);
    }
    return true;
  };
  return { item, at, total: items.length, wrong, step, attempt };
}

/** Phần đề ở đầu sân chơi. */
export function Ask({
  at,
  total,
  title,
  say,
  right,
  hint = false,
  long = false,
}: {
  at: number;
  total: number;
  title: string;
  say: string;
  right: boolean;
  /** Vừa chọn nhầm: Quýt đứng cạnh câu gợi ý. */
  hint?: boolean;
  /** Đề là một câu chứ không phải phép tính. */
  long?: boolean;
}) {
  return (
    <div className="tq-de-choi">
      <p className="text-muc-nhat">
        Câu {at + 1} trên {total}
      </p>
      <h2 className="tq-phep-tinh" data-cau={long || undefined}>
        {title}
      </h2>
      <p role="status" className="tq-loi-choi" data-dung={right || undefined}>
        {hint && !right && <img src={GAME_ART.quytHint} alt="" />}
        <span>{say}</span>
      </p>
    </div>
  );
}

/** Bàn phím cho một hàng ô: mũi tên để chuyển ô, phím số để chọn ngay. */
export const laneKeys = (pick: (i: number) => void) => (e: KeyboardEvent<HTMLElement>) => {
  const lanes = [...e.currentTarget.querySelectorAll("button")];
  const number = Number(e.key);
  if (number >= 1 && number <= lanes.length) return pick(number - 1);
  const move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (move === 0) return;
  e.preventDefault();
  const now = lanes.indexOf(document.activeElement as HTMLButtonElement);
  lanes[(now + move + lanes.length) % lanes.length]?.focus();
};
