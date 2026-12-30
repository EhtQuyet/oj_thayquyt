import {
  cppPathResponseSchema,
  leaderboardResponseSchema,
  progressResponseSchema,
  RATING_START,
  tierOf,
} from "@thayquyt/contracts";
import { addDays, awardXp, dayOf, dayStart, periodStart, schema } from "@thayquyt/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startTestApi, type TestApi } from "../testing.ts";
import { countStreaks } from "./progress.ts";
import { newRatings, settleNextContest } from "./rating.ts";

const {
  contestParticipants,
  contestProblems,
  contests,
  problems,
  problemVersions,
  ratingChanges,
  submissions,
  xpTransactions,
} = schema;
let api: TestApi;
let n = 0;

interface Person {
  id: string;
  token: string;
}
async function signUp(nickname: string): Promise<Person> {
  const { body } = await api.call("POST /auth/register", {
    body: {
      email: `tien-do${++n}@example.test`,
      password: "mat-khau-thu-1",
      displayName: `Người ${n}`,
      educationLevel: "thcs",
    },
  });
  const token: string = body.data.accessToken;
  await api.call("PATCH /me", {
    token,
    body: { publicNickname: nickname, showOnLeaderboard: true },
  });
  return { id: body.data.user.id, token };
}
const progress = async ({ token }: Person) =>
  progressResponseSchema.parse((await api.call("GET /me/progress", { token })).body).data;
const task = (who: Person) =>
  awardXp(api.db, {
    userId: who.id,
    source: "problem",
    sourceId: crypto.randomUUID(),
    points: 20,
    reason: "Bài thử",
  });
const taskOn = (who: Person, day: string) =>
  api.db.insert(xpTransactions).values({
    userId: who.id,
    sourceType: "lesson",
    points: 5,
    reason: "Bài cũ",
    idempotencyKey: crypto.randomUUID(),
    createdAt: new Date(dayStart(day).getTime() + 3_600_000),
  });

beforeAll(async () => {
  api = await startTestApi();
});
afterAll(() => api.stop());

test("ngày, tuần và tháng tính theo giờ Việt Nam", () => {
  expect(dayOf(new Date("2026-12-24T16:59:00Z"))).toBe("2026-12-24");
  expect(dayOf(new Date("2026-12-24T17:00:00Z"))).toBe("2026-12-25");
  expect(dayStart("2026-12-25").toISOString()).toBe("2026-12-24T17:00:00.000Z");
  expect(periodStart("week", "2026-12-27")).toBe("2026-12-21");
  expect(periodStart("week", "2026-12-21")).toBe("2026-12-21");
  expect(periodStart("month", "2026-12-27")).toBe("2026-12-01");
});

test("chuỗi ngày: hôm nay chưa làm thì chuỗi tới hôm qua vẫn còn, nghỉ một ngày thì đếm lại", () => {
  const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-23", "2026-12-24"];
  expect(countStreaks(days, "2026-12-24")).toEqual({ streak: 2, bestStreak: 3 });
  expect(countStreaks(days, "2026-12-25")).toEqual({ streak: 2, bestStreak: 3 });
  expect(countStreaks(days, "2026-12-26")).toEqual({ streak: 0, bestStreak: 3 });
  expect(countStreaks([], "2026-12-26")).toEqual({ streak: 0, bestStreak: 0 });
});

test("tiến độ: đếm việc theo ngày, đổi được mục tiêu, tới mốc nhiệm vụ thì cộng thưởng một lần", async () => {
  const an = await signUp("Mây Xanh");
  const today = dayOf(new Date());
  await taskOn(an, addDays(today, -1));
  for (let i = 0; i < 3; i++) await task(an);
  const mine = await progress(an);
  expect(mine).toMatchObject({ goal: 1, streak: 2, bestStreak: 2, ratings: [] });
  expect(mine.days).toHaveLength(14);
  expect(mine.days.slice(-2).map((d) => d.count)).toEqual([1, 3]);
  const week = mine.missions[0];
  expect(week?.period).toBe("week");
  expect(week?.done).toBeGreaterThanOrEqual(3);

  const rewards = () =>
    api.db
      .select({ reason: xpTransactions.reason })
      .from(xpTransactions)
      .where(eq(xpTransactions.idempotencyKey, `mission:${an.id}:week:${week?.from}:3`));
  expect(await rewards()).toEqual([{ reason: "Nhiệm vụ tuần: xong 3 việc" }]);
  await task(an);
  expect(await rewards()).toHaveLength(1);
  // Tiền thưởng không phải là một việc.
  expect((await progress(an)).days.at(-1)?.count).toBe(4);

  const save = (goal: number) =>
    api.call("PUT /me/daily-goal", { token: an.token, body: { goal } });
  expect((await save(4)).status).toBe(422);
  expect((await save(3)).body.data.goal).toBe(3);
});

test("rating: thắng người mạnh hơn được nhiều hơn, đồng hạng cùng mức thì giữ nguyên", () => {
  const player = (userId: string, rank: number, rating: number, played = 9) => ({
    userId,
    rank,
    rating,
    played,
  });
  const even = newRatings([player("a", 1, 1200), player("b", 1, 1200)]);
  expect([...even.values()]).toEqual([1200, 1200]);
  const plain = newRatings([player("a", 1, 1200), player("b", 2, 1200)]);
  expect([...plain.values()]).toEqual([1250, 1150]);
  const upset = newRatings([player("yeu", 1, 1200), player("manh", 2, 1600)]);
  expect((upset.get("yeu") ?? 0) - 1200).toBeGreaterThan(80);
  expect(upset.get("manh")).toBeLessThan(1520);
  const fresh = newRatings([player("moi", 1, 1200, 0), player("b", 2, 1200)]);
  expect(fresh.get("moi")).toBe(1280);
  expect(newRatings([player("a", 2, 110), player("b", 1, 110)]).get("a")).toBe(100);
  expect([tierOf(0).code, tierOf(1299).code, tierOf(2400).code]).toEqual(["nu", "xanh", "vua"]);
});

