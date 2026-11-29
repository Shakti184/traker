import React from 'react';
import { Icons } from './Icons';

const getPhaseIcon = (phaseId) => {
  if (!phaseId) return Icons.Phase1;
  const key = phaseId.charAt(0).toUpperCase() + phaseId.slice(1);
  return Icons[key] || Icons.Phase1;
};

const getPhaseMeta = (phase, index) => {
  const rawTitle = phase?.title || '';
  let name = rawTitle;
  let eyebrow = `Phase ${index + 1}`;

  if (rawTitle.includes(':')) {
    const [prefix, ...rest] = rawTitle.split(':');
    eyebrow = prefix.trim() || eyebrow;
    name = rest.join(':').trim() || eyebrow;
  } else {
    const numMatch = phase?.id?.match(/\d+/);
    if (numMatch) eyebrow = `Phase ${numMatch[0]}`;
  }

  let shortName = `P${index + 1}`;
  if (/system\s*design/i.test(name)) {
    shortName = 'Design';
  } else {
    const firstToken = name.split(/[\s&/]+/)[0];
    if (firstToken && firstToken.length <= 8) {
      shortName = firstToken;
    }
  }

  return {
    eyebrow,
    name: name || eyebrow,
    sublabel: phase?.subtitle || eyebrow,
    shortName,
  };
};

