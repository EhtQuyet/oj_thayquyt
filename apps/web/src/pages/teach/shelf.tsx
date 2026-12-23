import type { CourseStatus, Difficulty } from "@thayquyt/contracts";
import { createProblemInputSchema } from "@thayquyt/contracts";
import { Button, Chips, TextField } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { FormFailure } from "../account/parts.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";
import { StatusLamp, StatusTabs } from "./launch.tsx";
import { WorkshopNav } from "./workshop-nav.tsx";

interface ShelfItem {
  id: string;
  title: string;
  difficulty: Difficulty;
  status: CourseStatus;
  author: string;
  liveVersion: number | null;
}

interface Props<T extends ShelfItem> {
  title: string;
  /** Lời mở đầu khi chưa có bài nào và khi đã có. */
  intro: { empty: string; some: string };
  placeholder: string;
  /** Đường dẫn của kệ, bài nằm ngay bên dưới. */
  base: string;
  load: () => Promise<T[]>;
  create: (input: { title: string; difficulty: Difficulty }) => Promise<{ id: string }>;
  extra?: (item: T) => ReactNode;
}

/** Danh sách bài đang soạn kèm ô tạo bài mới. Bài code và bài Scratch dùng chung. */
export function Shelf<T extends ShelfItem>(props: Props<T>) {
  const { title, intro, load } = props;
  const { state, retry } = useLoad(load);
  const [creating, setCreating] = useState(false);
  const none = state.status === "ready" && state.data.length === 0;
  const open = creating || none;
  return (
    <>
      <title>{`${title} - ThayQuyt`}</title>
      <Band className="pt-4 pb-10">
        <WorkshopNav />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl">{title}</h1>
            <p className="mt-3 max-w-prose text-lg">{none ? intro.empty : intro.some}</p>
          </div>
          {!none && (
            <Button
              variant={open ? "secondary" : "primary"}
              aria-expanded={open}
              onClick={() => setCreating(!creating)}
            >
              {open ? "Để sau" : "Bài mới"}
            </Button>
          )}
        </div>
        {open && <NewItem {...props} />}
      </Band>
      {!none && (
        <div className="py-8">
          <LoadView state={state} retry={retry} what="danh sách bài">
            {(items) => <List {...props} items={items} />}
          </LoadView>
        </div>
      )}
    </>
  );
}

function List<T extends ShelfItem>({ base, extra, items }: Props<T> & { items: T[] }) {
  const wanted = useSearchParams()[0].get("trang-thai");
  const shown = wanted ? items.filter((p) => p.status === wanted) : items;
  return (
    <>
      <StatusTabs items={items} wanted={wanted} />
      {shown.length === 0 && <p className="mt-6">Không có bài nào ở trạng thái này.</p>}
      <ul>
        {shown.map((item) => (
          <li
            key={item.id}
            className="grid items-center gap-x-6 border-b-3 border-ke py-3 md:grid-cols-[minmax(0,1fr)_12rem_10rem]"
          >
            <div className="min-w-0">
              <Link
                to={`${base}/${item.id}`}
                className="inline-flex min-h-11 items-center wrap-anywhere"
              >
                {item.title}
              </Link>
              <p className="text-sm text-muc-nhat">
                {item.author} soạn.
                {item.liveVersion !== null &&
                  item.status !== "published" &&
                  ` Học sinh đang thấy bản ${item.liveVersion}.`}
              </p>
              {extra?.(item)}
            </div>
            <DifficultyMark aligned difficulty={item.difficulty} />
            <StatusLamp status={item.status} />
          </li>
        ))}
      </ul>
    </>
  );
}

function NewItem<T extends ShelfItem>({ base, placeholder, create }: Props<T>) {
  const navigate = useNavigate();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: createProblemInputSchema,
    async send(input) {
      const { id } = await create(input);
      await navigate(`${base}/${id}`);
    },
  });
  return (
    <form
      noValidate
      aria-label="Bài mới"
      className="tq-khung mt-8 grid max-w-3xl gap-5 p-5 sm:p-7"
      onSubmit={(e) => void onSubmit(e)}
    >
      <TextField
        name="title"
        label="Tên bài"
        placeholder={placeholder}
        maxLength={120}
        error={errors.title}
      />
      <Chips
        name="difficulty"
        legend="Độ khó"
        options={options(DIFFICULTIES)}
        defaultValue="basic"
      />
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Đang tạo" : "Tạo bài"}
      </Button>
    </form>
  );
}
