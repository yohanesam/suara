import { generateText, Output } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';

export type Complaint = { id: number; unit: string; issue: string; text: string; priority: 'P1' | 'P2' | 'P3'; safety_flag: boolean };

// ---------- Part A: AI matches ONE new complaint to a theme ----------
// (Level 4 grouped a whole batch at once. In the live app complaints arrive one by one,
//  so the AI picks an existing theme, or names a new one.)

const Assign = z.object({
  theme: z.string().describe('An existing theme copied EXACTLY, or a new theme name of 3-6 Indonesian words'),
  is_new: z.boolean(),
});

const SYSTEM = `You match one new patient complaint from an Indonesian hospital to a complaint theme.

- A theme is one underlying problem. Match by meaning, not by matching words: "antri 4 jam" and "dokter datang terlambat" can be the same theme.
- Pick an existing theme only if it is clearly the same problem. Copy its name exactly.
- Otherwise create a new theme: the problem in 3-6 Indonesian words, without the unit name.`;

export async function assignTheme(complaint: { unit: string; issue: string; text: string }, existing: string[]) {
  const { output } = await generateText({
    model: anthropic('claude-opus-5-5'),
    system: SYSTEM,
    prompt: `Existing themes:\n${existing.map((t) => `- ${t}`).join('\n') || '(none yet)'}\n\nNew complaint [${complaint.unit}] ${complaint.issue}: ${complaint.text}`,
    output: Output.object({ schema: Assign }),
    providerOptions: { anthropic: { effort: 'low' } },
  });
  // Validator: "existing" must really exist, otherwise it's a new theme.
  const isNew = !existing.includes(output.theme);
  return { theme: output.theme.trim(), is_new: isNew };
}

// ---------- Part C: plain code scores impact ----------

const SEVERITY = { P1: 5, P2: 3, P3: 1 };

export function score(themes: { name: string; complaint_ids: number[] }[], complaints: Complaint[]) {
  return themes.map((t) => {
    const members = complaints.filter((c) => t.complaint_ids.includes(c.id));
    const frequency = members.length;
    // severity = average (your Level 4 choice)
    const severities = members.map((c) => SEVERITY[c.priority]);
    const severity = severities.reduce((sum, s) => sum + s, 0) / severities.length;
    const spread = new Set(members.map((c) => c.unit).filter((u) => u !== 'Tidak diketahui')).size || 1;
    return {
      ...t,
      members,
      frequency,
      severity,
      spread,
      impact: frequency * severity * spread,
      safety: members.some((c) => c.safety_flag),
    };
  // safety themes first, then by impact
  }).sort((a, b) => Number(b.safety) - Number(a.safety) || b.impact - a.impact);
}