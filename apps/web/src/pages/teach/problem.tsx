import {
  languageCodeSchema,
  MAX_GROUPS,
  MAX_SAMPLES,
  MAX_TESTS_PER_GROUP,
  problemGaps,
  type ProblemGap,
  type SaveProblemBody,
  saveProblemBodySchema,
  type TeacherProblem,
  TOTAL_POINTS,
} from "@thayquyt/contracts";
import { Button, Chips, IconButton, TextAreaField, TextField } from "@thayquyt/ui";
import { type ReactNode, useCallback, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { Band } from "../../band.tsx";
import { fieldErrors } from "../../lib/api.ts";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import { LANGUAGE_CODES, problemBank } from "../../lib/problems.ts";
import { useLeaveGuard } from "../../lib/use-leave-guard.tsx";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { StatementView } from "../practice/statement.tsx";
import { Launch, Track } from "./launch.tsx";
import type { Check } from "./readiness.ts";

export function TeachProblemPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => problemBank.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài tập">
      {(problem) => <Editor key={problem.id} initial={problem} />}
    </LoadView>
  );
}

const LIGHTS: Record<ProblemGap["part"], string> = {
  statement: "Đề bài",
  samples: "Ví dụ",
  languages: "Ngôn ngữ",
  tests: "Bộ test",
  points: "Đủ điểm",
};

function checksOf(problem: TeacherProblem): Check[] {
  const gaps = problemGaps(problem);
  return Object.entries(LIGHTS).map(([part, name]) => {
    const gap = gaps.find((g) => g.part === part);
    return { name, ok: !gap, todo: gap?.message ?? "" };
  });
}

type Group = SaveProblemBody["groups"][number];
type Sample = SaveProblemBody["statement"]["samples"][number];
type Errors = Record<string, string>;

const replaceAt = <T,>(list: T[], index: number, change: Partial<T>) =>
  list.map((item, i) => (i === index ? { ...item, ...change } : item));
const removeAt = <T,>(list: T[], index: number) => list.filter((_, i) => i !== index);

