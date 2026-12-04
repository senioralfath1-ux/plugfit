import React from 'react';

const baseUrl = import.meta.env.BASE_URL;

interface TechPanel {
  badge: string;
  title: string;
  description: string;
  image: string;
  alt: string;
}

const TECH_PANELS: TechPanel[] = [
  {
    badge: 'SLOT LENGAN SETENGAH',
    title: 'Port Ujung Lengan Tersembunyi',
    description:
      'Pita penguat katun di balik lipatan lengan pendek Base Tee menahan kancing betina profil datar. Ujung half-sleeve masuk 2–3 cm ke dalam lubang lengan lalu diklik rapat — hasil akhirnya 100% tersembunyi dari luar.',
    image: `${baseUrl}tech/sleeve-port-3step.jpg`,
    alt: 'Diagram 3 langkah pemasangan port kancing jepret tersembunyi pada ujung lengan',
  },
  {
    badge: 'SLOT LEHER UNIVERSAL',
    title: 'Tukar Modul Hood & Kerah',
    description:
      'Hood dan Kerah menggunakan titik port kancing simetris yang sama di bagian dalam lingkar rib leher Base Tee. Keduanya saling menggantikan — Anda bisa berganti gaya Hoodie kasual ke Kerah kemeja tanpa sambungan logam menyentuh kulit.',
    image: `${baseUrl}tech/neck-port-3step.jpg`,
    alt: 'Diagram 3 langkah pertukaran modul Hood dan Kerah pada port garis leher yang sama',
  },
];

export const ModularTechSection: React.FC = () => {
  return (
    <section
      id="cara-kerja"
      aria-label="Cara kerja sistem kancing modular PlugFit"
      className="w-full bg-white border-t border-[#E8E8E8] py-16 md:py-20 px-5"
    >
      <div className="max-w-[1200px] mx-auto">
        <div className="max-w-2xl">
          <p className="font-mono-spec text-[11px] font-semibold tracking-[0.16em] uppercase text-[#555555]">
            MEKANISME KONSTRUKSI · SNAP-LOCK SYSTEM
          </p>
          <h2 className="mt-1.5 font-display font-extrabold text-[32px] md:text-[36px] tracking-[-0.02em] text-[#111111]">
            Cara Kerja Port Tersembunyi
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#555555]">
            Setiap Base Tee 300 GSM dibangun dengan presisi port kancing jepret
            matte gunmetal agar modul half-sleeve, hood, dan kerah jatuh alami
            layaknya satu pakaian utuh.
          </p>
        </div>

        {/* 2-Column Sleeve & Neck Port Walkthroughs */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {TECH_PANELS.map((panel) => (
            <article
              key={panel.title}
              className="border border-[#111111]/12 bg-[#F8F8F6] flex flex-col overflow-hidden"
            >
              <div className="bg-white border-b border-[#111111]/10 overflow-hidden">
                <img
                  src={panel.image}
                  alt={panel.alt}
                  loading="lazy"
                  draggable={false}
                  className="w-full h-auto object-cover select-none"
                />
              </div>
              <div className="p-5 sm:p-6 space-y-2 flex-1">
                <p className="font-mono-spec text-[10.5px] font-bold tracking-[0.15em] uppercase text-[#111111]/60">
                  {panel.badge}
                </p>
                <h3 className="font-display font-extrabold text-[19px] text-[#111111]">
                  {panel.title}
                </h3>
                <p className="text-[13px] leading-relaxed text-[#444444]">
                  {panel.description}
                </p>
              </div>
            </article>
          ))}
        </div>

        {/* Wide Technical Flat Sketch & Architecture Card */}
        <div className="mt-6 border border-[#111111]/12 bg-[#F8F8F6] p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-center">
          <div className="bg-white border border-[#111111]/10 p-2 sm:p-3 overflow-hidden">
            <img
              src={`${baseUrl}tech/technical-flat-sketch.jpg`}
              alt="Technical flat sketch dan exploded view sistem kaos modular PlugFit"
              loading="lazy"
              draggable={false}
              className="w-full h-auto object-contain select-none"
            />
          </div>

          <div className="space-y-4">
            <div>
              <p className="font-mono-spec text-[10.5px] font-bold tracking-[0.15em] uppercase text-[#111111]/60">
                TECHNICAL BLUEPRINT · ARCHIVE 01
              </p>
              <h3 className="mt-1 font-display font-extrabold text-[22px] tracking-[-0.015em] text-[#111111]">
                Standar Konstruksi 4-Slot
              </h3>
            </div>

            <ul className="space-y-2.5 text-[13px] text-[#333333] leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 w-1.5 h-1.5 bg-[#111111] shrink-0" />
                <span>
                  <strong>Base 300 GSM Polos:</strong> Kanvas drop-shoulder
                  lengan siku dengan port kancing jepret leher &amp; ujung
                  lengan.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 w-1.5 h-1.5 bg-[#111111] shrink-0" />
                <span>
                  <strong>Half-Length Sleeves:</strong> Panjang siku ke manset
                  pergelangan — dikunci ke dalam bibir lengan pendek base.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 w-1.5 h-1.5 bg-[#111111] shrink-0" />
                <span>
                  <strong>Shared Neck Port:</strong> Hood &amp; Kerah memakai
                  jarak titik kancing universal sehingga dapat saling ditukar.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 w-1.5 h-1.5 bg-[#111111] shrink-0" />
                <span>
                  <strong>Lapisan Pelindung Kulit:</strong> Katun lembut di
                  bagian dalam pita kancing menjaga kenyamanan saat dipakai.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
