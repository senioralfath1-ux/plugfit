import type { GarmentSize } from './products';

const baseUrl = import.meta.env.BASE_URL;
const ASSET_VER = '20261212-3';
const heroImg = (file: string) => `${baseUrl}hero/${file}?v=${ASSET_VER}`;
const garmentImg = (file: string) => `${baseUrl}garments/${file}?v=${ASSET_VER}`;
const modImg = (file: string) => `${baseUrl}modular/${file}?v=${ASSET_VER}`;

export interface HeroSlide {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  secondaryImage?: string;
  secondaryImageAlt?: string;
  bgTone: string;
  priceIDR: number;
  priceUSD: number;
  preset: {
    baseId: string;
    sleeveId: string;
    headId: 'none' | 'hoodie' | 'kerah';
    headColorId: string;
  };
}

export interface SimulatorBase {
  id: string;
  name: string;
  productId: string;
  priceIDR: number;
  priceUSD: number;
  image: string;
  hex: string;
}

export interface ModularSleeve {
  id: string;
  name: string;
  shortLabel: string;
  priceIDR: number;
  priceUSD: number;
  overlayImage: string | null;
  cardImage: string | null;
  hex: string;
}

export interface ModularHeadColor {
  id: string;
  name: string;
  hex: string;
  backLayer: string | null;
  frontLayer: string | null;
  cardImage: string;
  priceIDR?: number;
  priceUSD?: number;
}

export interface ModularHeadOption {
  id: 'none' | 'hoodie' | 'kerah';
  name: string;
  priceIDR: number;
  priceUSD: number;
  colors: ModularHeadColor[];
}

export type CatalogCategory = 'Semua' | 'Base' | 'Sleeve' | 'Top / Head';

export interface CatalogProductItem {
  id: string;
  category: Exclude<CatalogCategory, 'Semua'>;
  name: string;
  subtitle: string;
  priceIDR: number;
  priceUSD: number;
  image: string;
  hex?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-plug-in',
    number: '01',
    title: 'PLUG IN.',
    subtitle: 'Modular Base Hitam + Sleeve Flannel + Kerah Flannel',
    image: heroImg('hero-flannel-hitam-front.jpg'),
    imageAlt:
      'Model studio faceless memakai PlugFit Modular Base Hitam dengan Sleeve Flannel Plaid dan Kerah Flannel tampak depan',
    secondaryImage: heroImg('hero-flannel-hitam-back34.jpg'),
    secondaryImageAlt:
      'Model studio faceless memakai PlugFit Modular Base Hitam dengan Sleeve Flannel Plaid dan Kerah Flannel tampak belakang 3/4',
    bgTone: '#F2F2F0',
    priceIDR: 795000,
    priceUSD: 52,
    preset: {
      baseId: 'base-black',
      sleeveId: 'flannel',
      headId: 'kerah',
      headColorId: 'flannel',
    },
  },
  {
    id: 'slide-layered',
    number: '02',
    title: 'LAYERED.',
    subtitle: 'Modular Base Olive + Half-Sleeve Cream Flame',
    image: heroImg('hero-olive-flame-faceless.jpg'),
    imageAlt:
      'Model studio faceless memakai PlugFit Modular Base Olive dengan port kancing leher dan Half-Sleeve Cream Flame',
    secondaryImage: heroImg('hero-flannel-cream-side.jpg'),
    secondaryImageAlt:
      'Model studio faceless memakai PlugFit Modular Base Cream dengan Sleeve Flannel Plaid dan Kerah Flannel',
    bgTone: '#F0F0EE',
    priceIDR: 650000,
    priceUSD: 42,
    preset: {
      baseId: 'base-olive',
      sleeveId: 'flame',
      headId: 'none',
      headColorId: 'cream',
    },
  },
  {
    id: 'slide-archive-01',
    number: '03',
    title: 'ARCHIVE 01',
    subtitle: 'Modular Base Cream + Sleeve Flannel + Kerah Flannel',
    image: heroImg('hero-flannel-cream-side.jpg'),
    imageAlt:
      'Model studio faceless memakai PlugFit Modular Base Cream Archive 01 dengan Sleeve Flannel Plaid dan Kerah Flannel',
    secondaryImage: heroImg('hero-flannel-hitam-front.jpg'),
    secondaryImageAlt:
      'Model studio faceless memakai PlugFit Modular Base Hitam dengan Sleeve Flannel Plaid dan Kerah Flannel',
    bgTone: '#F2F2F0',
    priceIDR: 795000,
    priceUSD: 52,
    preset: {
      baseId: 'base-cream',
      sleeveId: 'flannel',
      headId: 'kerah',
      headColorId: 'flannel',
    },
  },
];

