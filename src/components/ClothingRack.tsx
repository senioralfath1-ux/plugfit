import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Layers } from 'lucide-react';
import {
  RACK_SHOWCASE,
  formatPrice,
  type Currency,
} from '../data/products';

export type RackAngle = 'side' | 'front' | 'back';

interface ClothingRackProps {
  activeIndex: number;
  currency: Currency;
  isBlurred: boolean;
  onInspectProduct: (index: number) => void;
  onCustomizeBase: (colorwayIndex: number) => void;
  onAddRackCrossmix: () => void;
  onSeeAvailability: (index: number) => void;
}

const ANGLE_OPTIONS: { id: RackAngle; label: string }[] = [
  { id: 'side', label: 'Tampak samping' },
  { id: 'front', label: 'Tampak depan' },
  { id: 'back', label: 'Tampak belakang' },
];

/**
 * Interactive brushed-chrome studio hanger rail showcasing the single signature
 * PlugFit Olive × Yakuza Cross-Mix garment with true side-profile hanging view
 * and smooth spring side-to-front pivot on hover or tap.
 */
export const ClothingRack: React.FC<ClothingRackProps> = ({
  activeIndex,
  currency,
  isBlurred,
  onInspectProduct,
  onCustomizeBase,
  onAddRackCrossmix,
  onSeeAvailability,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState<number>(1280);
  const [pinnedView, setPinnedView] = useState<RackAngle>('side');
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [tiltDeg, setTiltDeg] = useState<number>(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setStageWidth(el.clientWidth || window.innerWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isCompact = stageWidth < 640;
  const isTablet = stageWidth >= 640 && stageWidth < 1024;

  // Identical 900x1200 geometry across side, front, and back so hook stays locked on rail
  const rackHeightPx = isCompact ? 290 : isTablet ? 360 : 410;
  const stageHitWidth = Math.round(rackHeightPx * 0.72);
  const hangerTopPx = isCompact ? 10 : 9;

  // Desktop hover smoothly pivots resting side-view garment to face front
  const displayView: RackAngle =
    pinnedView === 'side' && isHovered && !isCompact ? 'front' : pinnedView;

  const currentSrc =
    displayView === 'front'
      ? RACK_SHOWCASE.frontImage
      : displayView === 'back'
        ? RACK_SHOWCASE.backImage
        : RACK_SHOWCASE.sideImage;

  const viewLabel =
    displayView === 'front'
      ? 'Tampak Depan'
      : displayView === 'back'
        ? 'Tampak Belakang'
        : 'Tampak Samping';

  const handleGarmentMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isCompact) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const norm = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2;
    setTiltDeg(Math.max(-2.6, Math.min(2.6, norm * -2.4)));
  };

  const handleGarmentClick = () => {
    if (isCompact) {
      setPinnedView((prev) =>
        prev === 'side' ? 'front' : prev === 'front' ? 'back' : 'side'
      );
    } else {
      onInspectProduct(activeIndex);
    }
  };

  return (
    <motion.section
      id="rak"
      ref={containerRef}
      aria-label="Rak Archive 01 Modular Cross-Mix Olive x Yakuza"
      animate={{
        filter: isBlurred ? 'blur(16px)' : 'blur(0px)',
        opacity: isBlurred ? 0.36 : 1,
        scale: isBlurred ? 1.02 : 1,
      }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={`studio-wall relative w-full py-16 md:py-20 flex flex-col items-center select-none overflow-hidden border-b border-[#E8E8E8] ${
        isBlurred ? 'pointer-events-none' : ''
      }`}
    >
      {/* Section Heading */}
      <div className="px-5 text-center mb-6 md:mb-8">
        <p className="font-mono-spec text-[11px] font-semibold tracking-[0.16em] uppercase text-[#555555]">
          3D GHOST MANNEQUIN · ARCHIVE 01 SIGNATURE PIECE
        </p>
        <h2 className="mt-1 font-display font-extrabold text-[28px] md:text-[34px] tracking-[-0.02em] text-[#111111] uppercase">
          Modular Base Tee 300 GSM
        </h2>
        <p className="mt-1.5 text-[13px] text-[#555555]">
          Arahkan kursor untuk memutar dari samping ke depan — klik untuk
          inspeksi &amp; detail warna
        </p>
      </div>

      {/* Interactive Single-Garment Hanging Stage */}
      <div
        className="relative w-full"
        style={{ height: isCompact ? '338px' : isTablet ? '415px' : '466px' }}
      >
        {/* Brushed Chrome Horizontal Rail + Wall Flanges */}
        <div
          className="absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none"
          style={{
            top: isCompact ? '22px' : '24px',
            width: isCompact
              ? 'min(92vw, 360px)'
              : isTablet
                ? 'min(76vw, 560px)'
                : 'min(64vw, 680px)',
          }}
        >
          <div className="absolute -bottom-3 left-3 right-3 h-3 rounded-full bg-black/12 blur-[6px]" />
          <div className="chrome-bracket absolute -left-2 top-1/2 -translate-y-1/2 w-5 h-5 md:w-6 md:h-6 rounded-full z-20 flex items-center justify-center">
            <span className="w-2 h-2 rounded-full bg-[#3A3C40]/60" />
          </div>
          <div className="chrome-rail w-full h-[10px] md:h-[11px] rounded-full relative overflow-hidden">
            <div className="absolute inset-x-0 top-[1.5px] h-[2px] bg-white/80" />
          </div>
          <div className="chrome-bracket absolute -right-2 top-1/2 -translate-y-1/2 w-5 h-5 md:w-6 md:h-6 rounded-full z-20 flex items-center justify-center">
            <span className="w-2 h-2 rounded-full bg-[#3A3C40]/60" />
          </div>
        </div>

        {/* Single Centered Hanging Garment */}
        <div className="absolute left-1/2 top-0 h-full" style={{ width: 0 }}>
          <motion.div
            role="button"
            tabIndex={0}
            aria-label={`${RACK_SHOWCASE.title} (${viewLabel}) — ${
              isCompact ? 'ketuk untuk ganti sudut' : 'klik untuk inspeksi'
            }`}
            onMouseEnter={() => {
              if (!isCompact) setIsHovered(true);
            }}
            onMouseMove={handleGarmentMouseMove}
            onMouseLeave={() => {
              setIsHovered(false);
              setTiltDeg(0);
            }}
            onClick={handleGarmentClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleGarmentClick();
              }
            }}
            initial={false}
            animate={{
              x: -stageHitWidth / 2,
              scale: isHovered ? 1.02 : 1,
              rotate: tiltDeg,
            }}
            transition={{
              scale: { type: 'spring', stiffness: 280, damping: 26 },
              rotate: { type: 'spring', stiffness: 220, damping: 18 },
            }}
            style={{
              top: `${hangerTopPx}px`,
              width: `${stageHitWidth}px`,
              height: `${rackHeightPx}px`,
              zIndex: 30,
              transformOrigin: 'top center',
              perspective: 1000,
            }}
            className="absolute cursor-pointer focus:outline-none group flex justify-center"
          >
            <motion.img
              key={displayView}
              src={currentSrc}
              alt={`${RACK_SHOWCASE.title} (${viewLabel})`}
              draggable={false}
              initial={{
                opacity: 0.72,
                rotateY: displayView === 'side' ? 18 : -18,
              }}
              animate={{ opacity: 1, rotateY: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-auto max-w-none object-contain select-none pointer-events-none"
              style={{
                filter:
                  displayView === 'side'
                    ? 'drop-shadow(8px 20px 16px rgba(0, 0, 0, 0.14))'
                    : 'drop-shadow(10px 24px 20px rgba(0, 0, 0, 0.17))',
              }}
            />
          </motion.div>
        </div>
      </div>

      {/* Signature Garment Info */}
      <div className="relative w-full flex flex-col items-center px-4 mt-1 text-center">
        <p className="font-semibold text-[14px] text-[#111111]">
          {RACK_SHOWCASE.title}
        </p>
        <p className="text-[12px] text-[#666666] mt-0.5 max-w-md">
          {RACK_SHOWCASE.subtitle}
        </p>
        <p className="font-mono-spec text-[13px] text-[#333333] mt-1">
          {formatPrice(
            RACK_SHOWCASE.priceIDR,
            RACK_SHOWCASE.priceUSD,
            currency
          )}
        </p>
      </div>

      {/* 3-Angle View Switcher */}
      <div className="mt-4 px-4 flex flex-wrap items-center justify-center gap-2 z-30">
        {ANGLE_OPTIONS.map((opt) => {
          const active = displayView === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setPinnedView(opt.id);
                if (opt.id === 'side') setIsHovered(false);
              }}
              aria-pressed={active}
              className={`min-h-[42px] px-4 rounded-full border text-[12.5px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-[#111111]/25 hover:border-[#111111]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Working Action Controls */}
      <div className="mt-4 px-4 flex flex-wrap items-center justify-center gap-2.5 z-30">
        <button
          type="button"
          onClick={() => onInspectProduct(activeIndex)}
          className="min-h-[44px] px-6 rounded-full border border-[#111111] bg-white text-[#111111] text-[13px] font-medium hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
        >
          Inspeksi &amp; warna
        </button>

        <button
          type="button"
          onClick={() => onCustomizeBase(0)}
          className="min-h-[44px] px-6 rounded-full border border-[#111111]/25 bg-white/80 text-[#111111] text-[13px] font-medium hover:border-[#111111] hover:bg-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Rakit di Simulator</span>
        </button>

        <button
          type="button"
          onClick={onAddRackCrossmix}
          className="min-h-[44px] px-6 rounded-full bg-[#111111] text-white text-[13px] font-medium hover:bg-[#262626] transition-colors cursor-pointer"
        >
          Tambah ke tas
        </button>
      </div>

      <button
        type="button"
        onClick={() => onSeeAvailability(activeIndex)}
        className="mt-3.5 inline-flex items-center gap-1 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111]/70 hover:text-[#111111] border-b border-transparent hover:border-[#111111] pb-0.5 transition-all cursor-pointer"
      >
        <span>LIHAT KETERSEDIAAN</span>
        <ArrowUpRight className="w-3.5 h-3.5" />
      </button>
    </motion.section>
  );
};
