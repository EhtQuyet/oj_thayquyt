import type { Language } from "@thayquyt/contracts";
import { Art, type ArtName } from "@thayquyt/ui";
import type { ReactNode } from "react";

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
const PLAY_COLORS = ["mo-dau", "chu", "video", "tieu-de", "tai-lieu"] as const;

/** Đầu thẻ của một dự án Scratch: mỗi dự án một màu khối lệnh và một hình cố định. */
export function SeedArt({ seed }: { seed: string }) {
  return (
    <div className="tq-dau-the" style={{ background: `var(--manh-${pick(seed, PLAY_COLORS)})` }}>
      <Art name={pick(`${seed}hinh`, PLAY_ARTS)} size={96} />
    </div>
  );
}

export const coverArt = (seed: string, language: Language | null) =>
  pick(seed, ARTS[language ?? "none"]);

/** Cuốn sách của khoá học. Màu bìa theo ngôn ngữ, giống nhau ở mọi trang. */
export function CourseCover({
  title,
  seed,
  language,
}: {
  title: ReactNode;
  /** Chữ cố định của khoá để chọn hình, thường là đường dẫn. */
  seed: string;
  language: Language | null;
}) {
  return (
    <div className="tq-bia" data-ngon-ngu={language ?? undefined}>
      <span aria-hidden="true" className="tq-bia-ma">
        {language ? MARKS[language] : "tư duy"}
      </span>
      <div className="font-tieu text-xl leading-snug font-bold text-balance wrap-anywhere">
        {title}
      </div>
      <Art name={coverArt(seed, language)} size={64} />
    </div>
  );
}
