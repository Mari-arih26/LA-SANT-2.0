import React, { useState, useMemo } from 'react';
import {
  Briefcase,
  DollarSign,
  Copy,
  Check,
  FileText,
  Download,
  Search,
  Lock,
  Sparkles,
  Image as ImageIcon,
  FileDown,
  MapPin,
  Mail,
  CheckCircle2,
  X,
  Building2,
} from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import StatusBadge from './StatusBadge';
import { DC_STATUSES } from '../utils/rbac';
import {
  exportDCToPdf,
  exportRecruitmentFlyerPng,
  exportRecruitmentFlyerPdf,
  type FlyerExportConfig,
  type FlyerFormatId,
  type FlyerThemeId,
} from '../services/exportService';
import type { AppState, Gerencia, JobDescription, Position, RolePermissions } from '../types/hr';

interface CaptacionPortalProps {
  state: AppState;
  permissions: RolePermissions;
  onOpenDC: (dcId: string) => void;
  onToast?: (msg: string) => void;
}

function buildInitialFlyerFromPosition(
  pos: Position,
  dc: JobDescription | undefined,
  ger: Gerencia | undefined
): FlyerExportConfig {
  const requirements: string[] = [];
  if (dc?.perfil.nivelEducativo) requirements.push(`Formación: ${dc.perfil.nivelEducativo}`);
  if (dc?.perfil.experiencia) requirements.push(`Experiencia: ${dc.perfil.experiencia}`);
  if (dc?.perfil.conocimientos) {
    const shortKnow = dc.perfil.conocimientos.length > 145
      ? `${dc.perfil.conocimientos.slice(0, 142)}…`
      : dc.perfil.conocimientos;
    requirements.push(`Conocimientos: ${shortKnow}`);
  }
  if (requirements.length === 0) {
    requirements.push(
      `Formación profesional o técnica acorde al nivel ${pos.level}.`,
      `Experiencia comprobable en la industria farmacéutica o procesos de ${pos.department}.`,
      'Manejo de normas BPM / SGI y herramientas ofimáticas.'
    );
  }

  const competencies = dc?.perfil.habilidades
    ? dc.perfil.habilidades
        .split(/[,.;]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 2)
        .slice(0, 7)
    : ['Capacidad analítica', 'Trabajo en equipo', 'Orientación a resultados', 'Comunicación efectiva', 'Ética y rigor SGI'];

  const locationLabel =
    pos.sede === 'PLANTA BOLEITA' ? 'Caracas — Planta Boleíta' : pos.sede || 'Caracas, Venezuela';

  return {
    headline: '¡Únete a nuestro equipo!',
    badgeText: 'Oportunidad Laboral',
    positionTitle: pos.title,
    positionCode: pos.code,
    gerenciaName: ger?.name ?? dc?.gerenciaName ?? 'Laboratorios La Santé',
    modality: 'Presencial',
    location: locationLabel,
    purpose:
      dc?.purpose ||
      `Buscamos un/a ${pos.title} para fortalecer la operación de ${ger?.name ?? pos.department} en Laboratorios La Santé C.A., garantizando excelencia técnica y cumplimiento de estándares farmacéuticos.`,
    requirements,
    competencies,
    applyContact: 'talento@lasante.com.ve',
    applySubject: `Postulación — ${pos.title}`,
    theme: 'institucional',
    format: 'square',
  };
}

const PREVIEW_THEME_STYLES: Record<
  FlyerThemeId,
  { headerBg: string; accentBorder: string; accentDot: string; pillBg: string; pillText: string; compBg: string; footerBg: string; label: string }
> = {
  institucional: {
    headerBg: 'bg-[#1E3A8A]',
    accentBorder: 'border-b-[#059669]',
    accentDot: 'bg-[#059669]',
    pillBg: 'bg-[#DBEAFE]',
    pillText: 'text-[#1E3A8A]',
    compBg: 'bg-[#EFF6FF] text-[#1E3A8A]',
    footerBg: 'bg-[#1E3A8A]',
    label: 'Azul Institucional',
  },
  clinico: {
    headerBg: 'bg-[#065F46]',
    accentBorder: 'border-b-[#1D4ED8]',
    accentDot: 'bg-[#1D4ED8]',
    pillBg: 'bg-[#D1FAE5]',
    pillText: 'text-[#047857]',
    compBg: 'bg-[#ECFDF5] text-[#047857]',
    footerBg: 'bg-[#065F46]',
    label: 'Clínico Esmeralda',
  },
  violeta: {
    headerBg: 'bg-[#4C1D95]',
    accentBorder: 'border-b-[#10B981]',
    accentDot: 'bg-[#10B981]',
    pillBg: 'bg-[#EDE9FE]',
    pillText: 'text-[#6D28D9]',
    compBg: 'bg-[#F5F3FF] text-[#6D28D9]',
    footerBg: 'bg-[#4C1D95]',
    label: 'Ejecutivo Violeta',
  },
};

