'use server';
import { revalidatePath } from 'next/cache';
import { supabase } from '@/lib/supabase';
import { getCurrentUser, requireApprover } from '@/lib/auth';
import { processItem, type ProcessResult } from '@/lib/pipeline';
import { ingestAll, type Item } from '@/lib/ingest';
import { createDraftCases, routeCase, resolveCase } from '@/lib/cases';
import { detectSpikes, explainSpike, type WeekRow } from '@/lib/trends';

// Every action checks WHO is calling first. The UI hiding a button is only convenience.
type Result<T> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : 'Terjadi kesalahan' });

const SOURCES = ['survey', 'google', 'whatsapp', 'internal'] as const;

// ---------- Intake: one new message (any logged-in staff) ----------
export async function submitComplaint(_prev: Result<ProcessResult> | null, formData: FormData): Promise<Result<ProcessResult>> {
  try {
    await getCurrentUser();
    const text = String(formData.get('text') ?? '').trim();
    if (!text) return { ok: false, error: 'Tulis keluhannya dulu.' };
    if (text.length > 2000) return { ok: false, error: 'Maksimal 2000 karakter.' }; // flooding guard (Group C)
    const source = SOURCES.find((s) => s === formData.get('source')) ?? 'internal';
    const item: Item = { source, source_id: `form-${Date.now()}`, text, unit: null, received_at: new Date().toISOString() };
    const data = await processItem(item);
    revalidatePath('/');
    return { ok: true, data };
  } catch (e) { return fail(e); }
}

// ---------- Demo: pull the 12 sample messages from 4 channels through the same pipeline ----------
export async function importChannels(): Promise<Result<{ saved: number; filtered: Record<string, number> }>> {
  try {
    await requireApprover();
    const now = new Date().toISOString();
    const items = ingestAll().map((i) => ({ ...i, received_at: now })); // land in this week's numbers
    const results: ProcessResult[] = [];
    for (let i = 0; i < items.length; i += 4) { // 4 at a time: fast, but kind to the API rate limit
      results.push(...(await Promise.all(items.slice(i, i + 4).map(processItem))));
    }
    const filtered: Record<string, number> = {};
    for (const r of results) if (!r.saved) filtered[r.kind] = (filtered[r.kind] ?? 0) + 1;
    revalidatePath('/');
    return { ok: true, data: { saved: results.filter((r) => r.saved).length, filtered } };
  } catch (e) { return fail(e); }
}

// ---------- Trends: AI explains one spike, on demand (any logged-in staff) ----------
export async function explain(unit: string, theme: string, week: string): Promise<Result<Awaited<ReturnType<typeof explainSpike>>>> {
  try {
    await getCurrentUser();
    // Recompute the numbers on the server: never trust numbers sent from the browser.
    const { data } = await supabase.from('weekly_counts').select('*');
    const spike = detectSpikes(data as WeekRow[]).find((s) => s.unit === unit && s.theme === theme && s.week === week);
    if (!spike) return { ok: false, error: 'Lonjakan tidak ditemukan.' };
    const start = new Date(`${week}T00:00:00+07:00`);
    const { data: samples } = await supabase.from('processed_complaints').select('text')
      .eq('unit', unit).eq('theme', theme)
      .gte('received_at', start.toISOString()).lt('received_at', new Date(start.getTime() + 7 * 86400e3).toISOString())
      .limit(8);
    return { ok: true, data: await explainSpike(spike, (samples ?? []).map((r) => r.text)) };
  } catch (e) { return fail(e); }
}

// ---------- Cases: approver only ----------
export async function draftCases(): Promise<Result<{ created: number; skipped: string[] }>> {
  try {
    await requireApprover();
    const { created, skipped } = await createDraftCases();
    revalidatePath('/');
    return { ok: true, data: { created: created.length, skipped } };
  } catch (e) { return fail(e); }
}

export async function sendCase(id: number, _prev: Result<null> | null, formData: FormData): Promise<Result<null>> {
  try {
    await requireApprover();
    await routeCase(id, String(formData.get('message') ?? ''));
    revalidatePath('/');
    return { ok: true, data: null };
  } catch (e) { return fail(e); }
}

export async function closeCase(id: number, _prev: Result<null> | null, formData: FormData): Promise<Result<null>> {
  try {
    await requireApprover();
    const action = String(formData.get('action') ?? '').trim();
    if (action.length < 5) return { ok: false, error: 'Tulis tindakan yang sudah dilakukan.' };
    await resolveCase(id, action);
    revalidatePath('/');
    return { ok: true, data: null };
  } catch (e) { return fail(e); }
}
