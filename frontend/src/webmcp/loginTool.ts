import { useRef } from 'react';
import axios from 'axios';
import { useWebMCP, type WebMCPState, type WebMCPToolResponse } from 'use-webmcp-tool';
import { useAuth } from '../context/AuthContext';
import { loginApi } from '../services/apis';
import type { Employee } from '../types';

export interface LoginToolInput {
  email: string;
  password: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Defined at module scope so its reference and key order stay stable across renders.
const LOGIN_INPUT_SCHEMA = {
  type: 'object',
  properties: {
    email: {
      type: 'string',
      format: 'email',
      description: 'Registered work email address for the account.',
    },
    password: {
      type: 'string',
      minLength: 1,
      description: 'Account password. Never returned, stored, or logged.',
    },
  },
  required: ['email', 'password'],
  additionalProperties: false,
} as const;

function jsonToolResponse(payload: Record<string, unknown>, isError = false): WebMCPToolResponse {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload) }],
    ...(isError ? { isError: true } : {}),
  };
}

function toSafeEmployeeSummary(employee: Employee) {
  // Explicit allow-list so sensitive fields can never leak into tool responses.
  return {
    id: employee.id,
    name: employee.name,
    email: employee.email,
    department: employee.department,
    role: employee.role,
    designation: employee.designation ?? null,
    manager_id: employee.manager_id ?? null,
    project_name: employee.project_name ?? null,
  };
}

function extractApiError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const messages = detail
        .map((item) => (typeof item?.msg === 'string' ? item.msg : null))
        .filter((msg): msg is string => Boolean(msg));
      if (messages.length > 0) {
        return messages.join('; ');
      }
    }
    if (err.message) {
      return err.message;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function validateLoginInput(args: Partial<LoginToolInput>): string | null {
  const email = typeof args.email === 'string' ? args.email.trim() : '';
  if (!email) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(email)) {
    return 'Please provide a valid email address (e.g. jane.doe@company.com).';
  }

  // Strictly require password even though backend LoginRequest marks it Optional.
  const password = typeof args.password === 'string' ? args.password : '';
  if (!password) {
    return 'Password is required.';
  }

  return null;
}

function consumeSidePanelConfirmation(toolName: string): boolean {
  const w = window as Window & {
    __EMP_WEBMCP_SIDEPANEL_CONFIRM__?: { name?: string; ts?: number };
  };
  const flag = w.__EMP_WEBMCP_SIDEPANEL_CONFIRM__;
  if (!flag || flag.name !== toolName) {
    return false;
  }
  const isFresh = typeof flag.ts === 'number' && Date.now() - flag.ts < 5000;
  delete w.__EMP_WEBMCP_SIDEPANEL_CONFIRM__;
  return isFresh;
}

export function useLoginTool(): WebMCPState {
  const { setAuthenticatedUser } = useAuth();
  const setAuthenticatedUserRef = useRef(setAuthenticatedUser);
  setAuthenticatedUserRef.current = setAuthenticatedUser;

  return useWebMCP<LoginToolInput, WebMCPToolResponse>({
    name: 'login',
    description:
      'Allows an AI agent to initiate login using the existing authentication API. Requires explicit user authorization before submitting credentials.',
    inputSchema: LOGIN_INPUT_SCHEMA,
    annotations: {
      consequentialHint: true,
    },
    async execute(args, { signal }) {
      if (signal.aborted) {
        throw new DOMException('Tool execution was cancelled.', 'AbortError');
      }

      const validationError = validateLoginInput(args ?? {});
      if (validationError) {
        return jsonToolResponse(
          {
            success: false,
            error: validationError,
          },
          true
        );
      }

      const email = args.email.trim().toLowerCase();

      // Explicit authorization is collected inside the Chrome Side Panel before invoking execute().
      if (!consumeSidePanelConfirmation('login')) {
        return jsonToolResponse(
          {
            success: false,
            confirmation_required: true,
            message:
              'Explicit user authorization is required. Please confirm this login inside the Employee Portal WebMCP Assistant side panel.',
            pending_email: email,
          },
          true
        );
      }

      if (signal.aborted) {
        throw new DOMException('Tool execution was cancelled.', 'AbortError');
      }

      try {
        const employee = await loginApi(email, args.password);
        // Save the logged-in user and update AuthContext so App switches to DashboardPage.
        setAuthenticatedUserRef.current(employee);

        return jsonToolResponse({
          success: true,
          message: 'Login successful. Redirected to Dashboard.',
          account: toSafeEmployeeSummary(employee),
        });
      } catch (err) {
        return jsonToolResponse(
          {
            success: false,
            error: extractApiError(err, 'Invalid email or password. Please try again.'),
          },
          true
        );
      }
    },
  });
}
