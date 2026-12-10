import { generateText, Output } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { db, toVector } from './db';
import { embedForSimilarity } from './embed';

// ---------- Step F: the manager asks a question (RAG over complaints) ----------
// R: pgvector finds the complaints closest in meaning to the question.
// A: we add the theme numbers (counted by code, so they're correct).
// G: AI writes a short answer, quoting only complaints we gave it.

const Answer = z.object({
  jawaban: z.string().describe('2-4 kalimat bahasa Indonesia, pakai angka persis dari data'),
  kutipan_ids: z.array(z.number()).describe('Id keluhan yang mendukung jawaban, maksimal 3'),
});

const SYSTEM = `Kamu membantu kepala mutu rumah sakit memahami keluhan pasien.
- Jawab hanya dari data yang diberikan: angka tema (sudah dihitung, benar) dan keluhan yang ditemukan.
- Pakai angka persis seperti tertulis. Jangan menghitung angka baru.
- Jika data tidak cukup untuk menjawab, katakan begitu.
- Singkat dan konkret.`;

export async function ask(question: string, k = 12) {
  // R) retrieve: "<=>" is pgvector's cosine distance. Smallest distance = closest meaning.
  const [q] = await embedForSimilarity([question]);
  const { rows: hits } = await db.query(
    `select c.id, c.text, c.source, c.ringkasan, c.received_at, t.nama as tema
       from complaints c left join themes t on t.id = c.theme_id
      order by c.embedding <=> $1::vector limit $2`,
    [toVector(q), k],
  );
  const { rows: themes } = await db.query('select nama, total, weekly, rising, merah, channels from themes order by merah desc, total desc');

  // A) augment: numbers + evidence go into the prompt
  const facts = themes.map((t) => `- ${t.merah ? '[MERAH] ' : ''}${t.nama}: ${t.total} keluhan, per minggu ${t.weekly.join(' → ')}, naik ${t.rising} minggu berturut-turut, kanal: ${t.channels.join(', ')}`).join('\n');
  const evidence = hits.map((h) => `#${h.id} (${h.source}, tema: ${h.tema ?? '-'}) "${h.text}"`).join('\n');

  // G) generate
  const { output } = await generateText({
    model: anthropic('claude-opus-5-5'),
    system: SYSTEM,
    prompt: `Pertanyaan: ${question}\n\nAngka per tema (4 minggu terakhir, lama → baru):\n${facts}\n\nKeluhan yang paling relevan:\n${evidence}`,
    output: Output.object({ schema: Answer }),
    providerOptions: { anthropic: { effort: 'low' } },
  });

  // Validator: quotes must come from what we retrieved.
  const quotes = output.kutipan_ids.map((id) => hits.find((h) => h.id === id)).filter(Boolean).slice(0, 3);
  return { jawaban: output.jawaban, quotes: quotes as { id: number; text: string; source: string }[] };
}
