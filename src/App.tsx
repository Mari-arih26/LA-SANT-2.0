import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Timestamp } from 'firebase/firestore';
import { CheckCircle2, Search, X } from 'lucide-react';
import AuthScreen from './components/AuthScreen';
import AppShell from './components/AppShell';
import DashboardModule, { computeKpis } from './components/DashboardModule';
import CaptacionPortal from './components/CaptacionPortal';
import OrgChartModule from './components/OrgChartModule';
import JobDescriptionsModule from './components/JobDescriptionsModule';
import CollaboratorPortal from './components/CollaboratorPortal';
import AiDatabaseSyncModule from './components/AiDatabaseSyncModule';
import TempAccessModule, { type NewTempAccessInput } from './components/TempAccessModule';
import RepositoriesModule from './components/RepositoriesModule';
import AuditReportsModule from './components/AuditReportsModule';
import FirebaseConfigModule from './components/FirebaseConfigModule';
import {
  ROLES,
  ROLE_META,
  DC_STATUSES,
  getPermissions,
  isGrantActive,
} from './utils/rbac';
import {
  loadRoleScopedCollections,
  saveLocalState,
  resetLocalDemoState,
  restoreSavedSession,
  logoutSession,
  createCloudDocument,
  updateCloudDocument,
  appendAuditLogToCloud,
  persistDatabaseSyncToCloud,
  seedInitialCatalogToCloud,
  uploadSignatureImage,
} from './services/dataStore';
import type {
  AIReconciliationResult,
  AppNotification,
  AppState,
  AuditLogEntry,
  DCHistoryItem,
  JobDescription,
  ManagerChangeLog,
  ModuleRoute,
  OrgChartHistoryItem,
  Position,
  SalaryOffer,
  SessionMode,
  SignaturePayload,
  TemporaryAccessGrant,
  UserProfile,
} from './types/hr';

const TRACKED_DC_FIELDS: Array<{ path: string; label: string }> = [
  { path: 'suplente', label: '1. Suplente' },
  { path: 'reportsTo', label: '1. Reporta a' },
  { path: 'purpose', label: '2. Propósito General' },
  { path: 'finalidades', label: '3. Finalidades (Acción/Función y Resultado)' },
  { path: 'naturalezaAlcance.entorno', label: '4.1 Entorno' },
  { path: 'naturalezaAlcance.actividades', label: '4.2 Actividades' },
  { path: 'naturalezaAlcance.autoridadAutonomia', label: '4.3 Autoridad y Autonomía' },
  { path: 'naturalezaAlcance.dimension', label: '4.4 Dimensión' },
  { path: 'naturalezaAlcance.organizacion', label: '4.5 Organización' },
  { path: 'naturalezaAlcance.otrosRoles', label: '4.6 Otros Roles' },
  { path: 'relaciones.internas', label: '5.1 Relaciones Internas' },
  { path: 'relaciones.externas', label: '5.2 Relaciones Externas' },
  { path: 'perfil.nivelEducativo', label: '6.1 Nivel Educativo' },
  { path: 'perfil.experiencia', label: '6.2 Experiencia' },
  { path: 'perfil.conocimientos', label: '6.3 Conocimientos' },
  { path: 'perfil.habilidades', label: '6.4 Habilidades' },
];

function getFieldVal(obj: JobDescription, path: string): string {
  const val: unknown = path.split('.').reduce<unknown>((acc, k) => {
    if (acc && typeof acc === 'object' && k in acc) {
      return (acc as Record<string, unknown>)[k];
    }
    return undefined;
  }, obj);
  if (Array.isArray(val)) {
    return val
      .map((f) => {
        const item = f as { accionFuncion?: string; resultado?: string };
        return `${item.accionFuncion ?? ''} -> ${item.resultado ?? ''}`;
      })
      .join(' | ');
  }
  return String(val ?? '');
}

