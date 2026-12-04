import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const RAW_DIR = path.join(ROOT_DIR, 'raw-assets');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'garments');
const QC_PATH = path.join(RAW_DIR, 'qc-contact-sheet.png');

/**
 * Per-file distance threshold overrides when needed after inspecting qc-contact-sheet.png.
 * Default for light-bg garments is 32; white garments on #808080 gray default to 26.
 */
const THRESHOLD_OVERRIDES = {
  'ls-shirt-white-front.png': 24,
  'ls-shirt-white-back.png': 24,
  'ls-shirt-white-side.png': 24,
  'core-tee-white-front.png': 24,
  'core-tee-white-back.png': 24,
  'core-tee-white-side.png': 24,
  'distressed-tank-bone-front.png': 24,
  'distressed-tank-bone-back.png': 24,
};

function colorDistance(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Weighted perceptual Euclidean RGB distance
  const rMean = (r1 + r2) * 0.5;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  ) / 2.2;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function detectBackgroundColor(rgba, width, height) {
  const patchSize = Math.min(12, Math.floor(width / 8), Math.floor(height / 8));
  const corners = [
    [0, 0],
    [width - patchSize, 0],
    [0, height - patchSize],
    [width - patchSize, height - patchSize],
  ];

  const rs = [];
  const gs = [];
  const bs = [];

  for (const [cx, cy] of corners) {
    for (let y = cy; y < cy + patchSize; y++) {
      for (let x = cx; x < cx + patchSize; x++) {
        const idx = (y * width + x) * 4;
        rs.push(rgba[idx]);
        gs.push(rgba[idx + 1]);
        bs.push(rgba[idx + 2]);
      }
    }
  }

  return [median(rs), median(gs), median(bs)];
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function removeBackground(rgba, width, height, bgRGB, threshold) {
  const total = width * height;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const [bgR, bgG, bgB] = bgRGB;

  const trySeed = (x, y, maxDist) => {
    const idx = y * width + x;
    if (isBg[idx]) return;
    const p = idx * 4;
    const d = colorDistance(rgba[p], rgba[p + 1], rgba[p + 2], bgR, bgG, bgB);
    if (d <= maxDist) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // 1. Seed all 4 exterior edges
  for (let x = 0; x < width; x++) {
    trySeed(x, 0, threshold);
    trySeed(x, height - 1, threshold);
  }
  for (let y = 0; y < height; y++) {
    trySeed(0, y, threshold);
    trySeed(width - 1, y, threshold);
  }

  // BFS exterior flood-fill (4-connected)
  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % width;
    const cy = (cur - cx) / width;

    if (cx > 0) trySeed(cx - 1, cy, threshold);
    if (cx < width - 1) trySeed(cx + 1, cy, threshold);
    if (cy > 0) trySeed(cx, cy - 1, threshold);
    if (cy < height - 1) trySeed(cx, cy + 1, threshold);
  }

  // 2. Interior hanger-triangle cleanup: top 22% height, center 34% width
  const triTop = Math.floor(height * 0.03);
  const triBottom = Math.floor(height * 0.23);
  const triLeft = Math.floor(width * 0.33);
  const triRight = Math.floor(width * 0.67);
  const strictTriThreshold = Math.min(18, threshold * 0.72);

  head = 0;
  tail = 0;
  for (let y = triTop; y <= triBottom; y++) {
    for (let x = triLeft; x <= triRight; x++) {
      const idx = y * width + x;
      if (isBg[idx]) continue;
      const p = idx * 4;
      const d = colorDistance(rgba[p], rgba[p + 1], rgba[p + 2], bgR, bgG, bgB);
      if (d <= strictTriThreshold) {
        isBg[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % width;
    const cy = (cur - cx) / width;
    if (cy < triTop || cy > triBottom || cx < triLeft || cx > triRight) continue;
    if (cx > triLeft) trySeed(cx - 1, cy, strictTriThreshold + 4);
    if (cx < triRight) trySeed(cx + 1, cy, strictTriThreshold + 4);
    if (cy > triTop) trySeed(cx, cy - 1, strictTriThreshold + 4);
    if (cy < triBottom) trySeed(cx, cy + 1, strictTriThreshold + 4);
  }

  // Apply background alpha = 0
  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      rgba[i * 4 + 3] = 0;
    }
  }

  // 3. Edge anti-aliasing & background color decontamination (2px neighborhood)
  const featherMax = threshold + 16;
  const distToBg = new Uint8Array(total);
  distToBg.fill(255);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (isBg[idx]) {
        distToBg[idx] = 0;
        continue;
      }
      let minN = 255;
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          if (isBg[ny * width + nx]) {
            const manhattan = Math.abs(dx) + Math.abs(dy);
            if (manhattan < minN) minN = manhattan;
          }
        }
      }
      distToBg[idx] = minN;
    }
  }

  for (let i = 0; i < total; i++) {
    if (isBg[i]) continue;
    const nDist = distToBg[i];
    if (nDist <= 2) {
      const p = i * 4;
      const r = rgba[p];
      const g = rgba[p + 1];
      const b = rgba[p + 2];
      const d = colorDistance(r, g, b, bgR, bgG, bgB);

      if (d < featherMax) {
        const norm = Math.max(
          0,
          Math.min(1, (d - threshold * 0.55) / (featherMax - threshold * 0.55))
        );
        const alpha = nDist === 1 ? Math.pow(norm, 1.1) : Math.min(1, norm + 0.32);
        const safeA = Math.max(alpha, 0.08);
        rgba[p] = clampByte((r - (1 - alpha) * bgR) / safeA);
        rgba[p + 1] = clampByte((g - (1 - alpha) * bgG) / safeA);
        rgba[p + 2] = clampByte((b - (1 - alpha) * bgB) / safeA);
        rgba[p + 3] = clampByte(alpha * 255);
      }
    }
  }
}

