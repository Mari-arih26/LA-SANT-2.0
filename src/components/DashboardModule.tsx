import React from 'react';
import {
  Briefcase,
  Users,
  UserMinus,
  FileCheck2,
  FileWarning,
  FileClock,
  Network,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import { DC_STATUSES } from '../utils/rbac';
import type { AppState, KpiSummary, ModuleRoute, Position, RolePermissions } from '../types/hr';

export function computeKpis({
  gerencias,
  positions,
  employees,
  jobDescriptions,
}: AppState): KpiSummary {
  const totalPositions = positions.length;
  const totalEmployees = employees.length;

  const vacantPositionsList = positions.filter(
    (p) => employees.filter((e) => e.positionId === p.id).length === 0
  );
  const totalOpenSlots = positions.reduce((acc, p) => {
    const count = employees.filter((e) => e.positionId === p.id).length;
    return acc + Math.max(0, (p.headcountBudget || 1) - count);
  }, 0);

  const activeDCs = jobDescriptions.filter((d) => d.status !== DC_STATUSES.OBSOLETA);
  const positionsWithoutDC = positions.filter(
    (p) =>
      !p.dcId ||
      !jobDescriptions.some((d) => d.id === p.dcId && d.status !== DC_STATUSES.OBSOLETA)
  );

  const signedAssignments = employees.filter((e) => e.dcSigned).length;
  const pendingSignatures = employees.filter((e) => !e.dcSigned).length;

  const pendingValidationDCs = activeDCs.filter(
    (d) => d.status === DC_STATUSES.PENDIENTE_VALIDACION
  ).length;
  const draftOrUpdatingDCs = activeDCs.filter(
    (d) => d.status === DC_STATUSES.NUEVA || d.status === DC_STATUSES.ACTUALIZACION
  ).length;
  const vigenteDCs = activeDCs.filter((d) => d.status === DC_STATUSES.VIGENTE).length;
  const validOrgCharts = gerencias.filter((g) => g.status === 'Vigente').length;

  return {
    totalPositions,
    totalEmployees,
    vacantPositions: vacantPositionsList.length,
    totalOpenSlots,
    vacantPositionsList,
    totalDCsCreated: activeDCs.length,
    missingDCs: positionsWithoutDC.length,
    positionsWithoutDC,
    signedAssignments,
    pendingSignatures,
    pendingValidationDCs,
    draftOrUpdatingDCs,
    vigenteDCs,
    validOrgCharts,
    totalOrgCharts: gerencias.length,
  };
}

interface DashboardModuleProps {
  state: AppState;
  permissions: RolePermissions;
  onNavigate: (route: ModuleRoute) => void;
  onOpenDC: (dcId: string) => void;
  onCreateDCForPosition: (pos: Position) => void;
}

export default function DashboardModule({
  state,
  permissions,
  onNavigate,
  onOpenDC,
  onCreateDCForPosition,
}: DashboardModuleProps) {
  const kpis = computeKpis(state);
  const signatureRate = kpis.totalEmployees
    ? Math.round((kpis.signedAssignments / kpis.totalEmployees) * 100)
    : 0;
  const dcCoverageRate = kpis.totalPositions
    ? Math.round(((kpis.totalPositions - kpis.missingDCs) / kpis.totalPositions) * 100)
    : 0;

  const pendingSmartEval = state.smartObjectives.filter((o) => !o.evaluation).length;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#1E3A8A]">
            Panel de Métricas y Control Documental
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Indicadores diferenciados por color de estructura organizativa, Descripciones de Cargo, Objetivos SMART y cumplimiento SGI — Laboratorios La Santé C.A.
          </p>
        </div>
        {permissions.canCreateEditDC && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 text-[13px] font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE]"
              onClick={() => onNavigate('objetivos-smart')}
            >
              <Sparkles size={15} /> Objetivos SMART ({state.smartObjectives.length})
            </button>
            <button
              type="button"
              className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-3.5 text-[13px] font-semibold text-[#047857] transition hover:bg-[#D1FAE5]"
              onClick={() => onNavigate('sincronizacion-ia')}
            >
              <Sparkles size={15} /> Actualizar BD con IA
            </button>
            <button
              type="button"
              className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-[#1D4ED8] px-3.5 text-[13px] font-semibold text-white transition hover:bg-[#1E3A8A]"
              onClick={() => onNavigate('organigrama')}
            >
              <Network size={15} /> Organigramas
            </button>
          </div>
        )}
      </div>

      {/* Rejilla de 8 KPIs con codificación semántica diferenciada */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores principales">
        {/* Azul corporativo — Estructura */}
        <div className="interactive-card flex flex-col gap-2 rounded-xl border border-[#DBEAFE] border-t-3 border-t-[#1D4ED8] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E3A8A]">Total de Cargos</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
              <Briefcase size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-[#1E3A8A]">
            {kpis.totalPositions}
          </div>
          <div className="text-xs text-slate-600">Distribuidos en {state.gerencias.length} gerencias oficiales</div>
        </div>

        {/* Verde clínico — Dotación activa */}
        <div className="interactive-card flex flex-col gap-2 rounded-xl border border-[#D1FAE5] border-t-3 border-t-[#059669] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#047857]">Total de Colaboradores</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#059669]">
              <Users size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-[#047857]">
            {kpis.totalEmployees}
          </div>
          <div className="text-xs text-slate-600">Activos en Planta Boleíta, CEDI y sedes regionales</div>
        </div>

        {/* Rojo suave — Alerta crítica controlada */}
        <div className="interactive-card flex flex-col gap-2 rounded-xl border border-red-200 border-t-3 border-t-[#DC2626] bg-[#FEE2E2]/20 p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#B91C1C]">Cargos Vacantes</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#B91C1C]">
              <UserMinus size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-[#B91C1C]">
            {kpis.vacantPositions}
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            {kpis.totalOpenSlots} posiciones presupuestadas por cubrir
          </div>
        </div>

        {/* Verde clínico — Cumplimiento Organigramas */}
        <div className="interactive-card flex flex-col gap-2 rounded-xl border border-[#D1FAE5] border-t-3 border-t-[#047857] bg-[#ECFDF5]/35 p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#047857]">Organigramas Vigentes</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-[#D1FAE5] text-[#047857]">
              <Network size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-[#047857]">
            {kpis.validOrgCharts} / {kpis.totalOrgCharts}
          </div>
          <div className="text-xs text-slate-600">
            {kpis.totalOrgCharts - kpis.validOrgCharts} pendientes por revisión gerencial
          </div>
        </div>

        {/* Verde clínico — Firmas DC */}
        <div className="interactive-card flex flex-col gap-2 rounded-xl border border-[#D1FAE5] border-t-3 border-t-[#059669] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#047857]">DC Firmadas por Colaboradores</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#059669]">
              <FileCheck2 size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.signedAssignments}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#D1FAE5]">
            <div className="h-full rounded-full bg-[#059669] transition-all" style={{ width: `${signatureRate}%` }} />
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            <strong className="text-[#047857]">{signatureRate}%</strong> cumplido · <strong>{kpis.pendingSignatures}</strong> faltan por firmar
          </div>
        </div>

        {/* Azul corporativo — Cobertura DC */}
        <div className="interactive-card flex flex-col gap-2 rounded-xl border border-[#DBEAFE] border-t-3 border-t-[#1E3A8A] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E3A8A]">DC Creadas vs Faltantes</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
              <FileWarning size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.totalDCsCreated}{' '}
            <span className="text-sm font-semibold text-[#B91C1C]">({kpis.missingDCs} faltantes)</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#DBEAFE]">
            <div className="h-full rounded-full bg-[#1D4ED8] transition-all" style={{ width: `${dcCoverageRate}%` }} />
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            <strong className="text-[#1E3A8A]">{dcCoverageRate}%</strong> de cargos poseen DC montada
          </div>
        </div>

        {/* Ámbar suave — Pendientes de validación */}
        <div className="interactive-card flex flex-col gap-2 rounded-xl border border-amber-200 border-t-3 border-t-[#D97706] bg-[#FEF3C7]/30 p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#B45309]">DC Pendientes Validación Gerencial</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#B45309]">
              <Clock size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-[#B45309]">
            {kpis.pendingValidationDCs}
          </div>
          <div className="text-xs text-slate-600">Esperando firma "Revisado y Aprobado por"</div>
        </div>

        {/* Morado / Lila — Interactivo / Actualizaciones y SMART */}
        <div className="interactive-card flex flex-col gap-2 rounded-xl border border-[#DDD6FE] border-t-3 border-t-[#6D28D9] bg-[#F5F3FF]/55 p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#6D28D9]">DC en Actualización · SMART</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#6D28D9]">
              <FileClock size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-[#6D28D9]">
            {kpis.draftOrUpdatingDCs}
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            <strong className="text-[#047857]">{kpis.vigenteDCs}</strong> DC Vigentes ·{' '}
            <strong className="text-[#6D28D9]">{pendingSmartEval}</strong> SMART por evaluar
          </div>
        </div>
      </section>

      {/* Cumplimiento por Gerencia + Alertas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBEAFE] bg-[#EFF6FF]/60 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1E3A8A]">Estado de Vigencia por Gerencia (8 Oficiales)</h2>
              <p className="text-xs text-slate-600">Control de versión P-G-GH-013 y avance de firmas DC por unidad</p>
            </div>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-white px-3 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#EFF6FF]"
              onClick={() => onNavigate('organigrama')}
            >
              Ver organigramas <ArrowRight size={14} />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Gerencia</th>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Firmas DC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {state.gerencias.map((g) => {
                  const gEmps = state.employees.filter((e) => e.gerenciaId === g.id);
                  const gSigned = gEmps.filter((e) => e.dcSigned).length;
                  const pct = gEmps.length ? Math.round((gSigned / gEmps.length) * 100) : 100;
                  return (
                    <tr key={g.id} className="transition hover:bg-[#EFF6FF]/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{g.name}</div>
                        <div className="text-xs text-slate-500">{g.managerName}</div>
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-4 py-3 font-semibold text-[#1E3A8A]">{g.fullCode}</td>
                      <td className="px-4 py-3"><StatusBadge status={g.status} /></td>
                      <td className="px-4 py-3">
                        <div className="min-w-24">
                          <div className="tabular-nums mb-1 flex justify-between text-xs">
                            <span>{gSigned}/{gEmps.length}</span>
                            <strong className={pct === 100 ? 'text-[#047857]' : 'text-[#1E3A8A]'}>{pct}%</strong>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-all ${
                                pct === 100 ? 'bg-[#059669]' : pct >= 60 ? 'bg-[#1D4ED8]' : 'bg-[#7C3AED]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
                  <AlertTriangle size={16} className="text-[#B45309]" /> Cargos con DC Faltante por Crear
                </h2>
                <p className="text-xs text-slate-600">Cargos en organigrama sin Descripción de Cargo E-G-GH-015#1 montada</p>
              </div>
              <span className="tabular-nums rounded-full border border-red-200 bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#B91C1C]">
                {kpis.missingDCs}
              </span>
            </div>
            <div className="flex flex-col gap-2.5 p-5">
              {kpis.positionsWithoutDC.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-3.5 py-2.5 text-[13px] font-medium text-[#047857]">
                  <CheckCircle2 size={16} /> Todos los cargos registrados cuentan con su Descripción de Cargo.
                </div>
              ) : (
                kpis.positionsWithoutDC.map((pos) => {
                  const ger = state.gerencias.find((g) => g.id === pos.gerenciaId);
                  return (
                    <div
                      key={pos.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-[#FEE2E2]/55 px-3.5 py-3"
                    >
                      <div>
                        <div className="text-[13.5px] font-semibold text-slate-900">
                          <span className="tabular-nums text-[#B91C1C]">{pos.code}</span> · {pos.title}
                        </div>
                        <div className="text-xs text-slate-600">
                          {ger?.name} · {pos.level}
                        </div>
                      </div>
                      {permissions.canCreateEditDC && (
                        <button
                          type="button"
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3 text-xs font-semibold text-white transition hover:bg-[#5B21B6]"
                          onClick={() => onCreateDCForPosition(pos)}
                        >
                          <Sparkles size={13} /> Crear DC con IA
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#DDD6FE] bg-white shadow-2xs">
            <div className="border-b border-[#DDD6FE] bg-[#F5F3FF]/60 px-5 py-4">
              <h2 className="text-[15px] font-semibold text-[#6D28D9]">Descripciones de Cargo en Seguimiento</h2>
              <p className="text-xs text-slate-600">Pendientes de validación gerencial, actualización o firmas de ocupantes</p>
            </div>
            <div className="flex flex-col gap-2.5 p-5">
              {state.jobDescriptions
                .filter((d) => d.status !== DC_STATUSES.VIGENTE && d.status !== DC_STATUSES.OBSOLETA)
                .map((dc) => (
                  <div
                    key={dc.id}
                    className="interactive-card flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-[13px] font-semibold text-slate-900">
                        <span className="tabular-nums text-[#1E3A8A]">{dc.sgiCode}</span> · {dc.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {dc.gerenciaName} · {dc.version}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={dc.status} />
                      <button
                        type="button"
                        className="inline-flex h-8 items-center rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3 text-xs font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE]"
                        onClick={() => onOpenDC(dc.id)}
                      >
                        Abrir
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
