import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'raw-assets');
const REF_DIR = path.join(RAW_DIR, 'refs');
const OUT_DIR = path.join(ROOT, 'public', 'garments');

const W = 900;
const H = 1200;
const SW = 480;

function clamp(v, lo = 0, hi = 255) {
  return v < lo ? lo : v > hi ? hi : Math.round(v);
}

function clampFloat(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

async function loadRaw(filePath) {
  const { data, info } = await sharp(filePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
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

function removeSmallIslands(isFg, w, h, minSize = 40) {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!isFg[i] || visited[i]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;
    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      if (cx > 0 && isFg[cur - 1] && !visited[cur - 1]) {
        visited[cur - 1] = 1;
        queue[tail++] = cur - 1;
      }
      if (cx < w - 1 && isFg[cur + 1] && !visited[cur + 1]) {
        visited[cur + 1] = 1;
        queue[tail++] = cur + 1;
      }
      if (cy > 0 && isFg[cur - w] && !visited[cur - w]) {
        visited[cur - w] = 1;
        queue[tail++] = cur - w;
      }
      if (cy < h - 1 && isFg[cur + w] && !visited[cur + w]) {
        visited[cur + w] = 1;
        queue[tail++] = cur + w;
      }
    }
    if (tail < minSize) {
      for (let k = 0; k < tail; k++) isFg[queue[k]] = 0;
    }
  }
}

function cutExterior(rgba, w, h, isBgPixel, bgSampleRGB = [235, 235, 235], featherDist = 2) {
  const total = w * h;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (isBg[idx]) return;
    const p = idx * 4;
    if (isBgPixel(rgba[p], rgba[p + 1], rgba[p + 2], x, y)) {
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

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    if (cx > 0) trySeed(cx - 1, cy);
    if (cx < w - 1) trySeed(cx + 1, cy);
    if (cy > 0) trySeed(cx, cy - 1);
    if (cy < h - 1) trySeed(cx, cy + 1);
  }

  const isFg = new Uint8Array(total);
  for (let i = 0; i < total; i++) isFg[i] = isBg[i] ? 0 : 1;
  removeSmallIslands(isFg, w, h, 240);
  for (let i = 0; i < total; i++) {
    if (!isFg[i]) {
      isBg[i] = 1;
      rgba[i * 4 + 3] = 0;
    }
  }

  if (featherDist <= 0) return isBg;

  const [bgR, bgG, bgB] = bgSampleRGB;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (isBg[idx]) continue;
      let touchesBg1 = false;
      let touchesBg2 = false;
      for (let dy = -2; dy <= 2; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          if (isBg[yy * w + xx]) {
            const md = Math.abs(dx) + Math.abs(dy);
            if (md <= 1) touchesBg1 = true;
            else if (md <= 2) touchesBg2 = true;
          }
        }
      }
      if (touchesBg1 || touchesBg2) {
        const p = idx * 4;
        const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
        const distBg = Math.hypot(r - bgR, g - bgG, b - bgB);
        const tintProximity = 1 - smoothstep(26, 120, distBg);
        const alpha = touchesBg1
          ? Math.max(0.22, 1 - tintProximity * 0.72)
          : Math.max(0.66, 1 - tintProximity * 0.28);
        rgba[p] = clamp((r - (1 - alpha) * bgR * tintProximity) / (1 - (1 - alpha) * tintProximity + 0.0001));
        rgba[p + 1] = clamp((g - (1 - alpha) * bgG * tintProximity) / (1 - (1 - alpha) * tintProximity + 0.0001));
        rgba[p + 2] = clamp((b - (1 - alpha) * bgB * tintProximity) / (1 - (1 - alpha) * tintProximity + 0.0001));
        rgba[p + 3] = clamp(alpha * 255);
      }
    }
  }
  return isBg;
}

function clearInteriorNeckWindow(rgba, w, h, rect, pred) {
  const { x0, x1, y0, y1 } = rect;
  for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) {
      const p = (y * w + x) * 4;
      if (rgba[p + 3] === 0) continue;
      if (pred(rgba[p], rgba[p + 1], rgba[p + 2], x, y)) {
        rgba[p + 3] = 0;
      }
    }
  }
}

async function normalizeTo900x1200(rgba, w, h, opts = {}) {
  const { maxW = 836, maxH = 1136, hookTopY = 14, centerByHook = true, hookStripH = 55 } = opts;
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] > 50) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  const bandL = Math.floor(minX + cropW * 0.3);
  const bandR = Math.ceil(minX + cropW * 0.7);
  let sumX = 0, cnt = 0;
  for (let y = minY; y <= Math.min(maxY, minY + hookStripH); y++) {
    for (let x = bandL; x <= bandR; x++) {
      if (rgba[(y * w + x) * 4 + 3] > 60) {
        sumX += x;
        cnt++;
      }
    }
  }
  const hookX = centerByHook && cnt > 0 ? sumX / cnt : (minX + maxX) / 2;

  const scale = Math.min(maxW / cropW, maxH / cropH);
  const scaledW = Math.max(1, Math.round(cropW * scale));
  const scaledH = Math.max(1, Math.round(cropH * scale));

  const croppedPng = await sharp(Buffer.from(rgba), { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: minX, top: minY, width: cropW, height: cropH })
    .resize(scaledW, scaledH, { kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();

  const scaledHookOffsetX = (hookX - minX) * scale;
  let left = Math.round(W / 2 - scaledHookOffsetX);
  if (left < 6) left = 6;
  if (left + scaledW > W - 6) left = W - 6 - scaledW;

  const outBuf = await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: croppedPng, left, top: hookTopY }])
    .ensureAlpha()
    .raw()
    .toBuffer();

  return new Uint8ClampedArray(outBuf.buffer, outBuf.byteOffset, outBuf.byteLength);
}

function attachUnifiedSilverHook(rgba, silverHook) {
  for (let y = 0; y < 112; y++) {
    for (let x = 400; x <= 500; x++) {
      const i = (y * W + x) * 4;
      const ha = silverHook[i + 3];
      if (ha < 20) continue;
      if (rgba[i + 3] < 40 || y < 96) {
        const a = ha / 255;
        rgba[i] = clamp(mix(rgba[i], silverHook[i], a));
        rgba[i + 1] = clamp(mix(rgba[i + 1], silverHook[i + 1], a));
        rgba[i + 2] = clamp(mix(rgba[i + 2], silverHook[i + 2], a));
        rgba[i + 3] = Math.max(rgba[i + 3], ha);
      }
    }
  }
}

function buildFeatheredMask(binary, w, h, dilateR = 5, featherR = 4) {
  const dilated = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!binary[y * w + x]) continue;
      for (let dy = -dilateR; dy <= dilateR; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -dilateR; dx <= dilateR; dx++) {
          if (dx * dx + dy * dy > dilateR * dilateR) continue;
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          dilated[yy * w + xx] = 1;
        }
      }
    }
  }

  const alpha = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0, cnt = 0;
      for (let dy = -featherR; dy <= featherR; dy++) {
        const yy = clamp(y + dy, 0, h - 1);
        for (let dx = -featherR; dx <= featherR; dx++) {
          const xx = clamp(x + dx, 0, w - 1);
          sum += dilated[yy * w + xx];
          cnt++;
        }
      }
      alpha[y * w + x] = dilated[y * w + x] ? Math.max(0.96, sum / cnt) : sum / cnt;
    }
  }
  return alpha;
}

/**
 * Fine pixel-scale (radius = 2px) fiber grain extractor. Clamps deviation to +-9 so macro folds never repeat!
 */
function extractFineMicroGrain(rgba, w, box, skipPixel = null) {
  const pw = box.x1 - box.x0 + 1;
  const ph = box.y1 - box.y0 + 1;
  const grain = new Float32Array(pw * ph * 3);
  for (let py = 0; py < ph; py++) {
    const sy = box.y0 + py;
    for (let px = 0; px < pw; px++) {
      const sx = box.x0 + px;
      const ci = (sy * w + sx) * 4;
      const di = (py * pw + px) * 3;
      if (rgba[ci + 3] < 200 || (skipPixel && skipPixel(rgba[ci], rgba[ci + 1], rgba[ci + 2]))) {
        continue;
      }
      let mr = 0, mg = 0, mb = 0, mc = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const yy = sy + dy;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = sx + dx;
          const si = (yy * w + xx) * 4;
          if (rgba[si + 3] >= 200 && !(skipPixel && skipPixel(rgba[si], rgba[si + 1], rgba[si + 2]))) {
            mr += rgba[si]; mg += rgba[si + 1]; mb += rgba[si + 2]; mc++;
          }
        }
      }
      if (mc > 0) {
        const c = (v) => Math.max(-7, Math.min(7, v));
        grain[di] = c(rgba[ci] - mr / mc);
        grain[di + 1] = c(rgba[ci + 1] - mg / mc);
        grain[di + 2] = c(rgba[ci + 2] - mb / mc);
      }
    }
  }
  return { grain, pw, ph };
}

function sampleFineMicroGrain(patchObj, x, y) {
  const { grain, pw, ph } = patchObj;
  const wrap = (v, m) => ((v % m) + m) % m;
  const px1 = wrap(x, pw), py1 = wrap(y, ph);
  const px2 = wrap(x + Math.floor(pw * 0.43), pw), py2 = wrap(y + Math.floor(ph * 0.59), ph);
  const w1 = Math.sin((px1 / pw) * Math.PI) * Math.sin((py1 / ph) * Math.PI) + 0.01;
  const w2 = Math.sin((px2 / pw) * Math.PI) * Math.sin((py2 / ph) * Math.PI) + 0.01;
  const i1 = (py1 * pw + px1) * 3;
  const i2 = (py2 * pw + px2) * 3;
  const ws = w1 + w2;
  return [
    (grain[i1] * w1 + grain[i2] * w2) / ws,
    (grain[i1 + 1] * w1 + grain[i2 + 1] * w2) / ws,
    (grain[i1 + 2] * w1 + grain[i2 + 2] * w2) / ws,
  ];
}

