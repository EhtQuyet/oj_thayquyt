import { Icon } from "@thayquyt/ui";
import { type ReactNode, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { pageSlots } from "./lib/page-slots.ts";

const number = (n: number) => n.toLocaleString("vi-VN");

/**
 * Một danh sách chia trang: phần danh sách, và bên dưới là thanh phân trang.
 * Số trang nằm trên URL (`page`), các bộ lọc khác giữ nguyên.
 */
export function Paged({
  meta: { page, pageSize, total },
  unit,
  children,
}: {
  meta: { page: number; pageSize: number; total: number };
  /** Tên thứ đang đếm, ví dụ "bài nộp". */
  unit: string;
  children: ReactNode;
}) {
  const [params] = useSearchParams();
  const list = useRef<HTMLDivElement>(null);
  const turning = useRef(false);
  const last = Math.max(1, Math.ceil(total / pageSize));
  // Trang vừa bấm sáng lên ngay, dù dữ liệu còn đang về.
  const asked = Number(params.get("page") ?? 1);
  const here = Number.isInteger(asked) && asked >= 1 && asked <= last ? asked : page;
  const busy = here !== page;

  // Dữ liệu mới đã hiện thì mới đưa mắt và bàn phím về đầu danh sách.
  useEffect(() => {
    if (!turning.current) return;
    turning.current = false;
    list.current?.scrollIntoView?.({ block: "start" });
    list.current?.focus({ preventScroll: true });
  }, [page]);

  const to = (n: number) => {
    const next = new URLSearchParams(params);
    if (n === 1) next.delete("page");
    else next.set("page", String(n));
    return `?${next}`;
  };
  const turn = (n: number) => {
    turning.current = n !== page;
  };
  const first = (page - 1) * pageSize + 1;
  const gone = total > 0 && page > last;

  return (
    <div ref={list} tabIndex={-1} className="tq-lat" aria-busy={busy}>
      {gone ? (
        <p className="tq-cho">
          Trang {number(page)} không còn {unit} nào.{" "}
          <Link to={to(last)}>Về trang cuối, trang {number(last)}</Link>
        </p>
      ) : (
        <div className="tq-lat-ruot">{children}</div>
      )}
      <div className="tq-lat-thanh" data-mot={last === 1 || undefined}>
        <p role="status" className={total === 0 ? "sr-only" : "text-muc-nhat"}>
          {last > 1 && !gone && (
            <>
              <b>
                {number(first)}–{number(Math.min(page * pageSize, total))}
              </b>{" "}
              trong{" "}
            </>
          )}
          {number(total)} {unit}
        </p>
        {last > 7 && <Jump last={last} to={to} turn={turn} />}
        {last > 1 && !gone && (
          <nav aria-label="Phân trang" className="tq-lat-so">
            <Step to={to} turn={turn} n={here - 1} last={last} back />
            <ol>
              {pageSlots(here, last).map((n, i) =>
                n === null ? (
                  <li key={`cach-${i}`} aria-hidden="true">
                    …
                  </li>
                ) : (
                  <li key={n}>
                    <Link
                      to={to(n)}
                      preventScrollReset
                      onClick={() => turn(n)}
                      aria-label={`Trang ${n}`}
                      aria-current={n === here ? "page" : undefined}
                    >
                      {number(n)}
                    </Link>
                  </li>
                ),
              )}
            </ol>
            <span className="tq-lat-gon">
              Trang <b>{number(here)}</b> trên {number(last)}
            </span>
            <Step to={to} turn={turn} n={here + 1} last={last} />
          </nav>
        )}
      </div>
    </div>
  );
}

type Turning = { to: (n: number) => string; turn: (n: number) => void; last: number };

/** Nút lùi hoặc tới một trang. Hết đường thì vẫn giữ chỗ, chỉ mờ đi. */
function Step({ to, turn, n, last, back = false }: Turning & { n: number; back?: boolean }) {
  const label = back ? "Trang trước" : "Trang sau";
  const face = (
    <>
      <Icon name={back ? "left" : "right"} />
      <span className="tq-lat-chu">{back ? "Trước" : "Sau"}</span>
    </>
  );
  if (n < 1 || n > last) {
    return (
      <span className="tq-lat-buoc" data-het aria-hidden="true">
        {face}
      </span>
    );
  }
  return (
    <Link
      to={to(n)}
      preventScrollReset
      onClick={() => turn(n)}
      className="tq-lat-buoc"
      aria-label={label}
      rel={back ? "prev" : "next"}
    >
      {face}
    </Link>
  );
}

/** Gõ số để đi thẳng tới một trang, chỉ có khi danh sách dài. */
function Jump({ to, turn, last }: Turning) {
  const navigate = useNavigate();
  return (
    <form
      className="tq-lat-nhay"
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(new FormData(e.currentTarget).get("trang"));
        if (!Number.isInteger(n) || n < 1 || n > last) return;
        e.currentTarget.reset();
        turn(n);
        void navigate(to(n), { preventScrollReset: true });
      }}
    >
      <label>
        Đến trang
        <input
          name="trang"
          type="number"
          inputMode="numeric"
          min={1}
          max={last}
          required
          className="tq-o-nhap"
        />
      </label>
      <button type="submit" aria-label="Đi tới trang này">
        <Icon name="next" />
      </button>
    </form>
  );
}
