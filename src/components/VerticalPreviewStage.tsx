import React from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { CaseDefinition } from '../engine/types';

interface VerticalPreviewStageProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  caseData: CaseDefinition;
  currentFrame: number;
  totalFrames: number;
  isPlaying: boolean;
  activeBeatIndex: number;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeekFrame: (frame: number) => void;
  isExporting: boolean;
}

function formatTimecode(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped - mins * 60;
  const whole = Math.floor(rem);
  const centis = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export const VerticalPreviewStage: React.FC<VerticalPreviewStageProps> = ({
  canvasRef,
  caseData,
  currentFrame,
  totalFrames,
  isPlaying,
  activeBeatIndex,
  onTogglePlay,
  onRestart,
  onSeekFrame,
  isExporting,
}) => {
  const currentSec = currentFrame / caseData.fps;
  const currentBeat = caseData.beats.find((b) => b.index === activeBeatIndex) ?? caseData.beats[0];

  return (
    <section
      aria-label="Vista previa vertical 9:16"
      className="flex-1 min-w-0 flex flex-col items-center justify-between bg-[#080c0c] px-4 py-4 lg:py-5 overflow-hidden"
    >
      {/* Pure 9:16 Vertical Canvas Frame — ZERO studio overlays inside the 9:16 area */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center">
        <div
          className="relative h-full max-h-[calc(100vh-158px)] aspect-[9/16] bg-[#142422] border border-[#243230] shadow-[0_24px_64px_rgba(0,0,0,0.72)] overflow-hidden"
          style={{ maxWidth: 'min(100%, calc((100vh - 158px) * 9 / 16))' }}
        >
          <canvas
            ref={canvasRef}
            width={540}
            height={960}
            data-testid="evidence-board-canvas"
            data-frame={currentFrame}
            data-beat={currentBeat.tag}
            data-playing={isPlaying ? 'true' : 'false'}
            className="block w-full h-full"
          />
        </div>
      </div>

      {/* Clean Transport Bar strictly outside & below the 9:16 canvas */}
      <div className="w-full max-w-[540px] pt-3.5 shrink-0 flex flex-col gap-2">
        {/* Scrubbable timeline with beat markers */}
        <div className="relative flex items-center">
          <input
            type="range"
            aria-label="Línea de tiempo del documental"
            min={0}
            max={Math.max(1, totalFrames - 1)}
            value={currentFrame}
            disabled={isExporting}
            onChange={(e) => onSeekFrame(Number(e.target.value))}
            className="studio-slider w-full cursor-pointer disabled:opacity-50"
          />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-2">
            {caseData.beats.slice(1).map((b) => {
              const pct = (b.startSec / caseData.durationSec) * 100;
              return (
                <span
                  key={b.id}
                  style={{ left: `${pct}%` }}
                  className="absolute top-0 bottom-0 w-px bg-[#8fb3ae]/45"
                />
              );
            })}
          </div>
        </div>

        {/* Play/Pause, Restart, and Tabular Timecode */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={isExporting}
              aria-label={isPlaying ? 'Pausar reproducción' : 'Reproducir documental'}
              className="h-9 inline-flex items-center gap-1.5 rounded bg-[#ebe4d0] px-3.5 text-xs font-semibold text-[#121615] hover:bg-[#f2eee3] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Pausa
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Play
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onRestart}
              disabled={isExporting}
              aria-label="Reiniciar al principio"
              className="h-9 inline-flex items-center gap-1.5 rounded border border-[#273634] bg-[#121a19] px-3 text-xs font-medium text-[#d8d2c2] hover:border-[#3c524f] hover:text-[#f2eee3] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reiniciar
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#8fb3ae] whitespace-nowrap shrink-0">
            <span className="text-[#ebe4d0]">
              {formatTimecode(currentSec)} / {formatTimecode(caseData.durationSec)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              F {String(currentFrame).padStart(4, '0')} / {totalFrames}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