function Editor({ initial }: { initial: TeacherProblem }) {
  const [problem, setProblem] = useState(initial);
  /** Nội dung đang sửa; null khi mọi thứ đã lưu. */
  const [draft, setDraft] = useState<SaveProblemBody | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const { busy, failure, run } = useTask();
  const form = useRef<HTMLFormElement>(null);
  const leaveDialog = useLeaveGuard(draft !== null);
  const content: SaveProblemBody = draft ?? problem;
  const { statement, groups } = content;

  const edit = (change: Partial<SaveProblemBody>) => setDraft({ ...content, ...change });
  const editStatement = (change: Partial<typeof statement>) =>
    edit({ statement: { ...statement, ...change } });

  async function save() {
    if (!draft || busy) return;
    const parsed = saveProblemBodySchema.safeParse(draft);
    if (!parsed.success) {
      const next = fieldErrors(
        parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      );
      setErrors(next);
      const first = [...(form.current?.elements ?? [])].find(
        (el) => (el.getAttribute("name") ?? "") in next,
      );
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    setErrors({});
    await run(async () => {
      setProblem(await problemBank.save(problem.id, parsed.data));
      // Người soạn có thể đã gõ tiếp trong lúc chờ; phần đó vẫn là chưa lưu.
      setDraft((now) => (now === draft ? null : now));
    });
  }

  return (
    <>
      <title>{`${problem.title} - Soạn bài tập`}</title>
      {leaveDialog}
      <Band className="pt-4 pb-10">
        <Link to="/soan/bai-tap" className="inline-flex min-h-11 items-center">
          Xưởng bài tập
        </Link>
        <h1 className="mt-2 text-4xl wrap-anywhere">{problem.title}</h1>
        <Track status={problem.status} liveVersion={problem.liveVersion} />
        <Launch
          status={problem.status}
          actions={problem.actions}
          reviewNote={problem.reviewNote}
          checks={checksOf(problem)}
          unsaved={draft ? "Lưu bài trước rồi mới gửi đi được." : undefined}
          ready="Đèn xanh hết. Bài sẵn sàng cho học sinh làm."
          archive={{
            title: `Cất bài "${problem.title}"?`,
            text:
              problem.liveVersion === null
                ? "Bài rời khỏi danh sách đang soạn. Bạn lấy ra soạn tiếp được."
                : "Học sinh sẽ không mở được bài này nữa. Bạn lấy ra soạn tiếp được.",
          }}
          send={async (action, note) =>
            setProblem(await problemBank.transition(problem.id, action, note))
          }
        >
          {problem.liveVersion !== null && (
            <p>
              <Link to={`/luyen-tap/${problem.slug}`}>Xem trang học sinh thấy</Link>
            </p>
          )}
        </Launch>
      </Band>
      <div className="grid gap-x-12 gap-y-12 lg:grid-cols-2">
        <form
          ref={form}
          noValidate
          className="min-w-0"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
              e.preventDefault();
              void save();
            }
          }}
        >
          {problem.editable && (
            <div className="sticky top-0 z-10 flex flex-wrap items-center gap-x-5 border-b-4 border-muc bg-nen py-2">
              <Button type="submit" variant="secondary" disabled={!draft || busy}>
                {busy ? "Đang lưu" : "Lưu bài"}
              </Button>
              <p role="status">
                {Object.keys(errors).length > 0 ? "Có ô cần sửa" : draft ? "Chưa lưu" : "Đã lưu"}
              </p>
              <TaskFailure failure={failure} />
            </div>
          )}
          {/* Không khoá ô trong lúc lưu, để người soạn gõ tiếp được. */}
          <fieldset disabled={!problem.editable} className="grid min-w-0 gap-10 pt-6">
            <Part title="Đề bài">
              <TextField
                name="title"
                label="Tên bài"
                maxLength={120}
                value={content.title}
                onChange={(e) => edit({ title: e.target.value })}
                error={errors.title}
              />
              {(
                [
                  ["story", "Đề", 5, 10_000, "Kể câu chuyện và nói rõ cần tính gì."],
                  ["inputFormat", "Dữ liệu vào", 2, 2000, "Ví dụ: Một dòng gồm hai số a và b."],
                  ["outputFormat", "Kết quả", 2, 2000, "Ví dụ: In ra tổng của a và b."],
                  ["constraints", "Ràng buộc", 2, 2000, "Có thể bỏ trống. Ví dụ: 1 ≤ a, b ≤ 1000."],
                ] as const
              ).map(([name, label, rows, max, hint]) => (
                <TextAreaField
                  key={name}
                  name={`statement.${name}`}
                  label={label}
                  hint={hint}
                  rows={rows}
                  maxLength={max}
                  className="tq-tu-gian tq-doc text-[1.0625rem] leading-relaxed"
                  value={statement[name]}
                  onChange={(e) => editStatement({ [name]: e.target.value })}
                  error={errors[`statement.${name}`]}
                />
              ))}
            </Part>
            <Samples
              samples={statement.samples}
              errors={errors}
              onChange={(samples) => editStatement({ samples })}
            />
            <Groups groups={groups} errors={errors} onChange={(next) => edit({ groups: next })} />
            <Settings content={content} errors={errors} onChange={edit} />
          </fieldset>
        </form>
        <section
          aria-labelledby="xem-thu"
          tabIndex={0}
          className="min-w-0 self-start pr-2 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto"
        >
          <p id="xem-thu" className="border-b-4 border-muc py-3 text-muc-nhat">
            Học sinh sẽ thấy
          </p>
          <h2 className="my-5 text-3xl wrap-anywhere">{content.title || "Chưa có tên"}</h2>
          <StatementView
            statement={statement}
            scoring={groups.map((g) => ({ name: g.name, points: Number(g.points) || 0 }))}
          />
        </section>
      </div>
    </>
  );
}

