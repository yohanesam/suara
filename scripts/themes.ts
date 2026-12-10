import { db } from '../lib/db';
import { addComplaints, rebuildThemes, printBoard } from '../lib/theme-board';
import { golden, toComplaints } from '../eval/golden';

// Demo data: load the golden set (4 weeks, 4 channels) and build the priority board.
// WIPES the local complaints and themes tables first.
async function main() {
  await db.query('truncate complaints, themes restart identity');
  const t0 = Date.now();
  const normalized = await addComplaints(toComplaints(golden));
  console.log('Langkah A, contoh slang → bahasa baku:');
  for (const i of [0, 2, 5, 9, 15]) console.log(`  "${golden[i].text}" → ${normalized[i].ringkasan_baku}  [${normalized[i].unit}, ${normalized[i].aspek}, ${normalized[i].urgensi}]`);
  printBoard(await rebuildThemes());
  console.log(`\n${golden.length} keluhan diproses dalam ${Math.round((Date.now() - t0) / 1000)} detik`);
  await db.end();
}
main();
