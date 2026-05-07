import { supabase } from '@/lib/supabase';
import type { Task } from '@/lib/database.types';

export async function PATCH(
  _request: Request,
  { params }: { params: { id: string } },
): Promise<Response> {
  const { id } = params;

  const { data, error } = await supabase
    .schema('taskmanager')
    .from('tasks')
    .update({ status: 'done' })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    // PGRST116 is the PostgREST error code for "row not found" when using .single()
    if (error.code === 'PGRST116') {
      return Response.json({ error: 'Task not found' }, { status: 404 });
    }
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }

  if (!data) {
    return Response.json({ error: 'Task not found' }, { status: 404 });
  }

  return Response.json(data as Task, { status: 200 });
}
