import { SIMILAR_FROM, type SimilarPair, type SimilarProblem } from "@thayquyt/contracts";
import { ActionIcon, CodeLines } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Lamp } from "../../../lamp.tsx";
import { ListFrame } from "../../../list-frame.tsx";
import { classDesk, type SimilarityOf } from "../../../lib/classes.ts";
import { LANGUAGE_CODES, readable } from "../../../lib/problems.ts";
import { submittedAt } from "../../../lib/time.ts";
import { useLoad } from "../../../lib/use-load.ts";
import { LoadView } from "../../../load-view.tsx";
import { ActionLink } from "../../../primary-link.tsx";
import { RowActions, RowLink } from "../../../row-actions.tsx";

const pairId = ({ sides: [a, b] }: SimilarPair) => `${a.submissionId}.${b.submissionId}`;
const names = ({ sides: [a, b] }: SimilarPair) => `${a.student} và ${b.student}`;
const kind = ({ identical }: SimilarPair) =>
  identical ? "Giống cả tên biến" : "Khác tên biến hoặc vài đoạn";

/** So code của mọi người trong một bài giao, kỳ thi hoặc contest. Cặp đang xem nằm trên URL. */
export function Similarity({ kind: of, id }: { kind: SimilarityOf; id: string }) {
  const load = useCallback(() => classDesk.similarity(of, id), [of, id]);
  const { state, retry } = useLoad(load);
  const wanted = useSearchParams()[0].get("cap");
  return (
    <LoadView state={state} retry={retry} what="kết quả so code">
      {(problems) => {
        for (const problem of problems) {
          const pair = problem.pairs.find((p) => pairId(p) === wanted);
          if (pair) return <Compare title={problem.title} pair={pair} />;
        }
        return (
          <div className="mt-5">
            <p className="max-w-prose">
              Giống nhau chưa chắc là chép bài: bài dễ thường chỉ có một cách viết. Thầy cô đọc hai
              bài rồi hỏi các em. Học sinh không thấy trang này và điểm không tự đổi.
            </p>
            {problems.map((problem) => (
              <Problem key={problem.id} problem={problem} />
            ))}
            <p className="mt-5 max-w-prose text-sm text-muc-nhat">
              Mỗi em lấy bài điểm cao nhất, so với các bạn viết cùng ngôn ngữ. Tên biến, ghi chú,
              khoảng trắng và đoạn mà quá nửa lớp cùng viết thì không tính. Chỉ nêu cặp giống từ{" "}
              {SIMILAR_FROM}%.
            </p>
          </div>
        );
      }}
    </LoadView>
  );
}

function Problem({ problem }: { problem: SimilarProblem }) {
  const { title, students, skipped, total, pairs } = problem;
  const compared = students - skipped;
  return (
    <ListFrame
      title={title}
      tools={total > 0 && <span className="font-semibold">{total} cặp giống nhau</span>}
    >
      {pairs.length === 0 ? (
        <p>
          {students === 0
            ? "Chưa em nào nộp bài này."
            : compared < 2
              ? `${students} em đã nộp, nhưng bài quá ngắn, hoặc hầu hết viết giống nhau, nên không nêu riêng cặp nào.`
              : `Đã so bài của ${compared} em, không có cặp nào giống nhau nhiều.`}
        </p>
      ) : (
        <>
          <ul className="tq-ds">
            {pairs.map((pair) => (
              <li
                key={pairId(pair)}
                className="grid items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1.6fr)_9rem_minmax(0,1.2fr)_auto]"
              >
                <span className="min-w-0 wrap-anywhere">
                  <span className="block font-semibold">{names(pair)}</span>
                  <span className="block text-sm text-muc-nhat">
                    {LANGUAGE_CODES[pair.languageCode]}, {pair.sides[0].student} nộp trước
                  </span>
                </span>
                <Percent of={pair.percent} />
                <Lamp den={pair.identical ? "do" : "vang"}>{kind(pair)}</Lamp>
                <RowActions>
                  <RowLink to={`?muc=so-code&cap=${pairId(pair)}`} icon="code" about={names(pair)}>
                    So hai bài
                  </RowLink>
                </RowActions>
              </li>
            ))}
          </ul>
          {(skipped > 0 || total > pairs.length) && (
            <p className="text-sm text-muc-nhat">
              {total > pairs.length && `Chỉ hiện ${pairs.length} cặp giống nhau nhất. `}
              {skipped > 0 && `Không so được bài của ${skipped} em vì quá ngắn hoặc giống số đông.`}
            </p>
          )}
        </>
      )}
    </ListFrame>
  );
}

function Percent({ of }: { of: number }) {
  return (
    <span className="text-sm">
      Giống {of}%
      <span aria-hidden="true" className="tq-ti-le mt-1.5">
        <span style={{ width: `${of}%` }} />
      </span>
    </span>
  );
}

function Compare({ title, pair }: { title: string; pair: SimilarPair }) {
  return (
    <section aria-label={`So bài của ${names(pair)}`} className="mt-5 grid gap-4">
      <div className="tq-khung flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
        <div className="min-w-0">
          <h2 className="text-xl wrap-anywhere">{names(pair)}</h2>
          <p className="wrap-anywhere">
            {title}. Giống {pair.percent}%. {kind(pair)}.
          </p>
        </div>
        <ActionLink icon="left" to="?muc=so-code">
          Về danh sách
        </ActionLink>
      </div>
      <p className="text-sm text-muc-nhat">Dòng có vạch bên trái là dòng giống bài kia.</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {pair.sides.map((side) => (
          <article key={side.submissionId} className="tq-dem tq-khung min-w-0 bg-nen">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-ke bg-giay px-4 py-2">
              <div className="min-w-0">
                <h3 className="text-base wrap-anywhere">{side.student}</h3>
                <p className="text-sm text-muc-nhat">
                  Nộp {submittedAt(side.submittedAt)}
                  {side.score !== null && `, ${side.score} điểm`}
                </p>
              </div>
              <Link
                to={`/tin-hoc/bai-nop/${side.submissionId}`}
                aria-label={`Mở bài nộp của ${side.student}`}
                className="tq-nut tq-nut-nho gap-2"
                data-kieu="secondary"
              >
                <ActionIcon name="bolt" />
                Mở bài nộp
              </Link>
            </div>
            <CodeLines code={readable(pair.languageCode, side.sourceCode)} marked={side.lines} />
          </article>
        ))}
      </div>
    </section>
  );
}
