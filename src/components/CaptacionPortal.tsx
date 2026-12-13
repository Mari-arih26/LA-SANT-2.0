import React, { useState } from 'react';
import { Briefcase, DollarSign, Copy, Check, FileText, Download, Search, Lock } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { DC_STATUSES } from '../utils/rbac';
import { exportDCToPdf } from '../services/exportService';
import type { AppState, Gerencia, JobDescription, Position, RolePermissions } from '../types/hr';

interface CaptacionPortalProps {
  state: AppState;
  permissions: RolePermissions;
  onOpenDC: (dcId: string) => void;
  onToast?: (msg: string) => void;
}

export default function CaptacionPortal({
  state,
  permissions,
  onOpenDC,
  onToast,
}: CaptacionPortalProps) {
  const [search, setSearch] = useState('');
  const [filterGerencia, setFilterGerencia] = useState('all');
  const [filterOnlyVacant, setFilterOnlyVacant] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const rows = state.positions
    .map((pos) => {
      const ger = state.gerencias.find((g) => g.id === pos.gerenciaId);
      const dc = state.jobDescriptions.find((d) => d.id === pos.dcId);
      const occCount = state.employees.filter((e) => e.positionId === pos.id).length;
      const openSlots = Math.max(0, (pos.headcountBudget || 1) - occCount);
      return { pos, ger, dc, occCount, openSlots };
    })
    .filter(({ pos, ger, openSlots }) => {
      if (filterGerencia !== 'all' && pos.gerenciaId !== filterGerencia) return false;
      if (filterOnlyVacant && openSlots === 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          pos.title.toLowerCase().includes(q) ||
          pos.code.toLowerCase().includes(q) ||
          (ger?.name ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });

  const copyFlyerSummary = (pos: Position, dc?: JobDescription, ger?: Gerencia) => {
    const sal = pos.salaryOffer;
    const text = [
      `CONVOCATORIA — LABORATORIOS LA SANTÉ (${pos.sede})`,
      `Cargo: ${pos.title} (${pos.code})${pos.bandaSG ? ` · Banda SG ${pos.bandaSG}` : ''}`,
      `Unidad: ${ger?.name ?? '—'} · Nivel: ${pos.level}`,
      `Oferta Salarial Referencial: ${sal.currency} ${sal.min.toLocaleString()} – ${sal.max.toLocaleString()}`,
      `Beneficios / Notas: ${sal.packageNotes}`,
      dc ? `Propósito General: ${dc.purpose}` : 'DC en elaboración por Gestión Humana.',
      dc?.perfil ? `Perfil requerido: ${dc.perfil.nivelEducativo} | Experiencia: ${dc.perfil.experiencia}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(text);
    setCopiedId(pos.id);
    onToast?.('Resumen para flyer de captación copiado al portapapeles.');
    setTimeout(() => setCopiedId(null), 2200);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Portal de Captación y Selección</h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Consulta autorizada de solo lectura de Descripciones de Cargo vigentes, estatus de DC en trámite y oferta salarial aprobada para flyers y convocatorias.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
          <Lock size={12} /> Solo lectura · Datos confidenciales de nómina/CI protegidos
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="relative min-w-[240px] flex-1">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-[#0F4C81] focus:outline-none"
            placeholder="Buscar cargo, código o gerencia..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0F4C81] focus:outline-none"
          value={filterGerencia}
          onChange={(e) => setFilterGerencia(e.target.value)}
        >
          <option value="all">Todas las gerencias (8)</option>
          {state.gerencias.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-slate-700">
          <input
            type="checkbox"
            checked={filterOnlyVacant}
            onChange={(e) => setFilterOnlyVacant(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          Mostrar solo cargos con vacantes abiertas
        </label>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[11.5px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Cargo y Sede</th>
                <th className="px-4 py-3">Vacantes</th>
                <th className="px-4 py-3">Estatus DC</th>
                <th className="px-4 py-3">Oferta Salarial Aprobada</th>
                <th className="px-4 py-3">Acciones de Captación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map(({ pos, ger, dc, openSlots }) => {
                const isVigente = dc?.status === DC_STATUSES.VIGENTE;
                return (
                  <tr key={pos.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">
                        <span className="tabular-nums text-[#001B71]">{pos.code}</span> · {pos.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {ger?.name} · {pos.level} · {pos.sede}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {openSlots > 0 ? (
                        <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                          <Briefcase size={11} /> {openSlots} vacante{openSlots > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          Cubierto
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {dc ? <StatusBadge status={dc.status} /> : <StatusBadge status="Sin DC montada" />}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="tabular-nums flex items-center gap-1 font-bold text-emerald-800">
                        <DollarSign size={14} />
                        {pos.salaryOffer.currency} {pos.salaryOffer.min.toLocaleString()} – {pos.salaryOffer.max.toLocaleString()}
                      </div>
                      <div className="mt-0.5 max-w-[280px] text-[11.5px] text-slate-600">
                        {pos.salaryOffer.packageNotes}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          onClick={() => copyFlyerSummary(pos, dc, ger)}
                        >
                          {copiedId === pos.id ? <Check size={13} className="text-[#0D9488]" /> : <Copy size={13} />}
                          {copiedId === pos.id ? 'Copiado' : 'Datos Flyer'}
                        </button>
                        {dc && (
                          <button
                            type="button"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            onClick={() => onOpenDC(dc.id)}
                          >
                            <FileText size={13} /> Consultar DC
                          </button>
                        )}
                        {dc && isVigente && (
                          <button
                            type="button"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0F4C81] px-2.5 text-xs font-medium text-white hover:bg-[#0B3A63]"
                            onClick={() => exportDCToPdf(dc, permissions)}
                          >
                            <Download size={13} /> PDF
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
