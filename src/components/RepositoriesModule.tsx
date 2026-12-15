import React, { useState } from 'react';
import { Archive, Network, FileText, Search, Eye, Download, Lock, X } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { ROLES } from '../utils/rbac';
import { exportHistoricalOrgPdf, exportDCToPdf } from '../services/exportService';
import type {
  AppState,
  DCHistoryItem,
  OrgChartHistoryItem,
  RolePermissions,
  UserProfile,
} from '../types/hr';

interface RepositoriesModuleProps {
  user: UserProfile;
  state: AppState;
  permissions: RolePermissions;
  onToast?: (msg: string) => void;
}

type PreviewSelection =
  | { kind: 'org'; data: OrgChartHistoryItem }
  | { kind: 'dc'; data: DCHistoryItem }
  | null;

export default function RepositoriesModule({
  user,
  state,
  permissions,
  onToast,
}: RepositoriesModuleProps) {
  const isManager = user.role === ROLES.GERENTE_AREA;
  const [tab, setTab] = useState<'org' | 'dc'>('org');
  const [search, setSearch] = useState('');
  const [previewItem, setPreviewItem] = useState<PreviewSelection>(null);

  const filteredOrgHist = state.orgChartHistory.filter((item) => {
    if (isManager && item.gerenciaId !== user.gerenciaId) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.gerenciaName.toLowerCase().includes(q) ||
      item.gerenciaCode.toLowerCase().includes(q) ||
      item.version.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q)
    );
  });

  const filteredDcHist = state.dcHistory.filter((item) => {
    if (isManager && item.gerenciaId !== user.gerenciaId) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.sgiCode.toLowerCase().includes(q) ||
      item.gerenciaName.toLowerCase().includes(q) ||
      item.changeSummary.toLowerCase().includes(q)
    );
  });

  const handleDownloadOrgHist = async (item: OrgChartHistoryItem) => {
    try {
      await exportHistoricalOrgPdf(item, permissions);
      onToast?.(`Organigrama histórico ${item.gerenciaCode}-${item.version} [OBSOLETO] descargado como diagrama PDF.`);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar.');
    }
  };

  const handleDownloadDcHist = async (item: DCHistoryItem) => {
    try {
      await exportDCToPdf(
        {
          id: item.id,
          formatCode: 'E – G – GH – 015#1 v.1 [OBSOLETO]',
          sgiCode: item.sgiCode,
          positionId: item.dcId,
          positionCode: item.positionCode,
          title: item.title,
          suplente: 'Archivo Histórico',
          gerenciaId: item.gerenciaId,
          gerenciaName: item.gerenciaName,
          department: 'Archivo SGI',
          sede: 'Caracas — Archivo SGI',
          level: 'Especialista',
          reportsTo: '—',
          version: item.version,
          status: 'Obsoleta',
          createdAt: item.createdAt,
          updatedAt: item.archivedAt,
          validatedAt: item.validatedAt,
          validatedBy: item.validatedBy,
          elaboratedBy: 'Gestión Humana',
          purpose: item.purpose,
          finalidades: item.finalidades,
          naturalezaAlcance: {
            entorno: 'Documento archivado con sello OBSOLETO según P-G-GH-015 §8.',
            actividades: '—',
            autoridadAutonomia: '—',
            dimension: '—',
            organizacion: '—',
            otrosRoles: '—',
          },
          relaciones: { internas: '—', externas: '—' },
          perfil: { nivelEducativo: '—', experiencia: '—', conocimientos: '—', habilidades: '—' },
          managerValidation: {
            validated: true,
            validatedBy: item.validatedBy,
            validatedAt: item.validatedAt,
            signatureDataUrl: null,
          },
          collaboratorSignatures: [],
          managerChangeLogs: [],
        },
        permissions
      );
      onToast?.(`Versión histórica ${item.sgiCode} ${item.version} descargada en PDF.`);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#1E3A8A]">
            Repositorios Históricos Controlados (Sello OBSOLETO)
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Resguardo separado de versiones anteriores de Organigramas (P-G-GH-013 §8) y Descripciones de Cargo (P-G-GH-015 §8).
          </p>
        </div>
        {!permissions.canDownloadFiles && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#B45309]">
            <Lock size={12} /> Solo consulta y vista previa (descarga restringida)
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 pt-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab('org')}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-[13.5px] transition ${
                tab === 'org' ? 'border-[#1D4ED8] font-semibold text-[#1E3A8A]' : 'border-transparent font-medium text-slate-600 hover:text-slate-900'
              }`}
            >
              <Network size={15} /> Organigramas Anteriores ({filteredOrgHist.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('dc')}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-[13.5px] transition ${
                tab === 'dc' ? 'border-[#6D28D9] font-semibold text-[#6D28D9]' : 'border-transparent font-medium text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText size={15} /> Descripciones de Cargo Anteriores ({filteredDcHist.length})
            </button>
          </div>

          <div className="relative mb-2.5 w-80">
            <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
            <input
              className="h-8.5 w-full rounded-lg border border-slate-300 pr-3 pl-8 text-[13px] focus:border-[#1D4ED8] focus:outline-none"
              placeholder="Buscar por palabra clave, código o versión..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {tab === 'org' ? (
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-[#DBEAFE] bg-[#EFF6FF]/65 text-left text-[11.5px] font-semibold uppercase tracking-wider text-[#1E3A8A]">
                  <th className="px-4 py-3">Gerencia y Código</th>
                  <th className="px-4 py-3">Versión</th>
                  <th className="px-4 py-3">Creación / Archivo</th>
                  <th className="px-4 py-3">Validado por</th>
                  <th className="px-4 py-3">Resumen</th>
                  <th className="px-4 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredOrgHist.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-slate-500"><Archive size={28} className="mx-auto mb-2 text-slate-400" />Sin versiones anteriores encontradas.</td></tr>
                ) : (
                  filteredOrgHist.map((item) => (
                    <tr key={item.id} className="transition hover:bg-[#EFF6FF]/35">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{item.gerenciaName}</div>
                        <div className="tabular-nums text-xs text-slate-500">
                          {item.gerenciaCode}-{item.version} · {item.totalPositions} cargos · {item.totalEmployees} colaboradores
                        </div>
                      </td>
                      <td className="px-4 py-3.5"><StatusBadge status={`Obsoleta ${item.version}`} /></td>
                      <td className="tabular-nums px-4 py-3.5 text-xs">
                        <div>Creación: {item.createdAt}</div>
                        <div className="text-slate-500">Archivo: {item.archivedAt}</div>
                      </td>
                      <td className="px-4 py-3.5 text-[13px]">{item.validatedBy}</td>
                      <td className="max-w-72 px-4 py-3.5 text-xs text-slate-600">{item.summary}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex gap-1.5">
                          <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 text-xs font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE]" onClick={() => setPreviewItem({ kind: 'org', data: item })}>
                            <Eye size={13} /> Vista previa
                          </button>
                          {permissions.canDownloadFiles && (
                            <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1D4ED8] px-2.5 text-xs font-semibold text-white transition hover:bg-[#1E3A8A]" onClick={() => handleDownloadOrgHist(item)}>
                              <Download size={13} /> PDF
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-[#DBEAFE] bg-[#EFF6FF]/65 text-left text-[11.5px] font-semibold uppercase tracking-wider text-[#1E3A8A]">
                  <th className="px-4 py-3">Código DC y Cargo</th>
                  <th className="px-4 py-3">Versión</th>
                  <th className="px-4 py-3">Creación / Aprobación / Archivo</th>
                  <th className="px-4 py-3">Aprobado por</th>
                  <th className="px-4 py-3">Motivo de Reemplazo</th>
                  <th className="px-4 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredDcHist.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-slate-500"><Archive size={28} className="mx-auto mb-2 text-slate-400" />Sin versiones históricas de DC.</td></tr>
                ) : (
                  filteredDcHist.map((item) => (
                    <tr key={item.id} className="transition hover:bg-[#F5F3FF]/35">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{item.title}</div>
                        <div className="tabular-nums text-xs text-slate-500">{item.sgiCode} · {item.gerenciaName}</div>
                      </td>
                      <td className="px-4 py-3.5"><StatusBadge status={`Obsoleta ${item.version}`} /></td>
                      <td className="tabular-nums px-4 py-3.5 text-xs">
                        <div>Creación: {item.createdAt}</div>
                        <div>Aprobación: {item.validatedAt}</div>
                        <div className="text-slate-500">Archivo: {item.archivedAt}</div>
                      </td>
                      <td className="px-4 py-3.5 text-[13px]">{item.validatedBy}</td>
                      <td className="max-w-72 px-4 py-3.5 text-xs text-slate-600">{item.changeSummary}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex gap-1.5">
                          <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 text-xs font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE]" onClick={() => setPreviewItem({ kind: 'dc', data: item })}>
                            <Eye size={13} /> Vista previa
                          </button>
                          {permissions.canDownloadFiles && (
                            <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1D4ED8] px-2.5 text-xs font-semibold text-white transition hover:bg-[#1E3A8A]" onClick={() => handleDownloadDcHist(item)}>
                              <Download size={13} /> PDF
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {previewItem && (
        <div
          className="ls-modal-backdrop fixed inset-0 z-60 flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-[2px]"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="ls-modal ls-modal-panel flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFD] px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[#1E3A8A]">
                  Vista Previa [SELLO OBSOLETO] ·{' '}
                  {previewItem.kind === 'org'
                    ? `${previewItem.data.gerenciaCode}-${previewItem.data.version}`
                    : `${previewItem.data.sgiCode} (${previewItem.data.version})`}
                </h3>
                <p className="text-xs text-slate-600">
                  Archivado el {previewItem.data.archivedAt} · Validado por {previewItem.data.validatedBy}
                </p>
              </div>
              <button
                type="button"
                className="ls-btn inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                onClick={() => setPreviewItem(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex flex-col gap-4 overflow-y-auto px-6 py-5">
              {previewItem.kind === 'org' ? (
                <>
                  <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] p-3 text-xs text-[#1E3A8A]">
                    {previewItem.data.summary}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                    {previewItem.data.nodesSnapshot.map((n, idx) => (
                      <div key={idx} className={`rounded-lg border border-slate-300 p-3 ${idx === 0 ? 'bg-[#1E3A8A] text-white' : 'bg-slate-50 text-slate-900'}`}>
                        <div className="tabular-nums text-[11px] opacity-80">{n.code} · {n.level}</div>
                        <div className="mt-1 text-[13px] font-semibold">{n.title}</div>
                        <div className="tabular-nums mt-1.5 text-xs opacity-90">{n.occupants} ocupante(s)</div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-lg border border-amber-200 bg-[#FEF3C7] p-3 text-xs text-[#B45309]">
                    <strong>Motivo de reemplazo:</strong> {previewItem.data.changeSummary}
                  </div>
                  <div>
                    <div className="rounded-md border-l-3 border-[#1D4ED8] bg-[#EFF6FF] px-3 py-1.5 text-xs font-bold uppercase text-[#1E3A8A]">
                      Propósito General ({previewItem.data.version})
                    </div>
                    <p className="mt-2 text-[13.5px] text-slate-800">{previewItem.data.purpose}</p>
                  </div>
                  <div>
                    <div className="rounded-md border-l-3 border-[#1D4ED8] bg-[#EFF6FF] px-3 py-1.5 text-xs font-bold uppercase text-[#1E3A8A]">
                      Finalidades Archivadas
                    </div>
                    <div className="mt-2 overflow-x-auto rounded-lg border border-slate-300">
                      <table className="w-full border-collapse text-[13px]">
                        <thead>
                          <tr className="border-b border-slate-300 bg-slate-50 text-left text-[11px] font-bold uppercase text-slate-600">
                            <th className="px-3 py-2">Acción y Función</th>
                            <th className="px-3 py-2">Resultado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {previewItem.data.finalidades.map((f, i) => (
                            <tr key={i}><td className="p-2.5">{f.accionFuncion}</td><td className="p-2.5 text-slate-700">{f.resultado}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button type="button" className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700" onClick={() => setPreviewItem(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
