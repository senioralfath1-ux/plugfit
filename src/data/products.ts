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

export const PRODUCTS: Product[] = [
  {
    id: 'poplin-oversized-ls-shirt',
    slug: 'ls-shirt',
    name: 'POPLIN OVERSIZED LS SHIRT',
    rackShortName: 'PlugFit Poplin Oversized LS Shirt - Chalk',
    category: 'SHIRTING',
    priceIDR: 790000,
    priceUSD: 52,
    sideImage: asset('ls-shirt-white-side.png'),
    rackScale: 1.0,
    description:
      'Cut in a clean, relaxed architectural silhouette from crisp 210 GSM combed cotton poplin. Unbranded and stripped back to pure form—anchored by pointed tailoring, tonal French seams, and matte mother-of-pearl buttons.',
    specs: [
      '210 GSM high-density combed cotton poplin',
      'Dropped-shoulder relaxed box tailoring with French seams',
      'Clean unbranded finish free of prints or external labels',
      'Matte tonal mother-of-pearl button placket throughout',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'chalk-white',
        name: 'CHALK WHITE',
        shortLabel: 'CHALK',
        hex: '#EEEDE8',
        textHex: '#111111',
        frontImage: asset('ls-shirt-white-front.png'),
        backImage: asset('ls-shirt-white-back.png'),
      },
      {
        id: 'slate-gray',
        name: 'SLATE GRAY',
        shortLabel: 'SLATE',
        hex: '#4A4E55',
        textHex: '#F3F3F1',
        frontImage: asset('ls-shirt-slate-front.png'),
        backImage: asset('ls-shirt-slate-back.png'),
      },
    ],
  },
  {
    id: 'archive-leather-rider-jacket',
    slug: 'leather-jacket',
    name: 'ARCHIVE LEATHER RIDER JACKET',
    rackShortName: 'PlugFit Archive Leather Rider - Obsidian',
    category: 'OUTERWEAR',
    priceIDR: 2650000,
    priceUSD: 175,
    sideImage: asset('leather-obsidian-side.png'),
    rackScale: 1.03,
    description:
      'Tailored from supple full-grain lambskin with an understated matte-satin grain and natural shoulder drape. Clean asymmetric zip front, minimal welt pockets, and zero excess branding let the hide construction speak for itself.',
    specs: [
      'Full-grain 1.1 mm drum-dyed lambskin leather',
      'Brushed steel YKK Excella front & pocket zippers',
      'Relaxed articulated sleeves with minimal cuff zips',
      'Breathable Bemberg cupro interior lining',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'obsidian',
        name: 'OBSIDIAN',
        shortLabel: 'OBSIDIAN',
        hex: '#161618',
        textHex: '#F3F3F1',
        frontImage: asset('leather-obsidian-front.png'),
        backImage: asset('leather-obsidian-back.png'),
      },
      {
        id: 'espresso',
        name: 'ESPRESSO',
        shortLabel: 'ESPRESSO',
        hex: '#3A2820',
        textHex: '#F3F3F1',
        frontImage: asset('leather-espresso-front.png'),
        backImage: asset('leather-espresso-back.png'),
      },
    ],
  },
  {
    id: 'washed-distressed-tank',
    slug: 'distressed-tank',
    name: 'WASHED DISTRESSED TANK',
    rackShortName: 'PlugFit Washed Distressed Tank - Charcoal',
    category: 'SLEEVELESS',
    priceIDR: 425000,
    priceUSD: 28,
    sideImage: asset('distressed-tank-black-side.png'),
    rackScale: 0.92,
    description:
      'Pure, unprinted 280 GSM pigment-dyed heavy cotton jersey finished through a multi-stage enzyme wash. Built completely plain so the sun-faded charcoal texture, bound rib collar, and subtle raw distressing carry the silhouette.',
    specs: [
      '280 GSM pigment-dyed heavyweight cotton jersey',
      'Minimalist unprinted surface with rich vintage wash fade',
      'Hand-finished hairline distressing along shoulder & hem',
      'Structured wide-shoulder sleeveless drape',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'charcoal',
        name: 'CHARCOAL',
        shortLabel: 'CHARCOAL',
        hex: '#252629',
        textHex: '#F3F3F1',
        frontImage: asset('distressed-tank-black-front.png'),
        backImage: asset('distressed-tank-black-back.png'),
      },
      {
        id: 'bone',
        name: 'BONE',
        shortLabel: 'BONE',
        hex: '#C7BCA9',
        textHex: '#141414',
        frontImage: asset('distressed-tank-bone-front.png'),
        backImage: asset('distressed-tank-bone-back.png'),
      },
    ],
  },
  {
    id: 'brushed-suede-bomber',
    slug: 'suede-bomber',
    name: 'BRUSHED SUEDE BOMBER',
    rackShortName: 'PlugFit Brushed Suede Bomber - Charcoal',
    category: 'OUTERWEAR',
    priceIDR: 2350000,
    priceUSD: 155,
    sideImage: asset('suede-charcoal-side.png'),
    rackScale: 1.03,
    description:
      'The quiet centerpiece of Archive 01. Cut in a relaxed boxy blouson block from velvety brushed calf suede with natural pile variation, tonal 2x2 rib-knit collar and cuffs, and clean metallic zip hardware.',
    specs: [
      'Velvety split calf suede with rich tonal nap variation',
      'Custom-knitted heavyweight 2x2 rib collar, cuffs & waistband',
      'Clean concealed zip pockets with brushed metal pulls',
      'Unbranded minimalist studio block with cupro lining',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'charcoal',
        name: 'CHARCOAL',
        shortLabel: 'CHARCOAL',
        hex: '#3E4042',
        textHex: '#F3F3F1',
        frontImage: asset('suede-charcoal-front.png'),
        backImage: asset('suede-charcoal-back.png'),
      },
      {
        id: 'forest',
        name: 'FOREST',
        shortLabel: 'FOREST',
        hex: '#26382E',
        textHex: '#F3F3F1',
        frontImage: asset('suede-forest-front.png'),
        backImage: asset('suede-forest-back.png'),
      },
    ],
  },
  {
    id: 'vintage-denim-jacket',
    slug: 'denim',
    name: 'VINTAGE TYPE-III DENIM JACKET',
    rackShortName: 'PlugFit Vintage Denim Jacket - Indigo',
    category: 'OUTERWEAR',
    priceIDR: 1450000,
    priceUSD: 95,
    sideImage: asset('denim-indigo-side.png'),
    rackScale: 0.99,
    description:
      'Boxy Type-III studio workwear jacket cut from 14 oz washed ring-spun cotton twill. Enzyme-aged for authentic seam roping and vertical fade character, finished cleanly with matte alloy shanks.',
    specs: [
      '14 oz enzyme-washed Japanese ring-spun cotton denim',
      'Classic boxy Type-III silhouette with twin back seam lines',
      'Matte gunmetal shank buttons & dual chest flap pockets',
      'Unbranded clean rear yoke and welt hand pockets',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'washed-indigo',
        name: 'WASHED INDIGO',
        shortLabel: 'INDIGO',
        hex: '#4E7294',
        textHex: '#F5F5F5',
        frontImage: asset('denim-indigo-front.png'),
        backImage: asset('denim-indigo-back.png'),
      },
      {
        id: 'faded-black',
        name: 'FADED BLACK',
        shortLabel: 'BLACK',
        hex: '#2C2D30',
        textHex: '#F3F3F1',
        frontImage: asset('denim-black-front.png'),
        backImage: asset('denim-black-back.png'),
      },
    ],
  },
  {
    id: 'utility-chore-overshirt',
    slug: 'chore',
    name: 'UTILITY CHORE OVERSHIRT',
    rackShortName: 'PlugFit Utility Chore Overshirt - Olive',
    category: 'SHIRTING',
    priceIDR: 920000,
    priceUSD: 62,
    sideImage: asset('chore-olive-side.png'),
    rackScale: 0.99,
    description:
      'Lightweight outerwear meets studio workwear shirt. Garment-dyed 290 GSM washed canvas in muted earth tones with deep lower patch pockets, tonal horn buttons, and a relaxed layering cut.',
    specs: [
      '290 GSM garment-washed brushed cotton canvas',
      'Concealed button-down placket with matte horn buttons',
      'Dual deep utility hip patch pockets & button cuffs',
      'Minimalist unbranded studio silhouette',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'olive-earth',
        name: 'OLIVE EARTH',
        shortLabel: 'OLIVE',
        hex: '#574E42',
        textHex: '#F5F5F5',
        frontImage: asset('chore-olive-front.png'),
        backImage: asset('chore-olive-back.png'),
      },
      {
        id: 'charcoal-slate',
        name: 'CHARCOAL',
        shortLabel: 'CHARCOAL',
        hex: '#313235',
        textHex: '#F3F3F1',
        frontImage: asset('chore-charcoal-front.png'),
        backImage: asset('chore-charcoal-back.png'),
      },
    ],
  },
  {
    id: 'core-heavyweight-tee',
    slug: 'core-tee',
    name: 'CORE HEAVYWEIGHT TEE',
    rackShortName: 'PlugFit Core Heavyweight Tee - Chalk',
    category: 'JERSEY KNITS',
    priceIDR: 465000,
    priceUSD: 30,
    sideImage: asset('core-tee-white-side.png'),
    rackScale: 0.96,
    description:
      'Minimalist 300 GSM compact combed cotton jersey uniform tee with natural hanger drape and a dense ribbed crewneck. Designed as an everyday staple and the clean modular base for Attachable Sleeves, Hoodies, and Collars.',
    specs: [
      '300 GSM ultra-clean compact combed cotton jersey',
      'Natural relaxed silhouette with structured 1-inch rib neck',
      '100% plain unprinted body compatible with Modular Fit System',
      'Internal micro-snap & concealed collar dock points',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'chalk-white',
        name: 'CHALK WHITE',
        shortLabel: 'CHALK',
        hex: '#EEEDE8',
        textHex: '#111111',
        frontImage: asset('core-tee-white-front.png'),
        backImage: asset('core-tee-white-back.png'),
      },
      {
        id: 'jet-black',
        name: 'JET BLACK',
        shortLabel: 'BLACK',
        hex: '#1D1D20',
        textHex: '#F3F3F1',
        frontImage: asset('core-tee-black-front.png'),
        backImage: asset('core-tee-black-back.png'),
      },
      {
        id: 'washed-charcoal',
        name: 'WASHED CHARCOAL',
        shortLabel: 'CHARCOAL',
        hex: '#3C3D42',
        textHex: '#F3F3F1',
        frontImage: asset('core-tee-charcoal-front.png'),
        backImage: asset('core-tee-charcoal-back.png'),
      },
      {
        id: 'warm-bone',
        name: 'WARM BONE',
        shortLabel: 'BONE',
        hex: '#C9C0AD',
        textHex: '#141414',
        frontImage: asset('core-tee-bone-front.png'),
        backImage: asset('core-tee-bone-back.png'),
      },
    ],
  },
];
