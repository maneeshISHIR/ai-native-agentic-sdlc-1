import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import type { Task, CreateTaskRequest } from '@/lib/database.types';

export async function GET(): Promise<NextResponse> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data, error } = await supabase
    .schema('taskmanager')
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }

  return NextResponse.json(data as Task[]);
}

export async function POST(request: Request): Promise<NextResponse> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: CreateTaskRequest & { assigned_to?: string | null };

  try {
    body = (await request.json()) as CreateTaskRequest & { assigned_to?: string | null };
  } catch {
    return NextResponse.json({ error: 'Title is required' }, { status: 400 });
  }

  const title = typeof body.title === 'string' ? body.title : '';
  if (title.trim().length === 0) {
    return NextResponse.json({ error: 'Title is required' }, { status: 400 });
  }

  const insertPayload: {
    title: string;
    description?: string;
    status: 'todo';
    created_by: string;
    assigned_to?: string | null;
  } = {
    title: title.trim(),
    status: 'todo',
    created_by: user.id,
  };

  if (body.description !== undefined) {
    insertPayload.description = body.description;
  }

  if (body.assigned_to !== undefined) {
    // Validate: must be a non-empty string or null — never accept empty strings
    if (
      body.assigned_to === null ||
      (typeof body.assigned_to === 'string' && body.assigned_to.length > 0)
    ) {
      insertPayload.assigned_to = body.assigned_to;
    }
  }

  const { data, error } = await supabase
    .schema('taskmanager')
    .from('tasks')
    .insert(insertPayload)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }

  return NextResponse.json(data as Task, { status: 201 });
}
