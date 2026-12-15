import React, { useRef, useState } from 'react';
import {
  Upload,
  Sparkles,
  CheckCircle2,
  FileSpreadsheet,
  Users,
  Building2,
  UserPlus,
  KeyRound,
  Download,
  X,
  ArrowRight,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import { parseEmployeeFile, reconcileEmployeeDatabase } from '../services/aiService';
import type {
  AIReconciliationResult,
  AppState,
  Employee,
  FilledVacancyRecord,
  ModuleRoute,
} from '../types/hr';

interface AiDatabaseSyncModuleProps {
  state: AppState;
  onCommitDatabaseSync: (reconciliation: AIReconciliationResult, sourceLabel: string) => void;
  onEnableSignatureForEmployee: (emp: Employee, dcId: string | null, posTitle: string, gerName: string) => void;
  onNavigate?: (route: ModuleRoute) => void;
  onToast?: (msg: string) => void;
}

export default function AiDatabaseSyncModule({
  state,
  onCommitDatabaseSync,
  onEnableSignatureForEmployee,
  onNavigate,
  onToast,
}: AiDatabaseSyncModuleProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [sourceLabel, setSourceLabel] = useState('');
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<AIReconciliationResult | null>(null);

  // Modal de resumen detallado al finalizar la carga
  const [summaryModal, setSummaryModal] = useState<{
    sourceLabel: string;
    result: AIReconciliationResult;
  } | null>(null);
  const [enabledEmpIds, setEnabledEmpIds] = useState<Record<string, boolean>>({});

  const processUploadedFile = async (file: File) => {
    setError('');
    setParsing(true);
    try {
      const normalized = await parseEmployeeFile(file);
      if (normalized.length === 0) {
        setError('No se encontraron filas válidas de cargos o colaboradores en el archivo.');
        setPreview(null);
      } else {
        const result = reconcileEmployeeDatabase(normalized, {
          gerencias: state.gerencias,
          positions: state.positions,
          employees: state.employees,
          jobDescriptions: state.jobDescriptions,
        });
        setSourceLabel(file.name);
        setPreview(result);
        onToast?.(`Archivo "${file.name}" analizado: ${normalized.length} registros procesados.`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo. Verifique que sea Excel (.xlsx/.xls), .ods o .csv válido.'
      );
      setPreview(null);
    } finally {
      setParsing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
  };

  const handleLoadDemoExcel = async (filename: string) => {
    setError('');
    setParsing(true);
    try {
      const res = await fetch(`/demo-data/${filename}`);
      if (!res.ok) throw new Error(`No se pudo cargar ${filename}.`);
      const blob = await res.blob();
      const file = new File([blob], filename, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      await processUploadedFile(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el archivo de prueba.');
      setParsing(false);
    }
  };

  const handleApplySync = () => {
    if (!preview) return;
    onCommitDatabaseSync(preview, sourceLabel || 'Nómina cargada');
    setSummaryModal({
      sourceLabel: sourceLabel || 'Nómina cargada',
      result: preview,
    });
    setEnabledEmpIds({});
    setPreview(null);
  };

  const handleEnableOne = (item: FilledVacancyRecord) => {
    onEnableSignatureForEmployee(
      item.employee,
      item.dcId,
      item.positionTitle,
      item.gerenciaName
    );
    setEnabledEmpIds((prev) => ({ ...prev, [item.employee.id]: true }));
  };

  const handleEnableAllNew = (items: FilledVacancyRecord[]) => {
    for (const item of items) {
      if (!enabledEmpIds[item.employee.id]) {
        onEnableSignatureForEmployee(
          item.employee,
          item.dcId,
          item.positionTitle,
          item.gerenciaName
        );
      }
    }
    const next: Record<string, boolean> = { ...enabledEmpIds };
    for (const item of items) next[item.employee.id] = true;
    setEnabledEmpIds(next);
  };

  // Lista unificada de nuevos ocupantes elegibles para habilitar firma en el modal resumen
  const summaryOccupantsToSign = (result: AIReconciliationResult): FilledVacancyRecord[] => {
    if (result.filledVacancies.length > 0) return result.filledVacancies;
    return result.newHires.slice(0, 8).map((emp) => {
      const pos =
        result.newPositionsToCreate.find((p) => p.id === emp.positionId) ??
        state.positions.find((p) => p.id === emp.positionId);
      const ger =
        result.newGerenciasToCreate.find((g) => g.id === emp.gerenciaId) ??
        state.gerencias.find((g) => g.id === emp.gerenciaId);
      return {
        positionId: emp.positionId,
        positionCode: pos?.code ?? emp.positionCode ?? '',
        positionTitle: pos?.title ?? emp.positionTitle ?? 'Cargo asignado',
        gerenciaId: emp.gerenciaId,
        gerenciaName: ger?.name ?? 'Gerencia',
        employee: emp,
        dcId: pos?.dcId ?? null,
        dcStatusLabel: 'Pendiente por firma del colaborador',
      };
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Encabezado limpio */}
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.025em] text-slate-900">
          Carga de Nómina Dinámica y Actualización de Organigramas
        </h1>
        <p className="mt-0.5 text-[13.5px] text-slate-600">
          Suba su archivo de nómina en Excel (.xlsx) o CSV para crear cargos, detectar vacantes o asignar nuevos ocupantes automáticamente.
        </p>
      </div>

      {/* Zona de carga con identidad Lila suave para motor inteligente */}
      <div className="ls-card p-6">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-violet-200 bg-violet-500/[0.03] px-6 py-10 text-center transition-colors hover:border-violet-300 hover:bg-violet-500/[0.05]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-200/80 bg-white text-[#6D28D9] shadow-xs">
            {parsing ? <Loader2 size={22} className="ls-spin" /> : <Upload size={22} />}
          </div>
          <h2 className="mt-4 text-[15.5px] font-semibold text-slate-900">
            Seleccionar base de datos de nómina (.xlsx, .xls, .ods o .csv)
          </h2>
          <p className="mt-1 max-w-lg text-[13px] leading-relaxed text-slate-600">
            El motor identifica automáticamente gerencias, jerarquía de cargos, filas marcadas como VACANTE y nuevos ocupantes para actualizar el organigrama sin edición manual.
          </p>

          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.ods,.csv"
            onChange={handleFileSelected}
            className="hidden"
          />

          <button
            type="button"
            disabled={parsing}
            onClick={() => fileRef.current?.click()}
            className="ls-btn mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-[#6D28D9] px-5 text-[13.5px] font-semibold text-white shadow-xs hover:bg-[#5B21B6] disabled:opacity-60"
          >
            {parsing ? <Loader2 size={15} className="ls-spin" /> : <Sparkles size={15} />}
            {parsing ? 'Analizando archivo con IA...' : 'Subir archivo Excel / CSV'}
          </button>
        </div>

        {/* Estado de carga elegante (Skeleton) mientras procesa la nómina */}
        {parsing && (
          <div
            className="ls-enter-up mt-5 rounded-xl border border-violet-200/70 bg-white p-5"
            aria-busy="true"
            role="status"
          >
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#6D28D9]">
              <Loader2 size={14} className="ls-spin" />
              Conciliando gerencias, cargos y vacantes de la nómina...
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="ls-skeleton-bar h-12 w-full" />
              <div className="ls-skeleton-bar h-12 w-full" />
              <div className="ls-skeleton-bar h-12 w-full" />
              <div className="ls-skeleton-bar h-12 w-full" />
            </div>
            <div className="mt-3 space-y-2">
              <div className="ls-skeleton-bar h-3.5 w-3/4" />
              <div className="ls-skeleton-bar h-3.5 w-1/2" />
            </div>
          </div>
        )}

        {error && (
          <div className="ls-enter-up mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-500/10 px-4 py-3 text-[13px] text-[#B91C1C]">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Descarga y carga rápida de los 2 archivos Excel de prueba */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-[12.5px]">
          <span className="text-slate-500">
            Archivos Excel de demostración (<code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">/demo-data</code>):
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
              <a
                href="/demo-data/01_nomina_inicial_la_sante.xlsx"
                download="01_nomina_inicial_la_sante.xlsx"
                className="no-underline inline-flex h-8.5 items-center gap-1.5 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Download size={13} className="text-slate-500" /> 01_nomina_inicial_la_sante.xlsx
              </a>
              <button
                type="button"
                disabled={parsing}
                onClick={() => void handleLoadDemoExcel('01_nomina_inicial_la_sante.xlsx')}
                className="ls-btn inline-flex h-8.5 items-center border-l border-slate-200 bg-violet-500/8 px-3 text-xs font-semibold text-[#6D28D9] hover:bg-violet-500/15 disabled:opacity-50"
              >
                Cargar
              </button>
            </div>
            <div className="inline-flex overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
              <a
                href="/demo-data/02_nomina_actualizacion_2_ocupantes.xlsx"
                download="02_nomina_actualizacion_2_ocupantes.xlsx"
                className="no-underline inline-flex h-8.5 items-center gap-1.5 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Download size={13} className="text-slate-500" /> 02_nomina_actualizacion_2_ocupantes.xlsx
              </a>
              <button
                type="button"
                disabled={parsing}
                onClick={() => void handleLoadDemoExcel('02_nomina_actualizacion_2_ocupantes.xlsx')}
                className="ls-btn inline-flex h-8.5 items-center border-l border-slate-200 bg-violet-500/8 px-3 text-xs font-semibold text-[#6D28D9] hover:bg-violet-500/15 disabled:opacity-50"
              >
                Cargar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Vista previa de conciliación antes de aplicar */}
      {preview && (
        <div className="ls-card ls-enter-up overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">
                Previsualización de cambios detectados · {sourceLabel}
              </h2>
              <p className="text-[12.5px] text-slate-500">
                Revise el impacto sobre los organigramas antes de confirmar la sincronización en Firestore.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="ls-btn inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleApplySync}
                className="ls-btn inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white shadow-xs hover:bg-[#172554]"
              >
                <CheckCircle2 size={15} /> Aplicar sincronización
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-b border-slate-100 bg-[#F8FAFD] p-5 lg:grid-cols-5">
            <div>
              <div className="text-xs text-slate-500">Filas leídas</div>
              <div className="tabular-nums mt-1 text-xl font-bold text-slate-900">
                {preview.totalRowsParsed}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Gerencias nuevas</div>
              <div className="tabular-nums mt-1 text-xl font-bold text-[#1E3A8A]">
                +{preview.newGerenciasToCreate.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Cargos nuevos</div>
              <div className="tabular-nums mt-1 text-xl font-bold text-[#1E3A8A]">
                +{preview.newPositionsToCreate.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Vacantes cubiertas</div>
              <div className="tabular-nums mt-1 text-xl font-bold text-[#047857]">
                {preview.filledVacancies.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Cargos vacantes</div>
              <div className="tabular-nums mt-1 text-xl font-bold text-[#6D28D9]">
                {preview.vacanciesDetected.length}
              </div>
            </div>
          </div>

          {preview.filledVacancies.length > 0 && (
            <div className="border-b border-slate-100 px-5 py-4">
              <div className="mb-2.5 text-[13.5px] font-semibold text-slate-900">
                Vacantes que serán cubiertas automáticamente ({preview.filledVacancies.length})
              </div>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-emerald-200/80 bg-emerald-500/[0.03]">
                {preview.filledVacancies.map((fv) => (
                  <div
                    key={fv.positionId}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{fv.positionTitle}</span>
                      <span className="text-slate-500"> · {fv.gerenciaName}</span>
                      <div className="text-xs text-slate-600">
                        Nuevo ocupante: <strong>{fv.employee.fullName}</strong> ({fv.employee.email})
                      </div>
                    </div>
                    <StatusBadge status={fv.dcStatusLabel} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {preview.newPositionsToCreate.length > 0 && (
            <div className="px-5 py-4">
              <div className="mb-2.5 text-[13.5px] font-semibold text-slate-900">
                Cargos a crear en el organigrama ({preview.newPositionsToCreate.length})
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-100 bg-[#F8FAFD] text-left text-xs font-medium text-slate-500">
                      <th className="px-4 py-2.5">Código</th>
                      <th className="px-4 py-2.5">Cargo</th>
                      <th className="px-4 py-2.5">Nivel</th>
                      <th className="px-4 py-2.5">Estado inicial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.newPositionsToCreate.map((pos) => {
                      const assigned = preview.newHires.find((e) => e.positionId === pos.id);
                      return (
                        <tr key={pos.id} className="ls-row-hover">
                          <td className="tabular-nums px-4 py-2.5 font-medium text-[#1E3A8A]">{pos.code}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{pos.title}</td>
                          <td className="px-4 py-2.5 text-slate-600">{pos.level}</td>
                          <td className="px-4 py-2.5">
                            {assigned ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#047857]">
                                <CheckCircle2 size={13} /> Ocupado por {assigned.fullName}
                              </span>
                            ) : (
                              <StatusBadge status="Vacante" />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Estado actual compacto con tintes semánticos */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="ls-card ls-card-hover ls-stagger-1 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-slate-600">Gerencias activas</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-xl bg-blue-500/10 text-[#1E3A8A]">
              <Building2 size={16} />
            </span>
          </div>
          <div className="tabular-nums mt-2.5 text-2xl font-bold text-slate-900">
            {state.gerencias.length}
          </div>
        </div>
        <div className="ls-card ls-card-hover ls-stagger-2 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-slate-600">Cargos en organigrama</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-xl bg-violet-500/10 text-[#6D28D9]">
              <FileSpreadsheet size={16} />
            </span>
          </div>
          <div className="tabular-nums mt-2.5 text-2xl font-bold text-slate-900">
            {state.positions.length}
          </div>
        </div>
        <div className="ls-card ls-card-hover ls-stagger-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-slate-600">Colaboradores en nómina</span>
            <span className="flex h-8.5 w-8.5 items-center justify-center rounded-xl bg-emerald-500/10 text-[#047857]">
              <Users size={16} />
            </span>
          </div>
          <div className="tabular-nums mt-2.5 text-2xl font-bold text-slate-900">
            {state.employees.length}
          </div>
        </div>
      </div>

      {/* MODAL RESUMEN DETALLADO DE CAMBIOS APLICADOS */}
      {summaryModal && (
        <div
          className="ls-modal-backdrop fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sync-summary-title"
          onClick={() => setSummaryModal(null)}
        >
          <div
            className="ls-modal ls-modal-panel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-[#F8FAFD] px-6 py-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857]">
                  <CheckCircle2 size={14} /> Sincronización completada
                </div>
                <h2 id="sync-summary-title" className="mt-0.5 text-[17px] font-bold text-slate-900">
                  Resumen de cambios aplicados · {summaryModal.sourceLabel}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSummaryModal(null)}
                className="ls-btn rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                aria-label="Cerrar resumen"
              >
                <X size={18} />
              </button>
            </div>

            <div className="ls-light-scroll flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Indicadores de cambio */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-blue-200/70 bg-blue-500/6 p-3.5">
                  <div className="text-xs text-slate-600">Cargos creados</div>
                  <div className="tabular-nums mt-1 text-lg font-bold text-[#1E3A8A]">
                    {summaryModal.result.newPositionsToCreate.length}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-500/8 p-3.5">
                  <div className="text-xs text-slate-600">Vacantes cubiertas</div>
                  <div className="tabular-nums mt-1 text-lg font-bold text-[#047857]">
                    {summaryModal.result.filledVacancies.length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFD] p-3.5">
                  <div className="text-xs text-slate-600">Nuevos ingresos</div>
                  <div className="tabular-nums mt-1 text-lg font-bold text-slate-900">
                    {summaryModal.result.newHires.length}
                  </div>
                </div>
                <div className="rounded-xl border border-violet-200/80 bg-violet-500/6 p-3.5">
                  <div className="text-xs text-slate-600">Vacantes abiertas</div>
                  <div className="tabular-nums mt-1 text-lg font-bold text-[#6D28D9]">
                    {summaryModal.result.vacanciesDetected.length}
                  </div>
                </div>
              </div>

              {/* Vacantes cubiertas o nuevos ocupantes con botón directo para habilitar firma */}
              {(() => {
                const list = summaryOccupantsToSign(summaryModal.result);
                if (list.length === 0) return null;
                const isVacancyFill = summaryModal.result.filledVacancies.length > 0;
                return (
                  <div>
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-900">
                        <UserPlus size={15} className="text-[#047857]" />
                        {isVacancyFill
                          ? `Vacantes cubiertas (${list.length})`
                          : `Nuevos ocupantes incorporados (${list.length})`}
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleEnableAllNew(list)}
                        className="ls-btn inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-3 text-xs font-semibold text-white hover:bg-[#172554]"
                      >
                        <KeyRound size={12} /> Habilitar acceso para firma a todos
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80">
                      {list.map((item) => {
                        const isEnabled = Boolean(enabledEmpIds[item.employee.id]);
                        return (
                          <div
                            key={item.employee.id}
                            className="ls-row-hover flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-semibold text-slate-900">
                                {item.employee.fullName}
                              </div>
                              <div className="text-xs text-slate-600">
                                {item.positionTitle} ({item.positionCode}) · {item.gerenciaName}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <span className="text-xs text-slate-500">{item.employee.email}</span>
                                <StatusBadge status={item.dcStatusLabel} />
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isEnabled}
                              onClick={() => handleEnableOne(item)}
                              className={`ls-btn inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
                                isEnabled
                                  ? 'border border-emerald-200 bg-emerald-500/10 text-[#047857]'
                                  : 'border border-blue-200 bg-blue-500/8 text-[#1E3A8A] hover:bg-blue-500/15'
                              }`}
                            >
                              {isEnabled ? (
                                <>
                                  <CheckCircle2 size={13} /> Acceso habilitado
                                </>
                              ) : (
                                <>
                                  <KeyRound size={13} /> Habilitar acceso para firma
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-[#F8FAFD] px-6 py-3.5">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    setSummaryModal(null);
                    onNavigate('organigrama');
                  }}
                  className="ls-btn inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white hover:bg-[#172554]"
                >
                  Ver organigrama actualizado <ArrowRight size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSummaryModal(null)}
                className="ls-btn inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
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
