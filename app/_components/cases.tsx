import type { Dashboard } from '@/lib/dashboard';
import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DraftCasesButton, ResolveForm, SendForm } from './case-forms';

type Case = Dashboard['cases'][number];

const when = (iso: string) => new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

function Deadline({ c }: { c: Case }) {
  if (c.status !== 'routed' || c.hours_left === null) return null;
  const hoursLeft = c.hours_left; // computed on the server when the page loads
  return hoursLeft < 0
    ? <Badge variant="destructive">Lewat {Math.ceil(-hoursLeft)} jam</Badge>
    : <Badge variant="outline">Sisa {Math.floor(hoursLeft)} jam</Badge>;
}

const STATUS: Record<string, string> = { draft: 'Draft AI', routed: 'Dikirim', resolved: 'Selesai' };

export function Cases({ cases, approver }: { cases: Case[]; approver: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Kasus & tindak lanjut</CardTitle>
        <CardDescription>AI menyusun draft, Komite Mutu menyetujui, sistem mengirim ke kepala unit lewat Telegram dan menghitung tenggat (safety 24 jam, lainnya 72 jam).</CardDescription>
        {approver && <CardAction><DraftCasesButton /></CardAction>}
      </CardHeader>
      <CardContent>
        {cases.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada kasus.</p> : (
          <ul className="divide-y">
            {cases.map((c) => (
              <li key={c.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground tabular-nums">#{c.id}</span>
                  <p className="font-medium">{c.unit} · {c.theme}</p>
                  <Badge variant={c.status === 'resolved' ? 'secondary' : c.status === 'draft' ? 'outline' : 'default'}>{STATUS[c.status]}</Badge>
                  {c.reason === 'safety' ? <Badge variant="destructive">Safety</Badge> : <Badge variant="outline">Lonjakan</Badge>}
                  <Deadline c={c} />
                </div>

                {c.status === 'draft' && (approver
                  ? <SendForm id={c.id} message={c.message} />
                  : <p className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{c.message}</p>)}

                {c.status === 'routed' && (
                  <>
                    <p className="text-xs text-muted-foreground">Dikirim {when(c.routed_at!)} · tenggat {when(c.due_at!)}</p>
                    {approver && <ResolveForm id={c.id} />}
                  </>
                )}

                {c.status === 'resolved' && (
                  <p className="text-sm text-muted-foreground">
                    Tindakan: {c.action} · selesai dalam {c.age_h < 48 ? `${Math.round(c.age_h)} jam` : `${Math.round(c.age_h / 24)} hari`} · tersimpan sebagai pengetahuan
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
