import { generateText, Output } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { supabase } from './supabase';
import { detectSpikes, type WeekRow } from './trends';
import { addKnowledge } from './vectorstore';

const HOURS = 3600 * 1000;

// ---------- 1. DECIDE what needs action (plain code) ----------
// Two reasons to open a case: a spike this week, OR any safety case this week (even without a spike).
async function findProblems() {
  const { data, error } = await supabase.from('weekly_counts').select('*');
  if (error) throw new Error(error.message);
  const rows = data as WeekRow[];
  const latest = rows.map((r) => r.week).sort().at(-1)!;

  const spikes = detectSpikes(rows).filter((s) => s.week === latest)
    .map((s) => ({ unit: s.unit, theme: s.theme, reason: 'spike' as const,
      facts: `${s.total} keluhan minggu ini, normalnya ${s.baseline} (riwayat: ${s.history.join(' → ')}).` }));
  const safety = rows.filter((r) => r.week === latest && r.safety > 0)
    .map((r) => ({ unit: r.unit, theme: r.theme, reason: 'safety' as const,
      facts: `${r.safety} kasus safety minggu ini dari ${r.total} keluhan.` }));

  // Safety first. One problem per unit+theme.
  const all = [...safety, ...spikes];
  return { latest, problems: all.filter((p, i) => all.findIndex((q) => q.unit === p.unit && q.theme === p.theme) === i) };
}

// ---------- 2. DRAFT the message (AI) ----------
const Draft = z.object({ message: z.string().describe('Plain-text Telegram message in Indonesian, max 6 lines') });

const SYSTEM = `You write short Telegram messages from a hospital quality team to a unit head, in Indonesian.
Include: the problem, the numbers given, 1-2 short quotes from the sample complaints, and one concrete first check.
If the reason is safety, start with "⚠️ SAFETY".
Use only the facts and quotes given. No markdown, no links, plain text only.`;

export async function draftMessage(p: { unit: string; theme: string; reason: string; facts: string }, samples: string[]) {
  const { output } = await generateText({
    model: anthropic('claude-opus-5-5'),
    system: SYSTEM,
    prompt: `Unit: ${p.unit}\nTema: ${p.theme}\nAlasan: ${p.reason}\nFakta: ${p.facts}\nContoh keluhan:\n${samples.map((s) => `- ${s}`).join('\n')}`,
    output: Output.object({ schema: Draft }),
    providerOptions: { anthropic: { effort: 'low' } },
  });
  return output.message;
}

export async function createDraftCases() {
  const { latest, problems } = await findProblems();
  const weekStart = new Date(`${latest}T00:00:00+07:00`);
  const created = [];
  const skipped: string[] = [];

  for (const p of problems) {
    const label = `${p.unit} / ${p.theme}`;

    // No duplicates (1): this unit+theme already has an open case
    const { data: open } = await supabase.from('cases').select('id')
      .eq('unit', p.unit).eq('theme', p.theme).neq('status', 'resolved');
    if (open?.length) { skipped.push(`${label}: masih terbuka di kasus #${open[0].id}`); continue; }

    // No duplicates (2): it was resolved, and no complaint came in AFTER the fix
    // (the bug you found in Level 7: the same week's old complaints re-opened a solved case)
    const { data: lastFix } = await supabase.from('cases').select('id, resolved_at')
      .eq('unit', p.unit).eq('theme', p.theme).eq('status', 'resolved')
      .order('resolved_at', { ascending: false }).limit(1);
    const fixedAt = lastFix?.[0]?.resolved_at ? new Date(lastFix[0].resolved_at) : null;
    const since = fixedAt && fixedAt > weekStart ? fixedAt : weekStart;

    const { data: samples } = await supabase.from('processed_complaints').select('text')
      .eq('unit', p.unit).eq('theme', p.theme).gt('received_at', since.toISOString())
      .order('received_at', { ascending: false }).limit(5);
    if (!samples?.length) { skipped.push(lastFix?.length ? `${label}: sudah selesai di kasus #${lastFix[0].id}, belum ada keluhan baru` : `${label}: tidak ada keluhan minggu ini`); continue; }

    const message = await draftMessage(p, samples.map((r) => r.text));
    const { data, error } = await supabase.from('cases')
      .insert({ unit: p.unit, theme: p.theme, reason: p.reason, message }).select().single();
    if (error) throw new Error(error.message);
    created.push(data);
  }
  return { created, skipped };
}

// ---------- 3. ACT: a person approves, code sends (plain code) ----------
async function sendTelegram(text: string) {
  const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text }), // plain text: no HTML/markdown (Group C!)
  });
  if (!res.ok) throw new Error(`Telegram: ${await res.text()}`);
}

// The approver may edit the AI draft before sending: the human has the last word.
export async function routeCase(id: number, editedMessage?: string) {
  const { data: c, error } = await supabase.from('cases').select('*').eq('id', id).single();
  if (error) throw new Error(error.message);
  if (c.status !== 'draft') throw new Error(`Kasus #${id} sudah ${c.status}`);

  const message = editedMessage?.trim() || c.message;
  await sendTelegram(`[Kasus #${id}]\n${message}`);
  const now = new Date();
  const due = new Date(now.getTime() + (c.reason === 'safety' ? 24 : 72) * HOURS);
  await supabase.from('cases').update({ status: 'routed', message, routed_at: now.toISOString(), due_at: due.toISOString() }).eq('id', id);
  return { ...c, due_at: due.toISOString() };
}

// ---------- 4. CLOSE the loop: the action becomes knowledge (5b!) ----------
export async function resolveCase(id: number, action: string) {
  const { data: c, error } = await supabase.from('cases').select('*').eq('id', id).single();
  if (error) throw new Error(error.message);
  if (c.status !== 'routed') throw new Error(`Kasus #${id} belum dikirim, atau sudah selesai`);
  await supabase.from('cases').update({ status: 'resolved', action, resolved_at: new Date().toISOString() }).eq('id', id);
  const [k] = await addKnowledge([{ unit: c.unit, theme: c.theme, action, status: 'selesai' }]);
  return k.id; // next time this complaint comes in, RAG will say: "known issue, this was done"
}

// ---------- 5. TRACK: the numbers the case study cares about (plain code) ----------
export async function report() {
  const { data, error } = await supabase.from('cases').select('*').order('id');
  if (error) throw new Error(error.message);
  const now = Date.now();
  const hours = (a: string, b?: string | null) => ((b ? Date.parse(b) : now) - Date.parse(a)) / HOURS;

  const rows = data.map((c) => ({
    ...c,
    age_h: hours(c.created_at, c.resolved_at),
    forward_h: c.routed_at ? hours(c.created_at, c.routed_at) : null,
    overdue: c.status === 'routed' && c.due_at && Date.parse(c.due_at) < now,
  }));
  const forwarded = rows.filter((r) => r.forward_h !== null);
  const avgForward = forwarded.length ? forwarded.reduce((s, r) => s + r.forward_h!, 0) / forwarded.length : null;
  return { rows, avgForward };
}