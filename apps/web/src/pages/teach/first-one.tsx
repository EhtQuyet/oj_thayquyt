import { Art, type ArtName } from "@thayquyt/ui";
import type { ReactNode } from "react";

/** Khu soạn còn trống: biểu mẫu tạo cái đầu tiên, bên cạnh là các bước tiếp theo. */
export function FirstOne({
  art,
  steps,
  children,
}: {
  art: ArtName;
  steps: string[];
  children: ReactNode;
}) {
  return (
    <div className="tq-khung mt-4 grid overflow-clip lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 p-5 sm:p-7">{children}</div>
      <aside className="bg-chinh-nhat p-6 max-lg:hidden">
        <Art name={art} size={80} />
        <h2 className="mt-4 text-lg">Các bước</h2>
        <ol className="mt-2 grid list-decimal gap-1.5 pl-5 text-muc-nhat">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
