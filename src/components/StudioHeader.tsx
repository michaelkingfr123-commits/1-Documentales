import React, { useRef } from 'react';
import { Download, FolderOpen } from 'lucide-react';
import { CaseDefinition } from '../engine/types';

interface StudioHeaderProps {
  cases: CaseDefinition[];
  activeCaseId: string;
  onSelectCase: (caseId: string) => void;
  onImportCaseJson: (file: File) => void;
  onExportVideo: () => void;
  isExporting: boolean;
}

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  cases,
  activeCaseId,
  onSelectCase,
  onImportCaseJson,
  onExportVideo,
  isExporting,
}) => {
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className="h-14 shrink-0 border-b border-[#1e2928] bg-[#0e1413] px-5 flex items-center justify-between gap-8">
      {/* Zone 1: Single-element Studio wordmark */}
      <h1 className="font-serif text-lg font-bold tracking-tight text-[#f2eee3] whitespace-nowrap shrink-0">
        Evidence Board Studio
      </h1>

      {/* Zone 2: Case selector & modular JSON import */}
      <div className="flex items-center gap-3 min-w-0">
        <label htmlFor="case-selector" className="text-xs font-medium text-[#8fb3ae] whitespace-nowrap shrink-0">
          Caso
        </label>
        <select
          id="case-selector"
          aria-label="Seleccionar caso documental"
          value={activeCaseId}
          onChange={(e) => onSelectCase(e.target.value)}
          disabled={isExporting}
          className="h-9 max-w-[300px] truncate rounded border border-[#273634] bg-[#141d1c] px-3 text-xs font-mono text-[#ebe4d0] focus:border-[#c8202a] focus:outline-none disabled:opacity-50"
        >
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              {c.filename} — {c.title}
            </option>
          ))}
        </select>

        <input
          ref={jsonInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportCaseJson(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => jsonInputRef.current?.click()}
          disabled={isExporting}
          className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded border border-[#273634] bg-[#141d1c] px-3 text-xs font-medium text-[#c9d4d2] hover:border-[#3d5451] hover:text-[#f2eee3] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Cargar JSON
        </button>
      </div>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onExportVideo}
          disabled={isExporting}
          className="h-9 inline-flex items-center gap-2 rounded bg-[#c8202a] px-4 text-xs font-semibold text-[#f2eee3] hover:bg-[#b01b24] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ebe4d0]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {isExporting ? 'Exportando MP4…' : 'Exportar MP4 9:16'}
        </button>
      </div>
    </header>
  );
};
