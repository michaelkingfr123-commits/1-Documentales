import {
  clamp,
  easeInOutCubic,
  easeInOutSine,
  easeOutCubic,
  easeOutExpo,
  lerp,
  rand01,
} from './prng';
import {
  BeatDefinition,
  CameraKeyframe,
  CameraState,
  CaseDefinition,
} from './types';

export function findBeatAtTime(caseData: CaseDefinition, timeSec: number): BeatDefinition {
  const beats = caseData.beats;
  for (let i = 0; i < beats.length; i++) {
    if (timeSec >= beats[i].startSec && timeSec < beats[i].endSec) {
      return beats[i];
    }
  }
  return beats[beats.length - 1];
}

export function computeStampShake(
  caseData: CaseDefinition,
  timeSec: number,
  frameIndex: number
): { shakeX: number; shakeY: number } {
  let shakeX = 0;
  let shakeY = 0;
  for (const ev of caseData.events) {
    if (ev.do !== 'stamp') continue;
    // Slam hits peak impact ~0.07s after event start (4 frames at 60fps), shakes for ~0.14s
    const dt = timeSec - (ev.t + 0.065);
    if (dt >= 0 && dt < 0.14) {
      const decay = 1 - dt / 0.14;
      const mag = 11 * decay * decay;
      shakeX += (rand01(frameIndex, 91) * 2 - 1) * mag;
      shakeY += (rand01(frameIndex, 137) * 2 - 1) * mag;
    }
  }
  return { shakeX, shakeY };
}

function getBeatEndPose(beat: BeatDefinition): { target: [number, number]; zoom: number } {
  if (beat.cameraKeyframes && beat.cameraKeyframes.length > 0) {
    const last = beat.cameraKeyframes[beat.cameraKeyframes.length - 1];
    return { target: last.target, zoom: last.zoom };
  }
  return {
    target: beat.cameraEndTarget ?? beat.cameraTarget,
    zoom: beat.cameraEndZoom ?? beat.cameraZoom * 1.06,
  };
}

function getBeatStartPose(beat: BeatDefinition): { target: [number, number]; zoom: number } {
  if (beat.cameraKeyframes && beat.cameraKeyframes.length > 0) {
    const first = beat.cameraKeyframes[0];
    return { target: first.target, zoom: first.zoom };
  }
  return { target: beat.cameraTarget, zoom: beat.cameraZoom };
}

