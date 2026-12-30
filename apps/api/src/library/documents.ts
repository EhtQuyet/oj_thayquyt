import type {
  createDocumentInputSchema,
  LibraryDocument,
  saveDocumentBodySchema,
  ShareAction,
  ShareStatus,
  Subject,
  TeacherDocument,
} from "@thayquyt/contracts";
import { type Database, schema } from "@thayquyt/db";
import type { FileStorage } from "@thayquyt/db/storage";
import { and, desc, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import type { AuthUser } from "../auth/sessions.ts";
import { audit, notFound } from "../classes/shared.ts";
import { type Asset, ownFile, toRef } from "../files/store.ts";
import { nextShare, oneVisible, shareAfterEdit, visibleTo } from "./share.ts";

const { documents, mediaAssets, users } = schema;
const PURPOSE = "lesson_file";

const publicPart = async (
  storage: FileStorage | null,
  row: typeof documents.$inferSelect,
  asset: Asset,
): Promise<LibraryDocument> => ({
  id: row.id,
  title: row.title,
  description: row.description,
  subject: row.subject as Subject,
  grade: row.grade,
  file: await toRef(storage, asset),
  updatedAt: row.updatedAt.toISOString(),
});

export async function listDocuments(db: Database, storage: FileStorage | null, subject: Subject) {
  const rows = await db
    .select({ row: documents, asset: mediaAssets })
    .from(documents)
    .innerJoin(mediaAssets, eq(mediaAssets.id, documents.assetId))
    .where(and(eq(documents.share, "open"), eq(documents.subject, subject)))
    .orderBy(sql`${documents.grade} asc nulls first`, desc(documents.createdAt));
  return Promise.all(rows.map(({ row, asset }) => publicPart(storage, row, asset)));
}

export async function listTeacherDocuments(
  db: Database,
  storage: FileStorage | null,
  user: AuthUser,
): Promise<TeacherDocument[]> {
  const rows = await db
    .select({ row: documents, asset: mediaAssets, author: users.displayName })
    .from(documents)
    .innerJoin(mediaAssets, eq(mediaAssets.id, documents.assetId))
    .innerJoin(users, eq(users.id, documents.createdBy))
    .where(visibleTo(documents, user))
    .orderBy(desc(sql`${documents.share} = 'review'`), desc(documents.updatedAt));
  return Promise.all(
    rows.map(async ({ row, asset, author }) => ({
      ...(await publicPart(storage, row, asset)),
      share: row.share as ShareStatus,
      own: row.createdBy === user.id,
      author,
    })),
  );
}

export async function createDocument(
  db: Database,
  { fileId, ...values }: z.output<typeof createDocumentInputSchema>,
  user: AuthUser,
) {
  await ownFile(db, fileId, user.id, PURPOSE);
  await db.insert(documents).values({ ...values, assetId: fileId, createdBy: user.id });
}

/** Khoá dòng tới hết transaction, sau khi biết người gọi được đụng vào. */
async function lock(tx: Database, id: string, user: AuthUser) {
  const [row] = await tx
    .select()
    .from(documents)
    .where(oneVisible(documents, id, user))
    .for("update");
  if (!row) throw notFound();
  return row;
}

export const saveDocument = (
  db: Database,
  id: string,
  { fileId, ...values }: z.output<typeof saveDocumentBodySchema>,
  user: AuthUser,
) =>
  db.transaction(async (tx) => {
    const row = await lock(tx, id, user);
    if (fileId !== row.assetId) await ownFile(tx, fileId, user.id, PURPOSE);
    await tx
      .update(documents)
      .set({ ...values, assetId: fileId, share: shareAfterEdit(row.share, user) })
      .where(eq(documents.id, id));
  });

export const shareDocument = (db: Database, id: string, action: ShareAction, user: AuthUser) =>
  db.transaction(async (tx) => {
    const row = await lock(tx, id, user);
    const share = nextShare(action, user);
    await tx.update(documents).set({ share }).where(eq(documents.id, id));
    await audit(tx, user, "document.share", id, {
      before: { status: row.share },
      after: { status: share, title: row.title },
    });
  });

export const removeDocument = (db: Database, id: string, user: AuthUser) =>
  db.transaction(async (tx) => {
    const row = await lock(tx, id, user);
    await tx.delete(documents).where(eq(documents.id, id));
    await audit(tx, user, "document.delete", id, { before: { title: row.title } });
  });
