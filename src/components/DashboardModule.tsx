import React, { useState } from 'react';
import {
  Building2,
  Users,
  FileCheck2,
  UserMinus,
  Upload,
  Network,
  FileText,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  Sparkles,
  UserCheck,
  Bell,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import type {
  AppState,
  InternalNotification,
  KpiSummary,
  ModuleRoute,
  Position,
  RolePermissions,
} from '../types/hr';

export function computeKpis({
  gerencias,
  positions,
  employees,
  jobDescriptions,
}: Pick<AppState, 'gerencias' | 'positions' | 'employees' | 'jobDescriptions'>): KpiSummary {
  const totalPositions = positions.length;
  const totalEmployees = employees.length;

  const vacantPositionsList = positions.filter((pos) => {
    const occ = employees.filter((e) => e.positionId === pos.id).length;
    return occ < (pos.headcountBudget || 1);
  });

  const totalOpenSlots = positions.reduce((acc, pos) => {
    const occ = employees.filter((e) => e.positionId === pos.id).length;
    return acc + Math.max(0, (pos.headcountBudget || 1) - occ);
  }, 0);

  const positionsWithoutDC = positions.filter((p) => !p.dcId);
  const totalDCsCreated = jobDescriptions.length;
  const missingDCs = positionsWithoutDC.length;

  const signedAssignments = employees.filter((e) => e.dcSigned).length;
  const pendingSignatures = employees.filter((e) => !e.dcSigned).length;

  const pendingValidationDCs = jobDescriptions.filter(
    (d) => d.status === 'Pendiente validación gerencial'
  ).length;
  const draftOrUpdatingDCs = jobDescriptions.filter(
    (d) => d.status === 'Nueva' || d.status === 'Actualización en curso'
  ).length;
  const vigenteDCs = jobDescriptions.filter((d) => d.status === 'Vigente').length;

  const validOrgCharts = gerencias.filter((g) => g.status === 'Vigente').length;

  return {
    totalPositions,
    totalEmployees,
    vacantPositions: vacantPositionsList.length,
    totalOpenSlots,
    vacantPositionsList,
    totalDCsCreated,
    missingDCs,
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
  recentActivity?: InternalNotification[];
  onNavigate: (route: ModuleRoute) => void;
  onOpenDC: (dcId: string) => void;
  onOpenActionLink?: (route: ModuleRoute, targetId?: string, notifId?: string) => void;
  onCreateDCForPosition: (pos: Position) => void;
}

export default function DashboardModule({
  state,
  permissions,
  recentActivity = [],
  onNavigate,
  onOpenDC,
  onOpenActionLink,
  onCreateDCForPosition,
}: DashboardModuleProps) {
  const [showDocDetail, setShowDocDetail] = useState(false);
  const kpis = computeKpis(state);
  const isEmpty = state.gerencias.length === 0 && state.positions.length === 0;

  const signedPct =
    kpis.totalEmployees > 0
      ? Math.round((kpis.signedAssignments / kpis.totalEmployees) * 100)
      : 0;
  const dcCoveragePct =
    kpis.totalPositions > 0
      ? Math.round((kpis.totalDCsCreated / kpis.totalPositions) * 100)
      : 0;

  const pendingValidationList = state.jobDescriptions.filter(
    (d) => d.status === 'Pendiente validación gerencial'
  );
  const pendingSignEmployees = state.employees.filter((e) => !e.dcSigned).slice(0, 6);

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Encabezado ejecutivo con accesos rápidos diferenciados por intención */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.025em] text-slate-900">
            Panel de Métricas y Control Documental
          </h1>
          <p className="mt-0.5 text-[13.5px] text-slate-600">
            Indicadores de estructura organizativa, Descripciones de Cargo y vigencia documental SGI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permissions.canUploadDB && (
            <button
              type="button"
              onClick={() => onNavigate('sincronizacion-ia')}
              className="ls-btn inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 text-[13px] font-semibold text-white shadow-xs hover:bg-[#5B21B6]"
            >
              <Sparkles size={14} /> Cargar nómina
            </button>
          )}
          {permissions.modules.includes('organigrama') && (
            <button
              type="button"
              onClick={() => onNavigate('organigrama')}
              className="ls-btn inline-flex h-9.5 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-500/5 hover:text-[#1E3A8A]"
            >
              <Network size={14} className="text-[#2563EB]" /> Organigramas
            </button>
          )}
          {permissions.modules.includes('descripciones') && (
            <button
              type="button"
              onClick={() => onNavigate('descripciones')}
              className="ls-btn inline-flex h-9.5 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-500/5 hover:text-[#1E3A8A]"
            >
              <FileText size={14} className="text-[#2563EB]" /> Descripciones
            </button>
          )}
        </div>
      </div>

      {/* Estado vacío ejecutivo cuando aún no se ha cargado nómina */}
      {isEmpty ? (
        <div className="ls-card ls-enter-up p-8 sm:p-12">
          <div className="mx-auto max-w-lg text-center">
            <div className="mx-auto flex items-center justify-center gap-2.5">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-[#1E3A8A]">
                <Network size={20} />
              </span>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/10 text-[#6D28D9] shadow-xs">
                <Upload size={22} />
              </span>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-[#047857]">
                <FileCheck2 size={20} />
              </span>
            </div>
            <h2 className="mt-5 text-[18px] font-bold tracking-tight text-slate-900">
              Base de datos lista para comenzar
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">
              Aún no hay gerencias ni cargos registrados. Suba su archivo de nómina en Excel o CSV para generar automáticamente los organigramas, detectar vacantes y habilitar firmas digitales.
            </p>
            {permissions.canUploadDB && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('sincronizacion-ia')}
                  className="ls-btn inline-flex h-10 items-center gap-2 rounded-xl bg-[#6D28D9] px-4.5 text-[13.5px] font-semibold text-white shadow-xs hover:bg-[#5B21B6]"
                >
                  <Sparkles size={15} /> Ir a Carga de Nómina (IA)
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('accesos-temporales')}
                  className="ls-btn inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[13.5px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  Gestionar usuarios y roles
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* 2. Fila superior: 4 KPIs ejecutivos con entrada escalonada y tintes semánticos 5-10% */}
          <section className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* KPI 1: Estructura — Azul clínico */}
              <div className="ls-card ls-card-hover ls-stagger-1 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-slate-600">Total de cargos</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-[#1E3A8A]">
                    <Building2 size={17} />
                  </span>
                </div>
                <div className="tabular-nums mt-3 text-[28px] font-bold leading-none tracking-[-0.025em] text-slate-900">
                  {kpis.totalPositions}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[12.5px] text-slate-500">
                  <span className="tabular-nums font-medium text-[#1E3A8A]">
                    {kpis.totalOrgCharts} gerencia(s)
                  </span>
                  <span>en estructura</span>
                </div>
              </div>

              {/* KPI 2: Dotación y firmas — Azul clínico + progreso esmeralda */}
              <div className="ls-card ls-card-hover ls-stagger-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-slate-600">Colaboradores activos</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-[#2563EB]">
                    <Users size={17} />
                  </span>
                </div>
                <div className="tabular-nums mt-3 text-[28px] font-bold leading-none tracking-[-0.025em] text-slate-900">
                  {kpis.totalEmployees}
                </div>
                <div className="mt-3 border-t border-slate-100 pt-2.5">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="tabular-nums text-slate-500">
                      {kpis.signedAssignments} con DC firmada
                    </span>
                    <span className="tabular-nums font-semibold text-[#047857]">{signedPct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#059669] transition-[width] duration-300"
                      style={{ width: `${signedPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* KPI 3: Vigencia SGI — Verde esmeralda */}
              <div className="ls-card ls-card-hover ls-stagger-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-slate-600">DC vigentes</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-[#047857]">
                    <FileCheck2 size={17} />
                  </span>
                </div>
                <div className="tabular-nums mt-3 text-[28px] font-bold leading-none tracking-[-0.025em] text-[#047857]">
                  {kpis.vigenteDCs}
                </div>
                <div className="mt-3 border-t border-slate-100 pt-2.5">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="tabular-nums text-slate-500">
                      {kpis.totalDCsCreated} creadas
                    </span>
                    <span className="tabular-nums font-semibold text-[#1E3A8A]">
                      {dcCoveragePct}% cobertura
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#2563EB] transition-[width] duration-300"
                      style={{ width: `${dcCoveragePct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* KPI 4: Vacantes / Cobertura — Lila suave (o Esmeralda cuando está al 100%) */}
              <div className="ls-card ls-card-hover ls-stagger-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-slate-600">Cargos vacantes</span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      kpis.vacantPositions > 0
                        ? 'bg-violet-500/10 text-[#6D28D9]'
                        : 'bg-emerald-500/10 text-[#047857]'
                    }`}
                  >
                    {kpis.vacantPositions > 0 ? <UserMinus size={17} /> : <UserCheck size={17} />}
                  </span>
                </div>
                <div
                  className={`tabular-nums mt-3 text-[28px] font-bold leading-none tracking-[-0.025em] ${
                    kpis.vacantPositions > 0 ? 'text-[#6D28D9]' : 'text-slate-900'
                  }`}
                >
                  {kpis.vacantPositions}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[12.5px] text-slate-500">
                  <span className="tabular-nums font-medium text-slate-700">
                    {kpis.totalOpenSlots} plaza(s) abiertas
                  </span>
                  <span>{kpis.vacantPositions === 0 ? 'Dotación completa' : 'En estructura'}</span>
                </div>
              </div>
            </div>

            {/* Control discreto para desplegar detalle documental */}
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowDocDetail((v) => !v)}
                className="ls-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-600 hover:bg-white hover:text-[#1E3A8A]"
              >
                {showDocDetail ? 'Ocultar detalle documental' : 'Ver detalle documental'}
                {showDocDetail ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            </div>

            {showDocDetail && (
              <div className="ls-card ls-enter-up grid grid-cols-2 gap-4 p-4 lg:grid-cols-4">
                <div className="border-r border-slate-100 pr-3 last:border-r-0">
                  <div className="text-[12.5px] text-slate-500">DC faltantes por crear</div>
                  <div className="tabular-nums mt-1 text-lg font-bold text-[#1E3A8A]">
                    {kpis.missingDCs}
                  </div>
                </div>
                <div className="border-r border-slate-100 pr-3 last:border-r-0">
                  <div className="text-[12.5px] text-slate-500">Firmas de ocupante pendientes</div>
                  <div className="tabular-nums mt-1 text-lg font-bold text-[#6D28D9]">
                    {kpis.pendingSignatures}
                  </div>
                </div>
                <div className="border-r border-slate-100 pr-3 last:border-r-0">
                  <div className="text-[12.5px] text-slate-500">DC en validación gerencial</div>
                  <div className="tabular-nums mt-1 text-lg font-bold text-[#B45309]">
                    {kpis.pendingValidationDCs}
                  </div>
                </div>
                <div>
                  <div className="text-[12.5px] text-slate-500">Organigramas vigentes</div>
                  <div className="tabular-nums mt-1 text-lg font-bold text-[#047857]">
                    {kpis.validOrgCharts} / {kpis.totalOrgCharts}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 3. Sección inferior: Estado de Vigencia por Gerencia + Acciones Pendientes */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.75fr_1fr]">
            {/* Tabla ejecutiva de Estado de Vigencia por Gerencia */}
            <div className="ls-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-slate-900">
                    Estado de vigencia por gerencia
                  </h2>
                  <p className="text-[12.5px] text-slate-500">
                    Versión actual, dotación y validación de organigramas
                  </p>
                </div>
                {permissions.modules.includes('organigrama') && (
                  <button
                    type="button"
                    onClick={() => onNavigate('organigrama')}
                    className="ls-btn inline-flex items-center gap-1 rounded-lg bg-blue-500/8 px-2.5 py-1.5 text-[12.5px] font-semibold text-[#1E3A8A] hover:bg-blue-500/15"
                  >
                    Abrir mapa <ArrowRight size={13} />
                  </button>
                )}
              </div>

              <div className="ls-light-scroll overflow-x-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-100 bg-[#F8FAFD] text-left text-[12px] font-medium text-slate-500">
                      <th className="px-4 py-2.5">Gerencia</th>
                      <th className="whitespace-nowrap px-2 py-2.5">Ver.</th>
                      <th className="whitespace-nowrap px-2 py-2.5 text-right">Activos / Cargos</th>
                      <th className="whitespace-nowrap px-2 py-2.5 text-right">Vac.</th>
                      <th className="whitespace-nowrap px-4 py-2.5 text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.gerencias.map((ger) => {
                      const gerPos = state.positions.filter((p) => p.gerenciaId === ger.id);
                      const gerEmp = state.employees.filter((e) => e.gerenciaId === ger.id);
                      const gerVac = gerPos.filter(
                        (p) => gerEmp.filter((e) => e.positionId === p.id).length < (p.headcountBudget || 1)
                      ).length;
                      return (
                        <tr key={ger.id} className="ls-row-hover">
                          <td className="px-4 py-3">
                            <div className="font-semibold leading-snug text-slate-900">{ger.name}</div>
                            <div className="tabular-nums mt-0.5 text-xs text-slate-500">
                              {ger.fullCode} · {ger.managerName}
                            </div>
                          </td>
                          <td className="tabular-nums whitespace-nowrap px-2 py-3 font-medium text-slate-700">
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700">
                              {ger.version}
                            </span>
                          </td>
                          <td className="tabular-nums whitespace-nowrap px-2 py-3 text-right">
                            <span className="font-semibold text-[#047857]">{gerEmp.length}</span>
                            <span className="text-slate-400"> / </span>
                            <span className="font-medium text-slate-700">{gerPos.length}</span>
                          </td>
                          <td className="tabular-nums whitespace-nowrap px-2 py-3 text-right font-medium text-slate-700">
                            {gerVac > 0 ? (
                              <span className="rounded-md bg-violet-500/10 px-1.5 py-0.5 text-xs font-semibold text-[#6D28D9]">
                                {gerVac}
                              </span>
                            ) : (
                              '0'
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <StatusBadge status={ger.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Panel ejecutivo de Acciones Pendientes */}
            <div className="ls-card flex flex-col overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-slate-900">
                  Acciones pendientes
                </h2>
                <p className="text-[12.5px] text-slate-500">
                  Prioridades de documentación, validación gerencial y firmas
                </p>
              </div>

              <div className="flex-1 divide-y divide-slate-100">
                {/* Cargos sin DC */}
                {kpis.positionsWithoutDC.slice(0, 4).map((pos) => (
                  <div
                    key={pos.id}
                    className="ls-row-hover flex items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-[#1E3A8A]">
                        <FilePlus2 size={14} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-medium text-slate-900">
                          {pos.title}
                        </div>
                        <div className="tabular-nums mt-0.5 text-xs text-slate-500">
                          {pos.code} · Sin Descripción de Cargo montada
                        </div>
                      </div>
                    </div>
                    {permissions.canCreateEditDC && (
                      <button
                        type="button"
                        onClick={() => onCreateDCForPosition(pos)}
                        className="ls-btn shrink-0 rounded-lg border border-blue-200 bg-blue-500/8 px-2.5 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-blue-500/15"
                      >
                        Crear DC
                      </button>
                    )}
                  </div>
                ))}

                {/* DC pendientes de validación gerencial */}
                {pendingValidationList.slice(0, 4).map((dc) => (
                  <div
                    key={dc.id}
                    className="ls-row-hover flex items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-[#6D28D9]">
                        <Clock size={14} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-medium text-slate-900">
                          {dc.title}
                        </div>
                        <div className="tabular-nums mt-0.5 text-xs text-slate-500">
                          {dc.sgiCode} · Pendiente validación gerencial
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDC(dc.id)}
                      className="ls-btn shrink-0 rounded-lg border border-violet-200 bg-violet-500/8 px-2.5 py-1.5 text-xs font-semibold text-[#6D28D9] hover:bg-violet-500/15"
                    >
                      Revisar
                    </button>
                  </div>
                ))}

                {/* Colaboradores pendientes por firma */}
                {pendingSignEmployees.slice(0, 4).map((emp) => {
                  const pos = state.positions.find((p) => p.id === emp.positionId);
                  return (
                    <div
                      key={emp.id}
                      className="ls-row-hover flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-[#047857]">
                          <UserCheck size={14} />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[13.5px] font-medium text-slate-900">
                            {emp.fullName}
                          </div>
                          <div className="truncate text-xs text-slate-500">
                            {pos?.title ?? 'Cargo asignado'} · Pendiente por firma
                          </div>
                        </div>
                      </div>
                      {permissions.canManageTempAccess && (
                        <button
                          type="button"
                          onClick={() => onNavigate('accesos-temporales')}
                          className="ls-btn shrink-0 rounded-lg border border-emerald-200 bg-emerald-500/8 px-2.5 py-1.5 text-xs font-semibold text-[#047857] hover:bg-emerald-500/15"
                        >
                          Habilitar firma
                        </button>
                      )}
                    </div>
                  );
                })}

                {kpis.positionsWithoutDC.length === 0 &&
                  pendingValidationList.length === 0 &&
                  pendingSignEmployees.length === 0 && (
                    <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-[#047857]">
                        <CheckCircle2 size={22} />
                      </span>
                      <div className="mt-3 text-[14px] font-semibold text-slate-900">
                        Sin pendientes críticos
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Todas las Descripciones de Cargo y firmas se encuentran al día.
                      </p>
                    </div>
                  )}
              </div>
            </div>
          </section>

          {/* Feed en tiempo real de firmas, validaciones y acciones de otros roles */}
          {recentActivity.length > 0 && (
            <section className="ls-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F8FAFD] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-[#047857]">
                    <Bell size={15} />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-slate-900">
                      Actividad y validaciones recientes en tiempo real
                    </h2>
                    <p className="text-[12.5px] text-slate-500">
                      Firmas de colaboradores, validaciones de gerentes, objetivos SMART e informes de auditoría al instante
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-500/10 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#047857]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" /> En vivo
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {recentActivity.slice(0, 8).map((item) => {
                  const badgeStyle =
                    item.category === 'firma_dc'
                      ? 'bg-emerald-500/10 text-[#047857] border-emerald-200'
                      : item.category === 'validacion_org'
                        ? 'bg-blue-500/10 text-[#1E3A8A] border-blue-200'
                        : 'bg-violet-500/10 text-[#6D28D9] border-violet-200';
                  return (
                    <div
                      key={item.id}
                      className={`ls-row-hover flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 ${
                        !item.read ? 'bg-blue-500/[0.03]' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {!item.read && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
                          )}
                          <span className="text-[13.5px] font-semibold text-slate-900">
                            {item.title}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${badgeStyle}`}>
                            {item.senderName}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.body}</p>
                        <div className="tabular-nums mt-1 text-[11px] text-slate-400">
                          {new Date(item.createdAt).toLocaleString('es-VE')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenActionLink
                            ? onOpenActionLink(item.route, item.targetId, item.id)
                            : onNavigate(item.route)
                        }
                        className="ls-btn inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-500/8 px-3 text-xs font-semibold text-[#1E3A8A] hover:bg-blue-500/15"
                      >
                        Consultar <ArrowRight size={12} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
