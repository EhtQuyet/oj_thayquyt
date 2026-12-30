import { problemBank } from "../../lib/problems.ts";
import { RowLink } from "../../row-actions.tsx";
import { Shelf } from "./shelf.tsx";

export function TeachProblemsPage() {
  return (
    <Shelf
      art="laptop"
      step="Viết đề và thêm bộ test"
      title="Xưởng bài tập"
      intro={{
        empty: "Đặt tên cho bài đầu tiên. Đề và bộ test soạn ở bước sau.",
        some: "Chọn một bài để soạn tiếp, hoặc ra một đề mới.",
      }}
      placeholder="Tổng hai số"
      base="/soan/bai-tap"
      load={problemBank.list}
      create={problemBank.create}
      more={({ slug, title, liveVersion }) =>
        liveVersion !== null && (
          <>
            <RowLink to={`/tin-hoc/luyen-tap/${slug}`} icon="book" about={title}>
              Xem đề
            </RowLink>
            <RowLink to={`/tin-hoc/bai-nop?problem=${slug}`} icon="bolt" about={title}>
              Bài nộp
            </RowLink>
          </>
        )
      }
    />
  );
}
