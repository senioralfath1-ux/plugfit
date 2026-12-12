/**
 * PlugFit Mix Analytics — ringan, type-safe, tanpa dependensi.
 *
 * Mencatat perilaku rakitan di simulator (`base`, `sleeve`, `top`, `view`, timestamp)
 * ke `localStorage` (ring buffer) dan, bila endpoint dikonfigurasi, mengirim batch
 * via `navigator.sendBeacon` / `fetch keepalive`. Callback opsional tersedia untuk
 * menghubungkan ke backend / GA / Pixel tanpa mengubah komponen.
 *
 * Tidak pernah melempar error ke UI. Aman untuk SSR (guard `typeof window`).
 */

export type MixEventType =
  | 'mix_change' // pembeli mengganti salah satu slot (base / sleeve / top)
  | 'view_change' // pembeli memutar sudut Depan / Samping / Belakang
  | 'mix_randomize'
  | 'mix_reset'
  | 'add_to_cart';

export type MixSlot = 'base' | 'sleeve' | 'top';
export type MixViewName = 'front' | 'side' | 'back';

export interface MixEvent {
  type: MixEventType;
  /** Slug SKU sesuai kontrak asset-handoff, mis. `olive`, `black-yakuza`, `hood-cream`. */
  base: string;
  sleeve: string;
  top: string;
  view: MixViewName;
  /** `${base}_${sleeve}_${top}` */
  comboKey: string;
  /** Slot yang diubah (hanya untuk `mix_change`). */
  changedSlot?: MixSlot;
  size?: string;
  /** Epoch ms. */
  ts: number;
  /** ID sesi anonim (sessionStorage), bukan data pribadi. */
  sessionId: string;
}

export interface MixEventInput {
  type: MixEventType;
  base: string;
  sleeve: string;
  top: string;
  view: MixViewName;
  changedSlot?: MixSlot;
  size?: string;
}

export interface MixAnalyticsConfig {
  /** Endpoint POST (mis. `/api/analytics/mix-events`). Kosong = hanya localStorage/callback. */
  endpoint?: string;
  /** Callback opsional per event (mis. forward ke GA4 / backend sendiri). */
  onEvent?: (event: MixEvent) => void;
  /** Batas ring buffer localStorage. Default 200. */
  maxStored?: number;
  /** Ukuran batch kirim. Default 10. */
  batchSize?: number;
  /** Matikan total (mis. consent ditolak). */
  disabled?: boolean;
}

const STORAGE_KEY = 'plugfit.mixEvents.v1';
const SESSION_KEY = 'plugfit.mixSession.v1';
const FLUSH_DELAY_MS = 4000;

let config: Required<Pick<MixAnalyticsConfig, 'maxStored' | 'batchSize'>> &
  MixAnalyticsConfig = { maxStored: 200, batchSize: 10 };

let queue: MixEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let lifecycleBound = false;

export function configureMixAnalytics(next: MixAnalyticsConfig): void {
  config = {
    ...config,
    ...next,
    maxStored: next.maxStored ?? config.maxStored,
    batchSize: next.batchSize ?? config.batchSize,
  };
  bindLifecycle();
}

function hasWindow(): boolean {
  return typeof window !== 'undefined';
}

function getSessionId(): string {
  if (!hasWindow()) return 'ssr';
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = `s_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 'anon';
  }
}

export function readStoredMixEvents(): MixEvent[] {
  if (!hasWindow()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MixEvent[]) : [];
  } catch {
    return [];
  }
}

function persist(event: MixEvent): void {
  if (!hasWindow()) return;
  try {
    const list = readStoredMixEvents();
    list.push(event);
    const overflow = list.length - config.maxStored;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(overflow > 0 ? list.slice(overflow) : list)
    );
  } catch {
    /* quota / private mode — abaikan */
  }
}

function send(events: MixEvent[]): void {
  const endpoint = config.endpoint;
  if (!endpoint || events.length === 0 || !hasWindow()) return;
  const body = JSON.stringify({ events });
  try {
    if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon(endpoint, blob)) return;
    }
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* jaringan gagal — event tetap ada di localStorage */
  }
}

export function flushMixAnalytics(): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0) return;
  const batch = queue;
  queue = [];
  send(batch);
}

function bindLifecycle(): void {
  if (lifecycleBound || !hasWindow()) return;
  lifecycleBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushMixAnalytics();
  });
  window.addEventListener('pagehide', flushMixAnalytics);
}

/** Catat satu event rakitan. Aman dipanggil dari handler UI. */
export function trackMixEvent(input: MixEventInput): void {
  if (config.disabled) return;
  try {
    const event: MixEvent = {
      ...input,
      comboKey: `${input.base}_${input.sleeve}_${input.top}`,
      ts: Date.now(),
      sessionId: getSessionId(),
    };
    persist(event);
    config.onEvent?.(event);

    if (config.endpoint) {
      bindLifecycle();
      queue.push(event);
      if (queue.length >= config.batchSize) {
        flushMixAnalytics();
      } else if (!flushTimer) {
        flushTimer = setTimeout(flushMixAnalytics, FLUSH_DELAY_MS);
      }
    }
  } catch {
    /* analitik tidak boleh merusak UX */
  }
}

export interface ComboStat {
  comboKey: string;
  count: number;
}

/** Top-N kombinasi paling sering dirakit dari event lokal (untuk debug / dashboard dev). */
export function getTopCombos(limit = 10): ComboStat[] {
  const counts = new Map<string, number>();
  for (const e of readStoredMixEvents()) {
    if (e.type === 'view_change') continue;
    counts.set(e.comboKey, (counts.get(e.comboKey) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([comboKey, count]) => ({ comboKey, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function clearStoredMixEvents(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
