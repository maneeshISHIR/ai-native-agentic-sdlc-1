import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Creates an admin Supabase client using the service role key.
 * For server-only admin operations — never expose to the browser.
 */
export function createAdminClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
