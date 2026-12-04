import React from 'react';

interface PlugFitLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const PlugFitLogo: React.FC<PlugFitLogoProps> = ({
  className = '',
  size = 'md',
}) => {
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-auto'
      : size === 'lg'
        ? 'h-11 md:h-12 w-auto'
        : 'h-9 md:h-10 w-auto';

  return (
    <svg
      viewBox="0 0 250 68"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${sizeClass} select-none ${className}`}
      aria-label="PlugFit"
    >
      <defs>
        <linearGradient id="plugfit-lime-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8BFF1A" />
          <stop offset="52%" stopColor="#6CE800" />
          <stop offset="100%" stopColor="#4DB500" />
        </linearGradient>
        <filter id="plugfit-soft-shadow" x="-10%" y="-10%" width="125%" height="130%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.2" floodColor="#000000" floodOpacity="0.28" />
        </filter>
      </defs>

      <g transform="rotate(-3 125 34)" filter="url(#plugfit-soft-shadow)">
        {/* 3D chunky street graffiti extruded shadow */}
        <text
          x="126"
          y="49"
          textAnchor="middle"
          fill="#090909"
          stroke="#090909"
          strokeWidth="12"
          strokeLinejoin="round"
          strokeLinecap="round"
          fontFamily="'Archivo', 'Space Grotesk', system-ui, sans-serif"
          fontWeight="900"
          fontStyle="italic"
          fontSize="43"
          letterSpacing="-2.2"
          transform="translate(3.5, 4)"
        >
          PLUGFIT
        </text>

        {/* Heavy outer ink outline + vibrant acid-lime body */}
        <text
          x="124"
          y="48"
          textAnchor="middle"
          fill="url(#plugfit-lime-grad)"
          stroke="#0A0A0A"
          strokeWidth="10"
          strokeLinejoin="round"
          strokeLinecap="round"
          paintOrder="stroke fill"
          fontFamily="'Archivo', 'Space Grotesk', system-ui, sans-serif"
          fontWeight="900"
          fontStyle="italic"
          fontSize="43"
          letterSpacing="-2.2"
        >
          PLUGFIT
        </text>

        {/* Glossy graffiti top highlight glints */}
        <path
          d="M36 22C42 18 52 17 58 20M86 19C91 17 98 17 104 19M138 18C145 16 154 17 159 20M195 19C201 17 209 18 214 21"
          stroke="#D7FF94"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.92"
        />

        {/* Plug prong / spark accent dot */}
        <circle cx="222" cy="18" r="3.2" fill="#8BFF1A" stroke="#0A0A0A" strokeWidth="2.2" />
        <path
          d="M27 21L21 26L25 27L20 33"
          stroke="#6CE800"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
};
