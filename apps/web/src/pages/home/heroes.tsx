import type { RoleCode } from "@thayquyt/contracts";
import { Icon } from "@thayquyt/ui";
import { Link } from "react-router";
import { deskHome, deskTasks } from "../../desk-nav.tsx";
import { useDesk } from "../../lib/desk.ts";
import { isAuthor } from "../../lib/teaching.ts";
import { ActionLink, PrimaryLink } from "../../primary-link.tsx";
import { JudgeMachine } from "./judge-machine.tsx";

// Trang chủ có phần mở đầu riêng, không dùng đầu trang chung. soi-bo-qua: h1

export function GuestHero() {
  return (
    <div className="-mb-10 grid gap-x-14 gap-y-8 pt-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-12">
      <div className="lg:pt-8">
        <h1 className="text-4xl leading-[1.18] tracking-tight sm:text-5xl">
          Viết code, nộp thử, sửa cho chín
        </h1>
        <p className="mt-5 max-w-prose text-lg text-muc-nhat">
          ThayQuyt là chỗ học Scratch, C++ và Python miễn phí cho học sinh từ tiểu học tới THPT.
          Code sai thì quả quýt nhăn mặt và chỉ chỗ để em sửa.
        </p>
        <p className="mt-7 flex flex-wrap items-center gap-3">
          <PrimaryLink to="/dang-ky">Tạo tài khoản</PrimaryLink>
          <ActionLink icon="code" to="/tin-hoc/luyen-tap">
            Xem bài luyện tập
          </ActionLink>
        </p>
      </div>
      <JudgeMachine />
    </div>
  );
}

export function StaffHero({ name, roles }: { name: string; roles: RoleCode[] }) {
  const author = isAuthor(roles);
  const desk = useDesk(author ? "/" : null);
  const tasks = desk ? deskTasks(roles, desk) : [];
  return (
    <section className="tq-khung mt-6 flex flex-wrap items-center gap-x-10 gap-y-5 p-5 sm:p-6">
      <div className="min-w-0 flex-1 basis-72">
        <h1 className="text-2xl wrap-anywhere sm:text-3xl">Chào {name}</h1>
        {desk && tasks.length === 0 && (
          <p className="mt-1 text-muc-nhat">
            Không có dự án Scratch chờ chấm, nội dung chờ duyệt hay bình luận bị báo cáo.
          </p>
        )}
        {tasks.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {tasks.map(({ to, count, waiting }) => (
              <li key={to}>
                <Link to={to} className="tq-nut gap-2" data-kieu="secondary">
                  <b className="tabular-nums">{count}</b>
                  {waiting}
                  <Icon name="right" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <PrimaryLink to={deskHome(roles) ?? "/"}>Vào khu quản lý</PrimaryLink>
    </section>
  );
}
