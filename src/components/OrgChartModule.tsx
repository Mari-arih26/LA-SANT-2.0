import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Building2,
  Network,
  Users,
  Eye,
  EyeOff,
  Palette,
  Printer,
  Image as ImageIcon,
  FileDown,
  FileCode2,
  PenTool,
  CheckCircle2,
  Plus,
  Search,
  X,
  FileText,
  Clock,
  ShieldCheck,
  Sparkles,
  DollarSign,
  Lock,
  ChevronDown,
  ChevronRight,
  Expand,
  Maximize,
  SlidersHorizontal,
  Move,
  Send,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import LaSanteLogo from './LaSanteLogo';
import StatusBadge from './StatusBadge';
import SignatureModal from './SignatureModal';
import ApprovalTimeline, { getOrgLifecycle } from './ApprovalTimeline';
import {
  ROLES,
  POSITION_LEVELS,
  isManagerialLevel,
  getActiveManagerOrgSignGrant,
  formatRemainingTime,
} from '../utils/rbac';
import {
  exportOrgChartAsPng,
  exportOrgChartAsSvg,
  exportOrgChartAsVisualPdf,
  filterPositionsForVacancyMode,
} from '../services/exportService';
import type {
  AppState,
  OrgCardStyle,
  OrgPalette,
  OrgViewMode,
  Position,
  PositionLevel,
  RolePermissions,
  SalaryOffer,
  SignaturePayload,
  UserProfile,
} from '../types/hr';

interface TreePositionNode extends Position {
  children: TreePositionNode[];
}

interface OrgChartModuleProps {
  user: UserProfile;
  state: AppState;
  permissions: RolePermissions;
  initialGerenciaId?: string | null;
  onClearInitialGerencia?: () => void;
  onOpenDC: (dcId: string) => void;
  onCreateDCForPosition: (pos: Position) => void;
  onValidateOrgChart: (gerenciaId: string, sigPayload: SignaturePayload) => Promise<void>;
  onPublishOrgChartVersion: (gerenciaId: string) => void;
  onRequestOrgChartValidation?: (gerenciaId: string) => void;
  onAddPosition: (pos: Omit<Position, 'id' | 'dcId'>) => void;
  onDeletePosition?: (positionId: string, opts?: { deleteLinkedDC?: boolean }) => Promise<void> | void;
  onUpdateSalary: (positionId: string, salary: SalaryOffer) => void;
  onToast?: (msg: string) => void;
}

const VIEW_MODES: Array<{ id: OrgViewMode; label: string }> = [
  { id: 'title_count', label: '1. Cargo + cantidad de ocupantes' },
  { id: 'title_only', label: '2. Solo nombre del cargo' },
  { id: 'hybrid_gerencial', label: '3. Ocupante hasta nivel gerencial / cantidad hacia abajo' },
];

const PALETTES: Array<{ id: OrgPalette; label: string; bg: string; topBg: string; accentBar: string }> = [
  { id: 'institucional', label: 'Institucional Azul & Lila', bg: 'bg-[#F8FAFC]', topBg: 'bg-[#1E3A8A] border-[#1E3A8A]', accentBar: 'bg-[#059669]' },
  { id: 'clinico', label: 'Clínico Esmeralda', bg: 'bg-[#ECFDF5]/60', topBg: 'bg-[#047857] border-[#047857]', accentBar: 'bg-[#1D4ED8]' },
  { id: 'ejecutivo', label: 'Morado Corporativo', bg: 'bg-[#F5F3FF]/50', topBg: 'bg-[#6D28D9] border-[#6D28D9]', accentBar: 'bg-[#1D4ED8]' },
  { id: 'auditoria', label: 'Monocromo Auditoría', bg: 'bg-white', topBg: 'bg-slate-700 border-slate-700', accentBar: 'bg-slate-500' },
];

const CARD_STYLES: Array<{ id: OrgCardStyle; label: string; widthClass: string }> = [
  { id: 'clasico', label: 'Clásico Corporativo', widthClass: 'w-[244px] px-3.5 py-3' },
  { id: 'compacto', label: 'Compacto', widthClass: 'w-[214px] px-3 py-2.5' },
  { id: 'detallado', label: 'Tarjeta Detallada', widthClass: 'w-[266px] px-4 py-3.5' },
];

