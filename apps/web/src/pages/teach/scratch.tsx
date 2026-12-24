import {
  type ActivityGap,
  activityGaps,
  MAX_CRITERIA,
  MAX_RESOURCES,
  MAX_STEPS,
  type SaveActivityBody,
  saveActivityBodySchema,
  type TeacherActivity,
  TOTAL_POINTS,
} from "@thayquyt/contracts";
import { Button, Chips, IconButton, TextAreaField, TextField } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useParams } from "react-router";
import { DeskHead } from "../../page-head.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { scratchBench } from "../../lib/scratch.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Criteria, StepStack } from "../scratch/parts.tsx";
import { AiDraft } from "./ai-draft.tsx";
import { Launch, Track } from "./launch.tsx";
import type { Check } from "./readiness.ts";
import { Shelf } from "./shelf.tsx";
import {
  type Errors,
  Part,
  removeAt,
  replaceAt,
  StudentPreview,
  useEditor,
} from "./use-editor.tsx";

export function TeachScratchListPage() {
  return (
    <Shelf
      title="Xưởng Scratch"
      intro={{
        empty: "Đặt tên cho dự án đầu tiên. Các bước và cách cho điểm soạn ở bước sau.",
        some: "Chọn một dự án để soạn tiếp, hoặc ra một dự án mới.",
      }}
      placeholder="Mèo hứng táo"
      base="/soan/scratch"
      load={scratchBench.list}
      create={scratchBench.create}
      extra={({ id, waitingCount }) =>
        waitingCount > 0 && (
          <Link to={`/soan/cham?bai=${id}`} className="inline-flex min-h-11 items-center">
            {waitingCount} bài chờ chấm
          </Link>
        )
      }
    />
  );
}

export function TeachScratchPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => scratchBench.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="dự án">
      {(activity) => <Editor key={activity.id} initial={activity} />}
    </LoadView>
  );
}

const LIGHTS: Record<ActivityGap["part"], string> = {
  goal: "Mục tiêu",
  steps: "Các bước",
  criteria: "Tiêu chí",
  points: "Đủ điểm",
};

function checksOf(activity: TeacherActivity): Check[] {
  const gaps = activityGaps(activity);
  return Object.entries(LIGHTS).map(([part, name]) => {
    const gap = gaps.find((g) => g.part === part);
    return { name, ok: !gap, todo: gap?.message ?? "" };
  });
}

type Edit = (change: Partial<SaveActivityBody>) => void;

