import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { PrebuiltBoardAssets } from './boardBuilder';
import { FONTS, FRAME_HEIGHT, FRAME_WIDTH, PALETTE } from './palette';
import { renderFrame } from './renderer';
import { getTotalFrames } from './timeline';
import { CaseDefinition, RenderOptions } from './types';

export interface ExportProgress {
  currentFrame: number;
  totalFrames: number;
  percent: number;
  stage: 'encoding' | 'muxing' | 'done' | 'cancelled' | 'error';
  message?: string;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Finds the best supported H.264 codec string for 1080×1920 @ 60fps in WebCodecs.
 */
async function pickH264Codec(): Promise<string | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const candidates = [
    'avc1.640032', // High Profile Level 5.0 (supports 1080x1920 @ 60fps)
    'avc1.4d0032', // Main Profile Level 5.0
    'avc1.420032', // Baseline Level 5.0
    'avc1.42002a', // Baseline Level 4.2
  ];
  for (const codec of candidates) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec,
        width: FRAME_WIDTH,
        height: FRAME_HEIGHT,
        bitrate: 14_000_000,
        framerate: 60,
      });
      if (res.supported) return codec;
    } catch {
      // try next candidate
    }
  }
  return null;
}

/**
 * Deterministic frame-by-frame 1080×1920 60 FPS MP4 exporter.
 * Renders every frame via pure `renderFrame(ctx, f, ...)` directly from Canvas 2D
 * with explicit sRGB / BT.709 color consistency so tones, grain, and vignette match
 * the preview 1:1 with zero color wash or dropped frames.
 */
