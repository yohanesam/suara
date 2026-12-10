import { db } from '../lib/db';
import { ask } from '../lib/ask';

// Ask a question about the complaints already in the database.
// npx tsx --env-file=.env.local scripts/ask.ts "Kenapa keluhan farmasi naik minggu ini?"
async function main() {
  const question = process.argv[2] ?? 'Kenapa keluhan farmasi naik minggu ini?';
  const { jawaban, quotes } = await ask(question);
  console.log(`\nT: ${question}\n\nJ: ${jawaban}\n`);
  for (const q of quotes) console.log(`   "${q.text}" (${q.source})`);
  await db.end();
}
main();