async function buildDrapeLumMap(srcPath, cropFrac, mapW = 460, mapH = 740, blurSigma = 0) {
  const meta = await sharp(srcPath).metadata();
  const left = clamp(Math.floor(cropFrac.x0 * meta.width), 0, meta.width - 2);
  const top = clamp(Math.floor(cropFrac.y0 * meta.height), 0, meta.height - 2);
  const width = clamp(Math.ceil((cropFrac.x1 - cropFrac.x0) * meta.width), 2, meta.width - left);
  const height = clamp(Math.ceil((cropFrac.y1 - cropFrac.y0) * meta.height), 2, meta.height - top);

  let pipe = sharp(srcPath).extract({ left, top, width, height }).removeAlpha().toColourspace('b-w');
  if (blurSigma > 0.3) pipe = pipe.blur(blurSigma);
  const { data: raw, info } = await pipe
    .resize(mapW, mapH, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .toColourspace('b-w')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const ch = info.channels;
  let sum = 0;
  for (let i = 0; i < mapW * mapH; i++) sum += raw[i * ch];
  const mean = Math.max(1, sum / (mapW * mapH));

  const map = new Float32Array(mapW * mapH);
  for (let i = 0; i < mapW * mapH; i++) {
    map[i] = Math.max(0.76, Math.min(1.24, raw[i * ch] / mean));
  }
  return { map, mapW, mapH };
}

function mixDrapeLumMaps(mapA, mapB, weightA = 0.65) {
  const out = new Float32Array(mapA.map.length);
  for (let i = 0; i < out.length; i++) {
    out[i] = mix(mapB.map[i], mapA.map[i], weightA);
  }
  return { map: out, mapW: mapA.mapW, mapH: mapA.mapH };
}

function extractHighPassPatch(rgba, w, box, skipPixel = null, radius = 4) {
  const pw = box.x1 - box.x0 + 1;
  const ph = box.y1 - box.y0 + 1;
  const grain = new Float32Array(pw * ph * 3);
  for (let py = 0; py < ph; py++) {
    const sy = box.y0 + py;
    for (let px = 0; px < pw; px++) {
      const sx = box.x0 + px;
      const ci = (sy * w + sx) * 4;
      const di = (py * pw + px) * 3;
      if (rgba[ci + 3] < 200 || (skipPixel && skipPixel(rgba[ci], rgba[ci + 1], rgba[ci + 2]))) {
        continue;
      }
      let mr = 0, mg = 0, mb = 0, mc = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = sy + dy;
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = sx + dx;
          const si = (yy * w + xx) * 4;
          if (rgba[si + 3] >= 200 && !(skipPixel && skipPixel(rgba[si], rgba[si + 1], rgba[si + 2]))) {
            mr += rgba[si]; mg += rgba[si + 1]; mb += rgba[si + 2]; mc++;
          }
        }
      }
      if (mc > 0) {
        grain[di] = rgba[ci] - mr / mc;
        grain[di + 1] = rgba[ci + 1] - mg / mc;
        grain[di + 2] = rgba[ci + 2] - mb / mc;
      }
    }
  }
  return { grain, pw, ph };
}

function inpaintHarmonic2D(rgba, w, h, maskAlpha, regionBox, grainPatch, skipSample = null) {
  const x0 = Math.max(2, regionBox.x0 - 20);
  const x1 = Math.min(w - 3, regionBox.x1 + 20);
  const y0 = Math.max(2, regionBox.y0 - 20);
  const y1 = Math.min(h - 3, regionBox.y1 + 20);
  const rw = x1 - x0 + 1;
  const rh = y1 - y0 + 1;

  const R = new Float32Array(rw * rh);
  const G = new Float32Array(rw * rh);
  const B = new Float32Array(rw * rh);
  const fixed = new Uint8Array(rw * rh);

  let avgR = 0, avgG = 0, avgB = 0, avgC = 0;
  for (let ry = 0; ry < rh; ry++) {
    const gy = y0 + ry;
    for (let rx = 0; rx < rw; rx++) {
      const gx = x0 + rx;
      const gi = (gy * w + gx) * 4;
      const li = ry * rw + rx;
      const m = maskAlpha[gy * w + gx];
      if (rgba[gi + 3] > 200 && m < 0.04 && !(skipSample && skipSample(rgba[gi], rgba[gi + 1], rgba[gi + 2]))) {
        R[li] = rgba[gi]; G[li] = rgba[gi + 1]; B[li] = rgba[gi + 2];
        fixed[li] = 1;
        avgR += R[li]; avgG += G[li]; avgB += B[li]; avgC++;
      }
    }
  }
  if (avgC === 0) return;
  avgR /= avgC; avgG /= avgC; avgB /= avgC;
  for (let i = 0; i < rw * rh; i++) {
    if (!fixed[i]) { R[i] = avgR; G[i] = avgG; B[i] = avgB; }
  }

  const tmpR = new Float32Array(rw * rh);
  const tmpG = new Float32Array(rw * rh);
  const tmpB = new Float32Array(rw * rh);

  const schedule = [
    { step: 16, iters: 14 },
    { step: 8, iters: 16 },
    { step: 4, iters: 18 },
    { step: 2, iters: 20 },
    { step: 1, iters: 26 },
  ];

  for (const { step, iters } of schedule) {
    for (let it = 0; it < iters; it++) {
      for (let ry = 0; ry < rh; ry++) {
        for (let rx = 0; rx < rw; rx++) {
          const li = ry * rw + rx;
          if (fixed[li]) {
            tmpR[li] = R[li]; tmpG[li] = G[li]; tmpB[li] = B[li];
            continue;
          }
          const xL2 = Math.max(0, rx - step * 2), xL1 = Math.max(0, rx - step);
          const xR1 = Math.min(rw - 1, rx + step), xR2 = Math.min(rw - 1, rx + step * 2);
          const iL2 = ry * rw + xL2, iL1 = ry * rw + xL1, iR1 = ry * rw + xR1, iR2 = ry * rw + xR2;
          tmpR[li] = 0.08 * R[iL2] + 0.24 * R[iL1] + 0.36 * R[li] + 0.24 * R[iR1] + 0.08 * R[iR2];
          tmpG[li] = 0.08 * G[iL2] + 0.24 * G[iL1] + 0.36 * G[li] + 0.24 * G[iR1] + 0.08 * G[iR2];
          tmpB[li] = 0.08 * B[iL2] + 0.24 * B[iL1] + 0.36 * B[li] + 0.24 * B[iR1] + 0.08 * B[iR2];
        }
      }
      for (let ry = 0; ry < rh; ry++) {
        const yU2 = Math.max(0, ry - step * 2), yU1 = Math.max(0, ry - step);
        const yD1 = Math.min(rh - 1, ry + step), yD2 = Math.min(rh - 1, ry + step * 2);
        for (let rx = 0; rx < rw; rx++) {
          const li = ry * rw + rx;
          if (fixed[li]) continue;
          const iU2 = yU2 * rw + rx, iU1 = yU1 * rw + rx, iD1 = yD1 * rw + rx, iD2 = yD2 * rw + rx;
          R[li] = 0.08 * tmpR[iU2] + 0.24 * tmpR[iU1] + 0.36 * tmpR[li] + 0.24 * tmpR[iD1] + 0.08 * tmpR[iD2];
          G[li] = 0.08 * tmpG[iU2] + 0.24 * tmpG[iU1] + 0.36 * tmpG[li] + 0.24 * tmpG[iD1] + 0.08 * tmpG[iD2];
          B[li] = 0.08 * tmpB[iU2] + 0.24 * tmpB[iU1] + 0.36 * tmpB[li] + 0.24 * tmpB[iD1] + 0.08 * tmpB[iD2];
        }
      }
    }
  }

  for (let ry = 0; ry < rh; ry++) {
    const gy = y0 + ry;
    for (let rx = 0; rx < rw; rx++) {
      const gx = x0 + rx;
      const m = maskAlpha[gy * w + gx];
      if (m <= 0.01) continue;
      const gi = (gy * w + gx) * 4;
      if (rgba[gi + 3] < 40) continue;
      const li = ry * rw + rx;
      const [gr, gg, gb] = sampleFineMicroGrain(grainPatch, gx, gy);
      rgba[gi] = clamp(mix(rgba[gi], R[li] + gr, m));
      rgba[gi + 1] = clamp(mix(rgba[gi + 1], G[li] + gg, m));
      rgba[gi + 2] = clamp(mix(rgba[gi + 2], B[li] + gb, m));
    }
  }
}

/**
 * 1. GARMENT 3: WASHED DISTRESSED TANK (100% POLOS — Charcoal & Bone)
 */
