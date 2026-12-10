import { readFileSync } from 'node:fs';
import { Client } from 'pg';
import { DATABASE_URL } from '../lib/db';

// Creates the database (if missing) and the themes tables. Safe to run again.
async function main() {
  const url = new URL(DATABASE_URL);
  const name = url.pathname.slice(1);

  // 1) Connect to the default "postgres" database to create ours.
  const admin = new Client({ connectionString: Object.assign(new URL(DATABASE_URL), { pathname: '/postgres' }).toString() });
  await admin.connect();
  const { rowCount } = await admin.query('select 1 from pg_database where datname = $1', [name]);
  if (!rowCount) { await admin.query(`create database "${name}"`); console.log(`Created database ${name}`); }
  await admin.end();

  // 2) Run db/themes.sql inside it.
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  await client.query(readFileSync('db/themes.sql', 'utf8'));
  await client.end();
  console.log(`Tables ready in ${name}`);
}
main();
