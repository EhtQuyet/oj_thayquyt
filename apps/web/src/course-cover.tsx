import type { Language } from "@thayquyt/contracts";

const MARKS: Record<Language, string> = {
  scratch: "khi bấm cờ",
  cpp: "cout << x;",
  python: "print(x)",
};

/** Cuốn sách của khoá học. Màu bìa theo ngôn ngữ, giống nhau ở mọi trang. */
export function CourseCover({ title, language }: { title: string; language: Language | null }) {
  return (
    <span className="tq-bia" data-ngon-ngu={language ?? undefined}>
      <span aria-hidden="true" className="font-ma text-[0.9375rem]">
        {language ? MARKS[language] : "tư duy"}
      </span>
      <span className="font-tieu text-xl leading-snug font-semibold text-balance wrap-anywhere">
        {title}
      </span>
    </span>
  );
}
