import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, 'public', 'garments');
const RAW_DIR = path.join(ROOT_DIR, 'raw-assets');

const W = 900;
const H = 1200;
const SW = 480;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo = 0, hi = 255) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function makeNoise2D(seed = 1337, grid = 128) {
  const rng = mulberry32(seed);
  const table = new Float32Array(grid * grid);
  for (let i = 0; i < table.length; i++) table[i] = rng();
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % grid) + grid) % grid;
    const x1 = (x0 + 1) % grid;
    const y0 = ((yi % grid) + grid) % grid;
    const y1 = (y0 + 1) % grid;
    const n00 = table[y0 * grid + x0];
    const n10 = table[y0 * grid + x1];
    const n01 = table[y1 * grid + x0];
    const n11 = table[y1 * grid + x1];
    return mix(mix(n00, n10, u), mix(n01, n11, u), v);
  };
}

const noiseA = makeNoise2D(4201, 128);
const noiseB = makeNoise2D(9187, 128);

function fbm(x, y) {
  return (
    noiseA(x, y) * 0.58 +
    noiseB(x * 2.11 + 17.3, y * 2.11 + 8.7) * 0.28 +
    noiseA(x * 4.37 + 31.1, y * 4.37 + 44.2) * 0.14
  );
}

async function svgToRGBA(svg, width, height) {
  const { data } = await sharp(Buffer.from(svg))
    .resize(width, height)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
}

async function extractRealPhotoAssets() {
  const tankBuf = await sharp(path.join(OUT_DIR, 'distressed-tank-black-front.png'))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const shirtBuf = await sharp(path.join(OUT_DIR, 'ls-shirt-white-front.png'))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const tankData = new Uint8ClampedArray(tankBuf.data.buffer, tankBuf.data.byteOffset, tankBuf.data.byteLength);
  const shirtData = new Uint8ClampedArray(shirtBuf.data.buffer, shirtBuf.data.byteOffset, shirtBuf.data.byteLength);

  // Extract real walnut wooden hanger + matte silver hook
  const hangerRgba = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < 370; y++) {
    for (let x = 130; x < 770; x++) {
      const idx = (y * W + x) * 4;
      const r = tankData[idx];
      const g = tankData[idx + 1];
      const b = tankData[idx + 2];
      const a = tankData[idx + 3];
      if (a < 20) continue;

      const isHook = y < 120;
      const isWarmWoodTop =
        y >= 118 &&
        y <= 245 &&
        x >= 270 &&
        x <= 630 &&
        (r - b > 10 || (r > 65 && r > g && g > b));
      const isWoodTip = y >= 285 && y <= 355 && (x < 175 || x > 725) && r - b > 8;

      if (isHook || isWarmWoodTop || isWoodTip) {
        hangerRgba[idx] = r;
        hangerRgba[idx + 1] = g;
        hangerRgba[idx + 2] = b;
        hangerRgba[idx + 3] = a;
      }
    }
  }

  // Extract fine high-pass fabric micro-grain (subtle tactile fiber texture, zero macro blotches)
  const patchSize = 192;
  const extractHighPass = (srcData, sx0, sy0, gain) => {
    const outGrain = new Float32Array(patchSize * patchSize);
    const luma = new Float32Array(patchSize * patchSize);
    for (let py = 0; py < patchSize; py++) {
      for (let px = 0; px < patchSize; px++) {
        const i = ((sy0 + py) * W + (sx0 + px)) * 4;
        luma[py * patchSize + px] =
          (0.299 * srcData[i] + 0.587 * srcData[i + 1] + 0.114 * srcData[i + 2]) / 255;
      }
    }
    for (let py = 0; py < patchSize; py++) {
      for (let px = 0; px < patchSize; px++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const yy = Math.max(0, Math.min(patchSize - 1, py + dy));
          for (let dx = -2; dx <= 2; dx++) {
            const xx = Math.max(0, Math.min(patchSize - 1, px + dx));
            sum += luma[yy * patchSize + xx];
            cnt++;
          }
        }
        outGrain[py * patchSize + px] = (luma[py * patchSize + px] - sum / cnt) * gain;
      }
    }
    return outGrain;
  };

  const cottonGrain = extractHighPass(tankData, 350, 690, 1.15);
  const poplinGrain = extractHighPass(shirtData, 240, 660, 1.0);

  return { tankData, shirtData, hangerRgba, cottonGrain, poplinGrain, patchSize };
}

function sampleMirroredPatch(patch, size, x, y) {
  const period = size * 2;
  let mx = ((x % period) + period) % period;
  let my = ((y % period) + period) % period;
  if (mx >= size) mx = period - 1 - mx;
  if (my >= size) my = period - 1 - my;
  return patch[my * size + mx];
}

/**
 * Photo-derived variants from the 2 real studio photographs
 */
