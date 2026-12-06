import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  PRODUCTS,
  RACK_SHOWCASE,
  type CartItem,
  type Currency,
  type GarmentSize,
  type OrderRecord,
  type Product,
} from './data/products';
import type { HeroSlide } from './data/modular';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { MarqueeBar } from './components/MarqueeBar';
import { ClothingRack } from './components/ClothingRack';
import { GarmentInspector } from './components/GarmentInspector';
import { ProductLineSection } from './components/ProductLineSection';
import {
  ModularSimulator,
  type SimulatorPreset,
} from './components/ModularSimulator';
import { ModularTechSection } from './components/ModularTechSection';
import { InfoFaqSection } from './components/InfoFaqSection';
import { CheckoutView } from './components/CheckoutView';
import { CartDrawer } from './components/CartDrawer';
import {
  AboutModal,
  ContactModal,
  ExpressCheckoutModal,
  NewArrivalsSearchModal,
  OrdersModal,
  SizeGuideModal,
} from './components/Modals';

type ViewMode = 'landing' | 'inspect' | 'checkout';

const CART_STORAGE_KEY = 'plugfit_archive01_cart';
const ORDERS_STORAGE_KEY = 'plugfit_archive01_orders';

const BASE_COLORWAY_TO_SIM_ID: Record<string, string> = {
  'washed-olive': 'base-olive',
  'obsidian-black': 'base-black',
  'off-white-cream': 'base-cream',
  'washed-charcoal': 'base-charcoal',
};

