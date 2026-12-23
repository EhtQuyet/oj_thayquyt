import type { ProjectSubmission } from "@thayquyt/contracts";
import { VERDICTS } from "@thayquyt/ui";
import { useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import { Band } from "../../band.tsx";
import { scratch } from "../../lib/scratch.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LoadView } from "../../load-view.tsx";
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
      <Band className="pt-4 pb-8">
        <Link to="/scratch" className="inline-flex min-h-(--cham) items-center">
          Các dự án Scratch
        </Link>
        <h1 className="text-4xl sm:text-5xl">Dự án em đã nộp</h1>
      </Band>
      <LoadView state={state} retry={retry} what="các dự án đã nộp">
        {({ data, meta }) => (
          <>
            {data.length === 0 ? <Empty /> : <List projects={data} />}
            <Pages query="" page={meta.page} last={Math.ceil(meta.total / meta.pageSize)} />
          </>
        )}
      </LoadView>
    </div>
  );
}

function List({ projects }: { projects: ProjectSubmission[] }) {
  return (
    <ul className="max-w-3xl">
      {projects.map((project) => (
        <li key={project.id} className="border-b-3 border-ke py-8">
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

function Empty() {
  return (
    <div className="flex flex-wrap items-center gap-6 py-8">
      <img src={VERDICTS.PENDING.image} alt="" width="128" height="128" />
      <p>
        Em chưa nộp dự án nào. <Link to="/scratch">Chọn một dự án để làm</Link>
      </p>
    </div>
  );
}
