import type { ProjectSubmission } from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Empty } from "../../empty.tsx";
import { scratch } from "../../lib/scratch.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
import { PageHead } from "../../page-head.tsx";
import { Pages } from "../../search-parts.tsx";
import { ProjectResult } from "./parts.tsx";

/** Mọi dự án đã nộp kèm lời phê. Bài đã bị cất đi thì điểm vẫn xem được ở đây. */
export function MyProjectsPage() {
  const page = useSearchParams()[0].get("page") ?? "1";
  const load = useCallback(() => scratch.mine(new URLSearchParams({ page })), [page]);
  const { state, retry } = useLoad(load);
  return (
    <div data-khoi="tieu-hoc" className="text-(length:--co-chu)">
      <title>Dự án em đã nộp - ThayQuyt</title>
      <PageHead title="Dự án em đã nộp" back={{ to: "/scratch", label: "Các dự án Scratch" }} />
      <LoadView state={state} retry={retry} what="các dự án đã nộp">
        {({ data, meta }) => (
          <div className="mt-5">
            {data.length === 0 ? <Nothing /> : <List projects={data} />}
            <Pages query="" page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
          </div>
        )}
      </LoadView>
    </div>
  );
}

function List({ projects }: { projects: ProjectSubmission[] }) {
  return (
    <ul className="grid gap-5">
      {projects.map((project) => (
        <li key={project.id} className="tq-khung p-5 sm:p-6">
          <h2 className="mb-3 text-2xl">
            <Link to={`/scratch/${project.activity.slug}`} className="wrap-anywhere">
              {project.activity.title}
            </Link>
          </h2>
          <ProjectResult submission={project} />
        </li>
      ))}
    </ul>
  );
}

function Nothing() {
  return (
    <Empty image={VERDICTS.PENDING.image}>
      <p>
        Em chưa nộp dự án nào. <Link to="/scratch">Chọn một dự án để làm</Link>
      </p>
    </Empty>
  );
}
