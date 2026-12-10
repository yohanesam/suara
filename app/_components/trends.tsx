import type { Dashboard } from '@/lib/dashboard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ExplainButton } from './explain-button';

const fmt = (w: string) => new Date(`${w}T00:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });

export function Trends({ weeks, trend, spikes }: Pick<Dashboard, 'weeks' | 'trend' | 'spikes'>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tren 4 minggu</CardTitle>
        <CardDescription>Lonjakan = minimal 2× rata-rata minggu sebelumnya <b>dan</b> minimal 5 keluhan. Penyebabnya dijelaskan AI dari isi keluhan.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {spikes.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {spikes.map((s) => (
              <div key={`${s.unit}${s.theme}${s.week}`} className="space-y-2 rounded-xl border p-4">
                <div>
                  <p className="text-sm text-muted-foreground">{s.unit} · minggu {fmt(s.week)}</p>
                  <p className="font-medium">{s.theme}</p>
                </div>
                <p className="text-sm tabular-nums">
                  {s.history.join(' → ')} <span className="font-semibold text-destructive">({s.ratio}× normal, +{s.extra})</span>
                </p>
                <ExplainButton unit={s.unit} theme={s.theme} week={s.week} />
              </div>
            ))}
          </div>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit · tema</TableHead>
              {weeks.map((w) => <TableHead key={w} className="text-right">{fmt(w)}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {trend.map((t) => (
              <TableRow key={`${t.unit}${t.theme}`}>
                <TableCell className="whitespace-normal"><span className="text-muted-foreground">{t.unit} · </span>{t.theme}</TableCell>
                {t.counts.map((n, i) => (
                  <TableCell key={weeks[i]} className={`text-right tabular-nums ${t.spikeWeeks.includes(weeks[i]) ? 'font-semibold text-destructive' : ''}`}>{n}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