function bumpVersion(verStr = 'v.1'): string {
  const dotMatch = /^v\.(\d+)$/.exec(verStr);
  if (dotMatch) return `v.${Number(dotMatch[1]) + 1}`;
  const semMatch = /^v(\d+)\.(\d+)$/.exec(verStr);
  if (semMatch) return `v.${Number(semMatch[2]) + 1}`;
  return 'v.2';
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [sessionMode, setSessionMode] = useState<SessionMode>('demo');
  const [authReady, setAuthReady] = useState(false);
  const [state, setState] = useState<AppState | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [activeRoute, setActiveRoute] = useState<ModuleRoute>('dashboard');
  const [selectedDcToOpen, setSelectedDcToOpen] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const autoSeededRef = useRef(false);

  if (fatalError) {
    throw fatalError;
  }

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 4200);
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeRoute, user?.uid]);

  // Auth Readiness Gate: restore session BEFORE any Firestore data reads
  useEffect(() => {
    const unsub = restoreSavedSession((restored) => {
      if (restored.user && restored.mode) {
        setUser(restored.user);
        setSessionMode(restored.mode);
        setActiveRoute(ROLE_META[restored.user.role]?.defaultRoute ?? 'dashboard');
      } else {
        setUser(null);
        setState(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Load role-scoped collections strictly AFTER authReady && user
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;

    const load = async () => {
      setLoadingData(true);
      try {
        let data = await loadRoleScopedCollections(user, sessionMode);
        if (
          !cancelled &&
          sessionMode === 'firebase' &&
          user.role === ROLES.ADMIN_PLANIFICACION &&
          data.gerencias.length === 0 &&
          !autoSeededRef.current
        ) {
          autoSeededRef.current = true;
          data = await seedInitialCatalogToCloud(user);
          if (!cancelled) {
            showToast('Catálogo inicial SGI sincronizado automáticamente en Cloud Firestore.');
          }
        }
        if (!cancelled) {
          setState(data);
        }
      } catch (err) {
        if (!cancelled) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      } finally {
        if (!cancelled) {
          setLoadingData(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid, user?.role, sessionMode]);

  const runCloudMutation = (op: Promise<void>) => {
    void op.catch((err) => {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    });
  };

  const updateState = (updater: AppState | ((prev: AppState) => AppState)) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (sessionMode === 'demo') {
        saveLocalState(next);
      }
      return next;
    });
  };

  const logAudit = (
    action: string,
    entityType: string,
    entityCode: string,
    details: string
  ): AuditLogEntry | null => {
    if (!user) return null;
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      actorUid: user.uid,
      timestamp: new Date().toISOString(),
      actorName: user.displayName,
      actorRole: user.role,
      action,
      entityType,
      entityCode,
      details,
    };
    runCloudMutation(appendAuditLogToCloud(entry, sessionMode));
    return entry;
  };

  const handleAuthenticated = (loggedUser: UserProfile, mode: SessionMode) => {
    setSessionMode(mode);
    setUser(loggedUser);
    setActiveRoute(ROLE_META[loggedUser.role]?.defaultRoute ?? 'dashboard');
    showToast(
      `Bienvenido/a, ${loggedUser.displayName}. Sesión ${mode === 'firebase' ? 'Firebase Cloud' : 'Demo Local'} activa.`
    );
  };

  const handleLogout = async () => {
    await logoutSession();
    setUser(null);
    setState(null);
    setGlobalSearch('');
    setSelectedDcToOpen(null);
  };

  const handleSeedCloudCatalog = async () => {
    if (!user || sessionMode !== 'firebase') return;
    try {
      const fresh = await seedInitialCatalogToCloud(user);
      setState(fresh);
      showToast('Catálogo oficial SGI cargado y sincronizado en Cloud Firestore.');
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const permissions = useMemo(() => (user ? getPermissions(user.role) : null), [user]);

  const handleNavigate = (route: ModuleRoute) => {
    if (!permissions) return;
    if (!permissions.modules.includes(route)) {
      showToast('Acceso denegado: este módulo no corresponde a su rol.');
      return;
    }
    setActiveRoute(route);
  };

  const handleOpenDC = (dcId: string) => {
    if (!permissions?.modules.includes('descripciones')) return;
    setSelectedDcToOpen(dcId);
    setActiveRoute('descripciones');
  };

  const handleValidateOrgChart = async (gerenciaId: string, sigPayload: SignaturePayload) => {
    if (!user || !state) return;
    const signatureUrl = await uploadSignatureImage(
      user.uid,
      `org_${gerenciaId}`,
      sigPayload.signatureDataUrl,
      sessionMode
    );
    const ger = state.gerencias.find((g) => g.id === gerenciaId);
    const validationObj = {
      validated: true,
      validatedBy: `${user.displayName} (${user.title})`,
      validatedAt: sigPayload.signedAt,
      signatureDataUrl: signatureUrl,
      verificationHash: sigPayload.hash,
    };
    const nextStatus = 'Revisado por Gerente (Listo para aprobar GH)';
    const auditEntry = logAudit(
      'ORGANIGRAMA_REVISADO_GERENTE',
      'Organigrama',
      ger?.fullCode ?? gerenciaId,
      `${user.displayName} firmó el recuadro "Revisado por" del organigrama ${ger?.fullCode ?? ''}.`
    );

    runCloudMutation(
      updateCloudDocument(
        'gerencias',
        gerenciaId,
        {
          managerValidation: validationObj,
          lastUpdated: sigPayload.signedAt,
          status: nextStatus,
        },
        sessionMode
      )
    );

    updateState((prev) => ({
      ...prev,
      gerencias: prev.gerencias.map((g) =>
        g.id === gerenciaId
          ? {
              ...g,
              managerValidation: validationObj,
              lastUpdated: sigPayload.signedAt,
              status: nextStatus,
            }
          : g
      ),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast('Firma de revisión estampada. Gestión Humana ya puede aprobarlo y guardarlo como versión vigente.');
  };

  const handlePublishOrgChartVersion = (gerenciaId: string) => {
    if (!user || !state) return;
    const ger = state.gerencias.find((g) => g.id === gerenciaId);
    if (!ger) return;
    const gerPositions = state.positions.filter((p) => p.gerenciaId === gerenciaId);
    const gerEmployees = state.employees.filter((e) => e.gerenciaId === gerenciaId);
    const effectiveDate = new Date().toISOString().slice(0, 10);
    const ghApproval = {
      approved: true,
      approvedBy: user.displayName,
      approvedAt: new Date().toISOString(),
    };

    const archivedSnapshot: OrgChartHistoryItem = {
      id: `orghist-${Date.now()}`,
      gerenciaId: ger.id,
      gerenciaCode: ger.code,
      gerenciaName: ger.name,
      version: ger.version,
      createdAt: ger.effectiveDate,
      archivedAt: effectiveDate,
      validatedBy: ger.managerValidation.validatedBy ?? ger.managerName,
      validatedAt: ger.managerValidation.validatedAt ?? new Date().toISOString(),
      totalPositions: gerPositions.length,
      totalEmployees: gerEmployees.length,
      summary: `Resguardo automático sellado como OBSOLETO (P-G-GH-013 §8) al oficializar la versión revisada por ${ger.managerValidation.validatedBy ?? 'Gerencia'}.`,
      nodesSnapshot: gerPositions.map((p) => ({
        code: p.code,
        title: p.title,
        level: p.level,
        occupants: gerEmployees.filter((e) => e.positionId === p.id).length,
      })),
    };

    const auditEntry = logAudit(
      'ORGANIGRAMA_APROBADO_VIGENTE',
      'Organigrama',
      ger.fullCode,
      `Gestión Humana aprobó y oficializó ${ger.fullCode} como versión vigente.`
    );

    runCloudMutation(
      updateCloudDocument(
        'gerencias',
        gerenciaId,
        { status: 'Vigente', effectiveDate, ghApproval },
        sessionMode
      )
    );
    runCloudMutation(
      createCloudDocument('orgChartHistory', archivedSnapshot.id, archivedSnapshot, sessionMode, {
        appendOnly: true,
      })
    );

    updateState((prev) => ({
      ...prev,
      gerencias: prev.gerencias.map((g) =>
        g.id === gerenciaId ? { ...g, status: 'Vigente', effectiveDate, ghApproval } : g
      ),
      orgChartHistory: [archivedSnapshot, ...prev.orgChartHistory],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Organigrama ${ger.fullCode} aprobado por Gestión Humana y guardado como vigente.`);
  };

  const handleAddPosition = (newPosInput: Omit<Position, 'id' | 'dcId'>) => {
    if (!state) return;
    const id = `pos-${Date.now()}`;
    const newPos: Position = { ...newPosInput, id, dcId: null };
    const ger = state.gerencias.find((g) => g.id === newPos.gerenciaId);
    const auditEntry = logAudit(
      'CARGO_CREADO',
      'Organigrama',
      newPos.code,
      `Registró el cargo "${newPos.title}" (${newPos.level}) en ${ger?.name ?? ''}. Pendiente por crear DC.`
    );

    runCloudMutation(createCloudDocument('positions', id, newPos, sessionMode));

    if (ger) {
      const nextVer = bumpVersion(ger.version);
      const gerUpdate = {
        version: nextVer,
        fullCode: `${ger.code}-${nextVer}`,
        status: 'Pendiente validación gerencial',
        managerValidation: {
          validated: false,
          validatedBy: null,
          validatedAt: null,
          signatureDataUrl: null,
          verificationHash: null,
        },
        ghApproval: { approved: false, approvedBy: null, approvedAt: null },
      };
      runCloudMutation(updateCloudDocument('gerencias', ger.id, gerUpdate, sessionMode));
    }

    updateState((prev) => {
      const nextGerencias = prev.gerencias.map((g) => {
        if (g.id !== newPos.gerenciaId) return g;
        const nextVer = bumpVersion(g.version);
        return {
          ...g,
          version: nextVer,
          fullCode: `${g.code}-${nextVer}`,
          status: 'Pendiente validación gerencial',
          managerValidation: {
            validated: false,
            validatedBy: null,
            validatedAt: null,
            signatureDataUrl: null,
            verificationHash: null,
          },
          ghApproval: { approved: false, approvedBy: null, approvedAt: null },
        };
      });
      return {
        ...prev,
        positions: [...prev.positions, newPos],
        gerencias: nextGerencias,
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast(`Cargo ${newPos.code} registrado en el organigrama. El indicador "DC faltantes" fue actualizado.`);
  };

  const handleUpdateSalary = (positionId: string, salaryOffer: SalaryOffer) => {
    if (!state) return;
    const pos = state.positions.find((p) => p.id === positionId);
    const auditEntry = logAudit(
      'OFERTA_SALARIAL_ACTUALIZADA',
      'Compensación',
      pos?.code ?? positionId,
      `Actualizó oferta salarial de ${pos?.title ?? ''}: ${salaryOffer.currency} ${salaryOffer.min}–${salaryOffer.max}.`
    );

    runCloudMutation(updateCloudDocument('positions', positionId, { salaryOffer }, sessionMode));

    updateState((prev) => ({
      ...prev,
      positions: prev.positions.map((p) => (p.id === positionId ? { ...p, salaryOffer } : p)),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast('Oferta salarial actualizada y visible inmediatamente en el Portal de Captación.');
  };

  const handleCreateDCForPosition = (pos: Position) => {
    if (!user || !state) return;
    const ger = state.gerencias.find((g) => g.id === pos.gerenciaId);
    const parentPos = state.positions.find((p) => p.id === pos.parentId);
    const newDcId = `dc-${pos.code.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now()}`;

    const newDC: JobDescription = {
      id: newDcId,
      formatCode: 'E – G – GH – 015#1 v.1',
      procedureCode: 'P-G-GH-015 v.4',
      sgiCode: pos.code.startsWith('DC-') ? pos.code : `DC-${ger?.sigla ?? 'GG'}-${pos.code}`,
      positionId: pos.id,
      positionCode: pos.code,
      title: pos.title,
      suplente: 'Por definir',
      gerenciaId: pos.gerenciaId,
      gerenciaName: ger?.name ?? 'Gerencia General',
      department: pos.department,
      sede: pos.sede === 'PLANTA BOLEITA' ? 'Caracas — Planta Boleíta' : pos.sede,
      level: pos.level,
      reportsTo: parentPos?.title ?? ger?.managerName ?? 'Gerencia del Área',
      version: 'v.1',
      status: DC_STATUSES.NUEVA,
      createdAt: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
      validatedAt: null,
      validatedBy: null,
      elaboratedBy: `${user.displayName} (Planificación, Compensación y Nómina)`,
      purpose: '',
      finalidades: [{ accionFuncion: '', resultado: '' }],
      naturalezaAlcance: {
        entorno: '',
        actividades: '',
        autoridadAutonomia: '',
        dimension: '',
        organizacion: 'No Aplica.',
        otrosRoles: '',
      },
      relaciones: { internas: '', externas: '' },
      perfil: { nivelEducativo: '', experiencia: '', conocimientos: '', habilidades: '' },
      managerValidation: { validated: false, validatedBy: null, validatedAt: null, signatureDataUrl: null },
      collaboratorSignatures: [],
      managerChangeLogs: [],
    };

    const auditEntry = logAudit(
      'DC_CREADA',
      'Descripción de Cargo',
      newDC.sgiCode,
      `Creó borrador oficial E-G-GH-015#1 (${newDC.sgiCode}) para "${pos.title}".`
    );

    runCloudMutation(createCloudDocument('jobDescriptions', newDcId, newDC, sessionMode));
    runCloudMutation(updateCloudDocument('positions', pos.id, { dcId: newDcId }, sessionMode));

    updateState((prev) => ({
      ...prev,
      jobDescriptions: [newDC, ...prev.jobDescriptions],
      positions: prev.positions.map((p) => (p.id === pos.id ? { ...p, dcId: newDcId } : p)),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    setSelectedDcToOpen(newDcId);
    setActiveRoute('descripciones');
    showToast(`Borrador oficial ${newDC.sgiCode} creado. Puede redactarlo con el Asistente de IA P-G-GH-015.`);
  };

  const handleSaveDC = async (updatedDraft: JobDescription, opts?: { isManagerEdit?: boolean }) => {
    if (!user || !state) return;
    const isManagerEdit = Boolean(opts?.isManagerEdit);
    const original = state.jobDescriptions.find((d) => d.id === updatedDraft.id);
    if (!original) return;

    const timestamp = new Date().toISOString();
    const newManagerDiffs: ManagerChangeLog[] = [];

    if (isManagerEdit) {
      for (const { path, label } of TRACKED_DC_FIELDS) {
        const oldVal = getFieldVal(original, path);
        const newVal = getFieldVal(updatedDraft, path);
        if (oldVal.trim() !== newVal.trim()) {
          newManagerDiffs.push({
            id: `chg-${Date.now()}-${path}`,
            changedBy: user.displayName,
            changedByEmail: user.email,
            timestamp,
            field: path,
            fieldLabel: label,
            oldValue: oldVal,
            newValue: newVal,
          });
        }
      }
    }

    const finalDC: JobDescription = {
      ...updatedDraft,
      updatedAt: timestamp,
      managerChangeLogs: [...newManagerDiffs, ...original.managerChangeLogs],
    };

    const auditEntry = logAudit(
      isManagerEdit ? 'DC_MODIFICADA_POR_GERENTE' : 'DC_ACTUALIZADA_ADMIN',
      'Descripción de Cargo',
      finalDC.sgiCode,
      isManagerEdit
        ? `Gerente modificó ${newManagerDiffs.length} apartado(s) bajo permiso temporal: ${newManagerDiffs.map((c) => c.fieldLabel).join(', ') || 'Sin cambios'}.`
        : `Gestión Humana guardó ${finalDC.sgiCode} (${finalDC.version}) · Estatus: ${finalDC.status}.`
    );

    const cloudPatch: Record<string, unknown> = isManagerEdit
      ? {
          suplente: finalDC.suplente ?? '',
          reportsTo: finalDC.reportsTo,
          purpose: finalDC.purpose,
          finalidades: finalDC.finalidades,
          naturalezaAlcance: finalDC.naturalezaAlcance,
          relaciones: finalDC.relaciones,
          perfil: finalDC.perfil,
          managerChangeLogs: finalDC.managerChangeLogs,
        }
      : {
          sgiCode: finalDC.sgiCode,
          title: finalDC.title,
          suplente: finalDC.suplente ?? '',
          department: finalDC.department,
          sede: finalDC.sede,
          level: finalDC.level,
          reportsTo: finalDC.reportsTo,
          version: finalDC.version,
          status: finalDC.status,
          purpose: finalDC.purpose,
          finalidades: finalDC.finalidades,
          naturalezaAlcance: finalDC.naturalezaAlcance,
          relaciones: finalDC.relaciones,
          perfil: finalDC.perfil,
          managerChangeLogs: finalDC.managerChangeLogs,
        };

    runCloudMutation(updateCloudDocument('jobDescriptions', finalDC.id, cloudPatch, sessionMode));

    updateState((prev) => ({
      ...prev,
      jobDescriptions: prev.jobDescriptions.map((d) => (d.id === finalDC.id ? finalDC : d)),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));

    showToast(
      isManagerEdit
        ? `Cambios guardados y auditados (${newManagerDiffs.length} apartado(s) registrados con fecha y hora).`
        : `Descripción de Cargo ${finalDC.sgiCode} guardada exitosamente.`
    );
  };

  const handleValidateDCByManager = async (dcId: string, sigPayload: SignaturePayload) => {
    if (!user || !state) return;
    const dc = state.jobDescriptions.find((d) => d.id === dcId);
    if (!dc) return;
    const signatureUrl = await uploadSignatureImage(
      user.uid,
      `dc_mgr_${dcId}`,
      sigPayload.signatureDataUrl,
      sessionMode
    );
    const dateShort = sigPayload.signedAt.slice(0, 10);
    const hasEmployees = state.employees.some((e) => e.positionId === dc.positionId);
    const nextStatus = hasEmployees ? DC_STATUSES.PENDIENTE_FIRMA : DC_STATUSES.VIGENTE;
    const managerValidation = {
      validated: true,
      validatedBy: user.displayName,
      validatedAt: sigPayload.signedAt,
      signatureDataUrl: signatureUrl,
      verificationHash: sigPayload.hash,
    };

    const updatedDC: JobDescription = {
      ...dc,
      validatedAt: dateShort,
      validatedBy: user.displayName,
      status: nextStatus,
      updatedAt: sigPayload.signedAt,
      managerValidation,
    };

    const auditEntry = logAudit(
      'DC_VALIDADA_GERENCIALMENTE',
      'Descripción de Cargo',
      dc.sgiCode,
      `${user.displayName} firmó "Revisado y Aprobado por" en ${dc.sgiCode} (${dc.version}).`
    );

    runCloudMutation(
      updateCloudDocument(
        'jobDescriptions',
        dcId,
        {
          validatedAt: dateShort,
          validatedBy: user.displayName,
          status: nextStatus,
          managerValidation,
        },
        sessionMode
      )
    );

    updateState((prev) => ({
      ...prev,
      jobDescriptions: prev.jobDescriptions.map((d) => (d.id === dcId ? updatedDC : d)),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`DC ${dc.sgiCode} aprobada gerencialmente.`);
  };

  const handleSignDCByEmployee = async (dcId: string, employeeId: string, sigPayload: SignaturePayload) => {
    if (!user || !state) return;
    const dc = state.jobDescriptions.find((d) => d.id === dcId);
    const emp = state.employees.find((e) => e.id === employeeId);
    if (!dc || !emp) return;

    const signatureUrl = await uploadSignatureImage(
      user.uid,
      `dc_emp_${dcId}_${employeeId}`,
      sigPayload.signatureDataUrl,
      sessionMode
    );
    const newSigRecord = {
      employeeId: emp.id,
      employeeName: emp.fullName,
      ci: emp.ci,
      email: emp.email,
      signedAt: sigPayload.signedAt,
      signatureDataUrl: signatureUrl,
      hash: sigPayload.hash,
    };

    const nextSigs = [
      ...dc.collaboratorSignatures.filter((s) => s.employeeId !== emp.id),
      newSigRecord,
    ];
    const totalOcc = state.employees.filter((e) => e.positionId === dc.positionId).length;
    const allSigned = totalOcc > 0 && nextSigs.length >= totalOcc;
    const nextStatus = allSigned && dc.managerValidation.validated ? DC_STATUSES.VIGENTE : dc.status;

    const updatedDC: JobDescription = {
      ...dc,
      collaboratorSignatures: nextSigs,
      status: nextStatus,
      updatedAt: sigPayload.signedAt,
    };

    const auditEntry = logAudit(
      'DC_FIRMADA_OCUPANTE',
      'Descripción de Cargo',
      dc.sgiCode,
      `${emp.fullName} estampó firma digital en recuadro "Ocupante" (${sigPayload.hash}).`
    );

    runCloudMutation(
      updateCloudDocument(
        'jobDescriptions',
        dcId,
        { collaboratorSignatures: nextSigs, status: nextStatus },
        sessionMode
      )
    );
    runCloudMutation(
      updateCloudDocument(
        'employees',
        employeeId,
        { dcSigned: true, dcSignedAt: sigPayload.signedAt },
        sessionMode
      )
    );

    updateState((prev) => ({
      ...prev,
      jobDescriptions: prev.jobDescriptions.map((d) => (d.id === dcId ? updatedDC : d)),
      employees: prev.employees.map((e) =>
        e.id === employeeId ? { ...e, dcSigned: true, dcSignedAt: sigPayload.signedAt } : e
      ),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Firma digital de Ocupante registrada (${sigPayload.hash}).`);
  };

  const handleArchiveAndBumpDC = (dcId: string) => {
    if (!state) return;
    const dc = state.jobDescriptions.find((d) => d.id === dcId);
    if (!dc) return;
    const nextVer = bumpVersion(dc.version);

    const archived: DCHistoryItem = {
      id: `dchist-${Date.now()}`,
      dcId: dc.id,
      sgiCode: dc.sgiCode,
      positionCode: dc.positionCode,
      title: dc.title,
      gerenciaId: dc.gerenciaId,
      gerenciaName: dc.gerenciaName,
      version: dc.version,
      createdAt: dc.createdAt,
      validatedAt: dc.validatedAt ?? 'Sin validar',
      archivedAt: new Date().toISOString().slice(0, 10),
      validatedBy: dc.validatedBy ?? 'Gestión Humana',
      changeSummary: `Sellada como OBSOLETO (P-G-GH-015 §8) al abrir versión ${nextVer}.`,
      purpose: dc.purpose,
      finalidades: dc.finalidades,
    };

    const resetValidation = {
      validated: false,
      validatedBy: null,
      validatedAt: null,
      signatureDataUrl: null,
    };

    const bumpedDC: JobDescription = {
      ...dc,
      version: nextVer,
      status: DC_STATUSES.ACTUALIZACION,
      validatedAt: null,
      validatedBy: null,
      managerValidation: resetValidation,
      updatedAt: new Date().toISOString(),
    };

    const auditEntry = logAudit(
      'DC_SELLADA_OBSOLETO',
      'Repositorio DC',
      `${dc.sgiCode} ${dc.version} → ${nextVer}`,
      `Versión ${dc.version} sellada como OBSOLETO y archivada; abierta nueva versión ${nextVer}.`
    );

    runCloudMutation(
      createCloudDocument('dcHistory', archived.id, archived, sessionMode, { appendOnly: true })
    );
    runCloudMutation(
      updateCloudDocument(
        'jobDescriptions',
        dcId,
        {
          version: nextVer,
          status: DC_STATUSES.ACTUALIZACION,
          validatedAt: null,
          validatedBy: null,
          managerValidation: resetValidation,
        },
        sessionMode
      )
    );

    updateState((prev) => ({
      ...prev,
      dcHistory: [archived, ...prev.dcHistory],
      jobDescriptions: prev.jobDescriptions.map((d) => (d.id === dcId ? bumpedDC : d)),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Versión ${dc.version} sellada como OBSOLETO. Editando ahora ${nextVer}.`);
  };

  const handleCommitDatabaseSync = (reconciliation: AIReconciliationResult, sourceLabel: string) => {
    if (!state) return;
    const touchedSet = new Set(reconciliation.touchedGerenciaIds);
    const today = new Date().toISOString().slice(0, 10);

    const newOrgArchives: OrgChartHistoryItem[] = state.gerencias
      .filter((g) => touchedSet.has(g.id))
      .map((g) => {
        const gPos = state.positions.filter((p) => p.gerenciaId === g.id);
        const gEmp = state.employees.filter((e) => e.gerenciaId === g.id);
        return {
          id: `orghist-ai-${g.id}-${Date.now()}`,
          gerenciaId: g.id,
          gerenciaCode: g.code,
          gerenciaName: g.name,
          version: g.version,
          createdAt: g.effectiveDate,
          archivedAt: today,
          validatedBy: g.managerValidation.validatedBy ?? g.managerName,
          validatedAt: g.managerValidation.validatedAt ?? new Date().toISOString(),
          totalPositions: gPos.length,
          totalEmployees: gEmp.length,
          summary: `Respaldo sellado como OBSOLETO previo a sincronización IA ("${sourceLabel}").`,
          nodesSnapshot: gPos.map((p) => ({
            code: p.code,
            title: p.title,
            level: p.level,
            occupants: gEmp.filter((e) => e.positionId === p.id).length,
          })),
        };
      });

    const updatedGerencias = state.gerencias
      .filter((g) => touchedSet.has(g.id))
      .map((g) => {
        const nextVer = bumpVersion(g.version);
        return {
          ...g,
          version: nextVer,
          fullCode: `${g.code}-${nextVer}`,
          status: 'Pendiente validación gerencial',
          lastUpdated: new Date().toISOString(),
          managerValidation: {
            validated: false,
            validatedBy: null,
            validatedAt: null,
            signatureDataUrl: null,
            verificationHash: null,
          },
          ghApproval: { approved: false, approvedBy: null, approvedAt: null },
        };
      });

    const auditEntry = logAudit(
      'BD_SINCRONIZADA_IA',
      'Organigrama / Nómina',
      sourceLabel,
      `Sincronización Libro6 IA: +${reconciliation.newPositionsToCreate.length} cargos nuevos, +${reconciliation.newHires.length} ingresos, ${reconciliation.vacanciesDetected.length} vacantes detectadas.`
    );

    runCloudMutation(
      persistDatabaseSyncToCloud(
        {
          updatedGerencias,
          newPositions: reconciliation.newPositionsToCreate,
          updatedEmployees: reconciliation.updatedEmployees,
          newHires: reconciliation.newHires,
          newOrgArchives,
        },
        sessionMode
      )
    );

    updateState((prev) => {
      const untouchedEmployees = prev.employees.filter((e) => !touchedSet.has(e.gerenciaId));
      const mergedEmployees = [
        ...untouchedEmployees,
        ...reconciliation.updatedEmployees,
        ...reconciliation.newHires,
      ];
      const updatedMap = new Map(updatedGerencias.map((g) => [g.id, g]));
      const nextGerencias = prev.gerencias.map((g) => updatedMap.get(g.id) ?? g);

      return {
        ...prev,
        gerencias: nextGerencias,
        positions: [...prev.positions, ...reconciliation.newPositionsToCreate],
        employees: mergedEmployees,
        orgChartHistory: [...newOrgArchives, ...prev.orgChartHistory],
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });

    showToast('Organigramas actualizados masivamente con IA e historial anterior preservado como OBSOLETO.');
  };

  const handleGrantAccess = (input: NewTempAccessInput) => {
    if (!user) return;
    const nowMs = Date.now();
    const expiresDate = new Date(nowMs + input.durationHours * 3600 * 1000);
    const tokenPrefix = input.type === 'gerente_dc_edit' ? 'LS-GER' : 'LS-SIGN';
    const newGrant: TemporaryAccessGrant = {
      id: `grant-${nowMs}`,
      type: input.type,
      targetEmail: input.targetEmail,
      targetName: input.targetName,
      targetRole: input.targetRole,
      employeeId: input.employeeId ?? null,
      dcId: input.dcId,
      dcTitle: input.dcTitle,
      gerenciaName: input.gerenciaName,
      grantedBy: user.displayName,
      grantedByUid: user.uid,
      grantedAt: new Date(nowMs).toISOString(),
      expiresAt: expiresDate.toISOString(),
      active: true,
      reason: input.reason,
      accessToken: `${tokenPrefix}-${Math.floor(1000 + Math.random() * 8999)}`,
    };

    const auditEntry = logAudit(
      input.type === 'gerente_dc_edit' ? 'PERMISO_EDICION_GERENTE' : 'PERMISO_FIRMA_COLABORADOR',
      'Acceso Temporal',
      newGrant.accessToken,
      `Habilitó acceso temporal (${input.durationHours}h) a ${input.targetName} sobre "${input.dcTitle}".`
    );

    runCloudMutation(
      createCloudDocument('temporaryAccess', newGrant.id, newGrant, sessionMode, {
        extraFields: {
          grantedByUid: user.uid,
          expiresAtTimestamp: Timestamp.fromDate(expiresDate),
        },
      })
    );

    updateState((prev) => ({
      ...prev,
      temporaryAccess: [newGrant, ...prev.temporaryAccess],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Acceso temporal habilitado para ${input.targetName} (${input.durationHours}h).`);
  };

  const handleRevokeAccess = (grantId: string) => {
    if (!state) return;
    const g = state.temporaryAccess.find((x) => x.id === grantId);
    const auditEntry = logAudit(
      'PERMISO_TEMPORAL_REVOCADO',
      'Acceso Temporal',
      g?.accessToken ?? grantId,
      `Revocó anticipadamente el acceso temporal de ${g?.targetName ?? ''}.`
    );

    runCloudMutation(updateCloudDocument('temporaryAccess', grantId, { active: false }, sessionMode));

    updateState((prev) => ({
      ...prev,
      temporaryAccess: prev.temporaryAccess.map((x) => (x.id === grantId ? { ...x, active: false } : x)),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast('Acceso temporal revocado inmediatamente.');
  };

  const handleExtendAccess = (grantId: string, extraHours: number) => {
    if (!state) return;
    const g = state.temporaryAccess.find((x) => x.id === grantId);
    if (!g) return;
    const newExpDate = new Date(new Date(g.expiresAt).getTime() + extraHours * 3600 * 1000);
    const newExp = newExpDate.toISOString();
    const auditEntry = logAudit(
      'PERMISO_TEMPORAL_EXTENDIDO',
      'Acceso Temporal',
      g.accessToken,
      `Extendió +${extraHours}h el acceso temporal de ${g.targetName}.`
    );

    runCloudMutation(
      updateCloudDocument(
        'temporaryAccess',
        grantId,
        {
          expiresAt: newExp,
          expiresAtTimestamp: Timestamp.fromDate(newExpDate),
          active: true,
        },
        sessionMode
      )
    );

    updateState((prev) => ({
      ...prev,
      temporaryAccess: prev.temporaryAccess.map((x) =>
        x.id === grantId ? { ...x, expiresAt: newExp, active: true } : x
      ),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Vigencia extendida +${extraHours} horas.`);
  };

  const notifications = useMemo<AppNotification[]>(() => {
    if (!state || !user) return [];
    const list: AppNotification[] = [];
    if (user.role === ROLES.ADMIN_PLANIFICACION) {
      const kpis = computeKpis(state);
      if (kpis.missingDCs > 0) {
        list.push({
          id: 'notif-missing-dc',
          title: `${kpis.missingDCs} cargo(s) sin Descripción de Cargo`,
          description: 'Use el Asistente IA P-G-GH-015 para montar las DC faltantes.',
          route: 'descripciones',
        });
      }
      if (kpis.pendingValidationDCs > 0) {
        list.push({
          id: 'notif-pending-val',
          title: `${kpis.pendingValidationDCs} DC pendiente(s) de validación gerencial`,
          description: 'Verifique ventanas temporales de edición de gerentes.',
          route: 'accesos-temporales',
        });
      }
      state.gerencias
        .filter((g) => g.status !== 'Vigente')
        .forEach((g) => {
          list.push({
            id: `notif-org-${g.id}`,
            title: `Organigrama ${g.fullCode} por oficializar`,
            description: g.status,
            route: 'organigrama',
          });
        });
    } else if (user.role === ROLES.GERENTE_AREA) {
      const myGer = state.gerencias.find((g) => g.id === user.gerenciaId);
      if (myGer && !myGer.managerValidation.validated) {
        list.push({
          id: 'notif-my-org',
          title: `Organigrama ${myGer.fullCode} requiere su firma "Revisado por"`,
          description: 'Revise la estructura de su área y estampe su firma digital.',
          route: 'organigrama',
        });
      }
      state.temporaryAccess
        .filter((g) => g.targetEmail.toLowerCase() === user.email.toLowerCase() && isGrantActive(g))
        .forEach((g) => {
          list.push({
            id: `notif-grant-${g.id}`,
            title: `Permiso temporal activo: ${g.dcTitle}`,
            description: 'Haga clic para revisar/editar la Descripción de Cargo.',
            route: 'descripciones',
            dcId: g.dcId,
          });
        });
    }
    return list;
  }, [state, user]);

  const navBadges = useMemo<Partial<Record<ModuleRoute, number>>>(() => {
    if (!state || !user) return {};
    const kpis = computeKpis(state);
    return {
      descripciones: user.role === ROLES.ADMIN_PLANIFICACION ? kpis.missingDCs + kpis.pendingValidationDCs : 0,
      'accesos-temporales': state.temporaryAccess.filter((g) => isGrantActive(g)).length,
    };
  }, [state, user]);

  const globalSearchMatches = useMemo(() => {
    if (!state || !user || globalSearch.trim().length < 2) return null;
    const q = globalSearch.toLowerCase();
    const isMgr = user.role === ROLES.GERENTE_AREA;
    const dcs = state.jobDescriptions
      .filter((d) => !isMgr || d.gerenciaId === user.gerenciaId)
      .filter((d) => d.title.toLowerCase().includes(q) || d.sgiCode.toLowerCase().includes(q))
      .slice(0, 6);
    return { dcs };
  }, [state, user, globalSearch]);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">
        Verificando sesión corporativa — Laboratorios La Santé C.A....
      </div>
    );
  }

  if (!user || !permissions) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  if (loadingData || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-600">
        Sincronizando colecciones SGI ({sessionMode === 'firebase' ? 'Cloud Firestore' : 'Demo Local'})...
      </div>
    );
  }

  return (
    <>
      <AppShell
        user={user}
        sessionMode={sessionMode}
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
        notifications={notifications}
        onNotificationClick={(n) => {
          if (n.dcId) handleOpenDC(n.dcId);
          else handleNavigate(n.route);
        }}
        badges={navBadges}
      >
        {globalSearchMatches && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#001B71]">
                <Search size={14} /> Resultados rápidos para "{globalSearch}" ({globalSearchMatches.dcs.length})
              </div>
              <button type="button" className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-blue-200 bg-white text-slate-600" onClick={() => setGlobalSearch('')}>
                <X size={14} />
              </button>
            </div>
            {globalSearchMatches.dcs.length === 0 ? (
              <div className="text-xs text-slate-600">Sin coincidencias visibles para su rol.</div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {globalSearchMatches.dcs.map((dc) => (
                  <button
                    key={dc.id}
                    type="button"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    onClick={() => {
                      setGlobalSearch('');
                      handleOpenDC(dc.id);
                    }}
                  >
                    <strong className="tabular-nums text-[#001B71]">{dc.sgiCode}</strong> · {dc.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeRoute === 'dashboard' && (
          <DashboardModule
            state={state}
            permissions={permissions}
            onNavigate={handleNavigate}
            onOpenDC={handleOpenDC}
            onCreateDCForPosition={handleCreateDCForPosition}
          />
        )}

        {activeRoute === 'captacion' && (
          <CaptacionPortal state={state} permissions={permissions} onOpenDC={handleOpenDC} onToast={showToast} />
        )}

        {activeRoute === 'organigrama' && (
          <OrgChartModule
            user={user}
            state={state}
            permissions={permissions}
            onOpenDC={handleOpenDC}
            onCreateDCForPosition={handleCreateDCForPosition}
            onValidateOrgChart={handleValidateOrgChart}
            onPublishOrgChartVersion={handlePublishOrgChartVersion}
            onAddPosition={handleAddPosition}
            onUpdateSalary={handleUpdateSalary}
            onToast={showToast}
          />
        )}

        {activeRoute === 'descripciones' && (
          <JobDescriptionsModule
            user={user}
            state={state}
            permissions={permissions}
            initialSelectedDcId={selectedDcToOpen}
            onClearInitialSelection={() => setSelectedDcToOpen(null)}
            onSaveDC={handleSaveDC}
            onValidateDCByManager={handleValidateDCByManager}
            onSignDCByEmployee={handleSignDCByEmployee}
            onArchiveAndBumpDC={handleArchiveAndBumpDC}
            onCreateDCForPosition={handleCreateDCForPosition}
            onToast={showToast}
          />
        )}

        {activeRoute === 'mi-dc' && (
          <CollaboratorPortal user={user} state={state} onSignDCByEmployee={handleSignDCByEmployee} />
        )}

        {activeRoute === 'sincronizacion-ia' && (
          <AiDatabaseSyncModule state={state} onCommitDatabaseSync={handleCommitDatabaseSync} onToast={showToast} />
        )}

        {activeRoute === 'accesos-temporales' && (
          <TempAccessModule
            state={state}
            onGrantAccess={handleGrantAccess}
            onRevokeAccess={handleRevokeAccess}
            onExtendAccess={handleExtendAccess}
            onToast={showToast}
          />
        )}

        {activeRoute === 'repositorios' && (
          <RepositoriesModule user={user} state={state} permissions={permissions} onToast={showToast} />
        )}

        {activeRoute === 'auditoria' && (
          <AuditReportsModule state={state} permissions={permissions} onOpenDC={handleOpenDC} onToast={showToast} />
        )}

        {activeRoute === 'configuracion' && (
          <FirebaseConfigModule
            sessionMode={sessionMode}
            currentUser={user}
            gerencias={state.gerencias}
            onResetDemoData={() => {
              const fresh = resetLocalDemoState();
              setState(fresh);
              showToast('Datos ficticios de demostración (modelo Libro6) restablecidos.');
            }}
            onSeedCloudCatalog={handleSeedCloudCatalog}
            onToast={showToast}
          />
        )}
      </AppShell>

      {toast && (
        <div
          className="no-print fixed right-6 bottom-6 z-80 flex max-w-md items-center gap-2.5 rounded-lg bg-slate-900 px-4 py-3 text-[13.5px] text-white shadow-lg"
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 size={17} className="shrink-0 text-[#78BE20]" />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}
