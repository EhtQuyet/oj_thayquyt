import type { CourseStatus, Difficulty } from "@thayquyt/contracts";
import { FirstOne } from "./first-one.tsx";
import { createProblemInputSchema } from "@thayquyt/contracts";
import { type ArtName, Button, Chips, TextField } from "@thayquyt/ui";
import type { ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { CreateButton } from "../../create-button.tsx";
import { ListFrame, useQuickFind } from "../../list-frame.tsx";
import { DeskHead } from "../../page-head.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { submittedAt } from "../../lib/time.ts";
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
  updatedAt: string;
}

interface Props<T extends ShelfItem> {
  title: string;
  /** Lời mở đầu khi chưa có bài nào và khi đã có. */
  intro: { empty: string; some: string };
  placeholder: string;
  /** Hình và việc phải làm giữa lúc đặt tên và lúc xuất bản, hiện khi chưa có bài nào. */
  art: ArtName;
  step: string;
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
  const none = state.status === "ready" && state.data.length === 0;
  return (
    <>
      <title>{`${title} - ThayQuyt`}</title>
      <DeskHead
        title={title}
        lead={none ? intro.empty : intro.some}
        actions={
          !none && <CreateButton label="Bài mới">{() => <NewItem {...props} />}</CreateButton>
        }
      />
      {none ? (
        <FirstOne
          art={props.art}
          steps={["Đặt tên và chọn độ khó", props.step, "Xuất bản cho học sinh làm"]}
        >
          <NewItem {...props} />
        </FirstOne>
      ) : (
        <LoadView state={state} retry={retry} what="danh sách bài">
          {(items) => <List {...props} items={items} />}
        </LoadView>
      )}
    </>
  );
}

/** Nhiều nút (`rong`) thì trên máy tính bảng hàng nút xuống dưới tên bài. */
const COLUMNS = {
  gon: "md:grid-cols-[minmax(0,1fr)_8rem_8rem_7rem] 2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_9rem_9rem_10rem_7rem]",
  rong: "md:grid-cols-[minmax(0,1fr)_9rem_8rem] xl:grid-cols-[minmax(0,1fr)_9rem_8rem_18.5rem] 2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_9rem_9rem_10rem_18.5rem]",
};

function List<T extends ShelfItem>({ base, extra, more, items }: Props<T> & { items: T[] }) {
  const wanted = useSearchParams()[0].get("trang-thai");
  const { found, box } = useQuickFind(items);
  const shown = wanted ? found.filter((p) => p.status === wanted) : found;
  const columns = COLUMNS[more ? "rong" : "gon"];
  return (
    <ListFrame tabs={<StatusTabs items={items} wanted={wanted} />} tools={box}>
      {shown.length === 0 && <p>Không có bài nào khớp.</p>}
      <ul className="tq-ds" hidden={shown.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-md:hidden ${columns}`}>
          <span>Bài</span>
          <span className="max-2xl:hidden">Người soạn</span>
          <span>Độ khó</span>
          <span>Trạng thái</span>
          <span className="max-2xl:hidden">Sửa lần cuối</span>
          <span className={more && "max-xl:hidden"}>Thao tác</span>
        </li>
        {shown.map((item) => (
          <li key={item.id} className={`grid items-center gap-x-6 gap-y-1.5 ${columns}`}>
            <div className="min-w-0">
              <Link to={`${base}/${item.id}`} className="tq-phu-dong wrap-anywhere">
                {item.title}
              </Link>
              <p className="text-sm text-muc-nhat">
                <span className="2xl:hidden">{item.author} soạn. </span>
                {item.liveVersion !== null &&
                  item.status !== "published" &&
                  `Học sinh đang thấy bản ${item.liveVersion}.`}
              </p>
              {extra?.(item)}
            </div>
            <span className="wrap-anywhere max-2xl:hidden">{item.author}</span>
            <DifficultyMark difficulty={item.difficulty} />
            <StatusLamp status={item.status} />
            <time dateTime={item.updatedAt} className="text-sm text-muc-nhat max-2xl:hidden">
              {submittedAt(item.updatedAt)}
            </time>
            <div className={more && "md:max-xl:col-span-3"}>
              <RowActions>
                <RowLink to={`${base}/${item.id}`} icon="edit" about={item.title}>
                  Soạn
                </RowLink>
                {more?.(item)}
              </RowActions>
            </div>
          </li>
        ))}
      </ul>
    </ListFrame>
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
    <form noValidate aria-label="Bài mới" className="grid gap-5" onSubmit={(e) => void onSubmit(e)}>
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
