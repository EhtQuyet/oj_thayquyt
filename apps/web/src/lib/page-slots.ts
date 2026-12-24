/**
 * Các ô số của thanh phân trang, `null` là dấu ba chấm.
 * Từ 8 trang trở lên luôn đủ 7 ô, để nút không nhảy chỗ khi bấm liên tiếp.
 */
export function pageSlots(page: number, last: number): (number | null)[] {
  const run = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (last <= 7) return run(1, last);
  if (page <= 4) return [...run(1, 5), null, last];
  if (page >= last - 3) return [1, null, ...run(last - 4, last)];
  return [1, null, ...run(page - 1, page + 1), null, last];
}
