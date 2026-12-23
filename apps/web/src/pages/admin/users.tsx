import type { AccountStatus, AdminUser } from "@thayquyt/contracts";
import { Button, TextField } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { ACCOUNT_STATUSES, accounts, ROLE_NAMES } from "../../lib/admin.ts";
import { options } from "../../lib/course-labels.ts";
import { submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { Lamp } from "../../lamp.tsx";
import { LoadView } from "../../load-view.tsx";
import { Choice, Pages } from "../../search-parts.tsx";
import { WorkshopNav } from "../teach/workshop-nav.tsx";

const FILTERS = ["q", "role", "status", "page"];

export function StatusLamp({ status }: { status: AccountStatus }) {
  const den = status === "active" ? "xanh" : status === "suspended" ? "do" : undefined;
  return <Lamp den={den}>{ACCOUNT_STATUSES[status]}</Lamp>;
}

export function AccountsPage() {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams(
    FILTERS.flatMap((name) => {
      const value = params.get(name);
      return value ? [[name, value]] : [];
    }),
  ).toString();
  const load = useCallback(() => accounts.list(new URLSearchParams(query)), [query]);
  const { state, retry } = useLoad(load);
  return (
    <>
      <title>Tài khoản - ThayQuyt</title>
      <Band className="pt-4 pb-8">
        <WorkshopNav />
        <h1 className="text-4xl sm:text-5xl">Tài khoản</h1>
        <form
          key={query}
          role="search"
          className="mt-6 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_13rem_11rem_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            const next = new URLSearchParams();
            for (const [name, value] of new FormData(e.currentTarget)) {
              if (typeof value === "string" && value.trim()) next.set(name, value.trim());
            }
            setParams(next);
          }}
        >
          <TextField
            name="q"
            type="search"
            label="Tên hoặc email"
            maxLength={100}
            defaultValue={params.get("q") ?? ""}
          />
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
          <Button type="submit" variant="secondary">
            Tìm
          </Button>
        </form>
      </Band>
      <LoadView state={state} retry={retry} what="danh sách tài khoản">
        {({ data, meta }) => (
          <>
            <p role="status" className="mt-8 mb-3 text-muc-nhat">
              {meta.total} tài khoản
            </p>
            {data.length === 0 ? (
              <p>
                Không có tài khoản nào khớp. <Link to="/quan-tri/nguoi-dung">Bỏ hết bộ lọc</Link>
              </p>
            ) : (
              <ul className="border-t border-muc">
                {data.map((user) => (
                  <Row key={user.id} user={user} />
                ))}
              </ul>
            )}
            <Pages query={query} page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
          </>
        )}
      </LoadView>
    </>
  );
}

function Row({ user }: { user: AdminUser }) {
  return (
    <li className="grid items-center gap-x-6 border-b border-ke py-2 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_9rem_11rem]">
      <div className="min-w-0">
        <Link
          to={`/quan-tri/nguoi-dung/${user.id}`}
          className="inline-flex min-h-11 items-center wrap-anywhere"
        >
          {user.displayName}
        </Link>
        <p className="text-sm text-muc-nhat wrap-anywhere">{user.email}</p>
      </div>
      <span>{user.roles.map((r) => ROLE_NAMES[r]).join(", ")}</span>
      <StatusLamp status={user.status} />
      <span className="text-muc-nhat md:text-right">
        {user.lastLoginAt ? (
          <>
            <span className="md:sr-only">Đăng nhập lúc </span>
            <time dateTime={user.lastLoginAt}>{submittedAt(user.lastLoginAt)}</time>
          </>
        ) : (
          "Chưa đăng nhập"
        )}
      </span>
    </li>
  );
}
