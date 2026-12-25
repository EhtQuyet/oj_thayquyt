import type { BugColor } from "@thayquyt/contracts";
import { Quyt, Icon, type IconName } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { CONTACT } from "./lib/contact.ts";
import { useSession } from "./lib/session.ts";

/** Nhãn khác với menu chính để người dùng trình đọc màn hình phân biệt được hai nơi. */
const LEARN = [
  { to: "/khoa-hoc", label: "Tất cả khoá học" },
  { to: "/luyen-tap", label: "Kho bài luyện code" },
  { to: "/scratch", label: "Dự án Scratch" },
  { to: "/bang-tin", label: "Tin của ThayQuyt" },
];
const LEVELS = [
  { to: "/khoa-hoc?level=tieu-hoc", label: "Tiểu học" },
  { to: "/khoa-hoc?level=thcs", label: "THCS" },
  { to: "/khoa-hoc?level=thpt", label: "THPT" },
];
const GUEST = [
  { to: "/dang-ky", label: "Mở tài khoản mới" },
  { to: "/dang-nhap", label: "Vào tài khoản đã có" },
  { to: "/quen-mat-khau", label: "Lấy lại mật khẩu" },
];
const MEMBER = [
  { to: "/ho-so", label: "Hồ sơ của em" },
  { to: "/bai-nop", label: "Bài nộp" },
  { to: "/contest", label: "Các contest" },
  { to: "/thong-bao", label: "Xem thông báo" },
];
const MARCH: BugColor[] = ["do", "vang", "la", "troi"];

export function SiteFooter({ width }: { width: string }) {
  const signedIn = useSession().status === "user";
  const { emails, phones, address, pages } = CONTACT;
  const reachable = emails.length + phones.length + pages.length > 0 || address !== "";
  return (
    <footer className="tq-chan-trang tq-dem">
      <div className={`relative mx-auto ${width}`}>
        <div className="grid gap-x-10 gap-y-10 md:grid-cols-2 xl:grid-cols-[1.3fr_1.7fr_1.2fr]">
          <div>
            <p className="flex items-center gap-3 font-tieu text-2xl font-bold">
              <span className="tq-giay rounded-md bg-giay p-1">
                <img src="/favicon.svg" alt="" width="32" height="32" />
              </span>
              ThayQuyt
            </p>
            <p className="mt-4 max-w-[36ch] text-muc-nhat">
              Học Scratch, C++ và Python miễn phí cho học sinh Việt Nam. Viết code, máy chấm ngay,
              sai đâu sửa ở đó.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 max-xl:order-last max-xl:md:col-span-2 sm:grid-cols-3">
            <Links title="Học và luyện" items={LEARN} />
            <Links title="Khoá theo cấp học" items={LEVELS} />
            <Links title="Tài khoản" items={signedIn ? MEMBER : GUEST} />
          </div>
          {reachable && (
            <section aria-labelledby="lien-he">
              <h2 id="lien-he">Liên hệ</h2>
              <ul className="mt-2 grid gap-x-6 sm:grid-cols-2 md:grid-cols-1">
                {phones.map((phone) => (
                  <Way
                    key={phone}
                    icon="phone"
                    kind="Điện thoại"
                    href={`tel:${phone.replaceAll(" ", "")}`}
                  >
                    {phone}
                  </Way>
                ))}
                {emails.map((email) => (
                  <Way key={email} icon="mail" kind="Email" href={`mailto:${email}`}>
                    {email}
                  </Way>
                ))}
                {pages.map(({ label, url, icon, name }) => (
                  <Way key={url} icon={icon} kind={label} href={url} outside>
                    {name}
                  </Way>
                ))}
                {address && (
                  <li className="tq-lien-he flex items-center gap-3">
                    <span>
                      <Icon name="pin" />
                    </span>
                    <span>
                      <small>Địa chỉ</small>
                      {address}
                    </span>
                  </li>
                )}
              </ul>
            </section>
          )}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 border-t border-ke py-2 text-sm text-muc-nhat">
          <p>© {new Date().getFullYear()} ThayQuyt</p>
          <button
            type="button"
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 hover:underline"
            onClick={() => window.scrollTo({ top: 0 })}
          >
            <Icon name="up" />
            Lên đầu trang
          </button>
        </div>
      </div>
      <div className="tq-dan-quyt" aria-hidden="true">
        {MARCH.map((color) => (
          <Quyt key={color} color={color} />
        ))}
      </div>
    </footer>
  );
}

function Links({ title, items }: { title: string; items: { to: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2>{title}</h2>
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

/** Một cách liên hệ: hình, tên kênh, và chính số hay địa chỉ để đọc được mà không phải bấm. */
function Way({
  icon,
  kind,
  href,
  outside = false,
  children,
}: {
  icon: IconName;
  kind: string;
  href: string;
  outside?: boolean;
  children: ReactNode;
}) {
  return (
    <li>
      <a
        href={href}
        className="tq-lien-he"
        {...(outside ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        <span>
          <Icon name={icon} />
        </span>
        <span className="min-w-0 wrap-anywhere">
          <small>
            {kind}
            {outside && <span className="sr-only"> (mở tab mới)</span>}
          </small>
          {children}
        </span>
      </a>
    </li>
  );
}
