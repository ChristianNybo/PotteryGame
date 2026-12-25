const props = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  className: 'size-6 shrink-0',
} as const;

export const CloseIcon = () => (
  <svg {...props} strokeWidth={2.8}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

/** A finger on the wall of a pot. */
export const ShapeIcon = () => (
  <svg {...props}>
    <path d="M4 4c3 4 3 12 1 16h8c-2-4-2-12 1-16M20 9v8M17.500 11.500 20 9l2.500 2.500" />
  </svg>
);

/** A finger and a thumb on each side of a wall. */
export const PinchIcon = () => (
  <svg {...props}>
    <path d="M12 3v18M3 12h5M21 12h-5M6 9.500 8.500 12 6 14.500M18 9.500 15.500 12l2.500 2.500" />
  </svg>
);

export const OutIcon = () => (
  <svg {...props}>
    <path d="M6 3c0 5 6 5 6 9s-6 4-6 9M15 12h6M18.500 9.500 21 12l-2.500 2.500" />
  </svg>
);

export const PressIcon = () => (
  <svg {...props}>
    <path d="M12 3c0 5-6 5-6 9s6 4 6 9M21 12h-9M14.500 9.500 12 12l2.500 2.500" />
  </svg>
);

export const SpinIcon = () => (
  <svg {...props}>
    <path d="M20 12a8 3.500 0 1 1-4-3M20 4v5h-5M4 17c3 4 13 4 16 0" />
  </svg>
);

export const SmoothIcon = () => (
  <svg {...props}>
    <path d="M3 8c3-4 6 4 9 0s6 4 9 0M3 14h18M3 19h18" />
  </svg>
);

/** A pot cut in half. */
export const CutawayIcon = () => (
  <svg {...props}>
    <path d="M12 3v18M12 5H7c1 4-2 5-2 9s2 6 4 6h3M15 5h2c-1 4 2 5 2 9s-2 6-4 6" strokeDasharray="none" />
  </svg>
);

export const ShelfIcon = () => (
  <svg {...props}>
    <path d="M3 11h18M3 20h18M6 11V6h4v5M14 11V4h4v7M7 20v-4h5v4" />
  </svg>
);

export const ClayIcon = () => (
  <svg {...props}>
    <path d="M4 18c0-6 3-11 8-11s8 5 8 11zM2 18h20M9 11c1-1 2-1.500 3-1.500" />
  </svg>
);

export const BackIcon = () => (
  <svg {...props}>
    <path d="M10 5 3 12l7 7M3 12h18" />
  </svg>
);

export const MoonIcon = () => (
  <svg {...props}>
    <path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z" />
  </svg>
);

export const KilnIcon = () => (
  <svg {...props}>
    <path d="M5 21V9c0-7 14-7 14 0v12zM3 21h18M12 11c.500 2 3 3 3 5a3 3 0 0 1-6 0c0-1.500 1-2 1.300-3 1 0 1.700-1 1.700-2z" />
  </svg>
);

export const BrushIcon = () => (
  <svg {...props}>
    <path d="M20 3 10.500 12.500M8 13c-3 0-3 3-5 5 4 2 9 1 9-2 0-2-2-3-4-3z" />
  </svg>
);

/** A block of plaster in two halves, with a pot between them. */
export const MouldIcon = () => (
  <svg {...props}>
    <path d="M10 4H3v16h7M14 4h7v16h-7M10 4c0 4-3 4-3 8s3 4 3 8M14 4c0 4 3 4 3 8s-3 4-3 8" />
  </svg>
);

export const CoinIcon = () => (
  <svg {...props}>
    <circle cx="12" cy="12" r="8.500" />
    <path d="M12 7v10M14.500 9.500c-1-1.300-5-1.300-5 .800 0 2.200 5 1.200 5 3.500 0 2.200-4 2.200-5 .700" />
  </svg>
);
