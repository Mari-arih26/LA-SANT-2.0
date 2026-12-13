import React, { useState } from 'react';
import { ShieldCheck, Download, FileSpreadsheet, Lock, CheckCircle2, AlertCircle, Search } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { computeKpis } from './DashboardModule';
import { exportAuditReportPdf, exportAuditReportCsv } from '../services/exportService';
import { DC_STATUSES } from '../utils/rbac';
import type { AppState, RolePermissions } from '../types/hr';

interface AuditReportsModuleProps {
  state: AppState;
  permissions: RolePermissions;
  onOpenDC: (dcId: string) => void;
  onToast?: (msg: string) => void;
}

export default function AuditReportsModule({
  state,
  permissions,
  onOpenDC,
  onToast,
}: AuditReportsModuleProps) {
  const [logSearch, setLogSearch] = useState('');
  const [auditTab, setAuditTab] = useState<'cumplimiento' | 'organigramas' | 'trazabilidad'>('cumplimiento');

  const kpis = computeKpis(state);
  const dcCompliancePct = kpis.totalPositions ? Math.round((kpis.vigenteDCs / kpis.totalPositions) * 100) : 0;
  const orgCompliancePct = kpis.totalOrgCharts ? Math.round((kpis.validOrgCharts / kpis.totalOrgCharts) * 100) : 0;
  const sigCompliancePct = kpis.totalEmployees ? Math.round((kpis.signedAssignments / kpis.totalEmployees) * 100) : 0;

  const filteredLogs = state.auditLogs.filter((l) => {
    if (!logSearch.trim()) return true;
    const q = logSearch.toLowerCase();
    return (
      l.actorName.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.entityCode.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q)
    );
  });

  const handleDownloadPdf = async () => {
    try {
      await exportAuditReportPdf(
        { kpis, gerencias: state.gerencias, jobDescriptions: state.jobDescriptions, auditLogs: state.auditLogs },
        permissions
      );
      onToast?.('Reporte Ejecutivo de Auditoría SGC/SGI descargado en PDF.');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar.');
    }
  };

  const handleDownloadCsv = () => {
    try {
      exportAuditReportCsv(state.jobDescriptions, permissions);
      onToast?.('Matriz de trazabilidad de Descripciones de Cargo exportada en CSV.');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            Auditoría de Sistemas de Gestión (SGC / SGI) y Reportes
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Verificación de vigencia documental, control de versiones (P-G-GH-013 / P-G-GH-015), validaciones, firmas y trazabilidad para auditorías ISO 9001 / BPM.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {permissions.canDownloadAuditReports ? (
            <>
              <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50" onClick={handleDownloadCsv}>
                <FileSpreadsheet size={15} /> Exportar Matriz CSV
              </button>
              <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 text-[13px] font-semibold text-white hover:bg-[#0B3A63]" onClick={handleDownloadPdf}>
                <Download size={15} /> Reporte Auditoría PDF
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <Lock size={12} /> Perfil Auditor SGC: inspección en pantalla (descarga y edición bloqueadas)
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-600">Conformidad de Organigramas Vigentes</div>
          <div className="tabular-nums text-[28px] font-bold text-slate-900">{orgCompliancePct}%</div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[#0D9488]" style={{ width: `${orgCompliancePct}%` }} />
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            {kpis.validOrgCharts} de {kpis.totalOrgCharts} gerencias con versión validada y firmada
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-600">Descripciones de Cargo Vigentes</div>
          <div className="tabular-nums text-[28px] font-bold text-slate-900">{dcCompliancePct}%</div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[#0F4C81]" style={{ width: `${dcCompliancePct}%` }} />
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            {kpis.vigenteDCs} vigentes · {kpis.pendingValidationDCs} pend. validación · {kpis.missingDCs} faltantes
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-600">Cumplimiento de Firmas de Colaboradores</div>
          <div className="tabular-nums text-[28px] font-bold text-slate-900">{sigCompliancePct}%</div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${sigCompliancePct >= 80 ? 'bg-[#0D9488]' : 'bg-amber-500'}`} style={{ width: `${sigCompliancePct}%` }} />
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            {kpis.signedAssignments} firmadas · {kpis.pendingSignatures} pendientes por firmar
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 px-5 pt-2.5">
          {(
            [
              ['cumplimiento', `Matriz de Cumplimiento DC (${state.jobDescriptions.length})`],
              ['organigramas', `Vigencia de Organigramas (${state.gerencias.length})`],
              ['trazabilidad', `Bitácora Inmutable de Auditoría (${state.auditLogs.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setAuditTab(key)}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-[13.5px] ${
                auditTab === key ? 'border-[#0F4C81] font-semibold text-[#0F4C81]' : 'border-transparent font-medium text-slate-600'
              }`}
            >
              {key === 'cumplimiento' && <ShieldCheck size={15} />} {label}
            </button>
          ))}
        </div>

        {auditTab === 'cumplimiento' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[11.5px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Código DC / Cargo</th>
                  <th className="px-4 py-3">Versión</th>
                  <th className="px-4 py-3">Creación</th>
                  <th className="px-4 py-3">Validación Gerencial</th>
                  <th className="px-4 py-3">Cumplimiento Manual / Firmas</th>
                  <th className="px-4 py-3">Inspección</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {state.jobDescriptions.map((dc) => {
                  const occTotal = state.employees.filter((e) => e.positionId === dc.positionId).length;
                  const signedCount = dc.collaboratorSignatures.length;
                  const compliant =
                    dc.status === DC_STATUSES.VIGENTE &&
                    dc.managerValidation.validated &&
                    (occTotal === 0 || signedCount >= occTotal);
                  return (
                    <tr key={dc.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{dc.title}</div>
                        <div className="tabular-nums text-xs text-slate-500">{dc.sgiCode} · {dc.gerenciaName}</div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 font-bold text-[#001B71]">{dc.version}</td>
                      <td className="tabular-nums px-4 py-3.5 text-[13px]">{dc.createdAt}</td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-semibold text-slate-800">{dc.validatedBy ?? 'Pendiente'}</div>
                        <div className="tabular-nums text-slate-500">{dc.validatedAt ?? 'Sin fecha'}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={dc.status} />
                          <span className={`tabular-nums inline-flex items-center gap-1 text-[11.5px] ${compliant ? 'text-emerald-800' : 'text-amber-800'}`}>
                            {compliant ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                            Firmas: {signedCount}/{occTotal} · E-G-GH-015#1 OK
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <button type="button" className="inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50" onClick={() => onOpenDC(dc.id)}>
                          Auditar DC
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {auditTab === 'organigramas' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[11.5px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Código / Gerencia</th>
                  <th className="px-4 py-3">Versión</th>
                  <th className="px-4 py-3">Vigencia</th>
                  <th className="px-4 py-3">Estado SGI</th>
                  <th className="px-4 py-3">Validación Gerencial y Aprobación GH</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {state.gerencias.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{g.name}</div>
                      <div className="tabular-nums text-xs text-slate-500">
                        {g.fullCode} · Pie: {g.footerCode} · {g.sede}
                      </div>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 font-bold text-[#001B71]">{g.version}</td>
                    <td className="tabular-nums px-4 py-3.5">{g.effectiveDate}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={g.status} /></td>
                    <td className="px-4 py-3.5 text-xs">
                      {g.managerValidation.validated ? (
                        <div>
                          <strong className="text-emerald-800">Revisado: {g.managerValidation.validatedBy}</strong>
                          <div className="tabular-nums text-slate-500">
                            {g.managerValidation.validatedAt ? new Date(g.managerValidation.validatedAt).toLocaleString('es-VE') : ''} · {g.managerValidation.verificationHash}
                          </div>
                          {g.ghApproval?.approved && (
                            <div className="text-[#0F4C81]">Aprobado GH: {g.ghApproval.approvedBy}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-amber-800">Pendiente firma "Revisado por" (Gerente de Área)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {auditTab === 'trazabilidad' && (
          <div className="flex flex-col gap-3.5 p-5">
            <div className="relative max-w-md">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
              <input className="h-9 w-full rounded-lg border border-slate-300 pr-3 pl-8 text-sm focus:border-[#0F4C81] focus:outline-none" placeholder="Filtrar bitácora por actor, código o acción..." value={logSearch} onChange={(e) => setLogSearch(e.target.value)} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3.5 py-2.5">Fecha y Hora</th>
                    <th className="px-3.5 py-2.5">Usuario / Rol</th>
                    <th className="px-3.5 py-2.5">Acción</th>
                    <th className="px-3.5 py-2.5">Entidad</th>
                    <th className="px-3.5 py-2.5">Detalle Trazable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="tabular-nums whitespace-nowrap px-3.5 py-3 text-xs">{new Date(log.timestamp).toLocaleString('es-VE')}</td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-900">{log.actorName}</div>
                        <div className="text-[11px] text-slate-500">{log.actorRole}</div>
                      </td>
                      <td className="px-3.5 py-3">
                        <span className="tabular-nums rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">{log.action}</span>
                      </td>
                      <td className="tabular-nums px-3.5 py-3 text-xs font-semibold text-[#001B71]">{log.entityCode}</td>
                      <td className="px-3.5 py-3 text-xs text-slate-700">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
