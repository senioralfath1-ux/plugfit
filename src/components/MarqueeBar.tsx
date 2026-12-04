import React from 'react';

interface MarqueeBarProps {
  variant?: 'inline-dark' | 'fixed-lime';
}

const DARK_TEXT =
  'LIMITED OFFER!  ✦  PLUG IN, NEVER OUT  ✦  MODULAR ARCHIVE 01  ✦  NEW DROP  ✦  JAKARTA  ✦  ';
const LIME_TEXT =
  'PLUGFIT  •  NEW DROPS  •  PLUG IN, NEVER OUT  •  ARCHIVE 01  •  LIMITED EDITION  •  JAKARTA  •  ';

export const MarqueeBar: React.FC<MarqueeBarProps> = ({
  variant = 'inline-dark',
}) => {
  if (variant === 'fixed-lime') {
    const repeatedLime = Array.from({ length: 6 }, () => LIME_TEXT).join('');
    return (
      <div
        className="fixed bottom-0 left-0 right-0 z-40 h-9 bg-[#6BE600] border-t border-[#0F0F0F]/15 overflow-hidden flex items-center select-none"
        role="marquee"
        aria-label="PlugFit Archive 01 Ticker"
      >
        <div className="animate-plugfit-marquee flex items-center whitespace-nowrap">
          <span className="font-marquee font-bold text-[12px] tracking-[0.16em] uppercase text-[#0D0D0D] pr-2">
            {repeatedLime}
          </span>
          <span
            aria-hidden="true"
            className="font-marquee font-bold text-[12px] tracking-[0.16em] uppercase text-[#0D0D0D] pr-2"
          >
            {repeatedLime}
          </span>
        </div>
      </div>
    );
  }

  const repeatedDark = Array.from({ length: 6 }, () => DARK_TEXT).join('');

  return (
    <div
      className="w-full bg-[#111111] text-white py-3.5 overflow-hidden flex items-center select-none border-y border-black"
      role="marquee"
      aria-label="Limited offer. Plug in, never out."
    >
      <div className="animate-plugfit-marquee flex items-center whitespace-nowrap">
        <span className="font-display font-extrabold text-sm sm:text-base md:text-lg tracking-[0.09em] uppercase pr-2">
          {repeatedDark.split('✦').map((chunk, idx, arr) => (
            <React.Fragment key={idx}>
              {chunk}
              {idx < arr.length - 1 && (
                <span className="text-[#6BE600]">✦</span>
              )}
            </React.Fragment>
          ))}
        </span>
        <span
          aria-hidden="true"
          className="font-display font-extrabold text-sm sm:text-base md:text-lg tracking-[0.09em] uppercase pr-2"
        >
          {repeatedDark.split('✦').map((chunk, idx, arr) => (
            <React.Fragment key={idx}>
              {chunk}
              {idx < arr.length - 1 && (
                <span className="text-[#6BE600]">✦</span>
              )}
            </React.Fragment>
          ))}
        </span>
      </div>
    </div>
  );
};
