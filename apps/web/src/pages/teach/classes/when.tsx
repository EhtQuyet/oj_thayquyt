import { periodLines } from "../../../lib/time.ts";

/** Giờ mở và giờ đóng trong một cột của danh sách: giờ ở trên, ngày ở dưới. */
export function When({ startsAt, endsAt }: { startsAt: string | null; endsAt: string | null }) {
  if (!startsAt || !endsAt) return <span className="text-muc-nhat">Chưa đặt giờ</span>;
  const [first, second] = periodLines(startsAt, endsAt);
  return (
    <span className="tabular-nums">
      <span className="block">{first} </span>
      <span className="block text-sm text-muc-nhat">{second}</span>
    </span>
  );
}
