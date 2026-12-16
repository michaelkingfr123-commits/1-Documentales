import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mulberry32, rand01 } from './prng';
import {
  evaluateFrameState,
  findBeatAtTime,
  getTotalFrames,
  remapCaseToDuration,
} from './timeline';
import { CaseDefinition } from './types';

const cooperPath = path.resolve(process.cwd(), 'src/cases/db-cooper-1971.json');
const cooperCase = JSON.parse(fs.readFileSync(cooperPath, 'utf8')) as CaseDefinition;

test('mulberry32 and rand01 are strictly deterministic across repeated calls', () => {
  const a = mulberry32(19711124);
  const b = mulberry32(19711124);
  for (let i = 0; i < 20; i++) {
    assert.equal(a(), b());
  }
  assert.equal(rand01(420, 91), rand01(420, 91));
  assert.notEqual(rand01(420, 91), rand01(421, 91));
});

test('db-cooper-1971.json contains the exact 7 literal Spanish narration beats', () => {
  assert.equal(cooperCase.beats.length, 7);
  assert.equal(cooperCase.fps, 60);
  assert.equal(getTotalFrames(cooperCase), 3660);

  const expectedNarration = [
    'Noviembre de mil novecientos setenta y uno. Todo comenzó aquí.',
    'Un desconocido en traje oscuro abordó el vuelo trescientos cinco de Portland a Seattle… y le entregó una nota mortal a la azafata.',
    'Dentro de su maletín había cables rojos. Exigió doscientos mil dólares en efectivo y cuatro paracaídas… o haría volar el avión entero.',
    'Tras recibir el dinero, liberó a los pasajeros, ordenó despegar rumbo a Reno… y en plena tormenta nocturna, abrió la escalera trasera y saltó al vacío.',
    'La búsqueda fue masiva, pero se lo tragó la noche. Nueve años después, en el río Columbia…',
    '...aparecieron cinco mil ochocientos dólares enterrados en la arena. Eran los billetes del rescate… pero ni rastro del cuerpo ni del resto del botín.',
    'Tras cuarenta y cinco años, el FBI cerró la investigación activa. El único secuestro aéreo de Estados Unidos que sigue siendo… un misterio intacto.',
  ];

  cooperCase.beats.forEach((beat, idx) => {
    assert.equal(beat.narration, expectedNarration[idx]);
  });
});

test('evaluateFrameState is a pure function of frameIndex and transitions cleanly across all beats', () => {
  const f10a = evaluateFrameState(cooperCase, 10, 1.0);
  const f10b = evaluateFrameState(cooperCase, 10, 1.0);
  assert.deepEqual(f10a, f10b);

  // Beat 1: YEAR_CARD with warm flash & dimmed board
  assert.equal(f10a.beat.tag, 'YEAR_CARD');
  assert.ok(f10a.dimFactor > 0.5);
  assert.ok(f10a.warmFlash > 0);

  // Beat 3 start: whip-pan motion blur vector active
  const whipFrame = evaluateFrameState(cooperCase, Math.round(14.12 * 60), 1.0);
  assert.equal(whipFrame.beat.tag, 'DOC_FOCUS');
  assert.equal(whipFrame.camera.isWhipPan, true);

  // Beat 4 middle: sepia VINTAGE_2D_INSERT active
  const vintageFrame = evaluateFrameState(cooperCase, Math.round(29 * 60), 1.0);
  assert.equal(vintageFrame.beat.tag, 'VINTAGE_2D_INSERT');
  assert.equal(vintageFrame.vintageActive, true);
  assert.equal(vintageFrame.irisRadiusNorm, null);

  // Beat 5 early: INTERTITLE active
  const interFrame = evaluateFrameState(cooperCase, Math.round(36.5 * 60), 1.0);
  assert.equal(interFrame.beat.tag, 'INTERTITLE');
  assert.ok(interFrame.intertitleAlpha > 0.9);

  // Beat 6 stamp impact triggers deterministic camera shake
  const stampFrame = evaluateFrameState(cooperCase, Math.round(49.98 * 60), 1.0);
  assert.ok(Math.hypot(stampFrame.camera.shakeX, stampFrame.camera.shakeY) > 0);

  // Beat 7 closing sequence: NETWORK_REVEAL -> closing pin -> THESIS -> TITLE_GLITCH
  const networkFrame = evaluateFrameState(cooperCase, Math.round(53.5 * 60), 1.0);
  assert.equal(networkFrame.beat.tag, 'NETWORK_REVEAL');
  assert.ok(networkFrame.camera.zoom < 0.6);

  const thesisFrame = evaluateFrameState(cooperCase, Math.round(56.5 * 60), 1.0);
  assert.equal(thesisFrame.thesisPhase.active, true);
  assert.equal(thesisFrame.camera.shadowFreeze, true);

  const glitchFrame = evaluateFrameState(cooperCase, Math.round(59.2 * 60), 1.0);
  assert.equal(glitchFrame.glitchPhase.active, true);
  assert.equal(glitchFrame.glitchPhase.titleAlpha, 1);
});

test('camera never stands still between consecutive frames and respects boardScale slider', () => {
  const a = evaluateFrameState(cooperCase, 600, 1.0);
  const b = evaluateFrameState(cooperCase, 660, 1.0);
  const delta = Math.hypot(b.camera.x - a.camera.x, b.camera.y - a.camera.y) + Math.abs(b.camera.zoom - a.camera.zoom);
  assert.ok(delta > 0.001, 'Camera must remain in continuous motion');

  const scaled = evaluateFrameState(cooperCase, 600, 1.3);
  assert.ok(Math.abs(scaled.camera.zoom - a.camera.zoom * 1.3) < 1e-6);
});

