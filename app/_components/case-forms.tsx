'use client';
import { useActionState, useState, useTransition } from 'react';
import { CheckCheck, Send, Sparkles } from 'lucide-react';
import { closeCase, draftCases, sendCase } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export function DraftCasesButton() {
  const [result, setResult] = useState<Awaited<ReturnType<typeof draftCases>> | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" disabled={pending} onClick={() => start(async () => setResult(await draftCases()))}>
        <Sparkles /> {pending ? 'AI menyusun…' : 'Cari masalah & buat draft'}
      </Button>
      {result && !result.ok && <p className="text-xs text-destructive">{result.error}</p>}
      {result?.ok && (
        <p className="max-w-xs text-right text-xs text-muted-foreground">
          {result.data.created} draft baru.{result.data.skipped.length > 0 && ` Dilewati: ${result.data.skipped.join('; ')}.`}
        </p>
      )}
    </div>
  );
}

// The approver can edit the AI's wording before it goes out.
export function SendForm({ id, message }: { id: number; message: string }) {
  const [state, action, pending] = useActionState(sendCase.bind(null, id), null);
  return (
    <form action={action} className="space-y-2">
      <Textarea name="message" defaultValue={message} rows={6} className="text-sm" />
      <div className="flex items-center gap-3">
        <Button size="sm" type="submit" disabled={pending}><Send /> {pending ? 'Mengirim…' : 'Setujui & kirim ke Telegram'}</Button>
        {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
      </div>
    </form>
  );
}

export function ResolveForm({ id }: { id: number }) {
  const [state, action, pending] = useActionState(closeCase.bind(null, id), null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <Input name="action" placeholder="Tindakan yang sudah dilakukan, mis. teknisi ganti tombol bel kamar 301-310" className="min-w-64 flex-1" />
      <Button size="sm" variant="outline" type="submit" disabled={pending}><CheckCheck /> {pending ? 'Menyimpan…' : 'Tandai selesai'}</Button>
      {state && !state.ok && <p className="w-full text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
