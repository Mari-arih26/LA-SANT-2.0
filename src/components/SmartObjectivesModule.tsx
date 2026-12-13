import React, { useState, useMemo } from 'react';
import {
  Target,
  Sparkles,
  BookOpen,
  Plus,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  X,
  Trash2,
  Calendar,
  UserCheck,
  Award,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
} from 'lucide-react';
import { ROLES } from '../utils/rbac';
import {
  generateSmartSuggestionsForPosition,
  evaluateSmartObjectiveWithAI,
  type SmartSuggestionDraft,
} from '../services/aiService';
import type {
  AppState,
  RolePermissions,
  SmartAiEvaluation,
  SmartObjective,
  UserProfile,
} from '../types/hr';

interface SmartObjectivesModuleProps {
  user: UserProfile;
  state: AppState;
  permissions: RolePermissions;
  onSaveObjective: (obj: SmartObjective, isNew: boolean) => void;
  onDeleteObjective: (objectiveId: string) => void;
  onSaveEvaluation: (objectiveId: string, evaluation: SmartAiEvaluation) => void;
  onOpenDC: (dcId: string) => void;
  onToast?: (msg: string) => void;
}

const SMART_GUIDE_STEPS = [
  {
    letter: 'S',
    name: 'Específico (Specific)',
    color: 'bg-[#1E3A8A] text-white',
    softBg: 'border-[#DBEAFE] bg-[#EFF6FF]/60',
    question: '¿Qué exactamente se logrará, en qué proceso y bajo qué alcance?',
    checklist: [
      'Inicia con un verbo de acción concreto (Reducir, Alcanzar, Implementar, Garantizar).',
      'Identifica el área, línea, sistema o entregable exacto (evita "mejorar cosas" o "apoyar").',
    ],
    goodExample: 'Reducir el Lead Time de liberación fisicoquímica de materias primas críticas en Planta Boleíta.',
    badExample: 'Mejorar el trabajo del laboratorio de calidad.',
  },
  {
    letter: 'M',
    name: 'Medible (Measurable)',
    color: 'bg-[#6D28D9] text-white',
    softBg: 'border-[#DDD6FE] bg-[#F5F3FF]/60',
    question: '¿Cuál es el indicador numérico, línea base, meta y sistema de verificación?',
    checklist: [
      'Incluye cifras claras (%, horas, días, lotes, 0 observaciones críticas/mayores).',
      'Declara la fuente verificable (LIMS, SAP/MES, CRM, Informe Auditoría SGC).',
    ],
    goodExample: 'De 72 horas a ≤ 48 horas con ≥ 96% de cumplimiento mensual medido en LIMS.',
    badExample: 'Hacer los análisis más rápido y con menos demoras.',
  },
  {
    letter: 'A',
    name: 'Alcanzable (Achievable)',
    color: 'bg-[#047857] text-white',
    softBg: 'border-[#D1FAE5] bg-[#ECFDF5]/60',
    question: '¿Es retador pero realista con los recursos y capacidad actual de La Santé?',
    checklist: [
      'Considera equipos instalados, dotación del turno, presupuesto y POE vigentes.',
      'Depende principalmente de la gestión directa del cargo evaluado.',
    ],
    goodExample: 'Viable con los cromatógrafos calibrados, turnos actuales y redistribución de cargas.',
    badExample: 'Duplicar la capacidad de planta sin inversión ni horas disponibles.',
  },
  {
    letter: 'R',
    name: 'Relevante (Relevant)',
    color: 'bg-[#1D4ED8] text-white',
    softBg: 'border-[#DBEAFE] bg-[#EFF6FF]/50',
    question: '¿Cómo conecta con la Descripción de Cargo y los objetivos de la Gerencia?',
    checklist: [
      'Se vincula directamente con las Finalidades de la DC vigente (formato E-G-GH-015#1).',
      'Impacta calidad farmacéutica (BPM/BPL/INHRR), servicio, eficiencia o rentabilidad.',
    ],
    goodExample: 'Alineado con Finalidad #7 de DC-GGCR-CC-JECC para asegurar programación de manufactura.',
    badExample: 'Organizar archivos antiguos sin relación con las metas del ciclo.',
  },
  {
    letter: 'T',
    name: 'Tiempo definido (Time-bound)',
    color: 'bg-[#B45309] text-white',
    softBg: 'border-amber-200 bg-[#FEF3C7]/45',
    question: '¿Cuál es la fecha límite exacta y cuáles son los hitos de seguimiento?',
    checklist: [
      'Define una fecha calendario exacta (DD/MM/AAAA) dentro del ciclo de desempeño.',
      'Establece revisiones trimestrales o semestrales para corregir desvíos a tiempo.',
    ],
    goodExample: 'Hito Q1: 56h (31/03/2027) y cierre definitivo de ≤ 48h el 30/06/2027.',
    badExample: 'Cumplirlo a lo largo del próximo año cuando sea posible.',
  },
];

