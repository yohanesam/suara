import type { Dashboard } from '@/lib/dashboard';
import { Card, CardContent } from '@/components/ui/card';

function Tile({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: 'danger' | 'good' }) {
  return (
    <Card>
      <CardContent className="space-y-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className={`text-3xl font-semibold tabular-nums ${tone === 'danger' ? 'text-destructive' : tone === 'good' ? 'text-emerald-600' : ''}`}>{value}</p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  );
}

const fmtWeek = (w: string | null) => w ? new Date(`${w}T00:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }) : '-';

export function Kpis({ kpi, week }: { kpi: Dashboard['kpi']; week: string | null }) {
  const forward = kpi.avgForwardMinutes;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Tile label="Keluhan minggu ini" value={String(kpi.complaints)} note={`Minggu mulai ${fmtWeek(week)}`} />
      <Tile label="Kasus safety minggu ini" value={String(kpi.safety)} tone={kpi.safety ? 'danger' : undefined} note="Selalu dibuka sebagai kasus" />
      <Tile label="Kasus terbuka" value={String(kpi.openCases)} note={kpi.overdue ? `${kpi.overdue} lewat tenggat` : 'Tidak ada yang lewat tenggat'} tone={kpi.overdue ? 'danger' : undefined} />
      <Tile
        label="Rata-rata waktu diteruskan"
        value={forward === null ? '-' : forward < 120 ? `${forward} mnt` : `${Math.round(forward / 60)} jam`}
        note="Sebelumnya: 6 hari (manual)"
        tone={forward !== null ? 'good' : undefined}
      />
    </div>
  );
}
