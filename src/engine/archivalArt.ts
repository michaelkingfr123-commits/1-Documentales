import { mulberry32, hashString } from './prng';
import { ArchivalArtId, MissingPosterConfig } from './types';

function createOffscreen(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Adds authentic 1970s archival B&W film grain, warm silver-gelatin tint,
 * light scratches, and edge vignette to any photo canvas.
 */
function applyArchivalFinish(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number
): void {
  const rng = mulberry32(seed);

  // Subtle warm silver-gelatin contrast wash
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.18, w * 0.5, h * 0.5, w * 0.72);
  vig.addColorStop(0, 'rgba(245, 238, 220, 0.05)');
  vig.addColorStop(0.7, 'rgba(15, 14, 12, 0.18)');
  vig.addColorStop(1, 'rgba(8, 8, 7, 0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Fine photographic grain
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    // Convert to slightly warm B&W with +15% contrast
    const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    const contrasted = Math.max(0, Math.min(255, (lum - 128) * 1.18 + 124));
    const grain = (rng() - 0.5) * 26;
    const g = Math.max(0, Math.min(255, contrasted + grain));
    data[i] = Math.min(255, g * 1.03);
    data[i + 1] = g;
    data[i + 2] = g * 0.93;
  }
  ctx.putImageData(imgData, 0, 0);

  // Delicate archival vertical hairline scratches & dust specks
  ctx.strokeStyle = 'rgba(235, 228, 208, 0.14)';
  ctx.lineWidth = 1;
  for (let s = 0; s < 3; s++) {
    const sx = Math.floor(rng() * w);
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + (rng() - 0.5) * 3, h);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(235, 228, 208, 0.22)';
  for (let d = 0; d < 28; d++) {
    ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 1.8, 1 + rng() * 1.8);
  }
  ctx.restore();
}

/**
 * Generates a stylized B&W "CARTEL DE DESAPARECIDO / BOCETO DE ARCHIVO" sheet
 * (shaded human silhouette or custom uploaded portrait photo, procedural fingerprint,
 * and physical attributes).
 */
