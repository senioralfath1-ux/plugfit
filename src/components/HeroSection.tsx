import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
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
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPlaying, slideIdx]);

  const slide = HERO_SLIDES[slideIdx];

  return (
    <section
      id="atas"
      aria-label="Sorotan koleksi PlugFit"
      className="w-full grid grid-cols-1 lg:grid-cols-[1fr_1.45fr] bg-[#F2F2F0]"
    >
      {/* Left Editorial Copy & Slide Controls */}
      <div className="order-2 lg:order-1 px-6 sm:px-10 lg:px-14 py-9 lg:py-12 flex flex-col justify-end gap-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-3"
          >
            <p className="font-mono-spec text-[11px] font-semibold tracking-[0.16em] text-[#111111]/65 uppercase">
              {slide.number} / 0{HERO_SLIDES.length}
            </p>
            <h1 className="font-display font-black text-5xl sm:text-6xl xl:text-[68px] leading-[0.96] tracking-[-0.04em] uppercase text-[#111111]">
              {slide.title}
            </h1>
            <p className="text-[14px] text-[#111111]/85 font-medium">
              {slide.subtitle} ·{' '}
              <span className="font-mono-spec font-bold">
                {formatPrice(slide.priceIDR, slide.priceUSD, currency)}
              </span>
            </p>

            <div className="pt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onAddSlideToCart(slide)}
                className="min-h-[48px] px-7 bg-[#111111] text-white text-[12.5px] font-semibold tracking-[0.04em] hover:bg-[#242424] transition-colors cursor-pointer"
              >
                Tambah ke tas
              </button>
              <button
                type="button"
                onClick={() => onCustomizeSlide(slide)}
                className="min-h-[48px] px-6 border border-[#111111] bg-transparent text-[#111111] text-[12.5px] font-semibold tracking-[0.04em] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
              >
                Kustomisasi
              </button>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Animated Slide Progress Bars */}
        <div className="flex items-center gap-2 pt-2">
          {HERO_SLIDES.map((s, idx) => {
            const active = idx === slideIdx;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Slide ${idx + 1}: ${s.title}`}
                aria-pressed={active}
                className="flex-1 h-8 flex items-center cursor-pointer group"
              >
                <span className="block w-full h-[3px] bg-[#CCCCCC] overflow-hidden relative">
                  {active && (
                    <motion.span
                      key={`${slideIdx}-${isPlaying}`}
                      initial={{ width: '0%' }}
                      animate={{ width: isPlaying ? '100%' : '45%' }}
                      transition={{
                        duration: isPlaying ? 4.5 : 0.2,
                        ease: 'linear',
                      }}
                      className="block h-full bg-[#111111]"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Arrow & Play/Pause Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setSlideIdx(
                (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
              )
            }
            aria-label="Slide sebelumnya"
            className="w-12 h-12 border border-[#111111] bg-white flex items-center justify-center hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)
            }
            aria-label="Slide berikutnya"
            className="w-12 h-12 border border-[#111111] bg-white flex items-center justify-center hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="h-12 px-5 border border-[#111111] bg-white text-[12px] font-semibold tracking-[0.06em] inline-flex items-center gap-2 hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Putar</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Right Full-Bleed High-Quality Editorial Model Photo (NO mockup badge) */}
      <div
        className="order-1 lg:order-2 relative h-[460px] sm:h-[580px] lg:h-[680px] overflow-hidden"
        style={{ backgroundColor: slide.bgTone }}
      >
        <AnimatePresence mode="wait">
          <motion.img
            key={slide.id}
            src={slide.image}
            alt={slide.imageAlt}
            initial={{ opacity: 0.4, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full object-cover object-top select-none"
            draggable={false}
          />
        </AnimatePresence>
      </div>
    </section>
  );
};
