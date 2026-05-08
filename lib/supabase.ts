// Re-export createAdminClient for new code that prefers the factory function.
export { createAdminClient } from './supabase/admin';

// Backward-compatible singleton: existing Sprint 1 API routes import
// `{ supabase }` from '@/lib/supabase' — keep this export untouched.
import { createAdminClient } from './supabase/admin';
import type { SupabaseClient } from '@supabase/supabase-js';

export const supabase: SupabaseClient = createAdminClient();
