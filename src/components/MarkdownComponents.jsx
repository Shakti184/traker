import React, { useState, useRef, useEffect, useCallback, Component } from 'react';
import { createPortal } from 'react-dom';
import mermaid from 'mermaid';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { defaultSchema } from 'rehype-sanitize';
import { Icons } from './Icons';

// -----------------------------------------------------------------------------
// Constants & Language Settings
// -----------------------------------------------------------------------------

export const LANGUAGE_ALIASES = {
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  ts: 'typescript', tsx: 'typescript', py: 'python', rb: 'ruby',
  sh: 'bash', shell: 'bash', zsh: 'bash', ps: 'powershell', ps1: 'powershell',
  yml: 'yaml', md: 'markdown', txt: 'text', plaintext: 'text', plain: 'text',
  html: 'html', xml: 'xml', cs: 'csharp', 'c++': 'cpp', kt: 'kotlin', kts: 'kotlin',
  rs: 'rust', gql: 'graphql', dockerfile: 'docker', mermaid: 'mermaid',
  jsonc: 'json', properties: 'ini',
};

export const SUPPORTED_HIGHLIGHT_LANGUAGES = new Set([
  'bash', 'c', 'cpp', 'csharp', 'css', 'diff', 'docker', 'go', 'graphql',
  'html', 'ini', 'java', 'javascript', 'json', 'kotlin', 'markdown', 'php',
  'powershell', 'python', 'ruby', 'rust', 'scss', 'shell', 'sql', 'swift',
  'text', 'typescript', 'xml', 'yaml', 'mermaid',
]);

export const normalizeLanguage = (language) => {
  const normalized = String(language || '').trim().toLowerCase();
  if (!normalized) return 'text';
  const aliased = LANGUAGE_ALIASES[normalized] || normalized;
  return SUPPORTED_HIGHLIGHT_LANGUAGES.has(aliased) ? aliased : 'text';
};

export const safeString = (value, fallback = '') => (typeof value === 'string' ? value : fallback);

// -----------------------------------------------------------------------------
// Serialized Mermaid Engine (Pure ASCII IDs + In-Viewport Sandbox + Auto-Center)
// -----------------------------------------------------------------------------

let mermaidRenderQueue = Promise.resolve();
let mermaidIdCounter = 0;

const enqueueMermaidRender = (task) => {
  const run = mermaidRenderQueue.then(task, task);
  mermaidRenderQueue = run.catch(() => {});
  return run;
};

const waitForFonts = () => {
  if (typeof document === 'undefined' || !document.fonts?.ready) {
    return Promise.resolve();
  }
  return Promise.race([
    document.fonts.ready.catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 350)),
  ]);
};

const configureMermaid = (useHtmlLabels) => {
  mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    themeVariables: {
      background: 'transparent',
      fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      fontSize: '14px',
      primaryColor: '#1e293b',
      primaryBorderColor: '#818cf8',
      primaryTextColor: '#f8fafc',
      secondaryColor: '#0f172a',
      tertiaryColor: '#1e1b4b',
      lineColor: '#94a3b8',
      textColor: '#f8fafc',
    },
    htmlLabels: useHtmlLabels,
    flowchart: { htmlLabels: useHtmlLabels, useMaxWidth: true, padding: 16 },
    class: { htmlLabels: useHtmlLabels, useMaxWidth: true },
    sequence: { showSequenceNumbers: true, useMaxWidth: true },
    securityLevel: 'strict',
    suppressErrorRendering: true,
  });
};