function evaluateKeyframesInBeat(
  beat: BeatDefinition,
  beatRel: number,
  beatDur: number
): {
  x: number;
  y: number;
  zoom: number;
  blurDx: number;
  blurDy: number;
  isWhipPan: boolean;
  snapPulse: number;
  whipLeanDeg: number;
} {
  const kfs = beat.cameraKeyframes;
  if (!kfs || kfs.length === 0) {
    const localT = clamp(beatRel / beatDur, 0, 1);
    const holdEase = easeInOutSine(localT);
    const startTarget = beat.cameraTarget;
    const endTarget = beat.cameraEndTarget ?? beat.cameraTarget;
    const startZoom = beat.cameraZoom;
    const endZoom = beat.cameraEndZoom ?? beat.cameraZoom * 1.06;

    return {
      x: lerp(startTarget[0], endTarget[0], holdEase),
      y: lerp(startTarget[1], endTarget[1], holdEase),
      zoom: lerp(startZoom, endZoom, holdEase),
      blurDx: 0,
      blurDy: 0,
      isWhipPan: false,
      snapPulse: 0,
      whipLeanDeg: 0,
    };
  }

  if (kfs.length === 1 || beatRel <= kfs[0].offsetSec) {
    return {
      x: kfs[0].target[0],
      y: kfs[0].target[1],
      zoom: kfs[0].zoom,
      blurDx: 0,
      blurDy: 0,
      isWhipPan: false,
      snapPulse: 0,
      whipLeanDeg: 0,
    };
  }

  let prevKf: CameraKeyframe = kfs[0];
  let nextKf: CameraKeyframe = kfs[kfs.length - 1];
  for (let i = 1; i < kfs.length; i++) {
    if (beatRel <= kfs[i].offsetSec || i === kfs.length - 1) {
      prevKf = kfs[i - 1];
      nextKf = kfs[i];
      break;
    }
  }

  const segDur = Math.max(0.05, nextKf.offsetSec - prevKf.offsetSec);
  const segElapsed = clamp(beatRel - prevKf.offsetSec, 0, segDur);
  const u = clamp(segElapsed / segDur, 0, 1);
  const move = nextKf.move ?? 'glide';

  let x = prevKf.target[0];
  let y = prevKf.target[1];
  let zoom = prevKf.zoom;
  let blurDx = 0;
  let blurDy = 0;
  let isWhipPan = false;
  let snapPulse = 0;
  let whipLeanDeg = 0;

  if (move === 'whip') {
    // Fast 0.35s whip pan with directional motion blur & mid-sweep zoom dip
    const whipDur = Math.min(segDur, 0.35);
    const wu = clamp(segElapsed / Math.max(0.05, whipDur), 0, 1);
    const e = easeInOutCubic(wu);
    x = lerp(prevKf.target[0], nextKf.target[0], e);
    y = lerp(prevKf.target[1], nextKf.target[1], e);
    const midDip = Math.sin(Math.PI * wu) * 0.14;
    zoom = lerp(prevKf.zoom, nextKf.zoom, e) * (1 - midDip);

    const speedFactor = wu < 0.5 ? 12 * wu * wu : 12 * (1 - wu) * (1 - wu);
    blurDx = (nextKf.target[0] - prevKf.target[0]) * speedFactor * 0.024;
    blurDy = (nextKf.target[1] - prevKf.target[1]) * speedFactor * 0.024;
    isWhipPan = speedFactor > 0.25 && wu < 1;
    whipLeanDeg = clamp((nextKf.target[0] - prevKf.target[0]) * 0.0005, -0.75, 0.75) * Math.sin(Math.PI * wu);
  } else if (move === 'snap') {
    // Punchy 0.25s SNAP_ZOOM onto key data/evidence
    const snapDur = Math.min(segDur, 0.25);
    const su = clamp(segElapsed / Math.max(0.04, snapDur), 0, 1);
    const e = easeOutExpo(su);
    x = lerp(prevKf.target[0], nextKf.target[0], e);
    y = lerp(prevKf.target[1], nextKf.target[1], e);
    // Subtle overshoot (+1.8%) right on impact before settling
    const overshoot = su < 1 ? Math.sin(Math.PI * su) * 0.018 : 0;
    zoom = lerp(prevKf.zoom, nextKf.zoom, e) * (1 + overshoot);
    snapPulse = su < 1 ? 1 - su : 0;
  } else {
    // Smooth continuous glide or push-in hold (never static!)
    const e = easeInOutSine(u);
    x = lerp(prevKf.target[0], nextKf.target[0], e);
    y = lerp(prevKf.target[1], nextKf.target[1], e);
    zoom = lerp(prevKf.zoom, nextKf.zoom, e);
  }

  return { x, y, zoom, blurDx, blurDy, isWhipPan, snapPulse, whipLeanDeg };
}

/**
 * Evaluates ultra-dynamic camera motion for a deterministic timestamp:
 * - Multi-keyframe support (`whip` 0.35s, `snap` 0.25s, `glide`, `hold`)
 * - Zero static holds > 2.2s (continuous organic micro-sweep & breathing push)
 * - Dynamic camera tilt (±2.5° smooth rotation)
 * - Desk lamp tracking & stamp impact shake
 */
