import React from 'react';

const MARQUEE_SEGMENT =
  'PLUGFIT  •  NEW DROPS  •  PLUG IN, NEVER OUT  •  ARCHIVE 01  •  LIMITED EDITION  •  JAKARTA  •  ';

export const MarqueeBar: React.FC = () => {
  const repeated = Array.from({ length: 6 }, () => MARQUEE_SEGMENT).join('');

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 h-9 bg-[#6BE600] border-t border-[#0F0F0F]/15 overflow-hidden flex items-center select-none"
      role="marquee"
      aria-label="PlugFit Archive 01 Ticker"
    >
      <div className="animate-plugfit-marquee flex items-center whitespace-nowrap">
        <span className="font-marquee font-bold text-[12px] tracking-[0.16em] uppercase text-[#0D0D0D] pr-2">
          {repeated}
        </span>
        <span
          aria-hidden="true"
          className="font-marquee font-bold text-[12px] tracking-[0.16em] uppercase text-[#0D0D0D] pr-2"
        >
          {repeated}
        </span>
      </div>
    </div>
  );
};
