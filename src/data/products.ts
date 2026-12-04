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
    id: 'static-pulse-ls-shirt',
    slug: 'ls-shirt',
    name: 'STATIC PULSE LS SHIRT',
    rackShortName: 'PlugFit Static Pulse LS Shirt - Chalk',
    category: 'SHIRTING',
    priceIDR: 790000,
    priceUSD: 52,
    sideImage: asset('ls-shirt-white-side.png'),
    rackScale: 1.0,
    description:
      'Cut in an exaggerated architectural box silhouette from crisp 210 GSM brushed cotton poplin. Hand-screened crimson ink splatter across the chest meets a cluster of archive handprint stamps on the back yoke.',
    specs: [
      '210 GSM high-density combed cotton poplin',
      'Dropped-shoulder boxy tailoring with French seams',
      'Water-based crimson discharge & hand-stamp artwork',
      'Mother-of-pearl matte tonal buttons throughout',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'chalk-crimson',
        name: 'CHALK / CRIMSON',
        shortLabel: 'CHALK',
        hex: '#EAE8E3',
        textHex: '#111111',
        frontImage: asset('ls-shirt-white-front.png'),
        backImage: asset('ls-shirt-white-back.png'),
      },
    ],
  },
  {
    id: 'plug-in-never-out-tee',
    slug: 'plug-tee',
    name: 'PLUG IN NEVER OUT TEE',
    rackShortName: 'PlugFit Plug In Never Out Tee - Obsidian',
    category: 'JERSEY KNITS',
    priceIDR: 485000,
    priceUSD: 32,
    sideImage: asset('plug-tee-black-side.png'),
    rackScale: 0.96,
    description:
      'Engineered from custom-milled 300 GSM open-end heavyweight cotton jersey with a dry vintage handfeel. Anchored by our bold stacked chest manifesto and thick 1.2-inch bound rib collar.',
    specs: [
      '300 GSM heavyweight combed ring-spun cotton',
      'Relaxed drop-shoulder boxy drape with blind-stitch hems',
      'High-build distressed plastisol chest & neck print',
      'Pre-shrunk garment-washed finish',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'obsidian',
        name: 'OBSIDIAN',
        shortLabel: 'OBSIDIAN',
        hex: '#161618',
        textHex: '#F3F3F1',
        frontImage: asset('plug-tee-black-front.png'),
        backImage: asset('plug-tee-black-back.png'),
      },
      {
        id: 'dusty-rose',
        name: 'DUSTY ROSE',
        shortLabel: 'ROSE',
        hex: '#E5A2B4',
        textHex: '#111111',
        frontImage: asset('plug-tee-rose-front.png'),
        backImage: asset('plug-tee-rose-back.png'),
      },
      {
        id: 'volt',
        name: 'VOLT',
        shortLabel: 'VOLT',
        hex: '#E8DC1E',
        textHex: '#111111',
        frontImage: asset('plug-tee-volt-front.png'),
        backImage: asset('plug-tee-volt-back.png'),
      },
    ],
  },
  {
    id: 'distressed-plug-tank',
    slug: 'distressed-tank',
    name: 'DISTRESSED PLUG TANK',
    rackShortName: 'PlugFit Distressed Plug Tank - Charcoal',
    category: 'SLEEVELESS',
    priceIDR: 425000,
    priceUSD: 28,
    sideImage: asset('distressed-tank-black-side.png'),
    rackScale: 0.92,
    description:
      'A washed, enzyme-aged muscle silhouette balancing intentional raw distressing with subtle hand-flicked studio paint specks. Finished with the signature PlugFit Archive 01 chest lockup.',
    specs: [
      '280 GSM pigment-dyed heavy cotton jersey',
      'Hand-finished neckline & hem distressing with paint splatter',
      'Structured wide-shoulder sleeveless streetwear cut',
      'Crackled soft-hand chest print & 01 back neck stamp',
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
    id: 'archive-01-varsity-jacket',
    slug: 'varsity',
    name: 'ARCHIVE 01 VARSITY JACKET',
    rackShortName: 'PlugFit Archive 01 Varsity Jacket - Obsidian',
    category: 'OUTERWEAR',
    priceIDR: 2250000,
    priceUSD: 148,
    sideImage: asset('varsity-black-side.png'),
    rackScale: 1.05,
    description:
      'The flagship centerpiece of Archive 01. Constructed with heavyweight 680 GSM virgin Melton wool body, supple cream full-grain sleeve panels, and dense chain-stitched chenille patches front and back.',
    specs: [
      '680 GSM dense Melton wool body with satin quilted lining',
      'Full-grain cream calfskin leather sleeves',
      'Custom striped 2x2 heavyweight rib collar, cuffs & hem',
      'Chain-stitched chenille "PF" crest & full-back script',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'obsidian-cream',
        name: 'OBSIDIAN / CREAM',
        shortLabel: 'OBSIDIAN',
        hex: '#161618',
        textHex: '#F3F3F1',
        frontImage: asset('varsity-black-front.png'),
        backImage: asset('varsity-black-back.png'),
      },
      {
        id: 'forest-cream',
        name: 'FOREST / CREAM',
        shortLabel: 'FOREST',
        hex: '#1B3A28',
        textHex: '#F3F3F1',
        frontImage: asset('varsity-forest-front.png'),
        backImage: asset('varsity-forest-back.png'),
      },
    ],
  },
  {
    id: 'raw-circuit-denim-jacket',
    slug: 'denim',
    name: 'RAW CIRCUIT DENIM JACKET',
    rackShortName: 'PlugFit Raw Circuit Denim Jacket - Indigo',
    category: 'OUTERWEAR',
    priceIDR: 1450000,
    priceUSD: 95,
    sideImage: asset('denim-indigo-side.png'),
    rackScale: 0.99,
    description:
      'Boxy cropped Type-III inspired studio workwear jacket cut from 14 oz Japanese washed slate-indigo twill. Stone-enzyme washed for natural crease fades, reinforced with double ochre topstitching.',
    specs: [
      '14 oz stone-washed slate-indigo cotton denim',
      'Cropped boxy fit with articulated twin-pleat front',
      'Custom brushed alloy PlugFit embossed shank buttons',
      'Tonal laser-etched PF rear yoke panel detail',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'washed-indigo',
        name: 'WASHED INDIGO',
        shortLabel: 'INDIGO',
        hex: '#4D6178',
        textHex: '#F5F5F5',
        frontImage: asset('denim-indigo-front.png'),
        backImage: asset('denim-indigo-back.png'),
      },
    ],
  },
  {
    id: 'volt-09-mesh-jersey',
    slug: 'jersey',
    name: 'VOLT 09 MESH JERSEY',
    rackShortName: 'PlugFit Volt 09 Mesh Jersey - Volt',
    category: 'SPORTS ARCHIVE',
    priceIDR: 685000,
    priceUSD: 45,
    sideImage: asset('jersey-volt-side.png'),
    rackScale: 0.97,
    description:
      'Drawing from late-90s pitch aesthetics, this oversized stadium kit merges breathable pinhole athletic mesh with contrasting cut-and-sew raglan panels, woven club crest, and bold flocked #09 back numbering.',
    specs: [
      '220 GSM engineered pinhole athletic polyester mesh',
      'Cut-and-sew contrast shoulder & side gusset panels',
      'Jacquard striped V-neck collar & woven left crest',
      'Flocked retro #09 back number & PlugFit nameplate',
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colorways: [
      {
        id: 'volt-emerald',
        name: 'VOLT / EMERALD',
        shortLabel: 'VOLT',
        hex: '#DCE821',
        textHex: '#0F2A1A',
        frontImage: asset('jersey-volt-front.png'),
        backImage: asset('jersey-volt-back.png'),
      },
      {
        id: 'obsidian-volt',
        name: 'OBSIDIAN / VOLT',
        shortLabel: 'OBSIDIAN',
        hex: '#161619',
        textHex: '#DCE821',
        frontImage: asset('jersey-obsidian-front.png'),
        backImage: asset('jersey-obsidian-back.png'),
      },
    ],
  },
  {
    id: 'core-plug-logo-tee',
    slug: 'core-tee',
    name: 'CORE PLUG LOGO TEE',
    rackShortName: 'PlugFit Core Plug Logo Tee - Chalk',
    category: 'JERSEY KNITS',
    priceIDR: 465000,
    priceUSD: 30,
    sideImage: asset('core-tee-white-side.png'),
    rackScale: 0.95,
    description:
      'Minimalist heavyweight daily uniform tee featuring a high-density acid-lime chest emblem and woven micro spec tab. Anchored on the back with the clean Archive 01 technical barcode grid.',
    specs: [
      '300 GSM ultra-clean combed compact cotton jersey',
      'High-density 3D silicone acid-lime chest emblem',
      'Woven technical spec hem badge & clean rear graphic',
      'Structured boxy fit with reinforced shoulder tape',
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
        hex: '#141416',
        textHex: '#F3F3F1',
        frontImage: asset('core-tee-black-front.png'),
        backImage: asset('core-tee-black-back.png'),
      },
    ],
  },
];
