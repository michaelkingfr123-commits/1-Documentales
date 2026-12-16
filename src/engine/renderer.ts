import { PrebuiltBoardAssets } from './boardBuilder';
import { FONTS, FRAME_HEIGHT, FRAME_WIDTH, PALETTE } from './palette';
import {
  clamp,
  easeInOutCubic,
  easeInOutSine,
  easeOutCubic,
  easeOutExpo,
  easeOutQuart,
  hashString,
  lerp,
  mulberry32,
  rand01,
} from './prng';
import { evaluateFrameState } from './timeline';
import {
  BoardItem,
  CaseDefinition,
  EvaluatedFrameState,
  MapPointItem,
  MemoCardItem,
  PhotoCardItem,
  RenderOptions,
  TimelineEvent,
  VintageInsertConfig,
} from './types';

function findEvent(
  events: TimelineEvent[],
  predicate: (ev: TimelineEvent) => boolean
): TimelineEvent | undefined {
  for (let i = 0; i < events.length; i++) {
    if (predicate(events[i])) return events[i];
  }
  return undefined;
}

function getItemAnchor(item: BoardItem): [number, number] {
  if (item.type === 'mapPoint') return item.pos;
  if (item.pinAnchor) {
    const rad = (item.rot * Math.PI) / 180;
    const rx = item.pinAnchor[0] * Math.cos(rad) - item.pinAnchor[1] * Math.sin(rad);
    const ry = item.pinAnchor[0] * Math.sin(rad) + item.pinAnchor[1] * Math.cos(rad);
    return [item.pos[0] + rx, item.pos[1] + ry];
  }
  return [item.pos[0], item.pos[1] - item.height * 0.44];
}

