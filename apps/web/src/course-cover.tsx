import { CODING_SUBJECT, type Language, type Subject } from "@thayquyt/contracts";
import { Art, type ArtName } from "@thayquyt/ui";
import { useState } from "react";
import { subjectLook } from "./lib/subjects.ts";

const MARKS: Record<Language, string> = {
  scratch: "khi bấm cờ",
  cpp: "cout << x;",
  python: "print(x)",
};
const ARTS: Record<Language | "none", [ArtName, ...ArtName[]]> = {
  scratch: ["blocks", "flag"],
  cpp: ["laptop", "basket", "slip"],
  python: ["laptop", "cup", "basket"],
  none: ["board", "books", "toolbox"],
};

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

const coverArt = (seed: string, language: Language | null) => pick(seed, ARTS[language ?? "none"]);

/**
 * Bìa của khoá học, khuôn 16:9: ảnh người soạn tải lên, không có thì hình mặc định theo môn và ngôn ngữ.
 * Tên khoá luôn viết bên ngoài nên bìa không cần đọc lên.
 */
export function CourseCover({
  image,
  seed,
  subject,
  language,
}: {
  image: string | null;
  /** Chữ cố định của khoá để chọn hình, thường là đường dẫn. */
  seed: string;
  subject: Subject;
  language: Language | null;
}) {
  const mark =
    subject !== CODING_SUBJECT ? subjectLook(subject).mark : language ? MARKS[language] : "tư duy";
  // Link ảnh có hạn: mở trang quá lâu thì quay về bìa mặc định.
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <div
      aria-hidden="true"
      className="tq-bia"
      data-ngon-ngu={language ?? undefined}
      data-mau={subjectLook(subject).color}
    >
      {image && image !== broken ? (
        <img
          src={image}
          alt=""
          width="1200"
          height="675"
          className="tq-bia-anh"
          onError={() => setBroken(image)}
        />
      ) : (
        <>
          <Art name={coverArt(seed, language)} size={128} />
          {mark && <span className="tq-bia-ma">{mark}</span>}
        </>
      )}
    </div>
  );
}
