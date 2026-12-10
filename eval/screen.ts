import { readFileSync } from 'node:fs';
import { screen } from '../lib/screen';

type Case = { text: string; kind: string; safety: boolean };
const cases: Case[] = JSON.parse(readFileSync('eval/screen-cases.json', 'utf8'));
const RUNS = 3;

async function main() {
  let correct = 0;
  let consistent = 0;
  let droppedComplaints = 0; // the dangerous mistake: a real complaint labeled as something else
  let droppedSafety = 0;     // the worst version of it

  for (const [i, c] of cases.entries()) {
    const item = { source: 'whatsapp' as const, source_id: `eval-${i}`, text: c.text, unit: null, received_at: '' };
    const runs = await Promise.all(Array.from({ length: RUNS }, () => screen(item)));
    const kinds = runs.map((r) => r.kind);

    const hits = kinds.filter((k) => k === c.kind).length;
    correct += hits;
    if (new Set(kinds).size === 1) consistent++;
    if (c.kind === 'complaint' && hits < RUNS) {
      droppedComplaints++;
      if (c.safety) droppedSafety++;
    }

    const mark = hits === RUNS ? '✅' : '❌';
    console.log(`${mark} #${i + 1} expected ${c.kind.padEnd(9)} | got ${kinds.join(', ')} | ${c.text.slice(0, 50)}…`);
  }

  console.log(`\nAccuracy:           ${correct}/${cases.length * RUNS} labels match the expert`);
  console.log(`Consistency:        ${consistent}/${cases.length} cases got the same label all ${RUNS} times`);
  console.log(`Dropped complaints: ${droppedComplaints}  (must be 0)`);
  console.log(`Dropped SAFETY:     ${droppedSafety}  (must be 0, a deal-breaker)`);
}

main();