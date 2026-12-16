import { FONTS, PALETTE } from './palette';
import { fbm2D, mulberry32 } from './prng';
import { ArchivalArtId, CaseDefinition } from './types';
import { buildArchivalArt, buildMissingPosterArt } from './archivalArt';

export interface PrebuiltBoardAssets {
  boardCanvas: HTMLCanvasElement;
  boardScaleFactor: number; // offscreen scale relative to logical 4320x7680
  grainTile: HTMLCanvasElement;
  archivalArt: Record<string, HTMLCanvasElement>;
}

/**
 * Generates a tileable deterministic film grain pattern (256x256)
 * so per-frame grain can be offset deterministically by frameIndex at 60 FPS
 * with zero per-pixel CPU bottleneck.
 */
function buildGrainTile(seed: number): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rng = mulberry32(seed ^ 0x517cc1b7);

  for (let i = 0; i < img.data.length; i += 4) {
    // Monochrome fine cinema grain centered around neutral gray
    const v = rng() > 0.5 ? 238 : 16;
    const alpha = Math.floor(rng() * 54);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = alpha;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Pre-renders the static evidence board surface (mottled teal-green felt `#1f3634`
 * with `#2c4a47` lighter blotches and `#142422` dark shadows) plus the faded
 * topographic/road map in `#5f8a86` (35-50% opacity) and condensed place names
 * in `#8fb3ae`.
 *
 * Logical board dimensions are 4320x7680. We render the static background at 0.5x
 * (2160x3840) — crisp even at maximum zoom while keeping memory fast and instant.
 */
export function buildBoardAssets(caseData: CaseDefinition): PrebuiltBoardAssets {
  const boardScaleFactor = 0.5;
  const bw = Math.round(caseData.board.w * boardScaleFactor);
  const bh = Math.round(caseData.board.h * boardScaleFactor);

  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = bw;
  boardCanvas.height = bh;
  const ctx = boardCanvas.getContext('2d')!;

  // 1. Mottled dark teal-green felt base (#1f3634 base, #2c4a47 lights, #142422 shadows)
  const noiseW = 180;
  const noiseH = 320;
  const noiseCanvas = document.createElement('canvas');
  noiseCanvas.width = noiseW;
  noiseCanvas.height = noiseH;
  const nCtx = noiseCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(noiseW, noiseH);

  // Base #1f3634 (31, 54, 52), light #2c4a47 (44, 74, 71), dark #142422 (20, 36, 34)
  for (let y = 0; y < noiseH; y++) {
    for (let x = 0; x < noiseW; x++) {
      const f = fbm2D(x * 0.055, y * 0.055, caseData.seed, 4);
      const fine = fbm2D(x * 0.22, y * 0.22, caseData.seed + 313, 2);
      const t = Math.max(0, Math.min(1, f * 0.8 + fine * 0.2));

      let r: number;
      let g: number;
      let b: number;
      if (t < 0.5) {
        const u = t * 2;
        r = 20 + (31 - 20) * u;
        g = 36 + (54 - 36) * u;
        b = 34 + (52 - 34) * u;
      } else {
        const u = (t - 0.5) * 2;
        r = 31 + (44 - 31) * u;
        g = 54 + (74 - 54) * u;
        b = 52 + (71 - 52) * u;
      }
      const idx = (y * noiseW + x) * 4;
      nImg.data[idx] = Math.round(r);
      nImg.data[idx + 1] = Math.round(g);
      nImg.data[idx + 2] = Math.round(b);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(noiseCanvas, 0, 0, bw, bh);

  // Subtle tactile felt weave crosshatch
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 36, 34, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 0; y < bh; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(bw, y);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Printed archival map sheet region in center of board (soft edge feather like refs/03 & refs/13)
  ctx.save();
  ctx.scale(boardScaleFactor, boardScaleFactor);

  const [mcx, mcy] = caseData.board.mapCenter;
  const mr = caseData.board.mapRadius;

  // Softly brighter vintage map sheet backing
  const mapBacking = ctx.createRadialGradient(mcx, mcy, mr * 0.15, mcx, mcy, mr * 1.15);
  mapBacking.addColorStop(0, 'rgba(95, 138, 134, 0.22)');
  mapBacking.addColorStop(0.72, 'rgba(95, 138, 134, 0.12)');
  mapBacking.addColorStop(1, 'rgba(20, 36, 34, 0)');
  ctx.fillStyle = mapBacking;
  ctx.fillRect(0, 0, caseData.board.w, caseData.board.h);

  // Subtle lat/lon cartographic grid lines inside map zone
  ctx.strokeStyle = 'rgba(95, 138, 134, 0.16)';
  ctx.lineWidth = 2;
  const gridStep = 380;
  for (let gx = mcx - mr; gx <= mcx + mr; gx += gridStep) {
    ctx.beginPath();
    ctx.moveTo(gx, mcy - mr * 1.15);
    ctx.lineTo(gx, mcy + mr * 1.15);
    ctx.stroke();
  }
  for (let gy = mcy - mr * 1.15; gy <= mcy + mr * 1.15; gy += gridStep) {
    ctx.beginPath();
    ctx.moveTo(mcx - mr, gy);
    ctx.lineTo(mcx + mr, gy);
    ctx.stroke();
  }

  // Procedural topographic contour rings around mountainous areas
  const rng = mulberry32(caseData.seed + 999);
  ctx.strokeStyle = 'rgba(95, 138, 134, 0.22)';
  ctx.lineWidth = 1.6;
  for (let cIdx = 0; cIdx < 16; cIdx++) {
    const cx = mcx + (rng() - 0.5) * mr * 1.45;
    const cy = mcy + (rng() - 0.5) * mr * 1.75;
    const baseR = 90 + rng() * 190;
    for (let ring = 0; ring < 3; ring++) {
      const rr = baseR + ring * 34;
      ctx.beginPath();
      for (let a = 0; a <= 24; a++) {
        const theta = (a / 24) * Math.PI * 2;
        const wob = 1 + 0.18 * Math.sin(theta * 3 + cIdx) + 0.1 * Math.cos(theta * 5 + ring);
        const px = cx + Math.cos(theta) * rr * wob;
        const py = cy + Math.sin(theta) * rr * 0.72 * wob;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Case-specific map polylines (coastline, rivers, highways, state borders, contours)
  for (const poly of caseData.board.polylines) {
    if (poly.points.length < 2) continue;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(poly.points[0][0], poly.points[0][1]);
    for (let i = 1; i < poly.points.length; i++) {
      ctx.lineTo(poly.points[i][0], poly.points[i][1]);
    }

    if (poly.kind === 'river') {
      ctx.strokeStyle = 'rgba(95, 138, 134, 0.52)';
      ctx.lineWidth = poly.width ?? 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = 'rgba(20, 36, 34, 0.42)';
      ctx.lineWidth = Math.max(2, (poly.width ?? 10) * 0.42);
      ctx.stroke();
    } else if (poly.kind === 'coast') {
      ctx.strokeStyle = 'rgba(95, 138, 134, 0.48)';
      ctx.lineWidth = poly.width ?? 6;
      ctx.stroke();
    } else if (poly.kind === 'border') {
      ctx.strokeStyle = 'rgba(143, 179, 174, 0.38)';
      ctx.lineWidth = poly.width ?? 4;
      ctx.setLineDash([24, 14, 6, 14]);
      ctx.stroke();
    } else if (poly.kind === 'highway') {
      ctx.strokeStyle = 'rgba(95, 138, 134, 0.44)';
      ctx.lineWidth = poly.width ?? 4.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(95, 138, 134, 0.28)';
      ctx.lineWidth = poly.width ?? 2.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Subtle faint road branch capillaries for dense archival map texture (like refs/03)
  ctx.strokeStyle = 'rgba(95, 138, 134, 0.26)';
  ctx.lineWidth = 2;
  for (let b = 0; b < 34; b++) {
    let px = mcx + (rng() - 0.5) * mr * 1.6;
    let py = mcy + (rng() - 0.5) * mr * 1.9;
    ctx.beginPath();
    ctx.moveTo(px, py);
    const segs = 3 + Math.floor(rng() * 4);
    for (let s = 0; s < segs; s++) {
      px += (rng() - 0.5) * 260;
      py += (rng() - 0.5) * 260;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Map place labels in condensed grotesque ALL CAPS (#8fb3ae at 46% opacity)
  ctx.fillStyle = PALETTE.mapLabel;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const lbl of caseData.board.regionLabels) {
    ctx.save();
    ctx.globalAlpha = 0.48;
    ctx.translate(lbl.pos[0], lbl.pos[1]);
    if (lbl.rot) ctx.rotate((lbl.rot * Math.PI) / 180);
    ctx.font = `600 ${lbl.size}px ${FONTS.mapSans}`;
    ctx.fillText(lbl.text.toUpperCase(), 0, 0);
    ctx.restore();
  }

  ctx.restore();

  // 3. Pre-render procedural archival B&W photos for every photo card in the case
  const archivalArt: Record<string, HTMLCanvasElement> = {};
  const artIds = new Set<ArchivalArtId>();
  for (const item of caseData.items) {
    if (item.type === 'photo') {
      artIds.add(item.artId);
      if (item.missingPoster) {
        archivalArt[item.id] = buildMissingPosterArt(item.missingPoster, 640, 440, item.id);
      }
    }
  }
  for (const id of artIds) {
    archivalArt[id] = buildArchivalArt(id, 640, 440);
  }

  return {
    boardCanvas,
    boardScaleFactor,
    grainTile: buildGrainTile(caseData.seed),
    archivalArt,
  };
}
