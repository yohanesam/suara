'use server';
import { redirect } from 'next/navigation';
import { authClient } from '@/lib/auth';

export async function signIn(_prev: string | null, formData: FormData) {
  const supabase = await authClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  });
  if (error) return 'Email atau password salah.'; // same message either way: don't reveal which one
  redirect('/');
}

export async function signOut() {
  const supabase = await authClient();
  await supabase.auth.signOut();
  redirect('/login');
}
