import { knowledge } from '../data/knowledge';
import { supabase } from '../lib/supabase';
import { EMBED_MODEL } from '../lib/embed';
import { addKnowledge } from '../lib/vectorstore';

// Re-index: delete this model's rows, then embed and insert everything again.
// Safe to run as often as you like. Run it again whenever you switch embedding model.
async function main() {
  const { error } = await supabase.from('knowledge').delete().eq('embed_model', EMBED_MODEL);
  if (error) throw new Error(error.message);

  const saved = await addKnowledge(knowledge.map(({ id, ...rest }) => rest));
  console.log(`Saved ${saved.length} past issues to Supabase with ${EMBED_MODEL}.`);
}

main();