import { generateText, Output } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import type { Hit } from './vectorstore';

// ---------- A + G: Augment the prompt, then Generate ----------

const Answer = z.object({
  known_issue: z.boolean(),
  matched_id: z.number().nullable().describe('The id of the matching past issue, or null'),
  note: z.string().describe('One or two sentences in Indonesian for the quality team'),
});

const SYSTEM = `You help a hospital quality team decide if a new complaint is a known issue.
You get a new complaint and a few past issues with the action already taken.
- known_issue = true only if a past issue is clearly the same problem in the same place.
- If it is known and the action was "selesai", say the problem has come back and the fix may not have held.
- If it is known and still in progress, say which action is pending.
- If none match, say it is a new issue.
Use ONLY the past issues given. Never invent actions, dates, or ids.`;

export async function answer(complaint: string, hits: Hit[]) {
  const context = hits
    .map(({ entry: e }) => `#${e.id} [${e.unit}] ${e.theme}. Tindakan: ${e.action} Status: ${e.status}`)
    .join('\n');
  const { output } = await generateText({
    model: anthropic('claude-opus-5-5'),
    system: SYSTEM,
    prompt: `Keluhan baru: ${complaint}\n\nMasalah sebelumnya:\n${context}`,
    output: Output.object({ schema: Answer }),
    providerOptions: { anthropic: { effort: 'low' } },
  });

  // Validator: the AI may only cite an issue we actually gave it.
  if (output.matched_id !== null && !hits.some((h) => h.entry.id === output.matched_id)) {
    console.warn(`⚠️ AI cited #${output.matched_id}, which was not retrieved. Treated as unknown.`);
    return { ...output, known_issue: false, matched_id: null };
  }
  return output;
}