async function buildDistressedTank() {
  const raw = await loadRaw(path.join(RAW_DIR, 'distressed-tank-black-front.png'));
  const rgba = new Uint8ClampedArray(raw.rgba);

  cutExterior(rgba, raw.w, raw.h, (r, g, b) => Math.hypot(255 - r, 255 - g, 255 - b) < 30, [255, 255, 255], 2);
  clearInteriorNeckWindow(
    rgba,
    raw.w,
    raw.h,
    { x0: 320, x1: 575, y0: 60, y1: 240 },
    (r, g, b) => Math.hypot(255 - r, 255 - g, 255 - b) < 28
  );

  const frontCharcoal = await normalizeTo900x1200(rgba, raw.w, raw.h, { maxW: 836, maxH: 1136, hookTopY: 14 });

  for (let y = 172; y < 222; y++) {
    for (let x = 355; x <= 545; x++) {
      const i = (y * W + x) * 4;
      if (frontCharcoal[i + 3] > 20 && frontCharcoal[i + 3] < 210 && frontCharcoal[i] > 140) {
        frontCharcoal[i + 3] = 0;
      }
    }
  }

  const silverHook = new Uint8ClampedArray(W * H * 4);
  const walnutHanger = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < 345; y++) {
    for (let x = 120; x < 780; x++) {
      const i = (y * W + x) * 4;
      const r = frontCharcoal[i], g = frontCharcoal[i + 1], b = frontCharcoal[i + 2], a = frontCharcoal[i + 3];
      if (a < 20) continue;
      const isHook = y < 108;
      const isWood =
        (y >= 106 && y <= 232 && x >= 270 && x <= 630 && (r - b > 10 || (r > 68 && r > g && g >= b))) ||
        (y >= 278 && y <= 345 && (x < 220 || x > 680) && r - b > 6);
      if (isHook) {
        silverHook[i] = r; silverHook[i + 1] = g; silverHook[i + 2] = b; silverHook[i + 3] = a;
      }
      if (isHook || isWood) {
        walnutHanger[i] = r; walnutHanger[i + 1] = g; walnutHanger[i + 2] = b; walnutHanger[i + 3] = a;
      }
    }
  }

  let ty1 = H, ty2 = 0;
  for (let y = 390; y < 620; y++) {
    let rowBright = 0;
    for (let x = 275; x < 625; x++) {
      const i = (y * W + x) * 4;
      if ((frontCharcoal[i] + frontCharcoal[i + 1] + frontCharcoal[i + 2]) / 3 > 86) rowBright++;
    }
    if (rowBright >= 14) {
      if (y < ty1) ty1 = y;
      if (y > ty2) ty2 = y;
    }
  }
  ty1 = Math.max(380, ty1 - 8);
  ty2 = Math.min(625, ty2 + 8);

  const textBinary = new Uint8Array(W * H);
  for (let y = ty1; y <= ty2; y++) {
    for (let x = 275; x <= 622; x++) {
      const i = (y * W + x) * 4;
      if ((frontCharcoal[i] + frontCharcoal[i + 1] + frontCharcoal[i + 2]) / 3 > 74) textBinary[y * W + x] = 1;
    }
  }
  removeSmallIslands(textBinary, W, H, 10);
  const textMask = buildFeatheredMask(textBinary, W, H, 8, 5);
  const tankGrain = extractHighPassPatch(
    frontCharcoal,
    W,
    { x0: 290, x1: 590, y0: 660, y1: 880 },
    (r, g, b) => {
      const l = (r + g + b) / 3;
      return l < 20 || l > 78;
    },
    4
  );
  inpaintHarmonic2D(
    frontCharcoal,
    W,
    H,
    textMask,
    { x0: 265, x1: 635, y0: ty1 - 12, y1: ty2 + 12 },
    tankGrain,
    (r, g, b) => {
      const l = (r + g + b) / 3;
      return l < 20 || l > 78;
    }
  );

  await savePng(frontCharcoal, W, H, path.join(OUT_DIR, 'distressed-tank-black-front.png'));

  const origFrontCopy = new Uint8ClampedArray(frontCharcoal);
  const backCharcoal = new Uint8ClampedArray(frontCharcoal);
  for (let y = 340; y < 1030; y++) {
    for (let x = 220; x < 680; x++) {
      const i = (y * W + x) * 4;
      if (origFrontCopy[i + 3] < 200) continue;
      const mx = 900 - x;
      const mi = (y * W + mx) * 4;
      if (origFrontCopy[mi + 3] > 200) {
        const edgeFade =
          smoothstep(220, 275, x) *
          (1 - smoothstep(625, 680, x)) *
          smoothstep(340, 410, y) *
          (1 - smoothstep(935, 1025, y));
        backCharcoal[i] = clamp(mix(origFrontCopy[i], origFrontCopy[mi], edgeFade));
        backCharcoal[i + 1] = clamp(mix(origFrontCopy[i + 1], origFrontCopy[mi + 1], edgeFade));
        backCharcoal[i + 2] = clamp(mix(origFrontCopy[i + 2], origFrontCopy[mi + 2], edgeFade));
      }
    }
  }

  for (let x = 365; x <= 535; x++) {
    const dx = (x - 450) / 85;
    const backNeckTop = 210 + 14 * (1 - dx * dx);
    const latMask = Math.sqrt(Math.max(0, 1 - dx * dx));
    for (let y = Math.floor(backNeckTop); y < 320; y++) {
      const i = (y * W + x) * 4;
      const origA = origFrontCopy[i + 3];
      const origR = origFrontCopy[i], origB = origFrontCopy[i + 2];
      const isWoodOrHole = origA < 220 || (y <= 245 && origR - origB > 8 && Math.abs(dx) < 0.85);
      if (!isWoodOrHole && y >= 292) break;

      const depth = y - backNeckTop;
      const isRib = depth >= 0 && depth < 15;
      const vertBlend = isWoodOrHole ? 1 : (1 - smoothstep(245, 290, y)) * latMask;
      if (vertBlend <= 0.01) continue;

      const sy = Math.round(700 + depth * 1.15);
      const sx = Math.round(clamp(900 - x, 355, 545));
      const si = (sy * W + sx) * 4;
      let sr = origFrontCopy[si], sg = origFrontCopy[si + 1], sb = origFrontCopy[si + 2];
      if ((sr + sg + sb) / 3 < 20 || (sr + sg + sb) / 3 > 76) {
        sr = 42; sg = 43; sb = 46;
      }
      const ribShade = isRib ? Math.sin((x - 450) * 1.2) * 4 - 4 : 0;
      const seam = Math.abs(depth - 15) < 1.5 ? -8 : 0;
      const tr = clamp(sr + ribShade + seam);
      const tg = clamp(sg + ribShade + seam);
      const tb = clamp(sb + ribShade + seam);

      if (origA < 220) {
        const aa = smoothstep(backNeckTop - 1, backNeckTop + 1.5, y);
        backCharcoal[i] = tr;
        backCharcoal[i + 1] = tg;
        backCharcoal[i + 2] = tb;
        backCharcoal[i + 3] = clamp(aa * 255);
      } else {
        backCharcoal[i] = clamp(mix(backCharcoal[i], tr, vertBlend));
        backCharcoal[i + 1] = clamp(mix(backCharcoal[i + 1], tg, vertBlend));
        backCharcoal[i + 2] = clamp(mix(backCharcoal[i + 2], tb, vertBlend));
      }
    }
  }
  await savePng(backCharcoal, W, H, path.join(OUT_DIR, 'distressed-tank-black-back.png'));

  const convertTankToBone = (srcRgba, isBack) => {
    const out = new Uint8ClampedArray(srcRgba.length);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = srcRgba[i], g = srcRgba[i + 1], b = srcRgba[i + 2], a = srcRgba[i + 3];
        if (a === 0) continue;
        const isHook = y < 115;
        const isWoodTop =
          y >= 112 &&
          y <= (isBack ? 215 : 244) &&
          x >= 260 &&
          x <= 640 &&
          (r - b > 6 || (r > 60 && r > g && g >= b));
        const isWoodTip = y >= 278 && y <= 348 && (x < 220 || x > 680) && r - b > 6;
        if (isHook || isWoodTop || isWoodTip) {
          out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a;
          continue;
        }
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const shade = Math.max(0, Math.min(1, (lum - 0.04) / 0.28));
        out[i] = clamp(mix(124, 224, shade));
        out[i + 1] = clamp(mix(115, 214, shade));
        out[i + 2] = clamp(mix(100, 196, shade));
        out[i + 3] = a;
      }
    }
    return out;
  };

  await savePng(convertTankToBone(frontCharcoal, false), W, H, path.join(OUT_DIR, 'distressed-tank-bone-front.png'));
  await savePng(convertTankToBone(backCharcoal, true), W, H, path.join(OUT_DIR, 'distressed-tank-bone-back.png'));
  console.log('✓ Garment 3: Washed Distressed Tank (100% Polos)');

  return { silverHook, walnutHanger };
}

/**
 * 2. GARMENT 1: POPLIN OVERSIZED LS SHIRT (Clean Back Collar + Zero Front Tips)
 */