async function generatePhotoDerivedVariants(real) {
  const { tankData, shirtData } = real;

  // 1. distressed-tank-bone-front.png
  const boneFront = new Uint8ClampedArray(tankData.length);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const r = tankData[i];
      const g = tankData[i + 1];
      const b = tankData[i + 2];
      const a = tankData[i + 3];
      if (a === 0) continue;

      const isHook = y < 120;
      const isWoodInsideCollar =
        y >= 118 &&
        y <= 240 &&
        x >= 275 &&
        x <= 625 &&
        (r - b > 10 || (r > 60 && r > g));
      const isWoodTip = y >= 285 && y <= 355 && (x < 178 || x > 720) && r - b > 8;

      if (isHook || isWoodInsideCollar || isWoodTip) {
        boneFront[i] = r;
        boneFront[i + 1] = g;
        boneFront[i + 2] = b;
        boneFront[i + 3] = a;
        continue;
      }

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const printBlend = smoothstep(0.42, 0.62, lum);
      const shade = Math.max(0, Math.min(1, (lum - 0.06) / 0.30));
      const boneR = mix(154, 224, shade);
      const boneG = mix(142, 213, shade);
      const boneB = mix(124, 194, shade);

      const printR = mix(228, 248, (lum - 0.45) / 0.55);
      const printG = mix(225, 246, (lum - 0.45) / 0.55);
      const printB = mix(218, 238, (lum - 0.45) / 0.55);

      boneFront[i] = clamp(mix(boneR, printR, printBlend));
      boneFront[i + 1] = clamp(mix(boneG, printG, printBlend));
      boneFront[i + 2] = clamp(mix(boneB, printB, printBlend));
      boneFront[i + 3] = a;
    }
  }
  await sharp(Buffer.from(boneFront), { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, 'distressed-tank-bone-front.png'));

  // 2. distressed-tank-black-back.png & bone-back.png (seamless reflected Y sampling — zero seam line!)
  const backStampRgba = await svgToRGBA(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <g opacity="0.78">
        <text x="450" y="312" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="38" letter-spacing="4" fill="#DCD9D0">01</text>
        <text x="450" y="334" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="11" letter-spacing="4.5" fill="#CFCBC2">PLUGFIT ARCHIVE</text>
      </g>
    </svg>`,
    W,
    H
  );

  const tankBack = new Uint8ClampedArray(tankData);
  for (let y = 178; y < 650; y++) {
    for (let x = 180; x < 720; x++) {
      const i = (y * W + x) * 4;
      const dx = (x - 450) / 128;
      const backNeckTop = 182 + 26 * (1 - dx * dx);
      if (Math.abs(dx) < 1.0 && y >= backNeckTop && y <= 295) {
        const origA = tankData[i + 3];
        const origR = tankData[i],
          origB = tankData[i + 2];
        const isHollowOrWood = origA < 200 || (y < 238 && origR - origB > 10);
        if (isHollowOrWood || y > 220) {
          const isRibRim = y < backNeckTop + 20;
          const sx = Math.min(540, Math.max(360, x));
          const sy = isRibRim ? 236 + ((y - Math.floor(backNeckTop)) % 14) : 700 + (y - 180);
          const si = (sy * W + sx) * 4;
          const ribShade = isRibRim ? Math.sin(x * 1.15) * 4 - 4 : 0;
          tankBack[i] = clamp(tankData[si] + ribShade);
          tankBack[i + 1] = clamp(tankData[si + 1] + ribShade);
          tankBack[i + 2] = clamp(tankData[si + 2] + ribShade);
          tankBack[i + 3] = 255;
        }
      }

      // Seamlessly reflect lower clean torso cotton upward across y:365..635 (zero modulo seam!)
      if (tankBack[i + 3] > 20 && y >= 365 && y <= 635 && x >= 225 && x <= 675) {
        const fx = smoothstep(225, 285, x) * (1 - smoothstep(615, 675, x));
        const fy = smoothstep(365, 415, y) * (1 - smoothstep(585, 635, y));
        const mask = fx * fy;
        if (mask > 0.01) {
          const origLum = (tankData[i] + tankData[i + 1] + tankData[i + 2]) / 3;
          if (origLum < 16) continue;
          const sy = Math.min(960, Math.max(660, 1280 - y));
          const sx = Math.min(620, Math.max(270, x));
          const si = (sy * W + sx) * 4;
          tankBack[i] = clamp(mix(tankBack[i], tankData[si], mask));
          tankBack[i + 1] = clamp(mix(tankBack[i + 1], tankData[si + 1], mask));
          tankBack[i + 2] = clamp(mix(tankBack[i + 2], tankData[si + 2], mask));
        }
      }
    }
  }

  for (let i = 0; i < W * H * 4; i += 4) {
    const sa = backStampRgba[i + 3] / 255;
    if (sa > 0.01 && tankBack[i + 3] > 200) {
      tankBack[i] = clamp(mix(tankBack[i], backStampRgba[i], sa * 0.85));
      tankBack[i + 1] = clamp(mix(tankBack[i + 1], backStampRgba[i + 1], sa * 0.85));
      tankBack[i + 2] = clamp(mix(tankBack[i + 2], backStampRgba[i + 2], sa * 0.85));
    }
  }

  await sharp(Buffer.from(tankBack), { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, 'distressed-tank-black-back.png'));

  const boneBack = new Uint8ClampedArray(tankBack.length);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const r = tankBack[i],
        g = tankBack[i + 1],
        b = tankBack[i + 2],
        a = tankBack[i + 3];
      if (a === 0) continue;
      const isHook = y < 120;
      const isWoodTop = y >= 118 && y <= 198 && x >= 310 && x <= 590 && r - b > 10;
      const isWoodTip = y >= 285 && y <= 355 && (x < 178 || x > 720) && r - b > 8;
      if (isHook || isWoodTop || isWoodTip) {
        boneBack[i] = r;
        boneBack[i + 1] = g;
        boneBack[i + 2] = b;
        boneBack[i + 3] = a;
        continue;
      }
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const printBlend = smoothstep(0.42, 0.62, lum);
      const shade = Math.max(0, Math.min(1, (lum - 0.06) / 0.30));
      boneBack[i] = clamp(mix(mix(154, 224, shade), 240, printBlend));
      boneBack[i + 1] = clamp(mix(mix(142, 213, shade), 236, printBlend));
      boneBack[i + 2] = clamp(mix(mix(124, 194, shade), 228, printBlend));
      boneBack[i + 3] = a;
    }
  }
  await sharp(Buffer.from(boneBack), { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, 'distressed-tank-bone-back.png'));

  // 3. ls-shirt-white-back.png (wipe 100% of red splatter + placket cleanly)
  const shirtBack = new Uint8ClampedArray(shirtData);
  for (let y = 175; y < 1140; y++) {
    for (let x = 160; x < 740; x++) {
      const i = (y * W + x) * 4;
      const dx = (x - 450) / 98;
      const backNeckTop = 182 + 12 * (1 - dx * dx);

      if (Math.abs(dx) < 1.0 && y >= backNeckTop && y <= 265) {
        const sx = x < 420 ? x : Math.max(365, 900 - x);
        const si = (Math.max(210, y) * W + sx) * 4;
        const seamDark = Math.abs(y - 244) < 2.2 ? -14 : 0;
        if (shirtBack[i + 3] < 220 || y < 245) {
          shirtBack[i] = clamp(shirtData[si] + seamDark);
          shirtBack[i + 1] = clamp(shirtData[si + 1] + seamDark);
          shirtBack[i + 2] = clamp(shirtData[si + 2] + seamDark);
          shirtBack[i + 3] = 255;
        }
      }

      if (shirtBack[i + 3] < 30) continue;

      const inPlacket = x >= 420 && x <= 482 && y >= 220 && y <= 1135;
      const inSplatterZone = x >= 460 && x <= 735 && y >= 195 && y <= 730;
      const isRedInk = shirtData[i] - shirtData[i + 2] > 14;
      if (inPlacket || inSplatterZone || isRedInk) {
        let mask = 0;
        if (inPlacket) {
          mask = Math.max(mask, smoothstep(420, 434, x) * (1 - smoothstep(468, 482, x)));
        }
        if (inSplatterZone) {
          const zMask =
            smoothstep(460, 485, x) *
            (1 - smoothstep(705, 735, x)) *
            smoothstep(195, 225, y) *
            (1 - smoothstep(690, 730, y));
          mask = Math.max(mask, isRedInk ? 1.0 : zMask);
        } else if (isRedInk) {
          mask = 1.0;
        }
        if (mask > 0.01) {
          const mirrorX = Math.max(215, Math.min(416, 425 - Math.abs(x - 450) * 0.68));
          const sx = Math.round(mirrorX);
          const si = (y * W + sx) * 4;
          if (shirtData[si + 3] > 200) {
            shirtBack[i] = clamp(mix(shirtBack[i], shirtData[si], mask));
            shirtBack[i + 1] = clamp(mix(shirtBack[i + 1], shirtData[si + 1], mask));
            shirtBack[i + 2] = clamp(mix(shirtBack[i + 2], shirtData[si + 2], mask));
          }
        }
      }

      if (y >= 329 && y <= 335 && x >= 210 && x <= 690) {
        const yokeShade = y < 332 ? -9 : 4;
        shirtBack[i] = clamp(shirtBack[i] + yokeShade);
        shirtBack[i + 1] = clamp(shirtBack[i + 1] + yokeShade);
        shirtBack[i + 2] = clamp(shirtBack[i + 2] + yokeShade);
      }
    }
  }

  const handPaths = `
    <path d="M -22 18 C -26 -2, -18 -20, 0 -22 C 18 -22, 24 -4, 21 16 C 18 32, -16 32, -22 18 Z" />
    <path d="M -20 12 C -34 6, -42 -4, -36 -11 C -31 -16, -21 -6, -15 3 Z" />
    <path d="M -18 -18 C -21 -38, -22 -52, -15 -54 C -9 -55, -8 -38, -7 -19 Z" />
    <path d="M -5 -21 C -6 -44, -5 -60, 2 -60 C 8 -60, 8 -42, 6 -20 Z" />
    <path d="M 8 -19 C 11 -40, 14 -53, 20 -52 C 25 -50, 21 -34, 17 -16 Z" />
    <path d="M 18 -12 C 25 -28, 31 -38, 36 -35 C 40 -32, 33 -19, 25 -4 Z" />
  `;
  const cleanStampsSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="ink-rough" x="-25%" y="-25%" width="150%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency="0.16" numOctaves="3" seed="11" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="5.5" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </defs>
    <g fill="#9A1424" filter="url(#ink-rough)">
      <g transform="translate(348, 392) rotate(-26) scale(0.95)">${handPaths}</g>
      <g transform="translate(464, 366) rotate(7) scale(1.02)">${handPaths}</g>
      <g transform="translate(566, 408) rotate(30) scale(0.92)">${handPaths}</g>
      <g transform="translate(392, 508) rotate(-14) scale(0.97)">${handPaths}</g>
      <g transform="translate(516, 514) rotate(21) scale(0.95)">${handPaths}</g>
      <g transform="translate(450, 612) rotate(-4) scale(0.88)">${handPaths}</g>
    </g>
  </svg>`;

  const stampsRgba = await svgToRGBA(cleanStampsSvg, W, H);
  for (let y = 260; y < 740; y++) {
    for (let x = 220; x < 680; x++) {
      const i = (y * W + x) * 4;
      const sa = stampsRgba[i + 3] / 255;
      if (sa > 0.02 && shirtBack[i + 3] > 200) {
        const dryBrush = smoothstep(0.24, 0.56, fbm(x * 0.14, y * 0.14));
        const inkAlpha = sa * (0.58 + 0.42 * dryBrush);
        const foldRatio = shirtBack[i] / 230;
        shirtBack[i] = clamp(mix(shirtBack[i], clamp(stampsRgba[i] * foldRatio), inkAlpha));
        shirtBack[i + 1] = clamp(mix(shirtBack[i + 1], clamp(stampsRgba[i + 1] * foldRatio), inkAlpha));
        shirtBack[i + 2] = clamp(mix(shirtBack[i + 2], clamp(stampsRgba[i + 2] * foldRatio), inkAlpha));
      }
    }
  }

  await sharp(Buffer.from(shirtBack), { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, 'ls-shirt-white-back.png'));
}

