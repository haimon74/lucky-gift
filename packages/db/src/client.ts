import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as schema from './schema';

export async function openDatabase() {
  const hostedUrl = process.env['TURSO_DATABASE_URL'];
  const authToken = process.env['TURSO_AUTH_TOKEN'];
  if (hostedUrl || authToken || process.env['VERCEL'] === '1') {
    if (!hostedUrl || !authToken) throw new Error('Turso database URL and auth token are required');
    const client = createClient({ url: hostedUrl, authToken });
    return { client, db: drizzle(client, { schema }) };
  }

  const filename = process.env['DATABASE_URL'] ?? './data/lucky-gift.db';
  const filepath = resolve(/* turbopackIgnore: true */ filename);
  if (filename !== ':memory:') mkdirSync(dirname(filepath), { recursive: true });
  const url = filename === ':memory:' ? 'file::memory:' : pathToFileURL(filepath).href;
  const client = createClient({ url });
  try {
    if (filename !== ':memory:') await client.execute('PRAGMA journal_mode = WAL');
    await client.execute('PRAGMA foreign_keys = ON');
    return { client, db: drizzle(client, { schema }) };
  } catch (error) {
    client.close();
    throw error;
  }
}

let connection: ReturnType<typeof openDatabase> | undefined;

export async function getDb() {
  connection ??= openDatabase().catch(error => {
    connection = undefined;
    throw error;
  });
  return (await connection).db;
}
