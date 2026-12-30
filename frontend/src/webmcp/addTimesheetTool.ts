import { useRef } from 'react';
import axios from 'axios';
import { useWebMCP, type WebMCPState, type WebMCPToolResponse } from 'use-webmcp-tool';
import { useAuth } from '../context/AuthContext';
import { addTimesheetApi } from '../services/apis';

export interface AddTimesheetToolInput {
  date: string;
  project_name: string;
  work_description: string;
  hours_worked?: string;
}

const ADD_TIMESHEET_INPUT_SCHEMA = {
  type: 'object',
  properties: {
    date: {
      type: 'string',
      format: 'date',
      description: 'Work date in YYYY-MM-DD format (e.g. 2026-12-28).',
    },
    project_name: {
      type: 'string',
      description: 'Name of the project you worked on.',
    },
    work_description: {
      type: 'string',
      description: 'Short description of the work completed.',
    },
    hours_worked: {
      type: 'string',
      default: '8.0',
      description: 'Hours worked between 0.5 and 24 (defaults to "8.0").',
    },
  },
  required: ['date', 'project_name', 'work_description'],
  additionalProperties: false,
} as const;

function jsonResponse(payload: Record<string, unknown>, isError = false): WebMCPToolResponse {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload) }],
    ...(isError ? { isError: true } : {}),
  };
}

export function useAddTimesheetTool(): WebMCPState {
  const { currentUser } = useAuth();
  // Keep latest user in a ref so execute() always sees login changes.
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  return useWebMCP<AddTimesheetToolInput, WebMCPToolResponse>({
    name: 'add_timesheet',
    description: 'Add a daily timesheet entry for the currently logged-in employee.',
    inputSchema: ADD_TIMESHEET_INPUT_SCHEMA,
    async execute(args) {
      // 1. Check user is logged in
      const user = currentUserRef.current;
      if (!user) {
        return jsonResponse(
          { success: false, error: 'Please log in before adding a timesheet entry.' },
          true
        );
      }

      // 2. Read and validate inputs
      const date = (args?.date ?? '').trim();
      const projectName = (args?.project_name ?? '').trim();
      const workDescription = (args?.work_description ?? '').trim();
      const hoursWorked = (args?.hours_worked ?? '8.0').trim() || '8.0';

      if (!date || !projectName || !workDescription) {
        return jsonResponse(
          { success: false, error: 'date, project_name, and work_description are required.' },
          true
        );
      }

      const hoursNum = parseFloat(hoursWorked);
      if (Number.isNaN(hoursNum) || hoursNum < 0.5 || hoursNum > 24) {
        return jsonResponse(
          { success: false, error: 'hours_worked must be between 0.5 and 24.' },
          true
        );
      }

      // 3. Call existing backend API
      try {
        const entry = await addTimesheetApi(user.id, {
          date,
          project_name: projectName,
          work_description: workDescription,
          hours_worked: hoursWorked,
        });

        // 4. Notify DashboardPage to refresh timesheet list
        window.dispatchEvent(new Event('timesheet:updated'));

        // 5. Return simple success response
        return jsonResponse({
          success: true,
          message: 'Timesheet entry added successfully.',
          timesheet: {
            id: entry.id,
            date: entry.date,
            project_name: entry.project_name,
            work_description: entry.work_description,
            hours_worked: entry.hours_worked,
          },
        });
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? err.response?.data?.detail || err.message
          : 'Failed to add timesheet entry.';
        return jsonResponse({ success: false, error: String(message) }, true);
      }
    },
  });
}
