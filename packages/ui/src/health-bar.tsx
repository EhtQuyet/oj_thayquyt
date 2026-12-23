/** Thanh máu của game làm thanh tiến độ. Trên 24 bài thì gộp lại cho vạch đủ to để nhìn. */
export function HealthBar({ done, total }: { done: number; total: number }) {
  const cells = Math.min(total, 24);
  const filled = total === 0 ? 0 : Math.floor((done / total) * cells);
  return (
    <div
      className="tq-thanh-mau"
      role="progressbar"
      aria-label="Tiến độ"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      {Array.from({ length: cells }, (_, i) => (
        <span key={i} data-day={i < filled || undefined} />
      ))}
    </div>
  );
}
