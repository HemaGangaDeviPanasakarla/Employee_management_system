import axios from 'axios';
import { useWebMCP, type WebMCPState, type WebMCPToolResponse } from 'use-webmcp-tool';
import { registerApi } from '../services/apis';
import type { Employee } from '../types';

export interface CreateAccountToolInput {
  name: string;
  email: string;
  password: string;
  confirm_password: string;
  role?: 'Employee' | 'Manager';
  department?: string;
  designation?: string;
  project_name?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Defined at module scope so its reference and key order stay stable across renders.
const CREATE_ACCOUNT_INPUT_SCHEMA = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      minLength: 2,
      description: 'Full name of the employee or manager (minimum 2 characters).',
    },
    email: {
      type: 'string',
      format: 'email',
      description: 'Unique work email address for the new account.',
    },
    password: {
      type: 'string',
      minLength: 4,
      description: 'Account password (minimum 4 characters). Never returned or logged.',
    },
    confirm_password: {
      type: 'string',
      minLength: 4,
      description: 'Must match the password field exactly.',
    },
    role: {
      type: 'string',
      enum: ['Employee', 'Manager'],
      default: 'Employee',
      description: 'Account role. Defaults to "Employee".',
    },
    department: {
      type: 'string',
      description: 'Department name (defaults to "Management" for Manager, "Engineering" for Employee).',
    },
    designation: {
      type: 'string',
      description: 'Optional job title or designation.',
    },
    project_name: {
      type: 'string',
      description: 'Optional initial project name.',
    },
  },
  required: ['name', 'email', 'password', 'confirm_password'],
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

function validateCreateAccountInput(args: Partial<CreateAccountToolInput>): string | null {
  const name = typeof args.name === 'string' ? args.name.trim() : '';
  if (name.length < 2) {
    return 'Full name is required and must be at least 2 characters long.';
  }

  const email = typeof args.email === 'string' ? args.email.trim() : '';
  if (!email) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(email)) {
    return 'Please provide a valid email address (e.g. jane.doe@company.com).';
  }

  const password = typeof args.password === 'string' ? args.password : '';
  if (!password) {
    return 'Password is required.';
  }
  if (password.length < 4) {
    return 'Password must be at least 4 characters long.';
  }

  const confirmPassword = typeof args.confirm_password === 'string' ? args.confirm_password : '';
  if (!confirmPassword) {
    return 'Password confirmation (confirm_password) is required.';
  }
  if (password !== confirmPassword) {
    return 'Password and Confirm Password do not match.';
  }

  if (args.role !== undefined && args.role !== 'Employee' && args.role !== 'Manager') {
    return 'Role must be either "Employee" or "Manager".';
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

export function useCreateAccountTool(): WebMCPState {
  return useWebMCP<CreateAccountToolInput, WebMCPToolResponse>({
    name: 'create_account',
    description:
      'Allows an AI agent to initiate employee or manager account registration through the existing registration API. Requires explicit user confirmation before creating the account.',
    inputSchema: CREATE_ACCOUNT_INPUT_SCHEMA,
    annotations: {
      consequentialHint: true,
    },
    async execute(args, { signal }) {
      if (signal.aborted) {
        throw new DOMException('Tool execution was cancelled.', 'AbortError');
      }

      const validationError = validateCreateAccountInput(args ?? {});
      if (validationError) {
        return jsonToolResponse(
          {
            success: false,
            error: validationError,
          },
          true
        );
      }

      const name = args.name.trim();
      const email = args.email.trim().toLowerCase();
      const role: 'Employee' | 'Manager' = args.role === 'Manager' ? 'Manager' : 'Employee';
      const department =
        typeof args.department === 'string' && args.department.trim()
          ? args.department.trim()
          : role === 'Manager'
            ? 'Management'
            : 'Engineering';
      const designation =
        typeof args.designation === 'string' && args.designation.trim()
          ? args.designation.trim()
          : undefined;
      const projectName =
        typeof args.project_name === 'string' && args.project_name.trim()
          ? args.project_name.trim()
          : undefined;

      // Explicit confirmation is collected inside the Chrome Side Panel before invoking execute().
      if (!consumeSidePanelConfirmation('create_account')) {
        return jsonToolResponse(
          {
            success: false,
            confirmation_required: true,
            message:
              'Explicit user confirmation is required. Please confirm this action inside the Employee Portal WebMCP Assistant side panel.',
            pending_account: {
              name,
              email,
              role,
              department,
              designation: designation ?? null,
              project_name: projectName ?? null,
            },
          },
          true
        );
      }

      if (signal.aborted) {
        throw new DOMException('Tool execution was cancelled.', 'AbortError');
      }

      try {
        const employee = await registerApi({
          name,
          email,
          password: args.password,
          confirm_password: args.confirm_password,
          role,
          department,
          designation,
          project_name: projectName,
        });

        return jsonToolResponse({
          success: true,
          message: 'Account created successfully. Please sign in to continue.',
          account: toSafeEmployeeSummary(employee),
        });
      } catch (err) {
        return jsonToolResponse(
          {
            success: false,
            error: extractApiError(err, 'Registration failed. Please try again.'),
          },
          true
        );
      }
    },
  });
}
