import { PRERENDERED_COMBO_KEYS } from '../data/prerenderedCombos';

export type ComboBaseSlug = 'olive' | 'hitam' | 'cream' | 'charcoal';
export type ComboSleeveSlug =
  | 'none'
  | 'black-yakuza'
  | 'cream-flame'
  | 'polos-cream'
  | 'polos-hitam'
  | 'polos-olive'
  | 'sleeve-flannel';
export type ComboTopSlug =
  | 'none'
  | 'hood-cream'
  | 'hood-hitam'
  | 'kerah-cream'
  | 'kerah-hitam'
  | 'kerah-flannel';
export type ComboView = 'front' | 'side' | 'back';

export interface ComboAssetInfo {
  comboKey: string;
  view: ComboView;
  url: string;
  isPreRendered: boolean;
}

export interface Sim3dLayerItem {
  slot: 'base' | 'sleeve' | 'top';
  url: string;
  zIndex: number;
  seamFilter?: string;
}

const SIM3D_ASSET_VER = '20261212-4';

const BASE_SLUG_MAP: Record<string, ComboBaseSlug> = {
  'base-olive': 'olive',
  'base-black': 'hitam',
  'base-cream': 'cream',
  'base-charcoal': 'charcoal',
};

const SLEEVE_SLUG_MAP: Record<string, ComboSleeveSlug> = {
  none: 'none',
  yakuza: 'black-yakuza',
  flame: 'cream-flame',
  'plain-cream': 'polos-cream',
  'plain-black': 'polos-hitam',
  'plain-olive': 'polos-olive',
  flannel: 'sleeve-flannel',
};

const preloadedUrls = new Set<string>();

export function toComboSlugs(
  baseId: string,
  sleeveId: string,
  headId: 'none' | 'hoodie' | 'kerah',
  headColorId: string
): { base: ComboBaseSlug; sleeve: ComboSleeveSlug; top: ComboTopSlug } {
  const base = BASE_SLUG_MAP[baseId] ?? 'olive';
  const sleeve = SLEEVE_SLUG_MAP[sleeveId] ?? 'none';

  let top: ComboTopSlug = 'none';
  if (headId === 'hoodie') {
    top = headColorId === 'black' ? 'hood-hitam' : 'hood-cream';
  } else if (headId === 'kerah') {
    top =
      headColorId === 'black'
        ? 'kerah-hitam'
        : headColorId === 'flannel'
          ? 'kerah-flannel'
          : 'kerah-cream';
  }

  return { base, sleeve, top };
}

export function makeComboKey(
  base: ComboBaseSlug,
  sleeve: ComboSleeveSlug,
  top: ComboTopSlug
): string {
  return `${base}_${sleeve}_${top}`;
}

/**
 * Resolves pre-rendered WebP asset URL for a modular combination & camera angle.
 * Reports `isPreRendered = false` cleanly when a combo hasn't been batch-rendered yet.
 */
export function getComboAsset(
  base: ComboBaseSlug,
  sleeve: ComboSleeveSlug,
  top: ComboTopSlug,
  view: ComboView = 'front'
): ComboAssetInfo {
  const comboKey = makeComboKey(base, sleeve, top);
  const url = `${import.meta.env.BASE_URL}combos/${comboKey}/${view}.webp?v=${SIM3D_ASSET_VER}`;
  return {
    comboKey,
    view,
    url,
    isPreRendered: PRERENDERED_COMBO_KEYS.has(comboKey),
  };
}

/**
 * Resolves live 3-angle `sim3d` WebP layers (`900x1125`) following `public/sim3d/manifest.json`
 * z-order rules:
 * - `front` & `back`: sleeve (10) -> base (20) -> top (30)
 * - `side`: base (10) -> sleeve (20) -> top (30) so the forearm sleeve overlaps the side torso seam
 */
export function getSim3dLayerAssets(
  base: ComboBaseSlug,
  sleeve: ComboSleeveSlug,
  top: ComboTopSlug,
  view: ComboView = 'front'
): Sim3dLayerItem[] {
  const sim3dRoot = `${import.meta.env.BASE_URL}sim3d`;
  const neckVariant = top === 'none' ? 'none' : 'neck';
  const baseUrl = `${sim3dRoot}/base/${base}-${neckVariant}-${view}.webp?v=${SIM3D_ASSET_VER}`;
  const sleeveUrl =
    sleeve !== 'none'
      ? `${sim3dRoot}/sleeve/${sleeve}-${view}.webp?v=${SIM3D_ASSET_VER}`
      : null;
  const topUrl =
    top !== 'none'
      ? `${sim3dRoot}/top/${top}-${view}.webp?v=${SIM3D_ASSET_VER}`
      : null;

  const layers: Sim3dLayerItem[] = [];
  const topSeamShadow = 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.16))';
  const baseHemShadow =
    sleeveUrl ? 'drop-shadow(0 3px 3px rgba(0, 0, 0, 0.10))' : undefined;

  if (view === 'side') {
    layers.push({ slot: 'base', url: baseUrl, zIndex: 10 });
    if (sleeveUrl) {
      layers.push({
        slot: 'sleeve',
        url: sleeveUrl,
        zIndex: 20,
        seamFilter: 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.08))',
      });
    }
    if (topUrl) {
      layers.push({
        slot: 'top',
        url: topUrl,
        zIndex: 30,
        seamFilter: topSeamShadow,
      });
    }
  } else {
    if (sleeveUrl) layers.push({ slot: 'sleeve', url: sleeveUrl, zIndex: 10 });
    layers.push({
      slot: 'base',
      url: baseUrl,
      zIndex: 20,
      seamFilter: baseHemShadow,
    });
    if (topUrl) {
      layers.push({
        slot: 'top',
        url: topUrl,
        zIndex: 30,
        seamFilter: topSeamShadow,
      });
    }
  }

  return layers;
}

/**
 * Eagerly preloads Front / Side / Back WebP views once a pre-rendered combo is selected
 * so angle rotation is instantaneous with zero flicker.
 */
export function preloadComboViews(
  base: ComboBaseSlug,
  sleeve: ComboSleeveSlug,
  top: ComboTopSlug
): void {
  if (typeof Image === 'undefined') return;
  const frontInfo = getComboAsset(base, sleeve, top, 'front');
  if (!frontInfo.isPreRendered) return;

  const views: ComboView[] = ['front', 'side', 'back'];
  for (const v of views) {
    const { url } = getComboAsset(base, sleeve, top, v);
    if (preloadedUrls.has(url)) continue;
    preloadedUrls.add(url);
    const img = new Image();
    img.src = url;
  }
}

/**
 * Preloads the sibling `front | side | back` WebP layers for a combo in the `sim3d`
 * live compositor once the active view has loaded cleanly.
 */
export function preloadSim3dViews(
  base: ComboBaseSlug,
  sleeve: ComboSleeveSlug,
  top: ComboTopSlug
): void {
  if (typeof Image === 'undefined') return;
  const views: ComboView[] = ['front', 'side', 'back'];
  for (const v of views) {
    for (const layer of getSim3dLayerAssets(base, sleeve, top, v)) {
      if (preloadedUrls.has(layer.url)) continue;
      preloadedUrls.add(layer.url);
      const img = new Image();
      img.src = layer.url;
    }
  }
}
