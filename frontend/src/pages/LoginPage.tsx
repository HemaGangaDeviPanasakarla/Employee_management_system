import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getManagersApi } from '../services/apis';
import type { ManagerOption } from '../types';

const MailIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

const LockIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const UserIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const UsersIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const EyeIcon = ({ off }: { off?: boolean }) =>
  off ? (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  ) : (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );

const ArrowRightIcon = () => (
  <svg className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </svg>
);

const AlertIcon = () => (
  <svg className="w-4 h-4 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

const CheckCircleIcon = () => (
  <svg className="w-4 h-4 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

const BriefcaseIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="7" width="20" height="14" rx="2" />
    <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
  </svg>
);

const SpinnerIcon = () => (
  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
    <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v3a5 5 0 0 0-5 5H4z" />
  </svg>
);

const EMPLOYEE_ROLE_OPTIONS = [
  'Frontend',
  'Backend',
  'Full Stack',
  'DevOps',
  'QA / Testing',
  'UI/UX Designer',
  'Data Engineer',
  'Mobile Developer',
  'Other',
];

export const LoginPage: React.FC = () => {
  const { login, register } = useAuth();

  // Mode: 'signin' or 'signup'
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');

  // Sign In fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Sign Up fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regRole, setRegRole] = useState<'Employee' | 'Manager'>('Employee');
  const [regManagerId, setRegManagerId] = useState<string>('');
  const [regDesignation, setRegDesignation] = useState<string>('');
  const [regCustomDesignation, setRegCustomDesignation] = useState<string>('');
  const [regProjectName, setRegProjectName] = useState('');
  const [regProjectStartDate, setRegProjectStartDate] = useState('');
  const [regProjectDueDate, setRegProjectDueDate] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);

  // Available managers fetched dynamically from backend
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [loadingManagers, setLoadingManagers] = useState(false);

  // Feedback states
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (authMode !== 'signup') return;
    let active = true;
    setLoadingManagers(true);
    getManagersApi()
      .then((list) => {
        if (!active) return;
        setManagers(list);
      })
      .catch((err) => {
        console.error('Failed to load managers:', err);
        if (active) setManagers([]);
      })
      .finally(() => {
        if (active) setLoadingManagers(false);
      });
    return () => {
      active = false;
    };
  }, [authMode]);

  const selectedManager = managers.find((m) => String(m.id) === regManagerId) || null;

  const validateEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const switchMode = (mode: 'signin' | 'signup') => {
    setAuthMode(mode);
    setError('');
    if (mode === 'signup') {
      setSuccessMessage('');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!loginEmail.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (!validateEmail(loginEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!loginPassword) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    const result = await login(loginEmail.trim(), loginPassword);
    setLoading(false);

    if (!result.success) {
      setError(result.error || 'Failed to authenticate. Please check your credentials.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!regName.trim()) {
      setError('Full Name is required.');
      return;
    }
    if (!regEmail.trim()) {
      setError('Email address is required.');
      return;
    }
    if (!validateEmail(regEmail.trim())) {
      setError('Please enter a valid email format (e.g. user@company.com).');
      return;
    }
    if (!regPassword) {
      setError('Password is required.');
      return;
    }
    if (regPassword.length < 4) {
      setError('Password must be at least 4 characters long.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    if (regRole === 'Employee' && managers.length > 0 && !regManagerId) {
      setError('Please select your reporting manager.');
      return;
    }

    if (regRole === 'Employee' && managers.length > 0 && !regManagerId) {
      setError('Please select your reporting manager.');
      return;
    }
    const finalDesignation =
      regRole === 'Employee'
        ? (regDesignation === 'Other' ? regCustomDesignation.trim() : regDesignation.trim()) || null
        : null;
    if (regRole === 'Employee' && !finalDesignation) {
      setError('Please select or enter your role (e.g. Frontend, Backend, DevOps).');
      return;
    }
    if (regRole === 'Manager' && regProjectStartDate && regProjectDueDate && regProjectDueDate < regProjectStartDate) {
      setError('Project due date cannot be earlier than start date.');
      return;
    }

    setLoading(true);
    const result = await register({
      name: regName.trim(),
      email: regEmail.trim(),
      password: regPassword,
      confirm_password: regConfirmPassword,
      role: regRole,
      department: regRole === 'Manager' ? 'Management' : 'Engineering',
      designation: finalDesignation || undefined,
      manager_id: regRole === 'Employee' && regManagerId ? Number(regManagerId) : null,
      project_name:
        regRole === 'Manager'
          ? regProjectName.trim() || null
          : selectedManager?.project_name || null,
      project_start_date:
        regRole === 'Manager' ? regProjectStartDate || null : null,
      project_due_date:
        regRole === 'Manager' ? regProjectDueDate || null : null,
    });
    setLoading(false);

    if (!result.success) {
      setError(result.error || 'Registration failed. Please try again.');
    } else {
      setSuccessMessage('Account created successfully! Please sign in to continue.');
      setLoginEmail(regEmail.trim());
      setLoginPassword('');
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setRegConfirmPassword('');
      setRegRole('Employee');
      setRegManagerId('');
      setRegDesignation('');
      setRegCustomDesignation('');
      setRegProjectName('');
      setRegProjectStartDate('');
      setRegProjectDueDate('');
      setAuthMode('signin');
    }
  };

  const inputClass =
    'w-full pl-9 pr-3 py-2 text-sm bg-[#0e111a] text-slate-100 border border-white/[0.09] rounded-xl focus:outline-none focus:border-[#ff5722]/70 focus:ring-2 focus:ring-[#ff5722]/20 transition-all placeholder:text-slate-500';

  return (
    <div className="relative min-h-screen bg-[#0c0f16] text-slate-100 overflow-x-hidden flex flex-col">
      {/* Ambient Background Layers */}
      <div className="pointer-events-none absolute inset-0 auth-grid-bg" />
      <div className="pointer-events-none absolute -top-40 -left-32 w-[540px] h-[540px] rounded-full bg-[#ff5722]/[0.12] blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-44 -right-24 w-[520px] h-[520px] rounded-full bg-indigo-500/[0.09] blur-[130px]" />

      {/* Minimal Top Bar */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 pt-4 pb-1 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ff6b35] to-[#e64415] flex items-center justify-center shadow-lg shadow-[#ff5722]/25">
            <span className="text-white font-bold text-lg leading-none">E</span>
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white leading-tight">
              Employee Management
            </div>
            <div className="text-[11px] text-slate-400 leading-tight">
              Workforce Portal
            </div>
          </div>
        </div>

        <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-medium text-slate-300">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
          <span>PostgreSQL 18</span>
        </div>
      </header>

      {/* Main Hero & Auth Container */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-6 sm:px-10 py-4 lg:py-6 grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-8 lg:gap-16 items-center">
        {/* Left Column: Hero Copy */}
        <section className="space-y-8 animate-fade-up">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ff5722]/10 border border-[#ff5722]/25 text-[#ff8a61] text-[11px] font-semibold tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ff5722]" />
              <span>Role-Based Workforce Workspace</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold text-white tracking-[-0.03em] leading-[1.08]">
              Manage teams,
              <br />
              tasks &amp; attendance
              <br />
              <span className="bg-gradient-to-r from-[#ff8a61] via-[#ff5722] to-[#ff7844] bg-clip-text text-transparent">
                in one workspace.
              </span>
            </h1>

            <p className="text-sm sm:text-[15px] text-slate-400 leading-relaxed max-w-lg">
              A focused platform for employees and managers to coordinate daily timesheets,
              track deliverables, record attendance, and oversee team workloads effortlessly.
            </p>
          </div>
        </section>

        {/* Right Column: Auth Card */}
        <section className="relative animate-fade-up w-full max-w-xl mx-auto lg:ml-auto lg:mr-0">
          <div className="relative bg-[#131722]/90 backdrop-blur-xl border border-white/[0.09] rounded-3xl p-5 sm:p-6 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.8)] overflow-hidden">
            {/* Subtle top highlight line */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#ff5722]/60 to-transparent" />

            {/* Auth Mode Segmented Tabs */}
            <div className="grid grid-cols-2 p-1 mb-4 rounded-xl bg-[#0c0f16] border border-white/[0.07]">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  authMode === 'signin'
                    ? 'bg-gradient-to-r from-[#ff6b35] to-[#ff4d1a] text-white shadow-md shadow-[#ff5722]/25'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-gradient-to-r from-[#ff6b35] to-[#ff4d1a] text-white shadow-md shadow-[#ff5722]/25'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="mb-4">
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mb-0.5">
                {authMode === 'signin' ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                {authMode === 'signin'
                  ? 'Enter your credentials to access your dashboard.'
                  : 'Choose your role and set up your workspace profile.'}
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 p-2.5 mb-3 text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl">
                <AlertIcon />
                <span>{error}</span>
              </div>
            )}

            {successMessage && (
              <div className="flex items-start gap-2.5 p-2.5 mb-3 text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl">
                <CheckCircleIcon />
                <span>{successMessage}</span>
              </div>
            )}

            {authMode === 'signin' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider"
                  >
                    Work Email
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                      <MailIcon />
                    </span>
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      className={inputClass}
                      placeholder="name@company.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                      <LockIcon />
                    </span>
                    <input
                      id="password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      className={`${inputClass} pr-10`}
                      placeholder="Enter your password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    >
                      <EyeIcon off={showLoginPassword} />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="group w-full py-2.5 px-4 mt-1 bg-gradient-to-r from-[#ff6b35] to-[#ff4d1a] hover:from-[#ff7744] hover:to-[#ff5722] text-white font-semibold text-sm rounded-xl shadow-lg shadow-[#ff5722]/25 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70 disabled:hover:translate-y-0 cursor-pointer flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <SpinnerIcon />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In to Dashboard</span>
                      <ArrowRightIcon />
                    </>
                  )}
                </button>

                <div className="pt-3.5 border-t border-white/[0.07] text-center text-xs text-slate-400">
                  New to the platform?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="text-[#ff8a61] hover:text-[#ff5722] font-semibold cursor-pointer transition-colors"
                  >
                    Create an account
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                        <UserIcon />
                      </span>
                      <input
                        id="reg-name"
                        type="text"
                        required
                        autoComplete="name"
                        placeholder="Emily Watson"
                        className={inputClass}
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider"
                    >
                      Work Email
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                        <MailIcon />
                      </span>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="emily.watson@company.com"
                        className={inputClass}
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Role Selection */}
                <div>
                  <span className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider">
                    Account Role
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setRegRole('Employee');
                        setRegProjectName('');
                        setRegProjectStartDate('');
                        setRegProjectDueDate('');
                        setError('');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        regRole === 'Employee'
                          ? 'border-[#ff5722]/70 bg-[#ff5722]/10 text-white ring-1 ring-[#ff5722]/30'
                          : 'border-white/[0.08] bg-[#0e111a] text-slate-400 hover:border-white/[0.15] hover:text-slate-200'
                      }`}
                    >
                      <span className="shrink-0">
                        <UserIcon />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold leading-tight">Employee</div>
                        <div className="text-[10px] text-slate-400 leading-tight truncate">Tasks &amp; Timesheets</div>
                      </div>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          regRole === 'Employee' ? 'bg-[#ff5722]' : 'bg-white/10'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRegRole('Manager');
                        setRegManagerId('');
                        setRegDesignation('');
                        setRegCustomDesignation('');
                        setError('');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        regRole === 'Manager'
                          ? 'border-amber-500/70 bg-amber-500/10 text-white ring-1 ring-amber-500/30'
                          : 'border-white/[0.08] bg-[#0e111a] text-slate-400 hover:border-white/[0.15] hover:text-slate-200'
                      }`}
                    >
                      <span className="w-4 h-4 flex items-center justify-center shrink-0 [&>svg]:w-4 [&>svg]:h-4">
                        <UsersIcon />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold leading-tight">Manager</div>
                        <div className="text-[10px] text-slate-400 leading-tight truncate">Teams &amp; Projects</div>
                      </div>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          regRole === 'Manager' ? 'bg-amber-400' : 'bg-white/10'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Dynamic Manager Selection & Job Role (Employee) or Project Assignment (Manager) */}
                {regRole === 'Employee' ? (
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="reg-designation"
                        className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider"
                      >
                        Job Role / Specialization *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4">
                          <BriefcaseIcon />
                        </span>
                        <select
                          id="reg-designation"
                          value={regDesignation}
                          onChange={(e) => {
                            setRegDesignation(e.target.value);
                            if (e.target.value !== 'Other') setRegCustomDesignation('');
                          }}
                          required
                          className="w-full pl-9 pr-8 py-2 text-sm bg-[#0e111a] text-slate-100 border border-white/[0.09] rounded-xl focus:outline-none focus:border-[#ff5722]/70 focus:ring-2 focus:ring-[#ff5722]/20 transition-all cursor-pointer"
                        >
                          <option value="" className="bg-[#0e111a] text-slate-400">
                            Select role (e.g. Frontend, Backend, DevOps)
                          </option>
                          {EMPLOYEE_ROLE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} className="bg-[#0e111a] text-slate-100">
                              {opt === 'Other' ? 'Other (Enter manually)' : opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      {regDesignation === 'Other' && (
                        <input
                          type="text"
                          required
                          placeholder="Enter your role (e.g. Cloud Architect, SRE)"
                          value={regCustomDesignation}
                          onChange={(e) => setRegCustomDesignation(e.target.value)}
                          className="mt-2 w-full px-3.5 py-2 text-sm bg-[#0e111a] text-slate-100 border border-white/[0.09] rounded-xl focus:outline-none focus:border-[#ff5722]/70 focus:ring-2 focus:ring-[#ff5722]/20 transition-all placeholder:text-slate-500"
                        />
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-manager"
                        className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider"
                      >
                        Reporting Manager {managers.length > 0 ? '*' : ''}
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4">
                          <UsersIcon />
                        </span>
                        <select
                          id="reg-manager"
                          value={regManagerId}
                          onChange={(e) => setRegManagerId(e.target.value)}
                          required={managers.length > 0}
                          disabled={loadingManagers || managers.length === 0}
                          className="w-full pl-9 pr-8 py-2 text-sm bg-[#0e111a] text-slate-100 border border-white/[0.09] rounded-xl focus:outline-none focus:border-[#ff5722]/70 focus:ring-2 focus:ring-[#ff5722]/20 transition-all disabled:opacity-60 cursor-pointer"
                        >
                          <option value="" className="bg-[#0e111a] text-slate-400">
                            {loadingManagers
                              ? 'Loading available managers...'
                              : managers.length === 0
                                ? 'No managers registered yet'
                                : 'Select your reporting manager'}
                          </option>
                          {managers.map((mgr) => (
                            <option key={mgr.id} value={mgr.id} className="bg-[#0e111a] text-slate-100">
                              {mgr.name}
                              {mgr.project_name ? ` — ${mgr.project_name}` : ` (${mgr.department})`}
                            </option>
                          ))}
                        </select>
                      </div>
                      {selectedManager && (
                        <div className="mt-1.5 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#ff5722]/10 border border-[#ff5722]/20 text-[11px] text-[#ffb196]">
                          <span>
                            Manager: <strong className="text-white">{selectedManager.name}</strong>
                            {' • '}
                            Project:{' '}
                            <strong className="text-white">
                              {selectedManager.project_name || 'Not assigned yet'}
                            </strong>
                          </span>
                        </div>
                      )}
                      {!loadingManagers && managers.length === 0 && (
                        <p className="mt-1 text-[11px] text-slate-400">
                          No managers exist yet. Register a manager first or continue without a manager.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div>
                      <label
                        htmlFor="reg-project"
                        className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider"
                      >
                        Assigned Project Name
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                          <BriefcaseIcon />
                        </span>
                        <input
                          id="reg-project"
                          type="text"
                          placeholder="e.g. Ent 2.0 or CSOD"
                          className={inputClass}
                          value={regProjectName}
                          onChange={(e) => setRegProjectName(e.target.value)}
                        />
                      </div>
                    </div>
                    {regProjectName.trim() && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="reg-project-start"
                            className="block text-[10px] font-semibold text-slate-400 mb-1 uppercase tracking-wider"
                          >
                            Start Date (Optional)
                          </label>
                          <input
                            id="reg-project-start"
                            type="date"
                            className="w-full px-3 py-2 text-xs bg-[#0e111a] text-slate-100 border border-white/[0.09] rounded-xl focus:outline-none focus:border-[#ff5722]/70 focus:ring-2 focus:ring-[#ff5722]/20 transition-all"
                            value={regProjectStartDate}
                            onChange={(e) => setRegProjectStartDate(e.target.value)}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-project-due"
                            className="block text-[10px] font-semibold text-slate-400 mb-1 uppercase tracking-wider"
                          >
                            End Date (Optional)
                          </label>
                          <input
                            id="reg-project-due"
                            type="date"
                            className="w-full px-3 py-2 text-xs bg-[#0e111a] text-slate-100 border border-white/[0.09] rounded-xl focus:outline-none focus:border-[#ff5722]/70 focus:ring-2 focus:ring-[#ff5722]/20 transition-all"
                            value={regProjectDueDate}
                            onChange={(e) => setRegProjectDueDate(e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400">
                      Employees who select you during registration will automatically map to this project.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                        <LockIcon />
                      </span>
                      <input
                        id="reg-password"
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        placeholder="Min 4 chars"
                        className="w-full pl-9 pr-9 py-2 text-sm bg-[#0e111a] text-slate-100 border border-white/[0.09] rounded-xl focus:outline-none focus:border-[#ff5722]/70 focus:ring-2 focus:ring-[#ff5722]/20 transition-all placeholder:text-slate-500"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                        aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      >
                        <EyeIcon off={showRegPassword} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-confirm"
                      className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase tracking-wider"
                    >
                      Confirm
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
                        <LockIcon />
                      </span>
                      <input
                        id="reg-confirm"
                        type={showRegConfirm ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        placeholder="Re-enter"
                        className="w-full pl-9 pr-9 py-2 text-sm bg-[#0e111a] text-slate-100 border border-white/[0.09] rounded-xl focus:outline-none focus:border-[#ff5722]/70 focus:ring-2 focus:ring-[#ff5722]/20 transition-all placeholder:text-slate-500"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegConfirm((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                        aria-label={showRegConfirm ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        <EyeIcon off={showRegConfirm} />
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="group w-full py-2.5 px-4 mt-1 bg-gradient-to-r from-[#ff6b35] to-[#ff4d1a] hover:from-[#ff7744] hover:to-[#ff5722] text-white font-semibold text-sm rounded-xl shadow-lg shadow-[#ff5722]/25 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70 disabled:hover:translate-y-0 cursor-pointer flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <SpinnerIcon />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <>
                      <span>Complete Sign Up</span>
                      <ArrowRightIcon />
                    </>
                  )}
                </button>

                <div className="pt-3 border-t border-white/[0.07] text-center text-xs text-slate-400">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="text-[#ff8a61] hover:text-[#ff5722] font-semibold cursor-pointer transition-colors"
                  >
                    Sign in
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
