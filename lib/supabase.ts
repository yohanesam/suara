import { createClient } from '@supabase/supabase-js';

// Server-only: uses the secret key. Never import this in a 'use client' file.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
);