import React, { useState } from 'react';
import {
  Sparkles,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  UserPlus,
  Briefcase,
  UserMinus,
  Download,
  RefreshCw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import StatusBadge from './StatusBadge';
import { SAMPLE_UPDATED_DB_ROWS } from '../data/seedData';
import {
  parseEmployeeFile,
  normalizeRawEmployeeRows,
  reconcileEmployeeDatabase,
} from '../services/aiService';
import type { AIReconciliationResult, AppState } from '../types/hr';

interface AiDatabaseSyncModuleProps {
  state: AppState;
  onCommitDatabaseSync: (reconciliation: AIReconciliationResult, sourceLabel: string) => void;
  onToast?: (msg: string) => void;
}

export default function AiDatabaseSyncModule({
  state,
  onCommitDatabaseSync,
  onToast,
}: AiDatabaseSyncModuleProps) {
  const [reconciliation, setReconciliation] = useState<AIReconciliationResult | null>(null);
  const [sourceLabel, setSourceLabel] = useState('');
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setApplied(false);
    try {
      const normalized = await parseEmployeeFile(file);
      const preview = reconcileEmployeeDatabase(normalized, state);
      setReconciliation(preview);
      setSourceLabel(file.name);
      onToast?.(`Archivo "${file.name}" analizado con IA (${preview.totalRowsParsed} colaboradores).`);
    } catch (err) {
      onToast?.(`Error al leer archivo: ${err instanceof Error ? err.message : 'Formato inválido'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSampleDb = async () => {
    setLoading(true);
    setApplied(false);
    await new Promise((r) => setTimeout(r, 400));
    const normalized = normalizeRawEmployeeRows(SAMPLE_UPDATED_DB_ROWS);
    const preview = reconcileEmployeeDatabase(normalized, state);
    setReconciliation(preview);
    setSourceLabel('Modelo_Libro6_Ficticio_Q4_2026.ods (Muestra)');
    setLoading(false);
    onToast?.('Base de datos modelo Libro6 (datos ficticios Q4 2026) conciliada con IA.');
  };

  const handleDownloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet(SAMPLE_UPDATED_DB_ROWS);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Hoja1');
    XLSX.writeFile(wb, 'Plantilla_Modelo_Libro6_LaSante.xlsx');
    onToast?.('Plantilla oficial compatible con Libro6 descargada (.xlsx).');
  };

  const handleApplySync = () => {
    if (!reconciliation) return;
    onCommitDatabaseSync(reconciliation, sourceLabel);
    setApplied(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            Actualización Automática de Organigramas con IA (Modelo Libro6)
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Compatible directamente con la estructura de <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">Libro6.ods</code> (TIPO NÓMINA, DIRECCIÓN, GERENCIA DPTO., FICHA, CI, CARGO, NIVELES/BANDA_SG, NIVEL lLS, CECO, LOCALIDAD).
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50" onClick={handleDownloadTemplate}>
            <Download size={15} /> Plantilla Modelo Libro6
          </button>
          <button type="button" disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 text-[13px] font-semibold text-white hover:bg-[#0B3A63] disabled:opacity-50" onClick={handleLoadSampleDb}>
            <Sparkles size={15} /> Probar con Muestra Libro6 (Ficticia)
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] px-6 py-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#001B71]">
            <FileSpreadsheet size={24} />
          </div>
          <div>
            <div className="text-[15px] font-bold text-slate-900">
              Subir Base de Datos de Colaboradores (.ods, .xlsx, .xls o .csv)
            </div>
            <p className="mt-1 max-w-xl text-[13px] text-slate-600">
              Concilia automáticamente los 8 organigramas oficiales, vincula ocupantes existentes conservando sus firmas DC, crea nuevos cargos con código P-G-GH-015, identifica vacantes y archiva la versión anterior como OBSOLETO.
            </p>
          </div>
          <label className="inline-flex h-9.5 cursor-pointer items-center gap-2 rounded-lg bg-[#0F4C81] px-4 text-sm font-medium text-white hover:bg-[#0B3A63]">
            <Upload size={15} /> {loading ? 'Analizando registros...' : 'Seleccionar Archivo (.ods / .xlsx / .csv)'}
            <input type="file" accept=".ods,.xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} />
          </label>
        </div>
      </div>

      {reconciliation && (
        <div className="flex flex-col gap-5">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] ${
              applied ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-blue-200 bg-blue-50 text-blue-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {applied ? <CheckCircle2 size={20} /> : <Sparkles size={20} />}
              <div>
                <strong>
                  {applied
                    ? 'Sincronización aplicada y versiones previas archivadas en Repositorio Histórico.'
                    : `Análisis IA completado sobre "${sourceLabel}" (${reconciliation.totalRowsParsed} colaboradores).`}
                </strong>
                <div className="text-xs opacity-85">
                  Verifique cargos nuevos, ingresos y vacantes antes de aplicar la actualización masiva.
                </div>
              </div>
            </div>
            {!applied && (
              <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 text-xs font-semibold text-white hover:bg-[#0F766E]" onClick={handleApplySync}>
                <RefreshCw size={14} /> Aplicar Actualización Masiva al Organigrama
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Nuevos Cargos Detectados</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#0F4C81]"><Briefcase size={15} /></span>
              </div>
              <div className="tabular-nums mt-2 text-[28px] font-bold text-slate-900">{reconciliation.newPositionsToCreate.length}</div>
              <div className="mt-1 text-xs text-slate-500">Se crean en organigrama y marcan DC faltante</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Nuevos Ingresos / Coberturas</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]"><UserPlus size={15} /></span>
              </div>
              <div className="tabular-nums mt-2 text-[28px] font-bold text-slate-900">{reconciliation.newHires.length}</div>
              <div className="mt-1 text-xs text-slate-500">Vinculados automáticamente a su cargo</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Colaboradores Conciliados</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#0F4C81]"><CheckCircle2 size={15} /></span>
              </div>
              <div className="tabular-nums mt-2 text-[28px] font-bold text-slate-900">{reconciliation.updatedEmployees.length}</div>
              <div className="mt-1 text-xs text-slate-500">Conservan historial de firmas DC</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Vacantes Identificadas</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-700"><UserMinus size={15} /></span>
              </div>
              <div className="tabular-nums mt-2 text-[28px] font-bold text-slate-900">{reconciliation.vacanciesDetected.length}</div>
              <div className="mt-1 text-xs text-slate-500">{reconciliation.departedEmployees.length} bajas en gerencias cargadas</div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">Nuevos Cargos Detectados</h2>
                <StatusBadge status={`${reconciliation.newPositionsToCreate.length} nuevos`} />
              </div>
              <div className="flex flex-col gap-2.5 p-5">
                {reconciliation.newPositionsToCreate.length === 0 ? (
                  <p className="text-xs text-slate-500">Todos los cargos del archivo ya existen en la estructura actual.</p>
                ) : (
                  reconciliation.newPositionsToCreate.map((pos) => (
                    <div key={pos.id} className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                      <div className="text-[13.5px] font-bold text-[#001B71]">
                        <span className="tabular-nums">{pos.code}</span> · {pos.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-700">
                        Nivel: {pos.level} · Banda SG {pos.bandaSG} · {pos.sede}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">Nuevos Ocupantes Vinculados</h2>
                <span className="tabular-nums rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  {reconciliation.newHires.length}
                </span>
              </div>
              <div className="flex flex-col gap-2.5 p-5">
                {reconciliation.newHires.length === 0 ? (
                  <p className="text-xs text-slate-500">Sin nuevos ingresos detectados en este archivo.</p>
                ) : (
                  reconciliation.newHires.map((emp) => (
                    <div key={emp.id} className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                      <div className="text-[13.5px] font-bold text-emerald-900">{emp.fullName}</div>
                      <div className="tabular-nums mt-0.5 text-xs text-slate-700">
                        Cargo: <strong>{emp.positionCode} — {emp.positionTitle}</strong> · Ficha {emp.ficha} · CI {emp.ci}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {reconciliation.vacanciesDetected.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-900">
                <AlertTriangle size={16} className="text-amber-600" /> Vacantes identificadas tras conciliación
              </div>
              <div className="flex flex-wrap gap-2">
                {reconciliation.vacanciesDetected.map((p) => (
                  <span key={p.id} className="tabular-nums rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                    {p.code} — {p.title}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
