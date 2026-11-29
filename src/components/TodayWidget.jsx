import React from 'react';

const TodayWidget = ({ tasks, activePhase, phasesData, onToggleTask, onOpenFocusWrite }) => {
  const currentPhase = phasesData.find((p) => p.id === activePhase);
  const phaseTasks = tasks.filter((t) => t.phaseId === activePhase);

  if (phaseTasks.length === 0) return null;

  const phaseLabel = currentPhase?.title?.split(':')[0] || 'Phase';
  const upNextTask = phaseTasks.find((t) => !t.isCompleted);

  // All tasks in this phase are completed
  if (!upNextTask) {
    return (
      <div className="relative overflow-hidden rounded-2xl md:rounded-[26px] bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 p-5 sm:p-6 border border-emerald-500/20 shadow-xl shadow-emerald-950/20">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="relative z-10 flex items-center gap-3.5 sm:gap-4 min-w-0">
          <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-400">
              {phaseLabel} Complete
            </span>
            <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight truncate">
              All {phaseTasks.length} tasks finished
            </h3>
            <p className="text-xs sm:text-sm text-slate-300/80 mt-0.5">
              Switch phases above or review your saved notes below.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const hasNotes = Boolean(upNextTask.notes && upNextTask.notes.trim());
  const linksCount = upNextTask.links?.length || 0;
  const formattedDayLabel = (upNextTask.dayLabel || 'Up Next').replace('-', '•');

  const handleOpenFocus = (e) => {
    if (e) e.stopPropagation();
    onOpenFocusWrite(upNextTask);
  };

  const handleComplete = (e) => {
    e.stopPropagation();
    onToggleTask(upNextTask.id);
  };

  return (
    <section
      onClick={handleOpenFocus}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenFocusWrite(upNextTask);
        }
      }}
      className="group relative overflow-hidden rounded-2xl md:rounded-[28px] bg-gradient-to-br from-slate-900 via-[#111834] to-slate-950 p-5 sm:p-6 md:p-7 shadow-[0_14px_36px_-14px_rgba(30,27,75,0.55)] border border-indigo-400/20 cursor-pointer transition-all duration-300 hover:border-indigo-400/40 hover:shadow-[0_20px_44px_-14px_rgba(79,70,229,0.38)] active:scale-[0.995] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
    >
      {/* Top highlight hairline */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/60 to-transparent" />

      {/* Subtle ambient glows */}
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-indigo-500/20 blur-[72px] transition-opacity duration-500 group-hover:opacity-100 opacity-80" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-violet-500/10 blur-[72px]" />

      <div className="relative z-10 flex flex-col gap-4 sm:gap-5 w-full min-w-0">
        {/* HEADER ROW: Phase Eyebrow + Day Pill */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.07] border border-white/10 backdrop-blur-md">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-70" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-400" />
            </span>
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.14em] text-indigo-100 truncate">
              Up Next · {phaseLabel}
            </span>
          </div>

          <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.12em] bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 px-2.5 py-1 rounded-full">
            {formattedDayLabel}
          </span>
        </div>

        {/* BODY: Topic Title + Directive + Saved Context */}
        <div className="min-w-0">
          <h3 className="text-xl sm:text-2xl md:text-[28px] font-extrabold text-white leading-tight tracking-tight break-words group-hover:text-indigo-100 transition-colors">
            {upNextTask.topic}
          </h3>

          {upNextTask.directive && (
            <p className="mt-2 text-[13px] sm:text-sm md:text-[15px] text-slate-300/90 leading-relaxed max-w-2xl line-clamp-2 md:line-clamp-3">
              {upNextTask.directive}
            </p>
          )}

          {(hasNotes || linksCount > 0) && (
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              {hasNotes && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-400/15 text-amber-200 border border-amber-400/25">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Draft Notes Saved
                </span>
              )}
              {linksCount > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-400/15 text-sky-200 border border-sky-400/25">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                  {linksCount} {linksCount === 1 ? 'Link' : 'Links'}
                </span>
              )}
            </div>
          )}
        </div>

        {/* ACTION ROW */}
        <div className="flex items-center gap-2.5 sm:gap-3 pt-1 w-full">
          <button
            type="button"
            onClick={handleOpenFocus}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-white hover:bg-indigo-50 text-slate-950 text-xs sm:text-sm font-extrabold shadow-lg shadow-black/25 transition-all duration-200 active:scale-95 cursor-pointer"
          >
            <svg className="w-4 h-4 text-indigo-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
            <span>{hasNotes ? 'Continue Focus' : 'Start Focus'}</span>
            <svg className="w-4 h-4 text-indigo-500 transition-transform duration-200 group-hover:translate-x-0.5 hidden sm:block" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={handleComplete}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-white/[0.08] hover:bg-emerald-500/20 text-slate-100 hover:text-emerald-200 border border-white/15 hover:border-emerald-400/40 text-xs sm:text-sm font-bold backdrop-blur-md transition-all duration-200 active:scale-95 shrink-0 cursor-pointer"
            title="Mark task complete"
          >
            <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            <span>Mark Done</span>
          </button>
        </div>
      </div>
    </section>
  );
};

export default TodayWidget;