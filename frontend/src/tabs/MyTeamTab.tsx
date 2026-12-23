import React, { useState, useEffect } from 'react';
import type {
  Project,
  TeamMemberItem,
  IndividualMemberDetail,
} from '../types';
import {
  assignTaskToMemberApi,
  getIndividualMemberDetailApi,
  getManagerProjectsApi,
  getManagerTeamApi,
  upsertManagerProjectApi,
} from '../services/apis';
import { AssignTaskModal } from '../components/AssignTaskModal';

interface MyTeamTabProps {
  managerId: number;
  currentProjectName?: string | null;
  onProjectUpdated?: (projectName: string) => void;
}

export const MyTeamTab: React.FC<MyTeamTabProps> = ({
  managerId,
  currentProjectName,
  onProjectUpdated,
}) => {
  // Sub-tabs: 'projects' vs 'team'
  const [subTab, setSubTab] = useState<'projects' | 'team'>('team');

  // Data states
  const [projects, setProjects] = useState<Project[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMemberItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);

  // Individual member view state
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  const [memberDetail, setMemberDetail] = useState<IndividualMemberDetail | null>(null);
  const [loadingMemberDetail, setLoadingMemberDetail] = useState(false);

  // Assign Task Modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [preselectedEmpId, setPreselectedEmpId] = useState<number | undefined>(undefined);

  // Overall loading & feedback
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Project setup / edit state (strictly user-provided, no auto-generated defaults)
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [projectNameInput, setProjectNameInput] = useState(currentProjectName || '');
  const [projectDescInput, setProjectDescInput] = useState('');
  const [projectDeptInput, setProjectDeptInput] = useState('');
  const [projectStatusInput, setProjectStatusInput] = useState('');
  const [projectProgressInput, setProjectProgressInput] = useState('0');
  const [projectStartDateInput, setProjectStartDateInput] = useState('');
  const [projectDueDateInput, setProjectDueDateInput] = useState('');
  const [savingProject, setSavingProject] = useState(false);

  useEffect(() => {
    setProjectNameInput(currentProjectName || '');
  }, [currentProjectName]);

  useEffect(() => {
    loadMyTeamData();
  }, [managerId]);

  const loadMyTeamData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [projList, teamList] = await Promise.all([
        getManagerProjectsApi(managerId),
        getManagerTeamApi(managerId),
      ]);
      setProjects(projList);
      setTeamMembers(teamList);
      if (projList.length > 0 && !selectedProjectId) {
        setSelectedProjectId(projList[0].id);
      }
    } catch (err: any) {
      console.error('Error fetching manager team data:', err);
      setErrorMsg(err?.response?.data?.detail || 'Failed to load team data.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = projectNameInput.trim();
    if (!cleanName) {
      setErrorMsg('Please enter a valid project name.');
      return;
    }
    if (projectStartDateInput && projectDueDateInput && projectDueDateInput < projectStartDateInput) {
      setErrorMsg('End date cannot be earlier than start date.');
      return;
    }
    const parsedProgress = projectProgressInput === '' ? 0 : Math.min(100, Math.max(0, Number(projectProgressInput) || 0));
    setSavingProject(true);
    setErrorMsg('');
    try {
      const saved = await upsertManagerProjectApi(managerId, {
        name: cleanName,
        description: projectDescInput.trim() || null,
        department: projectDeptInput.trim() || null,
        status: projectStatusInput.trim() || null,
        progress: parsedProgress,
        start_date: projectStartDateInput || null,
        due_date: projectDueDateInput || null,
      });
      setSelectedProjectId(saved.id);
      setShowProjectForm(false);
      setSuccessMsg(`Project "${saved.name}" saved and synced with your team!`);
      setTimeout(() => setSuccessMsg(''), 4000);
      onProjectUpdated?.(saved.name);
      await loadMyTeamData();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Failed to save project.');
    } finally {
      setSavingProject(false);
    }
  };

  const formatTimeline = (start?: string | null, due?: string | null) => {
    if (start && due) return `${start} → ${due}`;
    if (start) return `From ${start}`;
    if (due) return `Due ${due}`;
    return 'Not set';
  };

  const handleSelectMember = async (empId: number) => {
    setSelectedMemberId(empId);
    setLoadingMemberDetail(true);
    setErrorMsg('');
    try {
      const detail = await getIndividualMemberDetailApi(managerId, empId);
      setMemberDetail(detail);
    } catch (err: any) {
      console.error('Error loading member detail:', err);
      setErrorMsg(err?.response?.data?.detail || 'Access denied or failed to load member details.');
      setSelectedMemberId(null);
      setMemberDetail(null);
    } finally {
      setLoadingMemberDetail(false);
    }
  };

  const handleAssignTaskSubmit = async (data: {
    employee_id: number;
    project_name: string;
    title: string;
    description: string;
    assigned_date: string;
    due_date: string;
    priority: string;
  }) => {
    await assignTaskToMemberApi(managerId, data);
    setSuccessMsg(`Task successfully assigned to employee!`);
    setTimeout(() => setSuccessMsg(''), 4000);
    // Reload team and member detail if open
    await loadMyTeamData();
    if (selectedMemberId) {
      handleSelectMember(selectedMemberId);
    }
  };

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Completed':
      case 'Approved':
        return 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/60';
      case 'In Progress':
        return 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-800/60';
      case 'Rejected':
        return 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800/60';
      case 'Pending':
      default:
        return 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800/60';
    }
  };

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      {/* Top Banner & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-6 bg-amber-500 rounded-full inline-block"></span>
            <span className="text-xl">👑</span>
            <h2 className="text-2xl font-extrabold tracking-tight text-black dark:text-white">
              My Team Management
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/40">
              Manager Only
            </span>
          </div>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1 pl-4">
            Manage and monitor your direct reporting team members, project assignments, and workload.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const primaryProj = projects[0];
              setProjectNameInput(primaryProj?.name || currentProjectName || '');
              setProjectDescInput(primaryProj?.description || '');
              setProjectDeptInput(primaryProj?.department || '');
              setProjectStatusInput(primaryProj?.status || '');
              setProjectProgressInput(String(primaryProj?.progress ?? 0));
              setProjectStartDateInput(primaryProj?.start_date || '');
              setProjectDueDateInput(primaryProj?.due_date || '');
              setShowProjectForm((prev) => !prev);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-black border border-slate-200 dark:bg-[#202433] dark:hover:bg-[#282d3d] dark:text-white dark:border-[#2c3245] font-bold text-sm rounded-xl transition-all cursor-pointer"
          >
            <span>💼</span>
            <span>{projects.length > 0 ? 'Update Project' : 'Set Project'}</span>
          </button>

          <button
            onClick={() => {
              setPreselectedEmpId(selectedMemberId || undefined);
              setShowAssignModal(true);
            }}
            disabled={teamMembers.length === 0}
            title={teamMembers.length === 0 ? 'No direct reports available yet' : 'Assign a task to a team member'}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#ff5722] hover:bg-[#f44914] text-white font-bold text-sm rounded-xl shadow-lg shadow-[#ff5722]/25 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 cursor-pointer shrink-0"
          >
            <span>+</span>
            <span>Assign Task</span>
          </button>
        </div>
      </div>

      {showProjectForm && (
        <form
          onSubmit={handleSaveProject}
          className="bg-white border border-slate-200 dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-black dark:text-white">
              {projects.length > 0 ? 'Update Team Project' : 'Assign Your Team Project'}
            </h3>
            <button
              type="button"
              onClick={() => setShowProjectForm(false)}
              className="text-slate-500 hover:text-black dark:text-slate-400 dark:hover:text-white font-bold cursor-pointer"
            >
              ×
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enter your project details manually. Nothing is auto-filled. Saving syncs the project name to employees reporting to you.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Project Name *
              </label>
              <input
                type="text"
                required
                placeholder="Enter project name (e.g. Ent 2.0)"
                value={projectNameInput}
                onChange={(e) => setProjectNameInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white text-black border border-slate-300 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Description
              </label>
              <input
                type="text"
                placeholder="Enter project description"
                value={projectDescInput}
                onChange={(e) => setProjectDescInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white text-black border border-slate-300 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Department
              </label>
              <input
                type="text"
                placeholder="e.g. Engineering, QA, Product"
                value={projectDeptInput}
                onChange={(e) => setProjectDeptInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white text-black border border-slate-300 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Status
              </label>
              <select
                value={projectStatusInput}
                onChange={(e) => setProjectStatusInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white text-black border border-slate-300 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722]"
              >
                <option value="">Select status</option>
                <option value="Planning">Planning</option>
                <option value="In Progress">In Progress</option>
                <option value="On Hold">On Hold</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={projectStartDateInput}
                onChange={(e) => setProjectStartDateInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white text-black border border-slate-300 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={projectDueDateInput}
                onChange={(e) => setProjectDueDateInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white text-black border border-slate-300 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Progress (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={projectProgressInput}
                onChange={(e) => setProjectProgressInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white text-black border border-slate-300 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowProjectForm(false)}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-black dark:text-slate-400 dark:hover:text-white rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProject}
              className="px-4 py-2 bg-[#ff5722] hover:bg-[#f44914] text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-70 cursor-pointer"
            >
              {savingProject ? 'Saving...' : 'Save Project'}
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300 text-xs font-semibold flex items-center justify-between">
          <span>⚠️ {errorMsg}</span>
          <button
            onClick={() => setErrorMsg('')}
            className="text-rose-600 hover:text-rose-900 dark:text-rose-400 dark:hover:text-white font-bold ml-2 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between">
          <span>✓ {successMsg}</span>
          <button
            onClick={() => setSuccessMsg('')}
            className="text-emerald-600 hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-white font-bold ml-2 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* If viewing an individual member, show the member detail view */}
      {selectedMemberId ? (
        loadingMemberDetail || !memberDetail ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
            <div className="w-8 h-8 border-3 border-[#ff5722] border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm font-medium">Loading member profile and workload...</span>
          </div>
        ) : (
        <div className="space-y-6 animate-fade-in">
          {/* Back Navigation Bar */}
          <div className="flex items-center justify-between bg-slate-50 border border-slate-200 dark:bg-[#1a1d27] dark:border-[#2c3245] p-4 rounded-2xl">
            <button
              onClick={() => {
                setSelectedMemberId(null);
                setMemberDetail(null);
              }}
              className="inline-flex items-center gap-2 text-xs font-bold text-[#e64415] dark:text-[#ff7844] hover:text-[#ff5722] transition-colors cursor-pointer"
            >
              <span>←</span>
              <span>Back to Team Details</span>
            </button>

            <button
              onClick={() => {
                setPreselectedEmpId(memberDetail.employee.id);
                setShowAssignModal(true);
              }}
              className="px-3.5 py-1.5 text-xs font-bold bg-[#ff5722] hover:bg-[#f44914] text-white rounded-xl shadow-md transition-all cursor-pointer"
            >
              + Assign Task to {memberDetail.employee.name.split(' ')[0]}
            </button>
          </div>

          {/* 1. Employee Information Card */}
          <div className="bg-white border border-slate-200 shadow-sm dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl p-6 dark:shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#ff5722] text-white text-2xl font-black flex items-center justify-center shadow-lg shadow-[#ff5722]/20 shrink-0">
                {memberDetail.employee.name.charAt(0)}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-black text-black dark:text-white">
                    {memberDetail.employee.name}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-[#e64415] border border-orange-200 dark:bg-[#ff5722]/20 dark:text-[#ff7844] dark:border-[#ff5722]/40">
                    {memberDetail.employee.role}
                  </span>
                  {memberDetail.employee.designation && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/40">
                      {memberDetail.employee.designation}
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-3">
                  <span>✉️ {memberDetail.employee.email}</span>
                  <span>•</span>
                  <span>🏢 {memberDetail.employee.department}</span>
                  <span>•</span>
                  <span>💼 Project: <strong className="text-black dark:text-white">{memberDetail.assigned_project}</strong></span>
                </div>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                Employee Code
              </span>
              <span className="px-3 py-1 bg-slate-100 text-black border border-slate-200 dark:bg-[#181b24] dark:text-slate-200 dark:border-[#2c3245] rounded-xl text-xs font-bold">
                EMP-{String(memberDetail.employee.id).padStart(4, '0')}
              </span>
            </div>
          </div>

          {/* 2. Task Overview Cards */}
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
              <span className="w-1.5 h-3.5 bg-[#ff5722] rounded-full inline-block"></span>
              <span>TASK OVERVIEW</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl p-5 shadow-sm">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  Total Tasks
                </span>
                <span className="text-2xl font-black text-black dark:text-white">
                  {memberDetail.stats.total_tasks}
                </span>
              </div>
              <div className="bg-white border border-slate-200 dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl p-5 shadow-sm border-l-4 border-l-emerald-500">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block mb-1">
                  Completed
                </span>
                <span className="text-2xl font-black text-black dark:text-white">
                  {memberDetail.stats.completed_tasks}
                </span>
              </div>
              <div className="bg-white border border-slate-200 dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl p-5 shadow-sm border-l-4 border-l-blue-500">
                <span className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider block mb-1">
                  In Progress
                </span>
                <span className="text-2xl font-black text-black dark:text-white">
                  {memberDetail.stats.in_progress_tasks}
                </span>
              </div>
              <div className="bg-white border border-slate-200 dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl p-5 shadow-sm border-l-4 border-l-amber-500">
                <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block mb-1">
                  Pending
                </span>
                <span className="text-2xl font-black text-black dark:text-white">
                  {memberDetail.stats.pending_tasks}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Task Details Table */}
          <div className="bg-white border border-slate-200 shadow-sm dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl dark:shadow-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 dark:border-[#2c3245] flex items-center justify-between dark:bg-[#1a1d27]">
              <div className="flex items-center gap-2">
                <span className="text-base">📋</span>
                <h4 className="text-base font-bold text-black dark:text-white">Assigned Task Details</h4>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-slate-700 bg-white border border-slate-200 dark:text-slate-300 dark:bg-[#282d3d] dark:border-transparent">
                {memberDetail.tasks.length} tasks
              </span>
            </div>

            <div className="p-6">
              {memberDetail.tasks.length === 0 ? (
                <div className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs">
                  No tasks assigned to this employee yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600 bg-slate-50 dark:border-[#2c3245] text-[11px] font-bold dark:text-slate-400 uppercase tracking-wider dark:bg-[#1a1d27]/70">
                        <th className="py-3 px-4">Task Name</th>
                        <th className="py-3 px-4">Project</th>
                        <th className="py-3 px-4">Assigned Date</th>
                        <th className="py-3 px-4">Due Date</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-[#282e40] text-sm">
                      {memberDetail.tasks.map((task) => (
                        <tr key={task.id} className="hover:bg-slate-50 dark:hover:bg-[#252a3a] transition-colors">
                          <td className="py-3.5 px-4 font-bold text-black dark:text-white">
                            <div>{task.title}</div>
                            {task.description && (
                              <div className="text-[11px] text-slate-600 dark:text-slate-400 font-normal line-clamp-1 mt-0.5">
                                {task.description}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-bold text-[#e64415] dark:text-[#ff7844]">
                            {task.project_name || 'General'}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            📅 {task.assigned_date || '--'}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            📅 {task.due_date}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadge(
                                task.status
                              )}`}
                            >
                              {task.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* 4. Timesheet Details Table */}
          <div className="bg-white border border-slate-200 shadow-sm dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl dark:shadow-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 dark:border-[#2c3245] flex flex-wrap items-center justify-between gap-2 dark:bg-[#1a1d27]">
              <div className="flex items-center gap-2">
                <span className="text-base">📅</span>
                <h4 className="text-base font-bold text-black dark:text-white">Employee Timesheet Entries</h4>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-[#e64415] bg-orange-50 border border-orange-200 dark:text-[#ff8a61] dark:bg-[#ff5722]/15 dark:border-[#ff5722]/30">
                  {(memberDetail.timesheets || [])
                    .reduce((sum, ts) => {
                      const val = parseFloat(String(ts.hours_worked || '').replace(/[^0-9.]/g, ''));
                      return sum + (isNaN(val) ? 0 : val);
                    }, 0)
                    .toFixed(1)}{' '}
                  hrs total
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-slate-700 bg-white border border-slate-200 dark:text-slate-300 dark:bg-[#282d3d] dark:border-transparent">
                  {(memberDetail.timesheets || []).length} entries
                </span>
              </div>
            </div>

            <div className="p-6">
              {(!memberDetail.timesheets || memberDetail.timesheets.length === 0) ? (
                <div className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs">
                  No timesheet entries submitted by this employee yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600 bg-slate-50 dark:border-[#2c3245] text-[11px] font-bold dark:text-slate-400 uppercase tracking-wider dark:bg-[#1a1d27]/70">
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Project</th>
                        <th className="py-3 px-4">Work Description</th>
                        <th className="py-3 px-4">Hours Worked</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-[#282e40] text-sm">
                      {memberDetail.timesheets.map((ts) => (
                        <tr key={ts.id} className="hover:bg-slate-50 dark:hover:bg-[#252a3a] transition-colors">
                          <td className="py-3.5 px-4 text-xs font-bold text-black dark:text-white whitespace-nowrap">
                            📅 {ts.date}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-bold text-[#e64415] dark:text-[#ff7844] whitespace-nowrap">
                            {ts.project_name}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 max-w-md">
                            {ts.work_description}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-black border border-slate-200 dark:bg-[#282d3d] dark:text-white font-bold text-xs dark:border-[#373e54]">
                              {ts.hours_worked} hrs
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* 5. Leave Details Table */}
          <div className="bg-white border border-slate-200 shadow-sm dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl dark:shadow-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 dark:border-[#2c3245] flex items-center justify-between dark:bg-[#1a1d27]">
              <div className="flex items-center gap-2">
                <span className="text-base">🌴</span>
                <h4 className="text-base font-bold text-black dark:text-white">Leave History & Requests</h4>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-slate-700 bg-white border border-slate-200 dark:text-slate-300 dark:bg-[#282d3d] dark:border-transparent">
                {memberDetail.leaves.length} applications
              </span>
            </div>

            <div className="p-6">
              {memberDetail.leaves.length === 0 ? (
                <div className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs">
                  No leave applications submitted by this employee.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600 bg-slate-50 dark:border-[#2c3245] text-[11px] font-bold dark:text-slate-400 uppercase tracking-wider dark:bg-[#1a1d27]/70">
                        <th className="py-3 px-4">Leave Type</th>
                        <th className="py-3 px-4">Start Date</th>
                        <th className="py-3 px-4">End Date</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4">Leave Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-[#282e40] text-sm">
                      {memberDetail.leaves.map((leave) => (
                        <tr key={leave.id} className="hover:bg-slate-50 dark:hover:bg-[#252a3a] transition-colors">
                          <td className="py-3.5 px-4 font-bold text-black dark:text-white">
                            {leave.leave_type} ({leave.days} {leave.days > 1 ? 'Days' : 'Day'})
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            📅 {leave.start_date}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            📅 {leave.end_date}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate">
                            {leave.reason}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadge(
                                leave.status
                              )}`}
                            >
                              {leave.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
        )
      ) : (
        /* Top Navigation Tabs: Tab 1: Project Details | Tab 2: Team Details */
        <div className="space-y-6">
          <div className="grid grid-cols-2 p-1.5 rounded-2xl bg-slate-100 border border-slate-200 dark:bg-[#1a1d27] dark:border-[#2c3245]">
            <button
              type="button"
              onClick={() => setSubTab('team')}
              className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-all duration-200 flex items-center justify-center gap-2.5 cursor-pointer ${
                subTab === 'team'
                  ? 'bg-[#ff5722] text-white shadow-md shadow-[#ff5722]/20'
                  : 'text-slate-600 hover:text-black dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <span>👥 Tab 2: Team Details</span>
              <span
                className={`px-2 py-0.5 text-xs rounded-full font-black ${
                  subTab === 'team'
                    ? 'bg-white/20 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 dark:bg-[#282d3d] dark:text-slate-300 dark:border-transparent'
                }`}
              >
                {teamMembers.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('projects')}
              className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-all duration-200 flex items-center justify-center gap-2.5 cursor-pointer ${
                subTab === 'projects'
                  ? 'bg-[#ff5722] text-white shadow-md shadow-[#ff5722]/20'
                  : 'text-slate-600 hover:text-black dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <span>💼 Tab 1: Project Details</span>
              <span
                className={`px-2 py-0.5 text-xs rounded-full font-black ${
                  subTab === 'projects'
                    ? 'bg-white/20 text-white'
                    : 'bg-white text-slate-700 border border-slate-200 dark:bg-[#282d3d] dark:text-slate-300 dark:border-transparent'
                }`}
              >
                {projects.length}
              </span>
            </button>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <div className="w-6 h-6 border-2 border-[#ff5722] border-t-transparent rounded-full animate-spin"></div>
              <span className="text-sm font-medium">Loading team data...</span>
            </div>
          ) : subTab === 'team' ? (
            /* TAB 2: TEAM DETAILS */
            <div className="bg-white border border-slate-200 shadow-sm dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl dark:shadow-md overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 dark:border-[#2c3245] flex items-center justify-between dark:bg-[#1a1d27]">
                <div className="flex items-center gap-2.5">
                  <span className="text-base">👥</span>
                  <h3 className="text-base font-bold text-black dark:text-white">Reporting Team Members</h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-slate-700 bg-white border border-slate-200 dark:text-slate-300 dark:bg-[#282d3d] dark:border-transparent">
                  {teamMembers.length} Direct Reports
                </span>
              </div>

              <div className="p-6">
                {teamMembers.length === 0 ? (
                  <div className="py-16 text-center text-slate-500 dark:text-slate-400 text-xs">
                    <div className="text-3xl mb-2">👥</div>
                    <div className="font-bold text-black dark:text-white text-sm mb-1">No Team Members Found</div>
                    <div>No team members currently assigned under your direct management.</div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-600 bg-slate-50 dark:border-[#2c3245] text-[11px] font-bold dark:text-slate-400 uppercase tracking-wider dark:bg-[#1a1d27]/70">
                          <th className="py-3 px-4">Employee Name</th>
                          <th className="py-3 px-4">Email Address</th>
                          <th className="py-3 px-4">Role</th>
                          <th className="py-3 px-4">Project Name</th>
                          <th className="py-3 px-4">Task Summary</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-[#282e40] text-sm">
                        {teamMembers.map((member) => (
                          <tr
                            key={member.id}
                            className="hover:bg-slate-50 dark:hover:bg-[#252a3a] transition-colors group cursor-pointer"
                            onClick={() => handleSelectMember(member.id)}
                          >
                            <td className="py-3.5 px-4 font-bold text-black dark:text-white whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-[#ff5722] text-white font-black text-xs flex items-center justify-center shrink-0">
                                  {member.name.charAt(0)}
                                </div>
                                <span className="group-hover:text-[#e64415] dark:group-hover:text-[#ff7844] transition-colors">
                                  {member.name}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                              {member.email}
                            </td>
                            <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 dark:bg-[#282d3d] dark:text-slate-300 font-bold">
                                  {member.role}
                                </span>
                                {member.designation && (
                                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30 font-bold">
                                    {member.designation}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs font-bold text-[#e64415] dark:text-[#ff7844] whitespace-nowrap">
                              {member.project_name}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 dark:bg-[#181b24] dark:border-[#2c3245] font-semibold text-[11px]">
                                  {member.task_summary}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectMember(member.id);
                                }}
                                className="px-3 py-1.5 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-[#ff5722] hover:text-white dark:text-white dark:bg-[#282d3d] dark:hover:bg-[#ff5722] rounded-xl transition-all cursor-pointer shadow-xs"
                              >
                                View Details →
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* TAB 1: PROJECT DETAILS */
            <div className="space-y-6">
              {projects.length === 0 ? (
                <div className="py-16 bg-white border border-slate-200 dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl text-center text-slate-500 dark:text-slate-400 text-xs">
                  <div className="text-3xl mb-2">📁</div>
                  <div className="font-bold text-black dark:text-white text-sm mb-1">No Team Projects Found</div>
                  <div>No projects currently assigned under your direct management.</div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {projects.map((proj) => {
                  const isSelected = selectedProjectId === proj.id;
                  return (
                    <div
                      key={proj.id}
                      onClick={() => setSelectedProjectId(proj.id)}
                      className={`bg-white dark:bg-[#202433] border rounded-2xl p-5 shadow-sm transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'border-[#ff5722] bg-orange-50/40 dark:bg-[#222738] shadow-md shadow-[#ff5722]/10 ring-1 ring-[#ff5722]'
                          : 'border-slate-200 dark:border-[#2c3245] hover:border-[#ff5722]/50 hover:-translate-y-0.5'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          {proj.department ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 dark:bg-[#282d3d] dark:text-slate-300">
                              {proj.department}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-400 dark:bg-[#282d3d] dark:text-slate-500">
                              Dept: Not set
                            </span>
                          )}
                          {proj.status ? (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadge(
                                proj.status
                              )}`}
                            >
                              {proj.status}
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-400 border border-slate-200 dark:bg-[#282d3d] dark:text-slate-500 dark:border-[#373e54]">
                              Status: Not set
                            </span>
                          )}
                        </div>

                        <h4 className="text-base font-bold text-black dark:text-white mb-1.5">
                          {proj.name}
                        </h4>

                        {proj.description ? (
                          <p className="text-xs text-slate-600 dark:text-slate-400 mb-4 line-clamp-2 leading-relaxed">
                            {proj.description}
                          </p>
                        ) : (
                          <p className="text-xs italic text-slate-400 dark:text-slate-500 mb-4">
                            No description added yet.
                          </p>
                        )}
                      </div>

                      <div className="pt-3.5 border-t border-slate-200 dark:border-[#2c3245] space-y-2 text-xs">
                        <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                          <span>Team Members:</span>
                          <span className="font-bold text-black dark:text-white">
                            👥 {proj.team_members_count ?? 0} Members
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                          <span>Timeline:</span>
                          <span className="font-medium text-slate-800 dark:text-slate-300">
                            {formatTimeline(proj.start_date, proj.due_date)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                          <span>Progress:</span>
                          <span className="font-medium text-slate-800 dark:text-slate-300">
                            {proj.progress ?? 0}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-[#181b24] h-1.5 rounded-full overflow-hidden mt-1">
                          <div
                            className="bg-[#ff5722] h-full rounded-full"
                            style={{ width: `${proj.progress ?? 0}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Selected Project In-Depth View */}
              {selectedProject && (
                <div className="bg-white border border-slate-200 shadow-sm dark:bg-[#202433] dark:border-[#2c3245] rounded-2xl p-6 dark:shadow-md animate-fade-in space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#2c3245] pb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-1.5 h-4 bg-[#ff5722] rounded-full inline-block"></span>
                        <h3 className="text-lg font-black text-black dark:text-white">
                          {selectedProject.name}
                        </h3>
                        {selectedProject.status && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${getStatusBadge(
                              selectedProject.status
                            )}`}
                          >
                            {selectedProject.status}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {selectedProject.description || 'No description added yet. Click Update Project to fill details.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-800 bg-slate-100 border border-slate-200 dark:text-slate-300 font-bold dark:bg-[#181b24] px-3 py-1.5 rounded-xl dark:border-[#2c3245]">
                        📅 {formatTimeline(selectedProject.start_date, selectedProject.due_date)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
                      Associated Team Members ({selectedProject.team_members?.length ?? 0})
                    </h4>
                    {(!selectedProject.team_members || selectedProject.team_members.length === 0) ? (
                      <div className="py-6 text-center text-slate-500 dark:text-slate-400 text-xs bg-slate-50 border border-slate-200 dark:bg-[#181b24] rounded-xl dark:border-[#2c3245]">
                        No team members currently mapped to this specific project name.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {selectedProject.team_members.map((m) => (
                          <div
                            key={m.id}
                            onClick={() => handleSelectMember(m.id)}
                            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-orange-50/40 dark:bg-[#181b24] dark:border-[#2c3245] hover:border-[#ff5722]/50 dark:hover:bg-[#202433] transition-all cursor-pointer flex items-center justify-between group"
                          >
                            <div className="flex items-center gap-2.5 truncate">
                              <div className="w-8 h-8 rounded-lg bg-[#ff5722] text-white font-bold text-xs flex items-center justify-center shrink-0">
                                {m.name.charAt(0)}
                              </div>
                              <div className="truncate">
                                <div className="text-xs font-bold text-black group-hover:text-[#e64415] dark:text-white dark:group-hover:text-[#ff7844] truncate">
                                  {m.name}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  {m.designation ? `${m.designation} • ${m.email}` : m.email}
                                </div>
                              </div>
                            </div>
                            <span className="text-xs text-slate-500 dark:text-slate-400 group-hover:text-[#ff5722] pl-2 font-bold">
                              →
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Assign Task Modal */}
      <AssignTaskModal
        isOpen={showAssignModal}
        onClose={() => setShowAssignModal(false)}
        teamMembers={teamMembers}
        projects={projects}
        preselectedEmployeeId={preselectedEmpId}
        onSubmit={handleAssignTaskSubmit}
      />
    </div>
  );
};
