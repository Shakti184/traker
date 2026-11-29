import React, { useState, useEffect, useRef, useMemo, useCallback, useDeferredValue } from 'react';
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
  convertKebabToCamel,
  SvgElement,
  normalizeLanguage,
} from './MarkdownComponents';

const FORMAT_ACTIONS = [
  { id: 'h2', label: 'H2', title: 'Heading (## )', type: 'line', prefix: '## ' },
  { id: 'bold', label: 'B', title: 'Bold (Ctrl/⌘ + B)', type: 'wrap', before: '**', after: '**', placeholder: 'bold text', className: 'font-black' },
  { id: 'italic', label: 'I', title: 'Italic (Ctrl/⌘ + I)', type: 'wrap', before: '*', after: '*', placeholder: 'italic text', className: 'italic font-serif' },
  { id: 'code', label: '</>', title: 'Inline code', type: 'wrap', before: '`', after: '`', placeholder: 'code', className: 'font-mono text-[10px]' },
  { id: 'codeblock', label: 'Block', title: 'Code block', type: 'block', snippet: '\n```java\n// code\n```\n', selectOffset: [9, 16] },
  { id: 'list', label: 'List', title: 'Bullet list', type: 'line', prefix: '- ' },
  { id: 'quote', label: 'Quote', title: 'Blockquote', type: 'line', prefix: '> ' },
  { id: 'math', label: 'TeX', title: 'LaTeX math block', type: 'wrap', before: '$$\n', after: '\n$$', placeholder: 'O(n \\log n)' },
  {
    id: 'table',
    label: 'Table',
    title: 'Insert Markdown table',
    type: 'block',
    snippet: '\n| Concept | Complexity | Trade-off |\n| --- | --- | --- |\n| Approach A | O(n) | Details |\n',
  },
];

