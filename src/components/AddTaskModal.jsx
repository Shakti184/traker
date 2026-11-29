import React, { useState, useEffect, useRef } from 'react';
import { Icons } from './Icons';

const BADGE_PRESETS = ['Custom Task', 'Revision', 'Deep Dive', 'Interview Prep'];

const getPhaseIcon = (phaseId) => {
  if (!phaseId) return Icons.Phase1;
  const key = phaseId.charAt(0).toUpperCase() + phaseId.slice(1);
  return Icons[key] || Icons.Phase1;
};

const createCustomTaskId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `custom_${crypto.randomUUID()}`;
  }
  return `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
};

const AddTaskModal = ({ isOpen, onClose, onAddTask, phasesData = [], defaultPhase }) => {
  const [topic, setTopic] = useState('');
  const [directive, setDirective] = useState('');
  const [phaseId, setPhaseId] = useState('');
  const [dayLabel, setDayLabel] = useState('Custom Task');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const dropdownRef = useRef(null);

  // Reset form cleanly each time the modal opens
  useEffect(() => {
    if (isOpen) {
      setTopic('');
      setDirective('');
      setPhaseId(defaultPhase || phasesData[0]?.id || '');
      setDayLabel('Custom Task');
      setIsDropdownOpen(false);
    }
  }, [isOpen, defaultPhase, phasesData]);

  // Close phase dropdown on outside click or Escape (without closing the whole modal)
  useEffect(() => {
    if (!isDropdownOpen) return;

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  if (!isOpen) return null;

  const trimmedTopic = topic.trim();
  const trimmedDirective = directive.trim();
  const normalizedBadge = dayLabel.trim() || 'Custom';
  const canSubmit = Boolean(trimmedTopic && trimmedDirective && phaseId);

  const selectedPhase = phasesData.find((p) => p.id === phaseId);
  const SelectedPhaseIcon = getPhaseIcon(selectedPhase?.id);

  const commitTask = () => {
    if (!canSubmit) return;

    const newTask = {
      id: createCustomTaskId(),
      phaseId,
      dayLabel: normalizedBadge,
      topic: trimmedTopic,
      directive: trimmedDirective,
      isCompleted: false,
      notes: '',
      links: [],
      isCustom: true, // Preserved across curriculum updates and JSON backups
    };

    onAddTask(newTask);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    commitTask();
  };

  const handleTextareaKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      commitTask();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-6 bg-slate-950/60 backdrop-blur-md animate-fade-in"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-task-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg max-h-[92dvh] sm:max-h-[88dvh] bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.35)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.8)] border-t sm:border border-slate-200/80 dark:border-slate-800 flex flex-col overflow-hidden animate-fade-in-up"
      >
        {/* Top gradient accent hairline */}
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-500" />

        {/* Mobile sheet grabber */}
        <div className="sm:hidden flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>

        {/* Pinned Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative flex shrink-0 items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-600 to-cyan-500 text-white shadow-md shadow-indigo-500/25 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />
              <Icons.Plus className="w-5 h-5 relative z-10" strokeWidth={2.5} />
            </div>
            <div className="min-w-0">
              <h2
                id="add-task-title"
                className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-tight tracking-tight truncate"
              >
                Create Custom Task
              </h2>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Saved locally and included in JSON backups
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close create task modal"
            className="group flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-all active:scale-90 cursor-pointer"
          >
            <Icons.Close className="w-5 h-5 transition-transform duration-200 group-hover:rotate-90" strokeWidth={2.3} />
          </button>
        </div>

        {/* Scrollable Form Body + Pinned Footer */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6 flex flex-col gap-5">
            {/* Task Topic */}
            <div>
              <label
                htmlFor="add-task-topic"
                className="block text-[10px] sm:text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-[0.14em] mb-2 pl-0.5"
              >
                Task Topic
              </label>
              <input
                id="add-task-topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Design a Distributed Rate Limiter"
                autoFocus
                required
                className="w-full px-4 py-3 bg-slate-50/80 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
              />
            </div>

            {/* Focus Directive */}
            <div>
              <div className="flex items-center justify-between mb-2 pl-0.5">
                <label
                  htmlFor="add-task-directive"
                  className="text-[10px] sm:text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-[0.14em]"
                >
                  Focus Directive
                </label>
                <span className="hidden sm:inline text-[10px] font-medium text-slate-400 dark:text-slate-500">
                  Ctrl / ⌘ + Enter to add
                </span>
              </div>
              <textarea
                id="add-task-directive"
                value={directive}
                onChange={(e) => setDirective(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder="What specifically do you need to learn, build, or solve?"
                rows={4}
                required
                className="w-full px-4 py-3 bg-slate-50/80 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all resize-none custom-scrollbar"
              />
            </div>

            {/* Phase Assignment & Badge Label */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {/* Upward-opening Phase Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <span
                  id="add-phase-label"
                  className="block text-[10px] sm:text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-[0.14em] mb-2 pl-0.5"
                >
                  Phase Assignment
                </span>
                <button
                  type="button"
                  aria-labelledby="add-phase-label"
                  aria-haspopup="listbox"
                  aria-expanded={isDropdownOpen}
                  onClick={() => setIsDropdownOpen((prev) => !prev)}
                  className={`w-full px-3.5 py-3 bg-slate-50/80 dark:bg-slate-950 border rounded-xl text-sm font-semibold text-slate-900 dark:text-white transition-all flex items-center justify-between gap-2.5 cursor-pointer focus:outline-none ${
                    isDropdownOpen
                      ? 'border-indigo-500 ring-2 ring-indigo-500/25'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                      <SelectedPhaseIcon className="w-3.5 h-3.5" strokeWidth={2} />
                    </span>
                    <span className="truncate">{selectedPhase?.title || 'Select Phase'}</span>
                  </span>
                  <Icons.ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      isDropdownOpen ? 'rotate-180 text-indigo-500' : ''
                    }`}
                  />
                </button>

                {isDropdownOpen && (
                  <div
                    role="listbox"
                    className="absolute z-50 bottom-[calc(100%+8px)] left-0 w-full max-h-60 overflow-y-auto custom-scrollbar p-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/80 rounded-2xl shadow-[0_16px_40px_-10px_rgba(15,23,42,0.25)] dark:shadow-[0_16px_40px_-10px_rgba(0,0,0,0.75)] animate-fade-in"
                  >
                    {phasesData.map((p) => {
                      const isSelected = phaseId === p.id;
                      const PhaseIcon = getPhaseIcon(p.id);

                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setPhaseId(p.id);
                            setIsDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-left transition-colors cursor-pointer mb-0.5 last:mb-0 ${
                            isSelected
                              ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <PhaseIcon
                              className={`w-4 h-4 shrink-0 ${
                                isSelected ? 'text-indigo-500 dark:text-indigo-400' : 'text-slate-400'
                              }`}
                              strokeWidth={1.9}
                            />
                            <span className="truncate">{p.title}</span>
                          </span>
                          {isSelected && (
                            <Icons.Check className="w-4 h-4 text-indigo-500 shrink-0" strokeWidth={2.8} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Badge Label with Live Preview */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2 pl-0.5">
                  <label
                    htmlFor="add-task-badge"
                    className="text-[10px] sm:text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-[0.14em]"
                  >
                    Badge Label
                  </label>
                  <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 truncate max-w-[110px]">
                    {normalizedBadge.replace('-', '•')}
                  </span>
                </div>
                <input
                  id="add-task-badge"
                  type="text"
                  value={dayLabel}
                  onChange={(e) => setDayLabel(e.target.value)}
                  placeholder="e.g., Side Quest"
                  className="w-full px-4 py-3 bg-slate-50/80 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
                />
              </div>
            </div>

            {/* Quick Badge Presets */}
            <div className="flex flex-wrap items-center gap-1.5 -mt-1">
              {BADGE_PRESETS.map((preset) => {
                const isActive = dayLabel.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDayLabel(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all active:scale-95 cursor-pointer ${
                      isActive
                        ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/40 text-indigo-600 dark:text-indigo-300'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pinned Footer */}
          <div className="flex items-center gap-3 px-5 sm:px-6 py-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-sm font-bold transition-all active:scale-95 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`flex-[2] py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                canSubmit
                  ? 'bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 hover:from-indigo-500 hover:via-blue-500 hover:to-cyan-400 text-white shadow-lg shadow-indigo-500/25 active:scale-95 cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
              }`}
            >
              <Icons.Plus className="w-4 h-4" strokeWidth={2.8} />
              <span>Add Custom Task</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddTaskModal;