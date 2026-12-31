import { createPaperInputSchema, type TeacherPaperSummary } from "@thayquyt/contracts";
import { Button, SelectField, TextField } from "@thayquyt/ui";
import { Link, useNavigate, useSearchParams } from "react-router";
import { CreateButton } from "../../../create-button.tsx";
import { Lamp } from "../../../lamp.tsx";
import { duration, options } from "../../../lib/course-labels.ts";
import { kindsIn, PAPER_KINDS, paperDesk } from "../../../lib/papers.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { useSubmit } from "../../../lib/use-submit.ts";
import { ListFrame, useQuickFind } from "../../../list-frame.tsx";
import { LoadView } from "../../../load-view.tsx";
import { DeskHead } from "../../../page-head.tsx";
import { RowActions, RowLink } from "../../../row-actions.tsx";
import { FormFailure } from "../../account/parts.tsx";
import { FirstOne } from "../first-one.tsx";

export function TeachPapersPage() {
  const { state, retry } = useLoad(paperDesk.list);
  const none = state.status === "ready" && state.data.length === 0;
  return (
    <>
      <title>Đề thi - ThayQuyt</title>
      <DeskHead
        title="Đề thi"
        lead="Ghép bài trong kho thành đề của từng năm. Học sinh giải từng bài hoặc bấm giờ thi thử."
        actions={!none && <CreateButton label="Đề mới">{() => <NewPaper />}</CreateButton>}
      />
      {none ? (
        <FirstOne
          art="books"
          steps={[
            "Đặt tên, chọn loại đề và năm",
            "Chọn bài trong kho, chia điểm",
            "Mở cho học sinh thi thử",
          ]}
        >
          <NewPaper />
        </FirstOne>
      ) : (
        <LoadView state={state} retry={retry} what="danh sách đề">
          {(items) => <List items={items} />}
        </LoadView>
      )}
    </>
  );
}

function NewPaper() {
  const navigate = useNavigate();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: createPaperInputSchema,
    async send(input) {
      const made = await paperDesk.create(input);
      await navigate(`/soan/de-thi/${made.id}`);
    },
  });
  return (
    <form noValidate aria-label="Đề mới" className="grid gap-5" onSubmit={(e) => void onSubmit(e)}>
      <TextField
        name="title"
        label="Tên đề"
        placeholder="HSG lớp 9 tỉnh Nam Định, vòng 1"
        maxLength={120}
        error={errors.title}
      />
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <SelectField name="kind" label="Loại đề" error={errors.kind}>
          {options(PAPER_KINDS).map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField
          name="year"
          label="Năm thi"
          inputMode="numeric"
          defaultValue={new Date().getFullYear()}
          error={errors.year}
        />
      </div>
      {failure && <FormFailure>{failure.message}</FormFailure>}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Đang tạo" : "Tạo và chọn bài"}
        </Button>
      </div>
    </form>
  );
}

const COLUMNS =
  "md:grid-cols-[minmax(0,1fr)_9rem_12rem] xl:grid-cols-[minmax(0,1fr)_7rem_2.5rem_7.5rem_2rem_4rem_7rem_10.5rem]";

function List({ items }: { items: TeacherPaperSummary[] }) {
  const { found, box } = useQuickFind(items);
  const asked = useSearchParams()[0].get("loai");
  const wanted = kindsIn(items).find((k) => k === asked) ?? null;
  const shown = found.filter((p) => !wanted || p.kind === wanted);
  const tab = (value: string | null, label: string, count: number) => (
    <Link
      key={label}
      to={value ? `?loai=${value}` : "?"}
      replace
      preventScrollReset
      className="tq-muc-loc"
      aria-current={wanted === value ? "true" : undefined}
    >
      {label}
      <span className="tq-so-muc">{count}</span>
    </Link>
  );
  return (
    <ListFrame
      tabs={
        <nav aria-label="Loại đề" className="tq-loc-nhanh">
          {tab(null, "Tất cả", items.length)}
          {kindsIn(items).map((k) =>
            tab(k, PAPER_KINDS[k], items.filter((p) => p.kind === k).length),
          )}
        </nav>
      }
      tools={box}
    >
      {shown.length === 0 && <p>Không có đề nào khớp.</p>}
      <ul className="tq-ds" hidden={shown.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-xl:hidden ${COLUMNS}`}>
          <span>Đề</span>
          <span>Loại</span>
          <span>Năm</span>
          <span>Thời gian</span>
          <span className="text-right">Bài</span>
          <span className="text-right">Lượt thi</span>
          <span>Trạng thái</span>
          <span>Thao tác</span>
        </li>
        {shown.map((p) => {
          const edit = `/soan/de-thi/${p.id}`;
          const live = p.status === "published";
          return (
            <li key={p.id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
              <div className="min-w-0">
                <Link to={edit} className="tq-phu-dong font-semibold wrap-anywhere">
                  {p.title}
                </Link>
                {p.place && <p className="text-sm text-muc-nhat">{p.place}</p>}
                <p className="text-sm text-muc-nhat xl:hidden">
                  {PAPER_KINDS[p.kind]}, {p.year}, {p.problemCount} bài, {p.trialCount} lượt thi
                </p>
              </div>
              <span className="max-xl:hidden">{PAPER_KINDS[p.kind]}</span>
              <span className="tabular-nums max-xl:hidden">{p.year}</span>
              <span className="max-xl:hidden">{duration(p.durationMinutes)}</span>
              <span className="text-right tabular-nums max-xl:hidden">{p.problemCount}</span>
              <span className="text-right tabular-nums max-xl:hidden">{p.trialCount}</span>
              <Lamp den={live ? "xanh" : undefined}>{live ? "Đang mở" : "Đang soạn"}</Lamp>
              <RowActions>
                <RowLink to={edit} icon="edit" about={p.title}>
                  Sửa
                </RowLink>
                {live && (
                  <RowLink to={`/tin-hoc/de-thi/${p.id}`} icon="view" about={p.title}>
                    Xem
                  </RowLink>
                )}
              </RowActions>
            </li>
          );
        })}
      </ul>
    </ListFrame>
  );
}
