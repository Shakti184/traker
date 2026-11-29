import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from './Icons';

const TIMER_MODES = {
  m5: {
    id: 'm5',
    label: 'Short Break',
    minutes: 5,
    isBreak: true,
    text: 'text-teal-600 dark:text-teal-400',
    bg: 'bg-teal-50 dark:bg-teal-500/15',
    dot: 'bg-teal-500',
    border: 'border-teal-200 dark:border-teal-500/40',
  },
  m15: {
    id: 'm15',
    label: '15 Minutes',
    minutes: 15,
    text: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-500/15',
    dot: 'bg-emerald-500',
    border: 'border-emerald-200 dark:border-emerald-500/40',
  },
  m30: {
    id: 'm30',
    label: '30 Minutes',
    minutes: 30,
    text: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-500/15',
    dot: 'bg-blue-500',
    border: 'border-blue-200 dark:border-blue-500/40',
  },
  m45: {
    id: 'm45',
    label: '45 Minutes',
    minutes: 45,
    text: 'text-indigo-600 dark:text-indigo-400',
    bg: 'bg-indigo-50 dark:bg-indigo-500/15',
    dot: 'bg-indigo-500',
    border: 'border-indigo-200 dark:border-indigo-500/40',
  },
  m60: {
    id: 'm60',
    label: '60 Minutes',
    minutes: 60,
    text: 'text-violet-600 dark:text-violet-400',
    bg: 'bg-violet-50 dark:bg-violet-500/15',
    dot: 'bg-violet-500',
    border: 'border-violet-200 dark:border-violet-500/40',
  },
  m90: {
    id: 'm90',
    label: '90 Minutes',
    minutes: 90,
    text: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-500/15',
    dot: 'bg-rose-500',
    border: 'border-rose-200 dark:border-rose-500/40',
  },
};

const FOCUS_PRESETS = ['m15', 'm30', 'm45', 'm60', 'm90'];

// Offline-safe gentle chime synthesized with Web Audio API
const playCompletionChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.14;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.7);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignore autoplay or audio context restrictions
  }
};