/**
 * Refined 3D Cloth-Shaded Studio Garment Synthesizer
 * Smooth longitudinal gravity drape folds (NO blotchy clouds!) & true boxy streetwear proportions.
 */
async function renderClothGarment(real, cfg) {
  const { hangerRgba, cottonGrain, poplinGrain, patchSize } = real;
  const isBack = cfg.side === 'back';

  const maskRgba = await svgToRGBA(cfg.buildMaskSvg(isBack), W, H);
  const graphicSvg = cfg.buildGraphicSvg ? cfg.buildGraphicSvg(isBack) : null;
  const graphicRgba = graphicSvg ? await svgToRGBA(graphicSvg, W, H) : null;
  const stitchSvg = cfg.buildStitchSvg ? cfg.buildStitchSvg(isBack) : null;
  const stitchRgba = stitchSvg ? await svgToRGBA(stitchSvg, W, H) : null;

  const zMap = new Float32Array(W * H);
  const alphaMap = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      const p = idx * 4;
      const a = maskRgba[p + 3] / 255;
      alphaMap[idx] = a;
      if (a < 0.01) continue;

      const part = maskRgba[p];
      const halfTorso = cfg.halfTorso ?? 275;
      const nx = (x - 450) / halfTorso;

      // Clean smooth cylindrical torso profile (no harsh jumps!)
      let z = Math.max(0, 1 - nx * nx * 0.72) * 34;

      // Sleeves cylindrical curve angled softly along arm
      if (part > 165 && part < 200) {
        const isLeft = x < 450;
        const t = Math.max(0, Math.min(1, (y - 245) / (cfg.sleeveLen ?? 450)));
        const armCx = isLeft ? mix(210, 108, t) : mix(690, 792, t);
        const ax = (x - armCx) / 86;
        z = Math.max(0, 1 - ax * ax * 0.85) * 24 + 8;
        // Gentle horizontal cuff/elbow stacking folds on long-sleeve jackets
        if (cfg.longSleeve) {
          z += Math.sin(t * 20 + (isLeft ? 0.5 : -0.4)) * 2.2 * smoothstep(0.35, 0.95, t);
        }
      }

      // Smooth long gravity drape folds cascading vertically from the hanger shoulder peaks
      const dy = Math.max(0, y - 240);
      const env = Math.exp(-dy / 780) * smoothstep(210, 320, y);
      // 4 natural slightly curved drape folds (left outer, left inner, right inner, right outer)
      const f1 = Math.exp(-Math.pow((x - (308 + dy * 0.02)) / 36, 2)) * 5.8;
      const f2 = Math.exp(-Math.pow((x - (388 - dy * 0.015)) / 42, 2)) * -4.2;
      const f3 = Math.exp(-Math.pow((x - (516 + dy * 0.014)) / 42, 2)) * 4.5;
      const f4 = Math.exp(-Math.pow((x - (596 - dy * 0.02)) / 36, 2)) * -5.4;
      // Subtle lower-hem relaxed wave
      const lowerWave =
        Math.sin((x - 450) * 0.036 + Math.sin(y * 0.004) * 1.4) *
        2.6 *
        smoothstep(420, 900, y);
      z += (f1 + f2 + f3 + f4) * env + lowerWave;

      // Gentle soft armpit fold valley (diagonal pull toward shoulder peak, NOT circular burst)
      for (const sideSign of [-1, 1]) {
        const pitX = 450 + sideSign * (halfTorso - 28);
        const pitY = cfg.pitY ?? 455;
        const dpx = (x - pitX) * sideSign;
        const dpy = y - pitY;
        const dist = Math.hypot(dpx * 0.7, dpy);
        if (dist < 115) {
          const ridge = Math.sin((dpx * 0.85 + dpy * 0.55) * 0.14) * (1 - dist / 115);
          z += ridge * 4.2;
        }
      }

      // Raised rib trim / placket relief
      if (part > 105 && part < 140) {
        z += 4.2 + Math.sin((x + y * 0.15) * 1.25) * 0.75;
      } else if (part > 70 && part < 105) {
        z += 3.4;
      }

      z *= smoothstep(0.0, 0.92, a);
      zMap[idx] = z;
    }
  }

  const out = new Uint8ClampedArray(W * H * 4);
  const lx = 0.22,
    ly = -0.58,
    lz = 0.78;
  const lLen = Math.hypot(lx, ly, lz);
  const kx = lx / lLen,
    ky = ly / lLen,
    kz = lz / lLen;

  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const idx = y * W + x;
      const a = alphaMap[idx];
      if (a < 0.02) continue;

      const p = idx * 4;
      const part = maskRgba[p];
      const accentMask = maskRgba[p + 1] / 255;
      const seamMask = maskRgba[p + 2] / 255;

      const dzdx = (zMap[idx + 1] - zMap[idx - 1]) * 0.58;
      const dzdy = (zMap[idx + W] - zMap[idx - W]) * 0.58;
      const invLen = 1 / Math.sqrt(dzdx * dzdx + dzdy * dzdy + 1);
      const nx = -dzdx * invLen;
      const ny = -dzdy * invLen;
      const nz = invLen;

      const ndotl = Math.max(0, nx * kx + ny * ky + nz * kz);
      // Natural overhead studio lighting falloff (slightly brighter upper torso)
      const verticalFalloff = 1.04 - smoothstep(200, 1080, y) * 0.09;
      const wrapDiffuse = (0.58 + 0.44 * ndotl) * verticalFalloff;
      const rim = Math.pow(Math.max(0, 1 - nz), 2.2) * cfg.rimStrength;
      const creaseAO = 1 - Math.max(0, -dzdx * 0.012 - dzdy * 0.008) * 0.24;

      const colorSpec = cfg.resolveColor(x, y, part, accentMask, seamMask, isBack);
      let baseR = colorSpec.r;
      let baseG = colorSpec.g;
      let baseB = colorSpec.b;
      const specAmt = colorSpec.spec ?? 0.06;

      if (colorSpec.material === 'cotton' || colorSpec.material === 'wool') {
        const gSample = sampleMirroredPatch(cottonGrain, patchSize, x, y);
        const strength = colorSpec.material === 'wool' ? 42 : 28;
        baseR += gSample * strength;
        baseG += gSample * strength;
        baseB += gSample * strength;
      } else if (colorSpec.material === 'poplin') {
        const gSample = sampleMirroredPatch(poplinGrain, patchSize, x, y);
        baseR += gSample * 24;
        baseG += gSample * 24;
        baseB += gSample * 24;
      } else if (colorSpec.material === 'leather') {
        const pebble = (noiseB(x * 0.48, y * 0.48) - 0.5) * 7;
        baseR += pebble;
        baseG += pebble;
        baseB += pebble;
      } else if (colorSpec.material === 'denim') {
        const twill =
          Math.sin((x + y) * 1.7) * 5 +
          sampleMirroredPatch(cottonGrain, patchSize, x, y) * 34;
        baseR += twill * 0.85;
        baseG += twill * 0.92;
        baseB += twill * 1.05;
      } else if (colorSpec.material === 'mesh') {
        const gx = (x % 6) - 2.5;
        const gy = (y % 6) - 2.5;
        const hole = gx * gx + gy * gy < 1.8 ? -16 : 5;
        baseR += hole;
        baseG += hole;
        baseB += hole;
      }

      const hx = kx,
        hy = ky,
        hz = kz + 1;
      const hLen = Math.hypot(hx, hy, hz);
      const ndoth = Math.max(0, (nx * hx + ny * hy + nz * hz) / hLen);
      const spec = Math.pow(ndoth, colorSpec.shininess ?? 24) * specAmt * 255;

      const seamAO = 1 - seamMask * 0.28;
      const shade = wrapDiffuse * creaseAO * seamAO;

      let r = baseR * shade + spec + rim * (colorSpec.rimColor?.[0] ?? 255);
      let g = baseG * shade + spec + rim * (colorSpec.rimColor?.[1] ?? 255);
      let b = baseB * shade + spec + rim * (colorSpec.rimColor?.[2] ?? 255);

      if (colorSpec.innerShadow) {
        r *= colorSpec.innerShadow;
        g *= colorSpec.innerShadow;
        b *= colorSpec.innerShadow;
      }

      if (graphicRgba) {
        const wx = clamp(Math.round(x - dzdx * 0.48), 0, W - 1);
        const wy = clamp(Math.round(y - dzdy * 0.48), 0, H - 1);
        const gi = (wy * W + wx) * 4;
        const ga = graphicRgba[gi + 3] / 255;
        if (ga > 0.01) {
          const crackle = cfg.distressPrint
            ? smoothstep(0.16, 0.40, fbm(x * 0.22 + 5, y * 0.22 + 9))
            : 1.0;
          const effA = ga * (0.4 + 0.6 * crackle);
          const inkLit = 0.72 + 0.30 * ndotl;
          r = mix(r, graphicRgba[gi] * inkLit, effA);
          g = mix(g, graphicRgba[gi + 1] * inkLit, effA);
          b = mix(b, graphicRgba[gi + 2] * inkLit, effA);
        }
      }

      if (stitchRgba) {
        const sa = stitchRgba[p + 3] / 255;
        if (sa > 0.01) {
          const hwLit = 0.74 + 0.3 * ndotl;
          r = mix(r, stitchRgba[p] * hwLit, sa);
          g = mix(g, stitchRgba[p + 1] * hwLit, sa);
          b = mix(b, stitchRgba[p + 2] * hwLit, sa);
        }
      }

      out[p] = clamp(r);
      out[p + 1] = clamp(g);
      out[p + 2] = clamp(b);
      out[p + 3] = clamp(a * 255);
    }
  }

  // Composite real dark walnut wooden hanger + matte silver hook
  for (let y = 0; y < 350; y++) {
    for (let x = 250; x < 650; x++) {
      const idx = y * W + x;
      const p = idx * 4;
      const ha = hangerRgba[p + 3] / 255;
      if (ha < 0.02) continue;

      const clothAlpha = out[p + 3] / 255;
      const dx = (x - 450) / (cfg.collarHalfWidth ?? 96);
      const frontOpeningBottom = (cfg.frontOpeningY ?? 248) + 46 * (1 - dx * dx);
      const backOpeningTop = (cfg.backNeckY ?? 190) + 12 * (1 - dx * dx);

      const inHangerWindow = isBack
        ? y < backOpeningTop
        : y < frontOpeningBottom && Math.abs(dx) < 1.05;

      if (clothAlpha < 0.1 || inHangerWindow) {
        const blend = clothAlpha < 0.1 ? ha : ha * (1 - clothAlpha * 0.25);
        out[p] = clamp(mix(out[p], hangerRgba[p], blend));
        out[p + 1] = clamp(mix(out[p + 1], hangerRgba[p + 1], blend));
        out[p + 2] = clamp(mix(out[p + 2], hangerRgba[p + 2], blend));
        out[p + 3] = clamp(Math.max(out[p + 3], hangerRgba[p + 3]));
      }
    }
  }

  if (!isBack) {
    for (let y = 180; y < 290; y++) {
      for (let x = 330; x < 570; x++) {
        const p = (y * W + x) * 4;
        if (hangerRgba[p + 3] > 80 && maskRgba[p + 3] < 20) {
          const dx = (x - 450) / (cfg.collarHalfWidth ?? 96);
          const distEdge = Math.abs(y - ((cfg.frontOpeningY ?? 248) + 32 * (1 - dx * dx)));
          if (distEdge < 14 && Math.abs(dx) < 1.0) {
            const sh = 0.78 + 0.22 * (distEdge / 14);
            out[p] = clamp(out[p] * sh);
            out[p + 1] = clamp(out[p + 1] * sh);
            out[p + 2] = clamp(out[p + 2] * sh);
          }
        }
      }
    }
  }

  await sharp(Buffer.from(out), { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, cfg.fileName));
}

