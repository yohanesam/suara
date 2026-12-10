'use client';
import { useState, useTransition } from 'react';
import { Sparkles } from 'lucide-react';
import { explain } from '@/app/actions';
import { Button } from '@/components/ui/button';

// AI runs only when someone asks: no tokens spent on every page load.
export function ExplainButton({ unit, theme, week }: { unit: string; theme: string; week: string }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof explain>> | null>(null);
  const [pending, start] = useTransition();

  if (result?.ok) {
    return (
      <div className="space-y-1 rounded-lg bg-muted p-3 text-sm">
        <p><b>Penyebab:</b> {result.data.driver}</p>
        <p><b>Cek dulu:</b> {result.data.check}</p>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => setResult(await explain(unit, theme, week)))}>
        <Sparkles /> {pending ? 'AI membaca keluhan…' : 'Kenapa naik?'}
      </Button>
      {result && !result.ok && <p className="text-sm text-destructive">{result.error}</p>}
    </div>
  );
}
