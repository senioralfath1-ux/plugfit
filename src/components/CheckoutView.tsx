import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Minus,
  Plus,
  Ruler,
  Search,
  ShoppingBag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  formatPrice,
  PRODUCTS,
  type Currency,
  type GarmentSize,
  type Product,
} from '../data/products';
import { PlugFitLogo } from './PlugFitLogo';

interface CheckoutViewProps {
  product: Product;
  colorwayIndex: number;
  currency: Currency;
  cartCount: number;
  onColorwayChange: (index: number) => void;
  onSelectProduct: (productIndex: number) => void;
  onCurrencyChange: (currency: Currency) => void;
  onBackToWardrobe: () => void;
  onOpenCart: () => void;
  onOpenSearch: () => void;
  onOpenOrders: () => void;
  onOpenSizeGuide: () => void;
  onAddToCart: (
    product: Product,
    colorwayIndex: number,
    size: GarmentSize,
    quantity: number
  ) => void;
  onBuyNow: (
    product: Product,
    colorwayIndex: number,
    size: GarmentSize,
    quantity: number
  ) => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  product,
  colorwayIndex,
  currency,
  cartCount,
  onColorwayChange,
  onSelectProduct,
  onCurrencyChange,
  onBackToWardrobe,
  onOpenCart,
  onOpenSearch,
  onOpenOrders,
  onOpenSizeGuide,
  onAddToCart,
  onBuyNow,
}) => {
  const safeColorIdx = Math.min(colorwayIndex, product.colorways.length - 1);
  const activeColorway = product.colorways[safeColorIdx];

  const [side, setSide] = useState<'front' | 'back'>('front');
  const [selectedSize, setSelectedSize] = useState<GarmentSize>('M');
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);
  const [currencyMenuOpen, setCurrencyMenuOpen] = useState<boolean>(false);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });

  const [underlaySrc, setUnderlaySrc] = useState<string | null>(null);
  const [wipeCounter, setWipeCounter] = useState<number>(0);

  const currentSrc =
    side === 'front' ? activeColorway.frontImage : activeColorway.backImage;

  useEffect(() => {
    setUnderlaySrc(null);
    setQuantity(1);
    setIsZoomed(false);
  }, [product.id]);

  useEffect(() => {
    setUnderlaySrc(null);
  }, [side]);

  const handleSelectColorway = (nextIdx: number) => {
    if (nextIdx === safeColorIdx) return;
    setUnderlaySrc(currentSrc);
    setWipeCounter((c) => c + 1);
    onColorwayChange(nextIdx);
  };

  const handleAdd = () => {
    onAddToCart(product, safeColorIdx, selectedSize, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
  };

  return (
    <motion.div
      key="checkout-view"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28 }}
      className="min-h-screen w-full flex flex-col bg-[#060606]"
    >
      {/* Top Black Storefront Navbar */}
      <header className="h-16 px-4 md:px-10 bg-[#070707] text-white border-b border-white/10 flex items-center justify-between sticky top-0 z-40">
        {/* Left Navigation Links */}
        <nav
          aria-label="Storefront navigation"
          className="flex items-center gap-3 md:gap-6 text-[10.5px] font-semibold tracking-[0.14em] uppercase"
        >
          <button
            type="button"
            onClick={onBackToWardrobe}
            className="hover:text-[#6BE600] transition-colors cursor-pointer"
          >
            PLUGFIT
          </button>
          <button
            type="button"
            onClick={onBackToWardrobe}
            className="hidden sm:inline-block text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            WARDROBE
          </button>
          <button
            type="button"
            onClick={onOpenSearch}
            className="hidden md:inline-block text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            NEW ARRIVALS
          </button>
          <button
            type="button"
            onClick={onOpenOrders}
            className="text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            ORDERS
          </button>
        </nav>

        {/* Center Wordmark */}
        <button
          type="button"
          onClick={onBackToWardrobe}
          aria-label="Back to PlugFit Wardrobe"
          className="cursor-pointer hover:scale-105 transition-transform"
        >
          <PlugFitLogo size="sm" />
        </button>

        {/* Right Utility Icons: Currency Switcher, Search, Bag */}
        <div className="flex items-center gap-3 md:gap-5">
          {/* Currency Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setCurrencyMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1 text-[10.5px] font-mono-spec font-semibold tracking-[0.1em] text-white/85 hover:text-white border border-white/15 px-2.5 py-1 rounded-xs cursor-pointer"
              aria-label="Select currency"
            >
              <span>{currency}</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            <AnimatePresence>
              {currencyMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="absolute right-0 mt-1.5 w-24 bg-[#121212] border border-white/15 shadow-xl py-1 z-50"
                >
                  {(['IDR', 'USD'] as const).map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => {
                        onCurrencyChange(cur);
                        setCurrencyMenuOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-[10.5px] font-mono-spec flex items-center justify-between hover:bg-white/10 cursor-pointer ${
                        currency === cur ? 'text-[#6BE600]' : 'text-white/80'
                      }`}
                    >
                      <span>{cur}</span>
                      {currency === cur && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search Archive 01"
            className="p-1.5 text-white/80 hover:text-white transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open bag with ${cartCount} items`}
            className="relative p-1.5 text-white/85 hover:text-white transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#6BE600] text-[#090909] font-mono-spec font-bold text-[9px] flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* 50/50 Editorial Split Stage */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1.12fr_0.88fr]">
        {/* LEFT: Dark Macro Spotlight Stage */}
        <section
          aria-label="Macro Garment Stage"
          className="editorial-dark-stage relative min-h-[430px] lg:min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center p-6 md:p-10 overflow-hidden select-none"
        >
          {/* Back to Wardrobe */}
          <button
            type="button"
            onClick={onBackToWardrobe}
            className="absolute top-5 left-5 md:top-7 md:left-8 z-20 inline-flex items-center gap-2 text-[10.5px] font-semibold tracking-[0.14em] uppercase text-white/65 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>BACK TO WARDROBE</span>
          </button>

          {/* Zoom Hint Pill */}
          <button
            type="button"
            onClick={() => setIsZoomed((z) => !z)}
            aria-label={isZoomed ? 'Zoom out' : 'Zoom in'}
            className="absolute top-5 right-5 md:top-7 md:right-8 z-20 inline-flex items-center gap-1.5 text-[10px] font-mono-spec tracking-[0.12em] uppercase text-white/60 hover:text-white border border-white/15 bg-black/40 px-2.5 py-1 rounded-full cursor-pointer"
          >
            {isZoomed ? (
              <>
                <ZoomOut className="w-3 h-3" />
                <span>RESET ZOOM</span>
              </>
            ) : (
              <>
                <ZoomIn className="w-3 h-3" />
                <span>MACRO ZOOM</span>
              </>
            )}
          </button>

          {/* Illuminated Garment */}
          <div
            onClick={() => setIsZoomed((z) => !z)}
            onMouseMove={handleStageMouseMove}
            onMouseLeave={() => setZoomOrigin({ x: 50, y: 50 })}
            className={`relative w-full max-w-[490px] h-[52vh] lg:h-[68vh] max-h-[640px] flex items-center justify-center overflow-hidden ${
              isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          >
            <motion.div
              animate={{ scale: isZoomed ? 1.55 : 1 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              style={{
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
              }}
              className="relative w-full h-full flex items-center justify-center"
            >
              {underlaySrc && (
                <img
                  src={underlaySrc}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  style={{
                    filter: 'drop-shadow(0 28px 46px rgba(0, 0, 0, 0.85))',
                  }}
                />
              )}
              <motion.img
                key={`${product.id}-${side}-${activeColorway.id}-${wipeCounter}`}
                src={currentSrc}
                alt={`${product.name} — ${activeColorway.name}`}
                draggable={false}
                initial={
                  underlaySrc
                    ? { clipPath: 'inset(0% 0% 100% 0%)' }
                    : { opacity: 0.75, scale: 0.98 }
                }
                animate={{
                  clipPath: 'inset(0% 0% 0% 0%)',
                  opacity: 1,
                  scale: 1,
                }}
                transition={{
                  clipPath: { duration: 0.58, ease: [0.65, 0, 0.35, 1] },
                  opacity: { duration: 0.24 },
                  scale: { duration: 0.24 },
                }}
                className="relative w-full h-full object-contain pointer-events-none"
                style={{
                  filter: 'drop-shadow(0 28px 46px rgba(0, 0, 0, 0.85))',
                }}
              />
            </motion.div>
          </div>

          {/* Dark Stage FRONT / BACK Switcher */}
          <div className="mt-4 flex items-center gap-2 z-20">
            {(['front', 'back'] as const).map((viewSide) => {
              const active = side === viewSide;
              return (
                <button
                  key={viewSide}
                  type="button"
                  onClick={() => setSide(viewSide)}
                  className={`px-4 py-1.5 text-[10px] font-bold tracking-[0.16em] uppercase border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#060606] border-white'
                      : 'bg-transparent text-white/60 border-white/20 hover:text-white hover:border-white/50'
                  }`}
                >
                  {viewSide} VIEW
                </button>
              );
            })}
          </div>
        </section>

        {/* RIGHT: Light Minimalist Commerce Panel */}
        <section
          aria-label="Product Options & Checkout"
          className="bg-[#E9E9E7] text-[#0D0D0D] px-6 sm:px-10 md:px-14 py-9 lg:py-12 flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-[#0D0D0D]/10"
        >
          <div className="max-w-md w-full mx-auto flex flex-col items-center text-center">
            {/* Category Eyebrow */}
            <span className="font-mono-spec text-[10px] tracking-[0.22em] uppercase text-[#0D0D0D]/55">
              ARCHIVE 01 // {product.category}
            </span>

            {/* Display Title & Price */}
            <h1 className="mt-2 font-display font-extrabold text-[22px] sm:text-[26px] leading-[1.14] tracking-[0.04em] uppercase">
              {product.name}
            </h1>
            <p className="mt-2.5 font-mono-spec text-[15px] font-semibold tracking-[0.04em]">
              {formatPrice(product.priceIDR, product.priceUSD, currency)}
            </p>

            {/* COLOUR Selector */}
            <div className="mt-7 w-full">
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#0D0D0D]/65 mb-2.5">
                COLOUR
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {product.colorways.map((cw, idx) => {
                  const active = idx === safeColorIdx;
                  return (
                    <button
                      key={cw.id}
                      type="button"
                      onClick={() => handleSelectColorway(idx)}
                      className={`px-4 py-2 text-[10.5px] font-bold tracking-[0.12em] uppercase border transition-all cursor-pointer inline-flex items-center gap-2 ${
                        active
                          ? 'bg-[#0D0D0D] text-white border-[#0D0D0D]'
                          : 'bg-white/45 text-[#0D0D0D] border-[#0D0D0D]/25 hover:border-[#0D0D0D]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                        style={{ backgroundColor: cw.hex }}
                      />
                      <span>{cw.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SIZE Selector */}
            <div className="mt-6 w-full">
              <div className="flex items-center justify-center gap-3 mb-2.5">
                <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#0D0D0D]/65">
                  SIZE
                </p>
                <button
                  type="button"
                  onClick={onOpenSizeGuide}
                  className="inline-flex items-center gap-1 text-[10px] tracking-[0.08em] uppercase text-[#0D0D0D]/55 hover:text-[#0D0D0D] underline underline-offset-2 cursor-pointer"
                >
                  <Ruler className="w-3 h-3" />
                  <span>Size Guide</span>
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {product.sizes.map((sz) => {
                  const active = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`py-2.5 text-[11px] font-bold tracking-[0.1em] border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0D0D0D] text-white border-[#0D0D0D]'
                          : 'bg-white/45 text-[#0D0D0D] border-[#0D0D0D]/25 hover:border-[#0D0D0D]'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity Stepper + Add to Cart */}
            <div className="mt-6 w-full grid grid-cols-[112px_1fr] gap-2.5">
              <div className="flex items-center justify-between border border-[#0D0D0D]/30 bg-white/50 px-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-1.5 hover:opacity-65 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-spec text-xs font-bold">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  aria-label="Increase quantity"
                  className="p-1.5 hover:opacity-65 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="py-3 px-4 border border-[#0D0D0D] bg-transparent text-[#0D0D0D] text-[11px] font-bold tracking-[0.14em] uppercase hover:bg-[#0D0D0D] hover:text-white transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>ADDED TO BAG</span>
                  </>
                ) : (
                  <span>Add to cart</span>
                )}
              </button>
            </div>

            {/* Full-Width Buy It Now */}
            <button
              type="button"
              onClick={() =>
                onBuyNow(product, safeColorIdx, selectedSize, quantity)
              }
              className="mt-2.5 w-full py-3.5 bg-[#0D0D0D] text-white text-[11px] font-bold tracking-[0.16em] uppercase hover:bg-[#222222] active:scale-[0.99] transition-all cursor-pointer"
            >
              Buy it now
            </button>

            {/* Editorial Product Story & Garment Specs */}
            <div className="mt-8 pt-6 border-t border-[#0D0D0D]/14 text-left w-full">
              <p className="text-[12.5px] leading-relaxed text-[#0D0D0D]/80">
                {product.description}
              </p>
              <ul className="mt-4 space-y-1.5">
                {product.specs.map((spec) => (
                  <li
                    key={spec}
                    className="flex items-start gap-2.5 text-[11.5px] text-[#0D0D0D]/75"
                  >
                    <span className="w-1 h-1 rounded-full bg-[#0D0D0D] mt-2 shrink-0" />
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Bottom Strip: Explore All 7 Archive 01 Pieces */}
          <div className="mt-9 pt-5 border-t border-[#0D0D0D]/12 w-full">
            <p className="text-[9.5px] font-mono-spec tracking-[0.18em] uppercase text-[#0D0D0D]/55 mb-3 text-center lg:text-left">
              EXPLORE ARCHIVE 01
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {PRODUCTS.map((item, idx) => {
                const isCur = item.id === product.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectProduct(idx)}
                    title={item.name}
                    aria-label={`Switch to ${item.name}`}
                    className={`p-1 border transition-all cursor-pointer aspect-[3/4] flex items-center justify-center ${
                      isCur
                        ? 'border-[#0D0D0D] bg-white shadow-xs'
                        : 'border-[#0D0D0D]/12 bg-white/35 hover:border-[#0D0D0D]/55'
                    }`}
                  >
                    <img
                      src={item.colorways[0].frontImage}
                      alt={item.name}
                      className="w-full h-full object-contain"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>
    </motion.div>
  );
};
