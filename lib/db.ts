import { Pool } from 'pg';

// One connection pool for the whole app. Local Postgres from ~/Code/local-stack by default.
export const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/suara';
export const db = new Pool({ connectionString: DATABASE_URL });

// pgvector wants a vector as text like "[0.1,0.2,...]". We send it that way and cast with ::vector in SQL.
export const toVector = (v: number[]) => `[${v.join(',')}]`;
// ...and it comes back as the same kind of text, so we parse it into numbers again.
export const fromVector = (s: string) => JSON.parse(s) as number[];
