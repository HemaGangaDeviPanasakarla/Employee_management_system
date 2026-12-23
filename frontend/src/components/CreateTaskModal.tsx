import React, { useState } from 'react';

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description: string;
    priority: string;
    due_date: string;
  }) => Promise<void>;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !dueDate) {
      setError('Please provide a title and due date.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({ title, description, priority, due_date: dueDate });
      onClose();
      setTitle('');
      setDescription('');
      setPriority('Medium');
      setDueDate('');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to create task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 dark:bg-[#202433] dark:border-[#2c3245] rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-pop">
        <div className="px-6 py-4.5 border-b border-slate-200 bg-slate-50 dark:border-[#2c3245] flex items-center justify-between dark:bg-[#1a1d27]">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-4 bg-[#ff5722] rounded-full inline-block"></span>
            <span className="text-xl">✅</span>
            <h3 className="text-base font-bold text-black dark:text-white">Add New Task</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-black dark:text-slate-400 dark:hover:text-white text-xl font-bold p-1 cursor-pointer"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 dark:text-rose-400 dark:bg-rose-950/40 dark:border-rose-800/60 rounded-xl">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              Task Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Prepare performance review summaries"
              className="w-full px-3.5 py-2.5 text-sm bg-white text-black border border-slate-300 placeholder-slate-400 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722] font-medium dark:placeholder-slate-500"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Details or steps for completion..."
              className="w-full px-3.5 py-2.5 text-sm bg-white text-black border border-slate-300 placeholder-slate-400 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722] dark:placeholder-slate-500"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white text-black border border-slate-300 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722] font-medium"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                Due Date *
              </label>
              <input
                type="date"
                required
                className="w-full px-3.5 py-2 text-sm bg-white text-black border border-slate-300 dark:bg-[#161922] dark:text-white dark:border-[#2c3245] rounded-xl focus:outline-none focus:border-[#ff5722]"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-[#2c3245] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-black hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-transparent rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-[#ff5722] hover:bg-[#f44914] text-white text-xs font-bold rounded-xl shadow-lg shadow-[#ff5722]/20 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 disabled:opacity-75 cursor-pointer"
            >
              {submitting ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
