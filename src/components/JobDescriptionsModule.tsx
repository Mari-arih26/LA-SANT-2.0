import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Sparkles,
  Download,
  Save,
  CheckCircle2,
  Clock,
  PenTool,
  History,
  BookOpen,
  Plus,
  Trash2,
  ArrowLeft,
  Lock,
  Eye,
  Edit3,
  AlertCircle,
  ShieldCheck,
  Search,
  Archive,
  HelpCircle,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Expand,
  X,
  AlertTriangle,
  Send,
} from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import StatusBadge from './StatusBadge';
import SignatureModal from './SignatureModal';
import ApprovalTimeline, { getDCLifecycle } from './ApprovalTimeline';
import {
  ROLES,
  DC_STATUSES,
  SGI_VERBS_BY_LEVEL,
  getActiveManagerEditGrantForDC,
  getActiveManagerSignGrantForDC,
  formatRemainingTime,
} from '../utils/rbac';
import { generateJobDescriptionWithAI } from '../services/aiService';
import { exportDCToDocx, exportDCToPdf } from '../services/exportService';
import type {
  AIDraftResult,
  AppState,
  DCStatus,
  JobDescription,
  NaturalezaAlcance,
  PerfilCargo,
  Position,
  RolePermissions,
  SignaturePayload,
  UserProfile,
} from '../types/hr';

const STATUS_OPTIONS: DCStatus[] = Object.values(DC_STATUSES);

const AUTOAYUDA = {
  proposito:
    'El propósito general o misión es una declaración sucinta de la razón de ser del cargo (máximo 3 líneas en tercera persona). Contiene 3 elementos: Acción (¿Qué? Máx. 3 verbos) + Función (¿Dónde?) = Resultado (¿Para qué?).',
  finalidades:
    'Indican los procesos medulares bajo responsabilidad del cargo en 2 columnas: Acción y Función (¿Qué hace?) y Resultado (¿Para qué lo hace?). Según P-G-GH-015 §4.2.1.3 se establecen hasta un máximo de 7 finalidades clave.',
  naturaleza:
    '4.1 Entorno (mercado, productos, planta, confidencialidad) · 4.2 Actividades (bloque de tareas clave) · 4.3 Autoridad y Autonomía (regulaciones legales BPM/BPL/LOTTT y libertad para decidir) · 4.4 Dimensión (si maneja o no presupuesto e impacto) · 4.5 Organización (cargos que dependen del puesto, o "No Aplica") · 4.6 Otros Roles (Comités BPM, SSL, atención a entes del Estado).',
  relaciones:
    '5.1 Internas: contactos frecuentes con otras unidades/cargos (NO incluye supervisor ni colaboradores inmediatos). 5.2 Externas: contactos fuera de la empresa (MPPS, INHRR, RUSQC, SENIAT, proveedores, clientes).',
  perfil:
    '6.1 Nivel Educativo (título requerido) · 6.2 Experiencia (años y tipo de empresa) · 6.3 Conocimientos técnicos y normativos · 6.4 Habilidades y Destrezas (según P-G-GH-015 §4.2.1.6 no debe superar 7 habilidades clave).',
};

function AutoHelpBox({ show, text }: { show: boolean; text: string }) {
  if (!show) return null;
  return (
    <div className="no-print mt-2 flex items-start gap-2 rounded-md border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-2 text-xs leading-relaxed text-[#6D28D9]">
      <HelpCircle size={14} className="mt-0.5 shrink-0" />
      <span><strong>Autoayuda SGI (P-G-GH-015):</strong> {text}</span>
    </div>
  );
}

interface JobDescriptionsModuleProps {
  user: UserProfile;
  state: AppState;
  permissions: RolePermissions;
  initialSelectedDcId: string | null;
  onClearInitialSelection: () => void;
  onSaveDC: (draft: JobDescription, opts?: { isManagerEdit?: boolean }) => Promise<void>;
  onValidateDCByManager: (dcId: string, sig: SignaturePayload) => Promise<void>;
  onSignDCByEmployee: (dcId: string, employeeId: string, sig: SignaturePayload) => Promise<void>;
  onArchiveAndBumpDC: (dcId: string) => void;
  onCreateDCForPosition: (pos: Position) => void;
  onDeleteDC?: (dcId: string) => Promise<void> | void;
  onQuickGrantManagerDCStage?: (dcId: string, stage: 'gerente_dc_edit' | 'gerente_dc_sign') => void;
  onToast?: (msg: string) => void;
}

