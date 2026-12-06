import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW_DIR = path.join(ROOT, 'raw-assets');
const REF_DIR = path.join(RAW_DIR, 'modular-refs');
const GEMINI_DIR = path.join(RAW_DIR, 'gemini-v3');
const GARMENTS_DIR = path.join(ROOT, 'public', 'garments');
const MOD_DIR = path.join(ROOT, 'public', 'modular');

const W = 900;
const H = 1200;
const SW = 480;

const clamp = (v, lo = 0, hi = 255) => (v < lo ? lo : v > hi ? hi : Math.round(v));
const clampFloat = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

async function loadRaw(filePath) {
  const { data, info } = await sharp(filePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return {
    rgba: new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength),
    w: info.width,
    h: info.height,
  };
}

async function savePng(rgba, w, h, outPath) {
  await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

/** Sample median corner studio RGB across 4 corner patches */
function sampleCornerBg(rgba, w, h) {
  const rs = [], gs = [], bs = [];
  const corners = [
    [2, 2],
    [w - 10, 2],
    [2, h - 10],
    [w - 10, h - 10],
  ];
  for (const [cx, cy] of corners) {
    for (let dy = 0; dy < 6; dy++) {
      for (let dx = 0; dx < 6; dx++) {
        const i = ((cy + dy) * w + (cx + dx)) * 4;
        rs.push(rgba[i]);
        gs.push(rgba[i + 1]);
        bs.push(rgba[i + 2]);
      }
    }
  }
  const med = (a) => {
    a.sort((x, y) => x - y);
    return a[Math.floor(a.length / 2)];
  };
  return [med(rs), med(gs), med(bs)];
}

/**
 * Remove tiny disconnected islands (< minPx) without deleting genuine garment silhouettes.
 */
function stripTinyIslands(rgba, w, h, minPx = 90) {
  const total = w * h;
  const visited = new Uint8Array(total);
  const q = new Int32Array(total);
  for (let s = 0; s < total; s++) {
    if (visited[s] || rgba[s * 4 + 3] === 0) continue;
    let head = 0, tail = 0;
    q[tail++] = s;
    visited[s] = 1;
    while (head < tail) {
      const cur = q[head++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = cy + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = cx + dx;
          if (nx < 0 || nx >= w) continue;
          const ni = ny * w + nx;
          if (!visited[ni] && rgba[ni * 4 + 3] > 0) {
            visited[ni] = 1;
            q[tail++] = ni;
          }
        }
      }
    }
    if (tail < minPx) {
      for (let k = 0; k < tail; k++) rgba[q[k] * 4 + 3] = 0;
    }
  }
}

/**
 * Silky anti-aliased studio matting: BFS background flood-fill with warm-chroma guard +
 * continuous 2.5px distance feather + foreground color decontamination (zero stair-stepping!).
 */
function matteStudioSoft(rgba, w, h, opts = {}) {
  const bgRgb = opts.bgRgb ?? sampleCornerBg(rgba, w, h);
  const {
    distThresh = 18,
    maxWarmDiff = 6,
    maxSat = 16,
    featherSpread = 16,
    extraSeeds = [],
    minIslandPx = 90,
  } = opts;

  const total = w * h;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;

  const matchesBg = (r, g, b) => {
    const d = Math.hypot(r - bgRgb[0], g - bgRgb[1], b - bgRgb[2]);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const warm = Math.abs(r - b);
    return d <= distThresh && sat <= maxSat && warm <= maxWarmDiff;
  };

  const trySeed = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (isBg[idx]) return;
    const p = idx * 4;
    if (matchesBg(rgba[p], rgba[p + 1], rgba[p + 2])) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }
  for (const [sx, sy] of extraSeeds) trySeed(sx, sy);

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    if (cx > 0) trySeed(cx - 1, cy);
    if (cx < w - 1) trySeed(cx + 1, cy);
    if (cy > 0) trySeed(cx, cy - 1);
    if (cy < h - 1) trySeed(cx, cy + 1);
  }

  for (let i = 0; i < total; i++) {
    if (isBg[i]) rgba[i * 4 + 3] = 0;
  }

  // Smooth continuous anti-aliased perimeter feathering (2-ring pass)
  for (let pass = 0; pass < 2; pass++) {
    const updates = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (rgba[idx * 4 + 3] === 0) continue;
        let bgCount = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (rgba[((y + dy) * w + (x + dx)) * 4 + 3] === 0) bgCount++;
          }
        }
        if (bgCount === 0) continue;
        const p = idx * 4;
        const warm = Math.abs(rgba[p] - rgba[p + 2]);
        if (pass === 1 && warm > maxWarmDiff + 2) continue;
        const dist = Math.hypot(rgba[p] - bgRgb[0], rgba[p + 1] - bgRgb[1], rgba[p + 2] - bgRgb[2]);
        const lum = (rgba[p] + rgba[p + 1] + rgba[p + 2]) / 3;
        const bgLum = (bgRgb[0] + bgRgb[1] + bgRgb[2]) / 3;
        // Never fade dark interior outline pixels, only pale studio background spill
        if (lum < bgLum - 48) {
          updates.push([p, rgba[p], rgba[p + 1], rgba[p + 2], clamp(rgba[p + 3] * (bgCount >= 5 ? 0.65 : 0.92))]);
          continue;
        }
        const a = clampFloat(smoothstep(distThresh * 0.45, distThresh + featherSpread, dist) * (bgCount >= 5 ? 0.72 : 0.94), 0.14, 0.98);
        const decont = Math.max(0.28, a);
        updates.push([
          p,
          clamp((rgba[p] - (1 - a) * bgRgb[0]) / decont),
          clamp((rgba[p + 1] - (1 - a) * bgRgb[1]) / decont),
          clamp((rgba[p + 2] - (1 - a) * bgRgb[2]) / decont),
          clamp(rgba[p + 3] * a),
        ]);
      }
    }
    for (const [p, r, g, b, a] of updates) {
      rgba[p] = r;
      rgba[p + 1] = g;
      rgba[p + 2] = b;
      rgba[p + 3] = a;
    }
  }

  for (let i = 0; i < total; i++) {
    if (rgba[i * 4 + 3] < 14) rgba[i * 4 + 3] = 0;
  }
  stripTinyIslands(rgba, w, h, minIslandPx);
}

function extractFineMicroGrain(rgba, w, box) {
  const pw = box.x1 - box.x0 + 1;
  const ph = box.y1 - box.y0 + 1;
  const grain = new Float32Array(pw * ph * 3);
  for (let py = 0; py < ph; py++) {
    const sy = box.y0 + py;
    for (let px = 0; px < pw; px++) {
      const sx = box.x0 + px;
      const ci = (sy * w + sx) * 4;
      const di = (py * pw + px) * 3;
      if (rgba[ci + 3] < 200) continue;
      let mr = 0, mg = 0, mb = 0, mc = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const si = ((sy + dy) * w + (sx + dx)) * 4;
          if (rgba[si + 3] >= 200) {
            mr += rgba[si]; mg += rgba[si + 1]; mb += rgba[si + 2]; mc++;
          }
        }
      }
      if (mc > 0) {
        const cap = (v) => Math.max(-5, Math.min(5, v));
        grain[di] = cap(rgba[ci] - mr / mc);
        grain[di + 1] = cap(rgba[ci + 1] - mg / mc);
        grain[di + 2] = cap(rgba[ci + 2] - mb / mc);
      }
    }
  }
  return { grain, pw, ph };
}

function sampleFineMicroGrain(patch, x, y) {
  const { grain, pw, ph } = patch;
  const wrap = (v, m) => ((v % m) + m) % m;
  const px = wrap(x, pw), py = wrap(y, ph);
  const idx = (py * pw + px) * 3;
  return [grain[idx], grain[idx + 1], grain[idx + 2]];
}

function paintSnapSocket(rgba, w, cx, cy, r = 5.0, darkMetal = true) {
  const x0 = Math.max(0, Math.floor(cx - r - 1));
  const x1 = Math.min(w - 1, Math.ceil(cx + r + 1));
  const y0 = Math.max(0, Math.floor(cy - r - 1));
  const y1 = Math.min(H - 1, Math.ceil(cy + r + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r + 0.8) continue;
      const i = (y * w + x) * 4;
      if (rgba[i + 3] < 90) continue;
      let mr, mg, mb;
      if (d < r * 0.36) {
        mr = 32; mg = 33; mb = 36;
      } else if (d < r * 0.72) {
        const spec = (cx - x + cy - y) * (darkMetal ? 4.2 : 6.0);
        const base = darkMetal ? 82 : 120;
        mr = clamp(base + spec); mg = clamp(base + 1 + spec); mb = clamp(base + 4 + spec);
      } else {
        mr = 44; mg = 45; mb = 48;
      }
      const blend = 1 - smoothstep(r - 0.6, r + 0.7, d);
      rgba[i] = clamp(mix(rgba[i], mr, blend));
      rgba[i + 1] = clamp(mix(rgba[i + 1], mg, blend));
      rgba[i + 2] = clamp(mix(rgba[i + 2], mb, blend));
    }
  }
}

async function cleanLegacyAssets() {
  for (const dir of [GARMENTS_DIR, MOD_DIR]) {
    const entries = await fs.readdir(dir).catch(() => []);
    await Promise.all(
      entries
        .filter((f) => f.endsWith('.png'))
        .map((f) => fs.unlink(path.join(dir, f)).catch(() => {}))
    );
  }
}

/**
 * STEP 1.1: Build Canonical Base Tee (4 colorways F/B with +66px top headroom!) & Yakuza Half-Sleeves
 */