export default function SmartObjectivesModule({
  user,
  state,
  permissions,
  onSaveObjective,
  onDeleteObjective,
  onSaveEvaluation,
  onOpenDC,
  onToast,
}: SmartObjectivesModuleProps) {
  const isManager = user.role === ROLES.GERENTE_AREA;
  const canFormulate = permissions.canManageSmartObjectives;
  const canEvaluate = permissions.canEvaluateSmartObjectives;

  const [activeTab, setActiveTab] = useState<'listado' | 'formular' | 'guia'>('listado');
  const [search, setSearch] = useState('');
  const [filterGerencia, setFilterGerencia] = useState(isManager && user.gerenciaId ? user.gerenciaId : 'all');
  const [filterPosition, setFilterPosition] = useState('all');
  const [filterQuality, setFilterQuality] = useState<'all' | 'evaluated' | 'pending' | 'Excelente' | 'Sólido' | 'Requiere ajustes'>('all');
  const [expandedGuideStep, setExpandedGuideStep] = useState<string>('S');

  // Estado del formulario de formulación SMART
  const teamPositions = useMemo(
    () =>
      isManager
        ? state.positions.filter((p) => p.gerenciaId === user.gerenciaId)
        : state.positions,
    [state.positions, isManager, user.gerenciaId]
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedPositionId, setSelectedPositionId] = useState<string>(teamPositions[0]?.id ?? '');
  const [cycle, setCycle] = useState('Ciclo Desempeño 2026-2027');
  const [title, setTitle] = useState('');
  const [statement, setStatement] = useState('');
  const [specific, setSpecific] = useState('');
  const [measurable, setMeasurable] = useState('');
  const [achievable, setAchievable] = useState('');
  const [relevant, setRelevant] = useState('');
  const [timeBound, setTimeBound] = useState('');
  const [targetDate, setTargetDate] = useState('2027-06-30');
  const [weightPct, setWeightPct] = useState(30);
  const [wasAiSuggested, setWasAiSuggested] = useState(false);

  const [aiSuggestLoading, setAiSuggestLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<SmartSuggestionDraft[]>([]);
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [batchEvaluating, setBatchEvaluating] = useState(false);
  const [copiedFeedbackId, setCopiedFeedbackId] = useState<string | null>(null);

  const visibleObjectives = useMemo(() => {
    return state.smartObjectives
      .filter((o) => {
        if (isManager && o.gerenciaId !== user.gerenciaId) return false;
        if (filterGerencia !== 'all' && o.gerenciaId !== filterGerencia) return false;
        if (filterPosition !== 'all' && o.positionId !== filterPosition) return false;
        if (filterQuality === 'evaluated' && !o.evaluation) return false;
        if (filterQuality === 'pending' && o.evaluation) return false;
        if (
          (filterQuality === 'Excelente' || filterQuality === 'Sólido' || filterQuality === 'Requiere ajustes') &&
          o.evaluation?.qualityTier !== filterQuality
        ) {
          return false;
        }
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            o.title.toLowerCase().includes(q) ||
            o.statement.toLowerCase().includes(q) ||
            o.positionTitle.toLowerCase().includes(q) ||
            o.positionCode.toLowerCase().includes(q) ||
            o.gerenciaName.toLowerCase().includes(q) ||
            o.createdBy.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [state.smartObjectives, isManager, user.gerenciaId, filterGerencia, filterPosition, filterQuality, search]);

  // Agrupación organizada por Gerencia -> Cargo
  const groupedByGerencia = useMemo(() => {
    const map = new Map<string, { gerenciaName: string; items: SmartObjective[] }>();
    for (const obj of visibleObjectives) {
      const existing = map.get(obj.gerenciaId);
      if (existing) existing.items.push(obj);
      else map.set(obj.gerenciaId, { gerenciaName: obj.gerenciaName, items: [obj] });
    }
    return Array.from(map.entries());
  }, [visibleObjectives]);

  // Métricas rápidas diferenciadas
  const metrics = useMemo(() => {
    const base = isManager
      ? state.smartObjectives.filter((o) => o.gerenciaId === user.gerenciaId)
      : state.smartObjectives;
    const evaluated = base.filter((o) => Boolean(o.evaluation));
    const excellent = evaluated.filter((o) => o.evaluation?.qualityTier === 'Excelente').length;
    const needsWork = evaluated.filter((o) => o.evaluation?.qualityTier === 'Requiere ajustes').length;
    const avgScore = evaluated.length
      ? Math.round(evaluated.reduce((acc, o) => acc + (o.evaluation?.overallScore ?? 0), 0) / evaluated.length)
      : 0;
    return {
      total: base.length,
      evaluatedCount: evaluated.length,
      pendingCount: base.length - evaluated.length,
      excellent,
      needsWork,
      avgScore,
    };
  }, [state.smartObjectives, isManager, user.gerenciaId]);

  const selectedFormPosition = teamPositions.find((p) => p.id === selectedPositionId) ?? teamPositions[0] ?? null;
  const selectedFormDC = selectedFormPosition
    ? state.jobDescriptions.find((d) => d.id === selectedFormPosition.dcId) ?? null
    : null;
  const selectedFormGerencia = selectedFormPosition
    ? state.gerencias.find((g) => g.id === selectedFormPosition.gerenciaId) ?? null
    : null;

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setStatement('');
    setSpecific('');
    setMeasurable('');
    setAchievable('');
    setRelevant('');
    setTimeBound('');
    setTargetDate('2027-06-30');
    setWeightPct(30);
    setWasAiSuggested(false);
    setAiSuggestions([]);
  };

  const handleGenerateSuggestions = async () => {
    if (!selectedFormPosition) return;
    setAiSuggestLoading(true);
    try {
      const list = await generateSmartSuggestionsForPosition({
        position: selectedFormPosition,
        dc: selectedFormDC,
        gerencia: selectedFormGerencia,
      });
      setAiSuggestions(list);
      onToast?.(`IA generó ${list.length} propuestas SMART basadas en ${selectedFormDC?.sgiCode ?? selectedFormPosition.code}.`);
    } finally {
      setAiSuggestLoading(false);
    }
  };

  const applySuggestion = (s: SmartSuggestionDraft) => {
    setTitle(s.title);
    setStatement(s.statement);
    setSpecific(s.specific);
    setMeasurable(s.measurable);
    setAchievable(s.achievable);
    setRelevant(s.relevant);
    setTimeBound(s.timeBound);
    setTargetDate(s.targetDate);
    setWeightPct(s.weightPct);
    setWasAiSuggested(true);
    onToast?.('Propuesta IA cargada en el formulario. Puede editar cada criterio antes de guardar.');
  };

  const handleSubmitObjective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFormPosition || !title.trim() || !statement.trim()) return;
    const nowIso = new Date().toISOString();
    const existing = editingId ? state.smartObjectives.find((o) => o.id === editingId) : null;
    const obj: SmartObjective = {
      id: existing ? existing.id : `smart-${Date.now()}`,
      gerenciaId: selectedFormPosition.gerenciaId,
      gerenciaName: selectedFormGerencia?.name ?? 'Gerencia',
      positionId: selectedFormPosition.id,
      positionCode: selectedFormPosition.code,
      positionTitle: selectedFormPosition.title,
      cycle,
      title: title.trim(),
      statement: statement.trim(),
      specific: specific.trim() || statement.trim(),
      measurable: measurable.trim(),
      achievable: achievable.trim(),
      relevant: relevant.trim(),
      timeBound: timeBound.trim() || `Fecha límite: ${targetDate}`,
      targetDate,
      weightPct: Number(weightPct) || 25,
      createdBy: existing ? existing.createdBy : user.displayName,
      createdByEmail: existing ? existing.createdByEmail : user.email,
      createdAt: existing ? existing.createdAt : nowIso,
      updatedAt: nowIso,
      aiGenerated: wasAiSuggested,
      evaluation: null, // Al editar, requiere nueva evaluación IA para garantizar trazabilidad
    };
    onSaveObjective(obj, !existing);
    resetForm();
    setActiveTab('listado');
  };

  const handleEditObjective = (obj: SmartObjective) => {
    setEditingId(obj.id);
    setSelectedPositionId(obj.positionId);
    setCycle(obj.cycle);
    setTitle(obj.title);
    setStatement(obj.statement);
    setSpecific(obj.specific);
    setMeasurable(obj.measurable);
    setAchievable(obj.achievable);
    setRelevant(obj.relevant);
    setTimeBound(obj.timeBound);
    setTargetDate(obj.targetDate);
    setWeightPct(obj.weightPct ?? 30);
    setWasAiSuggested(Boolean(obj.aiGenerated));
    setAiSuggestions([]);
    setActiveTab('formular');
  };

  const handleEvaluateSingle = async (obj: SmartObjective) => {
    setEvaluatingId(obj.id);
    try {
      const dc = state.jobDescriptions.find((d) => d.positionId === obj.positionId) ?? null;
      const evalResult = await evaluateSmartObjectiveWithAI(obj, dc, user.displayName);
      onSaveEvaluation(obj.id, evalResult);
    } finally {
      setEvaluatingId(null);
    }
  };

  const handleEvaluateAllPending = async () => {
    const pending = visibleObjectives.filter((o) => !o.evaluation);
    if (pending.length === 0) {
      onToast?.('Todos los objetivos visibles ya cuentan con evaluación IA SMART.');
      return;
    }
    setBatchEvaluating(true);
    try {
      for (const obj of pending) {
        const dc = state.jobDescriptions.find((d) => d.positionId === obj.positionId) ?? null;
        const evalResult = await evaluateSmartObjectiveWithAI(obj, dc, user.displayName);
        onSaveEvaluation(obj.id, evalResult);
      }
      onToast?.(`Evaluador IA analizó ${pending.length} objetivo(s) SMART con recomendaciones de feedback.`);
    } finally {
      setBatchEvaluating(false);
    }
  };

  const handleCopyFeedback = (obj: SmartObjective) => {
    if (!obj.evaluation) return;
    const lines = [
      `FEEDBACK OBJETIVO SMART — LABORATORIOS LA SANTÉ`,
      `Gerencia: ${obj.gerenciaName}`,
      `Cargo: ${obj.positionTitle} (${obj.positionCode})`,
      `Objetivo: ${obj.title}`,
      `Calificación IA SMART: ${obj.evaluation.overallScore}/100 (${obj.evaluation.qualityTier})`,
      `Resumen: ${obj.evaluation.feedbackSummary}`,
      `Recomendaciones:`,
      ...obj.evaluation.recommendations.map((r, i) => `${i + 1}. ${r}`),
    ].join('\n');
    navigator.clipboard?.writeText(lines);
    setCopiedFeedbackId(obj.id);
    onToast?.('Feedback SMART copiado al portapapeles para enviar al gerente.');
    setTimeout(() => setCopiedFeedbackId(null), 2200);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Encabezado guiado por rol */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#1E3A8A]">
            Objetivos SMART y Evaluación de Desempeño
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            {isManager
              ? 'Formule y gestione objetivos SMART para los cargos de su gerencia con apoyo de IA y guía farmacéutica paso a paso.'
              : 'Consulte los objetivos SMART formulados por gerencia y cargo, y ejecute el Evaluador IA (S-M-A-R-T) para emitir feedback de calidad.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEvaluate && metrics.pendingCount > 0 && (
            <button
              type="button"
              disabled={batchEvaluating}
              onClick={handleEvaluateAllPending}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3.5 text-xs font-semibold text-white transition hover:bg-[#5B21B6] disabled:opacity-50"
            >
              <Sparkles size={14} />
              {batchEvaluating ? 'Evaluando con IA...' : `Evaluar pendientes con IA (${metrics.pendingCount})`}
            </button>
          )}
          {canFormulate && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setActiveTab('formular');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1E3A8A]"
            >
              <Plus size={14} /> Formular Objetivo SMART
            </button>
          )}
        </div>
      </div>

      {/* KPIs diferenciados por color */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#DBEAFE] bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#1E3A8A]">
            <span>Objetivos Registrados</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
              <Target size={16} />
            </span>
          </div>
          <div className="tabular-nums mt-2 text-2xl font-bold text-[#1E3A8A]">{metrics.total}</div>
          <div className="mt-1 text-xs text-slate-500">Ciclo Desempeño 2026-2027</div>
        </div>

        <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/45 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6D28D9]">
            <span>Evaluados con IA SMART</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#6D28D9]">
              <Sparkles size={16} />
            </span>
          </div>
          <div className="tabular-nums mt-2 text-2xl font-bold text-[#6D28D9]">
            {metrics.evaluatedCount}{' '}
            <span className="text-sm font-semibold text-slate-600">({metrics.avgScore}/100 prom.)</span>
          </div>
          <div className="mt-1 text-xs text-slate-600">{metrics.pendingCount} pendiente(s) por evaluar</div>
        </div>

        <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/45 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#047857]">
            <span>Calidad Excelente (≥85)</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D1FAE5] text-[#047857]">
              <Award size={16} />
            </span>
          </div>
          <div className="tabular-nums mt-2 text-2xl font-bold text-[#047857]">{metrics.excellent}</div>
          <div className="mt-1 text-xs text-slate-600">Listos para evaluación de desempeño</div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-[#FEF3C7]/35 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#B45309]">
            <span>Requieren Ajustes</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#B45309]">
              <AlertTriangle size={16} />
            </span>
          </div>
          <div className="tabular-nums mt-2 text-2xl font-bold text-[#B45309]">{metrics.needsWork}</div>
          <div className="mt-1 text-xs text-slate-600">Con recomendaciones activas para el gerente</div>
        </div>
      </div>

      {/* Pestañas ordenadas (cero amontonamiento) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('listado')}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition ${
            activeTab === 'listado'
              ? 'bg-[#1E3A8A] text-white shadow-2xs'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-[#EFF6FF]'
          }`}
        >
          <Target size={14} /> {isManager ? 'Objetivos de mi Gerencia' : 'Banco de Objetivos y Evaluador IA'}
          <span className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] ${activeTab === 'listado' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
            {visibleObjectives.length}
          </span>
        </button>

        {canFormulate && (
          <button
            type="button"
            onClick={() => setActiveTab('formular')}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition ${
              activeTab === 'formular'
                ? 'bg-[#6D28D9] text-white shadow-2xs'
                : 'border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE]'
            }`}
          >
            <Sparkles size={14} /> {editingId ? 'Editando Objetivo SMART' : 'Formular con Asistente IA'}
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('guia')}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition ${
            activeTab === 'guia'
              ? 'bg-[#047857] text-white shadow-2xs'
              : 'border border-[#D1FAE5] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]/60'
          }`}
        >
          <BookOpen size={14} /> Guía Interactiva SMART (Sector Farmacéutico)
        </button>
      </div>

      {/* TAB 1: LISTADO ORGANIZADO POR GERENCIA Y CARGO + EVALUADOR IA */}
      {activeTab === 'listado' && (
        <div className="flex flex-col gap-5">
          {/* Filtros limpios */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="relative min-w-[220px] flex-1">
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-[#1D4ED8] focus:outline-none"
                placeholder="Buscar objetivo, cargo, código DC o gerente autor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {!isManager && (
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none sm:w-64"
                value={filterGerencia}
                onChange={(e) => {
                  setFilterGerencia(e.target.value);
                  setFilterPosition('all');
                }}
              >
                <option value="all">Todas las gerencias (8)</option>
                {state.gerencias.map((g) => (
                  <option key={g.id} value={g.id}>{g.sigla} — {g.name}</option>
                ))}
              </select>
            )}

            <select
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none sm:w-56"
              value={filterPosition}
              onChange={(e) => setFilterPosition(e.target.value)}
            >
              <option value="all">Todos los cargos</option>
              {state.positions
                .filter((p) => (filterGerencia === 'all' ? true : p.gerenciaId === filterGerencia))
                .map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
            </select>

            <select
              className="w-full rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/60 px-3 py-2 text-sm font-medium text-[#6D28D9] focus:border-[#6D28D9] focus:outline-none sm:w-48"
              value={filterQuality}
              onChange={(e) => setFilterQuality(e.target.value as typeof filterQuality)}
            >
              <option value="all">Cualquier calidad</option>
              <option value="pending">Sin evaluar IA</option>
              <option value="Excelente">Excelente (≥85)</option>
              <option value="Sólido">Sólido (68–84)</option>
              <option value="Requiere ajustes">Requiere ajustes (&lt;68)</option>
            </select>

            {(search.trim() || filterPosition !== 'all' || filterQuality !== 'all' || (!isManager && filterGerencia !== 'all')) && (
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => {
                  setSearch('');
                  if (!isManager) setFilterGerencia('all');
                  setFilterPosition('all');
                  setFilterQuality('all');
                }}
              >
                <X size={13} /> Limpiar
              </button>
            )}
          </div>

          {groupedByGerencia.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DDD6FE] bg-white px-6 py-12 text-center">
              <Target size={32} className="mx-auto text-[#6D28D9]" />
              <div className="mt-2 font-bold text-slate-800">No se encontraron Objetivos SMART</div>
              <p className="mt-1 text-xs text-slate-500">
                Ajuste los filtros o formule un nuevo objetivo SMART para su equipo.
              </p>
            </div>
          ) : (
            groupedByGerencia.map(([gerId, group]) => (
              <section key={gerId} className="flex flex-col gap-3">
                <div className="flex items-center justify-between rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/70 px-4 py-2.5">
                  <div className="text-sm font-bold text-[#1E3A8A]">{group.gerenciaName}</div>
                  <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#1E3A8A]">
                    {group.items.length} objetivo{group.items.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {group.items.map((obj) => {
                    const linkedDC = state.jobDescriptions.find((d) => d.positionId === obj.positionId);
                    const ev = obj.evaluation;
                    return (
                      <article
                        key={obj.id}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs transition hover:border-[#DDD6FE]"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="tabular-nums rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1E3A8A]">
                                {obj.positionCode}
                              </span>
                              <span className="text-xs font-bold text-slate-800">{obj.positionTitle}</span>
                              {obj.weightPct && (
                                <span className="tabular-nums rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                  Peso: {obj.weightPct}%
                                </span>
                              )}
                              {obj.aiGenerated && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#6D28D9]">
                                  <Sparkles size={10} /> Asistido por IA
                                </span>
                              )}
                            </div>
                            <h3 className="mt-1.5 text-[15px] font-bold text-slate-900">{obj.title}</h3>
                            <div className="tabular-nums mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <UserCheck size={12} className="text-[#047857]" /> Formulado por: <strong>{obj.createdBy}</strong>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Calendar size={12} /> {new Date(obj.createdAt).toLocaleString('es-VE')}
                              </span>
                              <span>Meta: <strong>{obj.targetDate}</strong></span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {linkedDC && (
                              <button
                                type="button"
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DBEAFE] bg-white px-2.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                                onClick={() => onOpenDC(linkedDC.id)}
                              >
                                <FileText size={12} /> Ver DC
                              </button>
                            )}

                            {canEvaluate && (
                              <button
                                type="button"
                                disabled={evaluatingId === obj.id}
                                onClick={() => handleEvaluateSingle(obj)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3 text-xs font-semibold text-white transition hover:bg-[#5B21B6] disabled:opacity-50"
                              >
                                <Sparkles size={13} />
                                {evaluatingId === obj.id
                                  ? 'Analizando...'
                                  : ev
                                    ? 'Re-evaluar con IA'
                                    : 'Evaluar con IA (S-M-A-R-T)'}
                              </button>
                            )}

                            {canFormulate && (!isManager || obj.gerenciaId === user.gerenciaId) && (
                              <>
                                <button
                                  type="button"
                                  className="inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                  onClick={() => handleEditObjective(obj)}
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-[#B91C1C] hover:bg-[#FEE2E2]/60"
                                  onClick={() => onDeleteObjective(obj.id)}
                                  title="Eliminar objetivo"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="p-5">
                          <p className="rounded-lg border border-[#DBEAFE]/70 bg-[#EFF6FF]/35 px-4 py-3 text-[13.5px] leading-relaxed text-slate-900">
                            {obj.statement}
                          </p>

                          {/* Desglose compacto S-M-A-R-T */}
                          <div className="mt-3.5 grid grid-cols-1 gap-2.5 md:grid-cols-5">
                            {[
                              ['S', 'Específico', obj.specific],
                              ['M', 'Medible', obj.measurable],
                              ['A', 'Alcanzable', obj.achievable],
                              ['R', 'Relevante', obj.relevant],
                              ['T', 'Tiempo', obj.timeBound],
                            ].map(([ltr, lbl, txt]) => (
                              <div key={ltr} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 text-xs">
                                <div className="font-bold text-[#1E3A8A]">
                                  {ltr} · {lbl}
                                </div>
                                <div className="mt-1 leading-relaxed text-slate-700">{txt || '—'}</div>
                              </div>
                            ))}
                          </div>

                          {/* Panel de Resultados del Evaluador IA SMART */}
                          {ev && (
                            <div
                              className={`mt-4 rounded-xl border p-4 ${
                                ev.qualityTier === 'Excelente'
                                  ? 'border-[#D1FAE5] bg-[#ECFDF5]/60'
                                  : ev.qualityTier === 'Sólido'
                                    ? 'border-[#DDD6FE] bg-[#F5F3FF]/60'
                                    : 'border-amber-200 bg-[#FEF3C7]/45'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span
                                    className={`tabular-nums inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white ${
                                      ev.qualityTier === 'Excelente'
                                        ? 'bg-[#059669]'
                                        : ev.qualityTier === 'Sólido'
                                          ? 'bg-[#6D28D9]'
                                          : 'bg-[#B45309]'
                                    }`}
                                  >
                                    <Award size={13} /> Puntaje IA: {ev.overallScore}/100 · {ev.qualityTier}
                                  </span>
                                  <span className="tabular-nums text-[11.5px] text-slate-600">
                                    Evaluado por {ev.evaluatedBy} · {new Date(ev.evaluatedAt).toLocaleString('es-VE')}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleCopyFeedback(obj)}
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  {copiedFeedbackId === obj.id ? <Check size={12} className="text-[#059669]" /> : <Copy size={12} />}
                                  {copiedFeedbackId === obj.id ? 'Feedback copiado' : 'Copiar feedback'}
                                </button>
                              </div>

                              {/* Indicadores visuales S-M-A-R-T */}
                              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
                                {ev.criteria.map((c) => (
                                  <div
                                    key={c.letter}
                                    className={`rounded-lg border bg-white p-2.5 text-xs ${
                                      c.status === 'pass'
                                        ? 'border-[#D1FAE5]'
                                        : c.status === 'partial'
                                          ? 'border-amber-200'
                                          : 'border-red-200'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="font-bold text-slate-900">
                                        {c.letter} · {c.label}
                                      </span>
                                      {c.status === 'pass' ? (
                                        <CheckCircle2 size={14} className="text-[#059669]" />
                                      ) : c.status === 'partial' ? (
                                        <AlertTriangle size={14} className="text-[#B45309]" />
                                      ) : (
                                        <XCircle size={14} className="text-[#B91C1C]" />
                                      )}
                                    </div>
                                    <div className="tabular-nums mt-1 text-[11px] font-semibold text-slate-600">
                                      {c.score}/20 pts
                                    </div>
                                    <p className="mt-1 text-[11px] leading-snug text-slate-600">{c.note}</p>
                                  </div>
                                ))}
                              </div>

                              <div className="mt-3 rounded-lg bg-white/90 p-3 text-xs text-slate-800">
                                <div className="font-bold text-[#1E3A8A]">Recomendaciones de Feedback para el Gerente:</div>
                                <p className="mt-1 text-slate-700">{ev.feedbackSummary}</p>
                                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                                  {ev.recommendations.map((rec, i) => (
                                    <li key={i}>{rec}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* TAB 2: FORMULACIÓN DE OBJETIVOS SMART CON SUGERENCIAS IA POR CARGO */}
      {activeTab === 'formular' && canFormulate && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <form onSubmit={handleSubmitObjective} className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#1E3A8A]">
                  {editingId ? 'Editar Objetivo SMART' : 'Nuevo Objetivo SMART para Cargo del Equipo'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Se registrará automáticamente su autoría ({user.displayName}) y marca de fecha/hora para Captación y Desempeño.
                </p>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-[#6D28D9] hover:underline"
                >
                  Cancelar edición
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Cargo del equipo *</label>
                <select
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-[#1D4ED8] focus:outline-none"
                  value={selectedPositionId}
                  onChange={(e) => {
                    setSelectedPositionId(e.target.value);
                    setAiSuggestions([]);
                  }}
                >
                  {teamPositions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.title} ({p.department})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Ciclo de Evaluación</label>
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  value={cycle}
                  onChange={(e) => setCycle(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Título breve del Objetivo *</label>
                <input
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  placeholder="Ej.: Reducción de Lead Time de liberación analítica"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Fecha límite (T) *</label>
                <input
                  type="date"
                  required
                  className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Peso (%)</label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  value={weightPct}
                  onChange={(e) => setWeightPct(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Enunciado integral del Objetivo SMART *</label>
              <textarea
                required
                rows={3}
                className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed focus:border-[#1D4ED8] focus:outline-none"
                placeholder="Redacte el objetivo completo integrando verbo de acción, meta numérica, alcance y fecha límite exacta..."
                value={statement}
                onChange={(e) => setStatement(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-[#1E3A8A]">S · Específico (¿Qué y dónde?)</label>
                <textarea rows={2} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none" value={specific} onChange={(e) => setSpecific(e.target.value)} placeholder="Proceso exacto y entregable esperado..." />
              </div>
              <div>
                <label className="text-xs font-bold text-[#6D28D9]">M · Medible (¿Cómo se mide y fuente?)</label>
                <textarea rows={2} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-[#6D28D9] focus:outline-none" value={measurable} onChange={(e) => setMeasurable(e.target.value)} placeholder="Ej.: ≥ 96% de cumplimiento en reporte LIMS/SAP..." />
              </div>
              <div>
                <label className="text-xs font-bold text-[#047857]">A · Alcanzable (Recursos y viabilidad)</label>
                <textarea rows={2} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-[#059669] focus:outline-none" value={achievable} onChange={(e) => setAchievable(e.target.value)} placeholder="Recursos, turnos o herramientas que respaldan la meta..." />
              </div>
              <div>
                <label className="text-xs font-bold text-[#1D4ED8]">R · Relevante (Vínculo con DC y Gerencia)</label>
                <textarea rows={2} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none" value={relevant} onChange={(e) => setRelevant(e.target.value)} placeholder="Alineación con la Descripción de Cargo y metas BPM/negocio..." />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-bold text-[#B45309]">T · Tiempo definido (Hitos y fecha de cierre)</label>
                <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#1D4ED8] focus:outline-none" value={timeBound} onChange={(e) => setTimeBound(e.target.value)} placeholder="Ej.: Hitos trimestrales (Q1/Q2) y cierre definitivo el 30/06/2027" />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 border-t border-slate-200 pt-4">
              <button
                type="button"
                className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setActiveTab('listado')}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#059669] px-5 text-xs font-semibold text-white transition hover:bg-[#047857]"
              >
                <CheckCircle2 size={14} /> {editingId ? 'Guardar cambios del Objetivo' : 'Guardar Objetivo SMART'}
              </button>
            </div>
          </form>

          {/* Panel lateral de Sugerencias con IA basadas en la DC del cargo */}
          <aside className="flex flex-col gap-4">
            <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/50 p-5 shadow-2xs">
              <div className="flex items-center gap-2 text-sm font-bold text-[#6D28D9]">
                <Sparkles size={16} /> Sugerencias IA según Descripción de Cargo
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Analiza la DC vigente de <strong>{selectedFormPosition?.title}</strong>{' '}
                {selectedFormDC ? `(${selectedFormDC.sgiCode} ${selectedFormDC.version})` : '(sin DC cargada, usa perfil del cargo)'} y propone 3 objetivos SMART listos para editar.
              </p>

              <button
                type="button"
                disabled={aiSuggestLoading || !selectedFormPosition}
                onClick={handleGenerateSuggestions}
                className="mt-3.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#6D28D9] px-4 text-xs font-semibold text-white transition hover:bg-[#5B21B6] disabled:opacity-50"
              >
                <Sparkles size={14} />
                {aiSuggestLoading ? 'Generando propuestas SMART...' : 'Sugerir 3 Objetivos SMART con IA'}
              </button>

              {aiSuggestions.length > 0 && (
                <div className="mt-4 flex flex-col gap-3">
                  {aiSuggestions.map((s, idx) => (
                    <div key={idx} className="rounded-lg border border-[#DDD6FE] bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#1E3A8A]">Propuesta #{idx + 1}</span>
                        <span className="tabular-nums rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                          Peso {s.weightPct}%
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-semibold text-slate-900">{s.title}</div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-slate-600">{s.statement}</p>
                      <button
                        type="button"
                        onClick={() => applySuggestion(s)}
                        className="mt-2.5 inline-flex h-7 items-center gap-1 rounded-md bg-[#059669] px-2.5 text-[11px] font-semibold text-white hover:bg-[#047857]"
                      >
                        <CheckCircle2 size={12} /> Cargar y editar esta propuesta
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* TAB 3: GUÍA INTERACTIVA PASO A PASO SMART */}
      {activeTab === 'guia' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 p-5">
            <h2 className="text-base font-bold text-[#047857]">
              Guía Metodológica Paso a Paso — Formulación de Objetivos SMART (Laboratorios La Santé)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">
              Haga clic en cada letra del acrónimo <strong>S-M-A-R-T</strong> para revisar los criterios obligatorios y comparar ejemplos reales del sector farmacéutico antes de formular sus objetivos de equipo.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {SMART_GUIDE_STEPS.map((st) => {
              const isOpen = expandedGuideStep === st.letter;
              return (
                <div key={st.letter} className={`overflow-hidden rounded-xl border bg-white shadow-2xs ${isOpen ? st.softBg : 'border-slate-200'}`}>
                  <button
                    type="button"
                    onClick={() => setExpandedGuideStep(isOpen ? '' : st.letter)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-extrabold ${st.color}`}>
                        {st.letter}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{st.name}</div>
                        <div className="text-xs text-slate-600">{st.question}</div>
                      </div>
                    </div>
                    {isOpen ? <ChevronDown size={18} className="text-slate-500" /> : <ChevronRight size={18} className="text-slate-500" />}
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-200/80 bg-white px-5 py-4">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                          <div className="text-xs font-bold text-[#1E3A8A]">Criterios clave</div>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700">
                            {st.checklist.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-lg border border-[#D1FAE5] bg-[#ECFDF5]/60 p-3.5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#047857]">
                            <CheckCircle2 size={14} /> Ejemplo farmacéutico recomendado
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{st.goodExample}</p>
                        </div>
                        <div className="rounded-lg border border-red-200 bg-[#FEE2E2]/45 p-3.5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#B91C1C]">
                            <XCircle size={14} /> Evitar (redacción ambigua)
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{st.badExample}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
