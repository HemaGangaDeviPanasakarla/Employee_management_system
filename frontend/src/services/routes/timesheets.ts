import apiClient from '../client';
import type { Timesheet } from '../../types';

export async function getTimesheetsApi(employeeId: number): Promise<Timesheet[]> {
  const response = await apiClient.get<Timesheet[]>(
    `/employees/${employeeId}/timesheets`
  );
  return response.data;
}

export async function addTimesheetApi(
  employeeId: number,
  entry: {
    date: string;
    project_name: string;
    work_description: string;
    hours_worked: string;
  }
): Promise<Timesheet> {
  const response = await apiClient.post<Timesheet>(
    `/employees/${employeeId}/timesheets`,
    entry
  );
  return response.data;
}

export async function updateTimesheetApi(
  timesheetId: number,
  entry: Partial<Timesheet>
): Promise<Timesheet> {
  const response = await apiClient.put<Timesheet>(
    `/timesheets/${timesheetId}`,
    entry
  );
  return response.data;
}

export async function deleteTimesheetApi(timesheetId: number): Promise<void> {
  await apiClient.delete(`/timesheets/${timesheetId}`);
}
