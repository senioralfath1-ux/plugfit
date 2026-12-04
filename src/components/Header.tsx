import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { Currency } from '../data/products';
import { PlugFitLogo } from './PlugFitLogo';

interface HeaderProps {
  isInspecting: boolean;
  cartCount: number;
  currency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  onLogoClick: () => void;
  onOpenCart: () => void;
  onOpenAbout: () => void;
  onOpenContact: () => void;
  onOpenOrders: () => void;
  onCloseInspect: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isInspecting,
  cartCount,
  currency,
  onCurrencyChange,
  onLogoClick,
  onOpenCart,
  onOpenAbout,
  onOpenContact,
  onOpenOrders,
  onCloseInspect,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const navigateToSection = (id: string) => {
    setMenuOpen(false);
    if (isInspecting) onCloseInspect();
    window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  };

  return (
    <header className="sticky top-0 left-0 right-0 z-40 bg-white/94 backdrop-blur-md border-b border-[#E8E8E8] select-none">
      <div className="px-4 sm:px-6 md:px-10 py-2.5 grid grid-cols-3 items-center">
        {/* Left: MENU / TUTUP */}
        <div className="flex items-center gap-4 justify-start">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111] hover:opacity-65 transition-opacity cursor-pointer py-2"
          >
            {menuOpen ? 'TUTUP' : 'MENU'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenAbout();
            }}
            className="hidden md:inline-block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111]/65 hover:text-[#111111] transition-colors cursor-pointer py-2"
          >
            ABOUT
          </button>
        </div>

        {/* Center: PlugFit Graffiti Wordmark */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onLogoClick();
            }}
            aria-label="Kembali ke atas PlugFit"
            className="cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
          >
            <PlugFitLogo size="md" />
          </button>
        </div>

        {/* Right: Currency toggle + TAS / CLOSE */}
        <div className="flex items-center justify-end gap-3 md:gap-4">
          {isInspecting ? (
            <button
              type="button"
              onClick={onCloseInspect}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111] hover:opacity-70 transition-opacity cursor-pointer py-2"
            >
              <span>CLOSE</span>
              <X className="w-3.5 h-3.5 stroke-[2.2]" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  onCurrencyChange(currency === 'IDR' ? 'USD' : 'IDR')
                }
                aria-label="Toggle currency IDR or USD"
                className="text-[10.5px] font-mono-spec font-semibold tracking-[0.1em] px-2 py-1 border border-[#111111]/18 hover:border-[#111111] transition-colors cursor-pointer"
              >
                {currency}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenCart();
                }}
                aria-label={`Buka tas belanja (${cartCount} item)`}
                className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111] hover:opacity-65 transition-opacity cursor-pointer py-2 whitespace-nowrap"
              >
                TAS ({cartCount})
              </button>
            </>
          )}
        </div>
      </div>

      {/* Expandable Editorial Nav Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            aria-label="Navigasi PlugFit"
            className="overflow-hidden border-t border-[#E8E8E8] bg-white"
          >
            <div className="px-5 md:px-10 py-3.5 flex flex-wrap items-center gap-x-7 gap-y-2 text-[11.5px] font-semibold tracking-[0.13em] uppercase text-[#111111]">
              <button
                type="button"
                onClick={() => navigateToSection('rak')}
                className="py-1.5 hover:text-[#4E9F00] transition-colors cursor-pointer"
              >
                SHOWCASE BASE
              </button>
              <button
                type="button"
                onClick={() => navigateToSection('lini')}
                className="py-1.5 hover:text-[#4E9F00] transition-colors cursor-pointer"
              >
                LINI PRODUK
              </button>
              <button
                type="button"
                onClick={() => navigateToSection('simulator')}
                className="py-1.5 hover:text-[#4E9F00] transition-colors cursor-pointer"
              >
                SIMULATOR
              </button>
              <button
                type="button"
                onClick={() => navigateToSection('cara-kerja')}
                className="py-1.5 hover:text-[#4E9F00] transition-colors cursor-pointer"
              >
                CARA KERJA
              </button>
              <button
                type="button"
                onClick={() => navigateToSection('info')}
                className="py-1.5 hover:text-[#4E9F00] transition-colors cursor-pointer"
              >
                INFO
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenOrders();
                }}
                className="py-1.5 text-[#111111]/70 hover:text-[#111111] transition-colors cursor-pointer"
              >
                ORDERS
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenAbout();
                }}
                className="py-1.5 text-[#111111]/70 hover:text-[#111111] transition-colors cursor-pointer"
              >
                ABOUT
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenContact();
                }}
                className="py-1.5 text-[#111111]/70 hover:text-[#111111] transition-colors cursor-pointer"
              >
                CONTACT
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
