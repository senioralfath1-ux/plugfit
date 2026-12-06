import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Ruler, Shuffle, RotateCcw } from 'lucide-react';
import {
  MODULAR_HEADS,
  MODULAR_SLEEVES,
  SIMULATOR_BASES,
  SIMULATOR_SIZES,
} from '../data/modular';
import { formatPrice, type Currency, type GarmentSize } from '../data/products';

export interface SimulatorPreset {
  baseId: string;
  sleeveId: string;
  headId: 'none' | 'hoodie' | 'kerah';
  headColorId: string;
  nonce: number;
}

interface ModularSimulatorProps {
  currency: Currency;
  presetTrigger?: SimulatorPreset | null;
  onOpenSizeGuide: () => void;
  onAddComboToCart: (combo: {
    key: string;
    name: string;
    colorLabel: string;
    hex: string;
    size: GarmentSize;
    priceIDR: number;
    priceUSD: number;
    image: string;
  }) => void;
}

export const ModularSimulator: React.FC<ModularSimulatorProps> = ({
  currency,
  presetTrigger,
  onOpenSizeGuide,
  onAddComboToCart,
}) => {
  const [baseId, setBaseId] = useState<string>('base-olive');
  const [sleeveId, setSleeveId] = useState<string>('yakuza');
  const [headId, setHeadId] = useState<'none' | 'hoodie' | 'kerah'>('none');
  const [headColorId, setHeadColorId] = useState<string>('cream');
  const [size, setSize] = useState<GarmentSize>('M');

  useEffect(() => {
    if (!presetTrigger) return;
    setBaseId(presetTrigger.baseId);
    setSleeveId(presetTrigger.sleeveId);
    setHeadId(presetTrigger.headId);
    setHeadColorId(presetTrigger.headColorId);
  }, [presetTrigger]);

  const activeBase =
    SIMULATOR_BASES.find((b) => b.id === baseId) ?? SIMULATOR_BASES[0];
  const activeSleeve =
    MODULAR_SLEEVES.find((s) => s.id === sleeveId) ?? MODULAR_SLEEVES[0];
  const activeHead =
    MODULAR_HEADS.find((h) => h.id === headId) ?? MODULAR_HEADS[0];

  const activeHeadColor =
    activeHead.colors.find((c) => c.id === headColorId) ??
    activeHead.colors[0] ??
    null;

  const totalIDR =
    activeBase.priceIDR + activeSleeve.priceIDR + activeHead.priceIDR;
  const totalUSD =
    activeBase.priceUSD + activeSleeve.priceUSD + activeHead.priceUSD;

  const summaryName = [
    activeBase.name,
    activeSleeve.id !== 'none' ? activeSleeve.name : null,
    activeHead.id !== 'none' && activeHeadColor
      ? `${activeHead.name} ${activeHeadColor.name}`
      : null,
  ]
    .filter(Boolean)
    .join(' + ');

  const handleHeadChange = (nextHeadId: 'none' | 'hoodie' | 'kerah') => {
    setHeadId(nextHeadId);
    const option = MODULAR_HEADS.find((h) => h.id === nextHeadId);
    if (option && option.colors.length > 0) {
      if (!option.colors.some((c) => c.id === headColorId)) {
        setHeadColorId(option.colors[0].id);
      }
    }
  };

  const handleRandomize = () => {
    const pick = <T,>(arr: T[]): T =>
      arr[Math.floor(Math.random() * arr.length)];
    const b = pick(SIMULATOR_BASES);
    const s = pick(MODULAR_SLEEVES);
    const h = pick(MODULAR_HEADS);
    setBaseId(b.id);
    setSleeveId(s.id);
    setHeadId(h.id);
    if (h.colors.length > 0) {
      setHeadColorId(pick(h.colors).id);
    }
  };

  const handleReset = () => {
    setBaseId('base-olive');
    setSleeveId('none');
    setHeadId('none');
    setHeadColorId('cream');
    setSize('M');
  };

  const handleAddCombo = () => {
    const colorParts = [
      activeSleeve.id !== 'none' ? activeSleeve.shortLabel : 'Standard',
      activeHead.id !== 'none' && activeHeadColor
        ? activeHeadColor.name
        : null,
    ]
      .filter(Boolean)
      .join(' / ');

    onAddComboToCart({
      key: `combo__${activeBase.id}__${activeSleeve.id}__${activeHead.id}__${activeHeadColor?.id ?? 'none'}__${size}`,
      name: summaryName,
      colorLabel: colorParts,
      hex: activeBase.hex,
      size,
      priceIDR: totalIDR,
      priceUSD: totalUSD,
      image: activeBase.image,
    });
  };

  return (
    <section
      id="simulator"
      aria-label="Rakit kombinasi modular PlugFit"
      className="w-full bg-[#F2F2F0] py-16 md:py-20 px-5"
    >
      <div className="max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-start">
        {/* LEFT: Live Layered High-Quality PNG Studio Canvas */}
        <div className="bg-white border border-[#111111]/10 p-4 sm:p-6 relative shadow-xs">
          <div className="relative w-full aspect-[3/4] bg-[#EDEDEB] flex items-center justify-center overflow-hidden">
            {/* Layer 1 (z-10): Hoodie Back Volume behind Tee collar */}
            <AnimatePresence>
              {activeHeadColor?.backLayer && (
                <motion.img
                  key={`back-${activeHead.id}-${activeHeadColor.id}`}
                  src={activeHeadColor.backLayer}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 w-full h-full object-contain z-10 pointer-events-none select-none"
                  style={{
                    filter: 'drop-shadow(8px 16px 18px rgba(0, 0, 0, 0.14))',
                  }}
                />
              )}
            </AnimatePresence>

            {/* Layer 2 (z-20): Detachable Sleeves plugged under short sleeves */}
            <AnimatePresence>
              {activeSleeve.overlayImage && (
                <motion.img
                  key={`sleeve-${activeSleeve.id}`}
                  src={activeSleeve.overlayImage}
                  alt={activeSleeve.name}
                  draggable={false}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 w-full h-full object-contain z-20 pointer-events-none select-none"
                  style={{
                    filter: 'drop-shadow(8px 18px 18px rgba(0, 0, 0, 0.14))',
                  }}
                />
              )}
            </AnimatePresence>

            {/* Layer 3 (z-30): Base Tee */}
            <motion.img
              key={`base-${activeBase.id}`}
              src={activeBase.image}
              alt={activeBase.name}
              draggable={false}
              initial={{ opacity: 0.7 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.22 }}
              className="absolute inset-0 w-full h-full object-contain z-30 pointer-events-none select-none"
              style={{
                filter: 'drop-shadow(10px 22px 20px rgba(0, 0, 0, 0.16))',
              }}
            />

            {/* Layer 4 (z-40): Front Collar or Hoodie Drawstring Collar Lip */}
            <AnimatePresence>
              {activeHeadColor?.frontLayer && (
                <motion.img
                  key={`front-${activeHead.id}-${activeHeadColor.id}`}
                  src={activeHeadColor.frontLayer}
                  alt={`${activeHead.name} ${activeHeadColor.name}`}
                  draggable={false}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 w-full h-full object-contain z-40 pointer-events-none select-none"
                />
              )}
            </AnimatePresence>
          </div>

          <div className="mt-3 pt-3 border-t border-[#111111]/10 flex items-center justify-between text-[11px] font-mono-spec text-[#555555]">
            <span className="truncate pr-2">
              {summaryName} ({size})
            </span>
            <span className="text-[#111111] font-bold shrink-0">
              {formatPrice(totalIDR, totalUSD, currency)}
            </span>
          </div>
        </div>

        {/* RIGHT: Modular Customizer Controls */}
        <div className="flex flex-col gap-5">
          <div>
            <h2 className="font-display font-extrabold text-[32px] md:text-[36px] tracking-[-0.02em] text-[#111111] leading-tight">
              Rakit kombinasimu
            </h2>
            <p className="mt-1 text-[13px] text-[#555555]">
              Padukan Base Tee dengan detachable Sleeve, Hoodie, atau Kerah
              secara real-time
            </p>
          </div>

          {/* 1. BASE */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111]/75">
              BASE
            </p>
            <div className="flex flex-wrap gap-2">
              {SIMULATOR_BASES.map((b) => {
                const active = b.id === baseId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBaseId(b.id)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-4 border text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#111111] border-[#111111] hover:bg-[#111111]/5'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                      style={{ backgroundColor: b.hex }}
                    />
                    <span>{b.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. SLEEVE */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111]/75">
              SLEEVE
            </p>
            <div className="flex flex-wrap gap-2">
              {MODULAR_SLEEVES.map((s) => {
                const active = s.id === sleeveId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSleeveId(s.id)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-4 border text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#111111] border-[#111111] hover:bg-[#111111]/5'
                    }`}
                  >
                    {s.id !== 'none' && (
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                        style={{ backgroundColor: s.hex }}
                      />
                    )}
                    <span>{s.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. TOP / HEAD */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111]/75">
                TOP / HEAD
              </p>
              <span className="text-[11px] text-[#555555]">
                Slot leher bersama — Hood &amp; Kerah saling menggantikan
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {MODULAR_HEADS.map((h) => {
                const active = h.id === headId;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => handleHeadChange(h.id)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-4 border text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#111111] border-[#111111] hover:bg-[#111111]/5'
                    }`}
                  >
                    {h.id === 'none' ? 'Tanpa' : h.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. WARNA HEAD (Conditional) */}
          {activeHead.colors.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111]/75">
                WARNA {activeHead.name.toUpperCase()}
              </p>
              <div className="flex flex-wrap gap-2">
                {activeHead.colors.map((c) => {
                  const active = c.id === activeHeadColor?.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setHeadColorId(c.id)}
                      aria-pressed={active}
                      className={`min-h-[44px] px-4 border text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-[#111111] border-[#111111] hover:bg-[#111111]/5'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. UKURAN */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111]/75">
                UKURAN
              </p>
              <button
                type="button"
                onClick={onOpenSizeGuide}
                className="inline-flex items-center gap-1 text-[11px] text-[#444444] hover:text-[#111111] underline underline-offset-2 cursor-pointer"
              >
                <Ruler className="w-3 h-3" />
                <span>Size Guide</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {SIMULATOR_SIZES.map((sz) => {
                const active = sz === size;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSize(sz)}
                    aria-pressed={active}
                    className={`min-h-[44px] min-w-[48px] px-3.5 border text-[13px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#111111] border-[#111111] hover:bg-[#111111]/5'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Itemized Price Breakdown */}
          <div
            aria-live="polite"
            className="border-t border-[#111111] pt-4 space-y-2 text-[14px]"
          >
            <div className="flex justify-between gap-3">
              <span className="text-[#444444]">{activeBase.name}</span>
              <span className="font-mono-spec font-medium">
                {formatPrice(activeBase.priceIDR, activeBase.priceUSD, currency)}
              </span>
            </div>
            {activeSleeve.id !== 'none' && (
              <div className="flex justify-between gap-3">
                <span className="text-[#444444]">{activeSleeve.name}</span>
                <span className="font-mono-spec font-medium">
                  {formatPrice(
                    activeSleeve.priceIDR,
                    activeSleeve.priceUSD,
                    currency
                  )}
                </span>
              </div>
            )}
            {activeHead.id !== 'none' && activeHeadColor && (
              <div className="flex justify-between gap-3">
                <span className="text-[#444444]">
                  {`${activeHead.name} ${activeHeadColor.name}`}
                </span>
                <span className="font-mono-spec font-medium">
                  {formatPrice(activeHead.priceIDR, activeHead.priceUSD, currency)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-[#111111]/15 flex justify-between items-baseline text-[24px] font-display font-extrabold">
              <span>Total</span>
              <span className="font-mono-spec">
                {formatPrice(totalIDR, totalUSD, currency)}
              </span>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleAddCombo}
              className="flex-1 min-w-[200px] min-h-[52px] px-6 bg-[#111111] text-white text-[13px] font-semibold tracking-[0.04em] hover:bg-[#242424] transition-colors cursor-pointer"
            >
              Tambah kombinasi ke tas
            </button>
            <button
              type="button"
              onClick={handleRandomize}
              className="min-h-[52px] px-5 border border-[#111111] bg-white text-[#111111] text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Acak</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[52px] px-5 border border-[#111111] bg-white text-[#111111] text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
