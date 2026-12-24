import type { CourseStatus, Difficulty } from "@thayquyt/contracts";
import { createProblemInputSchema } from "@thayquyt/contracts";
import { Button, Chips, TextField } from "@thayquyt/ui";
import { type ReactNode, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { DeskHead } from "../../page-head.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { FormFailure } from "../account/parts.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { useCreateWithAi } from "./ai-draft.tsx";
import { StatusLamp, StatusTabs } from "./launch.tsx";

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
  /** Thao tác riêng của loại bài, đứng sau nút soạn. */
  more?: (item: T) => ReactNode;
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
      <DeskHead
        title={title}
        lead={none ? intro.empty : intro.some}
        actions={
          !none && (
            <Button
              variant={open ? "secondary" : "primary"}
              aria-expanded={open}
              onClick={() => setCreating(!creating)}
            >
              {open ? "Để sau" : "Bài mới"}
            </Button>
          )
        }
      />
      {open && <NewItem {...props} />}
      {!none && (
        <div className="pt-5">
          <LoadView state={state} retry={retry} what="danh sách bài">
            {(items) => <List {...props} items={items} />}
          </LoadView>
        </div>
      )}
    </>
  );
}

const COLUMNS =
  "md:grid-cols-[minmax(0,1fr)_8rem_8rem_7rem] xl:grid-cols-[minmax(0,1fr)_9rem_9rem_19rem]";

function List<T extends ShelfItem>({ base, extra, more, items }: Props<T> & { items: T[] }) {
  const wanted = useSearchParams()[0].get("trang-thai");
  const shown = wanted ? items.filter((p) => p.status === wanted) : items;
  return (
    <>
      <StatusTabs items={items} wanted={wanted} />
      {shown.length === 0 && <p className="mt-6">Không có bài nào ở trạng thái này.</p>}
      <ul className="tq-ds mt-4">
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-md:hidden ${COLUMNS}`}>
          <span>Bài</span>
          <span>Độ khó</span>
          <span>Trạng thái</span>
          <span>Thao tác</span>
        </li>
        {shown.map((item) => (
          <li key={item.id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
            <div className="min-w-0">
              <Link to={`${base}/${item.id}`} className="tq-phu-dong wrap-anywhere">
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
            <DifficultyMark difficulty={item.difficulty} />
            <StatusLamp status={item.status} />
            <RowActions>
              <RowLink to={`${base}/${item.id}`} icon="edit" about={item.title}>
                Soạn
              </RowLink>
              {more?.(item)}
            </RowActions>
          </li>
        ))}
      </ul>
    </>
  );
}

function NewItem<T extends ShelfItem>({ base, placeholder, create }: Props<T>) {
  const navigate = useNavigate();
  const { next, plain, aiButton } = useCreateWithAi();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: createProblemInputSchema,
    async send(input) {
      const { id } = await create(input);
      await navigate(next(`${base}/${id}`));
    },
  });
  return (
    <form
      noValidate
      aria-label="Bài mới"
      className="tq-khung mt-5 grid max-w-3xl gap-5 p-5 sm:p-7"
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
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending} onClick={plain}>
          {pending ? "Đang tạo" : "Tạo bài"}
        </Button>
        {aiButton(pending)}
      </div>
    </form>
  );
}
