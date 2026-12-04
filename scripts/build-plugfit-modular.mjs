import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'raw-assets');
const REF_DIR = path.join(RAW_DIR, 'modular-refs');
const GARMENTS_DIR = path.join(ROOT, 'public', 'garments');
const MOD_DIR = path.join(ROOT, 'public', 'modular');

const W = 900;
const H = 1200;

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

/**
 * Flood-fill uniform studio background + optional enclosed interior holes, with anti-aliased edge de-halo.
 */
function keyStudioBackdrop(
  rgba,
  w,
  h,
  bgRgb = [233, 233, 233],
  distThresh = 24,
  extraSeeds = [],
  featherSpread = 22,
  options = {}
) {
  const { maxWarmDiff = 999, borderPasses = 2, maxSat = 26 } = options;
  const total = w * h;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isNeutralBg = (r, g, b) => {
    const d = Math.hypot(r - bgRgb[0], g - bgRgb[1], b - bgRgb[2]);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const warmDiff = Math.abs(r - b);
    return d <= distThresh && sat < maxSat && warmDiff <= maxWarmDiff;
  };

  const trySeed = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (isBg[idx]) return;
    const p = idx * 4;
    if (isNeutralBg(rgba[p], rgba[p + 1], rgba[p + 2])) {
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

  for (let pass = 0; pass < borderPasses; pass++) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (rgba[idx * 4 + 3] === 0) continue;
        let bgNeighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (rgba[((y + dy) * w + (x + dx)) * 4 + 3] === 0) bgNeighbors++;
          }
        }
        if (bgNeighbors > 0) {
          const p = idx * 4;
          if (Math.abs(rgba[p] - rgba[p + 2]) > maxWarmDiff) continue;
          const dist = Math.hypot(rgba[p] - bgRgb[0], rgba[p + 1] - bgRgb[1], rgba[p + 2] - bgRgb[2]);
          const alpha = smoothstep(distThresh * 0.5, distThresh + featherSpread, dist);
          if (alpha < 0.98) {
            const safeA = Math.max(0.22, alpha);
            rgba[p] = clamp((rgba[p] - (1 - alpha) * bgRgb[0]) / safeA);
            rgba[p + 1] = clamp((rgba[p + 1] - (1 - alpha) * bgRgb[1]) / safeA);
            rgba[p + 2] = clamp((rgba[p + 2] - (1 - alpha) * bgRgb[2]) / safeA);
            rgba[p + 3] = clamp(rgba[p + 3] * alpha);
          }
        }
      }
    }
  }
}

/**
 * Strip semi-transparent vignette dust & tiny disconnected floating specks left after studio keying.
 */
