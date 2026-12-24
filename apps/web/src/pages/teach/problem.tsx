import {
  type Checker,
  type LanguageCode,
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
import {
  Button,
  Chips,
  CodeEditor,
  IconButton,
  SelectField,
  TextAreaField,
  TextField,
} from "@thayquyt/ui";
import { type ReactNode, useCallback, useState } from "react";
import { Link, useParams } from "react-router";
import { DeskHead } from "../../page-head.tsx";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import {
  CHECKERS,
  FILE_NAMES,
  LANGUAGE_CODES,
  problemBank,
  tolerance,
} from "../../lib/problems.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { SolutionView } from "../practice/solution.tsx";
import { StatementView } from "../practice/statement.tsx";
import { AiDraft } from "./ai-draft.tsx";
import { Launch, Track } from "./launch.tsx";
import type { Check } from "./readiness.ts";
import { TestPackBox } from "./test-pack.tsx";
import {
  type Errors,
  Part,
  removeAt,
  replaceAt,
  StudentPreview,
  useEditor,
} from "./use-editor.tsx";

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
function Editor({ initial }: { initial: TeacherProblem }) {
  const editor = useEditor<TeacherProblem, SaveProblemBody, typeof saveProblemBodySchema>({
    initial,
    schema: saveProblemBodySchema,
    send: (content) => problemBank.save(initial.id, content),
  });
  const { item: problem, content, errors, edit } = editor;
  const { statement, groups } = content;
  const editStatement = (change: Partial<typeof statement>) =>
    edit({ statement: { ...statement, ...change } });
  const [language, setLanguage] = useState<LanguageCode>("cpp17");

  return (
    <>
      <title>{`${problem.title} - Soạn bài tập`}</title>
      {editor.leaveDialog}
      <DeskHead
        title={problem.title}
        back={{ to: "/soan/bai-tap", label: "Xưởng bài tập" }}
        lead={<Track status={problem.status} liveVersion={problem.liveVersion} />}
      />
      <Launch
        status={problem.status}
        actions={problem.actions}
        reviewNote={problem.reviewNote}
        checks={checksOf(problem)}
        unsaved={editor.unsaved ? "Lưu bài trước rồi mới gửi đi được." : undefined}
        ready="Đèn xanh hết. Bài sẵn sàng cho học sinh làm."
        archive={{
          title: `Cất bài "${problem.title}"?`,
          text:
            problem.liveVersion === null
              ? "Bài rời khỏi danh sách đang soạn. Bạn lấy ra soạn tiếp được."
              : "Học sinh sẽ không mở được bài này nữa. Bạn lấy ra soạn tiếp được.",
        }}
        send={async (action, note) =>
          editor.setItem(await problemBank.transition(problem.id, action, note))
        }
      >
        {problem.liveVersion !== null && (
          <p>
            <Link to={`/luyen-tap/${problem.slug}`}>Xem trang học sinh thấy</Link>
            {", "}
            <Link to={`/bai-nop?problem=${problem.slug}`}>xem các bài đã nộp</Link>
          </p>
        )}
      </Launch>
      {problem.editable && (
        <AiDraft
          kind="problem"
          title={content.title}
          about="AI viết đề, ví dụ, bộ test và lời giải mẫu, thay cho nội dung đang có. Đáp án của test lấy từ máy chấm chạy lời giải mẫu."
          placeholder="Cho dãy n số nguyên, đếm số cặp kề nhau có tổng chẵn. Các em đã học vòng lặp và mảng. Nhóm cuối cần n tới 100."
          options={{ difficulty: content.difficulty, language }}
          onDraft={({ statement: next, solution, groups: tests, ran, warnings }) => {
            const before = { statement, solution: content.solution, groups };
            edit({ statement: next, solution, groups: tests });
            const count = tests.reduce((sum, g) => sum + g.tests.length, 0);
            return {
              text: ran
                ? `Đã điền đề, ${tests.length} nhóm với ${count} test và lời giải mẫu. Mọi đáp án là kết quả chạy thật của lời giải mẫu. Đọc lại đề và lời giải rồi bấm Lưu bài. Test AI soạn đều nhỏ, bài cần đo tốc độ thì thêm test lớn.`
                : `Đã điền đề và ${tests.length} nhóm với ${count} test. Chưa kiểm được hết đáp án, xem các dòng dưới đây trước khi lưu.`,
              warnings,
              undo: () => editor.update(() => before),
            };
          }}
        >
          <Chips
            name="ai-language"
            legend="Lời giải mẫu viết bằng"
            options={[
              { value: "cpp17", label: "C++" },
              { value: "python3", label: "Python" },
            ]}
            value={language}
            onChange={(v) => setLanguage(v as LanguageCode)}
          />
        </AiDraft>
      )}
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <form {...editor.formProps} className="min-w-0">
          {problem.editable && editor.saveBar}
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
            <Groups groups={groups} errors={errors} onChange={(next) => edit({ groups: next })}>
              <TestPackBox
                slug={problem.slug}
                groups={groups}
                samples={statement.samples}
                onUse={(pack) =>
                  edit({
                    groups: pack.groups,
                    ...(pack.samples.length > 0 && {
                      statement: { ...statement, samples: pack.samples },
                    }),
                  })
                }
              />
            </Groups>
            <Settings content={content} errors={errors} onChange={edit} />
            <SolutionPart
              solution={content.solution}
              errors={errors}
              onChange={(change) => edit({ solution: { ...content.solution, ...change } })}
            />
          </fieldset>
        </form>
        <StudentPreview title={content.title}>
          <StatementView
            statement={statement}
            checker={{ ...content.checker, digits: Number(content.checker.digits) }}
            scoring={groups.map((g) => ({ name: g.name, points: Number(g.points) || 0 }))}
          />
          {Object.values(content.solution).some((part) => part.trim() !== "") && (
            <section className="mt-8 border-t border-ke pt-6">
              <h2 className="mb-2 text-xl">Lời giải</h2>
              <SolutionView solution={content.solution} />
            </section>
          )}
        </StudentPreview>
      </div>
    </>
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
  children,
}: {
  groups: Group[];
  errors: Errors;
  onChange: (groups: Group[]) => void;
  /** Hộp nhập từ tệp zip, đứng trên các nhóm. */
  children: ReactNode;
}) {
  const total = groups.reduce((sum, g) => sum + (Number(g.points) || 0), 0);
  const left = TOTAL_POINTS - total;
  return (
    <Part
      title="Bộ test"
      note="Học sinh chỉ thấy tên nhóm và số điểm. Đúng hết test trong nhóm mới được điểm nhóm đó."
    >
      {children}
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
                <li key={t} className="border-t border-ke pt-2">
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
  const { languages, checker } = content;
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
      <div className="grid gap-3">
        <Chips
          name="checker"
          legend="Cách so đáp án"
          options={Object.entries(CHECKERS).map(([value, { name }]) => ({ value, label: name }))}
          value={checker.mode}
          onChange={(mode) => onChange({ checker: { ...checker, mode: mode as Checker["mode"] } })}
        />
        <p className="text-sm text-muc-nhat">{CHECKERS[checker.mode].hint}</p>
        {checker.mode === "real" && (
          <div className="sm:max-w-60">
            <SelectField
              name="checker.digits"
              label="Được lệch tối đa"
              value={String(checker.digits)}
              onChange={(e) => onChange({ checker: { ...checker, digits: e.target.value } })}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digits) => (
                <option key={digits} value={digits}>
                  {tolerance(digits)}
                </option>
              ))}
            </SelectField>
          </div>
        )}
      </div>
    </Part>
  );
}

