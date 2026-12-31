/** Thanh tiến độ. Luôn có chữ số đi kèm ở gần đó. */
export function HealthBar({ done, total }: { done: number; total: number }) {
  return (
    <div
      className="tq-thanh"
      role="progressbar"
      aria-label="Tiến độ"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      data-xong={(total > 0 && done >= total) || undefined}
    >
      <span style={{ width: `${total === 0 ? 0 : (done / total) * 100}%` }} />
    </div>
  );
}
