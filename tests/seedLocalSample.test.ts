import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const projectPath = (relativePath: string) => fileURLToPath(new URL(relativePath, import.meta.url));

test('the local seed reset only clears tables that still exist after every migration', async () => {
  const migrationsPath = projectPath('../db/migrations/');
  const tables = new Set<string>();

  for (const fileName of (await readdir(migrationsPath)).sort()) {
    const sql = await readFile(`${migrationsPath}/${fileName}`, 'utf8');
    const statements =
      /(CREATE TABLE(?: IF NOT EXISTS)?|DROP TABLE(?: IF EXISTS)?|ALTER TABLE \w+ RENAME TO) (\w+)/g;

    for (const [statement, action, name] of Array.from(sql.matchAll(statements))) {
      if (action.startsWith('CREATE')) tables.add(name);
      else if (action.startsWith('DROP')) tables.delete(name);
      else {
        tables.delete(statement.split(' ')[2]);
        tables.add(name);
      }
    }
  }

  const script = await readFile(projectPath('../scripts/seed-local-sample.mjs'), 'utf8');
  const cleared = Array.from(script.matchAll(/'DELETE FROM (\w+);'/g), match => match[1]);

  assert.ok(cleared.includes('cultures'));
  assert.deepEqual(
    cleared.filter(name => !tables.has(name)),
    []
  );
});