async function buildBaseAndYakuza() {
  const { rgba: srcRgba, w: sw, h: sh } = await loadRaw(path.join(REF_DIR, 'crossmix-olive-yakuza.jpg'));

  matteStudioSoft(srcRgba, sw, sh, {
    bgRgb: [233, 233, 233],
    distThresh: 26,
    maxWarmDiff: 12,
    maxSat: 24,
    featherSpread: 20,
    extraSeeds: [
      [199, 645],
      [202, 675],
      [196, 760],
      [628, 645],
      [625, 675],
      [632, 760],
      [196, 810],
      [632, 810],
    ],
    minIslandPx: 200,
  });

  // Shift Base Tee down to give +244px empty top headroom so Hoods NEVER clip!
  const fgWidth = 727; // raw tee span x: 49..775
  const scale = 760 / fgWidth; // ~1.04539
  const scaledW = Math.round(sw * scale); // ~861
  const scaledH = Math.round(sh * scale); // ~1070
  const offsetX = Math.round(450 - 412 * scale); // ~19
  const offsetY = 108; // Neck top 129*1.045+108 ~= 243, Hem 893*1.045+108 ~= 1042

  const fullBuf = await sharp(Buffer.from(srcRgba), { raw: { width: sw, height: sh, channels: 4 } })
    .resize(scaledW, scaledH, { kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();

  const projRaw = await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: fullBuf, left: offsetX, top: offsetY }])
    .ensureAlpha()
    .raw()
    .toBuffer();
  const fullArr = new Uint8ClampedArray(projRaw.buffer, projRaw.byteOffset, projRaw.byteLength);

  const toCanvas = (ox, oy) => ({
    x: Math.round(ox * scale + offsetX),
    y: Math.round(oy * scale + offsetY),
  });

  const leftHemOuter = toCanvas(48, 520);
  const leftHemInner = toCanvas(192, 568);
  const rightHemInner = toCanvas(632, 567);
  const rightHemOuter = toCanvas(776, 520);
  const torsoLeftX = toCanvas(206, 650).x;
  const torsoRightX = toCanvas(621, 650).x;

  const leftHemYAt = (x) =>
    mix(leftHemOuter.y, leftHemInner.y, clampFloat((x - leftHemOuter.x) / (leftHemInner.x - leftHemOuter.x), 0, 1));
  const rightHemYAt = (x) =>
    mix(rightHemInner.y, rightHemOuter.y, clampFloat((x - rightHemInner.x) / (rightHemOuter.x - rightHemInner.x), 0, 1));

  // Measure neck bounds cleanly on shifted Base Tee
  let neckTopY = H, neckFrontBottomY = 0, neckOuterL = W, neckOuterR = 0;
  for (let y = offsetY + 120; y < offsetY + 240; y++) {
    for (let x = 320; x < 580; x++) {
      const i = (y * W + x) * 4;
      if (fullArr[i + 3] > 180) {
        if (y < neckTopY) neckTopY = y;
        if (x < neckOuterL && y < neckTopY + 30) neckOuterL = x;
        if (x > neckOuterR && y < neckTopY + 30) neckOuterR = x;
      }
    }
  }
  const neckCx = Math.round((neckOuterL + neckOuterR) / 2); // ~ 450
  for (let y = neckTopY; y < neckTopY + 95; y++) {
    const i = (y * W + neckCx) * 4;
    if (fullArr[i + 3] > 180 && (fullArr[i] + fullArr[i + 1] + fullArr[i + 2]) / 3 > 50) {
      neckFrontBottomY = y;
    }
  }

  // Isolate Base Olive Front (masking below short-sleeve cuff hems, extra clean at inner armpit corners)
  const baseOliveFront = new Uint8ClampedArray(fullArr);
  for (let y = leftHemOuter.y - 30; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const isLeft = x < torsoLeftX;
      const isRight = x > torsoRightX;
      if (!isLeft && !isRight) continue;
      const nearArmpit = (isLeft && x > torsoLeftX - 18) || (!isLeft && x < torsoRightX + 18);
      const hemY = isLeft ? leftHemYAt(x) : rightHemYAt(x);
      const cutY = nearArmpit ? hemY - 3 : hemY - 2;
      if (y > cutY) {
        baseOliveFront[(y * W + x) * 4 + 3] = 0;
      } else if (y > cutY - 3) {
        const edgeA = clampFloat((cutY - y) / 3, 0, 1);
        baseOliveFront[(y * W + x) * 4 + 3] = clamp(baseOliveFront[(y * W + x) * 4 + 3] * edgeA);
      }
    }
  }
  stripTinyIslands(baseOliveFront, W, H, 300);

  // Subtle dark inner cuff lip + 3 crisp matte gunmetal snap ports under each short cuff (smooth subpixel underlay!)
  const addCuffInnerDepth = (xStart, xEnd, hemFn) => {
    for (let x = Math.round(xStart); x <= Math.round(xEnd); x++) {
      const hyFloat = hemFn(x) - 3.5;
      const hy = Math.floor(hyFloat);
      if (baseOliveFront[(Math.max(0, hy - 2) * W + x) * 4 + 3] <= 200) continue;
      const u = (x - xStart) / Math.max(1, xEnd - xStart);
      const maxBackDepth = 4.8 * Math.sin(u * Math.PI);
      for (let dy = 0; dy <= 7; dy++) {
        const y = hy + dy;
        const dyF = y - hyFloat;
        if (dyF < 0 || dyF > maxBackDepth) continue;
        const i = (y * W + x) * 4;
        const paintA = clamp(230 * smoothstep(maxBackDepth, Math.max(0, maxBackDepth - 2.2), dyF));
        if (paintA < 4) continue;
        const fgA = baseOliveFront[i + 3] / 255;
        const bgA = paintA / 255;
        const outA = fgA + bgA * (1 - fgA);
        if (outA <= 0.005) continue;
        baseOliveFront[i] = clamp((baseOliveFront[i] * fgA + 28 * bgA * (1 - fgA)) / outA);
        baseOliveFront[i + 1] = clamp((baseOliveFront[i + 1] * fgA + 30 * bgA * (1 - fgA)) / outA);
        baseOliveFront[i + 2] = clamp((baseOliveFront[i + 2] * fgA + 22 * bgA * (1 - fgA)) / outA);
        baseOliveFront[i + 3] = clamp(outA * 255);
      }
    }
  };
  addCuffInnerDepth(leftHemOuter.x + 18, leftHemInner.x - 16, leftHemYAt);
  addCuffInnerDepth(rightHemInner.x + 16, rightHemOuter.x - 18, rightHemYAt);

  // Exact 8 photographic neck snap centroids (measured from crossmix-olive-yakuza.jpg + Cream inner eyelets!)
  const neckSnapRawPts = [
    [360, 144],
    [412, 149],
    [464, 144],
    [331, 159],
    [361, 183],
    [412, 193],
    [464, 182],
    [497, 161],
  ];
  const neckSnapCanvasPts = neckSnapRawPts.map(([rx, ry]) => toCanvas(rx, ry));

  const cuffSnapCanvasPts = [];
  for (const frac of [0.28, 0.5, 0.72]) {
    const lx = mix(leftHemOuter.x + 12, leftHemInner.x - 10, frac);
    const ly = leftHemYAt(lx) + 2;
    paintSnapSocket(baseOliveFront, W, lx, ly, 3.8, true);
    cuffSnapCanvasPts.push({ x: lx, y: ly, r: 4.4 });
    const rx = mix(rightHemInner.x + 10, rightHemOuter.x - 12, frac);
    const ry = rightHemYAt(rx) + 2;
    paintSnapSocket(baseOliveFront, W, rx, ry, 3.8, true);
    cuffSnapCanvasPts.push({ x: rx, y: ry, r: 4.4 });
  }

  await savePng(baseOliveFront, W, H, path.join(GARMENTS_DIR, 'base-olive-front.png'));
  await savePng(baseOliveFront, W, H, path.join(MOD_DIR, 'sim-olive-none.png'));

  // Synthesize Back View (base-olive-back.png) with raised seamless rear crewneck rib
  const baseOliveBack = new Uint8ClampedArray(baseOliveFront.length);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const mx = clamp(neckCx * 2 - x, 0, W - 1);
      const mi = (y * W + mx) * 4;
      const i = (y * W + x) * 4;
      baseOliveBack[i] = baseOliveFront[mi];
      baseOliveBack[i + 1] = baseOliveFront[mi + 1];
      baseOliveBack[i + 2] = baseOliveFront[mi + 2];
      baseOliveBack[i + 3] = baseOliveFront[mi + 3];
    }
  }
  const grainPatch = extractFineMicroGrain(baseOliveFront, W, { x0: 320, x1: 420, y0: 470, y1: 600 });
  for (let x = neckCx - 118; x <= neckCx + 118; x++) {
    const dx = (x - neckCx) / 118;
    if (Math.abs(dx) > 1.0) continue;
    const backRim = neckTopY + 17 * (dx * dx);
    for (let y = Math.floor(backRim); y < neckTopY + 106; y++) {
      const i = (y * W + x) * 4;
      const depth = y - backRim;
      const origA = baseOliveBack[i + 3];
      const inGap = origA < 200 || depth < 64;
      if (!inGap && depth > 84) continue;
      if (origA < 200 && Math.abs(dx) > 0.90 && y > neckTopY + 12) continue;

      const isRib = depth >= 0 && depth < 15;
      const latFade = origA < 200 ? 1 : 1 - smoothstep(0.90, 1.0, Math.abs(dx));
      const vertFade = depth < 64 ? 1 : 1 - smoothstep(64, 84, depth);
      const fade = inGap && origA < 200 ? 1 : latFade * vertFade;
      if (fade <= 0.01) continue;

      const sx = clamp(neckCx + Math.round((x - neckCx) * 0.7), 320, 560);
      const sy = clamp(Math.round(neckTopY + 140 + depth * 0.8), neckTopY + 130, neckTopY + 230);
      const si = (sy * W + sx) * 4;
      const [gr, gg, gb] = sampleFineMicroGrain(grainPatch, x, y);
      const ribWave = isRib ? Math.sin((x - neckCx) * 1.1) * 2.5 - 3.5 : 0;
      const stitch = Math.abs(depth - 15) < 1.3 ? -8 : 0;
      const tr = clamp(baseOliveFront[si] + gr + ribWave + stitch);
      const tg = clamp(baseOliveFront[si + 1] + gg + ribWave + stitch);
      const tb = clamp(baseOliveFront[si + 2] + gb + ribWave + stitch);
      if (origA < 200) {
        const aa = smoothstep(backRim - 1, backRim + 1.5, y);
        baseOliveBack[i] = tr;
        baseOliveBack[i + 1] = tg;
        baseOliveBack[i + 2] = tb;
        baseOliveBack[i + 3] = clamp(aa * 255);
      } else {
        baseOliveBack[i] = clamp(mix(baseOliveBack[i], tr, fade));
        baseOliveBack[i + 1] = clamp(mix(baseOliveBack[i + 1], tg, fade));
        baseOliveBack[i + 2] = clamp(mix(baseOliveBack[i + 2], tb, fade));
      }
    }
  }
  await savePng(baseOliveBack, W, H, path.join(GARMENTS_DIR, 'base-olive-back.png'));

  // Colorize Black, Off-White Cream, and Charcoal cleanly with DARK MATTE GUNMETAL snaps strictly inside exact 8 circles!
  const reDyeBase = (srcRgba, shadowRgb, highlightRgb, isFront, isCream = false) => {
    const out = new Uint8ClampedArray(srcRgba.length);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const a = srcRgba[i + 3];
        if (a === 0) continue;
        const lum = (0.299 * srcRgba[i] + 0.587 * srcRgba[i + 1] + 0.114 * srcRgba[i + 2]) / 255;
        const t = clampFloat((lum - 0.07) / 0.34, 0, 1);
        out[i] = clamp(mix(shadowRgb[0], highlightRgb[0], t));
        out[i + 1] = clamp(mix(shadowRgb[1], highlightRgb[1], t));
        out[i + 2] = clamp(mix(shadowRgb[2], highlightRgb[2], t));
        out[i + 3] = a;
      }
    }
    if (isFront) {
      for (const pt of neckSnapCanvasPts) {
        paintSnapSocket(out, W, pt.x, pt.y, isCream ? 5.6 : 5.2, isCream);
      }
      for (const pt of cuffSnapCanvasPts) {
        paintSnapSocket(out, W, pt.x, pt.y, pt.r - 0.6, true);
      }
    }
    return out;
  };

  const blackFront = reDyeBase(baseOliveFront, [14, 14, 16], [56, 58, 62], true, false);
  const creamFront = reDyeBase(baseOliveFront, [138, 130, 116], [238, 232, 220], true, true);
  const charcoalFront = reDyeBase(baseOliveFront, [26, 27, 30], [92, 95, 100], true, false);

  await savePng(blackFront, W, H, path.join(GARMENTS_DIR, 'base-black-front.png'));
  await savePng(blackFront, W, H, path.join(MOD_DIR, 'sim-black-none.png'));
  await savePng(reDyeBase(baseOliveBack, [14, 14, 16], [56, 58, 62], false), W, H, path.join(GARMENTS_DIR, 'base-black-back.png'));

  await savePng(creamFront, W, H, path.join(GARMENTS_DIR, 'base-cream-front.png'));
  await savePng(creamFront, W, H, path.join(MOD_DIR, 'sim-cream-none.png'));
  await savePng(reDyeBase(baseOliveBack, [138, 130, 116], [238, 232, 220], false), W, H, path.join(GARMENTS_DIR, 'base-cream-back.png'));

  await savePng(charcoalFront, W, H, path.join(GARMENTS_DIR, 'base-charcoal-front.png'));
  await savePng(charcoalFront, W, H, path.join(MOD_DIR, 'sim-charcoal-none.png'));
  await savePng(reDyeBase(baseOliveBack, [26, 27, 30], [92, 95, 100], false), W, H, path.join(GARMENTS_DIR, 'base-charcoal-back.png'));

  // BLACK YAKUZA SLEEVES aligned cleanly UNDER shifted Base Tee short sleeves
  const yakuzaOverlay = new Uint8ClampedArray(fullArr.length);
  for (let y = leftHemOuter.y - 36; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (fullArr[i + 3] === 0) continue;
      const isLeft = x <= torsoLeftX + 6;
      const isRight = x >= torsoRightX - 6;
      if (!isLeft && !isRight) continue;
      const hemY = isLeft ? leftHemYAt(x) : rightHemYAt(x);
      if (y < hemY - 14) continue;
      if (((isLeft && x < leftHemOuter.x + 22) || (!isLeft && x > rightHemOuter.x - 22)) && y < hemY + 12 && baseOliveFront[i + 3] < 200) continue;
      const dist = y - hemY;
      const topAO = dist < 0 ? 0.44 : 0.52 + 0.48 * smoothstep(0, 42, dist);
      yakuzaOverlay[i] = clamp(fullArr[i] * topAO);
      yakuzaOverlay[i + 1] = clamp(fullArr[i + 1] * topAO);
      yakuzaOverlay[i + 2] = clamp(fullArr[i + 2] * topAO);
      yakuzaOverlay[i + 3] = fullArr[i + 3];
    }
  }
  await savePng(yakuzaOverlay, W, H, path.join(MOD_DIR, 'sleeve-yakuza.png'));

  // Standalone Black Yakuza Card (silky clean circular opening lips)
  {
    const trimYakuzaCard = async (cropBox, dir) => {
      const { data, info } = await sharp(Buffer.from(yakuzaOverlay), { raw: { width: W, height: H, channels: 4 } })
        .extract(cropBox)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const arr = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
      const cw = info.width, ch = info.height;
      for (let y = 0; y < 56; y++) {
        for (let x = 0; x < cw; x++) {
          const i = (y * cw + x) * 4;
          const u = x / cw;
          const uArch = dir > 0 ? u : 1 - u;
          const rimY = mix(20, 38, Math.pow(uArch, 0.72));
          if (y < rimY || (arr[i + 1] - arr[i + 2] > 4 && y < 54)) {
            arr[i + 3] = 0;
          } else if (y < rimY + 13 && arr[i + 3] > 60) {
            arr[i] = clamp(arr[i] * 0.68 + 10);
            arr[i + 1] = clamp(arr[i + 1] * 0.68 + 10);
            arr[i + 2] = clamp(arr[i + 2] * 0.68 + 12);
          }
        }
      }
      for (let y = 0; y < ch; y++) {
        for (let x = dir > 0 ? cw - 6 : 0; x < (dir > 0 ? cw : 6); x++) {
          arr[(y * cw + x) * 4 + 3] = 0;
        }
      }
      return sharp(Buffer.from(arr), { raw: { width: cw, height: ch, channels: 4 } })
        .resize(258, 660, { kernel: sharp.kernel.lanczos3 })
        .png()
        .toBuffer();
    };
    const lBox = { left: leftHemOuter.x + 22, top: leftHemOuter.y + 12, width: 146, height: 374 };
    const rBox = { left: rightHemOuter.x - 168, top: rightHemOuter.y + 12, width: 146, height: 374 };
    const leftCrop = await trimYakuzaCard(lBox, 1);
    const rightCrop = await trimYakuzaCard(rBox, -1);
    await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: leftCrop, left: 162, top: 270 },
        { input: rightCrop, left: 480, top: 270 },
      ])
      .png({ compressionLevel: 9 })
      .toFile(path.join(MOD_DIR, 'sleeve-yakuza-card.png'));
  }

  const geometry = {
    neckCx,
    neckTopY,
    neckFrontBottomY,
    neckOuterL,
    neckOuterR,
    leftHemOuter,
    leftHemInner,
    rightHemInner,
    rightHemOuter,
    torsoLeftX,
    torsoRightX,
  };
  await fs.writeFile(path.join(RAW_DIR, 'base-geometry.json'), JSON.stringify(geometry, null, 2));
  console.log('✓ Step 1A: Base Tee (+244px top headroom, dark gunmetal Cream snaps) & Yakuza ready');
  return { ...geometry, baseOliveFront };
}

