import React, { useState, useRef, useEffect, useMemo } from 'react';
import FocusTimer from './FocusTimer';
import { Icons } from './Icons';

// Parses titles with or without ":" so cards never fall back to repeating "Phase"
const getPhaseMeta = (phase, index = 0) => {
  const rawTitle = phase?.title || '';
  if (rawTitle.includes(':')) {
    const [eyebrow, ...rest] = rawTitle.split(':');
    return {
      eyebrow: eyebrow.trim(),
      name: rest.join(':').trim() || eyebrow.trim(),
    };
  }

  const numMatch = phase?.id?.match(/\d+/);
  return {
    eyebrow: `Phase ${numMatch ? numMatch[0] : index + 1}`,
    name: rawTitle || `Phase ${index + 1}`,
  };
};

// Circular Progress Ring
const CircularProgress = ({ progress = 0, isActive, isCompleted, size = 34 }) => {
  const clamped = Math.min(100, Math.max(0, Number(progress) || 0));
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg className="-rotate-90 absolute inset-0" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={isActive ? 'text-white/25' : 'text-slate-200 dark:text-slate-800'}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={`transition-all duration-700 ease-out ${
            isActive
              ? 'text-white'
              : isCompleted
                ? 'text-emerald-500'
                : 'text-indigo-500'
          }`}
        />
      </svg>

      <span
        className={`text-[9px] font-extrabold tabular-nums tracking-tight ${
          isActive ? 'text-white' : 'text-slate-700 dark:text-slate-300'
        }`}
      >
        {isCompleted ? (
          <Icons.Check
            className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-emerald-500'}`}
            strokeWidth={3.2}
          />
        ) : (
          `${Math.round(clamped)}%`
        )}
      </span>
    </div>
  );
};

