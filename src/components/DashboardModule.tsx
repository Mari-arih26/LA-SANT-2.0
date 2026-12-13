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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            Panel de Métricas y Control Documental
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Indicadores en tiempo real de estructura organizativa, Descripciones de Cargo y cumplimiento SGI — Laboratorios La Santé C.A.
          </p>
        </div>
        {permissions.canCreateEditDC && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-[13.5px] font-medium text-slate-800 hover:bg-slate-50"
              onClick={() => onNavigate('sincronizacion-ia')}
            >
              <Sparkles size={15} /> Actualizar BD con IA
            </button>
            <button
              type="button"
              className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-[#0F4C81] px-3.5 text-[13.5px] font-medium text-white hover:bg-[#0B3A63]"
              onClick={() => onNavigate('organigrama')}
            >
              <Network size={15} /> Ir a Organigramas
            </button>
          </div>
        )}
      </div>

      {/* Rejilla de 8 KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores principales">
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Total de Cargos</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-blue-50 text-[#0F4C81]">
              <Briefcase size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.totalPositions}
          </div>
          <div className="text-xs text-slate-600">Distribuidos en {state.gerencias.length} gerencias oficiales</div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Total de Colaboradores</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
              <Users size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.totalEmployees}
          </div>
          <div className="text-xs text-slate-600">Activos en Planta Boleíta, CEDI y sedes regionales</div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Cargos Vacantes</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-red-50 text-red-700">
              <UserMinus size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.vacantPositions}
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            {kpis.totalOpenSlots} posiciones presupuestadas por cubrir
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Organigramas Vigentes</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
              <Network size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.validOrgCharts} / {kpis.totalOrgCharts}
          </div>
          <div className="text-xs text-slate-600">
            {kpis.totalOrgCharts - kpis.validOrgCharts} pendientes por revisión gerencial
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">DC Firmadas por Colaboradores</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
              <FileCheck2 size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.signedAssignments}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[#0D9488] transition-all" style={{ width: `${signatureRate}%` }} />
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            <strong>{signatureRate}%</strong> cumplido · <strong>{kpis.pendingSignatures}</strong> faltan por firmar
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">DC Creadas vs Faltantes</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-blue-50 text-[#0F4C81]">
              <FileWarning size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.totalDCsCreated}{' '}
            <span className="text-sm font-semibold text-red-700">({kpis.missingDCs} faltantes)</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[#0F4C81] transition-all" style={{ width: `${dcCoverageRate}%` }} />
          </div>
          <div className="tabular-nums text-xs text-slate-600">
            <strong>{dcCoverageRate}%</strong> de cargos poseen DC montada
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">DC Pendientes Validación Gerencial</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-amber-50 text-amber-800">
              <Clock size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.pendingValidationDCs}
          </div>
          <div className="text-xs text-slate-600">Esperando firma "Revisado y Aprobado por"</div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">DC en Borrador / Actualización</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-amber-50 text-amber-800">
              <FileClock size={17} />
            </span>
          </div>
          <div className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-slate-900">
            {kpis.draftOrUpdatingDCs}
          </div>
          <div className="tabular-nums text-xs text-slate-600">{kpis.vigenteDCs} DC se encuentran Vigentes</div>
        </div>
      </section>

      {/* Cumplimiento por Gerencia + Alertas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">Estado de Vigencia por Gerencia (8 Oficiales)</h2>
              <p className="text-xs text-slate-600">Control de versión P-G-GH-013 y avance de firmas DC por unidad</p>
            </div>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
                    <tr key={g.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{g.name}</div>
                        <div className="text-xs text-slate-500">{g.managerName}</div>
                      </td>
                      <td className="tabular-nums px-4 py-3 font-semibold text-[#001B71]">{g.fullCode}</td>
                      <td className="px-4 py-3"><StatusBadge status={g.status} /></td>
                      <td className="px-4 py-3">
                        <div className="min-w-28">
                          <div className="tabular-nums mb-1 flex justify-between text-xs">
                            <span>{gSigned}/{gEmps.length}</span>
                            <strong>{pct}%</strong>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${
                                pct === 100 ? 'bg-[#0D9488]' : pct >= 60 ? 'bg-[#0F4C81]' : 'bg-amber-500'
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
                  <AlertTriangle size={16} className="text-amber-600" /> Cargos con DC Faltante por Crear
                </h2>
                <p className="text-xs text-slate-600">Cargos en organigrama sin Descripción de Cargo E-G-GH-015#1 montada</p>
              </div>
              <span className="tabular-nums rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                {kpis.missingDCs}
              </span>
            </div>
            <div className="flex flex-col gap-2.5 p-5">
              {kpis.positionsWithoutDC.length === 0 ? (
                <div className="flex items-center gap-2 text-[13px] text-emerald-800">
                  <CheckCircle2 size={16} /> Todos los cargos registrados cuentan con su Descripción de Cargo.
                </div>
              ) : (
                kpis.positionsWithoutDC.map((pos) => {
                  const ger = state.gerencias.find((g) => g.id === pos.gerenciaId);
                  return (
                    <div
                      key={pos.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3"
                    >
                      <div>
                        <div className="text-[13.5px] font-semibold text-slate-900">
                          <span className="tabular-nums text-red-800">{pos.code}</span> · {pos.title}
                        </div>
                        <div className="text-xs text-slate-600">
                          {ger?.name} · {pos.level}
                        </div>
                      </div>
                      {permissions.canCreateEditDC && (
                        <button
                          type="button"
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3 text-xs font-medium text-white hover:bg-[#0B3A63]"
                          onClick={() => onCreateDCForPosition(pos)}
                        >
                          <Sparkles size={13} /> Crear DC
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-[15px] font-semibold text-slate-900">Descripciones de Cargo en Seguimiento</h2>
              <p className="text-xs text-slate-600">Pendientes de validación gerencial, actualización o firmas de ocupantes</p>
            </div>
            <div className="flex flex-col gap-2.5 p-5">
              {state.jobDescriptions
                .filter((d) => d.status !== DC_STATUSES.VIGENTE && d.status !== DC_STATUSES.OBSOLETA)
                .map((dc) => (
                  <div
                    key={dc.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-[13px] font-semibold text-slate-900">
                        <span className="tabular-nums text-[#001B71]">{dc.sgiCode}</span> · {dc.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {dc.gerenciaName} · {dc.version}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={dc.status} />
                      <button
                        type="button"
                        className="inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
