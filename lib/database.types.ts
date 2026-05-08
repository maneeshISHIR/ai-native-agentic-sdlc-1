export type TaskStatus = 'todo' | 'done';

export type User = {
  id: string;
  email: string;
};

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  created_at: string;
  created_by: string | null;
  assigned_to: string | null;
  updated_at: string;
}

export interface CreateTaskRequest {
  title: string;
  description?: string;
  assigned_to?: string | null;
}

export type UpdateTaskRequest =
  | { status: 'done' }
  | { assigned_to: string | null };
