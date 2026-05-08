import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { User } from '@/lib/database.types';

export async function GET(): Promise<NextResponse> {
  // Auth check — independent of middleware (middleware only protects page routes)
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // List users via admin client (bypasses RLS, needs service role)
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (error || !data) {
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }

  // Map to { id, email } only — strip all other fields from auth.users
  const users: User[] = data.users.map((u) => ({
    id: u.id,
    email: u.email ?? '',
  }));

  return NextResponse.json(users);
}
