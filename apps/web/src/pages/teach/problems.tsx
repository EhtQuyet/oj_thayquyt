import { problemBank } from "../../lib/problems.ts";
import { Shelf } from "./shelf.tsx";

export function TeachProblemsPage() {
  return (
    <Shelf
      title="Xưởng bài tập"
      intro={{
        empty: "Đặt tên cho bài đầu tiên. Đề và bộ test soạn ở bước sau.",
        some: "Chọn một bài để soạn tiếp, hoặc ra một đề mới.",
      }}
      placeholder="Tổng hai số"
      base="/soan/bai-tap"
      load={problemBank.list}
      create={problemBank.create}
    />
  );
}