test("contest xong thì tính rating một lần, chờ chấm hết, người không nộp thì không tính", async () => {
  const [mot, hai, ba] = [await signUp("Một"), await signUp("Hai"), await signUp("Ba")];
  const content = {
    title: "Bài rating",
    difficulty: "basic",
    languages: ["cpp17"],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    allowCustomRun: true,
    statementJson: {},
    testGroupsJson: [],
  };
  const [problem] = await api.db
    .insert(problems)
    .values({ ...content, slug: "rating", createdBy: mot.id })
    .returning();
  const problemId = problem?.id ?? "";
  const [version] = await api.db
    .insert(problemVersions)
    .values({ ...content, problemId, version: 1, searchText: "rating", publishedBy: mot.id })
    .returning();
  const hour = 3_600_000;
  const at = (ms: number) => new Date(Date.now() + ms);
  const [contest] = await api.db
    .insert(contests)
    .values({
      title: "Contest thử",
      status: "published",
      audience: "public",
      startsAt: at(-3 * hour),
      endsAt: at(hour),
      createdBy: mot.id,
    })
    .returning();
  const contestId = contest?.id ?? "";
  await api.db.insert(contestProblems).values({ contestId, problemId, points: 100, sortOrder: 0 });
  await api.db
    .insert(contestParticipants)
    .values([mot, hai, ba].map((p, i) => ({ contestId, userId: p.id, seat: i + 1 })));
  const sent = (who: Person, score: number, verdict: string | null) => ({
    contestId,
    problemId,
    problemVersionId: version?.id ?? "",
    userId: who.id,
    languageCode: "cpp17",
    sourceCode: "x",
    submittedAt: at(-2 * hour),
    score,
    verdict,
    status: verdict ? "FINAL" : "QUEUED",
    clientRequestId: crypto.randomUUID(),
  });
  await api.db.insert(submissions).values([sent(mot, 100, "ACCEPTED"), sent(hai, 0, null)]);

  expect(await settleNextContest(api.db)).toBe(false);
  await api.db
    .update(contests)
    .set({ endsAt: at(-hour) })
    .where(eq(contests.id, contestId));
  expect(await settleNextContest(api.db)).toBe(false);
  await api.db
    .update(submissions)
    .set({ verdict: "WRONG_ANSWER", status: "FINAL" })
    .where(eq(submissions.userId, hai.id));
  expect(await settleNextContest(api.db)).toBe(true);
  expect(await settleNextContest(api.db)).toBe(false);

  const changes = await api.db.select().from(ratingChanges);
  expect(changes).toHaveLength(2);
  expect((await progress(mot)).ratings).toMatchObject([
    { title: "Contest thử", rank: 1, players: 2, before: RATING_START, after: 1280 },
  ]);
  expect((await progress(ba)).ratings).toEqual([]);

  const reply = await api.call("GET /leaderboards?by=rating", { token: hai.token });
  const board = leaderboardResponseSchema.parse(reply.body).data;
  expect(board.rows.map((r) => [r.rank, r.nickname, r.rating])).toEqual([
    [1, "Một", 1280],
    [2, "Hai", 1120],
  ]);
  expect(board.me).toEqual({ rank: 2, score: 1120, next: { rank: 1, score: 1280 } });
});

test("lộ trình C++: lưu bài đánh giá, chỉ đếm bài sắp xếp giải đúng bằng C++", async () => {
  const an = await signUp("Lộ trình");
  const path = async () =>
    cppPathResponseSchema.parse((await api.call("GET /me/cpp-path", { token: an.token })).body)
      .data;
  expect(await path()).toEqual({ placement: null, solved: 0, finishedTrials: 0 });
  const save = (answers: number[]) =>
    api.call("PUT /me/cpp-path/placement", { token: an.token, body: { answers } });
  expect((await save([0, 1])).status).toBe(422);
  // Sai câu vòng lặp nên được khuyên ôn vòng lặp trước.
  expect((await save([0, 1, 3, 1, 0])).body.data).toMatchObject({ score: 4, reviewTopic: "loop" });

  for (const [topic, languageCode] of [
    ["sort", "cpp17"],
    ["sort", "python3"],
    ["loop", "cpp17"],
  ] as const) {
    const content = {
      title: "Bài " + topic,
      difficulty: "basic",
      languages: ["cpp17", "python3"],
      timeLimitMs: 1000,
      memoryLimitMb: 256,
      statementJson: {},
      testGroupsJson: [],
      allowCustomRun: true,
      topics: [topic],
    };
    const [problem] = await api.db
      .insert(problems)
      .values({ ...content, slug: `cpp-${topic}-${languageCode}`, createdBy: an.id })
      .returning();
    const [version] = await api.db
      .insert(problemVersions)
      .values({
        ...content,
        problemId: problem?.id ?? "",
        version: 1,
        searchText: "",
        publishedBy: an.id,
      })
      .returning();
    await api.db
      .update(problems)
      .set({ publishedVersionId: version?.id })
      .where(eq(problems.id, problem?.id ?? ""));
    await api.db.insert(submissions).values({
      problemId: problem?.id ?? "",
      problemVersionId: version?.id ?? "",
      userId: an.id,
      clientRequestId: crypto.randomUUID(),
      languageCode,
      sourceCode: "x",
      status: "FINAL",
      verdict: "ACCEPTED",
      score: 100,
    });
  }
  expect(await path()).toMatchObject({ placement: { score: 4 }, solved: 1 });
});
