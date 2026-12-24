import {
  type ContestCell,
  type ContestRow,
  type ContestScoring,
  WRONG_MINUTES,
} from "@thayquyt/contracts";
import { round } from "../classes/shared.ts";

export interface Entry {
  userId: string;
  problemId: string;
  verdict: string | null;
  score: number | null;
  submittedAt: Date;
}
export interface Player {
  userId: string;
  seat: number;
  name: string | null;
}
interface Rules {
  scoring: ContestScoring;
  startsAt: Date;
  problems: { id: string; points: number }[];
}

/** Không phải lỗi của lời giải nên không tính là một lần nộp sai. */
const FREE = ["COMPILATION_ERROR", "SYSTEM_ERROR"];

function cellOf({ scoring, startsAt }: Rules, points: number, sent: Entry[]): ContestCell {
  const cell: ContestCell = {
    attempts: 0,
    solved: false,
    earned: 0,
    seconds: null,
    judging: sent.some((s) => s.verdict === null),
  };
  for (const { verdict, score, submittedAt } of sent) {
    if (verdict === null || FREE.includes(verdict)) continue;
    // ICPC: nộp thêm sau khi đã đúng thì không đổi gì nữa.
    if (scoring === "icpc" && cell.solved) break;
    cell.attempts += 1;
    const accepted = verdict === "ACCEPTED";
    const earned = scoring === "icpc" ? Number(accepted) : round(((score ?? 0) / 100) * points);
    if (earned > cell.earned) {
      cell.earned = earned;
      cell.seconds = Math.max(0, Math.floor((submittedAt.getTime() - startsAt.getTime()) / 1000));
    }
    cell.solved ||= accepted;
  }
  return cell;
}

function penaltyOf(scoring: ContestScoring, cells: ContestCell[]): number {
  // IOI: lúc điểm tăng lần cuối. ICPC: phút giải xong từng bài cộng phạt các lần sai trước đó.
  if (scoring === "ioi") return Math.max(0, ...cells.map((c) => c.seconds ?? 0));
  return cells
    .filter((c) => c.solved)
    .reduce(
      (sum, c) => sum + Math.floor((c.seconds ?? 0) / 60) + WRONG_MINUTES * (c.attempts - 1),
      0,
    );
}

/** Xếp hạng từ các bài nộp, `entries` theo thứ tự nộp. Bằng cả điểm lẫn thời gian thì đồng hạng. */
export function rankContest(
  rules: Rules,
  players: Player[],
  entries: Entry[],
  me: string | null,
): ContestRow[] {
  const sent = new Map<string, Entry[]>();
  for (const entry of entries) {
    const key = `${entry.userId}:${entry.problemId}`;
    sent.set(key, [...(sent.get(key) ?? []), entry]);
  }
  const rows = players
    .map(({ userId, seat, name }) => {
      const cells = rules.problems.map((p) =>
        cellOf(rules, p.points, sent.get(`${userId}:${p.id}`) ?? []),
      );
      const score = round(cells.reduce((sum, c) => sum + c.earned, 0));
      return {
        seat,
        name,
        me: userId === me,
        score,
        penalty: penaltyOf(rules.scoring, cells),
        cells,
      };
    })
    .sort((a, b) => b.score - a.score || a.penalty - b.penalty || a.seat - b.seat);
  let rank = 0;
  return rows.map((row, i) => {
    const before = rows[i - 1];
    if (before?.score !== row.score || before.penalty !== row.penalty) rank = i + 1;
    return { ...row, rank };
  });
}
