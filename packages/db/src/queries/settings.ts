import { eq } from 'drizzle-orm';
import { getDb } from '../client';
import { settings } from '../schema';
import type { SettingEntry } from '@lucky-gift/shared';

export async function getAllSettings(): Promise<SettingEntry[]> {
  const db = await getDb();
  const rows = await db.select().from(settings).all();
  return rows.map((r) => ({
    key: r.key,
    value: r.value,
    description: r.description ?? undefined,
  }));
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.select().from(settings).where(eq(settings.key, key)).get();
  return row?.value ?? null;
}

export async function updateSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.update(settings)
    .set({ value, updatedAt: Date.now() })
    .where(eq(settings.key, key))
    .run();
}

export async function updateSettings(entries: { key: string; value: string }[]): Promise<void> {
  for (const entry of entries) {
    await updateSetting(entry.key, entry.value);
  }
}
