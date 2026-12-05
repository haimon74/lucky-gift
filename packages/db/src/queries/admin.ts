import { eq, lt } from 'drizzle-orm';
import { getDb } from '../client';
import { adminSessions } from '../schema';

export async function createSession(id: string): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  const expiresAt = now + 24 * 60 * 60 * 1000;
  await db.insert(adminSessions).values({ id, createdAt: now, expiresAt }).run();
}

export async function getSession(id: string): Promise<{ expiresAt: number } | null> {
  const db = await getDb();
  const session = await db
    .select({ expiresAt: adminSessions.expiresAt })
    .from(adminSessions)
    .where(eq(adminSessions.id, id))
    .get();

  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    await db.delete(adminSessions).where(eq(adminSessions.id, id)).run();
    return null;
  }

  return { expiresAt: session.expiresAt };
}

export async function deleteSession(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(adminSessions).where(eq(adminSessions.id, id)).run();
}

export async function deleteExpiredSessions(): Promise<void> {
  const db = await getDb();
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, Date.now())).run();
}
