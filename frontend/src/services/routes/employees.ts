import apiClient from '../client';
import type { Employee } from '../../types';

export async function getEmployeeByIdApi(id: number): Promise<Employee> {
  const response = await apiClient.get<Employee>(`/employees/${id}`);
  return response.data;
}
