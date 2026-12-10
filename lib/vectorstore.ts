import { supabase } from './supabase';
import { EMBED_MODEL, embedDocuments, embedQuery } from './embed';

export type Knowledge = { id: number; unit: string; theme: string; action: string; status: string };
export type Hit = { entry: Knowledge; score: number };

// The text we embed for each entry. Same format everywhere, or matching gets worse.
const toText = (k: { unit: string; theme: string }) => `${k.unit}: ${k.theme}`;

// Add one or more entries: embed, then save text + vector + model name together.
export async function addKnowledge(entries: Omit<Knowledge, 'id'>[]) {
  const vectors = await embedDocuments(entries.map(toText));
  const rows = entries.map((e, i) => ({ ...e, embedding: vectors[i], embed_model: EMBED_MODEL }));
  const { data, error } = await supabase.from('knowledge').insert(rows).select('id, unit, theme, action, status');
  if (error) throw new Error(error.message);
  return data as Knowledge[];
}

// Search: embed the complaint, let the database find the top k for the CURRENT model only.
export async function searchKnowledge(complaint: string, k = 3): Promise<Hit[]> {
  const query_embedding = await embedQuery(complaint);
  const { data, error } = await supabase.rpc('match_knowledge', {
    query_embedding, filter_model: EMBED_MODEL, match_count: k,
  });
  if (error) throw new Error(error.message);
  return (data as (Knowledge & { score: number })[]).map(({ score, ...entry }) => ({ entry, score }));
}