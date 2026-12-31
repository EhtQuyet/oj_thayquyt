import {
  type Checker,
  type CodeLanguage,
  codeLanguageSchema,
  languageCodeSchema,
  MAX_GROUPS,
  MAX_SAMPLES,
  MAX_TESTS_PER_GROUP,
  MAX_TOPICS,
  MAX_VIDEOS,
  problemGaps,
  type ProblemGap,
  type ReviewVideo,
  type SaveProblemBody,
  type ScratchAsk,
  saveProblemBodySchema,
  type TeacherProblem,
  topicSchema,
  TOTAL_POINTS,
} from "@thayquyt/contracts";
import {
  ActionIcon,
  Button,
  Chips,
  CodeEditor,
  IconButton,
  SelectField,
  TextAreaField,
  TextField,
} from "@thayquyt/ui";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { useParams } from "react-router";
import { DIFFICULTIES, options } from "../../lib/course-labels.ts";
import {
  CHECKERS,
  FILE_NAMES,
  LANGUAGE_CODES,
  problemBank,
  tolerance,
  TOPICS,
} from "../../lib/problems.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { SolutionView } from "../practice/solution.tsx";
import { StatementView } from "../practice/statement.tsx";
import { VideoList } from "../../video.tsx";
import { AiDraft } from "./ai-draft.tsx";
import { Standing, usePublish } from "./launch.tsx";
import { TestPackBox } from "./test-pack.tsx";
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

type Section = "de" | "vi-du" | "test" | "luat" | "video" | "loi-giai";
const FIELDS: Record<Section, string[]> = {
  de: [
    "title",
    ...["story", "inputFormat", "outputFormat", "constraints"].map((n) => `statement.${n}`),
  ],
  "vi-du": ["statement.samples"],
  test: ["groups"],
  luat: ["difficulty", "topics", "languages", "timeLimitMs", "memoryLimitMb", "checker"],
  video: ["statement.videos"],
  "loi-giai": ["solution"],
};
const GAP_PARTS: Record<ProblemGap["part"], Section> = {
  statement: "de",
  samples: "vi-du",
  languages: "luat",
  tests: "test",
  points: "test",
};