const parseSvgViewBox = (svgMarkup) => {
  const match = svgMarkup.match(/viewBox=["']\s*([-\d.]+)[,\s]+([-\d.]+)[,\s]+([-\d.]+)[,\s]+([-\d.]+)\s*["']/i);
  if (!match) return null;
  const x = parseFloat(match[1]);
  const y = parseFloat(match[2]);
  const w = parseFloat(match[3]);
  const h = parseFloat(match[4]);
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  return { x, y, w, h };
};

// Renders Mermaid inside an in-viewport opacity:0 container with pure ASCII IDs
const renderMermaidInSandbox = async (uniqueId, source, useHtmlLabels) => {
  const sandbox = document.createElement('div');
  sandbox.style.cssText = [
    'position: fixed',
    'top: 0',
    'left: 0',
    'width: 1024px',
    'height: auto',
    'opacity: 0',
    'pointer-events: none',
    'z-index: -1',
    'overflow: visible',
    'font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    'font-size: 14px',
    'line-height: 1.4',
    'letter-spacing: normal',
    'text-align: left',
    'overflow-wrap: normal',
    'word-break: normal',
    'white-space: normal',
  ].join(';');

  document.body.appendChild(sandbox);
  try {
    configureMermaid(useHtmlLabels);
    const { svg } = await mermaid.render(uniqueId, source, sandbox);
    return svg;
  } finally {
    sandbox.remove();
    const orphan = document.getElementById(`d${uniqueId}`);
    if (orphan) orphan.remove();
  }
};

// Measures live SVG content groups and re-centers the viewBox if clipped or off-center
const centerAndSizeMermaidSvg = (svgEl) => {
  if (!svgEl) return '';

  const vbAttr = svgEl.getAttribute('viewBox') || '';
  const vbParts = vbAttr.trim().split(/[\s,]+/).map(Number);
  let vb =
    vbParts.length === 4 && vbParts.every(Number.isFinite) && vbParts[2] > 0 && vbParts[3] > 0
      ? { x: vbParts[0], y: vbParts[1], w: vbParts[2], h: vbParts[3] }
      : null;

  try {
    const topGroups = Array.from(svgEl.children).filter(
      (el) => el.tagName && el.tagName.toLowerCase() === 'g'
    );
    const targets = topGroups.length > 0 ? topGroups : [svgEl];

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    targets.forEach((el) => {
      if (typeof el.getBBox !== 'function') return;
      const b = el.getBBox();
      if (!b || !Number.isFinite(b.width) || !Number.isFinite(b.height) || b.width <= 0 || b.height <= 0) {
        return;
      }
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    });

    const contentW = maxX - minX;
    const contentH = maxY - minY;
    const hasValidContent =
      Number.isFinite(contentW) &&
      Number.isFinite(contentH) &&
      contentW > 16 &&
      contentH > 16 &&
      contentW < 4000 &&
      contentH < 4000;

    if (hasValidContent) {
      const pad = 24;
      const isClipped =
        !vb ||
        minX < vb.x + 2 ||
        minY < vb.y + 2 ||
        maxX > vb.x + vb.w - 2 ||
        maxY > vb.y + vb.h - 2;

      const isOffCenter =
        !vb ||
        Math.abs((minX - vb.x) - ((vb.x + vb.w) - maxX)) > 32 ||
        Math.abs((minY - vb.y) - ((vb.y + vb.h) - maxY)) > 32;

      if (isClipped || isOffCenter) {
        vb = {
          x: Math.floor(minX - pad),
          y: Math.floor(minY - pad),
          w: Math.ceil(contentW + pad * 2),
          h: Math.ceil(contentH + pad * 2),
        };
        svgEl.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
      }
    }
  } catch {
    // Keep Mermaid's existing viewBox if getBBox fails
  }

  const naturalW = vb?.w ? Math.ceil(vb.w) : 0;

  svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svgEl.setAttribute('width', '100%');
  svgEl.removeAttribute('height');

  svgEl.style.display = 'block';
  svgEl.style.margin = '0 auto';
  svgEl.style.width = '100%';
  svgEl.style.height = 'auto';
  svgEl.style.overflow = 'visible';

  if (naturalW > 0) {
    svgEl.style.maxWidth = `${naturalW}px`;
    svgEl.style.minWidth = naturalW > 520 ? `${Math.min(naturalW, 520)}px` : '';
  }

  // Unconstrained clone for Lightbox zoom view
  const clone = svgEl.cloneNode(true);
  clone.style.maxWidth = 'none';
  clone.style.minWidth = '';
  clone.style.width = naturalW > 0 ? `${Math.max(naturalW, 760)}px` : '80vw';
  clone.style.height = 'auto';
  return clone.outerHTML;
};

// -----------------------------------------------------------------------------
// Formatting Helpers
// -----------------------------------------------------------------------------

export const getPhaseLabel = (phaseId) => {
  const value = safeString(phaseId);
  if (!value) return 'Phase';
  const match = value.match(/^phase[-_\s]*(\d+)$/i);
  return match ? `Phase ${match[1]}` : value;
};

export const isSafeUrl = (value, { allowDataImage = false } = {}) => {
  if (typeof value !== 'string') return false;
  const raw = value.trim();
  if (!raw) return false;
  if (raw.startsWith('#')) return true;
  if (allowDataImage && /^data:image\/(?:png|jpe?g|gif|webp|svg\+xml);/i.test(raw)) return true;
  try {
    const url = new URL(
      raw,
      typeof window !== 'undefined' ? window.location.origin : 'https://example.invalid'
    );
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol);
  } catch {
    return false;
  }
};

export const getDomainLabel = (value) => {
  if (!isSafeUrl(value)) return 'Link';
  try {
    const url = new URL(value, 'https://example.invalid');
    if (url.protocol === 'mailto:') return 'Email';
    if (url.protocol === 'tel:') return 'Phone';
    if (url.hostname) return url.hostname.replace(/^www\./i, '');
    return 'Link';
  } catch {
    return 'Link';
  }
};

// -----------------------------------------------------------------------------
// Inline SVG Fixes for React & rehype-raw
// -----------------------------------------------------------------------------

const SVG_SPECIAL_PROP_MAP = {
  class: 'className',
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
  patternunits: 'patternUnits',
  markerwidth: 'markerWidth',
  markerheight: 'markerHeight',
  markerunits: 'markerUnits',
  refx: 'refX',
  refy: 'refY',
  spreadmethod: 'spreadMethod',
  clippathunits: 'clipPathUnits',
  maskunits: 'maskUnits',
  stddeviation: 'stdDeviation',
  filterunits: 'filterUnits',
  primitiveunits: 'primitiveUnits',
  edgemode: 'edgeMode',
  'xlink:href': 'href',
  xlinkhref: 'href',
};

const parseInlineStyleString = (styleStr) => {
  const styleObj = {};
  styleStr.split(';').forEach((decl) => {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) return;
    const prop = decl.slice(0, colonIdx).trim();
    const val = decl.slice(colonIdx + 1).trim();
    if (!prop || !val) return;
    const camelProp = prop.startsWith('--')
      ? prop
      : prop.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
    styleObj[camelProp] = val;
  });
  return styleObj;
};

