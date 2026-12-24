import { Icon, type IconName } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { CONTACT } from "./lib/contact.ts";
import { useSession } from "./lib/session.ts";

/** Nhãn khác với menu chính để người dùng trình đọc màn hình phân biệt được hai nơi. */
const LEARN = [
  { to: "/khoa-hoc", label: "Tất cả khoá học" },
  { to: "/luyen-tap", label: "Kho bài luyện code" },
  { to: "/scratch", label: "Dự án Scratch" },
];
const GUEST = [
  { to: "/dang-ky", label: "Mở tài khoản mới" },
  { to: "/quen-mat-khau", label: "Lấy lại mật khẩu" },
];
const MEMBER = [
  { to: "/ho-so", label: "Hồ sơ của em" },
  { to: "/bai-nop", label: "Bài đã nộp" },
  { to: "/thong-bao", label: "Xem thông báo" },
];

export function SiteFooter({ width }: { width: string }) {
  const signedIn = useSession().status === "user";
  const { emails, phones, address, pages } = CONTACT;
  const reachable = emails.length + phones.length > 0 || address !== "";
  return (
    <footer className="tq-chan-trang">
      <div className={`mx-auto ${width}`}>
        <div
          className={`grid gap-x-10 gap-y-8 sm:grid-cols-2 ${reachable ? "lg:grid-cols-[1.6fr_1fr_1fr_1.4fr]" : "lg:grid-cols-[2fr_1fr_1fr]"}`}
        >
          <div>
            <p className="flex items-center gap-2 font-tieu text-xl font-bold">
              <img src="/favicon.svg" alt="" width="32" height="32" />
              ThayQuyt
            </p>
            <p className="mt-3 max-w-prose text-muc-nhat">
              Học Scratch, C++ và Python miễn phí cho học sinh Việt Nam. Viết code, nộp thử, bắt bọ.
            </p>
            {pages.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-3">
                {pages.map(({ label, url, icon }) => (
                  <li key={url}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${label} (mở tab mới)`}
                      title={label}
                      className="tq-nut-tron"
                    >
                      <Icon name={icon} />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Links title="Học và luyện" items={LEARN} />
          <Links title="Tài khoản" items={signedIn ? MEMBER : GUEST} />
          {reachable && (
            <section aria-labelledby="lien-he">
              <h2 id="lien-he" className="text-lg">
                Liên hệ
              </h2>
              <ul className="mt-2">
                {emails.map((email) => (
                  <Line key={email} icon="mail">
                    <a href={`mailto:${email}`}>{email}</a>
                  </Line>
                ))}
                {phones.map((phone) => (
                  <Line key={phone} icon="phone">
                    <a href={`tel:${phone.replaceAll(" ", "")}`}>{phone}</a>
                  </Line>
                ))}
                {address && <Line icon="pin">{address}</Line>}
              </ul>
            </section>
          )}
        </div>
        <p className="mt-8 border-t border-ke pt-4 text-sm text-muc-nhat">
          © {new Date().getFullYear()} ThayQuyt. Trang đang được xây dựng.
        </p>
      </div>
    </footer>
  );
}

function Links({ title, items }: { title: string; items: { to: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-lg">{title}</h2>
      <ul className="mt-2">
        {items.map(({ to, label }) => (
          <li key={to}>
            <Link to={to}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Line({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li className="flex min-h-11 items-center gap-3 wrap-anywhere">
      <span className="shrink-0 text-khu-chu">
        <Icon name={icon} />
      </span>
      {children}
    </li>
  );
}