const formatTime = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60).toString().padStart(2, '0');
  const s = (safe % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

const FocusTimer = () => {
  const [activeMode, setActiveMode] = useState(TIMER_MODES.m45);
  const [timeLeft, setTimeLeft] = useState(TIMER_MODES.m45.minutes * 60);
  const [isActive, setIsActive] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showTimesUp, setShowTimesUp] = useState(false);
  const [isMuted, setIsMuted] = useState(() => localStorage.getItem('focus_timer_muted') === 'true');

  const menuRef = useRef(null);
  const endTimeRef = useRef(null);
  const originalTitleRef = useRef(typeof document !== 'undefined' ? document.title : '');

  const totalSeconds = activeMode.minutes * 60;
  const isPausedMidSession = !isActive && timeLeft > 0 && timeLeft < totalSeconds;

  // Timestamp-accurate countdown (immune to background tab throttling & mobile sleep)
  useEffect(() => {
    if (!isActive) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setTimeLeft(remaining);

      if (remaining === 0) {
        setIsActive(false);
        endTimeRef.current = null;
        setShowTimesUp(true);
        if (!isMuted) playCompletionChime();
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [isActive, isMuted]);

  // Sync live countdown into browser tab title while active
  useEffect(() => {
    if (typeof document === 'undefined') return;

    if (isActive) {
      document.title = `${formatTime(timeLeft)} · ${activeMode.isBreak ? 'Break' : 'Focus'}`;
    } else if (originalTitleRef.current) {
      document.title = originalTitleRef.current;
    }
  }, [isActive, timeLeft, activeMode.isBreak]);

  // Restore original tab title on unmount
  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined' && originalTitleRef.current) {
        document.title = originalTitleRef.current;
      }
    };
  }, []);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  // Allow Escape to dismiss Time's Up modal cleanly
  useEffect(() => {
    if (!showTimesUp) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setShowTimesUp(false);
        setTimeLeft(activeMode.minutes * 60);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [showTimesUp, activeMode.minutes]);

  const toggleTimer = useCallback(() => {
    if (isActive) {
      setIsActive(false);
      endTimeRef.current = null;
      return;
    }

    if (typeof document !== 'undefined' && !document.title.includes('·')) {
      originalTitleRef.current = document.title;
    }

    const startSeconds = timeLeft > 0 ? timeLeft : activeMode.minutes * 60;
    if (timeLeft === 0) setTimeLeft(startSeconds);

    endTimeRef.current = Date.now() + startSeconds * 1000;
    setIsActive(true);
  }, [isActive, timeLeft, activeMode.minutes]);

  const resetTimer = useCallback(
    (e) => {
      if (e) e.stopPropagation();
      setIsActive(false);
      endTimeRef.current = null;
      setTimeLeft(activeMode.minutes * 60);
    },
    [activeMode.minutes]
  );

  const changeMode = useCallback((modeKey, autoStart = false) => {
    const selectedMode = TIMER_MODES[modeKey];
    const nextSeconds = selectedMode.minutes * 60;
    setActiveMode(selectedMode);
    setTimeLeft(nextSeconds);
    setIsMenuOpen(false);

    if (autoStart) {
      if (typeof document !== 'undefined' && !document.title.includes('·')) {
        originalTitleRef.current = document.title;
      }
      endTimeRef.current = Date.now() + nextSeconds * 1000;
      setIsActive(true);
    } else {
      endTimeRef.current = null;
      setIsActive(false);
    }
  }, []);

  const toggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      localStorage.setItem('focus_timer_muted', String(next));
      return next;
    });
  };

  return (
    <>
      <div
        ref={menuRef}
        className={`relative z-50 flex items-center h-9 sm:h-10 rounded-xl border transition-all duration-200 shadow-sm ${
          isActive
            ? `bg-white dark:bg-slate-900 ${activeMode.border}`
            : 'bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-slate-600'
        }`}
      >
        {/* Play / Pause Trigger */}
        <button
          type="button"
          onClick={toggleTimer}
          aria-label={isActive ? 'Pause focus timer' : 'Start focus timer'}
          className={`group flex items-center gap-2 h-full pl-3 pr-2.5 rounded-l-xl transition-colors active:scale-[0.98] cursor-pointer ${
            isActive
              ? activeMode.bg
              : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
          }`}
        >
          {isActive ? (
            <span className="relative flex items-center justify-center w-3.5 h-3.5">
              <span className={`absolute inline-flex h-full w-full rounded-full opacity-55 animate-ping ${activeMode.dot}`} />
              <svg className={`relative w-3.5 h-3.5 ${activeMode.text}`} fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="4" width="4.5" height="16" rx="1.2" />
                <rect x="13.5" y="4" width="4.5" height="16" rx="1.2" />
              </svg>
            </span>
          ) : (
            <svg
              className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-500 transition-colors"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M7.5 4.8a1 1 0 0 1 1.52-.85l11.2 7.2a1 1 0 0 1 0 1.7l-11.2 7.2A1 1 0 0 1 7.5 19.2V4.8Z" />
            </svg>
          )}

          <span
            className={`font-mono font-extrabold text-[13px] sm:text-sm tabular-nums tracking-tight transition-colors ${
              isActive
                ? activeMode.text
                : 'text-slate-700 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
            }`}
          >
            {formatTime(timeLeft)}
          </span>
        </button>

        {/* Quick Reset Button (only visible when paused mid-session) */}
        {isPausedMidSession && (
          <>
            <div className="w-px h-4 bg-slate-200/80 dark:bg-slate-700/80" />
            <button
              type="button"
              onClick={resetTimer}
              title="Reset timer"
              aria-label="Reset focus timer"
              className="flex items-center justify-center h-full px-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors active:scale-90 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
          </>
        )}

        {/* Divider */}
        <div
          className={`w-px h-4 transition-colors ${
            isActive ? 'bg-slate-200/60 dark:bg-slate-700/60' : 'bg-slate-200/80 dark:bg-slate-700/80'
          }`}
        />

        {/* Duration Menu Chevron */}
        <button
          type="button"
          onClick={() => setIsMenuOpen((prev) => !prev)}
          aria-label="Select timer duration"
          aria-expanded={isMenuOpen}
          aria-haspopup="menu"
          className={`flex items-center justify-center h-full px-2.5 rounded-r-xl transition-colors cursor-pointer ${
            isMenuOpen
              ? 'bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400'
              : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
          }`}
        >
          <Icons.ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${isMenuOpen ? 'rotate-180' : ''}`}
            strokeWidth={2.4}
          />
        </button>

        {/* Duration Dropdown Menu */}
        {isMenuOpen && (
          <div
            role="menu"
            className="absolute right-0 top-[calc(100%+8px)] w-56 p-1.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-[0_20px_40px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.7)] origin-top-right animate-fade-in flex flex-col"
          >
            {/* Header + Sound Toggle */}
            <div className="flex items-center justify-between px-2.5 pt-1.5 pb-2 mb-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.14em]">
                Focus Session
              </span>
              <button
                type="button"
                onClick={toggleMute}
                title={isMuted ? 'Unmute completion chime' : 'Mute completion chime'}
                aria-label={isMuted ? 'Unmute completion chime' : 'Mute completion chime'}
                className={`p-1 rounded-lg transition-colors cursor-pointer ${
                  isMuted
                    ? 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    : 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15'
                }`}
              >
                {isMuted ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <line x1="22" y1="9" x2="16" y2="15" />
                    <line x1="16" y1="9" x2="22" y2="15" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                )}
              </button>
            </div>

            {/* Focus Duration Presets */}
            {FOCUS_PRESETS.map((key) => {
              const mode = TIMER_MODES[key];
              const isSelected = activeMode.id === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => changeMode(key)}
                  className={`group flex items-center justify-between w-full px-3 py-2 rounded-xl transition-colors text-[13px] font-bold mb-0.5 cursor-pointer ${
                    isSelected
                      ? `${mode.bg} ${mode.text}`
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={`w-1.5 h-1.5 rounded-full transition-opacity ${mode.dot} ${
                        isSelected ? 'opacity-100' : 'opacity-40 group-hover:opacity-80'
                      }`}
                    />
                    {mode.label}
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums opacity-75">
                    {mode.minutes}:00
                    {isSelected && <Icons.Check className="w-3.5 h-3.5" strokeWidth={2.8} />}
                  </span>
                </button>
              );
            })}

            {/* Short Break Divider & Preset */}
            <div className="h-px bg-slate-100 dark:bg-slate-800 my-1 mx-2" />
            <button
              type="button"
              role="menuitemradio"
              aria-checked={activeMode.id === 'm5'}
              onClick={() => changeMode('m5')}
              className={`group flex items-center justify-between w-full px-3 py-2 rounded-xl transition-colors text-[13px] font-bold cursor-pointer ${
                activeMode.id === 'm5'
                  ? `${TIMER_MODES.m5.bg} ${TIMER_MODES.m5.text}`
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-2">
                <span className={`w-1.5 h-1.5 rounded-full ${TIMER_MODES.m5.dot}`} />
                Short Break
              </span>
              <span className="text-[11px] font-mono tabular-nums opacity-75">05:00</span>
            </button>

            {/* Quick Reset inside Menu when running or mid-way */}
            {(isActive || isPausedMidSession) && (
              <>
                <div className="h-px bg-slate-100 dark:bg-slate-800 my-1 mx-2" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    resetTimer();
                    setIsMenuOpen(false);
                  }}
                  className="flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  Reset Current Timer
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* =========================================================
          TIME'S UP MODAL (Portaled to document.body to escape Header transform)
      ========================================================= */}
      {showTimesUp &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => {
              setShowTimesUp(false);
              setTimeLeft(activeMode.minutes * 60);
            }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-slate-950/60 backdrop-blur-md animate-fade-in"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="times-up-title"
              onClick={(e) => e.stopPropagation()}
              className="relative bg-white dark:bg-slate-900 w-full max-w-sm rounded-[28px] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.45)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)] border border-slate-200/80 dark:border-slate-800 p-7 flex flex-col items-center text-center overflow-hidden animate-fade-in-up"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-500" />

              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-600 to-cyan-500 text-white flex items-center justify-center mb-5 shadow-lg shadow-indigo-500/25">
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
              </div>

              <h3
                id="times-up-title"
                className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight"
              >
                {activeMode.isBreak ? 'Break Complete!' : 'Session Complete!'}
              </h3>

              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 mb-6 leading-relaxed">
                Your <span className={`font-extrabold ${activeMode.text}`}>{activeMode.label}</span>{' '}
                {activeMode.isBreak
                  ? 'is over. Ready to dive back into your next topic?'
                  : 'focus block is done. Take a quick stretch before jumping into the next task.'}
              </p>

              <div className="flex flex-col gap-2.5 w-full">
                {!activeMode.isBreak && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowTimesUp(false);
                      changeMode('m5', true);
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-bold shadow-md shadow-indigo-500/25 transition-all active:scale-95 cursor-pointer"
                  >
                    Start 5m Break
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowTimesUp(false);
                    setTimeLeft(activeMode.minutes * 60);
                  }}
                  className={`w-full py-3 px-4 rounded-xl text-sm font-bold transition-all active:scale-95 cursor-pointer ${
                    activeMode.isBreak
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-md shadow-indigo-500/25'
                      : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Close & Reset
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default FocusTimer;