export default function JobDescriptionsModule({
  user,
  state,
  permissions,
  initialSelectedDcId,
  onClearInitialSelection,
  onSaveDC,
  onValidateDCByManager,
  onSignDCByEmployee,
  onArchiveAndBumpDC,
  onCreateDCForPosition,
  onDeleteDC,
  onQuickGrantManagerDCStage,
  onToast,
}: JobDescriptionsModuleProps) {
  const isManager = user.role === ROLES.GERENTE_AREA;
  const isAuditor = user.role === ROLES.AUDITOR_SGC;
  const isAdmin = user.role === ROLES.ADMIN_PLANIFICACION;
  const canDeleteDC = Boolean(permissions.canDeleteArchiveDC && onDeleteDC);

  const [selectedDcId, setSelectedDcId] = useState<string | null>(initialSelectedDcId);
  const [search, setSearch] = useState('');
  const [filterGerencia, setFilterGerencia] = useState(isManager && user.gerenciaId ? user.gerenciaId : 'all');
  const [filterStatus, setFilterStatus] = useState('all');

  const [draft, setDraft] = useState<JobDescription | null>(null);
  const [viewMode, setViewMode] = useState<'preview' | 'edit'>('preview');
  const [showAutoayuda, setShowAutoayuda] = useState(false);
  const [saving, setSaving] = useState(false);

  const [aiMode, setAiMode] = useState<'structured' | 'independent'>('structured');
  const [aiNotes, setAiNotes] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AIDraftResult | null>(null);
  const [signAction, setSignAction] = useState<'manager' | 'employee' | null>(null);
  const [dcToDelete, setDcToDelete] = useState<JobDescription | null>(null);
  const [deletingDC, setDeletingDC] = useState(false);
  const [exportingDoc, setExportingDoc] = useState<'docx' | 'pdf' | null>(null);
  const [widePreview, setWidePreview] = useState(false);
  const [docZoom, setDocZoom] = useState(100);
  const [fullscreenReading, setFullscreenReading] = useState(false);

  useEffect(() => {
    if (isManager && user.gerenciaId) {
      setFilterGerencia(user.gerenciaId);
    }
  }, [isManager, user.gerenciaId]);

  useEffect(() => {
    if (initialSelectedDcId) {
      setSelectedDcId(initialSelectedDcId);
      onClearInitialSelection();
    }
  }, [initialSelectedDcId, onClearInitialSelection]);

  const currentDC = useMemo(
    () => state.jobDescriptions.find((d) => d.id === selectedDcId) ?? null,
    [state.jobDescriptions, selectedDcId]
  );

  const activeManagerEditGrant = useMemo(() => {
    if (!isManager || !currentDC) return undefined;
    return getActiveManagerEditGrantForDC(state.temporaryAccess, user.email, currentDC.id, user.uid);
  }, [isManager, currentDC, state.temporaryAccess, user.email, user.uid]);

  const activeManagerSignGrant = useMemo(() => {
    if (!isManager || !currentDC) return undefined;
    return getActiveManagerSignGrantForDC(state.temporaryAccess, user.email, currentDC.id, user.uid);
  }, [isManager, currentDC, state.temporaryAccess, user.email, user.uid]);

  const canEditCurrentDC = Boolean(currentDC && (isAdmin || (isManager && activeManagerEditGrant)));

  useEffect(() => {
    if (currentDC) {
      setDraft(JSON.parse(JSON.stringify(currentDC)) as JobDescription);
      setAiResult(null);
      setViewMode(isAdmin || (isManager && activeManagerEditGrant) ? 'edit' : 'preview');
    } else {
      setDraft(null);
    }
  }, [
    currentDC?.id,
    currentDC?.updatedAt,
    currentDC?.status,
    currentDC?.collaboratorSignatures.length,
    currentDC?.managerValidation.validatedAt,
    currentDC?.managerChangeLogs.length,
    Boolean(activeManagerEditGrant),
  ]);

  const visibleDCs = useMemo(() => {
    return state.jobDescriptions
      .filter((dc) => {
        if (isManager && dc.gerenciaId !== user.gerenciaId) return false;
        if (filterGerencia !== 'all' && dc.gerenciaId !== filterGerencia) return false;
        if (filterStatus !== 'all' && dc.status !== filterStatus) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            dc.title.toLowerCase().includes(q) ||
            dc.sgiCode.toLowerCase().includes(q) ||
            dc.gerenciaName.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.sgiCode.localeCompare(b.sgiCode));
  }, [state.jobDescriptions, isManager, user.gerenciaId, filterGerencia, filterStatus, search]);

  const positionsMissingDC = useMemo(() => state.positions.filter((p) => !p.dcId), [state.positions]);

  const handleSave = async () => {
    if (!draft || !canEditCurrentDC) return;
    setSaving(true);
    try {
      await onSaveDC(draft, { isManagerEdit: isManager });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAI = async () => {
    if (!draft) return;
    setAiLoading(true);
    try {
      const ger = state.gerencias.find((g) => g.id === draft.gerenciaId);
      const existingGerenciaDCs = state.jobDescriptions.filter(
        (d) => d.gerenciaId === draft.gerenciaId && d.id !== draft.id && d.status !== DC_STATUSES.OBSOLETA
      );
      const existingGerenciaPositions = state.positions.filter((p) => p.gerenciaId === draft.gerenciaId);
      const generated = await generateJobDescriptionWithAI({
        mode: aiMode,
        title: draft.title,
        level: draft.level,
        gerencia: ger,
        department: draft.department,
        reportsTo: draft.reportsTo,
        customNotes: aiNotes,
        existingGerenciaDCs,
        existingGerenciaPositions,
      });
      setAiResult(generated);
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiProposal = () => {
    if (!aiResult || !draft) return;
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            purpose: aiResult.purpose,
            finalidades: aiResult.finalidades,
            naturalezaAlcance: aiResult.naturalezaAlcance,
            relaciones: aiResult.relaciones,
            perfil: aiResult.perfil,
          }
        : null
    );
    setViewMode('edit');
    onToast?.('Propuesta IA (formato E-G-GH-015#1 v.1) aplicada. Revise y haga clic en Guardar.');
  };

  const handleExportDocx = async () => {
    setExportingDoc('docx');
    try {
      await exportDCToDocx(draft ?? currentDC!, permissions);
      onToast?.('Descripción de Cargo exportada en formato oficial Word (.docx) con logo La Santé.');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar Word.');
    } finally {
      setExportingDoc(null);
    }
  };

  const handleExportPdf = async () => {
    setExportingDoc('pdf');
    try {
      await exportDCToPdf(draft ?? currentDC!, permissions);
      onToast?.('Descripción de Cargo exportada en formato oficial PDF (E-G-GH-015#1 v.1).');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar PDF.');
    } finally {
      setExportingDoc(null);
    }
  };

  const deleteDCModal =
    dcToDelete && onDeleteDC ? (() => {
      const linkedPos = state.positions.find(
        (p) => p.dcId === dcToDelete.id || p.id === dcToDelete.positionId
      );
      return (
        <div
          className="ls-modal-backdrop no-print fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dc-modal-title"
          onClick={() => !deletingDC && setDcToDelete(null)}
        >
          <div
            className="ls-modal ls-modal-panel flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 border-b border-slate-100 bg-[#F8FAFD] px-6 py-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-[#B91C1C]">
                <AlertTriangle size={20} />
              </div>
              <div className="flex-1">
                <h3 id="delete-dc-modal-title" className="text-[16px] font-bold text-slate-900">
                  Eliminar Descripción de Cargo
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Esta acción eliminará el documento de Firestore de forma permanente.
                </p>
              </div>
              <button
                type="button"
                disabled={deletingDC}
                onClick={() => setDcToDelete(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-col gap-3.5 px-6 py-5 text-[13px]">
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                <div className="tabular-nums text-xs font-semibold text-[#1E3A8A]">
                  {dcToDelete.sgiCode} · {dcToDelete.version}
                </div>
                <div className="mt-0.5 text-[14.5px] font-bold text-slate-900">{dcToDelete.title}</div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {dcToDelete.gerenciaName} · Estatus actual: {dcToDelete.status}
                </div>
              </div>

              {linkedPos && (
                <div className="rounded-xl border border-amber-200 bg-amber-500/[0.06] p-3 text-xs text-[#92400E]">
                  El cargo <strong>{linkedPos.code} — {linkedPos.title}</strong> permanece activo en el organigrama y volverá automáticamente al estatus <strong>&quot;DC faltante por crear&quot;</strong> en el panel de métricas.
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-[#F8FAFD] px-6 py-3.5">
              <button
                type="button"
                disabled={deletingDC}
                onClick={() => setDcToDelete(null)}
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingDC}
                onClick={async () => {
                  setDeletingDC(true);
                  try {
                    await onDeleteDC(dcToDelete.id);
                    if (selectedDcId === dcToDelete.id) {
                      setSelectedDcId(null);
                    }
                    setDcToDelete(null);
                  } finally {
                    setDeletingDC(false);
                  }
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 text-[13px] font-semibold text-white transition hover:bg-[#991B1B] disabled:opacity-50"
              >
                <Trash2 size={14} />
                {deletingDC ? 'Eliminando...' : 'Eliminar Descripción de Cargo'}
              </button>
            </div>
          </div>
        </div>
      );
    })() : null;

  if (currentDC && draft) {
    const isEditing = viewMode === 'edit' && canEditCurrentDC;
    const positionEmployees = state.employees.filter((e) => e.positionId === currentDC.positionId);
    const currentUserEmployee = state.employees.find(
      (e) => e.email.toLowerCase() === user.email.toLowerCase() && e.positionId === currentDC.positionId
    );
    const canManagerValidateNow = Boolean(
      (isAdmin || (isManager && activeManagerSignGrant && user.gerenciaId === currentDC.gerenciaId)) &&
        !currentDC.managerValidation.validated
    );

    const finalidadesCount = draft.finalidades.length;
    const habilidadesCount = draft.perfil.habilidades
      .split(/[,.;]+/)
      .map((s) => s.trim())
      .filter(Boolean).length;
    const suggestedVerbs = SGI_VERBS_BY_LEVEL[draft.level] ?? [];

    const sectionBoxCls = 'overflow-hidden rounded-lg border border-slate-300 bg-white';
    const sectionHeaderCls =
      'relative flex items-center justify-center bg-[#1E3A8A] px-4 py-2 text-center text-xs font-bold uppercase tracking-wider text-white';

    return (
      <div
        className={`flex flex-col gap-6 ${
          fullscreenReading
            ? 'fixed inset-0 z-50 overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6'
            : ''
        }`}
      >
        <div className="no-print flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            {fullscreenReading ? (
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
                onClick={() => setFullscreenReading(false)}
              >
                <X size={14} /> Salir de pantalla completa
              </button>
            ) : (
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                onClick={() => setSelectedDcId(null)}
              >
                <ArrowLeft size={14} /> Volver al listado
              </button>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#1E3A8A]">
                  {draft.sgiCode}
                </span>
                <span className="tabular-nums rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {draft.version}
                </span>
                <StatusBadge status={draft.status} />
              </div>
              <h1 className="mt-1 text-lg font-bold text-[#1E3A8A]">{draft.title}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Controles de zoom + ajustar + pantalla completa */}
            <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#DDD6FE] bg-white">
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center text-[#6D28D9] hover:bg-[#F5F3FF]"
                onClick={() => setDocZoom((z) => Math.max(75, z - 10))}
                title="Alejar documento"
                aria-label="Alejar documento"
              >
                <ZoomOut size={13} />
              </button>
              <button
                type="button"
                className="tabular-nums h-8 border-x border-[#DDD6FE] px-2.5 text-xs font-semibold text-[#1E3A8A] hover:bg-[#EFF6FF]"
                onClick={() => setDocZoom(100)}
                title="Ajustar al 100%"
              >
                {docZoom}%
              </button>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center text-[#6D28D9] hover:bg-[#F5F3FF]"
                onClick={() => setDocZoom((z) => Math.min(125, z + 10))}
                title="Acercar documento"
                aria-label="Acercar documento"
              >
                <ZoomIn size={13} />
              </button>
            </div>

            <button
              type="button"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                fullscreenReading
                  ? 'bg-[#6D28D9] text-white'
                  : 'border border-[#DDD6FE] bg-white text-[#6D28D9] hover:bg-[#F5F3FF]'
              }`}
              onClick={() => setFullscreenReading((v) => !v)}
              title="Modo lectura a pantalla completa"
            >
              <Expand size={13} />
              {fullscreenReading ? 'Salir' : 'Pantalla completa'}
            </button>

            {!fullscreenReading && (
              <button
                type="button"
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                  widePreview
                    ? 'bg-[#1E3A8A] text-white hover:bg-[#1D4ED8]'
                    : 'border border-[#DBEAFE] bg-white text-[#1E3A8A] hover:bg-[#EFF6FF]'
                }`}
                onClick={() => setWidePreview((v) => !v)}
                title="Ampliar vista previa del documento sin recortes"
              >
                {widePreview ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                {widePreview ? 'Mostrar panel lateral' : 'Vista amplia'}
              </button>
            )}

            <button
              type="button"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                showAutoayuda
                  ? 'bg-[#6D28D9] text-white hover:bg-[#5B21B6]'
                  : 'border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE]'
              }`}
              onClick={() => setShowAutoayuda((v) => !v)}
            >
              <BookOpen size={13} /> {showAutoayuda ? 'Ocultar Autoayuda' : 'Autoayuda SGI'}
            </button>

            {canEditCurrentDC && (
              <div className="inline-flex overflow-hidden rounded-lg border border-[#DBEAFE]">
                <button
                  type="button"
                  className={`inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold transition ${
                    viewMode === 'edit' ? 'bg-[#1D4ED8] text-white' : 'bg-white text-slate-600 hover:bg-[#EFF6FF]'
                  }`}
                  onClick={() => setViewMode('edit')}
                >
                  <Edit3 size={13} /> Editor
                </button>
                <button
                  type="button"
                  className={`inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold transition ${
                    viewMode === 'preview' ? 'bg-[#1D4ED8] text-white' : 'bg-white text-slate-600 hover:bg-[#EFF6FF]'
                  }`}
                  onClick={() => setViewMode('preview')}
                >
                  <Eye size={13} /> Vista Previa
                </button>
              </div>
            )}

            {permissions.canDownloadFiles ? (
              <div className="flex items-center gap-1.5 border-l border-slate-200 pl-2">
                <button
                  type="button"
                  disabled={exportingDoc !== null}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:opacity-50"
                  onClick={handleExportDocx}
                >
                  <Download size={13} /> {exportingDoc === 'docx' ? 'Generando...' : 'Word (.docx)'}
                </button>
                <button
                  type="button"
                  disabled={exportingDoc !== null}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-3 text-xs font-semibold text-[#047857] transition hover:bg-[#D1FAE5] disabled:opacity-50"
                  onClick={handleExportPdf}
                >
                  <Download size={13} /> {exportingDoc === 'pdf' ? 'Generando...' : 'PDF'}
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#B45309]">
                <Lock size={12} /> Descarga bloqueada (Auditoría)
              </span>
            )}

            {canEditCurrentDC && (
              <button
                type="button"
                disabled={saving}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1E3A8A] disabled:opacity-50"
                onClick={handleSave}
              >
                <Save size={13} />{' '}
                {saving
                  ? 'Guardando...'
                  : isManager
                    ? 'Guardar edición y enviar a Gestión Humana'
                    : 'Guardar Cambios'}
              </button>
            )}

            {canManagerValidateNow && (
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 text-xs font-semibold text-white transition hover:bg-[#047857]"
                onClick={() => setSignAction('manager')}
              >
                <PenTool size={13} /> Añadir firma de aprobación
              </button>
            )}

            {canDeleteDC && (
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-[#B91C1C] transition hover:bg-red-50"
                onClick={() => setDcToDelete(currentDC)}
                title="Eliminar Descripción de Cargo"
              >
                <Trash2 size={13} /> Eliminar
              </button>
            )}
          </div>
        </div>

        {/* Línea de tiempo visual del ciclo de aprobación de la DC */}
        <ApprovalTimeline entityType="dc" {...getDCLifecycle(draft)} compact={fullscreenReading} />

        {isManager &&
          (activeManagerSignGrant && !currentDC.managerValidation.validated ? (
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-500/[0.06] px-4 py-3 text-[13px] text-[#047857]">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#059669]" />
                <div>
                  <strong>Paso B activo — Permiso para Firmar DC ({formatRemainingTime(activeManagerSignGrant.expiresAt)}):</strong>{' '}
                  Gestión Humana revisó y validó el contenido de esta DC. Ya puede añadir su firma de aprobación (&quot;Revisado y Aprobado por&quot;).
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSignAction('manager')}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#059669] px-3 text-xs font-semibold text-white hover:bg-[#047857]"
              >
                <PenTool size={13} /> Añadir firma de aprobación
              </button>
            </div>
          ) : activeManagerEditGrant ? (
            <div className="no-print flex items-start gap-2.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-3 text-[13px] text-[#6D28D9]">
              <Clock size={16} className="mt-0.5 shrink-0" />
              <div>
                <strong>Paso A activo — Permiso de Edición ({formatRemainingTime(activeManagerEditGrant.expiresAt)}):</strong>{' '}
                Edite las funciones, perfil o indicadores y presione <strong>&quot;Guardar edición y enviar a Gestión Humana&quot;</strong>. La firma final (&quot;Revisado y Aprobado por&quot;) se habilitará cuando Gestión Humana valide los cambios.
              </div>
            </div>
          ) : (
            <div className="no-print flex items-start gap-2.5 rounded-lg border border-amber-200 bg-[#FEF3C7] px-4 py-3 text-[13px] text-[#B45309]">
              <Lock size={16} className="mt-0.5 shrink-0" />
              <div>
                <strong>Modo solo lectura:</strong> Esperando que Gestión Humana habilite edición (Paso A) o firma de aprobación (Paso B) sobre esta DC.
              </div>
            </div>
          ))}

        {/* VISTA DIVIDIDA / VISTA AMPLIA: HOJA CARTA OFICIAL + PANEL DE CONTROL COMPACTO */}
        <div
          className={`grid grid-cols-1 items-start gap-6 ${
            widePreview || fullscreenReading ? 'mx-auto w-full max-w-5xl' : 'xl:grid-cols-[minmax(0,1fr)_310px]'
          }`}
        >
          <div className="overflow-x-auto pb-2">
            <article
              className="overflow-hidden rounded-xl border border-slate-300 bg-white font-sans text-[13.5px] leading-relaxed text-slate-900 shadow-sm"
              style={{ zoom: docZoom / 100 }}
            >
              {/* Membrete oficial E-G-GH-015#1 v.1 */}
              <div className="grid grid-cols-1 border-b-2 border-[#1E3A8A] md:grid-cols-[190px_1fr_215px]">
                <div className="flex items-center justify-center border-b border-slate-200 p-4 md:border-r md:border-b-0">
                  <LaSanteLogo height={30} showSubtitle={false} />
                </div>
                <div className="flex flex-col items-center justify-center border-b border-slate-200 p-4 text-center md:border-r md:border-b-0">
                  <div className="text-[15px] font-bold tracking-wide text-[#1E3A8A]">DESCRIPCIÓN DE CARGOS</div>
                  <div className="mt-0.5 text-[13.5px] font-semibold text-slate-900">{draft.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Procedimiento {draft.procedureCode ?? 'P-G-GH-015 v.4'} · Laboratorios La Santé C.A.
                  </div>
                </div>
                <div className="tabular-nums flex flex-col justify-center gap-0.5 bg-[#EFF6FF]/45 p-3.5 text-xs">
                  <div><strong>Formato:</strong> {draft.formatCode ?? 'E – G – GH – 015#1 v.1'}</div>
                  <div><strong>Código DC:</strong> <span className="font-semibold text-[#1E3A8A]">{draft.sgiCode}</span></div>
                  <div><strong>Versión:</strong> {draft.version} · <strong>Creación:</strong> {draft.createdAt}</div>
                  <div><strong>Validación:</strong> {draft.validatedAt ?? 'Pendiente'}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 border-b border-slate-300 bg-slate-100 text-center text-[11px] text-slate-700 md:grid-cols-3">
                <div className="border-b border-slate-300 px-3 py-1.5 md:border-r md:border-b-0">
                  <strong>Realizado por:</strong> Gerente de Compensación, Beneficios y Nómina
                </div>
                <div className="border-b border-slate-300 px-3 py-1.5 md:border-r md:border-b-0">
                  <strong>Revisado por:</strong> Aseguramiento de la Calidad
                </div>
                <div className="px-3 py-1.5">
                  <strong>Aprobado por:</strong> COMITÉ DE APROBACIÓN
                </div>
              </div>

              <div className="flex flex-col gap-5 p-6">
                {showAutoayuda && suggestedVerbs.length > 0 && (
                  <div className="no-print flex flex-col gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] p-3 text-xs text-[#6D28D9]">
                    <div className="font-bold">Anexo N° 2 (P-G-GH-015) — Verbos sugeridos para nivel "{draft.level}":</div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedVerbs.map((v) => (
                        <span key={v} className="rounded-full border border-[#DDD6FE] bg-white px-2.5 py-0.5 font-semibold text-[#6D28D9]">
                          {v}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* CUADRO 1: IDENTIFICACIÓN DEL CARGO */}
                <section className={sectionBoxCls}>
                  <div className={sectionHeaderCls}>1. Identificación del Cargo</div>
                  <div className="grid grid-cols-1 gap-3.5 bg-[#EFF6FF]/20 p-4 md:grid-cols-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-500">Unidad (Gerencia)</div>
                      <div className="mt-0.5 text-[13.5px] font-semibold text-slate-900">{draft.gerenciaName}</div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-500">Código (P-G-GH-015)</div>
                      {isEditing && isAdmin ? (
                        <input className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13.5px] focus:border-[#1D4ED8] focus:outline-none" value={draft.sgiCode} onChange={(e) => setDraft({ ...draft, sgiCode: e.target.value.toUpperCase() })} />
                      ) : (
                        <div className="tabular-nums mt-0.5 text-[13.5px] font-bold text-[#1E3A8A]">{draft.sgiCode}</div>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-500">Cargo</div>
                      {isEditing && isAdmin ? (
                        <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13.5px]" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                      ) : (
                        <div className="mt-0.5 text-[13.5px] font-bold text-slate-900">{draft.title}</div>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-500">Suplente</div>
                      {isEditing ? (
                        <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13.5px]" value={draft.suplente ?? ''} onChange={(e) => setDraft({ ...draft, suplente: e.target.value })} placeholder="Cargo suplente o No Aplica" />
                      ) : (
                        <div className="mt-0.5 text-[13.5px] font-medium text-slate-800">{draft.suplente ?? 'No Aplica'}</div>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-500">Localización</div>
                      {isEditing ? (
                        <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13.5px]" value={draft.sede} onChange={(e) => setDraft({ ...draft, sede: e.target.value })} />
                      ) : (
                        <div className="mt-0.5 text-[13.5px] font-medium text-slate-800">{draft.sede}</div>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-500">Reporta a</div>
                      {isEditing ? (
                        <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13.5px]" value={draft.reportsTo} onChange={(e) => setDraft({ ...draft, reportsTo: e.target.value })} />
                      ) : (
                        <div className="mt-0.5 text-[13.5px] font-medium text-slate-800">{draft.reportsTo}</div>
                      )}
                    </div>
                  </div>
                </section>

                {/* CUADRO 2: PROPÓSITO GENERAL */}
                <section className={sectionBoxCls}>
                  <div className={sectionHeaderCls}>
                    <span>2. Propósito General</span>
                  </div>
                  <div className="p-4">
                    <AutoHelpBox show={showAutoayuda} text={AUTOAYUDA.proposito} />
                    <div className={showAutoayuda ? 'mt-2.5' : ''}>
                      {isEditing ? (
                        <textarea className="w-full rounded-lg border border-slate-300 p-2.5 text-[13.5px] leading-relaxed focus:border-[#1D4ED8] focus:outline-none" rows={3} value={draft.purpose} onChange={(e) => setDraft({ ...draft, purpose: e.target.value })} />
                      ) : (
                        <p className="text-[13.5px] leading-relaxed text-slate-900">{draft.purpose}</p>
                      )}
                    </div>
                  </div>
                </section>

                {/* CUADRO 3: FINALIDADES (2 COLUMNAS) */}
                <section className={sectionBoxCls}>
                  <div className={sectionHeaderCls}>
                    <span>
                      3. Finalidades{' '}
                      <span className={`tabular-nums font-medium normal-case ${finalidadesCount > 7 ? 'text-red-200' : 'text-[#DBEAFE]'}`}>
                        ({finalidadesCount}/7)
                      </span>
                    </span>
                    {isEditing && (
                      <button
                        type="button"
                        className="no-print absolute right-2.5 inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold normal-case text-white hover:bg-white/25"
                        onClick={() => setDraft({ ...draft, finalidades: [...draft.finalidades, { accionFuncion: '', resultado: '' }] })}
                      >
                        <Plus size={12} /> Añadir
                      </button>
                    )}
                  </div>
                  <div className="p-0">
                    {showAutoayuda && (
                      <div className="px-4 pt-3">
                        <AutoHelpBox show={showAutoayuda} text={AUTOAYUDA.finalidades} />
                      </div>
                    )}
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-[13.5px] leading-relaxed">
                        <thead>
                          <tr className="border-b border-slate-300 bg-[#EFF6FF]/65 text-center text-[11.5px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                            <th className="w-[54%] border-r border-slate-200 px-3 py-2.5">ACCIÓN Y FUNCIÓN (¿Qué Hace?)</th>
                            <th className="w-[42%] px-3 py-2.5">RESULTADO (¿Para Qué Lo Hace?)</th>
                            {isEditing && <th className="w-11 px-2 py-2.5" />}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {draft.finalidades.map((f, idx) => (
                            <tr key={idx}>
                              <td className="border-r border-slate-200 p-3 align-top">
                                {isEditing ? (
                                  <textarea
                                    className="w-full rounded-md border border-slate-300 p-2 text-[13.5px] leading-relaxed focus:border-[#1D4ED8] focus:outline-none"
                                    rows={3}
                                    value={f.accionFuncion}
                                    onChange={(e) => {
                                      const next = [...draft.finalidades];
                                      next[idx] = { ...next[idx], accionFuncion: e.target.value };
                                      setDraft({ ...draft, finalidades: next });
                                    }}
                                  />
                                ) : (
                                  <div>{f.accionFuncion}</div>
                                )}
                              </td>
                              <td className="p-3 align-top text-slate-800">
                                {isEditing ? (
                                  <textarea
                                    className="w-full rounded-md border border-slate-300 p-2 text-[13.5px] leading-relaxed focus:border-[#1D4ED8] focus:outline-none"
                                    rows={3}
                                    value={f.resultado}
                                    onChange={(e) => {
                                      const next = [...draft.finalidades];
                                      next[idx] = { ...next[idx], resultado: e.target.value };
                                      setDraft({ ...draft, finalidades: next });
                                    }}
                                  />
                                ) : (
                                  <div>{f.resultado}</div>
                                )}
                              </td>
                              {isEditing && (
                                <td className="p-2 align-top">
                                  <button
                                    type="button"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-red-700 hover:bg-red-50"
                                    onClick={() => setDraft({ ...draft, finalidades: draft.finalidades.filter((_, i) => i !== idx) })}
                                    aria-label="Eliminar finalidad"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>

                {/* CUADRO 4: NATURALEZA Y ALCANCE */}
                <section className={sectionBoxCls}>
                  <div className={sectionHeaderCls}>4. Naturaleza y Alcance</div>
                  <div className="flex flex-col divide-y divide-slate-200 p-4">
                    {showAutoayuda && (
                      <div className="pb-3">
                        <AutoHelpBox show={showAutoayuda} text={AUTOAYUDA.naturaleza} />
                      </div>
                    )}
                    {(
                      [
                        ['entorno', '4.1 ENTORNO'],
                        ['actividades', '4.2 ACTIVIDADES'],
                        ['autoridadAutonomia', '4.3 AUTORIDAD Y AUTONOMÍA'],
                        ['dimension', '4.4 DIMENSIÓN'],
                        ['organizacion', '4.5 ORGANIZACIÓN'],
                        ['otrosRoles', '4.6 OTROS ROLES'],
                      ] as Array<[keyof NaturalezaAlcance, string]>
                    ).map(([fieldKey, label]) => (
                      <div key={fieldKey} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
                        <label className="text-xs font-bold text-[#1E3A8A]">{label}</label>
                        {isEditing ? (
                          <textarea
                            className="w-full rounded-lg border border-slate-300 p-2.5 text-[13.5px] leading-relaxed focus:border-[#1D4ED8] focus:outline-none"
                            rows={fieldKey === 'actividades' ? 4 : 2}
                            value={draft.naturalezaAlcance[fieldKey]}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                naturalezaAlcance: { ...draft.naturalezaAlcance, [fieldKey]: e.target.value },
                              })
                            }
                          />
                        ) : (
                          <p className="text-[13.5px] leading-relaxed text-slate-900">
                            {draft.naturalezaAlcance[fieldKey] || 'No Aplica.'}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                {/* CUADRO 5: RELACIONES */}
                <section className={sectionBoxCls}>
                  <div className={sectionHeaderCls}>5. Relaciones</div>
                  <div className="p-4">
                    {showAutoayuda && (
                      <div className="mb-3">
                        <AutoHelpBox show={showAutoayuda} text={AUTOAYUDA.relaciones} />
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                        <label className="text-xs font-bold text-[#1E3A8A]">5.1 INTERNAS</label>
                        {isEditing ? (
                          <textarea className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-[13.5px] leading-relaxed" rows={3} value={draft.relaciones.internas} onChange={(e) => setDraft({ ...draft, relaciones: { ...draft.relaciones, internas: e.target.value } })} />
                        ) : (
                          <p className="text-[13.5px] leading-relaxed text-slate-800">{draft.relaciones.internas || '—'}</p>
                        )}
                      </div>
                      <div className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                        <label className="text-xs font-bold text-[#1E3A8A]">5.2 EXTERNAS</label>
                        {isEditing ? (
                          <textarea className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-[13.5px] leading-relaxed" rows={3} value={draft.relaciones.externas} onChange={(e) => setDraft({ ...draft, relaciones: { ...draft.relaciones, externas: e.target.value } })} />
                        ) : (
                          <p className="text-[13.5px] leading-relaxed text-slate-800">{draft.relaciones.externas || 'No Aplica.'}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </section>

                {/* CUADRO 6: PERFIL DEL CARGO */}
                <section className={sectionBoxCls}>
                  <div className={sectionHeaderCls}>
                    <span>
                      6. Perfil del Cargo{' '}
                      <span className={`tabular-nums font-medium normal-case ${habilidadesCount > 7 ? 'text-red-200' : 'text-[#DBEAFE]'}`}>
                        (Habilidades: {habilidadesCount}/7)
                      </span>
                    </span>
                  </div>
                  <div className="p-4">
                    {showAutoayuda && (
                      <div className="mb-3">
                        <AutoHelpBox show={showAutoayuda} text={AUTOAYUDA.perfil} />
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {(
                        [
                          ['nivelEducativo', '6.1 NIVEL EDUCATIVO'],
                          ['experiencia', '6.2 EXPERIENCIA (EN AÑOS)'],
                          ['conocimientos', '6.3 CONOCIMIENTOS'],
                          ['habilidades', '6.4 HABILIDADES (Máx. 7)'],
                        ] as Array<[keyof PerfilCargo, string]>
                      ).map(([k, lbl]) => (
                        <div key={k} className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                          <label className="text-xs font-bold text-[#1E3A8A]">{lbl}</label>
                          {isEditing ? (
                            <textarea className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-[13.5px] leading-relaxed" rows={3} value={draft.perfil[k]} onChange={(e) => setDraft({ ...draft, perfil: { ...draft.perfil, [k]: e.target.value } })} />
                          ) : (
                            <p className="text-[13.5px] leading-relaxed text-slate-800">{draft.perfil[k] || '—'}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                {/* BLOQUE DE APROBACIÓN Y FIRMAS DIGITALES OFICIALES */}
                <section className={sectionBoxCls}>
                  <div className={sectionHeaderCls}>Aprobación y Firmas Digitales Oficiales (E-G-GH-015#1)</div>
                  <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-3">
                    <div className="rounded-lg border border-slate-300 bg-slate-50 p-3">
                      <div className="border-b border-slate-200 pb-1.5 text-center text-xs font-bold text-[#1E3A8A]">Elaborado por:</div>
                      <div className="mt-2 text-xs font-semibold text-slate-900">{draft.elaboratedBy}</div>
                      <div className="tabular-nums mt-1 text-[11.5px] text-slate-500">Fecha: {draft.createdAt}</div>
                    </div>

                    <div className={`rounded-lg border p-3 ${draft.managerValidation.validated ? 'border-[#D1FAE5] bg-[#ECFDF5]' : 'border-amber-200 bg-[#FEF3C7]/60'}`}>
                      <div className="border-b border-slate-200 pb-1.5 text-center text-xs font-bold text-[#1E3A8A]">Revisado y Aprobado por:</div>
                      {draft.managerValidation.validated ? (
                        <>
                          {draft.managerValidation.signatureDataUrl && (
                            <img src={draft.managerValidation.signatureDataUrl} alt="Firma Gerente" className="mx-auto mt-2 max-h-12 max-w-full rounded border border-[#D1FAE5] bg-white object-contain p-1" />
                          )}
                          <div className="mt-1.5 text-xs font-semibold text-[#047857]">{draft.managerValidation.validatedBy}</div>
                          <div className="tabular-nums text-[11px] text-slate-600">
                            {draft.managerValidation.validatedAt ? new Date(draft.managerValidation.validatedAt).toLocaleString('es-VE') : ''}
                          </div>
                        </>
                      ) : (
                        <div className="mt-2 text-xs text-[#B45309]">Pendiente firma del Gerente de Área.</div>
                      )}
                    </div>

                    <div className={`rounded-lg border p-3 ${draft.collaboratorSignatures.length > 0 ? 'border-[#D1FAE5] bg-[#ECFDF5]' : 'border-slate-300 bg-slate-50'}`}>
                      <div className="border-b border-slate-200 pb-1.5 text-center text-xs font-bold text-[#1E3A8A]">
                        Ocupante ({draft.collaboratorSignatures.length}/{positionEmployees.length}):
                      </div>
                      {draft.collaboratorSignatures.length === 0 ? (
                        <div className="mt-2 text-xs text-slate-500">Pendiente firma del colaborador.</div>
                      ) : (
                        <div className="mt-2 flex flex-col gap-2">
                          {draft.collaboratorSignatures.map((sig, i) => (
                            <div key={i} className="border-b border-dashed border-[#D1FAE5] pb-1.5 last:border-b-0">
                              {sig.signatureDataUrl && (
                                <img src={sig.signatureDataUrl} alt={`Firma de ${sig.employeeName}`} className="mx-auto mb-1 max-h-10 max-w-full rounded border border-[#D1FAE5] bg-white object-contain p-0.5" />
                              )}
                              <div className="text-xs font-semibold text-[#047857]">{sig.employeeName}</div>
                              <div className="tabular-nums text-[10.5px] text-slate-600">
                                {new Date(sig.signedAt).toLocaleDateString('es-VE')} · {sig.hash}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              </div>
            </article>
          </div>

          {/* PANEL LATERAL COMPACTO DE CONTROL, IA Y CAMBIOS DE GERENTES */}
          {!widePreview && !fullscreenReading && (
          <aside className="no-print sticky top-20 flex flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-xl border border-[#DBEAFE] bg-white p-4 shadow-2xs">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[#1E3A8A]">
                <ShieldCheck size={16} className="text-[#1D4ED8]" /> Control Documental SGI
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-700">Estatus de la DC</label>
                {isAdmin ? (
                  <select
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
                    value={draft.status}
                    onChange={(e) => setDraft({ ...draft, status: e.target.value as DCStatus })}
                  >
                    {STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                ) : (
                  <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                    <div>
                      <StatusBadge status={draft.status} />
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Solo lectura — el estatus oficial lo actualiza Planificación y Gestión Humana.
                    </span>
                  </div>
                )}
              </div>
              {canManagerValidateNow && (
                <button type="button" className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 text-xs font-semibold text-white transition hover:bg-[#047857]" onClick={() => setSignAction('manager')}>
                  <PenTool size={14} /> Añadir firma de aprobación (&quot;Revisado y Aprobado por&quot;)
                </button>
              )}
              {isAdmin && onQuickGrantManagerDCStage && !currentDC.managerValidation.validated && (
                <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Flujo por etapas con Gerente
                  </span>
                  <button
                    type="button"
                    className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3 text-xs font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE]"
                    onClick={() => onQuickGrantManagerDCStage(draft.id, 'gerente_dc_edit')}
                  >
                    <Send size={12} /> Paso A · Habilitar edición al Gerente
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-500/10 px-3 text-xs font-semibold text-[#047857] transition hover:bg-emerald-500/15"
                    onClick={() => onQuickGrantManagerDCStage(draft.id, 'gerente_dc_sign')}
                  >
                    <ShieldCheck size={12} /> Paso B · Validar y habilitar firma al Gerente
                  </button>
                </div>
              )}
              {currentUserEmployee && !currentUserEmployee.dcSigned && (
                <button type="button" className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 text-xs font-semibold text-white transition hover:bg-[#047857]" onClick={() => setSignAction('employee')}>
                  <PenTool size={14} /> Firmar en Recuadro Ocupante
                </button>
              )}
              {isAdmin && (
                <button type="button" className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50" onClick={() => onArchiveAndBumpDC(draft.id)}>
                  <Archive size={13} /> Sellar OBSOLETO y abrir nueva versión
                </button>
              )}
              {canDeleteDC && (
                <button type="button" className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-[#B91C1C] transition hover:bg-red-50" onClick={() => setDcToDelete(currentDC)}>
                  <Trash2 size={13} /> Eliminar Descripción de Cargo
                </button>
              )}
            </div>

            {permissions.canUseAI && (
              <div className="flex flex-col gap-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/45 p-5 shadow-2xs">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#6D28D9]">
                  <Sparkles size={16} /> Asistente IA (Método P-G-GH-015)
                </div>
                <p className="text-xs text-slate-600">
                  Redacta Propósito (≤3 verbos), Finalidades (2 columnas, máx. 7), Naturaleza y Alcance, Relaciones y Perfil (máx. 7 habilidades).
                </p>

                <div className="flex flex-col gap-2">
                  <label className={`flex cursor-pointer gap-2 rounded-lg border p-2.5 text-xs transition ${aiMode === 'structured' ? 'border-[#6D28D9] bg-white shadow-2xs' : 'border-[#DDD6FE] bg-white/70 hover:bg-white'}`}>
                    <input type="radio" name="ai-mode" checked={aiMode === 'structured'} onChange={() => setAiMode('structured')} />
                    <div>
                      <strong className={aiMode === 'structured' ? 'text-[#6D28D9]' : 'text-slate-800'}>1. Con base en la estructura actual</strong>
                      <div className="mt-0.5 text-[11.5px] text-slate-600">Analiza las DC existentes de la gerencia para evitar solapes funcionales.</div>
                    </div>
                  </label>
                  <label className={`flex cursor-pointer gap-2 rounded-lg border p-2.5 text-xs transition ${aiMode === 'independent' ? 'border-[#6D28D9] bg-white shadow-2xs' : 'border-[#DDD6FE] bg-white/70 hover:bg-white'}`}>
                    <input type="radio" name="ai-mode" checked={aiMode === 'independent'} onChange={() => setAiMode('independent')} />
                    <div>
                      <strong className={aiMode === 'independent' ? 'text-[#6D28D9]' : 'text-slate-800'}>2. Sin tomar en cuenta estructura actual</strong>
                      <div className="mt-0.5 text-[11.5px] text-slate-600">Redacción abierta e independiente bajo formato E-G-GH-015#1.</div>
                    </div>
                  </label>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700">Indicaciones específicas (opcional)</label>
                  <input className="mt-1 w-full rounded-lg border border-[#DDD6FE] bg-white px-3 py-1.5 text-xs focus:border-[#6D28D9] focus:outline-none" placeholder="Ej. Énfasis en IQ/OQ/PQ, manejo SAP, CEDI..." value={aiNotes} onChange={(e) => setAiNotes(e.target.value)} />
                </div>

                <button type="button" disabled={aiLoading} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#6D28D9] px-4 text-xs font-semibold text-white transition hover:bg-[#5B21B6] disabled:opacity-50" onClick={handleGenerateAI}>
                  <Sparkles size={14} /> {aiLoading ? 'Redactando según P-G-GH-015...' : 'Generar Redacción con IA'}
                </button>

                {aiResult && (
                  <div className="flex flex-col gap-2 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] p-3">
                    <div className="text-xs font-bold text-[#047857]">{aiResult.engine}</div>
                    <div className="text-xs text-slate-700">{aiResult.overlapSummary}</div>
                    {aiResult.overlapFindings.length > 0 && (
                      <div className="rounded border border-[#D1FAE5] bg-white p-2 text-[11.5px]">
                        <strong>DC verificadas anti-solape:</strong>
                        <ul className="mt-1 list-disc pl-4">
                          {aiResult.overlapFindings.map((f, idx) => (
                            <li key={idx}>{f.positionCode} — {f.positionTitle}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <button type="button" className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 text-xs font-semibold text-white transition hover:bg-[#047857]" onClick={applyAiProposal}>
                      <CheckCircle2 size={13} /> Aplicar propuesta al formato oficial
                    </button>
                  </div>
                )}
              </div>
            )}

            {permissions.canViewManagerDiffs && (
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="flex items-center justify-between text-sm font-bold text-slate-900">
                  <span className="flex items-center gap-1.5 text-[#6D28D9]"><History size={16} /> Cambios de Gerentes</span>
                  <span className="tabular-nums rounded-full bg-[#EDE9FE] px-2 py-0.5 text-xs font-semibold text-[#6D28D9]">{currentDC.managerChangeLogs.length}</span>
                </div>
                {currentDC.managerChangeLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">Sin modificaciones gerenciales registradas en esta versión.</p>
                ) : (
                  <div className="flex max-h-85 flex-col gap-2.5 overflow-y-auto">
                    {currentDC.managerChangeLogs.map((chg) => (
                      <div key={chg.id} className="flex flex-col gap-1.5 rounded-lg border border-[#DDD6FE]/70 bg-[#F5F3FF]/35 p-2.5">
                        <div className="text-xs font-bold text-slate-900">{chg.fieldLabel}</div>
                        <div className="tabular-nums text-[11px] text-slate-500">
                          {chg.changedBy} · {new Date(chg.timestamp).toLocaleString('es-VE')}
                        </div>
                        <div className="rounded bg-[#FEE2E2] px-2 py-1 text-xs text-[#B91C1C] line-through">{chg.oldValue || '(Vacío)'}</div>
                        <div className="rounded bg-[#ECFDF5] px-2 py-1 text-xs text-[#047857]">{chg.newValue || '(Vacío)'}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>
          )}
        </div>

        <SignatureModal
          isOpen={Boolean(signAction)}
          onClose={() => setSignAction(null)}
          title={signAction === 'manager' ? `Revisado y Aprobado por — ${currentDC.sgiCode}` : `Firma de Ocupante — ${currentDC.sgiCode}`}
          subtitle={`${currentDC.title} (${currentDC.version}) · E-G-GH-015#1 v.1`}
          signerName={user.displayName}
          signerRole={user.title}
          attestationText={
            signAction === 'manager'
              ? 'Reviso y apruebo el contenido de esta Descripción de Cargo conforme al procedimiento P-G-GH-015 de Laboratorios La Santé C.A.'
              : 'Acepto y confirmo haber leído y comprendido íntegramente mi Descripción de Cargo oficial vigente.'
          }
          onConfirm={async (sigPayload) => {
            if (signAction === 'manager') {
              await onValidateDCByManager(currentDC.id, sigPayload);
            } else if (signAction === 'employee' && currentUserEmployee) {
              await onSignDCByEmployee(currentDC.id, currentUserEmployee.id, sigPayload);
            }
          }}
        />
        {deleteDCModal}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#1E3A8A]">
            Descripciones de Cargo (Formato E-G-GH-015#1)
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Control y actualización documental bajo el Procedimiento P-G-GH-015 v.4 de Laboratorios La Santé C.A.
          </p>
        </div>
        {isAuditor && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#B45309]">
            <Lock size={12} /> Auditoría SGC: solo lectura, sin descargas ni edición
          </span>
        )}
      </div>

      {isAdmin && positionsMissingDC.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-3 text-[13px] text-[#6D28D9]">
          <div className="flex items-center gap-2.5">
            <AlertCircle size={18} className="shrink-0" />
            <div>
              <strong>{positionsMissingDC.length} cargo(s) sin Descripción de Cargo montada:</strong>{' '}
              {positionsMissingDC.map((p) => `${p.code} (${p.title})`).join(' · ')}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {positionsMissingDC.map((p) => (
              <button key={p.id} type="button" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3 text-xs font-semibold text-white transition hover:bg-[#5B21B6]" onClick={() => onCreateDCForPosition(p)}>
                <Sparkles size={13} /> Crear {p.code}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="relative min-w-[240px] flex-1">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-[#1D4ED8] focus:outline-none" placeholder="Buscar por código DC-BB-CC-DD, cargo o gerencia..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {!isManager && (
          <select className="w-68 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none" value={filterGerencia} onChange={(e) => setFilterGerencia(e.target.value)}>
            <option value="all">Todas las gerencias ({state.gerencias.length})</option>
            {state.gerencias.map((g) => <option key={g.id} value={g.id}>{g.sigla} — {g.name}</option>)}
          </select>
        )}
        <select className="w-full rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/50 px-3 py-2 text-sm font-medium text-[#6D28D9] focus:border-[#6D28D9] focus:outline-none sm:w-56" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="all">Todos los estatus</option>
          {STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
        {(search.trim() || filterStatus !== 'all' || (!isManager && filterGerencia !== 'all')) && (
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            onClick={() => {
              setSearch('');
              if (!isManager) setFilterGerencia('all');
              setFilterStatus('all');
            }}
          >
            <X size={13} /> Limpiar filtros
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[#DBEAFE] bg-[#EFF6FF]/65 text-left text-[11.5px] font-semibold uppercase tracking-wider text-[#1E3A8A]">
                <th className="px-4 py-3">Código DC / Cargo</th>
                <th className="px-4 py-3">Unidad / Localización</th>
                <th className="px-4 py-3">Versión</th>
                <th className="px-4 py-3">Estatus</th>
                <th className="px-4 py-3">Aprobación / Firmas</th>
                <th className="px-4 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleDCs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    <FileText size={30} className="mx-auto mb-2 text-[#6D28D9]" />
                    <div className="font-semibold text-slate-800">No se encontraron Descripciones de Cargo con los filtros aplicados.</div>
                    <button
                      type="button"
                      className="mt-3 inline-flex h-8 items-center rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 text-xs font-semibold text-[#6D28D9] hover:bg-[#EDE9FE]"
                      onClick={() => {
                        setSearch('');
                        if (!isManager) setFilterGerencia('all');
                        setFilterStatus('all');
                      }}
                    >
                      Restablecer filtros
                    </button>
                  </td>
                </tr>
              ) : (
                visibleDCs.map((dc) => {
                  const occTotal = state.employees.filter((e) => e.positionId === dc.positionId).length;
                  const signedCount = dc.collaboratorSignatures.length;
                  const editGrant = isManager
                    ? getActiveManagerEditGrantForDC(state.temporaryAccess, user.email, dc.id, user.uid)
                    : undefined;
                  const signGrant = isManager
                    ? getActiveManagerSignGrantForDC(state.temporaryAccess, user.email, dc.id, user.uid)
                    : undefined;

                  return (
                    <tr key={dc.id} className="transition hover:bg-[#EFF6FF]/35">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{dc.title}</div>
                        <div className="tabular-nums mt-0.5 text-xs font-semibold text-[#1E3A8A]">
                          {dc.sgiCode} <span className="font-normal text-slate-500">· Creación: {dc.createdAt}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-[13px] font-medium text-slate-800">{dc.gerenciaName}</div>
                        <div className="text-xs text-slate-500">{dc.level} · {dc.sede}</div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 font-bold text-[#1E3A8A]">{dc.version}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={dc.status} />
                          {editGrant && (
                            <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-2 py-0.5 text-[11px] font-semibold text-[#6D28D9]">
                              <Clock size={11} /> Paso A · Edición ({formatRemainingTime(editGrant.expiresAt)})
                            </span>
                          )}
                          {signGrant && !dc.managerValidation.validated && (
                            <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                              <PenTool size={11} /> Paso B · Firma ({formatRemainingTime(signGrant.expiresAt)})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-xs">
                        <div>Aprob.: <strong>{dc.validatedAt ?? 'Pendiente'}</strong></div>
                        <div className="mt-0.5 text-slate-600">Ocupantes: <strong className={signedCount === occTotal && occTotal > 0 ? 'text-[#047857]' : ''}>{signedCount}/{occTotal}</strong></div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-xs font-semibold text-white transition hover:bg-[#1E3A8A]" onClick={() => setSelectedDcId(dc.id)}>
                            {isAdmin || editGrant ? <Edit3 size={13} /> : signGrant && !dc.managerValidation.validated ? <PenTool size={13} /> : <Eye size={13} />}
                            {isAdmin || editGrant ? 'Abrir' : signGrant && !dc.managerValidation.validated ? 'Firmar' : 'Ver'}
                          </button>
                          {permissions.canDownloadFiles && (
                            <button type="button" className="inline-flex h-8 items-center rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 text-[#047857] transition hover:bg-[#D1FAE5]" onClick={() => exportDCToPdf(dc, permissions)} title="Descargar PDF oficial">
                              <Download size={13} />
                            </button>
                          )}
                          {canDeleteDC && (
                            <button
                              type="button"
                              className="inline-flex h-8 items-center rounded-lg border border-red-200 bg-white px-2.5 text-[#B91C1C] transition hover:bg-red-50"
                              onClick={() => setDcToDelete(dc)}
                              title={`Eliminar ${dc.sgiCode}`}
                              aria-label={`Eliminar Descripción de Cargo ${dc.title}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {deleteDCModal}
    </div>
  );
}