function measureOpaqueAndHook(rgba, width, height) {
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = rgba[(y * width + x) * 4 + 3];
      if (a > 45) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    throw new Error('Image became completely transparent after background removal');
  }

  // Horizontal centroid of opaque pixels in top 50px hanger-hook slice
  const hookSliceEnd = Math.min(maxY, minY + 50);
  let sumX = 0;
  let count = 0;

  for (let y = minY; y <= hookSliceEnd; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = rgba[(y * width + x) * 4 + 3];
      if (a > 60) {
        sumX += x;
        count++;
      }
    }
  }

  const hookCenterX = count > 0 ? sumX / count : (minX + maxX) / 2;
  return { minX, maxX, minY, maxY, hookCenterX };
}

async function processSingleImage(fileName) {
  const inputPath = path.join(RAW_DIR, fileName);
  const outputPath = path.join(OUT_DIR, fileName);
  const isSide = fileName.includes('-side.');

  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgba = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
  const { width, height } = info;

  const bgRGB = detectBackgroundColor(rgba, width, height);
  const threshold = THRESHOLD_OVERRIDES[fileName] ?? 32;

  removeBackground(rgba, width, height, bgRGB, threshold);

  const bounds = measureOpaqueAndHook(rgba, width, height);
  const cropW = bounds.maxX - bounds.minX + 1;
  const cropH = bounds.maxY - bounds.minY + 1;

  // Target canvas specs
  const targetW = isSide ? 480 : 900;
  const targetH = 1200;
  const maxW = isSide ? 420 : 840;
  const maxH = 1140;

  // Scale proportionally so garment + hook fits cleanly inside maxW x maxH
  const scale = Math.min(maxW / cropW, maxH / cropH);
  const scaledW = Math.max(1, Math.round(cropW * scale));
  const scaledH = Math.max(1, Math.round(cropH * scale));

  // Extract tight bounding crop and resize
  const croppedBuf = await sharp(Buffer.from(rgba), {
    raw: { width, height, channels: 4 },
  })
    .extract({
      left: bounds.minX,
      top: bounds.minY,
      width: cropW,
      height: cropH,
    })
    .resize(scaledW, scaledH, {
      kernel: sharp.kernel.lanczos3,
    })
    .png()
    .toBuffer();

  // Compute hook offset inside scaled crop and align to target horizontal center
  const scaledHookOffsetX = (bounds.hookCenterX - bounds.minX) * scale;
  let left = Math.round(targetW / 2 - scaledHookOffsetX);
  const top = 14;

  // Guard against horizontal clipping if an asymmetric sleeve sticks far out
  if (left < 4) left = 4;
  if (left + scaledW > targetW - 4) left = targetW - 4 - scaledW;

  await sharp({
    create: {
      width: targetW,
      height: targetH,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: croppedBuf, left, top }])
    .png({ compressionLevel: 9 })
    .toFile(outputPath);

  return { fileName, bgRGB, threshold, scaledW, scaledH, left, top };
}