async function buildPoplinShirt() {
  const raw = await loadRaw(path.join(RAW_DIR, 'ls-shirt-white-front.png'));
  const rgba = new Uint8ClampedArray(raw.rgba);

  cutExterior(rgba, raw.w, raw.h, (r, g, b) => Math.hypot(146 - r, 146 - g, 146 - b) < 25, [146, 146, 146], 2);
  clearInteriorNeckWindow(
    rgba,
    raw.w,
    raw.h,
    { x0: 345, x1: 550, y0: 140, y1: 234 },
    (r, g, b, x, y) => Math.hypot(146 - r, 146 - g, 146 - b) < 26 && Math.abs(r - b) < 15 && y < 230
  );

  const frontWhite = await normalizeTo900x1200(rgba, raw.w, raw.h, { maxW: 836, maxH: 1136, hookTopY: 14 });

  for (let y = 198; y <= 240; y++) {
    for (let x = 385; x <= 515; x++) {
      const i = (y * W + x) * 4;
      if (frontWhite[i + 3] > 20 && frontWhite[i] < 204 && Math.abs(frontWhite[i] - frontWhite[i + 2]) < 16 && y > 204) {
        const si = (Math.min(258, y + 18) * W + x) * 4;
        if (frontWhite[si] > 208) {
          frontWhite[i] = frontWhite[si];
          frontWhite[i + 1] = frontWhite[si + 1];
          frontWhite[i + 2] = frontWhite[si + 2];
          frontWhite[i + 3] = 255;
        }
      }
    }
  }

  const inkBinary = new Uint8Array(W * H);
  for (let y = 242; y <= 718; y++) {
    for (let x = 459; x <= 740; x++) {
      const i = (y * W + x) * 4;
      if (frontWhite[i + 3] < 40) continue;
      const r = frontWhite[i], g = frontWhite[i + 1], b = frontWhite[i + 2];
      const lum = (r + g + b) / 3;
      if ((x >= 474 && (r - g > 6 || r - b > 8 || (x < 688 && y < 692 && lum < 198))) || (x < 474 && (r - g > 5 || r - b > 7))) {
        inkBinary[y * W + x] = 1;
      }
    }
  }
  const inkMask = buildFeatheredMask(inkBinary, W, H, 6, 3);
  // Protect pearl buttons on center placket (x <= 457)
  for (let y = 240; y <= 730; y++) {
    for (let x = 442; x <= 457; x++) {
      inkMask[y * W + x] = 0;
    }
  }
  const poplinGrain = extractHighPassPatch(frontWhite, W, { x0: 260, x1: 410, y0: 550, y1: 880 }, null, 4);
  inpaintHarmonic2D(
    frontWhite,
    W,
    H,
    inkMask,
    { x0: 448, x1: 750, y0: 230, y1: 728 },
    poplinGrain,
    (r, g, b) => r - b > 7 || (r + g + b) / 3 < 196
  );

  await savePng(frontWhite, W, H, path.join(OUT_DIR, 'ls-shirt-white-front.png'));

  const backWhite = new Uint8ClampedArray(frontWhite);
  for (let y = 178; y < 276; y++) {
    for (let x = 358; x <= 542; x++) {
      const dx = (x - 450) / 92;
      if (Math.abs(dx) > 1.0) continue;
      const backNeckTop = 190 - 10 * (dx * dx);
      if (y < backNeckTop) continue;
      const i = (y * W + x) * 4;
      const isOpenOrWood = backWhite[i + 3] < 200 || (y <= 246 && backWhite[i] < 228);
      if (!isOpenOrWood && Math.abs(x - 450) > 88) continue;
      const latBlend = isOpenOrWood ? 1 : 1 - smoothstep(64, 92, Math.abs(x - 450));
      if (isOpenOrWood || y < 268) {
        const depth = y - backNeckTop;
        const [gr, gg, gb] = sampleFineMicroGrain(poplinGrain, x, y);
        const collarFold = Math.abs(depth - 44) < 2 ? -6 : depth < 14 ? -3 : 0;
        const tr = clamp(246 + collarFold + gr * 0.5);
        const tg = clamp(246 + collarFold + gg * 0.5);
        const tb = clamp(245 + collarFold + gb * 0.5);
        if (isOpenOrWood) {
          backWhite[i] = tr;
          backWhite[i + 1] = tg;
          backWhite[i + 2] = tb;
          backWhite[i + 3] = 255;
        } else {
          backWhite[i] = clamp(mix(backWhite[i], tr, latBlend));
          backWhite[i + 1] = clamp(mix(backWhite[i + 1], tg, latBlend));
          backWhite[i + 2] = clamp(mix(backWhite[i + 2], tb, latBlend));
        }
      }
    }
  }

  const placketBin = new Uint8Array(W * H);
  for (let y = 232; y < 1140; y++) {
    const hw = y < 342 ? 136 : 36;
    for (let x = 450 - hw; x <= 450 + hw; x++) {
      if (backWhite[(y * W + x) * 4 + 3] > 180) placketBin[y * W + x] = 1;
    }
  }
  const placketMask = buildFeatheredMask(placketBin, W, H, 2, 7);
  inpaintHarmonic2D(backWhite, W, H, placketMask, { x0: 300, x1: 600, y0: 225, y1: 1140 }, poplinGrain);

  for (let x = 355; x <= 545; x++) {
    const i = (242 * W + x) * 4;
    if (backWhite[i + 3] > 200) {
      backWhite[i] = clamp(backWhite[i] - 8);
      backWhite[i + 1] = clamp(backWhite[i + 1] - 8);
      backWhite[i + 2] = clamp(backWhite[i + 2] - 8);
    }
  }
  for (let y = 342; y <= 345; y++) {
    for (let x = 225; x <= 675; x++) {
      const i = (y * W + x) * 4;
      if (backWhite[i + 3] < 200) continue;
      const ys = y <= 343 ? -7 : 2;
      backWhite[i] = clamp(backWhite[i] + ys);
      backWhite[i + 1] = clamp(backWhite[i + 1] + ys);
      backWhite[i + 2] = clamp(backWhite[i + 2] + ys);
    }
  }
  await savePng(backWhite, W, H, path.join(OUT_DIR, 'ls-shirt-white-back.png'));

  const dyeShirtSlate = (srcRgba, isBack) => {
    const out = new Uint8ClampedArray(srcRgba.length);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = srcRgba[i], g = srcRgba[i + 1], b = srcRgba[i + 2], a = srcRgba[i + 3];
        if (a === 0) continue;
        const isHook = y < 115;
        const isWood =
          y >= 112 &&
          y <= (isBack ? 190 : 228) &&
          x >= 355 &&
          x <= 545 &&
          (r - b > 6 || r < 140);
        if (isHook || isWood) {
          out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a;
          continue;
        }
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const shade = Math.max(0, Math.min(1, (lum - 0.58) / 0.38));
        out[i] = clamp(mix(44, 102, shade));
        out[i + 1] = clamp(mix(48, 108, shade));
        out[i + 2] = clamp(mix(53, 116, shade));
        out[i + 3] = a;
      }
    }
    return out;
  };
  await savePng(dyeShirtSlate(frontWhite, false), W, H, path.join(OUT_DIR, 'ls-shirt-slate-front.png'));
  await savePng(dyeShirtSlate(backWhite, true), W, H, path.join(OUT_DIR, 'ls-shirt-slate-back.png'));
  console.log('✓ Garment 1: Poplin Oversized LS Shirt (100% Polos Smooth)');
}

/**
 * 3. GARMENT 7: CORE HEAVYWEIGHT TEE
 */
