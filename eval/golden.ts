import { readFileSync } from 'node:fs';
import { weekStarts } from '../data/weeks';
import type { NewComplaint } from '../lib/theme-board';

// A golden item = a complaint + the answer an expert would give. The AI never sees these labels.
export type Golden = {
  id: string; text: string; source: string;
  week: number;        // 1..4, 4 = this week
  unit: string;        // expected unit
  theme: string;       // expected theme label (only used to check grouping)
  safety: boolean;     // expected keselamatan?
  trap?: string; likes?: number;
};
export const golden: Golden[] = JSON.parse(readFileSync('eval/golden.json', 'utf8'));

// Give each golden item a real date inside its week, so trends work. Same dates every run, never in the future.
export function toComplaints(items: Golden[]): NewComplaint[] {
  const weeks = weekStarts();
  return items.map((g, i) => {
    const monday = new Date(`${weeks[g.week - 1]}T08:00:00+07:00`).getTime();
    const date = Math.min(monday + (i % 6) * 86400e3 + (i % 5) * 3600e3, Date.now() - 60e3);
    return { ref: g.id, source: g.source, received_at: new Date(date).toISOString(), text: g.text };
  });
}
