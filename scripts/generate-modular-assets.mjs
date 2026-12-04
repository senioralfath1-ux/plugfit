import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const UPLOAD_DIR =
  'C:/Users/alfat/.gemini/antigravity/brain/ba5b6b7f-a07d-44f0-ac96-79b0413027a7/.user_uploaded';
const GARMENTS_DIR = path.join(ROOT_DIR, 'public', 'garments');
const HERO_DIR = path.join(ROOT_DIR, 'public', 'hero');
const MOD_DIR = path.join(ROOT_DIR, 'public', 'modular');
const RAW_DIR = path.join(ROOT_DIR, 'raw-assets');

const W = 900;
const H = 1200;

function clamp(v, lo = 0, hi = 255) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

async function svgToRGBA(svg, width, height) {
  const { data } = await sharp(Buffer.from(svg))
    .resize(width, height)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
}

function sampleMirroredPatch(patch, size, x, y) {
  const period = size * 2;
  let mx = ((x % period) + period) % period;
  let my = ((y % period) + period) % period;
  if (mx >= size) mx = period - 1 - mx;
  if (my >= size) my = period - 1 - my;
  return patch[my * size + mx];
}

function sampleMirroredRGB(patch, pw, ph, x, y) {
  const pxPeriod = pw * 2;
  const pyPeriod = ph * 2;
  let mx = ((Math.round(x) % pxPeriod) + pxPeriod) % pxPeriod;
  let my = ((Math.round(y) % pyPeriod) + pyPeriod) % pyPeriod;
  if (mx >= pw) mx = pxPeriod - 1 - mx;
  if (my >= ph) my = pyPeriod - 1 - my;
  const i = (my * pw + mx) * 3;
  return [patch[i], patch[i + 1], patch[i + 2]];
}

/**
 * Remove pure white exterior background via flood fill + clean edge feathering
 */
function keyWhiteBackground(rgba, width, height, threshold = 26) {
  const total = width * height;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * width + x;
    if (isBg[idx]) return;
    const p = idx * 4;
    const dist = Math.hypot(255 - rgba[p], 255 - rgba[p + 1], 255 - rgba[p + 2]);
    if (dist <= threshold) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % width;
    const cy = (cur - cx) / width;
    if (cx > 0) trySeed(cx - 1, cy);
    if (cx < width - 1) trySeed(cx + 1, cy);
    if (cy > 0) trySeed(cx, cy - 1);
    if (cy < height - 1) trySeed(cx, cy + 1);
  }

  for (let i = 0; i < total; i++) {
    if (isBg[i]) rgba[i * 4 + 3] = 0;
  }

  // Smooth 2px border feather
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (isBg[idx]) continue;
      let touchesBg = false;
      for (let dy = -1; dy <= 1 && !touchesBg; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (isBg[(y + dy) * width + (x + dx)]) touchesBg = true;
        }
      }
      if (touchesBg) {
        const p = idx * 4;
        const dist = Math.hypot(255 - rgba[p], 255 - rgba[p + 1], 255 - rgba[p + 2]);
        const alpha = smoothstep(threshold * 0.65, threshold + 34, dist);
        const safeA = Math.max(alpha, 0.12);
        rgba[p] = clamp((rgba[p] - (1 - alpha) * 255) / safeA);
        rgba[p + 1] = clamp((rgba[p + 1] - (1 - alpha) * 255) / safeA);
        rgba[p + 2] = clamp((rgba[p + 2] - (1 - alpha) * 255) / safeA);
        rgba[p + 3] = clamp(alpha * 255);
      }
    }
  }
}

/**
 * 1. Generate High-Quality Hero Editorial Model Photos (cleaned of Pinterest icons, subtly PlugFit-branded)
 */
async function generateHeroImages() {
  // Hero 1: Black tee + plaid collar/sleeves model (media_1796376561505_d6199559.jpg)
  {
    const srcPath = path.join(UPLOAD_DIR, 'media_1796376561505_d6199559.jpg');
    const cropLeft = 74;
    const cropW = 596;
    const cropH = 612;
    const { data } = await sharp(srcPath)
      .extract({ left: cropLeft, top: 0, width: cropW, height: cropH })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const buf = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
    // Cleanly patch tiny "AJOB YA JO." text at original x:326..366, y:224..237 -> cropped x:252..292
    for (let y = 223; y <= 238; y++) {
      for (let x = 250; x <= 295; x++) {
        const i = (y * cropW + x) * 3;
        const aboveI = (221 * cropW + x) * 3;
        const belowI = (240 * cropW + x) * 3;
        const t = (y - 223) / 15;
        buf[i] = clamp(mix(buf[aboveI], buf[belowI], t));
        buf[i + 1] = clamp(mix(buf[aboveI + 1], buf[belowI + 1], t));
        buf[i + 2] = clamp(mix(buf[aboveI + 2], buf[belowI + 2], t));
      }
    }

    const outW = 1192;
    const outH = 1224;
    const brandSvg = Buffer.from(`
      <svg width="${outW}" height="${outH}" xmlns="http://www.w3.org/2000/svg">
        <text x="545" y="466" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="14" letter-spacing="1.4" fill="#ECEAE4" opacity="0.92">PLUGFIT.</text>
      </svg>
    `);

    await sharp(Buffer.from(buf), { raw: { width: cropW, height: cropH, channels: 3 } })
      .resize(outW, outH, { kernel: sharp.kernel.lanczos3 })
      .sharpen({ sigma: 0.75 })
      .composite([{ input: brandSvg, left: 0, top: 0 }])
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .toFile(path.join(HERO_DIR, 'hero-1.jpg'));
  }

  // Hero 2: Sunglasses charcoal tee + cream sleeves (media_1796376575551_f82ba962.jpg)
  {
    const srcPath = path.join(UPLOAD_DIR, 'media_1796376575551_f82ba962.jpg');
    await sharp(srcPath)
      .extract({ left: 72, top: 0, width: 591, height: 521 })
      .resize(1182, 1042, { kernel: sharp.kernel.lanczos3 })
      .sharpen({ sigma: 0.75 })
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .toFile(path.join(HERO_DIR, 'hero-2.jpg'));
  }

  // Hero 3: Studio full-body distressed layered look + cargo (media_1796376801987_2cbd1b10.jpg)
  {
    const srcPath = path.join(UPLOAD_DIR, 'media_1796376801987_2cbd1b10.jpg');
    await sharp(srcPath)
      .extract({ left: 0, top: 0, width: 678, height: 960 })
      .resize(1017, 1440, { kernel: sharp.kernel.lanczos3 })
      .sharpen({ sigma: 0.7 })
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .toFile(path.join(HERO_DIR, 'hero-3.jpg'));
  }

  // Hero 4: Graphic tee + crisp white long sleeves + headphones (media_1796376766023_71c6883a.jpg)
  {
    const srcPath = path.join(UPLOAD_DIR, 'media_1796376766023_71c6883a.jpg');
    await sharp(srcPath)
      .extract({ left: 36, top: 0, width: 559, height: 777 })
      .resize(1118, 1554, { kernel: sharp.kernel.lanczos3 })
      .sharpen({ sigma: 0.7 })
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .toFile(path.join(HERO_DIR, 'hero-4.jpg'));
  }

  console.log('✓ Generated 4 HQ hero editorial model images in public/hero/');
}

