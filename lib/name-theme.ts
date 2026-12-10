import { generateText, Output } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import type { Row } from './grouping';

// ---------- Step C (AI part): name the theme and pick 3 quotes ----------
// Code decided WHICH complaints belong together. AI only writes the name a manager understands
// and picks quotes that show the different ways patients said it.

const Named = z.object({
  nama: z.string().describe('3-7 kata bahasa Indonesia: masalah + unit, misalnya "Lama menunggu obat di farmasi"'),
  kutipan_ids: z.array(z.number()).describe('Id dari 3 keluhan yang paling mewakili, dengan gaya bahasa yang berbeda-beda'),
});

const SYSTEM = `Kamu memberi nama tema keluhan untuk tim mutu rumah sakit.
Kamu menerima sekelompok keluhan yang sudah dikelompokkan karena masalahnya sama.
- nama: 3-7 kata, bahasa Indonesia yang jelas untuk manajer, sebut masalah dan unitnya. Jika unit "tidak_jelas", tulis "(unit tidak jelas)" di akhir nama.
- kutipan_ids: pilih 3 keluhan (atau semua jika kurang dari 3) yang paling mewakili dan gaya bahasanya paling berbeda. Hanya id yang ada di daftar.`;

export async function nameTheme(members: Row[]) {
  const list = members.map((m) => `#${m.id} [${m.unit}, ${m.aspek}] ${m.ringkasan} | asli: "${m.text}"`).join('\n');
  const { output } = await generateText({
    model: anthropic('claude-opus-5-5'),
    system: SYSTEM,
    prompt: `Keluhan dalam kelompok ini (${members.length}):\n${list}`,
    output: Output.object({ schema: Named }),
    providerOptions: { anthropic: { effort: 'low' } },
  });

  // Validator: quotes must be real members of THIS theme. Unknown ids are dropped, gaps filled in by code.
  const want = Math.min(3, members.length);
  const ids = [...new Set(output.kutipan_ids)].filter((id) => members.some((m) => m.id === id)).slice(0, want);
  for (const m of members) if (ids.length < want && !ids.includes(m.id)) ids.push(m.id);
  const quotes = ids.map((id) => members.find((m) => m.id === id)!).map((m) => ({ id: m.id, text: m.text, source: m.source }));

  return { nama: output.nama.trim(), quotes };
}
