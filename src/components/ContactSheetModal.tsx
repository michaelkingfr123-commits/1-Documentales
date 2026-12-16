import React from 'react';
import { Download, X } from 'lucide-react';

interface ContactSheetModalProps {
  dataUrl: string | null;
  caseTitle: string;
  caseId: string;
  onClose: () => void;
}

export const ContactSheetModal: React.FC<ContactSheetModalProps> = ({
  dataUrl,
  caseTitle,
  caseId,
  onClose,
}) => {
  if (!dataUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Hoja de Contacto QA — ${caseTitle}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col border border-[#263432] bg-[#0e1413] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#1f2b29] px-5 py-3.5">
          <div>
            <h2 className="font-serif text-base font-bold text-[#f2eee3]">
              Hoja de Contacto QA · {caseTitle}
            </h2>
            <p className="text-xs font-mono text-[#8fb3ae]">
              Muestra determinista cada 2 segundos (1080×1920 · 60 FPS)
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={dataUrl}
              download={`${caseId}_qa_contact_sheet.png`}
              className="h-9 inline-flex items-center gap-1.5 rounded bg-[#ebe4d0] px-3.5 text-xs font-semibold text-[#121615] hover:bg-[#f2eee3] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Descargar PNG
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar hoja de contacto"
              className="h-9 w-9 inline-flex items-center justify-center rounded border border-[#273634] text-[#ebe4d0] hover:border-[#49635f]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 bg-[#090d0d] studio-scroll">
          <img
            src={dataUrl}
            alt={`Hoja de Contacto QA de ${caseTitle}`}
            referrerPolicy="no-referrer"
            className="w-full h-auto block border border-[#1f2b29]"
          />
        </div>
      </div>
    </div>
  );
};
