import type { AccountStatus, AdminUser } from "@thayquyt/contracts";
import { useCallback } from "react";
import { Link } from "react-router";
import { FilterForm, useFilters } from "../../filters.tsx";
import { initials } from "../../lib/initials.ts";
import { ListFrame } from "../../list-frame.tsx";
import { DeskHead } from "../../page-head.tsx";
import { ACCOUNT_STATUSES, accounts, ROLE_COLORS, ROLE_NAMES } from "../../lib/admin.ts";
import { options } from "../../lib/course-labels.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Lamp } from "../../lamp.tsx";
import { LoadView } from "../../load-view.tsx";
import { useSession } from "../../lib/session.ts";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { Paged } from "../../paged.tsx";
import { Choice } from "../../search-parts.tsx";

const FILTERS = ["q", "role", "status", "page"];

export function StatusLamp({ status }: { status: AccountStatus }) {
  const den = status === "active" ? "xanh" : status === "suspended" ? "do" : undefined;
  return <Lamp den={den}>{ACCOUNT_STATUSES[status]}</Lamp>;
}

export function AccountsPage() {
  const filters = useFilters(FILTERS);
  const { params, query } = filters;
  const load = useCallback(() => accounts.list(new URLSearchParams(query)), [query]);
  const { state, retry } = useLoad(load);
  return (
    <>
      <title>Tài khoản - ThayQuyt</title>
      <DeskHead
        icon="person"
        title="Tài khoản"
        lead="Ai đang dùng trang, vai trò và lần đăng nhập gần nhất."
      />
      <ListFrame
        title="Mọi tài khoản"
        count={state.status === "ready" ? state.data.meta.total : undefined}
        tools={
          <FilterForm filters={filters} search="Tên hoặc email">
            <Choice
              name="role"
              label="Vai trò"
              value={params.get("role")}
              items={options(ROLE_NAMES)}
            />
            <Choice
              name="status"
              label="Tình trạng"
              value={params.get("status")}
              items={options(ACCOUNT_STATUSES)}
            />
          </FilterForm>
        }
      >
        <LoadView state={state} retry={retry} what="danh sách tài khoản">
          {({ data, meta }) => (
            <Paged meta={meta} unit="tài khoản">
              {data.length === 0 ? (
                <p>
                  Không có tài khoản nào khớp. <Link to="/quan-tri/nguoi-dung">Bỏ hết bộ lọc</Link>
                </p>
              ) : (
                <ul className="tq-ds">
                  {/* Từng dòng đã tự nói đủ cho trình đọc màn hình. */}
                  <li
                    aria-hidden="true"
                    className={`tq-dau-bang grid gap-x-6 max-lg:hidden ${COLUMNS}`}
                  >
                    <span>Tài khoản</span>
                    <span>Vai trò</span>
                    <span>Trạng thái</span>
                    <span>Đăng nhập gần nhất</span>
                    <span>Thao tác</span>
                  </li>
                  {data.map((user) => (
                    <Row key={user.id} user={user} />
                  ))}
                </ul>
              )}
            </Paged>
          )}
        </LoadView>
      </ListFrame>
    </>
  );
}

const COLUMNS =
  "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_6rem_13.5rem] 2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_8rem_10rem_13.5rem]";

function Row({ user }: { user: AdminUser }) {
  const session = useSession();
  const isAdmin = session.status === "user" && session.user.roles.includes("admin");
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-2 lg:grid lg:gap-x-6 ${COLUMNS}`}>
      <div className="flex min-w-0 items-center gap-3 max-lg:w-full">
        <span aria-hidden="true" className="tq-chu-dau">
          {initials(user.displayName)}
        </span>
        <div className="min-w-0">
          <Link to={`/quan-tri/nguoi-dung/${user.id}`} className="tq-phu-dong wrap-anywhere">
            {user.displayName}
          </Link>
          <p className="text-sm text-muc-nhat wrap-anywhere">{user.email}</p>
        </div>
      </div>
      <span className="flex flex-wrap gap-1.5">
        {user.roles.map((r) => (
          <span key={r} className="tq-nhan" data-mau={ROLE_COLORS[r]}>
            {ROLE_NAMES[r]}
          </span>
        ))}
        {user.roles.length === 0 && <span className="text-muc-nhat">Chưa có vai trò</span>}
      </span>
      <StatusLamp status={user.status} />
      <span className="text-muc-nhat max-lg:text-sm">
        {user.lastLoginAt ? (
          <>
            <span className="lg:sr-only">Đăng nhập lúc </span>
            <time dateTime={user.lastLoginAt}>{submittedAt(user.lastLoginAt)}</time>
          </>
        ) : (
          "Chưa đăng nhập"
        )}
      </span>
      <RowActions>
        <RowLink to={`/quan-tri/nguoi-dung/${user.id}`} icon="person" about={user.displayName}>
          Mở
        </RowLink>
        {isAdmin && (
          <RowLink to={`/bai-nop?student=${user.id}`} icon="bolt" about={user.displayName}>
            Bài nộp
          </RowLink>
        )}
      </RowActions>
    </li>
  );
}
