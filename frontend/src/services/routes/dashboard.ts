import apiClient from '../client';
import type { DashboardSummary } from '../../types';

export async function getDashboardSummaryApi(employeeId: number): Promise<DashboardSummary> {
  const response = await apiClient.get<DashboardSummary>(
    `/employees/${employeeId}/dashboard-summary`
  );
  return response.data;
}
