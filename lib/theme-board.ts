import { db, toVector, fromVector } from './db';
import { maskPII } from './ingest';
import { normalize } from './normalize';
import { embedForSimilarity } from './embed';
import { group, score, rank, type Row } from './grouping';
import { nameTheme } from './name-theme';
import { weekStarts } from '../data/weeks';

export type NewComplaint = { ref?: string; source: string; received_at: string; text: string };

// Run fn on every item, at most `limit` at the same time (so we don't hit API rate limits).
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// ---------- Steps A + B: new complaints in ----------
export async function addComplaints(items: NewComplaint[]) {
  const texts = items.map((it) => maskPII(it.text));                // code: mask phone, email, NIK
  const normalized = await mapLimit(texts, 8, (t) => normalize(t)); // A) AI: slang → ringkasan_baku + labels
  const vectors = await embedForSimilarity(normalized.map((n) => n.ringkasan_baku)); // B) embed the SUMMARY

  for (const [i, it] of items.entries()) {
    const n = normalized[i];
    await db.query(
      `insert into complaints (ref, source, received_at, text, ringkasan, unit, aspek, urgensi, embedding)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::vector)`,
      [it.ref ?? null, it.source, it.received_at, texts[i], n.ringkasan_baku, n.unit, n.aspek, n.urgensi, toVector(vectors[i])],
    );
  }
  return normalized;
}

// ---------- Steps C + D: rebuild all themes from the complaints table ----------
export async function rebuildThemes() {
  const { rows } = await db.query(`select id, ref, source, received_at, text, ringkasan, unit, aspek, urgensi, embedding::text as embedding from complaints`);
  const all: Row[] = rows.map((r) => ({ ...r, embedding: fromVector(r.embedding) }));

  const groups = group(all);                     // C) code: unit + aspek, then vectors
  const named = await mapLimit(groups, 6, nameTheme); // C) AI: name + 3 quotes
  const weeks = weekStarts();
  const themes = rank(groups.map((members, i) => ({
    ...named[i],
    unit: members[0].unit,
    aspek: members[0].aspek,
    memberIds: members.map((m) => m.id),
    ...score(members, weeks),                     // D) code: counts, trend, channels, red flag
  })));

  // Save: wipe old themes, write new ones, point each complaint at its theme.
  await db.query('update complaints set theme_id = null');
  await db.query('delete from themes');
  for (const t of themes) {
    const { rows: [saved] } = await db.query(
      `insert into themes (nama, unit, aspek, merah, total, weekly, rising, channels, quotes)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
      [t.nama, t.unit, t.aspek, t.merah, t.total, t.weekly, t.rising, t.channels, JSON.stringify(t.quotes)],
    );
    await db.query('update complaints set theme_id = $1 where id = any($2)', [saved.id, t.memberIds]);
  }
  return { weeks, themes };
}
export type Board = Awaited<ReturnType<typeof rebuildThemes>>;

// Pretty print for the terminal (scripts and eval use this).
export function printBoard({ weeks, themes }: Board) {
  console.log(`\nPapan prioritas (minggu ${weeks[0]} s/d ${weeks.at(-1)})\n`);
  for (const [i, t] of themes.entries()) {
    const flag = t.merah ? '🔴' : '  ';
    const trend = t.rising >= 2 ? `  ↗ naik ${t.rising} minggu berturut-turut` : '';
    console.log(`${flag} ${String(i + 1).padStart(2)}. ${t.nama}  — ${t.total} keluhan, ${t.channels.length} kanal (${t.channels.join(', ')}), per minggu ${t.weekly.join(' → ')}${trend}`);
    for (const q of t.quotes) console.log(`        "${q.text}" (${q.source})`);
  }
}
