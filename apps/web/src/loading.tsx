const ORBIT = ["tin-hoc", "toan", "tieng-anh"];

/**
 * Chờ tải. `page` khi cả trang đang chờ, còn lại là cỡ nhỏ đứng trong khung.
 * Kiểu nằm trong `index.html`, dùng chung với màn chờ lúc mới mở web.
 */
export function Loading({ children, page = false }: { children: string; page?: boolean }) {
  return (
    <div role="status" className="tq-tai" data-co={page ? "lon" : undefined}>
      <div className="tq-tai-canh" aria-hidden="true">
        {page &&
          ORBIT.map((name, turn) => (
            <span key={name} className="tq-tai-mon" style={{ ["--luot" as string]: turn }}>
              <img src={`/mon/${name}.webp`} alt="" />
            </span>
          ))}
        <span className="tq-tai-bot">
          <img src="/quyt-bot.webp" alt="" />
        </span>
      </div>
      <p>{children}</p>
      {page && <div className="tq-tai-thanh" aria-hidden="true" />}
    </div>
  );
}

/** Bỏ màn chờ lúc mới mở web, gọi khi đã đủ dữ liệu để dựng trang. */
export function endSplash() {
  const splash = document.getElementById("khoi-dong");
  if (!splash) return;
  splash.dataset.xong = "";
  setTimeout(() => splash.remove(), 300);
}