/**
 * STEP 1.2: Native 896x1200 Gemini Plain Sleeves (Cream/Black/Olive) + Cream Flame Sleeves!
 */
async function buildAllModularSleeves(geom, baseOliveFront) {
  const { leftHemOuter, leftHemInner, rightHemInner, rightHemOuter, torsoLeftX, torsoRightX } = geom;
  const leftHemYAt = (x) =>
    mix(leftHemOuter.y, leftHemInner.y, clampFloat((x - leftHemOuter.x) / (leftHemInner.x - leftHemOuter.x), 0, 1));
  const rightHemYAt = (x) =>
    mix(rightHemInner.y, rightHemOuter.y, clampFloat((x - rightHemInner.x) / (rightHemOuter.x - rightHemInner.x), 0, 1));

  // --- A. POLOS CREAM, POLOS HITAM, POLOS OLIVE from native 896x1200 Gemini card-sleeve-plain-cream.png ---
  {
    const { rgba: gCream, w: gw, h: gh } = await loadRaw(path.join(GEMINI_DIR, 'card-sleeve-plain-cream.png'));
    matteStudioSoft(gCream, gw, gh, {
      bgRgb: [224, 224, 224],
      distThresh: 16,
      maxWarmDiff: 4,
      maxSat: 10,
      featherSpread: 22,
      minIslandPx: 5000,
    });
    // Smooth 1-2px JPEG edge bumps along gCream outer contour while keeping interior fabric pixels untouched
    const alphaCopy = new Uint8ClampedArray(gw * gh);
    for (let k = 0; k < gw * gh; k++) alphaCopy[k] = gCream[k * 4 + 3];
    for (let y = 2; y < gh - 2; y++) {
      for (let x = 2; x < gw - 2; x++) {
        const k = y * gw + x;
        let sum = 0, minA = 255, maxA = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const a = alphaCopy[(y + dy) * gw + (x + dx)];
            sum += a;
            if (a < minA) minA = a;
            if (a > maxA) maxA = a;
          }
        }
        if (minA < maxA) {
          gCream[k * 4 + 3] = clamp((alphaCopy[k] * 2 + sum) / 11);
        }
      }
    }

    // Colorize smoothly into Obsidian Black & Washed Olive preserving neutral matte gunmetal top cuff studs!
    const sleeveStudPts = [
      [167, 283],
      [265, 253],
      [265, 289],
      [358, 315],
      [537, 316],
      [628, 255],
      [631, 300],
      [722, 290],
    ];
    const tintGeminiArm = (srcRgba, shadowRgb, highlightRgb) => {
      const out = new Uint8ClampedArray(srcRgba.length);
      for (let y = 0; y < gh; y++) {
        for (let x = 0; x < gw; x++) {
          const i = (y * gw + x) * 4;
          const a = srcRgba[i + 3];
          if (a === 0) continue;
          const r = srcRgba[i], g = srcRgba[i + 1], b = srcRgba[i + 2];
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          const warm = Math.abs(r - b);
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const t = clampFloat((lum - 0.34) / 0.56, 0, 1);
          let dr = clamp(mix(shadowRgb[0], highlightRgb[0], t));
          let dg = clamp(mix(shadowRgb[1], highlightRgb[1], t));
          let db = clamp(mix(shadowRgb[2], highlightRgb[2], t));

          if (y >= 235 && y <= 375 && warm <= 10 && sat <= 14 && lum > 0.16 && lum < 0.85) {
            let bestW = 0;
            for (const [sx, sy] of sleeveStudPts) {
              const dist = Math.hypot(x - sx, y - sy);
              if (dist <= 18) bestW = Math.max(bestW, 1 - smoothstep(10, 18, dist));
            }
            if (bestW > 0) {
              dr = clamp(mix(dr, clamp(r * 0.72), bestW));
              dg = clamp(mix(dg, clamp(g * 0.72), bestW));
              db = clamp(mix(db, clamp(b * 0.75), bestW));
            }
          }
          out[i] = dr;
          out[i + 1] = dg;
          out[i + 2] = db;
          out[i + 3] = a;
        }
      }
      return out;
    };

    const plainSpecs = [
      { key: 'plain-cream', rgba: gCream },
      { key: 'plain-black', rgba: tintGeminiArm(gCream, [18, 19, 22], [72, 75, 82]) },
      { key: 'plain-olive', rgba: tintGeminiArm(gCream, [36, 40, 29], [104, 108, 86]) },
    ];

    for (const sp of plainSpecs) {
      // 1. Silky native high-res Card centered on 900x1200 (#lini)
      const cardBuf = await sharp(Buffer.from(sp.rgba), { raw: { width: gw, height: gh, channels: 4 } })
        .extract({ left: 95, top: 210, width: 705, height: 860 })
        .resize(670, 816, { fit: 'contain', kernel: sharp.kernel.lanczos3, background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer();
      await sharp({
        create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
      })
        .composite([{ input: cardBuf, left: 115, top: 192 }])
        .png({ compressionLevel: 9 })
        .toFile(path.join(MOD_DIR, `sleeve-${sp.key}-card.png`));

      // 2. Simulator overlay anchored strictly INSIDE & UNDER base.short_sleeve_hem (tucked inside both outer corners!)
      const fitL = await sharp(Buffer.from(sp.rgba), { raw: { width: gw, height: gh, channels: 4 } })
        .extract({ left: 95, top: 325, width: 315, height: 735 })
        .rotate(-3.5, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .resize(154, 406, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: sharp.kernel.lanczos3 })
        .png()
        .toBuffer();
      const fitR = await sharp(Buffer.from(sp.rgba), { raw: { width: gw, height: gh, channels: 4 } })
        .extract({ left: 485, top: 325, width: 315, height: 735 })
        .rotate(3.5, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .resize(154, 406, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: sharp.kernel.lanczos3 })
        .png()
        .toBuffer();

      const compBuf = await sharp({
        create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
      })
        .composite([
          { input: fitL, left: Math.round((leftHemOuter.x + leftHemInner.x) / 2 - 77 + 16), top: leftHemOuter.y - 20 },
          { input: fitR, left: Math.round((rightHemInner.x + rightHemOuter.x) / 2 - 77 - 16), top: rightHemOuter.y - 20 },
        ])
        .ensureAlpha()
        .raw()
        .toBuffer();
      const ov = new Uint8ClampedArray(compBuf.buffer, compBuf.byteOffset, compBuf.byteLength);

      for (let y = leftHemOuter.y - 34; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          if (ov[i + 3] === 0) continue;
          const isLeft = x < 450;
          // Erase only well inside opaque torso (6px behind z-30 torso edge) so zero white armpit slit appears!
          if (x > torsoLeftX + 6 && x < torsoRightX - 6) {
            ov[i + 3] = 0;
            continue;
          }
          const hemY = isLeft ? leftHemYAt(x) : rightHemYAt(x);
          // Let z-20 sleeve tuck 14px behind z-30 short-sleeve cuff opening so zero gap exists under hem!
          if (y < hemY - 14) {
            ov[i + 3] = 0;
            continue;
          }
          // Clip only extreme outer corners outside short-sleeve cuff tip where base silhouette is transparent
          if (((isLeft && x < leftHemOuter.x + 22) || (!isLeft && x > rightHemOuter.x - 22)) && y < hemY + 12 && baseOliveFront[i + 3] < 200) {
            ov[i + 3] = 0;
            continue;
          }
          const dist = y - hemY;
          const topAO = dist < 0 ? 0.44 : 0.52 + 0.48 * smoothstep(0, 42, dist);
          ov[i] = clamp(ov[i] * topAO);
          ov[i + 1] = clamp(ov[i + 1] * topAO);
          ov[i + 2] = clamp(ov[i + 2] * topAO);
        }
      }
      await savePng(ov, W, H, path.join(MOD_DIR, `sleeve-${sp.key}.png`));
    }
  }

  // --- B. CREAM FLAME (silky soft-matte extraction from v1-olive-base-flame-sheet.jpg) ---
  {
    const { rgba: sheetRgba, w: sw, h: sh } = await loadRaw(path.join(REF_DIR, 'v1-olive-base-flame-sheet.jpg'));
    const extractFlame = async (box) => {
      const raw = await sharp(Buffer.from(sheetRgba), { raw: { width: sw, height: sh, channels: 4 } })
        .extract(box)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const arr = new Uint8ClampedArray(raw.data.buffer, raw.data.byteOffset, raw.data.byteLength);
      matteStudioSoft(arr, raw.info.width, raw.info.height, {
        bgRgb: [223, 223, 221],
        distThresh: 11,
        maxWarmDiff: 3,
        maxSat: 9,
        featherSpread: 11,
        minIslandPx: 4000,
      });
      return { arr, w: raw.info.width, h: raw.info.height };
    };
    const leftFlame = await extractFlame({ left: 556, top: 248, width: 152, height: 374 });
    const rightFlame = await extractFlame({ left: 830, top: 248, width: 152, height: 374 });

    const cardL = await sharp(Buffer.from(leftFlame.arr), { raw: { width: leftFlame.w, height: leftFlame.h, channels: 4 } })
      .resize(296, 728, { kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();
    const cardR = await sharp(Buffer.from(rightFlame.arr), { raw: { width: rightFlame.w, height: rightFlame.h, channels: 4 } })
      .resize(296, 728, { kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();
    await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: cardL, left: 130, top: 236 },
        { input: cardR, left: 474, top: 236 },
      ])
      .png({ compressionLevel: 9 })
      .toFile(path.join(MOD_DIR, 'sleeve-flame-card.png'));

    const fitL = await sharp(Buffer.from(leftFlame.arr), { raw: { width: leftFlame.w, height: leftFlame.h, channels: 4 } })
      .extract({ left: 4, top: 32, width: leftFlame.w - 8, height: leftFlame.h - 36 })
      .rotate(-4, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .resize(154, 404, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();
    const fitR = await sharp(Buffer.from(rightFlame.arr), { raw: { width: rightFlame.w, height: rightFlame.h, channels: 4 } })
      .extract({ left: 4, top: 32, width: rightFlame.w - 8, height: rightFlame.h - 36 })
      .rotate(4, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .resize(154, 404, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();

    const compBuf = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: fitL, left: Math.round((leftHemOuter.x + leftHemInner.x) / 2 - 77 + 16), top: leftHemOuter.y - 20 },
        { input: fitR, left: Math.round((rightHemInner.x + rightHemOuter.x) / 2 - 77 - 16), top: rightHemOuter.y - 20 },
      ])
      .ensureAlpha()
      .raw()
      .toBuffer();
    const ov = new Uint8ClampedArray(compBuf.buffer, compBuf.byteOffset, compBuf.byteLength);

    for (let y = leftHemOuter.y - 34; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (ov[i + 3] === 0) continue;
        const isLeft = x < 450;
        if (x > torsoLeftX + 6 && x < torsoRightX - 6) {
          ov[i + 3] = 0;
          continue;
        }
        const hemY = isLeft ? leftHemYAt(x) : rightHemYAt(x);
        if (y < hemY - 14) {
          ov[i + 3] = 0;
          continue;
        }
        if (((isLeft && x < leftHemOuter.x + 22) || (!isLeft && x > rightHemOuter.x - 22)) && y < hemY + 12 && baseOliveFront[i + 3] < 200) {
          ov[i + 3] = 0;
          continue;
        }
        const dist = y - hemY;
        const topAO = dist < 0 ? 0.44 : 0.52 + 0.48 * smoothstep(0, 42, dist);
        ov[i] = clamp(ov[i] * topAO);
        ov[i + 1] = clamp(ov[i + 1] * topAO);
        ov[i + 2] = clamp(ov[i + 2] * topAO);
      }
    }
    await savePng(ov, W, H, path.join(MOD_DIR, 'sleeve-flame.png'));
  }

  console.log('✓ Step 1B: Gemini native Polos Cream/Black/Olive + Cream Flame sleeves ready');
}