/**
 * Extract shared fabric textures, plaid weave, dragon sleeves, and genuine shirt collar
 */
async function extractModularSources() {
  const tankBuf = await sharp(path.join(GARMENTS_DIR, 'distressed-tank-black-front.png'))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const shirtBuf = await sharp(path.join(GARMENTS_DIR, 'ls-shirt-white-front.png'))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const tankData = new Uint8ClampedArray(tankBuf.data.buffer, tankBuf.data.byteOffset, tankBuf.data.byteLength);
  const shirtData = new Uint8ClampedArray(shirtBuf.data.buffer, shirtBuf.data.byteOffset, shirtBuf.data.byteLength);

  // Extract high-pass cotton grain (192x192)
  const patchSize = 192;
  const extractGrain = (src, sx0, sy0, gain) => {
    const out = new Float32Array(patchSize * patchSize);
    const lum = new Float32Array(patchSize * patchSize);
    for (let py = 0; py < patchSize; py++) {
      for (let px = 0; px < patchSize; px++) {
        const i = ((sy0 + py) * W + (sx0 + px)) * 4;
        lum[py * patchSize + px] =
          (0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) / 255;
      }
    }
    for (let py = 0; py < patchSize; py++) {
      for (let px = 0; px < patchSize; px++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const yy = clamp(py + dy, 0, patchSize - 1);
          for (let dx = -2; dx <= 2; dx++) {
            const xx = clamp(px + dx, 0, patchSize - 1);
            sum += lum[yy * patchSize + xx];
            cnt++;
          }
        }
        out[py * patchSize + px] = (lum[py * patchSize + px] - sum / cnt) * gain;
      }
    }
    return out;
  };
  const cottonGrain = extractGrain(tankData, 350, 690, 1.15);

  // Extract real photographed plaid pattern patch from plaid sleeve (media_1796376706972_0d9478be.jpg)
  const plaidSrc = await sharp(path.join(UPLOAD_DIR, 'media_1796376706972_0d9478be.jpg'))
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Clean plaid patch around left forearm (x: 40..108, y: 540..680)
  const pw = 66;
  const ph = 132;
  const plaidPatch = new Uint8ClampedArray(pw * ph * 3);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const si = ((540 + y) * plaidSrc.info.width + (40 + x)) * 3;
      const di = (y * pw + x) * 3;
      plaidPatch[di] = plaidSrc.data[si];
      plaidPatch[di + 1] = plaidSrc.data[si + 1];
      plaidPatch[di + 2] = plaidSrc.data[si + 2];
    }
  }

  // Crisp photographic-scale woven black & chalk plaid flannel pattern generator (eliminates mirror-tile seams!)
  const sampleWovenPlaid = (u, v) => {
    const px = ((Math.round(u) % 64) + 64) % 64;
    const py = ((Math.round(v) % 64) + 64) % 64;
    // Authentic multi-band yarn-dyed streetwear check (black bands, slate mid, crisp chalk cross)
    const bx = px < 22 ? 0.14 : px < 30 ? 0.88 : px < 34 ? 0.25 : px < 42 ? 0.88 : px < 52 ? 0.48 : 0.78;
    const by = py < 22 ? 0.14 : py < 30 ? 0.88 : py < 34 ? 0.25 : py < 42 ? 0.88 : py < 52 ? 0.48 : 0.78;
    const twill = ((Math.round(u + v)) % 2 === 0) ? bx : by;
    const woven = mix(twill, (bx + by) * 0.5, 0.52);
    const yarnGrain = sampleMirroredPatch(cottonGrain, patchSize, Math.round(u), Math.round(v)) * 18;
    const val = 22 + woven * 204 + yarnGrain;
    return [val * 0.98, val * 0.98, val * 0.96];
  };

  const teeGeom = JSON.parse(await fs.readFile(path.join(RAW_DIR, 'core-tee-geometry.json'), 'utf8'));

  // Extract real photographed sleeve drape luminance maps from ls-shirt-white-front.png
  const buildArmLumMap = async (cropBox, outW = 140, outH = 480) => {
    const { data, info } = await sharp(path.join(GARMENTS_DIR, 'ls-shirt-white-front.png'))
      .extract(cropBox)
      .removeAlpha()
      .toColourspace('b-w')
      .blur(1.2)
      .resize(outW, outH, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .toColourspace('b-w')
      .raw()
      .toBuffer({ resolveWithObject: true });
    const ch = info.channels;
    let sum = 0;
    for (let i = 0; i < outW * outH; i++) sum += data[i * ch];
    const mean = Math.max(1, sum / (outW * outH));
    const map = new Float32Array(outW * outH);
    for (let i = 0; i < outW * outH; i++) {
      map[i] = Math.max(0.76, Math.min(1.20, data[i * ch] / mean));
    }
    return { map, outW, outH };
  };
  const leftArmLum = await buildArmLumMap({ left: 88, top: 530, width: 112, height: 470 });
  const rightArmLum = await buildArmLumMap({ left: 700, top: 530, width: 112, height: 470 });

  return {
    tankData,
    shirtData,
    cottonGrain,
    patchSize,
    plaidPatch,
    pw,
    ph,
    plaidSrc,
    sampleWovenPlaid,
    teeGeom,
    leftArmLum,
    rightArmLum,
  };
}

