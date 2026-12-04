import React from 'react';
import { motion } from 'framer-motion';
import type { Colorway } from '../data/products';

interface HangTagsProps {
  colorways: Colorway[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

export const HangTags: React.FC<HangTagsProps> = ({
  colorways,
  activeIndex,
  onSelect,
}) => {
  if (colorways.length <= 1) return null;

  // Staggered string drop heights matching the editorial hanging tags in the reference
  const stringHeights = [34, 52, 70, 84];

  return (
    <div
      className="flex items-start gap-2.5 md:gap-3.5 select-none pointer-events-auto"
      aria-label="Garment Colorway Tags"
    >
      {colorways.map((cw, idx) => {
        const isActive = idx === activeIndex;
        const stringH = stringHeights[idx % stringHeights.length];
        const isLightTag =
          cw.hex.toLowerCase() === '#eae8e3' ||
          cw.hex.toLowerCase() === '#eeede8' ||
          cw.hex.toLowerCase() === '#e5a2b4' ||
          cw.hex.toLowerCase() === '#e8dc1e' ||
          cw.hex.toLowerCase() === '#dce821' ||
          cw.hex.toLowerCase() === '#c7bca9';

        return (
          <motion.button
            key={cw.id}
            type="button"
            onClick={() => onSelect(idx)}
            onMouseEnter={() => onSelect(idx)}
            initial={{ opacity: 0, y: -12 }}
            animate={{
              opacity: 1,
              y: 0,
              rotate: isActive ? 0 : idx % 2 === 0 ? -1.2 : 1.2,
              scale: isActive ? 1.05 : 1,
            }}
            whileHover={{
              rotate: idx % 2 === 0 ? 4 : -4,
              scale: 1.07,
            }}
            transition={{
              type: 'spring',
              stiffness: 240,
              damping: 18,
              delay: idx * 0.04,
            }}
            style={{ transformOrigin: 'top center' }}
            className="flex flex-col items-center cursor-pointer group focus:outline-none"
            title={`Switch colourway to ${cw.name}`}
            aria-label={`Select ${cw.name} colourway`}
            aria-pressed={isActive}
          >
            {/* Hanging thread anchor dot & string */}
            <span className="w-1 h-1 rounded-full bg-[#111111]/45" />
            <span
              className="w-[1px] bg-[#1A1A1A]/55 transition-colors group-hover:bg-[#111111]"
              style={{ height: `${stringH}px` }}
            />

            {/* Beveled physical apparel hang tag */}
            <div
              className={`relative w-[26px] md:w-[30px] h-[82px] md:h-[92px] flex flex-col items-center justify-between pt-2 pb-2.5 transition-shadow duration-200 ${
                isActive
                  ? 'shadow-[0_10px_20px_rgba(0,0,0,0.22)]'
                  : 'shadow-[0_6px_12px_rgba(0,0,0,0.14)] group-hover:shadow-[0_10px_18px_rgba(0,0,0,0.2)]'
              }`}
              style={{
                backgroundColor: cw.hex,
                clipPath:
                  'polygon(24% 0%, 76% 0%, 100% 13%, 100% 100%, 0% 100%, 0% 13%)',
                boxShadow: isLightTag
                  ? 'inset 0 0 0 1px rgba(15,15,15,0.16)'
                  : 'inset 0 0 0 1px rgba(255,255,255,0.12)',
              }}
            >
              {/* Punched eyelet ring */}
              <span
                className="w-2 h-2 rounded-full border shrink-0"
                style={{
                  backgroundColor: '#EAEAE7',
                  borderColor: isLightTag
                    ? 'rgba(17,17,17,0.35)'
                    : 'rgba(255,255,255,0.3)',
                }}
              />

              {/* Rotated vertical editorial label */}
              <span
                className="font-mono-spec font-semibold text-[8px] md:text-[8.5px] tracking-[0.18em] uppercase leading-none my-auto"
                style={{
                  color: cw.textHex,
                  writingMode: 'vertical-rl',
                  transform: 'rotate(180deg)',
                }}
              >
                {cw.shortLabel}
              </span>

              {/* Active indicator micro-bar */}
              <span
                className={`w-2.5 h-[2px] rounded-full transition-opacity duration-200 ${
                  isActive ? 'opacity-95' : 'opacity-0 group-hover:opacity-45'
                }`}
                style={{ backgroundColor: cw.textHex }}
              />
            </div>
          </motion.button>
        );
      })}
    </div>
  );
};