const parsePixelDimension = (val) => {
  if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? val : null;
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.endsWith('%')) return null;
  const match = trimmed.match(/^(\d+(?:\.\d+)?)(?:px)?$/i);
  if (!match) return null;
  const num = parseFloat(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
};

export const convertKebabToCamel = (props) => {
  const newProps = {};
  Object.keys(props).forEach((key) => {
    if (key === 'node' || key === 'index' || key === 'siblingCount') return;

    const lower = key.toLowerCase();
    if (lower === 'xmlns:xlink') return;

    if (lower === 'style' && typeof props[key] === 'string') {
      newProps.style = parseInlineStyleString(props[key]);
      return;
    }

    if (SVG_SPECIAL_PROP_MAP[lower]) {
      newProps[SVG_SPECIAL_PROP_MAP[lower]] = props[key];
    } else if (lower.startsWith('data-') || lower.startsWith('aria-')) {
      newProps[key] = props[key];
    } else if (key.includes('-')) {
      const camelKey = key.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
      newProps[camelKey] = props[key];
    } else {
      newProps[key] = props[key];
    }
  });
  return newProps;
};

export const SvgElement = (Tag) => ({ node, ...props }) => <Tag {...convertKebabToCamel(props)} />;

// Responsive inline <svg> renderer wrapped in a centered box for diagrams
export const InlineSvg = ({ node, className, style, ...props }) => {
  const normalized = convertKebabToCamel(props);
  const pixelW = parsePixelDimension(normalized.width);
  const pixelH = parsePixelDimension(normalized.height);

  if (!normalized.viewBox && pixelW && pixelH) {
    normalized.viewBox = `0 0 ${pixelW} ${pixelH}`;
  }

  let viewBoxWidth = null;
  if (typeof normalized.viewBox === 'string') {
    const parts = normalized.viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && Number.isFinite(parts[2]) && parts[2] > 0) {
      viewBoxWidth = parts[2];
    }
  }

  const intrinsicWidth = viewBoxWidth || pixelW;
  const isPercentageWidth = typeof normalized.width === 'string' && normalized.width.trim().endsWith('%');
  const isDiagram = isPercentageWidth || !intrinsicWidth || intrinsicWidth >= 140;

  if (isDiagram && normalized.viewBox) {
    normalized.width = '100%';
    delete normalized.height;
  }

  const mergedStyle = {
    ...(typeof style === 'string' ? parseInlineStyleString(style) : style),
    ...(normalized.style || {}),
    ...(isDiagram && intrinsicWidth ? { maxWidth: `${Math.ceil(intrinsicWidth)}px` } : {}),
  };

  const svgNode = (
    <svg
      preserveAspectRatio={normalized.preserveAspectRatio || 'xMidYMid meet'}
      className={`${
        isDiagram ? 'block mx-auto w-full h-auto max-w-full' : 'inline-block h-auto max-w-full'
      } text-slate-800 dark:text-slate-200 ${className || ''}`}
      {...normalized}
      style={mergedStyle}
    />
  );

  if (!isDiagram) return svgNode;

  return (
    <div className="my-6 w-full max-w-full overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 sm:p-6 shadow-sm custom-scrollbar">
      <div className="min-w-full w-fit mx-auto flex items-center justify-center">
        {svgNode}
      </div>
    </div>
  );
};

