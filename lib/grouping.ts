// Steps C (grouping) and D (scoring). Plain code, no AI: same input → same output, every time.

export type Row = {
  id: number; ref: string | null; source: string; received_at: Date; text: string;
  ringkasan: string; unit: string; aspek: string; urgensi: string; embedding: number[];
};

// Cosine similarity: 1 = same meaning, 0 = unrelated. Same formula pgvector uses for <=>.
export function cosine(a: number[], b: number[]) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// ---------- Step C: group ----------
// 1) Bucket by unit + aspek (labels from Step A). Easy to explain: "farmasi, waktu tunggu".
//    Safety complaints get their own bucket, so they can never be hidden inside a big normal theme.
// 2) Inside a bucket, vectors split different problems that share labels
//    (farmasi + fasilitas could be "kursi rusak" and "AC mati"). Similar enough → same theme.
export const THRESHOLD = 0.8;

export function group(rows: Row[], threshold = THRESHOLD): Row[][] {
  const buckets = new Map<string, Row[]>();
  for (const r of rows) {
    const key = `${r.unit}|${r.aspek}|${r.urgensi === 'keselamatan' ? 'merah' : 'biasa'}`;
    buckets.set(key, [...(buckets.get(key) ?? []), r]);
  }

  const themes: Row[][] = [];
  for (const bucket of buckets.values()) {
    const clusters: { members: Row[]; centroid: number[] }[] = [];
    for (const r of bucket) {
      // find the closest existing cluster in this bucket
      let best: (typeof clusters)[number] | null = null;
      let bestSim = -1;
      for (const c of clusters) {
        const sim = cosine(r.embedding, c.centroid);
        if (sim > bestSim) { best = c; bestSim = sim; }
      }
      if (best && bestSim >= threshold) {
        best.members.push(r);
        best.centroid = mean(best.members.map((m) => m.embedding)); // the cluster's "average meaning"
      } else {
        clusters.push({ members: [r], centroid: r.embedding }); // nothing close: start a new theme
      }
    }
    themes.push(...clusters.map((c) => c.members));
  }
  return themes;
}

function mean(vectors: number[][]) {
  return vectors[0].map((_, i) => vectors.reduce((sum, v) => sum + v[i], 0) / vectors.length);
}

// ---------- Step D: score ----------
// Monday of the week (Jakarta time) a date falls in, as "YYYY-MM-DD".
export function weekOf(d: Date) {
  const jkt = new Date(d.getTime() + 7 * 3600e3);
  const daysSinceMonday = (jkt.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(jkt.getUTCFullYear(), jkt.getUTCMonth(), jkt.getUTCDate() - daysSinceMonday)).toISOString().slice(0, 10);
}

// weeks = the last 4 Mondays, oldest first.
export function score(members: Row[], weeks: string[]) {
  const weekly = weeks.map((w) => members.filter((m) => weekOf(m.received_at) === w).length);
  // "naik N minggu berturut-turut": count increases, walking back from this week.
  let rising = 0;
  for (let i = weekly.length - 1; i > 0 && weekly[i] > weekly[i - 1]; i--) rising++;
  return {
    total: members.length,
    weekly,
    rising,
    channels: [...new Set(members.map((m) => m.source))].sort(),
    // The safety rule: ONE keselamatan complaint is enough to turn the whole theme red.
    merah: members.some((m) => m.urgensi === 'keselamatan'),
  };
}

// Priority board order: red first, then how often it happens. Likes and loud words don't count.
export function rank<T extends { merah: boolean; total: number; rising: number }>(themes: T[]) {
  return [...themes].sort((a, b) => Number(b.merah) - Number(a.merah) || b.total - a.total || b.rising - a.rising);
}
