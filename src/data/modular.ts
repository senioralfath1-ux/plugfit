import type { GarmentSize } from './products';

const baseUrl = import.meta.env.BASE_URL;
const heroImg = (file: string) => `${baseUrl}hero/${file}`;
const garmentImg = (file: string) => `${baseUrl}garments/${file}`;
const modImg = (file: string) => `${baseUrl}modular/${file}`;

export interface HeroSlide {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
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
    subtitle: 'Core Tee Hitam + Sleeve Plaid + Kerah Plaid',
    image: heroImg('hero-1.jpg'),
    imageAlt: 'Model memakai PlugFit Core Tee Hitam dengan Sleeve dan Kerah Plaid',
    bgTone: '#E8E8E5',
    priceIDR: 753000,
    priceUSD: 49,
    preset: {
      baseId: 'core-black',
      sleeveId: 'plaid',
      headId: 'kerah',
      headColorId: 'plaid',
    },
  },
  {
    id: 'slide-layered',
    number: '02',
    title: 'LAYERED.',
    subtitle: 'Core Tee Hitam + Sleeve Cream Modular Fit',
    image: heroImg('hero-2.jpg'),
    imageAlt: 'Model memakai PlugFit layered streetwear tee dengan Sleeve Cream',
    bgTone: '#DEDEDB',
    priceIDR: 614000,
    priceUSD: 40,
    preset: {
      baseId: 'core-black',
      sleeveId: 'cream',
      headId: 'none',
      headColorId: 'black',
    },
  },
  {
    id: 'slide-archive-01',
    number: '03',
    title: 'ARCHIVE 01',
    subtitle: 'Core Tee Charcoal + Sleeve Dragon + Hoodie',
    image: heroImg('hero-3.jpg'),
    imageAlt: 'Model studio memakai koleksi PlugFit Archive 01 layered look',
    bgTone: '#EAEAE7',
    priceIDR: 883000,
    priceUSD: 58,
    preset: {
      baseId: 'core-charcoal',
      sleeveId: 'dragon',
      headId: 'hoodie',
      headColorId: 'black',
    },
  },
];

export const SIMULATOR_BASES: SimulatorBase[] = [
  {
    id: 'core-white',
    name: 'Core Tee Putih',
    productId: 'core-heavyweight-tee',
    priceIDR: 465000,
    priceUSD: 30,
    image: garmentImg('core-tee-white-front.png'),
    hex: '#EEEDE8',
  },
  {
    id: 'core-black',
    name: 'Core Tee Hitam',
    productId: 'core-heavyweight-tee',
    priceIDR: 465000,
    priceUSD: 30,
    image: garmentImg('core-tee-black-front.png'),
    hex: '#1D1D20',
  },
  {
    id: 'core-charcoal',
    name: 'Core Tee Charcoal',
    productId: 'core-heavyweight-tee',
    priceIDR: 465000,
    priceUSD: 30,
    image: garmentImg('core-tee-charcoal-front.png'),
    hex: '#3C3D42',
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
    id: 'black',
    name: 'Sleeve Hitam',
    shortLabel: 'Hitam',
    priceIDR: 149000,
    priceUSD: 10,
    overlayImage: modImg('sleeve-black.png'),
    cardImage: modImg('sleeve-black-card.png'),
    hex: '#18181A',
  },
  {
    id: 'white',
    name: 'Sleeve Putih',
    shortLabel: 'Putih',
    priceIDR: 149000,
    priceUSD: 10,
    overlayImage: modImg('sleeve-white.png'),
    cardImage: modImg('sleeve-white-card.png'),
    hex: '#ECEBE6',
  },
  {
    id: 'cream',
    name: 'Sleeve Cream',
    shortLabel: 'Cream',
    priceIDR: 149000,
    priceUSD: 10,
    overlayImage: modImg('sleeve-cream.png'),
    cardImage: modImg('sleeve-cream-card.png'),
    hex: '#E4D6B8',
  },
  {
    id: 'plaid',
    name: 'Sleeve Plaid',
    shortLabel: 'Plaid',
    priceIDR: 179000,
    priceUSD: 12,
    overlayImage: modImg('sleeve-plaid.png'),
    cardImage: modImg('sleeve-plaid-card.png'),
    hex: '#4A4B4E',
  },
  {
    id: 'dragon',
    name: 'Sleeve Dragon',
    shortLabel: 'Dragon',
    priceIDR: 219000,
    priceUSD: 15,
    overlayImage: modImg('sleeve-dragon.png'),
    cardImage: modImg('sleeve-dragon-card.png'),
    hex: '#9E1F28',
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
    name: 'Hoodie',
    priceIDR: 199000,
    priceUSD: 13,
    colors: [
      {
        id: 'black',
        name: 'Hitam',
        hex: '#161618',
        backLayer: modImg('hood-black-back.png'),
        frontLayer: modImg('hood-black-front.png'),
        cardImage: modImg('hood-black-card.png'),
      },
      {
        id: 'white',
        name: 'Putih',
        hex: '#EAE9E4',
        backLayer: modImg('hood-white-back.png'),
        frontLayer: modImg('hood-white-front.png'),
        cardImage: modImg('hood-white-card.png'),
      },
      {
        id: 'plaid',
        name: 'Plaid',
        hex: '#525357',
        backLayer: modImg('hood-plaid-back.png'),
        frontLayer: modImg('hood-plaid-front.png'),
        cardImage: modImg('hood-plaid-card.png'),
      },
    ],
  },
  {
    id: 'kerah',
    name: 'Kerah',
    priceIDR: 109000,
    priceUSD: 8,
    colors: [
      {
        id: 'white',
        name: 'Putih',
        hex: '#F0EFEA',
        backLayer: null,
        frontLayer: modImg('collar-white.png'),
        cardImage: modImg('collar-white-card.png'),
      },
      {
        id: 'black',
        name: 'Hitam',
        hex: '#18181A',
        backLayer: null,
        frontLayer: modImg('collar-black.png'),
        cardImage: modImg('collar-black-card.png'),
      },
      {
        id: 'plaid',
        name: 'Plaid',
        hex: '#58595D',
        backLayer: null,
        frontLayer: modImg('collar-plaid.png'),
        cardImage: modImg('collar-plaid-card.png'),
      },
    ],
  },
];

