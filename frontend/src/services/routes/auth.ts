import apiClient from '../client';
import type { Employee, RegisterData } from '../../types';

export async function registerApi(data: RegisterData): Promise<Employee> {
  const response = await apiClient.post<Employee>('/register', data);
  return response.data;
}

export async function loginApi(email: string, password?: string): Promise<Employee> {
  const response = await apiClient.post<Employee>('/login', { email, password });
  return response.data;
}
