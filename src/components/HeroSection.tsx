import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { HERO_SLIDES, type HeroSlide } from '../data/modular';
import { formatPrice, type Currency } from '../data/products';

interface HeroSectionProps {
  currency: Currency;
  onAddSlideToCart: (slide: HeroSlide) => void;
  onCustomizeSlide: (slide: HeroSlide) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  currency,
  onAddSlideToCart,
  onCustomizeSlide,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused, slideIdx]);

  const slide = HERO_SLIDES[slideIdx];
  const isPlaying = !isPaused;

  return (
    <section
      id="atas"
      aria-label="Sorotan koleksi PlugFit"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full h-[76svh] min-h-[540px] max-h-[820px] lg:h-[calc(100svh-57px)] overflow-hidden bg-[#141414]"
    >
      {/* Full-Bleed Lookbook Photography (1 portrait on mobile, 2-photo edge-to-edge spread on desktop) */}
      <div className="absolute inset-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0.45, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.45 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full grid grid-cols-1 md:grid-cols-2"
          >
            <img
              src={slide.image}
              alt={slide.imageAlt}
              className="w-full h-full min-h-0 object-cover object-[50%_12%] select-none"
              draggable={false}
            />
            {slide.secondaryImage && (
              <img
                src={slide.secondaryImage}
                alt={slide.secondaryImageAlt ?? slide.imageAlt}
                className="hidden md:block w-full h-full min-h-0 object-cover object-[50%_12%] select-none"
                draggable={false}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Cinematic Scrim Overlay */}
      <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/78 via-black/32 to-black/10 pointer-events-none" />

      {/* Integrated Bottom Editorial Copy & Slide Controls */}
      <div className="absolute inset-x-0 bottom-0 z-20 px-6 sm:px-10 lg:px-14 pb-8 sm:pb-10 lg:pb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-2.5 max-w-2xl"
          >
            <p className="font-mono-spec text-[11px] font-semibold tracking-[0.16em] text-white/75 uppercase">
              {slide.number} / 0{HERO_SLIDES.length}
            </p>
            <h1 className="font-display font-black text-5xl sm:text-6xl lg:text-[72px] leading-[0.94] tracking-[-0.04em] uppercase text-white">
              {slide.title}
            </h1>
            <p className="text-[14px] text-white/90 font-medium">
              {slide.subtitle} ·{' '}
              <span className="font-mono-spec font-bold text-white">
                {formatPrice(slide.priceIDR, slide.priceUSD, currency)}
              </span>
            </p>

            <div className="pt-2.5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onAddSlideToCart(slide)}
                className="min-h-[46px] px-7 bg-white text-[#111111] text-[12.5px] font-semibold tracking-[0.04em] hover:bg-[#ECECE9] transition-colors cursor-pointer"
              >
                Tambah ke tas
              </button>
              <button
                type="button"
                onClick={() => onCustomizeSlide(slide)}
                className="min-h-[46px] px-6 border border-white/75 bg-black/25 backdrop-blur-sm text-white text-[12.5px] font-semibold tracking-[0.04em] hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
              >
                Kustomisasi
              </button>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Minimalist Progress Segments & Prev/Next Arrows */}
        <div className="flex items-center gap-3.5 self-start md:self-end">
          <div className="w-40 sm:w-48 flex items-center gap-2">
            {HERO_SLIDES.map((s, idx) => {
              const active = idx === slideIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Slide ${idx + 1}: ${s.title}`}
                  aria-pressed={active}
                  className="flex-1 h-8 flex items-center cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white/80"
                >
                  <span className="block w-full h-[2.5px] bg-white/35 overflow-hidden relative">
                    {active && (
                      <motion.span
                        key={`${slideIdx}-${isPlaying}`}
                        initial={{ width: '0%' }}
                        animate={{ width: isPlaying ? '100%' : '45%' }}
                        transition={{
                          duration: isPlaying ? 4.5 : 0.2,
                          ease: 'linear',
                        }}
                        className="block h-full bg-white"
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setSlideIdx(
                  (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
                )
              }
              aria-label="Slide sebelumnya"
              className="w-9 h-9 rounded-full border border-white/35 bg-black/25 backdrop-blur-sm text-white flex items-center justify-center hover:bg-white hover:text-[#111111] transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white/80"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)
              }
              aria-label="Slide berikutnya"
              className="w-9 h-9 rounded-full border border-white/35 bg-black/25 backdrop-blur-sm text-white flex items-center justify-center hover:bg-white hover:text-[#111111] transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white/80"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
