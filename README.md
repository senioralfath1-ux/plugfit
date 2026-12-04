# PlugFit — Archive 01 Interactive Wardrobe

Interactive streetwear landing page and editorial e-commerce storefront for **PlugFit Archive 01**.

## Features

- **Interactive Studio Clothing Rack**: Brushed chrome rail with 7 hanging garments (`Static Pulse LS Shirt`, `Plug In Never Out Tee`, `Distressed Plug Tank`, `Archive 01 Varsity Jacket`, `Raw Circuit Denim Jacket`, `Volt 09 Mesh Jersey`, and `Core Plug Logo Tee`), spring-based horizontal sliding physics, front-facing rotation on hover/tap, and side-profile silhouettes.
- **Focused Garment Inspector**: Depth-of-field blurred rack backdrop, smooth `FRONT` / `BACK` toggle, keyboard & arrow navigation, and physical hanging colorway tags that trigger a vertical top-to-bottom color wipe.
- **Split Editorial Checkout**: Dark macro spotlight stage with interactive zoom paired with a minimalist commerce panel supporting colorway/size selection, `IDR` / `USD` currency switching, persistent `localStorage` shopping bag drawer, express order confirmation, and order history.

## Tech Stack

- React 19 + TypeScript + Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Framer Motion + Lucide React
- Sharp (studio garment cutout & raster synthesis pipeline in `scripts/`)

## Getting Started

```bash
npm install
npm run dev
```

### Production Build

```bash
npx tsc --noEmit
npm run build
```