const Header = ({
  activePhase,
  setActivePhase,
  phasesData = [],
  overallProgress = 0,
  phaseProgress = {},
  onOpenSettings,
  onOpenAbout,
  isScrolled,
  tasks = [],
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const currentPhaseIndex = phasesData.findIndex((p) => p.id === activePhase);
  const currentPhase = phasesData[currentPhaseIndex] || phasesData[0];
  const currentMeta = getPhaseMeta(currentPhase, Math.max(0, currentPhaseIndex));
  const activePhasePct = Math.round(phaseProgress[activePhase] || 0);
  const safeOverallPct = Math.min(100, Math.max(0, Number(overallProgress) || 0));

  // Single-pass count calculation for all phases + total journey
  const { countsByPhase, totalTasks, totalCompleted } = useMemo(() => {
    const counts = {};
    let completed = 0;

    for (const task of tasks) {
      if (!counts[task.phaseId]) {
        counts[task.phaseId] = { total: 0, completed: 0 };
      }
      counts[task.phaseId].total += 1;
      if (task.isCompleted) {
        counts[task.phaseId].completed += 1;
        completed += 1;
      }
    }

    return {
      countsByPhase: counts,
      totalTasks: tasks.length,
      totalCompleted: completed,
    };
  }, [tasks]);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  return (
    <>
      {/* =========================================================
          STICKY TOP BAR (Morphs into Dynamic Island on Scroll)
      ========================================================= */}
      <header className="sticky top-0 z-40 w-full pt-2.5 md:pt-4 px-3 sm:px-6 md:px-10 lg:px-12 pb-2 pointer-events-none">
        <div
          className={`mx-auto w-full max-w-4xl transition-all duration-300 ease-out pointer-events-auto flex items-center justify-between gap-2.5 ${
            isScrolled
              ? 'bg-white/85 dark:bg-slate-900/85 backdrop-blur-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)] dark:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)] rounded-2xl md:rounded-[22px] px-3 md:px-4 py-2'
              : 'bg-transparent px-0.5 py-1'
          }`}
        >
          {/* Left: Brand Icon + Scrolled Phase Context */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div
              className={`relative flex shrink-0 items-center justify-center bg-gradient-to-br from-indigo-500 via-blue-600 to-violet-600 text-white shadow-lg shadow-indigo-500/25 transition-all duration-300 overflow-hidden ${
                isScrolled ? 'w-8 h-8 rounded-xl' : 'w-10 h-10 sm:w-11 sm:h-11 rounded-2xl'
              }`}
            >
              <div className="absolute inset-0 bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />
              <Icons.Book
                duotone={false}
                className={`transition-all duration-300 ${
                  isScrolled ? 'w-4 h-4' : 'w-5 h-5'
                }`}
                strokeWidth={2.2}
              />
            </div>

            {/* Compact Active Phase Readout (Visible when scrolled) */}
            <div
              className={`flex flex-col justify-center transition-all duration-300 overflow-hidden ${
                isScrolled ? 'opacity-100 flex-1 min-w-0 max-w-[220px] sm:max-w-xs' : 'opacity-0 w-0'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {currentMeta.name}
                </span>
                <span className="text-[10px] sm:text-xs font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums shrink-0">
                  {activePhasePct}%
                </span>
              </div>
              <div className="h-1 w-full bg-slate-200/80 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 rounded-full transition-all duration-500"
                  style={{ width: `${activePhasePct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Right: Focus Timer + Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div
              className={`transition-transform duration-300 origin-right ${
                isScrolled ? 'scale-90 sm:scale-95' : 'scale-100'
              }`}
            >
              <FocusTimer />
            </div>

            <div className="relative z-50" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={isMenuOpen}
                aria-haspopup="menu"
                className={`flex items-center justify-center rounded-xl border transition-all duration-200 active:scale-95 cursor-pointer ${
                  isScrolled ? 'w-9 h-9' : 'w-10 h-10'
                } ${
                  isMenuOpen
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-600 dark:bg-indigo-500/20 dark:border-indigo-500/40 dark:text-indigo-300'
                    : 'bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-600 dark:hover:border-indigo-500/50 dark:hover:text-indigo-400 shadow-sm'
                }`}
              >
                {isMenuOpen ? (
                  <Icons.Close className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.4} />
                ) : (
                  <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                    <path d="M4 7h16M4 12h16M4 17h16" />
                  </svg>
                )}
              </button>

              {isMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+8px)] w-60 p-1.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-[0_20px_40px_-12px_rgba(15,23,42,0.2)] dark:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.65)] origin-top-right animate-fade-in"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onOpenSettings();
                      setIsMenuOpen(false);
                    }}
                    className="group flex items-center gap-3 px-3 py-2.5 w-full rounded-xl text-left transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-800/80 cursor-pointer"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-400 transition-colors">
                      <Icons.Settings className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
                        Settings & Data
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Theme, API key & backups
                      </p>
                    </div>
                  </button>

                  <div className="h-px bg-slate-100 dark:bg-slate-800 mx-2.5 my-1" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onOpenAbout();
                      setIsMenuOpen(false);
                    }}
                    className="group flex items-center gap-3 px-3 py-2.5 w-full rounded-xl text-left transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-800/80 cursor-pointer"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600 group-hover:bg-cyan-100 dark:bg-cyan-500/15 dark:text-cyan-400 transition-colors">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 16v-4" />
                        <path d="M12 8h.01" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
                        About Tracker
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Version & info
                      </p>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* =========================================================
          HERO DASHBOARD (Aligned with TodayWidget & TaskList)
      ========================================================= */}
      <div className="mx-auto w-full max-w-4xl px-3.5 sm:px-6 md:px-10 lg:px-12 mt-2 mb-5 sm:mb-6 relative z-10">
        {/* Phase Title & Subtitle */}
        <div className="mb-5 sm:mb-6">
          <div className="inline-flex items-center gap-2 mb-1.5">
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">
              {currentMeta.eyebrow}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
            {currentMeta.name}
          </h1>
          {currentPhase?.subtitle && (
            <p className="mt-1.5 text-slate-500 dark:text-slate-400 text-[13px] sm:text-sm md:text-base font-medium max-w-2xl leading-relaxed">
              {currentPhase.subtitle}
            </p>
          )}
        </div>

        {/* Phase Progress Cards (Horizontal scroll on phone/tablet, 5-col grid on lg+) */}
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 sm:gap-3 mb-5 pb-2 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:snap-none lg:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {phasesData.map((phase, idx) => {
            const isActive = activePhase === phase.id;
            const prog = Math.round(phaseProgress[phase.id] || 0);
            const isCompleted = prog === 100;
            const meta = getPhaseMeta(phase, idx);
            const counts = countsByPhase[phase.id] || { total: 0, completed: 0 };

            const iconKey = phase.id.charAt(0).toUpperCase() + phase.id.slice(1);
            const PhaseIcon = Icons[iconKey] || Icons.Phase1;

            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => setActivePhase(phase.id)}
                aria-pressed={isActive}
                className={`group relative shrink-0 w-[154px] sm:w-[172px] lg:w-auto min-w-0 snap-start flex flex-col justify-between text-left p-3.5 sm:p-4 rounded-2xl border transition-all duration-200 cursor-pointer overflow-hidden min-h-[112px] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isActive
                    ? 'bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-600 border-transparent text-white shadow-[0_12px_24px_-8px_rgba(79,70,229,0.5)] ring-2 ring-indigo-500/25 ring-offset-2 ring-offset-slate-50 dark:ring-offset-slate-950'
                    : 'bg-white/95 dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:shadow-md hover:-translate-y-0.5'
                }`}
              >
                {/* Top highlight on active card */}
                {isActive && (
                  <div className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 bg-white/20 blur-2xl rounded-full" />
                )}

                {/* Top Row: Phase Icon + Circular Progress */}
                <div className="relative z-10 flex items-center justify-between gap-2 w-full mb-3">
                  <div
                    className={`flex items-center justify-center w-9 h-9 rounded-xl transition-colors duration-200 ${
                      isActive
                        ? 'bg-white/15 text-white ring-1 ring-white/20'
                        : isCompleted
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-500/15 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                    }`}
                  >
                    <PhaseIcon className="w-[18px] h-[18px]" strokeWidth={1.9} />
                  </div>

                  <CircularProgress
                    progress={prog}
                    isActive={isActive}
                    isCompleted={isCompleted}
                    size={34}
                  />
                </div>

                {/* Bottom Row: Eyebrow + Track Name + Count */}
                <div className="relative z-10 mt-auto w-full min-w-0">
                  <div className="flex items-center justify-between gap-1.5 mb-0.5">
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-[0.14em] truncate ${
                        isActive ? 'text-indigo-100/90' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {meta.eyebrow}
                    </span>
                    <span
                      className={`text-[10px] font-bold tabular-nums shrink-0 ${
                        isActive ? 'text-white/90' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {counts.completed}/{counts.total}
                    </span>
                  </div>

                  <span
                    className={`block text-[13px] sm:text-sm font-extrabold tracking-tight truncate ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                    }`}
                  >
                    {meta.name}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Overall Journey Progress Bar */}
        <div className="flex items-center gap-3 sm:gap-4 px-3.5 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] sm:text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-[0.16em]">
              Total Journey
            </span>
            {totalTasks > 0 && (
              <span className="hidden sm:inline-flex text-[11px] font-bold text-slate-400 dark:text-slate-500 tabular-nums">
                {totalCompleted}/{totalTasks}
              </span>
            )}
          </div>

          <div className="relative h-2 flex-1 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${safeOverallPct}%` }}
            />
          </div>

          <span className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100 tabular-nums shrink-0 min-w-[34px] text-right">
            {Math.round(safeOverallPct)}%
          </span>
        </div>
      </div>
    </>
  );
};

export default Header;