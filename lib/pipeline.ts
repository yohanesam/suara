import 'server-only';
import { supabase } from './supabase';
import { maskPII, type Item } from './ingest';
import { screen } from './screen';
import { triage } from './triage';
import { assignTheme } from './themes';
import { searchKnowledge } from './vectorstore';
import { answer } from './rag';

// The whole journey of ONE message, in the order of your teammate's schema:
//   mask PII (code) → screen: complaint or junk? (AI) → triage: how urgent? (AI)
//   → theme (AI) → known issue? (RAG: vectors + AI) → save (code)
export async function processItem(item: Item) {
  const text = maskPII(item.text);
  const screened = await screen({ ...item, text });
  if (screened.kind !== 'complaint') {
    return { saved: false as const, kind: screened.kind, text: screened.text_masked };
  }

  const clean = screened.text_masked; // PII-masked by regex AND names masked by AI
  const unit = screened.unit;

  // Independent steps run at the same time.
  const [triaged, hits, existing] = await Promise.all([
    triage(clean),
    searchKnowledge(`${unit}: ${clean}`),
    supabase.from('processed_complaints').select('theme').then(({ data }) => [...new Set((data ?? []).map((r) => r.theme))]),
  ]);
  if (!triaged) throw new Error('Triage returned nothing');

  const [themed, known] = await Promise.all([
    assignTheme({ unit, issue: screened.issue, text: clean }, existing),
    answer(clean, hits),
  ]);

  const { data: row, error } = await supabase.from('processed_complaints').insert({
    received_at: item.received_at,
    source: item.source,
    unit,
    theme: themed.theme,
    priority: triaged.priority,
    safety_flag: triaged.safety_flag,
    text: clean,
  }).select('id').single();
  if (error) throw new Error(error.message);

  const matched = known.matched_id ? hits.find((h) => h.entry.id === known.matched_id)?.entry ?? null : null;
  return {
    saved: true as const,
    id: row.id as number,
    kind: screened.kind,
    text: clean,
    unit,
    theme: themed.theme,
    newTheme: themed.is_new,
    priority: triaged.priority,
    safety: triaged.safety_flag,
    summary: triaged.summary,
    reasoning: triaged.reasoning,
    known: { isKnown: known.known_issue, note: known.note, matched },
  };
}
export type ProcessResult = Awaited<ReturnType<typeof processItem>>;
