import { Art, Icon, type IconName } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { CONTACT } from "./lib/contact.ts";
import { useSession } from "./lib/session.ts";
import { openSubjects, subjectHome } from "./lib/subjects.ts";
import { Logo } from "./logo.tsx";

/** Nhãn khác với menu chính để người dùng trình đọc màn hình phân biệt được hai nơi. */
const LEARN = [
  { to: "/khoa-hoc", label: "Tất cả khoá học" },
  { to: "/tin-hoc/luyen-tap", label: "Kho bài luyện code" },
  { to: "/tin-hoc/lo-trinh-cpp", label: "Lộ trình học C++" },
  { to: "/tin-hoc/de-thi", label: "Đề thi các năm" },
  { to: "/tin-hoc/scratch", label: "Dự án Scratch" },
  { to: "/tin-hoc/bang-tin", label: "Tin của ThayQuyt" },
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
  { to: "/tin-hoc/bai-nop", label: "Bài nộp" },
  { to: "/tin-hoc/contest", label: "Các contest" },
];
/** Đủ cao bằng các cột bên cạnh; các môn còn lại nằm ở trang chọn môn. */
const SUBJECTS = 8;

export function SiteFooter({ width }: { width: string }) {
  const signedIn = useSession().status === "user";
  const { emails, phones, address, pages } = CONTACT;
  const subjects = openSubjects()
    .slice(0, SUBJECTS)
    .map((s) => ({ to: subjectHome(s.subject), label: s.name }));
  return (
    <footer className="tq-chan-trang">
      <div className={`relative mx-auto ${width}`}>
        <div className="tq-chan-cot">
          <div>
            <p className="flex items-center gap-2">
              <Logo size={64} />
              <span className="sr-only">ThayQuyt</span>
            </p>
            <p className="mt-4 max-w-[36ch] text-muc-nhat">
              Học và luyện các môn phổ thông miễn phí cho học sinh Việt Nam. Làm bài là biết ngay
              đúng sai, sai đâu sửa ở đó.
            </p>
            {pages.length > 0 && (
              <ul className="mt-5 flex gap-3">
                {pages.map(({ label, name, url, icon }) => (
                  <li key={url}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      title={`${label}: ${name}`}
                      aria-label={`${label} ${name} (mở tab mới)`}
                      className="tq-kenh"
                      data-kenh={icon}
                    >
                      <Icon name={icon} />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {subjects.length > 0 && <Links title="Môn học" items={subjects} />}
          <Links title="Học và luyện" items={LEARN} />
          <div>
            <Links title="Khoá theo cấp học" items={LEVELS} />
            <Links title="Tài khoản" items={signedIn ? MEMBER : GUEST} />
          </div>
          {(emails.length > 0 || phones.length > 0 || address) && (
            <section aria-labelledby="lien-he">
              <h2 id="lien-he">Liên hệ</h2>
              <ul>
                {phones.map((phone) => (
                  <Way key={phone} icon="phone" href={`tel:${phone.replaceAll(" ", "")}`}>
                    {phone}
                  </Way>
                ))}
                {emails.map((email) => (
                  <Way key={email} icon="mail" href={`mailto:${email}`}>
                    {email}
                  </Way>
                ))}
                {address && <Way icon="pin">{address}</Way>}
              </ul>
            </section>
          )}
        </div>
        <div className="tq-chan-cuoi">
          <span aria-hidden="true">
            <Art name="basket" size={96} />
          </span>
          <p>© {new Date().getFullYear()} ThayQuyt. Miễn phí cho mọi học sinh.</p>
          <button type="button" onClick={() => window.scrollTo({ top: 0 })}>
            <Icon name="up" />
            Lên đầu trang
          </button>
        </div>
      </div>
    </footer>
  );
}

function Links({ title, items }: { title: string; items: { to: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {items.map(({ to, label }) => (
          <li key={to}>
            <Link to={to}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Một cách liên hệ, ghi ra chữ để đọc được mà không phải bấm. */
function Way({ icon, href, children }: { icon: IconName; href?: string; children: ReactNode }) {
  const body = (
    <>
      <Icon name={icon} />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </>
  );
  return (
    <li className="tq-lien-he" data-kenh={icon}>
      {href ? <a href={href}>{body}</a> : <p>{body}</p>}
    </li>
  );
}
