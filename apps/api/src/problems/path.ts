import {
  difficultySchema,
  mainTopic,
  type NextProblem,
  type ProblemSummary,
  type Topic,
  topicSchema,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import { and, asc, count, eq, isNull, max, sql } from "drizzle-orm";

const { problems, problemVersions, submissions } = schema;

export type Candidate = ProblemSummary & { topics: Topic[] };
/** Bài em đã nộp, lần gần nhất đứng đầu. */
export interface Tried {
  slug: string;
  solved: boolean;
}

const TOPICS = topicSchema.options;
const level = (p: ProblemSummary) => difficultySchema.options.indexOf(p.difficulty);

/**
 * Chọn bài nên làm tiếp. `open` xếp bài cũ trước, bằng nhau thì giữ thứ tự đó.
 * Không nêu `after` thì tính từ bài em nộp gần nhất: chưa xong thì làm nốt, xong rồi thì đi tiếp.
 */
export function pickNext(open: Candidate[], tried: Tried[], after?: string): NextProblem | null {
  const bySlug = new Map(open.map((p) => [p.slug, p]));
  const reply = ({ topics, ...p }: Candidate, why: NextProblem["why"]): NextProblem => ({
    ...p,
    topic: mainTopic(topics),
    why,
  });

  const latest = tried.find((t) => bySlug.has(t.slug));
  const last = after === undefined ? latest && bySlug.get(latest.slug) : bySlug.get(after);
  if (after === undefined && last && !latest?.solved) return reply(last, "unfinished");

  const solved = new Set(tried.filter((t) => t.solved).map((t) => t.slug));
  const left = open.filter((p) => !solved.has(p.slug) && p.slug !== after);
  const from = last ? mainTopic(last.topics) : null;
  const here = from ? TOPICS.indexOf(from) : -1;
  const floor = last ? level(last) : 0;

  /** Số nhỏ đứng trước. So lần lượt từng số. */
  function order(p: Candidate): number[] {
    const topic = mainTopic(p.topics);
    // Bài chưa gắn chủ đề chỉ được gợi ý khi các bài khác đã hết.
    if (!topic) return [4, level(p)];
    const at = TOPICS.indexOf(topic);
    if (here < 0) {
      // Không biết em đang học chủ đề nào: giữ mức độ khó, đi từ đầu lộ trình.
      return level(p) >= floor ? [1, level(p), at] : [3, at, level(p)];
    }
    if (at === here) return level(p) >= floor ? [0, level(p)] : [2, 0, level(p)];
    return at > here ? [1, at, level(p)] : [3, -at, level(p)];
  }
  const compare = (a: number[], b: number[]) => {
    const i = a.findIndex((v, k) => v !== b[k]);
    return i < 0 ? 0 : (a[i] ?? 0) - (b[i] ?? 0);
  };
  const [best] = left.map((p) => ({ p, key: order(p) })).sort((a, b) => compare(a.key, b.key));
  if (!best) return null;
  if (solved.size === 0 && !last) return reply(best.p, "start");
  return reply(best.p, from && mainTopic(best.p.topics) === from ? "same" : "next");
}

export async function nextProblem(db: Database, userId: string, after?: string) {
  const [open, tried] = await Promise.all([
    db
      .select({
        slug: problems.slug,
        title: problemVersions.title,
        difficulty: problemVersions.difficulty,
        languages: problemVersions.languages,
        topics: problemVersions.topics,
      })
      .from(problems)
      .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
      .orderBy(asc(problems.createdAt), asc(problems.id)),
    db
      .select({
        slug: problems.slug,
        solved: sql<boolean>`coalesce(bool_or(${submissions.verdict} = 'ACCEPTED'), false)`,
      })
      .from(submissions)
      .innerJoin(problems, eq(problems.id, submissions.problemId))
      // Giải đúng trong phòng thi mà bài biến khỏi gợi ý thì lộ kết quả trước giờ công bố.
      .where(and(eq(submissions.userId, userId), isNull(submissions.examAttemptId)))
      .groupBy(problems.slug)
      .orderBy(sql`${max(submissions.submittedAt)} desc`),
  ]);
  return pickNext(open as Candidate[], tried, after);
}

/** Số bài đang mở của từng chủ đề, theo thứ tự nên học. Chủ đề chưa có bài thì không kể. */
export async function countTopics(db: Database) {
  const topic = sql<Topic>`unnest(${problemVersions.topics})`;
  const rows = await db
    .select({ topic: topic.as("topic"), total: count() })
    .from(problems)
    .innerJoin(problemVersions, eq(problemVersions.id, problems.publishedVersionId))
    .groupBy(sql`1`);
  const totals = new Map(rows.map((r) => [r.topic, r.total]));
  return TOPICS.flatMap((t) => {
    const total = totals.get(t);
    return total ? [{ topic: t, total }] : [];
  });
}
