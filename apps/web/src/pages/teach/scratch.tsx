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
import { ActionIcon, Button, Chips, IconButton, TextAreaField, TextField } from "@thayquyt/ui";
import { useCallback } from "react";
import { useParams } from "react-router";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { scratchBench } from "../../lib/scratch.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { Criteria, StepStack } from "../scratch/parts.tsx";
import { AiDraft } from "./ai-draft.tsx";
import { Standing, usePublish } from "./launch.tsx";
import { Shelf } from "./shelf.tsx";
import {
  type Errors,
  Part,
  PointsBar,
  removeAt,
  replaceAt,
  StudentPreview,
  useEditor,
} from "./use-editor.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { usePanes, Workbench } from "./workbench.tsx";

export function TeachScratchListPage() {
  return (
    <Shelf
      art="blocks"
      step="Viết các bước và cách cho điểm"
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
          <ActionLink icon="grade" small to={`/soan/cham?bai=${id}`}>
            {waitingCount} bài chờ chấm
          </ActionLink>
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

type Section = "gioi-thieu" | "buoc" | "diem" | "do-dung";
const FIELDS: Record<Section, string[]> = {
  "gioi-thieu": ["title", "goal", "difficulty"],
  buoc: ["steps"],
  diem: ["criteria"],
  "do-dung": ["starterUrl", "resources"],
};
const GAP_PARTS: Record<ActivityGap["part"], Section> = {
  goal: "gioi-thieu",
  steps: "buoc",
  criteria: "diem",
  points: "diem",
};

type Edit = (change: Partial<SaveActivityBody>) => void;

function Editor({ initial }: { initial: TeacherActivity }) {
  const panes = usePanes<Section>(FIELDS, "gioi-thieu");
  const editor = useEditor<TeacherActivity, SaveActivityBody, typeof saveActivityBodySchema>({
    initial,
    schema: saveActivityBodySchema,
    send: async (content) => {
      const next = await scratchBench.save(initial.id, content);
      panes.markAi([]);
      return next;
    },
    onInvalid: panes.reveal,
  });
  const { item: activity, content, errors, edit } = editor;
  const publish = usePublish({
    status: activity.status,
    actions: activity.actions,
    reviewNote: activity.reviewNote,
    unsaved: editor.unsaved,
    archive: {
      title: `Cất dự án "${activity.title}"?`,
      text:
        activity.liveVersion === null
          ? "Dự án rời khỏi danh sách đang soạn. Bạn lấy ra soạn tiếp được."
          : "Học sinh sẽ không mở được dự án này nữa. Bài đã nộp vẫn còn và vẫn chấm được.",
    },
    send: async (action, note) =>
      editor.setItem(await scratchBench.transition(activity.id, action, note)),
  });
  // Đọc theo bản đang gõ; bản đang gõ có ô sai thì tạm theo bản đã lưu.
  const gaps = activityGaps(saveActivityBodySchema.safeParse(content).data ?? activity);
  return (
    <>
      <title>{`${activity.title} - Soạn dự án Scratch`}</title>
      {editor.leaveDialog}
      <Workbench
        title={activity.title}
        back={{ to: "/soan/scratch", label: "Xưởng Scratch" }}
        lead={
          <Standing status={activity.status} liveVersion={activity.liveVersion}>
            {activity.liveVersion !== null && (
              <ActionLink icon="block" small to={`/tin-hoc/scratch/${activity.slug}`}>
                Xem trang học sinh thấy
              </ActionLink>
            )}
            {activity.waitingCount > 0 && (
              <ActionLink icon="grade" small to={`/soan/cham?bai=${activity.id}`}>
                {activity.waitingCount} bài chờ chấm
              </ActionLink>
            )}
          </Standing>
        }
        actions={publish.buttons}
        notices={publish.notices}
        panes={panes}
        todos={
          publish.checking
            ? gaps.map(({ part, message }) => ({ pane: GAP_PARTS[part], message }))
            : []
        }
        errors={errors}
        save={activity.editable ? editor.save : null}
        frame={(body) => (
          <form {...editor.formProps}>
            <fieldset disabled={!activity.editable} className="min-w-0">
              {body}
            </fieldset>
          </form>
        )}
        ai={
          activity.editable ? (
            <AiDraft
              kind="scratch"
              title={content.title}
              about="Bản AI viết thay cho nội dung đang có."
              makes={["Mục tiêu", "Các bước", "Cách cho điểm"]}
              ideas={[
                "Trò chơi mèo hứng táo: mèo chạy bằng phím mũi tên, táo rơi từ trên xuống, có tính điểm.",
                "Truyện tranh động có hai nhân vật nói chuyện, đổi phông nền một lần.",
              ]}
              placeholder="Các em làm ra cái gì, đã học những khối lệnh nào."
              options={{ difficulty: content.difficulty }}
              onDraft={(draft) => {
                const { goal, steps, criteria } = content;
                edit(draft);
                panes.markAi(["gioi-thieu", "buoc", "diem"]);
                return {
                  text: `${draft.steps.length} bước và ${draft.criteria.length} tiêu chí. Làm thử trên Scratch theo các bước rồi bấm Lưu bài.`,
                  undo: () => {
                    editor.update(() => ({ goal, steps, criteria }));
                    panes.markAi([]);
                  },
                };
              }}
            />
          ) : null
        }
        preview={
          <StudentPreview title={content.title}>
            <div className="grid gap-6">
              <p className="whitespace-pre-line wrap-anywhere">
                {content.goal || "Chưa có mục tiêu"}
              </p>
              <StepStack steps={content.steps} />
              <div>
                <h3 className="mb-2 text-xl">Thầy cô sẽ xem</h3>
                <Criteria
                  criteria={content.criteria.map((c) => ({ ...c, points: Number(c.points) || 0 }))}
                />
              </div>
            </div>
          </StudentPreview>
        }
        parts={{
          "gioi-thieu": {
            label: "Giới thiệu",
            body: (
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
                  rows={3}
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
            ),
          },
          buoc: {
            label: "Các bước",
            count: content.steps.length,
            body: <Steps steps={content.steps} errors={errors} edit={edit} />,
          },
          diem: {
            label: "Cách cho điểm",
            count: content.criteria.length,
            body: <Rubric criteria={content.criteria} errors={errors} edit={edit} />,
          },
          "do-dung": {
            label: "Đồ dùng",
            optional: true,
            body: <Extras content={content} errors={errors} edit={edit} />,
          },
        }}
      />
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
      <ol className="grid gap-3">
        {steps.map((step, i) => (
          <li key={i} className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-start gap-2">
            <span aria-hidden="true" className="tq-so-de mt-1.5 justify-self-start">
              {i + 1}
            </span>
            <TextAreaField
              name={`steps.${i}`}
              label={`Bước ${i + 1}`}
              hideLabel
              placeholder={`Bước ${i + 1} làm gì?`}
              rows={1}
              maxLength={1000}
              className="tq-tu-gian"
              value={step}
              onChange={(e) => edit({ steps: steps.map((s, j) => (j === i ? e.target.value : s)) })}
              error={errors[`steps.${i}`]}
            />
            <div className="flex text-muc-nhat max-sm:col-start-2">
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
          </li>
        ))}
      </ol>
      {steps.length < MAX_STEPS && (
        <Button
          variant="secondary"
          className="gap-2 justify-self-start"
          onClick={() => edit({ steps: [...steps, ""] })}
        >
          <ActionIcon name="plus" />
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
      {criteria.length > 0 && <PointsBar total={TOTAL_POINTS - left} />}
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
      {criteria.length < MAX_CRITERIA && (
        <Button
          variant="secondary"
          className="gap-2 justify-self-start"
          onClick={() => edit({ criteria: [...criteria, { text: "", points: Math.max(1, left) }] })}
        >
          <ActionIcon name="plus" />
          Thêm tiêu chí
        </Button>
      )}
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
          icon="plus"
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
