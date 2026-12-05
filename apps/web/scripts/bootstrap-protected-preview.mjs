import { spawnSync } from 'node:child_process';

if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'codex/lucky-gift-db-preview') {
  throw new Error('Database initialization is only for the isolated Lucky Gift preview branch');
}
if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
  throw new Error('The isolated preview is missing its Turso connection');
}

for (const command of ['migrate', 'seed']) {
  const result = spawnSync('pnpm', ['--dir', '../..', '--filter', '@lucky-gift/db', 'run', command], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
