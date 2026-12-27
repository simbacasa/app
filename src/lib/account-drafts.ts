import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { publishingDrafts as drafts } from "@/db/schema";
import { listingPhotoError } from "./photos";
import type { DraftSnapshot } from "./account-draft-types";
import type { PostKind, Tx } from "./post-limits";
import { Refusal } from "./refusal";

export const draftId = z.uuidv4();
export const draftRevision = z.number().int().min(1).max(2147483646);
const kindSchema = z.enum(["offer", "search"]);
export const draftWrite = z.object({
  kind: kindSchema,
  version: z.union([z.literal(0), draftRevision]),
  snapshot: z.record(z.string(), z.unknown()),
});

export function draftSnapshotError(kind: PostKind, snapshot: DraftSnapshot, ownerId: string) {
  const keys = snapshot.photoKeys;
  if (keys === undefined) return null;
  if (kind !== "offer" || !Array.isArray(keys) || keys.some(key => typeof key !== "string")) {
    return "Check the photographs in this draft.";
  }
  return listingPhotoError(keys, ownerId, [], true);
}

function active(ownerId: string, id?: string) {
  return and(eq(drafts.ownerId, ownerId), isNotNull(drafts.snapshot), id ? eq(drafts.id, id) : undefined);
}

export async function listAccountDrafts(ownerId: string) {
  return getDb().select().from(drafts).where(active(ownerId)).orderBy(desc(drafts.updatedAt));
}

/** Which kinds of draft a member has, one entry per draft, without loading what they wrote. */
export async function accountDraftKinds(ownerId: string): Promise<PostKind[]> {
  const rows = await getDb().select({ kind: drafts.kind }).from(drafts).where(active(ownerId));
  return rows.map(row => row.kind);
}

export async function getAccountDraft(ownerId: string, id: string) {
  const [draft] = await getDb().select().from(drafts).where(active(ownerId, id));
  return draft;
}

export async function saveAccountDraft(ownerId: string, id: string, input: z.infer<typeof draftWrite>) {
  const { kind, version, snapshot } = input;
  const db = getDb();
  const result = version === 0
    ? await db.insert(drafts).values({ id, ownerId, kind, snapshot, version: 1 }).onConflictDoNothing().returning({ version: drafts.version })
    : await db.update(drafts).set({ snapshot, version: version + 1, updatedAt: new Date() })
      .where(and(active(ownerId, id), eq(drafts.kind, kind), eq(drafts.version, version))).returning({ version: drafts.version });
  if (result[0]) return result[0];
  const current = await getAccountDraft(ownerId, id);
  // A retry after a lost response may have already saved this exact revision.
  if (!current || current.kind !== kind || current.version !== version + 1) return null;
  const [same] = await db.select({ id: drafts.id }).from(drafts)
    .where(and(active(ownerId, id), eq(drafts.version, current.version), sql`${drafts.snapshot} = ${JSON.stringify(snapshot)}::jsonb`));
  return same ? { version: current.version } : null;
}

export async function retireAccountDraft(ownerId: string, id: string, version: number, tx?: Tx, kind?: PostKind) {
  const [retired] = await (tx ?? getDb()).update(drafts).set({ snapshot: null, version: version + 1, updatedAt: new Date() })
    .where(and(active(ownerId, id), eq(drafts.version, version), kind ? eq(drafts.kind, kind) : undefined))
    .returning({ id: drafts.id });
  return Boolean(retired);
}

const publicationDraft = z.object({ id: draftId, version: draftRevision });

export class DraftConflict extends Refusal {}
export function draftConflictResponse(error: unknown) {
  return error instanceof DraftConflict
    ? Response.json({ error: "This draft has changed or is no longer available. Open My Posts for the latest version." }, { status: 409 })
    : null;
}

export async function consumePublicationDraft(tx: Tx, ownerId: string, kind: PostKind, attempt: string | null, body: unknown) {
  if (!body || typeof body !== "object" || !("accountDraft" in body)) return;
  const parsed = publicationDraft.safeParse(body.accountDraft);
  if (!parsed.success || parsed.data.id !== attempt ||
      !await retireAccountDraft(ownerId, parsed.data.id, parsed.data.version, tx, kind)) throw new DraftConflict();
}
