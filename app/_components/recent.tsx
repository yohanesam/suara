import type { Dashboard } from '@/lib/dashboard';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const SOURCE: Record<string, string> = { whatsapp: 'WhatsApp', google: 'Google', survey: 'Survei', internal: 'Internal' };
const when = (iso: string) => new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

export function Recent({ rows }: { rows: Dashboard['recentComplaints'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Keluhan terbaru</CardTitle>
        <CardDescription>Setiap keluhan masuk ke tema. Kasus dibuka per tema (lonjakan atau safety), bukan per keluhan, supaya kepala unit tidak dibanjiri pesan.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="min-w-0 space-y-1">
                <p className="text-sm">{r.text}</p>
                <p className="text-xs text-muted-foreground">{when(r.received_at)} · {SOURCE[r.source] ?? r.source} · {r.unit} · tema: {r.theme}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Badge variant={r.priority === 'P1' ? 'destructive' : 'secondary'}>{r.priority}</Badge>
                {r.safety_flag && <Badge variant="destructive">Safety</Badge>}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