/**
 * Boxy Oversized Streetwear Tee Silhouette Shared Across Plug Tee & Core Tee
 * Authentic wide chest (x:200..700), relaxed gravity-draped dropped sleeves, boxy hem at y=1040
 */
const BOXY_TEE_SVG = (isBack) => `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <!-- Relaxed dropped sleeves hanging naturally downward (R=180) -->
  <path d="M 225 256 C 175 292, 118 395, 76 518 L 194 584 L 228 468 Z" fill="rgb(180,0,0)" />
  <path d="M 675 256 C 725 292, 782 395, 824 518 L 706 584 L 672 468 Z" fill="rgb(180,0,0)" />
  <!-- Dropped shoulder seam lines (B=165) -->
  <path d="M 224 256 L 216 462" stroke="rgb(180,0,165)" stroke-width="5" fill="none" />
  <path d="M 676 256 L 684 462" stroke="rgb(180,0,165)" stroke-width="5" fill="none" />
  <!-- Wide boxy torso (x:202..698, y:194..1045) -->
  <path d="M 222 252 C 266 226, 336 195, 355 194 L 545 194 C 564 195, 634 226, 678 252 L 692 468 C 686 675, 694 865, 698 1038 C 568 1052, 332 1052, 202 1038 C 206 865, 214 675, 208 468 Z" fill="rgb(255,0,0)" />
  ${
    isBack
      ? `<path d="M 336 202 C 378 220, 522 220, 564 202 L 552 184 C 518 202, 382 202, 348 184 Z" fill="rgb(120,0,65)" />`
      : `<path d="M 346 196 C 376 252, 524 252, 554 196 L 540 232 C 504 270, 396 270, 360 232 Z" fill="rgb(200,0,170)" />
         <path d="M 338 202 C 372 280, 528 280, 562 202 L 542 193 C 516 255, 384 255, 358 193 Z" fill="rgb(120,0,65)" />`
  }
  <path d="M 206 1012 Q 450 1026 694 1012" stroke="rgb(255,0,95)" stroke-width="3" fill="none" />
  <path d="M 88 504 L 198 566" stroke="rgb(180,0,95)" stroke-width="2.5" fill="none" />
  <path d="M 812 504 L 702 566" stroke="rgb(180,0,95)" stroke-width="2.5" fill="none" />
</svg>`;

/**
 * 1. PLUG IN NEVER OUT TEE (OBSIDIAN, DUSTY ROSE, VOLT)
 */
function makePlugTeeConfig(_real, variant, side) {
  const palettes = {
    black: { file: 'plug-tee-black', rgb: [24, 24, 27], text: '#EDEBE4', neckText: '#E2DFD7', rim: 0.25 },
    rose: { file: 'plug-tee-rose', rgb: [227, 162, 180], text: '#F5F2ED', neckText: '#F5F2ED', rim: 0.12 },
    volt: { file: 'plug-tee-volt', rgb: [232, 220, 34], text: '#111112', neckText: '#141416', rim: 0.14 },
  };
  const pal = palettes[variant];

  return {
    fileName: `${pal.file}-${side}.png`,
    side,
    halfTorso: 280,
    pitY: 468,
    rimStrength: pal.rim,
    collarHalfWidth: 102,
    frontOpeningY: 222,
    backNeckY: 192,
    distressPrint: true,
    buildMaskSvg: BOXY_TEE_SVG,
    buildGraphicSvg: (isBack) =>
      isBack
        ? `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
            <text x="450" y="294" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="18" letter-spacing="5" fill="${pal.neckText}">PLUGFIT</text>
            <text x="450" y="314" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="11" letter-spacing="4" fill="${pal.neckText}" opacity="0.82">ARCHIVE 01</text>
          </svg>`
        : `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
            <g fill="${pal.text}" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900">
              <text x="450" y="452" font-size="88" letter-spacing="-2.5">PLUG IN</text>
              <text x="450" y="534" font-size="92" letter-spacing="-2">NEVER</text>
              <text x="450" y="616" font-size="96" letter-spacing="-1.5">OUT.</text>
            </g>
          </svg>`,
    resolveColor: (_x, _y, part, _accent, _seam, isBack) => {
      const isInnerCollar = !isBack && part === 200;
      const ribMod = part === 120 ? (variant === 'black' ? 0.94 : 0.96) : 1.0;
      return {
        r: pal.rgb[0] * ribMod,
        g: pal.rgb[1] * ribMod,
        b: pal.rgb[2] * ribMod,
        material: 'cotton',
        spec: 0.04,
        innerShadow: isInnerCollar ? 0.62 : 1.0,
        rimColor: [215, 215, 220],
      };
    },
  };
}

