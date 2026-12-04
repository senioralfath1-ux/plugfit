import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatPrice, type CartItem, type Currency } from '../data/products';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  currency: Currency;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  currency,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}) => {
  const totalIDR = items.reduce(
    (sum, item) => sum + item.priceIDR * item.quantity,
    0
  );
  const totalUSD = items.reduce(
    (sum, item) => sum + item.priceUSD * item.quantity,
    0
  );
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="cart-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]"
          />

          {/* Slide-over Panel */}
          <motion.aside
            key="cart-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md bg-[#ECECE9] text-[#0D0D0D] flex flex-col shadow-2xl border-l border-[#0D0D0D]/15"
            aria-label="Shopping Bag"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#0D0D0D]/15 flex items-center justify-between bg-[#080808] text-white">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 text-[#6BE600]" />
                <span className="font-display font-bold text-xs tracking-[0.16em] uppercase">
                  YOUR BAG ({itemCount})
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close bag"
                className="p-1.5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Item List */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-12 h-12 rounded-full border border-[#0D0D0D]/15 flex items-center justify-center mb-4">
                    <ShoppingBag className="w-5 h-5 text-[#0D0D0D]/40" />
                  </div>
                  <p className="font-display font-bold text-sm tracking-[0.08em] uppercase">
                    YOUR BAG IS EMPTY
                  </p>
                  <p className="mt-1.5 text-xs text-[#0D0D0D]/60 max-w-[240px]">
                    Explore the PlugFit Archive 01 wardrobe and add garments to
                    continue.
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.key}
                    className="flex gap-4 pb-5 border-b border-[#0D0D0D]/12"
                  >
                    <div className="w-20 h-24 bg-[#111111] shrink-0 p-1.5 flex items-center justify-center">
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-display font-bold text-xs tracking-[0.05em] uppercase leading-snug">
                            {item.productName}
                          </h4>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.key)}
                            aria-label={`Remove ${item.productName}`}
                            className="text-[#0D0D0D]/45 hover:text-red-600 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono-spec uppercase text-[#0D0D0D]/70">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{ backgroundColor: item.colorwayHex }}
                          />
                          <span>{item.colorwayName}</span>
                          <span>•</span>
                          <span>SIZE {item.size}</span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#0D0D0D]/25 bg-white/70">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, -1)}
                            aria-label="Decrease quantity"
                            className="px-2 py-1 hover:bg-[#0D0D0D] hover:text-white transition-colors cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-[11px] font-mono-spec font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, 1)}
                            aria-label="Increase quantity"
                            className="px-2 py-1 hover:bg-[#0D0D0D] hover:text-white transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="font-mono-spec text-xs font-semibold">
                          {formatPrice(
                            item.priceIDR * item.quantity,
                            item.priceUSD * item.quantity,
                            currency
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="p-6 border-t border-[#0D0D0D]/15 bg-[#E3E3DF] space-y-4">
                <div className="flex items-center justify-between text-xs uppercase tracking-[0.12em]">
                  <span className="text-[#0D0D0D]/70 font-medium">
                    ESTIMATED SUBTOTAL
                  </span>
                  <span className="font-mono-spec font-bold text-sm">
                    {formatPrice(totalIDR, totalUSD, currency)}
                  </span>
                </div>
                <p className="text-[11px] text-[#0D0D0D]/60">
                  Complimentary Jakarta studio courier & tracked international
                  express shipping calculated at checkout.
                </p>
                <button
                  type="button"
                  onClick={onCheckout}
                  className="w-full py-3.5 bg-[#0D0D0D] text-white text-xs font-bold tracking-[0.16em] uppercase hover:bg-[#1E1E1E] active:scale-[0.99] transition-all cursor-pointer"
                >
                  PROCEED TO CHECKOUT
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
