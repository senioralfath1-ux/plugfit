import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const REF_DIR = path.join(ROOT, 'raw-assets', 'modular-refs');
const OUT_DIR = path.join(ROOT, 'raw-assets', 'gemini-v3');
const ENV_LOCAL_PATH = path.join(ROOT, '.env.local');
const MODEL = 'gemini-nano-banana-2.1';

const COLOR_LABELS = {
  olive: 'Washed Dark Olive matte 300 GSM heavyweight combed cotton',
  black: 'Obsidian Black deep matte 300 GSM heavyweight combed cotton',
  cream: 'Off-White Cream warm natural bone 300 GSM heavyweight combed cotton',
  charcoal: 'Washed Slate Charcoal matte dark grey 300 GSM heavyweight combed cotton',
};

function mimeFromPath(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
}

async function resolveApiKey() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (existsSync(ENV_LOCAL_PATH)) {
    const raw = await fs.readFile(ENV_LOCAL_PATH, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const match = /^GEMINI_API_KEY\s*=\s*(.+)$/.exec(trimmed);
      if (match) {
        const val = match[1].trim().replace(/^['"]|['"]$/g, '');
        if (val) return val;
      }
    }
  }
  return '';
}

function extractImageBase64(interaction) {
  if (interaction?.output_image?.data) {
    return interaction.output_image.data;
  }
  if (Array.isArray(interaction?.steps)) {
    for (let s = interaction.steps.length - 1; s >= 0; s--) {
      const step = interaction.steps[s];
      if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
      for (let c = step.content.length - 1; c >= 0; c--) {
        const item = step.content[c];
        if (item?.type === 'image' && item?.data) return item.data;
      }
    }
  }
  return null;
}

function buildWaves() {
  const refYakuza = path.join(REF_DIR, 'crossmix-olive-yakuza.jpg');
  const refFlameSheet = path.join(REF_DIR, 'v1-olive-base-flame-sheet.jpg');
  const refNeckGuide = path.join(REF_DIR, 'tech-neck-port-3step.jpg');
  const out = (name) => path.join(OUT_DIR, `${name}.png`);

  // WAVE 1: 8 Master Studio Anchors
  const wave1 = [
    {
      name: 'base-olive-none',
      wave: 1,
      refs: [refYakuza, refFlameSheet],
      prompt: [
        'Photorealistic 3D Ghost Mannequin e-commerce studio product photo of ONLY the plain oversized drop-shoulder short-sleeve Washed Dark Olive 300 GSM heavyweight combed cotton t-shirt.',
        'Reference the first image for the exact tee silhouette, thick crew neck rib with snap ports, and natural 300 GSM folds — completely REMOVE the black dragon long lower sleeves.',
        'Reference the second image left side for clean plain olive tee proportions with open elbow-length short-sleeve hems and subtle matte gunmetal snap ports peeking slightly inside each cuff hem.',
        'Include 5 to 7 small low-profile matte gunmetal snap button ports neatly and symmetrically spaced along the inner crewneck rib.',
        'CRITICAL FRAMING: 3:4 portrait aspect ratio. Position the tee centered horizontally in the lower-middle frame with GENEROUS EMPTY HEADROOM AT THE TOP (top ~26% of frame completely empty above the back neckline) plus clean side (~7%) and bottom (~14%) margins so detachable hoods fit cleanly above the collar without clipping.',
        'Uniform smooth very light gray studio backdrop (#EDEDEB), soft even diffused studio lighting, zero human model, zero wooden hanger, zero text or logos.',
      ].join(' '),
    },
    {
      name: 'rack-olive-front',
      wave: 1,
      refs: [refFlameSheet],
      prompt: [
        'Photorealistic studio e-commerce photograph of the plain oversized drop-shoulder Washed Dark Olive 300 GSM heavyweight combed cotton t-shirt hanging straight-on from a slim matte dark-walnut wooden coat hanger with a thin matte silver steel hook.',
        'Reference the left side of the attached sheet for the washed dark olive 300 GSM cotton tee proportions, thick crew neck rib with subtle small matte gunmetal snap sockets spaced cleanly inside the neckline rib, zero chest text or prints.',
        'CRITICAL FRAMING: 3:4 portrait frame. Center the tee and hanger horizontally. Place the very top curve of the silver metal hanger hook close to the top edge (~5% from the top edge) and let the tee drape naturally downward with ~10% empty margin at the bottom.',
        'Uniform very light neutral gray-white studio backdrop (#F5F5F3), soft even diffused studio lighting, natural cotton weight folds, zero human model, zero text.',
      ].join(' '),
    },
    {
      name: 'rack-olive-side',
      wave: 1,
      refs: [],
      prompt: [
        'Photorealistic studio side-profile (90-degree edge-on narrow side silhouette) e-commerce photograph of an oversized Washed Dark Olive 300 GSM heavyweight combed cotton short-sleeve t-shirt hanging straight down vertically from a slim matte dark-walnut wooden coat hanger with a thin matte silver steel hook at the top.',
        'CRITICAL FRAMING: 3:4 portrait frame matching a hanging rack slot. Silver hook top centered near ~5% from the top edge, slim walnut hanger cross-section cleanly holding the shoulder seam, folded narrow olive cotton tee hanging naturally down to ~10% from the bottom edge.',
        'Uniform very light neutral gray-white studio backdrop (#F5F5F3), soft even diffused studio lighting, realistic heavyweight cotton thickness, zero human model, zero text or graphics.',
      ].join(' '),
    },
    {
      name: 'card-sleeve-plain-cream',
      wave: 1,
      refs: [refFlameSheet],
      prompt: [
        'Photorealistic 3D Ghost Mannequin studio product photograph of a standalone pair of shortened HALF-LENGTH detachable forearm sleeves (covering from the elbow cuff down to the ribbed wrist cuff ONLY — absolutely NO shoulders and NO armholes).',
        'Use the right half of the reference image for the 3D ghost mannequin forearm shape, natural 300 GSM cotton wrist stacking folds, and open circular top cuffs with 3 small matte gunmetal male snap studs neatly spaced along the ~2cm top attaching rim.',
        'IMPORTANT: Make both sleeves 100% PURE SOLID PLAIN Off-White Cream heavyweight cotton — completely REMOVE all black tribal flame graphics so the outer cotton fabric is smooth, clean, solid cream with natural soft daylight shadows.',
        'Symmetrical left and right half-sleeves centered comfortably in a 3:4 portrait frame with ~12% clean empty margin around all 4 sides over a uniform smooth #F2F2F0 studio backdrop. Zero human arms, zero hanger, zero text.',
      ].join(' '),
    },
    {
      name: 'card-sleeve-flame',
      wave: 1,
      refs: [refFlameSheet],
      prompt: [
        'Crisp high-resolution photorealistic 3D Ghost Mannequin studio product photograph of a standalone pair of shortened HALF-LENGTH Cream Flame forearm detachable sleeves (elbow down to ribbed wrist cuff ONLY — NO shoulders and NO armholes) in Off-White Cream 300 GSM cotton with sharp black graphic tribal flame motifs along both outer forearm sides.',
        'Reference the right half of the attached image for the exact sleeve shape, ribbed wrist cuffs, natural wrist stacking folds, and open circular top cuff rims with 3 matte gunmetal snap studs.',
        'Symmetrical pair centered comfortably in a 3:4 portrait frame with ~12% empty margin on all edges over a uniform smooth #F2F2F0 studio backdrop. Zero labels, zero text headings, zero hanger.',
      ].join(' '),
    },
    {
      name: 'card-sleeve-yakuza',
      wave: 1,
      refs: [refYakuza],
      prompt: [
        'Photorealistic 3D Ghost Mannequin studio product photograph of a standalone pair of shortened HALF-LENGTH detachable forearm sleeves (from the elbow cuff to ribbed wrist cuff ONLY — absolutely NO green t-shirt fabric and NO shoulders) extracted cleanly in matte black 300 GSM heavyweight cotton featuring detailed traditional Japanese Yakuza artwork (dragon, white/grey clouds, crimson red flames/ribbons, golden-brown scales, pink sakura blossoms).',
        'Reference the lower forearm sleeves in the attached image for the exact artwork style and wrist stacking folds. Finish both top openings cleanly as structured circular cuffs with a ~2cm black attaching lip showing 3 small matte gunmetal snap studs.',
        'Symmetrical pair centered neatly in a 3:4 portrait frame with ~12% margin on all sides over a uniform smooth #F2F2F0 studio backdrop. Zero hanger, zero human model, zero text.',
      ].join(' '),
    },
    {
      name: 'card-hood-cream',
      wave: 1,
      refs: [refNeckGuide],
      prompt: [
        'Photorealistic 3D Ghost Mannequin studio product photograph of a standalone detachable Off-White Cream 300 GSM heavyweight French terry cotton hood (look at panel 2 top-left Cream hood in the reference image).',
        'Wide relaxed natural boxy-streetwear three-dimensional hood volume with soft deep interior shadow, clean crossed overlap throat folds, and a curved bottom attaching rim featuring 5 matte gunmetal snap studs neatly and symmetrically spaced.',
        'Centered cleanly in a 3:4 portrait frame with generous ~14% empty margin on all 4 sides over a uniform smooth #F2F2F0 studio backdrop. Zero human mannequin, zero hanger, zero text or dashed lines.',
      ].join(' '),
    },
    {
      name: 'card-collar-cream',
      wave: 1,
      refs: [refNeckGuide],
      prompt: [
        'Photorealistic 3D Ghost Mannequin studio product photograph of a standalone detachable Off-White Cream heavyweight brushed cotton twill shirt collar (look at panel 2 top-right Cream collar in the reference image).',
        'Structured two-piece collar stand with pointed folded collar leaves, buttoned neatly at front collar stand, two small matte gunmetal snap buttons near collar leaf tips, and 4 small matte gunmetal snap sockets neatly spaced inside the back collar stand.',
        'Centered neatly with 3D circular neck volume in a 3:4 portrait frame with generous ~15% empty margin on all sides over a uniform smooth #F2F2F0 studio backdrop. Zero t-shirt body, zero hanger, zero text.',
      ].join(' '),
    },
  ];

  // WAVE 2A-1: Base colorways + Olive back view locked to base-olive-none
  const wave2a1 = [
    ...['black', 'cream', 'charcoal'].map((c) => ({
      name: `base-${c}-none`,
      wave: 2,
      sub: '2a1',
      refs: [out('base-olive-none')],
      prompt: [
        `Edit the attached 3D Ghost Mannequin olive t-shirt image to change ONLY the cotton fabric color into ${COLOR_LABELS[c]}.`,
        'STRICT INVARIANTS: Keep the exact silhouette, tee size, centered horizontal alignment, generous top 26% headroom, drop-shoulder creases, and short-sleeve hems 100% identical in pixel position.',
        c === 'cream'
          ? 'Keep all 5-7 inner crewneck snap sockets and subtle inner sleeve cuff snaps as DARK MATTE GUNMETAL GREY metal hardware (crisp metallic contrast against the warm Off-White Cream cotton — do NOT make the snaps white or washed out!).'
          : 'Keep all 5-7 inner crewneck snap sockets and subtle inner sleeve cuff snaps clearly visible as low-profile matte gunmetal metal hardware.',
        'Uniform smooth #EDEDEB studio backdrop, zero graphics, zero hanger, zero text.',
      ].join(' '),
    })),
    {
      name: 'base-olive-back',
      wave: 2,
      sub: '2a1',
      refs: [out('base-olive-none')],
      prompt: [
        'Edit the attached 3D Ghost Mannequin Washed Dark Olive t-shirt image into its exact matching BACK VIEW (rear view from behind).',
        'Keep identical framing, generous top ~26% empty headroom, shoulder width, drop-shoulder elbow-length short sleeves, bottom hem position, and 300 GSM washed olive cotton texture.',
        'Replace the front deep collar scoop with a clean high raised rear crewneck rib collar seamless across the upper back (ZERO front neck snap sockets visible from behind). Uniform #EDEDEB studio backdrop, zero hanger, zero text.',
      ].join(' '),
    },
  ];

  // WAVE 2A-2: Back views for Black, Cream, Charcoal locked to base-olive-back
  const wave2a2 = ['black', 'cream', 'charcoal'].map((c) => ({
    name: `base-${c}-back`,
    wave: 2,
    sub: '2a2',
    refs: [out('base-olive-back')],
    prompt: [
      `Edit the attached 3D Ghost Mannequin olive t-shirt BACK VIEW to change ONLY the fabric color into ${COLOR_LABELS[c]}.`,
      'Keep exact tee position, back crewneck rib height, top headroom, short-sleeve alignment, and bottom hem folds 100% identical. Uniform #EDEDEB studio backdrop, zero front snaps, zero text.',
    ].join(' '),
  }));

  // WAVE 2B: Dark/Olive Standalone Module Cards
  const wave2b = [
    {
      name: 'card-sleeve-plain-black',
      wave: 2,
      sub: '2b',
      refs: [out('card-sleeve-plain-cream')],
      prompt:
        'Edit this standalone pair of plain cream half-length 3D Ghost Mannequin forearm sleeves to change ONLY the cotton fabric color to deep matte Obsidian Black 300 GSM cotton with crisp dark-to-charcoal shading folds and sleek matte gunmetal top cuff snap studs. Keep exact sleeve shape, framing, and uniform #F2F2F0 backdrop. Zero text.',
    },
    {
      name: 'card-sleeve-plain-olive',
      wave: 2,
      sub: '2b',
      refs: [out('card-sleeve-plain-cream')],
      prompt:
        'Edit this standalone pair of plain cream half-length 3D Ghost Mannequin forearm sleeves to change ONLY the cotton fabric color to matte Washed Dark Olive 300 GSM cotton (military olive green with natural fold highlights) and matte gunmetal top cuff snap studs. Keep exact shape, framing, and uniform #F2F2F0 backdrop. Zero text.',
    },
    {
      name: 'card-hood-black',
      wave: 2,
      sub: '2b',
      refs: [out('card-hood-cream')],
      prompt:
        'Edit this standalone detachable Off-White Cream hood into deep matte Obsidian Black 300 GSM heavyweight French terry cotton with realistic dark charcoal fold highlights, deep interior shadow, and 5 dark matte gunmetal snap studs along the bottom curved rim. Keep identical shape, generous margins, and #F2F2F0 backdrop. Zero text.',
    },
    {
      name: 'card-collar-black',
      wave: 2,
      sub: '2b',
      refs: [out('card-collar-cream')],
      prompt:
        'Edit this standalone detachable Off-White Cream shirt collar into deep matte Obsidian Black heavyweight cotton twill with subtle tonal charcoal twill texture, matte black/gunmetal center button and collar-tip snap studs, plus 4 gunmetal snap sockets inside the back collar stand. Keep identical 3D shape, framing, and #F2F2F0 backdrop. Zero text.',
    },
  ];

  // WAVE 2C: Locked-anchor cross-mix sleeve renders on base-olive-none
  const sleeveSpecs = [
    {
      key: 'yakuza',
      refName: 'card-sleeve-yakuza',
      desc: 'matte black 300 GSM cotton forearm sleeves with traditional Japanese Yakuza dragon, white clouds, crimson red flames/ribbons, golden-brown scales, and pink sakura print',
    },
    {
      key: 'flame',
      refName: 'card-sleeve-flame',
      desc: 'Off-White Cream 300 GSM cotton forearm sleeves with sharp black graphic tribal flame motifs along both outer forearm sides',
    },
    {
      key: 'plain-cream',
      refName: 'card-sleeve-plain-cream',
      desc: '100% pure plain solid Off-White Cream 300 GSM cotton forearm sleeves with clean natural folds and ribbed wrist cuffs (zero prints)',
    },
    {
      key: 'plain-black',
      refName: 'card-sleeve-plain-black',
      desc: '100% pure plain solid Obsidian Black 300 GSM cotton forearm sleeves with natural folds and ribbed wrist cuffs (zero prints)',
    },
    {
      key: 'plain-olive',
      refName: 'card-sleeve-plain-olive',
      desc: '100% pure plain solid Washed Dark Olive 300 GSM cotton forearm sleeves matching the olive shade with natural folds and ribbed wrist cuffs (zero prints)',
    },
  ];

  const wave2c = sleeveSpecs.map((s) => ({
    name: `mix-olive-${s.key}`,
    wave: 2,
    sub: '2c',
    refs: [out('base-olive-none'), out(s.refName)],
    prompt: [
      `Using Image 1 as the LOCKED BASE ANCHOR, attach the HALF-LENGTH forearm sleeves shown in Image 2 (${s.desc}) smoothly into the underneath of both short-sleeve cuffs of Image 1.`,
      'STRICT CONTRACT: Keep the Washed Dark Olive short-sleeve tee body, neckline snap ports, shoulder drop, framing, top 26% headroom, and bottom hem of Image 1 in the EXACT same pixel position (Zero Attribute Bleed — sleeve colors must NOT bleed onto the short sleeves or torso!).',
      'Sleeves must emerge naturally from INSIDE/UNDER the short-sleeve hems with subtle realistic soft occlusion cast shadow from the short-sleeve cuff lip onto the upper forearm, natural 300 GSM wrist stacking folds, and ribbed cuffs comfortably inside the bottom frame margin. Uniform #EDEDEB studio backdrop, zero neck hood or collar, zero text.',
    ].join(' '),
  }));

  // WAVE 2D: Hanger Slider variants locked to rack-olive-front / rack-olive-side
  const wave2d1 = [
    {
      name: 'rack-olive-back',
      wave: 2,
      sub: '2d1',
      refs: [out('rack-olive-front')],
      prompt:
        'Edit this hanging Washed Dark Olive t-shirt front photo into its exact matching BACK VIEW hanging on the exact same dark-walnut wooden coat hanger and thin silver steel hook at the exact same vertical height (~5% top hook margin). Clean high rear crewneck rib collar with zero front snaps visible, natural olive cotton drape on #F5F5F3 backdrop, zero text.',
    },
    ...['black', 'cream', 'charcoal'].map((c) => ({
      name: `rack-${c}-front`,
      wave: 2,
      sub: '2d1',
      refs: [out('rack-olive-front')],
      prompt: `Edit this hanging olive t-shirt photo to change ONLY the t-shirt fabric color to ${COLOR_LABELS[c]}. Keep the exact wooden coat hanger, silver steel hook position at top (~5% margin), inner neckline matte gunmetal snap sockets${c === 'cream' ? ' (dark matte gunmetal metal contrasting cleanly on cream rib)' : ''}, tee drape, and uniform #F5F5F3 backdrop identical. Zero text.`,
    })),
  ];

  const wave2d2 = [
    ...['black', 'cream', 'charcoal'].map((c) => ({
      name: `rack-${c}-back`,
      wave: 2,
      sub: '2d2',
      refs: [out('rack-olive-back')],
      prompt: `Edit this hanging olive t-shirt BACK VIEW to change ONLY the cotton fabric color into ${COLOR_LABELS[c]}. Keep wooden hanger, silver hook position, size, drape, and uniform #F5F5F3 backdrop 100% identical. Zero text.`,
    })),
    ...['black', 'cream', 'charcoal'].map((c) => ({
      name: `rack-${c}-side`,
      wave: 2,
      sub: '2d2',
      refs: [out('rack-olive-side')],
      prompt: `Edit this side-profile hanging olive t-shirt photo to change ONLY the cotton fabric color into ${COLOR_LABELS[c]}. Keep exact 90-degree narrow side-profile drape, walnut hanger edge, top silver hook height (~5% from top), and uniform #F5F5F3 backdrop identical. Zero text.`,
    })),
  ];

  // WAVE 3: 16 Gemini-harmonized Base x Neck combinations
  const wave3 = [];
  for (const c of ['olive', 'black', 'cream', 'charcoal']) {
    for (const nc of ['cream', 'black']) {
      const neckDesc =
        nc === 'cream'
          ? 'Off-White Cream 300 GSM heavyweight French terry cotton'
          : 'Obsidian Black deep matte 300 GSM heavyweight French terry cotton';
      wave3.push({
        name: `sim-${c}-hood-${nc}`,
        wave: 3,
        refs: [out(`base-${c}-none`), refNeckGuide],
        prompt: [
          `Edit Image 1 (${COLOR_LABELS[c]} Base Tee) to cleanly attach a detachable ${neckDesc} HOOD (tudung) into the crewneck port, matching the exact natural tucked-in collar look shown in the top-right panel of Image 2.`,
          'CRITICAL INVARIANTS:',
          '1) Keep the EXACT t-shirt color, body position, drop-shoulder short-sleeve geometry, and bottom hem of Image 1 unchanged with ZERO attribute bleed onto the tee body or short sleeves (ZERO long forearm sleeves!).',
          '2) Hood dome must be wide, relaxed, heavyweight 300 GSM streetwear fit emerging naturally from UNDERNEATH the front crewneck rib with soft inner hood depth and natural folded crossed throat (no harsh artificial seam lines).',
          '3) The ENTIRE curved top of the hood MUST fit comfortably inside the 3:4 frame with at least 4–5% clean empty backdrop margin above the top seam of the hood (NEVER clip the top of the hood!).',
          'Uniform #EDEDEB studio backdrop, zero human model, zero hanger, zero text.',
        ].join(' '),
      });

      const colDesc =
        nc === 'cream'
          ? 'Off-White Cream heavyweight brushed cotton twill'
          : 'Obsidian Black deep matte heavyweight brushed cotton twill';
      wave3.push({
        name: `sim-${c}-kerah-${nc}`,
        wave: 3,
        refs: [out(`base-${c}-none`), refNeckGuide],
        prompt: [
          `Edit Image 1 (${COLOR_LABELS[c]} Base Tee) to cleanly attach a detachable ${colDesc} SHIRT COLLAR (kerah kemeja) at the neckline, matching the EXACT buttoned folded construction shown in the bottom-right panel of Image 2.`,
          'CRITICAL CONSTRUCTION DETAILS:',
          '1) Keep the EXACT t-shirt color, body position, drop-shoulder short sleeves, and bottom hem of Image 1 unchanged (ZERO long forearm sleeves, ZERO color bleed).',
          '2) Collar stand locks snugly INSIDE the t-shirt crewneck rib and is cleanly buttoned right at/over the front crewneck rib — THERE MUST BE ZERO HOLLOW WHITE RECTANGULAR HOLE OR EMPTY CUTOUT AT THE THROAT!',
          '3) The pointed collar leaves fold naturally outward resting neatly on top of the tee crewneck rib with subtle matte gunmetal snap accents near the collar tips and soft realistic contact shadow on the tee.',
          'Uniform #EDEDEB studio backdrop, zero human model, zero hanger, zero text.',
        ].join(' '),
      });
    }
  }

  return [...wave1, ...wave2a1, ...wave2a2, ...wave2b, ...wave2c, ...wave2d1, ...wave2d2, ...wave3];
}

async function generateOne(ai, task, forceSet) {
  const outPath = path.join(OUT_DIR, `${task.name}.png`);
  const shouldForce = forceSet.has('all') || forceSet.has(task.name);
  if (!shouldForce && existsSync(outPath)) {
    console.log(`  ↷ skip ${task.name} (already exists)`);
    return;
  }

  const input = [{ type: 'text', text: task.prompt }];
  for (const refPath of task.refs) {
    if (!existsSync(refPath)) {
      throw new Error(`Missing required reference image for ${task.name}: ${refPath}`);
    }
    const buf = await fs.readFile(refPath);
    input.push({
      type: 'image',
      mime_type: mimeFromPath(refPath),
      data: buf.toString('base64'),
    });
  }

  const maxAttempts = 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        response_format: {
          type: 'image',
          aspect_ratio: '3:4',
          image_size: '1K',
        },
        input,
      });

      const b64 = extractImageBase64(interaction);
      if (!b64) {
        throw new Error(`No output_image returned for ${task.name} (status=${interaction?.status})`);
      }
      const rawBuf = Buffer.from(b64, 'base64');
      await sharp(rawBuf).png({ compressionLevel: 6 }).toFile(outPath);
      const meta = await sharp(outPath).metadata();
      console.log(`  ✓ ${task.name}.png (${meta.width}x${meta.height})`);
      return;
    } catch (err) {
      const msg = err?.message || String(err);
      const isRetryable = /429|500|502|503|504|rate|quota|temporar|timeout|ECONNRESET/i.test(msg);
      if (attempt < maxAttempts && isRetryable) {
        const delayMs = 2500 * Math.pow(2, attempt - 1);
        console.warn(`  ! retry ${attempt}/${maxAttempts - 1} for ${task.name} in ${delayMs}ms: ${msg}`);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      throw new Error(`Failed ${task.name} on attempt ${attempt}: ${msg}`);
    }
  }
}