function Part({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid min-w-0 gap-5">
      <div>
        <h2 className="text-2xl">{title}</h2>
        {note && <p className="mt-1 text-muc-nhat">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** Hai ô dữ liệu của một test. Khoảng trắng là dữ liệu nên dùng chữ code. */
function Pair({
  path,
  test,
  errors,
  onChange,
}: {
  path: string;
  test: { input: string; output: string };
  errors: Errors;
  onChange: (change: { input?: string; output?: string }) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(["input", "output"] as const).map((side) => (
        <TextAreaField
          key={side}
          name={`${path}.${side}`}
          label={side === "input" ? "Vào" : "Ra"}
          rows={2}
          wrap="off"
          spellCheck={false}
          className="tq-tu-gian font-ma max-h-60 text-[0.9375rem]"
          value={test[side]}
          onChange={(e) => onChange({ [side]: e.target.value })}
          error={errors[`${path}.${side}`]}
        />
      ))}
    </div>
  );
}

function Samples({
  samples,
  errors,
  onChange,
}: {
  samples: Sample[];
  errors: Errors;
  onChange: (samples: Sample[]) => void;
}) {
  return (
    <Part title="Ví dụ" note="Học sinh đọc được các ví dụ này. Chúng không tính điểm.">
      {samples.map((sample, i) => (
        <fieldset key={i} className="tq-khung grid min-w-0 gap-4 p-4">
          <legend className="sr-only">Ví dụ {i + 1}</legend>
          <div className="flex items-center justify-between">
            <span aria-hidden="true">Ví dụ {i + 1}</span>
            <IconButton
              icon="trash"
              label={`Bỏ ví dụ ${i + 1}`}
              onClick={() => onChange(removeAt(samples, i))}
            />
          </div>
          <Pair
            path={`statement.samples.${i}`}
            test={sample}
            errors={errors}
            onChange={(change) => onChange(replaceAt(samples, i, change))}
          />
          <TextAreaField
            name={`statement.samples.${i}.note`}
            label="Giải thích"
            hint="Có thể bỏ trống."
            rows={1}
            maxLength={1000}
            className="tq-tu-gian"
            value={sample.note}
            onChange={(e) => onChange(replaceAt(samples, i, { note: e.target.value }))}
            error={errors[`statement.samples.${i}.note`]}
          />
        </fieldset>
      ))}
      {samples.length < MAX_SAMPLES && (
        <Button
          variant="secondary"
          className="justify-self-start"
          onClick={() => onChange([...samples, { input: "", output: "", note: "" }])}
        >
          Thêm ví dụ
        </Button>
      )}
    </Part>
  );
}

function Groups({
  groups,
  errors,
  onChange,
}: {
  groups: Group[];
  errors: Errors;
  onChange: (groups: Group[]) => void;
}) {
  const total = groups.reduce((sum, g) => sum + (Number(g.points) || 0), 0);
  const left = TOTAL_POINTS - total;
  return (
    <Part
      title="Bộ test"
      note="Học sinh chỉ thấy tên nhóm và số điểm. Đúng hết test trong nhóm mới được điểm nhóm đó."
    >
      {groups.map((group, g) => {
        const setTests = (tests: Group["tests"]) => onChange(replaceAt(groups, g, { tests }));
        return (
          <fieldset key={g} className="tq-khung grid min-w-0 gap-4 p-4">
            <legend className="sr-only">Nhóm {g + 1}</legend>
            <div className="grid grid-cols-[minmax(0,1fr)_5.5rem_auto] items-start gap-3">
              <TextField
                name={`groups.${g}.name`}
                label="Tên nhóm"
                maxLength={100}
                value={group.name}
                onChange={(e) => onChange(replaceAt(groups, g, { name: e.target.value }))}
                error={errors[`groups.${g}.name`]}
              />
              <TextField
                name={`groups.${g}.points`}
                label="Điểm"
                inputMode="numeric"
                value={String(group.points)}
                onChange={(e) => onChange(replaceAt(groups, g, { points: e.target.value }))}
                error={errors[`groups.${g}.points`]}
              />
              <IconButton
                icon="trash"
                label={`Bỏ nhóm ${group.name || g + 1}`}
                onClick={() => onChange(removeAt(groups, g))}
              />
            </div>
            <ol className="grid gap-4">
              {group.tests.map((test, t) => (
                <li key={t} className="border-t-3 border-ke pt-2">
                  <div className="flex items-center justify-between">
                    <span>Test {t + 1}</span>
                    <IconButton
                      icon="trash"
                      label={`Bỏ test ${t + 1}`}
                      onClick={() => setTests(removeAt(group.tests, t))}
                    />
                  </div>
                  <Pair
                    path={`groups.${g}.tests.${t}`}
                    test={test}
                    errors={errors}
                    onChange={(change) => setTests(replaceAt(group.tests, t, change))}
                  />
                </li>
              ))}
            </ol>
            {group.tests.length < MAX_TESTS_PER_GROUP && (
              <Button
                variant="secondary"
                className="justify-self-start"
                onClick={() => setTests([...group.tests, { input: "", output: "" }])}
              >
                Thêm test
              </Button>
            )}
          </fieldset>
        );
      })}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {groups.length < MAX_GROUPS && (
          <Button
            variant="secondary"
            onClick={() =>
              onChange([
                ...groups,
                {
                  name: `Phần ${groups.length + 1}`,
                  points: Math.max(1, left),
                  tests: [{ input: "", output: "" }],
                },
              ])
            }
          >
            Thêm nhóm
          </Button>
        )}
        {groups.length > 0 && (
          <p>
            Tổng {total} trên {TOTAL_POINTS} điểm.
            {left !== 0 && ` ${left > 0 ? `Còn thiếu ${left}` : `Dư ${-left}`}.`}
          </p>
        )}
      </div>
      {errors.groups && <p className="text-but-do">{errors.groups}</p>}
    </Part>
  );
}

function Settings({
  content,
  errors,
  onChange,
}: {
  content: SaveProblemBody;
  errors: Errors;
  onChange: (change: Partial<SaveProblemBody>) => void;
}) {
  const { languages } = content;
  return (
    <Part title="Luật chấm">
      <Chips
        name="difficulty"
        legend="Độ khó"
        options={options(DIFFICULTIES)}
        value={content.difficulty}
        onChange={(difficulty) =>
          onChange({ difficulty: difficulty as SaveProblemBody["difficulty"] })
        }
      />
      <fieldset className="min-w-0">
        <legend className="mb-1">Ngôn ngữ được dùng</legend>
        <div className="flex flex-wrap gap-2">
          {languageCodeSchema.options.map((code) => (
            <label key={code} className="tq-chip">
              <input
                type="checkbox"
                className="sr-only"
                checked={languages.includes(code)}
                onChange={(e) =>
                  onChange({
                    // Giữ thứ tự cố định, không theo thứ tự bấm.
                    languages: languageCodeSchema.options.filter((c) =>
                      c === code ? e.target.checked : languages.includes(c),
                    ),
                  })
                }
              />
              {LANGUAGE_CODES[code]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <TextField
          name="timeLimitMs"
          label="Thời gian mỗi test (ms)"
          inputMode="numeric"
          hint="1000 ms là 1 giây."
          value={String(content.timeLimitMs)}
          onChange={(e) => onChange({ timeLimitMs: e.target.value })}
          error={errors.timeLimitMs}
        />
        <TextField
          name="memoryLimitMb"
          label="Bộ nhớ (MB)"
          inputMode="numeric"
          value={String(content.memoryLimitMb)}
          onChange={(e) => onChange({ memoryLimitMb: e.target.value })}
          error={errors.memoryLimitMb}
        />
      </div>
    </Part>
  );
}
