import React, { useState, useEffect, useRef } from 'react';
import { Icons } from './Icons';

const SettingsModal = ({
  isOpen,
  onClose,
  onConfirmReset,
  onExport,
  onTriggerImport,
  theme,
  onToggleTheme,
  needRefresh,
  onSafeUpdate,
}) => {
  const [showResetWarning, setShowResetWarning] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [storedKey, setStoredKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState(null); // 'saved' | 'cleared' | null

  const statusTimerRef = useRef(null);

  // Sync local storage state whenever the modal opens
  useEffect(() => {
    if (isOpen) {
      const existing = localStorage.getItem('gemini_api_key') || '';
      setApiKey(existing);
      setStoredKey(existing);
      setShowApiKey(false);
      setShowResetWarning(false);
      setKeyStatus(null);
    }

    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, [isOpen]);

  // Let Escape dismiss the nested Reset warning without closing Settings underneath
  useEffect(() => {
    if (!showResetWarning) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setShowResetWarning(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [showResetWarning]);

  if (!isOpen) return null;

  const trimmedKey = apiKey.trim();
  const hasStoredKey = Boolean(storedKey);
  const hasKeyChanges = trimmedKey !== storedKey;
  const isDark = theme === 'dark';

  const triggerStatusFeedback = (status) => {
    setKeyStatus(status);
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => setKeyStatus(null), 2200);
  };

  const handleSaveApiKey = (e) => {
    e.preventDefault();
    if (!trimmedKey) {
      localStorage.removeItem('gemini_api_key');
      setStoredKey('');
      setApiKey('');
      triggerStatusFeedback('cleared');
      return;
    }

    localStorage.setItem('gemini_api_key', trimmedKey);
    setStoredKey(trimmedKey);
    setApiKey(trimmedKey);
    triggerStatusFeedback('saved');
  };

  const handleClearApiKey = () => {
    localStorage.removeItem('gemini_api_key');
    setStoredKey('');
    setApiKey('');
    setShowApiKey(false);
    triggerStatusFeedback('cleared');
  };

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-6 bg-slate-950/60 backdrop-blur-md animate-fade-in"
      >
        {/* Main Settings Container */}
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md max-h-[92dvh] sm:max-h-[88dvh] bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.35)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)] border-t sm:border border-slate-200/80 dark:border-slate-800 flex flex-col overflow-hidden animate-fade-in-up"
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
                <Icons.Settings duotone={false} className="w-5 h-5 relative z-10" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h2
                  id="settings-modal-title"
                  className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-tight tracking-tight truncate"
                >
                  Settings
                </h2>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  Preferences, AI key & local backups
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="group flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-all active:scale-90 cursor-pointer"
            >
              <Icons.Close className="w-5 h-5 transition-transform duration-200 group-hover:rotate-90" strokeWidth={2.3} />
            </button>
          </div>

          {/* Scrollable Settings Body */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6 flex flex-col gap-5">
            {/* System Updates (Only shown when a PWA update is ready) */}
            {needRefresh && (
              <section className="animate-fade-in">
                <h3 className="text-[10px] sm:text-[11px] font-extrabold text-indigo-500 dark:text-indigo-400 uppercase tracking-[0.16em] mb-2 pl-1">
                  System Update
                </h3>
                <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50 to-blue-50/70 dark:from-indigo-950/50 dark:to-blue-950/30 border border-indigo-200/80 dark:border-indigo-800/70">
                  <div className="flex items-start gap-3 mb-3.5">
                    <span className="relative flex h-2.5 w-2.5 mt-1 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-500" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        A new app version is ready
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Your tasks, notes, and custom items will be backed up and restored automatically.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onSafeUpdate}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-indigo-500/25 transition-all active:scale-[0.98] cursor-pointer"
                  >
                    Install Update & Restore Data
                  </button>
                </div>
              </section>
            )}

            {/* Appearance */}
            <section>
              <h3 className="text-[10px] sm:text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.16em] mb-2 pl-1">
                Appearance
              </h3>
              <div className="flex items-center justify-between gap-4 p-4 bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-colors ${
                      isDark
                        ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400'
                        : 'bg-amber-50 border-amber-200/80 text-amber-500'
                    }`}
                  >
                    {isDark ? (
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="4" />
                        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                      </svg>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      Dark Mode
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      {isDark ? 'Dark theme active' : 'Light theme active'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isDark}
                  aria-label="Toggle dark mode"
                  onClick={onToggleTheme}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${
                    isDark ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      isDark ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </section>

            {/* AI Intelligence */}
            <section>
              <div className="flex items-center justify-between mb-2 px-1">
                <h3 className="text-[10px] sm:text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.16em]">
                  AI Intelligence
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    hasStoredKey
                      ? 'bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      hasStoredKey ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  {hasStoredKey ? 'Configured' : 'Not set'}
                </span>
              </div>

              <form
                onSubmit={handleSaveApiKey}
                className="p-4 bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl"
              >
                <div className="flex items-center justify-between gap-3 mb-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-500/25 text-emerald-600 dark:text-emerald-400">
                      <Icons.Bolt className="w-5 h-5" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <label
                        htmlFor="gemini-api-key-input"
                        className="block text-sm font-bold text-slate-800 dark:text-slate-100"
                      >
                        Gemini API Key
                      </label>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        Used to stream AI study notes
                      </p>
                    </div>
                  </div>

                  {hasStoredKey && (
                    <button
                      type="button"
                      onClick={handleClearApiKey}
                      className="text-[11px] font-bold text-slate-400 hover:text-red-500 dark:hover:text-red-400 px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 w-full">
                  <div className="relative flex-1 min-w-0">
                    <input
                      id="gemini-api-key-input"
                      type={showApiKey ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="AIzaSy..."
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey((prev) => !prev)}
                      aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {showApiKey ? (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                          <path d="M1 1l22 22" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={!hasKeyChanges && keyStatus === null}
                    className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all duration-200 ${
                      keyStatus === 'saved'
                        ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                        : keyStatus === 'cleared'
                          ? 'bg-slate-700 text-white'
                          : hasKeyChanges
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-indigo-600 dark:hover:bg-indigo-100 active:scale-95 cursor-pointer shadow-xs'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {keyStatus === 'saved' ? (
                      <>
                        <Icons.Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                        <span>Saved</span>
                      </>
                    ) : keyStatus === 'cleared' ? (
                      <span>Cleared</span>
                    ) : (
                      <span>Save</span>
                    )}
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">
                  Stored locally in your browser and sent directly to Google&apos;s Gemini API—never routed through any third-party backend.
                </p>
              </form>
            </section>

            {/* Data Management */}
            <section>
              <h3 className="text-[10px] sm:text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.16em] mb-2 pl-1">
                Data Management
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onExport}
                  className="group flex flex-col items-start gap-2.5 p-4 bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl text-left hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:bg-white dark:hover:bg-slate-900 hover:shadow-sm transition-all duration-200 active:scale-[0.98] cursor-pointer"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-500/15 group-hover:border-indigo-200 dark:group-hover:border-indigo-500/30 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      Backup Data
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      Export JSON file
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onTriggerImport}
                  className="group flex flex-col items-start gap-2.5 p-4 bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl text-left hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:bg-white dark:hover:bg-slate-900 hover:shadow-sm transition-all duration-200 active:scale-[0.98] cursor-pointer"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-500/15 group-hover:border-indigo-200 dark:group-hover:border-indigo-500/30 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      Restore Data
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      Import JSON backup
                    </p>
                  </div>
                </button>
              </div>
            </section>

            {/* Danger Zone */}
            <section className="pt-1">
              <h3 className="text-[10px] sm:text-[11px] font-extrabold text-red-500/85 dark:text-red-400/85 uppercase tracking-[0.16em] mb-2 pl-1">
                Danger Zone
              </h3>
              <button
                type="button"
                onClick={() => setShowResetWarning(true)}
                className="group w-full flex items-center justify-between gap-3 p-4 bg-red-50/60 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/50 rounded-2xl hover:bg-red-50 dark:hover:bg-red-950/35 hover:border-red-300 dark:hover:border-red-800/70 transition-all duration-200 active:scale-[0.99] cursor-pointer text-left"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-red-600 dark:text-red-400 group-hover:text-red-700 dark:group-hover:text-red-300">
                    Reset All Progress
                  </p>
                  <p className="text-[11px] font-medium text-red-500/75 dark:text-red-400/70 mt-0.5">
                    Clear checks, notes, links, and custom tasks
                  </p>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-red-200/70 dark:border-red-900/50 text-red-500 group-hover:bg-red-100 dark:group-hover:bg-red-500/20 transition-colors">
                  <Icons.Trash className="w-4 h-4" strokeWidth={2.2} />
                </div>
              </button>
            </section>
          </div>
        </div>
      </div>

      {/* =========================================================
          NESTED RESET CONFIRMATION MODAL (Sits above Settings)
      ========================================================= */}
      {showResetWarning && (
        <div
          onClick={() => setShowResetWarning(false)}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in"
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reset-warning-title"
            aria-describedby="reset-warning-desc"
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[26px] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)] border border-slate-200/80 dark:border-slate-800 p-6 sm:p-7 flex flex-col items-center text-center animate-fade-in-up"
          >
            <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-500/15 flex items-center justify-center mb-4 border border-red-100 dark:border-red-500/25 text-red-500">
              <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              </svg>
            </div>

            <h3
              id="reset-warning-title"
              className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight"
            >
              Reset Workspace?
            </h3>

            <p
              id="reset-warning-desc"
              className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 mb-4 leading-relaxed"
            >
              This permanently deletes all checked progress, saved notes, reference links, and custom tasks. Your Gemini API key will remain untouched.
            </p>

            <button
              type="button"
              onClick={onExport}
              className="mb-5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Download a JSON backup first
            </button>

            <div className="flex gap-2.5 w-full">
              <button
                type="button"
                onClick={() => setShowResetWarning(false)}
                className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold rounded-xl transition-all active:scale-95 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirmReset();
                  setShowResetWarning(false);
                  onClose();
                }}
                className="flex-[1.4] py-3 px-4 bg-gradient-to-b from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white text-sm font-bold rounded-xl shadow-lg shadow-red-500/25 transition-all active:scale-95 cursor-pointer"
              >
                Yes, Reset All
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SettingsModal;