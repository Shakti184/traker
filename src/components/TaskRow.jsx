import React, { useState } from 'react';
import FocusNoteModal from './FocusNoteModal';
import { Icons } from './Icons';

const TaskRow = React.memo(({ task, onToggle, onOpenFocusWrite, onEditTask, onDeleteTask }) => {
  const [isReadModalOpen, setIsReadModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const links = task.links || [];
  const hasNotes = Boolean(task.notes && task.notes.trim());
  const isCustomTask = Boolean(task.isCustom || String(task.id || '').startsWith('custom_'));
  const formattedDayLabel = (task.dayLabel || 'Task').replace('-', '•');

  const handleToggleClick = (e) => {
    e.stopPropagation();
    onToggle(task.id);
  };

  const handlePrimaryAction = (e) => {
    e.stopPropagation();
    if (task.isCompleted) {
      setIsReadModalOpen(true);
    } else {
      onOpenFocusWrite(task);
    }
  };

  const handleFocusWriteClick = (e) => {
    e.stopPropagation();
    onOpenFocusWrite(task);
  };

  const handleEditClick = (e) => {
    e.stopPropagation();
    if (onEditTask) onEditTask(task);
  };

  const handleConfirmDelete = (e) => {
    e.stopPropagation();
    setConfirmDelete(false);
    if (onDeleteTask) onDeleteTask(task.id);
  };

  const getDomainLabel = (url) => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return 'Link';
    }
  };

  return (
    <>
      <article
        className={`group relative w-full max-w-full min-w-0 flex flex-col rounded-2xl md:rounded-[22px] border transition-all duration-200 overflow-hidden ${
          task.isCompleted
            ? 'bg-slate-50/90 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800/70'
            : 'bg-white dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_10px_28px_-10px_rgba(99,102,241,0.18)] hover:border-indigo-300/80 dark:hover:border-indigo-500/50'
        }`}
      >
        {/* Left status accent bar */}
        <div
          className={`absolute left-0 top-0 bottom-0 w-1 transition-colors duration-300 ${
            task.isCompleted
              ? 'bg-emerald-500/80'
              : 'bg-slate-200 dark:bg-slate-800 group-hover:bg-gradient-to-b group-hover:from-indigo-500 group-hover:to-violet-500'
          }`}
        />

        <div className="p-4 pl-5 sm:p-5 sm:pl-6 flex flex-col gap-3.5 min-w-0">
          {/* TOP ROW: Checkbox + Metadata + Custom Edit/Delete Controls */}
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0 flex-wrap">
              {/* Accessible Checkbox */}
              <button
                type="button"
                onClick={handleToggleClick}
                aria-label={task.isCompleted ? 'Mark task as incomplete' : 'Mark task as complete'}
                aria-pressed={task.isCompleted}
                className="relative flex-shrink-0 p-1 -m-1 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
              >
                <span
                  className={`flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg sm:rounded-xl border-2 transition-all duration-200 active:scale-90 ${
                    task.isCompleted
                      ? 'bg-gradient-to-br from-emerald-500 to-teal-500 border-transparent shadow-sm shadow-emerald-500/30'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-600 hover:border-indigo-500 dark:hover:border-indigo-400'
                  }`}
                >
                  <Icons.Check
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-white transition-all duration-200 ${
                      task.isCompleted ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                    }`}
                    strokeWidth={3}
                  />
                </span>
              </button>

              {/* Metadata Pills */}
              <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 min-w-0">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] ${
                    task.isCompleted
                      ? 'bg-slate-200/70 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400'
                      : 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-500/20'
                  }`}
                >
                  {formattedDayLabel}
                </span>

                {task.isCompleted && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Done
                  </span>
                )}

                {hasNotes && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-100/80 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400"
                    title="Study notes saved"
                  >
                    <Icons.Book className="w-3 h-3" strokeWidth={2.2} />
                    Notes
                  </span>
                )}

                {isCustomTask && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-violet-100/80 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300">
                    Custom
                  </span>
                )}
              </div>
            </div>

            {/* Custom Task Edit & Inline Delete Controls */}
            {isCustomTask && (
              <div className="flex items-center gap-1.5 shrink-0">
                {confirmDelete ? (
                  <div className="flex items-center gap-1 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl p-1 animate-fade-in">
                    <button
                      type="button"
                      onClick={handleConfirmDelete}
                      className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold transition-colors active:scale-95 cursor-pointer"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDelete(false);
                      }}
                      className="px-2 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleEditClick}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 hover:border-indigo-200 dark:hover:border-indigo-500/40 transition-all active:scale-95 cursor-pointer"
                      title="Edit Custom Task"
                      aria-label="Edit custom task"
                    >
                      <Icons.Edit className="w-3.5 h-3.5" strokeWidth={2.2} />
                      <span className="hidden sm:inline">Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDelete(true);
                      }}
                      className="inline-flex items-center justify-center p-1.5 rounded-xl text-slate-500 dark:text-slate-400 bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 hover:border-red-200 dark:hover:border-red-500/40 transition-all active:scale-95 cursor-pointer"
                      title="Delete Custom Task"
                      aria-label="Delete custom task"
                    >
                      <Icons.Trash className="w-3.5 h-3.5" strokeWidth={2.2} />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* BODY: Title & Directive */}
          <div className="sm:pl-10 flex flex-col gap-1.5 min-w-0">
            <h3
              className={`font-extrabold text-base sm:text-lg leading-snug tracking-tight break-words transition-colors ${
                task.isCompleted
                  ? 'text-slate-500 dark:text-slate-400 line-through decoration-slate-300 dark:decoration-slate-600'
                  : 'text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
              }`}
            >
              {task.topic}
            </h3>

            {task.directive && (
              <p
                className={`text-[13px] sm:text-sm leading-relaxed break-words ${
                  task.isCompleted
                    ? 'text-slate-400 dark:text-slate-500'
                    : 'text-slate-600 dark:text-slate-300/90'
                }`}
              >
                {task.directive}
              </p>
            )}
          </div>

          {/* FOOTER: Primary Action & Reference Links */}
          <div className="sm:pl-10 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className={`inline-flex items-center justify-center gap-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all duration-200 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                task.isCompleted
                  ? 'px-3.5 py-2 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600 hover:text-indigo-600 dark:hover:text-indigo-400 shadow-xs'
                  : 'px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-sm shadow-indigo-500/25 hover:shadow-md hover:shadow-indigo-500/30'
              }`}
            >
              {task.isCompleted ? (
                <>
                  <Icons.Book className="w-4 h-4 opacity-85" strokeWidth={2.1} />
                  Review Notes
                </>
              ) : (
                <>
                  <Icons.Edit duotone={false} className="w-3.5 h-3.5" strokeWidth={2.4} />
                  Focus Write
                  {hasNotes && <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />}
                </>
              )}
            </button>

            {/* Quick Edit Notes shortcut when completed */}
            {task.isCompleted && (
              <button
                type="button"
                onClick={handleFocusWriteClick}
                className="inline-flex items-center justify-center p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 bg-slate-100/80 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 border border-transparent hover:border-indigo-200 dark:hover:border-indigo-500/30 transition-all active:scale-95 cursor-pointer"
                title="Edit Notes in Focus Write"
                aria-label="Edit notes in focus write mode"
              >
                <Icons.Edit duotone={false} className="w-4 h-4" strokeWidth={2.2} />
              </button>
            )}

            {/* Resource Links */}
            {links.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                {links.map((link, idx) => (
                  <a
                    key={idx}
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className={`group/link inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-all duration-200 active:scale-95 max-w-[155px] sm:max-w-[200px] border ${
                      task.isCompleted
                        ? 'bg-transparent border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-400'
                    }`}
                  >
                    <Icons.Link className="w-3 h-3 shrink-0 opacity-70 group-hover/link:text-indigo-500 transition-colors" strokeWidth={2.4} />
                    <span className="truncate">{getDomainLabel(link)}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>

      <FocusNoteModal
        task={task}
        isOpen={isReadModalOpen}
        onClose={() => setIsReadModalOpen(false)}
      />
    </>
  );
});

export default TaskRow;