function Editor({ initial }: { initial: TeacherActivity }) {
  const editor = useEditor<TeacherActivity, SaveActivityBody, typeof saveActivityBodySchema>({
    initial,
    schema: saveActivityBodySchema,
    send: (content) => scratchBench.save(initial.id, content),
  });
  const { item: activity, content, errors, edit } = editor;
  return (
    <>
      <title>{`${activity.title} - Soạn dự án Scratch`}</title>
      {editor.leaveDialog}
      <DeskHead
        title={activity.title}
        back={{ to: "/soan/scratch", label: "Xưởng Scratch" }}
        lead={<Track status={activity.status} liveVersion={activity.liveVersion} />}
      />
      <Launch
        status={activity.status}
        actions={activity.actions}
        reviewNote={activity.reviewNote}
        checks={checksOf(activity)}
        unsaved={editor.unsaved ? "Lưu bài trước rồi mới gửi đi được." : undefined}
        ready="Đèn xanh hết. Dự án sẵn sàng cho học sinh làm."
        archive={{
          title: `Cất dự án "${activity.title}"?`,
          text:
            activity.liveVersion === null
              ? "Dự án rời khỏi danh sách đang soạn. Bạn lấy ra soạn tiếp được."
              : "Học sinh sẽ không mở được dự án này nữa. Bài đã nộp vẫn còn và vẫn chấm được.",
        }}
        send={async (action, note) =>
          editor.setItem(await scratchBench.transition(activity.id, action, note))
        }
      >
        {(activity.liveVersion !== null || activity.waitingCount > 0) && (
          <p className="flex flex-wrap gap-x-6">
            {activity.liveVersion !== null && (
              <Link to={`/scratch/${activity.slug}`}>Xem trang học sinh thấy</Link>
            )}
            {activity.waitingCount > 0 && (
              <Link to={`/soan/cham?bai=${activity.id}`}>{activity.waitingCount} bài chờ chấm</Link>
            )}
          </p>
        )}
      </Launch>
      {activity.editable && (
        <AiDraft
          kind="scratch"
          title={content.title}
          about="AI viết mục tiêu, các bước và cách cho điểm, thay cho nội dung đang có."
          placeholder="Trò chơi mèo hứng táo: mèo chạy bằng phím mũi tên, táo rơi từ trên xuống, có tính điểm. Các em mới học khối lặp."
          options={{ difficulty: content.difficulty }}
          onDraft={(draft) => {
            const { goal, steps, criteria } = content;
            edit(draft);
            return {
              text: `Đã điền mục tiêu, ${draft.steps.length} bước và ${draft.criteria.length} tiêu chí. Làm thử trên Scratch theo các bước rồi bấm Lưu bài.`,
              undo: () => editor.update(() => ({ goal, steps, criteria })),
            };
          }}
        />
      )}
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <form {...editor.formProps} className="min-w-0">
          {activity.editable && editor.saveBar}
          <fieldset disabled={!activity.editable} className="grid min-w-0 gap-10 pt-6">
            <Part title="Dự án">
              <TextField
                name="title"
                label="Tên dự án"
                maxLength={120}
                value={content.title}
                onChange={(e) => edit({ title: e.target.value })}
                error={errors.title}
              />
              <TextAreaField
                name="goal"
                label="Làm ra cái gì"
                hint="Hiện ngay dưới tên bài. Ví dụ: Một chú mèo chạy qua lại hứng táo rơi."
                rows={2}
                maxLength={1000}
                className="tq-tu-gian"
                value={content.goal}
                onChange={(e) => edit({ goal: e.target.value })}
                error={errors.goal}
              />
              <Chips
                name="difficulty"
                legend="Độ khó"
                options={options(DIFFICULTIES)}
                value={content.difficulty}
                onChange={(difficulty) =>
                  edit({ difficulty: difficulty as SaveActivityBody["difficulty"] })
                }
              />
            </Part>
            <Steps steps={content.steps} errors={errors} edit={edit} />
            <Rubric criteria={content.criteria} errors={errors} edit={edit} />
            <Extras content={content} errors={errors} edit={edit} />
          </fieldset>
        </form>
        <StudentPreview title={content.title}>
          <div className="grid gap-6">
            <p className="whitespace-pre-line wrap-anywhere">
              {content.goal || "Chưa có mục tiêu"}
            </p>
            <StepStack steps={content.steps} />
            <div>
              <h3 className="mb-2 text-2xl">Thầy cô sẽ xem</h3>
              <Criteria
                criteria={content.criteria.map((c) => ({ ...c, points: Number(c.points) || 0 }))}
              />
            </div>
          </div>
        </StudentPreview>
      </div>
    </>
  );
}

function Steps({ steps, errors, edit }: { steps: string[]; errors: Errors; edit: Edit }) {
  const move = (from: number, to: number) => {
    const next = [...steps];
    next.splice(to, 0, ...next.splice(from, 1));
    edit({ steps: next });
  };
  return (
    <Part title="Các bước" note="Học sinh xem mỗi lần một bước. Mỗi bước chỉ nên có một việc.">
      {steps.map((step, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <TextAreaField
            name={`steps.${i}`}
            label={`Bước ${i + 1}`}
            rows={2}
            maxLength={1000}
            className="tq-tu-gian"
            value={step}
            onChange={(e) => edit({ steps: steps.map((s, j) => (j === i ? e.target.value : s)) })}
            error={errors[`steps.${i}`]}
          />
          <div className="flex pt-8">
            <IconButton
              icon="up"
              label={`Đưa bước ${i + 1} lên`}
              disabled={i === 0}
              onClick={() => move(i, i - 1)}
            />
            <IconButton
              icon="down"
              label={`Đưa bước ${i + 1} xuống`}
              disabled={i === steps.length - 1}
              onClick={() => move(i, i + 1)}
            />
            <IconButton
              icon="trash"
              label={`Bỏ bước ${i + 1}`}
              onClick={() => edit({ steps: removeAt(steps, i) })}
            />
          </div>
        </div>
      ))}
      {steps.length < MAX_STEPS && (
        <Button
          variant="secondary"
          className="justify-self-start"
          onClick={() => edit({ steps: [...steps, ""] })}
        >
          Thêm bước
        </Button>
      )}
    </Part>
  );
}

