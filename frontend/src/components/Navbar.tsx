import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const SunIcon = () => (
  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.93 4.93 1.41 1.41" />
    <path d="m17.66 17.66 1.41 1.41" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m6.34 17.66-1.41 1.41" />
    <path d="m19.07 4.93-1.41 1.41" />
  </svg>
);

const MoonIcon = () => (
  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
  </svg>
);

export const Navbar: React.FC = () => {
  const { currentUser, logout } = useAuth();
  const { isDark, setTheme } = useTheme();

  const isManager = currentUser?.role === 'Manager';

  return (
    <header className="h-16 w-full bg-white border-b border-slate-200 dark:bg-[#171923] dark:border-[#262a38] px-6 sm:px-8 flex items-center justify-between shrink-0 sticky top-0 z-40 font-sans transition-colors duration-200">
      {/* Brand on the left */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 dark:bg-[#202433] dark:border-[#2d3345] flex items-center justify-center shadow-sm">
          <span className="text-[#ff5722] font-black text-xl">E</span>
        </div>
        <div>
          <div className="text-lg font-black tracking-tight text-black dark:text-white leading-tight">
            Employee Management
          </div>
          <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-none">
            {isManager ? 'MANAGER PORTAL' : 'EMPLOYEE PORTAL'}
          </div>
        </div>
      </div>

      {currentUser && (
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {/* Dark / Light Mode Toggle */}
          <div
            className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 dark:bg-[#202433] dark:border-[#2d3345]"
            role="group"
            aria-label="Theme switcher"
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={!isDark}
              title="Switch to Light Mode"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                !isDark
                  ? 'bg-white text-black shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <SunIcon />
              <span className="hidden md:inline">Light</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={isDark}
              title="Switch to Dark Mode"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                isDark
                  ? 'bg-[#2d3345] text-white shadow-xs'
                  : 'text-slate-500 hover:text-black'
              }`}
            >
              <MoonIcon />
              <span className="hidden md:inline">Dark</span>
            </button>
          </div>

          {/* User Profile Pill */}
          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 dark:bg-[#202433] dark:border-[#2d3345] px-3.5 py-1.5 rounded-xl shadow-xs">
            <div className="relative">
              <div
                className={`w-8 h-8 rounded-lg text-white font-black text-xs flex items-center justify-center shadow-xs ${
                  isManager ? 'bg-amber-500' : 'bg-[#ff5722]'
                }`}
              >
                {currentUser.name.charAt(0).toUpperCase()}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 dark:bg-emerald-400 border-2 border-white dark:border-[#202433] rounded-full"></span>
            </div>
            <div className="flex flex-col text-left">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-black dark:text-white leading-tight">
                  {currentUser.name}
                </span>
                <span
                  className={`text-[9px] px-1 py-0.2 rounded font-extrabold uppercase ${
                    isManager
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300'
                      : 'bg-orange-100 text-[#d84315] dark:bg-[#ff5722]/20 dark:text-[#ff7844]'
                  }`}
                >
                  {currentUser.role}
                </span>
              </div>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider leading-tight">
                {currentUser.department}
              </span>
            </div>
          </div>

          {/* Logout Button */}
          <button
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 border border-slate-200 dark:text-slate-300 dark:bg-[#202433] dark:hover:bg-rose-950/40 dark:hover:text-rose-400 dark:hover:border-rose-800/50 dark:border-[#2d3345] rounded-xl transition-all cursor-pointer"
            onClick={logout}
          >
            <span>🚪</span>
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      )}
    </header>
  );
};
