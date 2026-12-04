import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { Product } from '../data/products';

interface ClothingRackProps {
  products: Product[];
  activeIndex: number;
  isBlurred: boolean;
  onActiveIndexChange: (index: number) => void;
  onInspectProduct: (index: number) => void;
  onSeeAvailability: (index: number) => void;
}

export const ClothingRack: React.FC<ClothingRackProps> = ({
  products,
  activeIndex,
  isBlurred,
  onActiveIndexChange,
  onInspectProduct,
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

  const isCompact = stageWidth < 640;
  const isTablet = stageWidth >= 640 && stageWidth < 1024;

  // Identical physical garment height for both 900x1200 front & 480x1200 side cutouts
  const rackHeightPx = isCompact ? 265 : isTablet ? 350 : 405;
  const frontWidth = Math.round(rackHeightPx * 0.75);
  const sideWidth = Math.round(rackHeightPx * 0.4);
  const sideStep = isCompact ? 26 : isTablet ? 54 : 68;
  const activeClearance = isCompact ? 82 : isTablet ? 132 : 164;

  // Compute physical x offset along the brushed chrome rail so neighboring garments slide aside
  const computeOffsetX = (index: number): number => {
    const diff = index - activeIndex;
    if (diff === 0) return 0;
    const sign = diff > 0 ? 1 : -1;
    const steps = Math.abs(diff);
    return sign * (activeClearance + (steps - 1) * sideStep);
  };

  // Keep 7-garment rack centered smoothly inside chrome rail bounds across desktop & mobile
  const activeProduct = products[activeIndex];
  const leftSpan = computeOffsetX(0);
  const rightSpan = computeOffsetX(products.length - 1);
  const idealCenterShift = -(leftSpan + rightSpan) / 2;
  const clusterBias = isCompact
    ? idealCenterShift
    : Math.max(-75, Math.min(75, idealCenterShift * 0.45));

  const activeX = computeOffsetX(activeIndex) + clusterBias;
  const clampedCaptionX = Math.max(
    -(stageWidth * 0.3),
    Math.min(stageWidth * 0.3, activeX)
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

  const handleSlotClick = (index: number) => {
    if (index === activeIndex) {
      onInspectProduct(index);
    } else if (isCompact) {
      // On mobile/touch first tap swings the piece forward cleanly
      onActiveIndexChange(index);
    } else {
      onActiveIndexChange(index);
      onInspectProduct(index);
    }
  };

  return (
    <motion.section
      ref={containerRef}
      aria-label="PlugFit Archive 01 Interactive Clothing Rack"
      animate={{
        filter: isBlurred ? 'blur(16px)' : 'blur(0px)',
        opacity: isBlurred ? 0.36 : 1,
        scale: isBlurred ? 1.03 : 1,
      }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      className={`relative w-full min-h-screen flex flex-col items-center justify-between pt-20 pb-14 select-none overflow-hidden ${
        isBlurred ? 'pointer-events-none' : ''
      }`}
    >
      {/* Main Studio Hanging Stage */}
      <div className="relative w-full flex-1 flex flex-col items-center justify-center">
        <div
          className="relative w-full"
          style={{ height: isCompact ? '430px' : isTablet ? '490px' : '530px' }}
        >
          {/* Brushed Chrome Horizontal Rail + Mounting Wall Brackets */}
          <div
            className="absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none"
            style={{
              top: isCompact ? '38px' : '40px',
              width: isCompact
                ? 'min(92vw, 420px)'
                : isTablet
                  ? 'min(88vw, 760px)'
                  : 'min(82vw, 1040px)',
            }}
          >
            {/* Subtle soft ambient shadow cast by rail onto studio wall */}
            <div className="absolute -bottom-3 left-3 right-3 h-3 rounded-full bg-black/12 blur-[6px]" />

            {/* Left chrome wall flange */}
            <div className="chrome-bracket absolute -left-2 top-1/2 -translate-y-1/2 w-5 h-5 md:w-6 md:h-6 rounded-full z-20 flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-[#3A3C40]/60" />
            </div>

            {/* Cylindrical brushed metal bar */}
            <div className="chrome-rail w-full h-[10px] md:h-[11px] rounded-full relative overflow-hidden">
              <div className="absolute inset-x-0 top-[1.5px] h-[2px] bg-white/80" />
            </div>

            {/* Right chrome wall flange */}
            <div className="chrome-bracket absolute -right-2 top-1/2 -translate-y-1/2 w-5 h-5 md:w-6 md:h-6 rounded-full z-20 flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-[#3A3C40]/60" />
            </div>
          </div>

          {/* 7 Hanging Garments Seated on Chrome Rail */}
          <div
            className="absolute left-1/2 top-0 h-full"
            style={{ width: 0 }}
          >
            {products.map((product, idx) => {
              const isActive = idx === activeIndex;
              const xOffset = computeOffsetX(idx) + clusterBias;
              const distance = Math.abs(idx - activeIndex);

              // Align top hanger hook apex cleanly over the chrome bar at top ~38-40px
              const hangerTopPx = isCompact ? 26 : 24;
              const itemHeight = Math.round(rackHeightPx * product.rackScale);
              const hitWidth = isActive
                ? Math.round(frontWidth * 0.84)
                : Math.round(sideWidth * 0.56);

              return (
                <motion.div
                  key={product.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${product.name} — click to inspect`}
                  aria-pressed={isActive}
                  onMouseEnter={() => {
                    if (!isCompact) {
                      setTiltDeg(0);
                      onActiveIndexChange(idx);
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
                  {/* Studio wall drop-shadow layer + clean garment cutout */}
                  <motion.img
                    key={isActive ? 'front' : 'side'}
                    src={
                      isActive
                        ? product.colorways[0].frontImage
                        : product.sideImage
                    }
                    alt={product.name}
                    draggable={false}
                    initial={{ opacity: 0.65, rotateY: isActive ? -14 : 10 }}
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

        {/* Tracking Active Garment Label & Mobile Tap Cue */}
        <div className="relative w-full flex flex-col items-center mt-1 md:mt-2 px-4">
          <motion.div
            animate={{ x: isCompact ? 0 : clampedCaptionX }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className="text-center"
          >
            <p className="text-[11px] md:text-[12px] font-medium tracking-[0.04em] text-[#111111]/85">
              {activeProduct.rackShortName}
            </p>
            <button
              type="button"
              onClick={() => onInspectProduct(activeIndex)}
              className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#111111]/55 hover:text-[#111111] transition-colors cursor-pointer md:hidden"
            >
              TAP AGAIN TO INSPECT ↗
            </button>
          </motion.div>
        </div>

        {/* Bottom Primary CTA Pill */}
        <div className="mt-5 md:mt-6 z-30">
          <button
            type="button"
            onClick={() => onSeeAvailability(activeIndex)}
            className="px-7 py-2.5 rounded-full border border-[#111111]/20 bg-white/55 backdrop-blur-sm text-[11px] font-semibold tracking-[0.12em] uppercase text-[#111111] hover:bg-[#111111] hover:text-white hover:border-[#111111] transition-all duration-200 cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.05)]"
          >
            SEE AVAILABILITY
          </button>
        </div>
      </div>
    </motion.section>
  );
};
