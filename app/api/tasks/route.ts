import { supabase } from '@/lib/supabase';
import type { Task, CreateTaskRequest } from '@/lib/database.types';

export async function GET(_request: Request): Promise<Response> {
  const { data, error } = await supabase
    .schema('taskmanager')
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }

  return Response.json(data as Task[]);
}

export async function POST(request: Request): Promise<Response> {
  let body: CreateTaskRequest;

  try {
    body = (await request.json()) as CreateTaskRequest;
  } catch {
    return new Response(
      JSON.stringify({ error: 'Title is required' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const title = typeof body.title === 'string' ? body.title : '';
  if (title.trim().length === 0) {
    return new Response(
      JSON.stringify({ error: 'Title is required' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const insertPayload: { title: string; description?: string; status: 'todo' } = {
    title: title.trim(),
    status: 'todo',
  };

  if (body.description !== undefined) {
    insertPayload.description = body.description;
  }

  const { data, error } = await supabase
    .schema('taskmanager')
    .from('tasks')
    .insert(insertPayload)
    .select('*')
    .single();

  if (error) {
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }

  return Response.json(data as Task, { status: 201 });
}