export const SIMULATOR_BASES: SimulatorBase[] = [
  {
    id: 'base-olive',
    name: 'Modular Base Olive',
    productId: 'modular-base-tee',
    priceIDR: 465000,
    priceUSD: 30,
    image: garmentImg('base-olive-front.png'),
    hex: '#4A5240',
  },
  {
    id: 'base-black',
    name: 'Modular Base Hitam',
    productId: 'modular-base-tee',
    priceIDR: 465000,
    priceUSD: 30,
    image: garmentImg('base-black-front.png'),
    hex: '#18191C',
  },
  {
    id: 'base-cream',
    name: 'Modular Base Cream',
    productId: 'modular-base-tee',
    priceIDR: 465000,
    priceUSD: 30,
    image: garmentImg('base-cream-front.png'),
    hex: '#E5DFD3',
  },
  {
    id: 'base-charcoal',
    name: 'Modular Base Charcoal',
    productId: 'modular-base-tee',
    priceIDR: 465000,
    priceUSD: 30,
    image: garmentImg('base-charcoal-front.png'),
    hex: '#3A3D42',
  },
];

export const MODULAR_SLEEVES: ModularSleeve[] = [
  {
    id: 'none',
    name: 'Tanpa Sleeve',
    shortLabel: 'Tanpa',
    priceIDR: 0,
    priceUSD: 0,
    overlayImage: null,
    cardImage: null,
    hex: '#E5E5E2',
  },
  {
    id: 'yakuza',
    name: 'Sleeve Black Yakuza',
    shortLabel: 'Yakuza',
    priceIDR: 195000,
    priceUSD: 13,
    overlayImage: modImg('sleeve-yakuza.png'),
    cardImage: modImg('sleeve-yakuza-card.png'),
    hex: '#2B1719',
  },
  {
    id: 'flame',
    name: 'Sleeve Cream Flame',
    shortLabel: 'Flame',
    priceIDR: 185000,
    priceUSD: 12,
    overlayImage: modImg('sleeve-flame.png'),
    cardImage: modImg('sleeve-flame-card.png'),
    hex: '#DFD8C8',
  },
  {
    id: 'plain-cream',
    name: 'Sleeve Polos Cream',
    shortLabel: 'Polos Cream',
    priceIDR: 155000,
    priceUSD: 10,
    overlayImage: modImg('sleeve-plain-cream.png'),
    cardImage: modImg('sleeve-plain-cream-card.png'),
    hex: '#EAE5D8',
  },
  {
    id: 'plain-black',
    name: 'Sleeve Polos Hitam',
    shortLabel: 'Polos Hitam',
    priceIDR: 155000,
    priceUSD: 10,
    overlayImage: modImg('sleeve-plain-black.png'),
    cardImage: modImg('sleeve-plain-black-card.png'),
    hex: '#191A1D',
  },
  {
    id: 'plain-olive',
    name: 'Sleeve Polos Olive',
    shortLabel: 'Polos Olive',
    priceIDR: 155000,
    priceUSD: 10,
    overlayImage: modImg('sleeve-plain-olive.png'),
    cardImage: modImg('sleeve-plain-olive-card.png'),
    hex: '#4A5240',
  },
  {
    id: 'flannel',
    name: 'Sleeve Flannel Plaid',
    shortLabel: 'Flannel',
    priceIDR: 185000,
    priceUSD: 12,
    overlayImage: modImg('sleeve-flannel.png'),
    cardImage: modImg('sleeve-flannel-card.png'),
    hex: '#2F3136',
  },
];

export const MODULAR_HEADS: ModularHeadOption[] = [
  {
    id: 'none',
    name: 'Tanpa Head',
    priceIDR: 0,
    priceUSD: 0,
    colors: [],
  },
  {
    id: 'hoodie',
    name: 'Hood',
    priceIDR: 175000,
    priceUSD: 12,
    colors: [
      {
        id: 'cream',
        name: 'Cream',
        hex: '#E6DFD2',
        backLayer: modImg('hood-cream-back.png'),
        frontLayer: modImg('hood-cream-front.png'),
        cardImage: modImg('hood-cream-card.png'),
      },
      {
        id: 'black',
        name: 'Hitam',
        hex: '#17181B',
        backLayer: modImg('hood-black-back.png'),
        frontLayer: modImg('hood-black-front.png'),
        cardImage: modImg('hood-black-card.png'),
      },
    ],
  },
  {
    id: 'kerah',
    name: 'Kerah',
    priceIDR: 135000,
    priceUSD: 9,
    colors: [
      {
        id: 'cream',
        name: 'Cream',
        hex: '#E9E3D7',
        backLayer: null,
        frontLayer: modImg('collar-cream.png'),
        cardImage: modImg('collar-cream-card.png'),
      },
      {
        id: 'black',
        name: 'Hitam',
        hex: '#18191C',
        backLayer: null,
        frontLayer: modImg('collar-black.png'),
        cardImage: modImg('collar-black-card.png'),
      },
      {
        id: 'flannel',
        name: 'Flannel',
        hex: '#2F3136',
        backLayer: null,
        frontLayer: modImg('collar-flannel.png'),
        cardImage: modImg('collar-flannel-card.png'),
        priceIDR: 145000,
        priceUSD: 10,
      },
    ],
  },
];

