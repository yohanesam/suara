import type { Dashboard } from '@/lib/dashboard';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function TopProblems({ top }: { top: Dashboard['top'] }) {
  const max = Math.max(1, ...top.map((t) => t.impact));
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Masalah teratas minggu ini</CardTitle>
        <CardDescription>Dampak = jumlah × keparahan rata-rata × jumlah unit. Tema safety selalu di atas.</CardDescription>
      </CardHeader>
      <CardContent>
        {top.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada keluhan minggu ini.</p> : (
          <ol className="space-y-4">
            {top.map((t, i) => (
              <li key={t.name} className="space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium"><span className="mr-2 text-muted-foreground tabular-nums">{i + 1}.</span>{t.name}</p>
                  <div className="flex shrink-0 gap-1">
                    {t.safety && <Badge variant="destructive">Safety</Badge>}
                    <Badge variant="outline" className="tabular-nums">{Math.round(t.impact * 10) / 10}</Badge>
                  </div>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className={`h-full rounded-full ${t.safety ? 'bg-destructive' : 'bg-primary'}`} style={{ width: `${(t.impact / max) * 100}%` }} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {[...new Set(t.members.map((m) => m.unit))].join(', ')} · {t.frequency} keluhan · keparahan {Math.round(t.severity * 10) / 10} · {t.spread} unit
                </p>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
