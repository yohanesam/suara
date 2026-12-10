import { generateText, Output } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';

export type WeekRow = { week: string; unit: string; theme: string; total: number; after_10am: number; safety: number };

// ---------- Part A: plain code finds spikes ----------
// A spike = this week is at least 2x the average of the weeks before it, AND at least 5 complaints.
// (The minimum stops "1 → 3 complaints" from counting as a spike.)
export function detectSpikes(rows: WeekRow[]) {
  const groups = new Map<string, WeekRow[]>();
  for (const r of rows) {
    const key = `${r.unit} | ${r.theme}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  const spikes = [];
  for (const weeks of groups.values()) {
    weeks.sort((a, b) => a.week.localeCompare(b.week));
    for (let i = 1; i < weeks.length; i++) {
      const before = weeks.slice(0, i);
      const baseline = before.reduce((sum, w) => sum + w.total, 0) / before.length;
      const now = weeks[i];
      if (now.total >= 5 && now.total >= 2 * baseline) {
        spikes.push({
          ...now,
          baseline: Math.round(baseline * 10) / 10,
          ratio: Math.round((now.total / baseline) * 10) / 10,
          extra: Math.round(now.total - baseline), // complaints above normal
          history: weeks.map((w) => w.total),
        });
      }
    }
  }
  return spikes.sort((a, b) => b.extra - a.extra); // biggest real increase first
}
export type Spike = ReturnType<typeof detectSpikes>[number];

// ---------- Part B: AI explains the driver ----------
const Driver = z.object({
  headline: z.string().describe('One sentence in Indonesian with the key numbers'),
  driver: z.string().describe('The likely cause, based ONLY on the sample complaints'),
  check: z.string().describe('One concrete thing the unit head should check first'),
});

const SYSTEM = `You explain complaint spikes to a hospital quality team, in Indonesian.
You get the numbers (already calculated, they are correct) and sample complaints from the spike week.
- Use the numbers exactly as given. Never calculate new ones.
- The driver must come from what the sample complaints actually say. If they don't show a clear cause, say so.
- Be short and concrete.`;

export async function explainSpike(spike: Spike, samples: string[]) {
  const facts = [
    `Unit: ${spike.unit}`, `Tema: ${spike.theme}`, `Minggu mulai: ${spike.week}`,
    `Jumlah minggu ini: ${spike.total} (rata-rata minggu sebelumnya: ${spike.baseline}, ${spike.ratio}x lipat)`,
    `Riwayat per minggu: ${spike.history.join(', ')}`,
    `Masuk setelah jam 10 pagi: ${spike.after_10am} dari ${spike.total}`,
    `Kasus safety: ${spike.safety}`,
  ].join('\n');

  const { output } = await generateText({
    model: anthropic('claude-opus-5-5'),
    system: SYSTEM,
    prompt: `${facts}\n\nContoh keluhan minggu ini:\n${samples.map((s) => `- ${s}`).join('\n')}`,
    output: Output.object({ schema: Driver }),
    providerOptions: { anthropic: { effort: 'low' } },
  });
  return output;
}