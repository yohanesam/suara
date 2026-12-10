import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createServerClient } from '@supabase/ssr';

// Supabase Auth client that reads/writes the login cookie.
// It uses the PUBLISHABLE key: it can log people in, but RLS blocks it from reading any table.
// All data access goes through lib/supabase.ts (secret key), only AFTER the checks below.
export async function authClient() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); }
        catch { /* called from a Server Component: proxy.ts refreshes the cookie instead */ }
      },
    },
  });
}

export type Role = 'approver' | 'staff';
export type CurrentUser = { email: string; role: Role };

// Who is logged in? Redirects to /login if nobody.
// The role lives in app_metadata, which users cannot edit themselves (only SQL / the dashboard can).
export async function getCurrentUser(): Promise<CurrentUser> {
  const supabase = await authClient();
  const { data: { user } } = await supabase.auth.getUser(); // asks Supabase Auth, doesn't just trust the cookie
  if (!user) redirect('/login');
  return { email: user.email ?? '', role: user.app_metadata?.role === 'approver' ? 'approver' : 'staff' };
}

// RBAC for actions: hiding a button is not security, this check is.
export async function requireApprover() {
  const user = await getCurrentUser();
  if (user.role !== 'approver') throw new Error('Hanya Komite Mutu (approver) yang boleh melakukan ini.');
  return user;
}