async function runPool(items, concurrency, worker) {
  let cursor = 0;
  const errors = [];
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      const item = items[idx];
      try {
        await worker(item);
      } catch (err) {
        errors.push(err);
      }
    }
  });
  await Promise.all(runners);
  if (errors.length > 0) {
    throw new Error(errors.map((e) => e.message).join('\n'));
  }
}

function parseArgs(argv) {
  const opts = { wave: 'all', concurrency: 3, only: null, force: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--wave' && argv[i + 1]) {
      opts.wave = argv[++i];
    } else if (arg === '--concurrency' && argv[i + 1]) {
      opts.concurrency = Math.max(1, parseInt(argv[++i], 10) || 3);
    } else if (arg === '--only' && argv[i + 1]) {
      opts.only = new Set(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg === '--force') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        opts.force.add('all');
      } else {
        i++;
        for (const s of next.split(',').map((x) => x.trim()).filter(Boolean)) {
          opts.force.add(s);
        }
      }
    }
  }
  return opts;
}

async function main() {
  const apiKey = await resolveApiKey();
  if (!apiKey) {
    console.error('ERROR: GEMINI_API_KEY is missing or empty.');
    console.error(`Set GEMINI_API_KEY in ${ENV_LOCAL_PATH} (gitignored) or in your shell environment, then rerun.`);
    process.exit(1);
  }

  await fs.mkdir(OUT_DIR, { recursive: true });
  const opts = parseArgs(process.argv.slice(2));
  const ai = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
  const allTasks = buildWaves();

  const filterTasks = (fn) =>
    allTasks.filter((t) => {
      if (opts.only && !opts.only.has(t.name)) return false;
      if (opts.wave !== 'all' && String(t.wave) !== String(opts.wave)) return false;
      return fn ? fn(t) : true;
    });

  const stageOrder = [
    ['Wave 1 — Master Anchors', (t) => t.wave === 1],
    ['Wave 2A1/2B/2C/2D1 — Primary Variants & Cross-Mix', (t) => t.wave === 2 && ['2a1', '2b', '2c', '2d1'].includes(t.sub)],
    ['Wave 2A2/2D2 — Secondary Back & Side Variants', (t) => t.wave === 2 && ['2a2', '2d2'].includes(t.sub)],
    ['Wave 3 — Harmonized Base x Neck Renders', (t) => t.wave === 3],
  ];

  for (const [label, pred] of stageOrder) {
    const batch = filterTasks(pred);
    if (batch.length === 0) continue;
    console.log(`\n▶ ${label} (${batch.length} assets, concurrency=${opts.concurrency})`);
    await runPool(batch, opts.concurrency, (t) => generateOne(ai, t, opts.force));
  }

  console.log('\n✓ All requested Gemini image generation tasks completed cleanly.');
}

main().catch((err) => {
  console.error('\n✗ Generation failed:\n', err.message || err);
  process.exit(1);
});
