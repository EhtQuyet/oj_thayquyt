import {
  BANK_PAGE,
  type BankItem,
  type bankQuerySchema,
  type drawBodySchema,
  matches,
  MAX_QUESTIONS,
  type Question,
  type QuestionTag,
  type quizFromBankBodySchema,
  type BankTopic,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, asc, eq, type SQL, sql } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { isPublisher } from "../courses/workflow.ts";
import { questionImages } from "../files/store.ts";
import { bankVisible, visibleTo } from "../library/share.ts";
import { readQuestions } from "./attempts.ts";
import { invalid, notFound } from "./shared.ts";

const { quizzes, users } = schema;

/** Hai cách viết hoa khác nhau vẫn là một chủ đề. */
const topicKey = (topic: string) => topic.toLocaleLowerCase("vi");
/** Cùng câu hỏi và cùng các đáp án thì là một câu, dù soạn hai lần. */
const contentKey = (q: Question) =>
  [q.prompt, q.code, q.image?.fileId ?? "", ...q.options.map((o) => o.text).sort(), ...q.accepted]
    .map((part) => part.replace(/\s+/g, " ").trim().toLocaleLowerCase("vi"))
    .join("\n");
/** Câu còn thiếu chủ đề hoặc mức độ mà người này sửa được. */
const needsTag = ({ question: q, editable }: BankItem) => editable && !(q.topic && q.level);

/**
 * Mọi câu người này dùng được, mỗi câu một lần. Bản nhân ra giữ nguyên mã câu, nên khi trùng thì lấy
 * bản nằm trong bộ sửa được, rồi tới bộ soạn trước.
 */
async function collect(db: Database, user: AuthUser, where: SQL | undefined): Promise<BankItem[]> {
  const rows = await db
    .select({ quiz: quizzes, author: users.displayName })
    .from(quizzes)
    .innerJoin(users, eq(users.id, quizzes.createdBy))
    .where(and(bankVisible(user), where))
    .orderBy(asc(quizzes.createdAt), asc(quizzes.id));
  const all = rows.flatMap(({ quiz, author }) => {
    const editable = quiz.createdBy === user.id || (isPublisher(user) && quiz.share !== "private");
    return readQuestions(quiz.questionsJson).map((question) => ({
      question,
      quiz: { id: quiz.id, title: quiz.title },
      grade: quiz.grade,
      author,
      open: quiz.share === "open",
      editable,
    }));
  });
  const seen = new Map<string, BankItem>();
  const kept: BankItem[] = [];
  for (const item of [...all.filter((i) => i.editable), ...all.filter((i) => !i.editable)]) {
    const keys = [item.question.id, contentKey(item.question)];
    const twin = keys.map((key) => seen.get(key)).find(Boolean);
    if (twin) {
      // Học sinh đã gặp câu này ở đâu thì vẫn là đã gặp.
      twin.open ||= item.open;
      continue;
    }
    for (const key of keys) seen.set(key, item);
    kept.push(item);
  }
  return kept;
}

const mineOnly = (user: AuthUser, mine: boolean) =>
  mine ? eq(quizzes.createdBy, user.id) : undefined;

function countTopics(items: BankItem[]): BankTopic[] {
  const counts = new Map<string, BankTopic>();
  for (const { question } of items) {
    if (!question.topic) continue;
    const key = topicKey(question.topic);
    const count = counts.get(key) ?? {
      topic: question.topic,
      recall: 0,
      understand: 0,
      apply: 0,
      unknown: 0,
    };
    count[question.level ?? "unknown"]++;
    counts.set(key, count);
  }
  return [...counts.values()].sort((a, b) => a.topic.localeCompare(b.topic, "vi"));
}

export async function listBank(
  db: Database,
  storage: FileStorage | null,
  user: AuthUser,
  query: z.output<typeof bankQuerySchema>,
) {
  const { subject, grade, topic, level, type, q, page } = query;
  const items = await collect(
    db,
    user,
    and(
      eq(quizzes.subject, subject),
      grade === undefined ? undefined : eq(quizzes.grade, grade),
      mineOnly(user, query.mine === "1"),
    ),
  );
  const found = items.filter((item) => {
    const { question } = item;
    return (
      (!topic || topicKey(question.topic ?? "") === topicKey(topic)) &&
      (!level || question.level === level) &&
      (!type || question.type === type) &&
      (!query.untagged || needsTag(item)) &&
      (!q ||
        matches(
          [question.prompt, question.topic ?? "", ...question.options.map((o) => o.text)].join(" "),
          q,
        ))
    );
  });
  const shown = found.slice((page - 1) * BANK_PAGE, page * BANK_PAGE);
  return {
    data: {
      items: shown,
      images: await questionImages(
        db,
        storage,
        shown.map((i) => i.question),
      ),
      topics: countTopics(items),
      untagged: items.filter(needsTag).length,
    },
    meta: { page, pageSize: BANK_PAGE, total: found.length },
  };
}