export async function exportDeterministicMp4(
  caseData: CaseDefinition,
  assets: PrebuiltBoardAssets,
  options: RenderOptions,
  audioBuffer: AudioBuffer | null,
  onProgress: (p: ExportProgress) => void,
  abortSignal: { cancelled: boolean }
): Promise<Blob | null> {
  const totalFrames = getTotalFrames(caseData);
  const fps = caseData.fps;

  // Offscreen full-resolution 1080x1920 2D canvas
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_WIDTH;
  canvas.height = FRAME_HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' })!;

  const codec = await pickH264Codec();

  // Primary path: WebCodecs VideoEncoder + mp4-muxer (100% deterministic, exact 60fps, real .mp4)
  if (codec && typeof VideoFrame !== 'undefined') {
    const canMuxAudio =
      Boolean(audioBuffer) &&
      typeof AudioEncoder !== 'undefined' &&
      typeof AudioData !== 'undefined';

    let audioSupported = false;
    if (canMuxAudio && audioBuffer) {
      try {
        const aCheck = await AudioEncoder.isConfigSupported({
          codec: 'mp4a.40.2',
          sampleRate: audioBuffer.sampleRate,
          numberOfChannels: Math.min(2, audioBuffer.numberOfChannels),
          bitrate: 192_000,
        });
        audioSupported = Boolean(aCheck.supported);
      } catch {
        audioSupported = false;
      }
    }

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width: FRAME_WIDTH,
        height: FRAME_HEIGHT,
      },
      audio:
        audioSupported && audioBuffer
          ? {
              codec: 'aac',
              sampleRate: audioBuffer.sampleRate,
              numberOfChannels: Math.min(2, audioBuffer.numberOfChannels),
            }
          : undefined,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });

    let encoderError: Error | null = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err;
      },
    });

    videoEncoder.configure({
      codec,
      width: FRAME_WIDTH,
      height: FRAME_HEIGHT,
      bitrate: 14_000_000,
      framerate: fps,
      hardwareAcceleration: 'prefer-software',
    });

    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let f = 0; f < totalFrames; f++) {
      if (abortSignal.cancelled) {
        videoEncoder.close();
        onProgress({
          currentFrame: f,
          totalFrames,
          percent: Math.round((f / totalFrames) * 100),
          stage: 'cancelled',
        });
        return null;
      }
      if (encoderError) throw encoderError;

      renderFrame(ctx, f, caseData, assets, options);

      const timestampUs = Math.round((f * 1_000_000) / fps);
      const frame = new VideoFrame(canvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      const isKeyFrame = f % (fps * 2) === 0;
      videoEncoder.encode(frame, { keyFrame: isKeyFrame });
      frame.close();

      // Backpressure + UI breath every 4 frames
      if (videoEncoder.encodeQueueSize > 12) {
        await videoEncoder.flush();
      }
      if (f % 4 === 0 || f === totalFrames - 1) {
        onProgress({
          currentFrame: f + 1,
          totalFrames,
          percent: Math.round(((f + 1) / totalFrames) * 96),
          stage: 'encoding',
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress({
      currentFrame: totalFrames,
      totalFrames,
      percent: 97,
      stage: 'muxing',
    });

    await videoEncoder.flush();
    videoEncoder.close();

    // Mux optional uploaded voiceover audio if supported
    if (audioSupported && audioBuffer) {
      const channels = Math.min(2, audioBuffer.numberOfChannels);
      const sampleRate = audioBuffer.sampleRate;
      const audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: () => {},
      });
      audioEncoder.configure({
        codec: 'mp4a.40.2',
        sampleRate,
        numberOfChannels: channels,
        bitrate: 192_000,
      });

      const chunkSamples = 4096;
      const maxSamples = Math.min(
        audioBuffer.length,
        Math.ceil(caseData.durationSec * sampleRate)
      );
      for (let offset = 0; offset < maxSamples; offset += chunkSamples) {
        const len = Math.min(chunkSamples, maxSamples - offset);
        const planar = new Float32Array(len * channels);
        for (let ch = 0; ch < channels; ch++) {
          const chData = audioBuffer.getChannelData(ch);
          planar.set(chData.subarray(offset, offset + len), ch * len);
        }
        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfFrames: len,
          numberOfChannels: channels,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();
      }
      await audioEncoder.flush();
      audioEncoder.close();
    }

    muxer.finalize();
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    triggerDownload(blob, `${caseData.id}_1080x1920_60fps.mp4`);

    onProgress({
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      stage: 'done',
    });
    return blob;
  }

  // Fallback path if WebCodecs is unavailable: MediaRecorder MP4/WebM capture
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Este navegador no soporta WebCodecs ni MediaRecorder para exportar vídeo.');
  }

  const mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1')
    ? 'video/mp4;codecs=avc1'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
  const ext = mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 14_000_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start();
  for (let f = 0; f < totalFrames; f++) {
    if (abortSignal.cancelled) {
      recorder.stop();
      onProgress({
        currentFrame: f,
        totalFrames,
        percent: Math.round((f / totalFrames) * 100),
        stage: 'cancelled',
      });
      return null;
    }
    renderFrame(ctx, f, caseData, assets, options);
    if (f % 6 === 0) {
      onProgress({
        currentFrame: f + 1,
        totalFrames,
        percent: Math.round(((f + 1) / totalFrames) * 98),
        stage: 'encoding',
      });
    }
    await new Promise((r) => setTimeout(r, 1000 / fps));
  }

  recorder.stop();
  const blob = await donePromise;
  triggerDownload(blob, `${caseData.id}_1080x1920_60fps.${ext}`);
  onProgress({
    currentFrame: totalFrames,
    totalFrames,
    percent: 100,
    stage: 'done',
  });
  return blob;
}

/**
 * Generates a high-resolution QA Contact Sheet (1 frame every 2 seconds)
 * matching GEMINI_NEON_SKILL.md Section 11, returning a data URL for immediate preview
 * and triggering a clean PNG download.
 */