export default function OrgChartModule({
  user,
  state,
  permissions,
  initialGerenciaId,
  onClearInitialGerencia,
  onOpenDC,
  onCreateDCForPosition,
  onValidateOrgChart,
  onPublishOrgChartVersion,
  onRequestOrgChartValidation,
  onAddPosition,
  onDeletePosition,
  onUpdateSalary,
  onToast,
}: OrgChartModuleProps) {
  const isManager = user.role === ROLES.GERENTE_AREA;
  const availableGerencias = isManager
    ? state.gerencias.filter((g) => g.id === user.gerenciaId)
    : state.gerencias;

  const [selectedGerenciaId, setSelectedGerenciaId] = useState<string>(
    initialGerenciaId || (isManager && user.gerenciaId ? user.gerenciaId : (state.gerencias[0]?.id ?? 'ger-ggcr'))
  );

  useEffect(() => {
    if (isManager && user.gerenciaId) {
      setSelectedGerenciaId(user.gerenciaId);
    }
  }, [isManager, user.gerenciaId]);

  useEffect(() => {
    if (initialGerenciaId) {
      if (!isManager || initialGerenciaId === user.gerenciaId) {
        setSelectedGerenciaId(initialGerenciaId);
      }
      onClearInitialGerencia?.();
    }
  }, [initialGerenciaId, isManager, user.gerenciaId, onClearInitialGerencia]);
  const [viewMode, setViewMode] = useState<OrgViewMode>('hybrid_gerencial');
  const [palette, setPalette] = useState<OrgPalette>('institucional');
  const [cardStyle, setCardStyle] = useState<OrgCardStyle>('clasico');
  const [hideVacancies, setHideVacancies] = useState(false);
  const [showStylePanel, setShowStylePanel] = useState(false);
  const [fullscreenMode, setFullscreenMode] = useState(false);
  const [collapsedNodes, setCollapsedNodes] = useState<Record<string, boolean>>({});
  const [selectedPositionId, setSelectedPositionId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'ocupantes' | 'dc_vigente' | 'dc_editable' | 'historial'>('ocupantes');
  const [occSearch, setOccSearch] = useState('');
  const [occSignedFilter, setOccSignedFilter] = useState<'all' | 'signed' | 'unsigned'>('all');
  const [showSignModal, setShowSignModal] = useState(false);
  const [showNewPosModal, setShowNewPosModal] = useState(false);
  const [positionToDelete, setPositionToDelete] = useState<Position | null>(null);
  const [deleteLinkedDC, setDeleteLinkedDC] = useState(true);
  const [deletingPosition, setDeletingPosition] = useState(false);
  const [editingSalary, setEditingSalary] = useState<SalaryOffer | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'svg' | 'png' | 'pdf' | null>(null);
  const [zoomPct, setZoomPct] = useState<number>(100);

  // Referencias para desplazamiento fluido (pan/drag), ajuste a pantalla y pinch-to-zoom táctil
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const treeInnerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; startY: number; scrollLeft: number; scrollTop: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
    moved: false,
  });
  const pinchRef = useRef<{ dist: number; baseZoom: number } | null>(null);

  const [newPosForm, setNewPosForm] = useState({
    code: '',
    title: '',
    department: '',
    level: 'Especialista' as PositionLevel,
    bandaSG: '7',
    parentId: '',
    isAdvisory: false,
    headcountBudget: 1,
    sede: 'PLANTA BOLEITA',
    salaryMin: 1200,
    salaryMax: 1650,
  });

  const effectiveGerenciaId =
    selectedGerenciaId === 'all' && !isManager
      ? 'all'
      : availableGerencias.some((g) => g.id === selectedGerenciaId)
        ? selectedGerenciaId
        : (availableGerencias[0]?.id ?? '');

  const currentGerencia = state.gerencias.find((g) => g.id === effectiveGerenciaId) ?? null;
  const activePalette = PALETTES.find((p) => p.id === palette) ?? PALETTES[0];
  const activeCardStyle = CARD_STYLES.find((c) => c.id === cardStyle) ?? CARD_STYLES[0];

  const gerenciaPositions = useMemo(() => {
    if (effectiveGerenciaId === 'all' && !isManager) return state.positions;
    return state.positions.filter((p) => p.gerenciaId === effectiveGerenciaId);
  }, [state.positions, effectiveGerenciaId, isManager]);

  const visiblePositions = useMemo(
    () => filterPositionsForVacancyMode(gerenciaPositions, state.employees, hideVacancies),
    [gerenciaPositions, state.employees, hideVacancies]
  );

  const hiddenVacantCount = Math.max(0, gerenciaPositions.length - visiblePositions.length);

  const treeRoots = useMemo<TreePositionNode[]>(() => {
    const idSet = new Set(visiblePositions.map((p) => p.id));
    const map = new Map<string, TreePositionNode>();
    visiblePositions.forEach((p) => map.set(p.id, { ...p, children: [] }));
    const roots: TreePositionNode[] = [];
    visiblePositions.forEach((p) => {
      const node = map.get(p.id)!;
      if (p.parentId && idSet.has(p.parentId)) {
        map.get(p.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  }, [visiblePositions]);

  const selectedPos = state.positions.find((p) => p.id === selectedPositionId) ?? null;
  const selectedPosDC = selectedPos
    ? state.jobDescriptions.find((d) => d.id === selectedPos.dcId) ?? null
    : null;

  const selectedPosEmployees = useMemo(() => {
    if (!selectedPos) return [];
    return state.employees
      .filter((e) => e.positionId === selectedPos.id)
      .filter((e) => {
        if (occSignedFilter === 'signed' && !e.dcSigned) return false;
        if (occSignedFilter === 'unsigned' && e.dcSigned) return false;
        if (occSearch.trim()) {
          const q = occSearch.toLowerCase();
          return (
            e.fullName.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            (e.ficha ?? '').toLowerCase().includes(q) ||
            (permissions.canViewCI && e.ci.toLowerCase().includes(q))
          );
        }
        return true;
      });
  }, [selectedPos, state.employees, occSearch, occSignedFilter, permissions.canViewCI]);

  const currentYear = new Date().getFullYear();

  const handleFitToScreen = () => {
    const vp = viewportRef.current;
    const inner = treeInnerRef.current;
    if (!vp || !inner) {
      setZoomPct(100);
      return;
    }
    const naturalW = inner.scrollWidth / (zoomPct / 100);
    if (naturalW <= 0) return;
    const target = Math.floor(((vp.clientWidth - 48) / naturalW) * 100);
    setZoomPct(Math.max(50, Math.min(100, target)));
    vp.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const vp = viewportRef.current;
    if (!vp) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: vp.scrollLeft,
      scrollTop: vp.scrollTop,
      moved: false,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const vp = viewportRef.current;
    if (!vp) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragStateRef.current.moved = true;
    vp.scrollLeft = dragStateRef.current.scrollLeft - dx;
    vp.scrollTop = dragStateRef.current.scrollTop - dy;
  };

  const handleCanvasPointerUp = () => {
    dragStateRef.current.active = false;
  };

  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = { dist: Math.hypot(dx, dy), baseZoom: zoomPct };
    }
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / Math.max(1, pinchRef.current.dist);
      setZoomPct(Math.max(50, Math.min(130, Math.round(pinchRef.current.baseZoom * ratio))));
    }
  };

  const handleCanvasTouchEnd = () => {
    pinchRef.current = null;
  };

  const exportParams = {
    gerencia: currentGerencia,
    positions: gerenciaPositions,
    employees: state.employees,
    viewMode,
    palette,
    allGerencias: availableGerencias,
    hideVacancies,
  };

  const handleExportPng = async () => {
    setExportingFormat('png');
    try {
      await exportOrgChartAsPng(exportParams, permissions);
      onToast?.(
        `Organigrama exportado como esquema gráfico oficial PNG${hideVacancies ? ' (Estructura pura sin vacantes)' : ''}.`
      );
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar PNG.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportSvg = async () => {
    setExportingFormat('svg');
    try {
      await exportOrgChartAsSvg(exportParams, permissions);
      onToast?.('Organigrama exportado como diagrama vectorial SVG editable (P-G-GH-013).');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar SVG.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportVisualPdf = async () => {
    setExportingFormat('pdf');
    try {
      await exportOrgChartAsVisualPdf(exportParams, permissions);
      onToast?.(
        `Organigrama exportado en PDF horizontal (landscape) con membrete SGI${hideVacancies ? ' · Estructura pura sin vacantes' : ''}.`
      );
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Error al exportar PDF.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleCreatePositionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPosForm.code.trim() || !newPosForm.title.trim()) return;
    const gerId = selectedGerenciaId === 'all' ? 'ger-ggcr' : selectedGerenciaId;
    onAddPosition({
      code: newPosForm.code.trim().toUpperCase(),
      title: newPosForm.title.trim(),
      gerenciaId: gerId,
      department: newPosForm.department.trim() || currentGerencia?.name.replace('Gerencia de ', '') || 'Operaciones',
      sede: newPosForm.sede,
      level: newPosForm.level,
      bandaSG: newPosForm.bandaSG,
      parentId: newPosForm.parentId || gerenciaPositions[0]?.id || null,
      isAdvisory: newPosForm.isAdvisory,
      headcountBudget: Number(newPosForm.headcountBudget) || 1,
      salaryOffer: {
        currency: 'USD',
        min: Number(newPosForm.salaryMin) || 1000,
        max: Number(newPosForm.salaryMax) || 1400,
        packageNotes: `Banda SG ${newPosForm.bandaSG} — Oferta registrada por Planificación y Compensación.`,
      },
    });
    setShowNewPosModal(false);
    setNewPosForm({
      code: '',
      title: '',
      department: '',
      level: 'Especialista',
      bandaSG: '7',
      parentId: '',
      isAdvisory: false,
      headcountBudget: 1,
      sede: 'PLANTA BOLEITA',
      salaryMin: 1200,
      salaryMax: 1650,
    });
  };

  const toggleCollapseNode = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    setCollapsedNodes((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const renderNode = (node: TreePositionNode) => {
    const occupants = state.employees.filter((e) => e.positionId === node.id);
    const isTop = isManagerialLevel(node.level);
    const hasDC = Boolean(node.dcId);
    const isCollapsed = Boolean(collapsedNodes[node.id]);

    let subtitleText = '';
    if (viewMode !== 'title_only') {
      if (occupants.length === 0) {
        subtitleText = hideVacancies ? '' : '0 ocupantes';
      } else if (viewMode === 'title_count') {
        subtitleText = `${occupants.length} ocupante${occupants.length === 1 ? '' : 's'}`;
      } else if (viewMode === 'hybrid_gerencial') {
        subtitleText = isTop
          ? occupants[0].fullName
          : `${occupants.length} ocupante${occupants.length === 1 ? '' : 's'}`;
      }
    }

    const canDeleteNode = Boolean(permissions.canDeleteOrgPosition && onDeletePosition);

    return (
      <li key={node.id} className={node.isAdvisory ? 'advisory-branch' : ''}>
        <div className="relative flex flex-col items-center">
          <div className="group relative">
            <button
              type="button"
              onClick={() => {
                setSelectedPositionId(node.id);
                setDrawerTab('ocupantes');
                setEditingSalary(null);
              }}
              className={`${activeCardStyle.widthClass} relative overflow-hidden rounded-xl text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-md ${
                isTop
                  ? `${activePalette.topBg} text-white`
                  : 'border border-slate-300 bg-white text-slate-900 hover:border-[#6D28D9]'
              } ${node.isAdvisory ? 'border-2 border-dashed border-[#7C3AED]' : 'border'} ${
                selectedPositionId === node.id ? 'ring-3 ring-[#6D28D9]/30 border-[#6D28D9]' : ''
              }`}
            >
              {!isTop && <span className={`absolute inset-x-0 top-0 h-1 ${activePalette.accentBar}`} />}
              <div
                className={`tabular-nums flex items-center justify-between gap-2 text-[10px] font-semibold tracking-wide ${
                  canDeleteNode ? 'pr-7' : ''
                } ${isTop ? 'text-white/80' : 'text-slate-500'}`}
              >
                <span className="truncate">{node.code}</span>
                <span className={`shrink-0 ${node.isAdvisory && !isTop ? 'text-[#6D28D9]' : ''}`}>
                  {node.isAdvisory ? 'Asesoría' : node.level}
                </span>
              </div>
              <div
                className={`mt-1.5 break-words whitespace-normal text-[13px] font-bold leading-snug ${
                  isTop ? 'text-white' : 'text-slate-900'
                }`}
              >
                {node.title}
              </div>
              {cardStyle === 'detallado' && (
                <div className={`mt-1 break-words text-[11px] leading-snug ${isTop ? 'text-white/75' : 'text-slate-500'}`}>
                  {node.department} {node.bandaSG ? `· Banda ${node.bandaSG}` : ''}
                </div>
              )}
              {subtitleText && (
                <div
                  className={`tabular-nums mt-2 flex items-center justify-between gap-2 text-xs font-semibold ${
                    occupants.length === 0
                      ? isTop
                        ? 'text-[#DBEAFE]'
                        : 'text-slate-500'
                      : isTop
                        ? 'text-[#D1FAE5]'
                        : 'text-[#1E3A8A]'
                  }`}
                >
                  <span className="break-words whitespace-normal leading-snug">{subtitleText}</span>
                  {!hasDC && (
                    <span
                      className={`no-print shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        isTop ? 'bg-white/20 text-white' : 'bg-[#FEF3C7] text-[#B45309]'
                      }`}
                    >
                      Sin DC
                    </span>
                  )}
                </div>
              )}
            </button>

            {canDeleteNode && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDeleteLinkedDC(true);
                  setPositionToDelete(node);
                }}
                title={`Eliminar cargo "${node.title}"`}
                aria-label={`Eliminar cargo ${node.title}`}
                className={`no-print absolute top-2 right-2 z-10 inline-flex h-6 w-6 items-center justify-center rounded-md border transition ${
                  isTop
                    ? 'border-white/20 bg-white/10 text-white/85 hover:border-red-300 hover:bg-red-600 hover:text-white'
                    : 'border-slate-200/90 bg-white/95 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-[#B91C1C]'
                }`}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>

          {node.children.length > 0 && (
            <button
              type="button"
              onClick={(e) => toggleCollapseNode(e, node.id)}
              title={isCollapsed ? 'Desplegar subordinados' : 'Contraer subordinados'}
              className="no-print -mt-2.5 z-10 inline-flex h-5.5 items-center gap-0.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-2 text-[10px] font-bold text-[#6D28D9] shadow-2xs transition hover:border-[#6D28D9] hover:bg-[#EDE9FE]"
            >
              {isCollapsed ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
              {isCollapsed && <span className="tabular-nums">{node.children.length}</span>}
            </button>
          )}
        </div>

        {node.children.length > 0 && !isCollapsed && (
          <ul>{node.children.map((child) => renderNode(child))}</ul>
        )}
      </li>
    );
  };

  const activeOrgSignGrant = useMemo(() => {
    if (!isManager || !currentGerencia) return undefined;
    return getActiveManagerOrgSignGrant(
      state.temporaryAccess,
      user.email,
      currentGerencia.id,
      user.uid
    );
  }, [isManager, currentGerencia, state.temporaryAccess, user.email, user.uid]);

  const canSignCurrentOrg = Boolean(
    currentGerencia &&
      permissions.canValidateOrgChart &&
      !currentGerencia.managerValidation.validated &&
      (user.role === ROLES.ADMIN_PLANIFICACION ||
        (isManager && user.gerenciaId === currentGerencia.id && Boolean(activeOrgSignGrant)))
  );

  const canPublishCurrentOrg = Boolean(
    currentGerencia &&
      permissions.canManageOrgChart &&
      currentGerencia.managerValidation.validated &&
      currentGerencia.status !== 'Vigente'
  );

  if (availableGerencias.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            Organigramas Oficiales por Gerencia
          </h1>
          <p className="mt-0.5 text-[13.5px] text-slate-600">
            Estructura jerárquica desplegable de Laboratorios La Santé C.A. (P-G-GH-013 v.3).
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Building2 size={28} className="mx-auto text-slate-300" />
          <h2 className="mt-3 text-[15px] font-semibold text-slate-900">
            Aún no hay organigramas generados
          </h2>
          <p className="mx-auto mt-1 max-w-md text-[13.5px] text-slate-500">
            Suba un archivo de nómina en Excel o CSV desde el módulo <strong>Carga de Nómina (IA)</strong> para construir automáticamente el mapa jerárquico por gerencias.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col gap-6 ${
        fullscreenMode ? 'fixed inset-0 z-50 overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6' : ''
      }`}
    >
      <div className="no-print flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
            Organigramas Oficiales por Gerencia (P-G-GH-013 v.3)
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-600">
            Estructura jerárquica desplegable de Laboratorios La Santé C.A. Arrastre el lienzo para desplazarse y use el interruptor de vacantes antes de imprimir o exportar PDF horizontal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {fullscreenMode && (
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 text-[13px] font-semibold text-white hover:bg-[#172554]"
              onClick={() => setFullscreenMode(false)}
            >
              <X size={15} /> Salir de pantalla completa
            </button>
          )}
          {permissions.canManageOrgChart && (
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-[13px] font-semibold text-white transition hover:bg-[#1E3A8A]"
              onClick={() => setShowNewPosModal(true)}
            >
              <Plus size={15} /> Registrar Cargo
            </button>
          )}
          {permissions.canExportOrgChart ? (
            <>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
                onClick={() => window.print()}
              >
                <Printer size={15} /> Imprimir
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3 text-[13px] font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE] disabled:opacity-50"
                onClick={handleExportSvg}
              >
                <FileCode2 size={15} /> {exportingFormat === 'svg' ? 'Generando...' : 'SVG'}
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3 text-[13px] font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:opacity-50"
                onClick={handleExportPng}
              >
                <ImageIcon size={15} /> {exportingFormat === 'png' ? 'Generando...' : 'PNG'}
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 text-[13px] font-semibold text-white transition hover:bg-[#047857] disabled:opacity-50"
                onClick={handleExportVisualPdf}
              >
                <FileDown size={15} /> {exportingFormat === 'pdf' ? 'Generando...' : 'PDF Horizontal'}
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#B45309]">
              <Lock size={12} /> Exportación restringida para su rol
            </span>
          )}
        </div>
      </div>

      {/* Línea de tiempo visual del ciclo de aprobación del organigrama */}
      {currentGerencia && (
        <ApprovalTimeline entityType="org" {...getOrgLifecycle(currentGerencia)} compact={fullscreenMode} />
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        {/* Barra de controles principales ordenados (Selector + Vacantes + Zoom/Fit/Fullscreen) */}
        <div className="no-print flex flex-col gap-3 border-b border-[#DBEAFE] bg-[#EFF6FF]/45 px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2">
                <Network size={15} className="shrink-0 text-[#1E3A8A]" />
                <select
                  className="w-full max-w-[320px] rounded-lg border border-[#DBEAFE] bg-white px-3 py-2 text-[13px] font-semibold text-[#1E3A8A] focus:border-[#1D4ED8] focus:outline-none sm:w-80"
                  value={selectedGerenciaId}
                  onChange={(e) => {
                    setSelectedGerenciaId(e.target.value);
                    setSelectedPositionId(null);
                    setCollapsedNodes({});
                  }}
                  aria-label="Seleccionar gerencia"
                >
                  {!isManager && (
                    <option value="all">
                      Estructura Corporativa Completa ({availableGerencias.length} Gerencia{availableGerencias.length === 1 ? '' : 's'})
                    </option>
                  )}
                  {availableGerencias.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.fullCode} — {g.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Interruptor claro: Ocultar cargos vacantes (Estructura pura) vs Incluir ocupación */}
              <button
                type="button"
                role="switch"
                aria-checked={hideVacancies}
                onClick={() => setHideVacancies((v) => !v)}
                className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${
                  hideVacancies
                    ? 'border-[#059669] bg-[#ECFDF5] text-[#047857]'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
                title="Oculta los cargos sin ocupantes para imprimir o descargar solo la estructura limpia"
              >
                {hideVacancies ? <EyeOff size={14} /> : <Eye size={14} />}
                <span>{hideVacancies ? 'Estructura pura (Vacantes ocultas)' : 'Incluir ocupación'}</span>
                {hideVacancies && hiddenVacantCount > 0 && (
                  <span className="tabular-nums rounded-full bg-[#059669] px-1.5 py-0.5 text-[10px] text-white">
                    -{hiddenVacantCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowStylePanel((s) => !s)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                  showStylePanel
                    ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                    : 'border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE]'
                }`}
              >
                <SlidersHorizontal size={13} /> Personalizar vista
              </button>
            </div>

            {/* Controles interactivos de zoom, ajuste automático y pantalla completa */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#DDD6FE] bg-white">
                <button
                  type="button"
                  className="px-2.5 py-1.5 text-xs font-bold text-[#6D28D9] hover:bg-[#F5F3FF]"
                  onClick={() => setZoomPct((z) => Math.max(50, z - 10))}
                  title="Alejar vista"
                >
                  −
                </button>
                <button
                  type="button"
                  className="tabular-nums border-x border-[#DDD6FE] px-2.5 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-[#EFF6FF]"
                  onClick={() => setZoomPct(100)}
                  title="Restablecer al 100%"
                >
                  {zoomPct}%
                </button>
                <button
                  type="button"
                  className="px-2.5 py-1.5 text-xs font-bold text-[#6D28D9] hover:bg-[#F5F3FF]"
                  onClick={() => setZoomPct((z) => Math.min(130, z + 10))}
                  title="Acercar vista"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DBEAFE] bg-white px-2.5 text-xs font-semibold text-[#1E3A8A] hover:bg-[#EFF6FF]"
                onClick={handleFitToScreen}
                title="Ajustar organigrama automáticamente al ancho de pantalla"
              >
                <Maximize size={12} /> Ajustar
              </button>

              <button
                type="button"
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                  fullscreenMode
                    ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                    : 'border-[#DDD6FE] bg-white text-[#6D28D9] hover:bg-[#F5F3FF]'
                }`}
                onClick={() => setFullscreenMode((v) => !v)}
                title="Ver organigrama en pantalla completa"
              >
                <Expand size={12} /> {fullscreenMode ? 'Salir' : 'Pantalla completa'}
              </button>

              {Object.values(collapsedNodes).some(Boolean) && (
                <button
                  type="button"
                  className="inline-flex h-8 items-center rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 text-xs font-semibold text-[#6D28D9] hover:bg-[#EDE9FE]"
                  onClick={() => setCollapsedNodes({})}
                >
                  Expandir todo
                </button>
              )}
            </div>
          </div>

          {/* Subpanel colapsable de personalización (cero amontonamiento) */}
          {showStylePanel && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#DDD6FE] bg-white px-3.5 py-3">
              <div className="flex items-center gap-1.5">
                <Eye size={14} className="text-[#6D28D9]" />
                <select
                  className="rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/60 px-2.5 py-1.5 text-xs font-medium text-[#6D28D9] focus:border-[#6D28D9] focus:bg-white focus:outline-none"
                  value={viewMode}
                  onChange={(e) => setViewMode(e.target.value as OrgViewMode)}
                  aria-label="Modo de visualización del organigrama"
                >
                  {VIEW_MODES.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <Palette size={14} className="text-[#6D28D9]" />
                <select
                  className="rounded-lg border border-[#DDD6FE] bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#6D28D9] focus:outline-none"
                  value={palette}
                  onChange={(e) => setPalette(e.target.value as OrgPalette)}
                  aria-label="Paleta visual"
                >
                  {PALETTES.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>

              <select
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#6D28D9] focus:outline-none"
                value={cardStyle}
                onChange={(e) => setCardStyle(e.target.value as OrgCardStyle)}
                aria-label="Estilo de tarjeta"
              >
                {CARD_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>

              <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Move size={12} /> Arrastre sobre el lienzo para desplazarse
              </span>
            </div>
          )}
        </div>

        {/* Membrete oficial P-G-GH-013 §4.1 */}
        {currentGerencia && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-4">
              <LaSanteLogo height={24} showSubtitle={false} />
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="tabular-nums text-[13px] font-bold text-[#1E3A8A]">
                    {currentGerencia.fullCode}
                  </span>
                  <strong className="text-sm text-slate-900">
                    ORGANIGRAMA: {currentGerencia.name.toUpperCase()}
                  </strong>
                  <StatusBadge status={currentGerencia.status} />
                </div>
                <div className="tabular-nums mt-0.5 text-xs text-slate-500">
                  Sede: {currentGerencia.sede} · Vigencia: {currentGerencia.effectiveDate} · Pie SGI: {currentGerencia.footerCode}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {currentGerencia.managerValidation.validated ? (
                <div className="flex items-center gap-2.5 rounded-lg border border-[#D1FAE5] bg-[#ECFDF5] px-3 py-1.5">
                  <ShieldCheck size={17} className="text-[#059669]" />
                  <div className="text-xs leading-tight">
                    <div className="font-semibold text-[#047857]">
                      Revisado por: {currentGerencia.managerValidation.validatedBy}
                    </div>
                    <div className="tabular-nums text-[11px] text-slate-600">
                      {currentGerencia.managerValidation.validatedAt
                        ? new Date(currentGerencia.managerValidation.validatedAt).toLocaleString('es-VE')
                        : ''}{' '}
                      · {currentGerencia.managerValidation.verificationHash}
                    </div>
                  </div>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#B45309]">
                  <Clock size={12} /> Pendiente firma "Revisado por" (Gerente de Área)
                </span>
              )}

              {permissions.canManageOrgChart &&
                onRequestOrgChartValidation &&
                !currentGerencia.managerValidation.validated && (
                  <button
                    type="button"
                    className="no-print inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3 text-xs font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE]"
                    onClick={() => onRequestOrgChartValidation(currentGerencia.id)}
                  >
                    <Send size={13} /> Habilitar firma de Organigrama al Gerente
                  </button>
                )}

              {isManager && !currentGerencia.managerValidation.validated && !activeOrgSignGrant && (
                <span className="no-print inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                  <Lock size={11} /> Esperando habilitación de firma por Gestión Humana
                </span>
              )}

              {canSignCurrentOrg && (
                <button
                  type="button"
                  className="no-print inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#059669] px-3 text-xs font-semibold text-white transition hover:bg-[#047857]"
                  onClick={() => setShowSignModal(true)}
                >
                  <PenTool size={13} />{' '}
                  {isManager ? 'Añadir firma de validación y notificar a GH' : 'Revisar y Firmar'}
                </button>
              )}

              {canPublishCurrentOrg && (
                <button
                  type="button"
                  className="no-print inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-xs font-semibold text-white transition hover:bg-[#1E3A8A]"
                  onClick={() => onPublishOrgChartVersion(currentGerencia.id)}
                >
                  <CheckCircle2 size={13} /> Aprobar GH y Publicar Vigente
                </button>
              )}
            </div>
          </div>
        )}

        {/* Banner activo de Permiso 1 para Gerente de Área */}
        {isManager && currentGerencia && activeOrgSignGrant && !currentGerencia.managerValidation.validated && (
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-500/[0.06] px-5 py-3 text-[13px] text-[#047857]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-[#059669]" />
              <div>
                <strong>Permiso 1 activo — Validación y Firma de Organigrama ({formatRemainingTime(activeOrgSignGrant.expiresAt)}):</strong>{' '}
                Revise la estructura jerárquica de su gerencia y estampe su firma digital para notificar a Gestión Humana.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSignModal(true)}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 text-xs font-semibold text-white transition hover:bg-[#047857]"
            >
              <PenTool size={13} /> Añadir firma digital
            </button>
          </div>
        )}

        {/* Lienzo jerárquico interactivo con Pan/Drag y Pinch-to-Zoom */}
        <div
          ref={viewportRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerLeave={handleCanvasPointerUp}
          onTouchStart={handleCanvasTouchStart}
          onTouchMove={handleCanvasTouchMove}
          onTouchEnd={handleCanvasTouchEnd}
          className={`cursor-grab active:cursor-grabbing overflow-auto px-6 py-8 select-none ${
            fullscreenMode ? 'min-h-[72vh]' : 'min-h-[540px]'
          } ${activePalette.bg}`}
        >
          {treeRoots.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-500">
              <Network size={36} className="text-slate-400" />
              <div className="font-semibold text-slate-800">
                {hideVacancies
                  ? 'No hay cargos ocupados visibles con el filtro de estructura pura'
                  : 'Sin cargos registrados en esta gerencia'}
              </div>
              {hideVacancies ? (
                <button
                  type="button"
                  className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 text-xs font-semibold text-[#6D28D9]"
                  onClick={() => setHideVacancies(false)}
                >
                  Mostrar estructura completa
                </button>
              ) : (
                permissions.canManageOrgChart && (
                  <button
                    type="button"
                    className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
                    onClick={() => setShowNewPosModal(true)}
                  >
                    <Plus size={14} /> Registrar primer cargo
                  </button>
                )
              )}
            </div>
          ) : (
            <div ref={treeInnerRef} className="org-tree" style={{ zoom: zoomPct / 100 }}>
              <ul>{treeRoots.map((root) => renderNode(root))}</ul>
            </div>
          )}
        </div>
      </div>

      {/* DRAWER LATERAL DESLIZANTE (REVELACIÓN PROGRESIVA) */}
      {selectedPos && (
        <div
          className="no-print fixed inset-0 z-45 flex justify-end bg-slate-900/35"
          onClick={() => setSelectedPositionId(null)}
        >
          <aside
            className="flex h-screen w-[560px] max-w-[96vw] flex-col overflow-hidden bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            aria-label="Detalle del cargo"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#DBEAFE] bg-[#EFF6FF]/50 px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tabular-nums rounded-full border border-[#DBEAFE] bg-white px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1E3A8A]">
                    {selectedPos.code}
                  </span>
                  <span className="rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#6D28D9]">
                    {selectedPos.level}
                  </span>
                  {selectedPos.bandaSG && (
                    <span className="tabular-nums rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#047857]">
                      Banda SG {selectedPos.bandaSG}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-[17px] font-bold text-[#1E3A8A]">{selectedPos.title}</h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  {selectedPos.department} · {selectedPos.sede}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {permissions.canDeleteOrgPosition && onDeletePosition && (
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-[#B91C1C] transition hover:bg-red-50"
                    onClick={() => {
                      setDeleteLinkedDC(true);
                      setPositionToDelete(selectedPos);
                    }}
                    title="Eliminar cargo del organigrama"
                  >
                    <Trash2 size={14} /> Eliminar
                  </button>
                )}
                <button
                  type="button"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-[#DDD6FE] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                  onClick={() => setSelectedPositionId(null)}
                  aria-label="Cerrar panel"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 border-b border-slate-200 px-5">
              {(
                [
                  ['ocupantes', `Ocupantes (${state.employees.filter((e) => e.positionId === selectedPos.id).length})`, Users],
                  ['dc_vigente', 'DC Vigente', FileText],
                  ['dc_editable', 'Gestión / Salario', PenTool],
                  ['historial', 'Historial', Clock],
                ] as const
              ).map(([tabKey, label, Icon]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setDrawerTab(tabKey)}
                  className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] transition ${
                    drawerTab === tabKey
                      ? 'border-[#6D28D9] font-semibold text-[#6D28D9]'
                      : 'border-transparent font-medium text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon size={14} /> {label}
                </button>
              ))}
            </div>

            <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
              {drawerTab === 'ocupantes' && (
                <>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
                      <input
                        className="h-8.5 w-full rounded-lg border border-slate-300 pr-3 pl-8 text-[13px] focus:border-[#1D4ED8] focus:outline-none"
                        placeholder="Buscar por nombre, ficha, correo o CI..."
                        value={occSearch}
                        onChange={(e) => setOccSearch(e.target.value)}
                      />
                    </div>
                    <select
                      className="h-8.5 w-36 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/60 px-2 text-xs font-medium text-[#6D28D9]"
                      value={occSignedFilter}
                      onChange={(e) => setOccSignedFilter(e.target.value as 'all' | 'signed' | 'unsigned')}
                    >
                      <option value="all">Todas las firmas</option>
                      <option value="signed">DC Firmada</option>
                      <option value="unsigned">Firma pendiente</option>
                    </select>
                  </div>

                  {selectedPosEmployees.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#DDD6FE] bg-[#F5F3FF]/30 p-7 text-center text-slate-500">
                      <Users size={28} className="text-[#6D28D9]" />
                      <div className="font-semibold text-slate-900">Cargo vacante o sin coincidencias</div>
                      <p className="text-xs">Presupuesto aprobado: {selectedPos.headcountBudget} plaza(s).</p>
                    </div>
                  ) : (
                    selectedPosEmployees.map((emp) => {
                      const seniority = Math.max(0, currentYear - emp.hireYear);
                      return (
                        <div
                          key={emp.id}
                          className="interactive-card flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold text-slate-900">{emp.fullName}</div>
                              <div className="text-xs text-slate-600">{emp.email}</div>
                            </div>
                            <StatusBadge status={emp.dcSigned ? 'DC Firmada' : 'Pendiente firma'} />
                          </div>

                          <div className="tabular-nums grid grid-cols-2 gap-1.5 rounded-lg bg-[#EFF6FF]/45 p-2.5 text-xs">
                            <div><span className="text-slate-500">Código DC: </span><strong className="text-[#1E3A8A]">{selectedPos.code}</strong></div>
                            <div><span className="text-slate-500">Nivel: </span><strong>{selectedPos.level}</strong></div>
                            <div><span className="text-slate-500">Ingreso / Antigüedad: </span><strong>{emp.fechaIngreso ?? emp.hireYear} ({seniority} años)</strong></div>
                            <div><span className="text-slate-500">Cédula (CI): </span><strong>{permissions.canViewCI ? emp.ci : 'Protegido RBAC'}</strong></div>
                            <div><span className="text-slate-500">Ficha / Nómina: </span><strong>{emp.ficha ?? '—'} · {emp.tipoNomina ?? 'EMPLEADOS'}</strong></div>
                            <div><span className="text-slate-500">Localidad / CECO: </span><strong>{emp.localidad ?? selectedPos.sede} {emp.ceco ? `(${emp.ceco})` : ''}</strong></div>
                            {emp.profesion && (
                              <div className="col-span-2">
                                <span className="text-slate-500">Formación: </span>
                                <strong>{emp.nivelEduc} — {emp.profesion}</strong>
                              </div>
                            )}
                            <div className="col-span-2">
                              <span className="text-slate-500">Fecha firma DC: </span>
                              <strong className={emp.dcSigned ? 'text-[#047857]' : 'text-[#B45309]'}>
                                {emp.dcSigned && emp.dcSignedAt ? new Date(emp.dcSignedAt).toLocaleString('es-VE') : 'Pendiente firma digital'}
                              </strong>
                            </div>
                          </div>

                          <div>
                            {selectedPosDC ? (
                              <button
                                type="button"
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-xs font-semibold text-white transition hover:bg-[#1E3A8A]"
                                onClick={() => {
                                  setSelectedPositionId(null);
                                  onOpenDC(selectedPosDC.id);
                                }}
                              >
                                <FileText size={13} /> Abrir DC Oficial ({selectedPosDC.sgiCode})
                              </button>
                            ) : (
                              permissions.canCreateEditDC && (
                                <button
                                  type="button"
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3 text-xs font-semibold text-white transition hover:bg-[#5B21B6]"
                                  onClick={() => {
                                    setSelectedPositionId(null);
                                    onCreateDCForPosition(selectedPos);
                                  }}
                                >
                                  <Sparkles size={13} /> Crear DC con IA
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              )}

              {drawerTab === 'dc_vigente' &&
                (selectedPosDC ? (
                  <div className="flex flex-col gap-3.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="tabular-nums font-bold text-[#1E3A8A]">
                          {selectedPosDC.sgiCode} · {selectedPosDC.version}
                        </div>
                        <div className="text-xs text-slate-500">
                          Aprobado por: {selectedPosDC.validatedBy ?? 'Pendiente'} ({selectedPosDC.validatedAt ?? '—'})
                        </div>
                      </div>
                      <StatusBadge status={selectedPosDC.status} />
                    </div>
                    <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/50 p-3.5">
                      <div className="mb-1 text-[11.5px] font-bold uppercase text-[#1E3A8A]">Propósito General</div>
                      <p className="text-[13px] text-slate-800">{selectedPosDC.purpose}</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                      <div className="mb-2 text-[11.5px] font-bold uppercase text-[#1E3A8A]">
                        Finalidades Principales ({selectedPosDC.finalidades.length})
                      </div>
                      <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-700">
                        {selectedPosDC.finalidades.map((f, i) => (
                          <li key={i}>
                            <strong>{f.accionFuncion}</strong> → {f.resultado}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      type="button"
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-[#1D4ED8] px-4 text-sm font-semibold text-white transition hover:bg-[#1E3A8A]"
                      onClick={() => {
                        setSelectedPositionId(null);
                        onOpenDC(selectedPosDC.id);
                      }}
                    >
                      Abrir Formato Oficial E-G-GH-015#1 Completo
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-7 text-center">
                    <FileText size={30} className="text-[#B91C1C]" />
                    <div className="font-bold text-[#B91C1C]">Cargo pendiente por montar Descripción de Cargo</div>
                    {permissions.canCreateEditDC && (
                      <button
                        type="button"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-4 text-xs font-semibold text-white transition hover:bg-[#5B21B6]"
                        onClick={() => {
                          setSelectedPositionId(null);
                          onCreateDCForPosition(selectedPos);
                        }}
                      >
                        <Sparkles size={14} /> Crear Descripción de Cargo con IA
                      </button>
                    )}
                  </div>
                ))}

              {drawerTab === 'dc_editable' && (
                <div className="flex flex-col gap-4">
                  <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/50 p-4">
                    <div className="text-sm font-semibold text-[#6D28D9]">Acceso a DC Editable (E-G-GH-015#1)</div>
                    <p className="mt-1 mb-3 text-xs text-slate-600">
                      Abra el editor tipo Word con autoayuda SGI, control de cambios de gerentes y exportación a `.docx` y `.pdf`.
                    </p>
                    {selectedPosDC ? (
                      <button
                        type="button"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1E3A8A]"
                        onClick={() => {
                          setSelectedPositionId(null);
                          onOpenDC(selectedPosDC.id);
                        }}
                      >
                        <FileText size={14} /> Ir al Editor ({selectedPosDC.sgiCode})
                      </button>
                    ) : permissions.canCreateEditDC ? (
                      <button
                        type="button"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3.5 text-xs font-semibold text-white transition hover:bg-[#5B21B6]"
                        onClick={() => {
                          setSelectedPositionId(null);
                          onCreateDCForPosition(selectedPos);
                        }}
                      >
                        <Sparkles size={14} /> Crear DC Oficial con IA
                      </button>
                    ) : (
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">Solo lectura</span>
                    )}
                  </div>

                  {permissions.canViewSalary ? (
                    <div className="rounded-xl border border-[#D1FAE5] bg-white p-4">
                      <div className="mb-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[#047857]">
                          <DollarSign size={16} className="text-[#059669]" /> Oferta Salarial Asociada
                        </div>
                        {permissions.canEditSalary && !editingSalary && (
                          <button
                            type="button"
                            className="inline-flex h-7 items-center rounded-md border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 text-xs font-semibold text-[#6D28D9] transition hover:bg-[#EDE9FE]"
                            onClick={() => setEditingSalary({ ...selectedPos.salaryOffer })}
                          >
                            Editar banda
                          </button>
                        )}
                      </div>
                      {editingSalary ? (
                        <div className="flex flex-col gap-2.5">
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="text-xs font-semibold text-slate-700">Mínimo ({editingSalary.currency})</label>
                              <input
                                type="number"
                                className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                                value={editingSalary.min}
                                onChange={(e) => setEditingSalary({ ...editingSalary, min: Number(e.target.value) })}
                              />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-slate-700">Máximo ({editingSalary.currency})</label>
                              <input
                                type="number"
                                className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                                value={editingSalary.max}
                                onChange={(e) => setEditingSalary({ ...editingSalary, max: Number(e.target.value) })}
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-slate-700">Condiciones / Beneficios</label>
                            <textarea
                              className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm"
                              rows={3}
                              value={editingSalary.packageNotes}
                              onChange={(e) => setEditingSalary({ ...editingSalary, packageNotes: e.target.value })}
                            />
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              className="inline-flex h-8 items-center rounded-lg bg-[#059669] px-3 text-xs font-semibold text-white transition hover:bg-[#047857]"
                              onClick={() => {
                                onUpdateSalary(selectedPos.id, editingSalary);
                                setEditingSalary(null);
                              }}
                            >
                              Guardar oferta
                            </button>
                            <button
                              type="button"
                              className="inline-flex h-8 items-center rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700"
                              onClick={() => setEditingSalary(null)}
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="tabular-nums text-xl font-bold text-[#047857]">
                            {selectedPos.salaryOffer.currency} {selectedPos.salaryOffer.min.toLocaleString()} – {selectedPos.salaryOffer.max.toLocaleString()}
                          </div>
                          <p className="mt-1.5 text-xs text-slate-600">{selectedPos.salaryOffer.packageNotes}</p>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E3A8A]">
                      <Lock size={15} className="mt-0.5 shrink-0" />
                      <span>La oferta salarial está protegida y restringida a Planificación/Compensación y Captación.</span>
                    </div>
                  )}
                </div>
              )}

              {drawerTab === 'historial' && (
                <div className="flex flex-col gap-3">
                  <div className="text-sm font-semibold text-[#1E3A8A]">Versiones anteriores archivadas (Sello OBSOLETO)</div>
                  {state.dcHistory.filter((h) => h.positionCode === selectedPos.code).length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                      No hay versiones anteriores archivadas para {selectedPos.code}.
                    </div>
                  ) : (
                    state.dcHistory
                      .filter((h) => h.positionCode === selectedPos.code)
                      .map((h) => (
                        <div key={h.id} className="rounded-lg border border-slate-200 p-3">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="tabular-nums text-[#1E3A8A]">{h.sgiCode} · {h.version}</span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">OBSOLETO {h.archivedAt}</span>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-600">{h.changeSummary}</p>
                        </div>
                      ))
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <SignatureModal
        isOpen={showSignModal}
        onClose={() => setShowSignModal(false)}
        title={`Revisado por Gerente — ${currentGerencia?.fullCode ?? ''}`}
        subtitle={`${currentGerencia?.name ?? ''} · Procedimiento P-G-GH-013 v.3`}
        signerName={user.displayName}
        signerRole={user.title}
        attestationText="Confirmo que la estructura jerárquica, nombres de cargos y líneas de subordinación/asesoría corresponden fielmente a mi gerencia y autorizo a Gestión Humana a aprobar y guardar esta versión como vigente."
        onConfirm={async (sigPayload) => {
          if (currentGerencia) await onValidateOrgChart(currentGerencia.id, sigPayload);
        }}
      />

      {showNewPosModal && (
        <div
          className="ls-modal-backdrop fixed inset-0 z-60 flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowNewPosModal(false)}
        >
          <div
            className="ls-modal ls-modal-panel flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFD] px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[#1E3A8A]">Registrar Nuevo Cargo en Organigrama</h3>
                <p className="text-xs text-slate-600">Codificación oficial P-G-GH-015 (DC-UNIDAD-AREA-CARGO).</p>
              </div>
              <button
                type="button"
                className="ls-btn inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                onClick={() => setShowNewPosModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreatePositionSubmit}>
              <div className="ls-light-scroll flex flex-col gap-3.5 overflow-y-auto px-6 py-5">
                <div className="grid grid-cols-[1fr_1.6fr] gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Código Oficial DC</label>
                    <input className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none" required placeholder="Ej. DC-GGCR-VAL-ANVA" value={newPosForm.code} onChange={(e) => setNewPosForm({ ...newPosForm, code: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Denominación del Cargo</label>
                    <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none" required placeholder="Ej. Analista de Validación" value={newPosForm.title} onChange={(e) => setNewPosForm({ ...newPosForm, title: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-[1fr_1fr_90px] gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Nivel del Cargo</label>
                    <select className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm" value={newPosForm.level} onChange={(e) => setNewPosForm({ ...newPosForm, level: e.target.value as PositionLevel })}>
                      {POSITION_LEVELS.map((lv) => <option key={lv} value={lv}>{lv}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Reporta a</label>
                    <select className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm" value={newPosForm.parentId} onChange={(e) => setNewPosForm({ ...newPosForm, parentId: e.target.value })}>
                      {visiblePositions.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Banda SG</label>
                    <input className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" value={newPosForm.bandaSG} onChange={(e) => setNewPosForm({ ...newPosForm, bandaSG: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-[1fr_1fr_90px] gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Gerencia Dpto. / Unidad</label>
                    <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Ej. Validación" value={newPosForm.department} onChange={(e) => setNewPosForm({ ...newPosForm, department: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Localidad</label>
                    <select className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm" value={newPosForm.sede} onChange={(e) => setNewPosForm({ ...newPosForm, sede: e.target.value })}>
                      <option value="PLANTA BOLEITA">PLANTA BOLEITA</option>
                      <option value="CEDI">CEDI</option>
                      <option value="ALMACENADORA GUACARA">ALMACENADORA GUACARA</option>
                      <option value="SEDE REGIONAL">SEDE REGIONAL</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Plazas</label>
                    <input type="number" min={1} className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" value={newPosForm.headcountBudget} onChange={(e) => setNewPosForm({ ...newPosForm, headcountBudget: Number(e.target.value) })} />
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-slate-700">
                  <input type="checkbox" checked={newPosForm.isAdvisory} onChange={(e) => setNewPosForm({ ...newPosForm, isAdvisory: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
                  Relación de asesoría / Staff (trazo discontinuo violeta según P-G-GH-013 §V.6.2)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Oferta Salarial Mínima (USD)</label>
                    <input type="number" className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={newPosForm.salaryMin} onChange={(e) => setNewPosForm({ ...newPosForm, salaryMin: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-800">Oferta Salarial Máxima (USD)</label>
                    <input type="number" className="tabular-nums mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={newPosForm.salaryMax} onChange={(e) => setNewPosForm({ ...newPosForm, salaryMax: Number(e.target.value) })} />
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                <button type="button" className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700" onClick={() => setShowNewPosModal(false)}>Cancelar</button>
                <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-[#1D4ED8] px-4 text-sm font-semibold text-white transition hover:bg-[#1E3A8A]">Registrar en Organigrama</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN: ELIMINAR CARGO / CAJITA DEL ORGANIGRAMA */}
      {positionToDelete && onDeletePosition && (() => {
        const linkedOccupants = state.employees.filter((e) => e.positionId === positionToDelete.id);
        const linkedDC = positionToDelete.dcId
          ? state.jobDescriptions.find((d) => d.id === positionToDelete.dcId)
          : state.jobDescriptions.find((d) => d.positionId === positionToDelete.id);
        const directSubordinates = state.positions.filter((p) => p.parentId === positionToDelete.id);
        const gerName = state.gerencias.find((g) => g.id === positionToDelete.gerenciaId)?.name ?? positionToDelete.department;

        return (
          <div
            className="ls-modal-backdrop no-print fixed inset-0 z-70 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-pos-modal-title"
            onClick={() => !deletingPosition && setPositionToDelete(null)}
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
                  <h3 id="delete-pos-modal-title" className="text-[16px] font-bold text-slate-900">
                    Eliminar cargo del organigrama
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Esta acción elimina permanentemente la posición de Firestore y actualiza métricas en tiempo real.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deletingPosition}
                  onClick={() => setPositionToDelete(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                  aria-label="Cerrar"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex flex-col gap-3.5 px-6 py-5 text-[13px]">
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                  <div className="tabular-nums text-xs font-semibold text-[#1E3A8A]">{positionToDelete.code}</div>
                  <div className="mt-0.5 text-[14.5px] font-bold text-slate-900">{positionToDelete.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {gerName} · {positionToDelete.level}
                  </div>
                </div>

                {linkedOccupants.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-500/[0.06] p-3 text-xs text-[#92400E]">
                    <strong>Ocupante(s) vinculados ({linkedOccupants.length}):</strong>{' '}
                    {linkedOccupants.slice(0, 4).map((e) => e.fullName).join(', ')}
                    {linkedOccupants.length > 4 ? ` y ${linkedOccupants.length - 4} más` : ''}. Sus fichas en nómina se conservarán sin referencia rota a este cargo.
                  </div>
                )}

                {directSubordinates.length > 0 && (
                  <div className="rounded-xl border border-blue-200 bg-blue-500/[0.06] p-3 text-xs text-[#1E3A8A]">
                    <strong>Cargos subordinados ({directSubordinates.length}):</strong> Se reasignarán automáticamente al cargo superior para mantener intacta la jerarquía del organigrama.
                  </div>
                )}

                {linkedDC ? (
                  <div className="rounded-xl border border-red-200/80 bg-red-500/[0.05] p-3 text-xs text-slate-700">
                    <div className="font-semibold text-[#B91C1C]">
                      Descripción de Cargo vinculada: {linkedDC.sgiCode} · {linkedDC.title} ({linkedDC.version})
                    </div>
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-2 font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={deleteLinkedDC}
                        onChange={(e) => setDeleteLinkedDC(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      Eliminar también la Descripción de Cargo vinculada (recomendado para evitar documentos huérfanos)
                    </label>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-600">
                    Este cargo no tiene Descripción de Cargo vinculada.
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-[#F8FAFD] px-6 py-3.5">
                <button
                  type="button"
                  disabled={deletingPosition}
                  onClick={() => setPositionToDelete(null)}
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deletingPosition}
                  onClick={async () => {
                    setDeletingPosition(true);
                    try {
                      await onDeletePosition(positionToDelete.id, { deleteLinkedDC });
                      if (selectedPositionId === positionToDelete.id) {
                        setSelectedPositionId(null);
                      }
                      setPositionToDelete(null);
                    } finally {
                      setDeletingPosition(false);
                    }
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 text-[13px] font-semibold text-white transition hover:bg-[#991B1B] disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  {deletingPosition ? 'Eliminando...' : 'Eliminar cargo'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