/**
 * 2. ARCHIVE 01 VARSITY JACKET (OBSIDIAN/CREAM, FOREST/CREAM)
 */
function makeVarsityConfig(_real, variant, side) {
  const pal =
    variant === 'black'
      ? { file: 'varsity-black', wool: [22, 22, 25], stripeDark: '#161618' }
      : { file: 'varsity-forest', wool: [24, 58, 39], stripeDark: '#183A27' };
  const leather = [235, 228, 214];

  return {
    fileName: `${pal.file}-${side}.png`,
    side,
    halfTorso: 270,
    pitY: 462,
    sleeveLen: 640,
    longSleeve: true,
    rimStrength: 0.22,
    collarHalfWidth: 96,
    frontOpeningY: 222,
    backNeckY: 186,
    distressPrint: false,
    buildMaskSvg: (isBack) => `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <!-- Natural draped cream leather sleeves (R=180, G=255) -->
      <path d="M 232 238 C 176 258, 128 338, 108 450 L 74 844 L 166 868 L 208 552 L 238 430 Z" fill="rgb(180,255,0)" />
      <path d="M 668 238 C 724 258, 772 338, 792 450 L 826 844 L 734 868 L 692 552 L 662 430 Z" fill="rgb(180,255,0)" />
      <!-- Wide boxy Melton wool bomber body (x:210..690, y:194..995) -->
      <path d="M 224 234 C 280 206, 336 194, 358 194 L 542 194 C 564 194, 620 206, 676 234 L 688 468 L 678 965 C 570 978, 330 978, 222 965 L 212 468 Z" fill="rgb(255,0,0)" />
      <!-- Striped rib collar (R=120, G=128) -->
      <path d="${
        isBack
          ? 'M 332 204 C 380 226, 520 226, 568 204 L 550 176 C 512 194, 388 194, 350 176 Z'
          : 'M 338 204 C 385 278, 515 278, 562 204 L 542 186 C 508 248, 392 248, 358 186 Z'
      }" fill="rgb(120,128,80)" />
      <!-- Ribbed waistband -->
      <path d="M 222 930 Q 450 944 678 930 L 674 1016 Q 450 1030 226 1016 Z" fill="rgb(120,128,90)" />
      <!-- Ribbed sleeve cuffs -->
      <path d="M 74 838 L 166 862 L 156 916 L 68 892 Z" fill="rgb(120,128,90)" />
      <path d="M 826 838 L 734 862 L 744 916 L 832 892 Z" fill="rgb(120,128,90)" />
      ${
        isBack
          ? ''
          : `<line x1="450" y1="248" x2="450" y2="1012" stroke="rgb(255,0,175)" stroke-width="5" />
             <path d="M 254 700 L 306 815" stroke="rgb(255,255,190)" stroke-width="14" stroke-linecap="round" />
             <path d="M 646 700 L 594 815" stroke="rgb(255,255,190)" stroke-width="14" stroke-linecap="round" />`
      }
      <path d="M 228 240 L 216 468" stroke="rgb(255,0,170)" stroke-width="6" fill="none" />
      <path d="M 672 240 L 684 468" stroke="rgb(255,0,170)" stroke-width="6" fill="none" />
    </svg>`,
    buildGraphicSvg: (isBack) =>
      isBack
        ? `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <filter id="chenille" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="3" stdDeviation="2" flood-color="#000000" flood-opacity="0.55" />
              </filter>
            </defs>
            <g filter="url(#chenille)" transform="rotate(-7 450 470)">
              <text x="450" y="485" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-style="italic" font-size="94" fill="#F0EAE0" stroke="#181818" stroke-width="4" paint-order="stroke fill" letter-spacing="-2">PlugFit</text>
              <text x="450" y="542" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="800" font-size="16" letter-spacing="6" fill="#D8D2C5">ARCHIVE // 01</text>
            </g>
          </svg>`
        : `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
            <g transform="translate(558, 398)">
              <text x="0" y="24" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="78" fill="#EFE9DE" stroke="#222" stroke-width="4" paint-order="stroke fill" letter-spacing="-4">PF</text>
            </g>
            <g transform="translate(335, 382)">
              <circle cx="0" cy="0" r="46" fill="#EAE4D8" stroke="#141414" stroke-width="4" />
              <circle cx="0" cy="0" r="38" fill="${pal.stripeDark}" />
              <text x="0" y="-6" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="13" fill="#EAE4D8" letter-spacing="1">PLUGFIT</text>
              <text x="0" y="16" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="22" fill="#6BE600">01</text>
            </g>
          </svg>`,
    buildStitchSvg: (isBack) => {
      if (isBack) return null;
      const snaps = [292, 386, 480, 574, 668, 762, 856, 956]
        .map(
          (cy) =>
            `<circle cx="450" cy="${cy}" r="9.5" fill="#2A2B2E" stroke="#0C0C0E" stroke-width="2" />
             <circle cx="448" cy="${cy - 2}" r="3.5" fill="#52555C" opacity="0.65" />`
        )
        .join('');
      return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${snaps}</svg>`;
    },
    resolveColor: (x, y, part, accentMask) => {
      if (part === 120) {
        const isStripe =
          y > 928
            ? (y > 952 && y < 962) || (y > 982 && y < 992)
            : y > 830
              ? ((y - 830) % 28 > 10 && (y - 830) % 28 < 18)
              : Math.abs(y - 208) < 6;
        const rib = Math.sin((x + y) * 1.3) * 4;
        const base = isStripe ? [232, 226, 212] : pal.wool;
        return { r: base[0] + rib, g: base[1] + rib, b: base[2] + rib, material: 'wool', spec: 0.04 };
      }
      if (accentMask > 0.5) {
        return {
          r: leather[0],
          g: leather[1],
          b: leather[2],
          material: 'leather',
          spec: 0.22,
          shininess: 38,
          rimColor: [255, 250, 240],
        };
      }
      return {
        r: pal.wool[0],
        g: pal.wool[1],
        b: pal.wool[2],
        material: 'wool',
        spec: 0.05,
        rimColor: [185, 190, 195],
      };
    },
  };
}

/**
 * 3. RAW CIRCUIT DENIM JACKET (WASHED INDIGO)
 * Structured Type-III shoulders, authentic open spread collar showing walnut hanger, wide boxy cut
 */
function makeDenimConfig(_real, side) {
  return {
    fileName: `denim-indigo-${side}.png`,
    side,
    halfTorso: 268,
    pitY: 465,
    sleeveLen: 645,
    longSleeve: true,
    rimStrength: 0.18,
    collarHalfWidth: 88,
    frontOpeningY: 222,
    backNeckY: 185,
    distressPrint: false,
    buildMaskSvg: (isBack) => `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <!-- Structured denim sleeves hanging smoothly down (R=180) -->
      <path d="M 238 238 C 185 260, 140 338, 114 452 L 80 865 L 172 888 L 214 550 L 242 435 Z" fill="rgb(180,0,0)" />
      <path d="M 662 238 C 715 260, 760 338, 786 452 L 820 865 L 728 888 L 686 550 L 658 435 Z" fill="rgb(180,0,0)" />
      <!-- Boxy cropped trucker body (x:218..682, y:190..948) -->
      <path d="M 234 234 L 352 190 L 548 190 L 666 234 L 684 468 L 664 948 L 236 948 L 216 468 Z" fill="rgb(255,0,0)" />
      <!-- Open spread trucker denim collar flaps leaving center V open over wooden hanger -->
      ${
        isBack
          ? `<path d="M 332 204 L 354 174 Q 450 185 546 174 L 568 204 Q 450 220 332 204 Z" fill="rgb(120,0,70)" />`
          : `<path d="M 352 190 L 302 278 L 414 300 L 444 242 L 368 198 Z" fill="rgb(120,0,65)" />
             <path d="M 548 190 L 598 278 L 486 300 L 456 242 L 532 198 Z" fill="rgb(120,0,65)" />`
      }
      <!-- Architectural Type-III trucker panel seams & flap pockets -->
      <path d="M 326 322 L 314 892" stroke="rgb(255,0,150)" stroke-width="5" fill="none" />
      <path d="M 574 322 L 586 892" stroke="rgb(255,0,150)" stroke-width="5" fill="none" />
      <path d="M 232 342 L 668 342" stroke="rgb(255,0,140)" stroke-width="4" fill="none" />
      ${
        isBack
          ? ''
          : `<rect x="434" y="242" width="32" height="704" fill="rgb(90,0,90)" />
             <path d="M 268 378 L 394 378 L 386 492 L 276 492 Z" fill="rgb(90,0,120)" />
             <path d="M 506 378 L 632 378 L 624 492 L 514 492 Z" fill="rgb(90,0,120)" />`
      }
      <rect x="234" y="896" width="432" height="52" fill="rgb(120,0,105)" />
      <!-- Set-in shoulder seams -->
      <path d="M 234 236 L 222 465" stroke="rgb(255,0,155)" stroke-width="5" fill="none" />
      <path d="M 666 236 L 678 465" stroke="rgb(255,0,155)" stroke-width="5" fill="none" />
    </svg>`,
    buildGraphicSvg: (isBack) =>
      isBack
        ? `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
            <text x="450" y="302" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="68" fill="#9BB0C9" opacity="0.28" letter-spacing="2">PF</text>
          </svg>`
        : null,
    buildStitchSvg: (isBack) => {
      const amber = '#C88E46';
      const common = `
        <path d="M 234 344 L 666 344" stroke="${amber}" stroke-width="2" stroke-dasharray="6 3" fill="none" />
        <path d="M 324 348 L 313 892" stroke="${amber}" stroke-width="2" stroke-dasharray="6 3" fill="none" />
        <path d="M 576 348 L 587 892" stroke="${amber}" stroke-width="2" stroke-dasharray="6 3" fill="none" />
        <path d="M 236 898 L 664 898" stroke="${amber}" stroke-width="2" stroke-dasharray="6 3" fill="none" />
      `;
      if (isBack) {
        return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${common}</svg>`;
      }
      const buttons = [285, 392, 498, 604, 710, 816, 922]
        .map(
          (cy) =>
            `<circle cx="450" cy="${cy}" r="10" fill="#B8BEC7" stroke="#5B616A" stroke-width="2" />
             <circle cx="450" cy="${cy}" r="4" fill="#868D98" />`
        )
        .join('');
      return `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
        ${common}
        <rect x="435" y="244" width="30" height="652" fill="none" stroke="${amber}" stroke-width="2" stroke-dasharray="6 3" />
        <path d="M 268 380 L 394 380 L 331 424 Z" fill="none" stroke="${amber}" stroke-width="2" stroke-dasharray="5 3" />
        <path d="M 506 380 L 632 380 L 569 424 Z" fill="none" stroke="${amber}" stroke-width="2" stroke-dasharray="5 3" />
        <circle cx="331" cy="408" r="8" fill="#B8BEC7" stroke="#5B616A" stroke-width="1.5" />
        <circle cx="569" cy="408" r="8" fill="#B8BEC7" stroke="#5B616A" stroke-width="1.5" />
        ${buttons}
      </svg>`;
    },
    resolveColor: (x, y) => {
      // Smooth vintage enzyme chest highlight (no blotchy Perlin spotting!)
      const chestFade = Math.exp(-Math.pow((x - 450) / 210, 2) - Math.pow((y - 490) / 290, 2)) * 22;
      const seamHighlight = (Math.abs(x - 324) < 8 || Math.abs(x - 576) < 8) && y > 344 ? 8 : 0;
      return {
        r: 72 + chestFade + seamHighlight,
        g: 93 + (chestFade + seamHighlight) * 1.05,
        b: 122 + (chestFade + seamHighlight) * 1.12,
        material: 'denim',
        spec: 0.06,
        rimColor: [185, 200, 220],
      };
    },
  };
}

