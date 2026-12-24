import { expect, test } from "vitest";
import { type Entry, rankContest } from "./board.ts";

const startsAt = new Date("2026-12-24T01:00:00Z");
const problems = [
  { id: "A", points: 30 },
  { id: "B", points: 70 },
];
const players = ["an", "binh", "chi"].map((userId, i) => ({ userId, seat: i + 1, name: userId }));
const sent = (
  userId: string,
  problemId: string,
  minute: number,
  score: number,
  verdict: string | null = score === 100 ? "ACCEPTED" : "WRONG_ANSWER",
): Entry => ({
  userId,
  problemId,
  verdict,
  score,
  submittedAt: new Date(startsAt.getTime() + minute * 60_000),
});
const run = (scoring: "ioi" | "icpc", entries: Entry[], me: string | null = null) =>
  rankContest({ scoring, startsAt, problems }, players, entries, me);
const short = (rows: ReturnType<typeof run>) =>
  rows.map(({ rank, name, score, penalty }) => [rank, name, score, penalty]);

test("IOI: lấy lần cao điểm nhất từng bài, bằng điểm thì ai đạt sớm hơn đứng trên", () => {
  const rows = run("ioi", [
    sent("an", "A", 5, 100),
    sent("binh", "A", 10, 50),
    sent("binh", "A", 20, 100),
    // Nộp lại thấp hơn thì điểm và giờ đều giữ nguyên.
    sent("binh", "A", 40, 0),
    sent("chi", "B", 50, 10),
  ]);
  expect(short(rows)).toEqual([
    [1, "an", 30, 300],
    [2, "binh", 30, 1200],
    [3, "chi", 7, 3000],
  ]);
  expect(rows[1]?.cells[0]).toEqual({
    attempts: 3,
    solved: true,
    earned: 30,
    seconds: 1200,
    judging: false,
  });
});

test("ICPC: đếm bài đúng, lần sai trước khi đúng bị phạt 20 phút, lỗi biên dịch không tính", () => {
  const rows = run("icpc", [
    sent("binh", "A", 5, 0, "COMPILATION_ERROR"),
    sent("an", "A", 10, 50),
    sent("an", "A", 15, 100),
    sent("binh", "A", 30, 100),
    // Đã đúng rồi nên lần này không phạt.
    sent("binh", "A", 31, 0),
    // Chưa đúng thì không bị cộng phạt.
    sent("binh", "B", 32, 90),
  ]);
  expect(short(rows)).toEqual([
    [1, "binh", 1, 30],
    [2, "an", 1, 35],
    [3, "chi", 0, 0],
  ]);
  expect(rows[0]?.cells.map((c) => c.attempts)).toEqual([1, 1]);
});

test("bằng cả điểm lẫn thời gian thì đồng hạng, bài đang chấm chưa tính", () => {
  const rows = run(
    "ioi",
    [sent("an", "A", 5, 100), sent("binh", "A", 5, 100), sent("chi", "A", 5, 0, null)],
    "chi",
  );
  expect(rows.map((r) => r.rank)).toEqual([1, 1, 3]);
  expect(rows[2]).toMatchObject({
    me: true,
    score: 0,
    cells: [{ judging: true, attempts: 0 }, {}],
  });
});
