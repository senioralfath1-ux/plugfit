import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Layers } from 'lucide-react';
import { formatPrice, type Currency, type Product } from '../data/products';

interface ClothingRackProps {
  products: Product[];
  activeIndex: number;
  colorwayIndex: number;
  rackSide: 'front' | 'back';
  currency: Currency;
  isBlurred: boolean;
  onSelectColorway: (index: number) => void;
  onToggleRackSide: () => void;
  onInspectProduct: (index: number) => void;
  onCustomizeBase: (colorwayIndex: number) => void;
  onAddActiveToCart: (index: number) => void;
  onSeeAvailability: (index: number) => void;
}

/**
 * Interactive brushed-chrome studio hanger rail showcasing the 4 colorways
 * of PlugFit Modular Base Tee 300 GSM with spring slide & side-to-front spin.
 */
export const ClothingRack: React.FC<ClothingRackProps> = ({
  products,
  activeIndex,
  colorwayIndex,
  rackSide,
  currency,
  isBlurred,
  onSelectColorway,
  onToggleRackSide,
  onInspectProduct,
  onCustomizeBase,
  onAddActiveToCart,
  onSeeAvailability,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState<number>(1280);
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

  const product = products[activeIndex] ?? products[0];
  const colorways = product.colorways;
  const safeColorIdx = Math.max(0, Math.min(colorwayIndex, colorways.length - 1));
  const activeColorway = colorways[safeColorIdx];

  const isCompact = stageWidth < 640;
  const isTablet = stageWidth >= 640 && stageWidth < 1024;

  // Identical physical garment height across rack-*-front/back (900x1200) and rack-*-side (480x1200)
  const rackHeightPx = isCompact ? 265 : isTablet ? 345 : 398;
  const frontWidth = Math.round(rackHeightPx * 0.75);
  const sideWidth = Math.round(rackHeightPx * 0.4);
  const sideStep = isCompact ? 34 : isTablet ? 64 : 76;
  const activeClearance = isCompact ? 88 : isTablet ? 140 : 168;
  const hangerTopPx = isCompact ? 10 : 9;

  const computeOffsetX = (idx: number): number => {
    const diff = idx - safeColorIdx;
    if (diff === 0) return 0;
    const sign = diff > 0 ? 1 : -1;
    const steps = Math.abs(diff);
    return sign * (activeClearance + (steps - 1) * sideStep);
  };

  const leftSpan = computeOffsetX(0);
  const rightSpan = computeOffsetX(colorways.length - 1);
  const idealCenterShift = -(leftSpan + rightSpan) / 2;
  const clusterBias = isCompact
    ? idealCenterShift
    : Math.max(-75, Math.min(75, idealCenterShift * 0.45));

  const activeX = computeOffsetX(safeColorIdx) + clusterBias;
  const clampedCaptionX = Math.max(
    -(stageWidth * 0.28),
    Math.min(stageWidth * 0.28, activeX)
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
    if (idx === safeColorIdx) {
      onInspectProduct(activeIndex);
    } else {
      setTiltDeg(0);
      onSelectColorway(idx);
    }
  };

  return (
    <motion.section
      id="rak"
      ref={containerRef}
      aria-label="Rak Archive 01 Modular Base Tee 300 GSM"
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
          3D GHOST MANNEQUIN · ARCHIVE 01 CANVAS
        </p>
        <h2 className="mt-1 font-display font-extrabold text-[28px] md:text-[34px] tracking-[-0.02em] text-[#111111] uppercase">
          Modular Base Tee 300 GSM
        </h2>
        <p className="mt-1.5 text-[13px] text-[#555555]">
          Arahkan kursor atau ketuk colorway di rak gantungan — klik item aktif
          untuk inspeksi &amp; detail
        </p>
      </div>

      {/* Interactive Hanging Stage */}
      <div
        className="relative w-full"
        style={{ height: isCompact ? '320px' : isTablet ? '410px' : '455px' }}
      >
        {/* Brushed Chrome Horizontal Rail + Wall Flanges */}
        <div
          className="absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none"
          style={{
            top: isCompact ? '22px' : '24px',
            width: isCompact
              ? 'min(94vw, 420px)'
              : isTablet
                ? 'min(90vw, 720px)'
                : 'min(82vw, 900px)',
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

        {/* 4 Colorway Garments Hanging on Walnut Hangers */}
        <div className="absolute left-1/2 top-0 h-full" style={{ width: 0 }}>
          {colorways.map((cw, idx) => {
            const isActive = idx === safeColorIdx;
            const xOffset = computeOffsetX(idx) + clusterBias;
            const distance = Math.abs(idx - safeColorIdx);

            const itemHeight = Math.round(rackHeightPx * product.rackScale);
            const hitWidth = isActive
              ? Math.round(frontWidth * 0.84)
              : Math.round(sideWidth * 0.56);

            const imgSrc = isActive
              ? rackSide === 'back'
                ? cw.rackBackImage
                : cw.rackFrontImage
              : cw.rackSideImage;

            return (
              <motion.div
                key={cw.id}
                role="button"
                tabIndex={0}
                aria-label={`${product.name} ${cw.name}${isActive ? ' — klik untuk inspeksi' : ''}`}
                aria-pressed={isActive}
                onMouseEnter={() => {
                  if (!isCompact && idx !== safeColorIdx) {
                    setTiltDeg(0);
                    onSelectColorway(idx);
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
                  scale: isActive ? 1.02 : 0.96 - distance * 0.01,
                  rotate: isActive ? tiltDeg : 0,
                  opacity: isActive ? 1 : 0.94,
                }}
                transition={{
                  x: { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 },
                  scale: { type: 'spring', stiffness: 280, damping: 26 },
                  rotate: { type: 'spring', stiffness: 220, damping: 18 },
                }}
                style={{
                  top: `${hangerTopPx}px`,
                  width: `${hitWidth}px`,
                  height: `${itemHeight}px`,
                  zIndex: isActive ? 30 : 20 - distance,
                  transformOrigin: 'top center',
                  perspective: 900,
                }}
                className="absolute cursor-pointer focus:outline-none group flex justify-center"
              >
                <motion.img
                  key={isActive ? `active-${cw.id}-${rackSide}` : `side-${cw.id}`}
                  src={imgSrc}
                  alt={`${product.name} ${cw.name}${
                    isActive && rackSide === 'back' ? ' (Tampak Belakang)' : ''
                  }`}
                  draggable={false}
                  initial={{ opacity: 0.72, rotateY: isActive ? -14 : 10 }}
                  animate={{ opacity: 1, rotateY: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full w-auto max-w-none object-contain select-none pointer-events-none"
                  style={{
                    filter: isActive
                      ? 'drop-shadow(10px 24px 20px rgba(0, 0, 0, 0.17))'
                      : 'drop-shadow(6px 14px 12px rgba(0, 0, 0, 0.12))',
                  }}
                />
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Active Colorway Info Tracking Caption */}
      <div className="relative w-full flex flex-col items-center px-4 mt-1">
        <motion.div
          animate={{ x: isCompact ? 0 : clampedCaptionX }}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          className="text-center"
        >
          <p className="font-semibold text-[14px] text-[#111111]">
            {product.name} — {activeColorway.name}
          </p>
          <p className="font-mono-spec text-[13px] text-[#444444] mt-0.5">
            {formatPrice(product.priceIDR, product.priceUSD, currency)}
          </p>
        </motion.div>
      </div>

      {/* Compact Colorway Pill Selectors */}
      <div className="mt-4 px-4 flex flex-wrap items-center justify-center gap-2 z-30">
        {colorways.map((cw, idx) => {
          const active = idx === safeColorIdx;
          return (
            <button
              key={cw.id}
              type="button"
              onClick={() => {
                setTiltDeg(0);
                onSelectColorway(idx);
              }}
              aria-pressed={active}
              className={`min-h-[42px] px-4 rounded-full border text-[12.5px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-[#111111]/25 hover:border-[#111111]'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: cw.hex }}
              />
              <span>{cw.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Action Controls: Lihat Belakang / Lihat Depan, Inspeksi & Warna, Rakit di Simulator, Tambah ke tas */}
      <div className="mt-4 px-4 flex flex-wrap items-center justify-center gap-2.5 z-30">
        <button
          type="button"
          onClick={onToggleRackSide}
          className="min-h-[44px] px-6 rounded-full border border-[#111111] bg-white text-[#111111] text-[13px] font-medium hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
        >
          {rackSide === 'back' ? 'Lihat depan' : 'Lihat belakang'}
        </button>

        <button
          type="button"
          onClick={() => onInspectProduct(activeIndex)}
          className="min-h-[44px] px-6 rounded-full border border-[#111111]/25 bg-white/80 text-[#111111] text-[13px] font-medium hover:border-[#111111] hover:bg-white transition-colors cursor-pointer"
        >
          Inspeksi &amp; warna
        </button>

        <button
          type="button"
          onClick={() => onCustomizeBase(safeColorIdx)}
          className="min-h-[44px] px-6 rounded-full border border-[#111111]/25 bg-white/80 text-[#111111] text-[13px] font-medium hover:border-[#111111] hover:bg-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Rakit di Simulator</span>
        </button>

        <button
          type="button"
          onClick={() => onAddActiveToCart(activeIndex)}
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
