import React, { useState, useMemo, useEffect } from 'react';
import TaskRow from './TaskRow';
import { Icons } from './Icons';

const isCustomTask = (task) =>
  Boolean(task?.isCustom || String(task?.id || '').startsWith('custom_'));

const TaskList = ({
  tasks = [],
  activePhase,
  onToggleTask,
  onOpenFocusWrite,
  onEditTask,
  onDeleteTask,
}) => {
  const [expandedWeeks, setExpandedWeeks] = useState({});
  const [activeShortcut, setActiveShortcut] = useState(null);

  // 1. Group tasks by "Week X" and isolate custom tasks into one "Custom Tasks" dropdown
  const groupedWeeks = useMemo(() => {
    const phaseTasks = tasks.filter((t) => t.phaseId === activePhase);
    const groups = {};

    phaseTasks.forEach((task) => {
      let weekId = 'Custom Tasks';
      let shortLabel = 'Custom';
      let order = 999;

      if (isCustomTask(task)) {
        weekId = 'Custom Tasks';
        shortLabel = 'Custom';
        order = 999;
      } else {
        const weekMatch = task.dayLabel?.match(/Week\s*(\d+)/i);
        const dayMatch = task.dayLabel?.match(/Day\s*(\d+)/i);

        if (weekMatch) {
          const weekNum = parseInt(weekMatch[1], 10);
          weekId = `Week ${weekNum}`;
          shortLabel = `W${weekNum}`;
          order = weekNum;
        } else if (dayMatch) {
          const weekNum = Math.ceil(parseInt(dayMatch[1], 10) / 7);
          weekId = `Week ${weekNum}`;
          shortLabel = `W${weekNum}`;
          order = weekNum;
        }
      }

      if (!groups[weekId]) {
        groups[weekId] = {
          id: weekId,
          title: weekId,
          shortLabel,
          order,
          isCustomGroup: weekId === 'Custom Tasks',
          tasks: [],
        };
      }
      groups[weekId].tasks.push(task);
    });

    return Object.values(groups).sort((a, b) => a.order - b.order);
  }, [tasks, activePhase]);

  // 2. When switching phases, expand only the first week with incomplete tasks
  useEffect(() => {
    const firstIncomplete = groupedWeeks.find((week) =>
      week.tasks.some((t) => !t.isCompleted)
    );
    const defaultOpenId = firstIncomplete?.id || groupedWeeks[0]?.id;

    setExpandedWeeks(defaultOpenId ? { [defaultOpenId]: true } : {});
    setActiveShortcut(defaultOpenId || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePhase]);

  const allExpanded = useMemo(
    () => groupedWeeks.length > 0 && groupedWeeks.every((w) => expandedWeeks[w.id]),
    [groupedWeeks, expandedWeeks]
  );

  const toggleWeek = (weekId) => {
    setExpandedWeeks((prev) => {
      const nextOpen = !prev[weekId];
      if (nextOpen) setActiveShortcut(weekId);
      return { ...prev, [weekId]: nextOpen };
    });
  };

  const handleToggleAll = () => {
    if (allExpanded) {
      setExpandedWeeks({});
    } else {
      const next = {};
      groupedWeeks.forEach((w) => {
        next[w.id] = true;
      });
      setExpandedWeeks(next);
    }
  };

  // 3. Quick Navigation Scroll Handler
  const scrollToWeek = (weekId) => {
    setActiveShortcut(weekId);
    setExpandedWeeks((prev) => ({ ...prev, [weekId]: true }));

    setTimeout(() => {
      const element = document.getElementById(`week-group-${weekId.replace(/\s+/g, '-')}`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  if (!groupedWeeks.length) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center border border-dashed border-slate-300 dark:border-slate-800 rounded-[24px] bg-slate-50/50 dark:bg-slate-900/20">
        <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-4 text-slate-400 dark:text-slate-500">
          <Icons.Book className="w-7 h-7" strokeWidth={1.7} />
        </div>
        <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-200 mb-1">
          No tasks found
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm">
          There are no tasks available for this phase yet. Tap the{' '}
          <span className="font-bold text-indigo-500">+</span> button to create a custom task.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full min-w-0">
      {/* STICKY QUICK WEEK SHORTCUTS BAR (Docked cleanly below Header Dynamic Island) */}
      <div className="sticky top-[62px] md:top-[68px] z-20 mb-4 sm:mb-5 -mx-1 px-1 pt-1 pb-2">
        <div className="flex items-center gap-2 p-1.5 sm:p-2 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.16)] dark:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]">
          {/* Desktop label */}
          <div className="hidden md:flex items-center gap-1.5 pl-2.5 pr-3 border-r border-slate-200 dark:border-slate-800 shrink-0">
            <Icons.Bolt className="w-3.5 h-3.5 text-indigo-500" strokeWidth={2.2} />
            <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              Jump
            </span>
          </div>

          {/* Scrollable Week Pills */}
          <div className="relative flex-1 min-w-0">
            <div className="flex items-center gap-1.5 overflow-x-auto scroll-smooth pr-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {groupedWeeks.map((week) => {
                const completedCount = week.tasks.filter((t) => t.isCompleted).length;
                const totalCount = week.tasks.length;
                const isAllDone = completedCount === totalCount;
                const isSelected = activeShortcut === week.id && expandedWeeks[week.id];

                return (
                  <button
                    key={`nav-${week.id}`}
                    type="button"
                    onClick={() => scrollToWeek(week.id)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 active:scale-95 border cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/30'
                        : isAllDone
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-900/50 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40'
                          : 'bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700/60 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/30'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isSelected
                          ? 'bg-white'
                          : isAllDone
                            ? 'bg-emerald-500'
                            : completedCount > 0
                              ? 'bg-indigo-500'
                              : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span className="sm:hidden">{week.shortLabel}</span>
                    <span className="hidden sm:inline">{week.title}</span>
                    <span
                      className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : isAllDone
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200/70 dark:bg-slate-700/80 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {completedCount}/{totalCount}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white/95 dark:from-slate-900/95 to-transparent" />
          </div>

          {/* Expand / Collapse All Button */}
          <button
            type="button"
            onClick={handleToggleAll}
            title={allExpanded ? 'Collapse all weeks' : 'Expand all weeks'}
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white border border-slate-200/60 dark:border-slate-700/60 transition-all active:scale-95 cursor-pointer"
          >
            <svg
              className={`w-3.5 h-3.5 transition-transform duration-200 ${allExpanded ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 13l-7 7-7-7m14-8l-7 7-7-7" />
            </svg>
            <span className="hidden sm:inline">{allExpanded ? 'Collapse' : 'Expand All'}</span>
          </button>
        </div>
      </div>

      {/* COLLAPSIBLE WEEK DROPDOWNS */}
      <div className="flex flex-col gap-3.5 sm:gap-4">
        {groupedWeeks.map((week) => {
          const isExpanded = !!expandedWeeks[week.id];
          const completedInWeek = week.tasks.filter((t) => t.isCompleted).length;
          const totalInWeek = week.tasks.length;
          const isAllDone = completedInWeek === totalInWeek;

          return (
            <section
              key={week.id}
              id={`week-group-${week.id.replace(/\s+/g, '-')}`}
              className={`flex flex-col min-w-0 scroll-mt-36 rounded-2xl sm:rounded-[22px] border transition-all duration-300 overflow-hidden ${
                isExpanded
                  ? 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm'
                  : 'border-slate-200/70 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/70 hover:border-indigo-300/80 dark:hover:border-indigo-800/70'
              }`}
            >
              {/* Week Dropdown Header (Clean count badge, no redundant progress bar) */}
              <button
                type="button"
                onClick={() => toggleWeek(week.id)}
                aria-expanded={isExpanded}
                className="group flex items-center justify-between w-full px-3.5 py-3.5 sm:px-5 sm:py-4 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 active:bg-slate-100/70 dark:active:bg-slate-800/60 cursor-pointer"
              >
                <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                  <div
                    className={`flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl font-extrabold text-xs tracking-tight shrink-0 transition-all ${
                      isAllDone
                        ? 'bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 ring-1 ring-emerald-500/20'
                        : isExpanded
                          ? 'bg-indigo-500/15 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400 ring-1 ring-indigo-500/25'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {isAllDone ? (
                      <Icons.Check className="w-5 h-5" strokeWidth={2.6} />
                    ) : week.isCustomGroup ? (
                      <Icons.Phase5 className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2} />
                    ) : (
                      week.shortLabel
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-white tracking-tight truncate">
                        {week.title}
                      </h3>
                      {isAllDone && (
                        <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
                          Completed
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {completedInWeek} of {totalInWeek} tasks done
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 pl-2">
                  <span
                    className={`text-[11px] font-bold tabular-nums px-2.5 py-1 rounded-lg ${
                      isAllDone
                        ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {completedInWeek}/{totalInWeek}
                  </span>

                  <div
                    className={`flex items-center justify-center w-8 h-8 rounded-xl text-slate-400 group-hover:text-indigo-500 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-900/30 transition-all duration-200 ${
                      isExpanded ? 'rotate-180 text-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40' : ''
                    }`}
                  >
                    <Icons.ChevronDown className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.2} />
                  </div>
                </div>
              </button>

              {/* Smooth Collapsible Body rendering TaskRow */}
              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="flex flex-col gap-3 p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/50">
                    {week.tasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        onToggle={onToggleTask}
                        onOpenFocusWrite={onOpenFocusWrite}
                        onEditTask={onEditTask}
                        onDeleteTask={onDeleteTask}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};

export default TaskList;