export function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('landing');
  const [activeProductIndex, setActiveProductIndex] = useState<number>(0);
  const [colorwayIndex, setColorwayIndex] = useState<number>(0);
  const [inspectSide, setInspectSide] = useState<'front' | 'back'>('front');
  const [currency, setCurrency] = useState<Currency>('IDR');
  const [simPreset, setSimPreset] = useState<SimulatorPreset | null>(null);

  // Toast notification
  const [toast, setToast] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);

  // Persistent Cart & Orders
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [orders, setOrders] = useState<OrderRecord[]>(() => {
    try {
      const saved = localStorage.getItem(ORDERS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as OrderRecord[]) : [];
    } catch {
      return [];
    }
  });

  // Modals & Drawer
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [expressCheckoutItems, setExpressCheckoutItems] = useState<
    CartItem[] | null
  >(null);
  const [checkoutFromCart, setCheckoutFromCart] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota issues
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota issues
    }
  }, [orders]);

  useEffect(() => {
    for (const src of [
      RACK_SHOWCASE.sideImage,
      RACK_SHOWCASE.frontImage,
      RACK_SHOWCASE.backImage,
    ]) {
      const img = new Image();
      img.src = src;
    }
    PRODUCTS.forEach((p) => {
      p.colorways.forEach((cw) => {
        for (const src of [cw.frontImage, cw.backImage]) {
          const img = new Image();
          img.src = src;
        }
      });
    });
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (label: string) => {
    setToast(`✓ Masuk tas: ${label}`);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2400);
  };

  const activeProduct = PRODUCTS[activeProductIndex] ?? PRODUCTS[0];
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const openInspector = (index: number) => {
    setActiveProductIndex(index);
    setInspectSide('front');
    setViewMode('inspect');
  };

  const openCheckout = (index: number, preserveColorway = true) => {
    setActiveProductIndex(index);
    if (!preserveColorway) setColorwayIndex(0);
    setViewMode('checkout');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handlePrevProduct = () => {
    setActiveProductIndex(
      (prev) => (prev - 1 + PRODUCTS.length) % PRODUCTS.length
    );
    setColorwayIndex(0);
    setInspectSide('front');
  };

  const handleNextProduct = () => {
    setActiveProductIndex((prev) => (prev + 1) % PRODUCTS.length);
    setColorwayIndex(0);
    setInspectSide('front');
  };

  const mergeCartItem = (nextItem: CartItem) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.key === nextItem.key);
      if (existing) {
        return prev.map((i) =>
          i.key === nextItem.key
            ? { ...i, quantity: i.quantity + nextItem.quantity }
            : i
        );
      }
      return [...prev, nextItem];
    });
  };

  const buildCartItem = (
    product: Product,
    cIdx: number,
    size: GarmentSize,
    quantity: number
  ): CartItem => {
    const cw = product.colorways[Math.min(cIdx, product.colorways.length - 1)];
    return {
      key: `${product.id}__${cw.id}__${size}`,
      productId: product.id,
      productName: product.name,
      colorwayId: cw.id,
      colorwayName: cw.name,
      colorwayHex: cw.hex,
      size,
      quantity,
      priceIDR: product.priceIDR,
      priceUSD: product.priceUSD,
      image: cw.frontImage,
    };
  };

  const handleAddToCart = (
    product: Product,
    cIdx: number,
    size: GarmentSize,
    quantity: number,
    openDrawer = true
  ) => {
    const nextItem = buildCartItem(product, cIdx, size, quantity);
    mergeCartItem(nextItem);
    showToast(product.name);
    if (openDrawer) setIsCartOpen(true);
  };

  const handleAddSlideToCart = (slide: HeroSlide) => {
    mergeCartItem({
      key: `hero__${slide.id}__M`,
      productId: slide.id,
      productName: slide.subtitle,
      colorwayId: slide.preset.headColorId,
      colorwayName: 'ARCHIVE SET',
      colorwayHex: '#161618',
      size: 'M',
      quantity: 1,
      priceIDR: slide.priceIDR,
      priceUSD: slide.priceUSD,
      image: slide.image,
    });
    showToast(slide.subtitle);
  };

  const handleCustomizeSlide = (slide: HeroSlide) => {
    setSimPreset({ ...slide.preset, nonce: Date.now() });
    const simEl = document.getElementById('simulator');
    if (simEl) simEl.scrollIntoView({ behavior: 'smooth' });
  };

  const handleAddComboToCart = (combo: {
    key: string;
    name: string;
    colorLabel: string;
    hex: string;
    size: GarmentSize;
    priceIDR: number;
    priceUSD: number;
    image: string;
  }) => {
    mergeCartItem({
      key: combo.key,
      productId: 'modular-combo',
      productName: combo.name,
      colorwayId: combo.colorLabel,
      colorwayName: combo.colorLabel,
      colorwayHex: combo.hex,
      size: combo.size,
      quantity: 1,
      priceIDR: combo.priceIDR,
      priceUSD: combo.priceUSD,
      image: combo.image,
    });
    showToast(combo.name);
    setIsCartOpen(true);
  };

  const handleBuyNow = (
    product: Product,
    cIdx: number,
    size: GarmentSize,
    quantity: number
  ) => {
    const directItem = buildCartItem(product, cIdx, size, quantity);
    setCheckoutFromCart(false);
    setExpressCheckoutItems([directItem]);
  };

  const handleUpdateCartQty = (key: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.key === key
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleProceedCartCheckout = () => {
    if (cartItems.length === 0) return;
    setIsCartOpen(false);
    setCheckoutFromCart(true);
    setExpressCheckoutItems(cartItems);
  };

  const handleConfirmOrder = ({
    customerName,
    email,
    city,
    paymentMethod,
  }: {
    customerName: string;
    email: string;
    city: string;
    paymentMethod: string;
  }): OrderRecord => {
    const items = expressCheckoutItems ?? [];
    const totalIDR = items.reduce((s, i) => s + i.priceIDR * i.quantity, 0);
    const totalUSD = items.reduce((s, i) => s + i.priceUSD * i.quantity, 0);
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const record: OrderRecord = {
      id: `PF-2026-${randomCode}`,
      createdAt: new Date().toISOString(),
      items,
      totalIDR,
      totalUSD,
      currency,
      customerName,
      email,
      city,
      paymentMethod,
      status: 'PACKING STUDIO',
    };
    setOrders((prev) => [record, ...prev]);
    if (checkoutFromCart) {
      setCartItems([]);
    }
    return record;
  };

  return (
    <div className="min-h-screen w-full relative bg-white text-[#111111]">
      {viewMode !== 'checkout' ? (
        <>
          <Header
            isInspecting={viewMode === 'inspect'}
            cartCount={cartCount}
            currency={currency}
            onCurrencyChange={setCurrency}
            onLogoClick={() => {
              setViewMode('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenCart={() => setIsCartOpen(true)}
            onOpenAbout={() => setIsAboutOpen(true)}
            onOpenContact={() => setIsContactOpen(true)}
            onOpenOrders={() => setIsOrdersOpen(true)}
            onCloseInspect={() => setViewMode('landing')}
          />

          <main>
            <HeroSection
              currency={currency}
              onAddSlideToCart={handleAddSlideToCart}
              onCustomizeSlide={handleCustomizeSlide}
            />

            <MarqueeBar variant="inline-dark" />

            <ClothingRack
              activeIndex={activeProductIndex}
              currency={currency}
              isBlurred={viewMode === 'inspect'}
              onInspectProduct={openInspector}
              onCustomizeBase={(cIdx) => {
                const cw = activeProduct.colorways[cIdx] ?? activeProduct.colorways[0];
                const nextBaseId = BASE_COLORWAY_TO_SIM_ID[cw.id] ?? 'base-olive';
                setSimPreset({
                  baseId: nextBaseId,
                  sleeveId: 'yakuza',
                  headId: 'none',
                  headColorId: 'cream',
                  nonce: Date.now(),
                });
                const simEl = document.getElementById('simulator');
                if (simEl) simEl.scrollIntoView({ behavior: 'smooth' });
              }}
              onAddRackCrossmix={() =>
                handleAddComboToCart({
                  key: 'rack-olive-yakuza-M',
                  name: RACK_SHOWCASE.title,
                  colorLabel: 'Olive × Black Yakuza',
                  hex: '#4A5240',
                  size: 'M',
                  priceIDR: RACK_SHOWCASE.priceIDR,
                  priceUSD: RACK_SHOWCASE.priceUSD,
                  image: RACK_SHOWCASE.frontImage,
                })
              }
              onSeeAvailability={(idx) => openCheckout(idx, true)}
            />

            <ProductLineSection currency={currency} />

            <ModularSimulator
              currency={currency}
              presetTrigger={simPreset}
              onOpenSizeGuide={() => setIsSizeGuideOpen(true)}
              onAddComboToCart={handleAddComboToCart}
            />

            <ModularTechSection />

            <InfoFaqSection
              onOpenAbout={() => setIsAboutOpen(true)}
              onOpenContact={() => setIsContactOpen(true)}
              onOpenOrders={() => setIsOrdersOpen(true)}
            />
          </main>

          {/* Blurred Rack Inspection Modal Overlay */}
          <AnimatePresence>
            {viewMode === 'inspect' && (
              <div className="fixed inset-0 z-30 bg-[#ECECE9]/88 backdrop-blur-md">
                <GarmentInspector
                  product={activeProduct}
                  colorwayIndex={colorwayIndex}
                  side={inspectSide}
                  showProductNav={PRODUCTS.length > 1}
                  onColorwayChange={setColorwayIndex}
                  onSideChange={setInspectSide}
                  onPrevProduct={handlePrevProduct}
                  onNextProduct={handleNextProduct}
                  onClose={() => setViewMode('landing')}
                  onSeeAvailability={() => openCheckout(activeProductIndex, true)}
                />
              </div>
            )}
          </AnimatePresence>
        </>
      ) : (
        <CheckoutView
          product={activeProduct}
          colorwayIndex={colorwayIndex}
          currency={currency}
          cartCount={cartCount}
          onColorwayChange={setColorwayIndex}
          onCurrencyChange={setCurrency}
          onBackToWardrobe={() => setViewMode('landing')}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenOrders={() => setIsOrdersOpen(true)}
          onOpenSizeGuide={() => setIsSizeGuideOpen(true)}
          onAddToCart={(p, c, s, q) => handleAddToCart(p, c, s, q, true)}
          onBuyNow={handleBuyNow}
        />
      )}

      {/* Toast Notification */}
      <div
        role="status"
        className="fixed left-0 right-0 bottom-5 flex justify-center pointer-events-none z-50 px-4"
      >
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="bg-[#111111] text-white border border-white/25 px-5 py-3 text-[12.5px] font-medium shadow-xl"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Drawers & Modals */}
      <CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        currency={currency}
        onClose={() => setIsCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={handleProceedCartCheckout}
      />

      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
      <ContactModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
      />
      <OrdersModal
        isOpen={isOrdersOpen}
        orders={orders}
        onClose={() => setIsOrdersOpen(false)}
      />
      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
      />
      <NewArrivalsSearchModal
        isOpen={isSearchOpen}
        currency={currency}
        onClose={() => setIsSearchOpen(false)}
        onPickProduct={(idx) => {
          setActiveProductIndex(idx);
          setColorwayIndex(0);
          setViewMode('checkout');
        }}
      />
      <ExpressCheckoutModal
        isOpen={Boolean(expressCheckoutItems)}
        items={expressCheckoutItems ?? []}
        currency={currency}
        onClose={() => setExpressCheckoutItems(null)}
        onConfirmOrder={handleConfirmOrder}
      />
    </div>
  );
}

export default App;