/**
 * STEP 1.3: Wide Unclipped Hoods (zero splice seam) & Closed-Throat Snug Collars (zero white cutout hole!)
 */
async function buildNeckModules(geom, baseOliveFront) {
  const { neckCx, neckTopY, neckFrontBottomY, neckOuterL, neckOuterR } = geom;
  const neckW = neckOuterR - neckOuterL; // ~259 at scaled 760

  const dyeModuleToBlack = (rgba, w, h, preserveZones = []) => {
    const out = new Uint8ClampedArray(rgba.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const a = rgba[i + 3];
        if (a === 0) continue;
        const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const t = clampFloat((lum - 0.12) / 0.80, 0, 1);
        let dr = clamp(mix(12, 68, t));
        let dg = clamp(mix(12, 70, t));
        let db = clamp(mix(14, 74, t));

        if (preserveZones.length > 0) {
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          const warm = r - b;
          if (warm <= 12 && sat <= 16 && lum > 0.24) {
            let bestW = 0;
            for (const [zx, zy, zr] of preserveZones) {
              const dist = Math.hypot(x - zx, y - zy);
              if (dist <= zr) bestW = Math.max(bestW, 1 - smoothstep(zr * 0.55, zr, dist));
            }
            if (bestW > 0) {
              dr = clamp(mix(dr, clamp(r * 0.72), bestW));
              dg = clamp(mix(dg, clamp(g * 0.72), bestW));
              db = clamp(mix(db, clamp(b * 0.74), bestW));
            }
          }
        }
        out[i] = dr;
        out[i + 1] = dg;
        out[i + 2] = db;
        out[i + 3] = a;
      }
    }
    return out;
  };

  // --- A. DETACHABLE HOOD (Symmetric cx=513 Extract, Centered Strictly Inside Collar Bowl, Zero L-Tab!) ---
  {
    const { rgba: hRaw, w: hw, h: hh } = await loadRaw(path.join(REF_DIR, 'hood-cream-src.png'));
    matteStudioSoft(hRaw, hw, hh, {
      bgRgb: [226, 226, 228],
      distThresh: 17,
      maxWarmDiff: 5,
      maxSat: 12,
      featherSpread: 15,
      minIslandPx: 240,
    });

    const hoodCropW = 500, hoodCropH = 786; // Symmetric lower cheek center at 268 + 250 = 518
    const targetHoodW = 236;
    const targetHoodH = 352;
    const hoodLeft = Math.round(neckCx - targetHoodW * 0.50); // 332..568 symmetric, cheeks 347..553 inside 342..558!
    const hoodTop = 44; // >= 44px clean headroom above dome

    const fitHoodPng = await sharp(Buffer.from(hRaw), { raw: { width: hw, height: hh, channels: 4 } })
      .extract({ left: 268, top: 112, width: hoodCropW, height: hoodCropH })
      .resize(targetHoodW, targetHoodH, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();

    const placedRaw = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: fitHoodPng, left: hoodLeft, top: hoodTop }])
      .ensureAlpha()
      .raw()
      .toBuffer();
    const hoodFull = new Uint8ClampedArray(placedRaw.buffer, placedRaw.byteOffset, placedRaw.byteLength);

    const frontRibInnerLipY = (x) => {
      const dx = (x - neckCx) / (neckW * 0.42);
      return neckTopY + 12 + 44 * (1 - dx * dx);
    };

    // z-10 Back Volume behind Tee shoulders & lower throat (naturally occluded by z-30 tee; no mid-air horizontal line!)
    const hoodCreamBack = new Uint8ClampedArray(hoodFull);
    for (let y = neckFrontBottomY; y < H; y++) {
      for (let x = 250; x < 650; x++) {
        const i = (y * W + x) * 4;
        if (hoodCreamBack[i + 3] === 0) continue;
        const limitY = neckFrontBottomY + 24;
        if (y > limitY) {
          hoodCreamBack[i + 3] = 0;
        } else {
          hoodCreamBack[i + 3] = clamp(hoodCreamBack[i + 3] * ((limitY - y) / 24));
        }
      }
    }

    // z-40 Front Overlap: smooth continuous lateral ramp from neckTopY - 18 down into front inner rib -> zero step!
    const hoodCreamFront = new Uint8ClampedArray(W * H * 4);
    const bowlHalfW = neckW * 0.42;
    for (let y = hoodTop; y < neckFrontBottomY + 24; y++) {
      for (let x = hoodLeft; x < hoodLeft + targetHoodW; x++) {
        const i = (y * W + x) * 4;
        if (hoodFull[i + 3] < 6) continue;
        const bowlBottom = frontRibInnerLipY(x);
        if (y > bowlBottom) continue;
        const dx = Math.abs(x - neckCx) / bowlHalfW;
        const ramp = smoothstep(neckTopY - 18, neckTopY + 10, y);
        const curLat = dx >= 1.0 ? 0 : 1 - smoothstep(0.86, 1.0, dx);
        const latMask = mix(1, curLat, ramp);
        if (latMask <= 0.01) continue;
        const fadeBot = 1 - smoothstep(bowlBottom - 6, bowlBottom, y);
        const lipShadow = y > neckTopY + 8 ? mix(0.82, 0.98, 1 - smoothstep(bowlBottom - 16, bowlBottom, y)) : 1;
        hoodCreamFront[i] = clamp(hoodFull[i] * lipShadow);
        hoodCreamFront[i + 1] = clamp(hoodFull[i + 1] * lipShadow);
        hoodCreamFront[i + 2] = clamp(hoodFull[i + 2] * lipShadow);
        hoodCreamFront[i + 3] = clamp(hoodFull[i + 3] * Math.min(latMask, fadeBot));
      }
    }

    const cardHoodPng = await sharp(Buffer.from(hRaw), { raw: { width: hw, height: hh, channels: 4 } })
      .extract({ left: 118, top: 96, width: 648, height: 800 })
      .resize(620, 765, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    const cardBuf = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: cardHoodPng, left: 140, top: 215 }])
      .ensureAlpha()
      .raw()
      .toBuffer();
    const hoodCreamCard = new Uint8ClampedArray(cardBuf.buffer, cardBuf.byteOffset, cardBuf.byteLength);

    const hoodRawSnaps = [
      [287, 745],
      [367, 835],
      [510, 861],
      [653, 832],
      [739, 737],
    ];
    const hCardS = Math.min(620 / 648, 765 / 800);
    const hCardDx = (620 - 648 * hCardS) / 2;
    const hCardDy = (765 - 800 * hCardS) / 2;
    const hoodCardZones = hoodRawSnaps.map(([sx, sy]) => [
      140 + hCardDx + (sx - 118) * hCardS,
      215 + hCardDy + (sy - 96) * hCardS,
      22,
    ]);

    await savePng(hoodCreamBack, W, H, path.join(MOD_DIR, 'hood-cream-back.png'));
    await savePng(hoodCreamFront, W, H, path.join(MOD_DIR, 'hood-cream-front.png'));
    await savePng(hoodCreamCard, W, H, path.join(MOD_DIR, 'hood-cream-card.png'));

    await savePng(dyeModuleToBlack(hoodCreamBack, W, H), W, H, path.join(MOD_DIR, 'hood-black-back.png'));
    await savePng(dyeModuleToBlack(hoodCreamFront, W, H), W, H, path.join(MOD_DIR, 'hood-black-front.png'));
    await savePng(dyeModuleToBlack(hoodCreamCard, W, H, hoodCardZones), W, H, path.join(MOD_DIR, 'hood-black-card.png'));
  }

    // --- B. DETACHABLE KERAH (Full Pointed Tips, Matte Edge Decontamination, Snug Fit, Soft Shadow!) ---
  {
    const { rgba: cRaw, w: cw, h: ch } = await loadRaw(path.join(REF_DIR, 'collar-cream-src.png'));
    matteStudioSoft(cRaw, cw, ch, {
      bgRgb: [230, 230, 228],
      distThresh: 17,
      maxWarmDiff: 5,
      maxSat: 12,
      featherSpread: 15,
      minIslandPx: 240,
    });

    // Un-premultiply light studio grey [231, 231, 228] from semi-transparent border pixels to eliminate Charcoal/Black halos!
    for (let i = 0; i < cRaw.length; i += 4) {
      const a = cRaw[i + 3];
      if (a > 0 && a < 245) {
        const af = a / 255;
        cRaw[i] = clamp((cRaw[i] - 231 * (1 - af)) / Math.max(0.28, af));
        cRaw[i + 1] = clamp((cRaw[i + 1] - 231 * (1 - af)) / Math.max(0.28, af));
        cRaw[i + 2] = clamp((cRaw[i + 2] - 228 * (1 - af)) / Math.max(0.28, af));
        cRaw[i + 3] = clamp((a - 20) * 1.09);
      }
    }

    // Fill ONLY the enclosed studio-gray throat cutout window (x: 370..600, y: 545..686) with natural shadowed inner cotton twill!
    const colGrain = extractFineMicroGrain(cRaw, cw, { x0: 450, x1: 560, y0: 440, y1: 525 });
    for (let y = 545; y <= 686; y++) {
      const depthFrac = clampFloat((y - 545) / 141, 0, 1);
      const throatDarken = 1 - 0.17 * depthFrac;
      const halfSpan = 122;
      for (let x = 370; x <= 600; x++) {
        if (Math.abs(x - 485) > halfSpan) continue;
        const i = (y * cw + x) * 4;
        const r = cRaw[i], g = cRaw[i + 1], b = cRaw[i + 2], a = cRaw[i + 3];
        const isNeutralHole = Math.hypot(r - 231, g - 231, b - 231) < 24 && Math.abs(r - b) <= 8;
        if (a > 220 && !isNeutralHole) continue;
        const ri = (512 * cw + clamp(x, 420, 560)) * 4;
        const [gr, gg, gb] = sampleFineMicroGrain(colGrain, x, y);
        const nr = clamp(cRaw[ri] * throatDarken + gr);
        const ng = clamp(cRaw[ri + 1] * throatDarken + gg);
        const nb = clamp(cRaw[ri + 2] * throatDarken + gb);
        if (isNeutralHole || a === 0) {
          cRaw[i] = nr; cRaw[i + 1] = ng; cRaw[i + 2] = nb; cRaw[i + 3] = 255;
        } else {
          const blend = 1 - a / 255;
          cRaw[i] = clamp(mix(r, nr, blend));
          cRaw[i + 1] = clamp(mix(g, ng, blend));
          cRaw[i + 2] = clamp(mix(b, nb, blend));
          cRaw[i + 3] = 255;
        }
      }
    }

    const colExtract = { left: 147, top: 206, width: 730, height: 616 };
    const targetColW = Math.round(neckW + 22); // Snug collar seating covering dark back-collar lip cleanly (~281)
    const targetColH = Math.round(colExtract.height * (targetColW / colExtract.width) * 0.92); // ~217 tailored height
    const colLeft = Math.round(neckCx - targetColW * 0.50);
    const colTop = Math.round(neckTopY - targetColH * 0.03); // Covers dark back-rib edge completely!

    const fitRawBuf = await sharp(Buffer.from(cRaw), { raw: { width: cw, height: ch, channels: 4 } })
      .extract(colExtract)
      .resize(targetColW, targetColH, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .ensureAlpha()
      .raw()
      .toBuffer();
    const fitArr = new Uint8ClampedArray(fitRawBuf.buffer, fitRawBuf.byteOffset, fitRawBuf.byteLength);

    // Subtle 3px darkening along the bottom contact rim so Cream collar integrates onto Charcoal/Black without looking pasted
    for (let x = 0; x < targetColW; x++) {
      let bottomY = -1;
      for (let y = targetColH - 1; y >= 0; y--) {
        if (fitArr[(y * targetColW + x) * 4 + 3] > 140) {
          bottomY = y;
          break;
        }
      }
      if (bottomY >= 3) {
        for (let dy = 0; dy < 3; dy++) {
          const idx = ((bottomY - dy) * targetColW + x) * 4;
          const k = mix(0.90, 0.98, dy / 2);
          fitArr[idx] = clamp(fitArr[idx] * k);
          fitArr[idx + 1] = clamp(fitArr[idx + 1] * k);
          fitArr[idx + 2] = clamp(fitArr[idx + 2] * k);
        }
      }
    }

    const collarRawSnaps = [
      [290, 347],
      [433, 313],
      [599, 314],
      [743, 352],
      [257, 741],
      [762, 743],
    ];
    const collarOverlayZones = collarRawSnaps.map(([sx, sy]) => [
      (sx - colExtract.left) * (targetColW / colExtract.width),
      (sy - colExtract.top) * (targetColH / colExtract.height),
      18 * (targetColW / colExtract.width),
    ]);
    const dyedArr = dyeModuleToBlack(fitArr, targetColW, targetColH, collarOverlayZones);

    // Rich directional cast shadow directly from collar leaf lower 62% silhouette (opacity 0.28, blur 6.5)
    const shadowRaw = new Uint8ClampedArray(fitArr.length);
    for (let y = 0; y < targetColH; y++) {
      for (let x = 0; x < targetColW; x++) {
        const i = (y * targetColW + x) * 4;
        if (y >= targetColH * 0.38 && fitArr[i + 3] > 20) {
          shadowRaw[i] = 0; shadowRaw[i + 1] = 0; shadowRaw[i + 2] = 0;
          shadowRaw[i + 3] = clamp(fitArr[i + 3] * 0.28);
        }
      }
    }
    const leafShadowPng = await sharp(Buffer.from(shadowRaw), { raw: { width: targetColW, height: targetColH, channels: 4 } })
      .blur(6.5)
      .png()
      .toBuffer();

    const fitCollarPng = await sharp(Buffer.from(fitArr), { raw: { width: targetColW, height: targetColH, channels: 4 } }).png().toBuffer();
    const dyedFitCollarPng = await sharp(Buffer.from(dyedArr), { raw: { width: targetColW, height: targetColH, channels: 4 } }).png().toBuffer();

    const composeOverlay = async (fgPng, outFile) => {
      await sharp({
        create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
      })
        .composite([
          { input: leafShadowPng, left: colLeft, top: colTop + 6 },
          { input: fgPng, left: colLeft, top: colTop },
        ])
        .png({ compressionLevel: 9 })
        .toFile(path.join(MOD_DIR, outFile));
    };
    await composeOverlay(fitCollarPng, 'collar-cream.png');
    await composeOverlay(dyedFitCollarPng, 'collar-black.png');

    // Standalone Catalog Cards (#lini — keeping original open inside collar stand view!)
    const { rgba: cCardRaw } = await loadRaw(path.join(REF_DIR, 'collar-cream-src.png'));
    matteStudioSoft(cCardRaw, cw, ch, {
      bgRgb: [230, 230, 228],
      distThresh: 17,
      maxWarmDiff: 5,
      maxSat: 12,
      featherSpread: 15,
      extraSeeds: [[485, 600]],
      minIslandPx: 240,
    });
    const cardColPng = await sharp(Buffer.from(cCardRaw), { raw: { width: cw, height: ch, channels: 4 } })
      .extract({ left: 145, top: 200, width: 734, height: 620 })
      .resize(660, 558, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    const cardColBuf = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: cardColPng, left: 120, top: 320 }])
      .ensureAlpha()
      .raw()
      .toBuffer();
    const collarCreamCard = new Uint8ClampedArray(cardColBuf.buffer, cardColBuf.byteOffset, cardColBuf.byteLength);

    const cCardS = Math.min(660 / 734, 558 / 620);
    const cCardDx = (660 - 734 * cCardS) / 2;
    const cCardDy = (558 - 620 * cCardS) / 2;
    const collarCardZones = collarRawSnaps.map(([sx, sy]) => [
      120 + cCardDx + (sx - 145) * cCardS,
      320 + cCardDy + (sy - 200) * cCardS,
      24,
    ]);
    await savePng(collarCreamCard, W, H, path.join(MOD_DIR, 'collar-cream-card.png'));
    await savePng(dyeModuleToBlack(collarCreamCard, W, H, collarCardZones), W, H, path.join(MOD_DIR, 'collar-black-card.png'));
  }

  console.log('✓ Step 1C: Wide unclipped Hood & Closed-Throat Kerah (zero seam, zero hole) ready');
}

