import { generateText, Output } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import type { Item } from './ingest';

export const UNITS = ['IGD', 'ICU', 'Poli Jantung', 'Poli Anak', 'Farmasi', 'Rawat Inap Lt 3', 'Kasir', 'Laboratorium', 'Radiologi', 'Tidak diketahui'] as const;

// 1) Schema: what the AI must tell us about each message.
const Screen = z.object({
  kind: z.enum(['complaint', 'praise', 'question', 'spam', 'junk']),
  unit: z.enum(UNITS),
  text_masked: z.string().describe('The message with every person name replaced by [NAMA]'),
  issue: z.string().describe('For complaints: the core problem in 3-6 Indonesian words, without the unit. Empty otherwise.'),
});

// 2) Rules.
const SYSTEM = `You screen incoming patient messages for an Indonesian hospital, before triage.

kind:
- complaint: reports a problem with care, safety, service, staff, billing or facilities. Praise mixed with a problem is still a complaint.
- praise: only positive feedback.
- question: asks for information (visiting hours, directions, prices) and reports no problem.
- spam: ads, promotions, selling, links unrelated to the hospital's care.
- junk: empty, a single letter, greetings only, or unreadable.
When unsure between complaint and anything else, choose complaint. A missed complaint costs more than an extra one.

unit: use the unit given by the channel if there is one. Otherwise infer it only when the text names or clearly implies it ("antrian dokter jantung" means Poli Jantung, "ditagih dua kali" means Kasir). If you cannot tell, use "Tidak diketahui". Never guess.

text_masked: copy the message exactly, but replace every person's name (patients, family, staff, with or without titles like Tn., Ny., Ns., dr.) with [NAMA]. Keep existing tags like [HP], [EMAIL], [NIK], [NO_RM].`;

// 3) One call per message.
export async function screen(item: Item) {
  const { output } = await generateText({
    model: anthropic('claude-opus-5-5'),
    system: SYSTEM,
    prompt: `Unit from channel: ${item.unit ?? 'none'}\nMessage: ${item.text}`,
    output: Output.object({ schema: Screen }),
    providerOptions: { anthropic: { effort: 'low' } },
  });
  return output;
}