import type { LanguageCode } from "@thayquyt/contracts";
import { LANGUAGE_CODES } from "../../lib/problems.ts";

/** Màu nhãn giống màu bìa sách của ngôn ngữ đó. */
export function LanguageTag({ code }: { code: LanguageCode }) {
  return (
    <span className="tq-nhan" data-mau={code === "cpp17" ? "troi" : "la"}>
      {LANGUAGE_CODES[code]}
    </span>
  );
}