const ResponsiveNavigation = ({
  activePhase,
  setActivePhase,
  phases = [],
  title = 'Developer Roadmap',
  subtitle = 'Interview Preparation',
  userName = 'Guest User',
  userRole = 'Software Engineer',
  userInitials = 'DEV',
  onProfileClick,
}) => {
  const ProfileWrapper = onProfileClick ? 'button' : 'div';

  return (
    <>
      {/* =========================================================
          DESKTOP SIDEBAR
      ========================================================= */}
      <aside
        aria-label="Primary workspace navigation"
        className="hidden md:flex flex-col w-72 h-[100dvh] fixed left-0 top-0 z-30 bg-white/85 dark:bg-slate-950/90 backdrop-blur-2xl border-r border-slate-200/80 dark:border-slate-800/80 shadow-[10px_0_32px_-24px_rgba(15,23,42,0.18)] dark:shadow-[10px_0_32px_-24px_rgba(0,0,0,0.65)] transition-colors duration-300"
      >
        {/* Subtle Top Ambient Tint */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-indigo-500/[0.06] to-transparent" />

        {/* Brand Header */}
        <div className="relative z-10 px-5 pt-6 pb-5 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="relative w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />
              <Icons.Bolt duotone={false} className="w-5 h-5 relative z-10" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h1 className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                {title}
              </h1>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-[0.14em] truncate mt-0.5">
                {subtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Learning Tracks List */}
        <nav
          aria-label="Learning tracks"
          className="relative z-10 flex-1 overflow-y-auto px-3.5 py-5 custom-scrollbar"
        >
          <div className="flex items-center justify-between px-2.5 mb-3">
            <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.18em]">
              Learning Tracks
            </span>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 tabular-nums">
              {phases.length}
            </span>
          </div>

          <div className="space-y-1.5">
            {phases.map((phase, index) => {
              const isActive = activePhase === phase.id;
              const PhaseIcon = getPhaseIcon(phase.id);
              const meta = getPhaseMeta(phase, index);

              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => setActivePhase(phase.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative flex items-center gap-3 w-full p-2.5 rounded-2xl text-left transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    isActive
                      ? 'bg-indigo-50/90 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 shadow-xs'
                      : 'border border-transparent hover:bg-slate-100/80 dark:hover:bg-slate-900/90 hover:border-slate-200/70 dark:hover:border-slate-800'
                  }`}
                >
                  {/* Active Left Pill Indicator */}
                  <span
                    className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 rounded-r-full bg-gradient-to-b from-indigo-500 to-violet-500 transition-all duration-200 ${
                      isActive ? 'h-7 opacity-100' : 'h-0 opacity-0'
                    }`}
                  />

                  {/* Icon Tile */}
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isActive
                        ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/30'
                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 group-hover:bg-white dark:group-hover:bg-slate-800 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 group-hover:shadow-xs'
                    }`}
                  >
                    <PhaseIcon
                      className="w-[18px] h-[18px]"
                      strokeWidth={isActive ? 2.1 : 1.8}
                      duotone={!isActive}
                    />
                  </div>

                  {/* Track Title & Subtitle */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <p
                        className={`text-[13px] font-extrabold truncate transition-colors ${
                          isActive
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : 'text-slate-700 dark:text-slate-200 group-hover:text-slate-950 dark:group-hover:text-white'
                        }`}
                      >
                        {meta.name}
                      </p>
                      <span
                        className={`text-[10px] font-bold tabular-nums shrink-0 ${
                          isActive
                            ? 'text-indigo-500 dark:text-indigo-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        0{index + 1}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] font-medium truncate mt-0.5 transition-colors ${
                        isActive
                          ? 'text-indigo-600/75 dark:text-indigo-300/70'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {meta.sublabel}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Pinned Bottom User Profile Card */}
        <div className="relative z-10 p-4 border-t border-slate-100 dark:border-slate-800/80 shrink-0">
          <ProfileWrapper
            {...(onProfileClick ? { type: 'button', onClick: onProfileClick } : {})}
            className={`group flex items-center gap-3 w-full p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 text-left transition-all duration-200 ${
              onProfileClick
                ? 'cursor-pointer hover:bg-white dark:hover:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:shadow-sm active:scale-[0.98]'
                : ''
            }`}
          >
            <div className="relative w-9 h-9 rounded-xl shrink-0 flex items-center justify-center bg-gradient-to-br from-indigo-500 via-blue-600 to-cyan-500 text-white text-[11px] font-extrabold shadow-sm">
              <span>{userInitials}</span>
              <span
                title="Local workspace synced"
                className="absolute -right-0.5 -bottom-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white dark:border-slate-900"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold text-slate-900 dark:text-slate-100 truncate">
                {userName}
              </p>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5 uppercase tracking-wider">
                {userRole}
              </p>
            </div>

            {onProfileClick && (
              <div className="w-7 h-7 rounded-xl flex items-center justify-center bg-slate-200/60 dark:bg-slate-800 text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:group-hover:bg-indigo-500/20 dark:group-hover:text-indigo-400 transition-colors shrink-0">
                <Icons.ArrowRight className="w-3.5 h-3.5" strokeWidth={2.4} />
              </div>
            )}
          </ProfileWrapper>
        </div>
      </aside>

      {/* =========================================================
          MOBILE BOTTOM NAVIGATION (Floating Glass Pill)
      ========================================================= */}
      <nav
        aria-label="Mobile phase navigation"
        className="md:hidden fixed bottom-3 left-3 right-3 z-50 pointer-events-none pb-[env(safe-area-inset-bottom)]"
      >
        <div className="pointer-events-auto flex items-center gap-1 p-1.5 max-w-md mx-auto bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_16px_36px_-10px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-10px_rgba(0,0,0,0.75)] rounded-[22px]">
          {phases.map((phase, index) => {
            const isActive = activePhase === phase.id;
            const PhaseIcon = getPhaseIcon(phase.id);
            const meta = getPhaseMeta(phase, index);

            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => setActivePhase(phase.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={meta.name}
                className={`group relative flex-1 min-w-0 flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-200 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isActive
                    ? 'bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300'
                    : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
              >
                {/* Top Active Indicator Pill */}
                <span
                  className={`absolute top-0 left-1/2 -translate-x-1/2 h-[2.5px] rounded-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-200 ${
                    isActive ? 'w-6 opacity-100' : 'w-0 opacity-0'
                  }`}
                />

                <PhaseIcon
                  className={`w-[19px] h-[19px] mb-1 transition-transform duration-200 ${
                    isActive ? 'scale-105' : 'group-hover:scale-105'
                  }`}
                  strokeWidth={isActive ? 2.2 : 1.8}
                  duotone={isActive}
                />

                <span
                  className={`text-[10px] leading-none tracking-tight truncate max-w-full ${
                    isActive
                      ? 'font-extrabold text-indigo-700 dark:text-indigo-300'
                      : 'font-semibold text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {meta.shortName}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

export default ResponsiveNavigation;