/**
 * 4. VOLT 09 MESH JERSEY (VOLT/EMERALD, OBSIDIAN/VOLT)
 */
function makeJerseyConfig(_real, variant, side) {
  const pal =
    variant === 'volt'
      ? {
          file: 'jersey-volt',
          body: [222, 232, 34],
          panel: [19, 86, 54],
          logoColor: '#0E4B2E',
          crestFill: '#0E4B2E',
          crestText: '#DCE821',
        }
      : {
          file: 'jersey-obsidian',
          body: [21, 22, 26],
          panel: [215, 232, 32],
          logoColor: '#DCE821',
          crestFill: '#DCE821',
          crestText: '#141518',
        };

  return {
    fileName: `${pal.file}-${side}.png`,
    side,
    halfTorso: 278,
    pitY: 465,
    rimStrength: 0.16,
    collarHalfWidth: 100,
    frontOpeningY: 220,
    backNeckY: 188,
    distressPrint: false,
    buildMaskSvg: (isBack) => `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <!-- Oversized raglan sleeves hanging naturally (R=180, G=255) -->
      <path d="M 226 254 C 175 290, 120 392, 78 516 L 194 580 L 228 468 Z" fill="rgb(180,255,0)" />
      <path d="M 674 254 C 725 290, 780 392, 822 516 L 706 580 L 672 468 Z" fill="rgb(180,255,0)" />
      <!-- Wide boxy torso -->
      <path d="M 224 250 C 268 224, 336 195, 355 194 L 545 194 C 564 195, 632 224, 676 250 L 690 468 C 686 675, 694 865, 698 1032 Q 450 1048 202 1032 C 206 865, 214 675, 210 468 Z" fill="rgb(255,0,0)" />
      <!-- Side accent athletic gussets -->
      <path d="M 210 472 L 254 504 L 244 1032 L 202 1032 Z" fill="rgb(255,255,60)" />
      <path d="M 690 472 L 646 504 L 656 1032 L 698 1032 Z" fill="rgb(255,255,60)" />
      <!-- Shoulder stripe panel -->
      <path d="M 228 248 L 348 196 L 370 206 L 252 268 Z" fill="rgb(255,255,40)" />
      <path d="M 672 248 L 552 196 L 530 206 L 648 268 Z" fill="rgb(255,255,40)" />
      <!-- V-neck striped ribbed collar -->
      <path d="${
        isBack
          ? 'M 336 202 Q 450 225 564 202 L 548 182 Q 450 202 352 182 Z'
          : 'M 338 202 L 450 326 L 562 202 L 542 190 L 450 296 L 358 190 Z'
      }" fill="rgb(120,255,80)" />
    </svg>`,
    buildGraphicSvg: (isBack) =>
      isBack
        ? `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
            <text x="450" y="346" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="46" letter-spacing="4" fill="${pal.logoColor}">PLUGFIT</text>
            <text x="450" y="635" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="276" letter-spacing="-10" fill="${pal.logoColor}">09</text>
          </svg>`
        : `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
            <g transform="translate(568, 368)">
              <path d="M -26 -30 L 26 -30 L 26 8 C 26 26, 0 38, 0 38 C 0 38, -26 26, -26 8 Z" fill="${pal.crestFill}" stroke="#FFFFFF" stroke-width="2.5" />
              <text x="0" y="7" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="19" fill="${pal.crestText}">PF</text>
            </g>
            <rect x="296" y="454" width="308" height="76" rx="4" fill="none" stroke="${pal.logoColor}" stroke-width="4.5" />
            <text x="450" y="510" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="54" letter-spacing="2" fill="${pal.logoColor}">PLUGFIT</text>
            <text x="450" y="562" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="13" letter-spacing="6" fill="${pal.logoColor}">FOOTBALL ARCHIVE 09</text>
          </svg>`,
    resolveColor: (x, y, part, accentMask) => {
      if (part === 120) {
        const stripe = (x + y) % 18 < 6;
        const c = stripe ? pal.body : pal.panel;
        return { r: c[0], g: c[1], b: c[2], material: 'mesh', spec: 0.14, shininess: 28 };
      }
      const base = accentMask > 0.5 ? pal.panel : pal.body;
      return { r: base[0], g: base[1], b: base[2], material: 'mesh', spec: 0.16, shininess: 32 };
    },
  };
}