/**
 * 2. Generate High-Quality Detachable Sleeves (pixel-aligned underneath REAL DSLR Core Tee cuffs!)
 */
async function generateModularSleeves(src) {
  const { cottonGrain, patchSize, sampleWovenPlaid, teeGeom, leftArmLum, rightArmLum } = src;
  const lOutX = teeGeom.leftCuffOuter.x;
  const lOutY = teeGeom.leftCuffOuter.y;
  const lInX = teeGeom.leftCuffInner.x;
  const lInY = teeGeom.leftCuffInner.y;
  const rOutX = teeGeom.rightCuffOuter.x;
  const rOutY = teeGeom.rightCuffOuter.y;
  const rInX = teeGeom.rightCuffInner.x;
  const rInY = teeGeom.rightCuffInner.y;

  const maskSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <!-- Left long sleeve tucked well inside left short-sleeve slope down to wrist -->
    <path d="M ${lOutX + 18} ${lOutY - 22} L ${lInX - 4} ${lInY - 34} L 172 912 L 82 894 Z" fill="rgb(255,0,0)" />
    <!-- Left ribbed knit cuff (G=255) -->
    <path d="M 82 890 L 172 908 L 166 956 L 86 940 Z" fill="rgb(180,255,0)" />
    <!-- Right long sleeve tucked well inside right short-sleeve slope down to wrist -->
    <path d="M ${rOutX - 18} ${rOutY - 22} L ${rInX + 4} ${rInY - 32} L 728 890 L 818 872 Z" fill="rgb(255,0,0)" />
    <!-- Right ribbed knit cuff (G=255) -->
    <path d="M 818 868 L 728 886 L 734 934 L 814 918 Z" fill="rgb(180,255,0)" />
  </svg>`;
  const maskRgba = await svgToRGBA(maskSvg, W, H);

  const solidVariants = [
    { file: 'sleeve-black.png', rgb: [26, 26, 29], spec: 0.05 },
    { file: 'sleeve-white.png', rgb: [230, 229, 224], spec: 0.05 },
    { file: 'sleeve-cream.png', rgb: [226, 212, 182], spec: 0.06 },
    { file: 'sleeve-plaid.png', rgb: null, spec: 0.05 },
  ];

  const buildSleeveBuffer = (variant) => {
    const out = new Uint8ClampedArray(W * H * 4);
    for (let y = 460; y < 968; y++) {
      for (let x = 60; x < 840; x++) {
        const idx = y * W + x;
        const p = idx * 4;
        const a = maskRgba[p + 3] / 255;
        if (a < 0.02) continue;

        const isLeft = x < 450;
        const isCuff = maskRgba[p + 1] > 128;
        const topYRef = isLeft ? lOutY - 30 : rOutY - 30;
        const botYRef = isLeft ? 950 : 928;
        const t = Math.max(0, Math.min(1, (y - topYRef) / (botYRef - topYRef)));

        const armCx = isLeft ? mix((lOutX + lInX) * 0.5, 127, t) : mix((rOutX + rInX) * 0.5, 773, t);
        const ax = (x - armCx) / 48;
        const cyl = Math.sqrt(Math.max(0.12, 1 - ax * ax * 0.65));

        // Sample photographed sleeve fold luminance from ls-shirt-white-front
        const armLum = isLeft ? leftArmLum : rightArmLum;
        const lx = clamp(Math.round(((ax + 1) * 0.5) * (armLum.outW - 1)), 0, armLum.outW - 1);
        const ly = clamp(Math.round(t * (armLum.outH - 1)), 0, armLum.outH - 1);
        const photoFold = Math.pow(armLum.map[ly * armLum.outW + lx], 0.72);

        // Ambient occlusion directly beneath real DSLR Core Tee short-sleeve edge
        const cuffSlopeY = isLeft
          ? mix(lOutY - 4, lInY - 26, Math.max(0, Math.min(1, (x - lOutX) / Math.max(1, lInX - lOutX))))
          : mix(rOutY - 4, rInY - 26, Math.max(0, Math.min(1, (rOutX - x) / Math.max(1, rOutX - rInX))));
        const distFromEdge = y - cuffSlopeY;
        const topAO = distFromEdge < 0 ? 0.52 : 0.60 + 0.40 * smoothstep(0, 32, distFromEdge);

        const light = Math.max(0.46, Math.min(1.06, (0.68 + 0.32 * cyl) * photoFold * topAO));
        const ribShift = isCuff ? Math.sin(x * 1.4) * 3.5 - 6 : 0;

        let baseR, baseG, baseB;
        if (variant.rgb === null) {
          const angle = isLeft ? 0.08 : -0.08;
          const u = (x - armCx) * Math.cos(angle) - (y - 520) * Math.sin(angle);
          const v = (x - armCx) * Math.sin(angle) + (y - 520) * Math.cos(angle);
          const [pr, pg, pb] = sampleWovenPlaid(u + 32, v);
          baseR = pr;
          baseG = pg;
          baseB = pb;
        } else {
          const grain = sampleMirroredPatch(cottonGrain, patchSize, x, y) * 22;
          baseR = variant.rgb[0] + grain + ribShift;
          baseG = variant.rgb[1] + grain + ribShift;
          baseB = variant.rgb[2] + grain + ribShift;
        }

        out[p] = clamp(baseR * light);
        out[p + 1] = clamp(baseG * light);
        out[p + 2] = clamp(baseB * light);
        out[p + 3] = clamp(a * 255);
      }
    }
    return out;
  };

  for (const v of solidVariants) {
    const buf = buildSleeveBuffer(v);
    await sharp(Buffer.from(buf), { raw: { width: W, height: H, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(MOD_DIR, v.file));

    const cardFile = v.file.replace('.png', '-card.png');
    await buildCenteredSleeveCard(buf, cardFile);
  }

  // Generate sleeve-dragon.png aligned directly below real Core Tee cuffs
  {
    const dragonRaw = await sharp(path.join(UPLOAD_DIR, 'media_1796376684745_3872b54f.jpg'))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const dRgba = new Uint8ClampedArray(
      dragonRaw.data.buffer,
      dragonRaw.data.byteOffset,
      dragonRaw.data.byteLength
    );
    keyWhiteBackground(dRgba, dragonRaw.info.width, dragonRaw.info.height, 28);

    const extractAndFitArm = async (cropBox, rotateDeg) => {
      return sharp(Buffer.from(dRgba), {
        raw: { width: dragonRaw.info.width, height: dragonRaw.info.height, channels: 4 },
      })
        .extract(cropBox)
        .rotate(rotateDeg, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .resize(168, 475, { fit: 'fill' })
        .png()
        .toBuffer();
    };

    const leftArm = await extractAndFitArm({ left: 74, top: 368, width: 152, height: 316 }, -2);
    const rightArm = await extractAndFitArm({ left: 510, top: 368, width: 152, height: 316 }, 2);

    const dragonComposited = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: leftArm, left: 72, top: lOutY - 26 },
        { input: rightArm, left: 660, top: rOutY - 26 },
      ])
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const dOut = new Uint8ClampedArray(
      dragonComposited.data.buffer,
      dragonComposited.data.byteOffset,
      dragonComposited.data.byteLength
    );
    for (let y = 455; y < 975; y++) {
      for (let x = 55; x < 845; x++) {
        const i = (y * W + x) * 4;
        if (dOut[i + 3] === 0) continue;
        const isLeft = x < 450;
        const torsoEdge = isLeft ? lInX - 3 - (y - 540) * 0.04 : rInX + 3 + (y - 540) * 0.04;
        if ((isLeft && x > torsoEdge) || (!isLeft && x < torsoEdge)) {
          dOut[i + 3] = 0;
          continue;
        }
        // Taper top outer shoulder entry well inside short-sleeve cap so dragon arm never pokes out sideways
        if (isLeft && y < lOutY + 12) {
          const outerBound = mix(lOutX + 20, lOutX - 6, smoothstep(lOutY - 24, lOutY + 12, y));
          if (x < outerBound) { dOut[i + 3] = 0; continue; }
        }
        if (!isLeft && y < rOutY + 12) {
          const outerBound = mix(rOutX - 20, rOutX + 6, smoothstep(rOutY - 24, rOutY + 12, y));
          if (x > outerBound) { dOut[i + 3] = 0; continue; }
        }
        if ((isLeft && x > lInX - 4 && y < lInY) || (!isLeft && x < rInX + 4 && y < rInY)) {
          dOut[i + 3] = 0;
          continue;
        }
        const cuffSlopeY = isLeft
          ? mix(lOutY - 4, lInY - 26, Math.max(0, Math.min(1, (x - lOutX) / Math.max(1, lInX - lOutX))))
          : mix(rOutY - 4, rInY - 26, Math.max(0, Math.min(1, (rOutX - x) / Math.max(1, rOutX - rInX))));
        if (y < cuffSlopeY - 20) {
          dOut[i + 3] = 0;
          continue;
        }
        const distFromEdge = y - cuffSlopeY;
        const topAO = distFromEdge < 0 ? 0.52 : 0.62 + 0.38 * smoothstep(0, 34, distFromEdge);
        dOut[i] = clamp(dOut[i] * topAO);
        dOut[i + 1] = clamp(dOut[i + 1] * topAO);
        dOut[i + 2] = clamp(dOut[i + 2] * topAO);
      }
    }

    await sharp(Buffer.from(dOut), { raw: { width: W, height: H, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(MOD_DIR, 'sleeve-dragon.png'));

    await buildCenteredSleeveCard(dOut, 'sleeve-dragon-card.png');
  }

  console.log('✓ Generated 5 HQ modular sleeve overlays + 5 centered catalog cards');
}

async function buildCenteredSleeveCard(sleeveBuf, outName) {
  const leftCrop = await sharp(Buffer.from(sleeveBuf), { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: 45, top: 455, width: 175, height: 520 })
    .resize(264, 780)
    .png()
    .toBuffer();

  const rightCrop = await sharp(Buffer.from(sleeveBuf), { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: 680, top: 455, width: 175, height: 520 })
    .resize(264, 780)
    .png()
    .toBuffer();

  await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      { input: leftCrop, left: 168, top: 210 },
      { input: rightCrop, left: 468, top: 210 },
    ])
    .png({ compressionLevel: 9 })
    .toFile(path.join(MOD_DIR, outName));
}

/**
 * 3. Generate High-Quality Detachable Hoodies (back layer behind collar + front drawstrings + card)
 */
async function generateModularHoods(src) {
  const { plaidSrc, sampleWovenPlaid } = src;

  // Prepare real black hood crop from media_1796376684745_3872b54f.jpg (top hood)
  const blackRaw = await sharp(path.join(UPLOAD_DIR, 'media_1796376684745_3872b54f.jpg'))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const bRgba = new Uint8ClampedArray(
    blackRaw.data.buffer,
    blackRaw.data.byteOffset,
    blackRaw.data.byteLength
  );
  keyWhiteBackground(bRgba, blackRaw.info.width, blackRaw.info.height, 26);

  // Extract real plaid hood from media_1796376706972_0d9478be.jpg
  const plaidRaw = await sharp(Buffer.from(plaidSrc.data), {
    raw: { width: plaidSrc.info.width, height: plaidSrc.info.height, channels: 3 },
  })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pRgba = new Uint8ClampedArray(
    plaidRaw.data.buffer,
    plaidRaw.data.byteOffset,
    plaidRaw.data.byteLength
  );
  keyWhiteBackground(pRgba, plaidRaw.info.width, plaidRaw.info.height, 30);

  // Build clean 3D sculpted hood silhouette mask (x:278..622, y:62..290) for uniform white & solid sealing
  const hoodBackMask = await svgToRGBA(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <!-- Outer structured heavy French terry hood -->
      <path d="M 294 256 C 266 155, 294 64, 450 64 C 606 64, 634 155, 606 256 C 562 292, 338 292, 294 256 Z" fill="rgb(255,0,0)" />
      <!-- Deep inner hood shadow cave (G=255) -->
      <path d="M 332 214 C 316 142, 344 86, 450 86 C 556 86, 584 142, 568 214 C 522 252, 378 252, 332 214 Z" fill="rgb(180,255,0)" />
    </svg>`,
    W,
    H
  );

  // Front hood neck lip + metal grommets + braided cotton drawstrings + aglets
  const buildFrontMaskAndDrawstrings = async (bodyRgb, stringHex, metalHex) => {
    const frontSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="ds" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="2" dy="4" stdDeviation="3" flood-color="#000" flood-opacity="0.32" />
        </filter>
      </defs>
      <!-- Crossed hood front cowl collar overlapping Core Tee crewneck seamlessly -->
      <path d="M 338 184 C 362 248, 418 280, 450 280 C 482 280, 538 248, 562 184 L 544 236 C 514 286, 480 298, 450 298 C 420 298, 386 286, 356 236 Z" fill="rgb(${bodyRgb.join(',')})" filter="url(#ds)" />
      <!-- Metal grommet eyelets -->
      <circle cx="418" cy="266" r="7" fill="${metalHex}" stroke="#1F1F1F" stroke-width="2" />
      <circle cx="418" cy="266" r="3.2" fill="#0E0E0E" />
      <circle cx="482" cy="266" r="7" fill="${metalHex}" stroke="#1F1F1F" stroke-width="2" />
      <circle cx="482" cy="266" r="3.2" fill="#0E0E0E" />
      <!-- Natural curved braided cotton drawstrings -->
      <g filter="url(#ds)">
        <path d="M 418 268 C 414 324, 405 376, 402 428" stroke="${stringHex}" stroke-width="7.5" stroke-linecap="round" fill="none" />
        <path d="M 482 268 C 487 327, 493 383, 497 444" stroke="${stringHex}" stroke-width="7.5" stroke-linecap="round" fill="none" />
        <!-- Metal aglet tips -->
        <rect x="398" y="423" width="8" height="22" rx="3" fill="${metalHex}" />
        <rect x="493" y="439" width="8" height="22" rx="3" fill="${metalHex}" />
      </g>
    </svg>`;
    return svgToRGBA(frontSvg, W, H);
  };

  // Helper: scale & place extracted real hood onto 900x1200 back canvas
  const realHoodBackFromCrop = async (rgbaSrc, sw, sh, cropBox, tintMask) => {
    const cropped = await sharp(Buffer.from(rgbaSrc), {
      raw: { width: sw, height: sh, channels: 4 },
    })
      .extract(cropBox)
      .resize(352, 224, { fit: 'fill' })
      .ensureAlpha()
      .raw()
      .toBuffer();

    const full = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: cropped, raw: { width: 352, height: 224, channels: 4 }, left: 274, top: 76 }])
      .ensureAlpha()
      .raw()
      .toBuffer();

    const out = new Uint8ClampedArray(full.buffer, full.byteOffset, full.byteLength);
    // Cleanly trim outer shoulders below y=220 outside collar neck so it hides cleanly behind Core Tee!
    for (let y = 70; y < 312; y++) {
      for (let x = 258; x < 642; x++) {
        const i = (y * W + x) * 4;
        if (y > 224 && (x < 336 || x > 564)) out[i + 3] = 0;
        if (y > 292) out[i + 3] = 0;
        if (tintMask && out[i + 3] > 20) {
          out[i] = clamp(out[i] * tintMask);
          out[i + 1] = clamp(out[i + 1] * tintMask);
          out[i + 2] = clamp(out[i + 2] * tintMask);
        }
      }
    }
    return out;
  };

  // Sculpted White French Terry Hood Back derived pixel-for-pixel from real photographed black hood!
  const buildWhiteHoodBackFromBlack = (blackHood) => {
    const out = new Uint8ClampedArray(blackHood.length);
    for (let i = 0; i < blackHood.length; i += 4) {
      const a = blackHood[i + 3];
      if (a === 0) continue;
      const lum = (0.299 * blackHood[i] + 0.587 * blackHood[i + 1] + 0.114 * blackHood[i + 2]) / 255;
      // Map deep inner cave (lum < 0.05) to soft studio shadow gray (#B8B7B2) and folds (lum 0.05..0.3) to crisp chalk-white (#F6F5F1)
      const t = smoothstep(0.02, 0.24, lum);
      const val = mix(178, 244, t);
      out[i] = clamp(val);
      out[i + 1] = clamp(val - 1);
      out[i + 2] = clamp(val - 4);
      out[i + 3] = a;
    }
    return out;
  };

  // 1. Hood Black (real photo from Dragon Hoodie top!)
  const hoodBlackBack = await realHoodBackFromCrop(
    bRgba,
    blackRaw.info.width,
    blackRaw.info.height,
    { left: 252, top: 54, width: 232, height: 156 },
    0.94
  );
  const hoodBlackFront = await buildFrontMaskAndDrawstrings([22, 22, 25], '#19191C', '#A6ABB4');

  // 2. Hood White (derived directly from real black French terry hood folds!)
  const hoodWhiteBack = buildWhiteHoodBackFromBlack(hoodBlackBack);
  const hoodWhiteFront = await buildFrontMaskAndDrawstrings([225, 224, 219], '#EAE8E2', '#9CA1AA');

  // 3. Hood Plaid (real photo from Plaid Hoodie top!)
  const hoodPlaidBack = await realHoodBackFromCrop(
    pRgba,
    plaidRaw.info.width,
    plaidRaw.info.height,
    { left: 145, top: 4, width: 386, height: 222 },
    1.0
  );
  // Crisp woven plaid band on front neck lip
  const hoodPlaidFront = await buildFrontMaskAndDrawstrings([48, 50, 54], '#18181A', '#A8ADB6');
  for (let y = 190; y < 315; y++) {
    for (let x = 320; x < 580; x++) {
      const i = (y * W + x) * 4;
      if (hoodPlaidFront[i + 3] > 80 && y < 306 && (x < 395 || x > 505 || y < 282)) {
        const [pr, pg, pb] = sampleWovenPlaid(x * 0.65, y * 0.65);
        hoodPlaidFront[i] = clamp(pr * 0.85);
        hoodPlaidFront[i + 1] = clamp(pg * 0.85);
        hoodPlaidFront[i + 2] = clamp(pb * 0.85);
      }
    }
  }

  const hoodSets = [
    { name: 'black', back: hoodBlackBack, front: hoodBlackFront },
    { name: 'white', back: hoodWhiteBack, front: hoodWhiteFront },
    { name: 'plaid', back: hoodPlaidBack, front: hoodPlaidFront },
  ];

  for (const h of hoodSets) {
    await sharp(Buffer.from(h.back), { raw: { width: W, height: H, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(MOD_DIR, `hood-${h.name}-back.png`));

    await sharp(Buffer.from(h.front), { raw: { width: W, height: H, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(MOD_DIR, `hood-${h.name}-front.png`));

    // Cleanly curve bottom & side silhouette on standalone catalog card so no boxy shoulder steps appear
    const cardMask = new Uint8ClampedArray(h.back);
    for (let y = 70; y < 305; y++) {
      for (let x = 250; x < 650; x++) {
        const idx = (y * W + x) * 4;
        if (cardMask[idx + 3] === 0) continue;
        const dx = (x - 450) / 140;
        const curveLimit = 268 + 20 * Math.max(0, 1 - dx * dx);
        const sideHalfW = y < 175 ? 168 : mix(168, 128, smoothstep(175, 275, y));
        const distSide = Math.abs(x - 450) - sideHalfW;
        if (y > curveLimit || distSide > 0) {
          cardMask[idx + 3] = 0;
        } else {
          const yFade = y > curveLimit - 8 ? (curveLimit - y) / 8 : 1;
          const xFade = distSide > -8 ? -distSide / 8 : 1;
          cardMask[idx + 3] = clamp(cardMask[idx + 3] * Math.min(yFade, xFade));
        }
      }
    }

    // Centered large catalog card (combine curved back + front first, then crop tight & center into 900x1200)
    const merged = await sharp(Buffer.from(cardMask), { raw: { width: W, height: H, channels: 4 } })
      .composite([
        {
          input: Buffer.from(h.front),
          raw: { width: W, height: H, channels: 4 },
          left: 0,
          top: 0,
        },
      ])
      .png()
      .toBuffer();

    const combined = await sharp(merged)
      .extract({ left: 260, top: 55, width: 380, height: 425 })
      .resize(560, 626, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();

    await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: combined, left: 170, top: 280 }])
      .png({ compressionLevel: 9 })
      .toFile(path.join(MOD_DIR, `hood-${h.name}-card.png`));
  }

  console.log('✓ Generated 3 HQ modular hoodie sets (back, front, card)');
}

/**
 * 4. Generate High-Quality Detachable Shirt Collars (extracted directly from real photographed ls-shirt-white-front!)
 */
async function generateModularCollars(src) {
  const { shirtData, sampleWovenPlaid } = src;

  // Mask isolating the pointed shirt collar from ls-shirt-white-front.png
  // Collar outer points roughly: L(320, 224) -> tip(392, 286) -> notch(450, 226) -> tip(508, 286) -> R(580, 224)
  // Top neck curve around y: 172..192
  const collarCutMask = await svgToRGBA(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <path d="M 332 222 C 344 196, 368 186, 396 196 C 428 210, 472 210, 504 196 C 532 186, 556 196, 568 222 L 508 292 L 450 234 L 392 292 Z" fill="white" />
    </svg>`,
    W,
    H
  );

  // Extract genuine white poplin collar (removing hanger pixels inside collar triangle y < 220 & warm wood)
  const extractRealCollar = () => {
    const out = new Uint8ClampedArray(W * H * 4);
    for (let y = 160; y < 310; y++) {
      for (let x = 315; x < 585; x++) {
        const i = (y * W + x) * 4;
        const ma = collarCutMask[i + 3] / 255;
        if (ma < 0.02) continue;

        const r = shirtData[i],
          g = shirtData[i + 1],
          b = shirtData[i + 2],
          a = shirtData[i + 3];
        if (a < 30) continue;

        // Exclude wooden hanger & inner neck shadow inside center collar opening
        const isWoodOrHook = y < 220 && (r - b > 10 || (r + g + b) / 3 < 204);
        if (isWoodOrHook) continue;

        out[i] = r;
        out[i + 1] = g;
        out[i + 2] = b;
        out[i + 3] = clamp(a * ma);
      }
    }
    return out;
  };

  const whiteCollarBase = extractRealCollar();

  // Fit photographed shirt collar cleanly around real DSLR Core Tee crewneck shoulders (collarShoulderY=198)
  const fitCollarToTee = async (rgbaBuf) => {
    const cropped = await sharp(Buffer.from(rgbaBuf), { raw: { width: W, height: H, channels: 4 } })
      .extract({ left: 325, top: 162, width: 250, height: 140 })
      .resize(264, 150)
      .png()
      .toBuffer();

    const shadowSvg = Buffer.from(`
      <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="cs" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <path d="M 326 246 L 392 322 L 450 258 L 508 322 L 574 246" fill="none" stroke="rgba(0,0,0,0.28)" stroke-width="7" filter="url(#cs)" />
      </svg>
    `);

    const composed = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([
        { input: shadowSvg, left: 0, top: 0 },
        { input: cropped, left: 318, top: 184 },
      ])
      .ensureAlpha()
      .raw()
      .toBuffer();

    return new Uint8ClampedArray(composed.buffer, composed.byteOffset, composed.byteLength);
  };

  const collarWhite = await fitCollarToTee(whiteCollarBase);

  // Derive Black & Plaid collars directly from the real photographed collar lighting!
  const collarBlack = new Uint8ClampedArray(collarWhite.length);
  const collarPlaid = new Uint8ClampedArray(collarWhite.length);

  for (let y = 170; y < 340; y++) {
    for (let x = 305; x < 595; x++) {
      const i = (y * W + x) * 4;
      const r = collarWhite[i],
        g = collarWhite[i + 1],
        b = collarWhite[i + 2],
        a = collarWhite[i + 3];
      if (a === 0) continue;

      // Shadow pixels outside collar body remain dark transparent shadow
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (r < 40 && g < 40 && b < 40 && a < 140) {
        collarBlack[i] = r; collarBlack[i + 1] = g; collarBlack[i + 2] = b; collarBlack[i + 3] = a;
        collarPlaid[i] = r; collarPlaid[i + 1] = g; collarPlaid[i + 2] = b; collarPlaid[i + 3] = a;
        continue;
      }

      // Black poplin collar preserving folds & crisp edge sheen
      const blkShade = 16 + lum * 42;
      collarBlack[i] = clamp(blkShade);
      collarBlack[i + 1] = clamp(blkShade);
      collarBlack[i + 2] = clamp(blkShade + 2);
      collarBlack[i + 3] = a;

      // Plaid flannel collar: multiply crisp diagonal woven plaid over photographed collar fold lighting!
      const u = (x - 450) * 0.92 + (y - 180) * 0.28;
      const v = -(x - 450) * 0.28 + (y - 180) * 0.92;
      const [pr, pg, pb] = sampleWovenPlaid(u * 0.52, v * 0.52);
      const foldFactor = 0.42 + lum * 0.72;
      collarPlaid[i] = clamp(pr * foldFactor);
      collarPlaid[i + 1] = clamp(pg * foldFactor);
      collarPlaid[i + 2] = clamp(pb * foldFactor);
      collarPlaid[i + 3] = a;
    }
  }

  const collars = [
    { name: 'white', buf: collarWhite },
    { name: 'black', buf: collarBlack },
    { name: 'plaid', buf: collarPlaid },
  ];

  for (const c of collars) {
    await sharp(Buffer.from(c.buf), { raw: { width: W, height: H, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(MOD_DIR, `collar-${c.name}.png`));

    // Centered zoomed catalog card for Lini Produk grid
    const zoom = await sharp(Buffer.from(c.buf), { raw: { width: W, height: H, channels: 4 } })
      .extract({ left: 310, top: 174, width: 280, height: 170 })
      .resize(620, 376)
      .png()
      .toBuffer();

    await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: zoom, left: 140, top: 412 }])
      .png({ compressionLevel: 9 })
      .toFile(path.join(MOD_DIR, `collar-${c.name}-card.png`));
  }

  console.log('✓ Generated 3 HQ modular shirt collars (overlay + centered card)');
}

