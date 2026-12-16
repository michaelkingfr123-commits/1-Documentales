import React, { useRef, useState } from 'react';
import {
  Camera,
  Download,
  Grid2x2,
  Music,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { ExportProgress } from '../engine/exporter';
import { CaseDefinition, PhotoCardItem } from '../engine/types';

interface StudioControlPanelProps {
  caseData: CaseDefinition;
  activeBeatIndex: number;
  onJumpToBeat: (beatIndex: number) => void;
  boardScale: number;
  onChangeBoardScale: (scale: number) => void;
  showSubtitles: boolean;
  onToggleSubtitles: (checked: boolean) => void;
  useWebSpeech: boolean;
  onToggleWebSpeech: (checked: boolean) => void;
  useSfx: boolean;
  onToggleSfx: (checked: boolean) => void;
  uploadedAudioName: string | null;
  uploadedAudioDuration: number | null;
  onUploadAudio: (file: File) => void;
  onClearAudio: () => void;
  customPhotoNames: Record<string, string>;
  onUploadPhotoForSlot: (itemId: string, file: File) => void;
  onUploadPhotosBatch: (files: File[]) => void;
  onClearCustomPhoto: (itemId: string) => void;
  onExportVideo: () => void;
  onCancelExport: () => void;
  exportProgress: ExportProgress | null;
  onExportContactSheet: () => void;
  statusMessage: string | null;
}

export const StudioControlPanel: React.FC<StudioControlPanelProps> = ({
  caseData,
  activeBeatIndex,
  onJumpToBeat,
  boardScale,
  onChangeBoardScale,
  showSubtitles,
  onToggleSubtitles,
  useWebSpeech,
  onToggleWebSpeech,
  useSfx,
  onToggleSfx,
  uploadedAudioName,
  uploadedAudioDuration,
  onUploadAudio,
  onClearAudio,
  customPhotoNames,
  onUploadPhotoForSlot,
  onUploadPhotosBatch,
  onClearCustomPhoto,
  onExportVideo,
  onCancelExport,
  exportProgress,
  onExportContactSheet,
  statusMessage,
}) => {
  const [showPhotoSlots, setShowPhotoSlots] = useState(false);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const batchPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const photoItems = caseData.items.filter(
    (item): item is PhotoCardItem => item.type === 'photo'
  );
  const isExporting =
    exportProgress !== null &&
    (exportProgress.stage === 'encoding' || exportProgress.stage === 'muxing');

  return (
    <aside
      aria-label="Panel de Estudio"
      className="w-full lg:w-[440px] xl:w-[470px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#1e2928] bg-[#0e1413] flex flex-col min-h-0 overflow-y-auto studio-scroll"
    >
      {/* Case Metadata Header (unboxed quiet typography) */}
      <div className="px-5 py-4 border-b border-[#1d2726]">
        <h2 className="font-serif text-base font-bold text-[#f2eee3] leading-snug">
          {caseData.title}
        </h2>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#8fb3ae] font-mono tabular-nums">
          <span>1080×1920</span>
          <span aria-hidden="true">·</span>
          <span>{caseData.fps} FPS</span>
          <span aria-hidden="true">·</span>
          <span>{caseData.durationSec.toFixed(1)}s</span>
          <span aria-hidden="true">·</span>
          <span>{caseData.beats.length} beats</span>
        </div>
      </div>

      {/* Section 1: Beats & Exact Narration Script (Jump by Beat) */}
      <div className="px-5 py-4 border-b border-[#1d2726]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-[#ebe4d0] tracking-wide">
            Guion y saltos por beat
          </h3>
          <span className="text-[11px] font-mono text-[#7c9c97]">
            Clic para saltar
          </span>
        </div>

        <div className="flex flex-col divide-y divide-[#1a2423]">
          {caseData.beats.map((beat) => {
            const isActive = beat.index === activeBeatIndex;
            return (
              <button
                key={beat.id}
                type="button"
                disabled={isExporting}
                onClick={() => onJumpToBeat(beat.index)}
                className={`w-full text-left py-2.5 px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#ebe4d0] disabled:opacity-50 ${
                  isActive
                    ? 'bg-[#172523] text-[#f2eee3]'
                    : 'hover:bg-[#131d1c] text-[#c7cfc9]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                  <span className={isActive ? 'text-[#c8202a] font-semibold' : 'text-[#8fb3ae]'}>
                    Beat {beat.index} · {beat.tag}
                  </span>
                  <span className="text-[#7c9c97]">
                    {beat.startSec.toFixed(1)}s–{beat.endSec.toFixed(1)}s
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#ebe4d0]/90">
                  “{beat.narration}”
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Board Zoom / Scale Slider */}
      <div className="px-5 py-4 border-b border-[#1d2726]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <label htmlFor="board-scale-slider" className="text-xs font-semibold text-[#ebe4d0]">
            Zoom / Escala Tablero
          </label>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono tabular-nums text-[#f2eee3]">
              {boardScale.toFixed(2)}×
            </span>
            {Math.abs(boardScale - 1) > 0.01 && (
              <button
                type="button"
                onClick={() => onChangeBoardScale(1)}
                aria-label="Restablecer zoom a 1.00x"
                className="text-[11px] text-[#8fb3ae] hover:text-[#f2eee3] underline underline-offset-2"
              >
                1.00×
              </button>
            )}
          </div>
        </div>
        <input
          id="board-scale-slider"
          type="range"
          min={0.8}
          max={1.4}
          step={0.02}
          value={boardScale}
          disabled={isExporting}
          onChange={(e) => onChangeBoardScale(Number(e.target.value))}
          className="studio-slider w-full cursor-pointer"
        />
        <div className="mt-1.5 flex justify-between text-[11px] font-mono tabular-nums text-[#708e89]">
          <span>0.80×</span>
          <span>1.00×</span>
          <span>1.40×</span>
        </div>
      </div>

      {/* Section 3: Optional Custom Photo Upload for Case Cards */}
      <div className="px-5 py-4 border-b border-[#1d2726]">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowPhotoSlots((v) => !v)}
            aria-expanded={showPhotoSlots}
            disabled={isExporting}
            className="h-9 flex-1 inline-flex items-center justify-center gap-2 rounded border border-[#273634] bg-[#141d1c] px-3 text-xs font-medium text-[#ebe4d0] hover:border-[#3d5451] hover:bg-[#192624] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5 text-[#8fb3ae]" aria-hidden="true" />
            Cargar fotos para este caso
          </button>

          <input
            ref={batchPhotoInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files ? Array.from(e.target.files) : [];
              e.target.value = '';
              if (selected.length > 0) {
                onUploadPhotosBatch(selected);
                setShowPhotoSlots(true);
              }
            }}
          />
          {showPhotoSlots && (
            <button
              type="button"
              onClick={() => batchPhotoInputRef.current?.click()}
              disabled={isExporting}
              className="h-9 rounded border border-[#273634] bg-[#141d1c] px-3 text-xs font-medium text-[#8fb3ae] hover:text-[#f2eee3] whitespace-nowrap shrink-0"
            >
              Subir lote
            </button>
          )}
        </div>

        {showPhotoSlots && (
          <div className="mt-3 flex flex-col gap-2.5">
            <p className="text-[11px] text-[#8fb3ae] leading-relaxed">
              Las fotos subidas se revelan automáticamente en blanco y negro de archivo con grano y borde crema.
            </p>
            {photoItems.map((item) => {
              const customName = customPhotoNames[item.id];
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-2 border-t border-[#1c2625]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[#ebe4d0] truncate">
                      {item.exhibit} · {item.captionTitle}
                    </div>
                    <div className="text-[11px] text-[#7c9c97] truncate">
                      {customName ? `Personalizada: ${customName}` : 'Archivo B&N integrado'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label
                      htmlFor={`photo-slot-input-${item.id}`}
                      className="cursor-pointer h-8 inline-flex items-center rounded border border-[#2a3a38] bg-[#141d1c] px-2.5 text-[11px] font-medium text-[#ebe4d0] hover:border-[#49635f] whitespace-nowrap"
                    >
                      Elegir
                      <input
                        id={`photo-slot-input-${item.id}`}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) onUploadPhotoForSlot(item.id, f);
                        }}
                      />
                    </label>
                    {customName && (
                      <button
                        type="button"
                        onClick={() => onClearCustomPhoto(item.id)}
                        aria-label={`Restaurar foto original de ${item.exhibit}`}
                        className="h-8 w-8 inline-flex items-center justify-center rounded border border-[#2a3a38] text-[#8fb3ae] hover:text-[#c8202a]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 4: Audio, Voice & Optional Subtitles */}
      <div className="px-5 py-4 border-b border-[#1d2726] flex flex-col gap-3">
        <h3 className="text-xs font-semibold text-[#ebe4d0] tracking-wide">
          Audio, voz y texto
        </h3>

        <input
          ref={audioInputRef}
          type="file"
          accept="audio/mpeg,audio/wav,audio/mp3,audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadAudio(file);
            e.target.value = '';
          }}
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            disabled={isExporting}
            className="h-9 flex-1 inline-flex items-center justify-center gap-2 rounded border border-[#273634] bg-[#141d1c] px-3 text-xs font-medium text-[#ebe4d0] hover:border-[#3d5451] hover:bg-[#192624] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Music className="h-3.5 w-3.5 text-[#8fb3ae]" aria-hidden="true" />
            Subir voz MP3/WAV (auto-sync)
          </button>

          {uploadedAudioName && (
            <button
              type="button"
              onClick={onClearAudio}
              aria-label="Quitar audio cargado"
              className="h-9 w-9 inline-flex items-center justify-center rounded border border-[#273634] bg-[#141d1c] text-[#8fb3ae] hover:text-[#c8202a]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {uploadedAudioName && uploadedAudioDuration !== null && (
          <p className="text-[11px] font-mono text-[#8fb3ae] truncate">
            Sincronizado: {uploadedAudioName} ({uploadedAudioDuration.toFixed(1)}s + 1.5s cierre)
          </p>
        )}

        <div className="flex flex-col gap-2.5 pt-1">
          <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[#dfd8c6]">
            <input
              type="checkbox"
              checked={useWebSpeech}
              disabled={Boolean(uploadedAudioName) || isExporting}
              onChange={(e) => onToggleWebSpeech(e.target.checked)}
              className="h-4 w-4 accent-[#c8202a] rounded-sm cursor-pointer disabled:opacity-40"
            />
            <span>Voz en español (Web Speech)</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[#dfd8c6]">
            <input
              type="checkbox"
              checked={useSfx}
              disabled={isExporting}
              onChange={(e) => onToggleSfx(e.target.checked)}
              className="h-4 w-4 accent-[#c8202a] rounded-sm cursor-pointer"
            />
            <span>SFX Documental</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[#dfd8c6]">
            <input
              type="checkbox"
              checked={showSubtitles}
              disabled={isExporting}
              onChange={(e) => onToggleSubtitles(e.target.checked)}
              className="h-4 w-4 accent-[#c8202a] rounded-sm cursor-pointer"
            />
            <span>Subtítulos (1 palabra)</span>
          </label>
        </div>
      </div>

      {/* Section 5: Deterministic MP4 Export & QA Contact Sheet */}
      <div className="px-5 py-4 flex flex-col gap-2.5">
        <h3 className="text-xs font-semibold text-[#ebe4d0] tracking-wide mb-0.5">
          Exportación determinista
        </h3>

        {isExporting && exportProgress ? (
          <div className="flex flex-col gap-2 py-2">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#ebe4d0]">
              <span>
                {exportProgress.stage === 'muxing'
                  ? 'Empaquetando MP4…'
                  : `Renderizando F ${exportProgress.currentFrame} / ${exportProgress.totalFrames}`}
              </span>
              <span>{exportProgress.percent}%</span>
            </div>
            <div className="h-1.5 w-full bg-[#1a2423] overflow-hidden">
              <div
                className="h-full bg-[#c8202a] transition-all duration-100"
                style={{ width: `${exportProgress.percent}%` }}
              />
            </div>
            <button
              type="button"
              onClick={onCancelExport}
              className="mt-1 h-8 inline-flex items-center justify-center gap-1.5 rounded border border-[#3a2628] bg-[#1c1314] text-xs font-medium text-[#e8b4b8] hover:bg-[#2a1a1c]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancelar exportación
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onExportVideo}
            className="h-10 w-full inline-flex items-center justify-center gap-2 rounded bg-[#c8202a] px-4 text-xs font-semibold text-[#f2eee3] hover:bg-[#b01b24] transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Exportar Vídeo 1080×1920 (60 FPS)
          </button>
        )}

        <button
          type="button"
          onClick={onExportContactSheet}
          disabled={isExporting}
          className="h-9 w-full inline-flex items-center justify-center gap-2 rounded border border-[#273634] bg-[#141d1c] px-4 text-xs font-medium text-[#ebe4d0] hover:border-[#3d5451] hover:bg-[#192624] transition-colors whitespace-nowrap disabled:opacity-50"
        >
          <Grid2x2 className="h-3.5 w-3.5 text-[#8fb3ae]" aria-hidden="true" />
          Exportar Hoja de Contacto QA
        </button>

        {statusMessage && (
          <p role="status" className="mt-1 text-xs font-mono text-[#8fb3ae] leading-relaxed">
            {statusMessage}
          </p>
        )}
      </div>
    </aside>
  );
};