export const PRODUCT_LINE_CATALOG: CatalogProductItem[] = [
  ...SIMULATOR_BASES.map((b) => ({
    id: `cat-${b.id}`,
    category: 'Base' as const,
    name: b.name,
    subtitle: '300 GSM Heavyweight Base · Port Leher & Lengan',
    priceIDR: b.priceIDR,
    priceUSD: b.priceUSD,
    image: b.image,
    hex: b.hex,
  })),
  ...MODULAR_SLEEVES.filter((s) => s.id !== 'none' && s.cardImage).map((s) => ({
    id: `cat-sleeve-${s.id}`,
    category: 'Sleeve' as const,
    name: s.name,
    subtitle: 'Setengah Lengan (Siku ke Manset) · Snap-Lock Tersembunyi',
    priceIDR: s.priceIDR,
    priceUSD: s.priceUSD,
    image: s.cardImage!,
    hex: s.hex,
  })),
  {
    id: 'cat-hood-cream',
    category: 'Top / Head',
    name: 'Hood Attach Cream',
    subtitle: '300 GSM Heavy Fleece · Slot Leher Bersama',
    priceIDR: 175000,
    priceUSD: 12,
    image: modImg('hood-cream-card.png'),
    hex: '#E6DFD2',
  },
  {
    id: 'cat-hood-black',
    category: 'Top / Head',
    name: 'Hood Attach Hitam',
    subtitle: 'Obsidian Heavy Fleece · Slot Leher Bersama',
    priceIDR: 175000,
    priceUSD: 12,
    image: modImg('hood-black-card.png'),
    hex: '#17181B',
  },
  {
    id: 'cat-kerah-cream',
    category: 'Top / Head',
    name: 'Kerah Attach Cream',
    subtitle: 'Heavy Twill Shirt Collar · Slot Leher Bersama',
    priceIDR: 135000,
    priceUSD: 9,
    image: modImg('collar-cream-card.png'),
    hex: '#E9E3D7',
  },
  {
    id: 'cat-kerah-black',
    category: 'Top / Head',
    name: 'Kerah Attach Hitam',
    subtitle: 'Obsidian Twill Shirt Collar · Slot Leher Bersama',
    priceIDR: 135000,
    priceUSD: 9,
    image: modImg('collar-black-card.png'),
    hex: '#18191C',
  },
  {
    id: 'cat-kerah-flannel',
    category: 'Top / Head',
    name: 'Kerah Attach Flannel',
    subtitle: 'Brushed Flannel Plaid Collar · Slot Leher Bersama',
    priceIDR: 145000,
    priceUSD: 10,
    image: modImg('collar-flannel-card.png'),
    hex: '#2F3136',
  },
];

export const SIMULATOR_SIZES: GarmentSize[] = ['S', 'M', 'L', 'XL', 'XXL'];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'base-300gsm',
    question: 'Apa keunggulan Base Tee 300 GSM PlugFit?',
    answer:
      'Modular Base Tee terbuat dari 100% katun heavyweight combed 300 GSM dengan potongan oversized drop-shoulder boxy cut. Kainnya cukup kokoh menjaga siluet saat dipasangi half-sleeve, hood, maupun kerah tanpa terasa melorot atau tipis, dan tetap polos bebas grafis agar bebas dikombinasikan.',
  },
  {
    id: 'attach',
    question: 'Bagaimana mekanisme kancing jepret lengan & leher bekerja?',
    answer:
      'Setiap modul half-sleeve (panjang siku ke pergelangan) dilengkapi bibir atas berkancing jantan yang masuk 2–3 cm ke dalam pita penguat ujung lengan pendek Base Tee lalu terkunci "klik" 100% tersembunyi dari luar. Sementara port kancing datar di lingkar dalam rib leher dilapisi kain katun lembut sehingga logam tidak menyentuh kulit.',
  },
  {
    id: 'shared-neck',
    question: 'Bisakah Hood dan Kerah dipakai bersamaan?',
    answer:
      'Hood dan Kerah menggunakan titik port kancing universal yang sama di garis leher Base Tee, sehingga bersifat saling menggantikan (mutually exclusive) — Anda bisa menukar tampilan dari Hoodie streetwear menjadi Kerah kemeja dalam hitungan detik, atau melepas keduanya untuk memamerkan detail kerah berkancing.',
  },
  {
    id: 'care-shipping',
    question: 'Cara pencucian & pengiriman studio Jakarta',
    answer:
      'Lepas modul sebelum mencuci dengan air dingin dan jemur mendatar agar kualitas 300 GSM dan port kancing tetap awet bertahun-tahun. Semua pesanan dari studio Jakarta dikirim setiap hari kerja ke seluruh Indonesia & internasional.',
  },
];
