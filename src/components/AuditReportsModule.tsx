import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Download,
  FileSpreadsheet,
  Lock,
  Play,
  Square,
  Send,
  Search,
  X,
  Eye,
  Clock,
  CheckCircle2,
  FileText,
  History,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import { computeKpis } from './DashboardModule';
import {
  exportAuditReportCsv,
  exportSingleAuditReportPdf,
  exportAuditSummaryPdf,
} from '../services/exportService';
import { formatRemainingTime, ROLES } from '../utils/rbac';
import type {
  AppState,
  AuditReport,
  AuditReportStatus,
  RolePermissions,
  UserProfile,
} from '../types/hr';

interface AuditReportsModuleProps {
  user: UserProfile;
  state: AppState;
  permissions: RolePermissions;
  onOpenDC: (dcId: string) => void;
  onToggleAuditSession: (start: boolean, scopeNote?: string) => void;
  onSubmitAuditReport: (
    report: Omit<AuditReport, 'id' | 'code' | 'submittedAt' | 'auditorUid' | 'auditorName' | 'auditorEmail' | 'auditorOrg'>
  ) => void;
  onToast?: (msg: string) => void;
}

const REPORT_STATUS_OPTIONS: AuditReportStatus[] = [
  'Conforme',
  'Conforme con observaciones',
  'No conformidad menor',
  'No conformidad mayor',
];