function SolutionPart({
  solution,
  errors,
  onChange,
}: {
  solution: SaveProblemBody["solution"];
  errors: Errors;
  onChange: (change: Partial<SaveProblemBody["solution"]>) => void;
}) {
  return (
    <Part
      title="Lời giải"
      note="Không bắt buộc. Học sinh xem được khi đã giải đúng, hoặc khi bài giao hết hạn và không nhận nộp muộn."
    >
      <TextAreaField
        name="solution.text"
        label="Cách làm"
        hint="Nói ý chính trước, rồi mới tới từng bước."
        rows={4}
        maxLength={10_000}
        className="tq-tu-gian tq-doc text-[1.0625rem] leading-relaxed"
        value={solution.text}
        onChange={(e) => onChange({ text: e.target.value })}
        error={errors["solution.text"]}
      />
      {languageCodeSchema.options.map((code) => (
        <div key={code} className="min-w-0">
          <p className="mb-1">Code mẫu {LANGUAGE_CODES[code]}</p>
          <div className="tq-dem tq-khung">
            <CodeEditor
              label={`Code mẫu ${LANGUAGE_CODES[code]}, tệp ${FILE_NAMES[code]}`}
              name={`solution.${code}`}
              value={solution[code]}
              onChange={(e) => onChange({ [code]: e.target.value })}
            />
          </div>
          {errors[`solution.${code}`] && (
            <p className="mt-1 text-sm text-but-do">{errors[`solution.${code}`]}</p>
          )}
        </div>
      ))}
    </Part>
  );
}