type Group = SaveProblemBody["groups"][number];
type Sample = SaveProblemBody["statement"]["samples"][number];
function Editor({ initial }: { initial: TeacherProblem }) {
  const panes = usePanes<Section>(FIELDS, "de");
  const editor = useEditor<TeacherProblem, SaveProblemBody, typeof saveProblemBodySchema>({
    initial,
    schema: saveProblemBodySchema,
    send: async (content) => {
      const next = await problemBank.save(initial.id, content);
      panes.markAi([]);
      return next;
    },
    onInvalid: panes.reveal,
  });
  const { item: problem, content, errors, edit } = editor;
  const { statement, groups, solution } = content;
  const editStatement = (change: Partial<typeof statement>) =>
    edit({ statement: { ...statement, ...change } });
  const [language, setLanguage] = useState<CodeLanguage>("cpp17");
  const videos = statement.videos ?? [];
  const [watching, setWatching] = useState<number | null>(null);
  const publish = usePublish({
    status: problem.status,
    actions: problem.actions,
    reviewNote: problem.reviewNote,
    unsaved: editor.unsaved,
    archive: {
      title: `Cất bài "${problem.title}"?`,
      text:
        problem.liveVersion === null
          ? "Bài rời khỏi danh sách đang soạn. Bạn lấy ra soạn tiếp được."
          : "Học sinh sẽ không mở được bài này nữa. Bạn lấy ra soạn tiếp được.",
    },
    send: async (action, note) =>
      editor.setItem(await problemBank.transition(problem.id, action, note)),
  });
  // Đọc theo bản đang gõ; bản đang gõ có ô sai thì tạm theo bản đã lưu.
  const gaps = useMemo(
    () => problemGaps(saveProblemBodySchema.safeParse(content).data ?? problem),
    [content, problem],
  );

  return (
    <>
      <title>{`${problem.title} - Soạn bài tập`}</title>
      {editor.leaveDialog}
      <Workbench
        title={problem.title}
        back={{ to: "/soan/bai-tap", label: "Xưởng bài tập" }}
        lead={
          <Standing status={problem.status} liveVersion={problem.liveVersion}>
            {problem.liveVersion !== null && (
              <>
                <ActionLink icon="code" small to={`/tin-hoc/luyen-tap/${problem.slug}`}>
                  Xem trang học sinh thấy
                </ActionLink>
                <ActionLink icon="bolt" small to={`/tin-hoc/bai-nop?problem=${problem.slug}`}>
                  Các bài đã nộp
                </ActionLink>
              </>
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
        save={problem.editable ? editor.save : null}
        ai={
          problem.editable ? (
            <AiDraft
              kind="problem"
              title={content.title}
              about="Bản AI viết thay cho nội dung đang có. Đáp án của test là kết quả máy chấm chạy lời giải mẫu."
              makes={["Đề bài", "Ví dụ", "Bộ test", "Lời giải mẫu"]}
              ideas={[
                "Đếm số cặp kề nhau có tổng chẵn trong dãy n số. Các em đã học vòng lặp và mảng.",
                "Bài về chuỗi: đếm số từ trong một câu, có trường hợp nhiều dấu cách liền nhau.",
              ]}
              placeholder="Bài nói về gì, các em đã học tới đâu, giới hạn n lớn cỡ nào."
              options={{ difficulty: content.difficulty, language }}
              onDraft={({ statement: next, solution: answer, groups: tests, ran, warnings }) => {
                const before = { statement, solution, groups };
                // AI không soạn video, nên giữ các video đang gắn.
                edit({
                  statement: { ...next, videos: statement.videos },
                  solution: { ...answer, video: solution.video },
                  groups: tests,
                });
                panes.markAi(["de", "vi-du", "test", "loi-giai"]);
                const count = tests.reduce((sum, g) => sum + g.tests.length, 0);
                return {
                  text: ran
                    ? `${tests.length} nhóm với ${count} test, đáp án đều là kết quả chạy thật. Đọc lại đề và lời giải rồi bấm Lưu bài. Test AI soạn đều nhỏ, bài cần đo tốc độ thì thêm test lớn.`
                    : `${tests.length} nhóm với ${count} test. Chưa kiểm được hết đáp án, xem các dòng dưới đây trước khi lưu.`,
                  warnings,
                  undo: () => {
                    editor.update(() => before);
                    panes.markAi([]);
                  },
                };
              }}
            >
              <Chips
                name="ai-language"
                legend="Lời giải mẫu"
                options={[
                  { value: "cpp17", label: "C++" },
                  { value: "python3", label: "Python" },
                ]}
                value={language}
                onChange={(v) => setLanguage(v as CodeLanguage)}
              />
            </AiDraft>
          ) : null
        }
        preview={
          <StudentPreview title={content.title}>
            <StatementView
              statement={statement}
              checker={{ ...content.checker, digits: Number(content.checker.digits) }}
              scoring={groups.map((g) => ({ name: g.name, points: Number(g.points) || 0 }))}
            />
            {videos.length > 0 && (
              <section className="mt-8 border-t border-ke pt-6">
                <h2 className="mb-3 text-xl">Video ôn lại</h2>
                <VideoList videos={videos} watching={watching} onWatch={setWatching} />
              </section>
            )}
            {Object.values(solution).some((part) => part?.trim()) && (
              <section className="mt-8 border-t border-ke pt-6">
                <h2 className="mb-2 text-xl">Lời giải</h2>
                <SolutionView solution={solution} />
              </section>
            )}
          </StudentPreview>
        }
        // Không khoá ô trong lúc lưu, để người soạn gõ tiếp được.
        frame={(body) => (
          <form {...editor.formProps}>
            <fieldset disabled={!problem.editable} className="min-w-0">
              {body}
            </fieldset>
          </form>
        )}
        parts={{
          de: {
            label: "Đề bài",
            body: (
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
                    ["story", "Đề", 6, 10_000, "Kể câu chuyện và nói rõ cần tính gì."],
                    ["inputFormat", "Dữ liệu vào", 2, 2000, "Ví dụ: Một dòng gồm hai số a và b."],
                    ["outputFormat", "Kết quả", 2, 2000, "Ví dụ: In ra tổng của a và b."],
                    ["constraints", "Ràng buộc", 2, 2000, "Có thể bỏ trống. Ví dụ: 1 ≤ a ≤ 1000."],
                  ] as const
                ).map(([name, label, rows, max, hint]) => (
                  <TextAreaField
                    key={name}
                    name={`statement.${name}`}
                    label={label}
                    placeholder={hint}
                    rows={rows}
                    maxLength={max}
                    className="tq-tu-gian leading-relaxed"
                    value={statement[name]}
                    onChange={(e) => editStatement({ [name]: e.target.value })}
                    error={errors[`statement.${name}`]}
                  />
                ))}
              </Part>
            ),
          },
          "vi-du": {
            label: "Ví dụ",
            count: statement.samples.length,
            body: (
              <Samples
                samples={statement.samples}
                errors={errors}
                onChange={(samples) => editStatement({ samples })}
              />
            ),
          },
          test: {
            label: "Bộ test",
            count: groups.reduce((sum, g) => sum + g.tests.length, 0),
            body: (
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
            ),
          },
          luat: {
            label: "Luật chấm",
            body: <Settings content={content} errors={errors} onChange={edit} />,
          },
          video: {
            label: "Video",
            count: videos.length,
            optional: true,
            body: (
              <Videos
                videos={videos}
                errors={errors}
                onChange={(next) => editStatement({ videos: next })}
              />
            ),
          },
          "loi-giai": {
            label: "Lời giải",
            optional: true,
            body: (
              <SolutionPart
                solution={solution}
                errors={errors}
                onChange={(change) => edit({ solution: { ...solution, ...change } })}
              />
            ),
          },
        }}
      />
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
  return (["input", "output"] as const).map((side) => (
    <TextAreaField
      key={side}
      name={`${path}.${side}`}
      label={side === "input" ? "Vào" : "Ra"}
      hideLabel
      placeholder={side === "input" ? "Vào" : "Ra"}
      rows={1}
      wrap="off"
      spellCheck={false}
      className="tq-tu-gian font-ma max-h-60 text-[0.9375rem]"
      value={test[side]}
      onChange={(e) => onChange({ [side]: e.target.value })}
      error={errors[`${path}.${side}`]}
    />
  ));
}
/** Tên hai cột, chỉ ghi một lần ở đầu bảng. */
const PairHead = ({ first }: { first: string }) => (
  <div aria-hidden="true" className="tq-cap tq-cap-dau">
    <span>{first}</span>
    <span>Vào</span>
    <span>Ra</span>
  </div>
);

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
      {samples.length > 0 && (
        <div>
          <PairHead first="Số" />
          {samples.map((sample, i) => (
            <fieldset key={i} className="tq-cap">
              <legend className="sr-only">Ví dụ {i + 1}</legend>
              <span aria-hidden="true">{i + 1}</span>
              <Pair
                path={`statement.samples.${i}`}
                test={sample}
                errors={errors}
                onChange={(change) => onChange(replaceAt(samples, i, change))}
              />
              <IconButton
                icon="trash"
                label={`Bỏ ví dụ ${i + 1}`}
                onClick={() => onChange(removeAt(samples, i))}
              />
              <div className="tq-cap-duoi">
                <TextAreaField
                  name={`statement.samples.${i}.note`}
                  label={`Giải thích ví dụ ${i + 1}`}
                  hideLabel
                  placeholder="Giải thích, có thể bỏ trống"
                  rows={1}
                  maxLength={1000}
                  className="tq-tu-gian"
                  value={sample.note}
                  onChange={(e) => onChange(replaceAt(samples, i, { note: e.target.value }))}
                  error={errors[`statement.samples.${i}.note`]}
                />
              </div>
            </fieldset>
          ))}
        </div>
      )}
      {samples.length < MAX_SAMPLES && (
        <Button
          variant="secondary"
          className="gap-2 justify-self-start"
          onClick={() => onChange([...samples, { input: "", output: "", note: "" }])}
        >
          <ActionIcon name="plus" />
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
      {groups.length > 0 && <PointsBar total={total} />}
      {errors.groups && <p className="text-but-do">{errors.groups}</p>}
      {groups.map((group, g) => {
        const setTests = (tests: Group["tests"]) => onChange(replaceAt(groups, g, { tests }));
        return (
          <fieldset key={g} className="tq-khung min-w-0">
            <legend className="sr-only">Nhóm {g + 1}</legend>
            <div className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-end gap-3 bg-nen p-3">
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
            <div className="p-3">
              {group.tests.length > 0 && <PairHead first="Test" />}
              <ol>
                {group.tests.map((test, t) => (
                  <li key={t} className="tq-cap">
                    <span aria-label={`Test ${t + 1}`}>{t + 1}</span>
                    <Pair
                      path={`groups.${g}.tests.${t}`}
                      test={test}
                      errors={errors}
                      onChange={(change) => setTests(replaceAt(group.tests, t, change))}
                    />
                    <IconButton
                      icon="trash"
                      label={`Bỏ test ${t + 1}`}
                      onClick={() => setTests(removeAt(group.tests, t))}
                    />
                  </li>
                ))}
              </ol>
              {group.tests.length < MAX_TESTS_PER_GROUP && (
                <button
                  type="button"
                  className="tq-them"
                  onClick={() => setTests([...group.tests, { input: "", output: "" }])}
                >
                  <ActionIcon name="plus" />
                  Thêm test
                </button>
              )}
            </div>
          </fieldset>
        );
      })}
      {groups.length < MAX_GROUPS && (
        <Button
          variant="secondary"
          className="gap-2 justify-self-start"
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
          <ActionIcon name="plus" />
          Thêm nhóm
        </Button>
      )}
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
  const { languages, checker, topics, statement } = content;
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
        <legend className="mb-1">Chủ đề</legend>
        <div className="flex flex-wrap gap-2">
          {topicSchema.options.map((code) => {
            const on = topics.includes(code);
            return (
              <label key={code} className="tq-chip">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  disabled={!on && topics.length >= MAX_TOPICS}
                  onChange={(e) =>
                    onChange({
                      topics: topicSchema.options.filter((c) =>
                        c === code ? e.target.checked : topics.includes(c),
                      ),
                    })
                  }
                />
                {TOPICS[code]}
              </label>
            );
          })}
        </div>
        <p className="mt-1.5 text-sm text-muc-nhat">
          {topics.length === 0
            ? `Chọn tối đa ${MAX_TOPICS}. Bài chưa có chủ đề thì không nằm trong lộ trình luyện tập.`
            : `Đã chọn ${topics.length} trên ${MAX_TOPICS}. Học sinh thấy chủ đề trong danh sách luyện tập.`}
        </p>
        {errors.topics && <p className="text-sm text-but-do">{errors.topics}</p>}
      </fieldset>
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
      {languages.includes("scratch3") && (
        <div className="grid gap-3">
          <Chips
            name="scratch-ask"
            legend="Mỗi lần dự án Scratch hỏi thì nhận"
            options={[
              { value: "word", label: "Một số hoặc một từ" },
              { value: "line", label: "Nguyên một dòng" },
            ]}
            value={statement.scratchAsk ?? "word"}
            onChange={(ask) =>
              onChange({ statement: { ...statement, scratchAsk: ask as ScratchAsk } })
            }
          />
          <p className="text-sm text-muc-nhat">
            Học sinh nộp tệp .sb3. Máy đưa dữ liệu vào qua khối hỏi, lấy kết quả từ khối nói hoặc
            danh sách tên ket qua, rồi so với cùng bộ test. Bài đọc cả câu có dấu cách thì chọn
            nguyên một dòng. Trò chơi, hoạt hình thì ra ở mục Bài Scratch để chấm theo tiêu chí.
          </p>
        </div>
      )}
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

function Videos({
  videos,
  errors,
  onChange,
}: {
  videos: ReviewVideo[];
  errors: Errors;
  onChange: (videos: ReviewVideo[]) => void;
}) {
  return (
    <Part
      title="Video ôn lại"
      note="Video giảng kiến thức cần cho bài. Học sinh thấy ngay cả khi chưa giải được, nên video chữa bài thì để ở phần Lời giải. Đang thi thì video được ẩn."
    >
      {errors["statement.videos"] && <p className="text-but-do">{errors["statement.videos"]}</p>}
      {videos.map((video, i) => (
        <fieldset
          key={i}
          className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-ke pb-5"
        >
          <legend className="sr-only">Video {i + 1}</legend>
          <div className="grid min-w-0 gap-3">
            <TextField
              name={`statement.videos.${i}.title`}
              label="Tên video"
              placeholder="Vòng lặp for"
              maxLength={150}
              value={video.title}
              onChange={(e) => onChange(replaceAt(videos, i, { title: e.target.value }))}
              error={errors[`statement.videos.${i}.title`]}
            />
            <TextField
              name={`statement.videos.${i}.link`}
              label="Liên kết YouTube"
              placeholder="https://youtu.be/..."
              hint="Muốn mở đúng đoạn cần xem thì chép liên kết kèm mốc giờ trên YouTube."
              value={video.link}
              onChange={(e) => onChange(replaceAt(videos, i, { link: e.target.value }))}
              error={errors[`statement.videos.${i}.link`]}
            />
          </div>
          <IconButton
            icon="trash"
            label={`Bỏ video ${i + 1}`}
            onClick={() => onChange(removeAt(videos, i))}
          />
        </fieldset>
      ))}
      {videos.length < MAX_VIDEOS && (
        <Button
          variant="secondary"
          className="gap-2 justify-self-start"
          onClick={() => onChange([...videos, { title: "", link: "" }])}
        >
          <ActionIcon name="plus" />
          Thêm video
        </Button>
      )}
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
  const [tab, setTab] = useState<CodeLanguage | null>(null);
  // Chưa chọn thì mở ngôn ngữ đã có code, để không tưởng lời giải còn trống.
  const shown =
    tab ?? codeLanguageSchema.options.find((code) => solution[code].trim() !== "") ?? "cpp17";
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
      <TextField
        name="solution.video"
        label="Video chữa bài"
        placeholder="https://youtu.be/..."
        hint="Có thể bỏ trống. Học sinh chỉ thấy khi mở được lời giải."
        value={solution.video ?? ""}
        onChange={(e) => onChange({ video: e.target.value })}
        error={errors["solution.video"]}
      />
      <div className="min-w-0">
        <div className="tq-dem tq-khung overflow-clip">
          <div role="radiogroup" aria-label="Code mẫu" className="flex border-b border-ke">
            {codeLanguageSchema.options.map((code) => (
              <label key={code} className="tq-tab">
                <input
                  type="radio"
                  name="soan-code-mau"
                  className="sr-only"
                  checked={shown === code}
                  onChange={() => setTab(code)}
                />
                {LANGUAGE_CODES[code]}
                {solution[code].trim() !== "" && <span className="sr-only">, đã có code</span>}
              </label>
            ))}
          </div>
          {codeLanguageSchema.options.map((code) => (
            <div key={code} hidden={shown !== code}>
              <CodeEditor
                label={`Code mẫu ${LANGUAGE_CODES[code]}, tệp ${FILE_NAMES[code]}`}
                name={`solution.${code}`}
                value={solution[code]}
                onChange={(e) => onChange({ [code]: e.target.value })}
              />
            </div>
          ))}
        </div>
        {codeLanguageSchema.options.map(
          (code) =>
            errors[`solution.${code}`] && (
              <p key={code} className="mt-1 text-sm text-but-do">
                {LANGUAGE_CODES[code]}: {errors[`solution.${code}`]}
              </p>
            ),
        )}
      </div>
    </Part>
  );
}
