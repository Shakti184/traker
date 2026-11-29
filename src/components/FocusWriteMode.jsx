import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import RichNoteEditor from './RichNoteEditor';
import useGeminiStream from '../hooks/useGeminiStream';
import { Icons } from './Icons';

const AI_QUICK_PROMPTS = [
  { label: 'Next', prompt: 'Next' },
  { label: 'Explain deeper', prompt: 'Explain the internal workings and trade-offs in more depth.' },
  { label: 'Edge cases', prompt: 'List critical edge cases, failure modes, and production pitfalls.' },
  { label: 'Interview pitch', prompt: 'Summarize this into a crisp 60-second SDE-2 interview explanation.' },
];

const FocusWriteMode = ({ task, isOpen, onClose, onUpdateNote, onUpdateLinks }) => {
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');
  const [isAddingLink, setIsAddingLink] = useState(false);
  const [isDirectiveCopied, setIsDirectiveCopied] = useState(false);
  const [isNotesCopied, setIsNotesCopied] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);

  const modalRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const aiInputRef = useRef(null);
  const linkInputRef = useRef(null);
  const directiveTimerRef = useRef(null);
  const notesCopyTimerRef = useRef(null);

  const { isGenerating, cooldown, generateAIResponse } = useGeminiStream();

  // Reset transient UI state when opening or switching tasks
  useEffect(() => {
    if (!isOpen || !task?.id) return;
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    setNewLinkUrl('');
    setLinkError('');
    setIsAddingLink(false);
    setAiPrompt('');
    setIsScrolled(false);
    setShowBackToTop(false);
    setIsDirectiveCopied(false);
    setIsNotesCopied(false);
  }, [isOpen, task?.id]);

  // Track browser fullscreen state & exit cleanly when closing
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!isOpen && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [isOpen]);

  // Lock background page scroll while open
  useEffect(() => {
    if (!isOpen || !task) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, task]);

  // Focus URL input when the link form expands
  useEffect(() => {
    if (isAddingLink) {
      linkInputRef.current?.focus();
    }
  }, [isAddingLink]);

  // Clean up timers & fullscreen on unmount
  useEffect(() => {
    return () => {
      if (directiveTimerRef.current) clearTimeout(directiveTimerRef.current);
      if (notesCopyTimerRef.current) clearTimeout(notesCopyTimerRef.current);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, []);

  const wordCount = useMemo(() => {
    const raw = task?.notes?.trim();
    if (!raw) return 0;
    return raw.split(/\s+/).filter(Boolean).length;
  }, [task?.notes]);

  const handleScroll = useCallback((event) => {
    const top = event.currentTarget.scrollTop;
    const scrolledHeader = top > 72;
    const showTopBtn = top > 360;
    setIsScrolled((prev) => (prev === scrolledHeader ? prev : scrolledHeader));
    setShowBackToTop((prev) => (prev === showTopBtn ? prev : showTopBtn));
  }, []);

  const handleScrollToTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (modalRef.current || document.documentElement).requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore if fullscreen is unavailable or blocked
    }
  };

  if (!isOpen || !task || typeof document === 'undefined') return null;

  const links = Array.isArray(task.links) ? task.links : [];
  const hasNotes = Boolean(task.notes && task.notes.trim());
  const formattedDayLabel = (task.dayLabel || 'Study Task').replace('-', '•');
  const isAiDisabled = isGenerating || cooldown > 0;

  const handleAddLink = (e) => {
    e.preventDefault();
    const raw = newLinkUrl.trim();
    if (!raw) return;

    const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const parsed = new URL(candidate);
      const isAllowedProtocol = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      const hasValidHost = parsed.hostname === 'localhost' || parsed.hostname.includes('.');

      if (!isAllowedProtocol || !hasValidHost) {
        setLinkError('Enter a valid website URL (e.g., spring.io/guides).');
        return;
      }

      const formattedUrl = parsed.href;
      if (links.includes(formattedUrl)) {
        setLinkError('This link is already added.');
        return;
      }

      onUpdateLinks(task.id, [...links, formattedUrl]);
      setNewLinkUrl('');
      setLinkError('');
      setIsAddingLink(false);
    } catch {
      setLinkError('Enter a valid website URL (e.g., spring.io/guides).');
    }
  };

  const handleRemoveLink = (indexToRemove) => {
    onUpdateLinks(task.id, links.filter((_, idx) => idx !== indexToRemove));
  };

  const getDomainLabel = (url) => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return 'Link';
    }
  };

  const handleCopyDirective = async () => {
    if (!task.directive) return;
    try {
      await navigator.clipboard.writeText(task.directive);
      setIsDirectiveCopied(true);
      if (directiveTimerRef.current) clearTimeout(directiveTimerRef.current);
      directiveTimerRef.current = setTimeout(() => setIsDirectiveCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy directive', err);
    }
  };

  const handleCopyNotes = async () => {
    if (!hasNotes) return;
    try {
      await navigator.clipboard.writeText(task.notes);
      setIsNotesCopied(true);
      if (notesCopyTimerRef.current) clearTimeout(notesCopyTimerRef.current);
      notesCopyTimerRef.current = setTimeout(() => setIsNotesCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy notes', err);
    }
  };

  const handleQuickPrompt = (promptText) => {
    if (isAiDisabled) return;
    setAiPrompt(promptText);
    aiInputRef.current?.focus();
  };

  const onTriggerAI = (e) => {
    if (e) e.preventDefault();
    generateAIResponse(task, aiPrompt, onUpdateNote, () => setAiPrompt(''));
  };

  return createPortal(
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-write-modal-title"
      className="fixed inset-0 z-[100] w-screen h-[100dvh] bg-white dark:bg-slate-950 flex flex-col overflow-hidden animate-fade-in"
    >
      {/* Top Gradient Accent Hairline */}
      <div className="absolute inset-x-0 top-0 z-30 h-[3px] bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400" />

      {/* =========================================================
          FULL-WIDTH PINNED TOP BAR
      ========================================================= */}
      <header
        className={`relative z-20 flex items-center justify-between gap-2 px-3.5 sm:px-6 lg:px-8 h-14 shrink-0 border-b transition-colors duration-200 ${
          isScrolled
            ? 'bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border-slate-200/80 dark:border-slate-800 shadow-sm'
            : 'bg-slate-50/80 dark:bg-slate-900/60 border-slate-200/60 dark:border-slate-800/70'
        }`}
      >
        {/* Left: Mode Pill -> Morphs into Scrolled Topic Title */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-blue-600 to-cyan-500 text-white shadow-sm shadow-indigo-500/20">
            <Icons.Edit duotone={false} className="w-4 h-4" strokeWidth={2.2} />
          </div>

          {isScrolled ? (
            <div className="min-w-0 animate-fade-in">
              <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate leading-tight">
                {task.topic}
              </p>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                {formattedDayLabel}
                {wordCount > 0 ? ` · ${wordCount} words` : ''}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-100/80 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/25 text-[10px] font-extrabold uppercase tracking-[0.14em] text-indigo-700 dark:text-indigo-300 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                Focus Write
              </span>
              {wordCount > 0 && (
                <span className="hidden sm:inline-flex text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                  {wordCount} words
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: Live Streaming Pill, Copy Notes, Browser Fullscreen, Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isGenerating && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-300">
              <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <span className="hidden sm:inline">Streaming...</span>
            </span>
          )}

          {hasNotes && (
            <button
              type="button"
              onClick={handleCopyNotes}
              title={isNotesCopied ? 'Notes copied!' : 'Copy Markdown notes'}
              aria-label={isNotesCopied ? 'Notes copied' : 'Copy Markdown notes'}
              className={`inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 rounded-xl text-xs font-bold border transition-all active:scale-95 cursor-pointer ${
                isNotesCopied
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                  : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-400'
              }`}
            >
              {isNotesCopied ? (
                <Icons.Check className="w-3.5 h-3.5" strokeWidth={2.8} />
              ) : (
                <Icons.Copy className="w-3.5 h-3.5" strokeWidth={2.1} />
              )}
              <span className="hidden md:inline">{isNotesCopied ? 'Copied' : 'Copy'}</span>
            </button>
          )}

          {/* Browser Fullscreen Toggle (Laptop / Desktop) */}
          <button
            type="button"
            onClick={handleToggleBrowserFullscreen}
            title={isBrowserFullscreen ? 'Exit browser fullscreen' : 'Enter browser fullscreen'}
            aria-label={isBrowserFullscreen ? 'Exit browser fullscreen' : 'Enter browser fullscreen'}
            className={`hidden md:inline-flex items-center justify-center h-9 w-9 rounded-xl border transition-all active:scale-95 cursor-pointer ${
              isBrowserFullscreen
                ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/40 text-indigo-600 dark:text-indigo-300'
                : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-400'
            }`}
          >
            {isBrowserFullscreen ? (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="group flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-all active:scale-90 cursor-pointer"
            aria-label="Close focus write mode"
            title="Close (Esc)"
          >
            <Icons.Close
              className="w-4 h-4 sm:w-[18px] sm:h-[18px] transition-transform duration-200 group-hover:rotate-90"
              strokeWidth={2.4}
            />
          </button>
        </div>
      </header>

      {/* =========================================================
          FULL-SCREEN SCROLLABLE WORKSPACE BODY
      ========================================================= */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar bg-white dark:bg-slate-950 w-full max-w-full min-w-0"
      >
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-8 lg:px-12 pt-6 sm:pt-8 pb-20 sm:pb-16 flex flex-col gap-5 sm:gap-6">
          {/* Hero Title Block */}
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center flex-wrap gap-2 mb-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-400">
                {formattedDayLabel}
              </span>
              {wordCount > 0 && (
                <span className="sm:hidden text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                  · {wordCount} words
                </span>
              )}
            </div>

            <h2
              id="focus-write-modal-title"
              className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight break-words"
            >
              {task.topic}
            </h2>
          </div>

          {/* Focus Directive Card */}
          {task.directive && (
            <div className="group relative overflow-hidden rounded-2xl border border-indigo-100/90 dark:border-indigo-900/40 bg-gradient-to-br from-indigo-50/70 via-blue-50/40 to-transparent dark:from-indigo-950/35 dark:via-blue-950/15 dark:to-transparent">
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-indigo-500 to-cyan-400" />

              <button
                type="button"
                onClick={handleCopyDirective}
                title={isDirectiveCopied ? 'Directive copied' : 'Copy directive'}
                aria-label={isDirectiveCopied ? 'Directive copied' : 'Copy focus directive'}
                className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-lg bg-white/80 dark:bg-slate-900/80 border border-indigo-100 dark:border-indigo-900/50 text-indigo-600 dark:text-indigo-400 hover:bg-white dark:hover:bg-slate-800 transition-all active:scale-95 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
              >
                {isDirectiveCopied ? (
                  <Icons.Check className="w-4 h-4 text-emerald-500" strokeWidth={2.6} />
                ) : (
                  <Icons.Copy className="w-3.5 h-3.5" strokeWidth={2.1} />
                )}
              </button>

              <div className="p-4 sm:p-5 pl-5 sm:pl-6 pr-14">
                <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400 mb-1.5">
                  Focus Directive
                </span>
                <blockquote className="text-slate-700 dark:text-slate-300 text-sm sm:text-[15px] leading-relaxed font-medium break-words">
                  {task.directive}
                </blockquote>
              </div>
            </div>
          )}

          {/* Compact Resources & Links Section */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <h3 className="text-[10px] sm:text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.16em] shrink-0">
                Resources {links.length > 0 ? `(${links.length})` : ''}
              </h3>
              <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800/80" />
              <button
                type="button"
                onClick={() => {
                  setIsAddingLink((prev) => !prev);
                  setLinkError('');
                }}
                aria-expanded={isAddingLink}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all active:scale-95 cursor-pointer shrink-0 ${
                  isAddingLink
                    ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 hover:border-indigo-200 dark:hover:border-indigo-500/40'
                }`}
              >
                {isAddingLink ? (
                  <>
                    <Icons.Close className="w-3 h-3" strokeWidth={2.5} />
                    <span>Cancel</span>
                  </>
                ) : (
                  <>
                    <Icons.Plus className="w-3 h-3" strokeWidth={2.6} />
                    <span>Add Link</span>
                  </>
                )}
              </button>
            </div>

            {isAddingLink && (
              <div className="flex flex-col gap-1.5 animate-fade-in">
                <form onSubmit={handleAddLink} className="flex gap-2 w-full max-w-full">
                  <input
                    ref={linkInputRef}
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={newLinkUrl}
                    onChange={(e) => {
                      setNewLinkUrl(e.target.value);
                      if (linkError) setLinkError('');
                    }}
                    placeholder="Paste URL (e.g., spring.io/guides)..."
                    className={`flex-1 min-w-0 px-3.5 py-2.5 text-sm font-medium bg-slate-50/80 dark:bg-slate-900 border rounded-xl focus:outline-none focus:ring-2 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-600 transition-all ${
                      linkError
                        ? 'border-red-300 dark:border-red-700 focus:ring-red-500/20 focus:border-red-500'
                        : 'border-slate-200 dark:border-slate-800 focus:ring-indigo-500/20 focus:border-indigo-500'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={!newLinkUrl.trim()}
                    className={`px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all shrink-0 ${
                      newLinkUrl.trim()
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-indigo-600 dark:hover:bg-indigo-100 active:scale-95 cursor-pointer'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Save
                  </button>
                </form>
                {linkError && (
                  <p className="text-[11px] font-semibold text-red-500 dark:text-red-400 pl-1">
                    {linkError}
                  </p>
                )}
              </div>
            )}

            {links.length > 0 && (
              <div className="flex flex-wrap gap-2 w-full max-w-full min-w-0">
                {links.map((link, idx) => (
                  <div
                    key={`${link}-${idx}`}
                    className="group/pill inline-flex items-center gap-1.5 py-1 pl-1.5 pr-1.5 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 transition-all max-w-full min-w-0 hover:border-indigo-300 dark:hover:border-indigo-700"
                  >
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      referrerPolicy="no-referrer"
                      title={link}
                      className="flex items-center gap-2 truncate flex-1 min-w-0 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-500 dark:text-slate-400 group-hover/pill:text-indigo-600 dark:group-hover/pill:text-indigo-400 transition-colors">
                        <Icons.Link className="w-3.5 h-3.5" strokeWidth={2.2} />
                      </span>
                      <span className="truncate text-slate-700 dark:text-slate-300 group-hover/pill:text-indigo-600 dark:group-hover/pill:text-indigo-400">
                        {getDomainLabel(link)}
                      </span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveLink(idx)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/15 dark:hover:text-red-400 transition-colors active:scale-90 cursor-pointer"
                      title="Remove link"
                      aria-label={`Remove link ${getDomainLabel(link)}`}
                    >
                      <Icons.Close className="w-3.5 h-3.5" strokeWidth={2.4} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Workspace & AI Assistant Section */}
          <section className="flex flex-col flex-1 gap-3.5">
            <div className="flex items-center gap-3 w-full">
              <h3 className="text-[10px] sm:text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.16em]">
                Workspace & AI Assistant
              </h3>
              <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800/80" />
            </div>

            {/* AI Prompt Command Bar */}
            <div
              className={`p-2 sm:p-2.5 rounded-2xl border transition-all duration-200 ${
                isGenerating
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-500/50 ring-2 ring-indigo-500/15'
                  : 'bg-slate-50/80 dark:bg-slate-900/70 border-slate-200/80 dark:border-slate-800 focus-within:border-indigo-300 dark:focus-within:border-indigo-500/50 focus-within:ring-2 focus-within:ring-indigo-500/15'
              }`}
            >
              <form onSubmit={onTriggerAI} className="flex flex-col sm:flex-row gap-2 w-full">
                <div className="relative flex-1 min-w-0">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-indigo-500 dark:text-indigo-400">
                    <Icons.Phase5 className="w-4 h-4" strokeWidth={2} />
                  </span>
                  <input
                    ref={aiInputRef}
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder={
                      hasNotes
                        ? "Ask follow-up or type 'Next' for the next question..."
                        : 'Add custom instructions or leave blank to generate notes...'
                    }
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm font-medium bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-xl focus:outline-none focus:border-indigo-400 dark:focus:border-indigo-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors disabled:opacity-60"
                    disabled={isAiDisabled}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isAiDisabled}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold text-white transition-all shrink-0 ${
                    isAiDisabled
                      ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                      : 'bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 hover:from-indigo-500 hover:via-blue-500 hover:to-cyan-400 shadow-md shadow-indigo-500/20 active:scale-95 cursor-pointer'
                  }`}
                >
                  {isGenerating ? (
                    <svg className="animate-spin h-4 w-4 text-current" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : cooldown > 0 ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <circle cx="12" cy="12" r="9" />
                      <path strokeLinecap="round" d="M12 7v5l3 2" />
                    </svg>
                  ) : (
                    <Icons.Bolt duotone={false} className="w-4 h-4" strokeWidth={2.2} />
                  )}
                  <span>
                    {isGenerating
                      ? 'Generating...'
                      : cooldown > 0
                        ? `Wait ${cooldown}s`
                        : hasNotes
                          ? 'Ask AI'
                          : 'Generate Notes'}
                  </span>
                </button>
              </form>

              {/* Quick Follow-Up Chips */}
              {hasNotes && (
                <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/80 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 pr-1 shrink-0">
                    Quick:
                  </span>
                  {AI_QUICK_PROMPTS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      disabled={isAiDisabled}
                      onClick={() => handleQuickPrompt(chip.prompt)}
                      className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-600 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Rich Note Editor */}
            <RichNoteEditor
              initialNote={task.notes}
              onSave={(text) => onUpdateNote(task.id, text)}
            />
          </section>
        </div>
      </div>

      {/* Floating Back-to-Top Pill */}
      {showBackToTop && (
        <button
          type="button"
          onClick={handleScrollToTop}
          aria-label="Scroll back to top"
          title="Back to top"
          className="absolute bottom-5 right-4 sm:bottom-6 sm:right-6 z-20 inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-slate-900/90 dark:bg-slate-100/90 text-white dark:text-slate-900 text-xs font-bold shadow-lg backdrop-blur-md hover:bg-indigo-600 dark:hover:bg-indigo-400 dark:hover:text-white transition-all active:scale-95 animate-fade-in cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5" />
            <path d="M5 12l7-7 7 7" />
          </svg>
          <span className="hidden sm:inline">Top</span>
        </button>
      )}
    </div>,
    document.body
  );
};

export default FocusWriteMode;