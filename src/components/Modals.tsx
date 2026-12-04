import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, MapPin, Package, Search, Send, Sparkles, X } from 'lucide-react';
import {
  formatPrice,
  PRODUCTS,
  type CartItem,
  type Currency,
  type OrderRecord,
} from '../data/products';

interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

const ModalFrame: React.FC<BaseModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] ${maxWidthClass} max-h-[86vh] flex flex-col bg-[#EEEEEB] text-[#0F0F0F] border border-[#0F0F0F]/20 shadow-2xl overflow-hidden`}
            role="dialog"
            aria-label={title}
          >
            <div className="px-6 py-4 bg-[#080808] text-white flex items-center justify-between border-b border-white/10 shrink-0">
              <h2 className="font-display font-bold text-xs tracking-[0.18em] uppercase">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="p-1 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

/* 1. ABOUT MODAL */
export const AboutModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => (
  <ModalFrame isOpen={isOpen} onClose={onClose} title="ABOUT PLUGFIT">
    <div className="space-y-5">
      <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#6BE600] text-[#0B0B0B] text-[10px] font-bold tracking-[0.16em] uppercase">
        <Sparkles className="w-3 h-3" />
        <span>ARCHIVE 01 — PLUG IN. NEVER OUT.</span>
      </div>

      <h3 className="font-display font-black text-2xl tracking-[-0.02em] uppercase leading-tight">
        ARCHITECTURAL STREETWEAR BUILT FOR TACTILE PRESENCE.
      </h3>

      <p className="text-sm leading-relaxed text-[#0F0F0F]/80">
        Lahir dari studio garmen Jakarta, <strong>PlugFit</strong> menghadirkan
        sistem streetwear modular lepas-pasang (<em>plug-and-play</em>). Archive
        01 memusatkan konstruksi pada satu siluet{' '}
        <strong>Modular Base Tee 300 GSM</strong> polos berkualitas tinggi
        dengan port kancing jepret tersembunyi di lingkar leher &amp; ujung
        lengan — bebas dipasang half-sleeve, hood, atau kerah.
      </p>

      <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#0F0F0F]/15 text-center">
        <div className="p-3 bg-white/60 border border-[#0F0F0F]/10">
          <p className="font-display font-black text-lg">300 GSM</p>
          <p className="text-[10px] tracking-[0.12em] uppercase text-[#0F0F0F]/60">
            COMBED COTTON
          </p>
        </div>
        <div className="p-3 bg-white/60 border border-[#0F0F0F]/10">
          <p className="font-display font-black text-lg">1 + 9</p>
          <p className="text-[10px] tracking-[0.12em] uppercase text-[#0F0F0F]/60">
            BASE &amp; MODULES
          </p>
        </div>
        <div className="p-3 bg-white/60 border border-[#0F0F0F]/10">
          <p className="font-display font-black text-lg">SNAP-LOCK</p>
          <p className="text-[10px] tracking-[0.12em] uppercase text-[#0F0F0F]/60">
            CONCEALED PORT
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full py-3 bg-[#0D0D0D] text-white text-[11px] font-bold tracking-[0.16em] uppercase hover:bg-[#222222] transition-colors cursor-pointer"
      >
        ENTER INTERACTIVE WARDROBE
      </button>
    </div>
  </ModalFrame>
);

/* 2. CONTACT MODAL */
export const ContactModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    window.setTimeout(() => {
      setName('');
      setEmail('');
      setMessage('');
    }, 300);
  };

  return (
    <ModalFrame isOpen={isOpen} onClose={onClose} title="CONTACT PLUGFIT STUDIO">
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 bg-white/65 border border-[#0F0F0F]/12">
            <p className="font-mono-spec text-[10px] uppercase tracking-[0.14em] text-[#0F0F0F]/55">
              STUDIO EMAIL
            </p>
            <p className="mt-1 font-semibold">studio@plugfit.co</p>
            <p className="text-[11px] text-[#0F0F0F]/65">@plugfit.archive</p>
          </div>
          <div className="p-3.5 bg-white/65 border border-[#0F0F0F]/12">
            <p className="font-mono-spec text-[10px] uppercase tracking-[0.14em] text-[#0F0F0F]/55 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> JAKARTA SHOWROOM
            </p>
            <p className="mt-1 font-semibold">Senopati District, Kebayoran Baru</p>
            <p className="text-[11px] text-[#0F0F0F]/65">Tue–Sun • 11:00–20:00 WIB</p>
          </div>
        </div>

        {sent ? (
          <div className="p-5 bg-white border border-[#0F0F0F]/15 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-[#48A300] mx-auto" />
            <p className="font-display font-bold text-sm uppercase tracking-[0.08em]">
              INQUIRY RECEIVED
            </p>
            <p className="text-xs text-[#0F0F0F]/70">
              Our client concierge will reply within 24 studio hours.
            </p>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                onClose();
              }}
              className="mt-2 px-5 py-2 bg-[#0D0D0D] text-white text-[10.5px] font-bold tracking-[0.14em] uppercase cursor-pointer"
            >
              DONE
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-[10px] font-bold tracking-[0.16em] uppercase mb-1">
                NAME
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 bg-white border border-[#0F0F0F]/20 text-xs focus:outline-none focus:border-[#0F0F0F]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[0.16em] uppercase mb-1">
                EMAIL
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full px-3.5 py-2.5 bg-white border border-[#0F0F0F]/20 text-xs focus:outline-none focus:border-[#0F0F0F]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[0.16em] uppercase mb-1">
                MESSAGE
              </label>
              <textarea
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Sizing question, private appointment, or wholesale inquiry..."
                className="w-full px-3.5 py-2.5 bg-white border border-[#0F0F0F]/20 text-xs focus:outline-none focus:border-[#0F0F0F] resize-none"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 bg-[#0D0D0D] text-white text-[11px] font-bold tracking-[0.16em] uppercase hover:bg-[#222222] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              <span>SEND MESSAGE</span>
            </button>
          </form>
        )}
      </div>
    </ModalFrame>
  );
};

/* 3. EXPRESS CHECKOUT MODAL */
export const ExpressCheckoutModal: React.FC<{
  isOpen: boolean;
  items: CartItem[];
  currency: Currency;
  onClose: () => void;
  onConfirmOrder: (order: {
    customerName: string;
    email: string;
    city: string;
    paymentMethod: string;
  }) => OrderRecord;
}> = ({ isOpen, items, currency, onClose, onConfirmOrder }) => {
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Jakarta Selatan');
  const [paymentMethod, setPaymentMethod] = useState('QRIS Instant');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const totalIDR = items.reduce((s, i) => s + i.priceIDR * i.quantity, 0);
  const totalUSD = items.reduce((s, i) => s + i.priceUSD * i.quantity, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const order = onConfirmOrder({ customerName, email, city, paymentMethod });
    setConfirmedOrder(order);
  };

  const handleDone = () => {
    setConfirmedOrder(null);
    onClose();
  };

  return (
    <ModalFrame
      isOpen={isOpen}
      onClose={handleDone}
      title={confirmedOrder ? 'ORDER CONFIRMED' : 'EXPRESS CHECKOUT'}
      maxWidthClass="max-w-xl"
    >
      {confirmedOrder ? (
        <div className="text-center space-y-4 py-3">
          <div className="w-12 h-12 rounded-full bg-[#6BE600] text-[#0A0A0A] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="font-mono-spec text-[11px] tracking-[0.18em] uppercase text-[#0F0F0F]/60">
              ORDER REFERENCE
            </p>
            <h3 className="font-display font-black text-2xl tracking-[0.04em] mt-0.5">
              {confirmedOrder.id}
            </h3>
          </div>
          <p className="text-xs text-[#0F0F0F]/75 max-w-sm mx-auto">
            Confirmation sent to <strong>{confirmedOrder.email}</strong>. Your
            Archive 01 pieces are queued for studio inspection and dispatch to{' '}
            <strong>{confirmedOrder.city}</strong>.
          </p>
          <div className="p-4 bg-white/70 border border-[#0F0F0F]/12 text-left text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#0F0F0F]/60">Payment Method</span>
              <span className="font-semibold">{confirmedOrder.paymentMethod}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#0F0F0F]/60">Total Paid</span>
              <span className="font-mono-spec font-bold">
                {formatPrice(
                  confirmedOrder.totalIDR,
                  confirmedOrder.totalUSD,
                  confirmedOrder.currency
                )}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDone}
            className="w-full py-3 bg-[#0D0D0D] text-white text-[11px] font-bold tracking-[0.16em] uppercase cursor-pointer"
          >
            RETURN TO STORE
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Items preview */}
          <div className="p-3.5 bg-white/70 border border-[#0F0F0F]/12 space-y-2.5 max-h-40 overflow-y-auto">
            {items.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between text-xs gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={item.image}
                    alt={item.productName}
                    className="w-8 h-10 object-contain bg-[#121212] p-0.5 shrink-0"
                  />
                  <div className="truncate">
                    <p className="font-bold uppercase truncate">
                      {item.productName}
                    </p>
                    <p className="text-[10px] font-mono-spec text-[#0F0F0F]/60">
                      {item.colorwayName} • {item.size} × {item.quantity}
                    </p>
                  </div>
                </div>
                <span className="font-mono-spec font-semibold shrink-0">
                  {formatPrice(
                    item.priceIDR * item.quantity,
                    item.priceUSD * item.quantity,
                    currency
                  )}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold tracking-[0.15em] uppercase mb-1">
                FULL NAME
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Raka Pratama"
                className="w-full px-3 py-2 bg-white border border-[#0F0F0F]/20 text-xs focus:outline-none focus:border-[#0F0F0F]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[0.15em] uppercase mb-1">
                EMAIL ADDRESS
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="raka@example.com"
                className="w-full px-3 py-2 bg-white border border-[#0F0F0F]/20 text-xs focus:outline-none focus:border-[#0F0F0F]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[0.15em] uppercase mb-1">
              DELIVERY ADDRESS / CITY
            </label>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-[#0F0F0F]/20 text-xs focus:outline-none focus:border-[#0F0F0F]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[0.15em] uppercase mb-1.5">
              PAYMENT METHOD
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['QRIS Instant', 'Virtual Account', 'Card Demo'].map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPaymentMethod(pm)}
                  className={`py-2 px-2 text-[10.5px] font-semibold border transition-colors cursor-pointer ${
                    paymentMethod === pm
                      ? 'bg-[#0D0D0D] text-white border-[#0D0D0D]'
                      : 'bg-white/60 text-[#0D0D0D] border-[#0D0D0D]/20'
                  }`}
                >
                  {pm}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[#0F0F0F]/15 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-[0.12em]">
              TOTAL DUE
            </span>
            <span className="font-mono-spec font-bold text-base">
              {formatPrice(totalIDR, totalUSD, currency)}
            </span>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-[#0D0D0D] text-white text-[11px] font-bold tracking-[0.16em] uppercase hover:bg-[#222222] transition-colors cursor-pointer"
          >
            COMPLETE ORDER
          </button>
        </form>
      )}
    </ModalFrame>
  );
};

/* 4. ORDERS HISTORY MODAL */
export const OrdersModal: React.FC<{
  isOpen: boolean;
  orders: OrderRecord[];
  onClose: () => void;
}> = ({ isOpen, orders, onClose }) => (
  <ModalFrame isOpen={isOpen} onClose={onClose} title="YOUR ARCHIVE ORDERS">
    {orders.length === 0 ? (
      <div className="text-center py-8 space-y-3">
        <Package className="w-8 h-8 text-[#0F0F0F]/35 mx-auto" />
        <p className="font-display font-bold text-sm uppercase tracking-[0.08em]">
          NO ORDERS YET
        </p>
        <p className="text-xs text-[#0F0F0F]/65 max-w-xs mx-auto">
          Orders completed during your session will appear here with tracking
          references.
        </p>
      </div>
    ) : (
      <div className="space-y-4">
        {orders.map((ord) => (
          <div
            key={ord.id}
            className="p-4 bg-white/75 border border-[#0F0F0F]/15 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-spec font-bold text-xs">{ord.id}</span>
              <span className="px-2 py-0.5 bg-[#6BE600] text-[#0A0A0A] text-[9.5px] font-bold tracking-[0.12em] uppercase">
                {ord.status}
              </span>
            </div>
            <div className="text-xs space-y-1 text-[#0F0F0F]/80">
              {ord.items.map((it) => (
                <p key={it.key}>
                  {it.quantity}× {it.productName} ({it.colorwayName} / {it.size})
                </p>
              ))}
            </div>
            <div className="pt-2 border-t border-[#0F0F0F]/10 flex items-center justify-between text-[11px] font-mono-spec">
              <span className="text-[#0F0F0F]/60">
                {new Date(ord.createdAt).toLocaleDateString()}
              </span>
              <span className="font-bold">
                {formatPrice(ord.totalIDR, ord.totalUSD, ord.currency)}
              </span>
            </div>
          </div>
        ))}
      </div>
    )}
  </ModalFrame>
);

/* 5. SIZE GUIDE MODAL */
export const SizeGuideModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => (
  <ModalFrame isOpen={isOpen} onClose={onClose} title="SIZE GUIDE — BOXY STREETWEAR FIT">
    <div className="space-y-4">
      <p className="text-xs text-[#0F0F0F]/75 leading-relaxed">
        All PlugFit Archive 01 tops and outerwear are cut in an architectural
        dropped-shoulder boxy silhouette. Take your true size for the intended
        drape, or size down one for a closer standard fit.
      </p>

      <div className="overflow-x-auto border border-[#0F0F0F]/15 bg-white/75">
        <table className="w-full text-xs text-center font-mono-spec">
          <thead className="bg-[#0D0D0D] text-white text-[10px] tracking-[0.14em] uppercase">
            <tr>
              <th className="py-2.5 px-3">SIZE</th>
              <th className="py-2.5 px-3">CHEST (CM)</th>
              <th className="py-2.5 px-3">LENGTH (CM)</th>
              <th className="py-2.5 px-3">SHOULDER (CM)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#0F0F0F]/10">
            {[
              ['S', '58', '69', '53'],
              ['M', '61', '71', '56'],
              ['L', '64', '74', '59'],
              ['XL', '67', '76', '62'],
              ['XXL', '70', '78', '65'],
            ].map(([sz, c, l, s]) => (
              <tr key={sz}>
                <td className="py-2.5 font-bold">{sz}</td>
                <td className="py-2.5">{c}</td>
                <td className="py-2.5">{l}</td>
                <td className="py-2.5">{s}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pt-2 border-t border-[#0F0F0F]/12 space-y-2">
        <p className="font-mono-spec text-[10px] font-bold tracking-[0.14em] uppercase text-[#0F0F0F]/65">
          TECHNICAL FLAT SKETCH &amp; SAMBUNGAN KANCING 300 GSM
        </p>
        <div className="border border-[#0F0F0F]/12 bg-white p-2">
          <img
            src={`${import.meta.env.BASE_URL}tech/technical-flat-sketch.jpg`}
            alt="Technical flat sketch ukuran dan titik kancing modular PlugFit"
            className="w-full h-auto object-contain"
          />
        </div>
      </div>
    </div>
  </ModalFrame>
);

/* 6. NEW ARRIVALS / SEARCH OVERLAY */
export const NewArrivalsSearchModal: React.FC<{
  isOpen: boolean;
  currency: Currency;
  onClose: () => void;
  onPickProduct: (productIndex: number) => void;
}> = ({ isOpen, currency, onClose, onPickProduct }) => {
  const [query, setQuery] = useState('');

  const filtered = PRODUCTS.map((p, idx) => ({ p, idx })).filter(
    ({ p }) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <ModalFrame
      isOpen={isOpen}
      onClose={onClose}
      title="ARCHIVE 01 — MODULAR BASE CATALOG"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#0F0F0F]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari komponen PlugFit (Base Tee, Olive, Black, Cream, Charcoal)..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#0F0F0F]/20 text-xs focus:outline-none focus:border-[#0F0F0F]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filtered.map(({ p, idx }) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onPickProduct(idx);
                onClose();
              }}
              className="group p-3 bg-white/75 border border-[#0F0F0F]/12 hover:border-[#0F0F0F] text-left transition-all cursor-pointer"
            >
              <div className="aspect-[3/4] bg-[#F5F5F3] flex items-center justify-center p-2 overflow-hidden">
                <img
                  src={p.colorways[0].frontImage}
                  alt={p.name}
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <p className="mt-2 font-display font-bold text-[11px] uppercase tracking-[0.04em] leading-snug">
                {p.name}
              </p>
              <p className="mt-0.5 font-mono-spec text-[10.5px] text-[#0F0F0F]/65">
                {formatPrice(p.priceIDR, p.priceUSD, currency)}
              </p>
            </button>
          ))}
        </div>
      </div>
    </ModalFrame>
  );
};
