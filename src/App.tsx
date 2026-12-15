import React, { useState, useEffect, useMemo } from 'react';
import { CheckCircle2, Search, X } from 'lucide-react';
import AuthScreen from './components/AuthScreen';
import AppShell from './components/AppShell';
import LaSanteLogo from './components/LaSanteLogo';
import DashboardModule, { computeKpis } from './components/DashboardModule';
import CaptacionPortal from './components/CaptacionPortal';
import OrgChartModule from './components/OrgChartModule';
import JobDescriptionsModule from './components/JobDescriptionsModule';
import SmartObjectivesModule from './components/SmartObjectivesModule';
import CollaboratorPortal from './components/CollaboratorPortal';
import MessagingModule, { buildThreadId } from './components/MessagingModule';
import AiDatabaseSyncModule from './components/AiDatabaseSyncModule';
import TempAccessModule, { type NewTempAccessInput } from './components/TempAccessModule';
import RepositoriesModule from './components/RepositoriesModule';
import AuditReportsModule from './components/AuditReportsModule';
import {
  ROLES,
  ROLE_META,
  DC_STATUSES,
  getPermissions,
  isGrantActive,
  isUserAccessExpired,
} from './utils/rbac';
import {
  loadAllCollections,
  saveLocalState,
  resetLocalDemoState,
  restoreSavedSession,
  logoutSession,
  persistDocument,
  persistDocumentsBatch,
  updateFirestoreDoc,
  deleteFirestoreDoc,
  appendAuditLogToCloud,
  uploadSignatureImage,
  provisionUserAccount,
  updateUserAccessProfile,
  requestPasswordReset,
  saveActiveAuditSession,
  clearOrganizationalDataInFirestore,
} from './services/dataStore';
import type {
  AIReconciliationResult,
  ActiveAuditSession,
  AppNotification,
  AppState,
  AuditLogEntry,
  AuditReport,
  DCHistoryItem,
  Employee,
  InternalMessage,
  InternalNotification,
  JobDescription,
  ManagerChangeLog,
  ModuleRoute,
  NewUserAccountInput,
  NotificationCategory,
  OrgChartHistoryItem,
  Position,
  RoleId,
  SalaryOffer,
  SignaturePayload,
  SmartAiEvaluation,
  SmartObjective,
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
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [state, setState] = useState<AppState | null>(null);
  const [activeRoute, setActiveRoute] = useState<ModuleRoute>('dashboard');
  const [selectedDcToOpen, setSelectedDcToOpen] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 4200);
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeRoute, user?.uid]);

  useEffect(() => {
    let resolved = false;
    const safetyTimer = setTimeout(() => {
      if (!resolved) setAuthReady(true);
    }, 3000);

    const unsub = restoreSavedSession((restoredUser) => {
      resolved = true;
      clearTimeout(safetyTimer);
      if (restoredUser && isUserAccessExpired(restoredUser.accessExpiresAt)) {
        void logoutSession();
        setUser(null);
        setState(null);
        setSessionNotice(
          restoredUser.role === ROLES.AUDITOR_SGC
            ? 'Período de auditoría finalizado. Tu vigencia de acceso ha expirado.'
            : 'Tu período de acceso temporal ha finalizado.'
        );
        setAuthReady(true);
        return;
      }
      setUser(restoredUser);
      if (restoredUser) {
        setSessionNotice(null);
        setActiveRoute(ROLE_META[restoredUser.role]?.defaultRoute ?? 'dashboard');
        loadAllCollections().then((data) => setState(data));
      } else {
        setState(null);
      }
      setAuthReady(true);
    });
    return () => {
      clearTimeout(safetyTimer);
      unsub();
    };
  }, []);

  // Verificación periódica de expiración para usuarios con vigencia temporal (ej. Auditores)
  useEffect(() => {
    if (!user?.accessExpiresAt) return;
    const interval = setInterval(() => {
      if (isUserAccessExpired(user.accessExpiresAt)) {
        void logoutSession();
        setUser(null);
        setState(null);
        setSessionNotice('Período de auditoría finalizado. Tu vigencia de acceso ha expirado.');
      }
    }, 30_000);
    return () => clearInterval(interval);
  }, [user]);

  const updateState = (updater: AppState | ((prev: AppState) => AppState)) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveLocalState(next);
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
      timestamp: new Date().toISOString(),
      actorName: user.displayName,
      actorRole: user.role,
      action,
      entityType,
      entityCode,
      details,
    };
    void appendAuditLogToCloud(entry);
    return entry;
  };

  const createInternalNotification = (payload: {
    recipientEmail: string;
    recipientRole?: RoleId;
    category: NotificationCategory;
    title: string;
    body: string;
    route: ModuleRoute;
    targetId?: string;
  }): InternalNotification | null => {
    if (!user) return null;
    const notif: InternalNotification = {
      id: `ntf-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      recipientEmail: payload.recipientEmail.toLowerCase(),
      recipientRole: payload.recipientRole,
      senderName: user.displayName,
      senderEmail: user.email,
      senderRole: user.role,
      category: payload.category,
      title: payload.title,
      body: payload.body,
      route: payload.route,
      targetId: payload.targetId,
      createdAt: new Date().toISOString(),
      read: false,
    };
    void persistDocument('notifications', notif.id, notif);
    return notif;
  };

  const handleAuthenticated = (loggedUser: UserProfile) => {
    setSessionNotice(null);
    setUser(loggedUser);
    setActiveRoute(ROLE_META[loggedUser.role]?.defaultRoute ?? 'dashboard');
    loadAllCollections().then((data) => setState(data));
    showToast(`Bienvenido/a, ${loggedUser.displayName}. Sesión verificada.`);
  };

  const handleLogout = async () => {
    await logoutSession();
    setUser(null);
    setGlobalSearch('');
    setSelectedDcToOpen(null);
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
    const signatureUrl = await uploadSignatureImage(user.uid, `org_${gerenciaId}`, sigPayload.signatureDataUrl);
    const ger = state.gerencias.find((g) => g.id === gerenciaId);
    const validationObj = {
      validated: true,
      validatedBy: `${user.displayName} (${user.title})`,
      validatedAt: sigPayload.signedAt,
      signatureDataUrl: signatureUrl,
      verificationHash: sigPayload.hash,
    };
    const auditEntry = logAudit(
      'ORGANIGRAMA_REVISADO_GERENTE',
      'Organigrama',
      ger?.fullCode ?? gerenciaId,
      `${user.displayName} firmó el recuadro "Revisado por" del organigrama ${ger?.fullCode ?? ''}.`
    );

    updateState((prev) => {
      const nextGerencias = prev.gerencias.map((g) =>
        g.id === gerenciaId
          ? {
              ...g,
              managerValidation: validationObj,
              lastUpdated: sigPayload.signedAt,
              status: 'Revisado por Gerente (Listo para aprobar GH)',
            }
          : g
      );
      void persistDocument('gerencias', gerenciaId, nextGerencias.find((g) => g.id === gerenciaId));
      return {
        ...prev,
        gerencias: nextGerencias,
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast('Firma de revisión estampada. Gestión Humana ya puede aprobarlo y guardarlo como versión vigente.');
  };

  const handlePublishOrgChartVersion = (gerenciaId: string) => {
    if (!user || !state) return;
    const ger = state.gerencias.find((g) => g.id === gerenciaId);
    if (!ger) return;
    const gerPositions = state.positions.filter((p) => p.gerenciaId === gerenciaId);
    const gerEmployees = state.employees.filter((e) => e.gerenciaId === gerenciaId);

    const archivedSnapshot: OrgChartHistoryItem = {
      id: `orghist-${Date.now()}`,
      gerenciaId: ger.id,
      gerenciaCode: ger.code,
      gerenciaName: ger.name,
      version: ger.version,
      createdAt: ger.effectiveDate,
      archivedAt: new Date().toISOString().slice(0, 10),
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

    updateState((prev) => {
      const nextGerencias = prev.gerencias.map((g) =>
        g.id === gerenciaId
          ? {
              ...g,
              status: 'Vigente',
              effectiveDate: new Date().toISOString().slice(0, 10),
              ghApproval: { approved: true, approvedBy: user.displayName, approvedAt: new Date().toISOString() },
            }
          : g
      );
      void persistDocument('gerencias', gerenciaId, nextGerencias.find((g) => g.id === gerenciaId));
      void persistDocument('orgChartHistory', archivedSnapshot.id, archivedSnapshot);
      return {
        ...prev,
        gerencias: nextGerencias,
        orgChartHistory: [archivedSnapshot, ...prev.orgChartHistory],
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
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

    updateState((prev) => {
      const nextGerencias = prev.gerencias.map((g) => {
        if (g.id !== newPos.gerenciaId) return g;
        const nextVer = bumpVersion(g.version);
        return {
          ...g,
          version: nextVer,
          fullCode: `${g.code}-${nextVer}`,
          status: 'Pendiente validación gerencial',
          managerValidation: { validated: false, validatedBy: null, validatedAt: null, signatureDataUrl: null, verificationHash: null },
          ghApproval: { approved: false, approvedBy: null, approvedAt: null },
        };
      });
      void persistDocument('positions', id, newPos);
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
    updateState((prev) => {
      const nextPositions = prev.positions.map((p) => (p.id === positionId ? { ...p, salaryOffer } : p));
      void persistDocument('positions', positionId, nextPositions.find((p) => p.id === positionId));
      return {
        ...prev,
        positions: nextPositions,
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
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

    updateState((prev) => {
      void persistDocument('jobDescriptions', newDcId, newDC);
      return {
        ...prev,
        jobDescriptions: [newDC, ...prev.jobDescriptions],
        positions: prev.positions.map((p) => (p.id === pos.id ? { ...p, dcId: newDcId } : p)),
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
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

    updateState((prev) => {
      void persistDocument('jobDescriptions', finalDC.id, finalDC);
      return {
        ...prev,
        jobDescriptions: prev.jobDescriptions.map((d) => (d.id === finalDC.id ? finalDC : d)),
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });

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
    const signatureUrl = await uploadSignatureImage(user.uid, `dc_mgr_${dcId}`, sigPayload.signatureDataUrl);
    const dateShort = sigPayload.signedAt.slice(0, 10);
    const hasEmployees = state.employees.some((e) => e.positionId === dc.positionId);

    const updatedDC: JobDescription = {
      ...dc,
      validatedAt: dateShort,
      validatedBy: user.displayName,
      status: hasEmployees ? DC_STATUSES.PENDIENTE_FIRMA : DC_STATUSES.VIGENTE,
      updatedAt: sigPayload.signedAt,
      managerValidation: {
        validated: true,
        validatedBy: user.displayName,
        validatedAt: sigPayload.signedAt,
        signatureDataUrl: signatureUrl,
        verificationHash: sigPayload.hash,
      },
    };

    const auditEntry = logAudit(
      'DC_VALIDADA_GERENCIALMENTE',
      'Descripción de Cargo',
      dc.sgiCode,
      `${user.displayName} firmó "Revisado y Aprobado por" en ${dc.sgiCode} (${dc.version}).`
    );

    updateState((prev) => {
      void persistDocument('jobDescriptions', dcId, updatedDC);
      return {
        ...prev,
        jobDescriptions: prev.jobDescriptions.map((d) => (d.id === dcId ? updatedDC : d)),
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast(`DC ${dc.sgiCode} aprobada gerencialmente.`);
  };

  const handleSignDCByEmployee = async (dcId: string, employeeId: string, sigPayload: SignaturePayload) => {
    if (!user || !state) return;
    const dc = state.jobDescriptions.find((d) => d.id === dcId);
    const emp = state.employees.find((e) => e.id === employeeId);
    if (!dc || !emp) return;

    const signatureUrl = await uploadSignatureImage(user.uid, `dc_emp_${dcId}_${employeeId}`, sigPayload.signatureDataUrl);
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

    const updatedDC: JobDescription = {
      ...dc,
      collaboratorSignatures: nextSigs,
      status: allSigned && dc.managerValidation.validated ? DC_STATUSES.VIGENTE : dc.status,
      updatedAt: sigPayload.signedAt,
    };

    const auditEntry = logAudit(
      'DC_FIRMADA_OCUPANTE',
      'Descripción de Cargo',
      dc.sgiCode,
      `${emp.fullName} estampó firma digital en recuadro "Ocupante" (${sigPayload.hash}).`
    );

    updateState((prev) => {
      void persistDocument('jobDescriptions', dcId, updatedDC);
      return {
        ...prev,
        jobDescriptions: prev.jobDescriptions.map((d) => (d.id === dcId ? updatedDC : d)),
        employees: prev.employees.map((e) =>
          e.id === employeeId ? { ...e, dcSigned: true, dcSignedAt: sigPayload.signedAt } : e
        ),
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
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

    const bumpedDC: JobDescription = {
      ...dc,
      version: nextVer,
      status: DC_STATUSES.ACTUALIZACION,
      validatedAt: null,
      validatedBy: null,
      managerValidation: { validated: false, validatedBy: null, validatedAt: null, signatureDataUrl: null },
      updatedAt: new Date().toISOString(),
    };

    const auditEntry = logAudit(
      'DC_SELLADA_OBSOLETO',
      'Repositorio DC',
      `${dc.sgiCode} ${dc.version} → ${nextVer}`,
      `Versión ${dc.version} sellada como OBSOLETO y archivada; abierta nueva versión ${nextVer}.`
    );

    updateState((prev) => {
      void persistDocument('dcHistory', archived.id, archived);
      void persistDocument('jobDescriptions', dcId, bumpedDC);
      return {
        ...prev,
        dcHistory: [archived, ...prev.dcHistory],
        jobDescriptions: prev.jobDescriptions.map((d) => (d.id === dcId ? bumpedDC : d)),
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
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
          summary: `Respaldo sellado como OBSOLETO previo a carga de nómina ("${sourceLabel}").`,
          nodesSnapshot: gPos.map((p) => ({
            code: p.code,
            title: p.title,
            level: p.level,
            occupants: gEmp.filter((e) => e.positionId === p.id).length,
          })),
        };
      });

    const auditEntry = logAudit(
      'BD_SINCRONIZADA_IA',
      'Organigrama / Nómina',
      sourceLabel,
      `Carga de nómina: +${reconciliation.newGerenciasToCreate.length} gerencias, +${reconciliation.newPositionsToCreate.length} cargos, ${reconciliation.filledVacancies.length} vacante(s) cubiertas, ${reconciliation.vacanciesDetected.length} vacante(s) abiertas.`
    );

    const managerNotifications: InternalNotification[] = [];

    updateState((prev) => {
      const untouchedEmployees = prev.employees.filter((e) => !touchedSet.has(e.gerenciaId));
      const mergedEmployees = [
        ...untouchedEmployees,
        ...reconciliation.updatedEmployees,
        ...reconciliation.newHires,
      ];

      const updatedExistingGerencias = prev.gerencias.map((g) => {
        if (!touchedSet.has(g.id)) return g;
        const nextVer = bumpVersion(g.version);
        const updatedGer: typeof g = {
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
        if (updatedGer.managerEmail) {
          const n = createInternalNotification({
            recipientEmail: updatedGer.managerEmail,
            recipientRole: ROLES.GERENTE_AREA,
            category: 'validacion_org',
            title: `Organigrama ${updatedGer.fullCode} listo para validación`,
            body: `Se actualizó la nómina de ${updatedGer.name}. Revise la estructura y registre su firma de validación.`,
            route: 'organigrama',
            targetId: updatedGer.id,
          });
          if (n) managerNotifications.push(n);
        }
        return updatedGer;
      });

      const allGerencias = [...updatedExistingGerencias, ...reconciliation.newGerenciasToCreate];
      const filledDcIds = new Set(
        reconciliation.filledVacancies.map((fv) => fv.dcId).filter(Boolean) as string[]
      );
      const updatedExistingDCs = prev.jobDescriptions.map((dc) =>
        filledDcIds.has(dc.id)
          ? { ...dc, status: DC_STATUSES.PENDIENTE_FIRMA, updatedAt: new Date().toISOString() }
          : dc
      );
      const allDCs = [...updatedExistingDCs, ...reconciliation.newDCsToCreate];

      // Persistir en lote atómico en Cloud Firestore (garantiza que todos los colaboradores y cargos se guarden)
      const batchItems: Array<{
        collectionName: Exclude<keyof AppState, 'activeAudit'> | 'users';
        docId: string;
        data: object;
      }> = [];
      for (const g of allGerencias) batchItems.push({ collectionName: 'gerencias', docId: g.id, data: g });
      for (const p of reconciliation.newPositionsToCreate) {
        batchItems.push({ collectionName: 'positions', docId: p.id, data: p });
      }
      for (const e of [...reconciliation.updatedEmployees, ...reconciliation.newHires]) {
        batchItems.push({ collectionName: 'employees', docId: e.id, data: e });
      }
      for (const d of allDCs) {
        if (filledDcIds.has(d.id) || reconciliation.newDCsToCreate.some((n) => n.id === d.id)) {
          batchItems.push({ collectionName: 'jobDescriptions', docId: d.id, data: d });
        }
      }
      for (const h of newOrgArchives) {
        batchItems.push({ collectionName: 'orgChartHistory', docId: h.id, data: h });
      }
      void persistDocumentsBatch(batchItems);

      return {
        ...prev,
        gerencias: allGerencias,
        positions: [...prev.positions, ...reconciliation.newPositionsToCreate],
        employees: mergedEmployees,
        jobDescriptions: allDCs,
        orgChartHistory: [...newOrgArchives, ...prev.orgChartHistory],
        notifications: [...managerNotifications, ...prev.notifications],
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });

    showToast(
      reconciliation.filledVacancies.length > 0
        ? `Nómina aplicada: ${reconciliation.filledVacancies.length} vacante(s) cubierta(s) y organigrama actualizado.`
        : `Nómina aplicada: ${reconciliation.newPositionsToCreate.length} cargos creados en el organigrama.`
    );
  };

  const handleGrantAccess = (input: NewTempAccessInput) => {
    if (!user) return;
    const nowMs = Date.now();
    const tokenPrefix = input.type === 'gerente_dc_edit' ? 'LS-GER' : 'LS-SIGN';
    const newGrant: TemporaryAccessGrant = {
      id: `grant-${nowMs}-${Math.floor(Math.random() * 999)}`,
      type: input.type,
      targetEmail: input.targetEmail,
      targetName: input.targetName,
      targetRole: input.targetRole,
      employeeId: input.employeeId ?? null,
      dcId: input.dcId,
      dcTitle: input.dcTitle,
      gerenciaName: input.gerenciaName,
      grantedBy: user.displayName,
      grantedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + input.durationHours * 3600 * 1000).toISOString(),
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

    // Notificación automática por flujo (Módulo #4)
    const flowNotif = createInternalNotification({
      recipientEmail: input.targetEmail,
      recipientRole: input.targetRole,
      category: input.type === 'gerente_dc_edit' ? 'validacion_dc' : 'firma_dc',
      title:
        input.type === 'gerente_dc_edit'
          ? `Acceso habilitado para validar DC: ${input.dcTitle}`
          : `Descripción de Cargo lista para firma: ${input.dcTitle}`,
      body:
        input.type === 'gerente_dc_edit'
          ? `${user.displayName} te habilitó acceso temporal (${input.durationHours}h) para revisar y validar "${input.dcTitle}".`
          : `${user.displayName} habilitó tu acceso (${input.durationHours}h) para leer y firmar digitalmente tu Descripción de Cargo.`,
      route: input.type === 'gerente_dc_edit' ? 'descripciones' : 'mi-dc',
      targetId: input.dcId,
    });

    updateState((prev) => {
      void persistDocument('temporaryAccess', newGrant.id, newGrant);
      return {
        ...prev,
        temporaryAccess: [newGrant, ...prev.temporaryAccess],
        notifications: flowNotif ? [flowNotif, ...prev.notifications] : prev.notifications,
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast(`Acceso temporal habilitado y notificación enviada a ${input.targetName} (${input.durationHours}h).`);
  };

  const handleEnableSignatureForEmployee = (
    emp: Employee,
    dcId: string | null,
    posTitle: string,
    gerName: string
  ) => {
    const resolvedDc =
      state?.jobDescriptions.find((d) => d.id === dcId || d.positionId === emp.positionId) ?? null;
    handleGrantAccess({
      type: 'colaborador_dc_sign',
      targetEmail: emp.email,
      targetName: emp.fullName,
      targetRole: ROLES.COLABORADOR,
      employeeId: emp.id,
      dcId: resolvedDc?.id ?? dcId ?? `dc-${emp.positionId}`,
      dcTitle: resolvedDc?.title ?? posTitle,
      gerenciaName: gerName,
      durationHours: 72,
      reason: 'Acceso habilitado tras incorporación en nómina para lectura y firma digital de Descripción de Cargo.',
    });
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
    void updateFirestoreDoc('temporaryAccess', grantId, { active: false });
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
    const newExp = new Date(new Date(g.expiresAt).getTime() + extraHours * 3600 * 1000).toISOString();
    const auditEntry = logAudit(
      'PERMISO_TEMPORAL_EXTENDIDO',
      'Acceso Temporal',
      g.accessToken,
      `Extendió +${extraHours}h el acceso temporal de ${g.targetName}.`
    );
    void updateFirestoreDoc('temporaryAccess', grantId, { expiresAt: newExp, active: true });
    updateState((prev) => ({
      ...prev,
      temporaryAccess: prev.temporaryAccess.map((x) =>
        x.id === grantId ? { ...x, expiresAt: newExp, active: true } : x
      ),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Vigencia extendida +${extraHours} horas.`);
  };

  const handleCreateUser = async (input: NewUserAccountInput) => {
    const created = await provisionUserAccount(input);
    const auditEntry = logAudit(
      'USUARIO_RBAC_CREADO',
      'Control de Accesos',
      created.email,
      `Registró cuenta (${created.userType === 'externo' ? 'Externo' : 'Interno'}) para ${created.displayName} con rol ${ROLE_META[created.role].shortLabel}.`
    );
    updateState((prev) => ({
      ...prev,
      users: [created, ...prev.users.filter((u) => u.uid !== created.uid)],
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(
      input.sendResetEmail
        ? `Usuario ${created.displayName} creado y correo de contraseña enviado a ${created.email}.`
        : `Usuario ${created.displayName} creado y habilitado con rol ${ROLE_META[created.role].shortLabel}.`
    );
  };

  const handleUpdateUser = async (
    uid: string,
    updates: Partial<
      Pick<
        UserProfile,
        | 'displayName'
        | 'title'
        | 'role'
        | 'gerenciaId'
        | 'employeeId'
        | 'sede'
        | 'active'
        | 'userType'
        | 'externalOrganization'
        | 'accessExpiresAt'
      >
    >
  ) => {
    if (!state) return;
    const target = state.users.find((u) => u.uid === uid);
    await updateUserAccessProfile(uid, updates);
    const actionLabel =
      updates.active === false
        ? 'USUARIO_SUSPENDIDO'
        : updates.active === true
          ? 'USUARIO_REACTIVADO'
          : 'USUARIO_ROL_ACTUALIZADO';
    const detailText =
      updates.active === false
        ? `Suspendió el acceso de ${target?.displayName ?? uid} (${target?.email ?? ''}).`
        : updates.active === true
          ? `Reactivó el acceso de ${target?.displayName ?? uid} (${target?.email ?? ''}).`
          : `Actualizó perfil/rol de ${target?.displayName ?? uid}${updates.role ? ` → ${ROLE_META[updates.role].shortLabel}` : ''}.`;
    const auditEntry = logAudit(actionLabel, 'Control de Accesos', target?.email ?? uid, detailText);
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.uid === uid ? { ...u, ...updates, updatedAt: new Date().toISOString() } : u
      ),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(detailText);
  };

  const handleSendUserResetEmail = async (email: string) => {
    try {
      const res = await requestPasswordReset(email);
      const auditEntry = logAudit(
        'CORREO_CLAVE_ENVIADO',
        'Control de Accesos',
        email,
        `Envió enlace de restablecimiento de contraseña a ${email}.`
      );
      updateState((prev) => ({
        ...prev,
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      }));
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No fue posible enviar el correo de restablecimiento.');
    }
  };

  const handleResetBlankDatabase = async () => {
    if (!state) return;
    await clearOrganizationalDataInFirestore();
    const blank = resetLocalDemoState(state.users);
    setState(blank);
    showToast('Base de datos reiniciada en blanco (se conservó tu cuenta Administradora).');
  };

  // --- MÓDULO #3: Sesión activa de Auditoría e Informes ---
  const handleToggleAuditSession = (start: boolean, scopeNote?: string) => {
    if (!user) return;
    const now = new Date().toISOString();
    const nextSession: ActiveAuditSession | null = start
      ? {
          id: 'current',
          active: true,
          auditorUid: user.uid,
          auditorName: user.displayName,
          auditorEmail: user.email,
          auditorOrg: user.externalOrganization,
          startedAt: now,
          endedAt: null,
          scopeNote: scopeNote || undefined,
        }
      : null;

    void saveActiveAuditSession(nextSession);
    const auditEntry = logAudit(
      start ? 'AUDITORIA_INICIADA' : 'AUDITORIA_FINALIZADA',
      'Auditoría SGC',
      user.email,
      start
        ? `${user.displayName} activó sesión de auditoría en curso.${scopeNote ? ` Alcance: ${scopeNote}` : ''}`
        : `${user.displayName} finalizó la sesión de auditoría activa.`
    );

    const adminNotif = createInternalNotification({
      recipientEmail: 'role:admin_planificacion',
      recipientRole: ROLES.ADMIN_PLANIFICACION,
      category: 'auditoria',
      title: start ? `Auditoría iniciada por ${user.displayName}` : `Auditoría finalizada por ${user.displayName}`,
      body: start
        ? `La documentación del SGI está siendo auditada actualmente.${scopeNote ? ` Alcance: ${scopeNote}` : ''}`
        : `${user.displayName} concluyó la sesión de revisión documental.`,
      route: 'auditoria',
    });

    updateState((prev) => ({
      ...prev,
      activeAudit: nextSession,
      notifications: adminNotif ? [adminNotif, ...prev.notifications] : prev.notifications,
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(start ? 'Auditoría activada. Administración fue notificada.' : 'Sesión de auditoría finalizada.');
  };

  const handleSubmitAuditReport = (
    input: Omit<
      AuditReport,
      'id' | 'code' | 'submittedAt' | 'auditorUid' | 'auditorName' | 'auditorEmail' | 'auditorOrg'
    >
  ) => {
    if (!user || !state) return;
    const seq = String(state.auditReports.length + 1).padStart(3, '0');
    const year = new Date().getFullYear();
    const report: AuditReport = {
      ...input,
      id: `audrep-${Date.now()}`,
      code: `INF-AUD-${year}-${seq}`,
      submittedAt: new Date().toISOString(),
      auditorUid: user.uid,
      auditorName: user.displayName,
      auditorEmail: user.email,
      auditorOrg: user.externalOrganization,
    };

    void persistDocument('auditReports', report.id, report);
    const auditEntry = logAudit(
      'INFORME_AUDITORIA_ENVIADO',
      'Informe de Auditoría',
      report.code,
      `${user.displayName} emitió "${report.title}" (${report.status}).`
    );

    const adminNotif = createInternalNotification({
      recipientEmail: 'role:admin_planificacion',
      recipientRole: ROLES.ADMIN_PLANIFICACION,
      category: 'auditoria',
      title: `Nuevo Informe de Auditoría: ${report.code}`,
      body: `${user.displayName} envió "${report.title}" · Estatus: ${report.status}.`,
      route: 'auditoria',
      targetId: report.id,
    });

    updateState((prev) => ({
      ...prev,
      auditReports: [report, ...prev.auditReports],
      notifications: adminNotif ? [adminNotif, ...prev.notifications] : prev.notifications,
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast(`Informe ${report.code} enviado y registrado en el Historial de Auditoría.`);
  };

  // --- MÓDULO #4: Mensajería Interna y Notificaciones ---
  const handleSendMessage = (payload: {
    recipientEmail: string;
    recipientName: string;
    recipientRole?: RoleId;
    subject?: string;
    body: string;
  }) => {
    if (!user) return;
    const threadId = buildThreadId(user.email, payload.recipientEmail);
    const msg: InternalMessage = {
      id: `msg-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      threadId,
      senderUid: user.uid,
      senderName: user.displayName,
      senderEmail: user.email.toLowerCase(),
      senderRole: user.role,
      recipientEmail: payload.recipientEmail.toLowerCase(),
      recipientName: payload.recipientName,
      recipientRole: payload.recipientRole,
      subject: payload.subject,
      body: payload.body,
      createdAt: new Date().toISOString(),
      read: false,
    };
    void persistDocument('messages', msg.id, msg);

    const recipientNotif = createInternalNotification({
      recipientEmail: payload.recipientEmail,
      recipientRole: payload.recipientRole,
      category: 'mensaje',
      title: `Mensaje de ${user.displayName}`,
      body: payload.subject ? `${payload.subject}: ${payload.body.slice(0, 90)}` : payload.body.slice(0, 110),
      route: 'mensajeria',
      targetId: threadId,
    });

    updateState((prev) => ({
      ...prev,
      messages: [...prev.messages, msg],
      notifications: recipientNotif ? [recipientNotif, ...prev.notifications] : prev.notifications,
    }));
    showToast(`Mensaje enviado a ${payload.recipientName}.`);
  };

  const handleMarkThreadRead = (threadId: string) => {
    if (!user || !state) return;
    const myEmail = user.email.toLowerCase();
    const toUpdate = state.messages.filter(
      (m) => m.threadId === threadId && m.recipientEmail.toLowerCase() === myEmail && !m.read
    );
    if (toUpdate.length === 0) return;
    for (const m of toUpdate) void updateFirestoreDoc('messages', m.id, { read: true });
    updateState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.threadId === threadId && m.recipientEmail.toLowerCase() === myEmail
          ? { ...m, read: true }
          : m
      ),
    }));
  };

  const handleMarkNotificationRead = (notifId?: string) => {
    if (!notifId || !state) return;
    void updateFirestoreDoc('notifications', notifId, { read: true });
    updateState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === notifId ? { ...n, read: true } : n)),
    }));
  };

  const handleMarkAllNotificationsRead = () => {
    if (!user || !state) return;
    const myEmail = user.email.toLowerCase();
    const mine = state.notifications.filter(
      (n) =>
        !n.read &&
        (n.recipientEmail.toLowerCase() === myEmail ||
          n.recipientEmail.toLowerCase() === `role:${user.role}` ||
          n.recipientRole === user.role)
    );
    for (const n of mine) void updateFirestoreDoc('notifications', n.id, { read: true });
    updateState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        mine.some((m) => m.id === n.id) ? { ...n, read: true } : n
      ),
    }));
  };

  const notifications = useMemo<AppNotification[]>(() => {
    if (!state || !user) return [];
    const myEmail = user.email.toLowerCase();
    const persistedForMe: AppNotification[] = state.notifications
      .filter(
        (n) =>
          n.recipientEmail.toLowerCase() === myEmail ||
          n.recipientEmail.toLowerCase() === `role:${user.role}` ||
          (n.recipientRole === user.role && n.recipientEmail.startsWith('role:'))
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 20)
      .map((n) => ({
        id: n.id,
        persistedId: n.id,
        title: n.title,
        description: n.body,
        route: n.route,
        dcId: n.category === 'validacion_dc' ? n.targetId : undefined,
        createdAt: n.createdAt,
        read: n.read,
        category: n.category,
      }));

    const live: AppNotification[] = [];
    if (user.role === ROLES.ADMIN_PLANIFICACION) {
      const kpis = computeKpis(state);
      if (kpis.missingDCs > 0) {
        live.push({
          id: 'notif-missing-dc',
          title: `${kpis.missingDCs} cargo(s) sin Descripción de Cargo`,
          description: 'Use el módulo de Descripciones para crear las DC faltantes.',
          route: 'descripciones',
          read: true,
        });
      }
      if (kpis.pendingValidationDCs > 0) {
        live.push({
          id: 'notif-pending-val',
          title: `${kpis.pendingValidationDCs} DC pendiente(s) de validación gerencial`,
          description: 'Verifique ventanas temporales en Usuarios y Accesos.',
          route: 'accesos-temporales',
          read: true,
        });
      }
    } else if (user.role === ROLES.GERENTE_AREA) {
      const myGer = state.gerencias.find((g) => g.id === user.gerenciaId);
      if (myGer && !myGer.managerValidation.validated) {
        live.push({
          id: 'notif-my-org',
          title: `Organigrama ${myGer.fullCode} pendiente de firma`,
          description: 'Revise la estructura de su área y registre su firma.',
          route: 'organigrama',
          read: false,
        });
      }
      state.temporaryAccess
        .filter((g) => g.targetEmail.toLowerCase() === myEmail && isGrantActive(g))
        .forEach((g) => {
          live.push({
            id: `notif-grant-${g.id}`,
            title: `Permiso temporal activo: ${g.dcTitle}`,
            description: 'Haga clic para revisar o validar esta Descripción de Cargo.',
            route: 'descripciones',
            dcId: g.dcId,
            read: false,
          });
        });
    } else if (user.role === ROLES.COLABORADOR) {
      state.temporaryAccess
        .filter((g) => g.targetEmail.toLowerCase() === myEmail && isGrantActive(g))
        .forEach((g) => {
          live.push({
            id: `notif-col-grant-${g.id}`,
            title: `Firma pendiente: ${g.dcTitle}`,
            description: 'Abra su Descripción de Cargo para registrar su firma digital.',
            route: 'mi-dc',
            read: false,
          });
        });
    }

    return [...persistedForMe, ...live];
  }, [state, user]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => n.read === false).length,
    [notifications]
  );

  const handleSaveSmartObjective = (obj: SmartObjective, isNew: boolean) => {
    const auditEntry = logAudit(
      isNew ? 'OBJETIVO_SMART_CREADO' : 'OBJETIVO_SMART_ACTUALIZADO',
      'Objetivos SMART',
      obj.positionCode,
      `${obj.createdBy} ${isNew ? 'formuló' : 'actualizó'} el objetivo SMART "${obj.title}" para ${obj.positionTitle}.`
    );
    updateState((prev) => {
      void persistDocument('smartObjectives', obj.id, obj);
      const exists = prev.smartObjectives.some((o) => o.id === obj.id);
      return {
        ...prev,
        smartObjectives: exists
          ? prev.smartObjectives.map((o) => (o.id === obj.id ? obj : o))
          : [obj, ...prev.smartObjectives],
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast(
      isNew
        ? `Objetivo SMART guardado para ${obj.positionTitle} y disponible para evaluación de Desempeño.`
        : `Objetivo SMART actualizado (${obj.positionCode}).`
    );
  };

  const handleDeleteSmartObjective = (objectiveId: string) => {
    if (!state) return;
    const target = state.smartObjectives.find((o) => o.id === objectiveId);
    const auditEntry = logAudit(
      'OBJETIVO_SMART_ELIMINADO',
      'Objetivos SMART',
      target?.positionCode ?? objectiveId,
      `Eliminó el objetivo SMART "${target?.title ?? ''}".`
    );
    void deleteFirestoreDoc('smartObjectives', objectiveId);
    updateState((prev) => ({
      ...prev,
      smartObjectives: prev.smartObjectives.filter((o) => o.id !== objectiveId),
      auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
    }));
    showToast('Objetivo SMART eliminado.');
  };

  const handleSaveSmartEvaluation = (objectiveId: string, evaluation: SmartAiEvaluation) => {
    if (!state) return;
    const target = state.smartObjectives.find((o) => o.id === objectiveId);
    const auditEntry = logAudit(
      'OBJETIVO_SMART_EVALUADO_IA',
      'Objetivos SMART',
      target?.positionCode ?? objectiveId,
      `Evaluador IA SMART calificó "${target?.title ?? ''}" con ${evaluation.overallScore}/100 (${evaluation.qualityTier}).`
    );
    updateState((prev) => {
      const nextList = prev.smartObjectives.map((o) =>
        o.id === objectiveId ? { ...o, evaluation } : o
      );
      const updated = nextList.find((o) => o.id === objectiveId);
      if (updated) void persistDocument('smartObjectives', objectiveId, updated);
      return {
        ...prev,
        smartObjectives: nextList,
        auditLogs: auditEntry ? [auditEntry, ...prev.auditLogs] : prev.auditLogs,
      };
    });
    showToast(`Objetivo evaluado con IA: ${evaluation.overallScore}/100 (${evaluation.qualityTier}).`);
  };

  const navBadges = useMemo<Partial<Record<ModuleRoute, number>>>(() => {
    if (!state || !user) return {};
    const kpis = computeKpis(state);
    const pendingSmart = state.smartObjectives.filter((o) => !o.evaluation).length;
    const myEmail = user.email.toLowerCase();
    const unreadMsgs = state.messages.filter(
      (m) => m.recipientEmail.toLowerCase() === myEmail && !m.read
    ).length;
    return {
      mensajeria: unreadMsgs,
      descripciones: user.role === ROLES.ADMIN_PLANIFICACION ? kpis.missingDCs + kpis.pendingValidationDCs : 0,
      'accesos-temporales': state.temporaryAccess.filter((g) => isGrantActive(g)).length,
      'objetivos-smart':
        user.role === ROLES.ADMIN_CAPTACION || user.role === ROLES.ADMIN_PLANIFICACION ? pendingSmart : 0,
    };
  }, [state, user]);

  const globalSearchMatches = useMemo(() => {
    if (!state || !user || !permissions || globalSearch.trim().length < 2) return null;
    const q = globalSearch.trim().toLowerCase();
    const isMgr = user.role === ROLES.GERENTE_AREA;

    const dcs = state.jobDescriptions
      .filter((d) => !isMgr || d.gerenciaId === user.gerenciaId)
      .filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.sgiCode.toLowerCase().includes(q) ||
          d.gerenciaName.toLowerCase().includes(q)
      )
      .slice(0, 5);

    const gerencias = permissions.modules.includes('organigrama')
      ? state.gerencias
          .filter((g) => !isMgr || g.id === user.gerenciaId)
          .filter(
            (g) =>
              g.name.toLowerCase().includes(q) ||
              g.fullCode.toLowerCase().includes(q) ||
              g.sigla.toLowerCase().includes(q)
          )
          .slice(0, 4)
      : [];

    const positions = permissions.modules.includes('organigrama')
      ? state.positions
          .filter((p) => !isMgr || p.gerenciaId === user.gerenciaId)
          .filter(
            (p) =>
              p.title.toLowerCase().includes(q) ||
              p.code.toLowerCase().includes(q) ||
              p.department.toLowerCase().includes(q)
          )
          .slice(0, 5)
      : [];

    const employees =
      permissions.canViewCI && permissions.modules.includes('organigrama')
        ? state.employees
            .filter((e) => !isMgr || e.gerenciaId === user.gerenciaId)
            .filter(
              (e) =>
                e.fullName.toLowerCase().includes(q) ||
                e.email.toLowerCase().includes(q) ||
                (e.ficha ?? '').toLowerCase().includes(q)
            )
            .slice(0, 4)
        : [];

    const smarts = permissions.modules.includes('objetivos-smart')
      ? state.smartObjectives
          .filter((o) => !isMgr || o.gerenciaId === user.gerenciaId)
          .filter(
            (o) =>
              o.title.toLowerCase().includes(q) ||
              o.positionTitle.toLowerCase().includes(q) ||
              o.gerenciaName.toLowerCase().includes(q) ||
              o.createdBy.toLowerCase().includes(q)
          )
          .slice(0, 4)
      : [];

    const total = dcs.length + gerencias.length + positions.length + employees.length + smarts.length;
    return { dcs, gerencias, positions, employees, smarts, total };
  }, [state, user, permissions, globalSearch]);

  if (!authReady) {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center bg-[#F6F8FC] p-6"
        aria-busy="true"
        role="status"
      >
        <div className="ls-card ls-enter-up flex w-full max-w-sm flex-col items-center p-8 text-center">
          <LaSanteLogo height={30} showSubtitle />
          <div className="mt-6 w-full space-y-2.5">
            <div className="ls-skeleton-bar mx-auto h-2.5 w-3/4" />
            <div className="ls-skeleton-bar mx-auto h-2.5 w-1/2" />
          </div>
          <p className="mt-4 text-[13px] text-slate-500">
            Verificando sesión institucional...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !permissions) {
    return <AuthScreen onAuthenticated={handleAuthenticated} sessionNotice={sessionNotice} />;
  }

  if (!state) {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center bg-[#F6F8FC] p-6"
        aria-busy="true"
        role="status"
      >
        <div className="ls-card ls-enter-up w-full max-w-2xl p-8">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <LaSanteLogo height={26} showSubtitle={false} />
            <span className="text-xs font-medium text-slate-500">Cargando portal SGI...</span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="ls-skeleton-bar h-20 w-full" />
            <div className="ls-skeleton-bar h-20 w-full" />
            <div className="ls-skeleton-bar h-20 w-full" />
            <div className="ls-skeleton-bar h-20 w-full" />
          </div>
          <div className="mt-5 space-y-2.5">
            <div className="ls-skeleton-bar h-4 w-2/3" />
            <div className="ls-skeleton-bar h-4 w-full" />
            <div className="ls-skeleton-bar h-4 w-5/6" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <AppShell
        user={user}
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        globalSearch={globalSearch}
        onGlobalSearchChange={setGlobalSearch}
        notifications={notifications}
        unreadNotificationCount={unreadNotificationCount}
        onNotificationClick={(n) => {
          if (n.persistedId) handleMarkNotificationRead(n.persistedId);
          if (n.dcId) handleOpenDC(n.dcId);
          else handleNavigate(n.route);
        }}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        badges={navBadges}
        activeAudit={state.activeAudit}
      >
        {globalSearchMatches && (
          <div className="ls-card ls-enter-up p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-900">
                <Search size={14} className="text-[#2563EB]" /> Resultados para &quot;{globalSearch}&quot; ({globalSearchMatches.total})
              </div>
              <button
                type="button"
                className="ls-btn inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                onClick={() => setGlobalSearch('')}
              >
                <X size={13} /> Limpiar
              </button>
            </div>
            {globalSearchMatches.total === 0 ? (
              <div className="text-xs text-slate-500">Sin coincidencias visibles para su rol actual.</div>
            ) : (
              <div className="flex flex-col gap-2">
                {globalSearchMatches.dcs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-500">DC:</span>
                    {globalSearchMatches.dcs.map((dc) => (
                      <button
                        key={dc.id}
                        type="button"
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
                        onClick={() => {
                          setGlobalSearch('');
                          handleOpenDC(dc.id);
                        }}
                      >
                        <strong className="tabular-nums text-[#1E3A8A]">{dc.sgiCode}</strong> · {dc.title}
                      </button>
                    ))}
                  </div>
                )}

                {globalSearchMatches.gerencias.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-500">Gerencias:</span>
                    {globalSearchMatches.gerencias.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
                        onClick={() => {
                          setGlobalSearch('');
                          handleNavigate('organigrama');
                        }}
                      >
                        <strong className="tabular-nums text-[#047857]">{g.fullCode}</strong> · {g.name}
                      </button>
                    ))}
                  </div>
                )}

                {globalSearchMatches.positions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-500">Cargos:</span>
                    {globalSearchMatches.positions.map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
                        onClick={() => {
                          setGlobalSearch('');
                          if (pos.dcId) handleOpenDC(pos.dcId);
                          else handleNavigate('organigrama');
                        }}
                      >
                        <strong className="tabular-nums text-[#1E3A8A]">{pos.code}</strong> · {pos.title}
                      </button>
                    ))}
                  </div>
                )}

                {globalSearchMatches.employees.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-500">Colaboradores:</span>
                    {globalSearchMatches.employees.map((emp) => (
                      <button
                        key={emp.id}
                        type="button"
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
                        onClick={() => {
                          setGlobalSearch('');
                          handleNavigate('organigrama');
                        }}
                      >
                        <strong>{emp.fullName}</strong> · {emp.email}
                      </button>
                    ))}
                  </div>
                )}

                {globalSearchMatches.smarts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-500">SMART:</span>
                    {globalSearchMatches.smarts.map((sm) => (
                      <button
                        key={sm.id}
                        type="button"
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
                        onClick={() => {
                          setGlobalSearch('');
                          handleNavigate('objetivos-smart');
                        }}
                      >
                        <strong className="text-[#6D28D9]">{sm.positionTitle}:</strong> {sm.title}
                      </button>
                    ))}
                  </div>
                )}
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

        {activeRoute === 'mensajeria' && (
          <MessagingModule
            user={user}
            state={state}
            onSendMessage={handleSendMessage}
            onMarkThreadRead={handleMarkThreadRead}
          />
        )}

        {activeRoute === 'captacion' && (
          <CaptacionPortal state={state} permissions={permissions} onOpenDC={handleOpenDC} onToast={showToast} />
        )}

        {activeRoute === 'objetivos-smart' && (
          <SmartObjectivesModule
            user={user}
            state={state}
            permissions={permissions}
            onSaveObjective={handleSaveSmartObjective}
            onDeleteObjective={handleDeleteSmartObjective}
            onSaveEvaluation={handleSaveSmartEvaluation}
            onOpenDC={handleOpenDC}
            onToast={showToast}
          />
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
          <AiDatabaseSyncModule
            state={state}
            onCommitDatabaseSync={handleCommitDatabaseSync}
            onEnableSignatureForEmployee={handleEnableSignatureForEmployee}
            onNavigate={handleNavigate}
            onToast={showToast}
          />
        )}

        {activeRoute === 'accesos-temporales' && (
          <TempAccessModule
            currentUser={user}
            state={state}
            onCreateUser={handleCreateUser}
            onUpdateUser={handleUpdateUser}
            onSendUserResetEmail={handleSendUserResetEmail}
            onResetBlankDatabase={handleResetBlankDatabase}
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
          <AuditReportsModule
            user={user}
            state={state}
            permissions={permissions}
            onOpenDC={handleOpenDC}
            onToggleAuditSession={handleToggleAuditSession}
            onSubmitAuditReport={handleSubmitAuditReport}
            onToast={showToast}
          />
        )}
      </AppShell>

      {toast && (
        <div
          className="no-print ls-toast-in fixed top-20 right-4 z-80 flex max-w-md items-center gap-2.5 rounded-xl border border-white/12 bg-[#0C1E3E] px-4 py-3 text-[13.5px] text-white shadow-xl sm:right-6"
          role="status"
          aria-live="polite"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
            <CheckCircle2 size={14} />
          </span>
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}