/**
 * 5. Build Visual QC Contact Sheet (`raw-assets/qc-modular.png`)
 *    Row 1: 4 Cleaned Hero Photos
 *    Row 2: 11 Modular Catalog Cards on #F2F2F0
 *    Row 3: 4 Full Layered Simulator Composites (Base + Sleeve + Head/Collar)
 */
async function buildModularQC() {
  const cellW = 240;
  const cellH = 320;
  const pad = 16;

  const cards = [
    'sleeve-black-card.png',
    'sleeve-white-card.png',
    'sleeve-cream-card.png',
    'sleeve-plaid-card.png',
    'sleeve-dragon-card.png',
    'hood-black-card.png',
    'hood-white-card.png',
    'hood-plaid-card.png',
    'collar-white-card.png',
    'collar-black-card.png',
    'collar-plaid-card.png',
  ];

  const combos = [
    {
      label: 'Core Black + Plaid Slv + Kerah Plaid',
      base: path.join(GARMENTS_DIR, 'core-tee-black-front.png'),
      sleeve: path.join(MOD_DIR, 'sleeve-plaid.png'),
      backHead: null,
      frontHead: path.join(MOD_DIR, 'collar-plaid.png'),
    },
    {
      label: 'Core Charcoal + Dragon Slv + Hood Black',
      base: path.join(GARMENTS_DIR, 'core-tee-charcoal-front.png'),
      sleeve: path.join(MOD_DIR, 'sleeve-dragon.png'),
      backHead: path.join(MOD_DIR, 'hood-black-back.png'),
      frontHead: path.join(MOD_DIR, 'hood-black-front.png'),
    },
    {
      label: 'Core White + Black Slv + Hood Plaid',
      base: path.join(GARMENTS_DIR, 'core-tee-white-front.png'),
      sleeve: path.join(MOD_DIR, 'sleeve-black.png'),
      backHead: path.join(MOD_DIR, 'hood-plaid-back.png'),
      frontHead: path.join(MOD_DIR, 'hood-plaid-front.png'),
    },
    {
      label: 'Core Black + Cream Slv + Kerah White',
      base: path.join(GARMENTS_DIR, 'core-tee-black-front.png'),
      sleeve: path.join(MOD_DIR, 'sleeve-cream.png'),
      backHead: null,
      frontHead: path.join(MOD_DIR, 'collar-white.png'),
    },
  ];

  const cols = 6;
  const rows = 4; // row0: 4 heroes; row1-2: 11 cards; row3: 4 combos
  const totalW = cols * (cellW + pad) + pad;
  const totalH = rows * (cellH + pad) + pad;

  const comps = [];

  // Row 0: Heroes
  for (let i = 0; i < 4; i++) {
    const thumb = await sharp(path.join(HERO_DIR, `hero-${i + 1}.jpg`))
      .resize(cellW, cellH - 22, { fit: 'cover' })
      .png()
      .toBuffer();
    comps.push({ input: thumb, left: pad + i * (cellW + pad), top: pad });
  }

  // Row 1 & 2: 11 Modular Cards on #F2F2F0
  for (let i = 0; i < cards.length; i++) {
    const r = 1 + Math.floor(i / cols);
    const c = i % cols;
    const x = pad + c * (cellW + pad);
    const y = pad + r * (cellH + pad);
    const bg = Buffer.from(
      `<svg width="${cellW}" height="${cellH}"><rect width="${cellW}" height="${cellH}" fill="#F2F2F0" /><rect y="${cellH - 22}" width="${cellW}" height="22" fill="#111" /><text x="${cellW / 2}" y="${cellH - 7}" text-anchor="middle" fill="#6BE600" font-family="monospace" font-size="10">${cards[i].replace('-card.png', '')}</text></svg>`
    );
    const thumb = await sharp(path.join(MOD_DIR, cards[i]))
      .resize(cellW, cellH - 22, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    comps.push({ input: bg, left: x, top: y });
    comps.push({ input: thumb, left: x, top: y });
  }

  // Row 3: Live Layered Simulator Composites
  for (let i = 0; i < combos.length; i++) {
    const x = pad + i * (cellW + pad);
    const y = pad + 3 * (cellH + pad);
    const layers = [];
    if (combos[i].backHead) layers.push({ input: combos[i].backHead, left: 0, top: 0 });
    if (combos[i].sleeve) layers.push({ input: combos[i].sleeve, left: 0, top: 0 });
    layers.push({ input: combos[i].base, left: 0, top: 0 });
    if (combos[i].frontHead) layers.push({ input: combos[i].frontHead, left: 0, top: 0 });

    const comboMerged = await sharp({
      create: { width: W, height: H, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
    })
      .composite(layers)
      .png()
      .toBuffer();

    const comboPng = await sharp(comboMerged)
      .resize(cellW, cellH - 22, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();

    const label = Buffer.from(
      `<svg width="${cellW}" height="22"><rect width="${cellW}" height="22" fill="#111" /><text x="${cellW / 2}" y="14" text-anchor="middle" fill="#fff" font-family="monospace" font-size="9">${combos[i].label}</text></svg>`
    );
    comps.push({ input: comboPng, left: x, top: y });
    comps.push({ input: label, left: x, top: y + cellH - 22 });
  }

  await sharp({
    create: { width: totalW, height: totalH, channels: 4, background: { r: 30, g: 30, b: 32, alpha: 1 } },
  })
    .composite(comps)
    .png()
    .toFile(path.join(RAW_DIR, 'qc-modular.png'));

  console.log('✓ Generated Visual QC Sheet -> raw-assets/qc-modular.png');
}

async function main() {
  await fs.mkdir(HERO_DIR, { recursive: true });
  await fs.mkdir(MOD_DIR, { recursive: true });

  await generateHeroImages();
  const src = await extractModularSources();
  await generateModularSleeves(src);
  await generateModularHoods(src);
  await generateModularCollars(src);
  await buildModularQC();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