const RichNoteEditor = ({ initialNote, onSave }) => {
  const [mode, setMode] = useState('write'); // 'write' | 'split' | 'preview'
  const [text, setText] = useState(initialNote || '');
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving'

  const textareaRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const lastSavedRef = useRef(null);
  const pendingSaveRef = useRef(null);

  // Keeps typing smooth in live Split View even with heavy KaTeX / Mermaid blocks
  const deferredPreviewText = useDeferredValue(text);

  const flushPendingSave = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (pendingSaveRef.current) {
      const { value, saveFn } = pendingSaveRef.current;
      pendingSaveRef.current = null;
      lastSavedRef.current = value;
      saveFn?.(value);
      setSaveState('saved');
    }
  }, []);

  // Sync external changes (AI streaming or switching tasks) without clobbering user typing
  useEffect(() => {
    const incoming = initialNote || '';
    if (incoming === lastSavedRef.current) {
      lastSavedRef.current = null;
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    pendingSaveRef.current = null;
    setText(incoming);
    setSaveState('saved');
  }, [initialNote]);

  // Flush unsaved edits cleanly on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (pendingSaveRef.current) {
        const { value, saveFn } = pendingSaveRef.current;
        pendingSaveRef.current = null;
        saveFn?.(value);
      }
    };
  }, []);

  const handleTextChange = useCallback(
    (nextValue) => {
      setText(nextValue);
      setSaveState('saving');
      pendingSaveRef.current = { value: nextValue, saveFn: onSave };

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        flushPendingSave();
      }, 450);
    },
    [onSave, flushPendingSave]
  );

  const handleModeChange = (nextMode) => {
    if (mode !== 'preview' && nextMode === 'preview') {
      flushPendingSave();
    }
    setMode(nextMode);
  };

  // Apply Markdown formatting around current selection or at cursor
  const applyFormat = useCallback(
    (action) => {
      const el = textareaRef.current;
      if (!el) return;

      const start = el.selectionStart ?? text.length;
      const end = el.selectionEnd ?? text.length;
      const selected = text.slice(start, end);

      let nextValue = text;
      let nextStart = start;
      let nextEnd = end;

      if (action.type === 'wrap') {
        const inner = selected || action.placeholder || '';
        nextValue = text.slice(0, start) + action.before + inner + action.after + text.slice(end);
        nextStart = start + action.before.length;
        nextEnd = nextStart + inner.length;
      } else if (action.type === 'line') {
        const lineStart = text.lastIndexOf('\n', start - 1) + 1;
        nextValue = text.slice(0, lineStart) + action.prefix + text.slice(lineStart);
        nextStart = start + action.prefix.length;
        nextEnd = end + action.prefix.length;
      } else if (action.type === 'block') {
        const prefixNewline = start > 0 && text[start - 1] !== '\n' ? '\n' : '';
        const inserted = prefixNewline + action.snippet;
        nextValue = text.slice(0, start) + inserted + text.slice(end);
        if (action.selectOffset) {
          nextStart = start + prefixNewline.length + action.selectOffset[0];
          nextEnd = start + prefixNewline.length + action.selectOffset[1];
        } else {
          nextStart = start + inserted.length;
          nextEnd = nextStart;
        }
      }

      handleTextChange(nextValue);
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(nextStart, nextEnd);
      });
    },
    [text, handleTextChange]
  );

  // Keyboard ergonomics: Tab indent, Shift+Tab outdent, Ctrl/Cmd+S, Ctrl/Cmd+B/I
  const handleTextareaKeyDown = (e) => {
    const el = e.currentTarget;
    const isMod = e.metaKey || e.ctrlKey;

    if (isMod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      flushPendingSave();
      return;
    }

    if (isMod && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      applyFormat(FORMAT_ACTIONS[1]);
      return;
    }

    if (isMod && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      applyFormat(FORMAT_ACTIONS[2]);
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const start = el.selectionStart;
      const end = el.selectionEnd;

      if (e.shiftKey) {
        const lineStart = text.lastIndexOf('\n', start - 1) + 1;
        if (text.slice(lineStart, lineStart + 2) === '  ') {
          const nextValue = text.slice(0, lineStart) + text.slice(lineStart + 2);
          handleTextChange(nextValue);
          window.requestAnimationFrame(() => {
            el.setSelectionRange(Math.max(lineStart, start - 2), Math.max(lineStart, end - 2));
          });
        }
      } else {
        const nextValue = text.slice(0, start) + '  ' + text.slice(end);
        handleTextChange(nextValue);
        window.requestAnimationFrame(() => {
          el.setSelectionRange(start + 2, start + 2);
        });
      }
    }
  };

  // Memoize Markdown components so typing never remounts Mermaid charts or CodeBlocks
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
        // Avoid nesting custom CodeBlock / MermaidChart <div> elements inside an HTML <pre>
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

      // Tables
      table({ children, ...props }) {
        return (
          <div className="my-6 w-full max-w-full overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm custom-scrollbar">
            <table className="w-full min-w-[480px] border-collapse text-left text-[0.92em]" {...props}>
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

      // Media & Links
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

      // Lists & Checkboxes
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

      // Typography
      h1({ children, ...props }) {
        return (
          <h1
            className="mt-7 first:mt-0 mb-4 break-words border-b border-slate-200/80 pb-2.5 text-xl sm:text-2xl md:text-[26px] font-black tracking-tight text-slate-900 dark:border-slate-800 dark:text-white"
            {...props}
          >
            {children}
          </h1>
        );
      },
      h2({ children, ...props }) {
        return (
          <h2
            className="mt-7 first:mt-0 mb-3.5 break-words border-b border-slate-100 pb-2 text-lg sm:text-xl font-extrabold tracking-tight text-slate-800 dark:border-slate-800/80 dark:text-slate-50"
            {...props}
          >
            {children}
          </h2>
        );
      },
      h3({ children, ...props }) {
        return (
          <h3
            className="mt-6 mb-2.5 break-words text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100"
            {...props}
          >
            {children}
          </h3>
        );
      },
      h4({ children, ...props }) {
        return (
          <h4
            className="mt-5 mb-2 break-words text-[15px] sm:text-base font-bold text-slate-700 dark:text-slate-200"
            {...props}
          >
            {children}
          </h4>
        );
      },
      p({ children, ...props }) {
        return (
          <p className="mb-4 break-words leading-relaxed text-slate-700 dark:text-slate-300" {...props}>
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

  const lineCount = useMemo(() => (text ? text.split('\n').length : 0), [text]);
  const isSplit = mode === 'split';
  const showEditor = mode === 'write' || isSplit;
  const showPreview = mode === 'preview' || isSplit;

  const renderMarkdownPreview = (sourceText) => {
    if (!sourceText || !sourceText.trim()) {
      return (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-2xl border-2 border-dashed border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-900/20">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 mb-3">
            <Icons.Book className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
            Nothing to preview yet
          </p>
          <p className="text-xs font-medium text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
            Start writing in Markdown or click <span className="font-bold text-indigo-500">Generate Notes</span> above.
          </p>
        </div>
      );
    }

    return (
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
          {sourceText}
        </ReactMarkdown>
      </MarkdownErrorBoundary>
    );
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="relative w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm transition-all duration-200 focus-within:border-indigo-300 dark:focus-within:border-indigo-700/80 focus-within:ring-2 focus-within:ring-indigo-500/10"
    >
      {/* =========================================================
          PRIMARY TOOLBAR (Mode Switcher + Live Save Status)
      ========================================================= */}
      <div className="relative flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-900/70 backdrop-blur-md w-full min-w-0">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/25 to-transparent" />

        {/* Segmented Mode Control */}
        <div
          role="tablist"
          aria-label="Editor view mode"
          className="inline-flex items-center p-1 rounded-xl bg-slate-200/60 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/70 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'write'}
            onClick={() => handleModeChange('write')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 cursor-pointer ${
              mode === 'write'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs border border-slate-200/60 dark:border-slate-600'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 border border-transparent'
            }`}
          >
            <Icons.Edit duotone={false} className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>Write</span>
          </button>

          {/* Side-by-Side Split View (Laptop / Wide screens) */}
          <button
            type="button"
            role="tab"
            aria-selected={isSplit}
            onClick={() => handleModeChange('split')}
            className={`hidden lg:inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 cursor-pointer ${
              isSplit
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs border border-slate-200/60 dark:border-slate-600'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 border border-transparent'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="16" rx="2.5" />
              <path d="M12 4v16" />
            </svg>
            <span>Split</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'preview'}
            onClick={() => handleModeChange('preview')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 cursor-pointer ${
              mode === 'preview'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs border border-slate-200/60 dark:border-slate-600'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 border border-transparent'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
            <span>Preview</span>
          </button>
        </div>

        {/* Right: Line count + Honest Save State */}
        <div className="flex items-center gap-2 shrink-0">
          {lineCount > 0 && (
            <span className="hidden sm:inline-flex text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
              {lineCount} {lineCount === 1 ? 'line' : 'lines'}
            </span>
          )}

          <div
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-[0.12em] border transition-colors ${
              saveState === 'saving'
                ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-500/30 text-amber-700 dark:text-amber-300'
                : 'bg-white/80 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/70 text-slate-500 dark:text-slate-400'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                saveState === 'saving' ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
              }`}
            />
            <span>{saveState === 'saving' ? 'Saving' : 'Saved'}</span>
          </div>
        </div>
      </div>

      {/* =========================================================
          MARKDOWN FORMATTING STRIP (Visible in Write & Split modes)
      ========================================================= */}
      {showEditor && (
        <div className="flex items-center gap-1 px-3 sm:px-4 py-1.5 border-b border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-950 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FORMAT_ACTIONS.map((action) => (
            <button
              key={action.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()} // Keeps textarea focus & selection intact
              onClick={() => applyFormat(action)}
              title={action.title}
              className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50/80 dark:hover:bg-indigo-500/15 active:scale-95 transition-colors cursor-pointer ${
                action.className || ''
              }`}
            >
              {action.label}
            </button>
          ))}
          <span className="hidden md:inline-flex ml-auto pl-3 text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
            Tab to indent · Markdown, Mermaid, LaTeX & SVG
          </span>
        </div>
      )}

      {/* =========================================================
          EDITOR / SPLIT / PREVIEW BODY
      ========================================================= */}
      <div
        className={`relative bg-white dark:bg-slate-950 w-full max-w-full min-w-0 ${
          isSplit
            ? 'grid grid-cols-1 lg:grid-cols-2 lg:divide-x divide-slate-200/80 dark:divide-slate-800 lg:h-[62dvh] lg:min-h-[480px]'
            : 'flex flex-col min-h-[380px] md:min-h-[520px]'
        }`}
      >
        {/* Markdown Write Pane */}
        {showEditor && (
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            onBlur={flushPendingSave}
            onKeyDown={handleTextareaKeyDown}
            spellCheck={true}
            placeholder="Write study notes, system design trade-offs, code snippets, Mermaid diagrams, LaTeX, or inline SVGs..."
            className={`w-full max-w-full p-4 sm:p-6 text-[13.5px] sm:text-sm font-mono bg-transparent border-none outline-none ring-0 focus:ring-0 focus:outline-none text-slate-800 dark:text-slate-200 placeholder:text-slate-400/80 dark:placeholder:text-slate-600 custom-scrollbar leading-relaxed break-words ${
              isSplit
                ? 'h-[360px] lg:h-full resize-none overflow-y-auto border-b lg:border-b-0 border-slate-200/80 dark:border-slate-800'
                : 'flex-1 min-h-[380px] md:min-h-[520px] resize-y'
            }`}
          />
        )}

        {/* Live Rendered Preview Pane (Full width for wide SVGs, Mermaid & Tables) */}
        {showPreview && (
          <div
            className={`p-4 sm:p-6 md:p-8 text-[15px] text-slate-800 dark:text-slate-200 overflow-x-hidden overflow-y-auto custom-scrollbar w-full max-w-full min-w-0 break-words [overflow-wrap:anywhere] animate-fade-in ${
              isSplit
                ? 'lg:h-full bg-slate-50/40 dark:bg-slate-900/20'
                : 'flex-1 min-h-[380px] md:min-h-[520px]'
            }`}
          >
            <div className="w-full max-w-none">
              {renderMarkdownPreview(isSplit ? deferredPreviewText : text)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RichNoteEditor;