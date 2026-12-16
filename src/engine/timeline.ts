import {
  clamp,
  easeInOutCubic,
  easeInOutSine,
  easeOutCubic,
  lerp,
} from './prng';
import {
  computeStampShake,
  evaluateCameraAtTime,
  findBeatAtTime,
} from './camera';
import {
  BeatDefinition,
  CaseDefinition,
  EvaluatedFrameState,
} from './types';

export { computeStampShake, evaluateCameraAtTime, findBeatAtTime };

export function getTotalFrames(caseData: CaseDefinition): number {
  return Math.max(1, Math.round(caseData.durationSec * caseData.fps));
}

export function getActiveSubtitleWord(beat: BeatDefinition, timeSec: number): string | null {
  const words = beat.narration
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return null;

  const beatDur = Math.max(0.2, beat.endSec - beat.startSec);
  // Leave a subtle 0.25s breath at the end of the beat
  const speakWindow = Math.max(0.2, beatDur - 0.25);
  const rel = timeSec - beat.startSec;
  if (rel < 0.08 || rel > speakWindow) return null;

  // Weight word durations slightly by character length so longer Spanish words hold naturally
  const weights = words.map((w) => Math.max(2.5, w.replace(/[.,…:;!?¿¡]/g, '').length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const targetWeight = (rel / speakWindow) * totalWeight;

  let acc = 0;
  for (let i = 0; i < words.length; i++) {
    acc += weights[i];
    if (targetWeight <= acc) {
      return words[i].replace(/^[¿¡"]+|[.,…:;!?"»«]+$/g, '').toUpperCase();
    }
  }
  return words[words.length - 1].replace(/[.,…:;!?"»«]+$/g, '').toUpperCase();
}

export function evaluateFrameState(
  caseData: CaseDefinition,
  frameIndex: number,
  boardScale: number
): EvaluatedFrameState {
  const totalFrames = getTotalFrames(caseData);
  const clampedFrame = clamp(Math.floor(frameIndex), 0, totalFrames - 1);
  const timeSec = clampedFrame / caseData.fps;
  const beat = findBeatAtTime(caseData, timeSec);
  const beatDur = Math.max(0.1, beat.endSec - beat.startSec);
  const beatRel = timeSec - beat.startSec;
  const beatProgress = clamp(beatRel / beatDur, 0, 1);

  const camera = evaluateCameraAtTime(caseData, timeSec, clampedFrame, boardScale);
  const activeSubtitleWord = getActiveSubtitleWord(beat, timeSec);

  // Optional OVER_BOARD_SILHOUETTE opening push-in over investigator's shoulder
  const silCfg = beat.overBoardSilhouette;
  const silDur = silCfg?.enabled ? Math.min(beatDur * 0.65, silCfg.durationSec ?? 1.25) : 0;
  const overBoardSilhouette = {
    active: Boolean(silCfg?.enabled && beatRel < silDur),
    progress: silDur > 0 ? clamp(beatRel / silDur, 0, 1) : 0,
    shoulderSide: silCfg?.shoulderSide ?? 'left',
  };

  // Dimming & Warm Flash
  let dimFactor = 0;
  let warmFlash = 0;

  if (beat.tag === 'YEAR_CARD') {
    if (silCfg?.enabled && beatRel < silDur) {
      // Keep the illuminated evidence board bright behind the investigator's silhouette
      const ramp = clamp((beatRel - (silDur - 0.22)) / 0.22, 0, 1);
      dimFactor = lerp(0.04, 0.44, easeInOutSine(ramp));
      warmFlash = ramp * 0.45;
    } else {
      const yearRel = Math.max(0, beatRel - silDur);
      dimFactor = 0.52;
      // Warm flash decays over 0.38s on YEAR_CARD cut-in
      warmFlash = clamp(1 - yearRel / 0.38, 0, 1);
      warmFlash = warmFlash * warmFlash;
      // Gently brighten as we exit YEAR_CARD
      if (beatRel > beatDur - 0.42) {
        const fadeOut = clamp((beatRel - (beatDur - 0.42)) / 0.42, 0, 1);
        dimFactor = lerp(0.52, 0.05, easeInOutSine(fadeOut));
      }
    }
  }

  // Vintage 2D Insert with Iris Wipe (in & out)
  let irisRadiusNorm: number | null = null;
  let vintageActive = false;
  let vintageProgress = 0;

  if (beat.tag === 'VINTAGE_2D_INSERT' && beat.vintageInsert) {
    const irisDur = beat.vintageInsert.irisDurationSec ?? 0.42;
    if (beatRel < irisDur) {
      // Closing iris over the evidence board
      const u = beatRel / irisDur;
      irisRadiusNorm = 1 - easeInOutCubic(u);
      vintageActive = false;
    } else if (beatRel < irisDur * 2) {
      // Opening iris onto the vintage 2D scene
      const u = (beatRel - irisDur) / irisDur;
      irisRadiusNorm = easeOutCubic(u);
      vintageActive = true;
    } else if (beatRel > beatDur - irisDur * 2 && beatRel <= beatDur - irisDur) {
      // Closing iris on the vintage scene
      const u = (beatRel - (beatDur - irisDur * 2)) / irisDur;
      irisRadiusNorm = 1 - easeInOutCubic(u);
      vintageActive = true;
    } else if (beatRel > beatDur - irisDur) {
      // Opening iris back onto the evidence board
      const u = (beatRel - (beatDur - irisDur)) / irisDur;
      irisRadiusNorm = easeOutCubic(u);
      vintageActive = false;
    } else {
      vintageActive = true;
    }

    const innerStart = irisDur;
    const innerEnd = Math.max(innerStart + 0.5, beatDur - irisDur);
    vintageProgress = clamp((beatRel - innerStart) / (innerEnd - innerStart), 0, 1);
  }

  // Intertitle alpha (configurable durationSec, or first ~56% of beat by default)
  let intertitleAlpha = 0;
  if (beat.tag === 'INTERTITLE' && beat.intertitle) {
    const cardEnd = beat.intertitle.durationSec ?? beatDur * 0.56;
    if (beatRel < cardEnd) {
      const fadeIn = clamp(beatRel / 0.22, 0, 1);
      const fadeOut = clamp((cardEnd - beatRel) / 0.28, 0, 1);
      intertitleAlpha = Math.min(fadeIn, fadeOut);
    }
  }

  // NETWORK_REVEAL -> Closing Pin -> THESIS -> TITLE_GLITCH
  const thesisPhase = {
    active: false,
    strikeProgress: 0,
    wordProgress: 0,
    dotAlpha: 0,
    closingPinProgress: 0,
  };
  const glitchPhase = {
    active: false,
    glitchIntensity: 0,
    titleAlpha: 0,
    fadeOutAlpha: 0,
  };

  if (beat.thesis) {
    const th = beat.thesis;
    // Closing pin slams right before thesis
    if (beatRel >= th.closingPinOffset) {
      thesisPhase.closingPinProgress = clamp((beatRel - th.closingPinOffset) / 0.24, 0, 1);
    }

    if (beatRel >= th.thesisStartOffset && beatRel < th.glitchStartOffset) {
      thesisPhase.active = true;
      const thElapsed = beatRel - th.thesisStartOffset;
      const thDur = Math.max(0.5, th.glitchStartOffset - th.thesisStartOffset);
      dimFactor = lerp(0, 0.72, clamp(thElapsed / 0.35, 0, 1));
      thesisPhase.strikeProgress = clamp((thElapsed - 0.32) / 0.22, 0, 1);
      thesisPhase.wordProgress = clamp((thElapsed - 0.7) / (thDur * 0.48), 0, 1);
      thesisPhase.dotAlpha = clamp((thElapsed - (thDur * 0.72)) / 0.16, 0, 1);
    } else if (beatRel >= th.glitchStartOffset) {
      glitchPhase.active = true;
      dimFactor = 0.78;
      const gElapsed = beatRel - th.glitchStartOffset;
      const gDur = Math.max(0.5, beatDur - th.glitchStartOffset);
      // 5-6 frame (~0.14s) digital glitch burst, then resolves cleanly to red serif title
      if (gElapsed < 0.14) {
        glitchPhase.glitchIntensity = 1 - gElapsed / 0.14;
        glitchPhase.titleAlpha = gElapsed > 0.05 ? 0.85 : 0.3;
      } else {
        glitchPhase.glitchIntensity = 0;
        glitchPhase.titleAlpha = 1;
      }
      // Smooth fade to black over final 0.55s
      if (gElapsed > gDur - 0.55) {
        glitchPhase.fadeOutAlpha = clamp((gElapsed - (gDur - 0.55)) / 0.55, 0, 1);
      }
    }
  }

  return {
    frameIndex: clampedFrame,
    timeSec,
    beat,
    beatProgress,
    camera,
    activeSubtitleWord,
    dimFactor,
    warmFlash,
    overBoardSilhouette,
    irisRadiusNorm,
    vintageActive,
    vintageProgress,
    intertitleAlpha,
    thesisPhase,
    glitchPhase,
  };
}

/**
 * Proportionally remaps every beat and event timestamp to fit an uploaded MP3/WAV audio duration
 * (preserving 1.5s tail for the closing title card, per GEMINI_NEON_SKILL.md Stage 4).
 */
export function remapCaseToDuration(
  baseCase: CaseDefinition,
  audioDurationSec: number
): CaseDefinition {
  const safeAudio = clamp(audioDurationSec, 10, 600);
  const newDuration = Number((safeAudio + 1.5).toFixed(2));
  const scale = newDuration / baseCase.durationSec;

  return {
    ...baseCase,
    durationSec: newDuration,
    beats: baseCase.beats.map((b) => ({
      ...b,
      startSec: Number((b.startSec * scale).toFixed(3)),
      endSec: Number((b.endSec * scale).toFixed(3)),
      cameraKeyframes: b.cameraKeyframes?.map((kf) => ({
        ...kf,
        offsetSec: Number((kf.offsetSec * scale).toFixed(3)),
      })),
      thesis: b.thesis
        ? {
            ...b.thesis,
            closingPinOffset: Number((b.thesis.closingPinOffset * scale).toFixed(3)),
            thesisStartOffset: Number((b.thesis.thesisStartOffset * scale).toFixed(3)),
            glitchStartOffset: Number((b.thesis.glitchStartOffset * scale).toFixed(3)),
          }
        : undefined,
    })),
    events: baseCase.events.map((ev) => ({
      ...ev,
      t: Number((ev.t * scale).toFixed(3)),
    })),
  };
}