async function buildCoreTee(walnutHanger) {
  const cx0 = 180, cy0 = 560, cw = 640, ch = 760;
  const cropBuf = await sharp(path.join(REF_DIR, 'u6-hang-white.jpg'))
    .extract({ left: cx0, top: cy0, width: cw, height: ch })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const rgba = new Uint8ClampedArray(cropBuf.buffer, cropBuf.byteOffset, cropBuf.byteLength);

  cutExterior(rgba, cw, ch, (r, g, b) => (r + g + b) / 3 < 142, [76, 76, 78], 2);

  for (let y = 0; y < 200; y++) {
    for (let x = 254; x <= 402; x++) {
      const i = (y * cw + x) * 4;
      if (rgba[i + 3] === 0) continue;
      const dx = (x - 327) / 70;
      if (Math.abs(dx) <= 1.0) {
        const innerBackRim = 154 - 14 * (dx * dx);
        if (y < innerBackRim) rgba[i + 3] = 0;
      }
    }
  }
  for (let y = 0; y < 128; y++) {
    for (let x = 248; x < 412; x++) rgba[(y * cw + x) * 4 + 3] = 0;
  }

  const tagBin = new Uint8Array(cw * ch);
  for (let y = 165; y <= 220; y++) {
    for (let x = 298; x <= 358; x++) {
      const i = (y * cw + x) * 4;
      if (rgba[i + 3] > 140 && (rgba[i] + rgba[i + 1] + rgba[i + 2]) / 3 < 168) tagBin[y * cw + x] = 1;
    }
  }
  const tagMask = buildFeatheredMask(tagBin, cw, ch, 4, 3);
  const teeGrainCrop = extractHighPassPatch(rgba, cw, { x0: 270, x1: 380, y0: 280, y1: 380 }, null, 4);
  inpaintHarmonic2D(rgba, cw, ch, tagMask, { x0: 285, x1: 370, y0: 158, y1: 230 }, teeGrainCrop);

  let minX = cw, maxX = -1, minY = ch, maxY = -1;
  for (let y = 132; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (rgba[(y * cw + x) * 4 + 3] > 60) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const teeW = maxX - minX + 1;
  const teeH = maxY - minY + 1;
  const targetH = 856;
  const targetW = Math.round(teeW * (targetH / teeH) * 1.04);

  const teePng = await sharp(Buffer.from(rgba), { raw: { width: cw, height: ch, channels: 4 } })
    .extract({ left: minX, top: minY, width: teeW, height: teeH })
    .resize(targetW, targetH, { kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();

  const teeLeft = Math.round(W / 2 - targetW / 2);
  const teeTop = 194;

  const teeOnlyBuf = await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: teePng, left: teeLeft, top: teeTop }])
    .ensureAlpha()
    .raw()
    .toBuffer();

  const teeArr = new Uint8ClampedArray(teeOnlyBuf.buffer, teeOnlyBuf.byteOffset, teeOnlyBuf.byteLength);

  for (let y = 194; y < 230; y++) {
    for (let x = 350; x <= 550; x++) {
      const i = (y * W + x) * 4;
      if (teeArr[i + 3] > 20 && (teeArr[i] + teeArr[i + 1] + teeArr[i + 2]) / 3 < 156) {
        teeArr[i + 3] = 0;
      }
    }
  }

  const frontWhite = new Uint8ClampedArray(W * H * 4);
  const hangerMask = new Uint8Array(W * H);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const ta = teeArr[i + 3];
      const ha = walnutHanger[i + 3];

      let tr = teeArr[i], tg = teeArr[i + 1], tb = teeArr[i + 2];
      if (ta > 20) {
        const l = (0.299 * tr + 0.587 * tg + 0.114 * tb) / 255;
        const norm = Math.max(0, Math.min(1, (l - 0.56) / 0.36));
        const warmth = mix(176, 242, norm);
        tr = clamp(mix(tr, warmth, 0.55));
        tg = clamp(mix(tg, warmth - 1, 0.55));
        tb = clamp(mix(tb, warmth - 4, 0.55));
      }

      const inInnerNeckHollow = y < 224 && x > 348 && x < 552 && ha > 70 && ta < 185;
      const aboveTee = ta < 40 && ha > 30 && y < 224;
      if (aboveTee || inInnerNeckHollow) {
        const a = ha / 255;
        frontWhite[i] = clamp(mix(tr, walnutHanger[i], a));
        frontWhite[i + 1] = clamp(mix(tg, walnutHanger[i + 1], a));
        frontWhite[i + 2] = clamp(mix(tb, walnutHanger[i + 2], a));
        frontWhite[i + 3] = Math.max(ta, ha);
        hangerMask[y * W + x] = 1;
      } else {
        frontWhite[i] = tr;
        frontWhite[i + 1] = tg;
        frontWhite[i + 2] = tb;
        frontWhite[i + 3] = ta;
      }
    }
  }

  await savePng(frontWhite, W, H, path.join(OUT_DIR, 'core-tee-white-front.png'));

  const buildTeeBack = (srcFront) => {
    const back = new Uint8ClampedArray(srcFront);
    for (let y = 242; y < 1048; y++) {
      for (let x = teeLeft; x < teeLeft + targetW; x++) {
        const i = (y * W + x) * 4;
        if (srcFront[i + 3] < 200 || hangerMask[y * W + x]) continue;
        const mx = Math.round(900 - x);
        const mi = (y * W + mx) * 4;
        if (srcFront[mi + 3] > 200 && !hangerMask[y * W + mx]) {
          back[i] = srcFront[mi];
          back[i + 1] = srcFront[mi + 1];
          back[i + 2] = srcFront[mi + 2];
        }
      }
    }
    for (let x = 356; x <= 544; x++) {
      const dx = (x - 450) / 94;
      const backRim = 200 + 12 * (1 - dx * dx);
      const latMask = Math.sqrt(Math.max(0, 1 - dx * dx));
      for (let y = Math.floor(backRim); y < 288; y++) {
        const i = (y * W + x) * 4;
        const isOpenOrHanger = srcFront[i + 3] < 200 || hangerMask[y * W + x];
        if (!isOpenOrHanger && y >= 270) break;
        const depth = y - backRim;
        const isRib = depth >= 0 && depth < 14;
        const fade = isOpenOrHanger ? 1 : (1 - smoothstep(238, 270, y)) * latMask;
        if (fade <= 0.01) continue;
        const sy = Math.round(clamp(540 + depth * 1.1, 520, 720));
        const sx = Math.round(clamp(900 - x, 355, 545));
        const si = (sy * W + sx) * 4;
        const ribShade = isRib ? Math.sin((x - 450) * 1.2) * 3 - 5 : 0;
        const seam = Math.abs(depth - 14) < 1.5 ? -8 : 0;
        const tr = clamp(srcFront[si] + ribShade + seam);
        const tg = clamp(srcFront[si + 1] + ribShade + seam);
        const tb = clamp(srcFront[si + 2] + ribShade + seam);
        if (isOpenOrHanger) {
          back[i] = tr; back[i + 1] = tg; back[i + 2] = tb; back[i + 3] = 255;
        } else {
          back[i] = clamp(mix(back[i], tr, fade));
          back[i + 1] = clamp(mix(back[i + 1], tg, fade));
          back[i + 2] = clamp(mix(back[i + 2], tb, fade));
        }
      }
    }
    return back;
  };
  const backWhite = buildTeeBack(frontWhite);
  await savePng(backWhite, W, H, path.join(OUT_DIR, 'core-tee-white-back.png'));

  const dyeTee = (srcRgba, shadowRgb, highlightRgb, isBack) => {
    const out = new Uint8ClampedArray(srcRgba.length);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const a = srcRgba[i + 3];
        if (a === 0) continue;
        const isHanger = isBack ? y < 194 : hangerMask[y * W + x];
        if (isHanger) {
          out[i] = srcRgba[i]; out[i + 1] = srcRgba[i + 1]; out[i + 2] = srcRgba[i + 2]; out[i + 3] = a;
          continue;
        }
        const lum = (0.299 * srcRgba[i] + 0.587 * srcRgba[i + 1] + 0.114 * srcRgba[i + 2]) / 255;
        const t = Math.max(0, Math.min(1, (lum - 0.58) / 0.36));
        out[i] = clamp(mix(shadowRgb[0], highlightRgb[0], t));
        out[i + 1] = clamp(mix(shadowRgb[1], highlightRgb[1], t));
        out[i + 2] = clamp(mix(shadowRgb[2], highlightRgb[2], t));
        out[i + 3] = a;
      }
    }
    return out;
  };

  await savePng(dyeTee(frontWhite, [21, 21, 24], [62, 63, 68], false), W, H, path.join(OUT_DIR, 'core-tee-black-front.png'));
  await savePng(dyeTee(backWhite, [21, 21, 24], [62, 63, 68], true), W, H, path.join(OUT_DIR, 'core-tee-black-back.png'));
  await savePng(dyeTee(frontWhite, [42, 43, 47], [96, 98, 104], false), W, H, path.join(OUT_DIR, 'core-tee-charcoal-front.png'));
  await savePng(dyeTee(backWhite, [42, 43, 47], [96, 98, 104], true), W, H, path.join(OUT_DIR, 'core-tee-charcoal-back.png'));
  await savePng(dyeTee(frontWhite, [154, 144, 127], [220, 211, 192], false), W, H, path.join(OUT_DIR, 'core-tee-bone-front.png'));
  await savePng(dyeTee(backWhite, [154, 144, 127], [220, 211, 192], true), W, H, path.join(OUT_DIR, 'core-tee-bone-back.png'));

  let overallLeftX = W, overallRightX = 0;
  let leftCuffOuter = { x: W, y: 0 }, rightCuffOuter = { x: 0, y: 0 };
  for (let y = 235; y < 635; y++) {
    let rowMinX = W, rowMaxX = 0;
    for (let x = 50; x < 850; x++) {
      if (teeArr[(y * W + x) * 4 + 3] > 100) {
        if (x < rowMinX) rowMinX = x;
        if (x > rowMaxX) rowMaxX = x;
      }
    }
    if (rowMinX < overallLeftX) { overallLeftX = rowMinX; leftCuffOuter = { x: rowMinX, y }; }
    if (rowMaxX > overallRightX) { overallRightX = rowMaxX; rightCuffOuter = { x: rowMaxX, y }; }
  }
  let torsoL = W, torsoR = 0;
  for (let x = 100; x < 800; x++) {
    if (teeArr[(665 * W + x) * 4 + 3] > 120) {
      if (x < torsoL) torsoL = x;
      if (x > torsoR) torsoR = x;
    }
  }
  let leftCuffInner = { x: torsoL, y: leftCuffOuter.y + 50 };
  for (let y = 600; y >= 400; y--) {
    let lx = W;
    for (let x = 50; x < 450; x++) { if (teeArr[(y * W + x) * 4 + 3] > 120) { lx = x; break; } }
    if (lx < torsoL - 22) { leftCuffInner = { x: torsoL, y }; break; }
  }
  let rightCuffInner = { x: torsoR, y: rightCuffOuter.y + 50 };
  for (let y = 600; y >= 400; y--) {
    let rx = 0;
    for (let x = 850; x > 450; x--) { if (teeArr[(y * W + x) * 4 + 3] > 120) { rx = x; break; } }
    if (rx > torsoR + 22) { rightCuffInner = { x: torsoR, y }; break; }
  }
  let collarCenterBottomY = 268;
  for (let y = 205; y < 320; y++) {
    if (teeArr[(y * W + 450) * 4 + 3] > 180) { collarCenterBottomY = y; break; }
  }

  const geom = {
    teeLeft,
    teeTop,
    targetW,
    targetH,
    torsoL,
    torsoR,
    leftCuffOuter,
    leftCuffInner,
    rightCuffOuter,
    rightCuffInner,
    collarCenterBottomY,
    collarShoulderY: 198,
    collarHalfWidth: 94,
  };
  await fs.writeFile(path.join(RAW_DIR, 'core-tee-geometry.json'), JSON.stringify(geom, null, 2));
  console.log('✓ Garment 7: Core Heavyweight Tee (Chalk/Black/Charcoal/Bone)');
}

/**
 * 4. GARMENTS 2, 4, 5, 6: Clean Studio Jackets + Real Photographed 3D Drape Back Panels
 */
