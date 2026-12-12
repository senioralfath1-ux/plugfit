import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';
import { FAQ_ITEMS } from '../data/modular';

interface InfoFaqSectionProps {
  onOpenAbout: () => void;
  onOpenContact: () => void;
  onOpenOrders: () => void;
}

export const InfoFaqSection: React.FC<InfoFaqSectionProps> = ({
  onOpenAbout,
  onOpenContact,
  onOpenOrders,
}) => {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  return (
    <>
      <section
        id="info"
        aria-label="Informasi Produk PlugFit"
        className="max-w-[780px] mx-auto px-5 py-16 md:py-20 bg-white"
      >
        <h2 className="font-display font-extrabold text-[28px] md:text-[32px] tracking-[-0.02em] text-[#111111] mb-4">
          Info
        </h2>

        <div className="divide-y divide-[#DDDDDD] border-t border-b border-[#DDDDDD]">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="w-full min-h-[58px] py-3 flex items-center justify-between gap-4 text-left text-[15px] font-medium text-[#111111] hover:opacity-75 transition-opacity cursor-pointer"
                >
                  <span>{item.question}</span>
                  {isOpen ? (
                    <Minus className="w-4 h-4 shrink-0 text-[#111111]" />
                  ) : (
                    <Plus className="w-4 h-4 shrink-0 text-[#111111]" />
                  )}
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <p className="pb-5 text-[14px] leading-[1.7] text-[#555555]">
                        {item.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="bg-[#111111] text-white py-14 px-5 text-center flex flex-col items-center gap-3">
        <div className="font-display font-black text-[40px] sm:text-[46px] tracking-[-0.04em] leading-none">
          PlugFit
        </div>
        <p className="text-[13px] text-white/70">
          Plug in, never out. · Jakarta · Archive 01
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-6 text-[11px] font-semibold tracking-[0.14em] uppercase text-white/75">
          <button
            type="button"
            onClick={onOpenAbout}
            className="hover:text-[#6BE600] transition-colors cursor-pointer"
          >
            ABOUT
          </button>
          <button
            type="button"
            onClick={onOpenContact}
            className="hover:text-[#6BE600] transition-colors cursor-pointer"
          >
            CONTACT
          </button>
          <button
            type="button"
            onClick={onOpenOrders}
            className="hover:text-[#6BE600] transition-colors cursor-pointer"
          >
            ORDERS
          </button>
        </div>
      </footer>
    </>
  );
};
