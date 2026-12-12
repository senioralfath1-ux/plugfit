import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Layers } from 'lucide-react';
import {
  RACK_SHOWCASES,
  formatPrice,
  type Currency,
  type RackShowcaseItem,
} from '../data/products';

interface ClothingRackProps {
  activeIndex: number;
  currency: Currency;
  isBlurred: boolean;
  onInspectProduct: (index: number, colorwayIdx?: number) => void;
  onCustomizeRackItem: (item: RackShowcaseItem) => void;
  onAddRackItem: (item: RackShowcaseItem) => void;
}

/**
 * Interactive brushed-chrome studio hanger rail showcasing 5 curated PlugFit
 * Modular combinations (Base + Sleeve + Hood mixes) with smooth spring sliding,
 * true 3D side-profile hanging views, and front/back inspection flip.
 */
export const ClothingRack: React.FC<ClothingRackProps> = ({
  activeIndex,
  currency,
  isBlurred,
  onInspectProduct,
  onCustomizeRackItem,
  onAddRackItem,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState<number>(1280);
  // Start on middle item (#2: Black ×Hood Cream) for symmetrical 2-left / 1-center / 2-right layout
  const [activeRackIndex, setActiveRackIndex] = useState<number>(2);
  const [rackSide, setRackSide] = useState<'front' | 'back'>('front');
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

  const items = RACK_SHOWCASES;
  const safeRackIdx = Math.max(0, Math.min(activeRackIndex, items.length - 1));
  const activeItem = items[safeRackIdx];

  const isCompact = stageWidth < 640;
  const isTablet = stageWidth >= 640 && stageWidth < 1024;

  // Identical 900x1200 hook & hem geometry across all 5 outfits so hooks stay locked on chrome rail
  const rackHeightPx = isCompact ? 240 : isTablet ? 360 : 432;
  const frontHitWidth = Math.round(rackHeightPx * 0.72);
  // Slimmer hanging side-profile footprint so flanking outfits hang closely like real shirts on a rail
  const sideHitWidth = Math.round(rackHeightPx * 0.35);
  const activeClearance = isCompact ? 98 : isTablet ? 174 : 218;
  const sideStep = isCompact ? 42 : isTablet ? 80 : 104;
  const hangerTopPx = isCompact ? 10 : 9;

  const computeOffsetX = (idx: number): number => {
    const diff = idx - safeRackIdx;
    if (diff === 0) return 0;
    const sign = diff > 0 ? 1 : -1;
    const steps = Math.abs(diff);
    return sign * (activeClearance + (steps - 1) * sideStep);
  };

  const leftSpan = computeOffsetX(0);
  const rightSpan = computeOffsetX(items.length - 1);
  const idealCenterShift = -(leftSpan + rightSpan) / 2;
  const clusterBias = isCompact
    ? idealCenterShift
    : Math.max(-90, Math.min(90, idealCenterShift * 0.55));

  const activeX = computeOffsetX(safeRackIdx) + clusterBias;
  const clampedCaptionX = Math.max(
    -(stageWidth * 0.25),
    Math.min(stageWidth * 0.25, activeX)
  );

  const handleGarmentMouseMove = (
    e: React.MouseEvent<HTMLDivElement>,
    isActive: boolean
  ) => {
    if (!isActive || isCompact) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const norm = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2;
    setTiltDeg(Math.max(-2.6, Math.min(2.6, norm * -2.4)));
  };

  const handleSlotClick = (idx: number) => {
    if (idx === safeRackIdx) {
      onInspectProduct(activeIndex, activeItem.productColorwayIndex);
    } else {
      setTiltDeg(0);
      setActiveRackIndex(idx);
    }
  };

  return (
    <motion.section
      id="rak"
      ref={containerRef}
      aria-label="Rak Archive 01 Katalog Kombinasi Modular PlugFit"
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
      <div className="px-5 text-center mb-5 md:mb-7">
        <p className="font-mono-spec text-[10px] font-semibold tracking-[0.18em] uppercase text-[#555555] mb-1.5">
          RAK GANTUNG STUDIO · NATURAL HANGING DRAPE
        </p>
        <h2 className="font-display font-extrabold text-[28px] md:text-[34px] tracking-[-0.02em] text-[#111111] uppercase">
          Rak Kombinasi Modular
        </h2>
        <p className="mt-1 text-[13px] text-[#555555]">
          Arahkan kursor atau ketuk baju —klik item tengah untuk inspeksi
        </p>
      </div>

      {/* Interactive 5-Garment Hanging Stage */}
      <div
        className="relative w-full"
        style={{ height: isCompact ? '294px' : isTablet ? '424px' : '492px' }}
      >
        {/* Brushed Chrome Horizontal Rail + Wall Flanges */}
        <div
          className="absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none"
          style={{
            top: isCompact ? '22px' : '24px',
            width: isCompact
              ? 'min(94vw, 410px)'
              : isTablet
                ? 'min(92vw, 760px)'
                : 'min(88vw, 1080px)',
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

        {/* 5 Hanging Garments Seated on Chrome Rail */}
        <div className="absolute left-1/2 top-0 h-full" style={{ width: 0 }}>
          {items.map((item, idx) => {
            const isActive = idx === safeRackIdx;
            const distance = Math.abs(idx - safeRackIdx);
            const xOffset = computeOffsetX(idx) + clusterBias;
            const hitWidth = isActive ? frontHitWidth : sideHitWidth;

            const imgSrc = isActive
              ? rackSide === 'back'
                ? item.backImage
                : item.frontImage
              : item.sideImage;

            return (
              <motion.div
                key={item.id}
                role="button"
                tabIndex={0}
                aria-label={`${item.title}${
                  isActive ? ' —klik untuk inspeksi' : ' —pilih untuk tampil depan'
                }`}
                aria-pressed={isActive}
                onMouseEnter={() => {
                  if (!isCompact && idx !== safeRackIdx) {
                    setTiltDeg(0);
                    setActiveRackIndex(idx);
                  }
                }}
                onMouseMove={(e) => handleGarmentMouseMove(e, isActive)}
                onMouseLeave={() => {
                  if (isActive) setTiltDeg(0);
                }}
                onClick={() => handleSlotClick(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSlotClick(idx);
                  }
                }}
                initial={false}
                animate={{
                  x: xOffset - hitWidth / 2,
                  scale: isActive ? 1.02 : Math.max(0.9, 0.96 - distance * 0.015),
                  rotate: isActive ? tiltDeg : 0,
                  opacity: isActive ? 1 : 0.95,
                }}
                transition={{
                  x: { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 },
                  scale: { type: 'spring', stiffness: 280, damping: 26 },
                  rotate: { type: 'spring', stiffness: 220, damping: 18 },
                }}
                style={{
                  top: `${hangerTopPx}px`,
                  width: `${hitWidth}px`,
                  height: `${rackHeightPx}px`,
                  zIndex: isActive ? 30 : 20 - distance,
                  transformOrigin: 'center top',
                  perspective: 1200,
                }}
                className="absolute cursor-pointer focus:outline-none group flex justify-center"
              >
                <motion.img
                  key={isActive ? `active-${item.id}-${rackSide}` : `side-${item.id}`}
                  src={imgSrc}
                  alt={`${item.title}${
                    isActive
                      ? rackSide === 'back'
                        ? ' (Tampak Belakang)'
                        : ' (Tampak Depan)'
                      : ' (Tampak Samping)'
                  }`}
                  draggable={false}
                  initial={{ opacity: 0.78, rotateY: isActive ? -10 : 10 }}
                  animate={{ opacity: 1, rotateY: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full w-auto max-w-none object-contain select-none pointer-events-none"
                  style={{
                    transformOrigin: 'center top',
                    filter: isActive
                      ? 'drop-shadow(10px 18px 18px rgba(0, 0, 0, 0.14))'
                      : 'drop-shadow(6px 12px 12px rgba(0, 0, 0, 0.10))',
                  }}
                />
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Active Garment Info Tracking Caption */}
      <div className="relative w-full flex flex-col items-center px-4 mt-1">
        <motion.div
          animate={{ x: isCompact ? 0 : clampedCaptionX }}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          className="text-center"
        >
          <p className="font-semibold text-[14px] text-[#111111]">
            {activeItem.title}
          </p>
          <p className="font-mono-spec text-[13px] text-[#333333] mt-0.5">
            {formatPrice(activeItem.priceIDR, activeItem.priceUSD, currency)}
          </p>
        </motion.div>
      </div>

      {/* Minimalist 5-Dot Pager */}
      <div
        className="mt-3 px-4 flex items-center justify-center gap-2 z-30"
        role="group"
        aria-label="Pilih kombinasi pada rak"
      >
        {items.map((item, idx) => {
          const active = idx === safeRackIdx;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTiltDeg(0);
                setActiveRackIndex(idx);
              }}
              aria-label={`Pilih ${item.shortLabel}`}
              aria-pressed={active}
              className="min-h-[28px] px-1 flex items-center justify-center cursor-pointer group"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-200 ${
                  active
                    ? 'w-6 bg-[#111111]'
                    : 'w-1.5 bg-[#111111]/25 group-hover:bg-[#111111]/55'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Single Compact Action Row */}
      <div className="mt-3 px-3 sm:px-4 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 z-30">
        <button
          type="button"
          onClick={() =>
            setRackSide((prev) => (prev === 'front' ? 'back' : 'front'))
          }
          className="min-h-[40px] sm:min-h-[42px] px-3.5 sm:px-5 rounded-full border border-[#111111]/25 bg-white/80 text-[#111111] text-[12px] sm:text-[13px] font-medium hover:border-[#111111] hover:bg-white transition-colors cursor-pointer"
        >
          {rackSide === 'back' ? (
            <>
              <span className="sm:hidden">Depan</span>
              <span className="hidden sm:inline">Lihat depan</span>
            </>
          ) : (
            <>
              <span className="sm:hidden">Belakang</span>
              <span className="hidden sm:inline">Lihat belakang</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onCustomizeRackItem(activeItem)}
          className="min-h-[40px] sm:min-h-[42px] px-3.5 sm:px-5 rounded-full border border-[#111111] bg-white text-[#111111] text-[12px] sm:text-[13px] font-medium hover:bg-[#111111] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5" />
          <span className="sm:hidden">Simulator</span>
          <span className="hidden sm:inline">Rakit di Simulator</span>
        </button>

        <button
          type="button"
          onClick={() => onAddRackItem(activeItem)}
          className="min-h-[40px] sm:min-h-[42px] px-4 sm:px-6 rounded-full bg-[#111111] text-white text-[12px] sm:text-[13px] font-medium hover:bg-[#262626] transition-colors cursor-pointer"
        >
          Tambah ke tas
        </button>
      </div>
    </motion.section>
  );
};
