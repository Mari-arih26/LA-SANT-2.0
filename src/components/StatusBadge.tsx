import React from 'react';
import { CheckCircle2, Clock, AlertCircle, FilePlus2, Archive, ShieldAlert } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const s = (status || '').toLowerCase();
  const base =
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold whitespace-nowrap';

  if (
    s.includes('vigente') ||
    s.includes('firmada') ||
    s.includes('validado') ||
    s.includes('activo') ||
    s.includes('aprobado')
  ) {
    return (
      <span className={`${base} bg-emerald-50 text-emerald-800 border-emerald-200`}>
        <CheckCircle2 size={12} /> {status}
      </span>
    );
  }

  if (s.includes('pendiente') || s.includes('actualizaci') || s.includes('revisado')) {
    return (
      <span className={`${base} bg-amber-50 text-amber-800 border-amber-200`}>
        <Clock size={12} /> {status}
      </span>
    );
  }

  if (s.includes('nueva') || s.includes('en proceso') || s.includes('borrador') || s.includes('nuevo')) {
    return (
      <span className={`${base} bg-blue-50 text-blue-800 border-blue-200`}>
        <FilePlus2 size={12} /> {status}
      </span>
    );
  }

  if (
    s.includes('vacante') ||
    s.includes('vencido') ||
    s.includes('sin dc') ||
    s.includes('revocado') ||
    s.includes('faltante')
  ) {
    return (
      <span className={`${base} bg-red-50 text-red-800 border-red-200`}>
        <AlertCircle size={12} /> {status}
      </span>
    );
  }

  if (s.includes('obsoleta') || s.includes('obsoleto') || s.includes('archivada')) {
    return (
      <span className={`${base} bg-slate-100 text-slate-700 border-slate-300`}>
        <Archive size={12} /> {status}
      </span>
    );
  }

  return (
    <span className={`${base} bg-slate-100 text-slate-700 border-slate-300`}>
      <ShieldAlert size={12} /> {status || 'Sin estado'}
    </span>
  );
}
