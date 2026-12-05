import { migrate } from 'drizzle-orm/libsql/migrator';
import { openDatabase } from './client';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsFolder = join(__dirname, '..', 'drizzle');

const { client, db } = await openDatabase();
try {
  await migrate(db, { migrationsFolder });
  console.log('Migrations applied successfully');
} finally {
  client.close();
}