export default function CaptacionPortal({
  state,
  permissions,
  onOpenDC,
  onToast,
}: CaptacionPortalProps) {
  const [activeTab, setActiveTab] = useState<'catalogo' | 'flyer'>('catalogo');
  const [search, setSearch] = useState('');
  const [filterGerencia, setFilterGerencia] = useState('all');
  const [filterOnlyVacant, setFilterOnlyVacant] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Estado del Generador Visual de Flyers
  const initialPos = useMemo(() => {
    const vacant = state.positions.find(
      (p) => state.employees.filter((e) => e.positionId === p.id).length === 0
    );
    return vacant ?? state.positions[0];
  }, [state.positions, state.employees]);

  const [flyerPosId, setFlyerPosId] = useState<string>(initialPos?.id ?? '');
  const [flyerCfg, setFlyerCfg] = useState<FlyerExportConfig>(() => {
    const pos = initialPos;
    const dc = state.jobDescriptions.find((d) => d.id === pos?.dcId);
    const ger = state.gerencias.find((g) => g.id === pos?.gerenciaId);
    return buildInitialFlyerFromPosition(pos, dc, ger);
  });
  const [reqText, setReqText] = useState(() => flyerCfg.requirements.join('\n'));
  const [compText, setCompText] = useState(() => flyerCfg.competencies.join(', '));
  const [exportingFlyer, setExportingFlyer] = useState<'png' | 'pdf' | null>(null);

  const loadPositionIntoFlyer = (posId: string, openTab = false) => {
    const pos = state.positions.find((p) => p.id === posId);
    if (!pos) return;
    const dc = state.jobDescriptions.find((d) => d.id === pos.dcId);
    const ger = state.gerencias.find((g) => g.id === pos.gerenciaId);
    const next = buildInitialFlyerFromPosition(pos, dc, ger);
    setFlyerPosId(pos.id);
    setFlyerCfg((prev) => ({ ...next, theme: prev.theme, format: prev.format }));
    setReqText(next.requirements.join('\n'));
    setCompText(next.competencies.join(', '));
    if (openTab) {
      setActiveTab('flyer');
      onToast?.(`Datos de "${pos.title}" cargados automáticamente en el Generador de Flyers.`);
    }
  };

  const liveFlyerConfig: FlyerExportConfig = useMemo(
    () => ({
      ...flyerCfg,
      requirements: reqText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      competencies: compText
        .split(/[,;\n]+/)
        .map((c) => c.trim())
        .filter(Boolean),
    }),
    [flyerCfg, reqText, compText]
  );

  const rows = state.positions
    .map((pos) => {
      const ger = state.gerencias.find((g) => g.id === pos.gerenciaId);
      const dc = state.jobDescriptions.find((d) => d.id === pos.dcId);
      const occCount = state.employees.filter((e) => e.positionId === pos.id).length;
      const openSlots = Math.max(0, (pos.headcountBudget || 1) - occCount);
      return { pos, ger, dc, occCount, openSlots };
    })
    .filter(({ pos, ger, openSlots }) => {
      if (filterGerencia !== 'all' && pos.gerenciaId !== filterGerencia) return false;
      if (filterOnlyVacant && openSlots === 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          pos.title.toLowerCase().includes(q) ||
          pos.code.toLowerCase().includes(q) ||
          (ger?.name ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });

  const copyFlyerSummary = (pos: Position, dc?: JobDescription, ger?: Gerencia) => {
    const text = [
      `CONVOCATORIA — LABORATORIOS LA SANTÉ (${pos.sede})`,
      `Cargo: ${pos.title}`,
      `Gerencia: ${ger?.name ?? '—'}`,
      dc ? `Propósito: ${dc.purpose}` : 'Descripción de Cargo en proceso de actualización.',
      dc?.perfil ? `Formación: ${dc.perfil.nivelEducativo}` : '',
      dc?.perfil ? `Experiencia: ${dc.perfil.experiencia}` : '',
      dc?.perfil ? `Competencias: ${dc.perfil.habilidades}` : '',
      'Postúlate enviando tu CV a: talento@lasante.com.ve',
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(text);
    setCopiedId(pos.id);
    onToast?.('Texto de convocatoria copiado al portapapeles (sin datos confidenciales).');
    setTimeout(() => setCopiedId(null), 2200);
  };

  const handleDownloadFlyer = async (fmt: 'png' | 'pdf') => {
    setExportingFlyer(fmt);
    try {
      if (fmt === 'png') {
        await exportRecruitmentFlyerPng(liveFlyerConfig, permissions);
        onToast?.('Flyer corporativo de vacante descargado en PNG de alta resolución (listo para publicar).');
      } else {
        await exportRecruitmentFlyerPdf(liveFlyerConfig, permissions);
        onToast?.('Flyer corporativo de vacante descargado en PDF de alta calidad.');
      }
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar flyer.');
    } finally {
      setExportingFlyer(null);
    }
  };

  const themeUi = PREVIEW_THEME_STYLES[liveFlyerConfig.theme];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#1E3A8A]">
            Portal de Captación y Generador Visual de Flyers
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Consulte Descripciones de Cargo vigentes, ofertas salariales aprobadas y diseñe flyers corporativos listos para publicar en redes sociales, LinkedIn o carteleras internas.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-1 text-xs font-semibold text-[#6D28D9]">
          <Lock size={12} /> Solo lectura en DC · Datos confidenciales de CI protegidos
        </span>
      </div>

      {/* Pestañas limpias de Captación */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('catalogo')}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition ${
            activeTab === 'catalogo'
              ? 'bg-[#1E3A8A] text-white shadow-2xs'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-[#EFF6FF]'
          }`}
        >
          <Briefcase size={14} /> Catálogo de Cargos y Ofertas
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('flyer')}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition ${
            activeTab === 'flyer'
              ? 'bg-[#6D28D9] text-white shadow-2xs'
              : 'border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE]'
          }`}
        >
          <Sparkles size={14} /> Generador Visual de Flyer Corporativo
        </button>
      </div>

      {/* TAB 1: CATÁLOGO */}
      {activeTab === 'catalogo' && (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="relative min-w-[220px] flex-1">
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-[#1D4ED8] focus:outline-none"
                placeholder="Buscar cargo, código o gerencia..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none sm:w-64"
              value={filterGerencia}
              onChange={(e) => setFilterGerencia(e.target.value)}
            >
              <option value="all">Todas las gerencias (8)</option>
              {state.gerencias.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <label
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium transition ${
                filterOnlyVacant
                  ? 'border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <input
                type="checkbox"
                checked={filterOnlyVacant}
                onChange={(e) => setFilterOnlyVacant(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Solo vacantes abiertas
            </label>
            {(search.trim() || filterGerencia !== 'all' || filterOnlyVacant) && (
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => {
                  setSearch('');
                  setFilterGerencia('all');
                  setFilterOnlyVacant(false);
                }}
              >
                <X size={13} /> Limpiar
              </button>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-[#DBEAFE] bg-[#EFF6FF]/65 text-left text-[11.5px] font-semibold uppercase tracking-wider text-[#1E3A8A]">
                    <th className="px-4 py-3">Cargo y Sede</th>
                    <th className="px-4 py-3">Vacantes</th>
                    <th className="px-4 py-3">Estatus DC</th>
                    <th className="px-4 py-3">Oferta Salarial Aprobada</th>
                    <th className="px-4 py-3">Acciones de Captación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center">
                        <div className="text-sm font-semibold text-slate-800">No se encontraron cargos con los filtros aplicados</div>
                        <button
                          type="button"
                          className="mt-3 inline-flex h-8 items-center rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 text-xs font-semibold text-[#6D28D9] hover:bg-[#EDE9FE]"
                          onClick={() => {
                            setSearch('');
                            setFilterGerencia('all');
                            setFilterOnlyVacant(false);
                          }}
                        >
                          Restablecer filtros
                        </button>
                      </td>
                    </tr>
                  ) : (
                    rows.map(({ pos, ger, dc, openSlots }) => {
                      const isVigente = dc?.status === DC_STATUSES.VIGENTE;
                      return (
                        <tr key={pos.id} className="transition hover:bg-[#EFF6FF]/35">
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-slate-900">
                              <span className="tabular-nums text-[#1E3A8A]">{pos.code}</span> · {pos.title}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {ger?.name} · {pos.level} · {pos.sede}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            {openSlots > 0 ? (
                              <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-amber-200 bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">
                                <Briefcase size={11} /> {openSlots} vacante{openSlots > 1 ? 's' : ''}
                              </span>
                            ) : (
                              <span className="rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
                                Cubierto
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {dc ? <StatusBadge status={dc.status} /> : <StatusBadge status="Sin DC montada" />}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="tabular-nums flex items-center gap-1 font-bold text-[#047857]">
                              <DollarSign size={14} />
                              {pos.salaryOffer.currency} {pos.salaryOffer.min.toLocaleString()} – {pos.salaryOffer.max.toLocaleString()}
                            </div>
                            <div className="mt-0.5 max-w-[280px] text-[11.5px] text-slate-600">
                              {pos.salaryOffer.packageNotes}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-2.5 text-xs font-semibold text-white transition hover:bg-[#5B21B6]"
                                onClick={() => loadPositionIntoFlyer(pos.id, true)}
                              >
                                <Sparkles size={13} /> Diseñar Flyer
                              </button>
                              <button
                                type="button"
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 text-xs font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE]"
                                onClick={() => copyFlyerSummary(pos, dc, ger)}
                              >
                                {copiedId === pos.id ? <Check size={13} className="text-[#059669]" /> : <Copy size={13} />}
                                {copiedId === pos.id ? 'Copiado' : 'Texto'}
                              </button>
                              {dc && (
                                <button
                                  type="button"
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
                                  onClick={() => onOpenDC(dc.id)}
                                >
                                  <FileText size={13} /> Consultar DC
                                </button>
                              )}
                              {dc && isVigente && (
                                <button
                                  type="button"
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-2.5 text-xs font-semibold text-white transition hover:bg-[#1E3A8A]"
                                  onClick={() => exportDCToPdf(dc, permissions)}
                                >
                                  <Download size={13} /> PDF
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
        </>
      )}

      {/* TAB 2: GENERADOR VISUAL DE FLYERS CORPORATIVOS (SIN REQUERIR SALARIO) */}
      {activeTab === 'flyer' && (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
          {/* Panel de configuración rápida */}
          <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-[15px] font-bold text-[#1E3A8A]">1. Configurar Contenido del Flyer</h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Seleccione un cargo para cargar automáticamente Gerencia, Propósito, Perfil y Competencias desde su DC (sin exponer oferta salarial).
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Cargo a publicar</label>
              <select
                className="mt-1 w-full rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/40 px-3 py-2 text-sm font-semibold text-[#1E3A8A] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                value={flyerPosId}
                onChange={(e) => loadPositionIntoFlyer(e.target.value, false)}
              >
                {state.positions.map((p) => {
                  const g = state.gerencias.find((x) => x.id === p.gerenciaId);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.title} — {g?.sigla ?? ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Estilo corporativo</label>
                <select
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium focus:border-[#6D28D9] focus:outline-none"
                  value={flyerCfg.theme}
                  onChange={(e) => setFlyerCfg({ ...flyerCfg, theme: e.target.value as FlyerThemeId })}
                >
                  <option value="institucional">Azul Institucional La Santé</option>
                  <option value="clinico">Clínico Esmeralda</option>
                  <option value="violeta">Ejecutivo Violeta</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Formato de publicación</label>
                <select
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium focus:border-[#6D28D9] focus:outline-none"
                  value={flyerCfg.format}
                  onChange={(e) => setFlyerCfg({ ...flyerCfg, format: e.target.value as FlyerFormatId })}
                >
                  <option value="square">Cuadrado 1:1 (Instagram / LinkedIn)</option>
                  <option value="portrait">Vertical 4:5 (Cartelera / Stories)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Encabezado</label>
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                  value={flyerCfg.headline}
                  onChange={(e) => setFlyerCfg({ ...flyerCfg, headline: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Etiqueta superior</label>
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                  value={flyerCfg.badgeText}
                  onChange={(e) => setFlyerCfg({ ...flyerCfg, badgeText: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Modalidad</label>
                <select
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                  value={flyerCfg.modality}
                  onChange={(e) => setFlyerCfg({ ...flyerCfg, modality: e.target.value })}
                >
                  <option value="Presencial">Presencial</option>
                  <option value="Híbrido">Híbrido</option>
                  <option value="En campo / Territorio">En campo / Territorio</option>
                  <option value="Remoto">Remoto</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Ubicación / Sede</label>
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                  value={flyerCfg.location}
                  onChange={(e) => setFlyerCfg({ ...flyerCfg, location: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Correo o enlace de postulación</label>
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                value={flyerCfg.applyContact}
                onChange={(e) => setFlyerCfg({ ...flyerCfg, applyContact: e.target.value })}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Propósito resumido del cargo</label>
              <textarea
                rows={3}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs leading-relaxed focus:border-[#1D4ED8] focus:outline-none"
                value={flyerCfg.purpose}
                onChange={(e) => setFlyerCfg({ ...flyerCfg, purpose: e.target.value })}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Perfil y Requisitos principales (1 por línea)</label>
              <textarea
                rows={4}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs leading-relaxed focus:border-[#1D4ED8] focus:outline-none"
                value={reqText}
                onChange={(e) => setReqText(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Competencias clave (separadas por coma)</label>
              <textarea
                rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs leading-relaxed focus:border-[#1D4ED8] focus:outline-none"
                value={compText}
                onChange={(e) => setCompText(e.target.value)}
              />
            </div>
          </div>

          {/* Vista previa en tiempo real + Descarga PNG / PDF */}
          <div className="flex flex-col gap-4 rounded-xl border border-[#DDD6FE] bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-[15px] font-bold text-[#1E3A8A]">2. Vista Previa en Tiempo Real (Listo para Publicar)</h2>
                <p className="text-xs text-slate-500">
                  Identidad oficial de Laboratorios La Santé · {themeUi.label} · {liveFlyerConfig.format === 'square' ? '1080×1080 px' : '1080×1350 px'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={exportingFlyer !== null}
                  onClick={() => handleDownloadFlyer('png')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3.5 text-xs font-semibold text-white transition hover:bg-[#5B21B6] disabled:opacity-50"
                >
                  <ImageIcon size={14} /> {exportingFlyer === 'png' ? 'Generando PNG...' : 'Descargar PNG'}
                </button>
                <button
                  type="button"
                  disabled={exportingFlyer !== null}
                  onClick={() => handleDownloadFlyer('pdf')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 text-xs font-semibold text-white transition hover:bg-[#047857] disabled:opacity-50"
                >
                  <FileDown size={14} /> {exportingFlyer === 'pdf' ? 'Generando PDF...' : 'Descargar PDF'}
                </button>
              </div>
            </div>

            {/* Maqueta fiel en vivo del Flyer Corporativo */}
            <div className="flex justify-center rounded-xl bg-slate-100 p-4 sm:p-6">
              <div
                className={`flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-lg ${
                  liveFlyerConfig.format === 'portrait' ? 'max-w-[540px]' : 'max-w-[620px]'
                }`}
              >
                {/* Cabecera del Flyer */}
                <div className={`border-b-4 px-6 py-6 text-white ${themeUi.headerBg} ${themeUi.accentBorder}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="rounded-xl bg-white px-3.5 py-2 shadow-xs">
                      <LaSanteLogo height={24} showSubtitle={false} />
                    </div>
                    <span className="rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                      {liveFlyerConfig.badgeText}
                    </span>
                  </div>
                  <div className="mt-5 text-xs font-extrabold uppercase tracking-wider text-[#A7F3D0]">
                    {liveFlyerConfig.headline}
                  </div>
                  <h3 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight text-white">
                    {liveFlyerConfig.positionTitle}
                  </h3>
                </div>

                {/* Cuerpo del Flyer */}
                <div className="flex flex-1 flex-col gap-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${themeUi.pillBg} ${themeUi.pillText}`}>
                      <Building2 size={13} /> {liveFlyerConfig.gerenciaName}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                      <MapPin size={13} className="text-[#059669]" /> {liveFlyerConfig.location} · {liveFlyerConfig.modality}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
                      Propósito del Cargo
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{liveFlyerConfig.purpose}</p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
                        Perfil y Requisitos
                      </div>
                      <ul className="mt-2.5 flex flex-col gap-2 text-xs leading-relaxed text-slate-700">
                        {liveFlyerConfig.requirements.slice(0, 5).map((req, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${themeUi.accentDot}`} />
                            <span>{req}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A8A]">
                        Competencias Clave
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {liveFlyerConfig.competencies.slice(0, 7).map((comp, idx) => (
                          <span
                            key={idx}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-semibold ${themeUi.compBg}`}
                          >
                            <CheckCircle2 size={11} /> {comp}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pie CTA del Flyer */}
                <div className={`px-6 py-4 text-white ${themeUi.footerBg}`}>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#A7F3D0]">
                    Postúlate enviando tu síntesis curricular a:
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-base font-extrabold text-white">
                      <Mail size={16} className="text-[#A7F3D0]" /> {liveFlyerConfig.applyContact}
                    </div>
                    <div className="text-[11px] text-[#DBEAFE]">
                      Asunto: {liveFlyerConfig.applySubject}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
