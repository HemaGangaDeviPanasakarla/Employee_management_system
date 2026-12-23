import apiClient from '../client';
import type {
  Project,
  Task,
  TeamMemberItem,
  IndividualMemberDetail,
} from '../../types';

export async function getManagerProjectsApi(managerId: number): Promise<Project[]> {
  const response = await apiClient.get<Project[]>(`/manager/${managerId}/projects`);
  return response.data;
}

export async function upsertManagerProjectApi(
  managerId: number,
  data: {
    name: string;
    description?: string | null;
    department?: string | null;
    status?: string | null;
    progress?: number | null;
    start_date?: string | null;
    due_date?: string | null;
  }
): Promise<Project> {
  const response = await apiClient.put<Project>(`/manager/${managerId}/project`, data);
  return response.data;
}

export async function getManagerTeamApi(managerId: number): Promise<TeamMemberItem[]> {
  const response = await apiClient.get<TeamMemberItem[]>(`/manager/${managerId}/team`);
  return response.data;
}

export async function getIndividualMemberDetailApi(
  managerId: number,
  employeeId: number
): Promise<IndividualMemberDetail> {
  const response = await apiClient.get<IndividualMemberDetail>(
    `/manager/${managerId}/team/${employeeId}`
  );
  return response.data;
}

export async function assignTaskToMemberApi(
  managerId: number,
  data: {
    employee_id: number;
    project_name: string;
    title: string;
    description: string;
    assigned_date: string;
    due_date: string;
    priority: string;
  }
): Promise<Task> {
  const response = await apiClient.post<Task>(
    `/manager/${managerId}/assign-task`,
    data
  );
  return response.data;
}