/**
 * STEP 1.4: Extract Real Dark-Walnut Hanger & Silver Hook -> Build Rack Front, Back & Side Assets for #rak!
 */
async function buildWalnutHangerRack(geom) {
  const { rgba: tankRgba, w: tw, h: th } = await loadRaw(path.join(RAW_DIR, 'distressed-tank-black-front.png'));
  matteStudioSoft(tankRgba, tw, th, {
    bgRgb: [255, 255, 255],
    distThresh: 28,
    maxWarmDiff: 10,
    maxSat: 16,
    featherSpread: 18,
    extraSeeds: [[445, 200]],
    minIslandPx: 200,
  });

  // Extract silver hook (top..165) & walnut arch (top..330, excluding dark tank fabric below/sides)
  const hangerRaw = new Uint8ClampedArray(tw * th * 4);
  for (let y = 20; y <= 315; y++) {
    for (let x = 230; x <= 665; x++) {
      const i = (y * tw + x) * 4;
      const a = tankRgba[i + 3];
      if (a < 20) continue;
      const r = tankRgba[i], g = tankRgba[i + 1], b = tankRgba[i + 2];
      const isHook = y < 145;
      const isWalnut = y >= 140 && y <= 315 && r > g + 2 && r - b >= 7;
      if (isHook || isWalnut) {
        hangerRaw[i] = r;
        hangerRaw[i + 1] = g;
        hangerRaw[i + 2] = b;
        hangerRaw[i + 3] = a;
      }
    }
  }
  stripTinyIslands(hangerRaw, tw, th, 40);

  // Measure hook topY & centerX in raw hanger
  let hMinY = th, hMaxY = 0, hMinX = tw, hMaxX = 0, sumX = 0, cnt = 0;
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      if (hangerRaw[(y * tw + x) * 4 + 3] > 60) {
        if (y < hMinY) hMinY = y;
        if (y > hMaxY) hMaxY = y;
        if (x < hMinX) hMinX = x;
        if (x > hMaxX) hMaxX = x;
        if (y < hMinY + 55) {
          sumX += x;
          cnt++;
        }
      }
    }
  }
  const rawHookCx = cnt > 0 ? sumX / cnt : (hMinX + hMaxX) / 2;
  const hw = hMaxX - hMinX + 1;
  const hh = hMaxY - hMinY + 1;
  const targetHangerW = 360; // Sits naturally inside Base Tee shoulders!
  const targetHangerH = Math.round(hh * (targetHangerW / hw));
  const hangerPng = await sharp(Buffer.from(hangerRaw), { raw: { width: tw, height: th, channels: 4 } })
    .extract({ left: hMinX, top: hMinY, width: hw, height: hh })
    .resize(targetHangerW, targetHangerH, { kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();

  const scaledHookOffsetX = (rawHookCx - hMinX) * (targetHangerW / hw);
  const hangerLeft = Math.round(450 - scaledHookOffsetX);
  const hangerTop = 20; // Hook tip sits at y = 20px, centered cleanly at x = 450!

  // Isolated slim silver metal hook wire ONLY for draped side profiles (y < 134 & neutral grey -> ZERO brown wood pixels!)
  const hookCutY = 134;
  const rawHookOnlyH = hookCutY - hMinY;
  const targetHookOnlyH = Math.max(82, Math.round(rawHookOnlyH * (targetHangerW / hw)));
  const silverHookRaw = new Uint8ClampedArray(tw * th * 4);
  for (let y = 20; y < hookCutY; y++) {
    for (let x = 230; x <= 665; x++) {
      const i = (y * tw + x) * 4;
      if (hangerRaw[i + 3] < 20) continue;
      if (hangerRaw[i] - hangerRaw[i + 2] >= 10) continue;
      silverHookRaw[i] = hangerRaw[i];
      silverHookRaw[i + 1] = hangerRaw[i + 1];
      silverHookRaw[i + 2] = hangerRaw[i + 2];
      silverHookRaw[i + 3] = hangerRaw[i + 3];
    }
  }
  const hookScaledRaw = await sharp(Buffer.from(silverHookRaw), { raw: { width: tw, height: th, channels: 4 } })
    .extract({ left: hMinX, top: hMinY, width: hw, height: rawHookOnlyH })
    .resize(targetHangerW, targetHookOnlyH, { kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const hookSliceW = 120;
  const hookExtH = Math.max(targetHookOnlyH + 62, 178); // Connects solidly down to y = 198 inside angled side collar!
  const hookCropRaw = await sharp(hookScaledRaw, { raw: { width: targetHangerW, height: targetHookOnlyH, channels: 4 } })
    .extract({ left: Math.round(scaledHookOffsetX - hookSliceW / 2), top: 0, width: hookSliceW, height: targetHookOnlyH })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const hookStemArr = new Uint8ClampedArray(hookSliceW * hookExtH * 4);
  hookStemArr.set(hookCropRaw.subarray(0, hookSliceW * targetHookOnlyH * 4), 0);
  const sampleStemRow = Math.max(0, targetHookOnlyH - 4);
  for (let y = targetHookOnlyH; y < hookExtH; y++) {
    for (let x = Math.round(hookSliceW / 2 - 8); x <= Math.round(hookSliceW / 2 + 8); x++) {
      const si = (sampleStemRow * hookSliceW + x) * 4;
      const di = (y * hookSliceW + x) * 4;
      hookStemArr[di] = hookCropRaw[si];
      hookStemArr[di + 1] = hookCropRaw[si + 1];
      hookStemArr[di + 2] = hookCropRaw[si + 2];
      hookStemArr[di + 3] = hookCropRaw[si + 3];
    }
  }
  const hookWireBuf = await sharp(Buffer.from(hookStemArr), { raw: { width: hookSliceW, height: hookExtH, channels: 4 } })
    .png()
    .toBuffer();

  // --- 1. Two Signature Rack Front & Back Sets: Olive × Yakuza AND Cream × Flame on Dark Walnut Hanger ---
  const cropLeft = 58;
  const cropW = W - 116; // 784 encloses 760px tee + sleeves cleanly
  const cropTop = Math.max(0, geom.neckTopY - 6);
  const teeTargetY = Math.round(hangerTop + targetHangerH * 0.50);

  const rackGarmentSpecs = [
    { key: 'olive-yakuza', baseColor: 'olive', sleeveFile: 'sleeve-yakuza.png' },
    { key: 'cream-flame', baseColor: 'cream', sleeveFile: 'sleeve-flame.png' },
  ];

  for (const spec of rackGarmentSpecs) {
    const sleeveFlipped = await sharp(path.join(MOD_DIR, spec.sleeveFile)).flop().png().toBuffer();

    for (const side of ['front', 'back']) {
      const sleeveInput = side === 'front' ? path.join(MOD_DIR, spec.sleeveFile) : sleeveFlipped;
      const baseInput = path.join(GARMENTS_DIR, `base-${spec.baseColor}-${side}.png`);
      const comboRawBuf = await sharp({
        create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
      })
        .composite([
          { input: sleeveInput, left: 0, top: 0 },
          { input: baseInput, left: 0, top: 0 },
        ])
        .ensureAlpha()
        .raw()
        .toBuffer();

      // Measure full bottom extent including half-sleeve cuffs so nothing gets cropped
      let comboMaxY = 1046;
      for (let y = H - 1; y >= 980; y--) {
        let found = false;
        for (let x = cropLeft; x < cropLeft + cropW; x++) {
          if (comboRawBuf[(y * W + x) * 4 + 3] > 20) {
            comboMaxY = y;
            found = true;
            break;
          }
        }
        if (found) break;
      }
      const comboH = Math.min(H - cropTop, comboMaxY - cropTop + 4);
      const teeScale = Math.min((1108 - teeTargetY) / comboH, 860 / cropW);
      const finalTeeH = Math.round(comboH * teeScale);
      const finalTeeW = Math.round(cropW * teeScale);
      const finalTeeLeft = Math.round(450 - (geom.neckCx - cropLeft) * teeScale);

      const teeCrop = await sharp(comboRawBuf, { raw: { width: W, height: H, channels: 4 } })
        .extract({ left: cropLeft, top: cropTop, width: cropW, height: comboH })
        .resize(finalTeeW, finalTeeH, { kernel: sharp.kernel.lanczos3 })
        .png()
        .toBuffer();

      const rackBuf = await sharp({
        create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
      })
        .composite([
          { input: hangerPng, left: hangerLeft, top: hangerTop },
          { input: teeCrop, left: finalTeeLeft, top: teeTargetY },
        ])
        .ensureAlpha()
        .raw()
        .toBuffer();
      const rackArr = new Uint8ClampedArray(rackBuf.buffer, rackBuf.byteOffset, rackBuf.byteLength);

      if (side === 'front') {
        const hangerLayerBuf = await sharp({
          create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
        })
          .composite([{ input: hangerPng, left: hangerLeft, top: hangerTop }])
          .ensureAlpha()
          .raw()
          .toBuffer();
        const hArr = new Uint8ClampedArray(hangerLayerBuf.buffer, hangerLayerBuf.byteOffset, hangerLayerBuf.byteLength);
        const frontInnerLipY = (x) => {
          const dx = (x - 450) / 108;
          return teeTargetY + 12 + 52 * (1 - dx * dx);
        };
        for (let y = hangerTop; y < teeTargetY + 75; y++) {
          for (let x = 342; x <= 558; x++) {
            const i = (y * W + x) * 4;
            if (hArr[i + 3] > 30 && y < frontInnerLipY(x)) {
              const a = hArr[i + 3] / 255;
              rackArr[i] = clamp(mix(rackArr[i], hArr[i], a));
              rackArr[i + 1] = clamp(mix(rackArr[i + 1], hArr[i + 1], a));
              rackArr[i + 2] = clamp(mix(rackArr[i + 2], hArr[i + 2], a));
              rackArr[i + 3] = Math.max(rackArr[i + 3], hArr[i + 3]);
            }
          }
        }
      }
      await savePng(rackArr, W, H, path.join(GARMENTS_DIR, `rack-${spec.key}-${side}.png`));
    }
  }

  // --- 2. Two Signature Rack True Side Views (900x1200): Olive × Yakuza AND Cream × Flame! ---
  {
    const { rgba: sRaw, w: sw, h: sh } = await loadRaw(path.join(REF_DIR, 'crossmix-olive-yakuza-side.jpg'));
    matteStudioSoft(sRaw, sw, sh, {
      bgRgb: [232, 232, 232],
      distThresh: 15,
      maxWarmDiff: 4,
      maxSat: 10,
      featherSpread: 16,
      minIslandPx: 5000,
    });
    // Un-premultiply light studio grey [232,232,232] from semi-transparent edge pixels & smooth 1px contour bumps
    for (let i = 0; i < sRaw.length; i += 4) {
      const a = sRaw[i + 3];
      if (a > 0 && a < 245) {
        const af = a / 255;
        sRaw[i] = clamp((sRaw[i] - 232 * (1 - af)) / Math.max(0.28, af));
        sRaw[i + 1] = clamp((sRaw[i + 1] - 232 * (1 - af)) / Math.max(0.28, af));
        sRaw[i + 2] = clamp((sRaw[i + 2] - 232 * (1 - af)) / Math.max(0.28, af));
        sRaw[i + 3] = clamp((a - 14) * 1.06);
      }
    }
    const sAlphaCopy = new Uint8ClampedArray(sw * sh);
    for (let k = 0; k < sw * sh; k++) sAlphaCopy[k] = sRaw[k * 4 + 3];
    for (let y = 2; y < sh - 2; y++) {
      for (let x = 2; x < sw - 2; x++) {
        const k = y * sw + x;
        let sum = 0, minA = 255, maxA = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const a = sAlphaCopy[(y + dy) * sw + (x + dx)];
            sum += a;
            if (a < minA) minA = a;
            if (a > maxA) maxA = a;
          }
        }
        if (minA < maxA) {
          sRaw[k * 4 + 3] = clamp((sAlphaCopy[k] * 2 + sum) / 11);
        }
      }
    }

    const sExtract = { left: 215, top: 112, width: 396, height: 806 };
    const targetSideH = 984; // Matches rack-*-front/back exact hanging height!
    const targetSideW = Math.round(sExtract.width * (targetSideH / sExtract.height)); // 483
    const sideLeft = Math.round(450 - (425 - sExtract.left) * (targetSideH / sExtract.height));
    const sideTop = 133; // Garment top collar lands at y ~ 148, bottom hem lands at y ~ 1102!

    // 2A. Save Olive × Yakuza Side View
    const sideGarmentPng = await sharp(Buffer.from(sRaw), { raw: { width: sw, height: sh, channels: 4 } })
      .extract(sExtract)
      .resize(targetSideW, targetSideH, { kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();
    await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: hookWireBuf, left: Math.round(450 - hookSliceW / 2), top: hangerTop },
        { input: sideGarmentPng, left: sideLeft, top: sideTop },
      ])
      .png({ compressionLevel: 9 })
      .toFile(path.join(GARMENTS_DIR, 'rack-olive-yakuza-side.png'));

    // 2B. Synthesize Cream × Flame True Side View from exact same 3D volume + native Gemini Cream sleeve + Flame ink!
    const sCream = new Uint8ClampedArray(sRaw.length);
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = (y * sw + x) * 4;
        const a = sRaw[i + 3];
        if (a === 0) continue;
        const r = sRaw[i], g = sRaw[i + 1], b = sRaw[i + 2];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const t = clampFloat((lum - 0.08) / 0.42, 0, 1);
        sCream[i] = clamp(mix(132, 236, t));
        sCream[i + 1] = clamp(mix(124, 230, t));
        sCream[i + 2] = clamp(mix(110, 218, t));
        sCream[i + 3] = a;
      }
    }
    // Paint crisp matte gunmetal neck snaps along top collar rib of Cream Side Tee
    for (const [sx, sy] of [[346, 187], [387, 157], [434, 134], [459, 132]]) {
      paintSnapSocket(sCream, sw, sx, sy, 4.0, true);
    }

    // Prepare native Gemini Cream forearm fabric + per-row exact opaque horizontal bounds (ZERO black transparent wedge!)
    const { rgba: gemRaw, w: gw, h: gh } = await loadRaw(path.join(GEMINI_DIR, 'card-sleeve-plain-cream.png'));
    matteStudioSoft(gemRaw, gw, gh, {
      bgRgb: [224, 224, 224],
      distThresh: 16,
      maxWarmDiff: 4,
      maxSat: 10,
      featherSpread: 20,
      minIslandPx: 5000,
    });
    const armW = 160, armH = 384;
    const creamArmBuf = await sharp(Buffer.from(gemRaw), { raw: { width: gw, height: gh, channels: 4 } })
      .extract({ left: 118, top: 325, width: 266, height: 716 })
      .resize(armW, armH, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .ensureAlpha()
      .raw()
      .toBuffer();
    const creamArm = new Uint8ClampedArray(creamArmBuf.buffer, creamArmBuf.byteOffset, creamArmBuf.byteLength);
    const armRowL = new Int32Array(armH);
    const armRowR = new Int32Array(armH);
    for (let ay = 0; ay < armH; ay++) {
      let rl = armW, rr = 0;
      for (let ax = 0; ax < armW; ax++) {
        if (creamArm[(ay * armW + ax) * 4 + 3] > 235) {
          if (ax < rl) rl = ax;
          if (ax > rr) rr = ax;
        }
      }
      if (rr <= rl + 8) {
        armRowL[ay] = 32;
        armRowR[ay] = armW - 32;
      } else {
        // Inset 3px inside opaque fabric so sampling never touches matte edges
        armRowL[ay] = Math.min(rr - 2, rl + 3);
        armRowR[ay] = Math.max(rl + 2, rr - 3);
      }
    }

    // Extract pure black tribal flame ink from v1-olive-base-flame-sheet.jpg (strict dark ink threshold -> ZERO grey box!)
    const { rgba: flSheet, w: flW, h: flH } = await loadRaw(path.join(REF_DIR, 'v1-olive-base-flame-sheet.jpg'));
    const flHalfW = 34, flHalfH = 194;
    const flInkBuf = await sharp(Buffer.from(flSheet), { raw: { width: flW, height: flH, channels: 4 } })
      .extract({ left: 572, top: 342, width: flHalfW, height: flHalfH })
      .resize(28, 236, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .ensureAlpha()
      .raw()
      .toBuffer();
    const flHalfScaledW = 28, flScaledH = 236;

    // Exact forearm cuff arch & full left/right silhouette measured from crossmix-olive-yakuza-side.jpg
    const cuffArchY = (x) => {
      if (x <= 418) return mix(552, 523, clampFloat((x - 352) / 66, 0, 1));
      return mix(523, 560, clampFloat((x - 418) / 88, 0, 1));
    };
    const armLeftAt = (y) => {
      const f = clampFloat((y - 535) / 368, 0, 1);
      return mix(364, 344, Math.pow(f, 0.85)) + 5 * Math.sin(f * Math.PI);
    };
    const armRightAt = (y) => {
      const f = clampFloat((y - 535) / 368, 0, 1);
      return mix(500, 450, Math.pow(f, 0.90)) + 4 * Math.sin(f * Math.PI);
    };

    // First clean any dark/red Yakuza dragon edge pixels just outside the sleeve on the cream torso
    for (let y = 524; y <= 905; y++) {
      const lx = armLeftAt(y);
      const rx = armRightAt(y);
      for (let x = Math.floor(lx - 18); x <= Math.ceil(rx + 22); x++) {
        if (x >= lx && x <= rx) continue;
        const i = (y * sw + x) * 4;
        if (sRaw[i + 3] < 20) continue;
        const r = sRaw[i], g = sRaw[i + 1], b = sRaw[i + 2];
        const lum = (r + g + b) / 3;
        const isYakuzaRemnant = lum < 36 || r > g + 9 || lum > 125;
        if (isYakuzaRemnant) {
          const sampleX = x < lx ? Math.max(240, Math.floor(lx - 22)) : Math.min(560, Math.ceil(rx + 26));
          const si = (y * sw + sampleX) * 4;
          if (sCream[si + 3] > 200) {
            sCream[i] = sCream[si];
            sCream[i + 1] = sCream[si + 1];
            sCream[i + 2] = sCream[si + 2];
          }
        }
      }
    }

    // Replace forearm Yakuza pixels cleanly inside exact side-profile sleeve silhouette with Cream Flame fabric
    for (let y = 522; y <= 904; y++) {
      const lx = armLeftAt(y);
      const rx = armRightAt(y);
      const span = Math.max(10, rx - lx);
      const yn = clampFloat((y - 522) / 382, 0, 1);
      const ay = clamp(Math.round(yn * (armH - 1)), 0, armH - 1);
      const rowL = armRowL[ay];
      const rowR = armRowR[ay];

      for (let x = Math.floor(lx - 4); x <= Math.ceil(rx + 4); x++) {
        const cuffY = cuffArchY(x);
        if (y < cuffY) continue;
        const i = (y * sw + x) * 4;
        if (sRaw[i + 3] < 20) continue;

        const u = (x - lx) / span;
        if (u < -0.04 || u > 1.04) continue;
        const edgeL = smoothstep(-0.02, 0.05, u);
        const edgeR = 1 - smoothstep(0.95, 1.02, u);
        const edgeTop = smoothstep(cuffY, cuffY + 4, y);
        const edgeBot = 1 - smoothstep(898, 904, y);
        const mask = edgeL * edgeR * edgeTop * edgeBot;
        if (mask <= 0.01) continue;

        const ax = clamp(Math.round(mix(rowL, rowR, clampFloat(u, 0, 1))), rowL, rowR);
        const ai = (ay * armW + ax) * 4;
        let cr = creamArm[ai], cg = creamArm[ai + 1], cb = creamArm[ai + 2];

        // Match warm cream base tone & directional studio side lighting + cuff cast shadow
        const cylLight = 0.78 + 0.24 * Math.sin(clampFloat(u, 0, 1) * Math.PI * 0.88 + 0.10);
        const cuffShadow = 0.64 + 0.36 * smoothstep(cuffY, cuffY + 36, y);
        cr = clamp(cr * cylLight * cuffShadow);
        cg = clamp(cg * cylLight * cuffShadow);
        cb = clamp(cb * cylLight * cuffShadow);

        // Multiply ONLY pure black tribal flame ink centered down outer middle of forearm (y = 590..826)
        const fy = y - 590;
        if (fy >= 0 && fy < flScaledH) {
          const cx = (lx + rx) * 0.5 + 2;
          const dxFromSpine = Math.abs(x - cx);
          if (dxFromSpine < flHalfScaledW) {
            const fx = clamp(flHalfScaledW - 1 - Math.round(dxFromSpine), 0, flHalfScaledW - 1);
            const fi = (fy * flHalfScaledW + fx) * 4;
            const inkLum = (flInkBuf[fi] + flInkBuf[fi + 1] + flInkBuf[fi + 2]) / (3 * 255);
            const inkAlpha = clampFloat((0.40 - inkLum) / 0.28, 0, 1);
            if (inkAlpha > 0.02) {
              const inkShade = 1 - inkAlpha * 0.88;
              cr = clamp(cr * inkShade);
              cg = clamp(cg * inkShade);
              cb = clamp(cb * inkShade);
            }
          }
        }

        sCream[i] = clamp(mix(sCream[i], cr, mask));
        sCream[i + 1] = clamp(mix(sCream[i + 1], cg, mask));
        sCream[i + 2] = clamp(mix(sCream[i + 2], cb, mask));
      }
    }

    const creamSidePng = await sharp(Buffer.from(sCream), { raw: { width: sw, height: sh, channels: 4 } })
      .extract(sExtract)
      .resize(targetSideW, targetSideH, { kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();
    await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: hookWireBuf, left: Math.round(450 - hookSliceW / 2), top: hangerTop },
        { input: creamSidePng, left: sideLeft, top: sideTop },
      ])
      .png({ compressionLevel: 9 })
      .toFile(path.join(GARMENTS_DIR, 'rack-cream-flame-side.png'));
  }

  console.log('✓ Step 1D: Dual Rack Showcases (Olive × Yakuza & Cream × Flame Side/Front/Back) ready for #rak');
}

