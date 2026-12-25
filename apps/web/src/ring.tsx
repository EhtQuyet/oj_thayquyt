import { Icon } from "@thayquyt/ui";

/** Vòng tròn nhỏ đứng trước tên bài, tên chủ đề: rỗng, đang dở tới đâu, hay đã xong. Chữ đi kèm do nơi dùng ghi. */
export function Ring({ part }: { /** 0 tới 1; undefined là chưa động tới. */ part?: number }) {
  if (part !== undefined && part >= 1) {
    return (
      <span aria-hidden="true" className="tq-vong-nho" data-xong>
        <Icon name="check" />
      </span>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="tq-vong-nho">
      <circle cx="10" cy="10" r="8" />
      {part !== undefined && (
        <circle
          cx="10"
          cy="10"
          r="8"
          pathLength="100"
          strokeDasharray={`${Math.max(4, part * 100)} 100`}
        />
      )}
    </svg>
  );
}
