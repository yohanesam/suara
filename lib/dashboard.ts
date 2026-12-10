import 'server-only';
import { supabase } from './supabase';
import { detectSpikes, type WeekRow } from './trends';
import { score, type Complaint } from './themes';
import { report } from './cases';

// Everything the dashboard shows, read in one go. No AI here: just counting (code + SQL).
export async function loadDashboard() {
  const { data, error } = await supabase.from('weekly_counts').select('*');
  if (error) throw new Error(error.message);
  const weekly = data as WeekRow[];
  const weeks = [...new Set(weekly.map((r) => r.week))].sort().slice(-4);
  const latest = weeks.at(-1) ?? null;

  // ---- Top problems this week: Level 4's impact formula on Level 6's data ----
  let top: ReturnType<typeof score> = [];
  if (latest) {
    const { data: rows } = await supabase.from('processed_complaints')
      .select('id, unit, theme, text, priority, safety_flag')
      .gte('received_at', new Date(`${latest}T00:00:00+07:00`).toISOString());
    const complaints: Complaint[] = (rows ?? []).map((r) => ({ ...r, issue: r.theme }));
    const byTheme = new Map<string, number[]>();
    for (const c of complaints) byTheme.set(c.issue, [...(byTheme.get(c.issue) ?? []), c.id]);
    top = score([...byTheme].map(([name, complaint_ids]) => ({ name, complaint_ids })), complaints).slice(0, 5);
  }

  // ---- Trends: 4 weeks per unit + theme, with spikes marked ----
  const recent = weekly.filter((r) => weeks.includes(r.week));
  const spikes = detectSpikes(recent);
  const keys = [...new Set(recent.map((r) => `${r.unit}|${r.theme}`))];
  const trend = keys.map((k) => {
    const [unit, theme] = k.split('|');
    const counts = weeks.map((w) => recent.find((r) => r.week === w && r.unit === unit && r.theme === theme)?.total ?? 0);
    return { unit, theme, counts, spikeWeeks: spikes.filter((s) => s.unit === unit && s.theme === theme).map((s) => s.week) };
  }).sort((a, b) => b.counts.at(-1)! - a.counts.at(-1)!);

  // ---- Latest complaints, so a new one is visible right away ----
  const { data: latestRows } = await supabase.from('processed_complaints')
    .select('id, received_at, source, unit, theme, priority, safety_flag, text')
    .order('received_at', { ascending: false }).limit(8);

  // ---- Cases + the KPI the case study cares about ----
  const { rows: cases, avgForward } = await report();
  const thisWeek = recent.filter((r) => r.week === latest);
  const now = Date.now();
  const withDeadline = cases.map((c) => ({ ...c, hours_left: c.due_at ? (Date.parse(c.due_at) - now) / 3600e3 : null }));

  return {
    latest,
    weeks,
    kpi: {
      complaints: thisWeek.reduce((s, r) => s + r.total, 0),
      safety: thisWeek.reduce((s, r) => s + r.safety, 0),
      openCases: cases.filter((c) => c.status !== 'resolved').length,
      overdue: cases.filter((c) => c.overdue).length,
      avgForwardMinutes: avgForward === null ? null : Math.round(avgForward * 60),
    },
    top,
    recentComplaints: latestRows ?? [],
    trend,
    spikes,
    cases: withDeadline.sort((a, b) => order(a.status) - order(b.status) || b.id - a.id),
  };
}
const order = (s: string) => ({ draft: 0, routed: 1, resolved: 2 })[s] ?? 3;
export type Dashboard = Awaited<ReturnType<typeof loadDashboard>>;