// Complete SVG tag map (includes lowercase aliases for rehype-raw HTML parsing)
export const markdownSvgComponents = {
  svg: InlineSvg,
  g: SvgElement('g'),
  path: SvgElement('path'),
  circle: SvgElement('circle'),
  ellipse: SvgElement('ellipse'),
  line: SvgElement('line'),
  polyline: SvgElement('polyline'),
  polygon: SvgElement('polygon'),
  rect: SvgElement('rect'),
  text: SvgElement('text'),
  tspan: SvgElement('tspan'),
  defs: SvgElement('defs'),
  stop: SvgElement('stop'),
  marker: SvgElement('marker'),
  pattern: SvgElement('pattern'),
  mask: SvgElement('mask'),
  symbol: SvgElement('symbol'),
  use: SvgElement('use'),
  filter: SvgElement('filter'),
  linearGradient: SvgElement('linearGradient'),
  lineargradient: SvgElement('linearGradient'),
  radialGradient: SvgElement('radialGradient'),
  radialgradient: SvgElement('radialGradient'),
  clipPath: SvgElement('clipPath'),
  clippath: SvgElement('clipPath'),
  feDropShadow: SvgElement('feDropShadow'),
  fedropshadow: SvgElement('feDropShadow'),
  feGaussianBlur: SvgElement('feGaussianBlur'),
  fegaussianblur: SvgElement('feGaussianBlur'),
  feOffset: SvgElement('feOffset'),
  feoffset: SvgElement('feOffset'),
  feMerge: SvgElement('feMerge'),
  femerge: SvgElement('feMerge'),
  feMergeNode: SvgElement('feMergeNode'),
  femergenode: SvgElement('feMergeNode'),
};

// -----------------------------------------------------------------------------
// Security Sanitize Schema for rehype
// -----------------------------------------------------------------------------

