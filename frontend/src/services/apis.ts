export { registerApi, loginApi } from './routes/auth';
export { getEmployeeByIdApi } from './routes/employees';
export { getDashboardSummaryApi } from './routes/dashboard';
export {
  getTimesheetsApi,
  addTimesheetApi,
  updateTimesheetApi,
  deleteTimesheetApi,
} from './routes/timesheets';
export {
  getTasksApi,
  createTaskApi,
  updateTaskStatusApi,
  deleteTaskApi,
} from './routes/tasks';
export { getAttendanceApi, clockInApi, clockOutApi } from './routes/attendance';
export { getLeavesApi, applyLeaveApi } from './routes/leaves';
export {
  getManagerProjectsApi,
  getManagerTeamApi,
  getIndividualMemberDetailApi,
  assignTaskToMemberApi,
} from './routes/manager';