export const PRODUCT_LINE_CATALOG: CatalogProductItem[] = [
  ...SIMULATOR_BASES.map((b) => ({
    id: `cat-${b.id}`,
    category: 'Base' as const,
    name: b.name,
    subtitle: '300 GSM Combed Cotton Modular Base',
    priceIDR: b.priceIDR,
    priceUSD: b.priceUSD,
    image: b.image,
    hex: b.hex,
  })),
  ...MODULAR_SLEEVES.filter((s) => s.id !== 'none' && s.cardImage).map((s) => ({
    id: `cat-sleeve-${s.id}`,
    category: 'Sleeve' as const,
    name: s.name,
    subtitle: 'Detachable Under-Cuff Snap-Lock Pair',
    priceIDR: s.priceIDR,
    priceUSD: s.priceUSD,
    image: s.cardImage!,
    hex: s.hex,
  })),
  {
    id: 'cat-hood-black',
    category: 'Top / Head',
    name: 'Hoodie Attach Hitam',
    subtitle: 'Heavy French Terry + Metal Aglets',
    priceIDR: 199000,
    priceUSD: 13,
    image: modImg('hood-black-card.png'),
    hex: '#161618',
  },
  {
    id: 'cat-hood-white',
    category: 'Top / Head',
    name: 'Hoodie Attach Putih',
    subtitle: 'Chalk Terry + Brushed Grommets',
    priceIDR: 199000,
    priceUSD: 13,
    image: modImg('hood-white-card.png'),
    hex: '#EAE9E4',
  },
  {
    id: 'cat-hood-plaid',
    category: 'Top / Head',
    name: 'Hoodie Attach Plaid',
    subtitle: 'Woven Check Flannel Hood Layer',
    priceIDR: 199000,
    priceUSD: 13,
    image: modImg('hood-plaid-card.png'),
    hex: '#525357',
  },
  {
    id: 'cat-kerah-white',
    category: 'Top / Head',
    name: 'Kerah Attach Putih',
    subtitle: '210 GSM Poplin Detachable Collar',
    priceIDR: 109000,
    priceUSD: 8,
    image: modImg('collar-white-card.png'),
    hex: '#F0EFEA',
  },
  {
    id: 'cat-kerah-black',
    category: 'Top / Head',
    name: 'Kerah Attach Hitam',
    subtitle: 'Obsidian Poplin Detachable Collar',
    priceIDR: 109000,
    priceUSD: 8,
    image: modImg('collar-black-card.png'),
    hex: '#18181A',
  },
  {
    id: 'cat-kerah-plaid',
    category: 'Top / Head',
    name: 'Kerah Attach Plaid',
    subtitle: 'Woven Flannel Check Collar',
    priceIDR: 109000,
    priceUSD: 8,
    image: modImg('collar-plaid-card.png'),
    hex: '#58595D',
  },
];

export const SIMULATOR_SIZES: GarmentSize[] = ['S', 'M', 'L', 'XL', 'XXL'];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'size',
    question: 'Panduan ukuran',
    answer:
      'Semua Base Tee PlugFit menggunakan potongan architectural boxy fit 300 GSM dalam ukuran S, M, L, XL, hingga XXL. Pilih ukuran biasa untuk siluet oversized khas Archive 01, atau turun satu ukuran jika menginginkan fit lebih pas. Klik "Size Guide" di simulator atau halaman produk untuk detail lebar dada dan panjang dalam cm.',
  },
  {
    id: 'attach',
    question: 'Cara pasang sleeve, hoodie, dan kerah',
    answer:
      'Setiap modul menggunakan sistem kancing micro-snap tersembunyi dan ritsleting internal YKK di bagian dalam kerah serta tepi lengan pendek. Cukup sejajarkan penanda warna di bagian dalam Base Tee, kaitkan snap-lock, lalu rapikan tepian kain — seluruh sambungan tertutup rapat seakan menyatu langsung.',
  },
  {
    id: 'shipping',
    question: 'Pengiriman dan penukaran',
    answer:
      'Pesanan dari studio Jakarta dikirim setiap hari kerja dengan kurir instan area Jabodetabek maupun pengiriman ekspres domestik & internasional. Penukaran ukuran atau modul dapat dilakukan dalam 7 hari setelah paket diterima selama hang-tag masih terpasang dan produk belum dicuci.',
  },
];
