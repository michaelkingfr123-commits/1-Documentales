import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BUILTIN_CASES, validateCaseJson } from './cases';
import { ContactSheetModal } from './components/ContactSheetModal';
import { StudioControlPanel } from './components/StudioControlPanel';
import { StudioHeader } from './components/StudioHeader';
import { VerticalPreviewStage } from './components/VerticalPreviewStage';
import { buildMissingPosterArt, processUploadedPhoto } from './engine/archivalArt';
import {
  audioEngine,
  decodeAudioFile,
  speakSpanishBeat,
  stopSpanishSpeech,
} from './engine/audio';
import { buildBoardAssets, PrebuiltBoardAssets } from './engine/boardBuilder';
import {
  exportDeterministicMp4,
  ExportProgress,
  generateQaContactSheet,
} from './engine/exporter';
import { renderFrame } from './engine/renderer';
import { findBeatAtTime, getTotalFrames, remapCaseToDuration } from './engine/timeline';
import { CaseDefinition, PhotoCardItem } from './engine/types';

export function App() {
  const [cases, setCases] = useState<CaseDefinition[]>(BUILTIN_CASES);
  const [activeCaseId, setActiveCaseId] = useState<string>(BUILTIN_CASES[0].id);

  // Audio upload + auto-sync state
  const [uploadedAudio, setUploadedAudio] = useState<{
    name: string;
    durationSec: number;
    buffer: AudioBuffer;
    url: string;
  } | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  // Studio controls (strictly matching defaults requested by user)
  const [boardScale, setBoardScale] = useState<number>(1.0);
  const [showSubtitles, setShowSubtitles] = useState<boolean>(false); // OFF by default
  const [useWebSpeech, setUseWebSpeech] = useState<boolean>(false);
  const [useSfx, setUseSfx] = useState<boolean>(false); // OFF by default

  // Custom uploaded archival photos per case/item
  const [customPhotos, setCustomPhotos] = useState<Record<string, HTMLCanvasElement>>({});
  const [customPhotoNames, setCustomPhotoNames] = useState<Record<string, string>>({});

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentFrame, setCurrentFrame] = useState<number>(90); // Start on crisp settled YEAR_CARD (1.5s)
  const [fontsLoaded, setFontsLoaded] = useState<boolean>(false);

  // Export & QA states
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [qaSheetUrl, setQaSheetUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const abortExportRef = useRef<{ cancelled: boolean }>({ cancelled: false });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number>(currentFrame);
  frameRef.current = currentFrame;

  const baseCase = useMemo(
    () => cases.find((c) => c.id === activeCaseId) ?? cases[0],
    [cases, activeCaseId]
  );

  // Active case automatically remaps timeline beats & events when MP3/WAV is uploaded
  const activeCase = useMemo(() => {
    if (!uploadedAudio) return baseCase;
    return remapCaseToDuration(baseCase, uploadedAudio.durationSec);
  }, [baseCase, uploadedAudio]);

  const totalFrames = useMemo(() => getTotalFrames(activeCase), [activeCase]);

  // Pre-render continuous 4320x7680 evidence board & archival photos once per case
  const boardAssets = useMemo<PrebuiltBoardAssets>(() => {
    return buildBoardAssets(activeCase);
  }, [activeCase]);

  const renderOptions = useMemo(
    () => ({
      boardScale,
      showSubtitles,
      customPhotos,
    }),
    [boardScale, showSubtitles, customPhotos]
  );

  // Wait for Google Fonts (Source Serif 4 + IBM Plex Mono + Barlow Condensed) so Canvas text never flashes fallback fonts
  useEffect(() => {
    let active = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontsLoaded(true);
      });
    } else {
      setFontsLoaded(true);
    }
    return () => {
      active = false;
    };
  }, []);

  // Deterministic frame paint whenever frame, scale, case, photos, or fonts change
  const paintFrame = useCallback(
    (f: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;
      renderFrame(ctx, f, activeCase, boardAssets, renderOptions);
    },
    [activeCase, boardAssets, renderOptions]
  );

  useEffect(() => {
    paintFrame(currentFrame);
  }, [paintFrame, currentFrame, fontsLoaded]);

  // Trigger subtle SFX & Web Speech when crossing events/beats during active playback
  const lastSpokenBeatRef = useRef<number>(-1);
  const prevPlaySecRef = useRef<number>(currentFrame / activeCase.fps);

  const triggerRealtimeAudioCues = useCallback(
    (prevSec: number, nextSec: number) => {
      if (nextSec < prevSec) return;

      // Spanish Web Speech per beat (only when no custom MP3/WAV is loaded)
      if (useWebSpeech && !uploadedAudio) {
        const beat = findBeatAtTime(activeCase, nextSec);
        if (beat.index !== lastSpokenBeatRef.current) {
          lastSpokenBeatRef.current = beat.index;
          speakSpanishBeat(beat.narration);
        }
      }

      // Optional subtle Documentary SFX (strictly OFF by default)
      if (useSfx) {
        for (const ev of activeCase.events) {
          if (ev.t > prevSec && ev.t <= nextSec) {
            if (ev.do === 'pin') audioEngine.playSfx('pin');
            else if (ev.do === 'reveal_photo' || ev.do === 'reveal_memo') audioEngine.playSfx('paper');
            else if (ev.do === 'tag') audioEngine.playSfx('type');
            else if (ev.do === 'underline' || ev.do === 'circle' || ev.do === 'map_circle') audioEngine.playSfx('marker');
            else if (ev.do === 'stamp') audioEngine.playSfx('stamp');
          }
        }
        for (const b of activeCase.beats) {
          if (b.startSec > prevSec && b.startSec <= nextSec) {
            if (b.cameraTransition === 'whip') audioEngine.playSfx('whoosh');
          }
          if (b.thesis) {
            const glitchAt = b.startSec + b.thesis.glitchStartOffset;
            if (glitchAt > prevSec && glitchAt <= nextSec) {
              audioEngine.playSfx('boom');
            }
            const pinAt = b.startSec + b.thesis.closingPinOffset;
            if (pinAt > prevSec && pinAt <= nextSec) {
              audioEngine.playSfx('pin');
            }
          }
        }
      }
    },
    [activeCase, uploadedAudio, useSfx, useWebSpeech]
  );

  // Smooth 60 FPS playback loop synchronized to uploaded MP3/WAV or deterministic performance clock
  useEffect(() => {
    if (!isPlaying) {
      stopSpanishSpeech();
      if (audioElRef.current) audioElRef.current.pause();
      return;
    }

    const startTimeMs = performance.now();
    const startFrameAtPlay = frameRef.current >= totalFrames - 1 ? 0 : frameRef.current;
    prevPlaySecRef.current = startFrameAtPlay / activeCase.fps;
    lastSpokenBeatRef.current = -1;

    // Speak current beat immediately on Play if Web Speech is enabled
    if (useWebSpeech && !uploadedAudio) {
      const b = findBeatAtTime(activeCase, prevPlaySecRef.current);
      lastSpokenBeatRef.current = b.index;
      speakSpanishBeat(b.narration);
    }

    if (uploadedAudio && audioElRef.current) {
      audioElRef.current.currentTime = Math.min(
        uploadedAudio.durationSec,
        startFrameAtPlay / activeCase.fps
      );
      audioElRef.current.play().catch(() => {});
    }

    let rafId = 0;
    const tick = (nowMs: number) => {
      let nextFrame: number;
      if (uploadedAudio && audioElRef.current && !audioElRef.current.ended) {
        nextFrame = Math.floor(audioElRef.current.currentTime * activeCase.fps);
      } else {
        const elapsedSec = (nowMs - startTimeMs) / 1000;
        nextFrame = Math.floor(startFrameAtPlay + elapsedSec * activeCase.fps);
      }

      if (nextFrame >= totalFrames - 1) {
        setCurrentFrame(totalFrames - 1);
        setIsPlaying(false);
        return;
      }

      const nextSec = nextFrame / activeCase.fps;
      triggerRealtimeAudioCues(prevPlaySecRef.current, nextSec);
      prevPlaySecRef.current = nextSec;

      setCurrentFrame(nextFrame);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      stopSpanishSpeech();
      if (audioElRef.current) audioElRef.current.pause();
    };
  }, [isPlaying, activeCase, totalFrames, uploadedAudio, triggerRealtimeAudioCues, useWebSpeech]);

  // Keyboard shortcuts (Space play/pause, Left/Right step, R restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentFrame((f) => Math.min(totalFrames - 1, f + 15));
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentFrame((f) => Math.max(0, f - 15));
      } else if (e.key === 'r' || e.key === 'R') {
        setIsPlaying(false);
        setCurrentFrame(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [totalFrames]);

  const activeBeat = useMemo(
    () => findBeatAtTime(activeCase, currentFrame / activeCase.fps),
    [activeCase, currentFrame]
  );

  const handleSelectCase = (caseId: string) => {
    setIsPlaying(false);
    setActiveCaseId(caseId);
    setCurrentFrame(90);
    setStatusMessage(null);
  };

  const handleImportCaseJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = validateCaseJson(JSON.parse(text));
      setCases((prev) => {
        const exists = prev.some((c) => c.id === parsed.id);
        return exists ? prev.map((c) => (c.id === parsed.id ? parsed : c)) : [...prev, parsed];
      });
      setIsPlaying(false);
      setActiveCaseId(parsed.id);
      setCurrentFrame(0);
      setStatusMessage(`Caso cargado: ${parsed.title}`);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'No se pudo leer el archivo JSON.'
      );
    }
  };

  const handleJumpToBeat = (beatIndex: number) => {
    const target = activeCase.beats.find((b) => b.index === beatIndex);
    if (!target) return;
    // Land slightly inside the beat so key beat elements (cards/intertitle/stamp/thesis) are immediately visible when scrubbing
    let offsetSec = 0.6;
    if (target.tag === 'YEAR_CARD') offsetSec = target.overBoardSilhouette?.enabled ? 1.85 : 1.4;
    else if (target.tag === 'CONNECT') offsetSec = 6.2;
    else if (target.tag === 'REVEAL_PHOTO') offsetSec = 2.4;
    else if (target.tag === 'DOC_FOCUS') offsetSec = (target.endSec - target.startSec) * 0.86;
    else if (target.tag === 'VINTAGE_2D_INSERT') offsetSec = 5.4;
    else if (target.tag === 'INTERTITLE') offsetSec = 1.4;
    else if (target.tag === 'NETWORK_REVEAL') offsetSec = 2.6;

    const targetFrame = Math.min(
      totalFrames - 1,
      Math.round((target.startSec + offsetSec) * activeCase.fps)
    );
    setIsPlaying(false);
    setCurrentFrame(targetFrame);
    if (uploadedAudio && audioElRef.current) {
      audioElRef.current.currentTime = targetFrame / activeCase.fps;
    }
  };

  const handleSeekFrame = (frame: number) => {
    setIsPlaying(false);
    setCurrentFrame(frame);
    if (uploadedAudio && audioElRef.current) {
      audioElRef.current.currentTime = frame / activeCase.fps;
    }
  };

  const handleRestart = () => {
    setIsPlaying(false);
    setCurrentFrame(0);
    if (audioElRef.current) audioElRef.current.currentTime = 0;
  };

  const handleUploadAudio = async (file: File) => {
    try {
      setIsPlaying(false);
      const decoded = await decodeAudioFile(file);
      if (uploadedAudio) URL.revokeObjectURL(uploadedAudio.url);
      setUploadedAudio({
        name: file.name,
        durationSec: decoded.durationSec,
        buffer: decoded.buffer,
        url: decoded.url,
      });
      setUseWebSpeech(false);
      setCurrentFrame(0);
      setStatusMessage(
        `Audio sincronizado: ${file.name} (${decoded.durationSec.toFixed(1)}s). Beats reajustados automáticamente.`
      );
    } catch {
      setStatusMessage('No se pudo decodificar el archivo de audio MP3/WAV.');
    }
  };

  const handleClearAudio = () => {
    setIsPlaying(false);
    if (uploadedAudio) URL.revokeObjectURL(uploadedAudio.url);
    setUploadedAudio(null);
    setCurrentFrame(0);
    setStatusMessage('Audio eliminado. Duración original restaurada.');
  };

  const loadPhotoIntoSlot = (itemId: string, file: File) => {
    const slotItem = activeCase.items.find(
      (i): i is PhotoCardItem => i.type === 'photo' && i.id === itemId
    );
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const processed = slotItem?.missingPoster
        ? buildMissingPosterArt(
            slotItem.missingPoster,
            640,
            440,
            `${itemId}_${file.name}`,
            img
          )
        : processUploadedPhoto(img, 640, 440, `${itemId}_${file.name}`);
      URL.revokeObjectURL(url);
      setCustomPhotos((prev) => ({ ...prev, [itemId]: processed }));
      setCustomPhotoNames((prev) => ({ ...prev, [itemId]: file.name }));
      setStatusMessage(`Foto revelada en B&N para ${slotItem?.exhibit ?? itemId}.`);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatusMessage(`No se pudo cargar la imagen ${file.name}.`);
    };
    img.src = url;
  };

  const handleUploadPhotosBatch = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    const photoSlots = activeCase.items.filter(
      (i): i is PhotoCardItem => i.type === 'photo'
    );
    const unfilledSlots = photoSlots.filter((slot) => !customPhotoNames[slot.id]);
    const targetSlots =
      fileArray.length < photoSlots.length && unfilledSlots.length >= fileArray.length
        ? unfilledSlots
        : photoSlots;

    fileArray.slice(0, targetSlots.length).forEach((file, idx) => {
      loadPhotoIntoSlot(targetSlots[idx].id, file);
    });
  };

  const handleClearCustomPhoto = (itemId: string) => {
    setCustomPhotos((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setCustomPhotoNames((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  };

  const handleExportVideo = async () => {
    setIsPlaying(false);
    abortExportRef.current = { cancelled: false };
    setStatusMessage(null);
    setExportProgress({
      currentFrame: 0,
      totalFrames,
      percent: 0,
      stage: 'encoding',
    });

    try {
      const blob = await exportDeterministicMp4(
        activeCase,
        boardAssets,
        renderOptions,
        uploadedAudio?.buffer ?? null,
        (p) => setExportProgress(p),
        abortExportRef.current
      );
      if (blob) {
        const mb = (blob.size / (1024 * 1024)).toFixed(1);
        setStatusMessage(`MP4 determinista exportado: ${mb} MB (1080×1920, 60 FPS).`);
      } else {
        setStatusMessage('Exportación cancelada.');
      }
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Error durante la exportación de vídeo.'
      );
    } finally {
      setTimeout(() => setExportProgress(null), 900);
    }
  };

  const handleCancelExport = () => {
    abortExportRef.current.cancelled = true;
  };

  const handleExportContactSheet = () => {
    setIsPlaying(false);
    const dataUrl = generateQaContactSheet(activeCase, boardAssets, renderOptions, true);
    setQaSheetUrl(dataUrl);
    setStatusMessage('Hoja de Contacto QA generada (1 frame cada 2 segundos).');
  };

  const isExporting =
    exportProgress !== null &&
    (exportProgress.stage === 'encoding' || exportProgress.stage === 'muxing');

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0b0f0f] text-[#ebe4d0] overflow-hidden">
      <StudioHeader
        cases={cases}
        activeCaseId={activeCase.id}
        onSelectCase={handleSelectCase}
        onImportCaseJson={handleImportCaseJson}
        onExportVideo={handleExportVideo}
        isExporting={isExporting}
      />

      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <VerticalPreviewStage
          canvasRef={canvasRef}
          caseData={activeCase}
          currentFrame={currentFrame}
          totalFrames={totalFrames}
          isPlaying={isPlaying}
          activeBeatIndex={activeBeat.index}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onRestart={handleRestart}
          onSeekFrame={handleSeekFrame}
          isExporting={isExporting}
        />

        <StudioControlPanel
          caseData={activeCase}
          activeBeatIndex={activeBeat.index}
          onJumpToBeat={handleJumpToBeat}
          boardScale={boardScale}
          onChangeBoardScale={setBoardScale}
          showSubtitles={showSubtitles}
          onToggleSubtitles={setShowSubtitles}
          useWebSpeech={useWebSpeech}
          onToggleWebSpeech={setUseWebSpeech}
          useSfx={useSfx}
          onToggleSfx={setUseSfx}
          uploadedAudioName={uploadedAudio?.name ?? null}
          uploadedAudioDuration={uploadedAudio?.durationSec ?? null}
          onUploadAudio={handleUploadAudio}
          onClearAudio={handleClearAudio}
          customPhotoNames={customPhotoNames}
          onUploadPhotoForSlot={loadPhotoIntoSlot}
          onUploadPhotosBatch={handleUploadPhotosBatch}
          onClearCustomPhoto={handleClearCustomPhoto}
          onExportVideo={handleExportVideo}
          onCancelExport={handleCancelExport}
          exportProgress={exportProgress}
          onExportContactSheet={handleExportContactSheet}
          statusMessage={statusMessage}
        />
      </main>

      {/* Hidden audio playback element locked to timeline when MP3/WAV is uploaded */}
      {uploadedAudio && (
        <audio ref={audioElRef} src={uploadedAudio.url} preload="auto" className="hidden" />
      )}

      <ContactSheetModal
        dataUrl={qaSheetUrl}
        caseTitle={activeCase.title}
        caseId={activeCase.id}
        onClose={() => setQaSheetUrl(null)}
      />
    </div>
  );
}

export default App;