async function generateQCContactSheet(fileNames) {
  const cols = 7;
  const cellW = 180;
  const cellH = 240;
  const pad = 12;
  const rows = Math.ceil(fileNames.length / cols);
  const sheetW = cols * (cellW + pad) + pad;
  const sheetH = rows * (cellH + pad) + pad;

  // Build split light/dark cell backdrop SVG with horizontal red hook-alignment line
  const cellRects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (idx >= fileNames.length) break;
      const x = pad + c * (cellW + pad);
      const y = pad + r * (cellH + pad);
      const hookY = y + Math.round((14 / 1200) * cellH) + 3;
      const label = fileNames[idx].replace('.png', '');
      cellRects.push(`
        <rect x="${x}" y="${y}" width="${cellW / 2}" height="${cellH}" fill="#EAEAE7" />
        <rect x="${x + cellW / 2}" y="${y}" width="${cellW / 2}" height="${cellH}" fill="#080808" />
        <line x1="${x}" y1="${hookY}" x2="${x + cellW}" y2="${hookY}" stroke="#FF2A2A" stroke-width="1" stroke-opacity="0.8" />
        <rect x="${x}" y="${y + cellH - 18}" width="${cellW}" height="18" fill="rgba(0,0,0,0.72)" />
        <text x="${x + cellW / 2}" y="${y + cellH - 5}" text-anchor="middle" fill="#6BE600" font-family="monospace" font-size="9">${label}</text>
      `);
    }
  }

  const backdropSvg = Buffer.from(
    `<svg width="${sheetW}" height="${sheetH}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#222222" />
      ${cellRects.join('\n')}
    </svg>`
  );

  const composites = [{ input: backdropSvg, left: 0, top: 0 }];

  for (let i = 0; i < fileNames.length; i++) {
    const file = fileNames[i];
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = pad + c * (cellW + pad);
    const y = pad + r * (cellH + pad);

    const thumb = await sharp(path.join(OUT_DIR, file))
      .resize(cellW, cellH - 18, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();

    composites.push({ input: thumb, left: x, top: y });
  }

  await sharp({
    create: {
      width: sheetW,
      height: sheetH,
      channels: 4,
      background: { r: 34, g: 34, b: 34, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(QC_PATH);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const entries = await fs.readdir(RAW_DIR);
  const pngs = entries
    .filter((f) => f.toLowerCase().endsWith('.png') && f !== 'qc-contact-sheet.png')
    .sort();

  if (pngs.length === 0) {
    console.log('No raw PNG files found in raw-assets/');
    return;
  }

  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const targets = onlyArg
    ? pngs.filter((f) => onlyArg.slice(7).split(',').includes(f))
    : pngs;

  console.log(`Processing ${targets.length} garment images...`);
  for (const file of targets) {
    const res = await processSingleImage(file);
    console.log(
      `✓ ${res.fileName} | bg=(${res.bgRGB.join(',')}) | thresh=${res.threshold} | box=${res.scaledW}x${res.scaledH} @ (${res.left},${res.top})`
    );
  }

  const outFiles = (await fs.readdir(OUT_DIR)).filter((f) => f.endsWith('.png')).sort();
  if (outFiles.length > 0) {
    await generateQCContactSheet(outFiles);
    console.log(`Generated QC contact sheet -> ${QC_PATH} (${outFiles.length} items)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