const svgAttributes = [
  'id', 'class', 'className', 'style', 'viewBox', 'viewbox',
  'preserveAspectRatio', 'preserveaspectratio',
  'width', 'height', 'x', 'y', 'dx', 'dy', 'x1', 'y1', 'x2', 'y2',
  'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy',
  'fill', 'fillOpacity', 'fill-opacity', 'fillRule', 'fill-rule',
  'stroke', 'strokeWidth', 'stroke-width', 'strokeLinecap', 'stroke-linecap',
  'strokeLinejoin', 'stroke-linejoin', 'strokeDasharray', 'stroke-dasharray',
  'strokeOpacity', 'stroke-opacity', 'points', 'd', 'textAnchor', 'text-anchor',
  'dominantBaseline', 'dominant-baseline', 'fontSize', 'font-size', 'fontFamily', 'font-family',
  'fontWeight', 'font-weight', 'letterSpacing', 'letter-spacing', 'transform', 'opacity', 'xmlns',
  'markerEnd', 'marker-end', 'markerStart', 'marker-start', 'markerMid', 'marker-mid',
  'markerWidth', 'markerwidth', 'markerHeight', 'markerheight', 'markerUnits', 'markerunits',
  'refX', 'refx', 'refY', 'refy', 'orient',
  'offset', 'stopColor', 'stop-color', 'stopOpacity', 'stop-opacity',
  'gradientUnits', 'gradientunits', 'gradientTransform', 'gradienttransform',
  'clipPath', 'clip-path', 'clipPathUnits', 'clippathunits',
  'mask', 'maskUnits', 'maskunits', 'patternUnits', 'patternunits',
  'filter', 'filterUnits', 'filterunits', 'stdDeviation', 'stddeviation',
  'floodColor', 'flood-color', 'floodOpacity', 'flood-opacity', 'in', 'result',
  'href', 'xlinkHref', 'xlink:href',
];

const svgTags = [
  'svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect',
  'defs', 'linearGradient', 'lineargradient', 'radialGradient', 'radialgradient',
  'stop', 'clipPath', 'clippath', 'mask', 'symbol', 'use', 'marker', 'pattern',
  'text', 'tspan', 'filter', 'feDropShadow', 'fedropshadow',
  'feGaussianBlur', 'fegaussianblur', 'feOffset', 'feoffset',
  'feMerge', 'femerge', 'feMergeNode', 'femergenode',
];

const svgAttributesMap = svgTags.reduce((acc, tag) => {
  acc[tag] = svgAttributes;
  return acc;
}, {});

export const markdownSanitizeSchema = {
  ...defaultSchema,
  clobberPrefix: '',
  tagNames: [...(defaultSchema.tagNames || []), ...svgTags],
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code || []), 'className'],
    ...svgAttributesMap,
  },
  protocols: {
    ...defaultSchema.protocols,
    href: [...(defaultSchema.protocols?.href || []), 'http', 'https', 'mailto', 'tel'],
    src: [...(defaultSchema.protocols?.src || []), 'http', 'https', 'data'],
  },
};

// -----------------------------------------------------------------------------
// UI Components
// -----------------------------------------------------------------------------

// Portaled Lightbox Modal with Zoom Controls & Safe Panning
const LightboxModal = ({ isOpen, onClose, title = 'Preview', children }) => {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (isOpen) setZoom(1);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        e.preventDefault();
        setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const zoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
  const zoomIn = () => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
  const resetZoom = () => setZoom(1);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[200] flex flex-col bg-slate-950/95 backdrop-blur-2xl animate-fade-in"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-xs sm:text-sm font-bold text-slate-200 truncate">
          {title}
        </span>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="inline-flex items-center p-1 rounded-xl bg-white/10 border border-white/10">
            <button
              type="button"
              onClick={zoomOut}
              disabled={zoom <= 0.5}
              aria-label="Zoom out"
              title="Zoom out (-)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-200 hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" d="M5 12h14" />
              </svg>
            </button>

            <button
              type="button"
              onClick={resetZoom}
              title="Reset zoom (0)"
              className="px-2 h-7 text-[11px] font-mono font-bold text-slate-200 hover:text-white tabular-nums cursor-pointer"
            >
              {Math.round(zoom * 100)}%
            </button>

            <button
              type="button"
              onClick={zoomIn}
              disabled={zoom >= 2.5}
              aria-label="Zoom in"
              title="Zoom in (+)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-200 hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
            >
              <Icons.Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/15 transition-all active:scale-90 cursor-pointer"
            aria-label="Close expanded view"
            title="Close (Esc)"
          >
            <Icons.Close className="w-4 h-4" strokeWidth={2.4} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto custom-scrollbar flex p-4 sm:p-8">
        <div
          className="m-auto transition-transform duration-150 origin-center"
          style={{ transform: `scale(${zoom})` }}
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};

