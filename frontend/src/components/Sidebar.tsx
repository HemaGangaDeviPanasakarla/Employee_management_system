import React from 'react';

export type TabType =
  | 'overview'
  | 'timesheet'
  | 'tasks'
  | 'attendance'
  | 'leaves'
  | 'myteam';

interface SidebarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  userRole?: string;
  pendingTasksCount?: number;
  pendingLeavesCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  userRole = 'Employee',
  pendingTasksCount = 0,
  pendingLeavesCount = 0,
}) => {
  const isManager = userRole === 'Manager';

  const baseNavItems: {
    id: TabType;
    label: string;
    sublabel: string;
    icon: string;
    badge?: number;
  }[] = [
    {
      id: 'overview',
      label: 'Dashboard',
      sublabel: 'Overview & daily metrics',
      icon: '📊',
    },
    {
      id: 'timesheet',
      label: 'Timesheet',
      sublabel: 'Daily work logs & hours',
      icon: '📅',
    },
    {
      id: 'tasks',
      label: 'Tasks',
      sublabel: 'My tasks & assigned items',
      icon: '✅',
      badge: pendingTasksCount,
    },
    {
      id: 'attendance',
      label: 'Attendance',
      sublabel: 'Clock in & history log',
      icon: '⏱️',
    },
    {
      id: 'leaves',
      label: 'My Leaves',
      sublabel: 'Balances & applications',
      icon: '🌴',
      badge: pendingLeavesCount,
    },
  ];

  // For Manager role, include 6th section: My Team
  const navItems = isManager
    ? [
        ...baseNavItems,
        {
          id: 'myteam' as TabType,
          label: 'My Team',
          sublabel: 'Projects & team members',
          icon: '👥',
        },
      ]
    : baseNavItems;

  return (
    <aside className="w-72 min-w-[288px] max-w-[288px] shrink-0 bg-white border-r border-slate-200 dark:bg-[#171923] dark:border-[#262a38] p-5 flex flex-col min-h-[calc(100vh-4rem)] font-sans transition-colors duration-200">
      <div>
        {/* Section Header */}
        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-2 mb-3">
          <span className="w-1 h-3.5 bg-[#ff5722] rounded-full inline-block"></span>
          <span>{isManager ? 'MANAGER WORKSPACE' : 'EMPLOYEE WORKSPACE'}</span>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-2">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all duration-200 text-left cursor-pointer group ${
                  isActive
                    ? 'bg-orange-50 dark:bg-[#ff5722]/10 border border-[#ff5722]/40 shadow-sm'
                    : 'border border-transparent hover:bg-slate-100 dark:hover:bg-[#202433]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      isActive
                        ? 'bg-[#ff5722] text-white shadow-sm shadow-[#ff5722]/30'
                        : 'bg-slate-100 text-slate-700 dark:bg-[#202433] dark:text-slate-300'
                    }`}
                  >
                    {item.icon}
                  </div>
                  <div className="truncate">
                    <div
                      className={`text-sm font-bold leading-tight truncate ${
                        isActive
                          ? 'text-[#e64415] dark:text-[#ff7844]'
                          : 'text-black dark:text-slate-200 dark:group-hover:text-white'
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 truncate">
                      {item.sublabel}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 pl-2">
                  {item.badge && item.badge > 0 ? (
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30">
                      {item.badge}
                    </span>
                  ) : isActive ? (
                    <span className="w-2 h-2 rounded-full bg-[#ff5722] shadow-xs shadow-[#ff5722]"></span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};
