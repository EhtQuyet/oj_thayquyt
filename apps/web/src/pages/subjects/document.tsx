import type { LibraryDocument, Subject } from "@thayquyt/contracts";
import { ActionIcon } from "@thayquyt/ui";
import { useCallback } from "react";
import { useParams } from "react-router";
import { FileView } from "../../file-view/index.tsx";
import { documentDesk, library } from "../../lib/library.ts";
import { subjectHome, subjectName } from "../../lib/subjects.ts";
import { type LoadState, useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { DeskHead, PageHead } from "../../page-head.tsx";
import { NotFoundPage } from "../not-found.tsx";
import { documentFacts } from "./documents.tsx";

function DownloadLink({ file }: Pick<LibraryDocument, "file">) {
  return (
    <a
      href={file.url}
      target="_blank"
      rel="noreferrer"
      className="tq-nut gap-2"
      data-kieu="secondary"
    >
      <ActionIcon name="download" />
      Tải về
    </a>
  );
}

/** Trang xem một tài liệu của môn, gửi đường dẫn cho nhau được. */
export function DocumentPage({ subject }: { subject: Subject }) {
  const load = useCallback((signal: AbortSignal) => library.documents(subject, signal), [subject]);
  return (
    <One {...useLoad(load)}>
      {(doc) => (
        <PageHead
          icon="file"
          title={doc.title}
          back={{
            to: `${subjectHome(subject)}/tai-lieu`,
            label: `Tài liệu ${subjectName(subject)}`,
          }}
          lead={documentFacts(doc)}
          actions={<DownloadLink file={doc.file} />}
        >
          {doc.description && <p className="mt-1 max-w-prose wrap-anywhere">{doc.description}</p>}
        </PageHead>
      )}
    </One>
  );
}

/** Người soạn xem lại tệp, kể cả khi chưa mở cho học sinh. */
export function TeachDocumentPage() {
  return (
    <One {...useLoad(documentDesk.list)}>
      {(doc) => (
        <DeskHead
          title={doc.title}
          back={{ to: "/soan/tai-lieu", label: "Tài liệu" }}
          lead={documentFacts(doc)}
          actions={<DownloadLink file={doc.file} />}
        />
      )}
    </One>
  );
}

function One<T extends LibraryDocument>({
  state,
  retry,
  children,
}: {
  state: LoadState<T[]>;
  retry: () => void;
  children: (doc: T) => React.ReactNode;
}) {
  const { id } = useParams();
  return (
    <LoadView state={state} retry={retry} what="tài liệu">
      {(list) => {
        const doc = list.find((d) => d.id === id);
        if (!doc) return <NotFoundPage />;
        return (
          <>
            <title>{`${doc.title} - ThayQuyt`}</title>
            {children(doc)}
            <FileView file={doc.file} title={doc.title} />
          </>
        );
      }}
    </LoadView>
  );
}
