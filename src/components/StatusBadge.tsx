import React from 'react';
import { CheckCircle2, Clock, AlertCircle, FilePlus2, Archive, ShieldAlert, RefreshCw } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const s = (status || '').toLowerCase();
  const base =
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold whitespace-nowrap';

  // Verdes clínicos/esmeralda: vigentes, firmadas, validadas, aprobadas
  if (
    s.includes('vigente') ||
    s.includes('firmada') ||
    s.includes('validado') ||
    s.includes('activo') ||
    s.includes('aprobado')
  ) {
    return (
      <span className={`${base} border-[#D1FAE5] bg-[#ECFDF5] text-[#047857]`}>
        <CheckCircle2 size={12} /> {status}
      </span>
    );
  }

  // Morado/Lila: actualización en curso o revisión gerencial (SKILL.md §2)
  if (s.includes('actualizaci') || s.includes('revisi') || s.includes('revisado')) {
    return (
      <span className={`${base} border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]`}>
        <RefreshCw size={12} /> {status}
      </span>
    );
  }

  // Ámbar: pendientes de validación o firma
  if (s.includes('pendiente')) {
    return (
      <span className={`${base} border-amber-200 bg-[#FEF3C7] text-[#B45309]`}>
        <Clock size={12} /> {status}
      </span>
    );
  }

  // Azul institucional suave: nueva / en proceso / borrador
  if (s.includes('nueva') || s.includes('en proceso') || s.includes('borrador') || s.includes('nuevo')) {
    return (
      <span className={`${base} border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]`}>
        <FilePlus2 size={12} /> {status}
      </span>
    );
  }

  // Rojo suave: vacantes, vencidos, sin DC, revocados
  if (
    s.includes('vacante') ||
    s.includes('vencido') ||
    s.includes('sin dc') ||
    s.includes('revocado') ||
    s.includes('faltante')
  ) {
    return (
      <span className={`${base} border-red-200 bg-[#FEE2E2] text-[#B91C1C]`}>
        <AlertCircle size={12} /> {status}
      </span>
    );
  }

  // Gris neutro: obsoletas / archivadas
  if (s.includes('obsoleta') || s.includes('obsoleto') || s.includes('archivada')) {
    return (
      <span className={`${base} border-slate-300 bg-slate-100 text-slate-700`}>
        <Archive size={12} /> {status}
      </span>
    );
  }

  return (
    <span className={`${base} border-slate-300 bg-slate-100 text-slate-700`}>
      <ShieldAlert size={12} /> {status || 'Sin estado'}
    </span>
  );
}
