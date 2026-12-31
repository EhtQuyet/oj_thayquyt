import type { LibraryDocument, Subject } from "@thayquyt/contracts";
import { ActionIcon, VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link } from "react-router";
import { Empty } from "../../empty.tsx";
import { fileSize } from "../../lib/files.ts";
import { library } from "../../lib/library.ts";
import { subjectHome, subjectName } from "../../lib/subjects.ts";
import { useLoad } from "../../lib/use-load.ts";
import { ListFrame, useQuickFind } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { GradeTabs, useGrade } from "../../subject-fields.tsx";

export function DocumentsPage({ subject }: { subject: Subject }) {
  const load = useCallback((signal: AbortSignal) => library.documents(subject, signal), [subject]);
  const { state, retry } = useLoad(load);
  const title = `Tài liệu ${subjectName(subject)}`;
  return (
    <>
      <title>{`${title} - ThayQuyt`}</title>
      <PageHead
        icon="file"
        title={title}
        lead="Đề cương, phiếu bài tập và đề thi thầy cô đã duyệt, xem ngay tại đây hoặc tải về."
      />
      <LoadView state={state} retry={retry} what="tài liệu">
        {(list) =>
          list.length === 0 ? (
            <div className="mt-5">
              <Empty image={VERDICTS.WRONG_ANSWER.image}>
                <p>Môn {subjectName(subject)} chưa có tài liệu nào.</p>
              </Empty>
            </div>
          ) : (
            <List list={list} />
          )
        }
      </LoadView>
    </>
  );
}

function List({ list }: { list: LibraryDocument[] }) {
  const { found, box } = useQuickFind(list);
  const grade = useGrade();
  const shown = grade === null ? found : found.filter((d) => d.grade === grade);
  return (
    <ListFrame
      title="Tài liệu"
      count={list.length}
      tabs={<GradeTabs items={list} wanted={grade} />}
      tools={box}
    >
      {shown.length === 0 ? <p>Không có tài liệu nào khớp.</p> : <DocumentRows list={shown} />}
    </ListFrame>
  );
}

const typeOf = (name: string) => name.split(".").at(-1)?.toUpperCase() ?? "";
/** "Lớp 9, PDF, 66 KB" */
export const documentFacts = ({ grade, file }: Pick<LibraryDocument, "grade" | "file">) =>
  [grade === null ? "" : `Lớp ${grade}`, typeOf(file.name), fileSize(file.size)]
    .filter(Boolean)
    .join(", ");
const documentPath = ({ id, subject }: LibraryDocument) => `${subjectHome(subject)}/tai-lieu/${id}`;

export function DocumentRows({
  list,
  compact = false,
}: {
  list: LibraryDocument[];
  /** Cột phụ hẹp: bỏ lời giới thiệu và nút, bấm vào tên là mở. */
  compact?: boolean;
}) {
  return (
    <ul className="tq-ds">
      {list.map((doc) => (
        <li key={doc.id} className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="tq-o-hinh max-sm:hidden">
            <ActionIcon name="file" size={28} />
          </span>
          <div className="min-w-0 flex-1 basis-48">
            <Link to={documentPath(doc)} className="tq-phu-dong wrap-anywhere">
              {doc.title}
            </Link>
            {doc.description && !compact && <p className="wrap-anywhere">{doc.description}</p>}
            <p className="text-sm text-muc-nhat">{documentFacts(doc)}</p>
          </div>
          {!compact && (
            <RowActions>
              <RowLink to={documentPath(doc)} icon="view" about={doc.title}>
                Xem
              </RowLink>
              <a
                href={doc.file.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Tải về: ${doc.title}`}
              >
                <ActionIcon name="download" />
                Tải về
              </a>
            </RowActions>
          )}
        </li>
      ))}
    </ul>
  );
}