async function buildStudioJackets(silverHook) {
  const leatherDrapeMap = await buildDrapeLumMap(
    path.join(REF_DIR, 'wb-back.jpg'),
    { x0: 0.25, x1: 0.75, y0: 0.14, y1: 0.68 },
    460,
    740,
    0
  );
  const jacketVolumeMap = await buildDrapeLumMap(
    path.join(REF_DIR, 'wb-back.jpg'),
    { x0: 0.25, x1: 0.75, y0: 0.14, y1: 0.68 },
    460,
    740,
    4.5
  );
  const coreTeeFoldMap = await buildDrapeLumMap(
    path.join(OUT_DIR, 'core-tee-white-front.png'),
    { x0: 255 / W, x1: 645 / W, y0: 300 / H, y1: 990 / H },
    460,
    740,
    1.5
  );
  const softJacketDrapeMap = mixDrapeLumMaps(jacketVolumeMap, coreTeeFoldMap, 0.62);

  const synthCleanJacketBack = (frontRgba, cfg) => {
    const {
      neckHalfW,
      shoulderHalfW,
      torsoHalfW,
      hemHalfW,
      neckTopY,
      shoulderY,
      yokeY,
      seamColorShift,
      centerSeam,
      patchBox,
      hemStartY,
      waistbandBotY,
      lumMap,
      drapeStrength = 0.82,
      wbRefLeftX = 335,
      wbRefRightX = 565,
      wbSwatchSrcLeft,
      wbSwatchSrcRight,
      wbSwatchW = 34,
      grainGain = 1.0,
    } = cfg;
    const back = new Uint8ClampedArray(frontRgba.length);

    // 1. Mirror garment horizontally
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const mx = W - 1 - x;
        const mi = (y * W + mx) * 4;
        const i = (y * W + x) * 4;
        back[i] = frontRgba[mi];
        back[i + 1] = frontRgba[mi + 1];
        back[i + 2] = frontRgba[mi + 2];
        back[i + 3] = frontRgba[mi + 3];
      }
    }

    // 2. Measure clean outer waistband bounds & close entire center placket gap cleanly
    const findHemBottom = (cx) => {
      let bot = waistbandBotY;
      for (let y = hemStartY - 12; y < H - 15; y++) {
        if (back[(y * W + cx) * 4 + 3] > 200) bot = y;
      }
      return bot;
    };
    const swatchW = wbSwatchW;
    const wbSpanX0 = wbRefLeftX;
    const wbSpanX1 = wbRefRightX;
    const srcLeftStart = wbSwatchSrcLeft ?? Math.max(245, wbSpanX0 - swatchW);
    const srcRightStart = wbSwatchSrcRight ?? Math.min(650 - swatchW, wbSpanX1);
    const leftEdgeBot = findHemBottom(wbSpanX0);
    const rightEdgeBot = findHemBottom(wbSpanX1);
    const microGrain = extractFineMicroGrain(frontRgba, W, patchBox, null);

    const pingpongX = (offset, xStart, width) => {
      const m = offset % (width * 2);
      const idx = m < width ? m : width * 2 - 1 - m;
      return xStart + idx;
    };

    for (let x = wbSpanX0; x <= wbSpanX1; x++) {
      const t = smoothstep(wbSpanX0, wbSpanX1, x);
      const colTop = hemStartY - 12;
      const colBot = Math.round(mix(leftEdgeBot, rightEdgeBot, t));
      const srcLx = pingpongX(x - wbSpanX0, srcLeftStart, swatchW);
      const srcRx = pingpongX(wbSpanX1 - x, srcRightStart, swatchW);
      const botL = findHemBottom(srcLx);
      const botR = findHemBottom(srcRx);

      // Erase any dangling front zipper pull / lower lapel points across center placket span
      for (let y = colBot + 2; y < H; y++) {
        back[(y * W + x) * 4 + 3] = 0;
      }
      for (let y = colTop; y <= colBot + 1; y++) {
        const v = clampFloat((y - colTop) / Math.max(1, colBot - colTop), 0, 1);
        const syL = clamp(Math.round(mix(colTop, botL, v)), 0, H - 1);
        const syR = clamp(Math.round(mix(colTop, botR, v)), 0, H - 1);
        const i = (y * W + x) * 4;
        const siL = (syL * W + srcLx) * 4;
        const siR = (syR * W + srcRx) * 4;
        if (back[siL + 3] > 180 && back[siR + 3] > 180) {
          const [gr, gg, gb] = sampleFineMicroGrain(microGrain, x, y);
          back[i] = clamp(mix(back[siL], back[siR], t) + gr * 0.85 * grainGain);
          back[i + 1] = clamp(mix(back[siL + 1], back[siR + 1], t) + gg * 0.85 * grainGain);
          back[i + 2] = clamp(mix(back[siL + 2], back[siR + 2], t) + gb * 0.85 * grainGain);
          back[i + 3] = y > colBot ? 150 : 255;
        }
      }
    }

    // 3. Measure pure clean fabric color from patchBox (zero hardware/flaps)
    let sumR = 0, sumG = 0, sumB = 0, cnt = 0;
    for (let y = patchBox.y0; y <= patchBox.y1; y++) {
      for (let x = patchBox.x0; x <= patchBox.x1; x++) {
        const si = (y * W + x) * 4;
        if (frontRgba[si + 3] > 200) {
          sumR += frontRgba[si]; sumG += frontRgba[si + 1]; sumB += frontRgba[si + 2]; cnt++;
        }
      }
    }
    const baseR = sumR / Math.max(1, cnt);
    const baseG = sumG / Math.max(1, cnt);
    const baseB = sumB / Math.max(1, cnt);
    const targetHemHW = hemHalfW || torsoHalfW - 14;
    const maxPanelHW = Math.max(shoulderHalfW, torsoHalfW, targetHemHW);

    // 4. Armhole-to-armhole back panel envelope driven by real 3D photographed drape luminance map
    for (let y = neckTopY; y <= hemStartY + 14; y++) {
      let hw;
      if (y < shoulderY) {
        const t = smoothstep(neckTopY, shoulderY, y);
        hw = mix(neckHalfW, shoulderHalfW, t);
      } else {
        const t = (y - shoulderY) / Math.max(1, hemStartY - shoulderY);
        const upper = mix(shoulderHalfW, torsoHalfW, smoothstep(0, 0.22, t));
        hw = mix(upper, targetHemHW, smoothstep(0.55, 1.0, t));
      }

      const ny = (y - neckTopY) / Math.max(1, hemStartY - neckTopY);
      const mapY = clamp(Math.round(ny * (lumMap.mapH - 1)), 0, lumMap.mapH - 1);

      for (let x = Math.round(450 - hw); x <= Math.round(450 + hw); x++) {
        const dxNeck = (x - 450) / neckHalfW;
        const backNeckArc = neckTopY + 12 * (dxNeck * dxNeck);
        if (y < neckTopY + 14 && (Math.abs(dxNeck) > 1.0 || y < backNeckArc)) continue;

        const i = (y * W + x) * 4;
        const isNeckGap = y < shoulderY + 38 && (back[i + 3] < 200 || Math.abs(x - 450) < neckHalfW * 0.96);
        if (back[i + 3] < 130 && !isNeckGap) continue;

        const feather = y < shoulderY ? 8 : 10;
        const edgeX = smoothstep(450 - hw, 450 - hw + feather, x) * (1 - smoothstep(450 + hw - feather, 450 + hw, x));
        const edgeY = y < shoulderY ? 1 : (1 - smoothstep(hemStartY - 12, hemStartY + 12, y));
        const mask = isNeckGap ? 1 : edgeX * edgeY;
        if (mask <= 0.01) continue;

        const nx = (x - 450) / Math.max(80, hw);
        const uMap = clampFloat((x - (450 - maxPanelHW)) / Math.max(1, maxPanelHW * 2), 0, 1);
        const mapX = clamp(Math.round(uMap * (lumMap.mapW - 1)), 0, lumMap.mapW - 1);
        const rawDrape = lumMap.map[mapY * lumMap.mapW + mapX];
        const drapeFactor = Math.pow(rawDrape, drapeStrength);

        const cyl = 0.95 + 0.06 * Math.cos(nx * 1.3) - 0.03 * ny;
        const collarStandDepth = y - backNeckArc;
        const collarShade = y < neckTopY + 26
          ? mix(0.88, 0.96, collarStandDepth / 26)
          : Math.abs(x - 450) < neckHalfW * 0.95 && Math.abs(collarStandDepth - 27) < 1.2
            ? 0.91
            : 1.0;

        const [gr, gg, gb] = sampleFineMicroGrain(microGrain, x, y);
        const light = cyl * drapeFactor * collarShade;
        const fr = clamp(baseR * light + gr * grainGain);
        const fg = clamp(baseG * light + gg * grainGain);
        const fb = clamp(baseB * light + gb * grainGain);

        back[i] = clamp(mix(back[i], fr, mask));
        back[i + 1] = clamp(mix(back[i + 1], fg, mask));
        back[i + 2] = clamp(mix(back[i + 2], fb, mask));
        if (isNeckGap) back[i + 3] = 255;
      }
    }

    // 5. Crisp stitched construction seams on back panel
    if (yokeY) {
      for (let y = yokeY; y <= yokeY + 2; y++) {
        for (let x = 450 - shoulderHalfW + 18; x <= 450 + shoulderHalfW - 18; x++) {
          const i = (y * W + x) * 4;
          if (back[i + 3] < 200) continue;
          const s = y === yokeY ? seamColorShift : 3;
          back[i] = clamp(back[i] + s);
          back[i + 1] = clamp(back[i + 1] + s);
          back[i + 2] = clamp(back[i + 2] + s);
        }
      }
    }
    if (centerSeam) {
      for (let y = yokeY || 280; y < hemStartY - 8; y++) {
        for (let dx = -1; dx <= 1; dx++) {
          const i = (y * W + 450 + dx) * 4;
          if (back[i + 3] > 200) {
            const s = dx === 0 ? seamColorShift : 3;
            back[i] = clamp(back[i] + s);
            back[i + 1] = clamp(back[i + 1] + s);
            back[i + 2] = clamp(back[i + 2] + s);
          }
        }
      }
    }
    if (cfg.twinSeams) {
      for (const sx of cfg.twinSeams) {
        for (let y = yokeY + 2; y < hemStartY - 6; y++) {
          const taper = sx < 450 ? (y - yokeY) * 0.04 : -(y - yokeY) * 0.04;
          const px = Math.round(sx + taper);
          for (let dx = -1; dx <= 1; dx++) {
            const i = (y * W + px + dx) * 4;
            if (back[i + 3] > 200) {
              const s = dx === 0 ? seamColorShift : 3;
              back[i] = clamp(back[i] + s);
              back[i + 1] = clamp(back[i + 1] + s);
              back[i + 2] = clamp(back[i + 2] + s);
            }
          }
        }
      }
    }

    return back;
  };

  const removeLabelRect = (rgba, w, h, box, grainSrcBox) => {
    const bin = new Uint8Array(w * h);
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        if (rgba[(y * w + x) * 4 + 3] > 100) bin[y * w + x] = 1;
      }
    }
    const mask = buildFeatheredMask(bin, w, h, 3, 4);
    const grain = extractFineMicroGrain(rgba, w, grainSrcBox, null);
    inpaintHarmonic2D(
      rgba,
      w,
      h,
      mask,
      { x0: box.x0 - 12, x1: box.x1 + 12, y0: box.y0 - 12, y1: box.y1 + 12 },
      grain
    );
  };

  // ---- A. ARCHIVE LEATHER RIDER JACKET (w10-leather.jpg) ----
  {
    const { rgba, w, h } = await loadRaw(path.join(REF_DIR, 'w10-leather.jpg'));
    cutExterior(rgba, w, h, (r, g, b) => {
      const lum = (r + g + b) / 3;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return (lum > 134 && sat < 28) || (lum > 115 && (r - b) > 8 && sat < 36);
    }, [225, 222, 220], 2);
    removeLabelRect(rgba, w, h, { x0: 942, x1: 1086, y0: 298, y1: 356 }, { x0: 930, x1: 1060, y0: 410, y1: 540 });

    const frontObsidian = await normalizeTo900x1200(rgba, w, h, { maxW: 836, maxH: 1136, hookTopY: 14 });
    clearInteriorNeckWindow(frontObsidian, W, H, { x0: 380, x1: 520, y0: 50, y1: 185 }, (r, g, b) => (r + g + b) / 3 > 152 && Math.max(r, g, b) - Math.min(r, g, b) < 26);
    attachUnifiedSilverHook(frontObsidian, silverHook);
    await savePng(frontObsidian, W, H, path.join(OUT_DIR, 'leather-obsidian-front.png'));

    const backObsidian = synthCleanJacketBack(frontObsidian, {
      neckHalfW: 80,
      shoulderHalfW: 204,
      torsoHalfW: 252, // Completely swallows front slant zipper pockets & bottom sliders!
      hemHalfW: 248,
      neckTopY: 162,
      shoulderY: 255,
      yokeY: 0,
      seamColorShift: -8,
      centerSeam: false,
      hemStartY: 944,
      waistbandBotY: 968,
      wbRefLeftX: 372,
      wbRefRightX: 528,
      wbSwatchSrcLeft: 300,
      wbSwatchSrcRight: 572,
      wbSwatchW: 28,
      grainGain: 1.0,
      lumMap: leatherDrapeMap,
      drapeStrength: 0.94,
      patchBox: { x0: 295, x1: 355, y0: 440, y1: 540 },
    });
    await savePng(backObsidian, W, H, path.join(OUT_DIR, 'leather-obsidian-back.png'));

    const toEspresso = (src) => {
      const out = new Uint8ClampedArray(src.length);
      for (let i = 0; i < src.length; i += 4) {
        const a = src[i + 3];
        if (a === 0) continue;
        const r = src[i], g = src[i + 1], b = src[i + 2];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum > 0.56) {
          out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a;
        } else {
          out[i] = clamp(r * 1.38 + 18 * lum);
          out[i + 1] = clamp(g * 1.04 + 6 * lum);
          out[i + 2] = clamp(b * 0.78);
          out[i + 3] = a;
        }
      }
      return out;
    };
    await savePng(toEspresso(frontObsidian), W, H, path.join(OUT_DIR, 'leather-espresso-front.png'));
    await savePng(toEspresso(backObsidian), W, H, path.join(OUT_DIR, 'leather-espresso-back.png'));
    console.log('✓ Garment 2: Archive Leather Rider Jacket (Silk-Smooth Back)');
  }

  // ---- B. BRUSHED SUEDE BOMBER JACKET (w4-suede-bomber.jpg) ----
  {
    const { rgba, w, h } = await loadRaw(path.join(REF_DIR, 'w4-suede-bomber.jpg'));
    cutExterior(rgba, w, h, (r, g, b) => {
      const lum = (r + g + b) / 3;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return (lum > 134 && sat < 28) || (lum > 112 && (r - b) > 6 && sat < 38);
    }, [238, 236, 234], 2);
    removeLabelRect(rgba, w, h, { x0: 892, x1: 1030, y0: 255, y1: 378 }, { x0: 900, x1: 1020, y0: 410, y1: 550 });

    const frontCharcoal = await normalizeTo900x1200(rgba, w, h, { maxW: 800, maxH: 1020, hookTopY: 94 });
    clearInteriorNeckWindow(frontCharcoal, W, H, { x0: 380, x1: 520, y0: 45, y1: 235 }, (r, g, b) => (r + g + b) / 3 > 148 && Math.max(r, g, b) - Math.min(r, g, b) < 26);
    attachUnifiedSilverHook(frontCharcoal, silverHook);
    await savePng(frontCharcoal, W, H, path.join(OUT_DIR, 'suede-charcoal-front.png'));

    const backCharcoal = synthCleanJacketBack(frontCharcoal, {
      neckHalfW: 80,
      shoulderHalfW: 216,
      torsoHalfW: 266, // Completely swallows right & left side pocket zippers!
      hemHalfW: 258,
      neckTopY: 162,
      shoulderY: 258,
      yokeY: 324,
      seamColorShift: -7,
      centerSeam: false,
      hemStartY: 922,
      waistbandBotY: 964,
      wbRefLeftX: 392,
      wbRefRightX: 526,
      wbSwatchSrcLeft: 268,
      wbSwatchSrcRight: 602,
      wbSwatchW: 26,
      grainGain: 0.9,
      lumMap: softJacketDrapeMap,
      drapeStrength: 0.88,
      patchBox: { x0: 285, x1: 332, y0: 360, y1: 420 },
    });
    await savePng(backCharcoal, W, H, path.join(OUT_DIR, 'suede-charcoal-back.png'));

    const toForestSuede = (src) => {
      const out = new Uint8ClampedArray(src.length);
      for (let i = 0; i < src.length; i += 4) {
        const a = src[i + 3];
        if (a === 0) continue;
        const r = src[i], g = src[i + 1], b = src[i + 2];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum > 0.62) {
          out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a;
        } else {
          out[i] = clamp(r * 0.72);
          out[i + 1] = clamp(g * 0.96 + 6);
          out[i + 2] = clamp(b * 0.78);
          out[i + 3] = a;
        }
      }
      return out;
    };
    await savePng(toForestSuede(frontCharcoal), W, H, path.join(OUT_DIR, 'suede-forest-front.png'));
    await savePng(toForestSuede(backCharcoal), W, H, path.join(OUT_DIR, 'suede-forest-back.png'));
    console.log('✓ Garment 4: Brushed Suede Bomber (Silk-Smooth Back + Closed Waistband)');
  }

  // ---- C. VINTAGE TYPE-III DENIM JACKET (w1-denim-jkt.jpg) ----
  {
    const { rgba, w, h } = await loadRaw(path.join(REF_DIR, 'w1-denim-jkt.jpg'));
    cutExterior(rgba, w, h, (r, g, b) => {
      const lum = (r + g + b) / 3;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return (lum > 140 && sat < 26) || (lum > 76 && (b - r) < 10 && sat < 36);
    }, [236, 234, 232], 2);

    removeLabelRect(rgba, w, h, { x0: 862, x1: 1018, y0: 162, y1: 358 }, { x0: 880, x1: 1000, y0: 380, y1: 520 });
    removeLabelRect(rgba, w, h, { x0: 1035, x1: 1054, y0: 522, y1: 554 }, { x0: 1080, x1: 1180, y0: 460, y1: 580 });

    const frontIndigo = await normalizeTo900x1200(rgba, w, h, { maxW: 800, maxH: 1000, hookTopY: 94 });
    clearInteriorNeckWindow(
      frontIndigo,
      W,
      H,
      { x0: 375, x1: 525, y0: 40, y1: 260 },
      (r, g, b) => (r + g + b) / 3 > 144 && Math.max(r, g, b) - Math.min(r, g, b) < 28
    );
    attachUnifiedSilverHook(frontIndigo, silverHook);
    await savePng(frontIndigo, W, H, path.join(OUT_DIR, 'denim-indigo-front.png'));

    const backIndigo = synthCleanJacketBack(frontIndigo, {
      neckHalfW: 82,
      shoulderHalfW: 214,
      torsoHalfW: 252,
      hemHalfW: 242,
      neckTopY: 168,
      shoulderY: 270,
      yokeY: 338,
      seamColorShift: -10,
      centerSeam: false,
      twinSeams: [338, 562],
      hemStartY: 846,
      waistbandBotY: 892,
      wbRefLeftX: 382,
      wbRefRightX: 526,
      wbSwatchSrcLeft: 322,
      wbSwatchSrcRight: 554,
      wbSwatchW: 22,
      grainGain: 1.0,
      lumMap: softJacketDrapeMap,
      drapeStrength: 0.85,
      patchBox: { x0: 260, x1: 325, y0: 350, y1: 410 },
    });
    await savePng(backIndigo, W, H, path.join(OUT_DIR, 'denim-indigo-back.png'));

    const toFadedBlackDenim = (src) => {
      const out = new Uint8ClampedArray(src.length);
      for (let i = 0; i < src.length; i += 4) {
        const a = src[i + 3];
        if (a === 0) continue;
        const lum = (0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) / 255;
        const v = clamp(mix(28, 128, Math.max(0, Math.min(1, (lum - 0.16) / 0.65))));
        out[i] = v; out[i + 1] = v; out[i + 2] = clamp(v + 3); out[i + 3] = a;
      }
      return out;
    };
    await savePng(toFadedBlackDenim(frontIndigo), W, H, path.join(OUT_DIR, 'denim-black-front.png'));
    await savePng(toFadedBlackDenim(backIndigo), W, H, path.join(OUT_DIR, 'denim-black-back.png'));
    console.log('✓ Garment 5: Vintage Type-III Denim Jacket (Silk-Smooth Twill Back)');
  }

  // ---- D. UTILITY CHORE OVERSHIRT (w9-chore.jpg) ----
  {
    const { rgba, w, h } = await loadRaw(path.join(REF_DIR, 'w9-chore.jpg'));
    cutExterior(rgba, w, h, (r, g, b) => {
      const lum = (r + g + b) / 3;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return lum > 113 && sat < 38;
    }, [240, 238, 236], 2);

    removeLabelRect(rgba, w, h, { x0: 970, x1: 1074, y0: 174, y1: 248 }, { x0: 960, x1: 1070, y0: 270, y1: 390 });

    const frontOlive = await normalizeTo900x1200(rgba, w, h, { maxW: 800, maxH: 1000, hookTopY: 94 });
    clearInteriorNeckWindow(frontOlive, W, H, { x0: 380, x1: 520, y0: 40, y1: 245 }, (r, g, b) => (r + g + b) / 3 > 148 && Math.max(r, g, b) - Math.min(r, g, b) < 28);
    attachUnifiedSilverHook(frontOlive, silverHook);
    await savePng(frontOlive, W, H, path.join(OUT_DIR, 'chore-olive-front.png'));

    const backOlive = synthCleanJacketBack(frontOlive, {
      neckHalfW: 80,
      shoulderHalfW: 214,
      torsoHalfW: 256,
      hemHalfW: 266, // Swallows wide lower utility pocket edge completely
      neckTopY: 162,
      shoulderY: 268,
      yokeY: 325,
      seamColorShift: -8,
      centerSeam: false,
      hemStartY: 938,
      waistbandBotY: 992,
      wbRefLeftX: 392,
      wbRefRightX: 526,
      wbSwatchSrcLeft: 315,
      wbSwatchSrcRight: 575,
      wbSwatchW: 24,
      grainGain: 1.0,
      lumMap: softJacketDrapeMap,
      drapeStrength: 0.88,
      patchBox: { x0: 540, x1: 605, y0: 470, y1: 550 },
    });
    await savePng(backOlive, W, H, path.join(OUT_DIR, 'chore-olive-back.png'));

    const toCharcoalChore = (src) => {
      const out = new Uint8ClampedArray(src.length);
      for (let i = 0; i < src.length; i += 4) {
        const a = src[i + 3];
        if (a === 0) continue;
        const lum = (0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) / 255;
        const v = clamp(mix(26, 94, Math.max(0, Math.min(1, (lum - 0.10) / 0.42))));
        out[i] = v; out[i + 1] = v; out[i + 2] = clamp(v + 3); out[i + 3] = a;
      }
      return out;
    };
    await savePng(toCharcoalChore(frontOlive), W, H, path.join(OUT_DIR, 'chore-charcoal-front.png'));
    await savePng(toCharcoalChore(backOlive), W, H, path.join(OUT_DIR, 'chore-charcoal-back.png'));
    console.log('✓ Garment 6: Utility Chore Overshirt (Silk-Smooth Back)');
  }
}

