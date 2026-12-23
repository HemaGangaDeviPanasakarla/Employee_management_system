import apiClient from '../client';
import type { Task } from '../../types';

export async function getTasksApi(
  employeeId: number,
  status?: string,
  source?: string
): Promise<Task[]> {
  const params: Record<string, string> = {};
  if (status && status !== 'All') params.status_filter = status;
  if (source && source !== 'All') params.source_filter = source;
  const response = await apiClient.get<Task[]>(`/employees/${employeeId}/tasks`, {
    params,
  });
  return response.data;
}

export async function createTaskApi(
  employeeId: number,
  task: {
    title: string;
    description: string;
    priority: string;
    due_date: string;
    project_name?: string;
    assigned_date?: string;
  }
): Promise<Task> {
  const response = await apiClient.post<Task>(
    `/employees/${employeeId}/tasks`,
    task
  );
  return response.data;
}

export async function updateTaskStatusApi(
  taskId: number,
  status: 'Pending' | 'In Progress' | 'Completed'
): Promise<Task> {
  const response = await apiClient.patch<Task>(`/tasks/${taskId}/status`, { status });
  return response.data;
}

export async function deleteTaskApi(taskId: number): Promise<void> {
  await apiClient.delete(`/tasks/${taskId}`);
}
