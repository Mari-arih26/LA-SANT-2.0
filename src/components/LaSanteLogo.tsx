import React from 'react';

interface LaSanteLogoProps {
  compact?: boolean;
  inverted?: boolean;
  height?: number;
  showSubtitle?: boolean;
}

/**
 * Logotipo corporativo de Laboratorios La Santé C.A.
 * - Modo completo sobre fondos claros: usa la imagen oficial PNG transparente sin cajas.
 * - Modo invertido sobre fondos oscuros: wordmark limpio en blanco con la hoja verde oficial (#76B82A).
 * - Modo compacto (sidebar colapsado): isotipo vectorial LS con hoja verde corporativa.
 */
export default function LaSanteLogo({
  compact = false,
  inverted = false,
  height = 28,
  showSubtitle = true,
}: LaSanteLogoProps) {
  if (compact) {
    return (
      <div
        className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-transform duration-150 ${
          inverted
            ? 'border-white/20 bg-white/10 text-white'
            : 'border-blue-200/80 bg-[#EFF6FF] text-[#001B71]'
        }`}
        title="Laboratorios La Santé C.A."
        aria-label="Laboratorios La Santé"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 28 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <text
            x="2.5"
            y="21"
            fill={inverted ? '#FFFFFF' : '#001B71'}
            fontFamily="'Plus Jakarta Sans', 'Inter', sans-serif"
            fontWeight="800"
            fontSize="14.5"
            letterSpacing="-0.8"
          >
            LS
          </text>
          {/* Hoja / tilde verde oficial de Laboratorios La Santé */}
          <path
            d="M19.2 8.2C19.8 5.2 22.3 3.2 25.1 2.9C25.3 5.7 23.4 8.3 20.4 9.1C19.7 9.3 19.1 8.8 19.2 8.2Z"
            fill="#76B82A"
          />
        </svg>
      </div>
    );
  }

  if (inverted) {
    return (
      <div className="inline-flex flex-col items-start gap-1">
        <div className="inline-flex items-center select-none">
          <svg
            height={height + 6}
            viewBox="0 0 165 44"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Laboratorios La Santé"
            className="block w-auto"
          >
            <text
              x="0"
              y="36"
              fill="#FFFFFF"
              fontFamily="'Plus Jakarta Sans', 'Inter', sans-serif"
              fontWeight="800"
              fontSize="31"
              letterSpacing="-0.6"
            >
              La Sante
            </text>
            {/* Hoja / tilde verde oficial posicionada exactamente sobre la letra 'e' */}
            <path
              d="M119.5 14.5C120.8 9.0 125.4 5.2 130.6 4.4C131.0 9.6 127.3 14.6 121.8 16.0C120.4 16.3 119.2 15.6 119.5 14.5Z"
              fill="#76B82A"
            />
          </svg>
        </div>
        {showSubtitle && (
          <span className="whitespace-nowrap text-[11.5px] font-medium tracking-wide text-blue-200/80">
            Gestión Humana · SGI
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-start gap-0.5">
      <div className="inline-flex items-center">
        <img
          src="/logo-la-sante.png"
          alt="Laboratorios La Santé"
          style={{ height }}
          className="block w-auto object-contain select-none"
        />
      </div>
      {showSubtitle && (
        <span className="whitespace-nowrap text-[11px] font-medium tracking-wide text-slate-500">
          Gestión Humana · SGI
        </span>
      )}
    </div>
  );
}