export class MarkdownErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Markdown preview failed:', error);
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.children !== this.props.children) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="my-6 rounded-2xl border border-red-200 bg-red-50/80 p-5 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-300 shadow-xs">
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-red-100 dark:bg-red-900/40 rounded-lg text-red-500">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <p className="font-extrabold tracking-tight text-sm sm:text-base">
                Unable to render section
              </p>
            </div>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="px-3 py-1 rounded-lg text-xs font-bold bg-red-100 hover:bg-red-200 dark:bg-red-900/40 dark:hover:bg-red-900/60 text-red-700 dark:text-red-200 transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
          <p className="text-xs sm:text-sm text-red-700/80 dark:text-red-300/80 pl-9">
            Your saved Markdown is intact, but an embedded block could not be rendered safely.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export const MermaidChart = ({ chart }) => {
  const hostRef = useRef(null);
  const copyTimerRef = useRef(null);

  const [rawSvg, setRawSvg] = useState('');
  const [zoomSvgContent, setZoomSvgContent] = useState('');
  const [error, setError] = useState(null);
  const [isRendering, setIsRendering] = useState(true);
  const [isZoomed, setIsZoomed] = useState(false);
  const [copiedSource, setCopiedSource] = useState(false);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Serialized render with pure ASCII IDs (avoids React 19 useId() guillemet CSS bug)
  useEffect(() => {
    let active = true;
    const source = safeString(chart).trim();

    if (!source) {
      setError('Empty Mermaid diagram.');
      setRawSvg('');
      setZoomSvgContent('');
      setIsRendering(false);
      return undefined;
    }

    setIsRendering(true);
    setError(null);

    enqueueMermaidRender(async () => {
      if (!active) return;
      await waitForFonts();
      if (!active) return;

      const primaryId = `mermaid-svg-${++mermaidIdCounter}`;

      try {
        let svg = await renderMermaidInSandbox(primaryId, source, true);

        // Safety fallback only if a browser quirk still produces an abnormally huge viewBox
        const vb = parseSvgViewBox(svg);
        const looksOversized =
          vb && source.length < 1800 && (vb.w > 3200 || vb.h > 3200);

        if (looksOversized && active) {
          const fallbackId = `mermaid-svg-${++mermaidIdCounter}`;
          svg = await renderMermaidInSandbox(fallbackId, source, false);
        }

        if (active) {
          setRawSvg(svg);
          setError(null);
          setIsRendering(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Invalid Mermaid diagram.');
          setIsRendering(false);
        }
      }
    });

    return () => {
      active = false;
    };
  }, [chart]);

  // Inject SVG into centered box & recalibrate viewBox from actual rendered bounds
  useEffect(() => {
    if (!rawSvg || !hostRef.current) return undefined;

    hostRef.current.innerHTML = rawSvg;
    const svgEl = hostRef.current.querySelector('svg');
    if (!svgEl) return undefined;

    const frame = window.requestAnimationFrame(() => {
      const lightboxHtml = centerAndSizeMermaidSvg(svgEl);
      setZoomSvgContent(lightboxHtml || rawSvg);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [rawSvg]);

  const handleCopySource = async (e) => {
    e.stopPropagation();
    const source = safeString(chart).trim();
    if (!source) return;
    try {
      await navigator.clipboard.writeText(source);
      setCopiedSource(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedSource(false), 2000);
    } catch (err) {
      console.error('Failed to copy Mermaid source:', err);
    }
  };

  if (error) {
    return (
      <div className="my-6 overflow-hidden rounded-2xl border border-red-900/50 bg-slate-950 shadow-md">
        <div className="flex items-center justify-between gap-2 border-b border-red-900/40 bg-red-950/35 px-4 py-2.5">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-red-400">
            Mermaid Syntax Issue
          </span>
          <button
            type="button"
            onClick={handleCopySource}
            className="text-[11px] font-bold text-red-300 hover:text-white px-2.5 py-1 rounded-lg bg-red-950/60 border border-red-800/60 transition-colors cursor-pointer"
          >
            {copiedSource ? 'Copied' : 'Copy Source'}
          </button>
        </div>
        <pre className="m-0 p-4 text-xs sm:text-[13px] font-mono leading-relaxed text-red-200/90 overflow-x-auto custom-scrollbar">
          {safeString(chart)}
        </pre>
      </div>
    );
  }

  return (
    <>
      <div className="group my-6 w-full max-w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0d1117] shadow-md">
        {/* Card Header Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#161b22] px-3.5 sm:px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" />
            <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-300 truncate">
              Mermaid Diagram
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopySource}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition-all active:scale-95 cursor-pointer ${
                copiedSource
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
              }`}
              title="Copy Mermaid source"
            >
              {copiedSource ? (
                <Icons.Check className="w-3 h-3" strokeWidth={2.8} />
              ) : (
                <Icons.Copy className="w-3 h-3" strokeWidth={2} />
              )}
              <span className="hidden sm:inline">{copiedSource ? 'Copied' : 'Source'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsZoomed(true)}
              disabled={!rawSvg}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 hover:bg-indigo-500/30 hover:text-white transition-all active:scale-95 disabled:opacity-40 cursor-pointer"
              title="Expand diagram"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.2-5.2m1.7-4.8a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0zM11 8v6m-3-3h6" />
              </svg>
              <span>Expand</span>
            </button>
          </div>
        </div>

        {/* Outer Scrollable Stage + Centered Inner Diagram Box */}
        <div
          onClick={() => rawSvg && setIsZoomed(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && rawSvg) {
              e.preventDefault();
              setIsZoomed(true);
            }
          }}
          aria-label="Mermaid diagram — click to expand"
          className="relative w-full overflow-x-auto bg-slate-950/90 p-3.5 sm:p-6 cursor-zoom-in custom-scrollbar [overflow-wrap:normal] break-normal"
        >
          <div className="min-w-full w-fit mx-auto flex items-center justify-center">
            <div className="w-full flex items-center justify-center rounded-xl border border-slate-800/90 bg-slate-900/90 p-4 sm:p-6 min-h-[150px] shadow-inner">
              {isRendering && !rawSvg ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 py-8">
                  <svg className="animate-spin h-4 w-4 text-indigo-400" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Rendering diagram...
                </div>
              ) : (
                <div
                  ref={hostRef}
                  className="w-full flex items-center justify-center [&_foreignObject]:overflow-visible [&_p]:m-0 [&_p]:leading-snug"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <LightboxModal
        isOpen={isZoomed}
        onClose={() => setIsZoomed(false)}
        title="Mermaid Diagram"
      >
        <div
          className="rounded-2xl bg-slate-900/95 border border-white/10 p-6 sm:p-8 shadow-2xl [overflow-wrap:normal] break-normal [&_foreignObject]:overflow-visible [&_p]:m-0 [&_p]:leading-snug"
          dangerouslySetInnerHTML={{ __html: zoomSvgContent || rawSvg }}
        />
      </LightboxModal>
    </>
  );
};

export const CodeBlock = ({ language, code }) => {
  const [copied, setCopied] = useState(false);
  const [wrapLines, setWrapLines] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const cleanedCode = safeString(code).replace(/\n$/, '');
  const lineCount = cleanedCode ? cleanedCode.split('\n').length : 0;
  const label = language === 'text' ? 'CODE' : language;

  const handleCopy = useCallback(async () => {
    if (!cleanedCode) return;
    try {
      await navigator.clipboard.writeText(cleanedCode);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy code:', error);
    }
  }, [cleanedCode]);

  return (
    <div className="group my-6 w-full max-w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0d1117] shadow-md">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#161b22] px-3.5 sm:px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-white/[0.07] border border-white/10 text-[10px] font-extrabold uppercase tracking-wider text-indigo-300 truncate">
            {label}
          </span>
          {lineCount > 1 && (
            <span className="hidden sm:inline text-[11px] font-mono text-slate-500 tabular-nums">
              {lineCount} lines
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setWrapLines((prev) => !prev)}
            title={wrapLines ? 'Disable line wrap' : 'Wrap long lines'}
            aria-pressed={wrapLines}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition-all active:scale-95 cursor-pointer ${
              wrapLines
                ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/35'
                : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:bg-slate-700 hover:text-slate-200'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" />
              <path d="M3 12h14a3 3 0 0 1 0 6h-4" />
              <path d="M15 16l-2 2 2 2" />
              <path d="M3 18h6" />
            </svg>
            <span className="hidden sm:inline">Wrap</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1 text-[11px] font-bold border transition-all active:scale-95 cursor-pointer ${
              copied
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
            }`}
          >
            {copied ? (
              <Icons.Check className="w-3.5 h-3.5" strokeWidth={2.8} />
            ) : (
              <Icons.Copy className="w-3.5 h-3.5" strokeWidth={2} />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      <div className="min-w-0 overflow-x-auto custom-scrollbar">
        <SyntaxHighlighter
          style={vscDarkPlus}
          language={language}
          PreTag="div"
          showLineNumbers={lineCount > 3}
          lineNumberStyle={{
            minWidth: '2.25em',
            paddingRight: '1em',
            color: '#475569',
            userSelect: 'none',
          }}
          wrapLongLines={wrapLines}
          customStyle={{
            margin: 0,
            padding: '1rem 1.25rem',
            background: 'transparent',
            fontSize: '13px',
            lineHeight: '1.6',
          }}
        >
          {cleanedCode}
        </SyntaxHighlighter>
      </div>
    </div>
  );
};

export const ImageWithFallback = ({ src, alt, title, ...props }) => {
  const [failed, setFailed] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <span className="my-6 flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-7 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
        <svg className="w-7 h-7 mb-2 text-slate-300 dark:text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <span className="font-bold">Image failed to load</span>
        {alt && <span className="mt-1 max-w-full break-words text-xs opacity-75">{alt}</span>}
      </span>
    );
  }

  return (
    <>
      <span className="my-6 flex w-full flex-col items-center">
        <span
          role="button"
          tabIndex={0}
          onClick={() => setIsZoomed(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsZoomed(true);
            }
          }}
          aria-label={`Expand image${alt ? `: ${alt}` : ''}`}
          className="group relative inline-flex max-w-full cursor-zoom-in overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-md"
        >
          <img
            className="h-auto max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
            src={src}
            alt={alt || 'Study note image'}
            title={title}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            {...props}
          />

          <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900/75 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-md border border-white/15 shadow-lg opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.2-5.2m1.7-4.8a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0zM11 8v6m-3-3h6" />
            </svg>
            <span className="hidden sm:inline">Expand</span>
          </span>
        </span>

        {alt && (
          <span className="mt-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 text-center">
            {alt}
          </span>
        )}
      </span>

      <LightboxModal
        isOpen={isZoomed}
        onClose={() => setIsZoomed(false)}
        title={alt || 'Study Note Image'}
      >
        <img
          src={src}
          alt={alt || 'Study note image'}
          className="max-w-[92vw] max-h-[82dvh] object-contain rounded-2xl shadow-2xl border border-white/10"
        />
      </LightboxModal>
    </>
  );
};