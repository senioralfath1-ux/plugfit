import React from 'react';

interface PlugFitLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'dark' | 'light';
}

export const PlugFitLogo: React.FC<PlugFitLogoProps> = ({
  className = '',
  size = 'md',
  tone = 'dark',
}) => {
  const sizeClass =
    size === 'sm'
      ? 'h-6 md:h-7 w-auto'
      : size === 'lg'
        ? 'h-10 md:h-11 w-auto'
        : 'h-7 md:h-8 w-auto';

  const fillColor = tone === 'light' ? '#FFFFFF' : '#0A0A0A';

  return (
    <svg
      viewBox="0 0 180 50"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${sizeClass} select-none ${className}`}
      aria-label="PlugFit"
    >
      <text
        x="90"
        y="36"
        textAnchor="middle"
        fill={fillColor}
        fontFamily="'Archivo', 'Space Grotesk', system-ui, sans-serif"
        fontWeight="900"
        fontSize="40"
        letterSpacing="-1.2"
      >
        PlugFit
      </text>
    </svg>
  );
};
