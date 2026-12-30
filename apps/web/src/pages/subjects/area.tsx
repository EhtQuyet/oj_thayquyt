import type { Subject } from "@thayquyt/contracts";
import type { ComponentType } from "react";
import { Navigate, useLocation, useParams } from "react-router";
import { CODING_HOME, subjectBySlug, useSubjects } from "../../lib/subjects.ts";
import { NotFoundPage } from "../not-found.tsx";

/** Một trang của khu riêng từng môn. `key` để đổi môn là dựng lại, không giữ dữ liệu của môn cũ. */
export function SubjectArea({ page: Page }: { page: ComponentType<{ subject: Subject }> }) {
  useSubjects();
  const { mon = "" } = useParams();
  const subject = subjectBySlug(mon)?.subject;
  return subject ? <Page key={subject} subject={subject} /> : <NotFoundPage />;
}

/** Đường dẫn cũ của khu Tin học, giữ nguyên phần sau và bộ lọc. */
export function MovedToCoding() {
  const { pathname, search, hash, state } = useLocation();
  return <Navigate to={{ pathname: CODING_HOME + pathname, search, hash }} state={state} replace />;
}
