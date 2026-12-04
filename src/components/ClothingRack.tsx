import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
  const [tiltDeg, setTiltDeg] = useState<number>(0);

  const product = products[activeIndex] ?? products[0];
  const safeColorIdx = Math.min(colorwayIndex, product.colorways.length - 1);
  const activeColorway = product.colorways[safeColorIdx];
  const activeImgSrc =
    rackSide === 'back' ? activeColorway.backImage : activeColorway.frontImage;

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    setTiltDeg(Math.max(-5, Math.min(5, -relX * 8)));
  };

  return (
    <motion.section
      id="rak"
      aria-label="Showcase 3D Studio Base Tee 300 GSM PlugFit"
      animate={{
        filter: isBlurred ? 'blur(12px)' : 'blur(0px)',
        opacity: isBlurred ? 0.35 : 1,
        scale: isBlurred ? 0.985 : 1,
      }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full py-14 md:py-20 px-5 flex flex-col items-center bg-[#F7F7F5] border-b border-[#E8E8E8]"
    >
      {/* Top Studio Eyebrow */}
      <div className="text-center max-w-xl mb-6">
        <p className="font-mono-spec text-[11px] font-semibold tracking-[0.16em] uppercase text-[#555555]">
          3D GHOST MANNEQUIN · ARCHIVE 01 CANVAS
        </p>
        <h2 className="mt-1 font-display font-extrabold text-[28px] sm:text-[34px] tracking-[-0.02em] text-[#111111] uppercase">
          Modular Base Tee 300 GSM
        </h2>
        <p className="mt-1 text-[13px] text-[#555555]">
          Port kancing jepret matte gunmetal di lingkar dalam leher &amp; ujung
          lengan — polos siap rakit tanpa gantungan.
        </p>
      </div>

      {/* Zero-Hanger Centered 3D Studio Stage */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onInspectProduct(activeIndex)}
        onMouseMove={handleStageMouseMove}
        onMouseLeave={() => setTiltDeg(0)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onInspectProduct(activeIndex);
          }
        }}
        aria-label={`${product.name} (${activeColorway.name}) — klik untuk inspeksi detail`}
        className="w-full max-w-[460px] bg-[#EDEDEB] border border-[#111111]/10 p-5 sm:p-7 relative flex items-center justify-center aspect-[3/4] cursor-pointer group select-none overflow-hidden shadow-xs"
        style={{ perspective: 900 }}
      >
        <span className="absolute top-3.5 left-4 font-mono-spec text-[10px] font-semibold tracking-[0.14em] uppercase text-[#111111]/55">
          {rackSide === 'back' ? 'TAMPAK BELAKANG' : 'TAMPAK DEPAN'}
        </span>
        <span className="absolute top-3.5 right-4 font-mono-spec text-[10px] font-semibold tracking-[0.14em] uppercase text-[#111111]/65 bg-white/80 px-2 py-0.5 border border-[#111111]/10">
          {activeColorway.shortLabel}
        </span>

        <AnimatePresence mode="wait">
          <motion.img
            key={`${activeColorway.id}-${rackSide}`}
            src={activeImgSrc}
            alt={`${product.name} ${activeColorway.name}${
              rackSide === 'back' ? ' tampak belakang' : ' tampak depan'
            }`}
            draggable={false}
            initial={{ opacity: 0.45, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1, rotateY: tiltDeg }}
            exit={{ opacity: 0.4, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full object-contain pointer-events-none select-none"
            style={{
              filter: 'drop-shadow(10px 24px 20px rgba(0, 0, 0, 0.16))',
            }}
          />
        </AnimatePresence>

        <span className="absolute bottom-3.5 right-4 opacity-0 group-hover:opacity-100 transition-opacity font-mono-spec text-[10px] tracking-[0.12em] uppercase bg-[#111111] text-white px-2.5 py-1">
          Klik untuk inspeksi ↗
        </span>
      </div>

      {/* 4 Interactive Colorway Swatch Pills */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {product.colorways.map((cw, idx) => {
          const active = idx === safeColorIdx;
          return (
            <button
              key={cw.id}
              type="button"
              onClick={() => onSelectColorway(idx)}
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

      {/* Active Colorway Name & Price */}
      <div className="mt-4 text-center">
        <p className="font-semibold text-[14px] text-[#111111]">
          {product.name} — {activeColorway.name}
        </p>
        <p className="font-mono-spec text-[13px] text-[#444444] mt-0.5">
          {formatPrice(product.priceIDR, product.priceUSD, currency)}
        </p>
      </div>

      {/* Action Controls */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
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
          className="min-h-[44px] px-6 rounded-full border border-[#111111]/25 bg-white text-[#111111] text-[13px] font-medium hover:border-[#111111] transition-colors cursor-pointer"
        >
          Inspeksi &amp; detail
        </button>

        <button
          type="button"
          onClick={() => onCustomizeBase(safeColorIdx)}
          className="min-h-[44px] px-6 rounded-full border border-[#111111]/25 bg-white text-[#111111] text-[13px] font-medium hover:border-[#111111] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
        className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111]/70 hover:text-[#111111] border-b border-transparent hover:border-[#111111] pb-0.5 transition-all cursor-pointer"
      >
        <span>LIHAT KETERSEDIAAN</span>
        <ArrowUpRight className="w-3.5 h-3.5" />
      </button>
    </motion.section>
  );
};
