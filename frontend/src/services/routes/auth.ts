import apiClient from '../client';
import type { Employee, LoginResponse, ManagerOption, RegisterData } from '../../types';

export async function getManagersApi(): Promise<ManagerOption[]> {
  const response = await apiClient.get<ManagerOption[]>('/managers');
  return response.data;
}

export async function registerApi(data: RegisterData): Promise<Employee> {
  const response = await apiClient.post<Employee>('/register', data);
  return response.data;
}

export async function loginApi(email: string, password?: string): Promise<LoginResponse> {
  const response = await apiClient.post<LoginResponse>('/login', { email, password });
  return response.data;
}
