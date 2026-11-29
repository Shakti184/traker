import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';

import { Icons } from './Icons';
import {
  markdownSanitizeSchema,
  markdownSvgComponents,
  MarkdownErrorBoundary,
  CodeBlock,
  MermaidChart,
  ImageWithFallback,
  safeString,
  isSafeUrl,
  getDomainLabel,
  getPhaseLabel,
  convertKebabToCamel,
  SvgElement,
  normalizeLanguage,
} from './MarkdownComponents';

const FONT_SCALES = [
  { id: 'sm', label: 'Compact', short: 'S', proseClass: 'text-[14px] leading-relaxed' },
  { id: 'md', label: 'Comfortable', short: 'M', proseClass: 'text-[15.5px] leading-7' },
  { id: 'lg', label: 'Large', short: 'L', proseClass: 'text-[17px] leading-8' },
];

const FocusNoteModal = ({ task, isOpen, onClose }) => {
  const modalRef = useRef(null);
  const closeButtonRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const contentRef = useRef(null);
  const tocRef = useRef(null);
  const copyTimerRef = useRef(null);
  const directiveCopyTimerRef = useRef(null);

  const [isScrolled, setIsScrolled] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [fontScaleIdx, setFontScaleIdx] = useState(1);
  const [isNotesCopied, setIsNotesCopied] = useState(false);
  const [isDirectiveCopied, setIsDirectiveCopied] = useState(false);
  const [tocItems, setTocItems] = useState([]);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);

  const normalizedTask = useMemo(() => {
    if (!task || typeof task !== 'object') return null;
    const rawLinks = Array.isArray(task.links) ? task.links : [];
    const safeLinks = rawLinks
      .filter((link) => typeof link === 'string' && link.trim())
      .map((link) => link.trim())
      .filter((link) => isSafeUrl(link));

    return {
      ...task,
      dayLabel: safeString(task.dayLabel, 'Study Session'),
      topic: safeString(task.topic, 'Study Notes'),
      phaseId: safeString(task.phaseId),
      directive: safeString(task.directive),
      notes: safeString(task.notes),
      links: safeLinks,
    };
  }, [task]);

  const links = normalizedTask?.links || [];
  const phaseLabel = normalizedTask?.phaseId ? getPhaseLabel(normalizedTask.phaseId) : '';
  const formattedDayLabel = (normalizedTask?.dayLabel || 'Study Session').replace('-', '•');

  const estimatedReadMinutes = useMemo(() => {
    const raw = normalizedTask?.notes?.trim();
    if (!raw) return 0;
    const words = raw.split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
  }, [normalizedTask?.notes]);

  // Reset modal scroll and transient UI state when opened or switching tasks
  useEffect(() => {
    if (!isOpen || !normalizedTask) return;
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    setIsScrolled(false);
    setShowBackToTop(false);
    setIsTocOpen(false);
    setIsNotesCopied(false);
    setIsDirectiveCopied(false);
  }, [isOpen, normalizedTask?.id]);

  // Track browser fullscreen changes & exit cleanly when modal closes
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

  // Clear copy feedback timers on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (directiveCopyTimerRef.current) clearTimeout(directiveCopyTimerRef.current);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, []);

  // Lock body scroll when open
  useEffect(() => {
    if (!isOpen || !normalizedTask) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, normalizedTask]);

  // Handle ESC key (closes TOC popover first, then modal)
  useEffect(() => {
    if (!isOpen || !normalizedTask) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (document.fullscreenElement) return; // Let browser exit fullscreen first
      event.preventDefault();
      event.stopPropagation();
      if (isTocOpen) {
        setIsTocOpen(false);
      } else {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, normalizedTask, isTocOpen, onClose]);

  // Close TOC popover on outside click
  useEffect(() => {
    if (!isTocOpen) return undefined;
    const handleClickOutside = (event) => {
      if (tocRef.current && !tocRef.current.contains(event.target)) {
        setIsTocOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isTocOpen]);

  // Auto-focus close button for accessibility
  useEffect(() => {
    if (!isOpen || !normalizedTask) return undefined;
    const frame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen, normalizedTask]);

  // Extract section outline directly from rendered Markdown headings
  useEffect(() => {
    if (!isOpen || !normalizedTask?.notes) {
      setTocItems([]);
      return undefined;
    }

    const frame = window.requestAnimationFrame(() => {
      if (!contentRef.current) return;
      let headings = Array.from(contentRef.current.querySelectorAll('h2'));
      if (headings.length < 2) {
        headings = Array.from(contentRef.current.querySelectorAll('h1, h2, h3'));
      }

      const items = headings
        .map((el, idx) => ({
          id: `note-section-${idx}`,
          text: el.textContent?.trim() || '',
          level: Number(el.tagName.replace('H', '')) || 2,
          element: el,
        }))
        .filter((item) => item.text);

      setTocItems(items);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isOpen, normalizedTask?.notes]);

  // Memoize Markdown components so scroll/UI state changes never remount Mermaid diagrams
  const markdownComponents = useMemo(
    () => ({
      code({ inline, className, children, ...props }) {
        const rawCode = safeString(Array.isArray(children) ? children.join('') : children);
        const match = /language-([^\s]+)/i.exec(className || '');
        const language = normalizeLanguage(match?.[1] || 'text');
        const isInline = typeof inline !== 'undefined' ? inline : !match && !rawCode.includes('\n');

        if (!isInline && language === 'mermaid') {
          return <MermaidChart chart={rawCode.replace(/\n$/, '')} />;
        }
        if (!isInline) {
          return <CodeBlock language={language} code={rawCode} {...props} />;
        }
        return (
          <code
            className="break-words whitespace-pre-wrap rounded-md border border-slate-200/80 bg-slate-100/90 px-1.5 py-0.5 font-mono text-[0.86em] font-semibold text-indigo-600 dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-indigo-300"
            {...props}
          >
            {children}
          </code>
        );
      },

      pre({ children, ...props }) {
        if (React.isValidElement(children) && children.type !== 'code') {
          return <>{children}</>;
        }
        return (
          <pre
            className="my-5 max-w-full overflow-x-auto rounded-2xl bg-slate-900 p-4 text-xs text-slate-100 shadow-sm custom-scrollbar"
            {...props}
          >
            {children}
          </pre>
        );
      },

      // SVG & raw HTML attribute fixes
      svg: ({ node, className, ...props }) => (
        <svg
          className={`my-5 mx-auto h-auto max-w-full text-slate-800 dark:text-slate-200 ${className || ''}`}
          {...convertKebabToCamel(props)}
        />
      ),
      ...markdownSvgComponents,

      // Typography & structured content
      table({ children, ...props }) {
        return (
          <div className="my-6 w-full max-w-full overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm custom-scrollbar">
            <table className="w-full min-w-[480px] border-collapse text-left text-[0.9em]" {...props}>
              {children}
            </table>
          </div>
        );
      },
      thead({ children, ...props }) {
        return (
          <thead
            className="border-b border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-800/70"
            {...props}
          >
            {children}
          </thead>
        );
      },
      th({ children, ...props }) {
        return (
          <th
            className="whitespace-nowrap border-r border-slate-200/80 px-3.5 py-2.5 font-extrabold text-slate-700 uppercase tracking-wider text-[11px] last:border-r-0 dark:border-slate-800 dark:text-slate-300"
            {...props}
          >
            {children}
          </th>
        );
      },
      td({ children, ...props }) {
        return (
          <td
            className="min-w-[130px] border-b border-r border-slate-200/70 px-3.5 py-3 align-top last:border-r-0 dark:border-slate-800/80 text-slate-700 dark:text-slate-300"
            {...props}
          >
            {children}
          </td>
        );
      },
      tr({ children, ...props }) {
        return (
          <tr
            className="even:bg-slate-50/50 last:[&>td]:border-b-0 dark:even:bg-slate-900/40 transition-colors hover:bg-indigo-50/30 dark:hover:bg-slate-800/40"
            {...props}
          >
            {children}
          </tr>
        );
      },
      img({ alt, src, title, ...props }) {
        const safeSrc = isSafeUrl(src, { allowDataImage: true }) ? src : '';
        if (!safeSrc) {
          return (
            <span className="my-6 flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
              <span className="font-bold">Image unavailable</span>
              {alt ? <span className="mt-1 break-words opacity-75">{alt}</span> : null}
            </span>
          );
        }
        return <ImageWithFallback src={safeSrc} alt={alt} title={title} {...props} />;
      },
      a({ href, title, children, ...props }) {
        const safeHref = isSafeUrl(href);
        if (!safeHref) {
          return (
            <span className="break-words text-slate-500 dark:text-slate-400" title="Unsafe link">
              {children}
            </span>
          );
        }
        return (
          <a
            href={safeHref}
            title={title}
            target={/^(?:https?:)?\/\//i.test(safeHref) ? '_blank' : undefined}
            rel={/^(?:https?:)?\/\//i.test(safeHref) ? 'noopener noreferrer' : undefined}
            referrerPolicy="no-referrer"
            className="break-words font-semibold text-indigo-600 underline decoration-indigo-300 underline-offset-4 hover:text-indigo-700 transition-colors dark:text-indigo-400 dark:decoration-indigo-700 dark:hover:text-indigo-300"
            {...props}
          >
            {children}
          </a>
        );
      },
      input({ type, checked, disabled, ...props }) {
        if (type === 'checkbox') {
          return (
            <input
              type="checkbox"
              checked={Boolean(checked)}
              disabled={disabled ?? true}
              readOnly
              className="mr-2.5 h-4 w-4 rounded border-slate-300 align-[-2px] accent-indigo-600 dark:border-slate-600 dark:bg-slate-800"
              {...props}
            />
          );
        }
        return <input type={type} {...props} />;
      },
      ul({ children, ...props }) {
        return (
          <ul
            className="my-4 list-disc space-y-2 pl-5 sm:pl-6 marker:text-indigo-400 dark:marker:text-indigo-500 text-slate-700 dark:text-slate-300"
            {...props}
          >
            {children}
          </ul>
        );
      },
      ol({ children, ...props }) {
        return (
          <ol
            className="my-4 list-decimal space-y-2 pl-5 sm:pl-6 marker:font-bold marker:text-indigo-500 dark:marker:text-indigo-400 text-slate-700 dark:text-slate-300"
            {...props}
          >
            {children}
          </ol>
        );
      },
      h1({ children, ...props }) {
        return (
          <h1
            className="scroll-mt-20 mt-8 first:mt-0 mb-4 break-words border-b border-slate-200/80 pb-2.5 text-xl sm:text-2xl md:text-[26px] font-black tracking-tight text-slate-900 dark:border-slate-800 dark:text-white"
            {...props}
          >
            {children}
          </h1>
        );
      },
      h2({ children, ...props }) {
        return (
          <h2
            className="scroll-mt-20 mt-8 first:mt-0 mb-3.5 break-words border-b border-slate-100 pb-2 text-lg sm:text-xl font-extrabold tracking-tight text-slate-800 dark:border-slate-800/80 dark:text-slate-50"
            {...props}
          >
            {children}
          </h2>
        );
      },
      h3({ children, ...props }) {
        return (
          <h3
            className="scroll-mt-20 mt-6 mb-2.5 break-words text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100"
            {...props}
          >
            {children}
          </h3>
        );
      },
      h4({ children, ...props }) {
        return (
          <h4
            className="scroll-mt-20 mt-5 mb-2 break-words text-[15px] sm:text-base font-bold text-slate-700 dark:text-slate-200"
            {...props}
          >
            {children}
          </h4>
        );
      },
      p({ children, ...props }) {
        return (
          <p className="mb-4 break-words text-slate-700 dark:text-slate-300" {...props}>
            {children}
          </p>
        );
      },
      blockquote({ children, ...props }) {
        return (
          <blockquote
            className="my-5 break-words border-l-4 border-indigo-400 bg-indigo-50/60 px-4 sm:px-5 py-3 text-slate-700 dark:border-indigo-500 dark:bg-indigo-950/30 dark:text-slate-300 rounded-r-xl [&>p:last-child]:mb-0"
            {...props}
          >
            {children}
          </blockquote>
        );
      },
      hr(props) {
        return <hr className="my-7 border-slate-200/80 dark:border-slate-800" {...props} />;
      },
      strong({ children, ...props }) {
        return (
          <strong className="font-extrabold text-slate-900 dark:text-white" {...props}>
            {children}
          </strong>
        );
      },
    }),
    []
  );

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

  const handleJumpToSection = (item) => {
    setIsTocOpen(false);
    item.element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCycleFontScale = () => {
    setFontScaleIdx((prev) => (prev + 1) % FONT_SCALES.length);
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

  const handleCopyNotes = async () => {
    if (!normalizedTask?.notes) return;
    try {
      await navigator.clipboard.writeText(normalizedTask.notes);
      setIsNotesCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setIsNotesCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy notes:', err);
    }
  };

  const handleCopyDirective = async () => {
    if (!normalizedTask?.directive) return;
    try {
      await navigator.clipboard.writeText(normalizedTask.directive);
      setIsDirectiveCopied(true);
      if (directiveCopyTimerRef.current) clearTimeout(directiveCopyTimerRef.current);
      directiveCopyTimerRef.current = setTimeout(() => setIsDirectiveCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy directive:', err);
    }
  };

  if (!isOpen || !normalizedTask || typeof document === 'undefined') return null;

  const activeScale = FONT_SCALES[fontScaleIdx];
  const hasSidebarToc = tocItems.length >= 2;

  const handleSafeResourceOpen = (event, url) => {
    if (!isSafeUrl(url)) event.preventDefault();
  };

  return createPortal(
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-note-modal-title"
      className="fixed inset-0 z-[100] w-screen h-[100dvh] bg-white dark:bg-slate-950 flex flex-col overflow-hidden animate-fade-in"
    >
      {/* Top Gradient Accent Hairline */}
      <div className="absolute inset-x-0 top-0 z-30 h-[3px] bg-gradient-to-r from-blue-500 via-indigo-500 to-cyan-400" />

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
        {/* Left: Reading Mode Pill -> Morphs into Scrolled Topic Title */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/20">
            <Icons.Book duotone={false} className="w-4 h-4" strokeWidth={2.2} />
          </div>

          {isScrolled ? (
            <div className="min-w-0 animate-fade-in">
              <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate leading-tight">
                {normalizedTask.topic}
              </p>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                {formattedDayLabel}
                {estimatedReadMinutes > 0 ? ` · ${estimatedReadMinutes} min read` : ''}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-100/80 dark:bg-blue-500/15 border border-blue-200/80 dark:border-blue-500/25 text-[10px] font-extrabold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-300 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                Reading Mode
              </span>
              {estimatedReadMinutes > 0 && (
                <span className="hidden sm:inline-flex text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                  {estimatedReadMinutes} min read
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: Outline Jumper (<xl), Text Size, Copy Notes, Browser Fullscreen, Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          {hasSidebarToc && (
            <div className="relative xl:hidden" ref={tocRef}>
              <button
                type="button"
                onClick={() => setIsTocOpen((prev) => !prev)}
                aria-expanded={isTocOpen}
                aria-haspopup="menu"
                title="Jump to section"
                className={`inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 rounded-xl text-xs font-bold border transition-all active:scale-95 cursor-pointer ${
                  isTocOpen
                    ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/40 text-indigo-600 dark:text-indigo-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-400'
                }`}
              >
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                  <path d="M4 6h16M4 12h10M4 18h13" />
                </svg>
                <span className="hidden sm:inline">Sections</span>
                <Icons.ChevronDown
                  className={`hidden sm:block w-3 h-3 transition-transform duration-200 ${isTocOpen ? 'rotate-180' : ''}`}
                  strokeWidth={2.4}
                />
              </button>

              {isTocOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+8px)] w-64 sm:w-72 max-h-72 overflow-y-auto custom-scrollbar p-1.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-[0_20px_40px_-12px_rgba(15,23,42,0.25)] dark:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.75)] animate-fade-in"
                >
                  <div className="px-2.5 pt-1.5 pb-2 mb-1 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                      Jump to Section
                    </span>
                  </div>
                  {tocItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleJumpToSection(item)}
                      className={`w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-indigo-50/80 dark:hover:bg-indigo-500/15 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors truncate cursor-pointer ${
                        item.level >= 3 ? 'pl-5 text-[11px] opacity-85' : ''
                      }`}
                    >
                      {item.text}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Text Size Cycle */}
          {normalizedTask.notes && (
            <button
              type="button"
              onClick={handleCycleFontScale}
              title={`Text size: ${activeScale.label} (click to change)`}
              aria-label={`Change reading text size, currently ${activeScale.label}`}
              className="inline-flex items-center gap-1 h-8 sm:h-9 px-2.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all active:scale-95 cursor-pointer"
            >
              <span className="tracking-tight">Aa</span>
              <span className="text-[9px] font-extrabold px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                {activeScale.short}
              </span>
            </button>
          )}

          {/* Copy Markdown Notes */}
          {normalizedTask.notes && (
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

          {/* Close Button */}
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => onClose?.()}
            className="group flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-all active:scale-90 cursor-pointer"
            aria-label="Close reading view"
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
          FULL-SCREEN SCROLLABLE READING CANVAS
      ========================================================= */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar bg-white dark:bg-slate-950 w-full max-w-full min-w-0 [overflow-wrap:anywhere]"
      >
        <div
          className={`mx-auto w-full px-4 sm:px-8 lg:px-12 pt-6 sm:pt-9 pb-20 sm:pb-16 ${
            hasSidebarToc ? 'max-w-7xl xl:grid xl:grid-cols-[minmax(0,1fr)_240px] xl:gap-10 xl:items-start' : 'max-w-4xl'
          }`}
        >
          {/* Main Study Column */}
          <div className="min-w-0 w-full max-w-4xl mx-auto flex flex-col gap-6 sm:gap-7">
            {/* Hero Title Block */}
            <div className="pb-5 border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center flex-wrap gap-2 mb-2.5">
                {phaseLabel && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.12em] bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-500/25">
                    {phaseLabel}
                  </span>
                )}
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-400">
                  {formattedDayLabel}
                </span>
                {estimatedReadMinutes > 0 && (
                  <span className="sm:hidden text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                    · {estimatedReadMinutes} min read
                  </span>
                )}
              </div>

              <h2
                id="focus-note-modal-title"
                className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight break-words"
              >
                {normalizedTask.topic}
              </h2>
            </div>

            {/* Focus Directive Card */}
            {normalizedTask.directive && (
              <div className="group relative overflow-hidden rounded-2xl border border-indigo-100/90 dark:border-indigo-900/40 bg-gradient-to-br from-indigo-50/70 via-blue-50/40 to-transparent dark:from-indigo-950/35 dark:via-blue-950/15 dark:to-transparent">
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-blue-500 to-indigo-500" />

                <button
                  type="button"
                  onClick={handleCopyDirective}
                  title={isDirectiveCopied ? 'Directive copied' : 'Copy directive'}
                  aria-label={isDirectiveCopied ? 'Directive copied' : 'Copy focus directive'}
                  className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-lg bg-white/75 dark:bg-slate-900/75 border border-indigo-100 dark:border-indigo-900/50 text-indigo-600 dark:text-indigo-400 hover:bg-white dark:hover:bg-slate-800 transition-all active:scale-95 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                >
                  {isDirectiveCopied ? (
                    <Icons.Check className="w-4 h-4 text-emerald-500" strokeWidth={2.6} />
                  ) : (
                    <Icons.Copy className="w-3.5 h-3.5" strokeWidth={2.1} />
                  )}
                </button>

                <div className="p-4 sm:p-5 pl-5 sm:pl-6 pr-14">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">
                      Focus Directive
                    </span>
                  </div>
                  <blockquote className="text-slate-700 dark:text-slate-300 text-sm sm:text-[15px] leading-relaxed font-medium break-words">
                    {normalizedTask.directive}
                  </blockquote>
                </div>
              </div>
            )}

            {/* Saved Resources Section */}
            {links.length > 0 && (
              <section>
                <div className="flex items-center gap-3 mb-3">
                  <h3 className="text-[10px] sm:text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.16em]">
                    Saved Resources
                  </h3>
                  <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800/80" />
                </div>

                <div className="flex flex-wrap gap-2 w-full max-w-full min-w-0">
                  {links.map((link, idx) => (
                    <a
                      key={`${link}-${idx}`}
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      referrerPolicy="no-referrer"
                      onClick={(event) => handleSafeResourceOpen(event, link)}
                      className="group inline-flex items-center gap-2 py-1.5 pl-1.5 pr-3 rounded-xl text-xs sm:text-[13px] font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 transition-all max-w-full min-w-0 hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 hover:text-indigo-600 dark:hover:text-indigo-400 active:scale-95"
                      title={link}
                      aria-label={`Open resource ${getDomainLabel(link)}`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-500 dark:text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        <Icons.Link className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                      <span className="truncate text-slate-700 dark:text-slate-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                        {getDomainLabel(link)}
                      </span>
                      <Icons.ArrowRight
                        className="h-3 w-3 shrink-0 opacity-40 transition-all group-hover:translate-x-0.5 group-hover:opacity-100 group-hover:text-indigo-500"
                        strokeWidth={2.4}
                      />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {/* Notes & Markdown Section */}
            <section className="flex flex-col flex-1">
              <div className="flex items-center gap-3 w-full mb-4">
                <h3 className="text-[10px] sm:text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.16em]">
                  Study Notes
                </h3>
                <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800/80" />
              </div>

              {normalizedTask.notes ? (
                <div
                  ref={contentRef}
                  className={`min-w-0 w-full max-w-full overflow-x-hidden transition-[font-size] duration-150 ${activeScale.proseClass}`}
                >
                  <MarkdownErrorBoundary>
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm, remarkMath]}
                      rehypePlugins={[
                        rehypeRaw,
                        [rehypeSanitize, markdownSanitizeSchema],
                        rehypeKatex,
                      ]}
                      components={markdownComponents}
                    >
                      {normalizedTask.notes}
                    </ReactMarkdown>
                  </MarkdownErrorBoundary>
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 px-5 py-14 text-center">
                  <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500">
                    <Icons.Book className="h-6 w-6" strokeWidth={1.8} />
                  </div>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    No notes saved for this session yet
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-400 dark:text-slate-500 max-w-xs mx-auto">
                    Switch to Focus Write Mode to write Markdown notes, add diagrams, or generate AI study material.
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* Sticky Desktop Outline Sidebar (xl+ screens) */}
          {hasSidebarToc && (
            <aside
              aria-label="On this page"
              className="hidden xl:block sticky top-6 max-h-[calc(100dvh-7rem)] overflow-y-auto custom-scrollbar pl-5 border-l border-slate-200/80 dark:border-slate-800/80"
            >
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500 mb-3">
                On This Page
              </p>
              <nav className="flex flex-col gap-1">
                {tocItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleJumpToSection(item)}
                    className={`w-full text-left py-1.5 px-2.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-indigo-50/80 dark:hover:bg-indigo-500/15 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors truncate cursor-pointer ${
                      item.level >= 3 ? 'pl-5 text-[11px] opacity-85' : ''
                    }`}
                    title={item.text}
                  >
                    {item.text}
                  </button>
                ))}
              </nav>
            </aside>
          )}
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

export default FocusNoteModal;