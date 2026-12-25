import type { LanguageCode } from "@thayquyt/contracts";
import { LANGUAGE_CODES } from "../../lib/problems.ts";

export function LanguageTag({ code }: { code: LanguageCode }) {
  return <span className="text-sm whitespace-nowrap text-muc-nhat">{LANGUAGE_CODES[code]}</span>;
}