/**
 * 5. CORE PLUG LOGO TEE (CHALK WHITE, JET BLACK)
 */
function makeCoreTeeConfig(_real, variant, side) {
  const isWhite = variant === 'white';
  const body = isWhite ? [232, 231, 226] : [20, 20, 23];
  const inkMain = isWhite ? '#111112' : '#EFEFE9';

  return {
    fileName: `core-tee-${variant}-${side}.png`,
    side,
    halfTorso: 280,
    pitY: 468,
    rimStrength: isWhite ? 0.10 : 0.26,
    collarHalfWidth: 100,
    frontOpeningY: 222,
    backNeckY: 190,
    distressPrint: false,
    buildMaskSvg: BOXY_TEE_SVG,
    buildGraphicSvg: (isBack) =>
      isBack
        ? `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
            <text x="450" y="370" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="34" letter-spacing="4" fill="${inkMain}">PLUGFIT // 01</text>
            <rect x="330" y="392" width="240" height="4" fill="#6BE600" />
            <text x="450" y="425" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="13" letter-spacing="3.5" fill="${inkMain}" opacity="0.78">ARCHIVE SYSTEM — 300 GSM</text>
            <g transform="translate(382, 446)" fill="${inkMain}" opacity="0.82">
              <rect x="0" y="0" width="4" height="32" />
              <rect x="8" y="0" width="2" height="32" />
              <rect x="14" y="0" width="7" height="32" />
              <rect x="26" y="0" width="3" height="32" />
              <rect x="34" y="0" width="6" height="32" />
              <rect x="46" y="0" width="2" height="32" />
              <rect x="52" y="0" width="8" height="32" />
              <rect x="65" y="0" width="3" height="32" />
              <rect x="74" y="0" width="5" height="32" />
              <rect x="84" y="0" width="2" height="32" />
              <rect x="92" y="0" width="7" height="32" />
              <rect x="104" y="0" width="4" height="32" />
              <rect x="114" y="0" width="3" height="32" />
              <rect x="122" y="0" width="6" height="32" />
              <rect x="132" y="0" width="4" height="32" />
            </g>
          </svg>`
        : `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
            <g transform="translate(556, 390)">
              <rect x="-24" y="-24" width="48" height="48" rx="8" fill="#6BE600" stroke="#0C0C0C" stroke-width="3" />
              <path d="M 4 -15 L -10 2 L 0 2 L -4 15 L 10 -2 L 0 -2 Z" fill="#0B0B0B" />
            </g>
            <g transform="translate(534, 708)">
              <rect x="0" y="0" width="56" height="17" rx="2" fill="${isWhite ? '#141414' : '#ECECE8'}" />
              <text x="28" y="12" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" font-size="8.5" fill="${isWhite ? '#6BE600' : '#111111'}">PF-01</text>
            </g>
          </svg>`,
    resolveColor: (_x, _y, part, _accent, _seam, isBack) => ({
      r: body[0],
      g: body[1],
      b: body[2],
      material: isWhite ? 'poplin' : 'cotton',
      spec: 0.04,
      innerShadow: !isBack && part === 200 ? (isWhite ? 0.84 : 0.6) : 1.0,
      rimColor: [215, 215, 215],
    }),
  };
}

/**
 * 7 Side-Profile Rack Garments (480x1200)
 */
async function generateSideProfileGarments(real) {
  const { hangerRgba, cottonGrain, poplinGrain, patchSize } = real;

  const sideSpecs = [
    {
      file: 'ls-shirt-white-side.png',
      bodyRgb: [228, 229, 232],
      sleeveRgb: [232, 233, 236],
      material: 'poplin',
      heightScale: 1.0,
      widthSpan: 78,
      accentType: 'crimson-hem',
    },
    {
      file: 'plug-tee-black-side.png',
      bodyRgb: [24, 24, 27],
      sleeveRgb: [28, 28, 32],
      material: 'cotton',
      heightScale: 0.94,
      widthSpan: 72,
      accentType: 'white-edge-text',
    },
    {
      file: 'distressed-tank-black-side.png',
      bodyRgb: [35, 36, 40],
      sleeveRgb: [40, 41, 45],
      material: 'cotton',
      heightScale: 0.93,
      widthSpan: 58,
      accentType: 'tank-distress',
    },
    {
      file: 'varsity-black-side.png',
      bodyRgb: [20, 20, 23],
      sleeveRgb: [235, 228, 214],
      material: 'leather',
      heightScale: 0.95,
      widthSpan: 96,
      accentType: 'varsity-script',
    },
    {
      file: 'denim-indigo-side.png',
      bodyRgb: [72, 92, 118],
      sleeveRgb: [78, 98, 126],
      material: 'denim',
      heightScale: 0.88,
      widthSpan: 82,
      accentType: 'denim-cuff',
    },
    {
      file: 'jersey-volt-side.png',
      bodyRgb: [222, 232, 34],
      sleeveRgb: [19, 86, 54],
      material: 'mesh',
      heightScale: 0.94,
      widthSpan: 78,
      accentType: 'jersey-stripe',
    },
    {
      file: 'core-tee-white-side.png',
      bodyRgb: [232, 231, 226],
      sleeveRgb: [236, 235, 230],
      material: 'poplin',
      heightScale: 0.94,
      widthSpan: 68,
      accentType: 'none',
    },
  ];

  for (const spec of sideSpecs) {
    const bottomY = Math.round(1080 * spec.heightScale);
    const hw = spec.widthSpan;

    const maskSvg = `<svg width="${SW}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <path d="M ${240 - hw * 0.78} 205 C ${240 - hw} 360, ${240 - hw * 0.92} 740, ${240 - hw * 0.72} ${bottomY} L ${240 + hw * 0.52} ${bottomY - 14} C ${240 + hw * 0.65} 700, ${240 + hw * 0.58} 360, ${240 + hw * 0.35} 215 Z" fill="rgb(255,0,0)" />
      <path d="M ${240 - hw * 0.14} 212 C ${240 + hw * 0.72} 240, ${240 + hw * 1.06} 430, ${240 + hw * 0.92} ${Math.round(bottomY * 0.88)} L ${240 + hw * 0.12} ${Math.round(bottomY * 0.9)} C ${240 + hw * 0.04} 600, ${240 - hw * 0.06} 360, ${240 - hw * 0.14} 212 Z" fill="rgb(180,255,80)" />
      <path d="M ${240 - hw * 0.42} 195 Q 240 218 ${240 + hw * 0.38} 205 L ${240 + hw * 0.32} 178 Q 240 190 ${240 - hw * 0.34} 178 Z" fill="rgb(120,0,70)" />
    </svg>`;

    const maskRgba = await svgToRGBA(maskSvg, SW, H);

    let scriptRgba = null;
    if (spec.accentType === 'varsity-script') {
      scriptRgba = await svgToRGBA(
        `<svg width="${SW}" height="${H}" xmlns="http://www.w3.org/2000/svg">
          <g transform="translate(290, 560) rotate(-86)">
            <text x="0" y="0" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-style="italic" font-size="52" fill="#151517" letter-spacing="-1">PlugFit</text>
          </g>
        </svg>`,
        SW,
        H
      );
    } else if (spec.accentType === 'crimson-hem') {
      scriptRgba = await svgToRGBA(
        `<svg width="${SW}" height="${H}" xmlns="http://www.w3.org/2000/svg">
          <circle cx="272" cy="920" r="10" fill="#9E1626" opacity="0.85" />
          <circle cx="264" cy="938" r="5" fill="#9E1626" opacity="0.85" />
          <path d="M 268 890 L 278 942" stroke="#9E1626" stroke-width="6" stroke-linecap="round" opacity="0.75" />
        </svg>`,
        SW,
        H
      );
    } else if (spec.accentType === 'white-edge-text') {
      scriptRgba = await svgToRGBA(
        `<svg width="${SW}" height="${H}" xmlns="http://www.w3.org/2000/svg">
          <text x="195" y="455" font-family="Archivo, sans-serif" font-weight="900" font-size="34" fill="#E6E4DC" opacity="0.72">PLU</text>
          <text x="195" y="495" font-family="Archivo, sans-serif" font-weight="900" font-size="34" fill="#E6E4DC" opacity="0.72">NEV</text>
        </svg>`,
        SW,
        H
      );
    }

    const out = new Uint8ClampedArray(SW * H * 4);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < SW; x++) {
        const idx = y * SW + x;
        const p = idx * 4;
        const a = maskRgba[p + 3] / 255;
        if (a < 0.02) continue;

        const isSleeve = maskRgba[p + 1] > 128;
        const seam = maskRgba[p + 2] / 255;

        const cx = isSleeve ? 240 + hw * 0.45 : 240 - hw * 0.25;
        const rel = (x - cx) / (hw * 0.65);
        const pleat = Math.sin(x * 0.22 + y * 0.012) * 0.12;
        const shade = Math.max(0.48, Math.min(1.06, 0.88 - rel * 0.20 + pleat - seam * 0.22));

        const base = isSleeve ? spec.sleeveRgb : spec.bodyRgb;
        let grain = 0;
        if (spec.material === 'cotton' || spec.material === 'denim') {
          grain = sampleMirroredPatch(cottonGrain, patchSize, x, y) * 30;
        } else if (spec.material === 'poplin') {
          grain = sampleMirroredPatch(poplinGrain, patchSize, x, y) * 24;
        } else if (spec.material === 'mesh') {
          const gx = (x % 5) - 2,
            gy = (y % 5) - 2;
          grain = gx * gx + gy * gy < 2 ? -14 : 4;
        }

        let r = (base[0] + grain) * shade;
        let g = (base[1] + grain) * shade;
        let b = (base[2] + grain) * shade;

        if (scriptRgba && scriptRgba[p + 3] > 20) {
          const sa = scriptRgba[p + 3] / 255;
          r = mix(r, scriptRgba[p] * (0.72 + 0.28 * shade), sa);
          g = mix(g, scriptRgba[p + 1] * (0.72 + 0.28 * shade), sa);
          b = mix(b, scriptRgba[p + 2] * (0.72 + 0.28 * shade), sa);
        }

        out[p] = clamp(r);
        out[p + 1] = clamp(g);
        out[p + 2] = clamp(b);
        out[p + 3] = clamp(a * 255);
      }
    }

    for (let y = 0; y < 210; y++) {
      for (let sx = 175; sx < 305; sx++) {
        const srcX = Math.round(450 + (sx - 240) * 1.45);
        if (srcX < 0 || srcX >= W) continue;
        const hp = (y * W + srcX) * 4;
        const ha = hangerRgba[hp + 3] / 255;
        if (ha < 0.04) continue;
        const op = (y * SW + sx) * 4;
        if (out[op + 3] < 40 || y < 185) {
          out[op] = clamp(mix(out[op], hangerRgba[hp], ha));
          out[op + 1] = clamp(mix(out[op + 1], hangerRgba[hp + 1], ha));
          out[op + 2] = clamp(mix(out[op + 2], hangerRgba[hp + 2], ha));
          out[op + 3] = clamp(Math.max(out[op + 3], hangerRgba[hp + 3]));
        }
      }
    }

    await sharp(Buffer.from(out), { raw: { width: SW, height: H, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(OUT_DIR, spec.file));
  }
}