/**
 * STEP 1.5: Visual QC Contact Sheet (raw-assets/qc-v3-full.png)
 */
async function buildQCSheet() {
  const cellW = 260, cellH = 346, gap = 16;
  const composeCombo = async (layers) => {
    const inputs = layers.filter(Boolean).map((file) => ({ input: path.join(MOD_DIR, file), left: 0, top: 0 }));
    const merged = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 237, g: 237, b: 235, alpha: 1 } },
    })
      .composite(inputs)
      .png()
      .toBuffer();
    return sharp(merged).resize(cellW, cellH).png().toBuffer();
  };

  const makeTile = async (subDir, file, isSide = false) => {
    const bg = isSide ? { r: 234, g: 234, b: 231, alpha: 1 } : { r: 242, g: 242, b: 240, alpha: 1 };
    const fg = await sharp(path.join(ROOT, 'public', subDir, file))
      .resize(isSide ? Math.round(cellW * 0.55) : cellW, cellH, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    return sharp({
      create: { width: cellW, height: cellH, channels: 4, background: bg },
    })
      .composite([{ input: fg, gravity: 'center' }])
      .png()
      .toBuffer();
  };

  const rows = [
    [
      { label: 'rack-olive-yakuza-side', buf: await makeTile('garments', 'rack-olive-yakuza-side.png') },
      { label: 'rack-olive-yakuza-front', buf: await makeTile('garments', 'rack-olive-yakuza-front.png') },
      { label: 'rack-olive-yakuza-back', buf: await makeTile('garments', 'rack-olive-yakuza-back.png') },
      { label: 'rack-cream-flame-side', buf: await makeTile('garments', 'rack-cream-flame-side.png') },
      { label: 'rack-cream-flame-front', buf: await makeTile('garments', 'rack-cream-flame-front.png') },
      { label: 'rack-cream-flame-back', buf: await makeTile('garments', 'rack-cream-flame-back.png') },
    ],
    [
      { label: 'plain-cream-card', buf: await makeTile('modular', 'sleeve-plain-cream-card.png') },
      { label: 'plain-black-card', buf: await makeTile('modular', 'sleeve-plain-black-card.png') },
      { label: 'plain-olive-card', buf: await makeTile('modular', 'sleeve-plain-olive-card.png') },
      { label: 'flame-card', buf: await makeTile('modular', 'sleeve-flame-card.png') },
      { label: 'yakuza-card', buf: await makeTile('modular', 'sleeve-yakuza-card.png') },
      { label: 'collar-cream-card', buf: await makeTile('modular', 'collar-cream-card.png') },
    ],
    [
      { label: 'Cream + Hood Cream', buf: await composeCombo(['hood-cream-back.png', null, 'sim-cream-none.png', 'hood-cream-front.png']) },
      { label: 'Cream + Kerah Cream', buf: await composeCombo([null, null, 'sim-cream-none.png', 'collar-cream.png']) },
      { label: 'Charcoal + Hood Cream', buf: await composeCombo(['hood-cream-back.png', 'sleeve-plain-olive.png', 'sim-charcoal-none.png', 'hood-cream-front.png']) },
      { label: 'Olive + Flame + Hood Cream', buf: await composeCombo(['hood-cream-back.png', 'sleeve-flame.png', 'sim-olive-none.png', 'hood-cream-front.png']) },
      { label: 'Black + Polos Cream + Kerah', buf: await composeCombo([null, 'sleeve-plain-cream.png', 'sim-black-none.png', 'collar-cream.png']) },
      { label: 'Olive + Yakuza', buf: await composeCombo([null, 'sleeve-yakuza.png', 'sim-olive-none.png', null]) },
    ],
  ];

  // Clean sim-*-none duplicates not needed; garments holds base-*-front cleanly
  for (const c of ['olive', 'black', 'cream', 'charcoal']) {
    await fs.unlink(path.join(MOD_DIR, `sim-${c}-none.png`)).catch(() => {});
  }
  // Re-compose row 2 pointing directly to GARMENTS_DIR for bases:
  const composeFullRaw = async (back, sleeve, baseFile, front) => {
    const inputs = [];
    if (back) inputs.push({ input: path.join(MOD_DIR, back), left: 0, top: 0 });
    if (sleeve) inputs.push({ input: path.join(MOD_DIR, sleeve), left: 0, top: 0 });
    inputs.push({ input: path.join(GARMENTS_DIR, baseFile), left: 0, top: 0 });
    if (front) inputs.push({ input: path.join(MOD_DIR, front), left: 0, top: 0 });
    return sharp({
      create: { width: W, height: H, channels: 4, background: { r: 237, g: 237, b: 235, alpha: 1 } },
    })
      .composite(inputs)
      .png()
      .toBuffer();
  };
  const composeFull = async (back, sleeve, baseFile, front) => {
    const merged = await composeFullRaw(back, sleeve, baseFile, front);
    return sharp(merged).resize(cellW, cellH).png().toBuffer();
  };

  rows[2] = [
    { label: 'Cream + Hood Cream', buf: await composeFull('hood-cream-back.png', null, 'base-cream-front.png', 'hood-cream-front.png') },
    { label: 'Cream + Kerah Cream', buf: await composeFull(null, null, 'base-cream-front.png', 'collar-cream.png') },
    { label: 'Charcoal + Hood Cream', buf: await composeFull('hood-cream-back.png', 'sleeve-plain-olive.png', 'base-charcoal-front.png', 'hood-cream-front.png') },
    { label: 'Olive + Flame + Hood Cream', buf: await composeFull('hood-cream-back.png', 'sleeve-flame.png', 'base-olive-front.png', 'hood-cream-front.png') },
    { label: 'Black + Polos Cream + Kerah', buf: await composeFull(null, 'sleeve-plain-cream.png', 'base-black-front.png', 'collar-cream.png') },
    { label: 'Olive + Yakuza', buf: await composeFull(null, 'sleeve-yakuza.png', 'base-olive-front.png', null) },
  ];

  const cols = 6;
  const labelH = 34;
  const totalW = cols * (cellW + gap) + gap;
  const totalH = rows.length * (cellH + labelH + gap) + gap;
  const composites = [];
  const texts = [];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const x = gap + c * (cellW + gap);
      const y = gap + r * (cellH + labelH + gap);
      composites.push({ input: rows[r][c].buf, left: x, top: y });
      const safe = rows[r][c].label.replace(/&/g, '&amp;');
      texts.push(`<text x="${x + cellW / 2}" y="${y + cellH + 22}" font-family="monospace" font-size="13" fill="#B6F56B" text-anchor="middle">${safe}</text>`);
      if (r === 0) {
        texts.push(`<line x1="${x}" y1="${y + 7}" x2="${x + cellW}" y2="${y + 7}" stroke="#9AA0A8" stroke-width="2" />`);
      }
    }
  }
  const svgBg = Buffer.from(`<svg width="${totalW}" height="${totalH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#18181A"/>${texts.join('')}</svg>`);
  await sharp(svgBg).composite(composites).png({ compressionLevel: 9 }).toFile(path.join(RAW_DIR, 'qc-v3-full.png'));

  // 1:1 Close-Up QC Verification Sheet (raw-assets/qc-v4-closeups.png)
  const pW = 460, pH = 420;
  const oliveHoodFull = await composeFullRaw('hood-cream-back.png', null, 'base-olive-front.png', 'hood-cream-front.png');
  const oliveBlkFull = await composeFullRaw(null, 'sleeve-plain-black.png', 'base-olive-front.png', null);
  const charColFull = await composeFullRaw(null, null, 'base-charcoal-front.png', 'collar-cream.png');

  const p1 = await sharp(oliveHoodFull)
    .extract({ left: 220, top: 30, width: 460, height: 420 })
    .resize(pW, pH, { fit: 'contain', background: { r: 237, g: 237, b: 235, alpha: 1 } })
    .png()
    .toBuffer();
  const p2 = await sharp(oliveBlkFull)
    .extract({ left: 600, top: 530, width: 280, height: 340 })
    .resize(pW, pH, { fit: 'contain', background: { r: 237, g: 237, b: 235, alpha: 1 } })
    .png()
    .toBuffer();
  const p3 = await sharp(charColFull)
    .extract({ left: 250, top: 200, width: 400, height: 320 })
    .resize(pW, pH, { fit: 'contain', background: { r: 237, g: 237, b: 235, alpha: 1 } })
    .png()
    .toBuffer();

  const sideH = 384;
  const rackThumbW = Math.round(sideH * 0.75); // 288
  const mkRackImg = async (file) =>
    sharp(path.join(GARMENTS_DIR, file)).resize(rackThumbW, sideH, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const p4Bg = Buffer.from(
    `<svg width="${pW}" height="${pH}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#EDEDEB"/>
      <rect x="12" y="21" width="${pW - 24}" height="8" rx="4" fill="#B5B8BE"/>
      <line x1="14" y1="23" x2="${pW - 14}" y2="23" stroke="#FFFFFF" stroke-opacity="0.8" stroke-width="1.5"/>
    </svg>`
  );
  const p4 = await sharp(p4Bg)
    .composite([
      { input: await mkRackImg('rack-olive-yakuza-front.png'), left: -24, top: 10 },
      { input: await mkRackImg('rack-cream-flame-side.png'), left: 196, top: 10 },
    ])
    .png()
    .toBuffer();

  const cCols = 2, cGap = 20, cLab = 36;
  const cTotalW = cCols * pW + (cCols + 1) * cGap;
  const cTotalH = 2 * (pH + cLab) + 3 * cGap;
  const closePanels = [
    { label: '1. Olive + Hood Cream (Centered & Asymmetric Check)', buf: p1, x: cGap, y: cGap },
    { label: '2. Olive + Polos Hitam Right Cuff (No Vertical Cut/Teeth)', buf: p2, x: cGap * 2 + pW, y: cGap },
    { label: '3. Charcoal + Kerah Cream (Snug Height, Zero Pale Fringe)', buf: p3, x: cGap, y: cGap * 2 + pH + cLab },
    { label: '4. Chrome Rail Olive x Yakuza Front + Cream x Flame Side', buf: p4, x: cGap * 2 + pW, y: cGap * 2 + pH + cLab },
  ];
  const cTexts = closePanels.map(
    (p) => `<text x="${p.x + pW / 2}" y="${p.y + pH + 24}" font-family="monospace" font-size="13" fill="#B6F56B" text-anchor="middle">${p.label.replace(/&/g, '&amp;')}</text>`
  );
  const cBg = Buffer.from(`<svg width="${cTotalW}" height="${cTotalH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#18181A"/>${cTexts.join('')}</svg>`);
  await sharp(cBg)
    .composite(closePanels.map((p) => ({ input: p.buf, left: p.x, top: p.y })))
    .png({ compressionLevel: 9 })
    .toFile(path.join(RAW_DIR, 'qc-v4-closeups.png'));
  console.log('✓ Step 1E: QC Sheets written -> raw-assets/qc-v3-full.png & raw-assets/qc-v4-closeups.png');
}

async function main() {
  await cleanLegacyAssets();
  const { baseOliveFront, ...geom } = await buildBaseAndYakuza();
  await buildAllModularSleeves(geom, baseOliveFront);
  await buildNeckModules(geom, baseOliveFront);
  await buildWalnutHangerRack(geom);
  await buildQCSheet();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
