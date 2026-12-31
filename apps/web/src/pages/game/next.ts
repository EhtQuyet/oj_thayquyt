import type { JourneyChapter } from "@thayquyt/contracts";

export const isWon = ({ levels }: JourneyChapter) =>
  levels.some((l) => l.kind === "boss" && l.stars > 0);
const isBegun = ({ levels }: JourneyChapter) =>
  levels.some((l) => l.stars > 0 || l.resume !== null);
/** Chặng mở sẵn khi em vào: bài thầy cô giao, chặng đang đi dở, rồi tới chặng đầu tiên. */
export const bestChapter = (chapters: JourneyChapter[]) =>
  chapters.find((c) => c.assigned && !isWon(c)) ??
  chapters.find((c) => isBegun(c) && !isWon(c)) ??
  chapters.find((c) => !isWon(c)) ??
  chapters[0];
