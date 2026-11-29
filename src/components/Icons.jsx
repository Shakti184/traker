import React from 'react';

const SvgBase = ({
  children,
  className = 'w-5 h-5',
  strokeWidth = 1.9,
  ...props
}) => (
  <svg
    className={`shrink-0 ${className}`}
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden={!props['aria-label']}
    focusable="false"
    {...props}
  >
    {children}
  </svg>
);

export const Icons = {
  // --------------------------------------------------------------------------
  // PHASE ICONS (Curriculum Tracks)
  // --------------------------------------------------------------------------

  // Phase 1: DSA & Coding (Balanced Code Brackets)
  Phase1: ({ className = 'w-6 h-6', strokeWidth = 1.9, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      {duotone && (
        <rect
          x="3"
          y="4.5"
          width="18"
          height="15"
          rx="3.5"
          fill="currentColor"
          fillOpacity="0.12"
          stroke="none"
        />
      )}
      <path d="M8 8.5L4.5 12 8 15.5" />
      <path d="M16 8.5L19.5 12 16 15.5" />
      <path d="M13.5 6.5l-3 11" />
    </SvgBase>
  ),

  // Phase 2: Backend (Separated Server Blades with Status LEDs)
  Phase2: ({ className = 'w-6 h-6', strokeWidth = 1.8, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <rect
        x="3"
        y="3.5"
        width="18"
        height="7"
        rx="2"
        fill="currentColor"
        fillOpacity={duotone ? '0.14' : '0'}
      />
      <rect
        x="3"
        y="13.5"
        width="18"
        height="7"
        rx="2"
        fill="currentColor"
        fillOpacity={duotone ? '0.14' : '0'}
      />
      <circle cx="7" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="7" cy="17" r="1" fill="currentColor" stroke="none" />
      <path d="M11 7h6" />
      <path d="M11 17h6" />
    </SvgBase>
  ),

  // Phase 3: Cloud (Smooth Layered Cloud Silhouette)
  Phase3: ({ className = 'w-6 h-6', strokeWidth = 1.8, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path
        d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"
        fill="currentColor"
        fillOpacity={duotone ? '0.14' : '0'}
      />
    </SvgBase>
  ),

  // Phase 4: System Design (Distributed Architecture Nodes)
  Phase4: ({ className = 'w-6 h-6', strokeWidth = 1.8, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <rect
        x="8.5"
        y="3"
        width="7"
        height="5.5"
        rx="1.5"
        fill="currentColor"
        fillOpacity={duotone ? '0.16' : '0'}
      />
      <rect
        x="2.5"
        y="15.5"
        width="7"
        height="5.5"
        rx="1.5"
        fill="currentColor"
        fillOpacity={duotone ? '0.16' : '0'}
      />
      <rect
        x="14.5"
        y="15.5"
        width="7"
        height="5.5"
        rx="1.5"
        fill="currentColor"
        fillOpacity={duotone ? '0.16' : '0'}
      />
      <path d="M12 8.5V12" />
      <path d="M6 15.5V13a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v2.5" />
    </SvgBase>
  ),

  // Phase 5: AI & GenAI (Sparkle Cluster)
  Phase5: ({ className = 'w-6 h-6', strokeWidth = 1.8, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path
        d="M10 4.5Q10 12 17.5 12Q10 12 10 19.5Q10 12 2.5 12Q10 12 10 4.5Z"
        fill="currentColor"
        fillOpacity={duotone ? '0.16' : '0'}
      />
      <path
        d="M18.5 3Q18.5 6 21.5 6Q18.5 6 18.5 9Q18.5 6 15.5 6Q18.5 6 18.5 3Z"
        fill="currentColor"
        fillOpacity={duotone ? '0.2' : '0'}
      />
      <circle cx="18.5" cy="17.5" r="1" fill="currentColor" stroke="none" />
    </SvgBase>
  ),

  // --------------------------------------------------------------------------
  // UI CONTROLS & ACTIONS
  // --------------------------------------------------------------------------

  Settings: ({ className = 'w-5 h-5', strokeWidth = 1.8, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path
        d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z"
        fill="currentColor"
        fillOpacity={duotone ? '0.12' : '0'}
      />
      <circle cx="12" cy="12" r="3" />
    </SvgBase>
  ),

  Check: ({ className = 'w-4 h-4', strokeWidth = 2.8, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </SvgBase>
  ),

  Plus: ({ className = 'w-5 h-5', strokeWidth = 2.4, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </SvgBase>
  ),

  Close: ({ className = 'w-5 h-5', strokeWidth = 2.2, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </SvgBase>
  ),

  Edit: ({ className = 'w-4 h-4', strokeWidth = 2, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path d="M12 20h9" />
      <path
        d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854Z"
        fill="currentColor"
        fillOpacity={duotone ? '0.14' : '0'}
      />
    </SvgBase>
  ),

  Trash: ({ className = 'w-4 h-4', strokeWidth = 2, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path
        d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"
        fill="currentColor"
        fillOpacity={duotone ? '0.12' : '0'}
      />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </SvgBase>
  ),

  // --------------------------------------------------------------------------
  // EXTRA WORKSPACE ICONS (Reusable across Cards & Modals)
  // --------------------------------------------------------------------------

  Book: ({ className = 'w-4 h-4', strokeWidth = 2, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path
        d="M2 6a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v14a2.5 2.5 0 0 0-2.5-2.5H2Z"
        fill="currentColor"
        fillOpacity={duotone ? '0.14' : '0'}
      />
      <path
        d="M22 6a3 3 0 0 0-3-3h-4a3 3 0 0 0-3 3v14a2.5 2.5 0 0 1 2.5-2.5H22Z"
        fill="currentColor"
        fillOpacity={duotone ? '0.14' : '0'}
      />
    </SvgBase>
  ),

  Link: ({ className = 'w-4 h-4', strokeWidth = 2.2, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </SvgBase>
  ),

  ChevronDown: ({ className = 'w-4 h-4', strokeWidth = 2.2, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path d="M6 9l6 6 6-6" />
    </SvgBase>
  ),

  ArrowRight: ({ className = 'w-4 h-4', strokeWidth = 2.2, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </SvgBase>
  ),

  Copy: ({ className = 'w-4 h-4', strokeWidth = 2, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <rect
        x="9"
        y="9"
        width="12"
        height="12"
        rx="2"
        fill="currentColor"
        fillOpacity={duotone ? '0.14' : '0'}
      />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </SvgBase>
  ),

  Database: ({ className = 'w-5 h-5', strokeWidth = 1.8, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <ellipse
        cx="12"
        cy="6"
        rx="8"
        ry="3"
        fill="currentColor"
        fillOpacity={duotone ? '0.16' : '0'}
      />
      <path d="M4 6v12c0 1.66 3.58 3 8 3s8-1.34 8-3V6" />
      <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
    </SvgBase>
  ),

  Bolt: ({ className = 'w-5 h-5', strokeWidth = 1.9, duotone = true, ...props }) => (
    <SvgBase className={className} strokeWidth={strokeWidth} {...props}>
      <path
        d="M13 2L4.5 13.5H12L11 22l8.5-11.5H12L13 2Z"
        fill="currentColor"
        fillOpacity={duotone ? '0.16' : '0'}
      />
    </SvgBase>
  ),
};