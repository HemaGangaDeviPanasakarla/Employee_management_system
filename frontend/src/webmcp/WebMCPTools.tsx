import React from 'react';
import { useCreateAccountTool } from './createAccountTool';
import { useLoginTool } from './loginTool';
import { useAddTimesheetTool } from './addTimesheetTool';

export const WebMCPTools: React.FC = () => {
  const createAccountState = useCreateAccountTool();
  const loginState = useLoginTool();
  const addTimesheetState = useAddTimesheetTool();

  const supported =
    createAccountState.supported || loginState.supported || addTimesheetState.supported;
  const error = createAccountState.error || loginState.error || addTimesheetState.error;
  const registeredNames = [
    createAccountState.registered ? 'create_account' : null,
    loginState.registered ? 'login' : null,
    addTimesheetState.registered ? 'add_timesheet' : null,
  ].filter((name): name is string => Boolean(name));

  if (!supported) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-4 left-4 z-50 max-w-xs rounded-xl border border-amber-500/30 bg-[#131722]/95 px-3.5 py-2.5 text-[11px] text-amber-200 shadow-lg backdrop-blur"
      >
        <div className="font-semibold text-amber-300">WebMCP unavailable</div>
        <p className="mt-0.5 text-slate-300">
          Your browser does not expose <code className="text-amber-200">document.modelContext</code>.
          In Chrome, enable <code className="text-amber-200">chrome://flags/#enable-webmcp-testing</code>{' '}
          and relaunch to test AI tools.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="fixed bottom-4 left-4 z-50 max-w-xs rounded-xl border border-rose-500/30 bg-[#131722]/95 px-3.5 py-2.5 text-[11px] text-rose-200 shadow-lg backdrop-blur"
      >
        <div className="font-semibold text-rose-300">WebMCP registration error</div>
        <p className="mt-0.5 text-slate-300">{error.message}</p>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-[#131722]/95 px-3 py-1.5 text-[11px] font-medium text-emerald-200 shadow-lg backdrop-blur"
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          registeredNames.length === 3 ? 'bg-emerald-400' : 'bg-amber-400'
        }`}
      />
      <span>
        {registeredNames.length > 0
          ? `WebMCP: ${registeredNames.join(', ')} ready`
          : 'WebMCP: registering tools...'}
      </span>
    </div>
  );
};