function drawRedPin(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1, radius = 12): void {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Drop shadow beneath pin head
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.arc(3, 5, radius * 1.05, 0, Math.PI * 2);
  ctx.fill();

  // Dark red rim
  ctx.fillStyle = PALETTE.redDark;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Main red pin head
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Tiny matte highlight
  ctx.fillStyle = 'rgba(242, 238, 227, 0.55)';
  ctx.beginPath();
  ctx.arc(-radius * 0.28, -radius * 0.28, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a hand-drawn wobbly red marker underline progressively (0..1)
 */
function drawWobbleUnderline(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  progress: number,
  seed: number,
  lineWidth = 7
): void {
  if (progress <= 0) return;
  const p = easeOutCubic(clamp(progress, 0, 1));
  const steps = 28;
  const maxStep = Math.max(1, Math.floor(steps * p));
  const rng = mulberry32(seed);

  ctx.save();
  ctx.strokeStyle = PALETTE.red;
  ctx.globalAlpha = 0.92;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= maxStep; i++) {
    const t = i / steps;
    const px = lerp(x1, x2, t);
    const wobY = y + (rng() - 0.5) * 4.5 + Math.sin(t * Math.PI * 2.2) * 2.2;
    if (i === 0) ctx.moveTo(px, wobY);
    else ctx.lineTo(px, wobY);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a hand-drawn wobbly red marker ellipse that overshoots 370° progressively (0..1)
 */
function drawWobbleCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  progress: number,
  seed: number,
  lineWidth = 6.5
): void {
  if (progress <= 0) return;
  const p = easeOutCubic(clamp(progress, 0, 1));
  const totalAngle = ((372 * Math.PI) / 180) * p;
  const steps = 56;
  const rng = mulberry32(seed);

  ctx.save();
  ctx.strokeStyle = PALETTE.red;
  ctx.globalAlpha = 0.92;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const angle = -Math.PI * 0.85 + totalAngle * frac;
    const rWob = 1 + (rng() - 0.5) * 0.055 + Math.sin(angle * 3 + seed) * 0.025;
    const px = cx + Math.cos(angle) * rx * rWob;
    const py = cy + Math.sin(angle) * ry * rWob;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a distressed red rubber stamp slamming onto a memo card (refs/11)
 */
function drawDistressedStamp(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  rotDeg: number,
  elapsedSec: number,
  seed: number
): void {
  if (elapsedSec < 0) return;
  // Slam: 1.65 -> 0.96 over 0.07s (4 frames), settle 0.96 -> 1.0 over 0.06s
  let scale = 1;
  let alpha = 0.86;
  if (elapsedSec < 0.07) {
    const u = elapsedSec / 0.07;
    scale = lerp(1.65, 0.95, easeOutQuart(u));
    alpha = lerp(0, 0.88, u);
  } else if (elapsedSec < 0.14) {
    const u = (elapsedSec - 0.07) / 0.07;
    scale = lerp(0.95, 1.0, easeOutCubic(u));
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  ctx.font = `800 66px ${FONTS.serif}`;
  const metrics = ctx.measureText(text);
  const padX = 28;
  const boxW = metrics.width + padX * 2;
  const boxH = 92;

  // Double distressed rectangular border
  ctx.strokeStyle = PALETTE.red;
  ctx.lineWidth = 5.5;
  ctx.strokeRect(-boxW / 2, -boxH / 2, boxW, boxH);
  ctx.lineWidth = 2;
  ctx.strokeRect(-boxW / 2 + 8, -boxH / 2 + 8, boxW - 16, boxH - 16);

  ctx.fillStyle = PALETTE.red;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 3);

  // Subtle distressed ink-texture knockouts (cream paper specks breaking through ink)
  const rng = mulberry32(seed);
  ctx.fillStyle = PALETTE.paper;
  ctx.globalAlpha = 0.45;
  for (let i = 0; i < 65; i++) {
    const sx = (rng() - 0.5) * boxW;
    const sy = (rng() - 0.5) * boxH;
    ctx.fillRect(sx, sy, 2 + rng() * 5, 1.5 + rng() * 3.5);
  }
  ctx.restore();
}

/**
 * Draws a type-on black mono tag with blinking `_` cursor and red leader line to pin (refs/09)
 */
function drawNameTag(
  ctx: CanvasRenderingContext2D,
  text: string,
  tagX: number,
  tagY: number,
  anchorX: number,
  anchorY: number,
  elapsedSec: number,
  fontSize = 32,
  safeClamp?: { camX: number; camY: number; scale: number }
): void {
  if (elapsedSec < 0) return;

  const charsPerSec = 24;
  const typedCount = Math.min(text.length, Math.floor(elapsedSec * charsPerSec) + 1);
  const doneTime = text.length / charsPerSec;
  const showCursor = elapsedSec < doneTime + 0.55 && Math.floor(elapsedSec * 9) % 2 === 0;
  const visibleStr = text.slice(0, typedCount) + (showCursor ? '_' : '');

  ctx.save();
  ctx.font = `600 ${fontSize}px ${FONTS.mono}`;
  const fullWidth = ctx.measureText(text + '_').width;
  const padX = 20;
  const padY = 12;
  const boxW = fullWidth + padX * 2;
  const boxH = fontSize + padY * 2;

  let finalTagX = tagX;
  let tagScale = 1;
  if (safeClamp && safeClamp.scale > 0.45) {
    const anchorScreenX = FRAME_WIDTH / 2 + (anchorX - safeClamp.camX) * safeClamp.scale;
    const anchorScreenY = FRAME_HEIGHT / 2 + (anchorY - safeClamp.camY) * safeClamp.scale;
    if (
      anchorScreenX >= -40 &&
      anchorScreenX <= FRAME_WIDTH + 40 &&
      anchorScreenY >= -40 &&
      anchorScreenY <= FRAME_HEIGHT + 40
    ) {
      const halfSafe = (FRAME_WIDTH / 2 - 70) / safeClamp.scale;
      if (boxW / 2 > halfSafe) {
        tagScale = Math.max(0.68, (halfSafe * 1.92) / boxW);
      }
      const effHalfW = (boxW * tagScale) / 2;
      const minTagX = safeClamp.camX - Math.max(0, halfSafe - effHalfW);
      const maxTagX = safeClamp.camX + Math.max(0, halfSafe - effHalfW);
      finalTagX = clamp(tagX, minTagX, maxTagX);
    }
  }

  // Red leader line from tag edge to pin anchor
  ctx.strokeStyle = PALETTE.red;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(finalTagX, tagY);
  ctx.lineTo(anchorX, anchorY);
  ctx.stroke();

  // Small red pin dot at anchor
  drawRedPin(ctx, anchorX, anchorY, 1, 9);

  // Black label box (#0e1413 at 88%)
  ctx.translate(finalTagX, tagY);
  ctx.scale(tagScale, tagScale);
  ctx.fillStyle = PALETTE.tagBg;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
  ctx.shadowColor = 'transparent';

  // Crisp mono caps text (#e9e6dc)
  ctx.fillStyle = PALETTE.tagText;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(visibleStr, -boxW / 2 + padX, 1);
  ctx.restore();
}

function drawPhotoCard(
  ctx: CanvasRenderingContext2D,
  item: PhotoCardItem,
  timeSec: number,
  events: TimelineEvent[],
  assets: PrebuiltBoardAssets,
  options: RenderOptions
): void {
  const revealEv = findEvent(events, (e) => e.do === 'reveal_photo' && e.item === item.id);
  if (!revealEv || timeSec < revealEv.t) return;

  const elapsed = timeSec - revealEv.t;
  const dropDur = 0.2; // 12 frames drop-in
  const p = clamp(elapsed / dropDur, 0, 1);
  const eased = easeOutCubic(p);

  const scale = lerp(1.12, 1.0, eased);
  const liftY = lerp(-34, 0, eased);
  const alpha = clamp(elapsed / 0.08, 0, 1);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(item.pos[0], item.pos[1] + liftY);
  ctx.rotate((item.rot * Math.PI) / 180);
  ctx.scale(scale, scale);

  const w = item.width;
  const h = item.height;
  // Uniform cream border (3.5% of card width on all four sides — never Polaroid!)
  const border = Math.round(w * 0.036);

  // Realistic drop shadow (tightens on contact)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = lerp(38, 26, eased);
  ctx.shadowOffsetX = lerp(14, 10, eased);
  ctx.shadowOffsetY = lerp(28, 16, eased);

  // Cream archival mount paper (#ebe4d0)
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';

  // Slight paper edge darkening (#c9bfa5)
  ctx.strokeStyle = PALETTE.paperShadow;
  ctx.lineWidth = 3;
  ctx.strokeRect(-w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3);

  // Draw either user-uploaded photo (archival-processed), per-item missing poster, or procedural archival art
  const photoSource =
    options.customPhotos[item.id] ??
    assets.archivalArt[item.id] ??
    assets.archivalArt[item.artId];
  if (photoSource) {
    ctx.drawImage(photoSource, -w / 2 + border, -h / 2 + border, w - border * 2, h - border * 2);
  } else {
    ctx.fillStyle = '#1d1b18';
    ctx.fillRect(-w / 2 + border, -h / 2 + border, w - border * 2, h - border * 2);
  }

  // Subtle exhibit number in corner (`EX. 01`, `EX. 02`) — House Touch #2, zero channel brand
  ctx.fillStyle = 'rgba(29, 27, 24, 0.56)';
  ctx.font = `600 17px ${FONTS.mono}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(item.exhibit, w / 2 - border * 0.45, h / 2 - 4);

  // Red pin dot at anchor once card lands
  if (p > 0.65) {
    const anchor = item.pinAnchor ?? [0, -h * 0.44];
    drawRedPin(ctx, anchor[0], anchor[1], easeOutCubic((p - 0.65) / 0.35), 11);
  }

  ctx.restore();
}

function drawMemoCard(
  ctx: CanvasRenderingContext2D,
  item: MemoCardItem,
  timeSec: number,
  events: TimelineEvent[]
): void {
  const revealEv = findEvent(events, (e) => e.do === 'reveal_memo' && e.item === item.id);
  if (!revealEv || timeSec < revealEv.t) return;

  const elapsed = timeSec - revealEv.t;
  const dropDur = 0.2;
  const p = clamp(elapsed / dropDur, 0, 1);
  const eased = easeOutCubic(p);

  const scale = lerp(1.1, 1.0, eased);
  const liftY = lerp(-26, 0, eased);
  const alpha = clamp(elapsed / 0.08, 0, 1);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(item.pos[0], item.pos[1] + liftY);
  ctx.rotate((item.rot * Math.PI) / 180);
  ctx.scale(scale, scale);

  const w = item.width;
  const h = item.height;

  // Drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = 10;
  ctx.shadowOffsetY = 16;

  // Cream index/memo paper (#ebe4d0)
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';

  // Subtle paper vignette / edge aging
  const edgeGrad = ctx.createRadialGradient(0, 0, w * 0.25, 0, 0, w * 0.68);
  edgeGrad.addColorStop(0, 'rgba(235, 228, 208, 0)');
  edgeGrad.addColorStop(1, 'rgba(182, 169, 140, 0.32)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(-w / 2, -h / 2, w, h);

  // Faint ruled horizontal index lines (#d6ccb2)
  ctx.strokeStyle = PALETTE.paperRule;
  ctx.lineWidth = 2;
  const padX = 48;
  const headerY = -h / 2 + 66;
  const lineSpacing = 54;
  for (let y = headerY + 34; y < h / 2 - 26; y += lineSpacing) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 18, y);
    ctx.lineTo(w / 2 - 18, y);
    ctx.stroke();
  }

  // Exhibit number in top-right corner (`EX. 02`, `EX. 05`)
  ctx.fillStyle = 'rgba(29, 27, 24, 0.45)';
  ctx.font = `600 18px ${FONTS.mono}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(item.exhibit, w / 2 - 26, -h / 2 + 20);

  // Header & subheader (large & crisp for vertical 9:16 readability, bounded inside paper margin)
  const maxTextW = w - padX * 2;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 28px ${FONTS.mono}`;
  ctx.fillText(item.header, -w / 2 + padX, headerY, maxTextW);

  ctx.font = `600 22px ${FONTS.mono}`;
  ctx.fillStyle = 'rgba(29, 27, 24, 0.82)';
  ctx.fillText(item.sub, -w / 2 + padX, headerY + 36, maxTextW);

  // Body lines with type-on animation (auto-fitted so lines & wobble circles never overflow paper edge)
  const bodyStartY = headerY + 102;
  ctx.font = `700 26px ${FONTS.mono}`;
  ctx.fillStyle = PALETTE.ink;

  const charsBudget = Math.floor(Math.max(0, elapsed - 0.08) * 64);
  let consumed = 0;
  const lineBoxes: { x1: number; x2: number; y: number; text: string }[] = [];

  for (let i = 0; i < item.lines.length; i++) {
    const fullLine = item.lines[i];
    const ly = bodyStartY + i * lineSpacing;
    const avail = Math.max(0, charsBudget - consumed);
    const shown = fullLine.slice(0, avail);
    consumed += fullLine.length;

    const rawW = ctx.measureText(fullLine).width;
    const clampedW = Math.min(rawW, maxTextW);
    if (shown.length > 0) {
      const shownRatio = shown.length / Math.max(1, fullLine.length);
      ctx.fillText(shown, -w / 2 + padX, ly, clampedW * shownRatio + 12);
    }
    lineBoxes.push({ x1: -w / 2 + padX, x2: -w / 2 + padX + clampedW, y: ly, text: fullLine });
  }

  // Red marker underlines & wobble circles synced to timeline events
  for (const ev of events) {
    if (ev.do === 'underline' && ev.item === item.id && timeSec >= ev.t) {
      const box = lineBoxes[ev.lineIndex];
      if (box) {
        const prog = clamp((timeSec - ev.t) / 0.24, 0, 1);
        const sx1 = lerp(box.x1, box.x2, ev.startFrac ?? 0);
        const sx2 = lerp(box.x1, box.x2, ev.endFrac ?? 1);
        drawWobbleUnderline(ctx, sx1, sx2, box.y + 10, prog, hashString(item.id) + ev.lineIndex * 17);
      }
    }
    if (ev.do === 'circle' && ev.item === item.id && timeSec >= ev.t) {
      const box = lineBoxes[ev.lineIndex];
      if (box) {
        const prog = clamp((timeSec - ev.t) / 0.34, 0, 1);
        const sx1 = lerp(box.x1, box.x2, ev.startFrac ?? 0);
        const sx2 = lerp(box.x1, box.x2, ev.endFrac ?? 1);
        const cx = (sx1 + sx2) * 0.5;
        const maxRx = Math.min(w / 2 - 22 - Math.abs(cx), (sx2 - sx1) * 0.53 + 16);
        const rx = Math.max(76, maxRx);
        drawWobbleCircle(ctx, cx, box.y - 9, rx, 29, prog, hashString(item.id) + ev.lineIndex * 53);
      }
    }
  }

  // Rubber stamps slamming on this memo
  for (const ev of events) {
    if (ev.do === 'stamp' && ev.item === item.id && timeSec >= ev.t) {
      drawDistressedStamp(
        ctx,
        ev.text,
        w * 0.14,
        h * 0.28,
        ev.rot ?? -11,
        timeSec - ev.t,
        hashString(ev.text) + 19
      );
    }
  }

  // Red anchor pin at top-right or specified anchor
  const anchor = item.pinAnchor ?? [w * 0.38, -h * 0.42];
  drawRedPin(ctx, anchor[0], anchor[1], easeOutCubic(p), 11);

  ctx.restore();
}

/**
 * Renders the evidence board layers (map, routes/strings, cards, tags, dust)
 * for a single camera sample (used directly or accumulated across 6 sub-frames for whip-pan motion blur).
 */
function renderBoardPass(
  ctx: CanvasRenderingContext2D,
  caseData: CaseDefinition,
  assets: PrebuiltBoardAssets,
  options: RenderOptions,
  camX: number,
  camY: number,
  camZoom: number,
  camRotDeg: number,
  timeSec: number,
  frameIndex: number,
  closingPinProgress: number
): void {
  const halfW = FRAME_WIDTH / 2;
  const halfH = FRAME_HEIGHT / 2;
  const itemMap = new Map<string, BoardItem>();
  for (const item of caseData.items) itemMap.set(item.id, item);

  // Layer 1: Static mottled board + faded map (parallax 1.0)
  ctx.save();
  ctx.translate(halfW, halfH);
  ctx.rotate((camRotDeg * Math.PI) / 180);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-camX, -camY);

  ctx.drawImage(
    assets.boardCanvas,
    0,
    0,
    assets.boardCanvas.width,
    assets.boardCanvas.height,
    0,
    0,
    caseData.board.w,
    caseData.board.h
  );

  // Map wobble circles (e.g. circling Columbia River / Portland / Seattle)
  for (const ev of caseData.events) {
    if (ev.do === 'map_circle' && timeSec >= ev.t) {
      const target = itemMap.get(ev.item);
      if (target && target.type === 'mapPoint') {
        const prog = clamp((timeSec - ev.t) / 0.36, 0, 1);
        const r = target.circleRadius ?? 108;
        drawWobbleCircle(
          ctx,
          target.pos[0],
          target.pos[1],
          r,
          r * 0.84,
          prog,
          hashString(target.id) + 11,
          7
        );
      }
    }
  }

  const pCard = 1.03;
  const pTag = 1.05;

  // Helper: converts a board point in a parallax layer into Layer-1 (1.0) coordinates
  // so red strings remain physically attached to card pins while cards float slightly above the map.
  const projectAnchorToBoardSpace = (item: BoardItem): [number, number] => {
    const [ax, ay] = getItemAnchor(item);
    if (item.type === 'mapPoint') return [ax, ay];
    return [camX + (ax - camX) * pCard, camY + (ay - camY) * pCard];
  };

  // Red dashed routes & sagging strings (draw progressively on spoken cues)
  for (const route of caseData.routes) {
    const ev = findEvent(caseData.events, (e) => e.do === 'route' && e.routeId === route.id);
    if (!ev || timeSec < ev.t) continue;
    const fromItem = itemMap.get(route.from);
    const toItem = itemMap.get(route.to);
    if (!fromItem || !toItem) continue;

    const dur = ev.do === 'route' ? ev.duration ?? 0.6 : 0.6;
    const prog = easeInOutSine(clamp((timeSec - ev.t) / dur, 0, 1));
    const [x1, y1] = projectAnchorToBoardSpace(fromItem);
    const [x2, y2] = projectAnchorToBoardSpace(toItem);

    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const sagPx = dist * (route.sag ?? (route.dashed ? 0.0 : 0.025));
    const ctrlX = (x1 + x2) * 0.5;
    const ctrlY = (y1 + y2) * 0.5 + sagPx;

    // Sample quadratic curve up to `prog`
    const segs = 32;
    const maxSeg = Math.max(1, Math.floor(segs * prog));
    ctx.save();
    ctx.lineCap = 'round';
    if (route.dashed) {
      ctx.setLineDash([24, 15]);
      ctx.lineWidth = 6.5;
    } else {
      ctx.lineWidth = 4.2;
    }

    // Soft string shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    for (let s = 0; s <= maxSeg; s++) {
      const t = s / segs;
      const omt = 1 - t;
      const px = omt * omt * x1 + 2 * omt * t * ctrlX + t * t * x2;
      const py = omt * omt * y1 + 2 * omt * t * ctrlY + t * t * y2 + 6;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Red string (#c8202a)
    ctx.strokeStyle = PALETTE.red;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    for (let s = 0; s <= maxSeg; s++) {
      const t = s / segs;
      const omt = 1 - t;
      const px = omt * omt * x1 + 2 * omt * t * ctrlX + t * t * x2;
      const py = omt * omt * y1 + 2 * omt * t * ctrlY + t * t * y2;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Map pins & optional pulsing cellular radar ping
  for (const item of caseData.items) {
    if (item.type !== 'mapPoint') continue;
    const pinEv = findEvent(caseData.events, (e) => e.do === 'pin' && e.item === item.id);
    const pingEv = findEvent(caseData.events, (e) => e.do === 'map_ping' && e.item === item.id);
    if (!pinEv || timeSec < pinEv.t) continue;

    const shouldPing =
      (item.pingPulse && timeSec >= pinEv.t) || (pingEv && timeSec >= pingEv.t);
    if (shouldPing) {
      const pingElapsed = Math.max(0, timeSec - (pingEv ? pingEv.t : pinEv.t));
      ctx.save();
      for (let ring = 0; ring < 3; ring++) {
        const cycle = ((pingElapsed * 0.9 + ring * 0.33) % 1);
        const radius = lerp(22, 165, easeOutCubic(cycle));
        const alpha = (1 - cycle) * 0.85;
        ctx.strokeStyle = `rgba(200, 32, 42, ${alpha})`;
        ctx.lineWidth = lerp(7, 2.2, cycle);
        ctx.beginPath();
        ctx.arc(item.pos[0], item.pos[1], radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      const glow = ctx.createRadialGradient(
        item.pos[0],
        item.pos[1],
        4,
        item.pos[0],
        item.pos[1],
        64
      );
      glow.addColorStop(0, 'rgba(200, 32, 42, 0.52)');
      glow.addColorStop(1, 'rgba(200, 32, 42, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(item.pos[0], item.pos[1], 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const p = clamp((timeSec - pinEv.t) / 0.16, 0, 1);
    const popScale = p < 0.7 ? lerp(1.5, 0.92, p / 0.7) : lerp(0.92, 1.0, (p - 0.7) / 0.3);
    drawRedPin(ctx, item.pos[0], item.pos[1], popScale, 15);
  }

  // House Touch #3: Closing red pin pushed into the center of the map right before thesis
  const lastBeat = caseData.beats[caseData.beats.length - 1];
  if (closingPinProgress > 0 && lastBeat.thesis) {
    const [cpx, cpy] = lastBeat.thesis.closingPinPos;
    const pushScale = lerp(2.1, 1.15, easeOutQuart(closingPinProgress));
    drawRedPin(ctx, cpx, cpy, pushScale, 20);
  }

  ctx.restore();

  // Layer 2: Photos & Memo Cards (camera-centered parallax 1.03 — focused subject always dead-center!)
  ctx.save();
  ctx.translate(halfW, halfH);
  ctx.rotate((camRotDeg * Math.PI) / 180);
  ctx.scale(camZoom * pCard, camZoom * pCard);
  ctx.translate(-camX, -camY);

  for (const item of caseData.items) {
    if (item.type === 'photo') {
      drawPhotoCard(ctx, item, timeSec, caseData.events, assets, options);
    } else if (item.type === 'memo') {
      drawMemoCard(ctx, item, timeSec, caseData.events);
    }
  }
  ctx.restore();

  // Layer 3: Name Tags & Labels (camera-centered parallax 1.05)
  ctx.save();
  ctx.translate(halfW, halfH);
  ctx.rotate((camRotDeg * Math.PI) / 180);
  ctx.scale(camZoom * pTag, camZoom * pTag);
  ctx.translate(-camX, -camY);

  const tagSafeClamp = { camX, camY, scale: camZoom * pTag };

  for (const ev of caseData.events) {
    if (ev.do !== 'tag' || timeSec < ev.t) continue;
    const item = itemMap.get(ev.item);
    if (!item) continue;
    const elapsed = timeSec - ev.t;

    if (item.type === 'mapPoint') {
      const mp = item as MapPointItem;
      const off = mp.tagOffset ?? [0, -108];
      const mapAnchorX = camX + (mp.pos[0] - camX) / pTag;
      const mapAnchorY = camY + (mp.pos[1] - camY) / pTag;
      drawNameTag(
        ctx,
        mp.tag,
        mapAnchorX + off[0],
        mapAnchorY + off[1],
        mapAnchorX,
        mapAnchorY,
        elapsed,
        30,
        tagSafeClamp
      );
    } else if (item.type === 'photo') {
      const ph = item as PhotoCardItem;
      const cardRatio = pCard / pTag;
      const cx = camX + (ph.pos[0] - camX) * cardRatio;
      const cy = camY + (ph.pos[1] - camY) * cardRatio;
      if (ev.secondary && ph.secondaryTag) {
        drawNameTag(
          ctx,
          ph.secondaryTag,
          cx + ph.width * 0.08,
          cy - ph.height * 0.56,
          cx + ph.width * 0.24,
          cy - ph.height * 0.42,
          elapsed,
          27,
          tagSafeClamp
        );
      } else {
        const yOff = ph.tagSide === 'top' ? -ph.height * 0.61 : ph.height * 0.61;
        const anchorY = ph.tagSide === 'top' ? -ph.height * 0.46 : ph.height * 0.46;
        drawNameTag(
          ctx,
          ph.tag,
          cx,
          cy + yOff,
          cx,
          cy + anchorY,
          elapsed,
          29,
          tagSafeClamp
        );
      }
    }
  }
  ctx.restore();

  // Layer 4: Foreground ambient dust motes (parallax 1.15)
  ctx.save();
  for (let d = 0; d < 26; d++) {
    const baseX = rand01(d, 401) * FRAME_WIDTH;
    const baseY = rand01(d, 709) * FRAME_HEIGHT;
    const dx = ((baseX - camX * 0.15 + Math.sin(timeSec * 0.4 + d) * 24) % FRAME_WIDTH + FRAME_WIDTH) % FRAME_WIDTH;
    const dy = ((baseY - camY * 0.15 + Math.cos(timeSec * 0.32 + d * 1.3) * 18) % FRAME_HEIGHT + FRAME_HEIGHT) % FRAME_HEIGHT;
    const r = 1.2 + rand01(d, 919) * 2.2;
    const a = 0.08 + rand01(d, 1117) * 0.14 + Math.sin(frameIndex * 0.03 + d) * 0.03;
    ctx.fillStyle = `rgba(235, 228, 208, ${clamp(a, 0.02, 0.25)})`;
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders the sepia 2D silent-film re-enactment insert (matching refs/05):
 * Rounded projector gate, vertical scratches, gate weave, flicker, dark silhouette
 * Boeing 727 in a midnight storm with lowered airstair and lone silhouette parachuting.
 */
function drawVintage2DInsert(
  ctx: CanvasRenderingContext2D,
  config: VintageInsertConfig,
  progress: number,
  frameIndex: number,
  seed: number
): void {
  const w = FRAME_WIDTH;
  const h = FRAME_HEIGHT;

  // Gate weave (±2.5px deterministic jitter)
  const weaveX = (rand01(frameIndex, 31) - 0.5) * 4.5;
  const weaveY = (rand01(frameIndex, 59) - 0.5) * 4.5;

  ctx.save();
  ctx.fillStyle = '#070706';
  ctx.fillRect(0, 0, w, h);

  // Rounded projector gate mask
  const pad = 26;
  const rad = 42;
  ctx.beginPath();
  ctx.roundRect(pad + weaveX, pad + weaveY, w - pad * 2, h - pad * 2, rad);
  ctx.clip();

  // Aged sepia night gradient (#cfc2a0 -> #8c7d5c -> dark storm horizon)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#181510');
  bg.addColorStop(0.28, '#3d3627');
  bg.addColorStop(0.62, '#8c7d5c');
  bg.addColorStop(0.84, '#afa07d');
  bg.addColorStop(1, '#262119');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Sepia paper blotches
  const blotchRng = mulberry32(seed + 44);
  for (let i = 0; i < 14; i++) {
    const bx = blotchRng() * w;
    const by = blotchRng() * h;
    const br = 120 + blotchRng() * 240;
    const g = ctx.createRadialGradient(bx, by, 10, bx, by, br);
    g.addColorStop(0, 'rgba(207, 194, 160, 0.14)');
    g.addColorStop(1, 'rgba(207, 194, 160, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // Stars peeking above the storm clouds
  ctx.fillStyle = PALETTE.sepiaLight;
  for (let s = 0; s < 42; s++) {
    const sx = rand01(s, 211) * w;
    const sy = 90 + rand01(s, 317) * (h * 0.34);
    const sr = 1.6 + rand01(s, 409) * 2.4;
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(frameIndex * 0.08 + s);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (config.scene === 'cooper_727_jump') {
    // Distant Pacific Northwest Cascade mountain ridge & pine silhouettes at bottom
    ctx.fillStyle = '#2a241b';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.77);
    ctx.lineTo(w * 0.18, h * 0.69);
    ctx.lineTo(w * 0.38, h * 0.75);
    ctx.lineTo(w * 0.62, h * 0.66);
    ctx.lineTo(w * 0.84, h * 0.74);
    ctx.lineTo(w, h * 0.68);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Foreground dark pine ridge
    ctx.fillStyle = '#15120d';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.85);
    for (let x = 0; x <= w; x += 36) {
      const treeH = 26 + rand01(x, 88) * 58;
      ctx.lineTo(x + 18, h * 0.86 - treeH);
      ctx.lineTo(x + 36, h * 0.86);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Drifting storm cloud bands
    ctx.fillStyle = 'rgba(24, 20, 15, 0.42)';
    const cloudShift = progress * 160;
    for (let c = 0; c < 4; c++) {
      const cy = h * (0.28 + c * 0.13);
      ctx.beginPath();
      ctx.ellipse(((c * 340 - cloudShift) % (w + 400)) + 120, cy, 310, 44, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Occasional lightning flash behind clouds (deterministic frames)
    const flashFrame = frameIndex % 165;
    if (flashFrame === 42 || flashFrame === 45 || flashFrame === 118) {
      ctx.fillStyle = 'rgba(235, 224, 196, 0.24)';
      ctx.fillRect(0, 0, w, h * 0.72);
    }

    // Boeing 727 flat black silhouette flying smoothly left-to-right across the storm sky
    const planeX = lerp(w * 0.34, w * 0.74, easeInOutSine(progress));
    const planeY = h * 0.38 + Math.sin(progress * Math.PI * 3.5) * 14;
    const stairOpen = clamp((progress - 0.16) / 0.2, 0, 1);

    ctx.save();
    ctx.translate(planeX, planeY);

    // Fuselage silhouette
    ctx.fillStyle = '#0e0c09';
    ctx.beginPath();
    ctx.moveTo(220, 6); // nose right
    ctx.quadraticCurveTo(195, -24, 130, -28);
    ctx.lineTo(-175, -26);
    ctx.lineTo(-228, -4);
    ctx.lineTo(-165, 22);
    ctx.lineTo(165, 24);
    ctx.quadraticCurveTo(212, 22, 220, 6);
    ctx.closePath();
    ctx.fill();

    // T-Tail fin
    ctx.beginPath();
    ctx.moveTo(-148, -26);
    ctx.lineTo(-215, -138);
    ctx.lineTo(-262, -138);
    ctx.lineTo(-210, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-282, -146, 92, 16);

    // Wing silhouette
    ctx.beginPath();
    ctx.moveTo(45, 10);
    ctx.lineTo(-75, 42);
    ctx.lineTo(-32, 46);
    ctx.lineTo(75, 16);
    ctx.closePath();
    ctx.fill();

    // Lowering rear ventral airstair
    if (stairOpen > 0.01) {
      const stairAngle = stairOpen * 0.62;
      ctx.save();
      ctx.translate(-155, 20);
      ctx.rotate(-stairAngle);
      ctx.strokeStyle = '#0e0c09';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-78, 56);
      ctx.stroke();
      ctx.restore();
    }

    // Glowing amber-cream cabin lights & blinking beacon (matching refs/05 glowing dots)
    for (let k = 0; k < 10; k++) {
      const wx = -95 + k * 24;
      const g = ctx.createRadialGradient(wx, -6, 1, wx, -6, 12);
      g.addColorStop(0, '#f2e8cc');
      g.addColorStop(0.5, 'rgba(207, 194, 160, 0.5)');
      g.addColorStop(1, 'rgba(207, 194, 160, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, -6, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2eee3';
      ctx.fillRect(wx - 3.5, -10, 7, 8);
    }

    // Red anti-collision strobe on tail (pulsing)
    if (Math.floor(frameIndex / 18) % 2 === 0) {
      const rg = ctx.createRadialGradient(-235, -142, 2, -235, -142, 26);
      rg.addColorStop(0, PALETTE.red);
      rg.addColorStop(1, 'rgba(200, 32, 42, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(-235, -142, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // Red dashed callout label cleanly above aircraft with clearance over T-tail
    ctx.fillStyle = 'rgba(14, 14, 12, 0.9)';
    ctx.fillRect(-165, -264, 420, 52);
    ctx.fillStyle = PALETTE.red;
    ctx.font = `700 25px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.labelCallout, 45, -238);
    ctx.strokeStyle = PALETTE.red;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(45, -212);
    ctx.lineTo(15, -34);
    ctx.stroke();

    ctx.restore();

    // Silhouette figure leaping from rear airstair into the stormy void!
    if (progress > 0.24) {
      const jumpP = clamp((progress - 0.24) / 0.76, 0, 1);
      const startJX = planeX - 210;
      const startJY = planeY + 62;
      const jx = startJX - jumpP * 255 + Math.sin(jumpP * Math.PI * 3) * 18;
      const jy = startJY + easeInOutSine(jumpP) * (h * 0.41);

      // Dashed red descent arc trail
      ctx.save();
      ctx.strokeStyle = PALETTE.red;
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.globalAlpha = 0.84;
      ctx.beginPath();
      ctx.moveTo(startJX, startJY);
      ctx.quadraticCurveTo(startJX - jumpP * 115, startJY + jumpP * 145, jx, jy);
      ctx.stroke();
      ctx.restore();

      // Parachute canopy opens cleanly into the night storm
      const chuteP = clamp((jumpP - 0.14) / 0.2, 0, 1);
      ctx.save();
      ctx.translate(jx, jy);
      if (chuteP > 0) {
        const cScale = easeOutCubic(chuteP);
        ctx.save();
        ctx.scale(cScale, cScale);
        // Parachute shroud lines
        ctx.strokeStyle = '#18140f';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(-56, -108);
        ctx.moveTo(0, -18);
        ctx.lineTo(-18, -118);
        ctx.moveTo(0, -18);
        ctx.lineTo(18, -118);
        ctx.moveTo(0, -18);
        ctx.lineTo(56, -108);
        ctx.stroke();
        // Parachute dome
        ctx.fillStyle = '#0f0c08';
        ctx.beginPath();
        ctx.arc(0, -106, 62, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Minimal silhouette figure (circle head + rectangle body/legs, per style bible)
      ctx.fillStyle = '#0d0b08';
      ctx.beginPath();
      ctx.arc(0, -26, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-11, -14, 22, 34);
      ctx.fillRect(-10, 20, 8, 24);
      ctx.fillRect(2, 20, 8, 24);
      ctx.restore();
    }

    // Slanted vintage storm rain lines
    ctx.strokeStyle = 'rgba(235, 224, 196, 0.22)';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 85; r++) {
      const rx = (rand01(r, 71) * w - frameIndex * 11) % w;
      const ry = (rand01(r, 131) * h + frameIndex * 28) % h;
      const fx = rx < 0 ? rx + w : rx;
      ctx.beginPath();
      ctx.moveTo(fx, ry);
      ctx.lineTo(fx - 14, ry + 42);
      ctx.stroke();
    }
  } else if (config.scene === 'shaffer_cctv_escalator') {
    // 2006 Grainy nocturnal CCTV security camera feed (+25% brighter sepia tone & 3 moving sub-shots):
    // Shot 1 (0.00-0.34): Wide escalator slow push-in while silhouettes ride up
    // Shot 2 (0.34-0.67): Snap-zoom onto Brian inside red tracking box with flickering cyan/amber monitor glow
    // Shot 3 (0.67-1.00): Push onto closed doorway + pulsing red alert beacon ("SE ESFUMÓ · 0 SALIDAS")

    // Brightened sepia-noir CCTV background wash (+25% luminance so silhouettes, smoke & contours pop)
    ctx.fillStyle = 'rgba(207, 194, 160, 0.18)';
    ctx.fillRect(0, 0, w, h);

    // Animated Brian silhouette coordinates computed upfront so sub-shot 2 can snap-zoom cleanly onto him
    let bx = w * 0.48;
    let by = h * 0.61;
    let bScale = 1.06;
    let bAlpha = 1;
    if (progress < 0.42) {
      const sway = Math.sin(progress * Math.PI * 6) * 8;
      bx = w * 0.48 + sway;
      by = h * 0.61;
    } else if (progress < 0.72) {
      const u = easeInOutSine((progress - 0.42) / 0.3);
      bx = lerp(w * 0.48, w * 0.72, u);
      by = lerp(h * 0.61, h * 0.56, u);
      bScale = lerp(1.06, 0.9, u);
      bAlpha = lerp(1.0, 0.14, clamp((u - 0.65) / 0.35, 0, 1));
    } else {
      bAlpha = 0;
    }

    // 3-subshot CCTV virtual camera framing
    let cctvZoom = 1.0;
    let cctvFocusX = w * 0.48;
    let cctvFocusY = h * 0.54;
    let cctvTiltDeg = Math.sin(progress * Math.PI * 2.5) * 1.1;

    if (progress < 0.34) {
      // Sub-shot 1 (0-3s): Wide escalator push-in
      const u = clamp(progress / 0.34, 0, 1);
      cctvZoom = lerp(1.0, 1.16, easeInOutSine(u));
      cctvFocusX = lerp(w * 0.44, w * 0.48, u);
      cctvFocusY = lerp(h * 0.62, h * 0.57, u);
    } else if (progress < 0.67) {
      // Sub-shot 2 (3-6s): Fast snap-zoom onto Brian in the red reticle
      const u = clamp((progress - 0.34) / 0.33, 0, 1);
      const snapU = easeOutExpo(clamp(u / 0.14, 0, 1));
      cctvZoom = lerp(1.16, 1.44, snapU) + u * 0.08;
      cctvFocusX = lerp(w * 0.48, bx, snapU);
      cctvFocusY = lerp(h * 0.57, by - 26, snapU);
      cctvTiltDeg += 0.9 * Math.sin(u * Math.PI);
    } else {
      // Sub-shot 3 (6-9s): Camera pushing into closed doorway + pulsing red alert
      const u = clamp((progress - 0.67) / 0.33, 0, 1);
      const glideU = easeOutCubic(clamp(u / 0.25, 0, 1));
      cctvZoom = lerp(1.36, 1.54, easeInOutSine(u));
      cctvFocusX = lerp(bx, w * 0.72, glideU);
      cctvFocusY = lerp(by - 20, h * 0.51, glideU);
      cctvTiltDeg -= 0.8 * u;
    }

    // Apply virtual CCTV camera transform around scene layers (keep HUD overlays locked to screen edges)
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((cctvTiltDeg * Math.PI) / 180);
    ctx.scale(cctvZoom, cctvZoom);
    ctx.translate(-cctvFocusX, -cctvFocusY);

    // High-angle CCTV perspective walls & brightened illuminated lobby floor (+25% contrast)
    ctx.fillStyle = '#474031';
    ctx.fillRect(-200, h * 0.22, w + 400, h * 0.82);

    // Brightened overhead security light pool at escalator landing
    const camPool = ctx.createRadialGradient(w * 0.52, h * 0.55, 40, w * 0.52, h * 0.56, w * 0.68);
    camPool.addColorStop(0, 'rgba(235, 224, 194, 0.74)');
    camPool.addColorStop(0.55, 'rgba(175, 160, 122, 0.42)');
    camPool.addColorStop(1, 'rgba(28, 25, 19, 0.72)');
    ctx.fillStyle = camPool;
    ctx.fillRect(-200, -100, w + 400, h + 200);

    // Atmospheric drifting haze / smoke wisps catching the CCTV floodlight
    for (let sm = 0; sm < 5; sm++) {
      const sx = w * (0.18 + sm * 0.18) + Math.sin(progress * 5 + sm) * 45;
      const sy = h * (0.42 + (sm % 3) * 0.1) - progress * 40;
      const sg = ctx.createRadialGradient(sx, sy, 12, sx, sy, 180);
      sg.addColorStop(0, 'rgba(235, 226, 200, 0.16)');
      sg.addColorStop(1, 'rgba(235, 226, 200, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, 180, 0, Math.PI * 2);
      ctx.fill();
    }

    // Closed/shadowy bar doorway on upper-right ("UGLY TUNA")
    ctx.fillStyle = '#15130f';
    ctx.fillRect(w * 0.62, h * 0.32, w * 0.24, h * 0.36);
    ctx.strokeStyle = '#dfd4b8';
    ctx.lineWidth = 4.5;
    ctx.strokeRect(w * 0.62, h * 0.32, w * 0.24, h * 0.36);
    // Door frame glass divider & handle bar
    ctx.strokeStyle = 'rgba(223, 212, 184, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.74, h * 0.32);
    ctx.lineTo(w * 0.74, h * 0.68);
    ctx.stroke();

    // Warm light spilling out of bar doorway
    const doorSpill = ctx.createLinearGradient(w * 0.62, h * 0.5, w * 0.38, h * 0.76);
    doorSpill.addColorStop(0, 'rgba(235, 224, 194, 0.42)');
    doorSpill.addColorStop(1, 'rgba(235, 224, 194, 0)');
    ctx.fillStyle = doorSpill;
    ctx.beginPath();
    ctx.moveTo(w * 0.62, h * 0.34);
    ctx.lineTo(w * 0.62, h * 0.68);
    ctx.lineTo(w * 0.34, h * 0.78);
    ctx.lineTo(w * 0.34, h * 0.44);
    ctx.closePath();
    ctx.fill();

    // Diagonal escalator descending to bottom-left
    ctx.fillStyle = '#232018';
    ctx.beginPath();
    ctx.moveTo(-120, h * 0.8);
    ctx.lineTo(w * 0.44, h * 0.58);
    ctx.lineTo(w * 0.44, h * 0.86);
    ctx.lineTo(-120, h + 60);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#cfc2a0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-80, h * 0.76);
    ctx.lineTo(w * 0.44, h * 0.55);
    ctx.stroke();

    // Moving escalator steps + ascending silhouette rider in Sub-shot 1
    ctx.strokeStyle = 'rgba(228, 218, 190, 0.5)';
    ctx.lineWidth = 3;
    const stepShift = (frameIndex * 1.35) % 36;
    for (let s = 0; s < 15; s++) {
      const t = clamp((s * 36 + stepShift) / 520, 0, 1);
      const sx = lerp(-40, w * 0.42, t);
      const sy = lerp(h * 0.8, h * 0.6, t);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 40, sy + 16);
      ctx.stroke();
    }

    // Helper for crisp CCTV silhouettes
    const drawSil = (sx: number, sy: number, scale: number, alpha = 1) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#0e0c09';
      ctx.strokeStyle = 'rgba(225, 214, 186, 0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -68, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-18, -48, 36, 62);
      ctx.fillRect(-15, 14, 12, 46);
      ctx.fillRect(3, 14, 12, 46);
      ctx.restore();
    };

    // Silhouettes riding up escalator in Sub-shot 1 & standing at landing
    if (progress < 0.36) {
      const rideU = clamp(progress / 0.34, 0, 1);
      drawSil(lerp(w * 0.14, w * 0.31, rideU), lerp(h * 0.74, h * 0.64, rideU), 0.94, 0.88);
    } else {
      drawSil(w * 0.32, h * 0.63, 0.98, 0.88);
    }
    drawSil(w * 0.23, h * 0.66, 0.92, 0.78);

    if (bAlpha > 0.02) {
      drawSil(bx, by, bScale, bAlpha);
      // Red CCTV tracking reticle following Brian
      ctx.save();
      ctx.strokeStyle = PALETTE.red;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(bx - 42 * bScale, by - 98 * bScale, 84 * bScale, 172 * bScale);
      ctx.restore();
    } else {
      // Vanished: pulsing red alert beacon & rings at closed doorway
      const pulse = 0.5 + 0.5 * Math.sin(frameIndex * 0.28);
      const alertGlow = ctx.createRadialGradient(w * 0.73, h * 0.51, 8, w * 0.73, h * 0.51, 145 + pulse * 30);
      alertGlow.addColorStop(0, `rgba(200, 32, 42, ${0.42 + 0.25 * pulse})`);
      alertGlow.addColorStop(1, 'rgba(200, 32, 42, 0)');
      ctx.fillStyle = alertGlow;
      ctx.beginPath();
      ctx.arc(w * 0.73, h * 0.51, 175, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = `rgba(200, 32, 42, ${0.55 + 0.45 * pulse})`;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(w * 0.73, h * 0.51, 68 + pulse * 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Golden floating dust motes inside the CCTV security beam
    for (let d = 0; d < 14; d++) {
      const dx = ((rand01(d, 511) * w + Math.sin(progress * 8 + d) * 26) % w + w) % w;
      const dy = ((rand01(d, 613) * h - progress * 90) % h + h) % h;
      const dg = ctx.createRadialGradient(dx, dy, 0, dx, dy, 6);
      dg.addColorStop(0, 'rgba(248, 232, 184, 0.36)');
      dg.addColorStop(1, 'rgba(248, 232, 184, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(dx, dy, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // End CCTV virtual camera transform

    // Sub-shot 2 flickering cyan/amber CCTV monitor wash
    if (progress >= 0.34 && progress < 0.67) {
      const flickerPhase = Math.floor(frameIndex / 3) % 2;
      const pulse = 0.5 + 0.5 * Math.sin(frameIndex * 0.45);
      ctx.fillStyle =
        flickerPhase === 0
          ? `rgba(88, 210, 206, ${0.06 + 0.06 * pulse})`
          : `rgba(236, 184, 92, ${0.05 + 0.06 * pulse})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Sub-shot 3 pulsing red alert edge wash
    if (progress >= 0.67) {
      const alertPulse = 0.5 + 0.5 * Math.sin(frameIndex * 0.3);
      const redWash = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, h * 0.65);
      redWash.addColorStop(0, 'rgba(200, 32, 42, 0)');
      redWash.addColorStop(1, `rgba(200, 32, 42, ${0.18 + 0.14 * alertPulse})`);
      ctx.fillStyle = redWash;
      ctx.fillRect(0, 0, w, h);
    }

    // Horizontal CCTV CRT scanlines
    ctx.fillStyle = 'rgba(8, 8, 7, 0.18)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }

    // Blinking red ● REC + live 01:55 AM seconds counter
    const secOffset = Math.floor(progress * 18);
    const liveTime = `01:55:${String(12 + secOffset).padStart(2, '0')} AM`;
    ctx.fillStyle = 'rgba(14, 14, 12, 0.86)';
    ctx.fillRect(72, h - 196, 360, 52);
    ctx.fillStyle = PALETTE.sepiaLight;
    ctx.font = `700 26px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(liveTime, 94, h - 170);

    if (Math.floor(frameIndex / 18) % 2 === 0) {
      ctx.fillStyle = PALETTE.red;
      ctx.beginPath();
      ctx.arc(w - 192, 149, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.red;
    ctx.font = `700 24px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.fillText('REC', w - 172, 149);

    // Callout badge
    const calloutText = progress >= 0.72 ? 'SE ESFUMÓ · 0 SALIDAS' : config.labelCallout;
    ctx.fillStyle = 'rgba(14, 14, 12, 0.9)';
    ctx.fillRect(w * 0.5 - 245, h * 0.21, 490, 52);
    ctx.fillStyle = PALETTE.red;
    ctx.font = `700 25px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(calloutText, w * 0.5, h * 0.21 + 26);
  } else {
    // Flannan Isles sepia storm wave & unlit lighthouse silhouette
    ctx.fillStyle = '#17140f';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.74);
    ctx.lineTo(w * 0.35, h * 0.62);
    ctx.lineTo(w * 0.68, h * 0.65);
    ctx.lineTo(w, h * 0.78);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Tower silhouette
    ctx.fillStyle = '#0e0c09';
    ctx.fillRect(w * 0.46, h * 0.32, w * 0.08, h * 0.34);
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.32, w * 0.045, Math.PI, 0);
    ctx.fill();

    // Sweeping dark beam fade
    const beamAlpha = 0.25 * (1 - progress);
    ctx.fillStyle = `rgba(235, 224, 196, ${beamAlpha})`;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.32);
    ctx.lineTo(w, h * 0.16);
    ctx.lineTo(w, h * 0.44);
    ctx.closePath();
    ctx.fill();

    // Callout label
    ctx.fillStyle = 'rgba(14, 14, 12, 0.88)';
    ctx.fillRect(w * 0.5 - 210, h * 0.18, 420, 52);
    ctx.fillStyle = PALETTE.red;
    ctx.font = `700 26px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.labelCallout, w * 0.5, h * 0.18 + 26);
  }

  // Top mono context stamp inside sepia frame
  ctx.fillStyle = 'rgba(14, 14, 12, 0.82)';
  ctx.fillRect(w / 2 - 280, 124, 560, 50);
  ctx.fillStyle = PALETTE.sepiaLight;
  ctx.font = `600 24px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(config.labelTop, w / 2, 149);

  // Silent-film vertical scratches drifting across frame + dust specks
  for (let s = 0; s < 3; s++) {
    const sx = ((rand01(s, 991) * w + Math.sin(frameIndex * 0.04 + s * 2) * 18) % w + w) % w;
    ctx.strokeStyle = s === 0 ? 'rgba(242, 236, 220, 0.34)' : 'rgba(18, 16, 12, 0.35)';
    ctx.lineWidth = s === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + (rand01(frameIndex, s + 5) - 0.5) * 2, h);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(18, 16, 12, 0.42)';
  for (let d = 0; d < 18; d++) {
    if (rand01(frameIndex + d * 13, 601) > 0.72) {
      ctx.fillRect(rand01(frameIndex, d + 10) * w, rand01(frameIndex, d + 40) * h, 3, 3);
    }
  }

  // Strong vintage sepia flicker (±6%)
  const sepiaFlicker = (rand01(frameIndex, 809) - 0.5) * 0.11;
  if (sepiaFlicker > 0) {
    ctx.fillStyle = `rgba(235, 224, 196, ${sepiaFlicker})`;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = `rgba(10, 9, 7, ${-sepiaFlicker})`;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

/**
 * Renders the OVER_BOARD_SILHOUETTE opening layer:
 * Out-of-focus dark foreground silhouette of an investigator seen from behind
 * looking at the warmly illuminated evidence board as the camera pushes over their shoulder.
 */
function drawOverBoardSilhouette(
  ctx: CanvasRenderingContext2D,
  progress: number,
  shoulderSide: 'left' | 'right'
): void {
  const w = FRAME_WIDTH;
  const h = FRAME_HEIGHT;
  const eased = easeInOutCubic(clamp(progress, 0, 1));
  const fadeOut = progress > 0.76 ? 1 - (progress - 0.76) / 0.24 : 1;
  if (fadeOut <= 0.01) return;

  const dir = shoulderSide === 'left' ? -1 : 1;
  // Camera pushes past investigator's shoulder: silhouette scales up & drifts down-sideways out of frame
  const baseX = w * (shoulderSide === 'left' ? 0.24 : 0.76) + dir * eased * 380;
  const baseY = h * 0.76 + eased * 440;
  const scale = lerp(1.0, 1.65, eased);

  ctx.save();
  ctx.globalAlpha = clamp(fadeOut * 0.94, 0, 1);
  ctx.translate(baseX, baseY);
  ctx.scale(scale, scale);

  // Soft bokeh/out-of-focus dark shadow feathering
  ctx.shadowColor = 'rgba(4, 7, 7, 0.92)';
  ctx.shadowBlur = 34;

  // Back of head & trench-coat shoulders silhouette
  ctx.fillStyle = '#050808';
  ctx.beginPath();
  ctx.moveTo(-420, 580);
  ctx.quadraticCurveTo(-390, 95, -165, 25);
  ctx.lineTo(-85, -10);
  ctx.lineTo(85, -10);
  ctx.lineTo(175, 32);
  ctx.quadraticCurveTo(385, 115, 420, 580);
  ctx.closePath();
  ctx.fill();

  // Head silhouette tilted slightly toward the illuminated board
  ctx.beginPath();
  ctx.ellipse(0, -135, 112, 134, dir * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Subtle warm rim light from the desk lamp hitting the investigator's shoulder & head edge
  ctx.shadowBlur = 18;
  ctx.strokeStyle = 'rgba(235, 228, 208, 0.16)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, -135, 112, -Math.PI * 0.65, Math.PI * 0.05);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-140, 22);
  ctx.quadraticCurveTo(-20, -16, 165, 32);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders illuminated 3D foreground dust motes passing directly in front of the lens
 * (out-of-focus bokeh specks catching the warm desk lamp beam).
 */
function drawForegroundLensDust(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  timeSec: number,
  frameIndex: number
): void {
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const baseX = rand01(i, 1409) * FRAME_WIDTH;
    const baseY = rand01(i, 1721) * FRAME_HEIGHT;
    const parallax = 1.45 + rand01(i, 1901) * 0.55;
    const px =
      (((baseX - camX * 0.24 * parallax + Math.sin(timeSec * 0.65 + i * 1.7) * 44) %
        FRAME_WIDTH) +
        FRAME_WIDTH) %
      FRAME_WIDTH;
    const py =
      (((baseY - camY * 0.24 * parallax - timeSec * (14 + rand01(i, 2003) * 18)) %
        FRAME_HEIGHT) +
        FRAME_HEIGHT) %
      FRAME_HEIGHT;

    const r = 3.6 + rand01(i, 2111) * 8.2;
    const pulse = 0.65 + 0.35 * Math.sin(frameIndex * 0.05 + i * 2.1);
    const alpha = (0.1 + rand01(i, 2207) * 0.18) * pulse;

    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(250, 232, 176, ${alpha})`);
    g.addColorStop(0.55, `rgba(242, 222, 168, ${alpha * 0.48})`);
    g.addColorStop(1, 'rgba(242, 222, 168, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders the YEAR_CARD overlay (matching refs/01):
 * Dimmed map behind, warm flash, mono date above, 150px serif rolling odometer year,
 * crisp horizontal rules cutting left and right through its middle.
 */
function drawYearCard(
  ctx: CanvasRenderingContext2D,
  state: EvaluatedFrameState
): void {
  const cfg = state.beat.yearCard;
  if (!cfg || state.overBoardSilhouette.active) return;

  const w = FRAME_WIDTH;
  const h = FRAME_HEIGHT;
  const beatRel = state.timeSec - state.beat.startSec;
  const beatDur = state.beat.endSec - state.beat.startSec;
  const silCfg = state.beat.overBoardSilhouette;
  const silDur = silCfg?.enabled ? Math.min(beatDur * 0.65, silCfg.durationSec ?? 1.25) : 0;
  const yearRel = Math.max(0, beatRel - silDur);
  const yearSpan = Math.max(0.4, beatDur - silDur);
  const yearZoom = lerp(1.0, 1.06, clamp(yearRel / yearSpan, 0, 1));
  const fadeIn = silDur > 0 ? clamp(yearRel / 0.14, 0, 1) : 1;
  const fadeOut = beatRel > beatDur - 0.4 ? clamp((beatDur - beatRel) / 0.4, 0, 1) : 1;

  ctx.save();
  ctx.globalAlpha = Math.min(fadeIn, fadeOut);
  ctx.translate(w / 2, h / 2);
  ctx.scale(yearZoom, yearZoom);
  ctx.translate(-w / 2, -h / 2);

  // Small mono date on top (`24 NOVIEMBRE` / `1 ABRIL`)
  ctx.fillStyle = PALETTE.titleWhite;
  ctx.font = `600 34px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cfg.smallTop.toUpperCase(), w / 2, h * 0.435);

  // Odometer rolling year (154px bold serif, e.g. 1967 -> 1971 or 2002 -> 2006)
  const fromDigits = cfg.fromYear.padStart(4, '0').split('');
  const toDigits = cfg.toYear.padStart(4, '0').split('');
  const yearY = h * 0.51;
  const digitW = 104;
  const startX = w / 2 - digitW * 1.5;

  // Thin horizontal white rules extending left and right through middle of year (refs/01)
  ctx.strokeStyle = 'rgba(242, 238, 227, 0.58)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, yearY);
  ctx.lineTo(w / 2 - 216, yearY);
  ctx.moveTo(w / 2 + 216, yearY);
  ctx.lineTo(w - 86, yearY);
  ctx.stroke();

  // Clip vertical window for odometer digits
  ctx.save();
  ctx.beginPath();
  ctx.rect(w / 2 - 260, yearY - 94, 520, 188);
  ctx.clip();

  ctx.font = `800 154px ${FONTS.serif}`;
  ctx.fillStyle = PALETTE.titleWhite;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const rollScale = silDur > 0 ? 0.72 : 1.0;

  for (let i = 0; i < 4; i++) {
    const fVal = parseInt(fromDigits[i], 10);
    const tVal = parseInt(toDigits[i], 10);
    const dx = startX + i * digitW;

    if (fVal === tVal) {
      ctx.fillText(toDigits[i], dx, yearY + 6);
      continue;
    }

    // Last digit settles last
    const digitDelay = i * 0.08 * rollScale;
    const digitDur = (0.72 + i * 0.14) * rollScale;
    const prog = easeOutQuart(clamp((yearRel - 0.08 * rollScale - digitDelay) / digitDur, 0, 1));
    const delta = ((tVal - fVal) + 10) % 10;
    const currentFloat = fVal + delta * prog;
    const currInt = Math.floor(currentFloat);
    const frac = currentFloat - currInt;

    const lineH = 178;
    const dCurr = String(currInt % 10);
    const dNext = String((currInt + 1) % 10);
    ctx.fillText(dCurr, dx, yearY + 6 - frac * lineH);
    if (frac > 0.001) {
      ctx.fillText(dNext, dx, yearY + 6 + (1 - frac) * lineH);
    }
  }
  ctx.restore();

  if (cfg.locationSub) {
    ctx.fillStyle = 'rgba(235, 228, 208, 0.74)';
    ctx.font = `600 24px ${FONTS.mono}`;
    ctx.fillText(cfg.locationSub.toUpperCase(), w / 2, h * 0.595);
  }

  ctx.restore();
}

/**
 * Renders the INTERTITLE card (matching refs/06):
 * Near-black #0d0c0b background, double thin cream borders, 4 red corner dots,
 * serif headline, short red horizontal rule, mono subline, serif body text, film scratch.
 */
function drawIntertitle(
  ctx: CanvasRenderingContext2D,
  state: EvaluatedFrameState
): void {
  const cfg = state.beat.intertitle;
  if (!cfg || state.intertitleAlpha <= 0.001) return;

  const w = FRAME_WIDTH;
  const h = FRAME_HEIGHT;

  const beatRel = state.timeSec - state.beat.startSec;
  const cardEnd = cfg.durationSec ?? (state.beat.endSec - state.beat.startSec) * 0.56;
  const interZoom = lerp(1.0, 1.07, clamp(beatRel / Math.max(0.5, cardEnd), 0, 1));

  ctx.save();
  ctx.globalAlpha = state.intertitleAlpha;
  ctx.fillStyle = PALETTE.intertitleBg;
  ctx.fillRect(0, 0, w, h);

  // Continuous slow push-in zoom inside the intertitle card
  ctx.translate(w / 2, h / 2);
  ctx.scale(interZoom, interZoom);
  ctx.translate(-w / 2, -h / 2);

  // Double thin cream frame tailored for vertical 9:16 proportion
  const padX = 76;
  const padY = 260;
  const innerGap = 14;
  ctx.strokeStyle = 'rgba(235, 228, 208, 0.56)';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX, padY, w - padX * 2, h - padY * 2);
  ctx.strokeRect(
    padX + innerGap,
    padY + innerGap,
    w - (padX + innerGap) * 2,
    h - (padY + innerGap) * 2
  );

  // 4 red corner dots nestled inside the outer border
  const corners: [number, number][] = [
    [padX + 20, padY + 20],
    [w - padX - 20, padY + 20],
    [padX + 20, h - padY - 20],
    [w - padX - 20, h - padY - 20],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Serif headline ("Nueve años después.")
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `700 76px ${FONTS.serif}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cfg.headline, w / 2, h * 0.445);

  // Short red horizontal rule
  ctx.strokeStyle = PALETTE.red;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 115, h * 0.488);
  ctx.lineTo(w / 2 + 115, h * 0.488);
  ctx.stroke();

  // Mono subline (`1980 — Río Columbia`)
  ctx.fillStyle = PALETTE.tagText;
  ctx.font = `600 30px ${FONTS.mono}`;
  ctx.fillText(cfg.subline, w / 2, h * 0.528);

  // Serif body line
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `600 40px ${FONTS.serif}`;
  ctx.fillText(cfg.body, w / 2, h * 0.585);

  // Drifting vertical silent-film scratch
  const sx = w * 0.76 + Math.sin(state.frameIndex * 0.03) * 14;
  ctx.strokeStyle = 'rgba(242, 238, 227, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, 0);
  ctx.lineTo(sx, h);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders THESIS (official answer struck through in red -> serif conclusion + red full stop)
 * and TITLE_GLITCH (digital RGB-split/slice glitch resolving into bold red serif title, refs/15).
 */
function drawThesisAndTitleGlitch(
  ctx: CanvasRenderingContext2D,
  state: EvaluatedFrameState
): void {
  const th = state.beat.thesis;
  if (!th) return;

  const w = FRAME_WIDTH;
  const h = FRAME_HEIGHT;

  if (state.thesisPhase.active) {
    ctx.save();
    // Official answer in mono caps (`CASO CERRADO.`)
    ctx.font = `600 40px ${FONTS.mono}`;
    ctx.fillStyle = 'rgba(233, 230, 220, 0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const strikeY = h * 0.44;
    ctx.fillText(th.strikeMono, w / 2, strikeY);

    // Fast red strike-through across the official phrase
    if (state.thesisPhase.strikeProgress > 0) {
      const tw = ctx.measureText(th.strikeMono).width;
      const sx1 = w / 2 - tw / 2 - 18;
      const sx2 = w / 2 + tw / 2 + 18;
      drawWobbleUnderline(
        ctx,
        sx1,
        sx2,
        strikeY,
        state.thesisPhase.strikeProgress,
        777,
        8
      );
    }

    // Serif thesis resolving word by word (`MISTERIO INTACTO`) + red full stop `.`
    const words = th.serifLine.split(' ');
    const shownCount = Math.ceil(state.thesisPhase.wordProgress * words.length);
    if (shownCount > 0) {
      const shownText = words.slice(0, shownCount).join(' ');
      ctx.font = `800 84px ${FONTS.serif}`;
      const textW = ctx.measureText(shownText).width;
      ctx.fillStyle = PALETTE.titleWhite;
      ctx.textAlign = 'center';
      ctx.fillText(shownText, w / 2 - (state.thesisPhase.dotAlpha > 0 ? 12 : 0), h * 0.53);

      // Final red full stop
      if (state.thesisPhase.dotAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = state.thesisPhase.dotAlpha;
        ctx.fillStyle = PALETTE.red;
        ctx.textAlign = 'left';
        ctx.fillText('.', w / 2 - 12 + textW / 2 + 4, h * 0.53);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  if (state.glitchPhase.active) {
    const gInt = state.glitchPhase.glitchIntensity;
    const titleLines = th.titleRed.split('\n');

    ctx.save();
    ctx.globalAlpha = state.glitchPhase.titleAlpha;

    // Digital glitch burst: RGB offset & horizontal scanline slice displacement (5-6 frames)
    if (gInt > 0.02) {
      const shift = 22 * gInt * (rand01(state.frameIndex, 55) > 0.5 ? 1 : -1);
      // Subtle cyan-teal & red split layers
      ctx.save();
      ctx.globalAlpha = 0.45 * gInt;
      ctx.fillStyle = PALETTE.mapLabel;
      ctx.font = `800 94px ${FONTS.serif}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      titleLines.forEach((line, idx) => {
        ctx.fillText(line, w / 2 - shift, h * 0.46 + idx * 106);
      });
      ctx.restore();

      // Horizontal glitch bars & white noise burst
      for (let b = 0; b < 8; b++) {
        const by = rand01(state.frameIndex + b * 7, 303) * h;
        const bh = 6 + rand01(state.frameIndex + b, 307) * 34;
        ctx.fillStyle =
          b % 3 === 0
            ? `rgba(200, 32, 42, ${0.32 * gInt})`
            : `rgba(242, 238, 227, ${0.18 * gInt})`;
        ctx.fillRect(0, by, w, bh);
      }
    }

    // Bold crimson serif film title (`EL MISTERIO\nD. B. COOPER`, matching refs/15)
    ctx.fillStyle = PALETTE.red;
    ctx.font = `800 94px ${FONTS.serif}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const baseY = titleLines.length > 1 ? h * 0.455 : h * 0.49;
    titleLines.forEach((line, idx) => {
      const sliceJitter =
        gInt > 0.02 ? (rand01(state.frameIndex + idx, 911) - 0.5) * 38 * gInt : 0;
      ctx.fillText(line, w / 2 + sliceJitter, baseY + idx * 106);
    });

    // Crisp mono subline below title
    ctx.fillStyle = PALETTE.titleWhite;
    ctx.font = `600 28px ${FONTS.mono}`;
    ctx.fillText(th.titleSub, w / 2, baseY + titleLines.length * 106 + 18);

    ctx.restore();

    // Smooth fade to black at end of video
    if (state.glitchPhase.fadeOutAlpha > 0) {
      ctx.fillStyle = `rgba(5, 6, 6, ${state.glitchPhase.fadeOutAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}

/**
 * Pure deterministic renderer: renders frame `frameIndex` into `ctx` at its current canvas size
 * (scaled cleanly from logical 1080×1920). Identical output in preview and MP4 export!
 */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  frameIndex: number,
  caseData: CaseDefinition,
  assets: PrebuiltBoardAssets,
  options: RenderOptions
): EvaluatedFrameState {
  const state = evaluateFrameState(caseData, frameIndex, options.boardScale);
  const targetW = ctx.canvas.width;
  const targetH = ctx.canvas.height;

  ctx.save();
  ctx.scale(targetW / FRAME_WIDTH, targetH / FRAME_HEIGHT);

  // Fill deep base color so edges never flash white
  ctx.fillStyle = PALETTE.boardDark;
  ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);

  if (state.vintageActive && state.beat.vintageInsert) {
    drawVintage2DInsert(
      ctx,
      state.beat.vintageInsert,
      state.vintageProgress,
      state.frameIndex,
      caseData.seed
    );
  } else {
    const cam = state.camera;
    // Whip-pan with 6 sub-frame directional motion blur accumulation!
    if (cam.isWhipPan && Math.hypot(cam.blurDx, cam.blurDy) > 1.5) {
      const subFrames = 6;
      for (let s = 0; s < subFrames; s++) {
        const offsetFrac = s / (subFrames - 1) - 0.5;
        ctx.save();
        ctx.globalAlpha = s === 0 ? 1 : 1 / (s + 1);
        renderBoardPass(
          ctx,
          caseData,
          assets,
          options,
          cam.x + cam.shakeX + cam.blurDx * offsetFrac,
          cam.y + cam.shakeY + cam.blurDy * offsetFrac,
          cam.zoom,
          cam.rotDeg,
          state.timeSec,
          state.frameIndex,
          state.thesisPhase.closingPinProgress
        );
        ctx.restore();
      }
    } else {
      renderBoardPass(
        ctx,
        caseData,
        assets,
        options,
        cam.x + cam.shakeX,
        cam.y + cam.shakeY,
        cam.zoom,
        cam.rotDeg,
        state.timeSec,
        state.frameIndex,
        state.thesisPhase.closingPinProgress
      );
    }

    // Atmospheric Lighting Pass (board mode):
    // 1) Boosted warm + teal-green desk lamp pool (#2c4a47 -> #3a635e, +40% center illumination)
    const lampScreenX = clamp(
      FRAME_WIDTH / 2 + (cam.lampX - cam.x) * cam.zoom * 0.45,
      140,
      FRAME_WIDTH - 140
    );
    const lampScreenY = clamp(
      FRAME_HEIGHT / 2 + (cam.lampY - cam.y) * cam.zoom * 0.45,
      220,
      FRAME_HEIGHT - 220
    );

    // Rich teal-green felt glow (#3a635e) under desk lamp so dark areas never crush to pure black
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tealPool = ctx.createRadialGradient(
      lampScreenX,
      lampScreenY,
      40,
      lampScreenX,
      lampScreenY,
      920
    );
    tealPool.addColorStop(0, 'rgba(58, 99, 94, 0.34)');
    tealPool.addColorStop(0.55, 'rgba(44, 74, 71, 0.16)');
    tealPool.addColorStop(1, 'rgba(31, 54, 52, 0)');
    ctx.fillStyle = tealPool;
    ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    ctx.restore();

    const lampGrad = ctx.createRadialGradient(
      lampScreenX,
      lampScreenY,
      60,
      lampScreenX,
      lampScreenY,
      860
    );
    lampGrad.addColorStop(0, 'rgba(248, 238, 208, 0.23)');
    lampGrad.addColorStop(0.55, 'rgba(235, 228, 208, 0.09)');
    lampGrad.addColorStop(1, 'rgba(10, 16, 15, 0)');
    ctx.fillStyle = lampGrad;
    ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);

    // 2) Slow sweeping shadow band (subtle 8s cycle — freezes on closing pin)
    const shadowClock = cam.shadowFreeze
      ? state.beat.startSec + (state.beat.thesis?.closingPinOffset ?? 0)
      : state.timeSec;
    const bandCenter = ((shadowClock * 175) % (FRAME_HEIGHT + 900)) - 450;
    const bandGrad = ctx.createLinearGradient(0, bandCenter - 260, 220, bandCenter + 260);
    bandGrad.addColorStop(0, 'rgba(8, 13, 12, 0)');
    bandGrad.addColorStop(0.5, 'rgba(8, 13, 12, 0.1)');
    bandGrad.addColorStop(1, 'rgba(8, 13, 12, 0)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);

    // 3) SNAP_ZOOM optical punch vignette boost
    if (cam.snapPulse > 0.02) {
      const snapVig = ctx.createRadialGradient(
        FRAME_WIDTH / 2,
        FRAME_HEIGHT / 2,
        FRAME_WIDTH * 0.26,
        FRAME_WIDTH / 2,
        FRAME_HEIGHT / 2,
        FRAME_HEIGHT * 0.62
      );
      snapVig.addColorStop(0, 'rgba(8, 13, 12, 0)');
      snapVig.addColorStop(1, `rgba(5, 8, 8, ${0.22 * cam.snapPulse})`);
      ctx.fillStyle = snapVig;
      ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    }

    // 4) OVER_BOARD_SILHOUETTE investigator foreground layer
    if (state.overBoardSilhouette.active) {
      drawOverBoardSilhouette(
        ctx,
        state.overBoardSilhouette.progress,
        state.overBoardSilhouette.shoulderSide
      );
    }

    // 5) Board dimming for YEAR_CARD / THESIS / TITLE_GLITCH
    if (state.dimFactor > 0.001) {
      ctx.fillStyle = `rgba(8, 13, 12, ${state.dimFactor})`;
      ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    }

    // 6) Warm flash decay on YEAR_CARD cut-in
    if (state.warmFlash > 0.005) {
      const flashGrad = ctx.createRadialGradient(
        FRAME_WIDTH / 2,
        FRAME_HEIGHT / 2,
        40,
        FRAME_WIDTH / 2,
        FRAME_HEIGHT / 2,
        FRAME_HEIGHT * 0.65
      );
      flashGrad.addColorStop(0, `rgba(242, 232, 204, ${0.42 * state.warmFlash})`);
      flashGrad.addColorStop(1, `rgba(242, 232, 204, ${0.14 * state.warmFlash})`);
      ctx.fillStyle = flashGrad;
      ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    }
  }

  // Circular Iris Wipe mask (entering/exiting VINTAGE_2D_INSERT, matching refs/07)
  if (state.irisRadiusNorm !== null) {
    const maxR = Math.hypot(FRAME_WIDTH / 2, FRAME_HEIGHT / 2) + 20;
    const r = Math.max(0, state.irisRadiusNorm * maxR);
    ctx.save();
    ctx.fillStyle = '#070706';
    ctx.beginPath();
    ctx.rect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    if (r > 1) {
      ctx.arc(FRAME_WIDTH / 2, FRAME_HEIGHT / 2, r, 0, Math.PI * 2, true);
    }
    ctx.fill('evenodd');
    ctx.restore();
  }

  // Diegetic Overlay Cards
  if (state.beat.tag === 'YEAR_CARD') {
    drawYearCard(ctx, state);
  }
  if (state.intertitleAlpha > 0.001) {
    drawIntertitle(ctx, state);
  }
  if (state.thesisPhase.active || state.glitchPhase.active) {
    drawThesisAndTitleGlitch(ctx, state);
  }

  // Illuminated golden 3D foreground dust motes passing directly in front of the lens (visible across board, YEAR_CARD & INTERTITLE)
  if (!state.vintageActive && !state.glitchPhase.active) {
    drawForegroundLensDust(
      ctx,
      state.camera.x,
      state.camera.y,
      state.timeSec,
      state.frameIndex
    );
  }

  // Balanced cinematic edge vignette (keeps center crisp and well-lit)
  const vig = ctx.createRadialGradient(
    FRAME_WIDTH / 2,
    FRAME_HEIGHT * 0.48,
    FRAME_WIDTH * 0.42,
    FRAME_WIDTH / 2,
    FRAME_HEIGHT * 0.5,
    FRAME_HEIGHT * 0.68
  );
  vig.addColorStop(0, 'rgba(6, 10, 9, 0)');
  vig.addColorStop(0.7, 'rgba(6, 10, 9, 0.14)');
  vig.addColorStop(1, 'rgba(5, 8, 8, 0.4)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);

  // Subtle animated cinema grain (4-5%) using deterministic tiled offset
  const grainOx = Math.floor(rand01(state.frameIndex, 1009) * 256);
  const grainOy = Math.floor(rand01(state.frameIndex, 2017) * 256);
  ctx.save();
  ctx.globalAlpha = 0.24;
  const pat = ctx.createPattern(assets.grainTile, 'repeat');
  if (pat) {
    ctx.translate(-grainOx, -grainOy);
    ctx.fillStyle = pat;
    ctx.fillRect(grainOx, grainOy, FRAME_WIDTH + 256, FRAME_HEIGHT + 256);
  }
  ctx.restore();

  // Subtle film exposure flicker (±2% deterministic at ~10 Hz)
  const flickerTick = Math.floor(state.frameIndex / 6);
  const flicker = (rand01(flickerTick, 3001) - 0.5) * 0.04;
  if (flicker > 0) {
    ctx.fillStyle = `rgba(242, 238, 227, ${flicker})`;
    ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
  } else if (flicker < 0) {
    ctx.fillStyle = `rgba(8, 10, 10, ${-flicker})`;
    ctx.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
  }

  // Optional 1-word subtitle (STRICTLY OFF BY DEFAULT per user request)
  if (options.showSubtitles && state.activeSubtitleWord && !state.glitchPhase.active) {
    ctx.save();
    ctx.font = `700 44px ${FONTS.mono}`;
    const word = state.activeSubtitleWord;
    const tw = ctx.measureText(word).width;
    const bw = tw + 44;
    const bh = 72;
    const by = FRAME_HEIGHT - 220;

    ctx.fillStyle = PALETTE.tagBg;
    ctx.fillRect(FRAME_WIDTH / 2 - bw / 2, by - bh / 2, bw, bh);
    ctx.strokeStyle = 'rgba(200, 32, 42, 0.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(FRAME_WIDTH / 2 - bw / 2, by - bh / 2, bw, bh);

    ctx.fillStyle = PALETTE.titleWhite;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, FRAME_WIDTH / 2, by + 2);
    ctx.restore();
  }

  ctx.restore();
  return state;
}
