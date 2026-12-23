import { createProblemInputSchema, type TeacherProblemSummary } from "@thayquyt/contracts";
import { Button, Chips, TextField } from "@thayquyt/ui";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { problemBank } from "../../lib/problems.ts";
import { useLoad } from "../../lib/use-load.ts";
import { useSubmit } from "../../lib/use-submit.ts";
import { LoadView } from "../../load-view.tsx";
import { FormFailure } from "../account/parts.tsx";
import { DifficultyMark } from "../practice/difficulty.tsx";
import { StatusLamp, StatusTabs } from "./launch.tsx";
import { WorkshopNav } from "./workshop-nav.tsx";

export function TeachProblemsPage() {
  const { state, retry } = useLoad(problemBank.list);
  const [creating, setCreating] = useState(false);
  const none = state.status === "ready" && state.data.length === 0;
  const open = creating || none;
  return (
    <>
      <title>Xưởng bài tập - ThayQuyt</title>
      <Band className="pt-4 pb-10">
        <WorkshopNav />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl">Xưởng bài tập</h1>
            <p className="mt-3 max-w-prose text-lg">
              {none
                ? "Đặt tên cho bài đầu tiên. Đề và bộ test soạn ở bước sau."
                : "Chọn một bài để soạn tiếp, hoặc ra một đề mới."}
            </p>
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
        {open && <NewProblem />}
      </Band>
      {!none && (
        <div className="py-8">
          <LoadView state={state} retry={retry} what="danh sách bài tập">
            {(problems) => <List problems={problems} />}
          </LoadView>
        </div>
      )}
    </>
  );
}

function List({ problems }: { problems: TeacherProblemSummary[] }) {
  const wanted = useSearchParams()[0].get("trang-thai");
  const shown = wanted ? problems.filter((p) => p.status === wanted) : problems;
  return (
    <>
      <StatusTabs items={problems} wanted={wanted} />
      {shown.length === 0 && <p className="mt-6">Không có bài nào ở trạng thái này.</p>}
      <ul>
        {shown.map((p) => (
          <li
            key={p.id}
            className="grid items-center gap-x-6 border-b-3 border-ke py-3 md:grid-cols-[minmax(0,1fr)_12rem_10rem]"
          >
            <div className="min-w-0">
              <Link
                to={`/soan/bai-tap/${p.id}`}
                className="inline-flex min-h-11 items-center wrap-anywhere"
              >
                {p.title}
              </Link>
              <p className="text-sm text-muc-nhat">
                {p.author} soạn.
                {p.liveVersion !== null &&
                  p.status !== "published" &&
                  ` Học sinh đang thấy bản ${p.liveVersion}.`}
              </p>
            </div>
            <DifficultyMark aligned difficulty={p.difficulty} />
            <StatusLamp status={p.status} />
          </li>
        ))}
      </ul>
    </>
  );
}

function NewProblem() {
  const navigate = useNavigate();
  const { errors, failure, pending, onSubmit } = useSubmit({
    schema: createProblemInputSchema,
    async send(input) {
      const { id } = await problemBank.create(input);
      await navigate(`/soan/bai-tap/${id}`);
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
        placeholder="Tổng hai số"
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