function mix<T>(list: T[], random: () => number): T[] {
  return list
    .map((item) => ({ item, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);
}

/**
 * Xếp câu vào từng chỗ của ma trận. Một câu có thể hợp nhiều dòng, nên khi hết câu cho một dòng thì
 * thử dời câu đang giữ sang dòng khác trước khi báo thiếu.
 */
export function fillRows(
  rows: z.output<typeof drawBodySchema>["rows"],
  items: BankItem[],
  random: () => number = Math.random,
) {
  const choices = rows.map(({ topic, level, type }) =>
    mix(
      items.filter(
        ({ question }) =>
          (topic === null || topicKey(question.topic ?? "") === topicKey(topic)) &&
          (level === null || question.level === level) &&
          (type === null || question.type === type),
      ),
      random,
    ),
  );
  const slots = rows.flatMap(({ count }, row) => Array.from({ length: count }, () => row));
  const holder = new Map<BankItem, number>();
  const place = (slot: number, tried: Set<BankItem>): boolean => {
    for (const item of choices[slots[slot] ?? 0] ?? []) {
      if (tried.has(item)) continue;
      tried.add(item);
      const other = holder.get(item);
      if (other === undefined || place(other, tried)) {
        holder.set(item, slot);
        return true;
      }
    }
    return false;
  };
  const missing = rows.map(() => 0);
  slots.forEach((row, slot) => {
    if (!place(slot, new Set())) missing[row] = (missing[row] ?? 0) + 1;
  });
  return {
    items: [...holder].sort(([, a], [, b]) => a - b).map(([item]) => item),
    missing,
  };
}

export async function drawQuestions(
  db: Database,
  storage: FileStorage | null,
  user: AuthUser,
  { subject, grade, mine, unseen, rows, taken }: z.output<typeof drawBodySchema>,
) {
  const items = await collect(
    db,
    user,
    and(
      eq(quizzes.subject, subject),
      grade === null ? undefined : eq(quizzes.grade, grade),
      mineOnly(user, mine),
    ),
  );
  const drawn = fillRows(
    rows,
    items.filter((i) => !(unseen && i.open) && !taken.includes(i.question.id)),
  );
  const images = await questionImages(
    db,
    storage,
    drawn.items.map((i) => i.question),
  );
  return { ...drawn, images };
}

/** Giữ nguyên mã câu như khi nhân bản, nên em đã được XP của câu này thì không được lần nữa. */
export async function quizFromBank(
  db: Database,
  user: AuthUser,
  { title, subject, grade, questionIds }: z.output<typeof quizFromBankBodySchema>,
): Promise<string> {
  const items = await collect(db, user, eq(quizzes.subject, subject));
  const byId = new Map(items.map(({ question }) => [question.id, question]));
  const questions = questionIds.flatMap((id) => byId.get(id) ?? []);
  if (questions.length !== questionIds.length) {
    throw invalid("questionIds", "Có câu không còn trong ngân hàng. Tải lại trang rồi chọn lại.");
  }
  const [made] = await db
    .insert(quizzes)
    .values({
      title,
      subject,
      grade,
      questionsJson: questions,
      createdBy: user.id,
    })
    .returning({ id: quizzes.id });
  if (!made) throw new Error("Không tạo được bộ câu hỏi");
  return made.id;
}

const holds = (ids: string[]) =>
  sql`exists (select 1 from jsonb_array_elements(${quizzes.questionsJson}) q where q->>'id' in ${ids})`;

/**
 * Ghi chủ đề và mức độ vào mọi bản của câu mà người này sửa được. Học sinh không thấy hai ô này nên
 * bộ đang mở không phải duyệt lại, và không đổi ngày sửa của bộ.
 */
export const tagQuestions = (db: Database, user: AuthUser, tags: QuestionTag[]) =>
  db.transaction(async (tx) => {
    const wanted = new Map(tags.map((tag) => [tag.id, tag]));
    const rows = await tx
      .select({ id: quizzes.id, questionsJson: quizzes.questionsJson })
      .from(quizzes)
      .where(and(visibleTo(quizzes, user), holds([...wanted.keys()])))
      .orderBy(asc(quizzes.id))
      .for("update");
    const found = new Set<string>();
    for (const row of rows) {
      const questions = readQuestions(row.questionsJson).map((q) => {
        const tag = wanted.get(q.id);
        if (!tag) return q;
        found.add(q.id);
        return { ...q, topic: tag.topic, level: tag.level };
      });
      await tx
        .update(quizzes)
        .set({ questionsJson: questions, updatedAt: sql`${quizzes.updatedAt}` })
        .where(eq(quizzes.id, row.id));
    }
    if (found.size !== wanted.size) throw notFound();
  });

/** Các câu cần AI đọc và tên chủ đề đang dùng trong môn, để AI dùng lại thay vì đặt tên mới. */
export async function questionsToTag(db: Database, user: AuthUser, subject: string, ids: string[]) {
  const items = await collect(db, user, eq(quizzes.subject, subject));
  const wanted = items.filter((i) => i.editable && ids.includes(i.question.id));
  if (wanted.length === 0) throw notFound();
  return { items: wanted, topics: countTopics(items).map((t) => t.topic) };
}

export const roomFor = (rows: { count: number }[], taken: string[]) => {
  const total = rows.reduce((sum, r) => sum + r.count, taken.length);
  if (total > MAX_QUESTIONS) {
    throw invalid("rows", `Một đề có tối đa ${MAX_QUESTIONS} câu, ở đây đang là ${total}`);
  }
};
