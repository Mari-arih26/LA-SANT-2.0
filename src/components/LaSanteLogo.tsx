import React from 'react';

interface LaSanteLogoProps {
  compact?: boolean;
  inverted?: boolean;
  height?: number;
  showSubtitle?: boolean;
}

export default function LaSanteLogo({
  compact = false,
  inverted = false,
  height = 28,
  showSubtitle = true,
}: LaSanteLogoProps) {
  if (compact) {
    return (
      <div
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DBEAFE] font-extrabold text-[13px] tracking-tighter text-[#1E3A8A] ${
          inverted ? 'bg-white' : 'bg-[#EFF6FF]'
        }`}
        title="Laboratorios La Santé C.A."
      >
        LS
        <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#059669]" />
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <div
        className={
          inverted
            ? 'inline-flex items-center rounded-lg bg-white px-3 py-1.5 shadow-xs'
            : 'inline-flex items-center'
        }
      >
        <img
          src="/logo-la-sante.png"
          alt="Laboratorios La Santé"
          style={{ height }}
          className="block w-auto object-contain"
        />
      </div>
      {showSubtitle && (
        <span
          className={`whitespace-nowrap text-[10.5px] font-semibold tracking-wide ${
            inverted ? 'text-white/80' : 'text-slate-600'
          }`}
        >
          Gestión Humana · SGI
        </span>
      )}
    </div>
  );
}