async function buildQCSheets() {
  const files = (await fs.readdir(OUT_DIR)).filter((f) => f.endsWith('.png')).sort();

  const cols = 7;
  const cellW = 175;
  const cellH = 235;
  const pad = 10;
  const rows = Math.ceil(files.length / cols);
  const sheetW = cols * (cellW + pad) + pad;
  const sheetH = rows * (cellH + pad) + pad;

  const rects = [];
  for (let i = 0; i < files.length; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = pad + c * (cellW + pad);
    const y = pad + r * (cellH + pad);
    const hookY = y + Math.round((14 / 1200) * (cellH - 18)) + 3;
    const label = files[i].replace('.png', '');
    rects.push(`
      <rect x="${x}" y="${y}" width="${cellW / 2}" height="${cellH}" fill="#EAEAE7" />
      <rect x="${x + cellW / 2}" y="${y}" width="${cellW / 2}" height="${cellH}" fill="#080808" />
      <line x1="${x}" y1="${hookY}" x2="${x + cellW}" y2="${hookY}" stroke="#FF2A2A" stroke-width="1" stroke-opacity="0.85" />
      <rect x="${x}" y="${y + cellH - 18}" width="${cellW}" height="18" fill="rgba(0,0,0,0.78)" />
      <text x="${x + cellW / 2}" y="${y + cellH - 5}" text-anchor="middle" fill="#6BE600" font-family="monospace" font-size="8.5">${label}</text>
    `);
  }

  const svg = Buffer.from(
    `<svg width="${sheetW}" height="${sheetH}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#1B1B1B" />
      ${rects.join('')}
    </svg>`
  );

  const composites = [{ input: svg, left: 0, top: 0 }];
  for (let i = 0; i < files.length; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = pad + c * (cellW + pad);
    const y = pad + r * (cellH + pad);
    const thumb = await sharp(path.join(OUT_DIR, files[i]))
      .resize(cellW, cellH - 18, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    composites.push({ input: thumb, left: x, top: y });
  }

  await sharp({
    create: { width: sheetW, height: sheetH, channels: 4, background: { r: 27, g: 27, b: 27, alpha: 1 } },
  })
    .composite(composites)
    .png()
    .toFile(path.join(RAW_DIR, 'qc-contact-sheet.png'));

  const heroes = [
    'ls-shirt-white-front.png',
    'plug-tee-black-front.png',
    'distressed-tank-black-front.png',
    'varsity-black-front.png',
    'denim-indigo-front.png',
    'jersey-volt-front.png',
    'core-tee-white-front.png',
  ];
  const hW = 310;
  const hH = 420;
  const heroTotalW = heroes.length * (hW + 20) + 20;
  const heroTotalH = hH + 80;

  const heroComps = [
    {
      input: Buffer.from(
        `<svg width="${heroTotalW}" height="${heroTotalH}" xmlns="http://www.w3.org/2000/svg">
          <rect width="100%" height="100%" fill="#EAEAE7" />
          <rect x="20" y="34" width="${heroTotalW - 40}" height="6" rx="3" fill="#B5B7BC" />
          ${heroes
            .map(
              (f, idx) =>
                `<text x="${20 + idx * (hW + 20) + hW / 2}" y="${heroTotalH - 18}" text-anchor="middle" font-family="monospace" font-size="13" fill="#111111">${f.replace('.png', '')}</text>`
            )
            .join('')}
        </svg>`
      ),
      left: 0,
      top: 0,
    },
  ];

  for (let i = 0; i < heroes.length; i++) {
    const thumb = await sharp(path.join(OUT_DIR, heroes[i]))
      .resize(hW, hH, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    heroComps.push({ input: thumb, left: 20 + i * (hW + 20), top: 28 });
  }

  await sharp({
    create: { width: heroTotalW, height: heroTotalH, channels: 4, background: { r: 234, g: 234, b: 231, alpha: 1 } },
  })
    .composite(heroComps)
    .png()
    .toFile(path.join(RAW_DIR, 'qc-heroes.png'));

  console.log(`Generated QC sheets: ${files.length} total assets verified.`);
}

async function main() {
  const real = await extractRealPhotoAssets();
  await generatePhotoDerivedVariants(real);

  const configs = [];
  for (const side of ['front', 'back']) {
    for (const v of ['black', 'rose', 'volt']) configs.push(makePlugTeeConfig(real, v, side));
    for (const v of ['black', 'forest']) configs.push(makeVarsityConfig(real, v, side));
    configs.push(makeDenimConfig(real, side));
    for (const v of ['volt', 'obsidian']) configs.push(makeJerseyConfig(real, v, side));
    for (const v of ['white', 'black']) configs.push(makeCoreTeeConfig(real, v, side));
  }

  for (const cfg of configs) {
    await renderClothGarment(real, cfg);
    console.log(`✓ ${cfg.fileName}`);
  }

  await generateSideProfileGarments(real);
  await buildQCSheets();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