export function evaluateCameraAtTime(
  caseData: CaseDefinition,
  timeSec: number,
  frameIndex: number,
  boardScale: number
): CameraState {
  const beats = caseData.beats;
  const beat = findBeatAtTime(caseData, timeSec);
  const beatIdx = beats.indexOf(beat);
  const prevBeat = beatIdx > 0 ? beats[beatIdx - 1] : null;

  const beatDur = Math.max(0.1, beat.endSec - beat.startSec);
  const beatRel = clamp(timeSec - beat.startSec, 0, beatDur);

  const kfEval = evaluateKeyframesInBeat(beat, beatRel, beatDur);
  let camX = kfEval.x;
  let camY = kfEval.y;
  let camZoom = kfEval.zoom;
  let blurDx = kfEval.blurDx;
  let blurDy = kfEval.blurDy;
  let isWhipPan = kfEval.isWhipPan;
  let snapPulse = kfEval.snapPulse;
  let whipLeanDeg = kfEval.whipLeanDeg;

  const beatStartPose = getBeatStartPose(beat);

  // Apply transition from previous beat's end pose
  if (prevBeat && beat.cameraTransition !== 'cut') {
    const prevEndPose = getBeatEndPose(prevBeat);
    const defaultTransDur =
      beat.cameraTransition === 'whip'
        ? 0.35
        : beat.cameraTransition === 'snap'
          ? 0.25
          : beat.cameraTransition === 'pullout'
            ? 2.2
            : 0.65;
    const transDur = beat.transitionDurationSec ?? defaultTransDur;
    const elapsed = timeSec - beat.startSec;

    if (elapsed < transDur) {
      const u = clamp(elapsed / transDur, 0, 1);
      if (beat.cameraTransition === 'whip') {
        const e = easeInOutCubic(u);
        camX = lerp(prevEndPose.target[0], beatStartPose.target[0], e);
        camY = lerp(prevEndPose.target[1], beatStartPose.target[1], e);
        const midDip = Math.sin(Math.PI * u) * 0.14;
        camZoom = lerp(prevEndPose.zoom, beatStartPose.zoom, e) * (1 - midDip);

        const speedFactor = u < 0.5 ? 12 * u * u : 12 * (1 - u) * (1 - u);
        blurDx = (beatStartPose.target[0] - prevEndPose.target[0]) * speedFactor * 0.022;
        blurDy = (beatStartPose.target[1] - prevEndPose.target[1]) * speedFactor * 0.022;
        isWhipPan = speedFactor > 0.25;
        whipLeanDeg = clamp((beatStartPose.target[0] - prevEndPose.target[0]) * 0.0005, -0.75, 0.75) * Math.sin(Math.PI * u);
      } else if (beat.cameraTransition === 'snap') {
        const e = easeOutExpo(u);
        camX = lerp(prevEndPose.target[0], beatStartPose.target[0], e);
        camY = lerp(prevEndPose.target[1], beatStartPose.target[1], e);
        camZoom = lerp(prevEndPose.zoom, beatStartPose.zoom, e) * (1 + Math.sin(Math.PI * u) * 0.02);
        snapPulse = Math.max(snapPulse, 1 - u);
      } else if (beat.cameraTransition === 'pullout') {
        const e = easeOutCubic(u);
        camX = lerp(prevEndPose.target[0], camX, e);
        camY = lerp(prevEndPose.target[1], camY, e);
        camZoom = lerp(prevEndPose.zoom, camZoom, e);
      } else {
        const e = easeInOutSine(u);
        camX = lerp(prevEndPose.target[0], camX, e);
        camY = lerp(prevEndPose.target[1], camY, e);
        camZoom = lerp(prevEndPose.zoom, camZoom, e);
      }
    }
  }

  // Viral pacing guarantee: continuous handheld organic drift & micro-push wave (~1.9s cycle)
  // so no shot ever looks static for > 2.2 seconds, plus ±2.5° dynamic cinematic tilt!
  const driftX = Math.sin(timeSec * 0.85 + caseData.seed * 0.01) * 18 + Math.cos(timeSec * 1.45) * 7;
  const driftY = Math.cos(timeSec * 0.74 + caseData.seed * 0.02) * 14 + Math.sin(timeSec * 1.25) * 6;
  const baseTilt =
    Math.sin(timeSec * 0.62 + caseData.seed * 0.003) * 1.85 +
    Math.cos(timeSec * 0.36) * 0.55;
  const rotDeg = clamp(baseTilt + whipLeanDeg, -2.5, 2.5);

  const { shakeX, shakeY } = computeStampShake(caseData, timeSec, frameIndex);

  // Snap-zoom micro-kick (2.5px settle)
  const snapShakeX = snapPulse > 0.05 ? (rand01(frameIndex, 211) - 0.5) * 4 * snapPulse : 0;
  const snapShakeY = snapPulse > 0.05 ? (rand01(frameIndex, 223) - 0.5) * 4 * snapPulse : 0;

  // Desk lamp smoothly trails the active camera focus
  const lampTime = Math.max(0, timeSec - 0.45);
  const lampBeat = findBeatAtTime(caseData, lampTime);
  const lampBeatDur = Math.max(0.1, lampBeat.endSec - lampBeat.startSec);
  const lampT = easeInOutSine(clamp((lampTime - lampBeat.startSec) / lampBeatDur, 0, 1));
  const lampStart = getBeatStartPose(lampBeat);
  const lampEnd = getBeatEndPose(lampBeat);
  const lampX =
    lerp(lampStart.target[0], lampEnd.target[0], lampT) +
    Math.sin(timeSec * 0.45) * 130;
  const lampY =
    lerp(lampStart.target[1], lampEnd.target[1], lampT) +
    Math.cos(timeSec * 0.39) * 110;

  // Closing pin freezes the sweeping shadow band
  let shadowFreeze = false;
  if (beat.thesis) {
    const rel = timeSec - beat.startSec;
    if (rel >= beat.thesis.closingPinOffset) {
      shadowFreeze = true;
    }
  }

  // Apply user's boardScale slider (0.8x to 1.4x) cleanly to board zoom
  const scaledZoom = camZoom * clamp(boardScale, 0.8, 1.4);

  return {
    x: camX + driftX,
    y: camY + driftY,
    zoom: scaledZoom,
    rotDeg,
    shakeX: shakeX + snapShakeX,
    shakeY: shakeY + snapShakeY,
    blurDx,
    blurDy,
    isWhipPan,
    snapPulse,
    lampX,
    lampY,
    shadowFreeze,
  };
}
