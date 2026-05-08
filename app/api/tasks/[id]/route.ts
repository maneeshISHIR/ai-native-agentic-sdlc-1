import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import type { Task, UpdateTaskRequest } from '@/lib/database.types';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } },
): Promise<NextResponse> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = params;

  let body: UpdateTaskRequest;
  try {
    body = (await request.json()) as UpdateTaskRequest;
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  // Discriminated union detection — exactly one of status or assigned_to must be present
  const hasStatus = 'status' in body;
  const hasAssignedTo = 'assigned_to' in body;
  if ((!hasStatus && !hasAssignedTo) || (hasStatus && hasAssignedTo)) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  let updatePayload: { status: 'done' } | { assigned_to: string | null };
  if (hasStatus) {
    updatePayload = { status: 'done' };
  } else {
    updatePayload = {
      assigned_to: (body as { assigned_to: string | null }).assigned_to,
    };
  }

  const { data, error } = await supabase
    .schema('taskmanager')
    .from('tasks')
    .update(updatePayload)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    // PGRST116: row not found — either task doesn't exist or RLS prevents visibility
    if (error.code === 'PGRST116') {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  return NextResponse.json(data as Task, { status: 200 });
}