async function buildPhotoSides(silverHook) {
  const specs = [
    { out: 'ls-shirt-white-side.png', src: 'ls-shirt-white-back.png', targetW: 190, halfOnly: true },
    { out: 'leather-obsidian-side.png', src: 'leather-obsidian-back.png', targetW: 206, halfOnly: true },
    { out: 'distressed-tank-black-side.png', src: 'distressed-tank-black-front.png', targetW: 176, halfOnly: false },
    { out: 'suede-charcoal-side.png', src: 'suede-charcoal-back.png', targetW: 206, halfOnly: true },
    { out: 'denim-indigo-side.png', src: 'denim-indigo-back.png', targetW: 206, halfOnly: true },
    { out: 'chore-olive-side.png', src: 'chore-olive-back.png', targetW: 202, halfOnly: true },
    { out: 'core-tee-white-side.png', src: 'core-tee-white-front.png', targetW: 192, halfOnly: false },
  ];

  const hookSlice = await sharp(Buffer.from(silverHook), { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: 390, top: 0, width: 120, height: 112 })
    .resize(84, 112)
    .png()
    .toBuffer();

  for (const s of specs) {
    const { rgba } = await loadRaw(path.join(OUT_DIR, s.src));
    let minX = W, maxX = -1, minY = H, maxY = -1;
    for (let y = 88; y < H; y++) {
      for (let x = 0; x < W; x++) {
        // Ignore the narrow silver hook wire in the upper neck gap so hookSlice supplies a crisp centered hook
        if (y < 112 && Math.abs(x - 450) < 30 && silverHook[(y * W + x) * 4 + 3] > 20) continue;
        if (rgba[(y * W + x) * 4 + 3] > 60) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const cropRight = s.halfOnly ? Math.min(maxX, 412) : maxX;
    const cw = Math.max(10, cropRight - minX + 1);
    const ch = maxY - minY + 1;
    const bodySide = await sharp(Buffer.from(rgba), { raw: { width: W, height: H, channels: 4 } })
      .extract({ left: minX, top: minY, width: cw, height: ch })
      .resize(s.targetW, ch, { kernel: sharp.kernel.lanczos3 })
      .ensureAlpha()
      .raw()
      .toBuffer();

    const bodyArr = new Uint8ClampedArray(bodySide.buffer, bodySide.byteOffset, bodySide.byteLength);
    for (let y = 0; y < ch; y++) {
      const yn = y / ch;
      for (let x = 0; x < s.targetW; x++) {
        const i = (y * s.targetW + x) * 4;
        if (bodyArr[i + 3] === 0) continue;
        const u = x / s.targetW;
        const cyl = 0.72 + 0.30 * Math.sin(u * Math.PI * 0.85 + 0.15) - 0.10 * u;
        bodyArr[i] = clamp(bodyArr[i] * cyl);
        bodyArr[i + 1] = clamp(bodyArr[i + 1] * cyl);
        bodyArr[i + 2] = clamp(bodyArr[i + 2] * cyl);
        if (s.halfOnly) {
          // Graceful convex 3D right contour curving naturally under hanger peak (zero flat edge!)
          const uRightLimit = 0.52 + 0.42 * Math.sin(Math.pow(clampFloat(yn, 0, 1), 0.38) * Math.PI * 0.72);
          const rightClip = 1 - smoothstep(uRightLimit - 0.11, uRightLimit, u);
          const rightShadow = 1 - 0.32 * smoothstep(uRightLimit * 0.55, uRightLimit, u);
          bodyArr[i] = clamp(bodyArr[i] * rightShadow);
          bodyArr[i + 1] = clamp(bodyArr[i + 1] * rightShadow);
          bodyArr[i + 2] = clamp(bodyArr[i + 2] * rightShadow);
          bodyArr[i + 3] = clamp(bodyArr[i + 3] * rightClip);
        }
      }
    }

    const bodyPng = await sharp(Buffer.from(bodyArr), { raw: { width: s.targetW, height: ch, channels: 4 } })
      .png()
      .toBuffer();

    await sharp({
      create: { width: SW, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: bodyPng, left: Math.round(SW / 2 - s.targetW / 2), top: minY },
        { input: hookSlice, left: Math.round(SW / 2 - 42), top: 0 },
      ])
      .png({ compressionLevel: 9 })
      .toFile(path.join(OUT_DIR, s.out));
  }
  console.log('✓ Generated 7 real photo-derived side-profile PNGs');
}

async function buildQCSheets() {
  const heroes = [
    'ls-shirt-white-front.png',
    'leather-obsidian-front.png',
    'distressed-tank-black-front.png',
    'suede-charcoal-front.png',
    'denim-indigo-front.png',
    'chore-olive-front.png',
    'core-tee-white-front.png',
  ];
  const backs = heroes.map((h) => h.replace('-front.png', '-back.png'));
  const sides = heroes.map((h) => h.replace('-front.png', '-side.png'));

  const renderStrip = async (files, outName, cellW = 310, cellH = 420) => {
    const totalW = files.length * (cellW + 18) + 18;
    const totalH = cellH + 74;
    const bgSvg = Buffer.from(
      `<svg width="${totalW}" height="${totalH}" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="#EAEAE7" />
        <rect x="18" y="33" width="${totalW - 36}" height="6" rx="3" fill="#B5B7BC" />
        ${files
          .map(
            (f, idx) =>
              `<text x="${18 + idx * (cellW + 18) + cellW / 2}" y="${totalH - 16}" text-anchor="middle" font-family="monospace" font-size="13" fill="#111111">${f.replace('.png', '')}</text>`
          )
          .join('')}
      </svg>`
    );
    const comps = [{ input: bgSvg, left: 0, top: 0 }];
    for (let i = 0; i < files.length; i++) {
      const thumb = await sharp(path.join(OUT_DIR, files[i]))
        .resize(cellW, cellH, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer();
      comps.push({ input: thumb, left: 18 + i * (cellW + 18), top: 28 });
    }
    await sharp({
      create: { width: totalW, height: totalH, channels: 4, background: { r: 234, g: 234, b: 231, alpha: 1 } },
    })
      .composite(comps)
      .png()
      .toFile(path.join(RAW_DIR, outName));
  };

  await renderStrip(heroes, 'qc-heroes.png', 310, 420);
  await renderStrip(backs, 'qc-backs.png', 310, 420);
  await renderStrip(sides, 'qc-sides.png', 200, 420);

  const allFiles = (await fs.readdir(OUT_DIR)).filter((f) => f.endsWith('.png')).sort();
  const cols = 7;
  const cw = 180, ch = 240, pad = 10;
  const rows = Math.ceil(allFiles.length / cols);
  const sw = cols * (cw + pad) + pad;
  const sh = rows * (ch + pad) + pad;
  const rects = [];
  for (let i = 0; i < allFiles.length; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const x = pad + c * (cw + pad), y = pad + r * (ch + pad);
    const hookY = y + Math.round((14 / 1200) * (ch - 18)) + 3;
    rects.push(`
      <rect x="${x}" y="${y}" width="${cw / 2}" height="${ch}" fill="#EAEAE7" />
      <rect x="${x + cw / 2}" y="${y}" width="${cw / 2}" height="${ch}" fill="#080808" />
      <line x1="${x}" y1="${hookY}" x2="${x + cw}" y2="${hookY}" stroke="#FF2A2A" stroke-width="1" stroke-opacity="0.85" />
      <rect x="${x}" y="${y + ch - 18}" width="${cw}" height="18" fill="rgba(0,0,0,0.8)" />
      <text x="${x + cw / 2}" y="${y + ch - 5}" text-anchor="middle" fill="#6BE600" font-family="monospace" font-size="8.5">${allFiles[i].replace('.png', '')}</text>
    `);
  }
  const comps = [
    {
      input: Buffer.from(`<svg width="${sw}" height="${sh}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#1B1B1B"/>${rects.join('')}</svg>`),
      left: 0,
      top: 0,
    },
  ];
  for (let i = 0; i < allFiles.length; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const x = pad + c * (cw + pad), y = pad + r * (ch + pad);
    const t = await sharp(path.join(OUT_DIR, allFiles[i]))
      .resize(cw, ch - 18, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    comps.push({ input: t, left: x, top: y });
  }
  await sharp({
    create: { width: sw, height: sh, channels: 4, background: { r: 27, g: 27, b: 27, alpha: 1 } },
  })
    .composite(comps)
    .png()
    .toFile(path.join(RAW_DIR, 'qc-contact-sheet.png'));

  console.log(`✓ Generated QC sheets (${allFiles.length} garment assets verified)`);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const existing = await fs.readdir(OUT_DIR);
  for (const f of existing) {
    if (/^(plug-tee|varsity|jersey)-/.test(f)) {
      await fs.unlink(path.join(OUT_DIR, f));
    }
  }

  const { silverHook, walnutHanger } = await buildDistressedTank();
  await buildPoplinShirt();
  await buildCoreTee(walnutHanger);
  await buildStudioJackets(silverHook);
  await buildPhotoSides(silverHook);
  await buildQCSheets();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
