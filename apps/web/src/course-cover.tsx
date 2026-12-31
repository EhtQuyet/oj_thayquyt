import type { Language, Subject } from "@thayquyt/contracts";
import { Art } from "@thayquyt/ui";
import { useState } from "react";
import { defaultCover } from "./lib/course-covers.ts";
import { subjectLook } from "./lib/subjects.ts";

/** Cùng một hạt giống luôn chọn ra cùng một thứ. */
const pick = <T,>(seed: string, list: readonly [T, ...T[]]): T => {
  const sum = [...seed].reduce((n, c) => (n * 31 + (c.codePointAt(0) ?? 0)) % 9973, 7);
  return list[sum % list.length] ?? list[0];
};

const PLAY_ARTS = ["blocks", "flag", "cup", "basket", "bell"] as const;

/** Đầu thẻ của một dự án Scratch: mỗi dự án một hình cố định. */
export function SeedArt({ seed }: { seed: string }) {
  return (
    <div className="tq-dau-the">
      <Art name={pick(`${seed}hinh`, PLAY_ARTS)} size={96} />
    </div>
  );
}

/**
 * Bìa của khoá học, khuôn 16:9: ảnh người soạn tải lên, không có thì ảnh mặc định theo loại khoá.
 * Tên khoá luôn viết bên ngoài nên bìa không cần đọc lên.
 */
export function CourseCover({
  image,
  title,
  subject,
  language,
}: {
  image: string | null;
  title: string;
  subject: Subject;
  language: Language | null;
}) {
  // Link ảnh có hạn: mở trang quá lâu thì quay về bìa mặc định.
  const [broken, setBroken] = useState<string | null>(null);
  const own = image !== broken ? image : null;
  return (
    <div aria-hidden="true" className="tq-bia" data-mau={subjectLook(subject).color}>
      <img
        src={own ?? defaultCover(title, subject, language)}
        alt=""
        width="1200"
        height="675"
        onError={() => own && setBroken(own)}
      />
    </div>
  );
}
