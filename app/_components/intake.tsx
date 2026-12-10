'use client';
import { useActionState, useTransition, useState } from 'react';
import { CheckCircle2, Filter, Inbox, Sparkles } from 'lucide-react';
import { submitComplaint, importChannels } from '@/app/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const KIND: Record<string, string> = { praise: 'Pujian', question: 'Pertanyaan', spam: 'Spam', junk: 'Bukan keluhan' };

export function Intake({ approver }: { approver: boolean }) {
  const [state, action, pending] = useActionState(submitComplaint, null);
  const [imported, setImported] = useState<Awaited<ReturnType<typeof importChannels>> | null>(null);
  const [importing, startImport] = useTransition();

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Pesan masuk</CardTitle>
        <CardDescription>AI menyaring, menilai urgensi, mencari tema, dan mengecek masalah lama.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form action={action} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="text">Isi pesan pasien</Label>
            <Textarea id="text" name="text" rows={4} maxLength={2000} placeholder="Contoh: AC di ruang tunggu radiologi mati lagi, panas sekali…" required />
          </div>
          <div className="flex items-center gap-2">
            <select name="source" defaultValue="whatsapp" className="h-8 rounded-2xl border bg-background px-3 text-sm" aria-label="Kanal">
              <option value="whatsapp">WhatsApp</option>
              <option value="google">Google Review</option>
              <option value="survey">Survei</option>
              <option value="internal">Laporan internal</option>
            </select>
            <Button type="submit" disabled={pending}><Sparkles /> {pending ? 'AI sedang membaca…' : 'Proses'}</Button>
          </div>
        </form>

        {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
        {state?.ok && <ProcessedResult r={state.data} />}

        {approver && (
          <div className="space-y-2 border-t pt-4">
            <Button variant="outline" size="sm" disabled={importing} onClick={() => startImport(async () => setImported(await importChannels()))}>
              <Inbox /> {importing ? 'Mengimpor 12 pesan…' : 'Impor contoh dari 4 kanal'}
            </Button>
            {imported && !imported.ok && <p className="text-sm text-destructive">{imported.error}</p>}
            {imported?.ok && (
              <p className="text-sm text-muted-foreground">
                {imported.data.saved} keluhan disimpan. Disaring: {Object.entries(imported.data.filtered).map(([k, n]) => `${n} ${KIND[k] ?? k}`).join(', ') || 'tidak ada'}.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ProcessedResult({ r }: { r: Extract<Awaited<ReturnType<typeof submitComplaint>>, { ok: true }>['data'] }) {
  if (!r.saved) {
    return (
      <div className="flex gap-2 rounded-xl border bg-muted/50 p-3 text-sm">
        <Filter className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <p>Disaring sebagai <b>{KIND[r.kind] ?? r.kind}</b>, tidak masuk antrean keluhan.</p>
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-xl border p-3 text-sm">
      <div className="flex items-center gap-2 font-medium"><CheckCircle2 className="size-4 text-emerald-600" /> Tersimpan sebagai keluhan</div>
      <div className="flex flex-wrap gap-1">
        <Badge variant={r.priority === 'P1' ? 'destructive' : 'secondary'}>{r.priority}</Badge>
        {r.safety && <Badge variant="destructive">Safety</Badge>}
        <Badge variant="outline">{r.unit}</Badge>
        <Badge variant="outline">{r.newTheme ? 'Tema baru: ' : 'Tema: '}{r.theme}</Badge>
      </div>
      <p>{r.summary}</p>
      <p className="text-muted-foreground">{r.reasoning}</p>
      <div className={`rounded-lg p-2 ${r.known.isKnown ? 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100' : 'bg-muted'}`}>
        <p className="font-medium">{r.known.isKnown ? `Masalah lama (#${r.known.matched?.id})` : 'Masalah baru'}</p>
        <p>{r.known.note}</p>
      </div>
      <p className="text-xs text-muted-foreground">Teks tersimpan (data pribadi disamarkan): “{r.text}”</p>
    </div>
  );
}
