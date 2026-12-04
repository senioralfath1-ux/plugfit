import { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  PRODUCTS,
  type CartItem,
  type Currency,
  type GarmentSize,
  type OrderRecord,
  type Product,
} from './data/products';
import { Header } from './components/Header';
import { MarqueeBar } from './components/MarqueeBar';
import { ClothingRack } from './components/ClothingRack';
import { GarmentInspector } from './components/GarmentInspector';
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

type ViewMode = 'rack' | 'inspect' | 'checkout';

const CART_STORAGE_KEY = 'plugfit_archive01_cart';
const ORDERS_STORAGE_KEY = 'plugfit_archive01_orders';

export function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('rack');
  // Start centered on Archive 01 Varsity Jacket (index 3)
  const [activeProductIndex, setActiveProductIndex] = useState<number>(3);
  const [colorwayIndex, setColorwayIndex] = useState<number>(0);
  const [inspectSide, setInspectSide] = useState<'front' | 'back'>('front');
  const [currency, setCurrency] = useState<Currency>('IDR');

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

  // Preload front/back garment images cleanly in background for zero flicker wipes
  useEffect(() => {
    PRODUCTS.forEach((p) => {
      p.colorways.forEach((cw) => {
        const imgF = new Image();
        imgF.src = cw.frontImage;
        const imgB = new Image();
        imgB.src = cw.backImage;
      });
    });
  }, []);

  const activeProduct = PRODUCTS[activeProductIndex];
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const openInspector = (index: number) => {
    setActiveProductIndex(index);
    setColorwayIndex(0);
    setInspectSide('front');
    setViewMode('inspect');
  };

  const openCheckout = (index: number, preserveColorway = false) => {
    setActiveProductIndex(index);
    if (!preserveColorway) setColorwayIndex(0);
    setViewMode('checkout');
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
    quantity: number
  ) => {
    const nextItem = buildCartItem(product, cIdx, size, quantity);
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
    <div className="min-h-screen w-full relative">
      {viewMode !== 'checkout' ? (
        <div className="studio-wall min-h-screen w-full relative overflow-hidden">
          <Header
            isInspecting={viewMode === 'inspect'}
            onLogoClick={() => setViewMode('rack')}
            onAboutClick={() => setIsAboutOpen(true)}
            onContactClick={() => setIsContactOpen(true)}
            onCloseInspect={() => setViewMode('rack')}
          />

          <ClothingRack
            products={PRODUCTS}
            activeIndex={activeProductIndex}
            isBlurred={viewMode === 'inspect'}
            onActiveIndexChange={(idx) => {
              setActiveProductIndex(idx);
              setColorwayIndex(0);
            }}
            onInspectProduct={openInspector}
            onSeeAvailability={(idx) => openCheckout(idx, false)}
          />

          <AnimatePresence>
            {viewMode === 'inspect' && (
              <GarmentInspector
                product={activeProduct}
                colorwayIndex={colorwayIndex}
                side={inspectSide}
                onColorwayChange={setColorwayIndex}
                onSideChange={setInspectSide}
                onPrevProduct={handlePrevProduct}
                onNextProduct={handleNextProduct}
                onClose={() => setViewMode('rack')}
                onSeeAvailability={() => openCheckout(activeProductIndex, true)}
              />
            )}
          </AnimatePresence>

          <MarqueeBar />
        </div>
      ) : (
        <CheckoutView
          product={activeProduct}
          colorwayIndex={colorwayIndex}
          currency={currency}
          cartCount={cartCount}
          onColorwayChange={setColorwayIndex}
          onSelectProduct={(idx) => {
            setActiveProductIndex(idx);
            setColorwayIndex(0);
          }}
          onCurrencyChange={setCurrency}
          onBackToWardrobe={() => setViewMode('rack')}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenOrders={() => setIsOrdersOpen(true)}
          onOpenSizeGuide={() => setIsSizeGuideOpen(true)}
          onAddToCart={handleAddToCart}
          onBuyNow={handleBuyNow}
        />
      )}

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
