import { generateText, Output } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';

// 1) The shape of the AI's decision. This is your "schema".
const Triage = z.object({
  category: z.enum(['waiting_time', 'staff_attitude', 'billing', 'clinical_safety', 'facility', 'other']),
  priority: z.enum(['P1', 'P2', 'P3']),
  safety_flag: z.boolean(),
  route_to: z.enum(['Komite Mutu', 'Kepala Ruangan', 'Kasir/Billing', 'Customer Service']),
  summary: z.string().describe('One sentence, in Indonesian'),
  reasoning: z.string().describe('Why this priority, max 2 sentences'),
});

// 2) The rules the AI follows. This is your "prompt".
const SYSTEM = `You triage patient complaints for an Indonesian hospital.

Priorities:
P1 = actual or near-miss harm to a patient, or legal risk. Respond within 1 hour.
P2 = a service failure that delays or affects care, but no harm has happened yet. Respond within 24 hours.
P3 = comfort, facility, or administrative issues that do not affect care. Respond within 3 days.

Rules:
- safety_flag=true only when harm happened or nearly happened: wrong medication or dose, falls, missed or wrong diagnosis, infection.
- If safety_flag is true, priority must be P1.
- Delays caused by admin problems (lost results, scheduling, queues) are P2, not P1, unless the text says the patient got worse.
- Billing and payment errors are P3 unless they block or delay treatment.
- Rude staff is P2 when it affects care, otherwise P3.

Judge only from the complaint text. Never invent facts that are not in it.`;

// 3) One call: complaint text in, validated JSON out.
export async function triage(text: string) {
  const { output } = await generateText({
    model: anthropic('claude-opus-5-5'),
    system: SYSTEM,
    prompt: text,
    output: Output.object({ schema: Triage }),
    providerOptions: { anthropic: { effort: 'low' } }, // think less, answer faster
  });
  return output;
}