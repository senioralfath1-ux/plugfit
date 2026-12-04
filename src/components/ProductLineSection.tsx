import React, { useState } from 'react';
import {
  PRODUCT_LINE_CATALOG,
  type CatalogCategory,
} from '../data/modular';
import { formatPrice, type Currency } from '../data/products';

interface ProductLineSectionProps {
  currency: Currency;
}

const TABS: CatalogCategory[] = ['Semua', 'Base', 'Sleeve', 'Top / Head'];

export const ProductLineSection: React.FC<ProductLineSectionProps> = ({
  currency,
}) => {
  const [activeTab, setActiveTab] = useState<CatalogCategory>('Semua');

  const items = PRODUCT_LINE_CATALOG.filter(
    (item) => activeTab === 'Semua' || item.category === activeTab
  );

  return (
    <section
      id="lini"
      aria-label="Lini Produk Modular PlugFit"
      className="max-w-[1200px] mx-auto px-5 py-16 md:py-20 bg-white"
    >
      {/* Header & Filter Pills */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold text-[32px] md:text-[36px] tracking-[-0.02em] text-[#111111]">
            Lini Produk
          </h2>
          <p className="mt-1 text-[13px] text-[#555555]">
            Komponen modular PlugFit Archive 01 — Base Tee 300 GSM polos,
            setengah lengan (Half-Sleeve), serta Hood &amp; Kerah lepas-pasang
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const active = tab === activeTab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                aria-pressed={active}
                className={`min-h-[42px] px-5 rounded-full border text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#111111] border-[#111111] hover:bg-[#111111]/5'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* Product Grid — Clean editorial cards WITHOUT "Coba di simulator" button */}
      <div className="mt-7 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
        {items.map((item) => (
          <article key={item.id} className="group flex flex-col gap-2.5">
            <div className="bg-[#F2F2F0] aspect-[3/4] overflow-hidden flex items-center justify-center p-3">
              <img
                src={item.image}
                alt={item.name}
                draggable={false}
                className="w-full h-full object-contain transition-transform duration-500 ease-out group-hover:scale-105 select-none"
                style={{
                  filter: 'drop-shadow(6px 14px 14px rgba(0, 0, 0, 0.12))',
                }}
              />
            </div>

            <div className="text-[11px] font-mono-spec tracking-[0.14em] uppercase text-[#555555]">
              {item.category}
            </div>

            <div className="flex items-start justify-between gap-3 text-[14px]">
              <div>
                <h3 className="font-semibold text-[#111111] leading-snug">
                  {item.name}
                </h3>
                <p className="text-[11.5px] text-[#666666] mt-0.5">
                  {item.subtitle}
                </p>
              </div>
              <span className="font-mono-spec font-semibold text-[#111111] shrink-0">
                {formatPrice(item.priceIDR, item.priceUSD, currency)}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
