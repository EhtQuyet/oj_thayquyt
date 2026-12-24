import {
  Art,
  Button,
  Icon,
  LessonPath,
  type PathLesson,
  VERDICTS,
  VerdictPanel,
  type VerdictState,
} from "@thayquyt/ui";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Lamp } from "../lamp.tsx";
import { type Section, SECTIONS } from "../lib/khu.ts";
import { PageHead } from "../page-head.tsx";
import { Paged } from "../paged.tsx";
import { DifficultyMark } from "./practice/difficulty.tsx";

const LEVELS = { "tieu-hoc": "Tiểu học", thcs: "THCS", thpt: "THPT", nghe: "Giáo viên" };
const lesson = (title: string, status: PathLesson["status"]): PathLesson => ({
  title,
  status,
  href: "#lo-trinh",
});
const GROUPS = [
  [lesson("Biến và kiểu số", "done")],
  [lesson("Nhập xuất", "done"), lesson("Phép chia dư", "done")],
  [lesson("Câu lệnh if", "done")],
  [lesson("Vòng lặp while", "current")],
  [lesson("Đếm chữ số", "todo"), lesson("Đảo ngược số", "todo")],
  [lesson("Kiểm tra cuối chương", "locked")],
];

/** Trang nội bộ, chỉ có khi chạy dev: xem thành phần ở cả bốn mức nghịch. */
export function DesignPage() {
  const [level, setLevel] = useState<string>("thcs");
  const page = Number(useSearchParams()[0].get("page") ?? 1);
  return (
    <div data-khoi={level} className="py-10" style={{ fontSize: "var(--co-chu)" }}>
      <PageHead
        title="Thành phần giao diện"
        lead="Mỗi khu có một màu, một biểu tượng và một hình."
      />
      <fieldset className="mt-4 flex flex-wrap gap-x-5">
        <legend className="sr-only">Mức nghịch</legend>
        {Object.entries(LEVELS).map(([value, name]) => (
          <label key={value} className="inline-flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="khoi"
              className="size-5 accent-troi"
              checked={level === value}
              onChange={() => setLevel(value)}
            />
            {name}
          </label>
        ))}
      </fieldset>

      <h2 className="mt-8 mb-4 text-xl">Các khu</h2>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(SECTIONS) as Section[]).map((name) => (
          <li key={name} data-khu={name} className="tq-khung flex items-center gap-4 p-4">
            <span className="tq-o-hinh">
              <Icon name={SECTIONS[name].icon} />
            </span>
            <span className="flex-1">{name}</span>
            <Art name={SECTIONS[name].art} size={64} />
          </li>
        ))}
      </ul>

      <h2 className="mt-10 mb-4 text-xl">Nhãn và trạng thái</h2>
      <div className="flex flex-wrap gap-3">
        <DifficultyMark difficulty="basic" />
        <DifficultyMark difficulty="intermediate" />
        <DifficultyMark difficulty="advanced" />
        <Lamp den="xanh">Đã nộp</Lamp>
        <Lamp den="vang">Đang mở</Lamp>
        <Lamp den="do">Đang khoá</Lamp>
        <Lamp>Chưa làm</Lamp>
      </div>

      <h2 className="mt-10 mb-4 text-xl">Phân trang</h2>
      <Paged meta={{ page, pageSize: 20, total: 1234 }} unit="bài nộp">
        <p>Danh sách nằm ở đây.</p>
      </Paged>

      <h2 className="mt-10 mb-4 text-xl">Nút</h2>
      <div className="flex flex-wrap gap-3">
        <Button>Nộp bài</Button>
        <Button variant="secondary">Chạy thử</Button>
        <Button variant="danger">Xoá bài</Button>
        <Button disabled>Đang nộp</Button>
      </div>

      <h2 id="lo-trinh" className="mt-10 mb-4 text-xl">
        Lộ trình
      </h2>
      <div className="tq-khung">
        <LessonPath label="Chương vòng lặp" groups={GROUPS} />
      </div>

      <h2 className="mt-10 mb-4 text-xl">Kết quả chấm</h2>
      <div className="tq-khung grid gap-x-10 gap-y-6 p-5 md:grid-cols-2">
        {(Object.keys(VERDICTS) as VerdictState[]).map((state) => (
          <VerdictPanel key={state} state={state} />
        ))}
      </div>

      <h2 className="mt-10 mb-4 text-xl">Lời phê</h2>
      <p className="tq-khung p-5 text-xl text-but-do">
        Ý tưởng đúng rồi, em xem lại điều kiện dừng nhé.
      </p>
    </div>
  );
}
