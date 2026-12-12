import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Ruler, Shuffle, RotateCcw } from 'lucide-react';
import {
  MODULAR_HEADS,
  MODULAR_SLEEVES,
  SIMULATOR_BASES,
  SIMULATOR_SIZES,
} from '../data/modular';
import {
  getComboAsset,
  getSim3dLayerAssets,
  preloadComboViews,
  preloadSim3dViews,
  toComboSlugs,
  type ComboView,
} from '../lib/comboAssets';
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
  const [view, setView] = useState<ComboView>('front');
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [loadedUrls, setLoadedUrls] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!presetTrigger) return;
    setBaseId(presetTrigger.baseId);
    setSleeveId(presetTrigger.sleeveId);
    setHeadId(presetTrigger.headId);
    setHeadColorId(presetTrigger.headColorId);
  }, [presetTrigger]);

  const markUrlFailed = (url: string) => {
    setFailedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const markUrlLoaded = (url: string) => {
    setLoadedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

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

  const comboSlugs = toComboSlugs(
    activeBase.id,
    activeSleeve.id,
    activeHead.id,
    activeHeadColor?.id ?? headColorId
  );
  const comboAsset = getComboAsset(
    comboSlugs.base,
    comboSlugs.sleeve,
    comboSlugs.top,
    view
  );
  const frontComboAsset = getComboAsset(
    comboSlugs.base,
    comboSlugs.sleeve,
    comboSlugs.top,
    'front'
  );

  // Tier 1: Pre-rendered flattened combo WebP (900x1125)
  const usePreRendered =
    comboAsset.isPreRendered && !failedUrls[comboAsset.url];

  // Tier 2: Live 3-angle sim3d WebP layer compositor (900x1125)
  const sim3dLayers = getSim3dLayerAssets(
    comboSlugs.base,
    comboSlugs.sleeve,
    comboSlugs.top,
    view
  );
  const useSim3d =
    !usePreRendered &&
    sim3dLayers.length > 0 &&
    sim3dLayers.every((layer) => !failedUrls[layer.url]);

  const allSim3dLoaded =
    useSim3d && sim3dLayers.every((layer) => Boolean(loadedUrls[layer.url]));

  useEffect(() => {
    preloadComboViews(comboSlugs.base, comboSlugs.sleeve, comboSlugs.top);
  }, [comboSlugs.base, comboSlugs.sleeve, comboSlugs.top]);

  useEffect(() => {
    if (allSim3dLoaded) {
      preloadSim3dViews(comboSlugs.base, comboSlugs.sleeve, comboSlugs.top);
    }
  }, [allSim3dLoaded, comboSlugs.base, comboSlugs.sleeve, comboSlugs.top]);

  const activeHeadPriceIDR =
    activeHead.id === 'none'
      ? 0
      : (activeHeadColor?.priceIDR ?? activeHead.priceIDR);
  const activeHeadPriceUSD =
    activeHead.id === 'none'
      ? 0
      : (activeHeadColor?.priceUSD ?? activeHead.priceUSD);

  const totalIDR =
    activeBase.priceIDR + activeSleeve.priceIDR + activeHeadPriceIDR;
  const totalUSD =
    activeBase.priceUSD + activeSleeve.priceUSD + activeHeadPriceUSD;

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
      image:
        frontComboAsset.isPreRendered && !failedUrls[frontComboAsset.url]
          ? frontComboAsset.url
          : activeBase.image,
    });
  };

  const VIEW_OPTIONS: { id: ComboView; label: string }[] = [
    { id: 'front', label: 'Depan' },
    { id: 'side', label: 'Samping' },
    { id: 'back', label: 'Belakang' },
  ];

  const isLegacySleeveMissing =
    Boolean(activeSleeve.overlayImage) &&
    Boolean(failedUrls[activeSleeve.overlayImage!]);
  const isLegacyFrontHeadMissing =
    Boolean(activeHeadColor?.frontLayer) &&
    Boolean(failedUrls[activeHeadColor!.frontLayer!]);

  return (
    <section
      id="simulator"
      aria-label="Rakit kombinasi modular PlugFit"
      className="w-full bg-[#F2F2F0] py-16 md:py-20 px-5"
    >
      <div className="max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-start">
        {/* LEFT: Volumetric 3D Ghost Mannequin Stage (Tier 1 combos -> Tier 2 sim3d -> Tier 3 2D PNG) */}
        <div className="bg-white border border-[#111111]/10 p-4 sm:p-6 relative shadow-xs">
          <div className="mb-3 flex items-center justify-between text-[10px] font-mono-spec tracking-[0.16em] uppercase text-[#555555]">
            <span>PANGGUNG 3D GHOST MANNEQUIN</span>
            <span>STUDIO 4:5</span>
          </div>

          <div className="relative w-full aspect-[4/5] bg-[radial-gradient(ellipse_at_50%_42%,#FAFAF8_0%,#F3F3F1_62%,#E6E6E2_100%)] flex items-center justify-center overflow-hidden">
            {/* Grounded 3D studio floor contact shadow distinguishing sculptural mannequin volume from hanging rack */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 w-[48%] h-5 rounded-full bg-black/14 blur-[11px] z-0"
            />

            {usePreRendered ? (
              <motion.img
                key={comboAsset.url}
                src={comboAsset.url}
                alt={`${summaryName} — Tampak ${view === 'side' ? 'Samping' : view === 'back' ? 'Belakang' : 'Depan'}`}
                draggable={false}
                initial={{ opacity: 0.55 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
                onError={() => markUrlFailed(comboAsset.url)}
                className="relative z-10 w-full h-full object-contain select-none pointer-events-none"
                style={{
                  filter: 'drop-shadow(0 18px 22px rgba(0, 0, 0, 0.14))',
                }}
              />
            ) : useSim3d ? (
              <div
                aria-label={`${summaryName} — Tampak ${view === 'side' ? 'Samping' : view === 'back' ? 'Belakang' : 'Depan'}`}
                className="relative z-10 w-full h-full"
                style={{
                  filter: 'drop-shadow(0 18px 22px rgba(0, 0, 0, 0.14))',
                }}
              >
                {sim3dLayers.map((layer) => (
                  <motion.img
                    key={layer.url}
                    src={layer.url}
                    alt={layer.slot === 'base' ? summaryName : ''}
                    aria-hidden={layer.slot !== 'base'}
                    draggable={false}
                    initial={{ opacity: 0.65 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.18 }}
                    onLoad={() => markUrlLoaded(layer.url)}
                    onError={() => markUrlFailed(layer.url)}
                    style={{
                      zIndex: layer.zIndex,
                      filter: layer.seamFilter,
                    }}
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
                  />
                ))}
              </div>
            ) : (
              <>
                {(view !== 'front' ||
                  isLegacySleeveMissing ||
                  isLegacyFrontHeadMissing) && (
                  <div className="absolute top-3 left-3 z-50 px-2.5 py-1 bg-white/92 backdrop-blur-xs border border-[#111111]/15 text-[10.5px] font-mono-spec text-[#333333]">
                    {view !== 'front'
                      ? `Tampilan ${view === 'side' ? 'Samping' : 'Belakang'} sedang disiapkan — menampilkan Depan`
                      : 'Layer modul baru sedang disiapkan — menampilkan Base'}
                  </div>
                )}

                {/* Layer 1 (z-10): Hoodie Back Volume behind Tee collar */}
                <AnimatePresence>
                  {activeHeadColor?.backLayer &&
                    !failedUrls[activeHeadColor.backLayer] && (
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
                        onError={() => markUrlFailed(activeHeadColor.backLayer!)}
                        className="absolute inset-0 w-full h-full object-contain z-10 pointer-events-none select-none"
                        style={{
                          filter: 'drop-shadow(8px 16px 18px rgba(0, 0, 0, 0.14))',
                        }}
                      />
                    )}
                </AnimatePresence>

                {/* Layer 2 (z-20): Detachable Sleeves plugged under short sleeves */}
                <AnimatePresence>
                  {activeSleeve.overlayImage &&
                    !failedUrls[activeSleeve.overlayImage] && (
                      <motion.img
                        key={`sleeve-${activeSleeve.id}`}
                        src={activeSleeve.overlayImage}
                        alt={activeSleeve.name}
                        draggable={false}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        onError={() =>
                          markUrlFailed(activeSleeve.overlayImage!)
                        }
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
                    filter: 'drop-shadow(0 20px 24px rgba(0, 0, 0, 0.17))',
                  }}
                />

                {/* Layer 4 (z-40): Front Collar or Hoodie Drawstring Collar Lip */}
                <AnimatePresence>
                  {activeHeadColor?.frontLayer &&
                    !failedUrls[activeHeadColor.frontLayer] && (
                      <motion.img
                        key={`front-${activeHead.id}-${activeHeadColor.id}`}
                        src={activeHeadColor.frontLayer}
                        alt={`${activeHead.name} ${activeHeadColor.name}`}
                        draggable={false}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        onError={() =>
                          markUrlFailed(activeHeadColor.frontLayer!)
                        }
                        className="absolute inset-0 w-full h-full object-contain z-40 pointer-events-none select-none"
                      />
                    )}
                </AnimatePresence>
              </>
            )}

            {/* Minimalist 3-Angle View Switcher */}
            <div
              role="group"
              aria-label="Pilih sudut pandang garmen"
              className="absolute bottom-3 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/92 backdrop-blur-sm border border-[#111111]/15 p-1 shadow-xs"
            >
              {VIEW_OPTIONS.map((opt) => {
                const active = opt.id === view;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setView(opt.id)}
                    aria-pressed={active}
                    className={`min-h-[28px] px-3 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white'
                        : 'text-[#333333] hover:text-[#111111] hover:bg-black/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              {(usePreRendered || useSim3d) && (
                <span className="hidden sm:inline-block pr-2 pl-1 text-[9.5px] font-mono-spec font-semibold tracking-[0.08em] text-[#4E9F00] uppercase whitespace-nowrap shrink-0">
                  3-SUDUT HD
                </span>
              )}
            </div>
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
                  {formatPrice(activeHeadPriceIDR, activeHeadPriceUSD, currency)}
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
