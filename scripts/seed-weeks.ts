import { supabase } from '../lib/supabase';
import { generateWeeks } from '../data/weeks';

// Demo data only: wipes the table and reloads 4 weeks. Don't run this once real complaints are in there.
async function main() {
  const { error: delError } = await supabase.from('processed_complaints').delete().gte('id', 0);
  if (delError) throw new Error(delError.message);

  const rows = generateWeeks();
  const { error } = await supabase.from('processed_complaints').insert(rows);
  if (error) throw new Error(error.message);
  console.log(`Saved ${rows.length} complaints over 4 weeks.`);
}

main();