function Rubric({
  criteria,
  errors,
  edit,
}: {
  criteria: SaveActivityBody["criteria"];
  errors: Errors;
  edit: Edit;
}) {
  const left = TOTAL_POINTS - criteria.reduce((sum, c) => sum + (Number(c.points) || 0), 0);
  return (
    <Part
      title="Cách cho điểm"
      note="Viết thành câu học sinh hiểu được, ví dụ: Mèo đi được bằng phím mũi tên."
    >
      {criteria.map((criterion, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_5.5rem_auto] items-start gap-3">
          <TextField
            name={`criteria.${i}.text`}
            label={`Tiêu chí ${i + 1}`}
            maxLength={200}
            value={criterion.text}
            onChange={(e) => edit({ criteria: replaceAt(criteria, i, { text: e.target.value }) })}
            error={errors[`criteria.${i}.text`]}
          />
          <TextField
            name={`criteria.${i}.points`}
            label="Điểm"
            inputMode="numeric"
            value={String(criterion.points)}
            onChange={(e) => edit({ criteria: replaceAt(criteria, i, { points: e.target.value }) })}
            error={errors[`criteria.${i}.points`]}
          />
          <IconButton
            icon="trash"
            label={`Bỏ tiêu chí ${i + 1}`}
            className="mt-8"
            onClick={() => edit({ criteria: removeAt(criteria, i) })}
          />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {criteria.length < MAX_CRITERIA && (
          <Button
            variant="secondary"
            onClick={() =>
              edit({ criteria: [...criteria, { text: "", points: Math.max(1, left) }] })
            }
          >
            Thêm tiêu chí
          </Button>
        )}
        {criteria.length > 0 && (
          <p>
            Tổng {TOTAL_POINTS - left} trên {TOTAL_POINTS} điểm.
            {left !== 0 && ` ${left > 0 ? `Còn thiếu ${left}` : `Dư ${-left}`}.`}
          </p>
        )}
      </div>
    </Part>
  );
}

function Extras({
  content: { starterUrl, resources },
  errors,
  edit,
}: {
  content: SaveActivityBody;
  errors: Errors;
  edit: Edit;
}) {
  return (
    <Part title="Đồ dùng" note="Có thể bỏ trống cả phần này.">
      <TextField
        name="starterUrl"
        label="Link dự án mẫu trên Scratch"
        hint="Học sinh mở ra rồi làm tiếp. Nhớ bấm Chia sẻ trong Scratch."
        type="url"
        value={starterUrl ?? ""}
        onChange={(e) => edit({ starterUrl: e.target.value })}
        error={errors.starterUrl}
      />
      {resources.map((resource, i) => (
        <div
          key={i}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
        >
          <TextField
            name={`resources.${i}.title`}
            label="Tên tài liệu"
            maxLength={150}
            value={resource.title}
            onChange={(e) =>
              edit({ resources: replaceAt(resources, i, { title: e.target.value }) })
            }
            error={errors[`resources.${i}.title`]}
          />
          <div className="max-sm:col-start-1">
            <TextField
              name={`resources.${i}.url`}
              label="Liên kết"
              type="url"
              value={resource.url}
              onChange={(e) =>
                edit({ resources: replaceAt(resources, i, { url: e.target.value }) })
              }
              error={errors[`resources.${i}.url`]}
            />
          </div>
          <IconButton
            icon="trash"
            label={`Bỏ tài liệu ${resource.title || i + 1}`}
            className="mt-8 max-sm:col-start-2 max-sm:row-start-1"
            onClick={() => edit({ resources: removeAt(resources, i) })}
          />
        </div>
      ))}
      {resources.length < MAX_RESOURCES && (
        <Button
          variant="secondary"
          className="justify-self-start"
          onClick={() => edit({ resources: [...resources, { title: "", url: "" }] })}
        >
          Thêm tài liệu
        </Button>
      )}
    </Part>
  );
}