test('remapCaseToDuration proportionally syncs beats and events to uploaded audio duration', () => {
  const remapped = remapCaseToDuration(cooperCase, 45);
  assert.equal(remapped.durationSec, 46.5);
  assert.equal(remapped.beats[0].startSec, 0);
  assert.ok(Math.abs(remapped.beats[6].endSec - 46.5) < 0.05);
  assert.equal(findBeatAtTime(remapped, 0.5).index, 1);
});

const shafferPath = path.resolve(process.cwd(), 'src/cases/brian-shaffer-2006.json');
const shafferCase = JSON.parse(fs.readFileSync(shafferPath, 'utf8')) as CaseDefinition;

test('brian-shaffer-2006.json matches exact 60s viral Spanish script and camera dynamics', () => {
  assert.equal(shafferCase.id, 'brian-shaffer-2006');
  assert.equal(shafferCase.durationSec, 60);
  assert.equal(shafferCase.beats.length, 7);

  const expectedNarration = [
    'Todas las cámaras lo grabaron entrar… pero ninguna lo vio salir jamás.',
    'Primero de abril de dos mil seis, Ohio. Brian Shaffer, de veintisiete años, entró a un bar rodeado de cámaras de seguridad a la una y quince.',
    'A la una y cincuenta y cinco, una cámara lo captó hablando afuera. Dio la vuelta para entrar… y se esfumó.',
    'El bar cerró a las dos. Grabaron salir a todos los clientes menos a él. Su auto seguía en casa y perdió su vuelo a Miami.',
    'Revisaron bares vecinos y basureros: cero rastros. Solo había una salida oculta hacia una obra en construcción…',
    'Cinco meses después, su teléfono emitió una última señal a kilómetros del lugar… y luego silencio total.',
    'Veinte años después, nadie sabe si escapó… o si jamás salió de ese edificio. ¿Tú qué crees que pasó?',
  ];

  shafferCase.beats.forEach((beat, idx) => {
    assert.equal(beat.narration, expectedNarration[idx]);
  });

  // 0-3s: OVER_BOARD_SILHOUETTE -> YEAR_CARD
  const silFrame = evaluateFrameState(shafferCase, Math.round(0.5 * 60), 1.0);
  assert.equal(silFrame.overBoardSilhouette.active, true);
  assert.ok(silFrame.dimFactor < 0.2);

  const yearFrame = evaluateFrameState(shafferCase, Math.round(1.6 * 60), 1.0);
  assert.equal(yearFrame.overBoardSilhouette.active, false);
  assert.equal(yearFrame.beat.tag, 'YEAR_CARD');
  assert.ok(yearFrame.dimFactor > 0.5);

  // SNAP_ZOOM hit inside Beat 2 (4.7s)
  const snapFrame = evaluateFrameState(shafferCase, Math.round(4.7 * 60), 1.0);
  assert.ok(snapFrame.camera.snapPulse > 0);

  // WHIP_PAN inside Beat 2 (6.65s) and Beat 6 into Hilliard (43.35s)
  const whipKfFrame = evaluateFrameState(shafferCase, Math.round(6.65 * 60), 1.0);
  assert.equal(whipKfFrame.camera.isWhipPan, true);

  const hilliardWhipFrame = evaluateFrameState(shafferCase, Math.round(43.35 * 60), 1.0);
  assert.equal(hilliardWhipFrame.camera.isWhipPan, true);

  // Beat 3: CCTV VINTAGE_2D_INSERT
  const cctvFrame = evaluateFrameState(shafferCase, Math.round(15.0 * 60), 1.0);
  assert.equal(cctvFrame.beat.tag, 'VINTAGE_2D_INSERT');
  assert.equal(cctvFrame.vintageActive, true);

  // Beat 4 DOC_FOCUS stays bounded (< 1.15 zoom) and preserves >=70px margins for memo_cctv
  const memoCctv = shafferCase.items.find((it) => it.id === 'memo_cctv');
  assert.ok(memoCctv && memoCctv.type === 'memo');
  for (let sec = 21.4; sec <= 30.8; sec += 0.3) {
    const st = evaluateFrameState(shafferCase, Math.round(sec * 60), 1.0);
    assert.ok(st.camera.zoom < 1.15, `DOC_FOCUS zoom too high at ${sec}s: ${st.camera.zoom}`);
    const cardScreenW = memoCctv.width * st.camera.zoom * 1.03;
    assert.ok(cardScreenW <= 940, `DOC_FOCUS card exceeds 70px margin budget: ${cardScreenW}`);
  }

  // Every keyframe segment stays <= 2.2s so no shot lingers static
  for (const beat of shafferCase.beats) {
    if (!beat.cameraKeyframes || beat.cameraKeyframes.length < 2) continue;
    for (let i = 1; i < beat.cameraKeyframes.length; i++) {
      const seg = beat.cameraKeyframes[i].offsetSec - beat.cameraKeyframes[i - 1].offsetSec;
      assert.ok(seg <= 2.21, `${beat.id} segment ${i} exceeds 2.2s: ${seg}`);
    }
  }

  // Dynamic tilt stays within ±2.5°
  for (let sec = 0; sec < 60; sec += 0.7) {
    const st = evaluateFrameState(shafferCase, Math.round(sec * 60), 1.0);
    assert.ok(Math.abs(st.camera.rotDeg) <= 2.5001);
  }
});
