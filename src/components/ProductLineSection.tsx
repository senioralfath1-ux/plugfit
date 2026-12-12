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
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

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
          <p className="font-mono-spec text-[10px] font-semibold tracking-[0.18em] uppercase text-[#555555] mb-1.5">
            ETALASE KOMPONEN · 3D GHOST MANNEQUIN
          </p>
          <h2 className="font-display font-extrabold text-[32px] md:text-[36px] tracking-[-0.02em] text-[#111111]">
            Lini Produk
          </h2>
          <p className="mt-1 text-[13px] text-[#555555]">
            Komponen modular Base Tee 300 GSM, Half-Sleeve, Hood &amp; Kerah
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

      {/* Product Grid — Volumetric 3D Ghost Mannequin cards WITHOUT "Coba di simulator" button */}
      <div className="mt-7 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
        {items.map((item) => {
          const isFailed = Boolean(failedImages[item.image]);
          return (
            <article key={item.id} className="group flex flex-col gap-2.5">
              <div className="relative bg-[radial-gradient(circle_at_50%_40%,#FBFBF9_0%,#F1F1EE_64%,#E6E6E1_100%)] border border-[#111111]/6 aspect-[3/4] overflow-hidden flex items-center justify-center p-3">
                {/* Volumetric 3D studio floor contact shadow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 w-[56%] h-3.5 rounded-full bg-black/14 blur-[7px] transition-transform duration-500 group-hover:scale-105"
                />

                {isFailed ? (
                  <div className="relative z-10 w-full h-full flex flex-col items-center justify-center gap-2.5 border border-dashed border-[#111111]/20 bg-white/40 px-4 text-center">
                    <span
                      className="w-8 h-8 rounded-full border border-black/25 shadow-xs"
                      style={{ backgroundColor: item.hex ?? '#2F3136' }}
                    />
                    <span className="font-mono-spec text-[10px] tracking-[0.14em] uppercase text-[#444444]">
                      Visual Studio Segera Hadir
                    </span>
                  </div>
                ) : (
                  <img
                    src={item.image}
                    alt={item.name}
                    draggable={false}
                    onError={() =>
                      setFailedImages((prev) => ({
                        ...prev,
                        [item.image]: true,
                      }))
                    }
                    className="relative z-10 w-full h-full object-contain transition-transform duration-500 ease-out group-hover:scale-105 select-none"
                    style={{
                      filter: 'drop-shadow(0 16px 20px rgba(0, 0, 0, 0.16))',
                    }}
                  />
                )}
              </div>

              <div className="text-[11px] font-mono-spec tracking-[0.14em] uppercase text-[#555555]">
                {item.category}
              </div>

              <div className="flex items-start justify-between gap-3 text-[14px]">
                <h3 className="font-semibold text-[#111111] leading-snug">
                  {item.name}
                </h3>
                <span className="font-mono-spec font-semibold text-[#111111] shrink-0">
                  {formatPrice(item.priceIDR, item.priceUSD, currency)}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
