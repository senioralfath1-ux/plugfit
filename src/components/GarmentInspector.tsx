import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Product } from '../data/products';
import { HangTags } from './HangTags';

interface GarmentInspectorProps {
  product: Product;
  colorwayIndex: number;
  side: 'front' | 'back';
  showProductNav?: boolean;
  onColorwayChange: (index: number) => void;
  onSideChange: (side: 'front' | 'back') => void;
  onPrevProduct: () => void;
  onNextProduct: () => void;
  onClose: () => void;
  onSeeAvailability: () => void;
}

export const GarmentInspector: React.FC<GarmentInspectorProps> = ({
  product,
  colorwayIndex,
  side,
  showProductNav = true,
  onColorwayChange,
  onSideChange,
  onPrevProduct,
  onNextProduct,
  onClose,
  onSeeAvailability,
}) => {
  const safeColorIdx = Math.min(colorwayIndex, product.colorways.length - 1);
  const activeColorway = product.colorways[safeColorIdx];
  const currentSrc =
    side === 'front' ? activeColorway.frontImage : activeColorway.backImage;

  const [underlaySrc, setUnderlaySrc] = useState<string | null>(null);
  const [wipeCounter, setWipeCounter] = useState<number>(0);

  // Reset underlay when switching products or flipping FRONT <-> BACK
  useEffect(() => {
    setUnderlaySrc(null);
  }, [product.id, side]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && showProductNav) {
        e.preventDefault();
        onPrevProduct();
      } else if (e.key === 'ArrowRight' && showProductNav) {
        e.preventDefault();
        onNextProduct();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key.toLowerCase() === 'f') {
        onSideChange('front');
      } else if (e.key.toLowerCase() === 'b') {
        onSideChange('back');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showProductNav, onPrevProduct, onNextProduct, onClose, onSideChange]);

  const handleSelectColorway = (nextIdx: number) => {
    if (nextIdx === safeColorIdx) return;
    setUnderlaySrc(currentSrc);
    setWipeCounter((c) => c + 1);
    onColorwayChange(nextIdx);
  };

  return (
    <motion.div
      key="garment-inspector-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28 }}
      className="fixed inset-0 z-30 flex flex-col items-center justify-center pt-16 pb-12 px-4 pointer-events-none select-none"
      role="dialog"
      aria-label={`Inspecting ${product.name}`}
    >
      {/* Prev / Next Product Arrows (hidden when catalog focuses on 1 garment) */}
      {showProductNav && (
        <>
          <button
            type="button"
            onClick={onPrevProduct}
            aria-label="Previous garment"
            className="pointer-events-auto fixed left-4 md:left-10 top-1/2 -translate-y-1/2 z-40 w-10 h-10 md:w-11 md:h-11 rounded-full border border-[#111111]/20 bg-white/55 backdrop-blur-sm flex items-center justify-center text-[#111111] hover:bg-[#111111] hover:text-white hover:border-[#111111] transition-all duration-200 cursor-pointer shadow-sm"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.8]" />
          </button>

          <button
            type="button"
            onClick={onNextProduct}
            aria-label="Next garment"
            className="pointer-events-auto fixed right-4 md:right-10 top-1/2 -translate-y-1/2 z-40 w-10 h-10 md:w-11 md:h-11 rounded-full border border-[#111111]/20 bg-white/55 backdrop-blur-sm flex items-center justify-center text-[#111111] hover:bg-[#111111] hover:text-white hover:border-[#111111] transition-all duration-200 cursor-pointer shadow-sm"
          >
            <ArrowRight className="w-4 h-4 stroke-[1.8]" />
          </button>
        </>
      )}

      {/* Main Garment Showcase + Physical Hang-Tags */}
      <div className="relative flex flex-col items-center justify-center w-full max-w-4xl">
        <div className="relative flex items-start justify-center">
          {/* Hero Garment Frame */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${product.id}-${side}`}
              initial={{ opacity: 0, rotateY: side === 'back' ? 14 : -14, scale: 0.96 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, rotateY: side === 'back' ? -14 : 14, scale: 0.97 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              style={{ perspective: 1000 }}
              className="relative h-[48vh] md:h-[56vh] max-h-[530px] aspect-[3/4] flex items-center justify-center pointer-events-auto"
            >
              {/* Underlay Image for Smooth Vertical Color Wipe */}
              {underlaySrc && (
                <img
                  src={underlaySrc}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  style={{
                    filter: 'drop-shadow(12px 26px 24px rgba(0, 0, 0, 0.19))',
                  }}
                />
              )}

              {/* Active Image with Top-to-Bottom Vertical Wipe on Colorway Switch */}
              <motion.img
                key={`${product.id}-${side}-${activeColorway.id}-${wipeCounter}`}
                src={currentSrc}
                alt={`${product.name} — ${activeColorway.name} (${side})`}
                draggable={false}
                initial={
                  underlaySrc
                    ? { clipPath: 'inset(0% 0% 100% 0%)' }
                    : { clipPath: 'inset(0% 0% 0% 0%)' }
                }
                animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
                transition={{
                  duration: 0.58,
                  ease: [0.65, 0, 0.35, 1],
                }}
                className="relative w-full h-full object-contain pointer-events-none"
                style={{
                  filter: 'drop-shadow(12px 26px 24px rgba(0, 0, 0, 0.19))',
                }}
              />
            </motion.div>
          </AnimatePresence>

          {/* Hanging Colorway Tags positioned cleanly off the garment's right shoulder */}
          {product.colorways.length > 1 && (
            <div className="absolute left-[calc(100%-10px)] sm:left-[calc(100%+8px)] top-[8%] z-40">
              <HangTags
                colorways={product.colorways}
                activeIndex={safeColorIdx}
                onSelect={handleSelectColorway}
              />
            </div>
          )}
        </div>

        {/* Title, FRONT / BACK Pill Toggle, and SEE AVAILABILITY Link */}
        <motion.div
          key={product.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mt-3 md:mt-4 flex flex-col items-center text-center pointer-events-auto"
        >
          <h1 className="font-display font-extrabold text-[17px] md:text-[22px] tracking-[0.06em] uppercase text-[#0F0F0F]">
            {product.name}
          </h1>

          {/* Active Colourway Subtitle */}
          <p className="mt-0.5 font-mono-spec text-[10px] tracking-[0.18em] uppercase text-[#111111]/55">
            {activeColorway.name}
          </p>

          {/* FRONT | BACK Segmented Toggle */}
          <div className="mt-3 inline-flex items-center p-1 rounded-full border border-[#111111]/18 bg-white/70 backdrop-blur-sm shadow-xs">
            {(['front', 'back'] as const).map((viewSide) => {
              const active = side === viewSide;
              return (
                <button
                  key={viewSide}
                  type="button"
                  onClick={() => onSideChange(viewSide)}
                  className={`relative px-4 py-1.5 rounded-full text-[10px] font-bold tracking-[0.15em] uppercase transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-[#111111]/70 hover:text-[#111111]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="inspector-side-toggle"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#111111]"
                    />
                  )}
                  <span className="relative z-10">{viewSide}</span>
                </button>
              );
            })}
          </div>

          {/* SEE AVAILABILITY ↗ Action */}
          <button
            type="button"
            onClick={onSeeAvailability}
            className="mt-3.5 inline-flex items-center gap-1 text-[10.5px] font-semibold tracking-[0.16em] uppercase text-[#111111]/75 hover:text-[#111111] border-b border-transparent hover:border-[#111111] pb-0.5 transition-all cursor-pointer"
          >
            <span>SEE AVAILABILITY</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
};
