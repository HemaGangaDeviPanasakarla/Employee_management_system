import apiClient from '../client';
import type { LeaveRecord } from '../../types';

export async function getLeavesApi(employeeId: number): Promise<LeaveRecord[]> {
  const response = await apiClient.get<LeaveRecord[]>(
    `/employees/${employeeId}/leaves`
  );
  return response.data;
}

export async function applyLeaveApi(
  employeeId: number,
  leave: {
    leave_type: string;
    start_date: string;
    end_date: string;
    days: number;
    reason: string;
  }
): Promise<LeaveRecord> {
  const response = await apiClient.post<LeaveRecord>(
    `/employees/${employeeId}/leaves`,
    leave
  );
  return response.data;
}
