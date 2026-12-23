import apiClient from '../client';
import type { AttendanceRecord } from '../../types';

export async function getAttendanceApi(employeeId: number): Promise<AttendanceRecord[]> {
  const response = await apiClient.get<AttendanceRecord[]>(
    `/employees/${employeeId}/attendance`
  );
  return response.data;
}

export async function clockInApi(employeeId: number): Promise<AttendanceRecord> {
  const response = await apiClient.post<AttendanceRecord>(
    `/employees/${employeeId}/attendance/clock-in`
  );
  return response.data;
}

export async function clockOutApi(employeeId: number): Promise<AttendanceRecord> {
  const response = await apiClient.post<AttendanceRecord>(
    `/employees/${employeeId}/attendance/clock-out`
  );
  return response.data;
}
