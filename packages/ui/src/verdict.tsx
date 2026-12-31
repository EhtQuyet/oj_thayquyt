import type { Verdict } from "@thayquyt/contracts";
import type { ReactNode } from "react";
import caught from "./hinh/kq-dung.webp";
import fat from "./hinh/kq-ton-bo-nho.webp";
import waiting from "./hinh/kq-dang-cho.webp";
import gnawing from "./hinh/kq-chua-dich.webp";
import lost from "./hinh/kq-sai.webp";
import fallen from "./hinh/kq-nga.webp";
import snail from "./hinh/kq-qua-lau.webp";
import unplugged from "./hinh/kq-may-hong.webp";

export type VerdictState = Verdict | "PENDING";

interface Display {
  label: string;
  /** Mã viết tắt các em sẽ gặp ở mọi OJ khác. */
  short: string | null;
  image: string;
  color: string;
}

export const VERDICTS: Record<VerdictState, Display> = {
  ACCEPTED: { label: "Đúng hết rồi", short: "AC", image: caught, color: "var(--kq-accepted)" },
  WRONG_ANSWER: {
    label: "Chưa khớp đáp án",
    short: "WA",
    image: lost,
    color: "var(--kq-wrong-answer)",
  },
  TIME_LIMIT: { label: "Chạy quá lâu", short: "TLE", image: snail, color: "var(--kq-time-limit)" },
  MEMORY_LIMIT: {
    label: "Tốn bộ nhớ quá",
    short: "MLE",
    image: fat,
    color: "var(--kq-memory-limit)",
  },
  RUNTIME_ERROR: {
    label: "Đang chạy thì ngã",
    short: "RE",
    image: fallen,
    color: "var(--kq-runtime-error)",
  },
  COMPILATION_ERROR: {
    label: "Chưa dịch được",
    short: "CE",
    image: gnawing,
    color: "var(--kq-compilation-error)",
  },
  SYSTEM_ERROR: {
    label: "Máy chấm trục trặc",
    short: null,
    image: unplugged,
    color: "var(--kq-cho)",
  },
  PENDING: { label: "Đang chờ chấm", short: null, image: waiting, color: "var(--kq-cho)" },
};

interface Props {
  state: VerdictState;
  /** Thay tên mặc định của trạng thái. */
  label?: string;
  /** Bỏ mã viết tắt khi kết quả không do máy chấm code đưa ra, ví dụ dự án Scratch. */
  plain?: boolean;
  /** Dòng thông tin phụ, ví dụ "6/10 test". */
  meta?: string;
  children?: ReactNode;
}

/** Đặt trong vùng aria-live nếu kết quả xuất hiện sau thao tác của người dùng. */
export function VerdictPanel({ state, label, plain = false, meta, children }: Props) {
  const { label: defaultLabel, short, image, color } = VERDICTS[state];
  const details = [plain ? null : short, meta].filter(Boolean).join(" · ");
  return (
    <div className="tq-ket-qua flex flex-wrap items-center gap-x-6 gap-y-3">
      <img key={state} src={image} alt="" />
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-tieu text-lg font-semibold" style={{ color }}>
          {label ?? defaultLabel}
        </p>
        {details && <p className="font-ma mt-1 text-xs text-muc-nhat">{details}</p>}
        {children}
      </div>
    </div>
  );
}