function cleanEdgeDustAndIslands(rgba, w, h, alphaCutoff = 28, minIslandPx = 160) {
  const total = w * h;
  for (let i = 0; i < total; i++) {
    if (rgba[i * 4 + 3] < alphaCutoff) rgba[i * 4 + 3] = 0;
  }
  const visited = new Uint8Array(total);
  const q = new Int32Array(total);
  for (let start = 0; start < total; start++) {
    if (visited[start] || rgba[start * 4 + 3] === 0) continue;
    let head = 0;
    let tail = 0;
    q[tail++] = start;
    visited[start] = 1;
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
    if (tail < minIslandPx) {
      for (let k = 0; k < tail; k++) {
        rgba[q[k] * 4 + 3] = 0;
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
        const c = (v) => Math.max(-5, Math.min(5, v));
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

function inpaintHarmonic2D(rgba, w, h, maskAlpha, region, grainPatch, excludeBoundaryColor = null) {
  const x0 = Math.max(2, region.x0);
  const x1 = Math.min(w - 3, region.x1);
  const y0 = Math.max(2, region.y0);
  const y1 = Math.min(h - 3, region.y1);
  const rw = x1 - x0 + 1;
  const rh = y1 - y0 + 1;

  const fixed = new Uint8Array(rw * rh);
  const R = new Float32Array(rw * rh);
  const G = new Float32Array(rw * rh);
  const B = new Float32Array(rw * rh);

  let avgR = 0, avgG = 0, avgB = 0, avgC = 0;
  for (let ry = 0; ry < rh; ry++) {
    const gy = y0 + ry;
    for (let rx = 0; rx < rw; rx++) {
      const gx = x0 + rx;
      const li = ry * rw + rx;
      const gi = (gy * w + gx) * 4;
      const m = maskAlpha[gy * w + gx];
      if (rgba[gi + 3] < 140) {
        fixed[li] = 0;
        continue;
      }
      const isBad = excludeBoundaryColor && excludeBoundaryColor(rgba[gi], rgba[gi + 1], rgba[gi + 2]);
      if (m < 0.04 && !isBad) {
        fixed[li] = 1;
        R[li] = rgba[gi];
        G[li] = rgba[gi + 1];
        B[li] = rgba[gi + 2];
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
    { step: 16, iters: 12 },
    { step: 8, iters: 14 },
    { step: 4, iters: 16 },
    { step: 2, iters: 18 },
    { step: 1, iters: 24 },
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
 * Draw crisp recessed snap hardwareglint / female socket ring in RGB buffer
 */
function paintSnapSocket(rgba, w, cx, cy, r = 5.5, maskOut = null) {
  for (let dy = -9; dy <= 9; dy++) {
    for (let dx = -9; dx <= 9; dx++) {
      const dist = Math.hypot(dx, dy);
      if (dist > r + 2.5) continue;
      const x = Math.round(cx + dx);
      const y = Math.round(cy + dy);
      if (x < 0 || x >= w) continue;
      const i = (y * w + x) * 4;
      if (rgba[i + 3] < 60) continue;
      if (maskOut) maskOut[y * w + x] = 1;
      const rim = Math.exp(-Math.pow((dist - r * 0.72) / 1.4, 2));
      const spec = dist < r * 0.85 ? (dx < -1 && dy < -1 ? 30 : dx > 1 && dy > 1 ? -16 : 0) : 0;
      const metal = dist <= r * 0.35 ? 28 : dist <= r ? 74 + rim * 26 + spec : 44;
      const blend = 1 - smoothstep(r - 0.5, r + 1.8, dist);
      rgba[i] = clamp(mix(rgba[i], metal, blend));
      rgba[i + 1] = clamp(mix(rgba[i + 1], metal + 1, blend));
      rgba[i + 2] = clamp(mix(rgba[i + 2], metal + 3, blend));
    }
  }
}

/**
 * PHASE 3.1: Project & isolate Washed Olive 3D Ghost Mannequin Base Tee + Yakuza Half Sleeves
 */
async function buildBaseAndYakuza() {
  const { rgba: srcRgba, w: sw, h: sh } = await loadRaw(path.join(REF_DIR, 'crossmix-olive-yakuza.jpg'));

  // Key uniform #E9E9E9 background AND the two underarm gaps between forearms and torso
  keyStudioBackdrop(
    srcRgba,
    sw,
    sh,
    [233, 233, 233],
    26,
    [
      [199, 645],
      [202, 675],
      [196, 760],
      [628, 645],
      [625, 675],
      [632, 760],
      [196, 810],
      [632, 810],
    ],
    22
  );

  // Project entire 824x1024 isolated pair onto 900x1200 canvas using exact shared scale
  const fgWidth = 727; // x: 49..775
  const scale = 820 / fgWidth; // ~1.12792
  const scaledW = Math.round(sw * scale); // 929
  const scaledH = Math.round(sh * scale); // 1155
  const offsetX = Math.round(450 - 412 * scale); // -15
  const offsetY = 42; // Neck top 129*scale + 42 ~= 187, Hem 893*scale + 42 ~= 1049

  const fullCanvasBuf = await sharp(Buffer.from(srcRgba), { raw: { width: sw, height: sh, channels: 4 } })
    .resize(scaledW, scaledH, { kernel: sharp.kernel.lanczos3 })
    .extract({
      left: Math.max(0, -offsetX),
      top: 0,
      width: W,
      height: Math.min(scaledH, H - offsetY),
    })
    .png()
    .toBuffer();

  const projected = await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: fullCanvasBuf, left: 0, top: offsetY }])
    .ensureAlpha()
    .raw()
    .toBuffer();
  const fullArr = new Uint8ClampedArray(projected.buffer, projected.byteOffset, projected.byteLength);

  // Projected anchor helper
  const toCanvas = (ox, oy) => ({
    x: Math.round(ox * scale + offsetX),
    y: Math.round(oy * scale + offsetY),
  });

  const leftHemOuter = toCanvas(48, 520);   // ~ (39, 628)
  const leftHemInner = toCanvas(192, 568);  // ~ (202, 683)
  const rightHemInner = toCanvas(632, 567); // ~ (698, 682)
  const rightHemOuter = toCanvas(776, 520); // ~ (860, 628)
  const torsoLeftX = toCanvas(206, 650).x;  // ~ 217 (clears armpit sleeve edge completely!)
  const torsoRightX = toCanvas(621, 650).x; // ~ 685 (clears armpit sleeve edge completely!)

  const leftHemYAt = (x) =>
    mix(leftHemOuter.y, leftHemInner.y, clampFloat((x - leftHemOuter.x) / (leftHemInner.x - leftHemOuter.x), 0, 1));
  const rightHemYAt = (x) =>
    mix(rightHemInner.y, rightHemOuter.y, clampFloat((x - rightHemInner.x) / (rightHemOuter.x - rightHemInner.x), 0, 1));

  // Measure neck bounding box inside projected collar
  let neckTopY = H, neckFrontBottomY = 0, neckOuterL = W, neckOuterR = 0;
  for (let y = 175; y < 275; y++) {
    for (let x = 320; x < 580; x++) {
      const i = (y * W + x) * 4;
      if (fullArr[i + 3] > 180) {
        if (y < neckTopY) neckTopY = y;
        if (x < neckOuterL && y < 215) neckOuterL = x;
        if (x > neckOuterR && y < 215) neckOuterR = x;
      }
    }
  }
  const neckCx = Math.round((neckOuterL + neckOuterR) / 2); // ~ 448..452
  for (let y = 180; y < 275; y++) {
    const i = (y * W + neckCx) * 4;
    if (fullArr[i + 3] > 180 && (fullArr[i] + fullArr[i + 1] + fullArr[i + 2]) / 3 > 52) {
      neckFrontBottomY = y;
    }
  }

  // Extract CLEAN Base Olive Front (masking below cuffs outside torso + adding subtle inner cuff snap rings)
  const baseOliveFront = new Uint8ClampedArray(fullArr);
  const hardwareMask = new Uint8Array(W * H);

  for (let y = 595; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const isLeftSide = x < torsoLeftX;
      const isRightSide = x > torsoRightX;
      if (!isLeftSide && !isRightSide) continue;
      const hemY = isLeftSide ? leftHemYAt(x) : rightHemYAt(x);
      if (y > hemY - 2) {
        baseOliveFront[(y * W + x) * 4 + 3] = 0;
      } else if (y > hemY - 5) {
        const edgeA = clampFloat((hemY - 2 - y) / 3, 0, 1);
        baseOliveFront[(y * W + x) * 4 + 3] = clamp(baseOliveFront[(y * W + x) * 4 + 3] * edgeA);
      }
    }
  }

  // Clean stray disconnected side specks without nibbling torso silhouette
  cleanEdgeDustAndIslands(baseOliveFront, W, H, 32, 350);

  const addCuffInnerDepth = (xStart, xEnd, hemFn) => {
    for (let x = Math.round(xStart); x <= Math.round(xEnd); x++) {
      const hy = Math.round(hemFn(x)) - 2;
      for (let dy = 0; dy <= 10; dy++) {
        const y = hy + dy;
        const i = (y * W + x) * 4;
        const u = (x - xStart) / Math.max(1, xEnd - xStart);
        const maxBackDepth = 9.5 * Math.sin(u * Math.PI);
        if (dy <= maxBackDepth) {
          baseOliveFront[i] = 28;
          baseOliveFront[i + 1] = 30;
          baseOliveFront[i + 2] = 22;
          baseOliveFront[i + 3] = dy > maxBackDepth - 1.5 ? 185 : 245;
        }
      }
    }
  };
  addCuffInnerDepth(leftHemOuter.x + 12, leftHemInner.x - 10, leftHemYAt);
  addCuffInnerDepth(rightHemInner.x + 10, rightHemOuter.x - 12, rightHemYAt);

  for (const frac of [0.28, 0.5, 0.72]) {
    const lx = mix(leftHemOuter.x + 12, leftHemInner.x - 10, frac);
    paintSnapSocket(baseOliveFront, W, lx, leftHemYAt(lx) + 2, 4.0, hardwareMask);
    const rx = mix(rightHemInner.x + 10, rightHemOuter.x - 12, frac);
    paintSnapSocket(baseOliveFront, W, rx, rightHemYAt(rx) + 2, 4.0, hardwareMask);
  }

  // Mark existing genuine photographic metallic neck snaps in hardwareMask (excluding top rim & dark rear collar crease)
  for (let y = neckTopY + 8; y <= neckFrontBottomY - 12; y++) {
    for (let x = neckOuterL + 20; x <= neckOuterR - 20; x++) {
      const i = (y * W + x) * 4;
      if (baseOliveFront[i + 3] <= 180) continue;
      const r = baseOliveFront[i], g = baseOliveFront[i + 1], b = baseOliveFront[i + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const lum = (r + g + b) / 3;
      const minLum = y < neckTopY + 28 ? 88 : 58;
      if ((g - b) <= 6 && sat <= 12 && lum >= minLum && lum < 172) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const ny = clamp(y + dy, 0, H - 1);
            const nx = clamp(x + dx, 0, W - 1);
            hardwareMask[ny * W + nx] = 1;
          }
        }
      }
    }
  }
  await savePng(baseOliveFront, W, H, path.join(GARMENTS_DIR, 'base-olive-front.png'));

  // Synthesize Back View (base-olive-back.png): horizontally mirrored 3D Ghost Mannequin olive drape + clean raised rear rib neck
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
  // Raise high back crewneck panel cleanly & cover front inner neck snaps / front deep scoop
  const grainPatch = extractFineMicroGrain(baseOliveFront, W, { x0: 320, x1: 420, y0: 420, y1: 560 });
  for (let x = neckCx - 124; x <= neckCx + 124; x++) {
    const dx = (x - neckCx) / 124;
    if (Math.abs(dx) > 1.0) continue;
    const backRim = neckTopY + 18 * (dx * dx);
    for (let y = Math.floor(backRim); y < 298; y++) {
      const i = (y * W + x) * 4;
      const depth = y - backRim;
      const origA = baseOliveBack[i + 3];
      const inGap = origA < 200 || depth < 64;
      if (!inGap && depth > 84) continue;
      if (origA < 200 && Math.abs(dx) > 0.90 && y > neckTopY + 12) continue;

      const isRib = depth >= 0 && depth < 16;
      const latFade = origA < 200 ? 1 : 1 - smoothstep(0.90, 1.0, Math.abs(dx));
      const vertFade = depth < 64 ? 1 : 1 - smoothstep(64, 84, depth);
      const fade = inGap && origA < 200 ? 1 : latFade * vertFade;
      if (fade <= 0.01) continue;

      const sx = clamp(neckCx + Math.round((x - neckCx) * 0.7), 320, 560);
      const sy = clamp(Math.round(335 + depth * 0.8), 325, 425);
      const si = (sy * W + sx) * 4;
      const [gr, gg, gb] = sampleFineMicroGrain(grainPatch, x, y);
      const ribWave = isRib ? Math.sin((x - neckCx) * 1.1) * 3 - 4 : 0;
      const stitch = Math.abs(depth - 16) < 1.3 ? -9 : 0;
      const tr = clamp(baseOliveFront[si] + gr + ribWave + stitch);
      const tg = clamp(baseOliveFront[si + 1] + gg + ribWave + stitch);
      const tb = clamp(baseOliveFront[si + 2] + gb + ribWave + stitch);
      if (origA < 200) {
        const aa = smoothstep(backRim - 1, backRim + 1.5, y);
        baseOliveBack[i] = tr; baseOliveBack[i + 1] = tg; baseOliveBack[i + 2] = tb;
        baseOliveBack[i + 3] = clamp(aa * 255);
      } else {
        baseOliveBack[i] = clamp(mix(baseOliveBack[i], tr, fade));
        baseOliveBack[i + 1] = clamp(mix(baseOliveBack[i + 1], tg, fade));
        baseOliveBack[i + 2] = clamp(mix(baseOliveBack[i + 2], tb, fade));
      }
    }
  }
  await savePng(baseOliveBack, W, H, path.join(GARMENTS_DIR, 'base-olive-back.png'));

  // Re-dye Base Tee cleanly into Obsidian Black, Off-White Cream, and Washed Charcoal (preserving metallic snap sockets!)
  const reDyeBase = (srcRgba, shadowRgb, highlightRgb, preserveHw = false) => {
    const out = new Uint8ClampedArray(srcRgba.length);
    for (let i = 0; i < srcRgba.length; i += 4) {
      const a = srcRgba[i + 3];
      if (a === 0) continue;
      const pxIdx = i / 4;
      if (preserveHw && hardwareMask[pxIdx]) {
        out[i] = srcRgba[i];
        out[i + 1] = srcRgba[i + 1];
        out[i + 2] = srcRgba[i + 2];
        out[i + 3] = a;
        continue;
      }
      const lum = (0.299 * srcRgba[i] + 0.587 * srcRgba[i + 1] + 0.114 * srcRgba[i + 2]) / 255;
      // Olive photo fabric range: dark inner shadows ~0.07 .. front creases ~0.42
      const t = clampFloat((lum - 0.07) / 0.34, 0, 1);
      out[i] = clamp(mix(shadowRgb[0], highlightRgb[0], t));
      out[i + 1] = clamp(mix(shadowRgb[1], highlightRgb[1], t));
      out[i + 2] = clamp(mix(shadowRgb[2], highlightRgb[2], t));
      out[i + 3] = a;
    }
    return out;
  };

  await savePng(reDyeBase(baseOliveFront, [14, 14, 16], [56, 58, 62], true), W, H, path.join(GARMENTS_DIR, 'base-black-front.png'));
  await savePng(reDyeBase(baseOliveBack, [14, 14, 16], [56, 58, 62], false), W, H, path.join(GARMENTS_DIR, 'base-black-back.png'));
  await savePng(reDyeBase(baseOliveFront, [138, 130, 116], [238, 232, 220], true), W, H, path.join(GARMENTS_DIR, 'base-cream-front.png'));
  await savePng(reDyeBase(baseOliveBack, [138, 130, 116], [238, 232, 220], false), W, H, path.join(GARMENTS_DIR, 'base-cream-back.png'));
  await savePng(reDyeBase(baseOliveFront, [26, 27, 30], [92, 95, 100], true), W, H, path.join(GARMENTS_DIR, 'base-charcoal-front.png'));
  await savePng(reDyeBase(baseOliveBack, [26, 27, 30], [92, 95, 100], false), W, H, path.join(GARMENTS_DIR, 'base-charcoal-back.png'));

  // Extract BLACK YAKUZA SLEEVES ONLY (strictly below & tucked inside base.short_sleeve_hem!)
  const yakuzaOverlay = new Uint8ClampedArray(fullArr.length);
  for (let y = 580; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (fullArr[i + 3] === 0) continue;
      const isLeft = x < torsoLeftX;
      const isRight = x > torsoRightX;
      if (!isLeft && !isRight) continue;
      const hemY = isLeft ? leftHemYAt(x) : rightHemYAt(x);
      if (y < hemY - 26) continue;
      // Narrow top entrance slightly inward behind tee sleeve opening so zero stray shoulder pixels show
      const dist = y - hemY;
      // Add smooth top occlusion shadow under tee short-sleeve hem
      const topAO = dist < 0 ? 0.48 : 0.56 + 0.44 * smoothstep(0, 38, dist);
      yakuzaOverlay[i] = clamp(fullArr[i] * topAO);
      yakuzaOverlay[i + 1] = clamp(fullArr[i + 1] * topAO);
      yakuzaOverlay[i + 2] = clamp(fullArr[i + 2] * topAO);
      yakuzaOverlay[i + 3] = fullArr[i + 3];
    }
  }
  await savePng(yakuzaOverlay, W, H, path.join(MOD_DIR, 'sleeve-yakuza.png'));

  // Build crisp centered standalone card for Yakuza half-sleeves cleanly BELOW olive short cuffs (y = 668..1045)
  {
    const trimSleeveTop = async (cropBox, dir) => {
      const { data, info } = await sharp(Buffer.from(yakuzaOverlay), { raw: { width: W, height: H, channels: 4 } })
        .extract(cropBox)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const arr = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
      const cw = info.width, ch = info.height;
      // Clip cleanly below any top green cuff leftovers & sculpt rounded circular opening lip
      for (let y = 0; y < 60; y++) {
        for (let x = 0; x < cw; x++) {
          const i = (y * cw + x) * 4;
          const u = x / cw;
          const uArch = dir > 0 ? u : 1 - u;
          const rimY = mix(22, 40, Math.pow(uArch, 0.72));
          if (y < rimY || (arr[i + 1] - arr[i + 2] > 4 && y < 58)) {
            arr[i + 3] = 0;
          } else if (y < rimY + 14 && arr[i + 3] > 60) {
            // Subtle folded black binding seam along top cuff lip
            arr[i] = clamp(arr[i] * 0.68 + 10);
            arr[i + 1] = clamp(arr[i + 1] * 0.68 + 10);
            arr[i + 2] = clamp(arr[i + 2] * 0.68 + 12);
          }
        }
      }
      // Remove any stray pixels right at edge near torso seam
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

    const leftCrop = await trimSleeveTop({ left: 62, top: 642, width: 152, height: 398 }, 1);
    const rightCrop = await trimSleeveTop({ left: 686, top: 642, width: 152, height: 398 }, -1);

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
  console.log('✓ Phase 3A: Base Tee (4 colorways F/B + neck/cuff snap ports) & Yakuza Half-Sleeves ready');
  return geometry;
}

/**
 * PHASE 3.2: Cream Flame Half-Sleeves & Plain/Polos Cream, Black, Olive Variants
 */
async function buildFlameAndPlainSleeves(geom) {
  const { rgba: sheetRgba, w: sw, h: sh } = await loadRaw(path.join(REF_DIR, 'v1-olive-base-flame-sheet.jpg'));

  // Extract standalone left & right Flame sleeves from right half of v1-olive-base-flame-sheet.jpg (1024x686)
  // Require strict neutral grey background so sunlit cream highlights (r - b >= 4) stay 100% solid opaque!
  const extractOneFlameArm = async (box) => {
    const raw = await sharp(Buffer.from(sheetRgba), { raw: { width: sw, height: sh, channels: 4 } })
      .extract(box)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const arr = new Uint8ClampedArray(raw.data.buffer, raw.data.byteOffset, raw.data.byteLength);
    keyStudioBackdrop(arr, raw.info.width, raw.info.height, [223, 223, 221], 11, [], 10, {
      maxWarmDiff: 3,
      maxSat: 8,
      borderPasses: 1,
    });
    cleanEdgeDustAndIslands(arr, raw.info.width, raw.info.height, 34, 4000);
    return { arr, w: raw.info.width, h: raw.info.height };
  };

  const leftFlame = await extractOneFlameArm({ left: 556, top: 248, width: 152, height: 374 });
  const rightFlame = await extractOneFlameArm({ left: 830, top: 248, width: 152, height: 374 });

  // Clean ALL black tribal flame strokes using 2D harmonic inpainting -> yields pure 3D Ghost Mannequin POLOS arm!
  const eraseFlameGraphicToPlain = (srcObj, isLeftArm, grainBox) => {
    const { arr, w, h } = srcObj;
    const out = new Uint8ClampedArray(arr);
    const bin = new Uint8Array(w * h);
    for (let y = 55; y < 326; y++) {
      for (let x = 2; x < w - 2; x++) {
        const i = (y * w + x) * 4;
        if (out[i + 3] < 40) continue;
        const r = out[i], g = out[i + 1], b = out[i + 2];
        const lum = (r + g + b) / 3;
        const inPrintStrip = isLeftArm ? x < w * 0.62 : x > w * 0.38;
        if (lum < 152 || (inPrintStrip && lum < 176 && r - b < 6)) bin[y * w + x] = 1;
      }
    }
    const mask = buildFeatheredMask(bin, w, h, 5, 4);
    const grain = extractFineMicroGrain(out, w, grainBox);
    inpaintHarmonic2D(
      out,
      w,
      h,
      mask,
      { x0: 2, x1: w - 3, y0: 48, y1: 332 },
      grain,
      (r, g, b) => (r + g + b) / 3 < 158
    );
    return { arr: out, w, h };
  };

  const leftPlain = eraseFlameGraphicToPlain(leftFlame, true, { x0: 76, x1: 118, y0: 95, y1: 215 });
  const rightPlain = eraseFlameGraphicToPlain(rightFlame, false, { x0: 32, x1: 74, y0: 95, y1: 215 });

  // Smoothly tint Polos cream arm preserving full photographic cotton tonal range & metallic top snap studs!
  const tintPlainArm = (srcObj, shadowRgb, highlightRgb) => {
    const { arr, w, h } = srcObj;
    const out = new Uint8ClampedArray(arr.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const a = arr[i + 3];
        if (a < 28) continue;
        const r = arr[i], g = arr[i + 1], b = arr[i + 2];
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        const isSnapStud = y < 58 && sat < 9 && r > 74 && r < 168;
        if (isSnapStud) {
          out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a;
          continue;
        }
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const t = clampFloat((lum - 0.24) / 0.66, 0, 1);
        out[i] = clamp(mix(shadowRgb[0], highlightRgb[0], t));
        out[i + 1] = clamp(mix(shadowRgb[1], highlightRgb[1], t));
        out[i + 2] = clamp(mix(shadowRgb[2], highlightRgb[2], t));
        out[i + 3] = a;
      }
    }
    return { arr: out, w, h };
  };

  const variants = [
    { key: 'flame', L: leftFlame, R: rightFlame },
    { key: 'plain-cream', L: leftPlain, R: rightPlain },
    {
      key: 'plain-black',
      L: tintPlainArm(leftPlain, [18, 19, 22], [68, 70, 76]),
      R: tintPlainArm(rightPlain, [18, 19, 22], [68, 70, 76]),
    },
    {
      key: 'plain-olive',
      L: tintPlainArm(leftPlain, [38, 42, 30], [98, 102, 80]),
      R: tintPlainArm(rightPlain, [38, 42, 30], [98, 102, 80]),
    },
  ];

  // Anchor coordinates aligning each half-length forearm strictly UNDER base.short_sleeve_hem
  const { leftHemOuter, leftHemInner, rightHemInner, rightHemOuter, torsoLeftX, torsoRightX } = geom;
  const leftHemYAt = (x) =>
    mix(leftHemOuter.y, leftHemInner.y, clampFloat((x - leftHemOuter.x) / (leftHemInner.x - leftHemOuter.x), 0, 1));
  const rightHemYAt = (x) =>
    mix(rightHemInner.y, rightHemOuter.y, clampFloat((x - rightHemInner.x) / (rightHemOuter.x - rightHemInner.x), 0, 1));

  for (const v of variants) {
    // 1. Standalone centered Catalog Card (-card.png) showing circular cuff & snap ports clearly
    const cardL = await sharp(Buffer.from(v.L.arr), { raw: { width: v.L.w, height: v.L.h, channels: 4 } })
      .resize(296, 728, { kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();
    const cardR = await sharp(Buffer.from(v.R.arr), { raw: { width: v.R.w, height: v.R.h, channels: 4 } })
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
      .toFile(path.join(MOD_DIR, `sleeve-${v.key}-card.png`));

    // 2. Fitted Simulator Overlay anchored cleanly UNDER base.short_sleeve_hem (width ~148px vs ~163px short cuff!)
    // Crop below open circular top rim slightly + place top at y = 582..1020 tucked cleanly behind Base Tee!
    const fitL = await sharp(Buffer.from(v.L.arr), { raw: { width: v.L.w, height: v.L.h, channels: 4 } })
      .extract({ left: 4, top: 32, width: v.L.w - 8, height: v.L.h - 36 })
      .rotate(-4, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .resize(168, 424, { kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();
    const fitR = await sharp(Buffer.from(v.R.arr), { raw: { width: v.R.w, height: v.R.h, channels: 4 } })
      .extract({ left: 4, top: 32, width: v.R.w - 8, height: v.R.h - 36 })
      .rotate(4, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .resize(168, 424, { kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();

    const compBuf = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: fitL, left: leftHemOuter.x + 28, top: leftHemOuter.y - 24 },
        { input: fitR, left: rightHemInner.x - 16, top: rightHemOuter.y - 24 },
      ])
      .ensureAlpha()
      .raw()
      .toBuffer();
    const ov = new Uint8ClampedArray(compBuf.buffer, compBuf.byteOffset, compBuf.byteLength);

    // Enforce Anchor Contract: stay outside torso & below cuff - 20px, plus soft cast occlusion shadow!
    for (let y = 580; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (ov[i + 3] === 0) continue;
        const isLeft = x < 450;
        if (x > torsoLeftX - 4 && x < torsoRightX + 4) {
          ov[i + 3] = 0;
          continue;
        }
        const hemY = isLeft ? leftHemYAt(x) : rightHemYAt(x);
        if (y < hemY - 22) {
          ov[i + 3] = 0;
          continue;
        }
        const dist = y - hemY;
        const topAO = dist < 0 ? 0.46 : 0.54 + 0.46 * smoothstep(0, 38, dist);
        ov[i] = clamp(ov[i] * topAO);
        ov[i + 1] = clamp(ov[i + 1] * topAO);
        ov[i + 2] = clamp(ov[i + 2] * topAO);
      }
    }
    await savePng(ov, W, H, path.join(MOD_DIR, `sleeve-${v.key}.png`));
  }

  console.log('✓ Phase 3B: Cream Flame + Polos Cream / Black / Olive Half-Sleeves ready');
}

/**
 * PHASE 3.3: Detachable Hood & Shirt Collar (cream + black) aligned strictly to base-geometry.json
 */
async function buildNeckModules(geom) {
  const { neckCx, neckTopY, neckFrontBottomY, neckOuterL, neckOuterR } = geom;
  const neckW = neckOuterR - neckOuterL; // ~ 259

  // Clean uniform Obsidian Black dyeing preserving real photographic gunmetal snaps inside preserveZones!
  const dyeModuleToBlack = (rgba, w, h, preserveZones = []) => {
    const out = new Uint8ClampedArray(rgba.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const a = rgba[i + 3];
        if (a < 28) continue;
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
              if (dist <= zr) {
                bestW = Math.max(bestW, 1 - smoothstep(zr * 0.55, zr, dist));
              }
            }
            if (bestW > 0) {
              const mr = clamp(r * 0.72);
              const mg = clamp(g * 0.72);
              const mb = clamp(b * 0.74);
              dr = clamp(mix(dr, mr, bestW));
              dg = clamp(mix(dg, mg, bestW));
              db = clamp(mix(db, mb, bestW));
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

  // --- A. DETACHABLE HOOD (Cream & Black) ---
  {
    const { rgba: hRaw, w: hw, h: hh } = await loadRaw(path.join(REF_DIR, 'hood-cream-src.png'));
    keyStudioBackdrop(hRaw, hw, hh, [226, 226, 228], 17, [], 16, {
      maxWarmDiff: 5,
      maxSat: 12,
      borderPasses: 2,
    });
    cleanEdgeDustAndIslands(hRaw, hw, hh, 30, 180);

    const hoodCropW = 630, hoodCropH = 784;
    const targetHoodW = Math.round(neckW + 46); // ~305 fills shoulder width cleanly!
    const targetHoodH = Math.round(hoodCropH * (targetHoodW / hoodCropW)); // ~380
    const hoodLeft = Math.round(neckCx - targetHoodW * 0.49);
    const hoodTop = Math.round(neckTopY - targetHoodH * 0.56); // Bottom sits naturally tucked down behind front rib (~250)!

    const fitHoodPng = await sharp(Buffer.from(hRaw), { raw: { width: hw, height: hh, channels: 4 } })
      .extract({ left: 126, top: 104, width: hoodCropW, height: hoodCropH })
      .resize(targetHoodW, targetHoodH, { kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();

    const placedHoodRaw = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: fitHoodPng, left: hoodLeft, top: hoodTop }])
      .ensureAlpha()
      .raw()
      .toBuffer();
    const hoodFull = new Uint8ClampedArray(placedHoodRaw.buffer, placedHoodRaw.byteOffset, placedHoodRaw.byteLength);

    // Anchor Contract: Upper dome sits behind shoulders (z-10); crossed throat tucks cleanly INTO neck bowl (z-40)
    // leaving bottom ~28px of Base Tee's front crew neck rib overlapping cleanly IN FRONT of the hood!
    const hoodCreamBack = new Uint8ClampedArray(hoodFull);
    const frontRibInnerLipY = (x) => {
      const dx = (x - neckCx) / 114;
      return neckTopY + 12 + 44 * (1 - dx * dx);
    };
    for (let y = 0; y < 400; y++) {
      for (let x = 250; x < 650; x++) {
        const i = (y * W + x) * 4;
        if (hoodCreamBack[i + 3] === 0) continue;
        if (y > frontRibInnerLipY(x) + 18) {
          hoodCreamBack[i + 3] = 0;
        } else if (y > frontRibInnerLipY(x) + 8) {
          hoodCreamBack[i + 3] = clamp(hoodCreamBack[i + 3] * ((frontRibInnerLipY(x) + 18 - y) / 10));
        }
      }
    }

    const hoodCreamFront = new Uint8ClampedArray(W * H * 4);
    for (let y = Math.max(0, neckTopY - 12); y < 275; y++) {
      for (let x = neckCx - 110; x <= neckCx + 110; x++) {
        const i = (y * W + x) * 4;
        if (hoodFull[i + 3] < 40) continue;
        const dx = (x - neckCx) / 110;
        const bowlBottom = frontRibInnerLipY(x);
        const bowlTop = neckTopY - 8 + 10 * (dx * dx);
        if (y >= bowlTop && y <= bowlBottom) {
          const fadeBot = 1 - smoothstep(bowlBottom - 5, bowlBottom, y);
          // Subtle inner rib occlusion shadow right above Base Tee front crewneck lip
          const lipShadow = mix(0.82, 0.96, 1 - smoothstep(bowlBottom - 16, bowlBottom, y));
          hoodCreamFront[i] = clamp(hoodFull[i] * lipShadow);
          hoodCreamFront[i + 1] = clamp(hoodFull[i + 1] * lipShadow);
          hoodCreamFront[i + 2] = clamp(hoodFull[i + 2] * lipShadow);
          hoodCreamFront[i + 3] = clamp(hoodFull[i + 3] * fadeBot);
        }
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

    // Exact photographic snap centroids in hood-cream-src.png mapped onto 620x765 card (contain scaling)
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
    const hoodCardPreserveZones = hoodRawSnaps.map(([sx, sy]) => [
      140 + hCardDx + (sx - 118) * hCardS,
      215 + hCardDy + (sy - 96) * hCardS,
      22,
    ]);

    await savePng(hoodCreamBack, W, H, path.join(MOD_DIR, 'hood-cream-back.png'));
    await savePng(hoodCreamFront, W, H, path.join(MOD_DIR, 'hood-cream-front.png'));
    await savePng(hoodCreamCard, W, H, path.join(MOD_DIR, 'hood-cream-card.png'));

    await savePng(dyeModuleToBlack(hoodCreamBack, W, H), W, H, path.join(MOD_DIR, 'hood-black-back.png'));
    await savePng(dyeModuleToBlack(hoodCreamFront, W, H), W, H, path.join(MOD_DIR, 'hood-black-front.png'));
    await savePng(dyeModuleToBlack(hoodCreamCard, W, H, hoodCardPreserveZones), W, H, path.join(MOD_DIR, 'hood-black-card.png'));
  }

  // --- B. DETACHABLE KERAH (Cream & Black) ---
  {
    const { rgba: cRaw, w: cw, h: ch } = await loadRaw(path.join(REF_DIR, 'collar-cream-src.png'));
    keyStudioBackdrop(cRaw, cw, ch, [230, 230, 228], 17, [], 16, {
      maxWarmDiff: 5,
      maxSat: 12,
      borderPasses: 2,
    });
    cleanEdgeDustAndIslands(cRaw, cw, ch, 30, 180);

    const targetColW = Math.round(neckW + 52); // ~311 hugs outer collar width seamlessly!
    const targetColH = Math.round(608 * (targetColW / 722)); // ~262
    const colLeft = Math.round(neckCx - targetColW * 0.506);
    const colTop = Math.round(neckTopY - targetColH * 0.12);

    const fitCollarRawBuf = await sharp(Buffer.from(cRaw), { raw: { width: cw, height: ch, channels: 4 } })
      .extract({ left: 151, top: 207, width: 722, height: 608 })
      .resize(targetColW, targetColH, { kernel: sharp.kernel.lanczos3 })
      .ensureAlpha()
      .raw()
      .toBuffer();
    const fitCollarArr = new Uint8ClampedArray(fitCollarRawBuf.buffer, fitCollarRawBuf.byteOffset, fitCollarRawBuf.byteLength);
    const fitCollarPng = await sharp(Buffer.from(fitCollarArr), { raw: { width: targetColW, height: targetColH, channels: 4 } })
      .png()
      .toBuffer();

    // Exact photographic snap centroids in collar-cream-src.png (inner collar stand + tip snaps)
    const collarRawSnaps = [
      [290, 347],
      [433, 313],
      [599, 314],
      [743, 352],
      [257, 741],
      [762, 743],
    ];
    const collarOverlayZones = collarRawSnaps.map(([sx, sy]) => [
      (sx - 151) * (targetColW / 722),
      (sy - 207) * (targetColH / 608),
      18 * (targetColW / 722),
    ]);
    const dyedCollarArr = dyeModuleToBlack(fitCollarArr, targetColW, targetColH, collarOverlayZones);
    const dyedFitCollarPng = await sharp(Buffer.from(dyedCollarArr), { raw: { width: targetColW, height: targetColH, channels: 4 } })
      .png()
      .toBuffer();

    const dropShadowSvg = Buffer.from(`
      <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="cs" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <path d="M ${colLeft + 20} ${colTop + Math.round(targetColH * 0.58)} L ${colLeft + Math.round(targetColW * 0.22)} ${colTop + targetColH - 6} L ${neckCx} ${colTop + Math.round(targetColH * 0.65)} L ${colLeft + Math.round(targetColW * 0.78)} ${colTop + targetColH - 6} L ${colLeft + targetColW - 20} ${colTop + Math.round(targetColH * 0.58)}" fill="none" stroke="rgba(0,0,0,0.34)" stroke-width="8" filter="url(#cs)" />
      </svg>
    `);

    const collarComposed = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: dropShadowSvg, left: 0, top: 0 },
        { input: fitCollarPng, left: colLeft, top: colTop },
      ])
      .ensureAlpha()
      .raw()
      .toBuffer();
    const collarCreamFront = new Uint8ClampedArray(collarComposed.buffer, collarComposed.byteOffset, collarComposed.byteLength);

    // Dye collar BEFORE compositing soft dropShadowSvg so translucent drop shadow stays clean shadow gray!
    const collarBlackComposed = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: dropShadowSvg, left: 0, top: 0 },
        { input: dyedFitCollarPng, left: colLeft, top: colTop },
      ])
      .ensureAlpha()
      .raw()
      .toBuffer();
    const collarBlackFront = new Uint8ClampedArray(collarBlackComposed.buffer, collarBlackComposed.byteOffset, collarBlackComposed.byteLength);

    const cardColPng = await sharp(Buffer.from(cRaw), { raw: { width: cw, height: ch, channels: 4 } })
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

    await savePng(collarCreamFront, W, H, path.join(MOD_DIR, 'collar-cream.png'));
    await savePng(collarCreamCard, W, H, path.join(MOD_DIR, 'collar-cream-card.png'));

    await savePng(collarBlackFront, W, H, path.join(MOD_DIR, 'collar-black.png'));
    await savePng(dyeModuleToBlack(collarCreamCard, W, H, collarCardZones), W, H, path.join(MOD_DIR, 'collar-black-card.png'));
  }

  console.log('✓ Phase 3C: Detachable Hood & Kerah (Cream & Black + Cards) aligned & ready');
}

/**
 * PHASE 3.4: Render comprehensive Visual QC Sheet (`raw-assets/qc-plugfit-v2.png`)
 */
async function buildPlugFitQC() {
  const cellW = 240;
  const cellH = 320;
  const pad = 16;

  const row0 = [
    'base-olive-front.png',
    'base-olive-back.png',
    'base-black-front.png',
    'base-cream-front.png',
    'base-charcoal-front.png',
    'base-charcoal-back.png',
  ].map((f) => ({ label: f.replace('.png', ''), file: path.join(GARMENTS_DIR, f) }));

  const row1 = [
    'sleeve-yakuza-card.png',
    'sleeve-flame-card.png',
    'sleeve-plain-cream-card.png',
    'sleeve-plain-black-card.png',
    'sleeve-plain-olive-card.png',
    'hood-cream-card.png',
  ].map((f) => ({ label: f.replace('-card.png', ''), file: path.join(MOD_DIR, f) }));

  const row2 = [
    'hood-black-card.png',
    'collar-cream-card.png',
    'collar-black-card.png',
  ].map((f) => ({ label: f.replace('-card.png', ''), file: path.join(MOD_DIR, f) }));

  const combos = [
    {
      label: 'Olive + Yakuza (No Neck)',
      base: 'base-olive-front.png',
      sleeve: 'sleeve-yakuza.png',
      backHead: null,
      frontHead: null,
    },
    {
      label: 'Olive + Flame + Hood Cream',
      base: 'base-olive-front.png',
      sleeve: 'sleeve-flame.png',
      backHead: 'hood-cream-back.png',
      frontHead: 'hood-cream-front.png',
    },
    {
      label: 'Olive + Flame + Kerah Cream',
      base: 'base-olive-front.png',
      sleeve: 'sleeve-flame.png',
      backHead: null,
      frontHead: 'collar-cream.png',
    },
    {
      label: 'Black + Yakuza + Hood Black',
      base: 'base-black-front.png',
      sleeve: 'sleeve-yakuza.png',
      backHead: 'hood-black-back.png',
      frontHead: 'hood-black-front.png',
    },
    {
      label: 'Cream + Plain Black + Kerah Black',
      base: 'base-cream-front.png',
      sleeve: 'sleeve-plain-black.png',
      backHead: null,
      frontHead: 'collar-black.png',
    },
    {
      label: 'Charcoal + Plain Olive + Hood Cream',
      base: 'base-charcoal-front.png',
      sleeve: 'sleeve-plain-olive.png',
      backHead: 'hood-cream-back.png',
      frontHead: 'hood-cream-front.png',
    },
  ];

  const cols = 6;
  const rows = 4;
  const totalW = cols * (cellW + pad) + pad;
  const totalH = rows * (cellH + pad) + pad;
  const comps = [];

  const addGridItem = async (file, label, r, c) => {
    const x = pad + c * (cellW + pad);
    const y = pad + r * (cellH + pad);
    const bg = Buffer.from(
      `<svg width="${cellW}" height="${cellH}"><rect width="${cellW}" height="${cellH}" fill="#ECECEB" /><rect y="${cellH - 22}" width="${cellW}" height="22" fill="#111" /><text x="${cellW / 2}" y="${cellH - 7}" text-anchor="middle" fill="#6BE600" font-family="monospace" font-size="9.5">${label}</text></svg>`
    );
    const thumb = await sharp(file)
      .resize(cellW, cellH - 22, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    comps.push({ input: bg, left: x, top: y });
    comps.push({ input: thumb, left: x, top: y });
  };

  for (let i = 0; i < row0.length; i++) await addGridItem(row0[i].file, row0[i].label, 0, i);
  for (let i = 0; i < row1.length; i++) await addGridItem(row1[i].file, row1[i].label, 1, i);
  for (let i = 0; i < row2.length; i++) await addGridItem(row2[i].file, row2[i].label, 2, i);

  for (let i = 0; i < combos.length; i++) {
    const x = pad + i * (cellW + pad);
    const y = pad + 3 * (cellH + pad);
    const layers = [];
    if (combos[i].backHead) layers.push({ input: path.join(MOD_DIR, combos[i].backHead), left: 0, top: 0 });
    if (combos[i].sleeve) layers.push({ input: path.join(MOD_DIR, combos[i].sleeve), left: 0, top: 0 });
    layers.push({ input: path.join(GARMENTS_DIR, combos[i].base), left: 0, top: 0 });
    if (combos[i].frontHead) layers.push({ input: path.join(MOD_DIR, combos[i].frontHead), left: 0, top: 0 });

    const comboMerged = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 236, g: 236, b: 235, alpha: 1 } },
    })
      .composite(layers)
      .png()
      .toBuffer();

    const thumb = await sharp(comboMerged)
      .resize(cellW, cellH - 22, { fit: 'contain', background: { r: 236, g: 236, b: 235, alpha: 1 } })
      .png()
      .toBuffer();
    const labelSvg = Buffer.from(
      `<svg width="${cellW}" height="22"><rect width="${cellW}" height="22" fill="#111" /><text x="${cellW / 2}" y="14" text-anchor="middle" fill="#fff" font-family="monospace" font-size="8.5">${combos[i].label}</text></svg>`
    );
    comps.push({ input: thumb, left: x, top: y });
    comps.push({ input: labelSvg, left: x, top: y + cellH - 22 });
  }

  await sharp({
    create: { width: totalW, height: totalH, channels: 4, background: { r: 24, g: 24, b: 26, alpha: 1 } },
  })
    .composite(comps)
    .png()
    .toFile(path.join(RAW_DIR, 'qc-plugfit-v2.png'));

  console.log('✓ Generated QC sheet -> raw-assets/qc-plugfit-v2.png');
}

async function main() {
  // Wipe all legacy garment & modular PNGs cleanly so zero legacy clutter remains
  await fs.mkdir(GARMENTS_DIR, { recursive: true });
  await fs.mkdir(MOD_DIR, { recursive: true });
  for (const dir of [GARMENTS_DIR, MOD_DIR]) {
    const existing = await fs.readdir(dir);
    for (const f of existing) {
      if (f.endsWith('.png')) await fs.unlink(path.join(dir, f));
    }
  }

  const geom = await buildBaseAndYakuza();
  await buildFlameAndPlainSleeves(geom);
  await buildNeckModules(geom);
  await buildPlugFitQC();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