export function buildMissingPosterArt(
  config: MissingPosterConfig = {},
  w = 640,
  h = 440,
  seedKey = 'shaffer_missing_poster',
  portraitPhoto?: HTMLImageElement | HTMLCanvasElement
): HTMLCanvasElement {
  const c = createOffscreen(w, h);
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(hashString(seedKey));

  const title = (config.title ?? 'DESAPARECIDO').toUpperCase();
  const name = (config.name ?? 'BRIAN SHAFFER').toUpperCase();
  const age = (config.age ?? '27 AÑOS').toUpperCase();
  const height = (config.height ?? '1.88 M').toUpperCase();
  const eyes = (config.eyes ?? 'AVELLANA').toUpperCase();
  const lastSeen = (config.lastSeen ?? '01 ABR 2006 · 1:55 AM').toUpperCase();
  const caseCode = (config.caseCode ?? 'EXP. CPD-06-114').toUpperCase();

  // Aged archival cardstock background
  const paperGrad = ctx.createLinearGradient(0, 0, w, h);
  paperGrad.addColorStop(0, '#dbd4c1');
  paperGrad.addColorStop(0.5, '#cbc3af');
  paperGrad.addColorStop(1, '#b6ae99');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle ruled dossier background texture
  ctx.strokeStyle = 'rgba(30, 28, 24, 0.1)';
  ctx.lineWidth = 1;
  for (let y = 78; y < h - 32; y += 22) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(w - 16, y);
    ctx.stroke();
  }

  // Outer black dossier border
  ctx.strokeStyle = '#1b1a17';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, w - 24, h - 24);

  // Top stark black header strip ("DESAPARECIDO")
  ctx.fillStyle = '#171613';
  ctx.fillRect(16, 16, w - 32, 54);
  ctx.fillStyle = '#ebe4d0';
  ctx.font = 'bold 31px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w * 0.5, 43);

  // Left portrait frame: Custom uploaded portrait photo OR default shaded silhouette
  const px = 28;
  const py = 86;
  const pw = 236;
  const ph = 292;
  ctx.fillStyle = '#252420';
  ctx.fillRect(px, py, pw, ph);

  if (portraitPhoto) {
    const srcW =
      portraitPhoto instanceof HTMLImageElement
        ? portraitPhoto.naturalWidth || portraitPhoto.width
        : portraitPhoto.width;
    const srcH =
      portraitPhoto instanceof HTMLImageElement
        ? portraitPhoto.naturalHeight || portraitPhoto.height
        : portraitPhoto.height;
    const srcAspect = Math.max(1, srcW) / Math.max(1, srcH);
    const dstAspect = pw / ph;

    let sx = 0;
    let sy = 0;
    let sw = Math.max(1, srcW);
    let sh = Math.max(1, srcH);
    if (srcAspect > dstAspect) {
      sw = sh * dstAspect;
      sx = (srcW - sw) / 2;
    } else {
      sh = sw / dstAspect;
      sy = (srcH - sh) / 2;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();
    ctx.drawImage(portraitPhoto, sx, sy, sw, sh, px, py, pw, ph);

    // Subtle archival portrait edge shading inside frame
    const pVig = ctx.createRadialGradient(
      px + pw * 0.5,
      py + ph * 0.45,
      pw * 0.22,
      px + pw * 0.5,
      py + ph * 0.5,
      ph * 0.65
    );
    pVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    pVig.addColorStop(1, 'rgba(12, 11, 9, 0.34)');
    ctx.fillStyle = pVig;
    ctx.fillRect(px, py, pw, ph);
    ctx.restore();
  } else {
    // Moody side-lit studio backdrop inside portrait frame
    const spot = ctx.createRadialGradient(px + pw * 0.35, py + ph * 0.38, 12, px + pw * 0.45, py + ph * 0.45, pw * 0.78);
    spot.addColorStop(0, '#787368');
    spot.addColorStop(0.55, '#3b3933');
    spot.addColorStop(1, '#151411');
    ctx.fillStyle = spot;
    ctx.fillRect(px, py, pw, ph);

    // Height calibration lines behind silhouette (archival mugshot/sketch feel)
    ctx.strokeStyle = 'rgba(235, 228, 208, 0.18)';
    ctx.lineWidth = 1;
    for (let hy = py + 32; hy < py + ph; hy += 36) {
      ctx.beginPath();
      ctx.moveTo(px + 8, hy);
      ctx.lineTo(px + pw - 8, hy);
      ctx.stroke();
    }

    // Shaded human silhouette (head, hair contour, neck, collared jacket shoulders)
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();

    // Shoulders & jacket collar
    ctx.fillStyle = '#0e0d0b';
    ctx.beginPath();
    ctx.moveTo(px + 14, py + ph + 10);
    ctx.quadraticCurveTo(px + 28, py + ph * 0.68, px + pw * 0.36, py + ph * 0.62);
    ctx.lineTo(px + pw * 0.64, py + ph * 0.62);
    ctx.quadraticCurveTo(px + pw - 28, py + ph * 0.68, px + pw - 14, py + ph + 10);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillRect(px + pw * 0.41, py + ph * 0.48, pw * 0.18, ph * 0.18);

    // Head silhouette (slightly three-quarter shadow)
    ctx.beginPath();
    ctx.ellipse(px + pw * 0.5, py + ph * 0.34, 46, 58, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rim light along left cheek & shoulder for 3D archival sketch depth
    ctx.strokeStyle = 'rgba(235, 228, 208, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(px + pw * 0.5, py + ph * 0.34, 46, Math.PI * 0.72, Math.PI * 1.32);
    ctx.stroke();

    // Sketch crosshatching lines across shadow side
    ctx.strokeStyle = 'rgba(215, 208, 190, 0.16)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const sx = px + pw * 0.5 + (rng() - 0.1) * 34;
      const sy = py + ph * 0.22 + i * 7;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 18, sy - 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.strokeStyle = '#171613';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(px, py, pw, ph);

  // Right column: Physical data & Fingerprint
  const rx = 286;
  ctx.fillStyle = '#171613';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 21px monospace';
  ctx.fillText(name, rx, 110);
  ctx.fillRect(rx, 120, w - rx - 28, 2.5);

  ctx.font = 'bold 15px monospace';
  const rows = [
    `EDAD: ${age}`,
    `ESTATURA: ${height}`,
    `OJOS: ${eyes}`,
    `VISTO: ${lastSeen}`,
    `ARCHIVO: ${caseCode}`,
  ];
  rows.forEach((line, idx) => {
    ctx.fillStyle = idx === 3 ? '#11100e' : '#24221e';
    ctx.fillText(line, rx, 148 + idx * 27, w - rx - 28);
  });

  // Procedural archival Fingerprint box (bottom right)
  const fpBoxX = rx;
  const fpBoxY = 278;
  const fpBoxW = 132;
  const fpBoxH = 100;
  ctx.fillStyle = '#e5decb';
  ctx.fillRect(fpBoxX, fpBoxY, fpBoxW, fpBoxH);
  ctx.strokeStyle = '#1b1a17';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(fpBoxX, fpBoxY, fpBoxW, fpBoxH);

  // Concentric whorl ridges for fingerprint
  const fcx = fpBoxX + fpBoxW * 0.5;
  const fcy = fpBoxY + fpBoxH * 0.52;
  ctx.save();
  ctx.beginPath();
  ctx.rect(fpBoxX + 4, fpBoxY + 4, fpBoxW - 8, fpBoxH - 8);
  ctx.clip();
  ctx.strokeStyle = 'rgba(26, 24, 21, 0.84)';
  ctx.lineWidth = 1.45;
  for (let ring = 1; ring <= 11; ring++) {
    const radX = ring * 4.1;
    const radY = ring * 5.2;
    const segments = 5;
    for (let s = 0; s < segments; s++) {
      const a0 = (s / segments) * Math.PI * 2 + ring * 0.35;
      const a1 = a0 + (Math.PI * 2) / segments - 0.28;
      ctx.beginPath();
      ctx.ellipse(fcx, fcy, radX, radY, -0.14, a0, a1);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Stamp seal beside fingerprint ("BOCETO DE ARCHIVO")
  ctx.save();
  ctx.translate(fpBoxX + fpBoxW + 96, fpBoxY + 50);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#1c1a17';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-72, -24, 144, 48);
  ctx.fillStyle = '#1c1a17';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOCETO', 0, -8);
  ctx.fillText('OFICIAL', 0, 10);
  ctx.restore();

  // Bottom footer bar
  ctx.fillStyle = '#171613';
  ctx.fillRect(16, h - 46, w - 32, 30);
  ctx.fillStyle = '#ebe4d0';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CARTEL DE DESAPARECIDO // SIN RASTRO DESDE 2006', w * 0.5, h - 31);

  applyArchivalFinish(ctx, w, h, hashString(seedKey) + 51);
  return c;
}

/**
 * Converts a user-uploaded HTMLImageElement into an archival B&W canvas
 * matching the evidence board aesthetic (center-cropped to target aspect).
 */
export function processUploadedPhoto(
  img: HTMLImageElement,
  targetW = 640,
  targetH = 440,
  seedKey = 'upload'
): HTMLCanvasElement {
  const c = createOffscreen(targetW, targetH);
  const ctx = c.getContext('2d')!;

  const srcAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const dstAspect = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (srcAspect > dstAspect) {
    sw = img.naturalHeight * dstAspect;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstAspect;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
  applyArchivalFinish(ctx, targetW, targetH, hashString(seedKey));
  return c;
}

/**
 * Procedurally paints atmospheric archival B&W photographs (objects, silhouettes,
 * aircraft, riverbanks, buildings, missing person dossiers — never identifiable real faces).
 */
export function buildArchivalArt(artId: ArchivalArtId, w = 640, h = 440): HTMLCanvasElement {
  if (artId === 'shaffer_missing_poster') {
    return buildMissingPosterArt(
      {
        title: 'DESAPARECIDO',
        name: 'BRIAN SHAFFER',
        age: '27 AÑOS',
        height: '1.88 M',
        eyes: 'AVELLANA',
        lastSeen: '01 ABR 2006 · 1:55 AM',
        caseCode: 'COLUMBUS PD · #06',
      },
      w,
      h,
      artId
    );
  }

  const c = createOffscreen(w, h);
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(hashString(artId));

  // Base dark photographic sky / room tone
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#171715');
  bg.addColorStop(0.55, '#2b2a27');
  bg.addColorStop(1, '#121210');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (artId === 'cooper_boeing_727') {
    // 1971 Rainy night tarmac at Portland/Seattle airport — Boeing 727-100 silhouette + wet reflections + rear stairs
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#161615');
    sky.addColorStop(0.65, '#3b3a36');
    sky.addColorStop(1, '#58564f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.65);

    // Distant overcast rain haze & terminal floodlights
    for (let i = 0; i < 4; i++) {
      const lx = w * (0.14 + i * 0.24);
      const ly = h * 0.56;
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 95);
      glow.addColorStop(0, 'rgba(240, 236, 224, 0.72)');
      glow.addColorStop(0.35, 'rgba(200, 196, 184, 0.22)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 100, ly - 100, 200, 200);
    }

    // Wet tarmac ground with streaks
    const tarmac = ctx.createLinearGradient(0, h * 0.63, 0, h);
    tarmac.addColorStop(0, '#2a2926');
    tarmac.addColorStop(0.4, '#1b1a18');
    tarmac.addColorStop(1, '#0e0e0d');
    ctx.fillStyle = tarmac;
    ctx.fillRect(0, h * 0.63, w, h * 0.37);

    // Wet light reflections on tarmac
    for (let i = 0; i < 4; i++) {
      const lx = w * (0.14 + i * 0.24);
      const ref = ctx.createLinearGradient(lx, h * 0.63, lx, h);
      ref.addColorStop(0, 'rgba(215, 210, 198, 0.28)');
      ref.addColorStop(1, 'rgba(215, 210, 198, 0)');
      ctx.fillStyle = ref;
      ctx.fillRect(lx - 18, h * 0.63, 36, h * 0.34);
    }

    // Boeing 727-100 T-tail silhouette parked in profile
    ctx.save();
    ctx.fillStyle = '#141413';
    ctx.strokeStyle = '#6f6c64';
    ctx.lineWidth = 1.5;

    // Fuselage
    ctx.beginPath();
    ctx.moveTo(w * 0.13, h * 0.56);
    ctx.quadraticCurveTo(w * 0.11, h * 0.51, w * 0.22, h * 0.49);
    ctx.lineTo(w * 0.72, h * 0.48);
    ctx.lineTo(w * 0.85, h * 0.51);
    ctx.lineTo(w * 0.83, h * 0.55);
    ctx.lineTo(w * 0.72, h * 0.57);
    ctx.lineTo(w * 0.21, h * 0.57);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Swept T-Tail stabilizer
    ctx.beginPath();
    ctx.moveTo(w * 0.68, h * 0.485);
    ctx.lineTo(w * 0.79, h * 0.22);
    ctx.lineTo(w * 0.88, h * 0.22);
    ctx.lineTo(w * 0.81, h * 0.495);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horizontal top T-fin
    ctx.beginPath();
    ctx.moveTo(w * 0.76, h * 0.21);
    ctx.lineTo(w * 0.92, h * 0.205);
    ctx.lineTo(w * 0.93, h * 0.232);
    ctx.lineTo(w * 0.77, h * 0.236);
    ctx.closePath();
    ctx.fill();

    // Rear fuselage engine pod
    ctx.fillStyle = '#252422';
    ctx.fillRect(w * 0.64, h * 0.495, w * 0.12, h * 0.042);

    // Swept wing
    ctx.fillStyle = '#1d1c1a';
    ctx.beginPath();
    ctx.moveTo(w * 0.36, h * 0.55);
    ctx.lineTo(w * 0.62, h * 0.59);
    ctx.lineTo(w * 0.55, h * 0.61);
    ctx.lineTo(w * 0.33, h * 0.57);
    ctx.closePath();
    ctx.fill();

    // Landing gear struts
    ctx.strokeStyle = '#3e3d39';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.57);
    ctx.lineTo(w * 0.22, h * 0.65);
    ctx.moveTo(w * 0.49, h * 0.57);
    ctx.lineTo(w * 0.49, h * 0.65);
    ctx.stroke();

    // Lowered ventral airstair silhouette at the tail
    ctx.strokeStyle = '#8b877d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.76, h * 0.56);
    ctx.lineTo(w * 0.85, h * 0.65);
    ctx.stroke();

    // Illuminated cabin windows
    ctx.fillStyle = '#e8e2d0';
    for (let k = 0; k < 18; k++) {
      ctx.fillRect(w * 0.25 + k * 14, h * 0.515, 6, 8);
    }
    // Cockpit windshield
    ctx.fillStyle = '#d4cebc';
    ctx.beginPath();
    ctx.moveTo(w * 0.155, h * 0.515);
    ctx.lineTo(w * 0.195, h * 0.505);
    ctx.lineTo(w * 0.2, h * 0.525);
    ctx.lineTo(w * 0.155, h * 0.528);
    ctx.closePath();
    ctx.fill();

    // Distant silhouette of lone figure in dark trench coat & briefcase walking toward boarding stairs
    ctx.fillStyle = '#0c0c0b';
    const fx = w * 0.89;
    const fy = h * 0.67;
    ctx.beginPath();
    ctx.arc(fx, fy - 42, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(fx - 11, fy - 33, 22, 38);
    ctx.fillRect(fx - 9, fy + 5, 7, 22);
    ctx.fillRect(fx + 2, fy + 5, 7, 22);
    // Briefcase in hand
    ctx.fillRect(fx - 24, fy - 5, 16, 12);

    // Slanted rain streaks
    ctx.strokeStyle = 'rgba(225, 220, 205, 0.16)';
    ctx.lineWidth = 1;
    for (let r = 0; r < 110; r++) {
      const rx = rng() * w;
      const ry = rng() * h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 26);
      ctx.stroke();
    }
    ctx.restore();
  } else if (artId === 'cooper_briefcase') {
    // Overhead evidence table shot: open dark briefcase, neat stacks of $20 bills, cylinders & wires, parachute harness strap
    ctx.fillStyle = '#242320';
    ctx.fillRect(0, 0, w, h);

    // Desk lamp pool on evidence table
    const pool = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.5, w * 0.58);
    pool.addColorStop(0, '#5a5850');
    pool.addColorStop(0.6, '#2d2c28');
    pool.addColorStop(1, '#121210');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, w, h);

    // Evidence scale ruler along bottom
    ctx.fillStyle = '#dcd5c3';
    ctx.fillRect(w * 0.08, h * 0.86, w * 0.84, 18);
    ctx.fillStyle = '#1b1a18';
    for (let i = 0; i < 24; i++) {
      if (i % 2 === 0) ctx.fillRect(w * 0.08 + i * ((w * 0.84) / 24), h * 0.86, (w * 0.84) / 24, 9);
    }

    // Open leather attaché case
    ctx.save();
    ctx.translate(w * 0.5, h * 0.46);
    ctx.rotate(-0.04);
    ctx.fillStyle = '#141312';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;
    ctx.fillRect(-210, -135, 420, 260);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#6f6b61';
    ctx.lineWidth = 3;
    ctx.strokeRect(-210, -135, 420, 260);

    // Interior compartment lining
    ctx.fillStyle = '#2c2a26';
    ctx.fillRect(-194, -118, 388, 226);

    // Left compartment: cylindrical tubes & coiled wires (schematic reconstruction)
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#7b776c';
      ctx.fillRect(-172, -96 + i * 24, 140, 17);
      ctx.fillStyle = '#b4aea0';
      ctx.fillRect(-172, -96 + i * 24, 140, 4);
    }
    // Battery block
    ctx.fillStyle = '#47453f';
    ctx.fillRect(-165, 16, 115, 72);
    ctx.strokeStyle = '#999386';
    ctx.lineWidth = 2;
    ctx.strokeRect(-165, 16, 115, 72);

    // Coiled wire loops connecting cylinders to battery
    ctx.strokeStyle = '#d8d2c0';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-32, -85);
    ctx.bezierCurveTo(10, -70, -12, -10, -50, 35);
    ctx.moveTo(-32, -45);
    ctx.bezierCurveTo(22, -25, 12, 48, -50, 62);
    ctx.stroke();

    // Right compartment: crisp stacks of $20 ransom bundles
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 2; col++) {
        const bx = 18 + col * 84;
        const by = -96 + r * 66;
        ctx.fillStyle = '#c5beac';
        ctx.fillRect(bx, by, 72, 48);
        ctx.strokeStyle = '#4a4740';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, 72, 48);
        // Currency band
        ctx.fillStyle = '#3b3934';
        ctx.fillRect(bx + 26, by, 18, 48);
        // Inner portrait oval silhouette
        ctx.strokeStyle = '#5c5951';
        ctx.beginPath();
        ctx.ellipse(bx + 35, by + 24, 10, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (artId === 'cooper_tena_bar_bills') {
    // 1980 Tena Bar Columbia River sandy beach — weathered decaying $20 bundles half buried in dark wet sand
    const sand = ctx.createLinearGradient(0, 0, 0, h);
    sand.addColorStop(0, '#3a3833');
    sand.addColorStop(0.45, '#59564e');
    sand.addColorStop(1, '#272622');
    ctx.fillStyle = sand;
    ctx.fillRect(0, 0, w, h);

    // Subtle river water edge at top
    ctx.fillStyle = '#1e1e1c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * 0.24);
    ctx.quadraticCurveTo(w * 0.52, h * 0.16, 0, h * 0.28);
    ctx.closePath();
    ctx.fill();

    // Sand ripples & pebbles
    for (let i = 0; i < 450; i++) {
      const px = rng() * w;
      const py = h * 0.2 + rng() * h * 0.8;
      const pr = 1 + rng() * 3.5;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(28,27,24,0.35)' : 'rgba(218,212,198,0.22)';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Three weathered bundled stacks of $20 bills (rotten edges, rubber bands intact)
    const bundles = [
      { x: w * 0.34, y: h * 0.54, rot: -0.22 },
      { x: w * 0.58, y: h * 0.52, rot: 0.16 },
      { x: w * 0.47, y: h * 0.67, rot: -0.08 },
    ];
    for (const b of bundles) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 8;

      // Ragged edges stack
      for (let layer = 4; layer >= 0; layer--) {
        ctx.fillStyle = layer === 0 ? '#cfc7b2' : '#7c7668';
        ctx.beginPath();
        ctx.moveTo(-78 + layer * 1.5, -36 + layer * 2);
        ctx.lineTo(72 + layer * 1.5, -38 + layer * 2);
        ctx.lineTo(80 + layer * 1.5, 34 + layer * 2);
        ctx.lineTo(-74 + layer * 1.5, 38 + layer * 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.shadowColor = 'transparent';
      // Bill engraving lines
      ctx.strokeStyle = '#3c3a34';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-64, -26, 128, 52);
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
      // "$20" corner marks
      ctx.fillStyle = '#2d2b27';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('20', -58, -11);
      ctx.fillText('20', 41, 21);
      // Deteriorated rubber band across center
      ctx.fillStyle = '#1b1a17';
      ctx.fillRect(-10, -39, 14, 78);
      ctx.restore();
    }

    // Evidence marker tent "04"
    ctx.save();
    ctx.translate(w * 0.8, h * 0.72);
    ctx.fillStyle = '#e2dcc8';
    ctx.beginPath();
    ctx.moveTo(-26, 28);
    ctx.lineTo(-14, -26);
    ctx.lineTo(20, -26);
    ctx.lineTo(30, 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a1917';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('04', -14, 12);
    ctx.restore();
  } else if (artId === 'cooper_fbi_dossier') {
    // Archival evidence box / clip-on tie & manifest sheet on steel desk
    ctx.fillStyle = '#1f1e1c';
    ctx.fillRect(0, 0, w, h);

    // Manila dossier folder
    ctx.save();
    ctx.translate(w * 0.48, h * 0.52);
    ctx.rotate(-0.06);
    ctx.fillStyle = '#b9b19d';
    ctx.fillRect(-195, -140, 390, 275);
    ctx.fillStyle = '#99917e';
    ctx.fillRect(-195, -162, 130, 24);
    // Typed dossier lines
    ctx.fillStyle = '#252420';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('NORJAK // FILE 164A-SE-25', -168, -96);
    ctx.fillRect(-168, -82, 320, 2);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(30, 28, 24, 0.72)';
      ctx.fillRect(-168, -56 + i * 26, 220 + ((i * 47) % 110), 8);
    }
    // Black clip-on tie silhouette resting over corner of folder
    ctx.fillStyle = '#121210';
    ctx.beginPath();
    ctx.moveTo(105, -120);
    ctx.lineTo(132, -120);
    ctx.lineTo(148, 95);
    ctx.lineTo(118, 125);
    ctx.lineTo(88, 95);
    ctx.closePath();
    ctx.fill();
    // Metal tie clip bar
    ctx.fillStyle = '#ded8c6';
    ctx.fillRect(102, -18, 38, 6);
    ctx.restore();
  } else if (artId === 'flannan_lighthouse') {
    // 1900 Remote Scottish sea cliff lighthouse in dramatic fog & crashing Atlantic waves
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7);
    sky.addColorStop(0, '#1e1e1c');
    sky.addColorStop(0.6, '#56544d');
    sky.addColorStop(1, '#8b8679');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Jagged island cliff silhouette
    ctx.fillStyle = '#181816';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.72);
    ctx.lineTo(w * 0.24, h * 0.56);
    ctx.lineTo(w * 0.56, h * 0.54);
    ctx.lineTo(w * 0.82, h * 0.68);
    ctx.lineTo(w, h * 0.78);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Tall stone lighthouse tower
    ctx.fillStyle = '#d6cfc0';
    ctx.beginPath();
    ctx.moveTo(w * 0.44, h * 0.55);
    ctx.lineTo(w * 0.46, h * 0.21);
    ctx.lineTo(w * 0.52, h * 0.21);
    ctx.lineTo(w * 0.54, h * 0.55);
    ctx.closePath();
    ctx.fill();
    // Lantern dome
    ctx.fillStyle = '#151514';
    ctx.fillRect(w * 0.452, h * 0.16, w * 0.076, h * 0.052);
    ctx.beginPath();
    ctx.arc(w * 0.49, h * 0.16, w * 0.036, Math.PI, 0);
    ctx.fill();
    // Unlit/faint lantern glass
    ctx.fillStyle = '#8b8577';
    ctx.fillRect(w * 0.465, h * 0.17, w * 0.05, h * 0.03);

    // Crashing sea spray
    ctx.fillStyle = 'rgba(232, 226, 212, 0.32)';
    for (let i = 0; i < 40; i++) {
      ctx.beginPath();
      ctx.arc(rng() * w, h * 0.8 + rng() * h * 0.18, 6 + rng() * 20, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (artId === 'flannan_logbook') {
    // Open leather nautical logbook with ink handwriting lines & stopped brass pocket clock
    ctx.fillStyle = '#201f1c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#cfc7b4';
    ctx.fillRect(w * 0.12, h * 0.14, w * 0.76, h * 0.72);
    ctx.fillStyle = '#7e7869';
    ctx.fillRect(w * 0.495, h * 0.14, 6, h * 0.72);
    ctx.strokeStyle = '#928c7d';
    for (let y = h * 0.22; y < h * 0.8; y += 22) {
      ctx.beginPath();
      ctx.moveTo(w * 0.15, y);
      ctx.lineTo(w * 0.47, y);
      ctx.moveTo(w * 0.53, y);
      ctx.lineTo(w * 0.85, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#25231f';
    ctx.font = 'bold 16px serif';
    ctx.fillText('DEC 15 — STORM ENDED', w * 0.55, h * 0.34);
    ctx.fillText('SEA CALM. GOD IS OVER ALL.', w * 0.55, h * 0.42);
    // Stopped clock face in corner
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.72, 46, 0, Math.PI * 2);
    ctx.fillStyle = '#e5decb';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2b2924';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.78, h * 0.72);
    ctx.lineTo(w * 0.78, h * 0.64);
    ctx.moveTo(w * 0.78, h * 0.72);
    ctx.lineTo(w * 0.83, h * 0.72);
    ctx.stroke();
  } else if (artId === 'shaffer_gateway_bar') {
    // 2006 Night architectural shot: South Campus Gateway facade, illuminated second-floor bar, diagonal glass escalator & CCTV dome
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#111110');
    sky.addColorStop(0.55, '#272622');
    sky.addColorStop(1, '#141412');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Building facade blocks (2-story commercial brick/glass complex)
    ctx.fillStyle = '#2e2d29';
    ctx.fillRect(w * 0.08, h * 0.16, w * 0.84, h * 0.64);
    ctx.strokeStyle = '#68645b';
    ctx.lineWidth = 2;
    ctx.strokeRect(w * 0.08, h * 0.16, w * 0.84, h * 0.64);

    // Second floor glowing bar windows ("UGLY TUNA SALOONA")
    ctx.fillStyle = '#bcb5a3';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(w * 0.14 + i * 102, h * 0.24, 78, 86);
    }
    ctx.fillStyle = '#171614';
    ctx.fillRect(w * 0.14, h * 0.18, 390, 32);
    ctx.fillStyle = '#ebe4d0';
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('UGLY TUNA SALOONA // 2F', w * 0.44, h * 0.202);

    // Exterior diagonal glass escalator climbing from ground lobby to 2F
    ctx.fillStyle = '#181715';
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.79);
    ctx.lineTo(w * 0.68, h * 0.44);
    ctx.lineTo(w * 0.76, h * 0.50);
    ctx.lineTo(w * 0.30, h * 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#a49d8d';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Escalator steps & bright glass railing glow
    ctx.strokeStyle = 'rgba(235, 228, 208, 0.55)';
    ctx.lineWidth = 2;
    for (let s = 0; s < 14; s++) {
      const t = s / 14;
      const sx = w * (0.26 + t * 0.42);
      const sy = h * (0.77 - t * 0.31);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 26, sy + 16);
      ctx.stroke();
    }

    // Security CCTV dome camera mounted on upper-right overhang with cone glow
    ctx.fillStyle = '#121210';
    ctx.fillRect(w * 0.81, h * 0.22, 16, 10);
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.236, 12, 0, Math.PI);
    ctx.fill();
    const camCone = ctx.createLinearGradient(w * 0.82, h * 0.24, w * 0.48, h * 0.78);
    camCone.addColorStop(0, 'rgba(235, 228, 208, 0.26)');
    camCone.addColorStop(1, 'rgba(235, 228, 208, 0)');
    ctx.fillStyle = camCone;
    ctx.beginPath();
    ctx.moveTo(w * 0.82, h * 0.24);
    ctx.lineTo(w * 0.35, h * 0.78);
    ctx.lineTo(w * 0.78, h * 0.82);
    ctx.closePath();
    ctx.fill();

    // Wet sidewalk & floodlit figure silhouette at base of escalator
    ctx.fillStyle = '#191816';
    ctx.fillRect(0, h * 0.79, w, h * 0.21);
    const fx = w * 0.32;
    const fy = h * 0.74;
    ctx.fillStyle = '#0c0c0a';
    ctx.beginPath();
    ctx.arc(fx, fy - 24, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(fx - 9, fy - 16, 18, 28);
    ctx.fillRect(fx - 8, fy + 12, 6, 16);
    ctx.fillRect(fx + 2, fy + 12, 6, 16);

    // Subtle archival photo timestamp
    ctx.fillStyle = 'rgba(235, 228, 208, 0.75)';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CAM-EXT · 01:15 AM', 24, h - 22);
  } else if (artId === 'shaffer_back_corridor') {
    // Rear service corridor / unfinished construction zone behind South Campus Gateway
    ctx.fillStyle = '#161614';
    ctx.fillRect(0, 0, w, h);

    // Perspective corridor walls converging to rear exit door
    ctx.fillStyle = '#2d2c28';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.34, h * 0.24);
    ctx.lineTo(w * 0.34, h * 0.76);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.66, h * 0.24);
    ctx.lineTo(w * 0.66, h * 0.76);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Concrete floor
    ctx.fillStyle = '#23221f';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(w * 0.34, h * 0.76);
    ctx.lineTo(w * 0.66, h * 0.76);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Exposed steel wall studs & cinderblock joints
    ctx.strokeStyle = '#151412';
    ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      const lx = w * (i * 0.06);
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, h);
      ctx.stroke();
      const rx = w - lx;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, h);
      ctx.stroke();
    }

    // Bare overhead work-lamp bulb casting stark cone
    const bulbGlow = ctx.createRadialGradient(w * 0.5, h * 0.18, 4, w * 0.5, h * 0.38, 220);
    bulbGlow.addColorStop(0, 'rgba(245, 238, 220, 0.85)');
    bulbGlow.addColorStop(0.35, 'rgba(210, 202, 184, 0.25)');
    bulbGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bulbGlow;
    ctx.fillRect(0, 0, w, h);

    // Open heavy metal service door at end of hall
    ctx.fillStyle = '#0d0d0b';
    ctx.fillRect(w * 0.42, h * 0.34, w * 0.16, h * 0.42);
    ctx.strokeStyle = '#8b8577';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(w * 0.42, h * 0.34, w * 0.16, h * 0.42);

    // Wooden construction sawhorse barricade & diagonal hazard stripes in foreground
    ctx.fillStyle = '#c8c0ad';
    ctx.fillRect(w * 0.24, h * 0.62, w * 0.52, 34);
    ctx.fillStyle = '#171613';
    for (let sx = w * 0.25; sx < w * 0.74; sx += 38) {
      ctx.beginPath();
      ctx.moveTo(sx, h * 0.62);
      ctx.lineTo(sx + 18, h * 0.62);
      ctx.lineTo(sx + 8, h * 0.695);
      ctx.lineTo(sx - 10, h * 0.695);
      ctx.closePath();
      ctx.fill();
    }
    // Sawhorse legs
    ctx.strokeStyle = '#7c7668';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.69);
    ctx.lineTo(w * 0.24, h * 0.88);
    ctx.moveTo(w * 0.72, h * 0.69);
    ctx.lineTo(w * 0.76, h * 0.88);
    ctx.stroke();

    // Caution stencil tag
    ctx.fillStyle = '#171613';
    ctx.fillRect(w * 0.31, h * 0.74, w * 0.38, 28);
    ctx.fillStyle = '#ebe4d0';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ZONA EN CONSTRUCCIÓN · SIN CÁMARAS', w * 0.5, h * 0.774);
  } else {
    // Fallback / oilskins or sea cliffs atmospheric archival still
    ctx.fillStyle = '#262522';
    ctx.fillRect(0, 0, w, h);
    // Wooden wall planks + single hanging oilskin coat + untouched table
    for (let x = 0; x < w; x += 48) {
      ctx.strokeStyle = 'rgba(15,15,13,0.45)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Single remaining coat hanging on peg
    ctx.fillStyle = '#151513';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.22);
    ctx.lineTo(w * 0.59, h * 0.34);
    ctx.lineTo(w * 0.63, h * 0.78);
    ctx.lineTo(w * 0.37, h * 0.78);
    ctx.lineTo(w * 0.41, h * 0.34);
    ctx.closePath();
    ctx.fill();
    // Two empty pegs beside it
    ctx.fillStyle = '#999384';
    ctx.beginPath();
    ctx.arc(w * 0.28, h * 0.24, 6, 0, Math.PI * 2);
    ctx.arc(w * 0.72, h * 0.24, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  applyArchivalFinish(ctx, w, h, hashString(artId) + 77);
  return c;
}
