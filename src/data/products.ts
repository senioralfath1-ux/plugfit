export type Currency = 'IDR' | 'USD';

export type GarmentSize = 'S' | 'M' | 'L' | 'XL' | 'XXL';

export interface Colorway {
  id: string;
  name: string;
  shortLabel: string;
  hex: string;
  textHex: string;
  frontImage: string;
  backImage: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  rackShortName: string;
  category: string;
  priceIDR: number;
  priceUSD: number;
  sideImage: string;
  rackScale: number;
  description: string;
  specs: string[];
  sizes: GarmentSize[];
  colorways: Colorway[];
}

export interface CartItem {
  key: string;
  productId: string;
  productName: string;
  colorwayId: string;
  colorwayName: string;
  colorwayHex: string;
  size: GarmentSize;
  quantity: number;
  priceIDR: number;
  priceUSD: number;
  image: string;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  items: CartItem[];
  totalIDR: number;
  totalUSD: number;
  currency: Currency;
  customerName: string;
  email: string;
  city: string;
  paymentMethod: string;
  status: 'CONFIRMED' | 'PACKING STUDIO';
}

const asset = (file: string): string =>
  `${import.meta.env.BASE_URL}garments/${file}`;

export const formatPrice = (
  amountIDR: number,
  amountUSD: number,
  currency: Currency
): string => {
  if (currency === 'USD') {
    return `$${amountUSD.toFixed(2)}`;
  }
  return `Rp ${amountIDR.toLocaleString('id-ID')}`;
};

export interface RackShowcaseItem {
  id: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  colorLabel: string;
  hex: string;
  priceIDR: number;
  priceUSD: number;
  simBaseId: string;
  simSleeveId: string;
  productColorwayIndex: number;
  sideImage: string;
  frontImage: string;
  backImage: string;
}

export const RACK_SHOWCASES: RackShowcaseItem[] = [
  {
    id: 'olive-yakuza',
    shortLabel: 'OLIVE × YAKUZA',
    title: 'MODULAR CROSS-MIX — OLIVE × YAKUZA',
    subtitle:
      'Base Heavyweight Olive 300 GSM + Half-Sleeve Black Yakuza · Kancing Jepret Tersembunyi',
    colorLabel: 'Olive × Black Yakuza',
    hex: '#4A5240',
    priceIDR: 645000,
    priceUSD: 41,
    simBaseId: 'base-olive',
    simSleeveId: 'yakuza',
    productColorwayIndex: 0,
    sideImage: asset('rack-olive-yakuza-side.png'),
    frontImage: asset('rack-olive-yakuza-front.png'),
    backImage: asset('rack-olive-yakuza-back.png'),
  },
  {
    id: 'cream-flame',
    shortLabel: 'CREAM × FLAME',
    title: 'MODULAR CROSS-MIX — CREAM × FLAME',
    subtitle:
      'Base Heavyweight Cream 300 GSM + Half-Sleeve Cream Flame · Kancing Jepret Tersembunyi',
    colorLabel: 'Cream × Cream Flame',
    hex: '#E5DFD3',
    priceIDR: 625000,
    priceUSD: 40,
    simBaseId: 'base-cream',
    simSleeveId: 'flame',
    productColorwayIndex: 2,
    sideImage: asset('rack-cream-flame-side.png'),
    frontImage: asset('rack-cream-flame-front.png'),
    backImage: asset('rack-cream-flame-back.png'),
  },
];

export const RACK_SHOWCASE = RACK_SHOWCASES[0];

export const PRODUCTS: Product[] = [
  {
    id: 'modular-base-tee',
    slug: 'modular-base-tee',
    name: 'MODULAR BASE TEE 300 GSM',
    rackShortName: 'PlugFit Modular Base Tee 300 GSM',
    category: 'MODULAR BASE',
    priceIDR: 465000,
    priceUSD: 30,
    sideImage: asset('rack-olive-yakuza-side.png'),
    rackScale: 1.0,
    description:
      'Kanvas utama sistem PlugFit dengan potongan oversized drop-shoulder boxy cut dari katun heavyweight combed 300 GSM. Polos tanpa grafis dada, dilengkapi port kancing jepret matte gunmetal tersembunyi di lingkar dalam rib leher (untuk Hood atau Kerah) dan di tepi dalam ujung lengan pendek (untuk pasangan half-sleeve).',
    specs: [
      'Katun heavyweight 300 GSM combed cotton drape kokoh & natural',
      'Potongan oversized drop-shoulder lengan pendek mencapai area siku',
      'Port kancing jepret matte gunmetal simetris di bagian dalam rib leher',
      'Pita penguat & kancing tersembunyi di tepi dalam ujung lengan pendek',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'washed-olive',
        name: 'WASHED OLIVE',
        shortLabel: 'OLIVE',
        hex: '#4A5240',
        textHex: '#F5F5F0',
        frontImage: asset('base-olive-front.png'),
        backImage: asset('base-olive-back.png'),
      },
      {
        id: 'obsidian-black',
        name: 'OBSIDIAN BLACK',
        shortLabel: 'BLACK',
        hex: '#18191C',
        textHex: '#FFFFFF',
        frontImage: asset('base-black-front.png'),
        backImage: asset('base-black-back.png'),
      },
      {
        id: 'off-white-cream',
        name: 'OFF-WHITE CREAM',
        shortLabel: 'CREAM',
        hex: '#E5DFD3',
        textHex: '#141414',
        frontImage: asset('base-cream-front.png'),
        backImage: asset('base-cream-back.png'),
      },
      {
        id: 'washed-charcoal',
        name: 'WASHED CHARCOAL',
        shortLabel: 'CHARCOAL',
        hex: '#3A3D42',
        textHex: '#FFFFFF',
        frontImage: asset('base-charcoal-front.png'),
        backImage: asset('base-charcoal-back.png'),
      },
    ],
  },
];
