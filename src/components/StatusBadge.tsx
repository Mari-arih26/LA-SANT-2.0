import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  FilePlus2,
  Archive,
  ShieldAlert,
  RefreshCw,
  Sparkles,
} from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const s = (status || '').toLowerCase();
  const base =
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap';

  // Verde esmeralda clínico (5–10% tint): vigentes, firmadas, validadas, aprobadas, conformes
  if (
    s.includes('vigente') ||
    s.includes('firmada') ||
    s.includes('validado') ||
    s.includes('activo') ||
    s.includes('aprobado') ||
    (s.includes('conforme') && !s.includes('no conforme') && !s.includes('observacion'))
  ) {
    return (
      <span className={`${base} border-emerald-200/90 bg-emerald-500/10 text-[#047857]`}>
        <CheckCircle2 size={12} className="shrink-0 text-[#059669]" /> {status}
      </span>
    );
  }

  // Lila / morado suave (5–10% tint): actualización, revisión, auditoría, IA, SMART
  if (
    s.includes('actualizaci') ||
    s.includes('revisi') ||
    s.includes('revisado') ||
    s.includes('auditor') ||
    s.includes('smart')
  ) {
    return (
      <span className={`${base} border-violet-200/90 bg-violet-500/10 text-[#6D28D9]`}>
        {s.includes('auditor') || s.includes('smart') ? (
          <Sparkles size={12} className="shrink-0 text-[#7C3AED]" />
        ) : (
          <RefreshCw size={12} className="shrink-0 text-[#7C3AED]" />
        )}{' '}
        {status}
      </span>
    );
  }

  // Azul clínico (5–10% tint): nueva, en proceso, borrador
  if (s.includes('nueva') || s.includes('en proceso') || s.includes('borrador') || s.includes('nuevo')) {
    return (
      <span className={`${base} border-blue-200/90 bg-blue-500/10 text-[#1E3A8A]`}>
        <FilePlus2 size={12} className="shrink-0 text-[#2563EB]" /> {status}
      </span>
    );
  }

  // Ámbar sobrio: pendientes, conforme con observaciones, en curso
  if (s.includes('pendiente') || s.includes('observacion') || s.includes('en curso')) {
    return (
      <span className={`${base} border-amber-200/90 bg-amber-500/10 text-[#B45309]`}>
        <Clock size={12} className="shrink-0 text-[#D97706]" /> {status}
      </span>
    );
  }

  // Carmesí sobrio: vacantes, vencidos, sin DC, revocados, no conformidades
  if (
    s.includes('vacante') ||
    s.includes('vencido') ||
    s.includes('sin dc') ||
    s.includes('revocado') ||
    s.includes('faltante') ||
    s.includes('no conformidad') ||
    s.includes('finalizado')
  ) {
    return (
      <span className={`${base} border-red-200/90 bg-red-500/10 text-[#B91C1C]`}>
        <AlertCircle size={12} className="shrink-0 text-[#DC2626]" /> {status}
      </span>
    );
  }

  // Gris neutro: obsoletas / archivadas
  if (s.includes('obsoleta') || s.includes('obsoleto') || s.includes('archivada')) {
    return (
      <span className={`${base} border-slate-200 bg-slate-100 text-slate-600`}>
        <Archive size={12} className="shrink-0" /> {status}
      </span>
    );
  }

  return (
    <span className={`${base} border-slate-200 bg-slate-50 text-slate-700`}>
      <ShieldAlert size={12} className="shrink-0" /> {status || 'Sin estado'}
    </span>
  );
}