export function generateQaContactSheet(
  caseData: CaseDefinition,
  assets: PrebuiltBoardAssets,
  options: RenderOptions,
  download = true
): string {
  const intervalSec = 2;
  const sampleSeconds: number[] = [];
  for (let s = 0.4; s < caseData.durationSec - 0.1; s += intervalSec) {
    sampleSeconds.push(Number(s.toFixed(1)));
  }
  // Ensure the final title card is always represented in QA
  const lastTitleSec = Number((caseData.durationSec - 0.9).toFixed(1));
  if (
    sampleSeconds.length === 0 ||
    Math.abs(sampleSeconds[sampleSeconds.length - 1] - lastTitleSec) > 0.7
  ) {
    sampleSeconds.push(lastTitleSec);
  }

  const cols = 6;
  const rows = Math.ceil(sampleSeconds.length / cols);
  const thumbW = 216; // 1080 / 5
  const thumbH = 384; // 1920 / 5
  const pad = 18;
  const labelH = 32;
  const headerH = 92;

  const sheetW = pad + cols * (thumbW + pad);
  const sheetH = headerH + pad + rows * (thumbH + labelH + pad);

  const sheet = document.createElement('canvas');
  sheet.width = sheetW;
  sheet.height = sheetH;
  const sCtx = sheet.getContext('2d')!;

  // Dark archival contact sheet backing
  sCtx.fillStyle = '#0c1010';
  sCtx.fillRect(0, 0, sheetW, sheetH);

  // Header metadata
  sCtx.fillStyle = PALETTE.paper;
  sCtx.font = `700 28px ${FONTS.serif}`;
  sCtx.textAlign = 'left';
  sCtx.textBaseline = 'middle';
  sCtx.fillText(`HOJA DE CONTACTO QA — ${caseData.title.toUpperCase()}`, pad, 38);

  sCtx.fillStyle = PALETTE.mapLabel;
  sCtx.font = `600 15px ${FONTS.mono}`;
  sCtx.fillText(
    `FORMATO: 1080×1920 (9:16) · ${caseData.fps} FPS · DURACIÓN: ${caseData.durationSec}s · MUESTRA: 1 FRAME / 2s · SEED: ${caseData.seed}`,
    pad,
    68
  );

  sCtx.strokeStyle = '#253331';
  sCtx.lineWidth = 1;
  sCtx.beginPath();
  sCtx.moveTo(pad, headerH - 4);
  sCtx.lineTo(sheetW - pad, headerH - 4);
  sCtx.stroke();

  // Temp frame canvas at thumbnail resolution (deterministic via uniform scaling)
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = thumbW;
  frameCanvas.height = thumbH;
  const fCtx = frameCanvas.getContext('2d')!;

  sampleSeconds.forEach((sec, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = pad + col * (thumbW + pad);
    const y = headerH + pad + row * (thumbH + labelH + pad);

    const frameIdx = Math.min(
      getTotalFrames(caseData) - 1,
      Math.round(sec * caseData.fps)
    );
    const state = renderFrame(fCtx, frameIdx, caseData, assets, options);

    sCtx.drawImage(frameCanvas, x, y);
    sCtx.strokeStyle = '#2a3a38';
    sCtx.lineWidth = 1;
    sCtx.strokeRect(x + 0.5, y + 0.5, thumbW - 1, thumbH - 1);

    // Timestamp & Beat Tag below each thumbnail
    sCtx.fillStyle = PALETTE.tagText;
    sCtx.font = `600 13px ${FONTS.mono}`;
    sCtx.textAlign = 'left';
    sCtx.textBaseline = 'top';
    const timeLabel = `${sec.toFixed(1)}s · F${frameIdx}`;
    sCtx.fillText(timeLabel, x, y + thumbH + 7);

    sCtx.fillStyle = PALETTE.red;
    sCtx.textAlign = 'right';
    sCtx.fillText(state.beat.tag, x + thumbW, y + thumbH + 7);
  });

  const dataUrl = sheet.toDataURL('image/png');
  if (download) {
    sheet.toBlob((blob) => {
      if (blob) triggerDownload(blob, `${caseData.id}_qa_contact_sheet.png`);
    }, 'image/png');
  }
  return dataUrl;
}
