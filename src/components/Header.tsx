import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { PlugFitLogo } from './PlugFitLogo';

interface HeaderProps {
  isInspecting: boolean;
  onLogoClick: () => void;
  onAboutClick: () => void;
  onContactClick: () => void;
  onCloseInspect: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isInspecting,
  onLogoClick,
  onAboutClick,
  onContactClick,
  onCloseInspect,
}) => {
  return (
    <header className="fixed top-0 left-0 right-0 z-40 px-5 md:px-12 py-5 md:py-6 grid grid-cols-3 items-center pointer-events-none">
      {/* Left: ABOUT */}
      <div className="flex justify-start">
        <button
          type="button"
          onClick={onAboutClick}
          className="pointer-events-auto text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111]/85 hover:text-[#111111] transition-colors cursor-pointer py-1.5"
        >
          ABOUT
        </button>
      </div>

      {/* Center: PlugFit Graffiti Wordmark */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onLogoClick}
          aria-label="Return to PlugFit Wardrobe Rack"
          className="pointer-events-auto cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
        >
          <PlugFitLogo size="md" />
        </button>
      </div>

      {/* Right: Smooth toggle between CONTACT and CLOSE X */}
      <div className="pointer-events-auto flex justify-end">
        <AnimatePresence mode="wait" initial={false}>
          {isInspecting ? (
            <motion.button
              key="close-inspect"
              type="button"
              onClick={onCloseInspect}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.18 }}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111] hover:opacity-70 transition-opacity cursor-pointer py-1.5"
            >
              <span>CLOSE</span>
              <X className="w-3.5 h-3.5 stroke-[2.2]" />
            </motion.button>
          ) : (
            <motion.button
              key="contact-btn"
              type="button"
              onClick={onContactClick}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.18 }}
              className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111]/85 hover:text-[#111111] transition-colors cursor-pointer py-1.5"
            >
              CONTACT
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};