export default function AuditReportsModule({
  user,
  state,
  permissions,
  onOpenDC,
  onToggleAuditSession,
  onSubmitAuditReport,
  onToast,
}: AuditReportsModuleProps) {
  const isAuditor = user.role === ROLES.AUDITOR_SGC;
  const isAdmin = user.role === ROLES.ADMIN_PLANIFICACION;
  const kpis = computeKpis(state);

  const [activeTab, setActiveTab] = useState<'informes' | 'redactar' | 'cumplimiento'>(
    isAuditor ? 'cumplimiento' : 'informes'
  );
  const [exporting, setExporting] = useState(false);

  // Control de sesión activa de auditoría (Auditor)
  const [scopeNote, setScopeNote] = useState('');
  const auditActive = Boolean(state.activeAudit?.active);

  // Formulario de Informe de Resultados de Auditoría (Auditor)
  const [reportTitle, setReportTitle] = useState('');
  const [auditType, setAuditType] = useState<'Interna' | 'Externa'>(
    user.userType === 'externo' ? 'Externa' : 'Interna'
  );
  const [auditDate, setAuditDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportScope, setReportScope] = useState('Organigramas y Descripciones de Cargo SGI');
  const [findings, setFindings] = useState('');
  const [observations, setObservations] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [reportStatus, setReportStatus] = useState<AuditReportStatus>('Conforme con observaciones');

  // Filtros de Historial e Informes de Auditoría
  const [reportSearch, setReportSearch] = useState('');
  const [filterAuditor, setFilterAuditor] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [selectedReport, setSelectedReport] = useState<AuditReport | null>(null);

  const uniqueAuditors = useMemo(() => {
    const names = new Set(state.auditReports.map((r) => r.auditorName));
    return Array.from(names);
  }, [state.auditReports]);

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return state.auditReports.filter((r) => {
      if (filterAuditor !== 'all' && r.auditorName !== filterAuditor) return false;
      if (filterStatus !== 'all' && r.status !== filterStatus) return false;
      if (filterDate && r.auditDate !== filterDate) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.auditorName.toLowerCase().includes(q) ||
        r.findings.toLowerCase().includes(q) ||
        r.observations.toLowerCase().includes(q)
      );
    });
  }, [state.auditReports, reportSearch, filterAuditor, filterStatus, filterDate]);

  const hasReportFilters = Boolean(
    reportSearch.trim() || filterAuditor !== 'all' || filterStatus !== 'all' || filterDate
  );

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTitle.trim() || !findings.trim()) {
      onToast?.('Complete al menos el título del informe y los hallazgos principales.');
      return;
    }
    onSubmitAuditReport({
      title: reportTitle.trim(),
      auditType,
      auditDate,
      scope: reportScope.trim() || 'SGI Gestión Humana',
      findings: findings.trim(),
      observations: observations.trim(),
      recommendations: recommendations.trim(),
      status: reportStatus,
    });
    setReportTitle('');
    setFindings('');
    setObservations('');
    setRecommendations('');
    setActiveTab('informes');
  };

  const handleDownloadSummaryPdf = async () => {
    setExporting(true);
    try {
      await exportAuditSummaryPdf(
        {
          kpis,
          gerencias: state.gerencias,
          jobDescriptions: state.jobDescriptions,
          auditLogs: state.auditLogs,
        },
        permissions
      );
      onToast?.('Reporte consolidado de auditoría SGC descargado en PDF.');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'No fue posible exportar el PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadCsv = () => {
    try {
      exportAuditReportCsv(
        {
          jobDescriptions: state.jobDescriptions,
          employees: state.employees,
          positions: state.positions,
        },
        permissions
      );
      onToast?.('Matriz de cumplimiento SGC exportada en CSV.');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'No fue posible exportar CSV.');
    }
  };

  const handleDownloadSingleReportPdf = async (rep: AuditReport) => {
    try {
      await exportSingleAuditReportPdf(rep, permissions);
      onToast?.(`Informe ${rep.code} descargado en PDF.`);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'No fue posible descargar el informe.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Encabezado limpio */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            {isAuditor ? 'Portal de Auditoría SGC / SGI' : 'Auditoría e Informes de Cumplimiento'}
          </h1>
          <p className="mt-0.5 text-[13.5px] text-slate-600">
            {isAuditor
              ? 'Verificación de solo lectura de organigramas, Descripciones de Cargo, versiones y emisión de informes oficiales.'
              : 'Historial de informes recibidos de auditores internos/externos, cumplimiento SGI y bitácora de trazabilidad.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permissions.canDownloadAuditReports ? (
            <>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <FileSpreadsheet size={14} /> Matriz CSV
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadSummaryPdf}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
              >
                <Download size={14} /> {exporting ? 'Generando...' : 'Resumen SGI PDF'}
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
              <Lock size={13} /> Solo lectura · Sin descargas
            </span>
          )}
        </div>
      </div>

      {/* Control de Sesión Activa para el Auditor (Iniciar / Activar Auditoría) */}
      {isAuditor && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-[15px] font-semibold text-slate-900">
                  Control de sesión de auditoría
                </h2>
                {auditActive ? (
                  <StatusBadge status="Auditoría en curso" />
                ) : (
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    Inactiva
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] text-slate-600">
                {auditActive
                  ? `Sesión activa desde ${new Date(state.activeAudit?.startedAt ?? '').toLocaleString('es-VE')}. El administrador visualiza el aviso de documentación en auditoría.`
                  : 'Active la auditoría para notificar a Gestión Humana que los documentos están siendo revisados.'}
              </p>
              {user.accessExpiresAt && (
                <div className="tabular-nums mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Clock size={13} /> Vigencia de acceso hasta{' '}
                  {new Date(user.accessExpiresAt).toLocaleDateString('es-VE')} (
                  {formatRemainingTime(user.accessExpiresAt)})
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!auditActive && (
                <input
                  type="text"
                  value={scopeNote}
                  onChange={(e) => setScopeNote(e.target.value)}
                  placeholder="Alcance breve (opcional)"
                  className="h-9 w-56 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 text-[13px] text-slate-900 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                />
              )}
              {auditActive ? (
                <button
                  type="button"
                  onClick={() => onToggleAuditSession(false)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-[13px] font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <Square size={13} /> Finalizar auditoría
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onToggleAuditSession(true, scopeNote.trim());
                    setScopeNote('');
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#172554]"
                >
                  <Play size={13} /> Iniciar / Activar Auditoría
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Selector segmentado de pestañas */}
      <div className="inline-flex w-fit flex-wrap rounded-lg bg-slate-100 p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'informes'}
          onClick={() => setActiveTab('informes')}
          className={`inline-flex h-8.5 items-center gap-2 rounded-md px-3.5 text-[13px] font-medium transition-colors ${
            activeTab === 'informes'
              ? 'bg-white text-[#1E3A8A] shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText size={14} />
          Historial e Informes de Auditoría
          <span className="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            {state.auditReports.length}
          </span>
        </button>

        {isAuditor && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'redactar'}
            onClick={() => setActiveTab('redactar')}
            className={`inline-flex h-8.5 items-center gap-2 rounded-md px-3.5 text-[13px] font-medium transition-colors ${
              activeTab === 'redactar'
                ? 'bg-white text-[#1E3A8A] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Send size={14} /> Redactar Informe de Resultados
          </button>
        )}

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'cumplimiento'}
          onClick={() => setActiveTab('cumplimiento')}
          className={`inline-flex h-8.5 items-center gap-2 rounded-md px-3.5 text-[13px] font-medium transition-colors ${
            activeTab === 'cumplimiento'
              ? 'bg-white text-[#1E3A8A] shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History size={14} /> Cumplimiento SGI y Bitácora
        </button>
      </div>

      {/* TAB 1: Historial e Informes de Auditoría */}
      {activeTab === 'informes' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">
                Historial e Informes de Auditoría
              </h2>
              <p className="text-[12.5px] text-slate-500">
                Informes emitidos directamente por los auditores internos y externos.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                  placeholder="Buscar código, hallazgo..."
                  className="h-9 w-52 rounded-lg border border-slate-200 bg-[#F8FAFC] pr-3 pl-8 text-[13px] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                />
              </div>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="tabular-nums h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-700 focus:border-[#1E3A8A] focus:outline-none"
                aria-label="Filtrar por fecha"
              />
              <select
                value={filterAuditor}
                onChange={(e) => setFilterAuditor(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-700 focus:border-[#1E3A8A] focus:outline-none"
              >
                <option value="all">Todos los auditores</option>
                {uniqueAuditors.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-700 focus:border-[#1E3A8A] focus:outline-none"
              >
                <option value="all">Todos los estados</option>
                {REPORT_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              {hasReportFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setReportSearch('');
                    setFilterAuditor('all');
                    setFilterStatus('all');
                    setFilterDate('');
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <X size={13} /> Limpiar
                </button>
              )}
            </div>
          </div>

          {filteredReports.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <ShieldCheck size={26} className="mx-auto text-slate-300" />
              <div className="mt-2.5 text-[14px] font-semibold text-slate-800">
                {state.auditReports.length === 0
                  ? 'Aún no se han recibido informes de auditoría'
                  : 'Sin informes que coincidan con los filtros'}
              </div>
              <p className="mt-1 text-[13px] text-slate-500">
                {isAuditor
                  ? 'Use la pestaña "Redactar Informe de Resultados" para emitir su informe oficial.'
                  : 'Cuando un auditor envíe un informe desde su portal, aparecerá registrado aquí.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[12.5px] font-medium text-slate-600">
                    <th className="px-5 py-3">Código y título</th>
                    <th className="px-4 py-3">Auditor</th>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Estatus</th>
                    <th className="px-5 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReports.map((rep) => (
                    <tr key={rep.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{rep.title}</div>
                        <div className="tabular-nums text-xs text-slate-500">
                          {rep.code} · Auditoría {rep.auditType} · {rep.scope}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-800">{rep.auditorName}</div>
                        <div className="text-xs text-slate-500">{rep.auditorOrg || rep.auditorEmail}</div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-slate-700">{rep.auditDate}</td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={rep.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedReport(rep)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye size={13} /> Ver
                          </button>
                          {isAdmin && permissions.canDownloadAuditReports && (
                            <button
                              type="button"
                              onClick={() => void handleDownloadSingleReportPdf(rep)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1E3A8A] px-2.5 text-xs font-medium text-white hover:bg-[#172554]"
                            >
                              <Download size={13} /> PDF
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Redactar Informe de Resultados (Auditor) */}
      {activeTab === 'redactar' && isAuditor && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-[16px] font-semibold text-slate-900">
            Emitir Informe de Resultados de Auditoría
          </h2>
          <p className="mt-1 text-[13px] text-slate-600">
            El informe se guarda en Cloud Firestore y notifica automáticamente a Planificación y Gestión Humana.
          </p>

          <form onSubmit={handleSubmitReport} className="mt-5 flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label className="text-[13px] font-medium text-slate-800">Título del informe *</label>
                <input
                  type="text"
                  required
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  placeholder="Ej. Auditoría SGC de Vigencia de Organigramas y DC Q4"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-slate-800">Tipo de auditoría</label>
                <select
                  value={auditType}
                  onChange={(e) => setAuditType(e.target.value as 'Interna' | 'Externa')}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                >
                  <option value="Interna">Auditoría Interna</option>
                  <option value="Externa">Auditoría Externa</option>
                </select>
              </div>
              <div>
                <label className="text-[13px] font-medium text-slate-800">Fecha de auditoría</label>
                <input
                  type="date"
                  required
                  value={auditDate}
                  onChange={(e) => setAuditDate(e.target.value)}
                  className="tabular-nums mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="text-[13px] font-medium text-slate-800">Alcance / Gerencias revisadas</label>
                <input
                  type="text"
                  value={reportScope}
                  onChange={(e) => setReportScope(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-slate-800">Dictamen / Estatus *</label>
                <select
                  value={reportStatus}
                  onChange={(e) => setReportStatus(e.target.value as AuditReportStatus)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                >
                  {REPORT_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-[13px] font-medium text-slate-800">Hallazgos principales *</label>
              <textarea
                rows={4}
                required
                value={findings}
                onChange={(e) => setFindings(e.target.value)}
                placeholder="Detalle los hallazgos de cumplimiento sobre versiones vigentes, firmas de gerentes, firmas de ocupantes y codificación SGI..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="text-[13px] font-medium text-slate-800">Observaciones</label>
                <textarea
                  rows={3}
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  placeholder="Observaciones adicionales o evidencias revisadas..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[13px] font-medium text-slate-800">Recomendaciones</label>
                <textarea
                  rows={3}
                  value={recommendations}
                  onChange={(e) => setRecommendations(e.target.value)}
                  placeholder="Acciones preventivas o correctivas sugeridas..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#172554]"
              >
                <Send size={14} /> Enviar Informe de Auditoría
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: Cumplimiento SGI y Bitácora */}
      {activeTab === 'cumplimiento' && (
        <div className="flex flex-col gap-6">
          {/* 4 métricas sobrias de cumplimiento */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[12.5px] text-slate-500">Organigramas vigentes</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#047857]">
                {kpis.validOrgCharts} / {kpis.totalOrgCharts}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[12.5px] text-slate-500">DC vigentes</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
                {kpis.vigenteDCs} / {kpis.totalDCsCreated}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[12.5px] text-slate-500">Firmas de ocupante</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
                {kpis.signedAssignments} / {kpis.totalEmployees}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[12.5px] text-slate-500">Eventos auditados</div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
                {state.auditLogs.length}
              </div>
            </div>
          </div>

          {/* Matriz de cumplimiento documental */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-[15px] font-semibold text-slate-900">
                Verificación de Descripciones de Cargo (P-G-GH-015)
              </h2>
            </div>
            {state.jobDescriptions.length === 0 ? (
              <div className="p-8 text-center text-[13.5px] text-slate-500">
                No existen Descripciones de Cargo registradas todavía.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13.5px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[12.5px] font-medium text-slate-600">
                      <th className="px-5 py-3">Código y cargo</th>
                      <th className="px-4 py-3">Versión</th>
                      <th className="px-4 py-3">Validación gerencial</th>
                      <th className="px-4 py-3">Estatus</th>
                      <th className="px-5 py-3 text-right">Consulta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.jobDescriptions.map((dc) => (
                      <tr key={dc.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <div className="font-semibold text-slate-900">{dc.title}</div>
                          <div className="tabular-nums text-xs text-slate-500">
                            {dc.sgiCode} · {dc.gerenciaName}
                          </div>
                        </td>
                        <td className="tabular-nums px-4 py-3 text-slate-700">{dc.version}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {dc.validatedBy ? (
                            <span className="inline-flex items-center gap-1 text-[#047857]">
                              <CheckCircle2 size={13} /> {dc.validatedBy} ({dc.validatedAt})
                            </span>
                          ) : (
                            'Pendiente'
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={dc.status} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenDC(dc.id)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Ver DC
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Bitácora inmutable */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-[15px] font-semibold text-slate-900">Bitácora de trazabilidad SGI</h2>
            </div>
            {state.auditLogs.length === 0 ? (
              <div className="p-8 text-center text-[13.5px] text-slate-500">
                Los eventos de auditoría se registrarán automáticamente a medida que se utilice la plataforma.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {state.auditLogs.slice(0, 25).map((log) => (
                  <div key={log.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-[13px]">
                    <div>
                      <div className="font-medium text-slate-900">{log.details}</div>
                      <div className="text-xs text-slate-500">
                        {log.actorName} · {log.entityType} ({log.entityCode})
                      </div>
                    </div>
                    <span className="tabular-nums text-xs text-slate-400">
                      {new Date(log.timestamp).toLocaleString('es-VE')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de lectura completa de Informe de Auditoría */}
      {selectedReport && (
        <div
          className="ls-modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="ls-modal ls-modal-panel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-[#F8FAFD] px-6 py-4">
              <div>
                <div className="tabular-nums text-xs font-medium text-[#6D28D9]">
                  {selectedReport.code} · Auditoría {selectedReport.auditType} · {selectedReport.auditDate}
                </div>
                <h3 className="mt-0.5 text-[17px] font-bold text-slate-900">{selectedReport.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="ls-btn rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                aria-label="Cerrar informe"
              >
                <X size={18} />
              </button>
            </div>

            <div className="ls-light-scroll flex-1 space-y-4 overflow-y-auto px-6 py-5 text-[13.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs">
                <div>
                  <span className="text-slate-500">Auditor: </span>
                  <strong className="text-slate-900">{selectedReport.auditorName}</strong>
                  {selectedReport.auditorOrg && ` (${selectedReport.auditorOrg})`}
                </div>
                <StatusBadge status={selectedReport.status} />
              </div>

              <div>
                <h4 className="text-[13px] font-semibold text-slate-900">Alcance</h4>
                <p className="mt-1 text-slate-700">{selectedReport.scope}</p>
              </div>
              <div>
                <h4 className="text-[13px] font-semibold text-slate-900">Hallazgos</h4>
                <p className="mt-1 whitespace-pre-wrap text-slate-700">{selectedReport.findings}</p>
              </div>
              {selectedReport.observations && (
                <div>
                  <h4 className="text-[13px] font-semibold text-slate-900">Observaciones</h4>
                  <p className="mt-1 whitespace-pre-wrap text-slate-700">{selectedReport.observations}</p>
                </div>
              )}
              {selectedReport.recommendations && (
                <div>
                  <h4 className="text-[13px] font-semibold text-slate-900">Recomendaciones</h4>
                  <p className="mt-1 whitespace-pre-wrap text-slate-700">{selectedReport.recommendations}</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-3.5">
              {isAdmin && permissions.canDownloadAuditReports && (
                <button
                  type="button"
                  onClick={() => void handleDownloadSingleReportPdf(selectedReport)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white hover:bg-[#172554]"
                >
                  <Download size={14} /> Descargar PDF
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
