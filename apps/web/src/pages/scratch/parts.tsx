import {
  type ActivityDetail,
  type Criterion,
  type ProjectSubmission,
  TOTAL_POINTS,
} from "@thayquyt/contracts";
import { VerdictPanel } from "@thayquyt/ui";
import { FileLink } from "../../file-pick.tsx";
import { submittedAt } from "../../lib/time.ts";

/** Các bước cắm vào nhau thành một chồng khối, như kịch bản trong Scratch. */
export function StepStack({ steps }: { steps: string[] }) {
  return (
    <ol className="grid gap-3">
      {steps.map((step, i) => (
        <li key={i} className="min-w-0">
          <StepBlock number={i + 1} text={step} />
        </li>
      ))}
    </ol>
  );
}

export function StepBlock({ number, text }: { number: number; text: string }) {
  return (
    <div className="tq-manh">
      <p className="px-3 py-1">Bước {number}</p>
      <p className="tq-ruot tq-doc whitespace-pre-line wrap-anywhere">{text}</p>
    </div>
  );
}

/** Danh sách tiêu chí. Có `earned` thì hiện điểm đạt được trên điểm tối đa. */
export function Criteria({ criteria, earned }: { criteria: Criterion[]; earned?: number[] }) {
  return (
    <ul>
      {criteria.map(({ text, points }, i) => (
        <li key={i} className="flex justify-between gap-4 border-t border-ke py-2 first:border-t-0">
          <span className="min-w-0 wrap-anywhere">{text}</span>
          <span className="shrink-0">
            {earned ? `${earned[i] ?? 0} trên ${points}` : `${points} điểm`}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Materials({
  starterUrl,
  resources,
}: Pick<ActivityDetail, "starterUrl" | "resources">) {
  if (!starterUrl && resources.length === 0) return null;
  const links = [
    ...(starterUrl ? [{ title: "Mở dự án mẫu trên Scratch", url: starterUrl }] : []),
    ...resources,
  ];
  return (
    <section>
      <h2 className="text-2xl">Đồ dùng</h2>
      <ul className="mt-1">
        {links.map(({ title, url }, i) => (
          <li key={i}>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-(--cham) items-center wrap-anywhere"
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Kết quả một dự án, đúng như học sinh đọc. Màn chấm cũng dùng để giáo viên xem trước. */
export function ProjectResult({
  submission: { criteria, projectUrl, file, review, submittedAt: at },
}: {
  submission: Pick<
    ProjectSubmission,
    "criteria" | "projectUrl" | "file" | "review" | "submittedAt"
  >;
}) {
  const sent = (
    <p className="mt-1">
      Nộp lúc {submittedAt(at)}. {file && <FileLink file={file}>Tải tệp đã nộp</FileLink>}
      {projectUrl && (
        <a href={projectUrl} target="_blank" rel="noreferrer">
          Mở dự án
        </a>
      )}
    </p>
  );
  if (!review) {
    return (
      <VerdictPanel state="PENDING" label="Đang chờ thầy cô chấm">
        {sent}
      </VerdictPanel>
    );
  }
  return (
    <div className="grid gap-4">
      <VerdictPanel plain state="ACCEPTED" label={`${review.score} trên ${TOTAL_POINTS} điểm`}>
        {sent}
      </VerdictPanel>
      <Criteria criteria={criteria} earned={review.points} />
      {review.feedback && (
        <div>
          <p className="text-muc-nhat">{review.reviewer} nhắn</p>
          <p className="mt-1 whitespace-pre-line text-but-do wrap-anywhere">{review.feedback}</p>
        </div>
      )}
    </div>
  );
}
