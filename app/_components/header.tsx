import { LogOut } from 'lucide-react';
import { signOut } from '@/app/login/actions';
import type { CurrentUser } from '@/lib/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function Header({ user }: { user: CurrentUser }) {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <div>
          <p className="text-lg font-semibold">SuaraPasien</p>
          <p className="text-xs text-muted-foreground">Dari keluhan tersebar menjadi tindakan yang terlacak</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-muted-foreground sm:inline">{user.email}</span>
          <Badge variant={user.role === 'approver' ? 'default' : 'secondary'}>
            {user.role === 'approver' ? 'Komite Mutu' : 'Staf'}
          </Badge>
          <form action={signOut}>
            <Button variant="ghost" size="sm" type="submit"><LogOut /> Keluar</Button>
          </form>
        </div>
      </div>
    </header>
  );
}
